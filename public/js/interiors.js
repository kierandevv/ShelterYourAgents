// The ten rooms, modelled from the parts in build.js.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from './build.js';
import { LIVE } from './atlas.js';
import { H, DEEP, SHAFT, DOOR } from './rooms.js';
import { rng, TAU } from './paint.js';

// ---------- room shell ----------
function shell(b, r, o) {
  const { w } = r, D = DEEP, wall = o.wall, low = o.low, trim = o.trim, rnd = rng(r.x + r.y + 5), col = (h) => new THREE.Color(h).toArray();
  b.wallTint = col(wall); const W = col(wall), Lo = col(low), C = col(o.ceil || wall);
  // floor and ceiling
  const step = o.tile || 40, tone = new THREE.Color(o.floor), n = Math.round(w / step), m = Math.round(D / step);
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const s = 0.9 + rnd() * 0.18; b.slab((i * w) / n, ((i + 1) * w) / n, (k * D) / m, ((k + 1) * D) / m, 0, '#' + tone.clone().multiplyScalar(s).getHexString(), o.floorTex || 'concrete'); }
  b.quad([26, H, -D], [w - 26, H, -D], [w - 26, H, 0], [26, H, 0], C, 0);
  for (let x = 70; x < w - 40; x += 98) b.box(x, H - 7, D / 2, 9, 9, D, trim, { bevel: 1.5 });
  for (const d of [48, 128]) b.box(w / 2, H - 4, d, w - 56, 5, 6, trim);
  // sloped shoulders between ceiling and side walls
  b.quad([0, H - 30, 0], [26, H, 0], [26, H, -D], [0, H - 30, -D], C, 0); b.quad([w - 26, H, 0], [w, H - 30, 0], [w, H - 30, -D], [w - 26, H, -D], C, 0);
  for (const d of [30, 92, 154]) { b.box(13, H - 18, d, 34, 4, 9, trim, { rz: 0.857 }); b.box(w - 13, H - 18, d, 34, 4, 9, trim, { rz: -0.857 }); }
  // side walls, each with a door near the front
  for (const s of o.noLeft ? [1] : [0, 1]) {
    const x = s ? w : 0, f = (a, y0, c, y1, C_) => { const P = [[x, y0, -a], [x, y0, -c], [x, y1, -c], [x, y1, -a]]; s ? b.quad(P[1], P[0], P[3], P[2], C_, 0) : b.quad(...P, C_, 0); }, q = s ? -1 : 1;
    f(0, 0, 8, 46, Lo); f(0, 46, 8, H - 30, W); f(56, 0, D, 46, Lo); f(56, 46, D, H - 30, W); f(8, 96, 56, H - 30, W);
    b.quad(...(s ? [[x + 2, 0, -56], [x + 2, 0, -8], [x + 2, 96, -8], [x + 2, 96, -56]] : [[x - 2, 0, -8], [x - 2, 0, -56], [x - 2, 96, -56], [x - 2, 96, -8]]), [0.004, 0.005, 0.007], 0);
    b.box(x + q * 2, 0, 6, 7, 100, 6, trim); b.box(x + q * 2, 0, 58, 7, 100, 6, trim); b.box(x + q * 2, 95, 32, 8, 8, 58, o.door || '#c8862c'); b.box(x + q * 1.5, 46, (58 + D) / 2, 4, 4, D - 62, trim);
    b.pipe([[x + q * 6, H - 38, 4], [x + q * 6, H - 38, D - 4]], 3, o.pipe || trim, { joints: false });
    // pale light spilling in from the corridor
    b.shaft(s ? [[w, 0, 3, 1], [w, 74, 3, 0.5], [w - 58, 0, 3, 0]] : [[0, 0, 3, 1], [58, 0, 3, 0], [0, 74, 3, 0.5]], o.spill || '#9fc4ff', 0.25);
  }
  // back wall with alcoves cut into it: [x0, x1, height, colour]
  let from = 0; const seg = (a, c) => { if (c - a < 0.5) return; b.quad([a, 0, -D], [c, 0, -D], [c, 46, -D], [a, 46, -D], Lo, 0, o.lowTex); b.quad([a, 46, -D], [c, 46, -D], [c, H, -D], [a, H, -D], W, 0); b.box((a + c) / 2, 44, D - 1.5, c - a, 4.4, 4, trim); b.box((a + c) / 2, 0, D - 1.5, c - a, 7, 4, trim); };
  for (const [a, c, h, hue] of o.alcoves || []) {
    seg(from, a); from = c; const E = D + 44, A = col(hue), t = 7; b.quad([a, h, -D], [c, h, -D], [c, H, -D], [a, H, -D], W, 0);
    b.quad([a, 0, -E], [c, 0, -E], [c, h, -E], [a, h, -E], A, 0); b.quad([a, 0, -D], [a, 0, -E], [a, h, -E], [a, h, -D], A, 0); b.quad([c, 0, -E], [c, 0, -D], [c, h, -D], [c, h, -E], A, 0); b.slab(a, c, D, E, h, hue, null, true); b.slab(a, c, D, E, 0, o.floor, 'concrete');
    const z = 16; b.prism([[a - t, 0], [a, 0], [a, h - z], [a + z, h], [c - z, h], [c, h - z], [c, 0], [c + t, 0], [c + t, h - z + 4], [c - z + 4, h + t], [a + z - 4, h + t], [a - t, h - z + 4]], D - 6, D + 1, trim);
  }
  seg(from, w);
  for (const x of o.pillars || []) { b.box(x, 0, D - 5, 17, H, 12, trim, { bevel: 2 }); b.box(x, 0, D - 6, 23, 10, 16, trim, { bevel: 2 }); b.box(x, H - 24, D - 6, 23, 8, 16, trim, { bevel: 2 }); }
}

// ---------- lamps ----------
const strip = (b, x, d, c, p = 1, wd = 74) => { b.box(x, H - 9, d, wd + 8, 7, 18, '#3c4144'); b.box(x, H - 11, d, wd, 3, 12, c, { em: 1.5, bevel: 0.6 }); b.lamp(x - wd * 0.24, H - 16, d, c, p * 0.62, { down: true }); b.lamp(x + wd * 0.24, H - 16, d, c, p * 0.62, { down: true, glow: 60 }); b.beam(x, H - 12, d, wd * 0.4, wd * 0.95, H - 18, c, 0.05); };
const pendant = (b, x, d, c, y = 104, p = 1, shade = '#2e5a4c') => { b.cyl(x, y + 12, d, 0.9, H - y - 12, '#1c1c1c', { seg: 6 }); b.lathe(x, y, d, [[17, 0], [16, 3], [6, 11], [3, 15], [0, 15]], shade, { seg: 20 }); b.ball(x, y + 1, d, 5, c, { em: 1.8 }); b.lamp(x, y - 5, d, c, p, { down: true, glow: 46 }); b.beam(x, y, d, 13, 58, y, c, 0.07); };

