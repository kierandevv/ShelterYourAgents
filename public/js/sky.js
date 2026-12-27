// What the sky outside looks like at every hour. Plain numbers only, so it can be tested without a screen.
const NIGHT = { sky: ['#050b1f', '#0e2450', '#2b5a8c', '#86a3b0', '#c9b48e'], back: ['#5d7fa3', '#14264a', '#8fa3ae'], front: ['#3f5c7c', '#0c1830', '#7c8c92'], fog: '#7d97a8', top: '#a9c4ea', low: '#5b4028', beam: '#dbe8ff', sun: '#ffb37a', cloud: '#6f8fb4', from: [-0.7, 1, 0.9], amb: 1.5, dir: 2.6, land: 1, stars: 1, clouds: 0, lamps: 1 };
const DAWN = { sky: ['#27406f', '#5f6f9c', '#c98f8f', '#f3b483', '#ffdca0'], back: ['#8c7f9c', '#3c3560', '#dba58c'], front: ['#6b5a72', '#2b2444', '#b98a78'], fog: '#d9a68e', top: '#d8bfcf', low: '#6b4630', beam: '#ffcfa0', sun: '#ffc48a', cloud: '#ffc3a8', from: [-1.3, 0.5, 0.8], amb: 1.45, dir: 2.7, land: 1.15, stars: 0.12, clouds: 0.75, lamps: 0.55 };
const DAY = { sky: ['#3f86b4', '#69a9c6', '#a3cdd0', '#dcdcba', '#efdcae'], back: ['#a9a79a', '#5a5f6b', '#d6c7a2'], front: ['#94836a', '#4a4038', '#c4ae84'], fog: '#d8c9a2', top: '#e3edf0', low: '#7a5c3c', beam: '#fff0d2', sun: '#ffffff', cloud: '#ffffff', from: [-0.4, 1.2, 0.8], amb: 1.65, dir: 2.9, land: 1.75, stars: 0, clouds: 0.85, lamps: 0 };
const DUSK = { sky: ['#23305f', '#5b4a7d', '#b9606a', '#f08a52', '#ffc476'], back: ['#7f6283', '#33244d', '#d18666'], front: ['#5e4460', '#241938', '#a86a58'], fog: '#cf8763', top: '#c9acc4', low: '#6b3f28', beam: '#ffb57c', sun: '#ff9d5c', cloud: '#ff9f85', from: [0.9, 0.5, 0.8], amb: 1.45, dir: 2.7, land: 1.15, stars: 0.15, clouds: 0.8, lamps: 0.75 };
const KEYS = [[0, NIGHT], [4.6, NIGHT], [6.4, DAWN], [9, DAY], [16, DAY], [18.8, DUSK], [21, NIGHT], [24, NIGHT]];
export const SUN = [5.6, 19.8], MOON = [18.6, 30.6];   // up from, down at

const bytes = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : typeof a === 'number' ? a + (b - a) * t : `#${bytes(a).map((v, i) => Math.round(v + (bytes(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
// Along its arc from 0 (rising) to 1 (gone); outside that it is below the horizon.
const arc = (h, [a, b]) => { const f = ((h < a ? h + 24 : h) - a) / (b - a); return { f, up: f <= 1 ? Math.sin(f * Math.PI) : 0 }; };

export function skyAt(hour) {
  const h = ((hour % 24) + 24) % 24, i = KEYS.findIndex(([at]) => at > h), [a, A] = KEYS[i - 1], [b, B] = KEYS[i], k = (h - a) / (b - a), t = k * k * (3 - 2 * k), out = {};
  for (const key in A) out[key] = mix(A[key], B[key], t); out.sunAt = arc(h, SUN); out.moonAt = arc(h, MOON); return out;
}
// The computer's own clock, or ?hour=14 (or 18.5) for a look at another time.
export function hourNow(search = '', now = new Date()) {
  const v = new URLSearchParams(search).get('hour'), h = v?.trim() ? Number(v) : NaN;
  return Number.isFinite(h) ? ((h % 24) + 24) % 24 : now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
}
