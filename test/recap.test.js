import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ClaudeSource } from '../server/sources/claude.js';
import { CodexSource } from '../server/sources/codex.js';
import { AntigravitySource } from '../server/sources/antigravity.js';
import { Recap } from '../server/recap.js';
import { demoRecap, duration } from '../public/js/recap.js';

const MIN = 6e4, DAY = new Date(2026, 2, 10).getTime(), NOON = DAY + 720 * MIN;   // a day far from any clock change
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'recap-'));
const put = (f, rows) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.appendFileSync(f, rows.map((r) => `${JSON.stringify(r)}\n`).join('')); };
const iso = (min) => new Date(DAY + min * MIN).toISOString();   // minutes after midnight; below zero is yesterday

const CWD = 'C:\\code\\app';
const user = (min, text, more) => ({ type: 'user', timestamp: iso(min), cwd: CWD, message: { content: text }, ...more });
const result = (min, id, more) => ({ type: 'user', timestamp: iso(min), cwd: CWD, message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: !!more?.failed }] }, toolUseResult: more?.diff && { bashEditDiff: more.diff } });
let n = 0;
const reply = (min, content, stop = 'tool_use', cwd = CWD) => ({ type: 'assistant', timestamp: iso(min), cwd, message: { id: `m${n++}`, model: 'claude-x', content, stop_reason: stop } });
const use = (min, id, name, input = {}, cwd) => reply(min, [{ type: 'tool_use', id, name, input }], 'tool_use', cwd);
const end = (min) => reply(min, [{ type: 'text', text: 'Done.' }], 'end_turn');

async function look(src, clock = () => NOON) {
  src.discover(0);
  for (const it of src.items.values()) it.mtime = clock();   // the files are written now, but the tests play on another day
  const recap = new Recap([src], clock);
  await recap.sweep();
  return { recap, data: recap.view() };
}
const claude = (files) => { const home = tmp(); for (const [name, rows] of Object.entries(files)) put(path.join(home, 'projects', 'p', name), rows); return { home, src: new ClaudeSource(() => {}, home) }; };

test('turns, time, files and commands of a day, without the gaps between turns', async () => {
  const { src } = claude({ 's.jsonl': [
    user(60, 'One'), use(61, 'a', 'Edit', { file_path: 'C:\\code\\app\\a.js' }), result(62, 'a'), use(63, 'b', 'Bash', { command: 'npm test' }), result(66, 'b'), end(67),   // 7 min
    user(300, 'Two'), use(301, 'c', 'Write', { file_path: 'C:\\code\\app\\a.js' }), result(302, 'c'), use(302, 'd', 'Edit', { file_path: 'C:\\code\\app\\b.js' }), result(303, 'd', { failed: true }),
    use(303, 'e', 'Bash', { command: 'ls' }), result(304, 'e'), end(305),   // 5 min
  ] });
  const { data } = await look(src), [a] = data.agents;
  assert.deepEqual([a.turns, a.activeMs, a.files, a.commands, a.tests], [2, 12 * MIN, 1, 2, 1]);
  assert.equal(a.project, 'app'); assert.equal(data.partial, false); assert.equal(data.day, '2026-03-10');
  assert.equal(data.totals.activeMs, 12 * MIN); assert.deepEqual(data.projects.map((p) => [p.name, p.turns, p.activeMs]), [['app', 2, 12 * MIN]]);
});

test('files changed by a command count when the log names them', async () => {
  const { src } = claude({ 's.jsonl': [user(1, 'Go'),
    use(2, 'a', 'Bash', { command: 'python fix.py' }), result(3, 'a', { diff: { changedFiles: ['C:\\code\\app\\x.js', 'C:\\code\\app\\y.js'] } }), end(4)],
  't.jsonl': [user(1, 'Go'), use(2, 'b', 'Bash', { command: 'node gen.js' }), result(3, 'b', { diff: { changedFiles: ['C:\\code\\app\\z.js'], shared: true } }), end(4)] });
  const { data } = await look(src), of = (id) => data.agents.find((a) => a.id === id);
  assert.deepEqual([of('claude:s').files, of('claude:s').filesAtLeast], [2, false]);
  assert.deepEqual([of('claude:t').files, of('claude:t').filesAtLeast], [0, true]);   // someone else may have changed it
});

