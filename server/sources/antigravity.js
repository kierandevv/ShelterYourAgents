import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { Agent } from '../agent.js';
import { Tally, GAP, midnight } from '../recap.js';
import { classifyTool, clip, SHELL } from '../classify.js';
import { decode, dig, text, num } from '../proto.js';

const USER = 14, MODEL = 15, TOOL = 132;
const SETTLED = new Set([3, 4, 5, 6, 7]);   // done, invalid, cleared, cancelled, error
const WAITING = 9;

// A plain read-only open still makes SQLite create -wal/-shm files beside the
// database. "immutable" prevents that, and is right whenever no unsaved -wal exists.
function open(file) {
  let wal = 0; try { wal = fs.statSync(`${file}-wal`).size; } catch { /* none */ }
  const url = pathToFileURL(file);
  if (!wal) url.searchParams.set('immutable', '1');
  return new DatabaseSync(url, { readOnly: true });
}

const mtime = (f) => { let m = 0; for (const x of [f, `${f}-wal`]) try { const s = fs.statSync(x); if (s.size) m = Math.max(m, s.mtimeMs); } catch { /* none */ } return m; };
const time = (meta, field = 1) => num(dig(meta, field, 1)) * 1000;

// Gemini agents run inside Google Antigravity, which keeps each conversation
// in its own SQLite file. Everything is opened read-only.
export class AntigravitySource {
  constructor(emit, home = path.join(os.homedir(), '.gemini', 'antigravity')) {
    this.home = home; this.emit = emit; this.items = new Map(); this.indexAt = 0;
  }

