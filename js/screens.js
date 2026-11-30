/* Экраны приложения: выбор времени, боты, игра с другом, настройки партии, меню анализа, шторка настроек. */
(() => {
const U = window.ChessUI, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], H = document.documentElement;
const el = h => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstElementChild };
const X = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const BACK = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
const BOARDS = [['green', 'Зелёная'], ['walnut', 'Орех'], ['slate', 'Сланец'], ['marble', 'Мрамор'], ['wood', 'Дерево'], ['cyber', 'Киберпанк'], ['glass', 'Стекло'], ['minimal', 'Минимализм'], ['ocean', 'Океан'], ['rose', 'Сакура'], ['midnight', 'Полночь'], ['lava', 'Лава'], ['forest', 'Лес'], ['mono', 'Моно'], ['sunset', 'Закат'], ['coffee', 'Кофе']];
const TC = [['Пуля', 'bolt', ['30+0', '20+1', '60+0', '60+1', '120+1']], ['Блиц', 'flame', ['180+0', '180+2', '300+0', '300+3']], ['Рапид', 'timer', ['600+0', '600+5', '900+10', '1200+0', '1800+0', '3600+0']]];
const SAY = [['Привет! Я только учусь. Сыграем?', 'Ой, а как ходит конь?'], ['Давай поиграем, я тоже начинающий.'], ['Люблю простые партии. Начнём?'], ['Готов к дружеской партии!'], ['Посмотрим, кто внимательнее.'], ['Клубный уровень. Не зевай!'], ['Я хорошо считаю варианты.'], ['Сыграем всерьёз.'], ['Мастерский уровень. Удачи!'], ['Я почти не ошибаюсь. Попробуй.']];
const cfg = () => U.cfg;
/* ---------- шторки и страницы ---------- */
const sheet = (id, inner) => { const w = el(`<div class="sheetwrap" id="${id}"><div class="sheet">${inner}</div></div>`); document.body.appendChild(w); return w };
const page = (id, title, body, foot) => { const p = el(`<div class="spage" id="${id}"><div class="sp-h"><button class="gi" data-page-close aria-label="Назад">${BACK}</button><h2>${title}</h2></div><div class="sp-b">${body}</div>${foot ? `<div class="sp-f">${foot}</div>` : ''}</div>`); document.body.appendChild(p); return p };
U.openSheet = id => $('#' + id).classList.add('open');
U.closeSheet = id => $('#' + id).classList.remove('open');
const closeAll = () => $$('.sheetwrap.open,.spage.open').forEach(e => e.classList.remove('open'));
const sh = (t) => `<div class="sh-h"><h3>${t}</h3><button class="gi" data-sheet-close aria-label="Закрыть">${X}</button></div>`;
const row = (label, key, extra = '') => `<div class="cfg-row"><b>${label}${extra}</b><button class="sw" data-cfg="${key}" aria-label="${label}" aria-pressed="true"></button></div>`;
const info = (t) => `<button class="ibtn" data-itip aria-label="Пояснение">i</button>`;

