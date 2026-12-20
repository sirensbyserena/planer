(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const MONTHS = ['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
  const WD = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];

  const NAV = [
    { group: 'Продуктивность', items: [
      { id: 'home', label: 'Главная', ready: true },
      { id: 'plan', label: 'План', ready: true } ] },
    { group: 'Видение', items: [
      { id: 'wishes', label: '100 желаний', ready: true },
      { id: 'moodboard', label: 'Мудборд', ready: true } ] },
       { group: 'Рефлексия', items: [
      { id: 'diary', label: 'Дневник', ready: true },
      { id: 'reports', label: 'Сводки', ready: true } ] },
    { group: 'Развитие', items: [
      { id: 'hobbies', label: 'Хобби', ready: true },
      { id: 'study', label: 'Учёба', ready: true },
      { id: 'content', label: 'Контент', ready: true } ] }
  ];

  // ---------- даты ----------
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const startOfWeek = d => addDays(d, -((d.getDay() + 6) % 7));
  const fmtLong = d => d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtShort = d => d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- состояние интерфейса ----------
  let UI = Object.assign({ page: 'home', mode: 'week' }, JSON.parse(localStorage.getItem('planner_ui') || '{}'));
  UI.cursor = iso(new Date());
  const saveUI = () => localStorage.setItem('planner_ui', JSON.stringify({ page: UI.page, mode: UI.mode }));
  const cur = () => parse(UI.cursor);

  // ---------- данные ----------
  const findTask = id => Store.state.tasks.find(t => t.id === id);
  const tasksOn = ds => Store.state.tasks
    .filter(t => t.date === ds)
    .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99') || a.created - b.created);

  function addTask(title, date, time) {
    title = title.trim();
    if (!title) return;
    Store.state.tasks.push({ id: Store.uid(), title, date, time: time || null, done: false, created: Date.now() });
    Store.save();
  }

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 1800);
  }

  // ---------- шаблоны ----------
  function taskHtml(t) {
    return `<div class="task${t.done ? ' done' : ''}" draggable="true" data-id="${t.id}">
      <button class="chk" data-act="toggle" data-id="${t.id}" aria-label="Готово">${t.done ? '✓' : ''}</button>
      <span class="tt" data-act="edit" data-id="${t.id}">${t.time ? `<i class="tm">${t.time}</i>` : ''}${esc(t.title)}</span>
      <span class="tools">
        <button data-act="move" data-id="${t.id}" data-dir="-1" title="На день раньше">‹</button>
        <button data-act="move" data-id="${t.id}" data-dir="1" title="На день позже">›</button>
        <button data-act="del" data-id="${t.id}" title="Удалить">×</button>
      </span></div>`;
  }

  const addForm = (ds, withTime) =>
    `<form class="add" data-date="${ds}"><input type="text" placeholder="+ Добавить" autocomplete="off">${withTime ? '<input class="ti" type="time">' : ''}</form>`;

  // ---------- главная ----------
  function homeView() {
    const today = iso(new Date()), s = Store.state;
    const todays = tasksOn(today);
    const over = s.tasks.filter(t => t.date && t.date < today && !t.done).sort((a, b) => a.date.localeCompare(b.date));
    return `<h1>Привет!</h1><p class="sub">${fmtLong(new Date())}</p>
    <div class="cards">
      <section class="card"><h3>Сегодня <span class="cnt">${todays.filter(t => t.done).length}/${todays.length}</span></h3>
        ${todays.map(taskHtml).join('') || '<p class="empty">Пока ничего не запланировано</p>'}
        ${addForm(today, true)}</section>
      <section class="card"><h3>Просрочено <span class="cnt">${over.length}</span></h3>
        ${over.map(t => `<div class="task"><span class="tt">${esc(t.title)} <i class="tm">${fmtShort(parse(t.date))}</i></span>
          <span class="tools always"><button data-act="totoday" data-id="${t.id}">на сегодня</button><button data-act="del" data-id="${t.id}">×</button></span></div>`).join('') || '<p class="empty">Всё в срок ✓</p>'}</section>
      <section class="card"><h3>Входящие мысли <span class="cnt">${s.inbox.length}</span></h3>
        ${s.inbox.map(i => `<div class="task"><span class="tt">${esc(i.text)}</span>
          <span class="tools always"><button data-act="inbox2task" data-id="${i.id}">в задачу</button><button data-act="inboxdel" data-id="${i.id}">×</button></span></div>`).join('') || '<p class="empty">Пусто. Записывай мысли в строку сверху.</p>'}</section>
    </div>`;
  }

  // ---------- план ----------
  function planTitle() {
    const d = cur();
    if (UI.mode === 'day') return fmtLong(d);
    if (UI.mode === 'week') { const s = startOfWeek(d); return fmtShort(s) + ' – ' + fmtShort(addDays(s, 6)) + ' ' + addDays(s, 6).getFullYear(); }
    if (UI.mode === 'month') return MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    return String(d.getFullYear());
  }

  function planView() {
    const modes = [['day', 'День'], ['week', 'Неделя'], ['month', 'Месяц'], ['year', 'Год']];
    const head = `<div class="plan-head">
      <h1>План</h1>
      <div class="tabs">${modes.map(m => `<button class="${UI.mode === m[0] ? 'on' : ''}" data-act="mode" data-mode="${m[0]}">${m[1]}</button>`).join('')}</div>
      <div class="nav-d"><button data-act="step" data-n="-1">‹</button><button data-act="today">Сегодня</button><button data-act="step" data-n="1">›</button></div>
    </div><p class="sub cap">${planTitle()}</p>`;
    const body = { day: dayView, week: weekView, month: monthView, year: yearView }[UI.mode]();
    return head + body;
  }

  function dayView() {
    const ds = UI.cursor, ts = tasksOn(ds);
    let rows = '';
    for (let h = 6; h <= 23; h++) {
      const inH = ts.filter(t => t.time && Math.min(23, Math.max(6, parseInt(t.time))) === h);
      rows += `<div class="hr"><span class="hl">${pad(h)}:00</span>
        <div class="hc" data-act="slot" data-hour="${h}">${inH.map(t => `<div class="blk${t.done ? ' done' : ''}">${t.time} ${esc(t.title)}</div>`).join('')}</div></div>`;
    }
    return `<div class="daywrap">
      <section class="card"><h3>Расписание дня</h3><p class="hint">Нажми на час, чтобы добавить дело</p><div class="sched">${rows}</div></section>
      <section class="card" data-drop="${ds}"><h3>Задачи <span class="cnt">${ts.filter(t => t.done).length}/${ts.length}</span></h3>
        ${ts.map(taskHtml).join('') || '<p class="empty">Пока пусто</p>'}${addForm(ds, true)}</section></div>`;
  }

  function weekView() {
    const start = startOfWeek(cur()), today = iso(new Date());
    let cols = '';
    for (let i = 0; i < 7; i++) {
      const d = addDays(start, i), ds = iso(d), ts = tasksOn(ds);
      cols += `<section class="col${ds === today ? ' today' : ''}" data-drop="${ds}">
        <div class="col-h" data-act="goday" data-date="${ds}"><span>${WD[i]}</span><b>${d.getDate()}</b></div>
        ${ts.map(taskHtml).join('')}${addForm(ds, false)}</section>`;
    }
    return `<div class="week">${cols}</div>`;
  }

  function monthView() {
    const d = cur(), y = d.getFullYear(), m = d.getMonth(), today = iso(new Date());
    const first = new Date(y, m, 1), offset = (first.getDay() + 6) % 7;
    const dim = new Date(y, m + 1, 0).getDate();
    const cells = Math.ceil((offset + dim) / 7) * 7, start = addDays(first, -offset);
    let html = WD.map(w => `<div class="mh">${w}</div>`).join('');
    for (let i = 0; i < cells; i++) {
      const c = addDays(start, i), ds = iso(c), ts = tasksOn(ds);
      html += `<div class="mc${c.getMonth() !== m ? ' other' : ''}${ds === today ? ' today' : ''}" data-act="goday" data-date="${ds}">
        <b>${c.getDate()}</b>
        ${ts.slice(0, 3).map(t => `<div class="mini${t.done ? ' done' : ''}">${esc(t.title)}</div>`).join('')}
        ${ts.length > 3 ? `<div class="more">+${ts.length - 3} ещё</div>` : ''}</div>`;
    }
    return `<div class="month">${html}</div>`;
  }

  function yearView() {
    const y = cur().getFullYear(), todayM = iso(new Date()).slice(0, 7);
    let html = '';
    for (let m = 0; m < 12; m++) {
      const key = y + '-' + pad(m + 1);
      const ts = Store.state.tasks.filter(t => t.date && t.date.startsWith(key));
      const done = ts.filter(t => t.done).length, pct = ts.length ? Math.round(done / ts.length * 100) : 0;
      html += `<section class="ycard${key === todayM ? ' today' : ''}" data-act="gomonth" data-date="${key}-01">
        <h3>${MONTHS[m]}</h3>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <p>${ts.length ? `${done} из ${ts.length} · ${pct}%` : 'нет задач'}</p></section>`;
    }
    return `<div class="year">${html}</div>`;
  }

  // ---------- каркас ----------
  function renderSidebar() {
    $('#sidebar').innerHTML = `<div class="brand">Мой планер</div>` +
      NAV.map(g => `<div class="grp">${g.group}</div>` + g.items.map(i =>
        `<a href="#" class="nav${UI.page === i.id ? ' on' : ''}${i.ready ? '' : ' soon'}" data-act="page" data-page="${i.id}">${i.label}${i.ready ? '' : '<small>скоро</small>'}</a>`).join('')).join('') +
      `<div id="syncBox"></div>`;
    Sync.paint();
  }

    function renderMain() {
    let html;
    if (UI.page === 'home') html = homeView();
    else if (UI.page === 'plan') html = planView();
    else if (window.Pages && Pages[UI.page]) html = Pages[UI.page].view();
    else {
      const item = NAV.flatMap(g => g.items).find(i => i.id === UI.page);
      html = `<h1>${item.label}</h1><p class="sub">Этот раздел появится на этапе ${item.stage}.</p>`;
    }
    $('#main').innerHTML = html;
    if (window.Pages && Pages[UI.page] && Pages[UI.page].after) Pages[UI.page].after();
  }

  function render(focusDate) {
    renderSidebar(); renderMain();
    if (focusDate) { const i = document.querySelector(`form.add[data-date="${focusDate}"] input[type=text]`); if (i) i.focus(); }
  }

  function step(n) {
    const d = cur();
    if (UI.mode === 'day') UI.cursor = iso(addDays(d, n));
    else if (UI.mode === 'week') UI.cursor = iso(addDays(d, 7 * n));
    else if (UI.mode === 'month') UI.cursor = iso(new Date(d.getFullYear(), d.getMonth() + n, 1));
    else UI.cursor = iso(new Date(d.getFullYear() + n, d.getMonth(), 1));
  }

  function pickImport() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json';
    i.onchange = () => Store.importFile(i.files[0]).then(() => { render(); toast('Импортировано'); }).catch(() => toast('Не удалось прочитать файл'));
    i.click();
  }

  // ---------- события ----------
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    const act = a.dataset.act, id = a.dataset.id, t = id && findTask(id);
    if (act === 'page') {
      e.preventDefault();
      UI.page = a.dataset.page; saveUI(); document.body.classList.remove('menu-open');
    }
    else if (act === 'mode') { UI.mode = a.dataset.mode; saveUI(); }
    else if (act === 'step') step(Number(a.dataset.n));
    else if (act === 'today') UI.cursor = iso(new Date());
    else if (act === 'goday') { UI.page = 'plan'; UI.mode = 'day'; UI.cursor = a.dataset.date; saveUI(); }
    else if (act === 'gomonth') { UI.mode = 'month'; UI.cursor = a.dataset.date; saveUI(); }
    else if (act === 'toggle' && t) { t.done = !t.done; Store.save(); }
    else if (act === 'del' && t) { Store.state.tasks = Store.state.tasks.filter(x => x.id !== id); Store.save(); }
    else if (act === 'move' && t) { t.date = iso(addDays(parse(t.date || iso(new Date())), Number(a.dataset.dir))); Store.save(); }
    else if (act === 'totoday' && t) { t.date = iso(new Date()); Store.save(); }
    else if (act === 'edit' && t) {
      const v = prompt('Название задачи', t.title);
      if (v !== null && v.trim()) { t.title = v.trim(); Store.save(); }
    }
    else if (act === 'slot') {
      const h = pad(Number(a.dataset.hour)) + ':00';
      const v = prompt('Что запланировать на ' + h + '?');
      if (v && v.trim()) addTask(v, UI.cursor, h);
    }
    else if (act === 'inbox2task') {
      const it = Store.state.inbox.find(x => x.id === id);
      if (it) { addTask(it.text, iso(new Date())); Store.state.inbox = Store.state.inbox.filter(x => x.id !== id); Store.save(); toast('Добавлено в сегодня'); }
    }
    else if (act === 'inboxdel') { Store.state.inbox = Store.state.inbox.filter(x => x.id !== id); Store.save(); }
    else if (act === 'login') { Sync.login(); return; }
    else if (act === 'logout') { Sync.logout(); return; }
    else if (act === 'export') { Store.exportFile(); return; }
    else if (act === 'import') { pickImport(); return; }
    else return;
    render();
  });

  document.addEventListener('submit', e => {
    const f = e.target;
    e.preventDefault();
    if (f.id === 'capture') {
      const inp = $('#captureInput'), v = inp.value.trim();
      if (!v) return;
      Store.state.inbox.unshift({ id: Store.uid(), text: v, created: Date.now() });
      Store.save(); inp.value = ''; toast('Сохранено во «Входящие»');
      if (UI.page === 'home') render();
      return;
    }
    if (f.classList.contains('add')) {
      const inp = f.querySelector('input[type=text]'), ti = f.querySelector('.ti');
      addTask(inp.value, f.dataset.date, ti && ti.value ? ti.value : null);
      render(f.dataset.date);
    }
  });

  // перетаскивание задач между днями (компьютер); на планшете есть кнопки ‹ ›
  document.addEventListener('dragstart', e => {
    const t = e.target.closest && e.target.closest('.task[data-id]');
    if (t) e.dataTransfer.setData('text/plain', t.dataset.id);
  });
  document.addEventListener('dragover', e => { if (e.target.closest && e.target.closest('[data-drop]')) e.preventDefault(); });
  document.addEventListener('drop', e => {
    const z = e.target.closest && e.target.closest('[data-drop]');
    if (!z) return;
    e.preventDefault();
    const t = findTask(e.dataTransfer.getData('text/plain'));
    if (t) { t.date = z.dataset.drop; Store.save(); render(); }
  });

  $('#menuBtn').addEventListener('click', () => document.body.classList.toggle('menu-open'));

    window.App = { render, toast };
  // ---------- запуск ----------
  Store.load();
  Store.on(src => { if (src === 'remote') render(); });
  Sync.init();
  render();
})();