/* Single-page shell: sidebar, hash router, settings (theme/board/motion/coords), SVG icons, palette, clocks, captured pieces.
   Loaded in <head> so theme and board apply before paint. */
(() => {
const H = document.documentElement, rd = k => { try { return localStorage.getItem(k) } catch (e) { return null } }, wr = (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} };
const BOARDS = ['green', 'walnut', 'slate', 'marble', 'wood', 'cyber', 'glass', 'minimal', 'ocean', 'rose', 'midnight', 'lava', 'forest', 'mono', 'sunset', 'coffee'], BN = { green: 'Зелёная', walnut: 'Орех', slate: 'Сланец', marble: 'Мрамор', wood: 'Дерево', cyber: 'Киберпанк', glass: 'Стекло', minimal: 'Минимализм', ocean: 'Океан', rose: 'Сакура', midnight: 'Полночь', lava: 'Лава', forest: 'Лес', mono: 'Моно', sunset: 'Закат', coffee: 'Кофе' };
const mq = matchMedia('(prefers-color-scheme:dark)');
let tp = rd('theme') || 'dark', bd = rd('board'); if (!BOARDS.includes(bd)) bd = 'green';
const res = () => tp === 'auto' ? (mq.matches ? 'dark' : 'light') : tp;
H.dataset.theme = res(); H.style.colorScheme = H.dataset.theme; H.dataset.board = bd; H.dataset.coords = rd('coords') || 'on';
H.dataset.motion = rd('motion') || (matchMedia('(prefers-reduced-motion:reduce)').matches ? 'off' : 'on');
mq.addEventListener('change', () => { if (tp === 'auto') { H.dataset.theme = res(); H.style.colorScheme = H.dataset.theme } });
const IC = { rook: '<path d="M5 21h14M7 21l1-9h8l1 9M6 12V8h2.5v1.5h2V8h3v1.5h2V8H18v4z"/>', home: '<path d="M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6"/>', play: '<circle cx="12" cy="6.5" r="3"/><path d="M8 21h8M9.5 21c0-3.5 1-5.5 2.5-8 1.5 2.5 2.5 4.5 2.5 8"/>', puzzle: '<path d="M4 6h6V4a2 2 0 1 1 4 0v2h4v4h-2a2 2 0 1 0 0 4h2v6H4z"/>', chart: '<path d="M5 20V11M12 20V4M19 20v-6"/>', book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M9 7h6"/>', sliders: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>', flip: '<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>', undo: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>', flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>', start: '<path d="M7 4l13 8-13 8z"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>', plus: '<path d="M12 5v14M5 12h14"/>', send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 2 3-3z"/>', timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', moon: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>', auto: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>' };
Object.assign(IC, { user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>', check: '<path d="M5 12l5 5 9-10"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', out: '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>', chev: '<path d="M9 6l6 6-6 6"/>' });
const GL = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2-1.9 3.3-4.7 3.3-7.9z"/><path fill="#34A853" d="M12 23c3 0 5.4-1 7.2-2.7l-3.5-2.7c-1 .7-2.2 1-3.7 1-2.8 0-5.2-1.9-6-4.5H2.4v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M6 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.4a11 11 0 0 0 0 9.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3 .6 4.1 1.6l3.1-3.1A11 11 0 0 0 2.4 7.1L6 9.9c.8-2.6 3.2-4.5 6-4.5z"/></svg>';
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;
const NAV = [['home', 'Главная', 'home'], ['play', 'Игра', 'play'], ['puzzles', 'Задачи', 'puzzle'], ['analysis', 'Анализ', 'chart', 1], ['profile', 'Профиль', 'user']];
const VT = { home: 'Главная', play: 'Игра', puzzles: 'Задачи', analysis: 'Анализ', profile: 'Профиль' }, VI = { puzzles: 'puzzle', analysis: 'chart' };
const U = window.ChessUI = window.ChessUI || {}, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
function toast(m) { const b = $('#toasts'); if (!b) return; const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; b.appendChild(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320) }, 2400) }
U.toast = toast;
const vt = fn => H.dataset.motion !== 'off' && document.startViewTransition ? document.startViewTransition(fn) : fn();
/* clocks, turn, captured pieces: call these from your game logic */
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
U.setClock = (c, s) => { const e = $(`.clock[data-c=${c}]`); if (e) e.textContent = fmt(s) };
U.setTurn = c => $$('.player').forEach(p => p.classList.toggle('turn', p.dataset.c === c));
const PV = { '♟': 1, '♞': 3, '♝': 3, '♜': 5, '♛': 9 }; let lost = { w: 0, b: 0 };
U.capture = (c, g) => {
  const top = $('#capTop'), bot = $('#capBot'); if (!top) return;
  if (!c) { top.innerHTML = bot.innerHTML = ''; lost = { w: 0, b: 0 }; return }
  const gl = g.replace('\uFE0E', ''); lost[c] += PV[gl] || 0;
  (c === 'w' ? top : bot).insertAdjacentHTML('beforeend', `<i>${gl}\uFE0E</i>`);
  $$('.cap em').forEach(e => e.remove()); const d = lost.b - lost.w;
  if (d) (d > 0 ? bot : top).insertAdjacentHTML('beforeend', `<em>+${Math.abs(d)}</em>`);
};
function mark() {
  $$('[data-th]').forEach(b => b.classList.toggle('on', b.dataset.th === tp));
  $$('.swt[data-board]').forEach(b => b.classList.toggle('on', b.dataset.board === H.dataset.board));
  $$('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === H.dataset.motion));
  const c = $('#coordSw'); if (c) c.setAttribute('aria-pressed', H.dataset.coords !== 'off');
}
const setTheme = t => { tp = t; H.dataset.theme = res(); H.style.colorScheme = H.dataset.theme; wr('theme', t); mark() };
const setBoard = b => { H.dataset.board = b; wr('board', b); mark() };
U.setBoard = setBoard;
const setMotion = m => { H.dataset.motion = m; wr('motion', m); mark() };
const setCoords = () => { H.dataset.coords = H.dataset.coords === 'off' ? 'on' : 'off'; wr('coords', H.dataset.coords); mark() };
const drawer = o => { document.body.classList.toggle('open', o); if (o) setTimeout(() => $('#dClose').focus(), 60) };
function fsToggle() {
  const d = document, e = d.documentElement;
  if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return }
  const rq = e.requestFullscreen || e.webkitRequestFullscreen; // no orientation lock on purpose
  if (!rq) { toast('Полный экран недоступен. На iPhone: «На экран Домой».'); return }
  const p = rq.call(e, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => toast('Браузер заблокировал полный экран'));
}
/* router: #home | #play | #puzzles | #analysis | #learn */
function count(el) { if (el.dataset.na) { el.textContent = '—'; return } const to = +el.dataset.n, s = performance.now(); const f = n => { const k = Math.min(1, (n - s) / 900); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f) }; H.dataset.motion === 'off' ? el.textContent = to : requestAnimationFrame(f) }
function ink() { const t = $('#tabs'), on = t && t.querySelector('.tab.on'); if (on && on.offsetWidth) { t.style.setProperty('--x', on.offsetLeft + 'px'); t.style.setProperty('--w', on.offsetWidth + 'px') } }
function pill() { const on = $('.nav .rn.on'), n = $('.nav'); if (on && n) { n.style.setProperty('--y', on.offsetTop + 'px'); n.style.setProperty('--h', on.offsetHeight + 'px') } }
function route() {
  const k = VT[location.hash.slice(1)] ? location.hash.slice(1) : 'home', v = k === 'home' ? 'home' : k === 'play' || k === 'analysis' ? 'play' : k === 'profile' ? 'profile' : 'soon';
  vt(() => {
    $$('.view').forEach(s => s.hidden = s.dataset.view !== v);
    if (v === 'soon') { $('#soonT').textContent = VT[k]; $('#soonIc').innerHTML = ic(VI[k]) }
    $$('.nav .rn').forEach(a => a.classList.toggle('on', a.dataset.id === k)); document.title = 'Rook: ' + VT[k];
    $$('.view:not([hidden]) .rise').forEach(e => { e.style.animation = 'none'; e.offsetWidth; e.style.animation = '' });
    $$('.view:not([hidden]) .num').forEach(count); ink(); pill(); scrollTo(0, 0); U.onRoute && U.onRoute(k);
  });
}
function startGame(mode) { U.start ? U.start({ mode: mode || 'bot' }) : (location.hash = 'play') }
let list = [], idx = 0; const go = h => () => { location.hash = h };
const ACT = [['Открыть настройки', () => drawer(true)], ['Аккаунт: вход и привязка', () => acctOpen(true)], ['Тема: тёмная', () => setTheme('dark')], ['Тема: светлая', () => setTheme('light')], ['Тема: как в системе', () => setTheme('auto')], ...BOARDS.map(b => ['Доска: ' + BN[b], () => setBoard(b)]), ['Анимации: вкл', () => setMotion('on')], ['Анимации: выкл', () => setMotion('off')], ['Серия и драйв: вкл/выкл', () => U.toggleCfg && U.toggleCfg('combo')], ['Эффекты: вкл/выкл', () => U.toggleCfg && U.toggleCfg('fx')], ['Звук: вкл/выкл', () => U.toggleCfg && U.toggleCfg('sound')], ['Тренер: вкл/выкл', () => U.toggleCfg && U.toggleCfg('coach')], ['Полный экран', fsToggle], ['Перевернуть доску', () => U.flip ? U.flip() : toast('Сначала откройте игру')], ...NAV.map(n => ['Перейти: ' + n[1], go(n[0])])];
function palDraw() { const q = $('#palIn').value.toLowerCase(); list = ACT.filter(a => a[0].toLowerCase().includes(q)); idx = Math.min(idx, Math.max(list.length - 1, 0)); $('#palList').innerHTML = list.map((a, i) => `<li data-i="${i}"${i === idx ? ' class="on"' : ''}>${a[0]}</li>`).join('') || '<li>Ничего не найдено</li>' }
function pal(o) { const p = $('#pal'); if (!p) return; p.classList.toggle('open', o); if (o) { const i = $('#palIn'); i.value = ''; idx = 0; palDraw(); setTimeout(() => i.focus(), 40) } }
function send() {
  const i = $('#ask'), c = $('#chat'); if (!i || !c || !i.value.trim()) return;
  const m = document.createElement('div'); m.className = 'msg me'; m.innerHTML = '<small>Вы</small>'; const t = document.createElement('span'); t.textContent = i.value; m.appendChild(t); c.appendChild(m); i.value = '';
  const a = document.createElement('div'), s = document.createElement('span'); a.className = 'msg'; a.innerHTML = '<small>Тренер</small>'; a.appendChild(s);
  setTimeout(() => { c.appendChild(a); s.textContent = 'Тренер пока заглушка. Подключите модель в js/engine-stub.js.'; c.scrollTo({ top: c.scrollHeight, behavior: 'smooth' }) }, 400); c.scrollTo({ top: c.scrollHeight, behavior: 'smooth' });
}
/* ACCOUNT STUBS. Replace U.auth.* with real Google sign-in / Chess.com linking; each returns a Promise.
   state ac = { g: {name,email} | null, cc: {user} | null }, kept in localStorage 'acct'. After real login call ChessUI.setAccount(ac). */