test('a helper counts towards its parent, and shared time only once', async () => {
  const { src } = claude({ 's.jsonl': [user(10, 'Go'), use(11, 'a', 'Agent'), result(20, 'a'), end(21)],
    's/subagents/agent-h.jsonl': [user(12, 'Look'), use(13, 'b', 'Bash', { command: 'ls' }), result(14, 'b'), end(25)] });   // 4 min longer than its parent
  const { data } = await look(src);
  assert.equal(data.agents.length, 1);
  const [a] = data.agents; assert.deepEqual([a.id, a.turns, a.commands, a.helpers, a.activeMs], ['claude:s', 1, 1, 1, 15 * MIN]);
  assert.deepEqual([data.totals.agents, data.totals.helpers], [1, 1]);
});

test('a turn crossing midnight only counts from midnight, and the next day starts at zero', async () => {
  const { home, src } = claude({ 's.jsonl': [user(-300, 'Old'), use(-299, 'x', 'Bash', { command: 'ls' }), result(-298, 'x'), end(-297), user(-20, 'Late'), use(-5, 'a', 'Bash', { command: 'ls' }), result(5, 'a'), end(8)] });
  let now = NOON; const { recap, data } = await look(src, () => now);
  assert.deepEqual([data.agents[0].turns, data.agents[0].commands, data.agents[0].activeMs], [1, 0, 8 * MIN]);
  // Still going at the next midnight
  put(path.join(home, 'projects', 'p', 's.jsonl'), [user(1430, 'Again'), use(1435, 'b', 'Bash', { command: 'ls' })]);
  now = DAY + 1436 * MIN; await recap.sweep(); assert.equal(recap.view().agents[0].commands, 1);
  now = DAY + 1441 * MIN; assert.equal(recap.view().agents[0]?.commands ?? 0, 0);
  put(path.join(home, 'projects', 'p', 's.jsonl'), [result(1442, 'b'), end(1443)]);
  now = DAY + 1450 * MIN; await recap.sweep(); const next = recap.view();
  assert.equal(next.day, '2026-03-11'); assert.deepEqual([next.agents[0].turns, next.agents[0].commands, next.agents[0].activeMs], [1, 0, 3 * MIN]);
});

test('unfinished, cut-off and waiting time', async () => {
  const { src } = claude({ 'cut.jsonl': [user(10, 'Go'), use(12, 'a', 'Bash', { command: 'ls' })],
    'back.jsonl': [user(10, 'Go'), use(12, 'a', 'Bash', { command: 'ls' }), user(20, 'Still there?'), end(21)],
    'ask.jsonl': [user(10, 'Go'), use(12, 'a', 'AskUserQuestion'), result(22, 'a'), end(23)],
    'long.jsonl': [user(10, 'Go'), use(12, 'a', 'Bash', { command: 'ls' }), result(300, 'a'), end(301)],
    'stop.jsonl': [user(10, 'Go'), use(12, 'a', 'Bash', { command: 'ls' }), result(13, 'a'), user(13, '[Request interrupted by user]')],
    'live.jsonl': [user(715, 'Go'), use(716, 'a', 'Bash', { command: 'ls' })] });
  src.discover(0); src.live = () => new Map([['live', { status: 'busy' }]]); src.poll(NOON);
  const { data } = await look(src), of = (id) => { const a = data.agents.find((x) => x.id === `claude:${id}`); return [a.turns, a.activeMs / MIN]; };
  assert.deepEqual(of('cut'), [0, 2]);      // nothing after its last sign of life
  assert.deepEqual(of('back'), [1, 3]);     // the silence before the new prompt was not work
  assert.deepEqual(of('ask'), [1, 3]);      // ten minutes waiting for an answer
  assert.deepEqual(of('long'), [1, 3]);     // hours of silence inside a turn
  assert.deepEqual(of('stop'), [0, 3]);     // interrupted, so not finished
  assert.deepEqual(of('live'), [0, 5]);     // working right now, so up to this moment
});

