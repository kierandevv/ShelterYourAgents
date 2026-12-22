import { INK, TAU, LED, rng, shade, rr, poly, vgrad, hgrad, box, drum, line, disc, pipe, screen, scroll, glow } from './paint.js';

export const H = 150, PITCH = 168, SHAFT = { x: 560, w: 90 };
const L = 0, R = SHAFT.x + SHAFT.w;

// Stations: where a dweller can stand. d = facing, up = lift off the floor.
const st = (x, pose, d = 1, up = 0) => ({ x, pose, d, up });

export const ROOMS = [
  { id: 'gate', name: 'Vault entrance', about: 'New sessions arrive here and closed ones leave.', floor: 0, x: 190, w: 370, wall: '#5f7480', light: '#bfe9ff', lamps: [0.45, 0.8], spots: [st(230, 'stand'), st(280, 'stand', -1), st(320, 'stand')] },
  { id: 'office', name: "Overseer's office", about: 'Agents come here when they need you: a question, a plan or a permission.', floor: 0, x: R, w: 260, wall: '#8a6a4b', light: '#ffdf9e', lamps: [0.5], spots: [st(66, 'wave'), st(40, 'wave'), st(104, 'wave'), st(215, 'wave', -1), st(20, 'wave')] },
  { id: 'think', name: 'Think tank', about: 'Working something out before the next step.', floor: 1, x: L, w: 560, wall: '#4c6d78', light: '#b8f0ff', lamps: [0.17, 0.5, 0.83], spots: [st(170, 'think'), st(352, 'think', -1), st(82, 'type', -1), st(400, 'think'), st(480, 'type'), st(130, 'stand', 1), st(310, 'read', -1)] },
  { id: 'edit', name: 'Code workshop', about: 'Writing and changing files.', floor: 1, x: R, w: 480, wall: '#857a5e', light: '#fff0c0', lamps: [0.25, 0.72], spots: [st(66, 'sittype'), st(174, 'sittype'), st(282, 'sittype'), st(396, 'work'), st(120, 'read'), st(444, 'work', -1)] },
  { id: 'plan', name: 'Mission control', about: 'Planning, using connected tools and handing work to helpers.', floor: 2, x: L, w: 560, wall: '#3f6660', light: '#a8ffe0', lamps: [0.12, 0.88], spots: [st(150, 'read', 1), st(420, 'stand', -1), st(66, 'type', -1), st(492, 'type'), st(210, 'think'), st(360, 'read', -1), st(285, 'stand')] },
  { id: 'read', name: 'Archives', about: 'Reading files and searching the project.', floor: 2, x: R, w: 480, wall: '#6b7078', light: '#e8f4ff', lamps: [0.3, 0.75], spots: [st(112, 'read'), st(228, 'read', -1), st(350, 'read'), st(420, 'type'), st(52, 'read', -1), st(280, 'think'), st(168, 'read')] },
  { id: 'rest', name: 'Cafe and quarters', about: 'Idle agents take a break here. The longest idle are asleep.', floor: 3, x: L, w: 560, wall: '#a97b4c', light: '#ffd48a', lamps: [0.2, 0.5], check: true, spots: [st(236, 'sit'), st(302, 'sit', -1), st(62, 'stand'), st(110, 'stand', -1), st(324, 'sit'), st(390, 'sit', -1), st(172, 'cheer'), st(148, 'stand', -1), st(268, 'stand'), st(28, 'stand'), st(200, 'stand', -1), st(356, 'stand')],
    beds: [25, 57, 89].flatMap((up) => [st(446, 'sleep', 1, up), st(514, 'sleep', 1, up)]) },
  { id: 'web', name: 'Radio room', about: 'Out on the web: searching, fetching pages and driving a browser.', floor: 3, x: R, w: 480, wall: '#5c5a78', light: '#d9ceff', lamps: [0.3, 0.78], spots: [st(92, 'type', 1), st(238, 'type', -1), st(330, 'sittype'), st(290, 'stand'), st(436, 'read', -1), st(40, 'stand')] },
  { id: 'test', name: 'Testing chamber', about: 'Running tests and checks, and reviewing safety.', floor: 4, x: L, w: 560, wall: '#66736a', light: '#dcffe0', lamps: [0.2, 0.52, 0.84], hazard: true, spots: [st(72, 'type'), st(238, 'think'), st(360, 'read', -1), st(436, 'type'), st(190, 'read', -1), st(160, 'stand'), st(396, 'stand')] },
  { id: 'run', name: 'Command reactor', about: 'Running commands and scripts on your computer.', floor: 4, x: R, w: 480, wall: '#3b5a66', light: '#8ff2ff', lamps: [0.1, 0.9], spots: [st(112, 'type', -1), st(372, 'type'), st(170, 'work'), st(312, 'read', -1), st(136, 'stand'), st(344, 'stand', -1)] },
];
for (const r of ROOMS) { r.y = r.floor * PITCH; r.left = r.x < SHAFT.x; }
export const room = Object.fromEntries(ROOMS.map((r) => [r.id, r]));

const B = 26;                       // depth of the floor in front of the back wall
const base = H - 24;                // where furniture against the wall stands
const front = H - 13;               // where free-standing furniture stands

