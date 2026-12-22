import { INK, TAU, hash, shade, disc, line, rr, poly } from './paint.js';

export const PROVIDERS = {
  claude: { name: 'Claude', suit: '#d2693f', trim: '#ffe1b0', ui: '#ff9a6b' },
  codex: { name: 'Codex', suit: '#e6e3d6', trim: '#2f9e73', ui: '#f1efe4' },
  gemini: { name: 'Gemini', suit: '#3d6fd6', trim: '#ffd45c', ui: '#8db4ff' },
};
const SKIN = ['#f6cfa8', '#eab98c', '#cf9465', '#a86d45', '#7a4b30', '#f3c6a5'];
const HAIR = ['#2b1c14', '#5b3420', '#8a5426', '#d9a441', '#1b1a1f', '#a33c22', '#8f8a84'];

export function look(id) {
  const h = hash(id);
  return { skin: SKIN[h % 6], hair: HAIR[(h >>> 4) % 7], style: (h >>> 8) % 7, glasses: (h >>> 12) % 5 === 0, brow: (h >>> 15) % 3, seed: (h % 997) / 100 };
}

// Provider badge, drawn from plain shapes.
export function badge(c, provider, x, y, r, col) {
  c.save(); c.translate(x, y); c.strokeStyle = c.fillStyle = col; c.lineCap = 'round'; c.lineJoin = 'round';
  if (provider === 'claude') {
    c.lineWidth = r * 0.3; for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8 + 0.2; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.stroke(); }
  } else if (provider === 'codex') {
    c.lineWidth = r * 0.36; c.beginPath(); c.moveTo(-r * 0.8, -r * 0.6); c.lineTo(-r * 0.1, 0); c.lineTo(-r * 0.8, r * 0.6); c.moveTo(r * 0.2, r * 0.65); c.lineTo(r * 0.95, r * 0.65); c.stroke();
  } else {
    c.beginPath(); c.moveTo(0, -r); c.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0); c.quadraticCurveTo(r * 0.14, r * 0.14, 0, r); c.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0); c.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r); c.fill();
  }
  c.restore();
}

function limb(c, a, b, d, col, w) {
  const go = () => { c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(b[0], b[1], d[0], d[1]); };
  c.lineCap = 'round'; c.lineJoin = 'round';
  go(); c.strokeStyle = INK; c.lineWidth = w + 3; c.stroke();
  go(); c.strokeStyle = col; c.lineWidth = w; c.stroke();
}
function boot(c, x, y, tilt = 0) {
  c.save(); c.translate(x, y); c.rotate(tilt); c.beginPath(); c.moveTo(-3.8, -5); c.lineTo(2.4, -5); c.quadraticCurveTo(8.6, -3.6, 8, 0); c.lineTo(-3.8, 0); c.closePath();
  c.fillStyle = '#4a3526'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); c.restore();
}

/**
 * Draws one dweller, feet at 0,0 and facing right.
 * pose: walk stand sit type think read work wave sleep cheer
 */
