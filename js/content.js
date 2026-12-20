(function () {
  'use strict';
  window.Pages = window.Pages || {};
  const { esc, iso, parse, addDays, fmtDate, MONTHS } = U;

  const STATUSES = [['idea', 'Идея'], ['script', 'Сценарий'], ['shoot', 'Съёмка'], ['edit', 'Монтаж'], ['ready', 'Готово'], ['posted', 'Опубликовано']];
  const PLAT = ['TikTok', 'Instagram', 'YouTube', 'Pinterest', 'Блог', 'Другое'];
  const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

  const list = () => { const c = (Store.state.content = Store.state.content || {}); return (c.items = c.items || []); };
  let view_ = 'board', cal = iso(new Date());
  const byDate = (a, b) => (a.date || '9999').localeCompare(b.date || '9999');

  function setStatus(it, st) {
    it.status = st;
    it.postedAt = st === 'posted' ? (it.postedAt || iso(new Date())) : null;
  }

  function card(i) {
    const today = iso(new Date());
    const od = i.date && i.date < today && i.status !== 'posted';
    return `<div class="ccard st-${i.status}" draggable="true" data-act="c-edit" data-id="${i.id}">
      <b>${esc(i.title)}</b>
      <div class="cm">${i.platform ? `<span class="pl">${esc(i.platform)}</span>` : ''}
        ${i.date ? `<span class="dt${od ? ' od' : ''}">${fmtDate(i.date)}</span>` : ''}
        ${i.script ? '<span class="pl">сценарий</span>' : ''}</div>
      <div class="cmv"><button data-act="c-prev" data-id="${i.id}" title="Назад по этапам">‹</button><button data-act="c-next" data-id="${i.id}" title="Дальше по этапам">›</button></div>
    </div>`;
  }

  function board() {
    const its = list();
    return `<div class="kan">${STATUSES.map(([k, l]) => {
      const col = its.filter(i => i.status === k).sort(byDate);
      return `<section class="kcol" data-col="${k}">
        <div class="kh"><span>${l}<i>${col.length}</i></span><button data-act="c-new" data-status="${k}" title="Добавить">+</button></div>
        ${col.map(card).join('')}</section>`;
    }).join('')}</div>`;
  }

  function calendar() {
    const d = parse(cal), y = d.getFullYear(), m = d.getMonth(), today = iso(new Date());
    const first = new Date(y, m, 1), offset = (first.getDay() + 6) % 7, dim = new Date(y, m + 1, 0).getDate();
    const cells = Math.ceil((offset + dim) / 7) * 7, start = addDays(first, -offset);
    let html = WD.map(w => `<div class="mh">${w}</div>`).join('');
    for (let i = 0; i < cells; i++) {
      const c = addDays(start, i), ds = iso(c);
      const its = list().filter(x => x.date === ds);
      html += `<div class="mc${c.getMonth() !== m ? ' other' : ''}${ds === today ? ' today' : ''}" data-act="c-new" data-date="${ds}">
        <b>${c.getDate()}</b>
        ${its.map(x => `<div class="cchip st-${x.status}" data-act="c-edit" data-id="${x.id}">${esc(x.title)}</div>`).join('')}</div>`;
    }
    return `<div class="nav-d" style="margin:0 0 12px"><button data-act="c-cal" data-n="-1">‹</button><button data-act="c-calnow">Сегодня</button><button data-act="c-cal" data-n="1">›</button>
      <span class="calt">${MONTHS[m]} ${y}</span></div><div class="month">${html}</div>`;
  }

  function view() {
    const its = list(), month = iso(new Date()).slice(0, 7);
    const posted = its.filter(i => i.status === 'posted' && (i.postedAt || i.date || '').startsWith(month)).length;
    const inWork = its.filter(i => ['script', 'shoot', 'edit', 'ready'].includes(i.status)).length;
    const ideas = its.filter(i => i.status === 'idea').length;
    const tabs = [['board', 'Доска'], ['cal', 'Календарь']];
    return `<div class="pg-head"><h1>Контент</h1>
        <div class="tabs">${tabs.map(t => `<button class="${view_ === t[0] ? 'on' : ''}" data-act="c-view" data-v="${t[0]}">${t[1]}</button>`).join('')}</div>
        <button class="btn" data-act="c-new" data-status="idea">+ Новая идея</button></div>
      <p class="sub">Опубликовано в этом месяце: ${posted} · в работе: ${inWork} · идей в запасе: ${ideas}</p>
      ${view_ === 'board' ? board() : calendar()}`;
  }

  function openForm(it, preset) {
    const isNew = !it;
    Modal.open({
      wide: true,
      title: isNew ? 'Новая идея' : 'Контент',
      fields: [
        { name: 'title', label: 'Название', required: true, placeholder: 'О чём ролик или пост' },
        { name: 'platform', label: 'Площадка', type: 'select', options: PLAT.map(p => [p, p]) },
        { name: 'status', label: 'Этап', type: 'select', options: STATUSES },
        { name: 'date', label: 'Дата публикации', type: 'date' },
        { name: 'hook', label: 'Идея и хук (первые секунды)', type: 'textarea', rows: 2 },
        { name: 'script', label: 'Сценарий', type: 'textarea', rows: 9 },
        { name: 'notes', label: 'Заметки: хештеги, музыка, референсы', type: 'textarea', rows: 3 }
      ],
      values: it || Object.assign({ platform: 'TikTok', status: 'idea' }, preset || {}),
      onSubmit: v => {
        const rec = it || { id: Store.uid(), created: Date.now() };
        Object.assign(rec, { title: v.title, platform: v.platform, status: v.status, date: v.date, hook: v.hook, script: v.script, notes: v.notes });
        rec.postedAt = rec.status === 'posted' ? (rec.postedAt || rec.date || iso(new Date())) : null;
        if (isNew) list().push(rec);
        Store.save(); App.render();
      },
      onDelete: isNew ? null : () => { Store.state.content.items = list().filter(x => x.id !== it.id); Store.save(); App.render(); }
    });
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act^="c-"]');
    if (!a) return;
    const act = a.dataset.act, it = list().find(x => x.id === a.dataset.id);
    if (act === 'c-new') { openForm(null, { status: a.dataset.status || 'idea', date: a.dataset.date || '' }); return; }
    if (act === 'c-view') view_ = a.dataset.v;
    else if (act === 'c-cal') { const d = parse(cal); cal = iso(new Date(d.getFullYear(), d.getMonth() + Number(a.dataset.n), 1)); }
    else if (act === 'c-calnow') cal = iso(new Date());
    else if (!it) return;
    else if (act === 'c-edit') { openForm(it); return; }
    else if (act === 'c-prev' || act === 'c-next') {
      const idx = STATUSES.findIndex(s => s[0] === it.status) + (act === 'c-next' ? 1 : -1);
      if (idx < 0 || idx >= STATUSES.length) return;
      setStatus(it, STATUSES[idx][0]); Store.save();
    }
    else return;
    App.render();
  });

  // перетаскивание карточек между колонками
  document.addEventListener('dragstart', e => {
    const c = e.target.closest && e.target.closest('.ccard');
    if (c) e.dataTransfer.setData('text/plain', 'content:' + c.dataset.id);
  });
  document.addEventListener('dragover', e => { if (e.target.closest && e.target.closest('[data-col]')) e.preventDefault(); });
  document.addEventListener('drop', e => {
    const col = e.target.closest && e.target.closest('[data-col]');
    if (!col) return;
    const t = e.dataTransfer.getData('text/plain');
    if (!t.startsWith('content:')) return;
    e.preventDefault();
    const it = list().find(x => x.id === t.slice(8));
    if (it) { setStatus(it, col.dataset.col); Store.save(); App.render(); }
  });

  Pages.content = { view };
})();