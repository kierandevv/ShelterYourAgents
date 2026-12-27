import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.Path2D = class { moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} closePath() {} };   // the drawing code wants a browser
const { Crew } = await import('../public/js/crew.js');
import { canChat } from '../public/js/chat.js';
import { skyAt, hourNow } from '../public/js/sky.js';

const agent = (id, status, o = {}) => ({ id, provider: 'claude', status, lastAt: Date.now(), act: status === 'idle' ? null : { kind: 'edit', at: Date.now() }, tool: status === 'idle' ? null : { kind: 'edit' }, ...o });
const crew = (...agents) => { const c = new Crew({ matches: false }); c.sync(agents); return c; };
const run = (c, seconds, each) => { for (let t = 0; t < seconds; t += 0.05) { c.step(0.05); each?.(); } };

test('finishing a turn is celebrated on the spot, then they walk off to rest', () => {
  const c = crew(agent('a', 'working')), p = c.people.get('a'), x = p.x, z = p.z; run(c, 1); assert.equal(p.pose, 'sittype');
  c.sync([agent('a', 'idle')]); let joy = 0; run(c, 3, () => { if (p.pose === 'joy') { joy += 0.05; assert.deepEqual([p.x, p.z], [x, z]); } });
  assert.ok(joy > 1.8 && joy < 2.3, `${joy} s`); assert.equal(p.pose, 'walk'); assert.equal(p.room, 'rest');
  run(c, 1, () => c.sync([agent('a', 'idle')])); assert.equal(p.pose, 'walk');   // only once
});

test('no celebration on first load, after a time-out, after waiting or with reduced motion', () => {
  const never = (c, next) => { if (next) c.sync([next]); run(c, 3, () => assert.notEqual(c.people.get('a').pose, 'joy')); };
  never(crew(agent('a', 'idle')));
  never(crew(agent('a', 'working')), agent('a', 'idle', { lastAt: Date.now() - 120e3 }));
  never(crew(agent('a', 'waiting')), agent('a', 'idle'));
  const c = crew(agent('a', 'working')); c.calm.matches = true; never(c, agent('a', 'idle'));
});

test('work and questions end a celebration at once', () => {
  for (const status of ['working', 'waiting']) {
    const c = crew(agent('a', 'working')), p = c.people.get('a'); run(c, 1); c.sync([agent('a', 'idle')]); run(c, 0.5); assert.equal(p.pose, 'joy');
    c.sync([agent('a', status)]); c.step(0.05); assert.notEqual(p.pose, 'joy');
  }
});

test('neighbours in the cafe chat, facing each other, and work ends it at once', () => {
  const ids = ['a', 'b', 'c', 'd'], c = crew(...ids.map((i) => agent(i, 'idle'))), all = [...c.people.values()], at = all.map((p) => [p.x, p.y, p.z].join()); let talked = 0, alone = 0;
  run(c, 120, () => {
    const t = all.filter((p) => p.pose.endsWith('talk')), l = all.filter((p) => p.pose.endsWith('listen')); assert.equal(t.length, l.length); t.length ? talked++ : alone++;
    assert.deepEqual(all.map((p) => [p.x, p.y, p.z].join()), at);   // nobody slides
    for (const p of t) assert.ok(l.some((q) => Math.sign(q.x - p.x) === p.d && q.d === -p.d));
  });
  assert.ok(talked > 100 && alone > 100, `${talked} ${alone}`);
  for (let i = 0; i < 4000 && !c.chats.list.length; i++) c.step(0.05);
  const [p, q] = c.chats.list[0].pair; c.sync(ids.map((i) => agent(i, i === p.id ? 'working' : 'idle'))); c.step(0.05);
  assert.equal(p.pose, 'walk'); assert.equal(q.pose, q.spot.pose); assert.equal(q.d, q.spot.d);
});

test('no chat back to back on chairs, past somebody, or with the sleeping', () => {
  const who = (x, pose, d, o) => ({ x, y: 654, z: 78, d, room: 'rest', path: [], a: { status: 'idle' }, spot: { pose, d }, ...o });
  const a = who(236, 'sit', 1), b = who(302, 'sit', -1); assert.ok(canChat(a, b, [a, b]));
  assert.ok(!canChat(a, b, [a, b, who(270, 'stand', 1)])); assert.ok(!canChat(who(236, 'sit', -1), b, [])); assert.ok(!canChat(a, who(302, 'sit', -1, { asleep: true }), []));
});

test('the sky follows the clock without jumps', () => {
  assert.equal(hourNow('?demo&hour=14'), 14); assert.equal(hourNow('?hour=25.5'), 1.5); assert.equal(hourNow('?hour=0'), 0);
  for (const s of ['', '?hour=', '?hour=noon']) assert.equal(hourNow(s, new Date(2026, 0, 1, 18, 30)), 18.5);
  assert.deepEqual([skyAt(0).stars, skyAt(12).stars], [1, 0]); assert.ok(skyAt(12).sunAt.up > 0.9 && !skyAt(12).moonAt.up); assert.ok(skyAt(0).moonAt.up > 0.9 && !skyAt(0).sunAt.up);
  const rgb = (s) => [...s.sky, ...s.back, ...s.front, s.fog].flatMap((h) => { assert.match(h, /^#[0-9a-f]{6}$/); return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); });
  for (let m = 0; m < 1440; m++) { const a = skyAt(m / 60), b = skyAt((m + 1) / 60), A = rgb(a), B = rgb(b); A.forEach((v, i) => assert.ok(Math.abs(v - B[i]) <= 4, `${m}`)); assert.ok(Math.abs(a.sunAt.up - b.sunAt.up) < 0.01 && Math.abs(a.moonAt.up - b.moonAt.up) < 0.01); }
});
