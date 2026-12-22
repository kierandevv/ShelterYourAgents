// Shared drawing helpers: thick ink outlines, flat fills, a lit top edge and a
// shaded base. Everything in the vault is built from these.
export const INK = '#14100c';
export const TAU = Math.PI * 2;

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; }

export function shade(hex, k) {   // k: -1 black … 1 white
  const n = parseInt(hex.slice(1), 16), to = k < 0 ? 0 : 255, a = Math.abs(k);
  const f = (v) => Math.round(v + (to - v) * a);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

export function rr(c, x, y, w, h, r = 3) { c.beginPath(); c.roundRect(x, y, w, h, r); }
export function poly(c, pts, fill, lw = 1.8, stroke = INK) {
  c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (lw) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); }
}
export function vgrad(c, y0, y1, ...stops) { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }
export function hgrad(c, x0, x1, ...stops) { const g = c.createLinearGradient(x0, 0, x1, 0); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }

export function box(c, x, y, w, h, fill, r = 2.5, lw = 1.8) {
  c.save();
  rr(c, x, y, w, h, r); c.fillStyle = fill; c.fill(); c.clip();
  c.fillStyle = 'rgba(255,255,255,.17)'; c.fillRect(x, y, w, Math.min(2.6, h * 0.2));
  c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, y + h * 0.7, w, h * 0.3); c.fillRect(x + w * 0.84, y, w * 0.16, h);
  c.restore();
  rr(c, x, y, w, h, r); c.strokeStyle = INK; c.lineWidth = lw; c.stroke();
}
export function drum(c, x, y, w, h, col, bands = 2) {   // upright cylinder
  c.save(); rr(c, x, y, w, h, 4); c.fillStyle = hgrad(c, x, x + w, shade(col, -0.35), shade(col, 0.28), col, shade(col, -0.5)); c.fill(); c.restore();
  c.strokeStyle = INK; c.lineWidth = 1.8; rr(c, x, y, w, h, 4); c.stroke();
  c.lineWidth = 1.2; for (let i = 1; i <= bands; i++) line(c, x + 1, y + (h * i) / (bands + 1), x + w - 1, y + (h * i) / (bands + 1), 'rgba(0,0,0,.5)', 1.4);
}
export function line(c, x0, y0, x1, y1, col = INK, w = 1.6) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); }
export function disc(c, x, y, r, fill, lw = 1.6) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); } }

export function pipe(c, pts, col = '#7a5a45', w = 6) {
  const go = () => { c.beginPath(); pts.forEach((p, i) => { if (!i) c.moveTo(...p); else if (i < pts.length - 1) c.arcTo(...p, ...pts[i + 1], w * 1.3); else c.lineTo(...p); }); };
  c.lineCap = 'butt'; c.lineJoin = 'round';
  go(); c.strokeStyle = INK; c.lineWidth = w + 3; c.stroke();
  go(); c.strokeStyle = col; c.lineWidth = w; c.stroke();
  c.save(); c.translate(0, -w * 0.22); go(); c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = w * 0.24; c.stroke(); c.restore();
}

export function screen(c, x, y, w, h, tint = '#58e0b0', casing = '#6d756f') {
  box(c, x - 3, y - 3, w + 6, h + 6, casing, 4);
  rr(c, x, y, w, h, 3); c.fillStyle = vgrad(c, y, y + h, '#0d2a26', '#071513'); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
  c.save(); rr(c, x, y, w, h, 3); c.clip(); c.globalAlpha = 0.16; c.fillStyle = tint; c.fillRect(x, y, w, h);
  c.globalAlpha = 0.18; poly(c, [[x, y], [x + w * 0.45, y], [x + w * 0.15, y + h], [x, y + h]], '#fff', 0); c.restore();
}

// Lines of text that scroll up a screen.
export function scroll(c, x, y, w, h, t, tint = '#6ff0bd', seed = 1, speed = 7) {
  c.save(); c.beginPath(); c.rect(x + 1, y + 1, w - 2, h - 2); c.clip(); c.fillStyle = tint;
  const row = 3.6, off = t * speed, first = Math.floor(off / row);
  for (let i = 0; i <= h / row + 1; i++) {
    const r = rng((first + i) * 77 + seed), ind = 2 + Math.floor(r() * 3) * 2.6, len = 3 + r() * (w - ind - 6);
    c.globalAlpha = 0.45 + r() * 0.5; c.fillRect(x + ind, y + i * row - (off % row), len, 1.5);
  }
  c.restore();
}

let sprite;
export function glow(c, x, y, r, col, a = 1) {   // cheap additive light
  sprite ||= new Map();
  let s = sprite.get(col);
  if (!s) {
    s = document.createElement('canvas'); s.width = s.height = 128;
    const g = s.getContext('2d'), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, col); grad.addColorStop(0.35, col + '66'); grad.addColorStop(1, col + '00'); g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    sprite.set(col, s);
  }
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= Math.max(0, Math.min(1, a)); c.drawImage(s, x - r, y - r, r * 2, r * 2); c.restore();
}

export const LED = ['#7dff9a', '#ffcf4d', '#ff6a4d', '#6fd8ff'];
export const FONT = '"Bahnschrift", "Roboto Condensed", "Arial Narrow", "Helvetica Neue", sans-serif';
export const font = (px, weight = 700) => `condensed ${weight} ${px}px ${FONT}`;
