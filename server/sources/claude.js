import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Agent } from '../agent.js';
import { Tail } from '../tail.js';
import { DayLog, GAP } from '../recap.js';
import { classifyTool, clip, SHELL } from '../classify.js';

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const list = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };

export class ClaudeSource {
  constructor(emit, home = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude')) {
    this.home = home; this.emit = emit; this.items = new Map();
  }

  discover(since) {
    const add = (file, sid, parent) => {
      let st; try { st = fs.statSync(file); } catch { return; }
      const it = this.items.get(file);
      if (it) { it.mtime = st.mtimeMs; return; }
      if (st.mtimeMs < since) return;
      const agent = new Agent('claude', sid, this.emit);
      if (parent) {
        agent.parent = `claude:${parent}`;
        try {
          const m = JSON.parse(fs.readFileSync(file.replace(/\.jsonl$/, '.meta.json'), 'utf8'));
          agent.title = clip(m.description || m.agentType, 80); agent.model = m.model || '';
        } catch { /* older versions have no meta file */ }
      }
      this.items.set(file, { file, agent, sid, parent, tail: new Tail(file), mtime: st.mtimeMs, ended: false, msgs: new Set() });
    };
    const root = path.join(this.home, 'projects');
    for (const p of list(root)) {
      if (!p.isDirectory()) continue;
      const dir = path.join(root, p.name);
      for (const f of list(dir)) {
        if (f.isFile() && f.name.endsWith('.jsonl')) add(path.join(dir, f.name), f.name.slice(0, -6));
        else if (f.isDirectory())
          for (const s of list(path.join(dir, f.name, 'subagents')))
            if (s.name.endsWith('.jsonl')) add(path.join(dir, f.name, 'subagents', s.name), s.name.slice(0, -6), f.name);
      }
    }
  }

  // Claude Code keeps one small status file per running process.
  live() {
    const map = new Map();
    const boot = Date.now() - os.uptime() * 1000;
    for (const f of list(path.join(this.home, 'sessions'))) {
      if (!/^\d+\.json$/.test(f.name)) continue;
      try {
        const s = JSON.parse(fs.readFileSync(path.join(this.home, 'sessions', f.name), 'utf8'));
        if (s.startedAt > boot && alive(s.pid)) map.set(s.sessionId, s);
      } catch { /* half-written; next poll gets it */ }
    }
    return map;
  }

  poll(now) {
    const live = this.live();
    for (const it of this.items.values()) {
      const a = it.agent;
      it.tail.read((row) => this.row(it, row));
      if (!a.lastAt) a.lastAt = it.mtime;
      const s = live.get(it.sid);
      if (s) {
        a.open = true;
        if (s.name) a.title = s.name;
        a.cwd ||= s.cwd;
        a.busy = s.status !== 'idle';
        if (/wait|permission|input|block/i.test(s.status || '') && a.act?.kind !== 'wait')
          a.act = { kind: 'wait', detail: a.act?.detail ? `Needs your OK: ${a.act.detail}` : 'Waiting for you', at: s.statusUpdatedAt || now };
      } else {
        a.open = it.parent ? live.has(it.parent) : false;
        const quiet = now - a.lastAt;
        a.busy = !it.ended && quiet < (a.pending.size ? 600e3 : 120e3);
      }
      if (a.busy && !a.act) a.think(a.lastAt);
    }
  }

