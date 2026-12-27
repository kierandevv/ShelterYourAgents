// The daily recap for the side panel: totals, then agents, then projects.
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const count = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

export function duration(ms) {
  const m = Math.round(ms / 6e4);
  if (m < 1) return ms > 0 ? 'under a minute' : 'no time';
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

const files = (x) => (x.files ? `${x.filesAtLeast ? 'at least ' : ''}${count(x.files, 'file')} edited` : x.filesAtLeast ? 'some files edited' : '');
const commands = (x) => (x.commands ? `${count(x.commands, 'command')}${x.tests ? ` (${count(x.tests, 'test run')})` : ''}` : '');
const did = (x) => [x.turns ? `${count(x.turns, 'turn')} finished` : '', files(x), commands(x), x.helpers ? count(x.helpers, 'helper') : ''].filter(Boolean).join(', ');
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);

// data: what /api/recap returned, or null while it is on its way
export function recapView(data, { open } = {}) {
  const box = el('div', 'recap');
  if (!data) { box.append(el('p', 'empty', 'Adding up today…')); return box; }
  const { totals: t, agents, projects } = data;
  const date = new Date(data.from).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  const until = new Date(data.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  box.append(el('h3', '', date));

  if (data.reading) box.append(el('p', 'recap-part', `Still reading ${count(data.reading, 'log')}. The numbers will go up.`));
  if (data.unread) box.append(el('p', 'recap-part', `Part of ${count(data.unread, 'log')} could not be read, so the real numbers may be higher.`));
  if (!agents.length) {
    if (!data.partial) box.append(el('p', 'empty', 'No agent has worked today yet. The recap starts again at midnight.'));
    return box;
  }

  const d = el('dl', 'facts'), f = (k, v) => v && d.append(el('dt', '', k), el('dd', '', v));
  f('Agents', `${t.agents.toLocaleString()}${t.helpers ? `, plus ${count(t.helpers, 'helper')}` : ''}`);
  f('Worked for', `${duration(t.activeMs)}${agents.length > 1 ? ' added together' : ''}`);
  if (agents.length > 1) f('Vault busy', `${duration(t.clockMs)} of the day`);
  f('Turns finished', t.turns.toLocaleString());
  f('Files edited', t.files ? `${t.filesAtLeast ? 'At least ' : ''}${t.files.toLocaleString()}` : t.filesAtLeast ? 'Some' : '0');
  f('Commands', `${t.commands.toLocaleString()}${t.tests ? `, ${count(t.tests, 'test run')}` : ''}`);
  box.append(d, el('p', 'recap-note empty', `Midnight to ${until}. Only time inside a turn counts, and a silence longer than ${Math.round(data.gapMs / 6e4)} minutes does not.`));

  box.append(el('h3', '', `Agents (${agents.length})`));
  for (const a of agents) {
    const r = el('button', `row ${a.provider}`); r.type = 'button';
    const more = a.reading ? 'Still being read' : a.unread ? 'Could not be read in full' : '';
    r.append(el('b', '', a.title), el('span', 'recap-time', `${duration(a.activeMs)}${a.status === 'working' ? ', still working' : a.status === 'waiting' ? ', waiting for you' : ''}`), el('span', '', a.projects.length ? list(a.projects) : a.project));
    if (did(a)) r.append(el('span', '', cap(did(a))));
    if (more) r.append(el('span', 'recap-part', more));
    r.addEventListener('click', () => open?.(a.id));
    box.append(r);
  }

  if (projects.length) box.append(el('h3', '', `Projects (${projects.length})`));
  const ul = el('ul', 'recap-projects'), most = Math.max(1, ...projects.map((p) => p.activeMs));
  for (const p of projects) {
    const li = el('li'), head = el('p'), meter = el('div', 'meter'), bar = el('i');
    head.append(el('b', '', p.name), el('span', '', duration(p.activeMs)));
    bar.style.width = `${p.activeMs / most * 100}%`; meter.append(bar); meter.setAttribute('aria-hidden', 'true');
    li.append(head, meter, el('p', 'empty', [count(p.agents, 'agent'), did(p)].filter(Boolean).join(', ')));
    ul.append(li);
  }
  box.append(ul);
  return box;
}

// Made-up numbers for /?demo, from the same agents the demo shows.
export function demoRecap(agents = []) {
  const now = Date.now(), from = new Date(now).setHours(0, 0, 0, 0), day = now - from, tops = agents.filter((a) => !a.parent);
  const rows = tops.map((a, i) => ({
    id: a.id, provider: a.provider, title: a.title, project: a.project, projects: [a.project], status: a.status,
    turns: 1 + (i * 3) % 7, activeMs: Math.round(Math.min((14 + (i * 37) % 95) * 6e4, day * (0.3 + (i % 4) / 10))), files: (i * 5) % 12, filesAtLeast: i === 3, commands: 6 + (i * 17) % 60, tests: (i * 2) % 5,
    helpers: agents.filter((x) => x.parent === a.id).length, reading: false, unread: false,
  })).sort((x, y) => y.activeMs - x.activeMs);
  const sum = (l) => l.reduce((n, a) => { for (const k of ['turns', 'activeMs', 'files', 'commands', 'tests', 'helpers']) n[k] += a[k]; n.filesAtLeast ||= a.filesAtLeast; return n; }, { turns: 0, activeMs: 0, files: 0, filesAtLeast: false, commands: 0, tests: 0, helpers: 0 });
  const projects = [...new Set(rows.map((a) => a.project))].map((name) => { const l = rows.filter((a) => a.project === name), { helpers, ...s } = sum(l); return { name, agents: l.length, ...s }; }).sort((x, y) => y.activeMs - x.activeMs);
  const totals = sum(rows), two = (n) => String(n).padStart(2, '0'), d = new Date(from);
  return { day: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, from, at: now, partial: false, reading: 0, unread: 0, gapMs: 900e3, totals: { ...totals, clockMs: Math.round(Math.min(totals.activeMs * 0.6, day * 0.8)), agents: rows.length, projects: projects.length }, agents: rows, projects };
}
