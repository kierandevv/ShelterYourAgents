// Everything outside the rooms: night sky, wasteland, rock, vault frame, lift shaft.
import { INK, TAU, rng, shade, poly, vgrad, hgrad, box, line, disc, rr, glow } from './paint.js';
import { ROOMS, H, PITCH, SHAFT, drawRoom } from './rooms.js';

export const BOUNDS = { x: -30, y: -20, w: 1190, h: 5 * PITCH + 20 };
const BOTTOM = 5 * PITCH - (PITCH - H);
const GROUND = H - 2;   // level of the path outside the vault door

let rock;
function rockTile() {
  if (rock) return rock;
  const S = 420, k = 2; rock = document.createElement('canvas'); rock.width = rock.height = S * k;
  const c = rock.getContext('2d'); c.scale(k, k); c.fillStyle = '#2a2018'; c.fillRect(0, 0, S, S);
  const r = rng(12), cell = 35;
  for (let gy = 0; gy < S / cell; gy++) for (let gx = 0; gx < S / cell; gx++) {
    const x = (gx + 0.2 + r() * 0.6) * cell, y = (gy + 0.2 + r() * 0.6) * cell, q = 6 + r() * 12, n = 6 + Math.floor(r() * 3), a0 = r() * TAU, sx = 1 + r() * 0.5, dark = r() * 0.3;
    const pts = [...Array(n)].map((_, i) => { const a = a0 + (i * TAU) / n, d = q * (0.75 + r() * 0.35); return [Math.cos(a) * d * sx, Math.sin(a) * d]; });
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      if (x + ox < -40 || x + ox > S + 40 || y + oy < -40 || y + oy > S + 40) continue;
      c.save(); c.translate(x + ox, y + oy); poly(c, pts, shade('#4d3e30', -dark), 2, '#17100b'); c.clip(); c.translate(-2, -3); poly(c, pts.map(([a, b]) => [a * 0.86, b * 0.8]), shade('#625140', -dark), 0); c.restore();
    }
  }
  return rock;
}

function sky(c, x0, y0, x1) {
  c.fillStyle = vgrad(c, -340, GROUND, '#060d22', '#10264d', '#28507e', '#6b7f94'); c.fillRect(x0, y0, x1 - x0, GROUND - y0 + 40);
  const r = rng(5); for (let k = 0; k < 260; k++) { const x = -1500 + r() * 4200, y = -700 + r() * 720, s = r(); c.fillStyle = `rgba(235,242,255,${0.25 + s * 0.6})`; c.fillRect(x, y, 1 + s * 1.1, 1 + s * 1.1); }
  glow(c, 60, -92, 120, '#cfe2ff', 0.4); disc(c, 60, -92, 25, '#e9eef5', 0); c.fillStyle = 'rgba(150,170,196,.5)'; for (const [x, y, q] of [[51, -98, 6], [68, -86, 4], [63, -104, 3]]) { c.beginPath(); c.arc(x, y, q, 0, TAU); c.fill(); }
  const ridge = (seed, base, amp, col) => { const q = rng(seed); c.beginPath(); c.moveTo(-1700, GROUND + 20); for (let x = -1700; x < 3000; x += 46) c.lineTo(x, base - q() * amp - Math.sin(x * 0.004 + seed) * amp * 0.5); c.lineTo(3000, GROUND + 20); c.fillStyle = col; c.fill(); };
  ridge(3, 74, 74, '#2d4a70'); ridge(8, 106, 44, '#223a59');
  // what is left of a town
  const t = rng(21); for (let k = 0; k < 40; k++) { const x = -1500 + k * 44 + t() * 22, h = 14 + t() * 40, w = 10 + t() * 16; c.fillStyle = '#172a43'; c.beginPath(); c.moveTo(x, GROUND); c.lineTo(x, GROUND - h); c.lineTo(x + w * 0.4, GROUND - h - 6 * t()); c.lineTo(x + w * 0.6, GROUND - h * 0.8); c.lineTo(x + w, GROUND - h * 0.7); c.lineTo(x + w, GROUND); c.fill(); if (t() > 0.75) { c.fillStyle = '#ffcf6b'; c.fillRect(x + 3, GROUND - h * 0.6, 2, 2.4); } }
}

function tree(c, x, y, s) {
  c.strokeStyle = '#0f1a29'; c.lineCap = 'round'; const go = (x, y, a, l, w, d) => { const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); if (d) { go(nx, ny, a - 0.5, l * 0.68, w * 0.62, d - 1); go(nx, ny, a + 0.42, l * 0.72, w * 0.62, d - 1); } };
  go(x, y, -1.5, 20 * s, 4 * s, 4);
}

function land(c, x0, x1, y1) {
  // hill that covers the vault, with the door cut into its left side
  const top = () => { c.beginPath(); c.moveTo(x0 - 50, GROUND); c.lineTo(132, GROUND); c.lineTo(150, 96); c.quadraticCurveTo(158, 10, 196, -14); c.quadraticCurveTo(300, -44, 460, -52); c.quadraticCurveTo(760, -74, 960, -46); c.quadraticCurveTo(1150, -22, 1320, -40); c.lineTo(x1 + 50, -52); };
  top(); c.lineTo(x1 + 50, y1 + 50); c.lineTo(x0 - 50, y1 + 50); c.closePath(); c.save(); c.clip();
  c.fillStyle = c.createPattern(rockTile(), 'repeat'); c.save(); c.scale(0.5, 0.5); c.fillRect(x0 * 2 - 100, -300, (x1 - x0) * 2 + 200, (y1 + 400) * 2); c.restore();
  c.fillStyle = vgrad(c, -60, 1150, 'rgba(60,40,20,.12)', 'rgba(0,0,0,.35)', 'rgba(0,0,0,.72)'); c.fillRect(x0 - 50, -80, x1 - x0 + 100, y1 + 200); c.restore();
  top(); c.strokeStyle = INK; c.lineWidth = 15; c.lineJoin = 'round'; c.stroke(); top(); c.strokeStyle = '#8d7146'; c.lineWidth = 10; c.stroke(); c.save(); c.translate(0, -2.4); top(); c.strokeStyle = '#b99a62'; c.lineWidth = 3; c.stroke(); c.restore();
}