  row(it, r) {
    const a = it.agent;
    const t = Date.parse(r.timestamp) || a.lastAt;
    if (r.cwd) a.cwd = r.cwd;
    if (!it.parent) {
      if (r.type === 'custom-title') a.title = r.customTitle;
      else if (r.type === 'ai-title' && !a.title) a.title = r.aiTitle || '';
    }
    if (r.type !== 'user' && r.type !== 'assistant') return;
    const m = r.message;
    if (!m || (r.isSidechain && !it.parent)) return;
    a.touch(t);
    if (!a.startedAt) a.startedAt = t;
    const parts = Array.isArray(m.content) ? m.content : [{ type: 'text', text: m.content }];

    if (r.type === 'user') {
      for (const p of parts) {
        if (p.type === 'tool_result') a.finish(t, p.tool_use_id, p.is_error);
        else if (p.type === 'text' && !r.isMeta) {
          const text = String(p.text || '').replace(/<(system-reminder|command-\w+|local-command-\w+)>[\s\S]*?<\/\1>/g, '').trim();
          if (/^\[Request interrupted/.test(text)) { it.ended = true; a.done(t); continue; }
          if (text) { it.ended = false; a.user(t, text); }
        }
      }
      return;
    }
    if (m.model && !m.model.startsWith('<')) a.model = m.model;
    if (m.usage && !it.msgs.has(m.id)) {
      it.msgs.add(m.id);
      const u = m.usage;
      a.context = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
      a.outTokens += u.output_tokens || 0;
    }
    it.ended = false;
    for (const p of parts) {
      if (p.type === 'text') a.say(t, p.text);
      else if (p.type === 'tool_use') { a.start(t, p.id, classifyTool(p.name, p.input)); this.plan(a, p); }
    }
    // One reply is stored as several rows, all carrying its final stop reason.
    if (m.stop_reason === 'end_turn' && parts.some((p) => p.type === 'text')) { it.ended = true; a.done(t); }
  }

  // Today's numbers for the recap, read separately from the live view.
  today(it, clock) {
    it.day ??= new DayLog(it.file, (T, r, s) => this.count(it, T, r, s), it.agent.cwd);
    return it.day.read(clock);
  }

  count(it, T, r, s) {
    const m = r.message, t = Date.parse(r.timestamp);
    if ((r.type !== 'user' && r.type !== 'assistant') || !m || !t || r.isCompactSummary || (r.isSidechain && !it.parent)) return;
    if (r.cwd) { T.where = r.cwd; T.home ||= r.cwd; }
    const parts = Array.isArray(m.content) ? m.content : [{ type: 'text', text: m.content }];
    s.asks ??= new Set(); s.edits ??= new Map(); s.shells ??= new Set(); s.fresh ??= true;   // fresh: this turn's end has not been counted yet

    if (r.type === 'user') {
      const results = parts.filter((p) => p.type === 'tool_result');
      if (results.length) T.beat(t);
      for (const p of results) {
        s.asks.delete(p.tool_use_id);
        if (!p.is_error) T.file(t, s.edits.get(p.tool_use_id));
        s.edits.delete(p.tool_use_id);
        // Newer logs name the files a command changed. "shared" means someone else may have changed them.
        const d = r.toolUseResult?.bashEditDiff;
        if (d && !d.shared && !d.unavailable) for (const f of d.changedFiles || []) T.file(t, f);
        else if (d?.shared ? d.changedFiles?.length : s.shells.has(p.tool_use_id)) T.unnamed(t);
        s.shells.delete(p.tool_use_id);
      }
      for (const p of parts) {
        if (p.type !== 'text') continue;
        const text = String(p.text || '').trim();
        if (/^\[Request interrupted/.test(text)) { T.end(t, false); s.asks.clear(); s.from = 0; continue; }
        if (results.length) continue;
        if (!/^Stop hook feedback/.test(text)) s.fresh = true;   // a stop hook only sends the same turn on
        const typed = !r.isMeta && r.origin?.kind !== 'task-notification' && text.replace(/<(system-reminder|command-\w+|local-command-\w+)>[\s\S]*?<\/\1>/g, '').trim();
        if (typed) { T.begin(t); s.asks.clear(); } else if (T.on) T.beat(t); else s.from = t;   // may or may not set the agent off
      }
      if (T.on && s.asks.size) T.held = true;
      return;
    }
    if (!T.on) T.begin(s.from && t >= s.from && t - s.from <= GAP ? s.from : t);
    s.from = 0;
    T.beat(t);
    if (r.isApiErrorMessage) { T.end(t, false); return; }
    for (const p of parts) {
      if (p.type !== 'tool_use') continue;
      const { kind } = classifyTool(p.name, p.input);
      if (SHELL.test(p.name)) { T.command(t, kind === 'test'); if (kind === 'edit') s.shells.add(p.id); }
      else if (kind === 'edit') s.edits.set(p.id, p.input?.file_path || p.input?.notebook_path);
      else if (kind === 'wait') s.asks.add(p.id);
    }
    if (s.asks.size) T.held = true;   // the clock stops while a question waits for the user
    if (m.stop_reason === 'end_turn' && parts.some((p) => p.type === 'text')) { T.end(t, s.fresh); s.fresh = false; }
  }

  plan(a, { name, input = {} }) {
    if (name === 'TodoWrite' && Array.isArray(input.todos))
      a.plan = input.todos.map((x) => ({ text: clip(x.content, 80), done: x.status === 'completed', now: x.status === 'in_progress' }));
    if (!/update_plan$/.test(name)) return;
    if (Array.isArray(input.items))
      a.plan = input.items.map((x) => ({ text: clip(x.content, 80), done: x.status === 'completed', now: x.status === 'in_progress' }));
    else if (a.plan) {
      for (const n of input.done || []) if (a.plan[n - 1]) Object.assign(a.plan[n - 1], { done: true, now: false });
      if (input.start && a.plan[input.start - 1]) a.plan[input.start - 1].now = true;
      if (input.advance) {
        for (const x of a.plan) if (x.now) { x.now = false; x.done = true; }
        const next = a.plan.find((x) => !x.done); if (next) next.now = true;
      }
    }
  }
}
