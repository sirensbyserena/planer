(function () {
  'use strict';
  window.Pages = window.Pages || {};
  const { esc, iso, parse, daysBetween, midnight, fmtDate } = U;

  const items = () => { const s = (Store.state.study = Store.state.study || {}); return (s.items = s.items || []); };
  let filter = 'all';
  const open = new Set();

  // успеваешь ли: сравниваем долю сделанных шагов с долей прошедшего времени
  function paceOf(it) {
    const steps = it.steps || [], total = steps.length, done = steps.filter(s => s.done).length;
    const pct = total ? done / total : 0, base = { pct, done, total };
    if (total && done === total) return { ...base, state: 'done' };
    if (!it.deadline) return { ...base, state: 'none' };
    const now = midnight(), end = parse(it.deadline), start = parse(it.start || iso(now));
    const left = daysBetween(now, end);
    if (left < 0) return { ...base, state: 'late', left };
    if (!total) return { ...base, state: 'none', left };
    const span = Math.max(1, daysBetween(start, end));
    const el = Math.min(span, Math.max(0, daysBetween(start, now)));
    return { ...base, state: pct + 0.05 >= el / span ? 'ok' : 'behind', left };
  }

  const LABEL = { ok: 'в графике', behind: 'отстаёшь', late: 'просрочено', done: 'готово' };

  function card(it) {
    const p = paceOf(it), steps = it.steps || [], isOpen = open.has(it.id);
    const next = steps.find(s => !s.done), pct = Math.round(p.pct * 100);
    let dl = '';
    if (it.deadline && p.state !== 'done' && p.left !== undefined) {
      dl = p.left < 0 ? `просрочено на ${-p.left} дн.` : p.left === 0 ? 'дедлайн сегодня' : p.left === 1 ? 'дедлайн завтра' : `до ${fmtDate(it.deadline)} · ${p.left} дн.`;
    }
    return `<article class="scard${p.state === 'done' ? ' fin' : ''}">
      <div class="s-top"><span class="badge kind">${it.kind === 'course' ? 'Курс' : 'Проект'}</span>
        ${LABEL[p.state] ? `<span class="badge ${p.state}">${LABEL[p.state]}</span>` : ''}
        <button class="gear" data-act="s-edit" data-id="${it.id}" title="Настроить">⋯</button></div>
      <h3>${esc(it.title)}</h3>
      ${it.where ? `<p class="sw">${esc(it.where)}</p>` : ''}
      <div class="rowl"><span>${p.done} из ${p.total} шагов</span><span>${pct}%</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      ${next && p.state !== 'done' ? `<p class="nx">Дальше: ${esc(next.t)}</p>` : ''}
      ${dl ? `<p class="dl">${dl}</p>` : ''}
      <button class="btn small ghost" data-act="s-open" data-id="${it.id}">${isOpen ? 'Свернуть' : 'Шаги и заметки'}</button>
      ${isOpen ? `<div class="steps">
        ${steps.map(s => `<div class="step${s.done ? ' done' : ''}">
          <button class="chk" data-act="s-step" data-id="${it.id}" data-sid="${s.id}">${s.done ? '✓' : ''}</button>
          <span class="stx">${esc(s.t)}</span>
          <button class="x" data-act="s-stepdel" data-id="${it.id}" data-sid="${s.id}">×</button></div>`).join('')}
        <form class="s-stepform" data-id="${it.id}"><input type="text" placeholder="+ Новый шаг" autocomplete="off"></form>
        ${it.note ? `<p class="hint">${esc(it.note)}</p>` : ''}</div>` : ''}
    </article>`;
  }

  function view() {
    const all = items();
    const rank = i => paceOf(i).state === 'done' ? 1 : 0;
    const shown = all.filter(i => filter === 'all' || i.kind === filter)
      .sort((a, b) => rank(a) - rank(b) || (a.deadline || '9999').localeCompare(b.deadline || '9999'));
    const states = all.map(i => paceOf(i).state);
    const tabs = [['all', 'Все'], ['course', 'Курсы'], ['project', 'Проекты']];
    return `<div class="pg-head"><h1>Учёба</h1>
        <div class="tabs">${tabs.map(t => `<button class="${filter === t[0] ? 'on' : ''}" data-act="s-filter" data-f="${t[0]}">${t[1]}</button>`).join('')}</div>
        <button class="btn" data-act="s-new">+ Добавить</button></div>
      <p class="sub">В работе: ${states.filter(s => s !== 'done').length} · завершено: ${states.filter(s => s === 'done').length} · отстают или просрочены: ${states.filter(s => s === 'behind' || s === 'late').length}</p>
      ${shown.length ? `<div class="sgrid">${shown.map(card).join('')}</div>`
        : '<div class="mb-empty">Здесь появятся курсы и учебные проекты с шагами и дедлайнами.</div>'}`;
  }

  function openForm(it) {
    const isNew = !it;
    const fields = [
      { name: 'kind', label: 'Тип', type: 'select', options: [['course', 'Курс'], ['project', 'Учебный проект']] },
      { name: 'title', label: 'Название', required: true },
      { name: 'where', label: 'Где или какой предмет', placeholder: 'Например, Udemy' },
      { name: 'start', label: 'Начало', type: 'date' },
      { name: 'deadline', label: 'Дедлайн (необязательно)', type: 'date' }
    ];
    if (isNew) fields.push({ name: 'stepsText', label: 'Шаги: модули или этапы, по одному в строке', type: 'textarea', rows: 5 });
    fields.push({ name: 'note', label: 'Заметка', type: 'textarea', rows: 2 });
    Modal.open({
      title: isNew ? 'Новый курс или проект' : 'Редактировать',
      fields,
      values: it || { kind: 'course', start: iso(new Date()) },
      onSubmit: v => {
        const rec = it || { id: Store.uid(), steps: [], created: Date.now() };
        Object.assign(rec, { kind: v.kind, title: v.title, where: v.where, start: v.start || iso(new Date()), deadline: v.deadline, note: v.note });
        if (isNew) {
          rec.steps = (v.stepsText || '').split('\n').map(s => s.trim()).filter(Boolean).map(t => ({ id: Store.uid(), t, done: false }));
          items().push(rec);
        }
        Store.save(); App.render();
      },
      onDelete: isNew ? null : () => { Store.state.study.items = items().filter(x => x.id !== it.id); Store.save(); App.render(); }
    });
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act^="s-"]');
    if (!a) return;
    const act = a.dataset.act, id = a.dataset.id, it = items().find(x => x.id === id);
    if (act === 's-new') { openForm(null); return; }
    if (act === 's-filter') filter = a.dataset.f;
    else if (!it) return;
    else if (act === 's-edit') { openForm(it); return; }
    else if (act === 's-open') { if (open.has(id)) open.delete(id); else open.add(id); }
    else if (act === 's-step') { const st = it.steps.find(s => s.id === a.dataset.sid); if (st) st.done = !st.done; Store.save(); }
    else if (act === 's-stepdel') { it.steps = it.steps.filter(s => s.id !== a.dataset.sid); Store.save(); }
    else return;
    App.render();
  });

  document.addEventListener('submit', e => {
    const f = e.target;
    if (!f.classList || !f.classList.contains('s-stepform')) return;
    e.preventDefault();
    const it = items().find(x => x.id === f.dataset.id), v = f.querySelector('input').value.trim();
    if (!it || !v) return;
    (it.steps = it.steps || []).push({ id: Store.uid(), t: v, done: false });
    Store.save(); App.render();
    const n = document.querySelector(`.s-stepform[data-id="${f.dataset.id}"] input`);
    if (n) n.focus();
  });

  Pages.study = { view, paceOf };
})();