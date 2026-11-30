/* Eval number tween (respects the animation setting). Used by board.js setEval. */
(() => { const U = window.ChessUI = window.ChessUI || {};
U.scramble = (el, t, ms = 420) => {
  if (!el) return; const off = document.documentElement.dataset.motion === 'off';
  const to = parseFloat(t), from = parseFloat(el.dataset.v ?? el.textContent);
  cancelAnimationFrame(el._r);
  if (off || isNaN(to) || isNaN(from)) { el.textContent = t; el.dataset.v = isNaN(to) ? '' : to; return }
  el.dataset.v = to; const s = performance.now();
  const f = n => { const k = Math.min(1, (n - s) / ms), v = from + (to - from) * (1 - Math.pow(1 - k, 3)); el.textContent = (v >= 0 ? '+' : '') + v.toFixed(1); if (k < 1) el._r = requestAnimationFrame(f) };
  el._r = requestAnimationFrame(f);
};
U.type = (el, t) => { if (el) el.textContent = t };
})();
