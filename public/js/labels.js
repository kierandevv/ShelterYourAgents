// Where things go on screen: the speech bubbles, and the vault itself among the cards. Pure sums, no drawing.

export const FULL = 0, SHORT = 1, DOT = 2;
const GAP = 4, TAIL = 6, REACH = 10;                 // space between things, the pointer under a bubble, how far in from a corner it may sit
const KEEP = 26, STEP = 60, WAIT = 0.9, EASE = 13;   // how much better a new place must be, the price of a smaller size, seconds before tidying up, glide speed
const hits = (a, b, g = 0) => a.x < b.x + b.w + g && a.x + a.w + g > b.x && a.y < b.y + b.h + g && a.y + a.h + g > b.y;
const shared = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// What a place costs: least right above the head, more higher up, to the side or sticking out of the room.
function price(it, { x, y, w, h }) {
  const up = it.sy - TAIL - h - y, out = it.home ? Math.max(0, it.home.x - x, x + w - it.home.x - it.home.w) * 0.3 : 0;
  return out + (up > -1 ? up * 0.8 + Math.abs(x + w / 2 - it.sx) * 0.35 : 24 + Math.abs(y - it.sy) * 0.4 + Math.max(0, x - it.sx, it.sx - x - w) * 0.35);
}
// Every place for a w by h bubble around a head that touches nothing `solid`.
function places(it, { w, h }, solid, view, high) {
  const out = [], row = (y, lo, hi, want) => {
    if (y < view.y || y + h > view.y + view.h) return;
    const end = Math.max(view.x, view.x + view.w - w); lo = clamp(lo, view.x, end); hi = clamp(hi, view.x, end); want = clamp(want, lo, hi);
    const near = solid.filter((b) => y < b.y + b.h + GAP && y + h + GAP > b.y);
    for (const way of [-1, 1]) {   // slide along the row, each way, until nothing is touched
      let x = want, b; while (x >= lo && x <= hi && (b = near.find((q) => hits({ x, y, w, h }, q, GAP - 0.01)))) x = way > 0 ? b.x + b.w + GAP : b.x - GAP - w;
      if (x < lo || x > hi) continue; out.push({ x, y, w, h, price: price(it, { x, y, w, h }) }); if (x === want) break;
    }
  }, r = it.r + 7;
  for (let up = 0; up <= high; up += 10) row(it.sy - TAIL - up - h, it.sx - w + REACH, it.sx - REACH, it.sx - w / 2);
  for (const dy of [2, 14, -12]) { row(it.sy + dy, it.sx + r, it.sx + r + 12, it.sx + r); row(it.sy + dy, it.sx - r - w - 12, it.sx - r - w, it.sx - r - w); }
  return out;
}
const cheapest = (list) => list.reduce((a, b) => (!a || b.price < a.price ? b : a), null);
// The same place around the head as last time, or null if that no longer works.
function again(it, m, solid, view) {
  const { w, h } = it.sizes[m.mode], x = it.sx + m.tx - w / 2, y = it.sy + m.ty - h, b = { x, y, w, h, price: 0 }; b.price = price(it, b);
  const held = y + h <= it.sy ? it.sx > x + REACH - 3 && it.sx < x + w - REACH + 3 : Math.max(x - it.sx, it.sx - x - w) < it.r + 24;
  return held && x >= view.x - 0.5 && x + w <= view.x + view.w + 0.5 && y >= view.y - 0.5 && y + h <= view.y + view.h + 0.5 && !solid.some((q) => hits(b, q, GAP - 1)) ? b : null;
}