// ---------- furniture ----------
const desk = (b, x, d, w = 60, c = '#8a5d38', dep = 46) => { b.box(x, 26, d, w, 4, dep, c, { bevel: 1.4 }); b.box(x + w / 2 - 11, 0, d, 18, 26, dep - 8, c); for (const y of [3, 14]) { b.box(x + w / 2 - 11, y, d - dep / 2 + 3.4, 14, 9, 2, c); b.box(x + w / 2 - 11, y + 4, d - dep / 2 + 1.8, 5, 1.6, 1.6, '#e0ba62', { bevel: 0.4 }); } for (const z of [-1, 1]) b.box(x - w / 2 + 4, 0, d + z * (dep / 2 - 5), 4, 26, 4, c); };
const crt = (b, x, y, d, live, o = {}) => { const w = o.w || 28, h = o.h || 22, c = o.c || '#b9b39c'; b.at(x, y, d, o.ry || 0, () => { b.box(0, 2, 0, w + 7, h + 6, 10, c, { bevel: 2 }); b.box(0, 4, 9, w - 3, h - 1, 13, c, { bevel: 3 }); b.box(0, 0, 3, w * 0.6, 3, 14, c); b.box(0, 4.2, -4.6, w + 1.4, h + 1.6, 1.4, '#14181a', { bevel: 0.6 }); b.screen(0, 5 + h / 2, -5.6, w, h, LIVE[live]); }); b.lamp(x, y + h / 2, d - 12, { green: '#4dff8a', amber: '#ffb440', cyan: '#4fe6ff', pink: '#ff8ad0', wave: '#a98aff', pulse: '#4fe6ff', bars: '#ffb440', map: '#3fe0a4', alert: '#ffb440' }[live], 0.16); };
const kit = (b, x, y, d, ry = 0) => b.at(x, y, d, ry, () => { b.box(0, 0, 0, 22, 2.4, 9, '#cfc9b2'); b.at(0, 2.6, 0, 0, () => b.slab(-10, 10, -3.6, 3.6, 0, '#ffffff', 'keys')); });
const chair = (b, x, d, s = 1, c = '#9c342b') => { b.cyl(x, 0, d, 9, 2, '#33383a'); b.cyl(x, 2, d, 1.7, 11, '#9aa3a5', { seg: 8 }); b.box(x, 12, d, 19, 4.4, 18, c, { bevel: 1.8 }); b.box(x - s * 10, 19, d, 4, 21, 17, c, { bevel: 1.6, rz: s * 0.1 }); b.box(x - s * 10, 12, d, 2, 10, 4, '#555c5e'); };
const stool = (b, x, d, c = '#b8392b') => { b.cyl(x, 0, d, 7, 1.8, '#5a6163'); b.cyl(x, 1.8, d, 1.5, 15, '#c3cbcd', { seg: 8 }); b.cyl(x, 16, d, 8, 4.4, c); };
const rack = (b, x, d, h = 96, k = 0, w = 34) => { b.box(x, 0, d, w, h, 34, '#48545b', { bevel: 1.6 }); b.pic(x, h / 2, d - 17.6, w - 5, h - 7, `rack${k % 2}`); for (let i = 0; i < 5; i++) b.pic(x + w / 2 - 6, 14 + i * ((h - 24) / 5), d - 18, 3, 2, 'white', { tint: i % 3 ? '#6dff8e' : '#ffb63a', em: 1.7 }); };
const shelf = (b, x, d, w = 60, h = 104, seed = 0) => { const c = '#6f4a2c'; b.box(x, 0, d + 11, w, h, 3, '#3f2917'); for (const s of [-1, 1]) b.box(x + s * (w / 2 - 1.8), 0, d, 3.6, h, 25, c); const n = 4; for (let i = 0; i <= n; i++) b.box(x, (i * (h - 4)) / n, d, w, 3.4, 26, c); for (let i = 0; i < n; i++) b.box(x, (i * (h - 4)) / n + 3.4, d + 3, w - 9, (h - 4) / n - 8, 13, '#4a2f1b', { bevel: 0, front: `books${(i + seed) % 3}` }); };
const cabinet = (b, x, d, c = '#7d8a80', h = 58) => { b.box(x, 0, d, 25, h, 28, c); for (let i = 0; i < 3; i++) { b.box(x, 3 + (i * (h - 4)) / 3, d - 14, 21, (h - 4) / 3 - 3, 2, c); b.box(x, 3 + (i * (h - 4)) / 3 + 8, d - 15.6, 8, 2, 2, '#e5dcb8', { bevel: 0.4 }); } };
const crate = (b, x, y, d, s = 22, c = '#b07f42', ry = 0.2) => b.at(x, y, d, ry, () => { b.box(0, 0, 0, s, s, s, c, { bevel: 0.6 }); for (const k of [-1, 1]) { b.box(k * (s / 2 - 2), 0, -s / 2, 4, s, 2, c); b.box(0, k > 0 ? s - 4 : 0, -s / 2 - 0.4, s, 4, 2, c); } });
const drum = (b, x, d, r = 11, h = 40, c = '#a4522f') => { b.cyl(x, 0, d, r, h, c, { seg: 18 }); for (const y of [0.33, 0.66]) b.cyl(x, h * y, d, r + 0.9, 2, c, { seg: 18 }); };
const plant = (b, x, d, s = 1) => { b.cyl(x, 0, d, 7 * s, 13 * s, '#b4623c', { top: 9 * s }); const r = rng(x * 7); for (let i = 0; i < 11; i++) { const a = r() * TAU, l = (15 + r() * 16) * s, px = x + Math.cos(a) * l * 0.6, pd = d + Math.sin(a) * l * 0.6, y = 12 * s + l; b.geo((() => { const g = new THREE.SphereGeometry(1, 6, 5); g.scale(2.4 * s, l * 0.52, 0.8 * s); g.rotateZ(-Math.cos(a) * 0.62); g.rotateX(-Math.sin(a) * 0.62); g.translate((x + px) / 2, (12 * s + y) / 2, -(d + pd) / 2); return g; })(), i % 2 ? '#4f9440' : '#76b24e'); } };
const consol = (b, x, d, w = 50, c = '#5f7a76', dep = 34) => { const g = [[-dep / 2, 0], [dep / 2, 0], [dep / 2, 42], [dep * 0.12, 42], [-dep * 0.3, 30], [-dep / 2, 27]]; const s = new THREE.Shape(g.map(([z, y]) => new THREE.Vector2(z, y))), e = new THREE.ExtrudeGeometry(s, { depth: w, bevelSize: 0.9, bevelThickness: 0.9, bevelSegments: 1 }); e.rotateY(Math.PI / 2); e.translate(x - w / 2, 0, -d); b.geo(e, c); /* front faces the viewer */ const y0 = 30, y1 = 42, z0 = d - dep * 0.3, z1 = d + dep * 0.12, X = w / 2 - 3; b.quad([x - X, y0 + 1.2, -z0 + 0.3], [x + X, y0 + 1.2, -z0 + 0.3], [x + X, y1 + 0.7, -z1 + 0.3], [x - X, y1 + 0.7, -z1 + 0.3], [1, 1, 1], 0, 'keys'); b.box(x, 6, d - dep / 2 - 0.8, w - 10, 14, 2, c); b.pic(x - w * 0.25, 13, d - dep / 2 - 2.2, w * 0.3, 5, 'white', { tint: '#ffc24a', em: 1.4 }); };
const table = (b, x, d, r = 21) => { b.cyl(x, 0, d, 10, 2, '#4d5557'); b.cyl(x, 2, d, 2.2, 25, '#aeb8ba', { seg: 10 }); b.cyl(x, 26, d, r, 3.4, '#efe3c6', { seg: 26 }); b.cyl(x - 7, 29.4, d - 6, 2.6, 6, '#f8f5ea', { seg: 10 }); b.cyl(x + 8, 29.4, d + 1, 2.6, 6, '#5fa2ae', { seg: 10 }); b.cyl(x + 1, 29.4, d - 11, 4.6, 1, '#f2efe2', { seg: 12 }); };
const vent = (b, x, y, d) => { b.box(x, y, d, 34, 18, 5, '#69757a'); for (let i = 0; i < 4; i++) b.box(x, y + 2.6 + i * 3.7, d - 2.8, 28, 1.8, 2, '#2c3437', { bevel: 0.3 }); };

