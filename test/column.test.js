import test from 'node:test';
import assert from 'node:assert/strict';
import { column, bandOf, viewOf } from '../public/js/column.js';
import { ROOMS, H } from '../public/js/rooms.js';

test('phone strips are full width, in order and never overlap', () => {
  for (const vw of [320, 360, 412, 720]) {
    const { bands, h } = column(vw);
    assert.equal(bands.length, ROOMS.length);
    bands.forEach((b, i) => { assert.ok(Math.abs(b.w * b.k - vw) < 1e-6); if (i) assert.ok(b.top >= bands[i - 1].top + bands[i - 1].h); assert.ok(b.x <= b.room.x && b.x + b.w >= b.room.x + b.room.w); });
    assert.ok(Math.abs(bands.at(-1).top + bands.at(-1).h - h) < 1e-6);
  }
});

test('a strip lands where the page puts it, also zoomed in', () => {
  const { bands } = column(360);
  for (const cam of [{ x: 0, y: -70, z: 1 }, { x: 40, y: 300, z: 2 }]) for (const b of bands) {
    const v = viewOf(b, cam);
    assert.ok(Math.abs((b.y - v.y) * v.z - (b.top - cam.y) * cam.z) < 1e-6);
    assert.ok(Math.abs((b.x - v.x) * v.z - (0 - cam.x) * cam.z) < 1e-6);
  }
});

test('every place to stand belongs to its own strip, the lift to none', () => {
  const c = column(360);
  for (const r of ROOMS) for (const s of [...r.spots, ...(r.beds || [])]) assert.equal(bandOf(c, { x: r.x + s.x, y: r.y + H - s.up })?.id, r.id);
  assert.equal(bandOf(c, { x: 605, y: H, lift: true }), null);
});
