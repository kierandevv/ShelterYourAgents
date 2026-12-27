// What every agent did today. The live view only reads the end of each log, so
// this keeps its own place in the files: it finds where today starts, reads on
// from there in small pieces, and adds the rows up without keeping them.
import fs from 'node:fs';
import { clip, redact } from './classify.js';

export const GAP = 900e3;      // a longer silence is not counted as work: cut off, asleep or waiting for the user
const EARLY = 2 * GAP;         // start a little before midnight, to see whether a turn was already going
const PIECE = 1 << 20;

export const midnight = (now) => new Date(now).setHours(0, 0, 0, 0);
const WIN = process.platform === 'win32';
export const same = (p) => { const s = String(p).replace(/^\\\\\?\\/, '').replace(/\\/g, '/').replace(/\/+$/, ''); return WIN ? s.toLowerCase() : s; };
// calls: commands seen starting, for logs without rows for finished ones. more: files were changed that the log does not name.
const blank = () => ({ turns: 0, commands: 0, tests: 0, calls: 0, callTests: 0, files: new Set(), more: false, spans: [] });
const isAbs = (p) => /^([a-z]:)?[\\/]/i.test(p);

// One log's numbers for one day, kept apart per working folder.
export class Tally {
  constructor() { this.day = 0; this.where = ''; this.home = ''; this.last = 0; this.on = false; this.held = false; this.spots = new Map(); }

  roll(day) {
    if (day === this.day) return;
    this.day = day;
    for (const s of this.spots.values()) Object.assign(s, { ...blank(), spans: s.spans.filter((x) => x[1] > day).map(([a, b]) => [Math.max(a, day), b]) });
  }

  spot() {
    let s = this.spots.get(this.where);
    if (!s) this.spots.set(this.where, s = blank());
    return s;
  }

  begin(t) { this.on = true; this.last = t; this.held = false; }

  // Something happened in the turn, so the time since the last sign of life was work.
  beat(t) {
    if (!this.on) return this.begin(t);
    if (t <= this.last) return;
    const from = Math.max(this.last, this.day);
    if (!this.held && t - this.last <= GAP && t > from) {
      const { spans } = this.spot(), was = spans.at(-1);
      if (was && was[1] === from) was[1] = t; else spans.push([from, t]);
    }
    this.last = t; this.held = false;
  }

  end(t, finished) {
    if (this.on) this.beat(t);
    this.on = false; this.held = false;
    if (finished && t >= this.day) this.spot().turns++;
  }

  command(t, test, field = 'commands') {
    if (t < this.day) return;
    const s = this.spot(); s[field]++;
    if (test) s[field === 'calls' ? 'callTests' : 'tests']++;
  }

  file(t, p) { if (p && t >= this.day) this.spot().files.add(same(isAbs(p) ? p : `${this.where}/${p}`)); }
  unnamed(t) { if (t >= this.day) this.spot().more = true; }
}

// Reads one .jsonl log from the start of today to its end, then keeps up with it.
export class DayLog {
  constructor(file, onRow, where = '') { this.file = file; this.onRow = onRow; this.where = where; this.tally = new Tally(); this.reset(); }

  reset() { const day = this.tally.day; this.pos = -1; this.rest = []; this.caught = false; this.failed = false; this.bad = 0; this.state = {}; this.tally = new Tally(); this.tally.day = day; this.tally.where = this.where; }

  roll(day) { if (day !== this.tally.day) { this.tally.roll(day); this.bad = 0; } }

  async read(clock) {
    let fd;
    try {
      fd = await fs.promises.open(this.file, 'r');
      const { size } = await fd.stat();
      if (size < this.pos) this.reset();
      this.roll(midnight(clock()));
      if (this.pos < 0) { const at = await this.seek(fd, size, this.tally.day - EARLY); this.pos = at; this.drop = at > 0; }
      const buf = Buffer.alloc(Math.min(PIECE, Math.max(0, size - this.pos)));
      while (this.pos < size) {
        this.caught = size - this.pos <= PIECE && this.caught;
        const { bytesRead: n } = await fd.read(buf, 0, Math.min(buf.length, size - this.pos), this.pos);
        if (!n) break;
        this.pos += n;
        this.roll(midnight(clock()));
        this.feed(Buffer.from(buf.subarray(0, n)));
      }
      this.caught = true; this.failed = false;
    } catch (e) { this.failed = !(this.caught && e.code === 'ENOENT'); } finally { await fd?.close().catch(() => {}); }
  }

