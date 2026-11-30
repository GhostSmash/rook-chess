/* Chess.com Published-Data API (публичный, без ключей, поддерживает CORS). https://www.chess.com/news/view/published-data-api */
(() => {
const BASE = 'https://api.chess.com/pub/player/';
const OK_NAME = /^[A-Za-z0-9_-]{3,25}$/;
async function getJSON(url) {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('Chess.com ответил ' + r.status);
  return r.json();
}
const DRAW = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];
window.RookChess = {
  validName: u => OK_NAME.test(u || ''),
  /* Точный поиск по нику: у Chess.com нет публичного поиска, возвращается ровно один аккаунт или null */
  profile: u => getJSON(BASE + encodeURIComponent(u.toLowerCase())),
  stats: u => getJSON(BASE + encodeURIComponent(u.toLowerCase()) + '/stats'),
  /* последние партии: идём по месячным архивам от новых к старым */
  async games(u, limit = 15) {
    const a = await getJSON(BASE + encodeURIComponent(u.toLowerCase()) + '/games/archives');
    const out = [];
    for (const url of ((a && a.archives) || []).slice(-4).reverse()) {
      const j = await getJSON(url);
      if (j && j.games) out.push(...j.games.slice().reverse());
      if (out.length >= limit) break;
    }
    return out.filter(g => g.pgn).slice(0, limit);
  },
  ratings(s) {
    s = s || {};
    const g = k => (s[k] && s[k].last ? { r: s[k].last.rating, best: s[k].best ? s[k].best.rating : null } : null);
    return { rapid: g('chess_rapid'), blitz: g('chess_blitz'), bullet: g('chess_bullet'),
      tactics: s.tactics && s.tactics.highest ? { r: s.tactics.highest.rating, best: s.tactics.highest.rating } : null };
  },
  /* исход партии глазами игрока: 'win' | 'loss' | 'draw' */
  outcome(g, u) {
    const me = g.white.username.toLowerCase() === u.toLowerCase() ? g.white : g.black;
    return me.result === 'win' ? 'win' : DRAW.includes(me.result) ? 'draw' : 'loss';
  },
  newCode() {
    const al = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = new Uint8Array(6);
    crypto.getRandomValues(a);
    return 'rook-' + [...a].map(x => al[x % al.length]).join('');
  }
};
})();
