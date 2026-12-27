// The phone layout: every room as a full-width strip, one below the other. Pure sums, no drawing.
import { ROOMS, H, PITCH } from './rooms.js';

const GAP = 5, EDGE = 5;
// What each strip shows of the vault: the entrance with the land outside, the small office with some rock beside it.
const LOOK = { gate: { x: 30, w: 535, y: -64, h: H + 69, sky: true }, office: { x: 646, w: 372, y: -4, h: H + 9, sky: true } };

export function column(vw) {
  let top = 0;
  const bands = ROOMS.map((r) => { const q = LOOK[r.id] || { x: r.x - EDGE, w: r.w + EDGE * 2, y: r.y - 2, h: H + 5, sky: false }, k = vw / q.w, b = { id: r.id, room: r, ...q, k, top, h: q.h * k }; top += b.h + GAP; return b; });
  return { bands, h: top - GAP };
}
// Which strip someone is in. Nobody is, while in the lift.
export function bandOf({ bands }, p) {
  if (p.lift) return null;
  const f = Math.max(0, Math.min(4, Math.round((p.y - H) / PITCH)));
  return bands.find(({ room: r }) => r.floor === f && p.x >= r.x && p.x <= r.x + r.w) || null;
}
// The vault camera that puts a strip where it belongs while the page is at cam (page pixels, z = zoom).
export const viewOf = (b, cam) => ({ x: b.x + cam.x / b.k, y: b.y + (cam.y - b.top) / b.k, z: b.k * cam.z });
