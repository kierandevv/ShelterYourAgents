import { clip, redact } from './classify.js';

const LOG_MAX = 80;

// One dweller: the live state of a single session, whichever tool runs it.
export class Agent {
  constructor(provider, id, emit) {
    this.provider = provider;
    this.id = `${provider}:${id}`;
    this.emit = emit;
    this.title = '';
    this.cwd = '';
    this.model = '';
    this.parent = null;      // id of the agent that spawned this one
    this.startedAt = 0;
    this.lastAt = 0;
    this.busy = false;
    this.open = false;       // its app or process is still running
    this.act = null;         // { kind, detail, at } right now
    this.tool = null;        // last real tool use, so quick thoughts don't move it
    this.context = 0;        // tokens currently in the context window
    this.contextMax = 0;
    this.outTokens = 0;      // tokens written, as far as the log was read
    this.limit = null;       // weekly limit used, in percent (Codex)
    this.plan = null;        // [{ text, done, now }]
    this.prompt = '';
    this.pending = new Map();
    this.log = [];
  }

  touch(t) { if (t > this.lastAt) this.lastAt = t; }

  write(t, type, text, kind) {
    text = clip(redact(text), 260);
    if (!text) return;
    const e = { t, agent: this.id, type, kind, text };
    this.log.push(e);
    if (this.log.length > LOG_MAX) this.log.shift();
    this.emit(e);
  }

  user(t, text) {
    this.prompt = clip(redact(text), 200);
    this.write(t, 'user', text);
    this.pending.clear();
    this.think(t);
  }

  say(t, text) { this.write(t, 'say', text); }

  think(t) { this.act = { kind: 'think', detail: 'Thinking', at: t }; }

  start(t, callId, { kind, detail }) {
    detail = redact(detail);
    this.act = { kind, detail, at: t };
    if (kind !== 'wait') this.tool = this.act;
    if (callId) this.pending.set(callId, this.act);
    this.write(t, 'tool', detail, kind);
  }

  finish(t, callId, failed) {
    const was = this.pending.get(callId);
    this.pending.delete(callId);
    if (failed && was) this.write(t, 'error', `Failed: ${was.detail}`, was.kind);
    const left = [...this.pending.values()].pop();
    if (left) this.act = left; else this.think(t);
  }

  done(t) {
    this.pending.clear();
    this.act = null;
    this.write(t, 'done', 'Finished its turn');
  }

  status() {
    if (!this.busy) return 'idle';
    return this.act?.kind === 'wait' ? 'waiting' : 'working';
  }

  view() {
    const { id, provider, model, parent, startedAt, lastAt, open, act, tool, context, contextMax, outTokens, limit, plan, prompt, cwd } = this;
    const project = cwd.replace(/^\\\\\?\\/, '').replace(/[\\/]+$/, '').split(/[\\/]/).pop() || '';
    return {
      id, provider, model, parent, startedAt, lastAt, open, context, contextMax, outTokens, limit, plan, prompt, project, cwd,
      title: this.title || this.prompt || 'Untitled session',
      status: this.status(),
      act: this.busy ? act : null,
      tool: this.busy ? tool : null,
    };
  }
}