// ---------- room shell ----------
function shell(c, r, i) {
  const { w } = r, d = 24, top = 15, wb = H - B, rnd = rng(i * 991 + 7);
  const wall = r.wall;
  poly(c, [[0, 0], [w, 0], [w - d, top], [d, top]], shade(wall, -0.62), 0);
  poly(c, [[0, 0], [d, top], [d, wb], [0, H]], hgrad(c, 0, d, shade(wall, -0.66), shade(wall, -0.4)), 0);
  poly(c, [[w, 0], [w - d, top], [w - d, wb], [w, H]], hgrad(c, w - d, w, shade(wall, -0.42), shade(wall, -0.68)), 0);
  c.fillStyle = vgrad(c, top, wb, shade(wall, 0.04), wall, shade(wall, -0.3)); c.fillRect(d, top, w - d * 2, wb - top);

  c.save(); c.beginPath(); c.rect(d, top, w - d * 2, wb - top); c.clip();
  const n = Math.round((w - d * 2) / 62), pw = (w - d * 2) / n;
  for (let k = 1; k < n; k++) { line(c, d + k * pw, top, d + k * pw, wb, 'rgba(0,0,0,.3)', 1.3); line(c, d + k * pw + 1.4, top, d + k * pw + 1.4, wb, 'rgba(255,255,255,.08)', 1); }
  line(c, d, 62, w - d, 62, 'rgba(0,0,0,.18)', 1.2);
  for (let k = 0; k < n; k++) for (const [rx, ry] of [[5, 22], [pw - 5, 22], [5, 57], [pw - 5, 57]]) { c.fillStyle = 'rgba(0,0,0,.32)'; c.beginPath(); c.arc(d + k * pw + rx, ry, 1.1, 0, TAU); c.fill(); }
  for (let k = 0; k < w / 26; k++) { const x = d + rnd() * (w - 48), y = top + rnd() * 90; c.fillStyle = `rgba(${rnd() > 0.6 ? '90,50,20' : '0,0,0'},${0.04 + rnd() * 0.07})`; c.beginPath(); c.ellipse(x, y, 5 + rnd() * 16, 3 + rnd() * 20, 0, 0, TAU); c.fill(); }
  c.fillStyle = vgrad(c, wb - 36, wb, 'rgba(0,0,0,0)', 'rgba(0,0,0,.35)'); c.fillRect(0, wb - 36, w, 36);
  c.restore();
  if (r.hazard) {
    c.save(); c.beginPath(); c.rect(d, wb - 13, w - d * 2, 9); c.clip(); c.fillStyle = '#d6a52c'; c.fillRect(0, wb - 13, w, 9);
    for (let x = 0; x < w; x += 17) poly(c, [[x, wb - 4], [x + 8, wb - 4], [x + 16, wb - 13], [x + 8, wb - 13]], '#26211a', 0); c.restore();
  }
  c.fillStyle = shade(wall, -0.55); c.fillRect(d, wb - 4, w - d * 2, 4);

  // floor in perspective
  const fc = r.check ? '#b98d5a' : shade(wall, -0.36);
  poly(c, [[d, wb], [w - d, wb], [w, H], [0, H]], vgrad(c, wb, H, shade(fc.startsWith('#') ? fc : '#444444', r.check ? -0.3 : 0), fc), 0);
  c.save(); c.beginPath(); c.moveTo(d, wb); c.lineTo(w - d, wb); c.lineTo(w, H); c.lineTo(0, H); c.closePath(); c.clip();
  const cols = Math.round(w / 26), px = (u, v) => { const s = d * (1 - v); return s + u * (w - s * 2); };
  const rows = [0, 0.26, 0.58, 1];
  for (let a = 0; a < cols; a++) for (let b = 0; b < 3; b++) {
    const y0 = wb + rows[b] * B, y1 = wb + rows[b + 1] * B, q = [[px(a / cols, rows[b]), y0], [px((a + 1) / cols, rows[b]), y0], [px((a + 1) / cols, rows[b + 1]), y1], [px(a / cols, rows[b + 1]), y1]];
    if (r.check) poly(c, q, (a + b) % 2 ? '#5a3a24' : null, 0); else if (rnd() > 0.7) poly(c, q, `rgba(0,0,0,${rnd() * 0.12})`, 0);
    if (!r.check) poly(c, q, null, 0.9, 'rgba(0,0,0,.26)');
  }
  c.restore();
  line(c, d, wb, w - d, wb, INK, 1.8); line(c, d, top, d, wb, INK, 1.5); line(c, w - d, top, w - d, wb, INK, 1.5); line(c, d, top, w - d, top, INK, 1.5);
  for (const [a, b, e, f] of [[0, 0, d, top], [w, 0, w - d, top], [0, H, d, wb], [w, H, w - d, wb]]) line(c, a, b, e, f, INK, 1.5);

  // doorway to the lift
  const s = r.left ? 1 : -1, ox = r.left ? w : 0, p = (x, y) => [ox - s * x, y];
  poly(c, [p(3, 40), p(d - 4, 47), p(d - 4, wb + 1), p(3, H - 5)], '#0b0d0e', 2.6, '#2c2a26');
  poly(c, [p(1.5, 36), p(d - 2, 44), p(d - 2, 48), p(1.5, 41)], '#c98a2b', 1.4);
}

function lights(c, r) {
  for (const u of r.lamps) {
    const x = r.w * u, tw = 34;
    poly(c, [[x - tw, 5], [x + tw, 5], [x + tw - 5, 11], [x - tw + 5, 11]], '#fffdf0', 1.8);
    c.save(); c.globalCompositeOperation = 'screen';
    const g = vgrad(c, 10, H, r.light + '70', r.light + '1c', r.light + '00');
    poly(c, [[x - tw + 4, 11], [x + tw - 4, 11], [x + 104, H], [x - 104, H]], g, 0); c.restore();
    glow(c, x, 9, 62, r.light, 0.6);
  }
}

