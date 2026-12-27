import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Vault } from './vault.js';
import { PhoneDoor } from './phone.js';

const PORT = Number(process.env.PORT) || 4111;
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

const vault = new Vault({ days: Number(process.env.VAULT_DAYS) || 7 }).start();

// Read-only pages and data, shared by both doors.
function serve(req, res, url) {
  if (url.pathname === '/api/stream') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    const off = vault.subscribe((event, json) => res.write(`event: ${event}\ndata: ${json}\n\n`));
    req.on('close', off);
    return;
  }
  if (url.pathname === '/api/log') {
    const log = vault.log(url.searchParams.get('id'));
    res.writeHead(log ? 200 : 404, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(log ?? []));
    return;
  }
  if (url.pathname === '/api/recap') {
    vault.recap.fresh().then((data) => JSON.stringify(data)).then(
      (json) => res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(json),
      (e) => { console.error(`Recap: ${e.message}`); res.writeHead(500).end(); });
    return;
  }

  let file;
  try { file = path.join(ROOT, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)); } catch { res.writeHead(400).end(); return; }
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': `${TYPES[path.extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-cache' }).end(data);
  });
}

const phone = new PhoneDoor(serve, PORT + 1, process.env.PHONE_HOST ? async () => process.env.PHONE_HOST : undefined);
const server = http.createServer(async (req, res) => {
  // Session logs are private: answer this computer only, and only pages this server sent.
  const host = req.headers.host || '';
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) { res.writeHead(403).end(); return; }
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/phone') {   // opening and closing the phone door; only this door has it
    const send = (code, body) => res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(body));
    if (req.method === 'GET') { send(200, phone.state); return; }
    if (req.method !== 'POST' || req.headers.origin !== `http://${host}`) { send(403, { error: 'Not allowed' }); return; }
    try { await phone.set(url.searchParams.get('on') === '1'); send(200, phone.state); } catch (e) { send(500, { error: e.message }); }
    return;
  }
  if (req.method !== 'GET') { res.writeHead(405).end(); return; }
  serve(req, res, url);
});

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is taken. Is the vault already open? Otherwise set PORT to another number.` : e.message);
  process.exit(1);
});
server.listen(PORT, '127.0.0.1', () => console.log(`Vault door is open: http://localhost:${PORT}`));