export function drawDweller(c, { provider, look: L, pose, t, helper }) {
  const P = PROVIDERS[provider] || PROVIDERS.claude;
  const suit = P.suit, dark = shade(suit, -0.24);
  const T = t + L.seed;
  c.save();
  if (pose === 'sleep') {   // lying on a bunk, only head and blanket show
    c.translate(-20, 0); head(c, L, 4, -9 + Math.sin(T * 1.6) * 0.3, T, true, -1.2);
    c.beginPath(); c.moveTo(12, 0); c.quadraticCurveTo(14, -12 - Math.sin(T * 1.6), 28, -11 - Math.sin(T * 1.6)); c.quadraticCurveTo(50, -9, 54, 0); c.closePath();
    c.fillStyle = suit; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke(); line(c, 17, -7, 19, -1, P.trim, 2.4);
    c.restore(); return;
  }
  if (helper) c.scale(0.8, 0.8);
  c.fillStyle = 'rgba(0,0,0,.34)'; c.beginPath(); c.ellipse(1, 0.5, 15, 3.2, 0, 0, TAU); c.fill();

  const sit = pose === 'sit' || pose === 'sittype';
  const typing = pose === 'type' || pose === 'sittype';
  const walk = pose === 'walk';
  const breathe = Math.sin(T * 2.1) * 0.5;
  const bob = walk ? -Math.abs(Math.sin(T * 8)) * 1.8 : breathe * 0.5;
  const hip = (sit ? -17 : -20) + bob, sh = hip - 19 - breathe * 0.4;

  // legs
  if (sit) {
    limb(c, [-1, hip], [9, hip - 1], [9, -4], dark, 6.4); boot(c, 9, 0);
    limb(c, [1, hip + 1], [13, hip + 1], [12.5, -4], suit, 6.6); boot(c, 13, 0.4);
  } else {
    const s = walk ? T * 8 : 0;
    const leg = (ph, x, col) => {
      const f = walk ? Math.cos(s + ph) * 9 : x, up = walk ? Math.max(0, Math.sin(s + ph)) * 6 : 0;
      limb(c, [x * 0.5, hip], [(x + f) / 2 + 2.5, hip / 2 - up * 0.3], [f, -4 - up], col, 6.6); boot(c, f, -up, walk ? -Math.sin(s + ph) * 0.35 : 0);
    };
    leg(0, -4.2, dark); leg(Math.PI, 4.2, suit);
  }

  // arms: far one goes behind the body
  const tap = (o) => Math.sin(T * 17 + o) * 1.5;
  let far, near;
  if (typing) { far = [[9, sh + 14], [19, sh + 10 + tap(0)]]; near = [[5, sh + 17], [17, sh + 12 + tap(2)]]; }
  else if (pose === 'walk') { const k = Math.cos(T * 8) * 9; far = [[-k * 0.4, sh + 11], [-k, sh + 18]]; near = [[k * 0.4 - 1, sh + 11], [k, sh + 18]]; }
  else if (pose === 'think') { far = [[7, sh + 14], [2, sh + 14]]; near = [[9, sh + 15], [9, sh - 1 + breathe]]; }
  else if (pose === 'read') { far = [[8, sh + 13], [14, sh + 7]]; near = [[6, sh + 16], [15, sh + 9]]; }
  else if (pose === 'work') { const k = Math.max(0, Math.sin(T * 7)); far = [[8, sh + 12], [15, sh + 11]]; near = [[9, sh + 6 - k * 8], [17, sh + 10 - k * 17]]; }
  else if (pose === 'wave' || pose === 'cheer') { const k = Math.sin(T * 9) * 3; far = pose === 'cheer' ? [[-12, sh - 2], [-10 + k, sh - 19]] : [[-6, sh + 10], [-6, sh + 18]]; near = [[15, sh + 5], [20 + k, sh - 15]]; }
  else if (sit) { far = [[7, sh + 13], [12, sh + 14]]; near = [[5, sh + 15], [13, sh + 16]]; }
  else { far = [[7, sh + 10], [6, sh + 18]]; near = [[-7, sh + 10], [-5, sh + 19]]; }
  const arm = (o, [m, e], col) => { limb(c, o, m, e, col, 5.4); disc(c, e[0], e[1], 3, L.skin, 1.4); };
  arm([4, sh + 3], far, dark);

  // body
  const body = new Path2D(); body.moveTo(-7.5, sh + 1.5); body.quadraticCurveTo(0, sh - 3, 7.5, sh + 1.5); body.quadraticCurveTo(9.6, hip - 8, 7.4, hip + 2); body.lineTo(-7.2, hip + 2); body.quadraticCurveTo(-9.6, hip - 8, -7.5, sh + 1.5); body.closePath();
  c.fillStyle = suit; c.fill(body); c.save(); c.clip(body);
  c.fillStyle = 'rgba(0,0,0,.17)'; c.fillRect(-10, sh - 4, 5.5, 30); line(c, 3, sh - 2, 3.4, hip + 2, P.trim, 2.8);
  c.fillStyle = '#5b3f29'; c.fillRect(-10, hip - 2.4, 20, 3.2); c.fillStyle = '#f0c95a'; c.fillRect(1.6, hip - 2.8, 4, 4); c.restore();
  c.strokeStyle = INK; c.lineWidth = 1.7; c.stroke(body);
  badge(c, provider, -2.4, sh + 8, 2.7, P.trim);

  // head
  line(c, 1, sh, 1.4, sh - 3, INK, 7.5); line(c, 1, sh, 1.4, sh - 3, shade(L.skin, -0.15), 4.6);
  const nod = pose === 'think' ? 0.1 : typing ? 0.06 : pose === 'read' ? 0.14 : 0;
  head(c, L, 1.5, sh - 14, T, false, nod + Math.sin(T * 1.1) * 0.025, pose, helper);

  if (pose === 'read') {
    c.save(); c.translate(17, sh + 3); c.rotate(-0.2 + Math.sin(T * 1.3) * 0.03); rr(c, -5, -8, 11, 14, 1); c.fillStyle = '#f4ecd2'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
    for (let i = 0; i < 4; i++) line(c, -3, -5 + i * 2.8, 3.5, -5 + i * 2.8, '#8a8068', 0.9); c.restore();
  }
  arm([-4.5, sh + 4], near, suit);
  if (pose === 'work') {
    const [x, y] = near[1]; c.save(); c.translate(x, y); c.rotate(-0.5 - Math.max(0, Math.sin(T * 7)) * 1.1);
    line(c, 0, 0, 9, 0, INK, 4); line(c, 0, 0, 9, 0, '#b07a45', 2); rr(c, 8, -4.5, 4.6, 9, 1); c.fillStyle = '#aab3b8'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); disc(c, 0, 0, 3, L.skin, 1.4); c.restore();
  }
  c.restore();
}

const FACE = new Path2D('M-10.5 -3C-11 -16 11.5 -16 11.6 -2C12 7 7 12.4 1.6 12.4C-5 12.4 -10.4 7 -10.5 -3Z');