// ---------- furniture ----------
function desk(c, x, w = 52, col = '#7d5a3a', y = front) {
  box(c, x + 3, y - 22, 5, 22, shade(col, -0.35), 1); box(c, x + w - 18, y - 22, 15, 22, shade(col, -0.2), 1.5);
  line(c, x + w - 14, y - 15, x + w - 7, y - 15, '#d8b26a', 1.6); line(c, x + w - 14, y - 7, x + w - 7, y - 7, '#d8b26a', 1.6);
  box(c, x, y - 27, w, 6, col, 2);
}
function monitor(c, x, y, tint, w = 24, h = 17) { box(c, x + w / 2 - 4, y - 5, 8, 6, '#50564f', 1); screen(c, x, y - h - 6, w, h, tint); }
function chair(c, x, d = 1, col = '#7c2f2a', y = front) {
  line(c, x, y - 15, x, y - 4, INK, 4.5); line(c, x - 7, y - 1, x + 7, y - 1, INK, 3.5); line(c, x, y - 4, x - 6, y - 1, INK, 3); line(c, x, y - 4, x + 6, y - 1, INK, 3);
  box(c, x - 9, y - 17, 18, 5, col, 2.5); c.save(); c.translate(x - d * 10, y - 26); c.rotate(-d * 0.08); box(c, -2.5, -13, 5, 24, col, 2.5); c.restore();
}
function rack(c, x, w, h, col = '#4b555a', y = base) {
  box(c, x, y - h, w, h, col, 3, 2); rr(c, x + 4, y - h + 5, w - 8, h - 10, 2); c.fillStyle = '#12181a'; c.fill(); c.lineWidth = 1.2; c.stroke();
  for (let k = 0; k < (h - 14) / 7; k++) box(c, x + 5.5, y - h + 7 + k * 7, w - 11, 5, k % 3 ? '#3b454a' : '#4c5a60', 1, 0.9);
}
function leds(c, x, w, h, t, seed, y = base) {
  for (let k = 0; k < Math.floor((h - 14) / 7); k++) for (let j = 0; j < 3; j++) {
    const v = Math.sin(t * (1.5 + ((k * 7 + j * 3 + seed) % 5)) + k * 2.1 + j + seed); if (v < -0.1) continue;
    c.fillStyle = LED[(k + j * 2 + seed) % 7 === 0 ? 2 : (k * 3 + j + seed) % 4 === 0 ? 1 : 0]; c.fillRect(x + w - 10 - j * 4, y - h + 8.6 + k * 7, 2.2, 1.9);
  }
}
function shelf(c, x, w, h, seed, y = base) {
  const r = rng(seed); box(c, x, y - h, w, h, '#5b4630', 2, 2); const n = Math.floor(h / 23);
  for (let k = 0; k < n; k++) {
    const y0 = y - h + 4 + (k * (h - 5)) / n, sh = (h - 5) / n - 4; c.fillStyle = '#251b12'; c.fillRect(x + 4, y0, w - 8, sh);
    for (let q = x + 5; q < x + w - 9;) { const bw = 3 + r() * 4, bh = sh * (0.6 + r() * 0.36); if (r() > 0.1) { c.fillStyle = ['#a8452f', '#3f6d74', '#c29a45', '#6b7d4a', '#7c5a7e', '#d9cda8'][Math.floor(r() * 6)]; c.fillRect(q, y0 + sh - bh, bw, bh); c.strokeStyle = INK; c.lineWidth = 0.8; c.strokeRect(q, y0 + sh - bh, bw, bh); } q += bw + 0.4; }
  }
}
function cabinet(c, x, y = base, col = '#76837c') { box(c, x, y - 48, 24, 48, col, 2, 2); for (let k = 0; k < 3; k++) { rr(c, x + 3, y - 45 + k * 15, 18, 12.5, 1); c.lineWidth = 1.2; c.stroke(); box(c, x + 8, y - 41 + k * 15, 8, 3, '#d8d2b4', 1, 1); } }
function plant(c, x, y = front) {
  for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(x, y - 12); c.quadraticCurveTo(x + k * 5, y - 38 + Math.abs(k) * 3, x + k * 7, y - 27 + Math.abs(k) * 5); c.quadraticCurveTo(x + k * 3, y - 25, x, y - 12); c.fillStyle = k % 2 ? '#4f8a3f' : '#6aa84f'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke(); }
  poly(c, [[x - 8, y - 13], [x + 8, y - 13], [x + 6, y], [x - 6, y]], '#b0603a', 1.8);
}
function crate(c, x, y, s = 20, col = '#a8793f') { box(c, x, y - s, s, s * 0.95, col, 1.5, 1.8); line(c, x + 2, y - s + 3, x + s - 2, y - 3, 'rgba(0,0,0,.35)', 1.6); line(c, x + 1, y - s * 0.72, x + s - 1, y - s * 0.72, 'rgba(0,0,0,.4)', 1.2); }
function console_(c, x, w, y = front, col = '#5f7470') {   // sloped control desk
  poly(c, [[x, y], [x, y - 20], [x + 5, y - 31], [x + w - 5, y - 31], [x + w, y - 20], [x + w, y]], col, 2); poly(c, [[x + 2, y - 20], [x + 6, y - 29], [x + w - 6, y - 29], [x + w - 2, y - 20]], shade(col, 0.22), 1.3);
  line(c, x + 3, y - 15, x + w - 3, y - 15, 'rgba(0,0,0,.35)', 1.3); box(c, x + 5, y - 12, w - 10, 9, shade(col, -0.25), 1, 1);
  const r = rng(x + w); for (let q = x + 9; q < x + w - 8; q += 5) { c.fillStyle = LED[Math.floor(r() * 4)]; c.fillRect(q, y - 26 + r() * 3, 2.8, 2.4); }
}
function poster(c, x, y, w, h, bg, draw) { c.save(); rr(c, x, y, w, h, 1); c.fillStyle = bg; c.fill(); c.clip(); c.translate(x, y); draw(); c.restore(); rr(c, x, y, w, h, 1); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); }