let ac = {}; try { ac = JSON.parse(rd('acct') || '{}') } catch (e) {}
U.auth = U.auth || { google: () => new Promise(r => setTimeout(() => r({ name: 'Игрок', email: 'player@example.com' }), 700)), chesscom: u => new Promise(r => setTimeout(() => r({ user: u }), 700)) };
const IMP = [1688, 1540, 1322, 2104], esc = t => String(t).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
function acctSync() {
  const name = ac.g ? ac.g.name : ac.cc ? ac.cc.user : '', has = !!(ac.g || ac.cc), L = (name || 'И')[0].toUpperCase();
  const set = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t };
  set('helloAv', L); set('drAv', L); set('acctLbl', has ? name : 'Войти'); set('drAcctT', has ? name : 'Войти в аккаунт');
  set('drAcctS', [ac.g && 'Google', ac.cc && 'Chess.com'].filter(Boolean).join(' и ') || 'Google и Chess.com');
  set('helloName', 'Добрый вечер, ' + (name || 'Игрок')); set('helloSub', has ? 'Рейтинг растёт третью неделю подряд' : 'Войдите, чтобы сохранять партии и рейтинг');
  $$('.num').forEach((e, i) => { if (!e.dataset.n0) e.dataset.n0 = e.dataset.n; const to = ac.cc ? IMP[i] : +e.dataset.n0; if (+e.dataset.n !== to) { e.dataset.n = to; e.closest('.view').hidden ? e.textContent = to : count(e) } });
}
function acctDraw() {
  if (U.acctRender) { U.acctRender($('#acctBody')); return }
  const row = (ico, t, sub, act, lbl) => `<div class="acc-row"><span class="tile">${ico}</span><div><b>${t}</b><small>${esc(sub)}</small></div><span class="tag">${ic('check')}Подключён</span><button class="btn ghost sm" data-auth="${act}">${lbl}</button></div>`;
  $('#acctBody').innerHTML = `<div class="row"><h2>Аккаунт</h2><button class="btn ghost sm icon" data-close-acct aria-label="Закрыть">${ic('close')}</button></div>
  <p class="mute">Сохраняйте партии и рейтинг, играйте с любого устройства.</p>
  ${ac.g ? row(GL, 'Google', ac.g.email, 'out-g', 'Выйти') : `<button class="btn gbtn lg blk" data-auth="google">${GL}Продолжить через Google</button>`}
  <div class="sep">Chess.com</div>
  ${ac.cc ? row(ic('play'), 'Chess.com', '@' + ac.cc.user, 'out-cc', 'Отвязать') : `<div class="ask"><input class="in" id="ccUser" placeholder="Ник на Chess.com" autocomplete="off" aria-label="Ник на Chess.com"><button class="btn pri" data-auth="cc" data-ic="link">Привязать</button></div>`}
  <p class="mute small">Заглушка: ничего не отправляется и не проверяется.</p>`;
  $$('#acctBody [data-ic]').forEach(b => b.insertAdjacentHTML('afterbegin', ic(b.dataset.ic)));
}
function acctOpen(o) { const m = $('#acct'); if (!m) return; if (o) { drawer(false); acctDraw() } m.classList.toggle('open', o); if (o) setTimeout(() => { const f = $('#acct input') || $('#acct .btn.lg'); f && f.focus() }, 80) }
function acctSave(msg) { wr('acct', JSON.stringify(ac)); acctSync(); acctDraw(); msg && toast(msg) }
U.setAccount = a => { ac = a || {}; acctSave() };
function acctClick(c, e) {
  const a = c('[data-auth]'); if (a) {
    const k = a.dataset.auth;
    if (k === 'google') { a.disabled = true; a.lastChild.textContent = 'Подключаем…'; U.auth.google().then(r => { ac.g = r; acctSave('Вход через Google (заглушка)') }) }
    if (k === 'cc') { const i = $('#ccUser'), u = i.value.trim().replace(/^@/, ''); if (!u) { i.classList.remove('shake'); i.offsetWidth; i.classList.add('shake'); i.focus(); return }
      a.disabled = true; a.lastChild.textContent = 'Привязываем…'; U.auth.chesscom(u).then(r => { ac.cc = r; acctSave('Chess.com привязан (заглушка)') }) }
    if (k === 'out-g') { ac.g = null; acctSave('Вы вышли из Google') }
    if (k === 'out-cc') { ac.cc = null; acctSave('Chess.com отвязан') }
  }
  if (c('[data-account]')) acctOpen(true); if (c('[data-close-acct]') || e.target.id === 'acct') acctOpen(false);
}
const rng = r => { r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%'); const o = r.dataset.out && document.getElementById(r.dataset.out); if (o) o.textContent = r.value + (r.dataset.unit || '') };
document.addEventListener('DOMContentLoaded', () => {
  U.ic = ic; U.GL = GL;
  const nav = NAV.map(n => `<a class="rn${n[3] ? ' dsk' : ''}" data-id="${n[0]}" href="#${n[0]}" title="${n[1]}">${ic(n[2])}<b>${n[1]}</b></a>`).join('');
  const side = document.createElement('div');
  side.innerHTML = `<nav class="side" aria-label="Разделы"><a class="brand" href="#home"><span class="logo">${ic('rook')}</span><span>Rook</span></a><div class="nav"><i class="pill"></i>${nav}</div><span class="sp"></span><div class="foot"><button class="rn dsk" data-pal title="Команды">${ic('search')}<b>Команды</b></button><button class="rn dsk" id="fs" title="Полный экран">${ic('expand')}<b>Полный экран</b></button><button class="rn dsk" data-account title="Аккаунт">${ic('user')}<b id="acctLbl">Войти</b></button><button class="rn" data-settings title="Настройки">${ic('sliders')}<b>Настройки</b></button></div></nav>`;
  const wrap = document.createElement('div'); wrap.className = 'content'; wrap.innerHTML = '<div class="page" id="page"></div>'; wrap.firstChild.appendChild($('#view'));
  const dr = document.createElement('div');
  dr.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="Настройки"><div class="row"><h2>Настройки</h2><button class="btn ghost sm icon" id="dClose" data-close aria-label="Закрыть">${ic('close')}</button></div>
  <button class="acc-open" data-account><span class="av" style="width:38px;height:38px;display:grid;place-items:center" id="drAv">И</span><span><b id="drAcctT">Войти в аккаунт</b><small id="drAcctS">Google и Chess.com</small></span>${ic('chev')}</button>
  <div><h3>Тема</h3><div class="seg"><button data-th="dark">${ic('moon')}Тёмная</button><button data-th="light">${ic('sun')}Светлая</button><button data-th="auto">${ic('auto')}Авто</button></div></div>
  <div><h3>Доска</h3><div class="boards">${BOARDS.map(b => `<button class="swt" data-board="${b}"><i></i>${BN[b]}</button>`).join('')}</div></div>
  <div><h3>Анимации</h3><div class="seg"><button data-m="on">Включены</button><button data-m="off">Выключены</button></div></div>
  <div class="row"><span>Координаты на доске</span><button class="sw" id="coordSw" aria-label="Координаты на доске" aria-pressed="true"></button></div>
  <div><h3>Фигуры</h3><div class="boards" id="skinGrid"></div></div>
  <div><h3>Игра</h3><div class="opts"><div class="row"><span>Звук</span><button class="sw" data-cfg="sound" aria-label="Звук" aria-pressed="true"></button></div><input type="range" id="volR" min="0" max="100" value="60" aria-label="Громкость"><div class="row"><span>Серия и драйв (комбо)</span><button class="sw" data-cfg="combo" aria-label="Серия и драйв" aria-pressed="true"></button></div><div class="row"><span>Эффекты: частицы, тряска, конфетти</span><button class="sw" data-cfg="fx" aria-label="Эффекты" aria-pressed="true"></button></div><div class="row"><span>Тренер: оценки ходов и подсказки</span><button class="sw" data-cfg="coach" aria-label="Тренер" aria-pressed="true"></button></div><div class="row"><span>Шлейф хода (трейл)</span><button class="sw" data-cfg="trail" aria-label="Шлейф хода" aria-pressed="true"></button></div><div class="row"><span>Стрелка лучшего хода</span><button class="sw" data-cfg="arrows" aria-label="Стрелка лучшего хода" aria-pressed="true"></button></div><div class="row"><span>Значки качества ходов</span><button class="sw" data-cfg="badges" aria-label="Значки качества ходов" aria-pressed="true"></button></div></div></div></aside>`;
  const tb = document.createElement('div'); tb.id = 'toasts';
  const pl = document.createElement('div'); pl.className = 'pal'; pl.id = 'pal'; pl.innerHTML = '<div class="panel"><input class="in" id="palIn" placeholder="Введите команду" autocomplete="off" style="width:100%" aria-label="Команда"><ul id="palList"></ul></div>';
  document.body.prepend(side.firstChild, wrap); document.body.append(...dr.children, tb, pl);
  const am = document.createElement('div'); am.className = 'modal'; am.id = 'acct'; am.setAttribute('role', 'dialog'); am.setAttribute('aria-modal', 'true'); am.setAttribute('aria-label', 'Аккаунт'); am.innerHTML = '<div class="panel mdl" id="acctBody"></div>'; document.body.append(am); acctSync();
  $$('[data-ic]').forEach(b => b.insertAdjacentHTML(b.dataset.cls ? 'beforeend' : 'afterbegin', ic(b.dataset.ic, b.dataset.cls || '')));
  const m = $('#mini'), G = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }; let n = 0;
  '6k1/5ppp/8/8/8/8/5PPP/3R2K1'.split('/').forEach((row, r) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) { for (let k = 0; k < +ch; k++) m.insertAdjacentHTML('beforeend', `<div class="sq ${(r + f++) % 2 ? 'd' : 'l'}"></div>`); continue } m.insertAdjacentHTML('beforeend', `<div class="sq ${(r + f++) % 2 ? 'd' : 'l'}"><span class="pc ${ch === ch.toLowerCase() ? 'b' : 'w'}" style="--d:${n++}">${G[ch.toLowerCase()]}\uFE0E</span></div>`) } });
  $$('input[type=range]').forEach(rng); mark(); route(); addEventListener('resize', () => { ink(); pill() }); addEventListener('load', () => { ink(); pill() });
});
addEventListener('hashchange', route);
document.addEventListener('click', e => {
  const c = e.target.closest.bind(e.target), s = c('[data-stub]'); if (s) toast(s.dataset.stub + ': пока заглушка, ничего не подключено');
  if (c('#fs')) fsToggle(); if (c('[data-pal]')) pal(true); if (e.target.id === 'pal') pal(false);
  if (c('[data-settings]')) drawer(true); if (c('[data-close]')) drawer(false);
  const li = c('#palList li[data-i]'); if (li && list[+li.dataset.i]) { list[+li.dataset.i][1](); pal(false) }
  if (c('[data-send]')) send(); const sg0 = c('[data-startgame]'); if (sg0) startGame(sg0.dataset.startgame);
  acctClick(c, e);
  const th = c('[data-th]'); if (th) setTheme(th.dataset.th); const bd = c('.swt[data-board]'); if (bd) setBoard(bd.dataset.board); const mo = c('[data-m]'); if (mo) setMotion(mo.dataset.m); if (c('#coordSw')) setCoords();
  const cf = c('[data-cfg]'); if (cf && U.toggleCfg) U.toggleCfg(cf.dataset.cfg);
  const sg = c('.seg button:not([data-th]):not([data-m])'); if (sg) sg.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === sg));
});
document.addEventListener('input', e => { if (e.target.matches('input[type=range]')) rng(e.target); if (e.target.id === 'palIn') { idx = 0; palDraw() } });
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal(true); return }
  if (e.key === 'Enter' && e.target.id === 'ask') { send(); return }
  if (e.key === 'Escape') { drawer(false); acctOpen(false) }
  const p = $('#pal'); if (!p || !p.classList.contains('open')) return;
  if (e.key === 'Escape') pal(false);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.length) { idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length; palDraw() } }
  if (e.key === 'Enter' && list[idx]) { list[idx][1](); pal(false) }
});
document.addEventListener('fullscreenchange', () => { const b = $('#fs'); if (b) b.title = document.fullscreenElement ? 'Выйти из полного экрана' : 'Полный экран' });
})();