function head(c, L, x, y, T, asleep, rot = 0, pose, helmet) {
  c.save(); c.translate(x, y); c.rotate(rot);
  const hair = L.hair, s = L.style;
  c.strokeStyle = INK; c.lineWidth = 1.8;
  const back = (fn) => { c.beginPath(); fn(); c.fillStyle = shade(hair, -0.2); c.fill(); c.stroke(); };
  if (s === 1) back(() => c.roundRect(-13, -9, 18, 25, 8));             // long
  if (s === 4) back(() => { c.arc(-11, -6, 6.4, 0, TAU); });            // bun
  if (s === 5) back(() => { c.arc(-1, -4.5, 16, 0, TAU); });            // afro
  if (s === 2) back(() => { c.moveTo(-9, -5); c.quadraticCurveTo(-22, -4, -18, 11); c.quadraticCurveTo(-13, 6, -8, 4); c.closePath(); });   // ponytail

  c.fillStyle = L.skin; c.fill(FACE); c.save(); c.clip(FACE); c.fillStyle = 'rgba(70,20,0,.13)'; c.beginPath(); c.ellipse(-8, 3, 8, 15, 0, 0, TAU); c.fill(); c.restore(); c.stroke(FACE);
  c.beginPath(); c.ellipse(-5.6, 1.6, 2.5, 3.2, 0, 0, TAU); c.fillStyle = shade(L.skin, -0.08); c.fill(); c.lineWidth = 1.3; c.stroke();

  // face
  const blink = asleep || (T * 0.31) % 1 > 0.965;
  const lookUp = pose === 'think' ? -1.2 : pose === 'read' ? 1 : 0;
  for (const ex of [2.4, 8.2]) {
    if (blink) line(c, ex - 1.5, 0.4, ex + 1.5, 0.4, INK, 1.4);
    else { c.beginPath(); c.ellipse(ex, 0, 1.45, 2.1, 0, 0, TAU); c.fillStyle = INK; c.fill(); c.fillStyle = '#fff'; c.fillRect(ex + 0.1, -1.3 + lookUp * 0.3, 0.95, 0.95); }
    line(c, ex - 1.8, -4.4 + lookUp * 0.5 + L.brow * 0.3, ex + 1.8, -4.6 + lookUp * 0.5, shade(hair, -0.3), 1.5);
  }
  c.beginPath(); c.moveTo(6, 1.2); c.quadraticCurveTo(8, 3.8, 5.6, 4); c.strokeStyle = shade(L.skin, -0.45); c.lineWidth = 1.2; c.stroke();
  c.beginPath();
  if (asleep) c.arc(5, 7.6, 1.2, 0, TAU);
  else if (pose === 'wave' || pose === 'cheer') { c.arc(5, 6.2, 3, 0, Math.PI); c.closePath(); c.fillStyle = '#7d2b22'; c.fill(); }
  else if (pose === 'think') { c.moveTo(3.2, 8); c.lineTo(6.6, 7.5); }
  else c.arc(5, 5.4, 3, 0.35, Math.PI - 0.7);
  c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke();
  if (L.glasses) { c.lineWidth = 1.2; c.strokeStyle = INK; for (const ex of [2.2, 8.4]) { c.beginPath(); c.arc(ex, 0.2, 3, 0, TAU); c.fillStyle = 'rgba(190,240,255,.25)'; c.fill(); c.stroke(); } line(c, -0.8, 0, -5, 0.6, INK, 1.1); }

  // hair on top
  c.beginPath();
  if (s === 5) { c.moveTo(-12, 1); c.bezierCurveTo(-17, -20, 16, -21, 12.4, -4); c.quadraticCurveTo(6, -9, 1, -7); c.quadraticCurveTo(-5, -8, -7, -1); }
  else if (s === 6) { c.moveTo(-10.6, 2); c.quadraticCurveTo(-13, -5, -9.4, -8); c.quadraticCurveTo(-8.4, -3, -7.6, 1); }   // balding
  else if (s === 3) { c.moveTo(-11, 2); c.bezierCurveTo(-15, -12, -7, -19, 3, -17); c.quadraticCurveTo(16, -20, 13.5, -8); c.quadraticCurveTo(5, -5, -3, -9.4); c.quadraticCurveTo(-7, -7, -7.6, 0); }   // quiff
  else { c.moveTo(-11, 3); c.bezierCurveTo(-15, -17, 12, -19, 12.2, -3.6); c.quadraticCurveTo(8, -9, 2, -8.6); c.quadraticCurveTo(-4, -7.6, -7.4, 0); }
  c.closePath(); c.fillStyle = hair; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.7; c.stroke();
  if (s !== 6) { c.beginPath(); c.moveTo(-6, -11); c.quadraticCurveTo(0, -14.4, 6, -12); c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1.7; c.stroke(); }

  if (helmet) {
    c.beginPath(); c.moveTo(-12.6, -5); c.bezierCurveTo(-13, -22, 13, -22, 13, -5); c.closePath(); c.fillStyle = '#f2b632'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
    poly(c, [[-13, -6.4], [17, -6.4], [16, -3.6], [-13, -3.6]], '#d99a1e', 1.6); line(c, -4, -15, 4, -15.6, 'rgba(255,255,255,.55)', 2);
  }
  c.restore();
}