test('a stop hook sends the same turn on, a finished helper starts a new one', async () => {
  const { src } = claude({ 's.jsonl': [user(1, 'Go'), end(2), user(2, 'Stop hook feedback: more', { isMeta: true }), end(4), user(30, '<task-notification>x</task-notification>', { origin: { kind: 'task-notification' } }), end(31)] });
  const { data } = await look(src); assert.deepEqual([data.agents[0].turns, data.agents[0].activeMs], [2, 4 * MIN]);
});

test('worktrees and subfolders belong to their project', async () => {
  const { src } = claude({ 's.jsonl': [user(1, 'Go', { cwd: 'C:\\code\\app\\.claude\\worktrees\\w1' }), use(2, 'a', 'Bash', { command: 'ls' }, 'C:\\code\\app\\.claude\\worktrees\\w1\\src')],
    't.jsonl': [user(1, 'Go'), use(2, 'b', 'Bash', { command: 'ls' }, 'C:\\code\\app\\src'), use(4, 'c', 'Bash', { command: 'ls' }, 'C:\\code\\other')] });
  const { data } = await look(src);
  assert.deepEqual(data.projects.map((p) => [p.name, p.agents, p.activeMs / MIN]), [['app', 2, 2], ['other', 1, 2]]);
});

test('a big log is read from the start of the day, not just its end', async () => {
  const pad = 'x'.repeat(20000), rows = [];
  for (let i = 0; i < 400; i++) rows.push(user(-4000 + i * 5, pad), end(-3999 + i * 5));
  for (let i = 0; i < 200; i++) rows.push(user(1 + i * 3, pad), end(2 + i * 3));
  const { src } = claude({ 's.jsonl': rows }), { data } = await look(src), day = src.items.values().next().value.day;
  assert.deepEqual([data.agents[0].turns, data.agents[0].activeMs], [200, 200 * MIN]); assert.equal(data.partial, false);
  const reader = new day.constructor(day.file, () => {}); reader.tally.day = DAY;
  const fd = await fs.promises.open(day.file); const { size } = await fd.stat(), at = await reader.seek(fd, size, DAY); await fd.close();
  assert.ok(at > size / 2 && at < size * 0.7, 'yesterday is skipped');
});

test('says so when part of the day is missing', async () => {
  const { home, src } = claude({ 's.jsonl': [user(1, 'Go')] }), f = path.join(home, 'projects', 'p', 's.jsonl');
  src.discover(0); src.items.get(f).mtime = NOON;
  const before = new Recap([src], () => NOON).view(); assert.deepEqual([before.partial, before.reading, before.agents[0].reading], [true, 1, true]);
  fs.appendFileSync(f, '{"broken\n'); put(f, [end(2)]);
  const { data } = await look(src); assert.deepEqual([data.partial, data.unread, data.agents[0].unread, data.agents[0].turns], [true, 1, true, 1]);
});

test('titles stay masked', async () => {
  const { src } = claude({ 's.jsonl': [{ type: 'custom-title', customTitle: 'Use password=hunter2222' }, user(1, 'Go'), end(2)] }); src.discover(0); src.poll(NOON);
  const { data } = await look(src); assert.ok(!JSON.stringify(data).includes('hunter2222'));
});