  feed(data) {
    const cut = data.lastIndexOf(10) + 1;
    if (!cut) { this.rest.push(data); return; }
    const whole = Buffer.concat([...this.rest, data.subarray(0, cut)]);
    this.rest = cut < data.length ? [data.subarray(cut)] : [];
    let from = 0;
    if (this.drop) { from = whole.indexOf(10) + 1; this.drop = false; }   // landed in the middle of a line
    for (const line of whole.subarray(from).toString('utf8').split('\n')) {
      if (!line.trim()) continue;
      let r; try { r = JSON.parse(line); } catch { this.bad++; continue; }
      try { this.onRow(this.tally, r, this.state); } catch { this.bad++; }
    }
  }

  // Rows are in time order, so halve the file until the start of the day is found.
  async seek(fd, size, target) {
    let lo = 0, hi = size;
    while (hi - lo > PIECE / 4) {
      const mid = Math.floor((lo + hi) / 2), t = await this.timeAfter(fd, mid, hi);
      if (t && t < target) lo = mid; else hi = mid;
    }
    return lo;
  }

  async timeAfter(fd, pos, end) {
    let rest = Buffer.alloc(0), first = true;
    for (let step = 65536; pos < end; step = Math.min(step * 2, 8 * PIECE)) {
      const buf = Buffer.alloc(Math.min(step, end - pos)), { bytesRead: n } = await fd.read(buf, 0, buf.length, pos);
      if (!n) break;
      pos += n; rest = Buffer.concat([rest, buf.subarray(0, n)]);
      for (let cut; (cut = rest.indexOf(10)) >= 0; rest = rest.subarray(cut + 1)) {
        if (first) { first = false; continue; }
        try {
          const r = JSON.parse(rest.toString('utf8', 0, cut)), t = Date.parse(r.timestamp);
          if (t && !r.isCompactSummary) return t;   // summaries carry an older time than their neighbours
        } catch { /* not a whole row */ }
      }
    }
    return 0;
  }
}

const union = (spans) => {
  let sum = 0, end = 0;
  for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) { if (b > end) { sum += b - Math.max(a, end); end = b; } }
  return sum;
};

// Folders inside a worktree or below another folder of the same agent belong to that project.
const root = (p) => p.replace(/[\\/]\.claude[\\/]worktrees[\\/].*$/, '');
const nameOf = (p) => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || 'No project';

const add = (to, s, own = true) => {
  if (own) to.turns += s.turns;
  to.commands += s.commands || s.calls || 0;
  to.tests += s.commands ? s.tests : s.callTests || 0;
  to.more ||= s.more;
  for (const f of s.files) to.files.add(f);
  for (const x of s.spans) to.spans.push(x);
};
const sums = (b) => ({ turns: b.turns, activeMs: Math.round(union(b.spans)), files: b.files.size, filesAtLeast: b.more, commands: b.commands, tests: b.tests });
const any = (s) => s.turns || s.commands || s.calls || s.files.size || s.more || s.spans.length;

export class Recap {
  constructor(sources, clock = Date.now) { this.sources = sources; this.clock = clock; }

  start() { const loop = () => { this.timer = setTimeout(() => this.sweep().finally(loop), 5000); }; this.sweep().finally(loop); return this; }
  stop() { clearTimeout(this.timer); }

  // Catches up with every log that changed today, one at a time.
  sweep() { return (this.running ??= this.pass().finally(() => { this.running = null; })); }

  async pass() {
    for (const s of this.sources) for (const it of [...s.items.values()]) {
      if (it.mtime < midnight(this.clock()) && !it.day) continue;
      try { await s.today(it, this.clock); } catch (e) { console.error(`Recap: ${e.message}`); }
    }
  }

