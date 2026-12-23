import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PhoneDoor } from '../server/phone.js';
import { qr } from '../public/js/qr.js';

const get = (url, headers = {}, method = 'GET') => new Promise((ok, no) => http.request(url, { headers, method }, (r) => { let b = ''; r.on('data', (d) => (b += d)).on('end', () => ok({ code: r.statusCode, headers: r.headers, body: b })); }).on('error', no).end());

test('the phone door only opens for the current code', async () => {
  const door = new PhoneDoor((req, res) => res.end('inside'), 0, async () => '127.0.0.1');
  assert.deepEqual(door.state, { on: false, url: null });
  await door.set(true); const { url } = door.state, base = url.split('?')[0];
  try {
    for (const p of ['', 'api/stream', 'api/log?id=x', 'js/main.js', '?key=wrong', '?key=']) assert.equal((await get(base + p)).code, 401, p);
    const first = await get(url); assert.equal(first.code, 303); assert.equal(first.headers.location, '/');
    const cookie = first.headers['set-cookie'][0].split(';')[0]; assert.match(first.headers['set-cookie'][0], /HttpOnly/);
    assert.equal((await get(base, { cookie })).body, 'inside');
    assert.equal((await get(base, { cookie, host: 'evil.example' })).code, 403);
    assert.equal((await get(base, { cookie }, 'POST')).code, 405);
    await door.set(false); await assert.rejects(get(base, { cookie }));
    await door.set(true); assert.notEqual(door.state.url, url);
    assert.equal((await get(door.state.url.split('?')[0], { cookie })).code, 401, 'old cookie stops working');
  } finally { await door.set(false); }
});

test('the QR code fits the longest link and refuses longer text', () => {
  const m = qr(`http://192.168.100.100:65535/?key=${'x'.repeat(22)}`); assert.equal(m.length, 33); assert.ok(m.every((r) => r.length === 33));
  assert.throws(() => qr('x'.repeat(79)));
});
