/* Профиль игрока: хранилище (локально + синхронизация через account.js), достижения, уведомления, витрина. */
(() => {
const U = window.ChessUI, $ = s => document.querySelector(s), esc = t => String(t).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const RAR = { common: ['Обычная', 1], rare: ['Редкая', 2], epic: ['Эпическая', 3], legend: ['Легендарная', 4] };
const LIST = [
  { id: 'first_win', r: 'common', ic: '♚', n: 'Первая победа', d: 'Выиграйте партию у компьютера' },
  { id: 'night_owl', r: 'common', ic: '☾', n: 'Ночной воин', d: 'Победите между полуночью и 6 утра' },
  { id: 'miniature', r: 'common', ic: '⚡', n: 'Миниатюра', d: 'Поставьте мат не позже 20-го хода' },
  { id: 'first_brilliant', r: 'rare', ic: '!!', n: 'Первый бриллиант', d: 'Сделайте блестящий ход !!' },
  { id: 'no_mistakes', r: 'rare', ic: '✓', n: 'Чистая партия', d: 'Сыграйте 15+ ходов без неточностей, ошибок и зевков' },
  { id: 'combo5', r: 'rare', ic: '×5', n: 'Горячая серия', d: 'Серия точных ходов x5 в одной партии' },
  { id: 'streak3', r: 'rare', ic: '3', n: 'Победная тройка', d: 'Три победы подряд' },
  { id: 'combo10', r: 'epic', ic: '×10', n: 'Инферно', d: 'Серия точных ходов x10 в одной партии' },
  { id: 'streak5', r: 'epic', ic: '5', n: 'Пять из пяти', d: 'Пять побед подряд' },
  { id: 'comeback', r: 'epic', ic: '↑', n: 'Феникс', d: 'Выиграйте, побывав в проигрыше на 3 пешки и больше' },
  { id: 'smothered', r: 'epic', ic: '♞', n: 'Спёртый мат', d: 'Поставьте мат конём, когда король заблокирован своими фигурами' },
  { id: 'knight_check', r: 'epic', ic: '♘', n: 'Конь-коронация', d: 'Превратите пешку в коня с шахом' },
  { id: 'giant', r: 'epic', ic: '♛', n: 'Убийца гигантов', d: 'Победите компьютер 8 уровня или выше' },
  { id: 'knight_mate', r: 'legend', ic: '♞', n: 'Конь-убийца', d: 'Превратите пешку в коня и поставьте этим ходом мат' },
  { id: 'streak10', r: 'legend', ic: '10', n: 'Непобедимый', d: 'Десять побед подряд' }
];
const ST0 = () => ({ games: 0, wins: 0, losses: 0, draws: 0, streak: 0, best: 0 });
const key = () => 'rook.profile.' + (U.uid || 'guest');
const load = () => { let p = {}; try { p = JSON.parse(localStorage.getItem(key()) || '{}') } catch (e) {} return { ach: p.ach || {}, stats: Object.assign(ST0(), p.stats), cc: p.cc || null } };
let P = load();
U.ACH = LIST;
U.store = {
  get: () => P,
  reload() { P = load() },
  save() { try { localStorage.setItem(key(), JSON.stringify(P)) } catch (e) {} U.store.onSave && U.store.onSave(P); renderProfile() },
  /* объединяем данные аккаунта и локальные: достижения складываются, счётчики берём там, где партий больше */
  merge(remote) {
    if (!remote) return;
    Object.entries(remote.ach || {}).forEach(([k, v]) => { if (!P.ach[k] || v < P.ach[k]) P.ach[k] = v });
    if (remote.stats && (remote.stats.games || 0) >= P.stats.games) P.stats = Object.assign(ST0(), remote.stats);
    if ('chesscom' in remote) P.cc = remote.chesscom ? Object.assign({}, P.cc || {}, remote.chesscom) : null;
    try { localStorage.setItem(key(), JSON.stringify(P)) } catch (e) {}
  }
};
/* ---- уведомление ---- */
function popup(a) {
  let box = $('#achBox'); if (!box) { box = document.createElement('div'); box.id = 'achBox'; document.body.appendChild(box) }
  const el = document.createElement('div'); el.className = 'ach-toast r-' + a.r;
  el.innerHTML = `<i class="ach-ic">${esc(a.ic)}</i><div><small>Достижение получено · ${RAR[a.r][0]}</small><b>${esc(a.n)}</b><span>${esc(a.d)}</span></div>`;
  box.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
  try { U.sfx && U.sfx.brilliant() } catch (e) {}
  if (RAR[a.r][1] >= 3 && U.party) U.party();
  setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 500) }, 5600);
}
const queue = []; let qBusy = false;
function next() { const a = queue.shift(); if (!a) { qBusy = false; return } qBusy = true; setTimeout(() => { popup(a); setTimeout(next, 1800) }, 300) }
function grant(id) {
  if (P.ach[id]) return; const a = LIST.find(x => x.id === id); if (!a) return;
  P.ach[id] = Date.now(); U.store.save(); queue.push(a); if (!qBusy) next();
}
U.ach = { grant, list: LIST };
/* ---- события игры ---- */
U.hooks.move = [({ rec }) => {
  if (rec.cls === 'brilliant') grant('first_brilliant');
  if (rec.promotion === 'n' && rec.mated) grant('knight_mate');
  else if (rec.promotion === 'n' && rec.chk) grant('knight_check');
  if (rec.smothered) grant('smothered');
}];
U.hooks.game = [g => {
  const s = P.stats; s.games++;
  if (g.win) { s.wins++; s.streak++; s.best = Math.max(s.best, s.streak) } else if (g.loss) { s.losses++; s.streak = 0 } else s.draws++;
  if (g.win) {
    grant('first_win');
    if (g.hour < 6) grant('night_owl');
    if (g.kind === 'mate' && g.plies <= 40) grant('miniature');
    if (g.minEval <= -300) grant('comeback');
    if (g.level >= 8) grant('giant');
  }
  if (s.streak >= 3) grant('streak3'); if (s.streak >= 5) grant('streak5'); if (s.streak >= 10) grant('streak10');
  if (g.bestCombo >= 5) grant('combo5'); if (g.bestCombo >= 10) grant('combo10');
  if (g.stats.moves >= 15 && !(g.stats.inaccuracy + g.stats.mistake + g.stats.blunder)) grant('no_mistakes');
  U.store.save(); U.applyProfile && U.applyProfile();
}];
/* ---- витрина в профиле ---- */
function renderProfile() {
  const g = $('#achGrid'); if (!g) return;
  const got = LIST.filter(a => P.ach[a.id]).length; $('#achCount').textContent = got + ' из ' + LIST.length;
  g.innerHTML = LIST.slice().sort((a, b) => (!!P.ach[b.id] - !!P.ach[a.id]) || RAR[a.r][1] - RAR[b.r][1]).map(a => {
    const on = !!P.ach[a.id];
    return `<div class="ach r-${a.r}${on ? ' on' : ''}"><i class="ach-ic">${on ? esc(a.ic) : '🔒'}</i><div><b>${esc(a.n)}</b><span>${esc(a.d)}</span><small>${RAR[a.r][0]}${on ? ' · ' + new Date(P.ach[a.id]).toLocaleDateString('ru-RU') : ''}</small></div></div>`;
  }).join('');
  const s = P.stats, cc = P.cc;
  $('#pStats').innerHTML = [['Партий', s.games], ['Побед', s.wins], ['Серия', s.streak], ['Рекорд серии', s.best]].map(x => `<div><b>${x[1]}</b><small>${x[0]}</small></div>`).join('');
  U.applyProfile && U.applyProfile();
}
U.renderProfile = renderProfile;
document.addEventListener('DOMContentLoaded', () => {
  const o = U.onRoute; U.onRoute = k => { o && o(k); if (k === 'profile') renderProfile() };
  renderProfile();
});
})();
