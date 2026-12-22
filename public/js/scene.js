import { INK, TAU, glow, font, rr } from './paint.js';
import { ROOMS, room, H, PITCH, SHAFT, drawRoomLive } from './rooms.js';
import { drawWorld, drawCabin, BOUNDS } from './world.js';
import { drawDweller, look, badge, PROVIDERS } from './dweller.js';

const WALK = 78, LIFT = 150, FEET = H - 10;
const SETTLE = 6000;         // stay this long before changing rooms, so quick steps don't cause sprints
const MULL = 9000;           // thinking longer than this earns a trip to the think tank
const DOZE = 30 * 60e3;      // idle this long and they go to bed
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export class Scene {
  constructor(canvas, { onPick, onHover }) {
    this.cv = canvas; this.c = canvas.getContext('2d'); this.still = document.createElement('canvas');
    this.cam = { x: 0, y: 0, z: 1 }; this.fitted = true; this.dirty = true;
    this.people = new Map(); this.sel = null; this.hover = null; this.first = true; this.t = 0;
    this.onPick = onPick; this.onHover = onHover; this.pad = { t: 64, r: 0, b: 50, l: 0 };
    this.input(); new ResizeObserver(() => this.resize()).observe(canvas); this.resize();
    let last = performance.now();
    const loop = (now) => { const dt = Math.min(60, (now - last) / 1000); last = now; this.t += dt; this.step(dt);   // large steps are fine: a hidden tab catches up at once
      this.draw(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // ---- camera ----
  resize() {
    this.dpr = Math.min(2, devicePixelRatio || 1); this.vw = this.cv.clientWidth; this.vh = this.cv.clientHeight;
    for (const k of [this.cv, this.still]) { k.width = Math.round(this.vw * this.dpr); k.height = Math.round(this.vh * this.dpr); }
    const small = this.vw <= 560; this.pad.t = small ? 190 : 64; this.pad.b = small ? 112 : 50;
    if (this.fitted) this.fit(); this.dirty = true;
  }
  fit() {
    const p = this.pad, w = Math.max(100, this.vw - p.l - p.r), h = Math.max(100, this.vh - p.t - p.b), B = BOUNDS;
    let z = Math.min(w / B.w, h / B.h); if (z < 0.5) z = Math.min(0.62, Math.max(z, (h / B.h)));   // small screens: scroll sideways instead of shrinking
    this.cam = { z, x: B.x + B.w / 2 - (p.l + w / 2) / z, y: B.y + B.h / 2 - (p.t + h / 2) / z }; this.fitted = true; this.dirty = true;
  }
  zoom(k, sx = this.vw / 2, sy = this.vh / 2) {
    const c = this.cam, z = Math.max(0.35, Math.min(4, c.z * k)); c.x += sx / c.z - sx / z; c.y += sy / c.z - sy / z; c.z = z; this.fitted = false; this.clamp(); this.dirty = true;
  }
  clamp() { const c = this.cam, w = this.vw / c.z, h = this.vh / c.z, q = (v, a, b) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v))); c.x = q(c.x, -420, 1550 - w); c.y = q(c.y, -330, 1010 - h); }
  focus(id) {
    const p = this.people.get(id); if (!p || !this.fitted && this.cam.z < 1) return;
    if (this.fitted) return; const c = this.cam; c.x = p.x - (this.vw - this.pad.r) / 2 / c.z; c.y = p.y - this.vh / 2 / c.z; this.clamp(); this.dirty = true;
  }
  input() {
    const cv = this.cv, ptr = new Map(); let moved = 0, pinch = 0;
    const at = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0014), ...at(e)); }, { passive: false });
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, at(e)); moved = 0; pinch = 0; });
    cv.addEventListener('pointermove', (e) => {
      const p = at(e), o = ptr.get(e.pointerId);
      if (!o) { const h = this.hit(...p); if (h?.id !== this.hover?.id || h?.type !== this.hover?.type) { this.hover = h; cv.style.cursor = h ? 'pointer' : 'grab'; this.onHover?.(h); } return; }
      moved += Math.hypot(p[0] - o[0], p[1] - o[1]); ptr.set(e.pointerId, p);
      if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; return; }
      if (moved > 5) { this.cam.x -= (p[0] - o[0]) / this.cam.z; this.cam.y -= (p[1] - o[1]) / this.cam.z; this.fitted = false; this.clamp(); this.dirty = true; }
    });
    const up = (e) => { if (ptr.delete(e.pointerId) && e.type === 'pointerup' && moved <= 5) this.onPick(this.hit(...at(e))); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { this.hover = null; });
  }
  hit(sx, sy) {
    for (const l of this.labels || []) if (sx >= l.x && sx <= l.x + l.w && sy >= l.y && sy <= l.y + l.h) return { type: 'agent', id: l.id };
    const x = this.cam.x + sx / this.cam.z, y = this.cam.y + sy / this.cam.z; let best = null, bd = 1e9;
    for (const p of this.people.values()) { const lie = p.pose === 'sleep', dx = Math.abs(x - p.x), dy = p.y - y; if (dx < (lie ? 34 : 17) && dy > -6 && dy < (lie ? 26 : 74) && dx < bd) { bd = dx; best = p; } }
    if (best) return { type: 'agent', id: best.id };
    const r = ROOMS.find((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + H); return r ? { type: 'room', id: r.id } : null;
  }

  // ---- who is where ----
  sync(agents) {
    const now = Date.now(), seen = new Set();
    for (const a of agents) {
      seen.add(a.id); let p = this.people.get(a.id);
      if (!p) { p = { id: a.id, look: look(a.id), x: 40, y: FEET, room: null, spot: null, path: [], d: 1, pose: 'stand', since: 0 }; this.people.set(a.id, p); p.fresh = true; }
      p.a = a; p.gone = false; this.assign(p, now, this.first);
    }
    for (const p of this.people.values()) if (!seen.has(p.id) && !p.gone) { p.gone = true; p.spot = null; p.room = null; p.path = this.route(p, 'out', { x: -170 }); }
    this.first = false;
  }
  want(p, now) {
    const a = p.a;
    if (a.status === 'waiting') return 'office';
    if (a.status === 'idle') return 'rest';
    const k = a.act?.kind || 'think';
    if (k !== 'think') return k;
    if (now - (a.act?.at || 0) > MULL || !a.tool) return 'think';
    return a.tool.kind;
  }
  assign(p, now, instantly) {
    const want = this.want(p, now), asleep = want === 'rest' && now - p.a.lastAt > DOZE, urgent = p.a.status !== p.was; p.was = p.a.status;
    if (p.room === want && p.asleep === asleep && p.spot) return;
    if (p.room && !urgent && !instantly && now - p.since < SETTLE) return;
    if (p.room && !urgent && p.path.length && want !== 'office') return;   // finish the walk first
    const spot = this.pickSpot(p, room[want], asleep); p.room = want; p.asleep = asleep && !!spot.bed; p.spot = spot; p.since = now;
    if (instantly || calm.matches) { p.x = room[want].x + spot.x; p.y = this.footY(room[want], spot); p.path = []; } else p.path = this.route(p, want, spot);
    p.fresh = false;
  }
  footY(r, s) { return r.y + FEET - (s.up || 0) + (s.dy || 0); }
  pickSpot(p, r, asleep) {
    const used = new Set(); for (const q of this.people.values()) if (q !== p && q.room === r.id && q.spot) used.add(q.spot.key);
    const list = [...(asleep ? r.beds.map((s, i) => ({ ...s, key: `b${i}`, bed: true })) : []), ...r.spots.map((s, i) => ({ ...s, key: `s${i}` }))];
    const free = list.find((s) => !used.has(s.key)); if (free) return free;
    for (let i = 0; ; i++) if (!used.has(`x${i}`)) return { x: 34 + ((i * 47) % (r.w - 68)), pose: 'stand', d: i % 2 ? 1 : -1, dy: 4, key: `x${i}` };
  }
  // Way points: along the floor, through the lift, along the next floor.
  route(p, to, spot) {
    const mid = SHAFT.x + SHAFT.w / 2, f0 = Math.max(0, Math.min(4, Math.floor((p.y - 20) / PITCH))), y0 = f0 * PITCH + FEET, path = [];
    const r = to === 'out' ? { floor: 0, x: 0, y: 0, left: true } : room[to], y1 = r.y + FEET, tx = r.x + spot.x, inShaft = Math.abs(p.x - mid) < 6;
    if (inShaft && Math.abs(p.y - y0) > 2) { /* already riding: carry on from here */ } else path.push({ x: p.x, y: y0 });
    if (f0 !== r.floor || inShaft) { path.push({ x: mid, y: inShaft ? p.y : y0 }, { x: mid, y: y1, lift: true }); }
    path.push({ x: tx, y: y1 }); if (to !== 'out') path.push({ x: tx, y: this.footY(r, spot) }); return path;
  }
  step(dt) {
    const now = Date.now();
    for (const p of this.people.values()) {
      let left = dt; p.lift = false;
      while (p.path.length && left > 0) {
        const g = p.path[0], dx = g.x - p.x, dy = g.y - p.y, dist = Math.hypot(dx, dy), v = g.lift ? LIFT : WALK * (p.a.status === 'waiting' ? 1.6 : 1);
        if (g.lift) p.lift = true; if (Math.abs(dx) > 0.5) p.d = dx > 0 ? 1 : -1;
        if (dist <= v * left) { p.x = g.x; p.y = g.y; left -= dist / v; p.path.shift(); } else { p.x += (dx / dist) * v * left; p.y += (dy / dist) * v * left; left = 0; }
      }
      if (p.path.length) p.pose = p.lift ? 'stand' : 'walk';
      else if (p.gone) this.people.delete(p.id);
      else if (p.spot) { p.pose = p.spot.pose; p.d = p.spot.d; }
      if (!p.gone && !p.path.length) this.assign(p, now, false);
    }
  }

  // ---- picture ----
  draw() {
    const { c, cam, dpr } = this, k = cam.z * dpr, view = { x: cam.x, y: cam.y, w: this.vw / cam.z, h: this.vh / cam.z };
    if (this.dirty) { const s = this.still.getContext('2d'); s.setTransform(k, 0, 0, k, -cam.x * k, -cam.y * k); drawWorld(s, view); this.dirty = false; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.still, 0, 0); c.setTransform(k, 0, 0, k, -cam.x * k, -cam.y * k);

    const busy = {}; for (const p of this.people.values()) if (!p.path.length && p.room) busy[p.room] = (busy[p.room] || 0) + 1;
    this.lit ||= {};
    for (const r of ROOMS) {
      drawRoomLive(c, r, calm.matches ? 1 : this.t, busy[r.id] || 0);
      const on = busy[r.id] ? 1 : 0; this.lit[r.id] = (this.lit[r.id] ?? on) + (on - (this.lit[r.id] ?? on)) * 0.06;
      const dim = (1 - this.lit[r.id]) * 0.42; if (dim > 0.01) { c.fillStyle = `rgba(4,9,12,${dim})`; c.fillRect(r.x, r.y, r.w, H); }
    }
    const people = [...this.people.values()].sort((a, b) => (a.pose === 'sleep' ? -1 : 0) - (b.pose === 'sleep' ? -1 : 0) || a.y - b.y);
    for (const p of people) {
      if (p.lift) drawCabin(c, p.x, p.y);
      const hot = p.id === this.sel || (this.hover?.type === 'agent' && this.hover.id === p.id);
      if (hot) glow(c, p.x, p.y - 32, 56, '#ffe08a', 0.75);
      c.save(); c.translate(p.x, p.y); if (p.d < 0 && p.pose !== 'sleep') c.scale(-1, 1);
      drawDweller(c, { provider: p.a.provider, look: p.look, pose: p.pose, t: calm.matches ? 0 : this.t, helper: !!p.a.parent }); c.restore();
      if (p.pose === 'sleep') this.zzz(c, p);
    }
    this.signs(c); this.tags(c, people);
  }
  zzz(c, p) { for (let i = 0; i < 2; i++) { const f = (this.t * 0.35 + i * 0.5 + p.look.seed) % 1; c.save(); c.globalAlpha = Math.sin(f * Math.PI) * 0.9; c.fillStyle = '#e8f3ff'; c.font = font(6 + f * 5); c.fillText('z', p.x - 8 + f * 12, p.y - 17 - f * 12); c.restore(); } }

  signs(c) {
    const { cam, dpr } = this; c.setTransform(dpr, 0, 0, dpr, 0, 0); const px = Math.max(11, Math.min(17, 13.5 * cam.z)); c.font = font(px); c.textBaseline = 'middle'; c.textAlign = 'left';
    this.boards = [];
    for (const r of ROOMS) {
      const x = (r.x - cam.x) * cam.z, y = (r.y - cam.y) * cam.z, w = c.measureText(r.name).width + px * 1.2, h = px * 1.55;
      c.beginPath(); c.moveTo(x - 2, y - 2); c.lineTo(x + w + 8, y - 2); c.lineTo(x + w, y + h); c.lineTo(x - 2, y + h); c.closePath(); c.fillStyle = '#08090a'; c.fill(); this.boards.push({ x, y, w: w + 8, h });
      c.fillStyle = r.id === 'office' && [...this.people.values()].some((p) => p.a.status === 'waiting') ? '#ffcf5c' : '#f1efe4'; c.fillText(r.name, x + px * 0.5, y + h / 2);
    }
  }

  // Name and current job above everyone who is busy; the rest only on hover.
  tags(c, people) {
    const { cam } = this, out = []; this.labels = [];
    const cut = (s, w) => { if (c.measureText(s).width <= w) return s; while (s.length > 1 && c.measureText(s + '…').width > w) s = s.slice(0, -1); return s.trimEnd() + '…'; };
    for (const p of people) {
      const a = p.a, hot = p.id === this.sel || (this.hover?.type === 'agent' && this.hover.id === p.id);
      if (p.gone || (a.status === 'idle' && !hot)) continue;
      c.font = font(13); const name = cut(a.title, 170), nw = c.measureText(name).width; c.font = font(13, 400);
      const job = cut(a.status === 'idle' ? 'Taking a break' : a.act?.detail || 'Thinking', 186), w = Math.max(nw + 20, c.measureText(job).width) + 16, h = 39;
      const tall = p.pose === 'sleep' ? 26 : a.parent ? 60 : p.pose === 'sit' || p.pose === 'sittype' ? 70 : 76;
      const sx = (p.x - cam.x) * cam.z, sy = (p.y - tall - cam.y) * cam.z;
      if (sx < -10 || sx > this.vw + 10 || sy < -40 || sy > this.vh + 80) continue;
      out.push({ id: p.id, a, name, job, w, h, sx, sy, x: Math.max(4, Math.min(this.vw - w - 4 - this.pad.r, sx - w / 2)), y: sy - h - 7, hot });
    }
    out.sort((a, b) => b.sy - a.sy || a.sx - b.sx);
    for (const l of out) {   // step aside for the room's name plate, as long as the pointer still reaches
      const b = this.boards.find((q) => l.x < q.x + q.w && l.x + l.w > q.x && l.y < q.y + q.h && l.y + l.h > q.y);
      if (b && b.x + b.w + 4 < l.sx - 8) l.x = b.x + b.w + 4; else if (b && l.y + l.h - b.y - b.h < l.h) l.y = Math.min(l.sy - l.h + 6, b.y + b.h + 3);
    }
    for (const l of out) {
      for (let i = 0; i < 12; i++) { const o = this.labels.find((q) => l.x < q.x + q.w + 3 && l.x + l.w + 3 > q.x && l.y < q.y + q.h + 3 && l.y + l.h + 3 > q.y); if (!o) break; l.y = o.y - l.h - 4; }
      this.labels.unshift(l);
    }
    for (const l of [...this.labels].sort((a, b) => a.hot - b.hot)) {
      const wait = l.a.status === 'waiting', ui = PROVIDERS[l.a.provider].ui; c.globalAlpha = 1;
      c.beginPath(); c.roundRect(l.x, l.y, l.w, l.h, 6); c.fillStyle = wait ? '#ffcf5c' : 'rgba(8,14,12,.9)'; c.fill(); c.lineWidth = l.hot ? 2.4 : 1.5; c.strokeStyle = wait ? '#1a1206' : ui; c.stroke();
      const tx = Math.max(l.x + 10, Math.min(l.x + l.w - 10, l.sx)); c.beginPath(); c.moveTo(tx - 5, l.y + l.h - 0.6); c.lineTo(tx, l.y + l.h + 6); c.lineTo(tx + 5, l.y + l.h - 0.6); c.fillStyle = wait ? '#ffcf5c' : ui; c.fill();
      badge(c, l.a.provider, l.x + 14, l.y + 13, 5.4, wait ? '#1a1206' : ui);
      c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = font(13); c.fillStyle = wait ? '#1a1206' : '#fff'; c.fillText(l.name, l.x + 25, l.y + 13.5);
      c.font = font(13, 400); c.fillStyle = wait ? '#3d2b06' : '#a9f5c6'; c.fillText(l.job, l.x + 8, l.y + 28.5);
    }
  }
}
