import { Scene } from './stage.js';
import { ROOMS } from './rooms.js';
import { PROVIDERS, badge, look, drawDweller } from './dweller.js';
import { demo } from './demo.js';
import { qr } from './qr.js';
import { Alerts } from './alerts.js';
import { grouped, matches } from './roster.js';
import { recapView, demoRecap } from './recap.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };

const S = { all: [], shown: [], feed: [], hours: store.get('hours', 24), panel: null, agent: null, log: [] };
const scene = new Scene($('vault'), { onPick: (h) => (h ? (h.type === 'agent' ? openAgent(h.id) : openPanel('rooms', h.id)) : closePanel()) });
window.vault = scene;
const alerts = new Alerts({ store, open: (id) => openAgent(id), name: (a) => PROVIDERS[a.provider].name, icon: () => $('face').toDataURL() });

const clock = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
function ago(t) { const m = Math.max(0, (Date.now() - t) / 60e3); return m < 1 ? 'just now' : m < 60 ? `${Math.floor(m)} min ago` : m < 2880 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} days ago`; }
const count = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n || 0));
const doing = (a) => (a.status === 'idle' ? `On a break, last active ${ago(a.lastAt)}` : a.act?.detail || 'Thinking');
const find = (id) => S.all.find((a) => a.id === id);

// ---- data in ----
function setAgents(list) { S.all = list; refresh(); alerts.update(list); }
function refresh() {
  const cut = Date.now() - S.hours * 36e5;
  S.shown = S.all.filter((a) => a.status !== 'idle' || a.lastAt > cut);
  scene.sync(S.shown); hud(); if (S.panel) renderPanel();
}
function addLog(e) { S.feed.push(e); if (S.feed.length > 400) S.feed.shift(); if (S.agent === e.agent) S.log.push(e); if (S.panel === 'log' || (S.panel === 'agent' && S.agent === e.agent)) renderPanel(); }

function hud() {
  const work = S.shown.filter((a) => a.status === 'working'), wait = S.shown.filter((a) => a.status === 'waiting');
  const rest = S.shown.length - work.length - wait.length;
  $('summary').textContent = S.shown.length ? `${S.shown.length} agent${S.shown.length === 1 ? '' : 's'}, ${work.length + wait.length} active` : 'The vault is empty';
  $('s-work').textContent = work.length; $('s-wait').textContent = wait.length; $('s-rest').textContent = rest; $('s-wait-box').classList.toggle('warn', wait.length > 0);
  const a = wait[0] || work.find((x) => !x.parent) || work[0], now = $('now');
  now.hidden = !a; now.classList.toggle('warn', !!wait[0]);
  if (a) { $('now-label').textContent = wait[0] ? `${PROVIDERS[a.provider].name} needs you` : `${PROVIDERS[a.provider].name} is on the job`; $('now-text').textContent = wait[0] ? `${a.title}: ${a.act.detail}` : a.title; now.onclick = () => openAgent(a.id); }
  document.title = wait.length ? `(${wait.length}) needs you - Shelter Your Agents` : 'Shelter Your Agents';
}
function setStats(s) { $('s-act').textContent = s.actions; }

// ---- panels ----
function openPanel(name, arg) { S.panel = name; S.arg = arg; S.agent = null; scene.sel = null; S.sig = ''; renderPanel(true); if (name === 'recap') getRecap(); }
async function openAgent(id) {
  S.panel = 'agent'; S.agent = id; S.log = S.feed.filter((e) => e.agent === id); scene.sel = id; scene.focus(id); S.sig = ''; renderPanel(true);
  if (S.demo) return;
  try { const r = await fetch(`/api/log?id=${encodeURIComponent(id)}`); if (r.ok && S.agent === id) { S.log = await r.json(); renderPanel(); } } catch { /* offline; the feed copy stays */ }
}
function closePanel() { S.panel = S.agent = scene.sel = null; $('panel').hidden = true; $('search').value = ''; room(false); press(); }
function press() { document.querySelectorAll('[data-panel]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.panel === S.panel)); document.querySelectorAll('[data-hours]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.hours === S.hours)); }
function room(open) { scene.sheet(open); const r = open && innerWidth > 1000 ? 392 : 0; if (scene.pad.r !== r) { scene.pad.r = r; if (scene.fitted) scene.fit(); } }

function row(a) {
  const b = el('button', `row ${a.provider} ${a.status}`); b.append(el('b', '', a.title), el('span', '', doing(a)));
  const from = el('span', 'from'); from.append(el('i', '', PROVIDERS[a.provider].name), a.project ? `, ${a.project}` : ''); b.append(from); b.dataset.id = a.id;
  b.onclick = () => openAgent(a.id); return b;
}
function entry(e, who) {
  const li = el('li', e.type), a = who && find(e.agent), p = e.agent.split(':')[0]; li.classList.add(p); li.append(el('time', '', clock(e.t)));
  if (who) { const w = el('button', 'who', a?.title && a.title.length > 26 ? `${a.title.slice(0, 25)}…` : a?.title || PROVIDERS[p].name); w.style.cssText = 'all:unset;cursor:pointer;color:var(--c);font-weight:700;margin-right:6px'; w.onclick = () => openAgent(e.agent); li.append(w); }
  li.append(`${e.type === 'user' ? 'You: ' : ''}${e.text}`); return li;
}

const VIEWS = {
  agents(b) {
    if (!S.shown.length) b.append(el('p', 'empty', 'Nobody has been active in this time. Pick a longer one at the bottom of the screen, or start an agent.'));
    const q = $('search').value.trim(), list = S.shown.filter((a) => matches(a, PROVIDERS[a.provider].name, q));
    if (S.shown.length && !list.length) b.append(el('p', 'empty', `No agents match “${q}”. Try fewer words, or pick a longer time at the bottom of the screen.`));
    for (const g of grouped(list)) { b.append(el('h3', '', `${g.label} (${g.list.length})`)); g.list.forEach((a) => b.append(row(a))); }
    return 'Agents';
  },
  log(b) { const ul = el('ul', 'log'); S.feed.slice(-150).reverse().forEach((e) => ul.append(entry(e, true))); b.append(S.feed.length ? ul : el('p', 'empty', 'Nothing has happened yet.')); return 'Vault log'; },
  rooms(b) {
    const one = ROOMS.find((r) => r.id === S.arg), list = one ? [one] : ROOMS;
    for (const r of list) {
      if (!one) b.append(el('h3', '', r.name)); b.append(el('p', 'empty', r.about));
      const here = [...scene.people.values()].filter((p) => p.room === r.id && !p.gone); if (one) b.append(el('h3', '', here.length ? 'Here now' : 'Nobody is here right now')); if (one) here.forEach((p) => b.append(row(p.a)));
    }
    return one ? one.name : 'Rooms';
  },
  alerts(b) {
    const flip = (label, on, set) => { const k = el('button', 'switch', label); k.setAttribute('role', 'switch'); k.setAttribute('aria-checked', on); k.append(el('i')); k.onclick = async () => { await set(!on); if (S.panel === 'alerts') renderPanel(); }; return k; };
    b.append(el('p', '', 'Hear from the vault when an agent needs you, and when one finishes. Helpers only speak up when they need you.'));
    b.append(el('h3', '', 'Notifications'));
    if (alerts.missing) b.append(el('p', 'empty', alerts.missing));
    else { b.append(flip('Show notifications', alerts.notifying, (v) => alerts.setNotify(v))); if (alerts.problem) b.append(el('p', 'problem', alerts.problem)); b.append(el('p', 'empty', 'They appear on your desktop, even when you are looking at something else. Click one to open that agent.')); }
    b.append(el('h3', '', 'Sound'), flip('Play a sound', alerts.on.sound, (v) => alerts.setSound(v)));
    if (alerts.silent) b.append(el('p', 'problem', 'Your browser keeps this page silent until you click or tap it.'));
    b.append(el('p', 'empty', 'One short sound when an agent needs you, another when one finishes.'), el('h3', '', 'Keep this page open'), el('p', 'empty', 'Both stop when you close the vault page. It can stay in a background tab.'));
    return 'Alerts';
  },
  recap(b) {
    if (S.recapError) b.append(el('p', 'state waiting', S.recapError));
    if (S.recap || !S.recapError) b.append(recapView(S.recap || null, { open: openAgent })); return 'Today';
  },
  phone(b) {
    const p = S.phone || {}, act = (label, on) => { const k = el('button', 'wide', S.phoneBusy ? 'One moment…' : label); k.disabled = !!S.phoneBusy; k.onclick = () => setPhone(on); return k; };
    if (p.on) {
      const m = qr(p.url), svg = `<svg class="qr" viewBox="-4 -4 41 41" role="img" aria-label="QR code that opens the vault on your phone" shape-rendering="crispEdges"><path fill="#fff" d="M-4-4h41v41h-41z"/><path d="${m.flatMap((r, y) => r.map((v, x) => (v ? `M${x} ${y}h1v1h-1z` : ''))).join('')}"/></svg>`;
      const box = el('div'); box.innerHTML = svg; b.append(el('p', '', "Scan this with your phone's camera. The phone must be on the same Wi-Fi as this computer."), box.firstChild, act('Turn off phone access', false));
      b.append(el('h3', '', "If the phone can't connect"), el('p', 'empty', 'Windows may ask whether Node.js can use your network. Allow it for private networks. Guest Wi-Fi often blocks devices from reaching each other.'), el('h3', '', 'Keep the code private'), el('p', 'empty', 'Anyone on your Wi-Fi who scans it can see your agents, folders and commands. They can only look. Turning phone access off cancels the code.'));
    } else b.append(el('p', '', 'See your live vault on a phone that is on the same Wi-Fi as this computer. You get a code to scan, and nobody can get in without it.'), act('Turn on phone access', true));
    if (S.phoneError) b.append(el('p', 'state waiting', S.phoneError));
    return 'Phone';
  },
  agent(b) {
    const a = find(S.agent); if (!a) { b.append(el('p', 'empty', 'This agent has left the vault.')); return 'Gone'; }
    b.append(el('p', `state ${a.status}`, a.status === 'waiting' ? `Needs you: ${a.act.detail}` : doing(a)));
    const d = el('dl', 'facts'), f = (k, v) => v && d.append(el('dt', '', k), el('dd', '', v));
    f('Agent', PROVIDERS[a.provider].name + (a.parent ? ' helper' : '')); if (a.parent && find(a.parent)) f('Working for', find(a.parent).title); f('Model', a.model); f('Project', a.project); f('Folder', a.cwd.replace(/^\\\\\?\\/, '')); f('Last active', ago(a.lastAt)); f('Last order', a.prompt);
    if (a.context) { const pct = a.contextMax ? Math.min(100, (a.context / a.contextMax) * 100) : 0; f('Context used', `${count(a.context)} tokens${pct ? ` of ${count(a.contextMax)}` : ''}`); if (pct) { const m = el('div', 'meter'), i = el('i'); i.style.width = `${pct}%`; m.append(i); d.lastChild.append(m); } }
    b.append(d);
    if (a.plan?.length) { b.append(el('h3', '', `Plan (${a.plan.filter((x) => x.done).length} of ${a.plan.length} done)`)); const ol = el('ol', 'plan'); a.plan.forEach((x) => ol.append(el('li', x.done ? 'done' : x.now ? 'now' : '', x.text))); b.append(ol); }
    b.append(el('h3', '', 'Recent activity')); const ul = el('ul', 'log'); S.log.slice(-60).reverse().forEach((e) => ul.append(entry(e))); b.append(S.log.length ? ul : el('p', 'empty', 'Nothing recorded in the part of the log that was read.'));
    return a.title;
  },
};
let recapTimer;
async function getRecap() {   // keeps itself fresh while the panel is open
  clearTimeout(recapTimer);
  if (S.demo) S.recap = demoRecap(S.all);
  else try { const r = await fetch('/api/recap'); if (!r.ok) throw r.status; S.recap = await r.json(); S.recapError = ''; } catch (e) { S.recapError = e === 404 ? 'The vault is still running an older version. Close it and start it again to see this.' : 'Today could not be loaded. Trying again shortly.'; }
  if (S.panel !== 'recap') return;
  renderPanel(); clearTimeout(recapTimer); recapTimer = setTimeout(getRecap, S.recap?.reading ? 3000 : 15000);
}
async function setPhone(on) {   // on: true or false changes it, undefined only looks
  S.phoneError = ''; S.phoneBusy = on !== undefined; if (S.panel === 'phone') renderPanel();
  try { const r = await fetch(on === undefined ? '/api/phone' : `/api/phone?on=${on ? 1 : 0}`, on === undefined ? {} : { method: 'POST' }), v = await r.json(); if (r.ok) S.phone = v; else S.phoneError = `That did not work: ${v.error}`; } catch { S.phoneError = 'Lost contact with the vault.'; }
  S.phoneBusy = false; if (S.panel === 'phone') renderPanel();
}
function renderPanel(top) {
  const body = $('panel-body'), next = el('div'), title = VIEWS[S.panel](next), sig = title + next.innerHTML;
  $('panel').hidden = false; $('panel').dataset.view = S.panel; $('back').hidden = S.panel !== 'agent'; $('find').hidden = S.panel !== 'agents' || !S.shown.length; room(true); press();
  if (sig === S.sig) return; S.sig = sig;
  const y = top ? 0 : body.scrollTop, had = body.contains(document.activeElement) ? document.activeElement : null, at = had ? [...body.querySelectorAll('button')].indexOf(had) : -1;
  $('panel-title').textContent = title; body.replaceChildren(...next.childNodes); body.scrollTop = y; if (at >= 0) { const all = [...body.querySelectorAll('button')]; (all.find((k) => had.dataset.id && k.dataset.id === had.dataset.id) || all[at])?.focus({ preventScroll: true }); }   // rows move between groups, so follow the agent
}

// ---- controls ----
document.querySelectorAll('[data-panel]').forEach((b) => (b.onclick = () => (S.panel === b.dataset.panel && !S.arg ? closePanel() : openPanel(b.dataset.panel))));
document.querySelectorAll('[data-hours]').forEach((b) => (b.onclick = () => { S.hours = +b.dataset.hours; store.set('hours', S.hours); press(); refresh(); }));
const HOME = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);   // false on a phone
$('phone').hidden = !HOME; $('phone').addEventListener('click', () => S.panel === 'phone' && setPhone());
$('close').onclick = closePanel; $('back').onclick = () => openPanel('agents');
$('search').oninput = () => S.panel === 'agents' && renderPanel(true); $('search').onkeydown = (e) => { if (e.key === 'Escape' && e.target.value) { e.preventDefault(); e.stopPropagation(); e.target.value = ''; renderPanel(true); } };   // it sits outside the part that is redrawn, so typing is never interrupted
$('zoom-in').onclick = () => scene.zoom(1.3); $('zoom-out').onclick = () => scene.zoom(1 / 1.3); $('zoom-fit').onclick = () => scene.fit();
addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); }); press();
setInterval(refresh, 5000);

// ---- badge portrait, one-colour like an old terminal ----
{
  const c = $('face').getContext('2d'); c.save(); c.translate(42, 247); c.scale(2.9, 2.9); drawDweller(c, { provider: 'claude', look: { ...look('overseer'), skin: '#f6cfa8', hair: '#5b3420', style: 'quiff', woman: false, beard: false, glasses: false, hat: null, gear: null, seed: 1 }, pose: 'wave', t: 0.4 }); c.restore();
  const im = c.getImageData(0, 0, 112, 112), d = im.data; for (let i = 0; i < d.length; i += 4) { const v = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255; d[i] = 20 + v * 95; d[i + 1] = 45 + v * 210; d[i + 2] = 32 + v * 130; } c.putImageData(im, 0, 0);
}

function notice(t) { $('notice').hidden = !t; $('notice').textContent = t || ''; }
if (new URLSearchParams(location.search).has('demo')) { S.demo = true; notice('Demo: these agents are made up.'); demo({ setAgents, addLog, setStats }); }
else {
  const es = new EventSource('/api/stream');
  es.addEventListener('agents', (e) => { notice(''); setAgents(JSON.parse(e.data)); });
  es.addEventListener('feed', (e) => { S.feed = JSON.parse(e.data); }); es.addEventListener('log', (e) => addLog(JSON.parse(e.data))); es.addEventListener('stats', (e) => setStats(JSON.parse(e.data)));
  es.onerror = () => notice(HOME ? 'Lost contact with the vault. Start it again with npm start.' : 'Lost contact with the vault. If it stays like this, scan the code on your computer again.');
}