export function drawWorld(c, v) {
  const x0 = v.x, x1 = v.x + v.w, y1 = v.y + v.h;
  sky(c, x0, Math.min(v.y, -400), x1);
  for (const [x, s] of [[-420, 1.3], [-210, 0.9], [-60, 1.15], [90, 0.7], [1240, 0]]) if (s) tree(c, x, GROUND, s);
  land(c, x0, x1, y1);

  // steel frame around the rooms
  const e = 13, g = ROOMS[0], o = ROOMS[1];
  const outline = [[g.x - 4, -e], [o.x + o.w + e, -e], [o.x + o.w + e, PITCH - e - 8], [1130 + e, PITCH - e - 8], [1130 + e, BOTTOM + e], [-e, BOTTOM + e], [-e, PITCH - e - 8], [g.x - 4, PITCH - e - 8]];
  poly(c, outline, '#0b0c0d', 13, '#0a0806'); poly(c, outline, null, 8, '#4a4d4c'); poly(c, outline, null, 2, '#74797a');
  for (let i = 0; i < outline.length; i++) { const [ax, ay] = outline[i], [bx, by] = outline[(i + 1) % outline.length], n = Math.floor(Math.hypot(bx - ax, by - ay) / 34); for (let k = 1; k < n; k++) { const x = ax + ((bx - ax) * k) / n, y = ay + ((by - ay) * k) / n; box(c, x - 4.6, y - 4.6, 9.2, 9.2, '#5d6260', 1.5, 1.4); disc(c, x, y, 1.5, '#23272a', 0); } }
  // way in from outside
  box(c, 120, 38, 76, 10, '#5d6260', 2, 2.4); c.fillStyle = '#0d0f10'; c.fillRect(150, 48, 42, H - 53); box(c, 142, 46, 11, H - 48, '#4d5250', 2, 2.2); box(c, 134, H - 6, 62, 8, '#6d716c', 1, 2);
  for (let k = 0; k < 6; k++) poly(c, [[122 + k * 12, 46], [128 + k * 12, 46], [134 + k * 12, 40], [128 + k * 12, 40]], '#d6a52c', 0);

  ROOMS.forEach((r, i) => drawRoom(c, r, i)); shaft(c);
}

function shaft(c) {
  const { x, w } = SHAFT, m = x + w / 2;
  c.fillStyle = '#0b0c0d'; c.fillRect(x, -4, w, BOTTOM + 8);
  for (let f = 0; f < 5; f++) {
    const y = f * PITCH; c.save(); c.translate(0, y); const g = 13;
    c.fillStyle = hgrad(c, x + g, x + w - g, '#4e2310', '#a2511f', '#c8702c', '#a2511f', '#4e2310'); c.fillRect(x + g, 0, w - g * 2, H);
    c.fillStyle = vgrad(c, 0, H, 'rgba(0,0,0,.5)', 'rgba(255,180,90,.12)', 'rgba(0,0,0,.45)'); c.fillRect(x + g, 0, w - g * 2, H);
    for (let k = 0; k < 6; k++) { line(c, x + g, k * 25 + 12, x + w - g, k * 25 + 12, 'rgba(0,0,0,.35)', 1.6); line(c, x + g, k * 25 + 14, x + w - g, k * 25 + 14, 'rgba(255,220,170,.12)', 1); }
    for (const q of [x + g, x + w - g - 6]) box(c, q, 0, 6, H, '#6b7073', 0, 1.5);
    box(c, m - 14, 7, 28, 13, '#1a1310', 2, 1.8); c.fillStyle = '#ffb347'; c.font = '700 10px Bahnschrift, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(f ? `B${f}` : 'G', m, 14); glow(c, m, 14, 26, '#ff9a3c', 0.5);
    poly(c, [[x, H - 5], [x + w, H - 5], [x + w, H + 2], [x, H + 2]], '#3a3d3c', 1.6);
    c.restore();
  }
  line(c, m - 9, -2, m - 9, BOTTOM, 'rgba(0,0,0,.6)', 1.8); line(c, m + 9, -2, m + 9, BOTTOM, 'rgba(0,0,0,.6)', 1.8);
}

export function drawCabin(c, x, y, open) {   // y = feet
  c.save(); c.translate(x, y); box(c, -25, -88, 50, 92, '#8f9a9c', 4, 2.4); rr(c, -20, -80, 40, 80, 2); c.fillStyle = vgrad(c, -80, 0, '#fff0c4', '#c99b58'); c.fill(); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke();
  line(c, -20, -34, 20, -34, 'rgba(90,50,20,.6)', 2.4); box(c, -12, -86, 24, 4, '#ffe08a', 1, 1); glow(c, 0, -60, 50, '#ffd98a', 0.45); c.restore();
}
