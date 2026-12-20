(function () {
  'use strict';
  window.Pages = window.Pages || {};
  const { esc, iso, parse, addDays } = U;
  const $ = s => document.querySelector(s);

  const MOODS = [[1, '😞', 'Тяжело'], [2, '😕', 'Так себе'], [3, '😐', 'Нормально'], [4, '🙂', 'Хорошо'], [5, '😊', 'Отлично']];

  // Темы и ключевые слова (начала слов). «=» на конце означает точное слово.
  const THEMES = [
    ['Контент и бизнес', ['контент', 'ролик', 'видео', 'тикток', 'tiktok', 'инстаграм', 'instagram', 'рилс', 'пост=', 'посты=', 'сценар', 'монтаж', 'съемк', 'подписчик', 'шоп', 'etsy', 'этси', 'шаблон', 'планер', 'канв', 'canva', 'продаж', 'продав', 'клиент', 'заказ']],
    ['Работа', ['работ', 'проект', 'задач', 'встреч', 'созвон', 'дедлайн', 'офис', 'коллег', 'начальник', 'отчет', 'договор', 'письм', 'совещан', 'рабоч']],
    ['Учёба', ['учеб', 'учил', 'урок', 'курс', 'лекци', 'экзамен', 'китайск', 'португальск', 'английск', 'язык', 'книг', 'читал', 'прочит', 'прочла', 'изучал', 'занималась', 'занимался']],
    ['Здоровье и спорт', ['тренировк', 'зал=', 'зале=', 'йог', 'пилатес', 'бег=', 'пробеж', 'спорт', 'здоров', 'врач', 'выспал', 'спал', 'сон=', 'вода=', 'воды=', 'питани', 'диет', 'таблетк', 'болит', 'заболел', 'самочувств', 'танц', 'растяжк', 'шагов', 'массаж']],
    ['Еда', ['завтрак', 'обед', 'ужин', 'готовил', 'приготов', 'кофе', 'ресторан', 'кафе=', 'поел', 'пообед', 'перекус', 'вкусн', 'рецепт']],
    ['Люди', ['подруг', 'друг=', 'друзь', 'мам', 'папа=', 'папе=', 'папу=', 'папой=', 'папы=', 'сестр', 'брат', 'семь', 'парень=', 'муж=', 'свидан', 'встретил', 'гости=', 'гостях=', 'поговорил', 'общал', 'поссор']],
    ['Деньги', ['деньг', 'потратил', 'купил', 'оплат', 'зарплат', 'накопил', 'бюджет', 'кредит', 'долг', 'цена=', 'цены=', 'дорого', 'скидк', 'перевел', 'налог', 'аренд']],
    ['Дом', ['убор', 'стирк', 'пылесос', 'дом=', 'дома=', 'домой', 'квартир', 'ремонт', 'посуд', 'мусор', 'растени', 'полив']],
    ['Отдых и поездки', ['поездк', 'путешеств', 'отпуск', 'билет', 'самолет', 'отель', 'гуляла', 'гулял', 'прогулк', 'кино=', 'сериал', 'фильм', 'отдых', 'отдохнул', 'выходн', 'музей', 'концерт', 'лиссабон', 'поезд=']]
  ];
  const EMO = ['Эмоции', ['радост', 'рад=', 'рада=', 'счастл', 'груст', 'тревог', 'устал', 'злюсь', 'злая=', 'обид', 'волнов', 'переживал', 'переживаю', 'спокой', 'вдохнов', 'горжусь', 'гордост', 'стресс', 'плакал', 'настроен', 'одинок', 'боюсь', 'страшно', 'мотивац', 'выгорел', 'благодарн', 'скучал']];
  const OTHER = 'Другое';
  const ALL = THEMES.map(t => t[0]).concat([EMO[0], OTHER]);

  let cur = iso(new Date()), query = '', showGroups = false;
  let timer = null;

  const entries = () => {
    const d = (Store.state.diary = Store.state.diary || {});
    return (d.entries = d.entries || {});
  };
  const ensure = ds => entries()[ds] || (entries()[ds] = { text: '', mood: 0, created: Date.now() });
  const prune = ds => { const en = entries()[ds]; if (en && !(en.text || '').trim() && !en.mood) delete entries()[ds]; };
  function setText(ds, v) {
    if (!v.trim() && !entries()[ds]) return;
    const en = ensure(ds); en.text = v; en.updated = Date.now();
    prune(ds); Store.save();
  }

  // ---------- разбор по темам (простые правила, без ИИ) ----------
  const splitSentences = text =>
    (text.match(/[^.!?…\n]+[.!?…]*/g) || []).map(s => s.trim()).filter(s => s.replace(/[.!?…\s]/g, '').length > 1);

  function score(tokens, words) {
    let n = 0;
    for (const k of words) {
      if (k.endsWith('=')) { const w = k.slice(0, -1); if (tokens.includes(w)) n++; }
      else if (tokens.some(t => t.startsWith(k))) n++;
    }
    return n;
  }
  function classify(sentence) {
    const tokens = sentence.toLowerCase().replace(/ё/g, 'е').split(/[^а-яa-z0-9]+/).filter(Boolean);
    let best = null, bs = 0;
    for (const [name, words] of THEMES) {
      const s = score(tokens, words);
      if (s > bs) { bs = s; best = name; }
    }
    if (best) return best;
    return score(tokens, EMO[1]) ? EMO[0] : OTHER;
  }
  function groupsOf(en) {
    const over = en.over || {}, map = new Map();
    splitSentences(en.text || '').forEach((s, i) => {
      const name = over[s] || classify(s);
      if (!map.has(name)) map.set(name, []);
      map.get(name).push({ i, text: s });
    });
    return ALL.filter(n => map.has(n)).map(n => ({ name: n, items: map.get(n) }));
  }
  const tagsOf = en => groupsOf(en).filter(g => g.name !== OTHER).slice(0, 3).map(g => g.name);

  // ---------- отображение ----------
  function listHtml() {
    const q = query.trim().toLowerCase(), all = entries();
    const rows = Object.keys(all).sort().reverse().filter(ds => {
      if (!q) return true;
      const en = all[ds];
      return (en.text || '').toLowerCase().includes(q) || ds.includes(q) || tagsOf(en).join(' ').toLowerCase().includes(q);
    }).slice(0, 80);
    if (!rows.length) return `<p class="empty">${q ? 'Ничего не найдено' : 'Пока нет записей'}</p>`;
    return rows.map(ds => {
      const en = all[ds], d = parse(ds), mood = MOODS.find(m => m[0] === en.mood);
      const snip = (en.text || '').replace(/\s+/g, ' ').slice(0, 90);
      return `<div class="dit${ds === cur ? ' on' : ''}" data-act="d-open" data-date="${ds}">
        <b>${d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', weekday: 'short' })} ${mood ? mood[1] : ''}</b>
        <div class="sn">${esc(snip) || '<i>без текста</i>'}</div>
        <div class="dtags">${tagsOf(en).map(t => `<span>${esc(t)}</span>`).join('')}</div></div>`;
    }).join('');
  }
  const paintList = () => { const l = $('#dItems'); if (l) l.innerHTML = listHtml(); };

  function groupsHtml(en) {
    if (!showGroups) return '';
    const gs = groupsOf(en);
    if (!gs.length) return '<p class="hint">Сначала напиши или надиктуй что-нибудь.</p>';
    return `<div class="dgroups"><h3 style="margin-top:20px">Твой день по темам</h3>
      <div class="dg-grid">${gs.map(g => `<div class="dg"><h4>${esc(g.name)}<i>${g.items.length}</i></h4>
        ${g.items.map(it => `<div class="dgi"><span>${esc(it.text)}</span>
          <select data-act="d-retheme" data-i="${it.i}" title="Перенести в другую тему">
            ${ALL.map(n => `<option${n === g.name ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`).join('')}
      </div>`).join('')}</div></div>`;
  }

  function view() {
    const en = entries()[cur] || { text: '', mood: 0 }, d = parse(cur);
    const title = d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const n = Object.keys(entries()).length;
    return `<div class="pg-head"><h1>Дневник</h1></div>
      <p class="sub">Записей: ${n}. Пиши или надиктуй, как прошёл день.</p>
      <div class="dwrap">
        <aside class="card dlist">
          <input id="dSearch" type="search" placeholder="Поиск по записям и темам" value="${esc(query)}" autocomplete="off">
          <div id="dItems">${listHtml()}</div>
        </aside>
        <section class="card dedit">
          <div class="dnav">
            <button data-act="d-day" data-n="-1">‹</button>
            <input type="date" id="dDate" value="${cur}">
            <button data-act="d-day" data-n="1">›</button>
            <button data-act="d-today">Сегодня</button>
            ${entries()[cur] ? '<button class="dgear" data-act="d-del" title="Удалить запись">Удалить запись</button>' : ''}
          </div>
          <h2 class="dtitle">${title}</h2>
          <div class="moods">${MOODS.map(m => `<button class="moodb${en.mood === m[0] ? ' on' : ''}" data-act="d-mood" data-n="${m[0]}"><span>${m[1]}</span>${m[2]}</button>`).join('')}</div>
          <div class="dtool">
            <button id="dMic" class="btn mic" data-act="d-mic"${SR ? '' : ' disabled'}>🎤 Надиктовать</button>
            <span id="dLive" class="dlive">${SR ? '' : 'Голосовой ввод не поддерживается в этом браузере. Попробуй Chrome или Safari.'}</span>
          </div>
          <textarea id="dText" class="dtext" placeholder="Что сегодня произошло?">${esc(en.text || '')}</textarea>
          <div class="dbtns"><button class="btn" data-act="d-group">${showGroups ? 'Обновить разбор' : 'Разложить по темам'}</button>
            ${showGroups ? '<button class="btn ghost" data-act="d-hide">Скрыть разбор</button>' : ''}</div>
          ${groupsHtml(en)}
        </section>
      </div>`;
  }

  // ---------- голосовой ввод ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, listening = false, want = false;

  const setLive = t => { const l = $('#dLive'); if (l && SR) l.textContent = t; };
  function paintMic() {
    const b = $('#dMic'); if (!b) return;
    b.classList.toggle('on', listening);
    b.textContent = listening ? '⏹ Остановить запись' : '🎤 Надиктовать';
    if (listening && !$('#dLive').textContent) setLive('Слушаю… говори');
  }

  function appendFinal(t) {
    t = t.trim(); if (!t) return;
    t = t.charAt(0).toUpperCase() + t.slice(1);
    if (!/[.!?…]$/.test(t)) t += '.';
    const ta = $('#dText'), base = ta ? ta.value : ((entries()[cur] || {}).text || '');
    const v = base + (!base || /\s$/.test(base) ? '' : ' ') + t;
    if (ta) { ta.value = v; ta.scrollTop = ta.scrollHeight; }
    setText(cur, v); paintList();
  }

  function startVoice() {
    if (!SR) return;
    rec = new SR();
    rec.lang = 'ru-RU'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = ev => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i], t = r[0].transcript;
        if (r.isFinal) appendFinal(t); else interim += t + ' ';
      }
      setLive(interim || 'Слушаю… говори');
    };
    rec.onerror = ev => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        want = false; App.toast('Нет доступа к микрофону. Разреши его в настройках браузера.');
      }
    };
    rec.onend = () => {
      if (want) { setTimeout(() => { if (want) { try { rec.start(); } catch (e) {} } }, 250); }
      else { listening = false; paintMic(); setLive(''); }
    };
    want = true; listening = true;
    try { rec.start(); } catch (e) {}
    paintMic();
  }
  function stopVoice() {
    want = false;
    if (rec) { try { rec.stop(); } catch (e) {} }
    listening = false; paintMic(); setLive('');
  }

  // ---------- события ----------
  function flush() {
    if (!timer) return;
    clearTimeout(timer); timer = null;
    const ta = $('#dText'); if (ta) { setText(cur, ta.value); paintList(); }
  }
  window.addEventListener('beforeunload', flush);
  document.addEventListener('click', flush, true);

  function go(ds) { stopVoice(); cur = ds; showGroups = false; App.render(); }

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act^="d-"]');
    if (!a) return;
    const act = a.dataset.act;
    if (act === 'd-mic') { listening ? stopVoice() : startVoice(); return; }
    if (act === 'd-day') go(iso(addDays(parse(cur), Number(a.dataset.n))));
    else if (act === 'd-today') go(iso(new Date()));
    else if (act === 'd-open') go(a.dataset.date);
    else if (act === 'd-mood') {
      const en = ensure(cur), n = Number(a.dataset.n);
      en.mood = en.mood === n ? 0 : n; en.updated = Date.now();
      prune(cur); Store.save(); App.render();
    }
    else if (act === 'd-group') { showGroups = true; App.render(); }
    else if (act === 'd-hide') { showGroups = false; App.render(); }
    else if (act === 'd-del') {
      if (confirm('Удалить запись за этот день?')) { stopVoice(); delete entries()[cur]; Store.save(); App.render(); }
    }
  });

  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'dText') { clearTimeout(timer); timer = setTimeout(() => { timer = null; setText(cur, t.value); paintList(); }, 400); }
    else if (t.id === 'dSearch') { query = t.value; paintList(); }
  });

  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'dDate' && t.value) go(t.value);
    else if (t.dataset && t.dataset.act === 'd-retheme') {
      const en = entries()[cur]; if (!en) return;
      const s = splitSentences(en.text || '')[Number(t.dataset.i)];
      if (s) { (en.over = en.over || {})[s] = t.value; Store.save(); App.render(); }
    }
  });

  Pages.diary = { view, after: paintMic };
})();