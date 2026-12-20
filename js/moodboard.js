(function () {
  'use strict';
  window.Pages = window.Pages || {};

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const board = () => {
    const b = (Store.state.board = Store.state.board || {});
    b.title = b.title || 'Мой год';
    b.words = b.words || [];
    b.photos = b.photos || [];
    return b;
  };

  // ---------- хранилище фото (IndexedDB), в основной документ они не попадают ----------
  const ST = 'photos';
  let dbp;
  const db = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('planner_photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const tx = (mode, fn) => db().then(d => new Promise((res, rej) => {
    const t = d.transaction(ST, mode), rq = fn(t.objectStore(ST));
    t.oncomplete = () => res(rq && rq.result);
    t.onerror = () => rej(t.error);
  }));
  const putPhoto = (id, blob) => tx('readwrite', s => s.put(blob, id));
  const getPhoto = id => tx('readonly', s => s.get(id));
  const delPhoto = id => tx('readwrite', s => s.delete(id));

  // уменьшаем фото до 1400px, чтобы не забивать память
  function compress(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1400 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? res(b) : rej(new Error('blob')), 'image/jpeg', 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); };
      img.src = url;
    });
  }

  async function addFiles(files) {
    const b = board(); let n = 0;
    for (const f of files) {
      if (!f.type.startsWith('image/')) continue;
      try {
        const blob = await compress(f), id = Store.uid();
        await putPhoto(id, blob);
        b.photos.push({ id, cap: '', created: Date.now() });
        n++;
      } catch (err) { console.error(err); }
    }
    if (n) { Store.save(); App.render(); App.toast('Добавлено фото: ' + n); }
    else App.toast('Не удалось добавить фото');
  }

  // ---------- отображение ----------
  const urls = {};
  async function after() {
    document.querySelectorAll('img[data-photo]').forEach(async img => {
      const id = img.dataset.photo;
      try {
        if (!urls[id]) { const blob = await getPhoto(id); if (blob) urls[id] = URL.createObjectURL(blob); }
      } catch (e) {}
      if (urls[id]) img.src = urls[id];
      else {
        const d = document.createElement('div');
        d.className = 'nophoto'; d.textContent = 'Это фото есть на другом устройстве';
        img.replaceWith(d);
      }
    });
  }

  function view() {
    const b = board();
    const photos = b.photos.map(p => `
      <figure class="mb-item">
        <img data-photo="${p.id}" data-act="m-zoom" data-id="${p.id}" alt="">
        <figcaption data-act="m-cap" data-id="${p.id}">${p.cap ? esc(p.cap) : '<i>Добавить подпись</i>'}</figcaption>
        <div class="mb-tools">
          <button data-act="m-left" data-id="${p.id}" title="Раньше">‹</button>
          <button data-act="m-right" data-id="${p.id}" title="Позже">›</button>
          <button data-act="m-del" data-id="${p.id}" title="Удалить">×</button>
        </div></figure>`).join('');

    return `<div class="mb-head">
        <h1 data-act="m-title" title="Нажми, чтобы переименовать">${esc(b.title)}</h1>
        <button class="btn" data-act="m-add" style="margin-left:auto">+ Добавить фото</button>
      </div>
      <p class="sub">Собери картинку своего года: места, вещи, ощущения.</p>
      <div class="chips">
        ${b.words.map((w, i) => `<span class="chip" data-act="m-wdel" data-i="${i}" title="Нажми, чтобы убрать">${esc(w)}</span>`).join('')}
        <form id="mbWordForm" class="wadd small"><input id="mbWord" type="text" placeholder="+ слово года" autocomplete="off"></form>
      </div>
      <div class="mb-board" id="mbBoard">
        ${photos || '<div class="mb-empty">Перетащи сюда фото или нажми «Добавить фото»</div>'}
      </div>`;
  }

  // ---------- события ----------
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act^="m-"]');
    if (!a) return;
    const act = a.dataset.act, id = a.dataset.id, b = board();
    const i = b.photos.findIndex(p => p.id === id), p = b.photos[i];

    if (act === 'm-add') {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
      inp.onchange = () => addFiles([...inp.files]);
      inp.click(); return;
    }
    if (act === 'm-zoom') {
      if (!urls[id]) return;
      const o = document.createElement('div');
      o.className = 'lightbox'; o.innerHTML = '<img src="' + urls[id] + '">';
      o.onclick = () => o.remove();
      document.body.appendChild(o); return;
    }
    if (act === 'm-title') {
      const v = prompt('Название мудборда', b.title);
      if (v === null || !v.trim()) return; b.title = v.trim();
    }
    else if (act === 'm-cap' && p) {
      const v = prompt('Подпись к фото', p.cap || '');
      if (v === null) return; p.cap = v.trim();
    }
    else if (act === 'm-left' && p && i > 0) { [b.photos[i - 1], b.photos[i]] = [b.photos[i], b.photos[i - 1]]; }
    else if (act === 'm-right' && p && i < b.photos.length - 1) { [b.photos[i + 1], b.photos[i]] = [b.photos[i], b.photos[i + 1]]; }
    else if (act === 'm-del' && p) {
      if (!confirm('Убрать это фото с мудборда?')) return;
      b.photos.splice(i, 1);
      if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; }
      delPhoto(id).catch(() => {});
    }
    else if (act === 'm-wdel') { b.words.splice(Number(a.dataset.i), 1); }
    else return;
    Store.save(); App.render();
  });

  document.addEventListener('submit', e => {
    if (e.target.id !== 'mbWordForm') return;
    e.preventDefault();
    const v = document.getElementById('mbWord').value.trim();
    if (!v) return;
    board().words.push(v); Store.save(); App.render();
    const n = document.getElementById('mbWord'); if (n) n.focus();
  });

  // перетаскивание файлов с компьютера прямо на доску
  document.addEventListener('dragover', e => {
    if (e.target.closest && e.target.closest('#mbBoard') && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault();
  });
  document.addEventListener('drop', e => {
    if (!(e.target.closest && e.target.closest('#mbBoard')) || !e.dataTransfer.files.length) return;
    e.preventDefault(); addFiles([...e.dataTransfer.files]);
  });

  Pages.moodboard = { view, after };
})();