// ---------- what makes each room itself ----------
const cx = 246;   // reactor and brain centre lines
const ART = {
  gate: {
    still(c, r) {
      pipe(c, [[24, 26], [120, 26], [120, 15]], '#8a5b43', 7); pipe(c, [[r.w - 24, 34], [250, 34], [250, 15]], '#5d6f76', 6);
      const x = 116, y = 76;
      disc(c, x, y, 49, '#2a3238', 2.4);
      c.save(); c.translate(x, y); c.beginPath(); for (let k = 0; k < 12; k++) { const a = (k * TAU) / 12; c.arc(0, 0, 45, a - 0.15, a + 0.15); c.arc(0, 0, 38, a + 0.2, a + TAU / 12 - 0.2); } c.closePath();
      c.fillStyle = vgrad(c, -45, 45, '#a9b7bd', '#66757c'); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke();
      disc(c, 0, 0, 29, '#7f8f96'); disc(c, 0, 0, 23, '#d9ad3a'); disc(c, 0, 0, 18, '#59686f');
      for (let k = 0; k < 6; k++) { const a = (k * TAU) / 6; disc(c, Math.cos(a) * 33.5, Math.sin(a) * 33.5, 2.4, '#4b575d', 1.2); }
      c.fillStyle = '#ffe9a8'; c.font = '700 22px Bahnschrift, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('AI', 0, 1.5); c.restore();
      rack(c, 292, 34, 84, '#50616a'); console_(c, 236, 44); crate(c, 34, front, 22); crate(c, 40, front - 21, 16, '#8c6a3c');
    },
    live(c, t) { leds(c, 292, 34, 84, t, 3); glow(c, 116, 76, 52, '#ffd77a', 0.18 + Math.sin(t * 1.4) * 0.07); },
  },
  office: {
    still(c, r) {
      poly(c, [[26, 17], [r.w - 26, 17], [r.w - 26, 26], [26, 26]], '#5c3d26', 1.4);
      shelf(c, 28, 40, 84, 41);
      rr(c, 88, 34, 84, 52, 4); c.fillStyle = '#1b2a2a'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke(); screen(c, 92, 38, 76, 44, '#ffcf6b', '#6d4b2f');
      cabinet(c, 206, base, '#8b7350'); disc(c, 192, 44, 9, '#efe4c4'); line(c, 192, 44, 192, 38.5, INK, 1.4); line(c, 192, 44, 196, 45.5, INK, 1.4);
      box(c, 128, front - 29, 74, 29, '#6b4226', 3, 2.2); box(c, 122, front - 34, 86, 7, '#8f5b33', 2.5, 2); rr(c, 138, front - 23, 54, 18, 2); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1.4; c.stroke(); disc(c, 165, front - 14, 5.5, '#e0b04a', 1.4);
      box(c, 134, front - 44, 13, 10, '#b8402c', 2, 1.6); disc(c, 140.5, front - 45, 4.4, '#d9583e', 1.5); box(c, 178, front - 38, 20, 4, '#efe6c8', 1, 1.2); plant(c, 236);
    },
    live(c, t, n) {
      const on = n > 0; c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 13px Bahnschrift, sans-serif'; c.fillStyle = on && Math.sin(t * 6) > 0 ? '#ff7a4d' : '#ffcf6b'; c.globalAlpha = on ? 1 : 0.7;
      c.fillText(on ? 'NEEDS YOU' : 'ALL CLEAR', 130, 61); c.restore(); if (on) glow(c, 140, front - 46, 42 + Math.sin(t * 6) * 8, '#ff5a3a', 0.8);
    },
  },
  think: {
    still(c, r) {
      for (const [x, d] of [[-58, -1], [-34, -1], [34, 1], [58, 1]]) pipe(c, [[cx + x * 1.5, 15], [cx + x * 1.5, 28 + Math.abs(x) * 0.2], [cx + x * 0.5, 40]], d < 0 ? '#8c4f42' : '#4f7f86', 5);
      rack(c, 366, 34, 88); rack(c, 402, 34, 88, '#55606a'); rack(c, 438, 34, 88);
      console_(c, 32, 40); screen(c, 34, 52, 36, 26, '#7fe9ff'); screen(c, 120, 36, 44, 28, '#7fe9ff'); cabinet(c, 126, base, '#5a7780');
      poly(c, [[cx - 62, front], [cx - 50, front - 26], [cx + 50, front - 26], [cx + 62, front]], '#56666c', 2.2); poly(c, [[cx - 50, front - 26], [cx - 42, front - 36], [cx + 42, front - 36], [cx + 50, front - 26]], '#8b9ba0', 2);
      for (let k = -4; k <= 4; k++) box(c, cx + k * 11 - 3.4, front - 18, 6.8, 9, k % 2 ? '#c5892f' : '#3f8f8a', 1, 1.1);
      console_(c, 500, 34);
    },
    live(c, t, n) {
      const p = 1 + Math.sin(t * 2.4) * 0.018, y = 70; glow(c, cx, y, 92, '#55d8ff', 0.36 + (n ? 0.22 : 0) + Math.sin(t * 2.4) * 0.08);
      c.save(); c.translate(cx, y); c.scale(p, p);
      const lobes = [[-28, 5, 15], [-20, -11, 16], [-3, -19, 16], [15, -15, 16], [28, -2, 15], [20, 12, 14], [-15, 14, 14], [3, 12, 16]];
      c.fillStyle = INK; for (const [x, yy, q] of lobes) { c.beginPath(); c.arc(x, yy, q + 1.8, 0, TAU); c.fill(); }
      c.fillStyle = '#8ed4e6'; for (const [x, yy, q] of lobes) { c.beginPath(); c.arc(x, yy, q, 0, TAU); c.fill(); } c.beginPath(); c.ellipse(0, -2, 30, 20, 0, 0, TAU); c.fill();
      c.lineCap = 'round'; c.strokeStyle = '#35788f'; c.lineWidth = 2.1;
      for (const q of [[-36, 0, -26, -8, -20, 3, -30, 9], [-26, -20, -12, -20, -16, -6, -5, -10], [-6, -30, 4, -22, -4, -14, 6, -6], [14, -27, 14, -14, 24, -16, 20, -4], [36, -4, 26, 0, 32, 8, 20, 10], [-18, 20, -10, 10, -2, 18, 4, 8], [8, 22, 12, 12, 0, 4, -8, 4]]) { c.beginPath(); c.moveTo(q[0], q[1]); c.bezierCurveTo(...q.slice(2)); c.stroke(); }
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2; c.beginPath(); c.arc(-14, -14, 14, 3.6, 4.7); c.stroke(); c.restore();
      // glass jar in front
      c.save(); c.beginPath(); c.moveTo(cx - 50, front - 36); c.bezierCurveTo(cx - 62, 14, cx + 62, 14, cx + 50, front - 36); c.closePath(); c.fillStyle = 'rgba(150,235,255,.13)'; c.fill(); c.strokeStyle = 'rgba(220,250,255,.6)'; c.lineWidth = 1.6; c.stroke();
      c.beginPath(); c.moveTo(cx - 42, 84); c.quadraticCurveTo(cx - 48, 48, cx - 28, 34); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3.4; c.lineCap = 'round'; c.stroke();
      for (let k = 0; k < 7; k++) { const f = (t * 0.22 + k * 0.37) % 1; c.beginPath(); c.arc(cx - 38 + k * 12.6 + Math.sin(t * 2 + k) * 2, 100 - f * 66, 1.5 + (k % 3) * 0.6, 0, TAU); c.strokeStyle = `rgba(230,252,255,${0.7 * (1 - f)})`; c.lineWidth = 1; c.stroke(); } c.restore();
      [366, 402, 438].forEach((x, k) => leds(c, x, 34, 88, t, k)); scroll(c, 34, 52, 36, 26, t, '#8fefff', 5);
      c.beginPath(); for (let x = 0; x <= 40; x += 2) { const yy = 50 + Math.sin(x * 0.5 + t * 5) * 7 * Math.sin(x * 0.12 + t); x ? c.lineTo(122 + x, yy) : c.moveTo(122, yy); } c.strokeStyle = '#8fefff'; c.lineWidth = 1.5; c.stroke();
    },
  },
  edit: {
    screens: [[90, front - 50], [198, front - 50], [306, front - 50]],
    still(c, r) {
      pipe(c, [[24, 24], [200, 24], [200, 15]], '#9a6a45', 6); pipe(c, [[r.w - 24, 22], [260, 22]], '#7a7f63', 6);
      poster(c, 40, 34, 28, 38, '#e8d9a8', () => { c.fillStyle = '#b8462c'; c.fillRect(0, 26, 28, 12); badgeStar(c, 14, 13, 8); });
      rr(c, 128, 30, 88, 44, 2); c.fillStyle = '#2f4a3a'; c.fill(); c.strokeStyle = '#8f6a3c'; c.lineWidth = 4; c.stroke();
      c.strokeStyle = 'rgba(240,255,240,.75)'; c.lineWidth = 1.4; c.strokeRect(136, 37, 18, 11); c.strokeRect(172, 37, 18, 11); c.strokeRect(154, 57, 18, 11); line(c, 154, 42, 172, 42, 'rgba(240,255,240,.75)', 1.3); line(c, 181, 48, 172, 60, 'rgba(240,255,240,.75)', 1.3); line(c, 197, 62, 209, 62, 'rgba(255,220,120,.8)', 1.4);
      for (const x of [66, 174, 282]) { chair(c, x); desk(c, x + 14, 60); monitor(c, x + 24, front - 27, '#ffcf6b', 26, 17); box(c, x + 60, front - 33, 8, 6, '#e9e2c9', 1, 1.2); }
      // workbench with a tool board
      rr(c, 380, 32, 74, 42, 2); c.fillStyle = '#6d5237'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
      line(c, 390, 40, 390, 60, '#c0c8cc', 3); box(c, 385, 37, 10, 6, '#8e989d', 1, 1.2); line(c, 404, 40, 404, 64, '#c8553a', 3.4); line(c, 416, 38, 416, 50, '#c0c8cc', 2.4); line(c, 416, 50, 416, 64, '#e0b040', 4); disc(c, 434, 50, 8, '#aab4b9'); disc(c, 434, 50, 3, '#3c4246', 1.2);
      box(c, 406, front - 28, 48, 7, '#9a6d3d', 2, 2); box(c, 410, front - 21, 6, 21, '#6d4a28', 1); box(c, 444, front - 21, 6, 21, '#6d4a28', 1); box(c, 420, front - 39, 20, 11, '#5e6d74', 2); plant(c, 366);
    },
    live(c, t, n) {
      this.screens.forEach(([x, y], k) => scroll(c, x, y, 26, 17, k < n ? t : t * 0.05, '#ffdc8a', k * 9 + 2));
    },
  },
  plan: {
    still(c, r) {
      box(c, 128, 22, 304, 78, '#33504c', 4, 2.4); screen(c, 134, 28, 292, 66, '#4fffc4', '#3f5d58');
      console_(c, 30, 42); screen(c, 34, 44, 40, 28, '#4fffc4'); console_(c, 500, 36); screen(c, 484, 44, 42, 28, '#ffcf6b');
      for (const x of [230, 292]) console_(c, x, 52, front - 2, '#4c6b66');
      drum(c, 100, base - 40, 20, 40, '#a05a3c'); drum(c, 446, base - 54, 22, 54, '#4e7f78');
    },
    live(c, t, n) {
      // rough world map, sampled as dots
      const land = ['..####..........####.######..', '.######.....#..############..', '..#####....###.############..', '...###......##############...', '....##......#####.######.#...', '.....##.....######.###..##...', '.....####....#####..#...##...', '.....####.....###........##..', '......###.....###.......####.', '......##.......#........###..', '......#......................'];
      c.save(); c.fillStyle = '#59e8b8'; land.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '#') return; c.globalAlpha = 0.4 + 0.3 * Math.sin(t * 1.2 - x * 0.35 + y * 0.2); rr(c, 146 + x * 9.4, 34 + y * 5.1, 7.6, 3.5, 1.2); c.fill(); })); c.restore();
      const pts = [[182, 48], [282, 46], [350, 52], [395, 78], [206, 74], [300, 66]];
      for (let k = 0; k < 2 + Math.min(4, n * 2); k++) { const a = pts[k % 6], b = pts[(k + 1) % 6], f = (t * 0.35 + k * 0.23) % 1, mx = (a[0] + b[0]) / 2, my = Math.min(a[1], b[1]) - 16; c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(mx, my, ...b); c.strokeStyle = 'rgba(255,215,110,.5)'; c.lineWidth = 1.1; c.stroke(); const q = 1 - f; disc(c, q * q * a[0] + 2 * q * f * mx + f * f * b[0], q * q * a[1] + 2 * q * f * my + f * f * b[1], 2.3, '#ffe28a', 0); c.beginPath(); c.arc(...a, 2 + ((t * 5 + k * 3) % 8), 0, TAU); c.stroke(); }
      scroll(c, 34, 44, 40, 28, t, '#70ffcf', 11, 4); c.save(); for (let k = 0; k < 6; k++) { const h = 6 + 16 * Math.abs(Math.sin(t * 0.8 + k * 1.3)); c.fillStyle = '#ffd777'; c.fillRect(488 + k * 6.2, 70 - h, 4, h); } c.restore(); glow(c, 280, 62, 150, '#3fdca6', 0.2);
    },
  },
  read: {
    still(c, r) {
      shelf(c, 28, 62, 92, 3); shelf(c, 94, 62, 92, 17); shelf(c, 160, 48, 92, 29);
      box(c, 262, base - 78, 78, 78, '#5d6a72', 3, 2.2); for (const [x, y] of [[282, 56], [320, 56]]) { disc(c, x, y, 14.5, '#2b3338', 2); disc(c, x, y, 4, '#aeb8bd', 1.3); } box(c, 272, base - 32, 58, 22, '#39444a', 2); cabinet(c, 348); cabinet(c, 374, base, '#6c7a83');
      console_(c, 438, 30); screen(c, 414, 38, 36, 26, '#9fd0ff');
      box(c, 188, front - 25, 62, 6, '#8a6a45', 2, 2); box(c, 193, front - 19, 5, 19, '#64492d', 1); box(c, 240, front - 19, 5, 19, '#64492d', 1); box(c, 196, front - 33, 18, 4, '#a8452f', 1, 1.2); box(c, 197, front - 29, 18, 4, '#3f6d74', 1, 1.2); box(c, 222, front - 30, 20, 5, '#f1e7c9', 1, 1.2);
      crate(c, 126, front, 19); crate(c, 146, front, 15, '#c09a58');
    },
    live(c, t, n) {
      for (const [x, y, d] of [[282, 56, 1], [320, 56, -1]]) for (let k = 0; k < 3; k++) { const a = t * (n ? 2.6 : 0.5) * d + (k * TAU) / 3; line(c, x + Math.cos(a) * 6, y + Math.sin(a) * 6, x + Math.cos(a) * 11.5, y + Math.sin(a) * 11.5, '#b9c6cc', 3); }
      scroll(c, 414, 38, 36, 26, t, '#b5dcff', 21, n ? 14 : 3);
      const m = Math.min(6, n * 3); for (let k = 0; k < m; k++) { const x = 206 + ((t * 13 + k * 38) % 226), y = 32 + Math.sin(t * 1.6 + k * 1.9) * 7; c.save(); c.globalAlpha = 0.85 * Math.min(1, (x - 206) / 20, (432 - x) / 20); c.translate(x, y); c.rotate(Math.sin(t + k) * 0.14); poly(c, [[-6, -8], [3, -8], [7, -4], [7, 8], [-6, 8]], 'rgba(120,215,255,.55)', 1.3, '#d6f5ff'); for (let q = 0; q < 3; q++) line(c, -3, -2 + q * 3.2, 4, -2 + q * 3.2, '#eafaff', 1); c.restore(); }
    },
  },
  rest: {
    still(c, r) {
      // bar
      for (const y of [44, 60]) { box(c, 34, y, 88, 3, '#5b3b22', 1, 1.2); const q = rng(y); for (let x = 38; x < 118; x += 7) { const h = 6 + q() * 6; box(c, x, y - h, 4.6, h, ['#6fa06a', '#b9552f', '#d9b04a', '#e9e0c8', '#4e7f8c'][Math.floor(q() * 5)], 1, 1); } }
      box(c, 40, front - 30, 88, 28, '#a13d2c', 3, 2.2); for (let x = 50; x < 124; x += 13) line(c, x, front - 24, x, front - 6, 'rgba(0,0,0,.35)', 1.4); box(c, 34, front - 35, 100, 7, '#d8ccb0', 3, 2); box(c, 88, front - 49, 18, 14, '#8d9a9e', 2, 1.6); disc(c, 97, front - 43, 3, '#d9583e', 1.1);
      // jukebox
      const j = 172; c.beginPath(); c.moveTo(j - 17, base + 4); c.lineTo(j - 17, base - 38); c.bezierCurveTo(j - 17, base - 68, j + 17, base - 68, j + 17, base - 38); c.lineTo(j + 17, base + 4); c.closePath(); c.fillStyle = hgrad(c, j - 17, j + 17, '#7c2c1c', '#e08a2e', '#7c2c1c'); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke();
      c.beginPath(); c.moveTo(j - 11, base - 24); c.lineTo(j - 11, base - 38); c.bezierCurveTo(j - 11, base - 58, j + 11, base - 58, j + 11, base - 38); c.lineTo(j + 11, base - 24); c.closePath(); c.fillStyle = '#ffe08a'; c.fill(); c.lineWidth = 1.5; c.stroke(); disc(c, j, base - 37, 7, '#2a1d18', 1.2); disc(c, j, base - 37, 2.2, '#d9583e', 0.8); for (let k = 0; k < 4; k++) line(c, j - 9, base - 17 + k * 5, j + 9, base - 17 + k * 5, '#3b1d12', 2);
      poster(c, 214, 32, 30, 38, '#cfe0d6', () => { c.fillStyle = '#d2693f'; c.beginPath(); c.arc(15, 14, 8, 0, TAU); c.fill(); poly(c, [[0, 38], [0, 28], [10, 20], [18, 27], [30, 18], [30, 38]], '#48695c', 0); });
      poster(c, 330, 36, 40, 26, '#efe0b4', () => { c.fillStyle = '#7a4b2c'; c.font = '700 9px Bahnschrift, sans-serif'; c.textAlign = 'center'; c.fillText('TAKE', 20, 11); c.fillText('A BREAK', 20, 21); });
      for (const x of [269, 357]) { for (const [q, d] of [[x - 33, 1], [x + 33, -1]]) chair(c, q, d, '#b23a2c'); line(c, x, front - 24, x, front - 2, INK, 6); line(c, x, front - 24, x, front - 2, '#9aa4a6', 3.4); c.fillStyle = '#4a3a2c'; c.beginPath(); c.ellipse(x, front - 1, 10, 2.6, 0, 0, TAU); c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); box(c, x - 20, front - 27, 40, 5, '#e8ddc2', 2.5, 2); box(c, x - 9, front - 33, 6, 6, '#f4f0e4', 1, 1.2); box(c, x + 6, front - 33, 6, 6, '#6fa0a8', 1, 1.2); }
      for (const x of [269, 357]) { line(c, x, 12, x, 26, INK, 1.8); poly(c, [[x - 13, 35], [x - 5, 25], [x + 5, 25], [x + 13, 35]], '#3f7a62', 1.8); }
      // bunks, three high, two wide
      for (const x of [418, 486]) { for (const k of [0, 1, 2]) { const y = front - 17 - k * 32; box(c, x, y, 66, 5, '#6b7478', 1.5, 1.8); box(c, x + 2, y - 5, 62, 6, '#c9bfa4', 2.5, 1.5); box(c, x + 4, y - 9, 15, 6, '#efe9d8', 2.5, 1.3); } for (const q of [x - 1, x + 63]) box(c, q, front - 104, 4, 104, '#4d565a', 1, 1.5); }
    },
    live(c, t) {
      for (const x of [269, 357]) { glow(c, x, 40, 54, '#ffcf7a', 0.55); for (let k = 0; k < 2; k++) { const f = (t * 0.5 + k * 0.5) % 1; c.beginPath(); c.arc(x - 6 + Math.sin(t * 2 + k * 3) * 1.6, front - 36 - f * 13, 1.8 + f * 1.8, 0, TAU); c.fillStyle = `rgba(255,255,255,${0.26 * (1 - f)})`; c.fill(); } }
      const j = 172, hue = ['#ff8a4d', '#ffd45c', '#7dff9a', '#6fd8ff'][Math.floor(t * 1.5) % 4]; c.beginPath(); c.moveTo(j - 14, base); c.lineTo(j - 14, base - 38); c.bezierCurveTo(j - 14, base - 63, j + 14, base - 63, j + 14, base - 38); c.lineTo(j + 14, base); c.strokeStyle = hue; c.lineWidth = 2.6; c.stroke(); glow(c, j, base - 34, 40, '#ffb45c', 0.5);
      for (let k = 0; k < 2; k++) { const f = (t * 0.3 + k * 0.5) % 1; c.save(); c.globalAlpha = 1 - f; c.fillStyle = '#ffe9b0'; c.font = '13px "Segoe UI Symbol", sans-serif'; c.fillText(k ? '♪' : '♫', j + 14 + Math.sin(t * 2 + k * 2) * 5, base - 54 - f * 24); c.restore(); }
    },
  },
  web: {
    still(c, r) {
      line(c, 150, 15, 150, 40, INK, 4); line(c, 150, 15, 150, 40, '#8c94a8', 2);
      box(c, 124, base - 74, 88, 74, '#4a4b66', 4, 2.4); screen(c, 132, base - 68, 72, 30, '#c0a8ff'); for (let k = 0; k < 4; k++) disc(c, 140 + k * 18, base - 25, 5.6, '#c9c3da', 1.5); for (let k = 0; k < 9; k++) box(c, 131 + k * 8.4, base - 13, 5.6, 5, k % 3 ? '#7a7a98' : '#d9a441', 1, 1);
      console_(c, 118, 100, front - 1, '#5f5f82');
      // dish
      line(c, 60, base, 60, 74, INK, 7); line(c, 60, base, 60, 74, '#8a90a0', 4); poly(c, [[44, base], [54, base - 14], [66, base - 14], [76, base]], '#5b6070', 1.8); c.save(); c.translate(60, 62); c.rotate(-0.5); c.beginPath(); c.moveTo(-26, 0); c.quadraticCurveTo(0, 30, 26, 0); c.closePath(); c.fillStyle = vgrad(c, 0, 16, '#cdd3df', '#8a91a3'); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.beginPath(); c.ellipse(0, 0, 26, 5, 0, 0, TAU); c.fillStyle = '#e8ebf2'; c.fill(); c.stroke(); line(c, 0, 0, 0, -17, INK, 2.4); disc(c, 0, -18, 3.4, '#ff6a4d', 1.4); c.restore();
      chair(c, 330, 1, '#4c4a7a'); desk(c, 344, 62, '#665a7a'); monitor(c, 352, front - 27, '#ffb8e0', 34, 21); rack(c, 414, 38, 84, '#4d4f68');
      poster(c, 258, 34, 46, 32, '#e6dcc0', () => { c.strokeStyle = '#4a4b66'; c.lineWidth = 1.6; c.beginPath(); c.arc(23, 16, 11, 0, TAU); c.moveTo(12, 16); c.lineTo(34, 16); c.moveTo(23, 5); c.lineTo(23, 27); c.stroke(); c.beginPath(); c.ellipse(23, 16, 5, 11, 0, 0, TAU); c.stroke(); });
    },
    live(c, t, n) {
      const y = base - 53; c.save(); c.beginPath(); c.rect(132, base - 68, 72, 30); c.clip(); c.beginPath(); for (let x = 0; x <= 72; x += 1.6) { const v = Math.sin(x * 0.42 - t * 7) * (n ? 11 : 4) * Math.sin(x * 0.075 + t * 0.9); x ? c.lineTo(132 + x, y + v) : c.moveTo(132, y + v); } c.strokeStyle = '#d6c6ff'; c.lineWidth = 1.7; c.stroke(); c.restore();
      leds(c, 414, 38, 84, t, 8); scroll(c, 352, front - 54, 34, 21, n ? t : t * 0.1, '#ffd0ea', 31);
      for (let k = 0; k < 3; k++) { const f = (t * (n ? 0.8 : 0.25) + k / 3) % 1; c.beginPath(); c.arc(50, 45, 5 + f * 26, -2.5, -1.1); c.strokeStyle = `rgba(255,190,150,${0.8 * (1 - f)})`; c.lineWidth = 2.4; c.stroke(); }
    },
  },
  test: {
    still(c, r) {
      pipe(c, [[24, 30], [110, 30], [110, 15]], '#8a5b43', 7); pipe(c, [[536, 28], [300, 28], [300, 15]], '#58685e', 6);
      desk(c, 86, 70, '#6f7a72'); monitor(c, 92, front - 27, '#8dff9a', 32, 22); box(c, 132, front - 37, 16, 10, '#c9583a', 2, 1.5);
      // glass test booth
      box(c, 262, base - 86, 84, 88, '#3f4a44', 4, 2.4); rr(c, 268, base - 80, 72, 74, 3); c.fillStyle = '#16211c'; c.fill(); c.lineWidth = 1.6; c.stroke();
      desk(c, 450, 66, '#6f7a72'); monitor(c, 458, front - 27, '#8dff9a', 32, 22); drum(c, 500, front - 45, 11, 18, '#6fb7c4', 1); rack(c, 382, 32, 82, '#54605a');
      box(c, 184, 34, 52, 44, '#d8d2b8', 2, 2); for (let k = 0; k < 4; k++) { line(c, 200, 43 + k * 9, 229, 43 + k * 9, '#7b745c', 1.6); }
      cabinet(c, 32, base, '#7d8a80');
    },
    live(c, t, n) {
      scroll(c, 92, front - 55, 32, 22, n ? t : t * 0.1, '#a6ffb0', 41, 10); scroll(c, 458, front - 55, 32, 22, n > 1 ? t : t * 0.1, '#a6ffb0', 47, 10); leds(c, 382, 32, 82, t, 5);
      const x = 304, y = base - 38, f = (t * 0.4) % 1, sy = base - 76 + Math.abs(f * 2 - 1) * 64; glow(c, x, y, 58, '#6dff9a', 0.35);
      c.save(); c.translate(x, y + Math.sin(t * 1.5) * 2.5); c.rotate(t * 0.5); c.strokeStyle = '#c9ffd4'; c.lineWidth = 2; const q = 15; c.strokeRect(-q, -q, q * 2, q * 2); c.rotate(Math.PI / 4); c.globalAlpha = 0.6; c.strokeRect(-q * 0.7, -q * 0.7, q * 1.4, q * 1.4); c.restore();
      c.fillStyle = 'rgba(140,255,170,.6)'; c.fillRect(269, sy, 70, 2);
      c.save(); c.globalAlpha = 0.16; poly(c, [[272, base - 78], [296, base - 78], [276, base - 10], [272, base - 10]], '#fff', 0); c.restore();
      for (let k = 0; k < 4; k++) { const on = n ? (t * 1.2) % 5 > k : true; c.beginPath(); c.moveTo(189, 43 + k * 9); c.lineTo(191.5, 45.5 + k * 9); c.lineTo(196, 39.5 + k * 9); c.strokeStyle = on ? '#2c8a45' : 'rgba(0,0,0,.15)'; c.lineWidth = 2.2; c.stroke(); }
    },
  },
  run: {
    still(c, r) {
      for (const s of [-1, 1]) { pipe(c, [[cx + s * 42, 108], [cx + s * 92, 108], [cx + s * 92, 15]], '#7b8d94', 7); for (const o of [150, 182]) { const x = cx + s * o; box(c, x - 6, 34, 12, base - 34, '#5c6a70', 2, 1.6); for (let k = 0; k < 7; k++) box(c, x - 12, 42 + k * 9.4, 24, 6.4, k % 2 ? '#c8803c' : '#a75f2c', 3, 1.4); disc(c, x, 32, 7, '#ced8dc'); } }
      poly(c, [[cx - 66, front], [cx - 54, front - 21], [cx + 54, front - 21], [cx + 66, front]], '#46565c', 2.4); poly(c, [[cx - 54, front - 21], [cx - 42, front - 30], [cx + 42, front - 30], [cx + 54, front - 21]], '#7e9097', 2);
      for (let k = -4; k <= 4; k++) { c.fillStyle = k % 2 ? '#d6a52c' : '#26211a'; c.fillRect(cx + k * 12 - 6, front - 7, 12, 5); }
      poly(c, [[cx - 50, 15], [cx + 50, 15], [cx + 40, 31], [cx - 40, 31]], '#64757c', 2.2); box(c, cx - 36, 30, 72, 6, '#93a4aa', 2, 1.6);
      console_(c, 68, 34); console_(c, 386, 38); screen(c, 392, 46, 30, 24, '#8ff2ff');
    },
    live(c, t, n) {
      const e = n ? 1 : 0.45, p = 0.5 + 0.5 * Math.sin(t * (n ? 5 : 1.6)); const y0 = 36, y1 = front - 30;
      glow(c, cx, 72, 118, '#2fe0ff', (0.4 + p * 0.22) * (0.5 + e * 0.6));
      c.save(); c.beginPath(); c.rect(cx - 30, y0, 60, y1 - y0); c.clip();
      c.fillStyle = hgrad(c, cx - 30, cx + 30, '#0d4e60', '#3fd3ee', '#d8fdff', '#3fd3ee', '#0d4e60'); c.globalAlpha = 0.45 + e * 0.5; c.fillRect(cx - 30, y0, 60, y1 - y0); c.globalAlpha = 1;
      for (let k = 0; k < 7; k++) { const y = y0 + ((k * 12 - t * (n ? 26 : 7)) % 84 + 84) % 84; c.beginPath(); c.ellipse(cx, y, 28, 5.5, 0, 0, TAU); c.strokeStyle = `rgba(235,255,255,${0.35 + e * 0.45})`; c.lineWidth = 2.6; c.stroke(); } c.restore();
      c.strokeStyle = INK; c.lineWidth = 2.2; c.strokeRect(cx - 30, y0, 60, y1 - y0); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(cx - 23, y0 + 3, 6, y1 - y0 - 6);
      if (n) for (const s of [-1, 1]) { if (Math.sin(t * 9 + s) < 0.35) continue; c.beginPath(); let x = cx + s * 150, y = 32; c.moveTo(x, y); for (let k = 1; k <= 5; k++) { x = cx + s * (150 + (k * 32) / 5); y = 32 + Math.sin(t * 60 + k * 9) * 6 * (k < 5); c.lineTo(x, y); } c.strokeStyle = '#d9fbff'; c.lineWidth = 1.8; c.stroke(); glow(c, cx + s * 166, 32, 26, '#8ff2ff', 0.8); }
      scroll(c, 392, 46, 30, 24, n ? t : t * 0.1, '#a8f6ff', 61, 12);
    },
  },
};
function badgeStar(c, x, y, r) { c.fillStyle = '#d2693f'; c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * TAU) / 10 - Math.PI / 2, q = k % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }

export function drawRoom(c, r, i) {
  c.save(); c.translate(r.x, r.y); c.beginPath(); c.rect(0, 0, r.w, H); c.clip();
  shell(c, r, i); ART[r.id].still(c, r); lights(c, r);
  c.fillStyle = hgrad(c, 0, r.w, 'rgba(0,0,0,.45)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,.45)'); c.fillRect(0, 0, r.w, H);
  c.restore();
}
export function drawRoomLive(c, r, t, n) {
  c.save(); c.translate(r.x, r.y); c.beginPath(); c.rect(0, 0, r.w, H); c.clip(); ART[r.id].live(c, t, n); c.restore();
}
