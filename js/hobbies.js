(function () {
  'use strict';
  window.Pages = window.Pages || {};
  const { esc, iso, addDays, startOfWeek } = U;

  const list = () => (Store.state.hobbies = Store.state.hobbies || []);
  const find = id => list().find(h => h.id === id);
  const hrs = m => (Math.round(m / 6) / 10).toString().replace('.', ',');

  function stats(h) {
    const logs = h.logs || {}, year = new Date().getFullYear() + '-';
    const dates = Object.keys(logs).filter(d => d.startsWith(year));
    const minutes = dates.reduce((s, d) => s + (logs[d] || 0), 0);
    let streak = 0, d = new Date();
    if (logs[iso(d)] === undefined) d = addDays(d, -1);
    while (logs[iso(d)] !== undefined) { streak++; d = addDays(d, -1); }
    const ws = startOfWeek(new Date());
    let week = 0;
    for (let i = 0; i < 7; i++) if (logs[iso(addDays(ws, i))] !== undefined) week++;
    return { daysYear: dates.length, minutes, streak, week };
  }

  function heat(h) {
    const logs = h.logs || {}, today = iso(new Date());
    const start = addDays(startOfWeek(new Date()), -14 * 7);
    let cells = '';
    for (let i = 0; i < 15 * 7; i++) {
      const ds = iso(addDays(start, i));
      if (ds > today) { cells += '<i class="hc fut"></i>'; continue; }
      const v = logs[ds];
      const lvl = v === undefined ? '' : v >= 60 ? ' l3' : v >= 30 ? ' l2' : ' l1';
      cells += `<i class="hc${lvl}${ds === today ? ' now' : ''}" data-act="h-day" data-id="${h.id}" data-date="${ds}" title="${ds}${v ? ' · ' + v + ' мин' : ''}"></i>`;
    }
    return `<div class="heat">${cells}</div>`;
  }

  function card(h) {
    const s = stats(h), today = iso(new Date()), c = h.course;
    const doneToday = (h.logs || {})[today] !== undefined;
    return `<article class="hcard">
      <div class="h-top"><div class="h-ico">${esc(h.emoji || '✨')}</div>
        <div><h3>${esc(h.name)}</h3>${h.note ? `<p>${esc(h.note)}</p>` : ''}</div>
        <button class="gear" data-act="h-edit" data-id="${h.id}" title="Настроить">⋯</button></div>
      ${heat(h)}
      <div class="h-stats">
        <div><b>${s.daysYear}</b><span>дней в году</span></div>
        <div><b>${hrs(s.minutes)}</b><span>часов</span></div>
        <div><b>${s.streak}</b><span>дней подряд</span></div></div>
      ${h.goal ? `<div><div class="rowl"><span>Эта неделя</span><span>${s.week} из ${h.goal}</span></div>
        <div class="bar"><i style="width:${Math.min(100, s.week / h.goal * 100)}%"></i></div></div>` : ''}
      ${c ? `<div><div class="rowl"><span>Курс: ${c.done} из ${c.total} ${esc(c.unit)}</span>
        <span class="stepper"><button data-act="h-prog" data-id="${h.id}" data-d="-1">−</button><button data-act="h-prog" data-id="${h.id}" data-d="1">+</button></span></div>
        <div class="bar"><i style="width:${c.total ? c.done / c.total * 100 : 0}%"></i></div></div>` : ''}
      <div class="h-actions">
        <button class="btn small${doneToday ? ' ghost' : ''}" data-act="h-today" data-id="${h.id}">${doneToday ? '✓ Сегодня сделано' : 'Отметить сегодня'}</button>
        <button class="btn small ghost" data-act="h-min" data-id="${h.id}">+ минуты</button></div>
    </article>`;
  }

  function view() {
    const hs = list();
    return `<div class="pg-head"><h1>Хобби</h1><button class="btn" data-act="h-new">+ Новое хобби</button></div>
      <p class="sub">То, что ты практикуешь регулярно. Тап по квадратику отмечает день.</p>
      ${hs.length ? `<div class="hgrid">${hs.map(card).join('')}</div>`
        : '<div class="mb-empty">Пока нет ни одного хобби. Добавь первое, например «Португальский» или «Дизайн в Canva».</div>'}`;
  }

  function openForm(h) {
    const isNew = !h, c = (h && h.course) || {};
    Modal.open({
      title: isNew ? 'Новое хобби' : 'Настройки хобби',
      fields: [
        { name: 'name', label: 'Название', required: true, placeholder: 'Например, Португальский' },
        { name: 'emoji', label: 'Значок (эмодзи)', placeholder: '✨' },
        { name: 'note', label: 'Над чем работаешь', placeholder: 'Например, заказ еды и вопросы на улице' },
        { name: 'goal', label: 'Цель: сколько раз в неделю (0 — без цели)', type: 'number' },
        { name: 'total', label: 'Курс: сколько всего уроков или модулей (0 — без курса)', type: 'number' },
        { name: 'done', label: 'Курс: сколько уже пройдено', type: 'number' },
        { name: 'unit', label: 'Как называем шаги курса', placeholder: 'уроков' }
      ],
      values: { name: h && h.name, emoji: h && h.emoji, note: h && h.note, goal: h ? h.goal || 0 : 3, total: c.total || 0, done: c.done || 0, unit: c.unit || '' },
      onSubmit: v => {
        const total = Math.max(0, parseInt(v.total) || 0);
        const done = Math.min(total, Math.max(0, parseInt(v.done) || 0));
        const data = {
          name: v.name, emoji: v.emoji || '✨', note: v.note,
          goal: Math.min(7, Math.max(0, parseInt(v.goal) || 0)),
          course: total ? { total, done, unit: v.unit || 'шагов' } : null
        };
        if (isNew) list().push(Object.assign({ id: Store.uid(), logs: {}, created: Date.now() }, data));
        else Object.assign(h, data);
        Store.save(); App.render();
      },
      onDelete: isNew ? null : () => { Store.state.hobbies = list().filter(x => x.id !== h.id); Store.save(); App.render(); }
    });
  }

  function toggle(h, ds) {
    if (ds > iso(new Date())) return;
    if (h.logs[ds] === undefined) h.logs[ds] = 0; else delete h.logs[ds];
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act^="h-"]');
    if (!a) return;
    const act = a.dataset.act, today = iso(new Date());
    if (act === 'h-new') { openForm(null); return; }
    const h = find(a.dataset.id);
    if (!h) return;
    h.logs = h.logs || {};
    if (act === 'h-edit') { openForm(h); return; }
    else if (act === 'h-today') toggle(h, today);
    else if (act === 'h-day') toggle(h, a.dataset.date);
    else if (act === 'h-min') {
      const v = prompt('Сколько минут ты сегодня занималась?', '30');
      const n = v === null ? 0 : parseInt(v);
      if (!(n > 0)) return;
      h.logs[today] = (h.logs[today] || 0) + n;
    }
    else if (act === 'h-prog') {
      if (!h.course) return;
      h.course.done = Math.min(h.course.total, Math.max(0, h.course.done + Number(a.dataset.d)));
    }
    else return;
    Store.save(); App.render();
  });

  Pages.hobbies = { view };
})();