  discover(since) {
    const file = path.join(this.home, 'conversation_summaries.db');
    const m = mtime(file);
    if (!m || (m === this.indexAt && since === this.since)) return;
    let rows;
    try {
      const db = open(file);
      try {
        rows = db.prepare(`SELECT conversation_id id, title, preview, status, agent_name, parent_conversation_id parent,
          workspace_uris ws, killed, last_modified_time at FROM conversation_summaries`).all();
      } finally { db.close(); }
    } catch { return; }   // locked right now; try again next round
    this.indexAt = m; this.since = since;
    for (const r of rows) {
      const db = path.join(this.home, 'conversations', `${r.id}.db`);
      let it = this.items.get(r.id);
      if (!it) {
        if (mtime(db) < since) continue;
        it = { agent: new Agent('gemini', r.id, this.emit), db, next: 0, seen: new Set(), mtime: 0, settled: true };
        this.items.set(r.id, it);
      }
      const a = it.agent;
      a.title = r.title || r.preview || (r.agent_name ? `${r.agent_name} helper` : '');
      if (r.parent) a.parent = `gemini:${r.parent}`;
      try { a.cwd = decodeURIComponent(JSON.parse(r.ws)[0] || '').replace(/^file:\/\/\//, ''); } catch { /* no workspace */ }
      it.running = !!r.status && !/IDLE|UNSPECIFIED/.test(r.status) && !r.killed;
    }
  }

  poll(now) {
    for (const it of this.items.values()) {
      const m = mtime(it.db);
      if (m !== it.mtime) {
        try { this.steps(it); it.mtime = m; } catch { /* locked; retry */ }
      }
      const a = it.agent;
      if (!a.lastAt) a.lastAt = m;
      const quiet = now - Math.max(a.lastAt, it.mtime);
      const was = a.busy;
      a.busy = (it.running && quiet < 900e3) || (!it.settled && quiet < 300e3);
      a.open = quiet < 1800e3;
      if (was && !a.busy) a.done(a.lastAt);
      if (a.busy && !a.act) a.think(a.lastAt);
    }
  }

  steps(it) {
    const a = it.agent;
    const db = open(it.db);
    let rows;
    try {
      if (!it.next) it.next = Math.max(0, (db.prepare('SELECT max(idx) n FROM steps').get().n ?? 0) - 120);
      rows = db.prepare('SELECT idx, step_type type, status, metadata m, step_payload p FROM steps WHERE idx >= ? ORDER BY idx').all(it.next);
    } finally { db.close(); }

    let openStep = false;
    for (const r of rows) {
      const settled = SETTLED.has(r.status);
      const t = time(r.m) || a.lastAt;
      a.touch(time(r.m, 8) || t);
      if (!a.startedAt) a.startedAt = t;
      if (!settled) openStep = true;
      else if (!openStep) it.next = r.idx + 1;

      if (r.type === TOOL) {
        if (!it.seen.has(r.idx)) {
          it.seen.add(r.idx);
          let input = {}; try { input = JSON.parse(text(dig(r.m, 4, 3))); } catch { /* still streaming */ }
          const name = text(dig(r.m, 4, 2));
          a.start(t, r.idx, classifyTool(name, input));
          if (name === 'update_steps') this.plan(a, input);
        }
        if (settled) a.finish(t, r.idx, r.status === 7);
        else if (r.status === WAITING) a.act = { kind: 'wait', detail: `Needs your OK: ${a.tool?.detail || 'next step'}`, at: t };
      } else if (settled && !it.seen.has(r.idx)) {
        it.seen.add(r.idx);
        if (r.type === USER) a.user(t, text(dig(r.p, 19, 2)));
        else if (r.type === MODEL) {
          const said = text(dig(r.p, 20, 1));
          if (said) a.say(t, said);
          const u = dig(r.m, 9);
          if (u) { const f = decode(u); a.context = num(f[2]?.[0]) + num(f[5]?.[0]); a.outTokens += num(f[3]?.[0]); }
          a.think(t);
          it.final = !!said && !dig(r.p, 20, 7);   // said something and called no tool: turn over
        }
      }
      if (r.type === USER || r.type === TOOL) it.final = false;
    }
    if (rows.length) it.settled = !openStep && !!it.final;
  }

  // Today's numbers for the recap. These files are small and old steps can
  // still change, so today's steps are simply added up again.
  today(it, clock) {
    const day = midnight(clock()), m = mtime(it.db);
    it.day ??= { tally: new Tally(), caught: false, failed: false, at: 0, roll(d) { this.tally.roll(d); } };
    it.day.roll(day);
    if (m === it.day.at && it.day.caught) return;
    try { it.day.tally = this.count(it, day); Object.assign(it.day, { at: m, caught: true, failed: false }); } catch { it.day.failed = true; }
  }

  count(it, day) {
    const T = new Tally(), rows = [], db = open(it.db);
    T.day = day; T.where = it.agent.cwd;
    try {
      for (const r of db.prepare('SELECT step_type type, status, metadata m, step_payload p FROM steps ORDER BY idx DESC').iterate()) {
        const t = time(r.m);
        if (t && Math.max(t, time(r.m, 8)) < day - 2 * GAP) break;
        if (t) rows.push({ ...r, t, end: Math.max(t, time(r.m, 8)) });
      }
    } finally { db.close(); }
    for (const r of rows.reverse()) {
      const settled = SETTLED.has(r.status);
      if (r.type === USER) { T.begin(r.t); continue; }
      T.beat(r.t);
      if (r.type === TOOL) {
        let input = {}; try { input = JSON.parse(text(dig(r.m, 4, 3))); } catch { /* still streaming */ }
        const name = text(dig(r.m, 4, 2)), { kind } = classifyTool(name, input);
        if (SHELL.test(name)) { T.command(r.t, kind === 'test'); if (kind === 'edit') T.unnamed(r.t); }
        else if (kind === 'edit' && r.status === 3) T.file(r.end, input.TargetFile || input.file_path || input.path);
        if (kind === 'wait' || r.status === WAITING) T.held = true;
        if (settled) T.beat(r.end);
      } else if (settled) {
        T.beat(r.end);
        if (r.type === MODEL && text(dig(r.p, 20, 1)) && !dig(r.p, 20, 7)) T.end(r.end, true);
      }
    }
    return T;
  }

  plan(a, input) {
    const steps = Object.values(input).find(Array.isArray);
    if (!steps) return;
    const p = steps.map((s) => {
      const st = String(s.status || s.Status || '');
      return { text: clip(s.title || s.description || s.name || s.text || s.Step || s, 80), done: /done|complete/i.test(st), now: /progress|active|current/i.test(st) };
    });
    if (p.every((x) => x.text && x.text !== '[object Object]')) a.plan = p;
  }
}
