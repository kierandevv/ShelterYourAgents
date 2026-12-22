import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { classifyCommand, classifyTool, redact } from '../server/classify.js';
import { ClaudeSource } from '../server/sources/claude.js';
import { CodexSource, readScript } from '../server/sources/codex.js';
import { AntigravitySource } from '../server/sources/antigravity.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'vault-'));
const put = (f, rows) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.appendFileSync(f, rows.map((r) => JSON.stringify(r) + '\n').join('')); };
const at = (s = 0) => new Date(Date.now() + s * 1000).toISOString();
const run = (src) => { src.discover(0); src.poll(Date.now()); return [...src.items.values()].map((i) => i.agent); };

test('commands go to the right room', () => {
  const kind = (c) => classifyCommand(c).kind;
  assert.equal(kind('npm test'), 'test');
  assert.equal(kind('cd /x && git status'), 'read');
  assert.equal(kind('curl https://example.com'), 'web');
  assert.equal(kind('npm run build'), 'run');
  assert.equal(kind("cat > a.txt <<'E'\nnpm test\nE\nnode b.js"), 'read');   // the heredoc's text is ignored
  assert.equal(classifyCommand('if ($f.exists) { Set-Content Plane.cpp $x }').detail, 'Editing Plane.cpp');
  assert.equal(classifyTool('Edit', { file_path: 'C:\\a\\b.ts' }).detail, 'Editing b.ts');
  assert.equal(classifyTool('AskUserQuestion', { questions: [{ question: 'Which?' }] }).kind, 'wait');
});

test('secrets are masked', () => {
  assert.ok(!redact('export API_KEY=abcd1234efgh').includes('abcd1234'));
  assert.ok(!redact('Authorization: Bearer abcdefghijklmnop').includes('abcdefgh'));
  assert.ok(!redact('sk-ant-REDACTED').includes('abcdefghijkl'));
});

test('codex scripts are unwrapped', () => {
  assert.deepEqual(readScript('text(await tools.apply_patch(`*** Begin Patch\n*** Update File: src/Plane.h\n`))'), { kind: 'edit', detail: 'Editing Plane.h' });
  assert.equal(readScript('await tools.exec_command({cmd:"npm run build"})').detail, 'npm run build');
  assert.equal(readScript('await eval(load("s"))(`Get-Content AGENTS.md`)').kind, 'read');
  assert.equal(readScript('await tools.write_stdin({session_id:1})'), null);
});

test('a Claude session: working, then a question, then finished', () => {
  const home = tmp(), f = path.join(home, 'projects', 'p', 's1.jsonl'), src = new ClaudeSource(() => {}, home);
  const say = (content, stop = 'tool_use', id = 'm1') => ({ type: 'assistant', timestamp: at(), cwd: 'C:\\code\\app', message: { id, model: 'claude-x', content, stop_reason: stop, usage: { input_tokens: 5, cache_read_input_tokens: 95, output_tokens: 7 } } });
  put(f, [{ type: 'user', timestamp: at(), message: { content: 'Fix it' } }, say([{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'npm run build' } }])]);
  let [a] = run(src); assert.equal(a.status(), 'working'); assert.equal(a.act.kind, 'run'); assert.equal(a.view().project, 'app'); assert.equal(a.context, 100);
  put(f, [{ type: 'user', timestamp: at(), message: { content: [{ type: 'tool_result', tool_use_id: 't1' }] } }, say([{ type: 'tool_use', id: 't2', name: 'AskUserQuestion', input: { questions: [{ question: 'Which?' }] } }], 'tool_use', 'm2')]);
  [a] = run(src); assert.equal(a.status(), 'waiting');
  put(f, [{ type: 'user', timestamp: at(), message: { content: [{ type: 'tool_result', tool_use_id: 't2' }] } }, say([{ type: 'text', text: 'Done.' }], 'end_turn', 'm3')]);
  [a] = run(src); assert.equal(a.status(), 'idle'); assert.equal(a.outTokens, 21);
});

test('a half-written line is picked up once it is complete', () => {
  const home = tmp(), f = path.join(home, 'projects', 'p', 's1.jsonl'), src = new ClaudeSource(() => {}, home);
  put(f, [{ type: 'user', timestamp: at(), message: { content: 'One' } }]); run(src);
  const row = JSON.stringify({ type: 'user', timestamp: at(), message: { content: 'Two é' } });
  fs.appendFileSync(f, row.slice(0, 30)); assert.equal(run(src)[0].prompt, 'One');
  fs.appendFileSync(f, row.slice(30) + '\n'); assert.equal(run(src)[0].prompt, 'Two é');
});

test('a Codex session starts and finishes', () => {
  const home = tmp(), id = '01a29ebd-e4d9-7380-b765-5941b67ce4a0', f = path.join(home, 'sessions', '2026', '01', '02', `rollout-x-${id}.jsonl`), src = new CodexSource(() => {}, home);
  const row = (type, payload) => ({ timestamp: at(), type, payload });
  put(path.join(home, 'session_index.jsonl'), [{ id, thread_name: 'Port it' }]);
  put(f, [row('session_meta', { id, cwd: 'C:\\code\\eng' }), row('event_msg', { type: 'task_started' }), row('response_item', { type: 'custom_tool_call', name: 'exec', call_id: 'c', input: 'tools.exec_command({cmd:"cargo test"})' })]);
  let [a] = run(src); assert.equal(a.title, 'Port it'); assert.equal(a.status(), 'working'); assert.equal(a.act.kind, 'test');
  put(f, [row('event_msg', { type: 'task_complete' })]); [a] = run(src); assert.equal(a.status(), 'idle');
});

test('reading Antigravity leaves no files behind', () => {
  const home = tmp(), dir = path.join(home, 'conversations'); fs.mkdirSync(dir);
  let db = new DatabaseSync(path.join(home, 'conversation_summaries.db'));
  db.exec("PRAGMA journal_mode=WAL; CREATE TABLE conversation_summaries (conversation_id, title, preview, status, agent_name, parent_conversation_id, workspace_uris, killed, last_modified_time); INSERT INTO conversation_summaries VALUES ('c1','Maps','','CASCADE_RUN_STATUS_IDLE','','','[\"file:///c%3A/code/atlas\"]',0,'')"); db.close();
  const meta = Buffer.concat([Buffer.from([0x0a, 6, 0x08]), varint(Math.floor(Date.now() / 1000)), field(4, Buffer.concat([field(1, 'id'), field(2, 'search_web'), field(3, '{"query":"tiles"}')]))]);
  db = new DatabaseSync(path.join(dir, 'c1.db')); db.exec('PRAGMA journal_mode=WAL; CREATE TABLE steps (idx INTEGER, step_type INTEGER, status INTEGER, metadata BLOB, step_payload BLOB)'); db.prepare('INSERT INTO steps VALUES (0,132,2,?,NULL)').run(meta); db.close();
  const before = fs.readdirSync(home, { recursive: true }).sort(), [a] = run(new AntigravitySource(() => {}, home));
  assert.equal(a.act.kind, 'web'); assert.equal(a.act.detail, 'tiles'); assert.equal(a.status(), 'working'); assert.equal(a.view().project, 'atlas');
  assert.deepEqual(fs.readdirSync(home, { recursive: true }).sort(), before);
});

function varint(n) { const b = []; while (n > 127) { b.push((n % 128) | 128); n = Math.floor(n / 128); } b.push(n); return Buffer.from(b); }
function field(n, v) { const b = Buffer.from(v); return Buffer.concat([Buffer.from([(n << 3) | 2]), varint(b.length), b]); }
