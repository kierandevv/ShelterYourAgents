// Furniture and machines shared by the rooms. Most come in several shapes, so two rooms rarely show the same one.
import * as THREE from '../vendor/three/three.module.js';
import { lin } from './build.js';
import { LIVE } from './atlas.js';
import { H } from './rooms.js';
import { rng, TAU } from './paint.js';

export const flat = Math.PI / 2;   // rx: flat stands a round solid on its side, facing the viewer
export const mul = (hex, k) => lin(hex).map((v) => Math.min(1, v * k));
export const round = (w, h, r, x = 0, y = 0) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], q) => [0, 1, 2, 3, 4].map((i) => { const a = ((q + i / 4) * Math.PI) / 2; return [x + sx * (w / 2 - r) + Math.cos(a) * r, y + sy * (h / 2 - r) + Math.sin(a) * r]; }));
const STEEL = '#9aa6ab', DARK = '#23292c', GLOW = { green: '#4dff8a', amber: '#ffb440', cyan: '#4fe6ff', pink: '#ff8ad0', wave: '#a98aff', pulse: '#4fe6ff', bars: '#ffb440', map: '#3fe0a4', alert: '#ffb440' };

// ---------- lamps ----------
export const strip = (b, x, d, c, p = 1, wd = 74) => { for (const s of [-1, 1]) b.cyl(x + s * wd * 0.36, H - 6, d, 1.1, 6, DARK); b.prism([[-wd / 2 - 4, 0], [wd / 2 + 4, 0], [wd / 2, 6], [-wd / 2, 6]].map(([a, y]) => [x + a, H - 10 + y]), d - 8, d + 8, '#4a5256', { bevel: 1 }); b.box(x, H - 12, d, wd, 3, 11, c, { em: 1.5, bevel: 1 }); for (const s of [-1, 1]) b.box(x + s * (wd / 2 + 1.5), H - 12.6, d, 4, 4, 13, '#aab4b6', { bevel: 1 }); b.lamp(x - wd * 0.24, H - 16, d, c, p * 0.62, { down: true }); b.lamp(x + wd * 0.24, H - 16, d, c, p * 0.62, { down: true, glow: 60 }); b.beam(x, H - 12, d, wd * 0.46, wd * 0.98, H - 14, c, 0.075); };
export const pendant = (b, x, d, c, y = 104, p = 1, shade = '#2e5a4c') => { b.cyl(x, y + 14, d, 0.9, H - y - 14, '#1c1c1c'); b.cyl(x, H - 3, d, 5, 3, '#33383a'); b.lathe(x, y, d, [[17.6, -0.6], [18, 0.4], [17, 2], [12.5, 5.5], [8, 10], [5.4, 13], [4, 14.4], [3.4, 18], [0, 18.6]], shade, { seg: 26 }); b.ring(x, y, d, 17.2, 0.8, '#e9d9a8', { rx: flat }); b.ball(x, y + 1, d, 5, c, { em: 1.8 }); b.lamp(x, y - 5, d, c, p, { down: true, glow: 46 }); b.beam(x, y, d, 15, 60, y + 2, c, 0.1); };

