// Who is in the vault, which room they belong in and how they walk there.
// y runs down the page here (floor of a level = its y + H); z runs into the room.
import { ROOMS, room, H, PITCH, SHAFT, LANE, DOOR } from './rooms.js';
import { look } from './dweller.js';
import { Chats } from './chat.js';

const WALK = 78, LIFT = 150, MID = SHAFT.x + SHAFT.w / 2;
const SETTLE = 6000;         // stay this long before changing rooms, so quick steps don't cause sprints
const MULL = 9000;           // thinking longer than this earns a trip to the think tank
const DOZE = 30 * 60e3;      // idle this long and they go to bed
const CHEER = 2.1;           // seconds of joy after finishing a turn
const FRESH = 45e3;          // an agent last heard of longer ago than this timed out rather than finished

export class Crew {
  constructor(calm) { this.people = new Map(); this.first = true; this.calm = calm; this.door = 0; this.linger = 0; this.chats = new Chats(); }

  sync(agents) {
    const now = Date.now(), seen = new Set();
    for (const a of agents) {
      seen.add(a.id); let p = this.people.get(a.id);
      if (!p) { p = { id: a.id, look: look(a.id), x: DOOR.inside.x, y: H - DOOR.inside.up, z: DOOR.inside.z, out: true, room: null, spot: null, path: [], d: 1, pose: 'stand', since: 0 }; this.people.set(a.id, p); }
      const was = p.status; p.status = a.status; p.a = a; p.gone = false;
      if (a.status !== 'idle') p.joy = 0; else if (was === 'working' && !this.first && now - a.lastAt < FRESH && this.roomToCheer(p)) { p.joy = CHEER; p.path = []; }
      this.assign(p, now, this.first);
    }
    for (const p of this.people.values()) if (!seen.has(p.id) && !p.gone) { p.gone = true; p.joy = 0; p.spot = null; p.room = null; p.path = this.route(p, 'out', { x: DOOR.front.x, z: DOOR.front.z }); }
    this.first = false;
  }
  // On solid floor, and if caught walking, with nobody close enough to be hit by a raised arm.
  roomToCheer(p) {
    if (this.calm.matches || p.out || p.lift || Math.abs(p.x - MID) < SHAFT.w / 2 + 14) return false; if (!p.path.length) return !!p.spot;
    if (Math.abs((p.y - H) / PITCH - Math.round((p.y - H) / PITCH)) > 0.001) return false;
    return ![...this.people.values()].some((q) => q !== p && Math.abs(q.y - p.y) < 20 && Math.abs(q.x - p.x) < 44 && Math.abs(q.z - p.z) < 24);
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
    if (p.joy > 0) return;   // off to rest once the cheering is over
    const want = this.want(p, now), asleep = want === 'rest' && now - p.a.lastAt > DOZE, urgent = p.a.status !== p.was; p.was = p.a.status;
    if (p.room === want && p.asleep === asleep && p.spot) return;
    if (p.room && !urgent && !instantly && now - p.since < SETTLE) return;
    if (p.room && !urgent && p.path.length && want !== 'office') return;   // finish the walk first
    const r = room[want], spot = this.pickSpot(p, r, asleep); p.room = want; p.asleep = asleep; p.spot = spot; p.since = now;
    if (instantly || this.calm.matches) { p.x = r.x + spot.x; p.y = r.y + H - (spot.up || 0); p.z = spot.z; p.path = []; p.out = false; } else p.path = this.route(p, want, spot);
  }
  pickSpot(p, r, asleep) {
    const used = new Set(); for (const q of this.people.values()) if (q !== p && q.room === r.id && q.spot) used.add(q.spot.key);
    const list = [...(asleep ? r.beds.map((s, i) => ({ ...s, key: `b${i}` })) : []), ...r.spots.map((s, i) => ({ ...s, key: `s${i}` }))];
    const free = list.find((s) => !used.has(s.key)); if (free) return free;
    for (let i = 0; ; i++) if (!used.has(`x${i}`)) return { x: 34 + ((i * 47) % (r.w - 68)), z: 16 + ((i * 13) % 34), pose: 'stand', d: i % 2 ? 1 : -1, key: `x${i}` };
  }
  // Way points: out to the walkway, along it, through the lift, along the next floor, in to the spot.
  route(p, to, spot) {
    const f0 = Math.max(0, Math.min(4, Math.round((p.y - H) / PITCH))), y0 = f0 * PITCH + H, path = [];
    const r = to === 'out' ? { floor: 0, x: 0, y: 0 } : room[to], from = p.out ? DOOR.front.x : p.x, y1 = r.y + H, tx = r.x + spot.x, inShaft = Math.abs(from - MID) < 6;
    if (p.out) path.push({ ...DOOR.front, y: H, door: true });   // still behind the vault door: come through it first
    if (!inShaft || Math.abs(p.y - y0) < 2) path.push({ x: from, y: y0, z: LANE });
    if (f0 !== r.floor || inShaft) path.push({ x: MID, y: inShaft ? p.y : y0, z: LANE }, { x: MID, y: y1, z: LANE, lift: true });
    else if (tx < MID !== from < MID) path.push({ x: MID, y: y0, z: LANE });
    path.push({ x: tx, y: y1, z: LANE }); path.push(to === 'out' ? { x: DOOR.inside.x, y: H - DOOR.inside.up, z: DOOR.inside.z, door: true } : { x: tx, y: y1 - (spot.up || 0), z: spot.z });
    return path;
  }
  step(dt) {
    const now = Date.now(), wanted = [...this.people.values()].some((p) => p.path[0]?.door);   // someone is at the vault door
    this.linger = wanted ? 0.7 : this.linger - dt; this.door = Math.max(0, Math.min(1, this.door + (wanted || this.linger > 0 ? dt : -dt) / 1.5));
    for (const p of this.people.values()) {
      if (p.joy > 0) { p.joy -= dt; if (this.calm.matches) p.joy = 0; if (p.joy > 0) { p.pose = 'joy'; p.look.cue = { age: CHEER - p.joy, left: p.joy }; continue; } }
      let left = dt; p.lift = false; p.held = false;
      while (p.path.length && left > 0) {
        const g = p.path[0]; if (g.door && this.door < 0.98) { p.held = true; break; }
        const dx = g.x - p.x, dy = g.y - p.y, dz = g.z - p.z, dist = Math.hypot(dx, dy, dz), v = g.lift ? LIFT : WALK * (p.a.status === 'waiting' ? 1.6 : 1);
        if (g.lift) p.lift = true; if (Math.abs(dx) > 0.5) p.d = dx > 0 ? 1 : -1;
        if (dist <= v * left) { p.x = g.x; p.y = g.y; p.z = g.z; left -= dist / v; if (g.door) p.out = p.gone; p.path.shift(); } else { const k = (v * left) / dist; p.x += dx * k; p.y += dy * k; p.z += dz * k; left = 0; }
      }
      if (p.path.length) p.pose = p.lift || p.held ? 'stand' : 'walk';
      else if (p.gone) this.people.delete(p.id);
      else if (p.spot) { p.pose = p.spot.pose; p.d = p.spot.d; }
      if (!p.gone && !p.path.length) this.assign(p, now, false);
    }
    this.chats.step(dt, this.calm.matches ? [] : [...this.people.values()]);
  }
}
