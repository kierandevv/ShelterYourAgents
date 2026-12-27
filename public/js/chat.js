// Small talk in the cafe: two resting neighbours turn to each other, take turns speaking and then let it be.
const NEAR = 44, FAR = 72, DEPTH = 24;   // close enough to talk, far enough apart for a gesture
const rand = (a, b) => a + Math.random() * (b - a), sits = (p) => p.spot.pose === 'sit';

export const idle = (p) => !p.gone && !p.path.length && !(p.joy > 0) && p.a.status === 'idle' && p.room === 'rest' && !p.asleep && !!p.spot && /^(sit|stand)$/.test(p.spot.pose);
export function canChat(a, b, all) {
  if (a === b || !idle(a) || !idle(b)) return false; const dx = b.x - a.x, w = Math.abs(dx), dir = Math.sign(dx);
  if (w < NEAR || w > FAR || Math.abs(a.z - b.z) > DEPTH || Math.abs(a.y - b.y) > 1) return false;
  if ((sits(a) && a.spot.d !== dir) || (sits(b) && b.spot.d !== -dir)) return false;   // chairs do not turn
  return !all.some((q) => q !== a && q !== b && (q.x - a.x) * dir > 0 && (q.x - a.x) * dir < w && Math.abs(q.y - a.y) < 1 && Math.abs(q.z - a.z) < DEPTH);
}

export class Chats {
  constructor() { this.list = []; this.wait = rand(3, 7); }
  step(dt, all) {
    for (const p of all) if (p.shy > 0) p.shy -= dt;
    this.list = this.list.filter((c) => {
      c.left -= dt; const [a, b] = c.pair, ok = c.left > 0 && all.includes(a) && all.includes(b) && c.spots[0] === a.spot && c.spots[1] === b.spot && idle(a) && idle(b);
      if (!ok) { a.shy = rand(12, 30); b.shy = rand(12, 30); } return ok;   // crew.js has already put them back in their own pose
    });
    this.wait -= dt; if (this.wait <= 0) { this.wait = rand(4, 11); this.begin(all); }
    for (const c of this.list) {
      c.age += dt; c.turn -= dt; if (c.turn <= 0 && c.left > 1.4) { c.pair.reverse(); c.spots.reverse(); c.age = 0; c.turn = Math.min(rand(2.2, 4.2), c.left); }
      const [a, b] = c.pair, cue = { age: c.age, left: Math.max(0, Math.min(c.turn, c.left)) }; a.d = Math.sign(b.x - a.x); b.d = -a.d;
      for (const [p, what] of [[a, 'talk'], [b, 'listen']]) { p.pose = sits(p) ? `sit${what}` : what; p.look.cue = cue; }
    }
  }
  begin(all) {
    const free = all.filter((p) => idle(p) && !(p.shy > 0) && !this.list.some((c) => c.pair.includes(p))), pairs = free.flatMap((a, i) => free.slice(i + 1).filter((b) => canChat(a, b, all)).map((b) => [a, b])); if (!pairs.length) return;
    const pair = pairs[Math.floor(Math.random() * pairs.length)]; if (Math.random() < 0.5) pair.reverse(); const left = rand(9, 17), turn = rand(2.2, 4.2);
    this.list.push({ pair, spots: pair.map((p) => p.spot), left, turn, age: 0 });
  }
}
