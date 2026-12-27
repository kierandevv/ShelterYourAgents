import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Agent } from '../agent.js';
import { Tail, headRow } from '../tail.js';
import { DayLog } from '../recap.js';
import { classifyTool, classifyCommand, clip, SHELL } from '../classify.js';

const ID = /([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.jsonl$/;

// Codex wraps most tool calls in a small script: tools.exec_command({cmd: "..."}).
export function readScript(src) {
  const s = String(src || '');
  const files = [...s.matchAll(/\*\*\* (?:Update|Add|Delete) File: ([^\n\\`]+)/g)].map((m) => m[1].trim());
  if (files.length) {
    const first = files[0].split(/[\\/]/).pop();
    return { kind: 'edit', detail: `Editing ${first}${files.length > 1 ? ` +${files.length - 1} more` : ''}` };
  }
  // Either cmd: "..." or a stored helper called with the command: eval(load("s"))(`...`)
  const cmd = s.match(/\bcmd:\s*(["'`])([\s\S]*?)(?<!\\)\1/) || s.match(/\)\)\(\s*(["'`])([\s\S]*?)(?<!\\)\1/);
  if (cmd) return classifyCommand(cmd[2].replace(/\\n/g, '\n').replace(/\\(["'`\\])/g, '$1'));
  const tool = [...s.matchAll(/tools\.(\w+)/g)].map((m) => m[1]).find((n) => n !== 'write_stdin');
  if (tool) return classifyTool(tool.split('__').pop() || tool);
  return /write_stdin/.test(s) ? null : { kind: 'run', detail: 'Running a script' };
}

export class CodexSource {
  constructor(emit, home = process.env.CODEX_HOME || path.join(os.homedir(), '.codex')) {
    this.home = home; this.emit = emit; this.items = new Map(); this.names = new Map();
    this.index = new Tail(path.join(home, 'session_index.jsonl'));
  }

  discover(since) {
    this.index.read((r) => this.names.set(r.id, r.thread_name));
    const root = path.join(this.home, 'sessions');
    let files; try { files = fs.readdirSync(root, { recursive: true }); } catch { return; }
    for (const rel of files) {
      const id = rel.match(ID)?.[1];
      if (!id) continue;
      const file = path.join(root, rel);
      let st; try { st = fs.statSync(file); } catch { continue; }
      const it = this.items.get(id);
      if (it) { it.mtime = st.mtimeMs; continue; }
      if (st.mtimeMs < since) continue;
      const meta = headRow(file)?.payload || {};
      const a = new Agent('codex', id, this.emit);
      a.cwd = meta.cwd || '';
      a.startedAt = Date.parse(meta.timestamp) || st.birthtimeMs;
      const sub = meta.source?.subagent;
      const parent = meta.parent_thread_id || sub?.thread_spawn?.parent_thread_id;
      if (parent) a.parent = `codex:${parent}`;
      const guardian = sub?.other === 'guardian' || meta.thread_source === 'guardian_review';
      if (guardian) a.title = 'Safety reviewer';
      this.items.set(id, { id, file, agent: a, guardian, tail: new Tail(file), mtime: st.mtimeMs, running: false });
    }
  }

  poll(now) {
    for (const it of this.items.values()) {
      const a = it.agent;
      it.tail.read((r) => this.row(it, r));
      if (!it.guardian && this.names.has(it.id)) a.title = this.names.get(it.id);
      if (!a.lastAt) a.lastAt = it.mtime;
      a.busy = it.running && now - a.lastAt < 900e3;
      a.open = now - a.lastAt < 1800e3;
      if (a.busy && !a.act) a.think(a.lastAt);
    }
  }

  row(it, r) {
    const a = it.agent;
    const p = r.payload || {};
    const t = Date.parse(r.timestamp) || a.lastAt;
    a.touch(t);
    if (r.type === 'turn_context') { a.cwd = p.cwd || a.cwd; a.model = p.model || a.model; }
    else if (r.type === 'event_msg') this.event(it, a, p, t);
    else if (r.type === 'response_item') this.item(it, a, p, t);
  }

  // Today's numbers for the recap, read separately from the live view.
  today(it, clock) {
    it.day ??= new DayLog(it.file, (T, r, s) => this.count(T, r, s), it.agent.cwd);
    return it.day.read(clock);
  }

  count(T, r, s) {
    const p = r.payload || {}, t = Date.parse(r.timestamp), call = /^(custom_tool|function)_call$/.test(p.type || '');
    if (!t) return;
    if (r.type === 'turn_context' && p.cwd) T.where = p.cwd;
    s.asks ??= new Set();
    if (p.type === 'task_started') { s.seen = true; s.asks.clear(); T.begin(t); return; }
    if (p.type === 'task_complete' || p.type === 'turn_aborted') {
      if (T.on || !s.seen) T.end(t, p.type === 'task_complete');
      s.seen = true; s.asks.clear(); return;
    }
    if (T.on || (!s.seen && (call || p.type === 'reasoning'))) T.beat(t);   // not seen: reading began inside a turn
    if (/_call_output$/.test(p.type || '')) s.asks.delete(p.call_id);
    if (p.type !== 'token_count') s.asks.delete('ok');

    if (/approval_request|request_user_input|elicitation_request/.test(r.type === 'event_msg' && p.type || '')) s.asks.add('ok');
    else if (p.type === 'item_completed' && p.item?.type === 'CommandExecution') {
      if (p.item.source === 'unified_exec_interaction') return;   // only looks in on a running command
      const { kind } = classifyCommand((p.item.parsed_cmd || []).map((c) => c.cmd || '').join('\n') || [p.item.command].flat().pop());
      T.command(t, kind === 'test');
      if (kind === 'edit') T.unnamed(t);
    } else if (p.type === 'item_completed' && p.item?.type === 'FileChange') {
      if (p.item.status === 'completed') for (const f of Object.keys(p.item.changes || {})) T.file(t, f);
    } else if (p.type === 'patch_apply_end') { if (p.success) for (const f of Object.keys(p.changes || {})) T.file(t, f); }
    else if (call) {   // only used where the log has no finished-command rows
      let input = {}; try { input = JSON.parse(p.arguments || '{}'); } catch { /* free-form input */ }
      const c = p.name === 'exec' && p.type === 'custom_tool_call' ? /exec_command|\)\)\(/.test(p.input) && readScript(p.input) : SHELL.test(p.name) && classifyTool(p.name, input);
      if (c) T.command(t, c.kind === 'test', 'calls');
      if (p.name === 'request_user_input') s.asks.add(p.call_id);
    }
    if (T.on && s.asks.size) T.held = true;
  }

  event(it, a, p, t) {
    if (p.type === 'task_started') {
      it.running = true; a.contextMax = p.model_context_window || a.contextMax;
      if (it.guardian) a.start(t, null, { kind: 'test', detail: 'Checking an action is safe' }); else a.think(t);
    } else if (p.type === 'task_complete' || p.type === 'turn_aborted') { it.running = false; a.done(t); }
    else if (p.type === 'token_count' && p.info) {
      a.context = p.info.last_token_usage?.total_tokens || a.context;
      a.contextMax = p.info.model_context_window || a.contextMax;
      a.outTokens = p.info.total_token_usage?.output_tokens || a.outTokens;
    } else if (/approval_request|request_user_input|elicitation_request/.test(p.type || ''))
      a.start(t, null, { kind: 'wait', detail: 'Needs your OK to continue' });
    else if (p.type === 'item_completed' && p.item?.type === 'UserMessage' && !it.guardian) {
      const text = (p.item.content || []).map((c) => c.text || '').join(' ').trim();
      if (text) a.user(t, text);
    }
  }

  item(it, a, p, t) {
    if (p.type === 'message') {
      if (p.role === 'assistant' && !it.guardian) a.say(t, (p.content || []).map((c) => c.text || '').join(' '));
    } else if (p.type === 'custom_tool_call' || p.type === 'function_call') {
      if (p.name === 'wait' || p.name === 'write_stdin') {   // still on the same job
        if (a.tool) { a.act = a.tool; a.pending.set(p.call_id, a.tool); }
        return;
      }
      if (p.name === 'exec' && p.type === 'custom_tool_call') {
        const c = readScript(p.input);
        if (c) a.start(t, p.call_id, c);
        else if (a.tool) { a.act = a.tool; a.pending.set(p.call_id, a.tool); }
        return;
      }
      let input = {}; try { input = JSON.parse(p.arguments || '{}'); } catch { /* free-form input */ }
      if (p.name === 'apply_patch') return a.start(t, p.call_id, readScript(p.input || input.input));
      a.start(t, p.call_id, classifyTool(p.name, input));
      if (p.name === 'update_plan' && Array.isArray(input.plan))
        a.plan = input.plan.map((x) => ({ text: clip(x.step, 80), done: x.status === 'completed', now: x.status === 'in_progress' }));
    } else if (p.type === 'web_search_call')
      a.start(t, null, { kind: 'web', detail: clip(p.action?.query || 'Searching the web') });
    else if (/_call_output$/.test(p.type || '')) a.finish(t, p.call_id);
  }
}