test('a Codex day: finished, aborted, a reviewer, commands and patches', async () => {
  const home = tmp(), id = '01a29ebd-e4d9-7380-b765-5941b67ce4a0', kid = '01a29ebd-e4d9-7380-b765-5941b67ce4a1', dir = path.join(home, 'sessions', '2026', '03', '10');
  const row = (min, type, payload) => ({ timestamp: iso(min), type, payload }), ev = (min, type, more) => row(min, 'event_msg', { type, ...more });
  const cmd = (min, c) => ev(min, 'item_completed', { item: { type: 'CommandExecution', source: 'unified_exec_startup', command: ['pwsh', '-Command', c], parsed_cmd: [{ cmd: c }] } });
  put(path.join(dir, `rollout-a-${id}.jsonl`), [row(0, 'session_meta', { id, cwd: 'C:\\code\\eng' }), ev(10, 'task_started'), row(10, 'response_item', { type: 'custom_tool_call', name: 'exec', call_id: 'c', input: 'tools.exec_command({cmd:"cargo test"})' }), cmd(12, 'cargo test'), cmd(12, 'git status'),
    ev(13, 'item_completed', { item: { type: 'FileChange', status: 'completed', changes: { 'C:\\code\\eng\\a.rs': {} } } }), ev(15, 'task_complete'), ev(100, 'thread_settings_applied'), ev(200, 'task_started'), ev(203, 'turn_aborted')]);
  put(path.join(dir, `rollout-b-${kid}.jsonl`), [row(14, 'session_meta', { id: kid, cwd: 'C:\\code\\eng', parent_thread_id: id, source: { subagent: { other: 'guardian' } } }), ev(14, 'task_started'), ev(16, 'task_complete')]);
  const { data } = await look(new CodexSource(() => {}, home)); assert.equal(data.agents.length, 1);
  const [a] = data.agents; assert.deepEqual([a.turns, a.activeMs / MIN, a.commands, a.tests, a.files, a.helpers], [1, 9, 2, 1, 1, 1]);
});

test('a Gemini day', async () => {
  const home = tmp(), dir = path.join(home, 'conversations'); fs.mkdirSync(dir);
  let db = new DatabaseSync(path.join(home, 'conversation_summaries.db'));
  db.exec("CREATE TABLE conversation_summaries (conversation_id, title, preview, status, agent_name, parent_conversation_id, workspace_uris, killed, last_modified_time); INSERT INTO conversation_summaries VALUES ('c1','Maps','','','','','[\"file:///c%3A/code/atlas\"]',0,'')"); db.close();
  const time = (f, min) => field(f, Buffer.concat([Buffer.from([8]), varint((DAY + min * MIN) / 1000)]));
  const tool = (name, input) => field(4, Buffer.concat([field(1, 'id'), field(2, name), field(3, JSON.stringify(input))]));
  db = new DatabaseSync(path.join(dir, 'c1.db')); db.exec('CREATE TABLE steps (idx INTEGER, step_type INTEGER, status INTEGER, metadata BLOB, step_payload BLOB)');
  const add = db.prepare('INSERT INTO steps VALUES (?,?,3,?,?)'); let i = 0;
  const step = (type, a, b, extra = Buffer.alloc(0), p = null) => add.run(i++, type, Buffer.concat([time(1, a), time(8, b), extra]), p);
  step(14, -200, -200); step(132, -199, -198, tool('run_command', { CommandLine: 'ls' }));
  step(14, 30, 30); step(132, 31, 33, tool('run_command', { CommandLine: 'npm test' })); step(132, 33, 34, tool('write_to_file', { TargetFile: 'C:\\code\\atlas\\m.js' })); step(15, 34, 36, undefined, field(20, field(1, 'Done')));
  db.close();
  const { data } = await look(new AntigravitySource(() => {}, home)), [a] = data.agents;
  assert.deepEqual([a.turns, a.activeMs / MIN, a.commands, a.tests, a.files, a.project], [1, 6, 1, 1, 1, 'atlas']);
});

test('demo numbers add up', () => {
  const d = demoRecap([{ id: 'claude:1', provider: 'claude', title: 'A', project: 'p', status: 'idle', parent: null }, { id: 'claude:2', provider: 'claude', title: 'B', project: 'p', status: 'idle', parent: 'claude:1' }]);
  assert.deepEqual([d.totals.agents, d.totals.helpers, d.agents.length, d.projects.length], [1, 1, 1, 1]); assert.equal(d.projects[0].activeMs, d.totals.activeMs);
  assert.deepEqual([0, 2e4, 45 * MIN, 60 * MIN, 125 * MIN].map(duration), ['no time', 'under a minute', '45 min', '1 h', '2 h 5 min']);
});

function varint(v) { const b = []; while (v > 127) { b.push((v % 128) | 128); v = Math.floor(v / 128); } b.push(v); return Buffer.from(b); }
function field(f, v) { const b = Buffer.from(v); return Buffer.concat([Buffer.from([...varint((f << 3) | 2)]), varint(b.length), b]); }
