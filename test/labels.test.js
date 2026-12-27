import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, frame, FULL, SHORT, DOT } from '../public/js/labels.js';

const sizes = [{ w: 140, h: 39 }, { w: 90, h: 25 }, { w: 24, h: 22 }], view = { x: 4, y: 4, w: 992, h: 692 }, sign = { x: 300, y: 300, w: 90, h: 20 };
const man = (id, sx, sy, more) => ({ id, sx, sy, r: 10, sizes, ...more });
const face = (i) => ({ id: i.id, walk: i.walk, x: i.sx - 10, y: i.sy, w: 20, h: 22 });
const hits = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const world = (items, more) => ({ signs: [sign], faces: items.map(face), view, ...more });
const clean = (labels, w) => { labels.forEach((l, i) => { for (const o of [...w.signs, ...w.faces, ...labels.slice(i + 1)]) assert.ok(!hits(l, o), `${l.id} touches ${o.id || 'a room name'}`); }); };

test('a bubble sits right above its dweller when nothing is in the way', () => {
  const [l] = layout([man('a', 600, 500)], { signs: [], faces: [], view }).labels; assert.equal(l.mode, FULL); assert.equal(l.x + l.w / 2, 600); assert.ok(l.y + l.h < 500 && l.y + l.h > 490);
});
test('bubbles keep off room names, faces and each other', () => {
  const items = [310, 350, 390, 440, 480].map((x, i) => man(`p${i}`, x, 350 + (i % 2) * 6)), w = world(items), { labels } = layout(items, w); assert.equal(labels.length, 5); clean(labels, w);
});
test('a crowd shortens, but the ones that need you and the selected one stay readable', () => {
  const items = Array.from({ length: 14 }, (_, i) => man(`p${i}`, 310 + i * 24, 350)); items[9].wait = true; items[12].sel = true; const { labels } = layout(items, world(items)), by = (id) => labels.find((l) => l.id === id);
  assert.ok(by('p9').mode <= SHORT); assert.equal(by('p12').mode, FULL); assert.equal(labels.length, 14); assert.ok(labels.some((l) => l.mode === DOT || l.mode === SHORT)); for (const l of labels) assert.ok(!hits(l, sign));
});
test('a walk past a room name is smooth and settles without flipping', () => {
  let mem, prev, turns = 0, dir = 0; for (let f = 0; f < 600; f++) {
    const it = man('a', Math.min(620, 200 + f), 350, { walk: f < 420 }), out = layout([it], world([it]), mem, f / 60, 1 / 60), [l] = out.labels; mem = out.mem; assert.equal(l.mode, FULL); assert.ok(!hits(l.goal, sign));
    if (prev !== undefined) { const step = l.x - it.sx - prev; assert.ok(Math.abs(step) < 45, `jumped ${step}`); if (Math.abs(step) > 0.5 && Math.sign(step) !== dir) { dir = Math.sign(step); turns++; } if (f > 540) assert.ok(Math.abs(step) < 0.01); } prev = l.x - it.sx;
  } assert.ok(turns <= 4, `${turns} turns`);
});
test('someone walking by does not move a bubble that is standing still', () => {
  let mem, at; for (let f = 0; f < 400; f++) { const items = [man('w', 400 + f, 350, { walk: true }), man('s', 600, 350)], out = layout(items, world(items), mem, f / 60, 1 / 60), l = out.labels.find((q) => q.id === 's'); mem = out.mem; at ??= l.x; assert.equal(l.x, at); clean(out.labels.map((q) => ({ ...q, ...q.goal })), { signs: [sign], faces: [] }); }
});
test('a crowd standing still stays put', () => {
  for (const n of [6, 9, 14, 20]) { const items = Array.from({ length: n }, (_, i) => man(`p${i}`, 280 + ((i * 47) % 260), 350 + ((i * 13) % 20))); let mem, at; for (let f = 0; f < 300; f++) { const o = layout(items, world(items), mem, f / 60, 1 / 60), now = JSON.stringify(o.labels.map((l) => [l.id, l.mode, l.goal.x, l.goal.y])); mem = o.mem; if (f) assert.equal(now, at, `${n} people, frame ${f}`); at = now; } }
});
test('hovering opens a bubble without moving the others', () => {
  const items = Array.from({ length: 12 }, (_, i) => man(`p${i}`, 310 + i * 14, 350)), a = layout(items, world(items)), small = a.labels.find((l) => l.mode !== FULL); assert.ok(small);
  const b = layout(items.map((i) => ({ ...i, hover: i.id === small.id })), world(items), a.mem, 0.1, 0.016); assert.equal(b.labels.at(-1).id, small.id); assert.equal(b.labels.at(-1).mode, FULL); assert.ok(b.labels.at(-1).also);
  for (const l of b.labels.slice(0, -1)) { const o = a.labels.find((q) => q.id === l.id); assert.ok(Math.abs(l.x - o.x) < 1e-6 && Math.abs(l.y - o.y) < 1e-6); }
});

const B = { x: -34, y: -26, w: 1198, h: 866, notch: { x: 140, y: 152 } }, pad = (r) => ({ t: 64, r, b: 50, l: 0 }), card = { x: 12, y: 12, w: 262, h: 162 };
test('the fitted vault is clear of the corner card', () => {
  for (const [vw, vh, r] of [[1440, 860, 0], [1440, 860, 392], [1280, 764, 0], [1280, 764, 392], [900, 700, 0], [700, 900, 0], [1920, 1000, 392]]) {
    const c = frame(B, vw, vh, pad(r), card), x = (v) => (v - c.x) * c.z, y = (v) => (v - c.y) * c.z, cx = card.x + card.w, cy = card.y + card.h, at = `${vw}x${vh} panel ${r}`;
    assert.ok(y(B.y) >= cy || x(B.x) >= cx || (x(B.notch.x) >= cx && y(B.notch.y) >= cy), at); assert.ok(y(B.y + B.h) <= vh - 49, at); if (vw > 860) assert.ok(x(B.x) >= -1 && x(B.x + B.w) <= vw - r + 1, at); assert.ok(c.z >= 0.5, at);
  }
});
test('on a phone the whole vault fits between the cards and the buttons', () => {
  for (const [vw, vh, p] of [[360, 780, { l: 4, r: 4, t: 74, b: 62 }], [360, 780, { l: 4, r: 4, t: 74, b: 484 }], [780, 360, { l: 4, r: 429, t: 70, b: 62 }]]) {
    const c = frame(B, vw, vh, p, null, true), x = (v) => (v - c.x) * c.z, y = (v) => (v - c.y) * c.z;
    assert.ok(x(B.x) >= p.l - 1e-6 && x(B.x + B.w) <= vw - p.r + 1e-6 && y(B.y) >= p.t - 1e-6 && y(B.y + B.h) <= vh - p.b + 1e-6, `${vw}x${vh}`);
  }
});
test('seen from far away a bubble is only an icon, also when it was large before', () => {
  const a = man('a', 600, 500), w = { signs: [], faces: [], view }, big = layout([a], w), far = layout([{ ...a, least: DOT }], w, big.mem, 0.1, 0.016); assert.equal(big.labels[0].mode, FULL); assert.equal(far.labels[0].mode, DOT);
});
test('without a card, or without room for it, the vault fits as before', () => {
  const c = frame(B, 1280, 764, pad(0), null); assert.ok(Math.abs(c.z - 650 / 866) < 1e-9); assert.deepEqual(frame(B, 1280, 764, pad(0), { x: 0, y: 0, w: 900, h: 700 }), c);
});
