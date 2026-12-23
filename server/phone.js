// Optional second door for a phone on the same Wi-Fi. Closed until the user opens it
// from the vault on this computer. Every opening makes a new secret, which travels in
// the QR code and is swapped for a cookie on the first visit.
import http from 'node:http';
import dgram from 'node:dgram';
import { randomBytes, timingSafeEqual } from 'node:crypto';

// This computer's address on the network it uses for the internet. Nothing is sent.
export function lanAddress() {
  return new Promise((done) => {
    const s = dgram.createSocket('udp4'), end = (v) => { try { s.close(); } catch { /* already closed */ } done(v); };
    s.once('error', () => end(null));
    s.connect(53, '192.0.2.1', () => { const { address } = s.address(); end(/^(0\.|127\.)/.test(address) ? null : address); });
  });
}

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
const cookie = (req) => /(?:^|;\s*)vault_key=([^;]*)/.exec(req.headers.cookie || '')?.[1] ?? '';

export class PhoneDoor {
  constructor(serve, port, address = lanAddress) { this.serve = serve; this.port = port; this.address = address; this.server = null; this.url = null; this.busy = Promise.resolve(); }
  get state() { return { on: !!this.server, url: this.url }; }
  set(on) { return (this.busy = this.busy.catch(() => {}).then(() => (on ? this.open() : this.close()))); }   // one change at a time

  async open() {
    if (this.server) return;
    const ip = await this.address(); if (!ip) throw new Error('This computer is not on a network.');
    const key = randomBytes(16).toString('base64url'); let host;
    const server = http.createServer((req, res) => {
      res.setHeader('Referrer-Policy', 'no-referrer');
      if (req.headers.host !== host) { res.writeHead(403).end(); return; }
      if (req.method !== 'GET') { res.writeHead(405).end(); return; }
      const url = new URL(req.url, 'http://vault');
      if (url.pathname === '/' && same(url.searchParams.get('key'), key)) { res.writeHead(303, { Location: '/', 'Set-Cookie': `vault_key=${key}; HttpOnly; SameSite=Lax; Path=/`, 'Cache-Control': 'no-store' }).end(); return; }
      if (!same(cookie(req), key)) { res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end('<!doctype html><meta name="viewport" content="width=device-width"><title>Vault locked</title><body style="background:#07160f;color:#5dff9b;font:20px sans-serif;padding:32px"><h1>The vault is locked</h1><p>Press Phone in the vault on your computer and scan the code it shows.</p>'); return; }
      this.serve(req, res, url);
    });
    const listen = (port) => new Promise((ok, no) => { server.once('error', no); server.listen(port, ip, () => { server.off('error', no); ok(); }); });
    try { await listen(this.port); } catch (e) { if (e.code !== 'EADDRINUSE') throw e; await listen(0); }
    host = `${ip}:${server.address().port}`; this.server = server; this.url = `http://${host}/?key=${key}`;
  }
  async close() {
    const s = this.server; this.server = this.url = null; if (!s) return;
    await new Promise((done) => { s.close(done); s.closeAllConnections(); });
  }
}
