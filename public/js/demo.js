// Made-up agents for trying the vault without any real ones: open /?demo
const CAST = [
  ['claude', 'Add offline mode', 'pocket-notes', 'claude-opus-5-6'], ['claude', 'Fix login redirect', 'storefront', 'claude-sonnet-5-6'], ['claude', 'Tidy test helpers', 'pocket-notes', 'claude-haiku-5-5'],
  ['codex', 'Port renderer to WebGPU', 'tiny-engine', 'gpt-6.3-astra'], ['codex', 'Write migration script', 'storefront', 'gpt-6.3-astra'], ['codex', 'Safety reviewer', 'tiny-engine', 'codex-auto-review', 'codex:demo3'],
  ['gemini', 'Research map tiles', 'trail-atlas', ''], ['gemini', 'Build price tracker', 'trail-atlas', ''], ['gemini', 'Draft release notes', 'pocket-notes', ''],
  ['claude', 'Weekly clean-up', 'dotfiles', 'claude-haiku-5-5'], ['codex', 'Icon set', 'trail-atlas', 'gpt-6.3-astra'],
];
const JOBS = { edit: ['Editing router.ts', 'Editing shader.wgsl', 'Editing schema.sql'], read: ['Reading README.md', 'Searching useSession', 'Reading package.json'], run: ['npm run build', 'cargo build --release', 'docker compose up'], test: ['npm test', 'Running 214 tests', 'Checking types'], web: ['Searching tile server limits', 'Reading the WebGPU docs'], plan: ['Updating the plan', 'Delegating: check edge cases'], think: ['Thinking'], wait: ['Which database should I use?'] };
const KINDS = ['edit', 'read', 'run', 'test', 'web', 'plan', 'think', 'edit', 'run', 'read'];

export function demo({ setAgents, addLog, setStats }) {
  const pick = (a) => a[Math.floor(Math.random() * a.length)]; let actions = 40;
  const agents = CAST.map(([provider, title, project, model, parent], i) => ({ id: `${provider}:demo${i}`, provider, title, project, model, parent: parent || null, cwd: `C:\\code\\${project}`, status: i >= 8 ? 'idle' : 'working', open: true, startedAt: Date.now() - 36e5, lastAt: Date.now() - (i === 9 ? 5e6 : i === 10 ? 7e6 : 0), context: 40e3 + i * 21e3, contextMax: 258400, outTokens: 9000, limit: provider === 'codex' ? 34 : null, prompt: `${title}, please`, plan: [{ text: 'Look around', done: true }, { text: title, now: true }, { text: 'Test it' }], act: null, tool: null }));
  const act = (a, kind) => { a.act = { kind, detail: pick(JOBS[kind]), at: Date.now() - (kind === 'think' ? 2e4 : 0) }; a.status = kind === 'wait' ? 'waiting' : 'working'; if (kind !== 'think' && kind !== 'wait') a.tool = a.act; a.lastAt = Date.now(); addLog({ t: Date.now(), agent: a.id, type: 'tool', kind, text: a.act.detail }); actions++; };
  agents.slice(0, 8).forEach((a, i) => act(a, i === 1 ? 'wait' : KINDS[i])); setAgents(agents);
  setInterval(() => { const a = agents[Math.floor(Math.random() * 8)]; act(a, a.parent ? 'test' : Math.random() < 0.08 ? 'wait' : pick(KINDS)); setAgents([...agents]); }, 3200);
  const st = () => setStats({ cpu: 30 + Math.floor(Math.random() * 20), memUsed: 19 * 2 ** 30, memTotal: 32 * 2 ** 30, actions, days: 7 }); st(); setInterval(st, 2500);
}