// Parts that move: a small builder of their own plus a rule for each frame.
const part = (list, x, y, d, make, move, shade) => { const b = new Builder(); make(b); list.push({ b, x, y, d, move, shade }); };   // shade: how much room light it takes

const BUILD = {
  gate(b, r, P) {
    shell(b, r, { wall: '#6f8b99', low: '#3f5866', trim: '#8b9ba3', floor: '#8f9aa0', alcoves: [[232, 346, 112, '#2f4350']], pillars: [], pipe: '#b2653f', noLeft: true });
    strip(b, 150, 66, '#dff0ff', 0.95, 60); strip(b, 288, 104, '#cfeaff', 1.15);
    const steel = '#93a2aa', dark = '#56656d', gold = '#e0ac38', R = DOOR.r, L = Math.hypot(165, 150), s0 = DOOR.x / Math.cos(DOOR.turn), cy = DOOR.y;
    const cog = (n, a, c, dx = 0, dy = 0) => { const q = []; for (let i = 0; i < n; i++) for (const [f, k] of [[-0.32, a], [-0.2, c], [0.2, c], [0.32, a]]) { const g = ((i + f) / n) * TAU; q.push([dx + Math.cos(g) * k, dy + Math.sin(g) * k]); } return q; };
    const disc = (g, d, rad, h, col, o) => g.cyl(0, 0, d, rad, h, col, { rx: Math.PI / 2, seg: 40, ...o });
    // bulkhead across the corner, with a cog-shaped hole and a short tunnel behind
    b.at(0, 0, 0, DOOR.turn, () => {
      b.prism([[0, 0], [L, 0], [L, H], [0, H]], 0, 12, '#48606d', { holes: [cog(12, R + 2, R + 11, s0, cy).reverse()], bevel: 0 });
      b.quad([s0 - 60, 0, -30], [s0 + 60, 0, -30], [s0 + 60, 130, -30], [s0 - 60, 130, -30], [0.05, 0.09, 0.13], 0.25); for (const y of [30, 62, 94]) b.box(s0, y, 28, 116, 3, 3, '#3a4a54'); b.box(s0, 104, 24, 60, 4, 5, '#dff4ff', { em: 1.5 });
      b.prism(cog(48, R + 19, R + 19, s0, cy), -5, 1, '#4d5b63', { holes: [cog(12, R + 2.5, R + 11.5, s0, cy).reverse()], bevel: 1.2 });
      for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * TAU; b.ball(s0 + Math.cos(a) * (R + 15.5), cy + Math.sin(a) * (R + 15.5), -6, 1.8, '#d5dde0'); }
      b.box(L / 2 + 34, 0, -10, L - 72, 4, 15, dark); for (let x = s0 + 46; x < L - 6; x += 30) b.pic(x + 15, 2, -18, 30, 4, 'hazard');   // rail it rolls along
      b.box(s0 + 118, 128, -5, 116, 7, 10, dark); b.box(s0 + 118, 138, -3, 116, 3, 6, steel);
      for (const x of [s0 - 30, s0 + 32]) b.box(x, 133, -4, 16, 6, 8, dark);
    });
    b.box(174, 0, 168, 20, H, 46, steel, { bevel: 2 }); b.box(174, 0, 166, 26, 10, 52, dark, { bevel: 2 });
    b.box(DOOR.x + 24, 0, DOOR.d - 23, 50, 5, 24, dark, { ry: DOOR.turn }); b.box(DOOR.x + 17, 5, DOOR.d - 16, 46, 5, 12, steel, { ry: DOOR.turn });   // steps
    P.door = { open: 0 };
    part(P, DOOR.x, cy, DOOR.d, (g) => {
      g.prism(cog(12, R, R + 9), -9, 9, '#8d9aa0', { bevel: 1.8 }); disc(g, -10, R - 5, 5, '#5d6b72'); g.ring(0, 0, -12, R - 5, 2.4, '#c3cdd1', { seg: 44 }); g.ring(0, 0, -13, R - 13, 3, gold, { seg: 44 });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.box(Math.cos(a) * 26, Math.sin(a) * 26 - 3.5, -14, 17, 7, 5, '#93a2aa', { rz: a }); g.ball(Math.cos(a + 0.52) * (R - 9), Math.sin(a + 0.52) * (R - 9), -13, 2.4, '#dfe6e8'); }
      disc(g, -15, 21, 6, '#7f8d94'); g.ring(0, 0, -21, 20, 1.9, gold, { seg: 36 }); g.pic(0, 0, -21.6, 26, 26, 'plate', { em: 0.2, tint: '#d5dde0' });
    }, (m, t) => {   // pull clear of the frame, then roll aside
      const o = P.door.open, e = (v) => v * v * (3 - 2 * v), pull = 17 * e(Math.min(1, o / 0.3)), go = DOOR.roll * e(Math.max(0, (o - 0.3) / 0.7)), c = Math.cos(DOOR.turn), s = Math.sin(DOOR.turn);
      m.x = c * go + s * pull; m.z = -s * go + c * pull; m.ry = DOOR.turn; m.rz = -go / R;
    });
    for (const k of [-30, 32]) part(P, (s0 + k) * Math.cos(DOOR.turn) + 3, 131, (s0 + k) * Math.sin(DOOR.turn) - 3, (g) => { g.ball(0, 0, 0, 5, '#ff9d2e', { em: 1.1 }); }, (m, t) => { const o = P.door.open; m.scale = o > 0.02 && o < 0.98 ? 1.1 + Math.sin(t * 14) * 0.35 : 0.9; });
    // changing lockers: one suit for each kind of agent
    b.box(289, 0, DEEP + 22, 112, 100, 40, '#46606e', { bevel: 1.6 });
    [['#cf5f2c', '#f6d98a'], ['#dcdccf', '#3fa777'], ['#1f5fc0', '#f3d67c']].forEach(([suit, trim], i) => {
      const x = 253 + i * 36, d = DEEP - 3; b.box(x, 5, d + 2, 31, 90, 5, '#141d23', { bevel: 0 }); for (const k of [-1, 1]) b.box(x + k * 16, 3, d - 6, 2.6, 94, 18, '#7f97a4'); b.box(x, 95, d - 6, 35, 3, 18, '#7f97a4'); b.box(x, 2, d - 6, 35, 3, 18, '#7f97a4'); b.box(x, 82, d - 5, 28, 1.6, 1.6, '#cfd8da', { bevel: 0.4 });
      b.box(x, 48, d - 6, 15, 30, 7, suit, { bevel: 2.4 }); for (const k of [-1, 1]) { b.box(x + k * 9.6, 46, d - 6, 5.4, 30, 6, suit, { bevel: 2, rz: k * 0.13 }); b.box(x + k * 4, 24, d - 6, 7, 25, 6, suit, { bevel: 2 }); b.box(x + k * 5, 5, d - 7, 7, 11, 9, '#4a2a26', { bevel: 1.6 }); }
      b.box(x, 49, d - 10, 3.4, 28, 1.4, trim, { bevel: 0.4 }); b.box(x, 47, d - 7, 16, 4, 7.4, trim, { bevel: 0.8 }); b.box(x, 76, d - 6, 11, 3, 7, trim, { bevel: 1 }); b.box(x, 88, d - 3, 9, 4, 1, suit, { em: 0.5 });
    });
    b.box(289, 114, DEEP - 3, 64, 31, 4, '#8b9ba3', { bevel: 1.4 }); b.pic(289, 129.5, DEEP - 5.6, 59, 27, 'welcome', { em: 0.3 });
    b.box(289, 13, 146, 78, 4, 15, '#9a6b3e', { bevel: 1.2 }); for (const x of [258, 320]) b.box(x, 0, 146, 5, 13, 12, dark);
    // door controls
    consol(b, 214, 122, 38, '#5d7884'); crt(b, 210, 42, 132, 'cyan', { w: 22, h: 17, c: '#6d8893' }); b.box(231, 40, 112, 8, 4, 10, dark); b.cyl(231, 43, 112, 1.3, 13, '#cfd8da', { rz: -0.35, seg: 8 }); b.ball(234, 57, 112, 3.2, '#d8402a');
    drum(b, 204, 172, 10, 38, '#b8502d'); b.pipe([[190, 128, 180], [218, 128, 180], [218, 40, 184]], 4.2, '#b2653f'); b.lamp(100, 60, 14, '#ffe2b0', 0.3); b.lamp(289, 70, 150, '#fff0d0', 0.6);
  },
  office(b, r, P) {
    shell(b, r, { wall: '#b98a55', low: '#6b4024', trim: '#7d4f2c', floor: '#a9713f', floorTex: 'planks', alcoves: [[86, 178, 112, '#5b3d24']], pillars: [], door: '#d99a36', pipe: '#7d4f2c' });
    pendant(b, 66, 84, '#ffdf9c', 108, 1.15, '#8a2f22'); pendant(b, 200, 84, '#ffdf9c', 108, 1.15, '#8a2f22');
    shelf(b, 46, 172, 52, 100, 1); cabinet(b, 206, 172, '#a58252'); cabinet(b, 232, 172, '#a58252');
    b.box(132, 58, DEEP + 30, 84, 48, 8, '#4d3320', { bevel: 2 }); b.screen(132, 82, DEEP + 25, 76, 40, LIVE.alert); b.lamp(132, 80, DEEP + 6, '#ffae4a', 0.5);
    b.prism([[88, 0], [184, 0], [184, 27], [88, 27]], 92, 122, '#7c4526', { bevel: 2 }); b.box(136, 28, 107, 108, 5, 42, '#a5673a', { bevel: 2 }); b.box(136, 5, 90.5, 70, 18, 2.4, '#8f5430'); b.cyl(136, 14, 89, 6, 2, '#e6b64c', { rx: Math.PI / 2 });
    b.box(166, 33, 104, 22, 1.4, 16, '#f4ecd3', { ry: 0.2 }); b.box(165, 34.4, 104, 21, 1.4, 15, '#e6dcbc', { ry: -0.1 }); crt(b, 104, 33, 112, 'amber', { w: 20, h: 15, ry: 0.35 }); b.box(136, 16, 142, 34, 48, 9, '#8f2f26', { bevel: 3 });
    part(P, 140, 33, 100, (g) => { g.cyl(0, 0, 0, 5.4, 3, '#3b3330'); g.ball(0, 5, 0, 4.6, '#ff4d2c', { em: 1.6 }); }, (m, t, n) => { m.scale = n ? 1 + Math.max(0, Math.sin(t * 7)) * 0.3 : 1; });
    b.pic(206, 104, DEEP - 0.6, 30, 34, 'poster0'); b.pic(236, 100, DEEP - 0.6, 22, 26, 'poster1'); plant(b, 246, 130, 1.05); b.slab(70, 214, 62, 150, 0.4, '#a03a2c'); b.slab(76, 208, 68, 144, 0.7, '#c4573d');
  },
  think(b, r, P) {
    shell(b, r, { wall: '#5f93a0', low: '#2f5663', trim: '#6f9aa4', floor: '#7f979e', alcoves: [[150, 342, 126, '#1c3a45']], pillars: [128, 364, 500], pipe: '#c06a4a' });
    strip(b, 78, 90, '#c4f4ff', 1); strip(b, 430, 96, '#c4f4ff', 1.15); 
    const x = 246, d = 132; b.lathe(x, 0, d, [[62, 0], [62, 6], [54, 10], [50, 22], [44, 27], [44, 31], [0, 31]], '#7c929a', { seg: 30 }); for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU; b.box(x + Math.cos(a) * 51, 11, d + Math.sin(a) * 51, 6, 7, 5, i % 3 ? '#ffb03a' : '#4fe3d6', { em: i % 3 ? 0.9 : 1.2, ry: -a }); } b.ring(x, 32, d, 42, 2.4, '#d3dfe2', { rx: Math.PI / 2 }); b.lathe(x, 121, d, [[0, 0], [30, 0], [36, 7], [36, 16], [28, 29], [0, 29]], '#7c929a', { seg: 26 });
    b.lamp(x, 78, d - 40, '#8fe2ff', 1.1); b.lamp(x, 78, d + 44, '#8fe2ff', 0.8);
    part(P, x, 74, d, (g) => { const w = '#e79aa2', q = rng(4); for (const s of [-1, 1]) for (let i = 0; i < 44; i++) { const a = q() * TAU, e = q() * Math.PI - Math.PI / 2, R = [18, 19, 24]; const px = s * (8 + Math.abs(Math.cos(e) * Math.cos(a)) * R[0]), py = Math.sin(e) * R[1], pd = Math.cos(e) * Math.sin(a) * R[2]; g.geo((() => { const t = new THREE.TorusGeometry(5.4, 3.1, 6, 10, 3.6); t.rotateX(q() * 6); t.rotateY(q() * 6); t.translate(px, py, -pd); return t; })(), i % 4 ? w : '#d97f8d', 0.42); } g.ball(0, 0, 0, 20, '#a94f63', { sy: 0.85 }); g.cyl(0, -34, 6, 5, 20, '#d97f8d', { top: 8 }); }, (m, t) => { m.y = Math.sin(t * 1.3) * 2.4; m.ry = Math.sin(t * 0.4) * 0.35; m.scale = 1 + Math.sin(t * 2.4) * 0.018; }, 0.22);
    P.glass = { x, y: 32, d, r: 42, h: 90 };
    for (const [s, c] of [[-1, '#c06a4a'], [1, '#4fa3a6'], [-1.5, '#d8a23c'], [1.5, '#c06a4a']]) b.pipe([[x + s * 22, 134, d + 12], [x + s * 52, 134, d + 12], [x + s * 52, 116, DEEP + 36]], 3.6, c);
    for (let i = 0; i < 3; i++) rack(b, 394 + i * 37, 166, 104, i); consol(b, 48, 120, 48, '#4f7c88'); crt(b, 48, 42, 130, 'cyan', { w: 28, h: 22, c: '#7fa3ab' }); cabinet(b, 98, 172, '#6d929b'); b.pic(98, 96, DEEP - 0.6, 34, 38, 'dial'); consol(b, 510, 120, 40, '#4f7c88'); crt(b, 510, 42, 130, 'pulse', { w: 26, h: 20, c: '#7fa3ab' }); plant(b, 372, 90, 0.9);
  },
  edit(b, r, P) {
    shell(b, r, { wall: '#c0a565', low: '#7c6236', trim: '#8c7343', floor: '#b58a55', floorTex: 'planks', alcoves: [[352, 446, 116, '#5f4a2a']], pillars: [24, 330], pipe: '#a8593a' });
    for (const x of [90, 198, 306]) pendant(b, x, 74, '#fff0bd', 112, 0.95); strip(b, 402, 100, '#ffe9b0', 0.95, 60);
    for (const [i, x] of [72, 180, 288].entries()) { chair(b, x, 86); desk(b, x + 44, 88, 58); crt(b, x + 46, 30, 96, ['amber', 'green', 'cyan'][i], { w: 27, h: 21, ry: 0.32 }); kit(b, x + 30, 30, 80, 0.9); b.cyl(x + 66, 30, 78, 2.8, 7, i ? '#d95a3b' : '#f2ecd9', { seg: 10 }); b.box(x + 64, 30, 104, 13, 3, 10, '#3f6d74', { ry: 0.3 }); b.box(x + 64, 33, 104, 12, 3, 10, '#b8462c', { ry: -0.1 }); }
    b.box(184, 60, DEEP - 3, 128, 60, 5, '#7a512d', { bevel: 1.4, front: 'board' }); b.pic(66, 92, DEEP - 0.6, 38, 44, 'poster0'); b.pic(292, 92, DEEP - 0.6, 34, 40, 'poster2');
    b.pic(399, 78, DEEP + 43.4, 84, 46, 'tools'); b.box(408, 27, 150, 82, 6, 44, '#a9743f', { bevel: 1.6 }); for (const x of [374, 442]) for (const d of [133, 168]) b.box(x, 0, d, 6, 27, 6, '#7a512d'); b.box(408, 8, 150, 74, 3, 38, '#7a512d'); b.box(390, 11, 150, 22, 13, 20, '#b8402c'); b.box(424, 33, 146, 20, 8, 11, '#6f7f86'); b.cyl(424, 41, 146, 2.4, 10, '#b7c2c6', { rz: 1.2 }); b.box(448, 0, 92, 30, 24, 26, '#7a512d'); b.cyl(448, 24, 92, 8, 5, '#59656a'); b.box(448, 29, 92, 27, 8, 12, '#7c8a90', { bevel: 2.4 }); crate(b, 24, 0, 150, 26); shelf(b, 246, 178, 40, 54, 2); plant(b, 344, 60, 0.9);
    b.pipe([[8, 132, 176], [140, 132, 176], [140, 148, 176]], 4, '#a8593a'); P.sparks = [448, 40, 84];
  },
  plan(b, r) {
    shell(b, r, { wall: '#3f8071', low: '#244f47', trim: '#4f8f80', floor: '#6f8a83', floorTex: 'concrete', alcoves: [[116, 444, 128, '#12332d']], pillars: [94, 466], pipe: '#c98b34' });
    strip(b, 56, 90, '#b9ffe4', 1); strip(b, 504, 90, '#b9ffe4', 1); strip(b, 210, 46, '#b9ffe4', 0.55); strip(b, 350, 46, '#b9ffe4', 0.55);
    b.box(280, 26, DEEP + 30, 286, 94, 10, '#2f5f55', { bevel: 3 }); b.screen(280, 73, DEEP + 24, 268, 80, LIVE.map); for (const x of [190, 280, 370]) b.lamp(x, 70, DEEP - 6, '#37e6a4', 0.72, x === 280 ? { glow: 150 } : {});
    b.prism([[132, 0], [428, 0], [416, 9], [144, 9]], 110, 168, '#3d6b60', { bevel: 1.4 }); b.at(0, 9, 0, 0, () => { for (const x of [206, 280, 354]) { consol(b, x, 138, 60, '#4d7d72'); crt(b, x + 12, 42, 146, x === 280 ? 'bars' : 'green', { w: 22, h: 16, c: '#7ba398' }); } });
    consol(b, 42, 116, 46, '#4d7d72'); crt(b, 42, 42, 126, 'green', { w: 28, h: 21, c: '#7ba398' }); consol(b, 518, 116, 46, '#4d7d72'); crt(b, 518, 42, 126, 'bars', { w: 28, h: 21, c: '#7ba398' });
    drum(b, 78, 168, 10, 38, '#c4622f'); drum(b, 482, 168, 11, 52, '#58958a'); cabinet(b, 24, 172, '#5f9688'); b.pic(40, 100, DEEP - 0.6, 36, 38, 'dial'); b.pic(516, 98, DEEP - 0.6, 34, 40, 'poster1'); b.pipe([[470, 134, 178], [550, 134, 178]], 4, '#c98b34');
  },
  read(b, r, P) {
    shell(b, r, { wall: '#8f97a3', low: '#565d6b', trim: '#a4a9ae', floor: '#8e8f97', alcoves: [[266, 362, 120, '#333a47']], pillars: [248, 380], pipe: '#6d7787' });
    for (const x of [74, 166]) pendant(b, x, 84, '#fff3d8', 110, 1.15, '#3b4a63'); strip(b, 314, 90, '#e4efff', 1.05); strip(b, 428, 90, '#e4efff', 0.85, 50);
    shelf(b, 44, 172, 62, 112, 0); shelf(b, 110, 172, 62, 112, 1); shelf(b, 176, 172, 62, 112, 2); b.at(28, 0, 96, Math.PI / 2, () => shelf(b, 0, 0, 58, 88, 2));
    b.box(314, 0, DEEP + 18, 86, 106, 40, '#6d7a88', { bevel: 2 }); b.box(314, 12, DEEP - 3, 66, 26, 3, '#48525f', { front: 'keys' }); b.box(314, 50, DEEP - 3, 78, 48, 3, '#2b323b');
    for (const [i, x] of [294, 334].entries()) part(P, x, 74, DEEP - 6, (g) => { g.cyl(0, 0, 0, 17, 4, '#c3ccd4', { rx: Math.PI / 2, seg: 26 }); g.cyl(0, 0, -4, 13, 2, '#39424c', { rx: Math.PI / 2, seg: 22 }); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; g.box(Math.cos(a) * 8, Math.sin(a) * 8 - 2, -7, 8, 4, 2, '#dfe6ec', { rz: a }); } g.cyl(0, 0, -6, 4, 4, '#d9563a', { rx: Math.PI / 2 }); }, (m, t, n) => { m.rz = -t * (n ? 2.8 : 0.5) * (i ? -1 : 1); });
    cabinet(b, 400, 172); cabinet(b, 426, 172, '#8b98a4'); cabinet(b, 452, 172); crate(b, 426, 58, 172, 17); consol(b, 446, 110, 40, '#687686'); crt(b, 446, 42, 120, 'cyan', { w: 25, h: 19, c: '#a4afb8' });
    b.box(212, 25, 92, 74, 4, 40, '#9a6b3e', { bevel: 1.4 }); for (const x of [180, 244]) for (const d of [77, 107]) b.box(x, 0, d, 5, 25, 5, '#74502e'); b.box(192, 29, 90, 20, 5, 15, '#a8452f', { ry: 0.2 }); b.box(193, 34, 90, 19, 4, 14, '#2f6a78', { ry: -0.1 }); b.box(192, 38, 90, 18, 4, 14, '#c79a3f', { ry: 0.3 }); b.box(226, 29, 86, 24, 1.4, 17, '#f5eed8', { ry: -0.2 }); b.cyl(238, 29, 104, 5, 2, '#3f5f4c'); b.cyl(238, 31, 104, 1.2, 16, '#d8b04c', { seg: 6 }); b.lathe(238, 44, 104, [[9, 0], [6, 7], [0, 7]], '#2f7a58', { em: 0.5 }); b.lamp(238, 40, 96, '#ffdf9a', 0.35, { glow: 24 });
    crate(b, 146, 0, 122, 19, '#c0935a', 0.4); P.papers = true;
  },
  rest(b, r, P) {
    shell(b, r, { wall: '#d99b55', low: '#8f4a2c', trim: '#a8683a', floor: '#ffffff', floorTex: 'checker', tile: 32, alcoves: [[26, 154, 118, '#5a2f1c']], pillars: [410], pipe: '#8f4a2c', spill: '#ffd9a0' });
    for (const x of [58, 122]) pendant(b, x, 92, '#ffcf86', 114, 0.75, '#b8392b'); for (const x of [269, 359]) pendant(b, x, 84, '#ffd493', 104, 1.2, '#2f7a62'); strip(b, 486, 60, '#ffcf96', 0.45, 60);
    b.pic(90, 78, DEEP + 38, 112, 58, 'bottles'); b.box(90, 0, DEEP + 28, 122, 44, 22, '#7a4426'); b.lamp(90, 104, DEEP + 20, '#ffb25c', 0.8, { glow: 60 });
    b.box(90, 0, 104, 124, 31, 26, '#b23a2a', { bevel: 2 }); b.box(90, 31, 102, 136, 5, 38, '#efe2c4', { bevel: 2 }); b.box(90, 12, 90, 118, 3, 3, '#e6c26a'); b.box(90, 22, 90, 118, 3, 3, '#e6c26a'); for (const x of [42, 74, 106, 138]) stool(b, x, 72); b.box(118, 36, 106, 24, 20, 20, '#a9b5b8', { bevel: 2 }); b.cyl(118, 56, 106, 8, 5, '#d9563a'); for (const x of [58, 70]) b.cyl(x, 36, 98, 2.8, 8, '#f4efe0', { seg: 10 }); b.lathe(86, 36, 104, [[9, 0], [10, 2], [2, 4], [2, 8], [11, 10], [0, 11]], '#cfd8da'); b.ball(86, 50, 104, 5, '#e09a4a');
    const j = 180, jd = 158, arch = (w, h) => { const q = [[-w, 0], [w, 0]]; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; q.push([Math.cos(a) * w, h - w + Math.sin(a) * w]); } return q; }; b.at(j, 0, jd, 0, () => { b.prism(arch(23, 84), -12, 14, '#a33a1f', { bevel: 2 }); b.prism(arch(18, 78), -15, -12, '#ffb43c', { bevel: 1, }); b.prism(arch(13, 70).map(([x, y]) => [x, Math.max(y, 30)]), -16.6, -15, '#fff0b8', { bevel: 0.4 }); b.box(0, 6, -16, 27, 20, 3, '#5b2413'); for (let i = 0; i < 4; i++) b.box(0, 9 + i * 4.4, -18, 23, 1.8, 2, '#e6c26a', { bevel: 0.3 }); }); b.lamp(j, 50, 126, '#ff9d3c', 0.7, { glow: 62 });
    part(P, j, 50, jd - 17.5, (g) => { g.cyl(0, 0, 0, 10, 1.4, '#231815', { rx: Math.PI / 2, seg: 24 }); g.box(4, -2, -2, 7, 3, 1, '#d9563a'); g.cyl(0, 0, -1, 3, 1.6, '#ffd04a', { rx: Math.PI / 2 }); }, (m, t) => { m.rz = -t * 3; });
    for (const x of [269, 359]) { table(b, x, 84); chair(b, x - 33, 88, 1, '#c23a2a'); chair(b, x + 33, 88, -1, '#c23a2a'); } b.pic(238, 96, DEEP - 0.6, 40, 48, 'poster1'); b.pic(314, 98, DEEP - 0.6, 44, 46, 'poster3'); b.box(370, 82, DEEP - 3, 40, 26, 5, '#6b3f22', { front: 'poster0' }); plant(b, 218, 160, 1.1); b.box(326, 0, 168, 52, 40, 26, '#9a5a33'); b.box(326, 40, 168, 56, 4, 30, '#b9713f'); crt(b, 326, 44, 166, 'pink', { w: 24, h: 18 });
    for (const x of [448, 520]) for (let k = 0; k < 3; k++) { const y = 5 + k * 34, d = 104; b.box(x, y, d, 66, 4, 44, '#7d8a8e'); b.box(x, y + 4, d, 62, 5.6, 40, '#e8dfc6', { bevel: 2 }); b.box(x + 12, y + 7, d + 4, 38, 4, 34, ['#4b7fa3', '#a3553f', '#5d8a57'][k], { bevel: 1.8 }); b.box(x - 22, y + 9, d + 3, 14, 4, 26, '#fffaf0', { bevel: 1.8 }); if (!k) for (const s of [-1, 1]) for (const z of [84, 125]) b.cyl(x + s * 34, 0, z, 1.9, 106, '#59656a', { seg: 8 }); }
  },
  web(b, r, P) {
    shell(b, r, { wall: '#8379b0', low: '#4b4474', trim: '#8f88b8', floor: '#847f9c', alcoves: [[110, 246, 122, '#2b2650']], pillars: [30, 268, 392], pipe: '#c07a9a', spill: '#b4a8ff' });
    strip(b, 74, 80, '#ddd2ff', 0.9, 50); strip(b, 200, 70, '#ddd2ff', 0.8); strip(b, 352, 90, '#ddd2ff', 1.15);
    b.box(178, 0, 206, 128, 108, 30, '#4f4a7a', { bevel: 2 }); b.box(178, 52, 188, 104, 50, 7, '#2e2a52', { bevel: 2 }); b.screen(152, 77, 183.6, 44, 40, LIVE.wave); b.pic(206, 77, 183.6, 44, 40, 'dial'); b.lamp(152, 74, 160, '#a88cff', 0.8, { glow: 70 }); consol(b, 178, 146, 112, '#6a65a0', 40); for (let i = 0; i < 6; i++) b.cyl(134 + i * 18, 24, 124, 4, 3, i % 2 ? '#ff9a4a' : '#e9e4ff', { rx: Math.PI / 2 }); b.cyl(178, 42, 132, 5, 3, '#33304f'); b.pipe([[178, 44, 132], [178, 60, 132], [172, 64, 128]], 1.2, '#cfcbe6', { joints: false }); b.ball(171, 65, 127, 4.4, '#d9dbe6');
    b.lathe(66, 0, 144, [[24, 0], [24, 5], [10, 12], [6, 60], [0, 60]], '#777da0'); part(P, 66, 74, 142, (g) => { const D = []; for (let i = 0; i <= 8; i++) D.push([(i / 8) * 34, (i / 8) ** 2 * 13]); g.lathe(0, 0, 0, D, '#dfe3f0', { rx: 0.9, seg: 26 }); g.lathe(0, 0, 0, D.map(([a, c]) => [a, c - 1.6]).reverse(), '#9aa0bd', { rx: 0.9, seg: 26 }); g.at(0, 0, 0, 0, () => { g.cyl(0, 0, 0, 1.3, 27, '#6a6f8f', { rx: 0.9, seg: 6 }); g.ball(0, 16.8, -21, 4, '#ff5c3c', { em: 1.4 }); }); }, (m, t, n) => { m.ry = Math.sin(t * (n ? 0.8 : 0.25)) * 0.8; });
    chair(b, 326, 86, 1, '#5a549a'); desk(b, 370, 88, 60, '#6f5f8f'); crt(b, 374, 30, 96, 'pink', { w: 34, h: 25, ry: 0.28 }); kit(b, 356, 30, 80, 0.9); rack(b, 418, 166, 104, 0); rack(b, 455, 166, 104, 1); b.pic(330, 96, DEEP - 0.6, 46, 42, 'poster1'); shelf(b, 300, 176, 44, 52, 1); b.pipe([[270, 134, 178], [470, 134, 178]], 3.6, '#c07a9a'); b.pipe([[70, 60, 150], [70, 128, 178], [20, 128, 178]], 2.2, '#2e2a52'); cabinet(b, 24, 172, '#7c76a8');
  },
  test(b, r, P) {
    shell(b, r, { wall: '#8aa392', low: '#d5d9cc', lowTex: 'tiles', trim: '#728a7b', floor: '#8c9a92', alcoves: [[238, 372, 126, '#1c3a2b']], pillars: [214, 396], pipe: '#c45f3a' });
    strip(b, 104, 90, '#e2ffe8', 1.1); strip(b, 304, 50, '#e2ffe8', 0.5); strip(b, 466, 90, '#e2ffe8', 1.1); for (const [a, c] of [[30, 200], [410, 532]]) for (let x = a; x < c; x += 42) b.pic(x + 21, 52, DEEP - 3, 42, 9, 'hazard');
    b.box(304, 0, 142, 112, 12, 86, '#5d7567', { bevel: 2 }); for (let i = 0; i < 4; i++) b.pic(262.5 + i * 27.6, 6, 98.4, 27, 9, 'hazard'); for (const s of [-1, 1]) for (const d of [106, 178]) b.box(304 + s * 51, 12, d, 6, 104, 6, '#c9d6cc'); b.box(304, 114, 142, 114, 10, 84, '#5d7567', { bevel: 2 }); b.lathe(304, 12, 142, [[26, 0], [26, 4], [18, 8], [0, 8]], '#9fb5a5', { seg: 22 }); b.lamp(304, 64, 108, '#4dff8a', 0.95, { glow: 86 }); b.lamp(304, 64, 184, '#4dff8a', 0.6);
    part(P, 304, 64, 142, (g) => { g.geo((() => { const q = new THREE.IcosahedronGeometry(21, 0); return q; })(), '#39d873', 0.3); for (const a of [0, 1]) { const q = new THREE.TorusGeometry(31, 1.5, 6, 40); q.rotateX(a ? 1.57 : 0.4); g.geo(q, '#a6ffc4', 0.5); } }, (m, t, n) => { m.ry = t * (n ? 1.3 : 0.35); m.rz = t * 0.3; m.y = Math.sin(t * 1.4) * 3; }, 0.3);
    P.scan = { x: 304, y: 14, d: 142, w: 94, dep: 66, h: 98 };
    desk(b, 118, 92, 74, '#7c8f84'); crt(b, 112, 30, 100, 'green', { w: 32, h: 24, ry: 0.28 }); kit(b, 98, 30, 82, 0.8); b.box(142, 30, 96, 16, 11, 14, '#d0563a'); cabinet(b, 28, 172, '#9fb3a5'); cabinet(b, 54, 172, '#9fb3a5'); b.pic(122, 94, DEEP - 0.6, 46, 50, 'check'); b.pic(176, 96, DEEP - 0.6, 36, 40, 'poster2'); b.pic(72, 96, DEEP - 0.6, 32, 38, 'dial');
    desk(b, 478, 92, 74, '#7c8f84'); crt(b, 474, 30, 100, 'green', { w: 32, h: 24, ry: 0.28 }); b.cyl(504, 30, 92, 5, 14, '#6fd0e0', { seg: 12, em: 0.25 }); b.cyl(494, 30, 84, 3.4, 10, '#ff8a5a', { seg: 12, em: 0.25 }); rack(b, 424, 166, 100, 1); shelf(b, 510, 174, 60, 60, 0); b.pic(486, 98, DEEP - 0.6, 48, 36, 'poster0'); b.pipe([[8, 130, 176], [206, 130, 176], [206, 146, 176]], 4.4, '#c45f3a'); b.pipe([[404, 130, 176], [552, 130, 176]], 4.4, '#728a7b');
  },
  run(b, r, P) {
    shell(b, r, { wall: '#4a7d90', low: '#28495a', trim: '#5f8a9a', floor: '#7e959e', floorTex: 'grate', tile: 38, alcoves: [[140, 352, 130, '#0f2c38']], pillars: [120, 372], pipe: '#d08a34', spill: '#8fe6ff' });
    strip(b, 60, 90, '#aef2ff', 0.75, 50); strip(b, 430, 90, '#aef2ff', 0.75, 50); const x = 246, d = 136;
    b.lathe(x, 0, d, [[72, 0], [72, 7], [62, 10], [56, 20], [42, 24], [42, 29], [0, 29]], '#6f8791', { seg: 32 }); b.lathe(x, 112, d, [[0, 0], [40, 0], [44, 5], [44, 14], [60, 26], [60, 38], [0, 38]], '#6f8791', { seg: 32 }); b.ring(x, 29, d, 38, 3, '#e0a63a', { rx: Math.PI / 2 }); b.ring(x, 112, d, 38, 3, '#e0a63a', { rx: Math.PI / 2 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.box(x + Math.cos(a) * 64, 9, d + Math.sin(a) * 64, 7, 5, 5, i % 2 ? '#ff9d3a' : '#5ff0ff', { em: 1.2, ry: -a }); }
    b.cyl(x, 29, d, 9, 84, '#eaffff', { em: 1.7, seg: 18 }); P.core = { x, y: 29, d, r: 29, h: 84 }; b.lamp(x, 70, d - 40, '#86e4ff', 1.9, { glow: 110 }); b.lamp(x - 44, 70, d, '#86e4ff', 0.9); b.lamp(x + 44, 70, d, '#86e4ff', 0.9);
    for (let i = 0; i < 4; i++) part(P, x, 42 + i * 19, d, (g) => { const q = new THREE.TorusGeometry(24, 2.1, 8, 36); q.rotateX(Math.PI / 2); g.geo(q, '#a8f6ff', 1.3); }, (m, t, n) => { m.y = ((t * (n ? 30 : 8) + i * 19) % 76) - i * 19 - 6; m.scale = 0.92 + Math.sin(t * 4 + i) * 0.05; });
    for (const s of [-1, 1]) { for (const o of [150, 188]) { const cx = x + s * o, cd = o === 150 ? 168 : 150; b.cyl(cx, 0, cd, 15, 9, '#59727d', { seg: 18 }); b.cyl(cx, 9, cd, 6, 76, '#8fa5ae', { seg: 12 }); for (let i = 0; i < 7; i++) b.cyl(cx, 14 + i * 9.6, cd, 13, 6, i % 2 ? '#e08a3a' : '#b7622a', { seg: 20 }); b.ball(cx, 92, cd, 8, '#e4eef2'); } b.pipe([[x + s * 56, 20, 150], [x + s * 96, 20, 150], [x + s * 96, 146, 176]], 5.4, '#d08a34'); b.pipe([[x + s * 40, 124, 150], [x + s * 112, 124, 172], [x + s * 112, 146, 172]], 3.8, '#a85a3a'); }
    P.arcs = [[96, 92, 168, 58, 92, 150], [396, 92, 168, 434, 92, 150]];
    consol(b, 84, 98, 44, '#4f7685'); crt(b, 84, 42, 108, 'cyan', { w: 26, h: 20, c: '#7fa0ac' }); consol(b, 410, 98, 44, '#4f7685'); crt(b, 410, 42, 108, 'amber', { w: 26, h: 20, c: '#7fa0ac' }); drum(b, 24, 150, 11, 42, '#d0a03a'); drum(b, 458, 160, 11, 42, '#d0a03a'); b.pic(56, 112, DEEP - 0.6, 60, 14, 'hazard'); b.pic(436, 112, DEEP - 0.6, 60, 14, 'hazard');
  },
};

