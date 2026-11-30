/* Аккаунт: вход (Google, Email/Пароль через Firebase), привязка Chess.com с проверкой кодом в поле Location,
   подтягивание аватара/рейтингов, загрузка последних партий. Без настроенного Firebase работает локальный режим. */
(() => {
const U = window.ChessUI, CC = window.RookChess, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
let cloud = { enabled: false }, user = null, ready = false;
const st = { step: 'idle', found: null, busy: false, msg: '', err: '', games: null };
const P = () => U.store.get();
const pendKey = () => 'rook.pending.' + (U.uid || 'local');
const getPend = () => { try { return JSON.parse(localStorage.getItem(pendKey()) || 'null') } catch (e) { return null } };
const setPend = v => v ? localStorage.setItem(pendKey(), JSON.stringify(v)) : localStorage.removeItem(pendKey());
const signedIn = () => !cloud.enabled || !!user;           // в локальном режиме вход не нужен
const name = () => (P().cc && P().cc.username) || (user && (user.displayName || (user.email || '').split('@')[0])) || 'Игрок';
const errText = e => ({ 'auth/invalid-credential': 'Неверный email или пароль', 'auth/invalid-email': 'Некорректный email', 'auth/email-already-in-use': 'Этот email уже зарегистрирован, нажмите «Войти»', 'auth/weak-password': 'Пароль слишком простой (минимум 6 символов)', 'auth/popup-closed-by-user': 'Окно входа закрыто', 'auth/unauthorized-domain': 'Домен не добавлен в Firebase → Authentication → Settings → Authorized domains', 'auth/network-request-failed': 'Нет сети', 'auth/too-many-requests': 'Слишком много попыток, подождите', 'permission-denied': 'Нет доступа: проверьте правила Firestore (FIREBASE_SETUP.md, шаг 5)' }[e.code] || e.message || 'Ошибка');

/* ---------- отображение профиля на экранах ---------- */
function setAv(el, url, letter) { if (!el) return; if (url) { el.style.backgroundImage = `url("${url}")`; el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center'; el.textContent = '' } else { el.style.backgroundImage = ''; el.textContent = letter } }
U.applyProfile = function () {
  const p = P(), cc = p.cc, nm = name(), L = (nm[0] || 'И').toUpperCase(), av = cc && cc.avatar || (user && user.photoURL) || '';
  const set = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t };
  ['helloAv', 'drAv', 'pAv'].forEach(id => setAv(document.getElementById(id), av, L));
  const has = !!(user || cc);
  set('acctLbl', has ? nm : 'Войти'); set('drAcctT', has ? nm : 'Войти в аккаунт');
  set('drAcctS', cc ? 'Chess.com · @' + cc.username : user ? 'Профиль сохранён в облаке' : 'Google, Email и Chess.com');
  set('helloName', 'Добрый вечер, ' + nm);
  set('helloSub', cc ? 'Chess.com: @' + cc.username + (cc.country ? ' · ' + cc.country : '') : has ? 'Привяжите Chess.com, чтобы увидеть рейтинги' : 'Войдите, чтобы сохранять партии и достижения');
  set('pName', nm); set('pSub', cc ? '@' + cc.username + ' на Chess.com' : user ? user.email || 'Вы вошли' : 'Гость. Войдите, чтобы сохранять прогресс');
  const sk = document.querySelector('.streak'); if (sk && sk.lastChild) sk.lastChild.textContent = p.stats.streak + ' побед подряд';
  /* карточки рейтингов: Рапид, Блиц, Пуля, Задачи */
  const r = cc && cc.stats ? CC.ratings(cc.stats) : null, keys = ['rapid', 'blitz', 'bullet', 'tactics'];
  $$('.stat').forEach((card, i) => {
    const n = card.querySelector('.num'), d = card.querySelector('.delta'), sp = card.querySelector('.spark'), v = r && r[keys[i]];
    if (sp) sp.style.display = 'none';
    if (v) { n.dataset.na = ''; delete n.dataset.na; n.dataset.n = v.r; n.textContent = v.r; d.className = 'delta'; d.textContent = v.best ? 'лучший: ' + v.best : 'Chess.com' }
    else { n.dataset.na = '1'; n.textContent = '—'; d.className = 'delta'; d.textContent = cc ? 'нет данных' : 'привяжите Chess.com' }
  });
  renderGames();
};
async function refreshCC() {
  const cc = P().cc; if (!cc) return;
  try {
    const [pr, s] = await Promise.all([CC.profile(cc.username), CC.stats(cc.username)]);
    if (pr) { cc.avatar = pr.avatar || cc.avatar || ''; cc.name = pr.name || cc.name || ''; cc.url = pr.url || cc.url }
    cc.stats = s || cc.stats; cc.fetched = Date.now();
    try { localStorage.setItem('rook.profile.' + (U.uid || 'guest'), JSON.stringify(P())) } catch (e) {}
  } catch (e) { /* оффлайн: показываем сохранённое */ }
  U.applyProfile();
}

/* ---------- синхронизация с облаком ---------- */
let pushT = 0;
function pushLater() { if (!cloud.enabled || !user) return; clearTimeout(pushT); pushT = setTimeout(() => { const p = P(); cloud.save(user.uid, { name: name(), ach: p.ach, stats: p.stats }).catch(() => {}) }, 800) }
async function onUser(u) {
  user = u; U.uid = u ? u.uid : null; U.store.reload(); st.step = 'idle'; st.err = ''; st.msg = '';
  if (u) {
    try {
      const guest = JSON.parse(localStorage.getItem('rook.profile.guest') || '{}');
      let doc = await cloud.load(u.uid);
      if (!doc) { await cloud.create(u.uid, { name: u.displayName || (u.email || '').split('@')[0] || 'Игрок', email: u.email || '', photo: u.photoURL || '', createdAt: Date.now(), ach: guest.ach || {}, stats: guest.stats || {} }); doc = await cloud.load(u.uid) }
      U.store.merge(doc); U.store.merge({ ach: guest.ach, stats: guest.stats });
    } catch (e) { st.err = errText(e) }
    if (getPend()) st.step = 'verify';
  }
  U.applyProfile(); U.renderProfile && U.renderProfile(); draw(); refreshCC(); pushLater();
}

/* ---------- окно аккаунта ---------- */
function ccCard(p, extra) {
  return `<div class="cc-card"><i class="av" style="${p.avatar ? `background:url('${esc(p.avatar)}') center/cover` : ''}">${p.avatar ? '' : esc((p.username || '?')[0].toUpperCase())}</i><div><b>@${esc(p.username)}</b><small>${esc([p.name, p.country && String(p.country).split('/').pop()].filter(Boolean).join(' · ') || 'Chess.com')}</small></div>${extra || ''}</div>`;
}
function draw(force) {
  const b = $('#acctBody'); if (!b || !$('#acct') || (force !== true && !$('#acct').classList.contains('open'))) return;
  const ic = U.ic, p = P(), cc = p.cc, pend = getPend();
  let h = `<div class="row"><h2>Аккаунт</h2><button class="btn ghost sm icon" data-close-acct aria-label="Закрыть">${ic('close')}</button></div>`;
  if (!cloud.enabled) h += `<p class="mute small">Firebase не настроен (см. FIREBASE_SETUP.md). Профиль и Chess.com хранятся на этом устройстве, без защиты от двойной привязки.</p>`;
  if (cloud.enabled && !user) {
    h += `<p class="mute">Войдите, чтобы сохранять профиль, достижения и привязать Chess.com.</p>
    <button class="btn gbtn lg blk" data-ac="google">${U.GL}Продолжить через Google</button>
    <div class="sep">или Email</div>
    <input class="in" id="acEmail" type="email" placeholder="Email" autocomplete="email" aria-label="Email">
    <input class="in" id="acPass" type="password" placeholder="Пароль, от 6 символов" autocomplete="current-password" aria-label="Пароль">
    <div class="ask"><button class="btn pri" data-ac="signin" style="flex:1">Войти</button><button class="btn" data-ac="signup" style="flex:1">Регистрация</button></div>
    <button class="btn ghost sm" data-ac="reset">Забыли пароль?</button>`;
  } else {
    if (user) h += `<div class="acc-row"><i class="av" style="${user.photoURL ? `background:url('${esc(user.photoURL)}') center/cover` : ''}">${user.photoURL ? '' : esc(name()[0].toUpperCase())}</i><div><b>${esc(user.displayName || user.email || 'Игрок')}</b><small>${esc(user.email || '')}</small></div><button class="btn ghost sm" data-ac="out">Выйти</button></div>`;
    h += `<div class="sep">Chess.com</div>`;
    if (cc) {
      h += ccCard(cc, '<span class="tag">' + ic('check') + 'Привязан</span>') +
        `<div class="ask"><button class="btn" data-ac="refresh" style="flex:1">Обновить</button><button class="btn ghost" data-ac="unlink" style="flex:1">Отвязать</button></div>`;
    } else if (st.step === 'verify' && pend) {
      h += `<p class="mute small">Шаг 2 из 2. Подтвердите, что <b>@${esc(pend.username)}</b> ваш: вставьте код в поле «Местоположение» (Location) в настройках профиля на Chess.com и сохраните.</p>
      <div class="codebox"><code id="ccCode">${esc(pend.code)}</code><button class="btn sm" data-ac="copy">Копировать</button></div>
      <ol class="steps"><li>Chess.com → ваш профиль → Настройки (Settings) → Профиль</li><li>В поле «Местоположение» напишите код (можно после города) и сохраните</li><li>Вернитесь сюда и нажмите «Проверить»</li></ol>
      <div class="ask"><button class="btn pri" data-ac="verify" style="flex:1">Проверить</button><button class="btn ghost" data-ac="cancel" style="flex:1">Отмена</button></div>
      <p class="mute small">Код можно удалить из Location после привязки. Chess.com кэширует профиль, поэтому изменение иногда видно не сразу.</p>`;
    } else if (st.step === 'found' && st.found) {
      const f = st.found;
      h += `<p class="mute small">Шаг 1 из 2. Это ваш аккаунт?</p>` + ccCard(f) +
        (st.taken ? `<p class="err small">Этот аккаунт Chess.com уже привязан к другому профилю на сайте.</p>` : '') +
        `<div class="ask"><button class="btn pri" data-ac="start" style="flex:1"${st.taken ? ' disabled' : ''}>Привязать</button><button class="btn ghost" data-ac="cancel" style="flex:1">Другой ник</button></div>`;
    } else {
      h += `<p class="mute small">Введите точный ник на Chess.com. Мы найдём аккаунт и попросим подтвердить владение.</p>
      <div class="ask"><input class="in" id="ccUser" placeholder="Ник на Chess.com" autocomplete="off" autocapitalize="off" aria-label="Ник на Chess.com"><button class="btn pri" data-ac="find">Найти</button></div>`;
    }
  }
  if (st.busy) h += `<p class="mute small">Подождите…</p>`;
  if (st.err) h += `<p class="err small">${esc(st.err)}</p>`;
  if (st.msg) h += `<p class="ok small">${esc(st.msg)}</p>`;
  b.innerHTML = h;
}
const redraw = () => { draw(); };
async function run(fn) { st.busy = true; st.err = ''; st.msg = ''; const b = $('#acctBody'); if (b) b.insertAdjacentHTML('beforeend', '<p class="mute small">Подождите…</p>'); try { await fn() } catch (e) { st.err = errText(e) } st.busy = false; redraw() }
const val = id => { const e = document.getElementById(id); return e ? e.value.trim() : '' };

const ACTIONS = {
  google: () => run(() => cloud.google()),
  signin: () => run(() => cloud.signIn(val('acEmail'), val('acPass'))),
  signup: () => run(() => cloud.signUp(val('acEmail'), val('acPass'))),
  reset: () => run(async () => { if (!val('acEmail')) throw new Error('Введите email выше'); await cloud.reset(val('acEmail')); st.msg = 'Письмо для сброса пароля отправлено' }),
  out: () => run(() => cloud.out()),
  find: () => run(async () => {
    const u = val('ccUser').replace(/^@/, '');
    if (!CC.validName(u)) throw new Error('Ник: 3–25 символов, латиница, цифры, _ и -');
    const pr = await CC.profile(u);
    if (!pr) throw new Error('Аккаунт «' + u + '» не найден. Проверьте точность ника');
    st.found = { username: pr.username, avatar: pr.avatar || '', name: pr.name || '', country: pr.country || '', url: pr.url, id: pr.player_id };
    st.taken = false;
    if (cloud.enabled && user) { const o = await cloud.linkOwner(pr.username); st.taken = !!o && o !== user.uid }
    st.step = 'found';
  }),
  start: () => { if (!st.found) return; setPend({ username: st.found.username, code: CC.newCode(), at: Date.now() }); st.step = 'verify'; st.err = ''; redraw() },
  cancel: () => { setPend(null); st.step = 'idle'; st.found = null; st.err = ''; redraw() },
  copy: () => { const c = (getPend() || {}).code; if (c) { try { navigator.clipboard.writeText(c) } catch (e) {} U.toast('Код скопирован') } },
  verify: () => run(async () => {
    const pend = getPend(); if (!pend) throw new Error('Начните привязку заново');
    const pr = await CC.profile(pend.username);
    if (!pr) throw new Error('Аккаунт не найден');
    const loc = String(pr.location || '');
    if (!loc.toLowerCase().includes(pend.code.toLowerCase())) throw new Error('Код пока не найден в поле Location (сейчас: «' + (loc || 'пусто') + '»). Сохраните профиль на Chess.com, подождите минуту-две и повторите');
    const cc = { username: pr.username, id: pr.player_id || null, avatar: pr.avatar || '', url: pr.url || '', name: pr.name || '', country: String(pr.country || '').split('/').pop() };
    if (cloud.enabled && user) { try { await cloud.link(user.uid, cc) } catch (e) { if (e.code === 'cc/taken') throw new Error('Этот аккаунт Chess.com уже привязан к другому профилю на сайте'); throw e } }
    P().cc = cc; U.store.save(); setPend(null); st.step = 'idle'; st.found = null; st.msg = 'Аккаунт Chess.com привязан'; U.toast('Chess.com привязан');
    await refreshCC();
  }),
  refresh: () => run(async () => { await refreshCC(); st.msg = 'Данные обновлены' }),
  unlink: () => { if (!confirm('Отвязать Chess.com?')) return; run(async () => { const cc = P().cc; if (cloud.enabled && user && cc) await cloud.unlink(user.uid, cc.username); P().cc = null; U.store.save(); st.games = null; U.applyProfile(); renderGames() }) },
  games: () => loadGames()
};

/* ---------- партии Chess.com для анализа ---------- */
function renderGames() {
  const box = $('#gamesBox'); if (!box) return; const cc = P().cc;
  if (!cc) { box.innerHTML = `<p class="mute">Привяжите аккаунт Chess.com, чтобы загрузить свои последние партии.</p><button class="btn pri blk" data-account>Привязать Chess.com</button>`; return }
  let h = `<button class="btn pri blk" data-ac="games"${st.gbusy ? ' disabled' : ''}>${st.gbusy ? 'Загружаем…' : 'Загрузить последние партии'}</button>`;
  if (st.gerr) h += `<p class="err small">${esc(st.gerr)}</p>`;
  if (st.games) h += st.games.length ? `<div class="glist">${st.games.map((g, i) => {
    const w = g.white.username, bl = g.black.username, o = CC.outcome(g, cc.username), d = new Date((g.end_time || 0) * 1000);
    return `<button class="gi ${o}" data-gi="${i}"><b>${esc(w)} <span>${g.white.rating || ''}</span></b><b>${esc(bl)} <span>${g.black.rating || ''}</span></b><small>${{ win: 'Победа', loss: 'Поражение', draw: 'Ничья' }[o]} · ${esc(g.time_class || '')} · ${d.toLocaleDateString('ru-RU')}</small></button>`;
  }).join('')}</div>` : `<p class="mute">Партий не найдено.</p>`;
  box.innerHTML = h;
}
async function loadGames() {
  const cc = P().cc; if (!cc || st.gbusy) return;
  st.gbusy = true; st.gerr = ''; renderGames();
  try { st.games = await CC.games(cc.username, 15) } catch (e) { st.gerr = 'Не удалось загрузить: ' + e.message }
  st.gbusy = false; renderGames();
}

/* ---------- инициализация ---------- */
document.addEventListener('DOMContentLoaded', async () => {
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-ac]');
    if (a && !a.disabled) { const f = ACTIONS[a.dataset.ac]; f && f() }
    const gi = e.target.closest('[data-gi]');
    if (gi && st.games) { const g = st.games[+gi.dataset.gi], cc = P().cc, mineBlack = g.black.username.toLowerCase() === cc.username.toLowerCase(); U.loadGame(g.pgn, { w: g.white.username, b: g.black.username, flip: mineBlack }) }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'ccUser') ACTIONS.find(); else if (e.target.id === 'acPass' || e.target.id === 'acEmail') ACTIONS.signin();
  });
  U.acctRender = () => draw(true);
  U.store.onSave = pushLater;
  U.applyProfile(); renderGames();
  cloud = await (window.RookCloudReady || Promise.resolve({ enabled: false }));
  if (cloud.enabled) cloud.onAuth(onUser); else { U.store.reload(); U.applyProfile(); U.renderProfile && U.renderProfile(); refreshCC(); if (getPend()) st.step = 'verify' }
  ready = true;
});
U.getCC = () => P().cc;
})();