// items, most important first: { id, sx, sy: top of the head, r: half its width, sizes: [full, short, dot], home: the room it is in, sideways, wait, sel, hover, idle, walk, least: the largest size it may have }
// world: { signs, faces: [{ id, walk, x, y, w, h }], blocks: other cards on the screen, view }
// mem: what the last call returned as `mem`. Bubbles stay where they are around the head until something is in the way or a clearly better place lasts.
export function layout(items, { signs, faces, blocks = [], view }, mem = new Map(), now = 0, dt = 0) {
  const rank = (i) => (i.wait ? 0 : i.sel ? 1 : 2), seat = (i) => { const q = mem.seats?.get(i.id); return q && q.walk === !!i.walk ? q.at : now; };   // first come, first served
  const all = items.map((it) => ({ it, m: mem.get(it.id), seat: seat(it) })).sort((a, b) => rank(a.it) - rank(b.it) || a.seat - b.seat);
  const still = [...signs, ...blocks, ...faces.filter((f) => !f.walk)];
  const force = (it, size, others) => {   // no clean place: still keep off the room names, and cover as little as possible
    const list = places(it, size, signs, view, 120); if (!list.length) list.push({ ...size, x: clamp(it.sx - size.w / 2, view.x, Math.max(view.x, view.x + view.w - size.w)), y: clamp(it.sy - TAIL - size.h, view.y, view.y + view.h - size.h), price: 0 });
    for (const p of list) { for (const o of others) p.price += shared(p, o) * (o.wait ? 0.6 : 0.2); for (const f of faces) p.price += shared(p, f) * (f.id === it.id ? 0.4 : 0.1); for (const b of blocks) p.price += shared(p, b) * 0.2; } return cheapest(list);
  };
  // Places a group from scratch. Nobody should be left out: whoever crowds the one without a place shrinks a step, and all are placed again.
  const plan = (group, solid) => {
    const cap = new Map();
    for (let go = 0; ; go++) {
      const out = new Map(), boxes = []; let retry = false;
      for (const { it } of group) {
        const own = it.walk ? faces.filter((f) => f.id === it.id) : [], must = it.wait || it.sel, taken = [...solid, ...own, ...boxes]; let mode = -1, p = null;
        for (let k = Math.max(cap.get(it.id) || FULL, it.least || FULL); k <= (it.sel ? FULL : it.wait ? SHORT : DOT) && !p; k++) { mode = k; const list = places(it, it.sizes[k], taken, view, must ? 120 : k === DOT ? 90 : 50), m = it.walk && mem.get(it.id); if (m) for (const q of list) if (Math.abs(q.x + q.w / 2 - it.sx - m.tx) < 14 && Math.abs(q.y + q.h - it.sy - m.ty) < 6) q.price -= KEEP; p = cheapest(list); }
        if (!p && must) { mode = it.sel ? FULL : SHORT; p = force(it, it.sizes[mode], [...solid.filter((b) => b.bubble), ...boxes]); }
        if (!p) {
          const area = { x: it.sx - 28, y: it.sy - 56, w: 56, h: 80 }, q = go < 40 && boxes.findLast((b) => !b.must && b.mode < DOT && hits(b, area)); if (q) { cap.set(q.id, q.mode + 1); retry = true; break; }
          mode = DOT; p = cheapest(places(it, it.sizes[DOT], [...signs, ...solid.filter((b) => b.bubble), ...boxes], view, 90)); if (!p) continue;   // over a face rather than not at all
        }
        const box = { ...p, id: it.id, mode, wait: it.wait, must, bubble: true }; boxes.push(box); out.set(it.id, box);
      }
      if (!retry) return out;
    }
  };
  const cost = (group, out) => group.reduce((n, { it }) => n + (out.has(it.id) ? price(it, out.get(it.id)) + out.get(it.id).mode * STEP : 400), 0);

  // Those standing still: keep the whole arrangement while it works, so one change cannot set off a chain of others.
  const shown = all.filter((e) => !e.it.idle || e.it.sel), stay = shown.filter((e) => !e.it.walk), walk = shown.filter((e) => e.it.walk), sig = stay.map((e) => e.it.id + (e.it.wait ? '!' : '') + (e.it.sel ? '*' : '')).join(), next = new Map();
  const key = JSON.stringify([sig, view, still.map((b) => [b.x, b.y, b.w, b.h]), stay.map(({ it }) => [it.sx, it.sy, it.sizes, it.least])]), same = mem.key === key && mem.better === undefined;   // nothing changed: no need to work it out again
  let fixed = same ? new Map() : plan(stay, still), better;
  if (mem.sig === sig) {
    const old = new Map(), boxes = []; let ok = true;
    for (const { it, m } of stay) { if (!m) { ok &&= !fixed.has(it.id); continue; } const b = m.mode >= (it.least || FULL) && again(it, m, m.rough ? signs : [...still, ...boxes], view); if (!b) { ok = false; break; } const box = { ...b, id: it.id, mode: m.mode, wait: it.wait, must: it.wait || it.sel, bubble: true }; boxes.push(box); old.set(it.id, box); }
    if (same) fixed = ok ? old : plan(stay, still);
    else if (ok && old.size >= fixed.size) { if (cost(stay, fixed) + KEEP < cost(stay, old)) better = mem.better ?? now; if (better === undefined || now - better < WAIT) fixed = old; else better = undefined; }
  }
  const moving = plan(walk, [...signs, ...blocks, ...fixed.values()]), labels = [];
  for (const { it, m } of [...stay, ...walk]) {
    const p = fixed.get(it.id) || moving.get(it.id); if (!p) continue;
    const { w, h } = p, tx = p.x + w / 2 - it.sx, ty = p.y + h - it.sy, k = m ? 1 - Math.exp(-dt * EASE) : 1, ox = m ? m.ox + (tx - m.ox) * k : tx, oy = m ? m.oy + (ty - m.oy) * k : ty;
    next.set(it.id, { tx, ty, ox, oy, mode: p.mode, rough: [...still, ...labels.map((l) => l.goal)].some((q) => hits(p, q, GAP - 1)) });
    labels.push({ id: it.id, mode: p.mode, wait: it.wait, x: it.sx + ox - w / 2, y: it.sy + oy - h, w, h, sx: it.sx, sy: it.sy, goal: p });
  }
  next.sig = sig; next.key = key; next.better = better; next.seats = new Map(all.map((e) => [e.it.id, { walk: !!e.it.walk, at: e.seat }]));

  // The one under the pointer opens on top of the rest, which stay where they are.
  const h = items.find((i) => i.hover), at = h ? labels.findIndex((l) => l.id === h.id) : -1, l = labels[at];
  if (h && l?.mode !== FULL) { if (l) labels.splice(at, 1); const p = force(h, h.sizes[FULL], labels); labels.push({ id: h.id, mode: FULL, wait: h.wait, x: p.x, y: p.y, w: p.w, h: p.h, sx: h.sx, sy: h.sy, goal: p, also: l && { x: l.x, y: l.y, w: l.w, h: l.h } }); }
  return { labels, mem: next };
}

