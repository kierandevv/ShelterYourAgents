import test from 'node:test';
import assert from 'node:assert/strict';
import { Alerts, Watcher, wording } from '../public/js/alerts.js';
import { grouped, matches } from '../public/js/roster.js';

const T = 1e12;
const agent = (status, more = {}) => ({ id: 'claude:1', provider: 'claude', title: 'Fix login', project: 'shop', parent: null, status, lastAt: T, act: status === 'idle' ? null : status === 'waiting' ? { kind: 'wait', detail: 'Which one?', at: T } : { kind: 'run', detail: 'npm test', at: T }, ...more });
const kinds = (news) => news.map((n) => n.kind);

test('only real changes are news', () => {
  const w = new Watcher(), see = (list, t) => kinds(w.update(list, t));
  assert.deepEqual(see([agent('waiting')], T), [], 'first load');
  assert.deepEqual(see([agent('waiting')], T + 1), [], 'reconnect');
  assert.deepEqual(see([], T + 2), []); assert.deepEqual(see([agent('waiting')], T + 3), [], 'back after a gap');
  assert.deepEqual(see([agent('working')], T + 4), []);
  assert.deepEqual(see([agent('waiting')], T + 20e3), [], 'the very same question again');
  assert.deepEqual(see([agent('waiting', { act: { detail: 'And now?', at: T + 9 } })], T + 21e3), ['waiting'], 'a new question');
  assert.deepEqual(see([agent('working')], T + 22e3), []);
  assert.deepEqual(see([agent('waiting', { act: { detail: 'And now?', at: T + 10 } })], T + 23e3), [], 'a quick repeat');
  assert.deepEqual(see([agent('working')], T + 40e3), []);
  assert.deepEqual(see([agent('waiting', { act: { detail: 'And now?', at: T + 11 } })], T + 41e3), ['waiting']);
  assert.deepEqual(see([agent('idle')], T + 42e3), [], 'answered or cancelled, not finished');
  assert.deepEqual(see([agent('idle'), agent('waiting', { id: 'codex:2' })], T + 43e3), ['waiting'], 'someone new who asks at once');
});

test('only top-level agents finish, and silence is not called finished', () => {
  const run = (a, now) => { const w = new Watcher(); w.update([{ ...a, status: 'working' }], T); return w.update([a], now); };
  assert.deepEqual(kinds(run(agent('idle', { parent: 'claude:0' }), T)), []);
  assert.deepEqual(wording(run(agent('idle'), T)[0], 'Claude'), { title: 'Fix login has finished', body: 'Claude, shop' });
  assert.equal(wording(run(agent('idle'), T + 9e5)[0], 'Claude').title, 'Fix login has gone quiet');
});

function page({ permission = 'default', answer = 'granted', secure = true, saved = {} } = {}) {
  const made = [], opened = [], asked = [];
  class Notification { static permission = permission; static async requestPermission() { asked.push(1); return (Notification.permission = answer); } constructor(title, o) { Object.assign(this, { title }, o); made.push(this); } close() { this.closed = true; } }
  const win = { isSecureContext: secure, Notification, addEventListener() {}, focus() { win.focused = true; } };
  const store = { get: (k, d) => saved[k] ?? d, set: (k, v) => { saved[k] = v; } };
  return { win, saved, made, opened, asked, alerts: new Alerts({ store, win, open: (id) => opened.push(id), name: () => 'Claude' }) };
}

test('notifications are off until asked for, then open the agent', async () => {
  const p = page(), { alerts } = p; alerts.update([agent('working')]); alerts.update([agent('waiting')]);
  assert.equal(p.made.length + p.asked.length, 0); assert.equal(alerts.notifying || alerts.on.sound, false);
  await alerts.setNotify(true); assert.equal(alerts.notifying, true); assert.equal(p.saved.notify, true); assert.equal(p.made.length, 1, 'only the confirmation');
  alerts.update([agent('working')]); alerts.update([agent('waiting', { act: { detail: 'Ship it?', at: T + 5 } })]);
  const n = p.made[1]; assert.equal(n.title, 'Fix login needs you'); assert.match(n.body, /^Ship it\?/);
  n.onclick(); assert.deepEqual(p.opened, ['claude:1']); assert.equal(p.win.focused, true);
  alerts.update([agent('working')]); assert.equal(n.closed, true);
});

test('blocked, ignored and insecure pages say so and stay off', async () => {
  const no = page({ answer: 'denied' }); await no.alerts.setNotify(true); assert.equal(no.alerts.notifying, false); assert.match(no.alerts.problem, /blocking/);
  const shrug = page({ answer: 'default' }); await shrug.alerts.setNotify(true); assert.equal(shrug.saved.notify, false); assert.match(shrug.alerts.problem, /still off/);
  const revoked = page({ permission: 'denied', saved: { notify: true } }); assert.equal(revoked.alerts.notifying, false);
  const phone = page({ secure: false }); await phone.alerts.setNotify(true); assert.match(phone.alerts.missing, /secure/); assert.equal(phone.asked.length, 0);
});

test('the list is grouped by need and searched by words', () => {
  const list = [agent('idle'), agent('working', { id: 'b', lastAt: T }), agent('working', { id: 'c', lastAt: T + 1 }), agent('waiting', { id: 'd' })];
  assert.deepEqual(grouped(list).map((g) => [g.label, g.list.length]), [['Needs you', 1], ['Working', 2], ['Resting', 1]]);
  assert.equal(grouped(list)[1].list[0].id, 'c'); assert.equal(grouped([list[0]]).length, 1);
  const hit = (q, a = list[1]) => matches(a, 'Claude', q);
  for (const q of ['', '  ', 'LOGIN', 'shop', 'claude', 'npm', 'shop  fix']) assert.equal(hit(q), true, q);
  assert.equal(hit('codex'), false); assert.equal(hit('shop codex'), false); assert.equal(hit('thinking', list[0]), false);
});