/* ---------- выбор времени ---------- */
function buildTime() {
  const sec = ([n, ic, list]) => `<div class="tsec">${U.ic(ic)}${n}</div><div class="tgrid">${list.map(t => `<button data-tcv="${t}">${U.tcLabel(t)}</button>`).join('')}</div>`;
  sheet('timeSheet', sh('Время') + `<div class="tgrid" style="grid-template-columns:1fr"><button data-tcv="0+0">Без таймера</button></div>` + TC.map(sec).join('') +
    `<div class="tcust"><div class="tsec" style="margin:0">${U.ic('timer')}Пользовательский</div><div class="row"><span>Начальное время</span><b id="cmT">10 минут</b></div><input type="range" id="cmR" min="1" max="120" value="10" aria-label="Минуты"><div class="row"><span>Добавленное время</span><b id="ciT">0 сек.</b></div><input type="range" id="ciR" min="0" max="60" value="0" aria-label="Добавка"><button class="btn pri blk" id="tcOk">Выбрать</button></div>`);
  const upd = () => { $('#cmT').textContent = $('#cmR').value + ' мин'; $('#ciT').textContent = $('#ciR').value + ' сек.' };
  document.addEventListener('input', e => { if (e.target.id === 'cmR' || e.target.id === 'ciR') upd() });
  $('#tcOk').onclick = () => { U.setTC(($('#cmR').value * 60) + '+' + $('#ciR').value); U.closeSheet('timeSheet') };
}
/* ---------- боты ---------- */
function buildBots() {
  const c = cfg();
  const grid = Array.from({ length: 10 }, (_, i) => `<button data-bl="${i + 1}" aria-label="${U.LVN[i + 1]}">${U.botAvatar(i + 1, c.style)}</button>`).join('');
  const tiles = [['w', U.pieceSVG('k', 'w', c.skin)], ['r', '?'], ['b', U.pieceSVG('k', 'b', c.skin)]].map(([k, s]) => `<button class="ctile" data-bc="${k}" aria-label="Цвет">${s}</button>`).join('');
  page('botsPage', 'Боты', `<div class="bsay" id="botSay"></div><div class="bot-h"><div class="bot-av" id="botAv"></div><div><h3 id="botNm"></h3><small id="botSub"></small></div></div>
    <div class="field"><div class="row"><span>Уровень</span><b class="val" id="botLvT"></b></div><input type="range" id="botLvl" min="1" max="10" value="${c.level}" aria-label="Уровень бота"></div>
    <div class="bgrid" id="botGrid">${grid}</div>
    <div class="field"><span class="mute">Стиль игры</span><div class="seg" id="botStyle" style="margin-top:8px;width:100%">${Object.entries(U.STN).map(([k, n]) => `<button data-bs="${k}" style="flex:1">${n}</button>`).join('')}</div></div>`,
    `<div class="row" style="margin-bottom:10px;gap:10px"><div class="ctiles" id="colTiles">${tiles}</div><button class="tcbtn" style="margin:0;flex:1" data-open="time"><b id="botTcT"></b><span class="chev">⌄</span></button></div><button class="btn pri lg blk" id="botPlay">Играть</button>`);
  $('#botLvl').addEventListener('input', e => { U.setCfg('level', +e.target.value) });
  $('#botPlay').onclick = () => U.start({ mode: 'bot' });
}
function paintBots() {
  const c = cfg(); if (!$('#botsPage')) return;
  $('#botAv').innerHTML = U.botAvatar(c.level, c.style); $('#botNm').textContent = U.BOTN[c.level] + (c.style !== 'normal' ? ' · ' + U.STN[c.style] : '');
  $('#botSub').textContent = U.LVN[c.level] + ' · ' + U.LV[c.level].elo; $('#botLvT').textContent = U.LVN[c.level] + ' ' + U.LV[c.level].elo;
  const r = $('#botLvl'); r.value = c.level; r.style.setProperty('--p', (c.level - 1) / 9 * 100 + '%');
  $('#botSay').textContent = (SAY[c.level - 1] || SAY[0])[0]; $('#botTcT').textContent = U.tcLabel(c.tc);
  $$('#botGrid button').forEach(b => { b.classList.toggle('on', +b.dataset.bl === c.level); b.innerHTML = U.botAvatar(+b.dataset.bl, c.style) });
  $$('#botStyle button').forEach(b => b.classList.toggle('on', b.dataset.bs === c.style));
  $$('#colTiles .ctile').forEach(b => { b.classList.toggle('on', b.dataset.bc === c.color); if (b.dataset.bc !== 'r') b.innerHTML = U.pieceSVG('k', b.dataset.bc, c.skin) });
}
/* ---------- игра с другом ---------- */
function buildFriend() {
  const c = cfg();
  page('friendPage', 'Играть вживую', `<p class="mute" style="text-align:center">Игра с другом на одном устройстве</p>
    <div class="cfg-row"><b>Белые</b><input id="fnW" maxlength="20" value="${c.nameW}" aria-label="Имя белых"></div>
    <div style="display:grid;place-items:center;margin:-6px 0"><button class="gi" id="fnSwap" aria-label="Поменять местами" style="background:var(--panel-solid);border:1px solid var(--line-2);border-radius:50%">⇅</button></div>
    <div class="cfg-row"><b>Чёрные</b><input id="fnB" maxlength="20" value="${c.nameB}" aria-label="Имя чёрных"></div>
    <div class="cfg-row"><b>Вариант</b><span class="mute">Стандарт</span></div>
    <button class="cfg-row" data-open="time"><b>Контроль времени</b><span id="fnTc" class="mute"></span></button>
    ${row('Вращение доски', 'autoFlip')}`, `<button class="btn pri lg blk" id="fnPlay">Играть</button>`);
  $('#fnSwap').onclick = () => { const a = $('#fnW'), b = $('#fnB'), t = a.value; a.value = b.value; b.value = t };
  $('#fnPlay').onclick = () => U.start({ mode: 'friend', nameW: $('#fnW').value.trim() || 'Белые', nameB: $('#fnB').value.trim() || 'Чёрные' });
}
/* ---------- настройки партии (шторка) ---------- */
function buildSet() {
  sheet('setSheet', sh('Настройки') + row('Шкала оценки', 'evalbar') + row('Стрелка лучшего хода', 'arrows') + row('Значки качества ходов', 'badges') + row('Комментарии тренера', 'coach') + row('Шлейф хода', 'trail') + row('Звук', 'sound') +
    `<div class="res-act" style="margin-top:14px"><button class="btn" data-act="flip">Перевернуть доску</button><button class="btn" data-act="pgn">Скачать PGN</button><button class="btn" data-act="draw" data-only="bot,friend">Предложить ничью</button><button class="btn" data-act="resign" data-only="bot,friend">Сдаться</button><button class="btn wide" data-settings data-sheet-close>Все настройки…</button></div>`);
}
U.openSettings = () => { const m = U.getMode(); $$('#setSheet [data-only]').forEach(b => b.hidden = !b.dataset.only.split(',').includes(m)); U.openSheet('setSheet') };
/* ---------- меню анализа ---------- */
function buildAn() {
  sheet('anSheet', sh('Анализ') + `<div class="menu-list"><button class="mi" data-an="games">Партии Chess.com</button><div id="gamesBox" hidden></div><button class="mi" data-an="pgn">Вставить PGN</button>
    <div id="pgnBox" hidden><textarea class="in" id="pgnTa" rows="6" style="width:100%;padding:10px;box-sizing:border-box" placeholder="Вставьте PGN партии"></textarea><button class="btn pri blk" id="pgnGo" style="margin-top:8px">Загрузить</button></div>
    <button class="mi" data-act="review-all">Разобрать партию</button><button class="mi" data-act="pgn">Скачать PGN</button></div>`);
  $('#pgnGo').onclick = () => { const t = $('#pgnTa').value.trim(); if (!t) return; const g = n => { const m = new RegExp('\\[' + n + ' "([^"]*)"\\]').exec(t); return m ? m[1] : '' }; U.loadGame(t, { w: g('White'), b: g('Black') }); U.closeSheet('anSheet') };
}
U.openAnalysisMenu = () => U.openSheet('anSheet');
/* ---------- шторка настроек (весь список) ---------- */
function buildDrawer() {
  const dr = $('.drawer'); if (!dr) return;
  const hd = dr.firstElementChild.outerHTML, ac = dr.querySelector('.acc-open').outerHTML, c = cfg();
  const g = (t, body, open) => `<details class="sgrp"${open ? ' open' : ''}><summary>${t}</summary><div class="inner">${body}</div></details>`;
  const sets = `<div class="sets">${U.SETS.map(s => `<button class="setcard" data-set="${s.id}"><span class="pv" data-board="${s.board}"><i style="background:var(--sq-light)"></i><i style="background:var(--sq-dark)"></i><i style="background:${(U.TRAILS[s.trail].a || '#ef4444')}"></i></span>${s.n}</button>`).join('')}</div>`;
  const boards = `<div><div class="seg" style="width:100%"><button data-th="dark" style="flex:1">Тёмная</button><button data-th="light" style="flex:1">Светлая</button><button data-th="auto" style="flex:1">Авто</button></div></div><div class="boards">${BOARDS.map(([k, n]) => `<button class="swt" data-board="${k}"><i></i>${n}</button>`).join('')}</div>`;
  const skins = `<div class="boards">${U.SKINS.map(s => `<button class="swt sk" data-skin="${s.id}"><span class="pv skin-${s.id}">${U.pieceSVG('n', 'w', s.id)}${U.pieceSVG('q', 'b', s.id)}</span>${s.name}</button>`).join('')}</div>`;
  const trails = `<div class="trails">${Object.entries(U.TRAILS).map(([k, t]) => `<button data-trail="${k}">${t.n}<i style="background:${t.rb ? 'linear-gradient(90deg,#ef4444,#f59e0b,#22c55e,#38bdf8,#8b5cf6)' : `linear-gradient(90deg,${t.a},${t.b})`}"></i></button>`).join('')}</div>
    <div><span class="mute">Цвет шлейфа в партии с ботом</span><div class="seg" style="width:100%;margin-top:8px"><button data-tmode="quality" style="flex:1">По качеству хода</button><button data-tmode="fixed" style="flex:1">Выбранный</button></div></div>
    ${row('Подсветка клетки хода', 'ring')}<div class="seg" style="width:100%"><button data-ringst="ring" style="flex:1">Контур</button><button data-ringst="glow" style="flex:1">Свечение</button><button data-ringst="dash" style="flex:1">Пунктир</button></div>`;
  const game = row('Шкала оценки', 'evalbar') + row('Стрелка лучшего хода', 'arrows') + row('Значки качества ходов', 'badges') + row('Комментарии тренера', 'coach') +
    row('Иконки фигур в ходах', 'figs', info()) + `<p class="itip" hidden>Упрощённый режим: вместо букв (N, B, R) в списке ходов показываются иконки фигур, которыми сыграли.</p>` +
    `<div class="cfg-row"><b>Координаты на доске</b><button class="sw" id="coordSw" aria-label="Координаты" aria-pressed="true"></button></div>`;
  const snd = row('Звук', 'sound') + `<input type="range" id="volR" min="0" max="100" value="60" aria-label="Громкость">` + row('Эффекты (частицы, тряска, конфетти)', 'fx') + row('Серия (комбо)', 'combo') +
    `<div><span class="mute">Анимации интерфейса</span><div class="seg" style="width:100%;margin-top:8px"><button data-m="on" style="flex:1">Включены</button><button data-m="off" style="flex:1">Выключены</button></div></div>`;
  dr.innerHTML = hd + ac + g('Наборы', sets, true) + g('Тема и доска', boards) + g('Фигуры', skins) + g('Шлейф и подсветка', trails) + g('Партия', game) + g('Звук и эффекты', snd);
}
/* ---------- обновление подписей и состояний ---------- */
function refresh() {
  const c = cfg(); if (!c) return;
  const t = U.tcLabel(c.tc), a = $('#tcBtnT'); if (a) a.textContent = t; const f = $('#fnTc'); if (f) f.textContent = t;
  $$('#timeSheet [data-tcv]').forEach(b => b.classList.toggle('on', b.dataset.tcv === c.tc));
  $$('[data-set]').forEach(b => b.classList.toggle('on', b.dataset.set === c.set));
  $$('[data-skin]').forEach(b => b.classList.toggle('on', b.dataset.skin === c.skin));
  $$('[data-trail]').forEach(b => b.classList.toggle('on', b.dataset.trail === c.trailStyle));
  $$('[data-tmode]').forEach(b => b.classList.toggle('on', b.dataset.tmode === c.trailMode));
  $$('[data-ringst]').forEach(b => b.classList.toggle('on', b.dataset.ringst === c.ringStyle));
  $$('[data-cfg]').forEach(b => b.setAttribute('aria-pressed', !!c[b.dataset.cfg]));
  paintBots();
}
U.onCfg = refresh;
document.addEventListener('DOMContentLoaded', () => {
  buildDrawer(); buildTime(); buildBots(); buildFriend(); buildSet(); buildAn();
  refresh();
  document.addEventListener('click', e => {
    const t = e.target, c = t.closest.bind(t);
    const op = c('[data-open]'); if (op) { const k = op.dataset.open; k === 'time' ? U.openSheet('timeSheet') : $('#' + k + 'Page').classList.add('open') }
    if (c('[data-page-close]')) c('.spage').classList.remove('open');
    if (c('[data-sheet-close]')) { const w = c('.sheetwrap'); if (w) w.classList.remove('open') }
    if (t.classList.contains('sheetwrap')) t.classList.remove('open');
    const tv = c('[data-tcv]'); if (tv) { U.setTC(tv.dataset.tcv); U.closeSheet('timeSheet') }
    const st = c('[data-set]'); if (st) U.applySet(st.dataset.set);
    const sk = c('[data-skin]'); if (sk) U.setCfg('skin', sk.dataset.skin);
    const tr = c('[data-trail]'); if (tr) U.setCfg('trailStyle', tr.dataset.trail);
    const tm = c('[data-tmode]'); if (tm) U.setCfg('trailMode', tm.dataset.tmode);
    const rs = c('[data-ringst]'); if (rs) U.setCfg('ringStyle', rs.dataset.ringst);
    const bl = c('[data-bl]'); if (bl) U.setCfg('level', +bl.dataset.bl);
    const bs = c('[data-bs]'); if (bs) U.setCfg('style', bs.dataset.bs);
    const bc = c('[data-bc]'); if (bc) U.setCfg('color', bc.dataset.bc);
    const it = c('[data-itip]'); if (it) { const p = it.closest('.cfg-row').nextElementSibling; if (p) p.hidden = !p.hidden }
    const an = c('[data-an]'); if (an) { $(an.dataset.an === 'games' ? '#gamesBox' : '#pgnBox').toggleAttribute('hidden') }
    if (c('#setSheet [data-act],#anSheet [data-act]')) { const w = c('.sheetwrap'); if (w) w.classList.remove('open') }
    if (c('[data-gi]')) U.closeSheet('anSheet');
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const o = $$('.sheetwrap.open,.spage.open').pop(); if (o) o.classList.remove('open') } });
  addEventListener('hashchange', closeAll);
});
})();