export function buildRoom(r) { const b = new Builder(), parts = []; BUILD[r.id](b, r, parts); return { b, parts }; }

export function buildShaft(total, pitch) {   // one tall orange well
  const b = new Builder(), w = SHAFT.w, D = 96; b.wallTint = [0.5, 0.18, 0.05];
  for (const f of [0, 1, 2, 3, 4, 5]) {   // one spare below, so no gap shows
    const y = -f * pitch; b.at(0, y, 0, 0, () => {
      const c = new THREE.Color('#c9602a').toArray(), k = new THREE.Color('#8f3f1c').toArray(), t = pitch;
      b.quad([10, 0, -D], [w - 10, 0, -D], [w - 10, t, -D], [10, t, -D], c, 0); b.quad([10, 0, 0], [10, 0, -D], [10, t, -D], [10, t, 0], k, 0); b.quad([w - 10, 0, -D], [w - 10, 0, 0], [w - 10, t, 0], [w - 10, t, -D], k, 0);
      for (let i = 0; i < 5; i++) b.box(w / 2, 14 + i * 30, D - 2, w - 24, 4, 5, '#a34a20'); for (const x of [22, w - 22]) b.box(x, 0, D - 6, 7, t, 9, '#6e7679'); for (const x of [14, w - 14]) b.box(x, 0, 10, 8, t, 10, '#74491f');
      b.box(w / 2, 122, D - 8, 34, 17, 8, '#2a1a12', { bevel: 2 }); b.pic(w / 2, 130.5, D - 12.6, 26, 9, 'white', { tint: '#ff9a3c', em: 1.6 }); b.lamp(w / 2, 118, 60, '#ff9a4a', 0.75); b.lamp(w / 2, 30, 20, '#ffb070', 0.4); b.box(w / 2, -5, D / 2, w - 20, 5, 0.1, '#333');
    });
  }
  b.slab(10, w - 10, 0, D, pitch - 3, '#8f3f1c', null, true);
  return b;
}
export function buildCabin() {
  const b = new Builder(), w = 56, h = 104, D = 60, c = new THREE.Color('#e8c894').toArray(), t = '#b9c1c2'; b.quad([-w / 2, 0, -D], [w / 2, 0, -D], [w / 2, h, -D], [-w / 2, h, -D], c, 0.42); b.slab(-w / 2, w / 2, 0, D, 0.5, '#8d8a80', 'grate'); b.slab(-w / 2, w / 2, 0, D, h, '#cfc5a8', null, true);
  for (const s of [-1, 1]) { b.box((s * w) / 2, 0, D / 2, 4, h, D, t); b.box((s * w) / 2, 0, 2, 7, h, 6, t, { bevel: 2 }); } b.box(0, h, D / 2, w + 10, 7, D, t, { bevel: 2 }); b.box(0, -6, D / 2, w + 10, 6, D, t, { bevel: 2 }); b.box(0, 34, D - 2, w - 6, 3, 3, '#9a6b3e'); b.box(0, h - 5, D / 2, 26, 3, 14, '#fff3d0', { em: 1.7 }); for (const s of [-10, 10]) b.cyl(s, h + 7, D / 2, 0.9, 60, '#26292a', { seg: 6 }); return b;
}