  // Waits a moment for the newest rows; a big first read carries on by itself.
  async fresh(wait = 1500) {
    let timer;
    await Promise.race([this.sweep(), new Promise((ok) => { timer = setTimeout(ok, wait); })]);
    clearTimeout(timer);
    return this.view();
  }

  view() {
    const now = this.clock(), day = midnight(now), items = new Map(), groups = new Map();
    for (const s of this.sources) for (const it of s.items.values()) items.set(it.agent.id, it);
    const top = (id) => { const seen = new Set(); for (let p; (p = items.get(id).agent.parent) && items.has(p) && !seen.has(p); id = p) seen.add(p); return id; };

    let reading = 0, unread = 0;
    for (const [id, it] of items) {
      if (it.mtime < day && !it.day) continue;
      const d = it.day, tid = top(id);
      const g = groups.get(tid) || { spots: [], homes: new Set(), helpers: 0, reading: 0, unread: 0 };
      groups.set(tid, g);
      if (d?.failed || d?.bad) { g.unread++; unread++; } else if (!d?.caught) { g.reading++; reading++; }
      if (!d) continue;
      d.roll(day);
      const T = d.tally, a = it.agent, spots = [...T.spots].filter(([, s]) => any(s)).map(([where, s]) => ({ where, s, own: tid === id }));
      // The turn going on right now, up to this moment
      if (T.on && !T.held && a.status() === 'working' && now > T.last && now - T.last <= GAP)
        spots.push({ where: T.where, own: tid === id, s: { ...blank(), spans: [[Math.max(T.last, day), now]] } });
      if (spots.length && tid !== id) g.helpers++;
      for (const p of [T.home, a.cwd]) if (p) g.homes.add(root(p));
      g.spots.push(...spots);
    }

    const all = blank(), agents = [], projects = new Map();
    let helpers = 0;
    for (const [id, g] of groups) {
      if (!g.spots.length && !g.reading && !g.unread) continue;
      const a = items.get(id).agent, me = blank(), mine = new Map();
      const roots = g.spots.map((x) => root(x.where || a.cwd));
      for (const [i, { s, own }] of g.spots.entries()) {
        add(me, s, own); add(all, s, own);
        const r = [...roots, ...g.homes].reduce((best, x) => (x && same(best).startsWith(`${same(x)}/`) ? x : best), roots[i]), key = same(r);
        if (!mine.has(key)) mine.set(key, { name: nameOf(r), ...blank() });
        add(mine.get(key), s, own);
      }
      for (const [key, b] of mine) {
        const p = projects.get(key) || { name: b.name, agents: 0, ...blank(), activeMs: 0 };
        projects.set(key, p);
        p.agents++; p.activeMs += union(b.spans); add(p, { ...b, spans: [] });
      }
      const names = [...mine.values()].map((b) => ({ name: b.name, ms: union(b.spans) })).sort((x, y) => y.ms - x.ms).map((x) => x.name);
      const v = a.view(); helpers += g.helpers;
      agents.push({ id, provider: a.provider, title: clip(redact(v.title), 200), project: names[0] || nameOf(root(v.cwd)), projects: [...new Set(names)], ...sums(me), helpers: g.helpers, status: v.status, reading: g.reading > 0, unread: g.unread > 0 });
    }
    agents.sort((x, y) => y.activeMs - x.activeMs || y.turns - x.turns);
    const list = [...projects.values()].map((p) => ({ name: p.name, agents: p.agents, ...sums(p), activeMs: Math.round(p.activeMs) })).sort((x, y) => y.activeMs - x.activeMs);
    const d = new Date(day), two = (n) => String(n).padStart(2, '0');
    return {
      day: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, from: day, at: now,
      partial: reading + unread > 0, reading, unread, gapMs: GAP,
      // activeMs adds the agents together; clockMs is the time at least one of them was working
      totals: { ...sums(all), activeMs: agents.reduce((n, x) => n + x.activeMs, 0), clockMs: Math.round(union(all.spans)), agents: agents.length, helpers, projects: list.length },
      agents, projects: list,
    };
  }
}
