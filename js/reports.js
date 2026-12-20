(function () {
  'use strict';
  window.Pages = window.Pages || {};
  const { esc, iso, parse, pad, daysBetween, midnight, fmtDate, MONTHS } = U;

  let mode = 'month', cursor = iso(new Date());

  function period() {
    const d = parse(cursor), y = d.getFullYear(), m = d.getMonth();
    const month = mode === 'month';
    const start = month ? new Date(y, m, 1) : new Date(y, 0, 1);
    const end = month ? new Date(y, m + 1, 0) : new Date(y, 11, 31);
    return { start, end, y, m, a: iso(start), b: iso(end), label: month ? MONTHS[m] + ' ' + y : String(y) };
  }
  const inP = (s, p) => !!s && s >= p.a && s <= p.b;

  // ---------- графики ----------
  function lineSvg(plan, done) {
    const W = 640, H = 220, L = 30, R = 10, T = 12, B = 26, n = plan.length, max = Math.max(1, plan[n - 1]);
    const x = i => L + (n === 1 ? 0 : i * (W - L - R) / (n - 1));
    const y = v => T + (H - T - B) * (1 - v / max);
    const path = arr => arr.reduce((s, v, i) => v === null ? s : s + (s ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1) + ' ', '');
    let g = '';
    for (let k = 0; k <= 4; k++) {
      const v = max * k / 4, yy = y(v);
      g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#e5e7eb"/><text x="${L - 6}" y="${yy + 4}" text-anchor="end" font-size="10" fill="#6b7280">${Math.round(v)}</text>`;
    }
    for (let i = 0; i < n; i++) {
      const dn = i + 1;
      if (dn === 1 || dn % 5 === 0 || i === n - 1) g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#6b7280">${dn}</text>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" class="rchart" role="img" aria-label="План и факт по дням">${g}
      <path d="${path(plan)}" fill="none" stroke="#b6bcc6" stroke-width="2.5"/>
      <path d="${path(done)}" fill="none" stroke="#3b6fd4" stroke-width="2.5"/></svg>`;
  }

  function barsSvg(plan, done) {
    const W = 640, H = 220, L = 30, R = 10, T = 12, B = 26, n = 12, max = Math.max(1, ...plan);
    const gw = (W - L - R) / n, bw = Math.min(18, gw / 2 - 3);
    const h = v => (H - T - B) * v / max;
    let g = '';
    for (let k = 0; k <= 4; k++) {
      const v = max * k / 4, yy = H - B - h(v);
      g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#e5e7eb"/><text x="${L - 6}" y="${yy + 4}" text-anchor="end" font-size="10" fill="#6b7280">${Math.round(v)}</text>`;
    }
    for (let m = 0; m < n; m++) {
      const cx = L + gw * m + gw / 2;
      g += `<rect x="${cx - bw - 1}" y="${H - B - h(plan[m])}" width="${bw}" height="${h(plan[m])}" rx="3" fill="#cfd4dc"/>
            <rect x="${cx + 1}" y="${H - B - h(done[m])}" width="${bw}" height="${h(done[m])}" rx="3" fill="#3b6fd4"/>
            <text x="${cx}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#6b7280">${MONTHS[m].slice(0, 3)}</text>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" class="rchart" role="img" aria-label="План и факт по месяцам">${g}</svg>`;
  }

  function verdict(p, today, due, doneN) {
    if (p.a > today) return { cls: '', title: 'Период ещё впереди', text: 'Задачи на этот период пока не наступили.' };
    if (!due.length) return { cls: '', title: 'Пока пусто', text: 'В этом периоде нет запланированных задач.' };
    const pct = doneN / due.length * 100, tail = `Выполнено ${doneN} из ${due.length} задач, срок которых уже наступил.`;
    if (pct >= 80) return { cls: 'ok', title: 'Ты успеваешь', text: tail };
    if (pct >= 50) return { cls: 'mid', title: 'Немного отстаёшь', text: tail };
    return { cls: 'low', title: 'Нужно догонять', text: tail };
  }

  // ---------- страница ----------
  function view() {
    const p = period(), today = iso(new Date()), S = Store.state;

    // задачи
    const tasks = (S.tasks || []).filter(t => inP(t.date, p));
    const due = tasks.filter(t => t.date <= today), dueDone = due.filter(t => t.done);
    const late = due.filter(t => !t.done).sort((a, b) => a.date.localeCompare(b.date));
    const v = verdict(p, today, due, dueDone.length);
    let chart, plan = [], done = [];
    if (mode === 'month') {
      const days = p.end.getDate(); let cp = 0, cd = 0;
      for (let d = 1; d <= days; d++) {
        const ds = p.y + '-' + pad(p.m + 1) + '-' + pad(d);
        tasks.filter(t => t.date === ds).forEach(t => { cp++; if (t.done) cd++; });
        plan.push(cp); done.push(ds <= today ? cd : null);
      }
      chart = lineSvg(plan, done);
    } else {
      for (let m = 0; m < 12; m++) {
        const key = p.y + '-' + pad(m + 1), mt = tasks.filter(t => t.date.startsWith(key));
        plan.push(mt.length); done.push(mt.filter(t => t.done).length);
      }
      chart = barsSvg(plan, done);
    }

    // желания
    const wishes = S.wishes || [];
    const wPeriod = wishes.filter(x => x.done && x.doneAt && inP(iso(new Date(x.doneAt)), p)).length;
    const wAll = wishes.filter(x => x.done).length;

    // хобби
    const endD = p.b < today ? p.end : midnight();
    const elapsed = Math.max(0, daysBetween(p.start, endD) + 1);
    const hobbies = (S.hobbies || []).map(h => {
      const ds = Object.keys(h.logs || {}).filter(d => inP(d, p));
      const mins = ds.reduce((s, d) => s + (h.logs[d] || 0), 0);
      const target = h.goal ? Math.max(1, Math.round(h.goal * elapsed / 7)) : Math.max(1, elapsed);
      return { h, days: ds.length, mins, target, pct: Math.min(100, ds.length / target * 100) };
    });

    // учёба
    const pace = Pages.study && Pages.study.paceOf;
    const order = { late: 0, behind: 1, ok: 2, none: 3, done: 4 };
    const study = ((S.study && S.study.items) || []).map(i => ({ i, pc: pace ? pace(i) : { state: 'none', pct: 0, done: 0, total: 0 } }));
    const studyOpen = study.filter(x => x.pc.state !== 'done').sort((a, b) => order[a.pc.state] - order[b.pc.state]);
    const studyDone = study.length - studyOpen.length;

    // контент
    const content = (S.content && S.content.items) || [];
    const postedN = content.filter(i => i.status === 'posted' && inP(i.postedAt || i.date, p)).length;
    const planned = content.filter(i => inP(i.date, p));
    const plannedPosted = planned.filter(i => i.status === 'posted').length;
    const cLate = content.filter(i => i.date && i.date < today && i.status !== 'posted').length;

    const BADGE = { ok: 'в графике', behind: 'отстаёшь', late: 'просрочено', none: '' };

    return `<div class="plan-head"><h1>Сводки</h1>
      <div class="tabs">${[['month', 'Месяц'], ['year', 'Год']].map(m => `<button class="${mode === m[0] ? 'on' : ''}" data-act="r-mode" data-m="${m[0]}">${m[1]}</button>`).join('')}</div>
      <div class="nav-d"><button data-act="r-step" data-n="-1">‹</button><button data-act="r-now">Сегодня</button><button data-act="r-step" data-n="1">›</button></div></div>
      <p class="sub cap">${p.label}</p>

      <div class="rgrid">
        <section class="card rcard wide">
          <h3>Задачи: план и факт</h3>
          <div class="rbig"><div class="num">${due.length ? Math.round(dueDone.length / due.length * 100) + '%' : '—'}</div>
            <div><span class="vd ${v.cls}">${v.title}</span><p class="hint" style="margin-top:6px">${v.text}</p>
              <p class="hint">Всего в периоде: ${tasks.length}, выполнено: ${tasks.filter(t => t.done).length}</p></div></div>
          ${chart}
          <div class="legend"><span><i style="background:#cfd4dc"></i>Запланировано${mode === 'month' ? ' (нарастающим итогом)' : ''}</span><span><i style="background:#3b6fd4"></i>Выполнено</span></div>
        </section>

        <section class="card rcard"><h3>Просроченные задачи <span class="cnt">${late.length}</span></h3>
          ${late.slice(0, 8).map(t => `<div class="rrow"><span>${esc(t.title)} <i class="tm">${fmtDate(t.date)}</i></span><button class="btn small ghost" data-act="r-today" data-id="${t.id}">на сегодня</button></div>`).join('') || '<p class="empty">Всё в срок ✓</p>'}
          ${late.length > 8 ? `<p class="hint">и ещё ${late.length - 8}</p>` : ''}</section>

        <section class="card rcard"><h3>100 желаний</h3>
          <div class="rbig"><div class="num">${wPeriod}</div><div><span class="hint">исполнено за период</span><br><span class="hint">всего исполнено ${wAll} из 100</span></div></div>
          <div class="bar" style="margin-top:12px"><i style="width:${wAll}%"></i></div></section>

        <section class="card rcard"><h3>Хобби</h3>
          ${hobbies.map(x => `<div class="rrow col"><div class="rowl" style="width:100%"><span>${esc(x.h.emoji || '')} ${esc(x.h.name)}</span><span>${x.days} дн.${x.mins ? ' · ' + (Math.round(x.mins / 6) / 10).toString().replace('.', ',') + ' ч' : ''}</span></div>
            <div class="bar" style="width:100%"><i style="width:${x.pct}%"></i></div>
            <span class="hint">${x.h.goal ? 'по цели ожидалось около ' + x.target + ' дн.' : 'из ' + x.target + ' дн. периода'}</span></div>`).join('') || '<p class="empty">Добавь хобби на странице «Хобби».</p>'}</section>

        <section class="card rcard"><h3>Учёба <span class="cnt">завершено: ${studyDone}</span></h3>
          ${studyOpen.map(x => `<div class="rrow col"><div class="rowl" style="width:100%"><span>${esc(x.i.title)}</span>${BADGE[x.pc.state] ? `<span class="badge ${x.pc.state}">${BADGE[x.pc.state]}</span>` : ''}</div>
            <div class="bar" style="width:100%"><i style="width:${Math.round(x.pc.pct * 100)}%"></i></div>
            <span class="hint">${x.pc.done} из ${x.pc.total} шагов${x.i.deadline ? ' · дедлайн ' + fmtDate(x.i.deadline) : ''}</span></div>`).join('') || '<p class="empty">Нет активных курсов и проектов.</p>'}</section>

        <section class="card rcard"><h3>Контент</h3>
          <div class="stat"><div class="sbox"><b>${postedN}</b><span>опубликовано</span></div>
            <div class="sbox"><b>${plannedPosted} / ${planned.length}</b><span>по плану периода</span></div>
            <div class="sbox"><b>${cLate}</b><span>просрочено</span></div></div></section>
      </div>`;
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act^="r-"]');
    if (!a) return;
    const act = a.dataset.act;
    if (act === 'r-mode') mode = a.dataset.m;
    else if (act === 'r-now') cursor = iso(new Date());
    else if (act === 'r-step') {
      const d = parse(cursor), n = Number(a.dataset.n);
      cursor = iso(mode === 'month' ? new Date(d.getFullYear(), d.getMonth() + n, 1) : new Date(d.getFullYear() + n, 0, 1));
    }
    else if (act === 'r-today') {
      const t = Store.state.tasks.find(x => x.id === a.dataset.id);
      if (t) { t.date = iso(new Date()); Store.save(); }
    }
    else return;
    App.render();
  });

  Pages.reports = { view };
})();