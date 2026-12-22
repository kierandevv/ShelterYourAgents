import os from 'node:os';
import { ClaudeSource } from './sources/claude.js';
import { CodexSource } from './sources/codex.js';
import { AntigravitySource } from './sources/antigravity.js';

const DAY = 864e5;

// Watches every source and keeps the list of dwellers up to date.
export class Vault {
  constructor({ days = 7 } = {}) {
    this.days = days;
    this.feed = [];
    this.listeners = new Set();
    this.booting = true;
    const emit = (e) => {
      this.feed.push(e);
      if (!this.booting) {
        if (this.feed.length > 400) this.feed.shift();
        this.send('log', e);
      }
    };
    this.sources = [new ClaudeSource(emit), new CodexSource(emit), new AntigravitySource(emit)];
    this.cpu = { idle: 0, total: 0, pct: 0 };
    this.actions = [];
  }

  start() {
    this.discover(); this.tick();
    this.feed.sort((a, b) => a.t - b.t);
    this.feed = this.feed.slice(-300);
    this.booting = false;
    this.timers = [setInterval(() => this.discover(), 4000), setInterval(() => this.tick(), 700), setInterval(() => this.send('stats', this.stats()), 2000)];
    return this;
  }

  stop() { this.timers?.forEach(clearInterval); }

  each(fn) { for (const s of this.sources) try { fn(s); } catch (e) { console.error(`${s.constructor.name}: ${e.message}`); } }
  discover() { this.each((s) => s.discover(Date.now() - this.days * DAY)); }

  tick() {
    this.each((s) => s.poll(Date.now()));
    const json = JSON.stringify(this.agents());
    if (json !== this.last) { this.last = json; this.send('agents', null, json); }
  }

  all() { return this.sources.flatMap((s) => [...s.items.values()].map((i) => i.agent)); }

  agents() {
    const now = Date.now();
    return this.all()
      .filter((a) => a.lastAt > now - this.days * DAY && (!a.parent || a.busy || now - a.lastAt < 90e3))   // helpers leave once their job is done
      .map((a) => a.view()).sort((a, b) => b.lastAt - a.lastAt);
  }

  log(id) { return this.all().find((a) => a.id === id)?.log ?? null; }

  stats() {
    let idle = 0, total = 0;
    for (const c of os.cpus()) { idle += c.times.idle; for (const k in c.times) total += c.times[k]; }
    const dt = total - this.cpu.total;
    if (dt > 0) this.cpu = { idle, total, pct: Math.round(100 * (1 - (idle - this.cpu.idle) / dt)) };
    const since = Date.now() - 300e3;
    return {
      cpu: this.cpu.pct,
      memUsed: os.totalmem() - os.freemem(), memTotal: os.totalmem(),
      actions: this.feed.filter((e) => e.type === 'tool' && e.t > since).length,
      days: this.days,
    };
  }

  send(event, data, json = JSON.stringify(data)) { for (const l of this.listeners) l(event, json); }

  subscribe(fn) {
    fn('agents', JSON.stringify(this.agents()));
    fn('feed', JSON.stringify(this.feed));
    fn('stats', JSON.stringify(this.stats()));
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}
