// How the Agents panel sorts and searches its list.
export const GROUPS = [['waiting', 'Needs you'], ['working', 'Working'], ['idle', 'Resting']];

// Every word typed has to appear somewhere in the title, project, provider or current action.
export function matches(a, provider, query) {
  const text = [a.title, a.project, provider, a.status === 'idle' ? '' : a.act?.detail || 'Thinking'].join('\n').toLowerCase();
  return query.toLowerCase().split(/\s+/).every((w) => text.includes(w));
}

// Groups in reading order, most recently active first. Empty ones are left out.
export const grouped = (list) => GROUPS.map(([status, label]) => ({ label, list: list.filter((a) => a.status === status).sort((x, y) => y.lastAt - x.lastAt) })).filter((g) => g.list.length);