// The camera that shows the whole vault as large as possible, clear of the cards in the top left corner.
// B: the vault's outline; the corner left of B.notch.x and above B.notch.y is only sky, so a card may sit there.
// whole: never scroll sideways, however small it gets.
export function frame(B, vw, vh, pad, card, whole = false) {
  const L = pad.l, R = vw - pad.r, T = pad.t, D = vh - pad.b, right = B.x + B.w, down = B.y + B.h;
  const box = (l, t) => ({ z: Math.min(Math.max(100, R - l) / B.w, Math.max(100, D - t) / B.h), l, t }), plain = box(L, T); let pick = plain;
  if (card && card.w > 0) {
    const cx = card.x + card.w + 8, cy = card.y + card.h + 8, beside = box(Math.max(L, cx), T), below = box(L, Math.max(T, cy));
    const nook = { z: Math.min(plain.z, (R - cx) / (right - B.notch.x), (D - cy) / (down - B.notch.y)), l: L, t: T, nook: true };
    pick = [nook, below, beside].reduce((a, b) => (b.z > a.z + 1e-6 ? b : a));
    const tall = Math.min(0.62, (D - below.t) / B.h); if (pick.z < 0.5 && tall > pick.z) pick = { ...below, z: tall };   // narrow: scroll sideways instead of shrinking
    if (pick.z < plain.z * 0.6) pick = plain;                                                                          // no room for both
    if (pick.nook) { const z = pick.z, ox = Math.max((L + R) / 2 - (B.x + B.w / 2) * z, cx - B.notch.x * z), oy = Math.max((T + D) / 2 - (B.y + B.h / 2) * z, cy - B.notch.y * z); return { z, x: -ox / z, y: -oy / z }; }
  }
  let z = pick.z; if (z < 0.5 && !whole) z = Math.min(0.62, Math.max(z, Math.max(100, D - pick.t) / B.h));
  return { z, x: B.x + B.w / 2 - (pick.l + R) / 2 / z, y: B.y + B.h / 2 - (pick.t + D) / 2 / z };
}
