(function () {
  'use strict';
  window.Pages = window.Pages || {};

  const LIMIT = 100;
  let filter = 'all';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const list = () => (Store.state.wishes = Store.state.wishes || []);

  function view() {
    const w = list(), done = w.filter(x => x.done).length;
    const tabs = [['all', 'Все'], ['open', 'Мечтаю'], ['done', 'Исполнено']];
    const rows = w.map((x, i) => ({ x, n: i + 1 }))
      .filter(o => filter === 'all' || (filter === 'done') === o.x.done);

    const items = rows.map(({ x, n }) => `
      <div class="wish${x.done ? ' done' : ''}">
        <span class="wn">${n}</span>
        <button class="chk" data-act="w-toggle" data-id="${x.id}" aria-label="Исполнено">${x.done ? '✓' : ''}</button>
        <span class="wt" data-act="w-edit" data-id="${x.id}">${esc(x.text)}</span>
        ${x.done && x.doneAt ? `<span class="wd">${new Date(x.doneAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</span>` : ''}
        <button class="x" data-act="w-del" data-id="${x.id}" title="Удалить">×</button>
      </div>`).join('');

    const form = w.length < LIMIT
      ? `<form id="wishForm" class="wadd"><input id="wishInput" type="text" placeholder="Желание №${w.length + 1}…" autocomplete="off"><button class="btn">Добавить</button></form>`
      : `<p class="hint">Все 100 желаний записаны ✨ Теперь самое интересное: исполнять.</p>`;

    return `<h1>100 желаний</h1>
      <p class="sub">Всё, чего тебе хочется. Исполнилось — поставь галочку.</p>
      <div class="wprog"><b>${done} из ${LIMIT}</b><div class="bar"><i style="width:${done}%"></i></div></div>
      ${form}
      <div class="tabs wtabs">${tabs.map(t => `<button class="${filter === t[0] ? 'on' : ''}" data-act="w-filter" data-f="${t[0]}">${t[1]}</button>`).join('')}</div>
      <section class="card">${items ? `<div class="wlist">${items}</div>` : '<p class="empty">Здесь пока пусто. Впиши первое желание сверху.</p>'}</section>`;
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act^="w-"]');
    if (!a) return;
    const act = a.dataset.act, w = list(), x = w.find(i => i.id === a.dataset.id);
    if (act === 'w-filter') filter = a.dataset.f;
    else if (act === 'w-toggle' && x) {
      x.done = !x.done;
      x.doneAt = x.done ? Date.now() : null;
      if (x.done) App.toast('Желание исполнено ✨');
      Store.save();
    }
    else if (act === 'w-edit' && x) {
      const v = prompt('Желание', x.text);
      if (v === null || !v.trim()) return;
      x.text = v.trim(); Store.save();
    }
    else if (act === 'w-del' && x) {
      if (!confirm('Удалить это желание?')) return;
      Store.state.wishes = w.filter(i => i.id !== x.id); Store.save();
    }
    else return;
    App.render();
  });

  document.addEventListener('submit', e => {
    if (e.target.id !== 'wishForm') return;
    e.preventDefault();
    const inp = document.getElementById('wishInput'), v = inp.value.trim();
    if (!v || list().length >= LIMIT) return;
    list().push({ id: Store.uid(), text: v, done: false, doneAt: null, created: Date.now() });
    Store.save(); App.render();
    const n = document.getElementById('wishInput'); if (n) n.focus();
  });

  Pages.wishes = { view };
})();