// ---------- small things ----------
export const dial = (b, x, y, d, r, tex = 'gauge0', o = {}) => { b.cyl(x, y, d, r * 1.14, 3, o.c || '#7d888c', { rx: flat }); b.disk(x, y, d - 3.2, r, tex, { em: o.em || 0.12 }); b.ring(x, y, d - 3, r, r * 0.13, mul(o.c || '#7d888c', 1.3)); };
export const wheel = (b, x, y, d, r, c = '#c43d24') => { b.cyl(x, y, d, 1.8, 6, STEEL, { rx: flat }); b.ring(x, y, d - 6, r, r * 0.17, c); for (let i = 0; i < 4; i++) b.box(x + Math.cos(i * 0.785) * 0, y - r * 0.09, d - 6, r * 2, r * 0.18, r * 0.18, c, { rz: i * 0.785, bevel: 0.2 }); b.ball(x, y, d - 6.6, r * 0.28, c); };
export const led = (b, x, y, d, c, r = 1.3) => b.ball(x, y, d, r, c, { em: 1.5 });
export const vent = (b, x, y, d, w = 34, h = 18, c = '#69757a') => { b.rbox(x, y, d, w, h, 5, c, { r: 2, bevel: 1 }); const n = Math.floor((h - 4) / 3.6); for (let i = 0; i < n; i++) b.box(x, y + 2.6 + i * 3.6, d - 2.8, w - 6, 1.8, 2, DARK, { bevel: 0.3 }); };
export const horn = (b, x, y, d, c = '#c9b06a') => { b.box(x, y - 3, d, 6, 6, 5, '#4b5558'); b.lathe(x, y, d - 2, [[2, 0], [2.4, 4], [4, 8], [8, 11.5], [9, 12.4], [8.4, 12.6], [3, 8], [0, 7]], c, { rx: flat + 0.25, seg: 20 }); };
export const extinguisher = (b, x, y, d) => { b.cyl(x, y, d, 3.6, 17, '#cf3a24'); b.cyl(x, y + 17, d, 1.4, 3, DARK); b.box(x + 1.5, y + 19, d, 7, 1.6, 2, DARK); b.box(x, y + 7, d - 3.4, 4.6, 5, 0.8, '#f3ead0', { bevel: 0.2 }); b.cable([x - 1, y + 19, d - 1], [x - 4, y + 5, d - 1], 1, 0.8, DARK); };
export const picture = (b, x, y, d, w, h, tex, c = '#5f3d24') => { b.rbox(x, y - h / 2 - 2.4, d, w + 5, h + 5, 3, c, { r: 1.4, bevel: 1 }); b.pic(x, y, d - 1.8, w, h, tex); };
export const poster = (b, x, y, d, w, h, tex, rz = 0) => { b.pic(x + 0.8, y - 1, d + 0.3, w, h, 'white', { tint: '#1b1410', rz }); b.pic(x, y, d - 0.3, w, h, tex, { rz }); for (const s of [-1, 1]) b.ball(x + s * (w / 2 - 2.4), y + h / 2 - 2.4, d - 0.5, 0.8, '#d9d3c0'); };
export const books = (b, x, y, d, n = 3, s = 1) => { const k = ['#a8452f', '#2f6a78', '#c79a3f', '#66793f', '#74507a'], r = rng(x * 3 + d); for (let i = 0; i < n; i++) b.at(x + r() * 2, y + i * 3.4 * s, d, (r() - 0.5) * 0.5, () => { b.box(0, 0, 0, (18 - i) * s, 3.3 * s, 13 * s, k[(i + Math.floor(x)) % 5], { bevel: 0.6 }); b.box(0.5, 0.6 * s, 0.4, (17.4 - i) * s, 2 * s, 13.2 * s, '#f1e8ce', { bevel: 0.2 }); }); };
export const mug = (b, x, y, d, c = '#f4efe0') => { b.cyl(x, y, d, 2.6, 6, c); b.cyl(x, y + 5.4, d, 2, 0.4, '#3a2114'); b.ring(x + 3, y + 3, d, 1.6, 0.6, c); };
export const papers = (b, x, y, d, ry = 0.2) => { b.box(x, y, d, 17, 0.8, 22, '#f4ecd3', { ry, bevel: 0.2 }); b.box(x + 1.5, y + 0.8, d - 1, 16, 0.6, 21, '#e9dfc2', { ry: ry - 0.3, bevel: 0.2 }); };
export const bottle = (b, x, y, d, c, s = 1) => b.lathe(x, y, d, [[0, 0], [2.6 * s, 0], [2.8 * s, 1], [2.8 * s, 7 * s], [1.1 * s, 10 * s], [1.1 * s, 13 * s], [1.5 * s, 13.6 * s], [0, 14 * s]], c, { seg: 12 });
export const flask = (b, x, y, d, c, s = 1) => { b.lathe(x, y, d, [[0, 0], [5 * s, 0], [5.4 * s, 1], [1.8 * s, 9 * s], [1.8 * s, 13 * s], [2.4 * s, 13.6 * s], [0, 13.6 * s]], c, { em: 0.32, seg: 16 }); };
export const plant = (b, x, d, s = 1, pot = '#b4623c') => {
  b.lathe(x, 0, d, [[0, 0], [6 * s, 0], [8.4 * s, 10 * s], [9.6 * s, 10.4 * s], [9.6 * s, 13 * s], [8 * s, 13 * s], [7.6 * s, 11.6 * s], [0, 11.6 * s]], pot); const r = rng(x * 7 + 1);
  for (let i = 0; i < 13; i++) { const a = i * 2.4 + r(), l = (22 + r() * 15) * s, wd = (2.6 + r() * 1.4) * s, bend = 0.5 + r() * 0.75, g = mul(['#4f9440', '#76b24e', '#5fa648'][i % 3], 0.85 + r() * 0.3), P = (t, k) => { const o = Math.sin(t * bend * 1.5) * l * 0.62, y = 11 * s + Math.sin(t * 1.9) * l * 0.94 / Math.max(0.94, bend); const w = Math.sin(Math.min(1, t * 1.02) * 2.75 + 0.36) * wd * k; return [x + Math.cos(a) * o - Math.sin(a) * w, y - Math.abs(k) * 0.9 * s, -d - Math.sin(a) * o - Math.cos(a) * w]; };
    for (let k = 0; k < 4; k++) { const t0 = k / 4, t1 = (k + 1) / 4; b.quad(P(t0, -1), P(t0, 0), P(t1, 0), P(t1, -1), mul(g, 1.12)); b.quad(P(t0, 0), P(t0, 1), P(t1, 1), P(t1, 0), mul(g, 0.78)); } }
};

// ---------- furniture ----------
export const desk = (b, x, d, w = 60, c = '#8a5d38', dep = 46, metal) => {
  const X = x + w / 2 - 11, F = d - dep / 2; b.rbox(x, 26, d, w + 2, 4.4, dep, c, { r: 2, bevel: 2 }); b.box(x, 24, F + 4, w - 4, 3, 2, mul(c, 0.7)); b.box(X, 1.5, d, 18, 24.5, dep - 8, mul(c, 0.86)); b.box(X, 0, d, 15, 2, dep - 12, DARK);
  for (const [y, h] of metal ? [[3, 6], [10, 6], [17, 6]] : [[3, 9], [14, 9]]) { b.rbox(X, y, F + 3.2, 15, h, 2.4, mul(c, 1.08), { r: 1, bevel: 0.8 }); metal ? b.box(X, y + h * 0.56, F + 1.4, 7, 1.4, 1.6, '#cfd8da', { bevel: 0.4 }) : b.ball(X, y + h * 0.5, F + 1.4, 1.5, '#e6bf62'); }
  for (const z of [-1, 1]) metal ? b.cyl(x - w / 2 + 4, 0, d + z * (dep / 2 - 5), 1.6, 26, '#aeb8ba') : b.cyl(x - w / 2 + 4, 0, d + z * (dep / 2 - 5), 1.8, 26, c, { top: 2.6 }); b.box(x - w / 2 + 4, 8, d, 2, 2, dep - 12, mul(c, 0.8));
};
// kind 0: square set, 1: round-shouldered, 2: portable with aerials
export const crt = (b, x, y, d, live, o = {}) => {
  const w = o.w || 28, h = o.h || 22, c = o.c || '#b9b39c', k = o.kind || 0, chin = k === 1 ? 6 : 4, cy = 4 + chin + h / 2;
  b.at(x, y, d, o.ry || 0, () => {
    b.rbox(0, 0, 3, w * 0.62, 3, 13, mul(c, 0.7), { r: 1, bevel: 1 }); b.rbox(0, 4, 10, w - 2, h + 1, 13, mul(c, 0.8), { r: 5, bevel: 3 }); b.rbox(0, 2, 1, w + 8, h + chin + 5, 9, c, { r: k === 1 ? [11, 5] : k === 2 ? [5, 5] : [3, 2], bevel: 2.4 });
    b.prism(round(w + 2.6, h + 2.6, 4, 0, cy), -5.6, -3, '#1b2022', { holes: [round(w - 0.6, h - 0.6, 3.4, 0, cy)], bevel: 0.6 }); b.screen(0, cy, -4.4, w, h, LIVE[live]);
    for (const s of [0, 1]) b.cyl(w / 2 - 2 - s * 5, 2 + chin * 0.62, -3.4, 1.5, 1.8, DARK, { rx: flat }); led(b, -w / 2 + 2, 2 + chin * 0.62, -3.8, GLOW[live], 1); b.box(-w * 0.12, 1.6 + chin * 0.4, -3.6, w * 0.3, 1.4, 0.8, mul(c, 0.55), { bevel: 0.2 });
    if (k === 2) { for (const s of [-1, 1]) { b.cyl(s * 2, h + chin + 6, 3, 0.5, 15, '#dfe5e6', { rz: -s * 0.5, seg: 6 }); b.ball(s * 9.2, h + chin + 19.2, 3, 1.1, '#dfe5e6'); } b.cyl(0, h + chin + 5, 3, 4, 3, DARK); }
    if (k === 0) for (let i = 0; i < 3; i++) b.box(-w / 4 + i * (w / 4), h + chin + 6.8, 2, w / 6, 0.8, 5, DARK, { bevel: 0.2 });
  });
  b.lamp(x, y + h / 2, d - 12, GLOW[live], 0.16);
};
export const kit = (b, x, y, d, ry = 0) => b.at(x, y, d, ry, () => { b.rbox(0, 0, 0, 23, 2.6, 10, '#cfc9b2', { r: 1, bevel: 0.8 }); b.slab(-10, 10, -3.6, 3.6, 2.8, '#ffffff', 'keys'); });
export const chair = (b, x, d, s = 1, c = '#9c342b') => { b.lathe(x, 0, d, [[0, 0], [9, 0], [9.4, 1], [3, 2.6], [1.7, 4], [1.7, 13], [0, 13]], '#8f9a9c'); b.rbox(x, 12, d, 20, 5, 18, c, { r: 2.4, bevel: 2 }); b.at(x - s * 10, 18, d, 0, () => { b.rbox(0, 0, 0, 4.6, 22, 17, c, { r: 2.2, bevel: 2, rz: s * 0.1 }); b.box(-s * 2.2, -7, 0, 1.8, 14, 4, '#c3cbcd', { rz: s * 0.1 }); }); };
export const stool = (b, x, d, c = '#b8392b') => { b.lathe(x, 0, d, [[0, 0], [7, 0], [7.4, 1], [2.4, 2.6], [1.5, 4], [1.5, 16], [0, 16]], '#c3cbcd'); b.ring(x, 6.5, d, 4.6, 0.7, '#c3cbcd', { rx: flat }); b.lathe(x, 15.6, d, [[0, 0], [7.6, 0], [8.2, 1], [8.2, 2.2], [7.4, 4.4], [4, 5.4], [0, 5.6]], c); b.ring(x, 17, d, 8.1, 0.7, '#e3e9ea', { rx: flat }); };
export const table = (b, x, d, r = 21) => { b.lathe(x, 0, d, [[0, 0], [10, 0], [10.6, 1], [4, 3], [2.2, 6], [2.2, 23], [6, 26], [0, 26]], '#aeb8ba'); b.lathe(x, 26, d, [[0, 0], [r - 1, 0], [r, 0.8], [r, 3], [r - 0.8, 3.6], [0, 3.6]], '#efe3c6'); b.ring(x, 28, d, r, 0.8, '#d8dfe0', { rx: flat, seg: 34 }); mug(b, x - 7, 29.6, d - 6); mug(b, x + 8, 29.6, d + 1, '#5fa2ae'); b.lathe(x + 1, 29.6, d - 11, [[0, 0], [3, 0], [5, 1.2], [4.4, 1.4], [0, 0.6]], '#f7f4ea'); b.cyl(x, 29.6, d + 8, 1.5, 6, '#c43d24'); b.cyl(x + 4, 29.6, d + 9, 1.5, 6, '#e8c04a'); };
// kind 0: drawers of units with lights, 1: tape reels, 2: dials and patch leads
export const rack = (b, x, d, h = 96, kind = 0, w = 34, c = '#4d5a62') => {
  const F = d - 17; b.rbox(x, 3, d, w, h - 3, 34, c, { r: [3, 1], bevel: 2 }); b.box(x, 0, d + 1, w - 4, 4, 30, DARK); b.box(x, h - 7, F - 0.6, w - 8, 3, 1.4, mul(c, 1.5), { bevel: 0.4 });
  if (kind === 0) { b.box(x, 7, F - 0.2, w - 6, h - 17, 1.6, DARK, { bevel: 0.4 }); b.pic(x, h / 2 - 1.5, F - 1.2, w - 7, h - 19, `rack${Math.floor(x) % 2}`); for (let i = 0; i < 5; i++) b.pic(x + w / 2 - 6.6, 14 + i * ((h - 28) / 5), F - 1.5, 3, 2, 'white', { tint: i % 3 ? '#6dff8e' : '#ffb63a', em: 1.7 }); for (const s of [-1, 1]) b.cyl(x + s * (w / 2 - 1.6), 14, F - 1.4, 0.8, h - 32, STEEL); }
  if (kind === 1) { b.rbox(x, h - 46, F - 0.6, w - 6, 36, 2, '#1e2528', { r: 3, bevel: 0.8 }); for (const [u, v] of [[-1, 0], [1, 0]]) { const X = x + u * (w * 0.2), Y = h - 27 + v; b.cyl(X, Y, F - 1.4, w * 0.18, 1.6, '#c9d1d4', { rx: flat }); b.cyl(X, Y, F - 2.6, w * 0.12, 0.8, '#4a2c1c', { rx: flat }); for (let i = 0; i < 3; i++) b.box(X, Y - 0.7, F - 3.4, w * 0.33, 1.4, 0.8, '#e6ecee', { rz: (i * Math.PI) / 3 + u, bevel: 0.2 }); b.cyl(X, Y, F - 3.6, 1.4, 1, '#d8563a', { rx: flat }); } b.box(x, h - 44, F - 2, 8, 5, 2, STEEL); for (let i = 0; i < 6; i++) led(b, x - w * 0.3 + i * w * 0.12, h - 52, F - 1.4, ['#6dff8e', '#ffb63a', '#ff6a45'][i % 3], 1); b.box(x, 8, F - 0.4, w - 8, h - 66, 1.4, mul(c, 1.2), { bevel: 0.5 }); for (let i = 0; i < 4; i++) b.box(x, 13 + i * 5, F - 1.4, w - 14, 1.8, 1, DARK, { bevel: 0.2 }); }
  if (kind === 2) { b.pic(x, h - 24, F - 0.4, w - 6, 24, { t: 'deck2', u: [0, 0.68] }); dial(b, x - w * 0.22, h - 46, F, 5, 'gauge0'); dial(b, x + w * 0.22, h - 46, F, 5, 'gauge1'); b.rbox(x, 8, F - 0.4, w - 6, h - 66, 1.8, DARK, { r: 2, bevel: 0.6 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.cyl(x - w * 0.29 + i * w * 0.19, 13 + j * 8, F - 1.2, 1.1, 1, '#d8c27a', { rx: flat, seg: 8 }); b.cable([x - w * 0.29, 29, F - 2], [x + w * 0.09, 13, F - 2], 5, 0.7, '#d8452a'); b.cable([x - w * 0.1, 21, F - 2], [x + w * 0.28, 29, F - 2], 6, 0.7, '#e8c04a'); b.cable([x - w * 0.29, 13, F - 2], [x + w * 0.28, 21, F - 2], 3, 0.7, '#5fb8c9'); }
};
export const shelf = (b, x, d, w = 60, h = 104, rows = ['books0', 'books1', 'books2', 'books0'], c = '#6f4a2c') => {
  const n = rows.length, g = (h - 6) / n; b.box(x, 0, d + 11, w, h, 3, mul(c, 0.45)); for (const s of [-1, 1]) b.box(x + s * (w / 2 - 1.8), 0, d, 4, h, 25, c); b.box(x, h - 3, d - 0.5, w + 5, 4.4, 29, mul(c, 1.15), { bevel: 1.6 }); b.box(x, 0, d - 0.5, w + 2, 5, 27, mul(c, 0.85));
  rows.forEach((t, i) => { const y = 4 + i * g; b.box(x, y - 1, d, w - 4, 3, 25, c); if (!t) return; const f = i % 2 === 1; b.box(x, y + 2, d + 4.4, w - 8, g - 7, 11, '#2c1c10', { bevel: 0 }); b.pic(x, y + 2 + (g - 5) / 2, d - 2 - (i % 3) * 0.9, w - 8, g - 5, { t, u: f ? [1, 0] : [0, 1] }); });
};
export const cabinet = (b, x, d, c = '#7d8a80', h = 58, n = 3) => { const F = d - 14, g = (h - 5) / n; b.rbox(x, 1.5, d, 26, h - 1.5, 28, c, { r: 2, bevel: 1.4 }); b.box(x, 0, d + 1, 22, 2, 24, DARK); for (let i = 0; i < n; i++) { const y = 3.4 + i * g; b.rbox(x, y, F - 0.4, 21.6, g - 1.8, 2, mul(c, 1.1), { r: 1.2, bevel: 0.8 }); b.box(x, y + g * 0.52, F - 1.8, 8, 4.4, 0.9, '#cfd2c4', { bevel: 0.3 }); b.box(x, y + g * 0.56, F - 2.2, 6, 2.6, 0.6, '#f3ead0', { bevel: 0 }); b.box(x, y + g * 0.24, F - 2.4, 8.4, 1.6, 1.8, '#d9dfdd', { bevel: 0.5 }); } };
export const crate = (b, x, y, d, s = 22, c = '#b07f42', ry = 0.2) => b.at(x, y, d, ry, () => { b.box(0, 0, 0, s - 1, s - 1, s - 1, mul(c, 0.72), { bevel: 0 }); for (let i = 0; i < 4; i++) b.box(0, (i * s) / 4 + 0.3, -s / 2 + 0.4, s - 2, s / 4 - 0.8, 1.2, mul(c, 0.9 + (i % 2) * 0.16), { bevel: 0.4 }); for (const k of [-1, 1]) { b.box(k * (s / 2 - 1.8), 0, -s / 2, 3.8, s, 2.4, c); b.box(0, k > 0 ? s - 3.8 : 0, -s / 2 - 0.4, s, 3.8, 2.4, c); } b.box(0, s - 1.6, 0, s, 1.8, s, mul(c, 1.08)); for (const u of [-1, 1]) for (const v of [2, s - 2]) b.ball(u * (s / 2 - 1.8), v, -s / 2 - 1.6, 0.7, '#e5dfd0'); });
export const drum = (b, x, d, r = 11, h = 40, c = '#a4522f', label) => { b.lathe(x, 0, d, [[0, 0], [r - 0.6, 0], [r + 0.4, 1], [r, 2.4], [r, h * 0.31], [r + 1, h * 0.33], [r, h * 0.36], [r, h * 0.64], [r + 1, h * 0.67], [r, h * 0.7], [r, h - 2.4], [r + 0.5, h - 1], [r - 0.4, h], [r - 1.4, h - 1], [0, h - 1]], c, { seg: 26 }); b.cyl(x + r * 0.4, h - 1, d - r * 0.3, 1.6, 1.4, '#cfd8da'); if (label) { const n = 5; for (let i = 0; i < n; i++) { const a = -0.55 + (i / n) * 1.1, a1 = a + 1.1 / n, P = (t, y) => [x + Math.sin(t) * (r + 0.25), y, -d + Math.cos(t) * (r + 0.25)]; b.quad(P(a, h * 0.38), P(a1, h * 0.38), P(a1, h * 0.62), P(a, h * 0.62), [1, 1, 1], 0, { t: label, u: [i / n, (i + 1) / n] }); } } };
export const tank = (b, x, d, r, h, c, o = {}) => { b.lathe(x, 3, d, [[0, 0], [r * 0.7, 0.6], [r, r * 0.5], [r, h - r * 0.6], [r * 0.72, h - r * 0.16], [0, h]], c, { seg: 26 }); for (const y of [0.3, 0.7]) b.ring(x, 3 + h * y, d, r + 0.2, 0.9, mul(c, 1.35), { rx: flat }); for (const a of [0.8, 2.34, -0.8, -2.34]) b.cyl(x + Math.cos(a) * r * 0.75, 0, d - Math.sin(a) * r * 0.75, 1.3, 8, '#59666b'); b.cyl(x, h + 2, d, 2.4, 4, STEEL); if (o.dial) dial(b, x, 3 + h * 0.5, d - r + 1, 4.4, o.dial); };

// ---------- consoles ----------
// The classic sloping desk. deck: which set of controls it carries.
export const consol = (b, x, d, w = 50, c = '#5f7a76', dep = 34, deck = 'deck0') => {
  const cut = (g, w1, hex, at) => { const s = new THREE.Shape(g.map(([z, y]) => new THREE.Vector2(z, y))), e = new THREE.ExtrudeGeometry(s, { depth: w1, bevelSize: 1.1, bevelThickness: 1.1, bevelSegments: 2 }); e.rotateY(flat); e.translate(at - w1 / 2, 0, -d); const base = lin(hex); b.geo(e, (px, y) => mul(base, 0.78 + 0.3 * Math.min(1, y / 40))); }, z = -dep / 2;   // front faces the viewer
  cut([[dep / 2 - 3, 3], [z + 3, 3], [z + 1.5, 26], [-dep * 0.3, 29.6], [dep * 0.12, 41.4], [dep / 2 - 3, 41.4]], w - 7, c, x);
  for (const s of [-1, 1]) cut([[dep / 2, 0], [z + 2, 0], [z + 1, 5], [z - 0.4, 28], [-dep * 0.3, 32.4], [dep * 0.12, 44], [dep / 2, 44]], 1.6, mul(c, 1.18), x + s * (w / 2 - 1.8));
  const y0 = 29.6, y1 = 41.4, z0 = d - dep * 0.3, z1 = d + dep * 0.12, X = w / 2 - 5; b.quad([x - X, y0 + 1.6, -z0 + 0.5], [x + X, y0 + 1.6, -z0 + 0.5], [x + X, y1 + 1.5, -z1 + 0.5], [x - X, y1 + 1.5, -z1 + 0.5], [1, 1, 1], 0.1, w < 62 ? { t: deck, u: [0, 0.62] } : deck);
  b.box(x, 27.4, d + z + 1, w - 9, 1.6, 2, '#d3dadb', { bevel: 0.5 }); b.box(x, 0, d + 2, w - 8, 4, dep - 8, DARK); b.pic(x, 15, d + z - 0.3, w - 12, 17, { t: 'kick', u: w < 62 ? [0.52, 1] : [0, 1] }, { tint: mul(c, 1.25), rx: 0.03 }); for (let i = 0; i < 3; i++) led(b, x - w * 0.3 + i * 4, 25, d + z - 0.6, ['#ffc24a', '#6dff8e', '#ff6a45'][i], 1.2);
};
// A console with its screen. kind 0: desk with a set on top, 1: round pedestal, 2: tall hooded panel, 3: two small sets
export const term = (b, x, d, w, c, live, o = {}) => {
  const k = o.kind || 0, sc = o.sc || mul(c, 1.35);
  if (k === 0 || k === 3) { consol(b, x, d, w, c, 34, o.deck || (k ? 'deck1' : 'deck0')); if (k === 3) for (const s of [-1, 1]) crt(b, x + s * w * 0.24, 42, d + 9, s < 0 ? live : o.live2 || 'bars', { w: w * 0.36, h: 14, c: sc, ry: s * 0.12 }); else crt(b, x, 42, d + 10, live, { w: o.w || 27, h: o.h || 20, c: sc, kind: o.set || 0 }); }
  if (k === 1) {
    b.lathe(x, 0, d + 4, [[0, 0], [w * 0.36, 0], [w * 0.36, 3], [w * 0.26, 6], [w * 0.22, 14], [w * 0.24, 26], [w * 0.4, 32], [0, 32]], c); dial(b, x, 17, d + 4 - w * 0.22, 4.6, o.dial || 'gauge0'); b.turn(x, 31, d - 1, { rx: 0.36 }, () => { b.rbox(0, 0, 0, w, 6, 27, c, { r: 3, bevel: 3 }); b.quad([-w / 2 + 3, 6.2, 11], [w / 2 - 3, 6.2, 11], [w / 2 - 3, 6.2, -9], [-w / 2 + 3, 6.2, -9], [1, 1, 1], 0.1, { t: o.deck || 'deck1', u: [0, 0.75] }); b.box(0, 1.6, -14, w - 8, 1.6, 1.4, '#d3dadb', { bevel: 0.4 }); }); crt(b, x, 38, d + 12, live, { w: o.w || 25, h: o.h || 19, c: sc, kind: 1 });
  }
  if (k === 2) {
    consol(b, x, d, w, c, 34, o.deck || 'deck2'); b.rbox(x, 41, d + 11, w + 1, 38, 13, c, { r: [9, 2], bevel: 2.4 }); const W = w * 0.5, X = x - w * 0.17, cy = 61, F = d + 4.4; b.prism(round(W + 3, 23, 4, X, cy), F - 1.4, F + 1, '#1b2022', { holes: [round(W - 0.6, 19.4, 3, X, cy)], bevel: 0.5 }); b.screen(X, cy, F, W, 20, LIVE[live]); b.lamp(X, cy, d - 8, GLOW[live], 0.16);
    for (const [i, t] of ['gauge0', 'gauge1'].entries()) dial(b, x + w * 0.29, 68 - i * 13, F, 4.6, t); for (let i = 0; i < 4; i++) led(b, x - w * 0.3 + i * 5, 75, F - 0.4, ['#ff6a45', '#ffc24a', '#6dff8e', '#6fd8ff'][i], 1.3); b.cyl(x + w * 0.3, 79, d + 12, 1.8, 3, DARK); b.ball(x + w * 0.3, 84, d + 12, 2.8, o.lamp || '#ff9d2e', { em: 1.1 });
  }
};
export const reel = (b, r, c = '#c3ccd4') => { b.cyl(0, 0, 0, r, 1.6, c, { rx: flat, seg: 28 }); b.cyl(0, 0, -1.6, r * 0.74, 2, '#4a2c1c', { rx: flat, seg: 24 }); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; b.prism([[0.16, 0.28], [0.9, 0.36], [0.9, -0.36], [0.16, -0.28]].map(([x, y]) => { const X = x * r, Y = y * r; return [X * Math.cos(a) - Y * Math.sin(a), X * Math.sin(a) + Y * Math.cos(a)]; }), -5, -3.6, c, { bevel: 0.5 }); } b.ring(0, 0, -4.4, r * 0.95, r * 0.06, '#eef2f4', { seg: 30 }); b.cyl(0, 0, -4, r * 0.24, 2.4, '#d9563a', { rx: flat }); };

// ---------- the brain ----------
// One closed surface: two halves pressed together, folds that follow the winding lines of a smooth noise, then the small hindbrain and the stem below.
export function brain(b, hues = ['#8c1f3c', '#f07a86', '#ffb09c']) {
  const r = rng(12), W = Array.from({ length: 9 }, (_, i) => { const a = r() * TAU, e = Math.acos(2 * r() - 1), f = i < 4 ? 3 + r() * 1 : 5 + r() * 2; return [Math.sin(e) * Math.cos(a) * f, Math.cos(e) * f, Math.sin(e) * Math.sin(a) * f, r() * TAU, i < 4 ? 1 : 0.62]; }), noise = (x, y, z) => W.reduce((s, [a, c, e, p, k]) => s + Math.sin(a * x + c * y + e * z + p) * k, 0) / 3.1;
  const [deep, mid, top] = hues.map(lin), blend = (a, c, t) => a.map((v, i) => v + (c[i] - v) * t), clamp = (v) => Math.max(0, Math.min(1, v)), folds = [];
  const wrap = (n, m, at) => { const P = [], I = []; for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const e = (j / m) * Math.PI, a = (i / n) * TAU; P.push(...at(Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a), P.length / 3)); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, c = j * n + ((i + 1) % n); I.push(a, c, a + n, c, c + n, a + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const put = (g, col) => { const idx = g.index.array, q = g.toNonIndexed(); g.dispose(); b.geo(q, (x, y, z, i) => col(idx[i], x, y, z), 0.3); };
  put(wrap(132, 92, (x, y, z, i) => {   // the halves
    const s = x < 0 ? -1 : 1, ax = Math.abs(x), n = noise(ax * 1.02 + s * 0.13, y, z + s * 0.21), f = Math.abs(Math.sin(n * 5.6 + 0.4)) ** 0.6, slit = Math.exp(-((x / 0.085) ** 2)) * clamp((y + 0.55) * 2.4), under = clamp((-y - 0.42) * 2.2), k = f * (1 - under * 0.7); folds[i] = clamp(k * 1.05 - slit * 1.2 + (1 - clamp((ax - 0.02) * 9)) * -0.25);
    const R = 1 - 0.1 * (1 - k) - 0.27 * slit + 0.05 * Math.sin(ax * 2.6) * clamp(y + 0.6), flat_ = y < -0.35 ? -0.35 + (y + 0.35) * 0.5 : y; return [x * 31 * R + s * 0.9 * clamp(ax * 6), flat_ * 26 * R + 2, z * 28 * R];
  }), (i, x, y) => blend(blend(deep, mid, clamp(folds[i] * 1.7)), top, clamp((folds[i] - 0.62) * 1.5) * clamp((y + 16) / 34)));
  put(wrap(48, 26, (x, y, z, i) => { const f = Math.abs(Math.sin(y * 13 + x * x * 2)); folds[i] = f; const R = 0.9 + 0.1 * f ** 0.6 - 0.14 * Math.exp(-((x / 0.1) ** 2)); return [x * 17 * R, y * 9 * R - 14, z * 13 * R + 2]; }), (i) => blend(deep, mid, clamp(folds[i] * 1.2)));
  b.lathe(0, -36, -2, [[0, 0], [3.4, 0.4], [4.2, 3], [4.6, 9], [6.6, 15], [8.4, 20], [6, 24], [0, 25]], mid, { seg: 18, smooth: true, em: 0.3 });
}
