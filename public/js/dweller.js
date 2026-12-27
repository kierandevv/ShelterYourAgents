// The people of the vault. Drawn at about 690 units tall, feet at 0,0, facing right
// in three-quarter view, then scaled down to the size of a room.
import { TAU, hash, shade } from './paint.js';

export const PROVIDERS = {
  claude: { name: 'Claude', suit: '#cf5f2c', trim: '#f6d98a', ui: '#ff9a6b' },
  codex: { name: 'Codex', suit: '#dcdccf', trim: '#3fa777', ui: '#f1efe4' },
  gemini: { name: 'Gemini', suit: '#1f5fc0', trim: '#f3d67c', ui: '#8db4ff' },
};
const INK = '#100d0b', SCALE = 0.116, LINE = 8;
const SKIN = ['#efdba6', '#e8c993', '#d3a56c', '#a8723f', '#7a4d28', '#f1d3ae'];
const HAIR = ['#211b1a', '#4a2c1b', '#74492a', '#c9973f', '#1a191c', '#8e3b20', '#a3a19d'];
const MEN = ['side', 'quiff', 'curly', 'bald', 'long', 'crop'], WOMEN = ['pony', 'bob', 'topbun', 'straight', 'pony', 'bob'];
const COATS = ['#4b4a4d', '#5a4030', '#3e4a45'];

export function look(id) {
  const h = hash(id), n = (shift, m) => (h >>> shift) % m, woman = n(3, 2) === 1;
  return { woman, skin: SKIN[n(0, 6)], hair: HAIR[n(5, 7)], style: (woman ? WOMEN : MEN)[n(9, 6)], beard: !woman && n(12, 3) === 0, glasses: n(14, 5) === 0, hat: n(17, 9) === 0 ? 'fedora' : n(17, 9) === 1 ? 'cowboy' : null, gear: [null, 'coat', 'pack', null, 'scarf', null][n(21, 6)], coat: COATS[n(24, 3)], seed: (h % 997) / 100 };
}

// Provider badge, drawn from plain shapes.
export function badge(c, provider, x, y, r, col) {
  c.save(); c.translate(x, y); c.strokeStyle = c.fillStyle = col; c.lineCap = 'round'; c.lineJoin = 'round';
  if (provider === 'claude') {
    c.lineWidth = r * 0.3; for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8 + 0.2; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.stroke(); }
  } else if (provider === 'codex') {
    c.lineWidth = r * 0.36; c.beginPath(); c.moveTo(-r * 0.8, -r * 0.6); c.lineTo(-r * 0.1, 0); c.lineTo(-r * 0.8, r * 0.6); c.moveTo(r * 0.2, r * 0.65); c.lineTo(r * 0.95, r * 0.65); c.stroke();
  } else {
    c.beginPath(); c.moveTo(0, -r); c.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0); c.quadraticCurveTo(r * 0.14, r * 0.14, 0, r); c.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0); c.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r); c.fill();
  }
  c.restore();
}


// ---------- drawing helpers ----------
const ink = (c, w = LINE) => { c.strokeStyle = INK; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
// A closed shape from numbers: 2 = line to, 4 = quadratic curve, 6 = bezier.
const path = (...a) => { const p = new Path2D(); p.moveTo(...a[0]); for (const s of a.slice(1)) s.length === 2 ? p.lineTo(...s) : s.length === 4 ? p.quadraticCurveTo(...s) : p.bezierCurveTo(...s); p.closePath(); return p; };
const fill = (c, p, col, w = LINE) => { c.fillStyle = col; c.fill(p); if (w) { c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(p); } };
const inside = (c, p, fn) => { c.save(); c.clip(p); fn(); c.restore(); };
const mark = (c, col, w, ...a) => { c.beginPath(); c.moveTo(...a[0]); for (const s of a.slice(1)) s.length === 2 ? c.lineTo(...s) : c.quadraticCurveTo(...s); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
// Outline of a limb that bends at m, with its own width at each end.
function tube(a, m, b, w0, w1, w2) {
  const k = [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2], q = [m[0] * 0.55 + k[0] * 0.45, m[1] * 0.55 + k[1] * 0.45], L = [], R = [], N = 12;
  for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t, x = u * u * a[0] + 2 * u * t * q[0] + t * t * b[0], y = u * u * a[1] + 2 * u * t * q[1] + t * t * b[1], dx = 2 * u * (q[0] - a[0]) + 2 * t * (b[0] - q[0]), dy = 2 * u * (q[1] - a[1]) + 2 * t * (b[1] - q[1]), l = Math.hypot(dx, dy) || 1, w = (t < 0.5 ? w0 + (w1 - w0) * t * 2 : w1 + (w2 - w1) * (t * 2 - 1)) / 2; L.push([x - (dy / l) * w, y + (dx / l) * w]); R.unshift([x + (dy / l) * w, y - (dx / l) * w]); }
  const a0 = Math.atan2(L[0][1] - a[1], L[0][0] - a[0]), cap = []; for (let i = 1; i < 8; i++) { const g = a0 + (Math.PI * i) / 8; cap.unshift([a[0] + (Math.cos(g) * w0) / 2, a[1] + (Math.sin(g) * w0) / 2]); }   // round at the shoulder or hip
  return path(L[0], ...L.slice(1), ...R, ...cap);
}
// Where the elbow or knee goes; side picks which way it bends.
function joint(a, b, l1, l2, side) {
  let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.max(30, Math.hypot(dx, dy)), D = Math.min(d, l1 + l2 - 1), f = D / d; dx *= f; dy *= f;
  const k = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)) * side;
  return { m: [a[0] + (dx / D) * k + (dy / D) * h, a[1] + (dy / D) * k - (dx / D) * h], e: [a[0] + dx, a[1] + dy] };
}

// ---------- body parts ----------
const FOOT = path([-31, -34], [-33, 16], [-30, 24], [30, 24], [66, 25], [82, 18, 78, 6], [70, -8, 44, -12], [27, -17, 27, -34]);
function leg(c, hip, foot, tilt, suit, boot, slim) {
  const { m, e } = joint(hip, foot, 134, 132, 1), at = (t) => [m[0] + (e[0] - m[0]) * t, m[1] + (e[1] - m[1]) * t], top = at(0.3), cuff = at(0.44), a = Math.atan2(e[1] - m[1], e[0] - m[0]) - Math.PI / 2;
  const shaft = tube(top, at(0.65), at(1.02), 66, 60, 57);
  c.save(); c.translate(...e); c.rotate(tilt); fill(c, FOOT, boot); mark(c, 'rgba(0,0,0,.45)', 6, [-29, 15], [74, 15]); mark(c, 'rgba(255,255,255,.16)', 6, [34, -5], [56, -2, 66, 5]); c.restore();
  fill(c, shaft, boot); inside(c, shaft, () => { c.save(); c.translate(...e); c.rotate(a); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(-40, -110, 22, 120); for (let i = 0; i < 7; i++) mark(c, 'rgba(0,0,0,.55)', 4, [2, -82 + i * 12], [14, -77 + i * 12, 27, -83 + i * 12]); mark(c, 'rgba(0,0,0,.5)', 4, [0, -95], [0, 0]); c.restore(); });
  c.save(); c.translate(...e); c.rotate((tilt + a) / 2); c.fillStyle = boot; c.fillRect(-25, -24, 48, 20); c.restore();   // hides the seam at the ankle
  const w = slim ? 0.9 : 1, trouser = tube(hip, m, cuff, 108 * w, 88 * w, 76); fill(c, trouser, suit);
  inside(c, trouser, () => { c.save(); c.translate(-20, 6); c.strokeStyle = 'rgba(0,0,0,.17)'; c.lineWidth = 40; c.beginPath(); c.moveTo(hip[0] - 24, hip[1]); c.lineTo(m[0] - 24, m[1]); c.lineTo(cuff[0] - 22, cuff[1]); c.stroke(); c.restore(); mark(c, 'rgba(0,0,0,.4)', 4, [m[0] + 4, m[1] - 6], [m[0] + 22, m[1] + 2, m[0] + 36, m[1] - 8]); mark(c, 'rgba(0,0,0,.4)', 4, [m[0] + 8, m[1] + 12], [m[0] + 22, m[1] + 16, m[0] + 32, m[1] + 8]); mark(c, 'rgba(255,255,255,.14)', 7, [hip[0] + 32 * w, hip[1] + 26], [m[0] + 26 * w, m[1] - 18]); });
}
const PALM = path([-19, -8], [-24, 12, -21, 28], [-23, 48, -14, 62], [-9, 68, -4, 62], [1, 70, 7, 62], [13, 65, 17, 56], [21, 44, 20, 34], [30, 38, 34, 28], [30, 8, 19, -8]);
const FIST = path([-20, -6], [-26, 16, -20, 34], [-8, 44, 8, 40], [24, 38, 25, 22], [27, 4, 18, -8]);
function hand(c, [x, y], a, skin, fist, flip) {
  c.save(); c.translate(x, y); c.rotate(a); if (flip) c.scale(-1, 1); fill(c, fist ? FIST : PALM, skin, 7);
  if (fist) for (const k of [-9, 3, 14]) mark(c, INK, 4, [k, 24], [k + 1, 37]); else { mark(c, INK, 4, [-5, 40], [-4, 60]); mark(c, INK, 4, [7, 40], [7, 60]); mark(c, INK, 4, [19, 34], [14, 22]); } c.restore();
}
function arm(c, from, to, bend, o) {
  const { m, e } = joint(from, to, 104, 100, bend), a = Math.atan2(e[1] - m[1], e[0] - m[0]) - Math.PI / 2;
  const turn = o.turn ?? a; hand(c, [e[0] - Math.sin(a) * 4, e[1] + Math.cos(a) * 4], turn, o.skin, o.fist, o.flip);
  const s = tube(from, m, e, o.w || 74, o.w ? 58 : 68, 54); fill(c, s, o.col);
  inside(c, s, () => { mark(c, 'rgba(0,0,0,.17)', 30, [from[0] - 32, from[1] + 10], [m[0] - 26, m[1]], [e[0] - 24, e[1]]); mark(c, 'rgba(0,0,0,.4)', 4, [m[0] - 6, m[1] - 8], [m[0] + 10, m[1] - 2, m[0] + 24, m[1] - 10]); mark(c, 'rgba(0,0,0,.35)', 4, [m[0] - 2, m[1] + 8], [m[0] + 12, m[1] + 10, m[0] + 22, m[1] + 2]); mark(c, 'rgba(255,255,255,.13)', 8, [from[0] + 14, from[1] + 14], [m[0] + 14, m[1] - 22]); });
  if (o.wrist) {   // wrist computer
    c.save(); c.translate(m[0] * 0.3 + e[0] * 0.7, m[1] * 0.3 + e[1] * 0.7); c.rotate(a); fill(c, path([-36, -34], [-30, -44], [28, -44], [37, -34], [37, 30], [28, 40], [-30, 40], [-42, 28], [-42, -26]), '#48535a', 7); c.fillStyle = '#6d7a81'; c.fillRect(-28, -39, 52, 6); c.fillStyle = '#2b3338'; c.fillRect(26, -26, 8, 48);
    c.beginPath(); c.roundRect(-33, -25, 46, 44, 5); c.fillStyle = '#15a02c'; c.fill(); ink(c, 6); c.fillStyle = '#4fe36a'; c.fillRect(-27, -19, 25, 5); c.fillRect(-27, -9, 34, 4); c.fillRect(-27, 0, 18, 4); for (const y of [-20, -6, 8]) { c.fillStyle = '#c9d2d4'; c.fillRect(20, y, 7, 7); } c.restore();
  }
}

function torso(c, P, provider, L, coat) {
  const { suit, trim } = P, w = L.woman, body = w ? path([-34, -478], [-62, -440, -56, -380], [-40, -335, -58, -266], [22, -254, 92, -266], [74, -330, 88, -385], [92, -440, 70, -474], [20, -462, -34, -478]) : path([-38, -478], [-72, -440, -66, -370], [-66, -310, -64, -264], [20, -252, 98, -266], [104, -330, 103, -380], [100, -440, 74, -474], [20, -460, -38, -478]);
  fill(c, body, suit);
  inside(c, body, () => {
    c.fillStyle = 'rgba(0,0,0,.17)'; c.beginPath(); c.moveTo(-80, -490); c.quadraticCurveTo(-14, -400, -22, -250); c.lineTo(-80, -250); c.fill(); c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(-14, -392, 42, 82); c.fillRect(80, -470, 30, 200);
    for (let i = 0; i < 8; i++) { mark(c, 'rgba(0,0,0,.33)', 3.5, [-12, -386 + i * 10], [28, -383 + i * 10]); mark(c, 'rgba(0,0,0,.33)', 3.5, [76, -386 + i * 10], [96, -388 + i * 10]); }
    const zip = path([26, -470], [66, -470], [72, -400, 70, -290], [38, -290], [38, -400, 26, -470]); fill(c, zip, trim, 6); mark(c, 'rgba(0,0,0,.5)', 4, [47, -468], [55, -400, 54, -292]);
    const yoke = path([-52, -492], [-50, -466], [0, -448, 48, -438], [70, -450, 84, -466], [80, -492]); fill(c, yoke, trim, 6);
  });
  fill(c, path([-36, -506], [-34, -478], [10, -458, 46, -456], [66, -462, 74, -476], [72, -500]), shade(suit, -0.18), 6);   // collar
  mark(c, INK, 5, [46, -482], [47, -457]);
  if (!coat) { c.beginPath(); c.roundRect(-19, -424, 34, 24, 4); c.fillStyle = '#e9ecec'; c.fill(); ink(c, 5); badge(c, provider, -2, -412, 9, '#23303a'); c.beginPath(); c.roundRect(79, -425, 11, 15, 3); c.fillStyle = '#e9ecec'; c.fill(); ink(c, 4); }
  const belt = path([w ? -52 : -66, -308], [20, -290, w ? 84 : 101, -306], [w ? 90 : 101, -276], [20, -258, w ? -58 : -66, -274]); fill(c, belt, trim, 7); inside(c, belt, () => { mark(c, 'rgba(0,0,0,.5)', 4, [-70, -291], [20, -274, 104, -291]); c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(-70, -310, 34, 60); });
  c.beginPath(); c.roundRect(-14, -301, 22, 31, 4); c.fillStyle = shade(trim, -0.12); c.fill(); ink(c, 5); c.beginPath(); c.roundRect(42, -298, 26, 27, 4); c.fillStyle = '#8b979c'; c.fill(); ink(c, 5);
}
function coatFront(c, L) {   // an open jacket worn over the suit
  const l = path([-40, -492], [-76, -440, -70, -360], [-78, -280, -74, -232], [-30, -222, 4, -226], [2, -330, 6, -400], [2, -450, -22, -484]), r = path([72, -484], [100, -440, 106, -380], [108, -290, 108, -234], [96, -228, 84, -230], [82, -340, 84, -400], [80, -450, 62, -470]);
  fill(c, l, L.coat); fill(c, r, L.coat); inside(c, l, () => { c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(-90, -500, 42, 290); mark(c, 'rgba(0,0,0,.45)', 4, [-48, -300], [-16, -296]); }); fill(c, path([-38, -494], [-44, -456], [-20, -436], [8, -398], [4, -446], [-20, -486]), shade(L.coat, 0.12), 6); fill(c, path([66, -482], [90, -456], [84, -400], [74, -440]), shade(L.coat, 0.12), 6);
}
function scarf(c) {
  c.save(); c.translate(0, 17);
  const col = '#7b5c4b', p = path([-48, -500], [-66, -462, -40, -438], [-6, -400, 52, -388], [84, -410, 96, -446], [92, -480, 76, -500]); fill(c, path([50, -420], [44, -360, 58, -322], [84, -330], [90, -334], [94, -390, 84, -430]), shade(col, -0.14)); fill(c, p, col); inside(c, p, () => { for (const k of [0, 18, 36]) mark(c, 'rgba(0,0,0,.42)', 5, [-60, -482 + k], [10, -440 + k, 98, -478 + k]); });
  c.restore();
}

// ---------- head ----------
const FACE = path([-30, -600], [-24, -660, 34, -662], [84, -660, 91, -606], [99, -580, 98, -552], [98, -506, 72, -484], [54, -468, 32, -468], [4, -470, -16, -500], [-32, -520, -30, -600]);
const EAR = path([-24, -566], [-46, -578, -54, -556], [-56, -530, -36, -522], [-26, -520, -20, -530]);
const BEARD = path([-30, -574], [-14, -556, -10, -540], [18, -552, 40, -548], [64, -556, 88, -536], [96, -548, 99, -560], [106, -500, 78, -470], [54, -450, 26, -452], [-8, -456, -24, -494], [-36, -530, -30, -574]);
const curls = (c, col, pts) => { for (const [x, y, r] of pts) { c.beginPath(); c.arc(x, y, r + LINE / 2, 0, TAU); c.fillStyle = INK; c.fill(); } for (const [x, y, r] of pts) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill(); } for (const [x, y, r] of pts) { c.beginPath(); c.arc(x, y, r * 0.62, 3.6, 5.6); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 4; c.stroke(); } };
const strand = (c, ...a) => mark(c, 'rgba(0,0,0,.38)', 4.5, ...a), shine = (c, ...a) => mark(c, 'rgba(255,255,255,.17)', 9, ...a);
const BACK = {
  bob: (c, h) => { fill(c, path([-20, -690], [-104, -684, -98, -590], [-120, -560, -108, -530], [-126, -506, -108, -486], [-90, -462, -64, -474], [-30, -450, 0, -470], [70, -462, 82, -476], [106, -462, 118, -488], [132, -506, 116, -530], [126, -570, 104, -600], [98, -680, 20, -692]), h); },
  straight: (c, h) => { fill(c, path([10, -696], [-104, -692, -98, -580], [-102, -480, -112, -420], [-70, -398, -30, -418], [-10, -440, -6, -480], [60, -520, 104, -600], [96, -694, 10, -696]), h); for (const x of [-84, -64]) strand(c, [x, -560], [x - 8, -480, x - 10, -424]); },
  long: (c, h) => { fill(c, path([10, -690], [-96, -688, -92, -580], [-100, -520, -92, -460], [-60, -444, -30, -468], [20, -520, 60, -600]), h); for (const x of [-78, -58]) strand(c, [x, -560], [x - 6, -500, x, -462]); },
  pony: (c, h) => { fill(c, path([-60, -556], [-112, -546, -112, -500], [-110, -458, -76, -456], [-44, -462, -42, -508], [-44, -540, -60, -556]), h); strand(c, [-84, -536], [-100, -500, -80, -470]); fill(c, path([-68, -566], [-80, -548], [-52, -534], [-44, -552]), '#8d3b2c', 5); },
  topbun: (c, h) => curls(c, h, [[-14, -716, 27], [22, -724, 27], [48, -704, 20], [-40, -694, 20]]),
};
const FRONT = {
  side: (c, h) => { fill(c, path([-34, -544], [-32, -588, -14, -612], [-4, -632, 6, -648], [44, -630, 92, -616], [96, -650, 78, -668], [44, -696, -10, -690], [-66, -690, -88, -642], [-98, -596, -70, -552], [-52, -536, -34, -544]), h); strand(c, [6, -648], [-26, -664, -60, -640]); strand(c, [-18, -608], [-44, -616, -70, -594]); shine(c, [10, -676], [44, -676, 70, -654]); },
  quiff: (c, h) => { fill(c, path([-34, -544], [-26, -570], [-36, -596, -20, -612], [-14, -630, -24, -640], [40, -632, 88, -634], [100, -664, 84, -692], [70, -708, 30, -696], [-10, -716, -56, -688], [-64, -676, -60, -662], [-106, -650, -96, -606], [-88, -570, -68, -548]), h); strand(c, [-60, -662], [-20, -676, 78, -656]); strand(c, [-58, -646], [-70, -610, -54, -566]); shine(c, [0, -692], [40, -690, 78, -680]); },
  curly: (c, h) => curls(c, h, [[-58, -560, 17], [-70, -590, 22], [-74, -622, 24], [-56, -652, 26], [-24, -672, 27], [14, -680, 27], [50, -672, 25], [78, -650, 20], [-34, -632, 26], [0, -652, 24], [40, -654, 20], [-44, -600, 20]]),
  crop: (c, h) => { fill(c, path([-32, -548], [-30, -590, -18, -606], [-20, -630, -8, -638], [40, -650, 90, -628], [94, -660, 70, -676], [20, -696, -30, -684], [-84, -670, -88, -620], [-88, -574, -62, -548]), h); for (const [x, y] of [[-60, -600], [-50, -640], [-10, -660], [34, -666]]) strand(c, [x, y], [x + 8, y - 8, x + 18, y - 4]); },
  bald: (c, h) => { fill(c, path([-32, -544], [-26, -580, -22, -604], [-52, -628, -66, -600], [-76, -566, -56, -540]), h); mark(c, 'rgba(255,255,255,.35)', 9, [30, -646], [58, -644, 70, -628]); },
  long: (c, h) => { fill(c, path([-28, -500], [-20, -560, -10, -600], [2, -640, 44, -664], [80, -650, 94, -600], [106, -650, 74, -680], [20, -706, -40, -684], [-98, -654, -92, -580], [-90, -510, -72, -478], [-48, -470, -28, -500]), h); strand(c, [36, -666], [-40, -650, -54, -500]); shine(c, [-20, -676], [-60, -660, -72, -610]); },
  pony: (c, h) => { fill(c, path([-30, -520], [-24, -560, -8, -596], [14, -634, 46, -652], [78, -640, 93, -584], [108, -650, 70, -682], [20, -708, -40, -686], [-100, -656, -94, -590], [-88, -540, -58, -520], [-42, -508, -26, -520]), h); strand(c, [40, -652], [-20, -650, -58, -548]); strand(c, [30, -668], [-50, -668, -76, -580]); shine(c, [0, -686], [-50, -676, -72, -634]); },
  topbun: (c, h) => curls(c, h, [[-52, -560, 18], [-66, -590, 22], [-66, -626, 25], [-40, -656, 27], [0, -672, 27], [40, -672, 25], [72, -654, 22], [92, -624, 14], [98, -598, 10], [-30, -624, 22], [6, -642, 20], [40, -644, 18]]),
  straight: (c, h) => FRONT.bob(c, h),
  bob: (c, h) => { fill(c, path([40, -664], [2, -640, -16, -600], [-30, -564, -34, -520], [-52, -500, -76, -506], [-104, -560, -92, -620], [-80, -690, 0, -694], [90, -700, 106, -610], [112, -560, 104, -530], [96, -560, 92, -590], [80, -640, 40, -664]), h); strand(c, [32, -674], [-46, -656, -62, -530]); strand(c, [50, -678], [84, -660, 96, -590]); shine(c, [-14, -682], [-60, -670, -76, -620]); },
};
const HATS = {
  fedora: (c) => { const k = '#3a2b26'; fill(c, path([-66, -640], [-62, -700, -44, -716], [6, -734, 62, -716], [78, -700, 84, -642]), k); fill(c, path([-68, -660], [10, -642, 84, -662], [86, -640], [10, -620, -70, -638]), '#1f1614', 6); fill(c, path([-112, -652], [-60, -632, 10, -632], [80, -634, 126, -654], [134, -636, 112, -628], [10, -596, -94, -622], [-124, -632, -112, -652]), k); },
  cowboy: (c) => { const k = '#a37b50'; fill(c, path([-60, -640], [-60, -712, -30, -724], [6, -712, 40, -728], [74, -716, 80, -640]), k); mark(c, 'rgba(0,0,0,.35)', 5, [6, -712], [2, -690, 12, -670]); fill(c, path([-62, -656], [10, -636, 80, -656], [82, -636], [10, -616, -64, -634]), '#5a3322', 6); fill(c, path([-118, -690], [-96, -640, 0, -632], [90, -630, 126, -688], [146, -660, 118, -626], [60, -592, -20, -602], [-120, -606, -132, -650], [-132, -680, -118, -690]), k); },
  hard: (c) => { fill(c, path([-84, -616], [-92, -716, 8, -722], [98, -716, 98, -622]), '#f0b52f'); mark(c, 'rgba(0,0,0,.35)', 5, [-10, -718], [-22, -670, -18, -622]); mark(c, 'rgba(0,0,0,.35)', 5, [28, -718], [40, -670, 40, -622]); mark(c, 'rgba(255,255,255,.5)', 10, [-58, -660], [-52, -690, -34, -700]); fill(c, path([-90, -628], [10, -646, 128, -622], [130, -604, 108, -604], [10, -618, -88, -604]), '#d8961d'); },
};
function head(c, L, T, o = {}) {
  const cover = o.helper ? 'hard' : L.hat, skin = L.skin; c.save(); c.translate(25, -478); c.rotate(o.rot || 0); c.translate(-25, 478);
  if (!(cover && L.style === 'topbun')) BACK[L.style]?.(c, shade(L.hair, -0.12));
  if (!o.asleep) { fill(c, path([-8, -520], [-10, -470], [30, -452, 62, -472], [60, -520]), shade(skin, -0.16), 6); }   // neck
  fill(c, FACE, skin); inside(c, FACE, () => { c.fillStyle = 'rgba(120,70,10,.15)'; c.beginPath(); c.moveTo(-40, -670); c.lineTo(-4, -670); c.quadraticCurveTo(-14, -540, 34, -462); c.lineTo(-40, -462); c.fill(); });
  if (L.beard) { fill(c, BEARD, shade(L.hair, -0.1), 7); }
  // eyes, raised brows, hooked nose
  const shut = o.asleep || (T * 0.29) % 1 > 0.97, up = o.pose === 'think' ? -5 : o.pose === 'read' || o.typing ? 3 : 0;
  for (const [x, s] of [[16, -1], [69, 1]]) {
    if (shut) mark(c, INK, 6, [x - 9, -578], [x, -570, x + 9, -578]); else { c.beginPath(); c.ellipse(x, -580 + up, 7, 13, 0, 0, TAU); c.fillStyle = INK; c.fill(); if (L.woman) mark(c, INK, 4, [x + s * 4, -590 + up], [x + s * 12, -596 + up]); }
    const y = -609 + up * 0.8; mark(c, INK, 6.5, s < 0 ? [x - 14, y + 7] : [x + 13, y + 7], [x + s * 4, y - 3, x - s * 8, y - 5]);
  }
  mark(c, INK, 6, [47, -580], [60, -563, 61, -554], [56, -545, 46, -549]);
  // mouth
  if (o.asleep) mark(c, INK, 6, [28, -524], [42, -518, 56, -526]);
  else if (o.pose === 'think') { mark(c, INK, 7, [24, -520], [44, -528, 62, -524]); }
  else {
    const open = o.pose === 'cheer' || o.pose === 'wave' || o.pose === 'joy' ? 14 : o.say || 0, w = L.woman, a = w ? 22 : 1, b = w ? 70 : 84, m = w ? path([a, -531], [46, -522, b, -531], [64, -503 + open, 45, -503 + open], [28, -503 + open, a, -531]) : path([a, -533], [44, -517, b, -532], [76, -500 + open, 44, -500 + open], [14, -501 + open, a, -533]);
    if (L.woman) { c.strokeStyle = INK; c.lineWidth = 16; c.lineJoin = 'round'; c.stroke(m); c.strokeStyle = '#b3223f'; c.lineWidth = 9; c.stroke(m); c.fillStyle = '#fff'; c.fill(m); }
    else { fill(c, m, '#fff', 6.5); mark(c, INK, 6, [a - 6, -540], [a - 4, -532, a + 4, -530]); mark(c, INK, 6, [b - 3, -529], [b + 5, -531, b + 6, -540]); }
    if (open) inside(c, m, () => { c.fillStyle = '#7a1f1f'; c.fillRect(0, -509, 100, 40); c.fillStyle = '#d9636a'; c.beginPath(); c.ellipse(46, -478, 20, 10, 0, 0, TAU); c.fill(); });
    if (!L.beard) mark(c, INK, 5, [37, -482 + open * 0.7], [45, -479 + open * 0.7, 52, -483 + open * 0.7]);
  }
  fill(c, EAR, skin, 7); mark(c, INK, 4.5, [-42, -556], [-34, -558, -34, -540]);
  if (L.glasses) { for (const [x, w] of [[14, 25], [70, 21]]) { c.beginPath(); c.roundRect(x - w, -600, w * 2, 40, 13); c.fillStyle = 'rgba(190,235,240,.4)'; c.fill(); ink(c, 13); c.strokeStyle = '#dfe5e6'; c.lineWidth = 6; c.stroke(); } mark(c, INK, 7, [-12, -584], [-36, -574]); }
  if (cover) { c.save(); const clip = new Path2D(); clip.rect(-200, -640, 400, 300); c.clip(clip); FRONT[L.style](c, L.hair); c.restore(); HATS[cover](c); } else FRONT[L.style](c, L.hair);
  c.restore();
}

/**
 * Draws one dweller, feet at 0,0 and facing right.
 * pose: walk stand sit sittype type think read work wave sleep cheer
 *       joy talk listen sittalk sitlisten: look.cue = { age, left } holds seconds into and to go of the gesture
 */
export const STRIDE = 10.5;   // steps keep pace with the walking speed in crew.js
export function drawDweller(c, { provider, look: L, pose, t, helper }) {
  const P = PROVIDERS[provider] || PROVIDERS.claude, T = t + L.seed, suit = P.suit, skin = L.skin, coat = L.gear === 'coat' && !helper;
  c.save(); c.scale(SCALE, SCALE);
  if (pose === 'sleep') {   // lying on a bunk under a blanket
    const b = Math.sin(T * 1.6) * 5; 
    c.save(); c.translate(-215, -92); c.rotate(-1.42); c.scale(0.92, 0.92); c.translate(-28, 570); head(c, { ...L, hat: null }, T, { asleep: true }); c.restore();
    const q = path([-120, 0], [-134, -90 - b, -60, -122 - b], [60, -140 - b, 190, -112 - b], [300, -110, 330, -66], [344, -20, 336, 0]); fill(c, q, suit); inside(c, q, () => { c.fillStyle = 'rgba(0,0,0,.17)'; c.fillRect(-140, -44, 500, 60); mark(c, P.trim, 24, [-78, -120], [-104, -60, -88, 6]); mark(c, 'rgba(0,0,0,.35)', 5, [60, -108], [90, -70, 80, -30]); mark(c, 'rgba(0,0,0,.35)', 5, [200, -96], [220, -60, 206, -26]); }); c.restore(); return;
  }
  if (helper) c.scale(0.8, 0.8);
  const sit = pose.startsWith('sit'), typing = pose === 'type' || pose === 'sittype', walk = pose === 'walk', th = T * STRIDE;
  const cue = L.cue || { age: 9, left: 9 }, talk = pose.endsWith('talk'), listen = pose.endsWith('listen'), joy = pose === 'joy', soft = (v) => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q); }, ease = soft(Math.min(cue.age, cue.left) / 0.3);
  const beat = joy ? (cue.age / 0.52) % 1 : 0, hop = joy && cue.age < 1.56 ? Math.max(0, Math.sin((beat - 0.28) / 0.62 * Math.PI)) * (beat > 0.28 && beat < 0.9) : 0, bend = joy && cue.age < 1.7 && !hop ? 15 * Math.sin((beat < 0.28 ? beat / 0.28 : (1 - beat) / 0.1 * 0.5) * Math.PI) : 0, air = hop * 46;   // crouch, jump, land
  const say = talk ? ease * Math.max(0, Math.sin(T * 13) * 0.6 + Math.sin(T * 7.3) * 0.5) * 15 : 0, nod = listen ? ease * Math.max(0, Math.sin(cue.age * 7)) * (cue.age % 1.9 < 0.9 ? 0.09 : 0) : 0;
  const breathe = Math.sin(T * 2.1) * 2.5, drop = sit ? 136 : walk ? 19 - Math.abs(Math.sin(th)) * 13 : 3 + bend - air;
  const boot = L.gear === 'pack' ? '#5b3a29' : '#4a2a26', nearHip = [-10, -282 + drop], farHip = [44, -282 + drop], slim = L.woman;
  const step = (a) => { const s = Math.sin(a), k = -Math.cos(a); return { p: [18 + k * 98, -24 - Math.max(0, s) * 46], r: s > 0 ? 0.62 * Math.max(0, -k) * Math.min(1, s * 3) - 0.28 * Math.max(0, k) : k < -0.55 ? (-0.55 - k) * 0.7 : 0 }; };

  // arms: far one goes behind the body
  const S1 = [L.woman ? -38 : -43, -428], S2 = [L.woman ? 70 : 78, -424], sleeve = coat ? L.coat : suit, tap = (o) => Math.sin(T * 17 + o) * 9, swing = Math.cos(th) * 0.5, hang = (S, a, l) => [S[0] + Math.sin(a) * l, S[1] + Math.cos(a) * l];
  const near = { col: sleeve, skin, wrist: !helper, w: L.woman ? 64 : 0 }, far = { col: shade(sleeve, -0.16), skin: shade(skin, -0.06), w: L.woman ? 58 : 64 };
  let n = [-88, -250], f = [126, -248], nb = -1, fb = -1;
  if (walk) { n = hang(S1, swing - 0.2, 190); f = hang(S2, -swing + 0.12, 188); nb = fb = 1; }
  else if (typing) { const y = sit ? -380 : -322; n = [112, y + tap(0)]; f = [166, y - 8 + tap(2)]; nb = fb = 1; near.fist = far.fist = true; }
  else if (pose === 'think') { n = [44, -424 + breathe]; nb = 1; near.fist = true; near.turn = Math.PI + 0.25; near.wrist = false; }
  else if (pose === 'read') { n = [104, -336]; f = [150, -342]; nb = fb = 1; near.fist = far.fist = true; }
  else if (pose === 'work') { const k = Math.max(0, Math.sin(T * 7)); n = [118 - k * 20, -330 - k * 130]; f = [140, -318]; nb = fb = 1; near.fist = far.fist = true; }
  else if (pose === 'wave') { const k = Math.sin(T * 9); f = [176 + k * 12, -584]; fb = 1; far.turn = Math.PI + 0.1 + k * 0.32; far.flip = true; }
  else if (pose === 'cheer') { const k = Math.sin(T * 9) * 10; n = [-150 + k, -588]; f = [172 - k, -588]; nb = -1; fb = 1; near.turn = Math.PI - 0.2; far.turn = Math.PI + 0.2; near.wrist = false; }
  else if (joy) { const k = Math.sin(cue.age * 12) * 12, u = (a, b) => a + (b - a) * ease; n = [u(-88, -148 + k), u(-250, -588 - hop * 14)]; f = [u(126, 170 - k), u(-248, -588 - hop * 14)]; nb = -1; fb = 1 - 2 * (1 - ease); if (ease > 0.5) { near.turn = Math.PI - 0.2; far.turn = Math.PI + 0.2; near.wrist = false; } }
  else if (sit) { n = [64, -318]; f = [118, -322]; nb = fb = 1; }
  if (talk) { const g = ease, w = Math.sin(T * 4.6), v = Math.sin(T * 2.9 + 1), to = [116 + w * 16, -392 + v * 26 - Math.abs(w) * 10], u = (a, b) => a + (b - a) * g; n = [u(n[0], to[0]), u(n[1], to[1])]; nb = u(nb, 1); }
  else if (listen && !sit) { const u = (a, b) => a + (b - a) * ease; n = [u(-88, 66), u(-250, -326 + breathe)]; f = [u(126, 116), u(-248, -330 + breathe)]; nb = fb = 1 - 2 * (1 - ease); }   // hands together, all ears

  const up = (fn) => { c.save(); c.translate(0, drop - breathe * 0.5); fn(); c.restore(); };
  up(() => {
    if (L.gear === 'pack' && !helper) { fill(c, path([-52, -470], [-124, -466, -122, -400], [-126, -320, -104, -300], [-60, -296], [-40, -400]), '#a9803a'); fill(c, path([-60, -488], [-116, -492, -116, -470], [-114, -450, -60, -452]), '#c9a24e'); mark(c, INK, 5, [-120, -384], [-70, -378]); }
    arm(c, S2, f, -fb, far);
  });
  if (sit) { leg(c, farHip, [132, -24], 0, shade(suit, -0.12), boot, slim); leg(c, nearHip, [104, -24], 0, suit, boot, slim); }
  else if (walk) { const a = step(th + Math.PI), b = step(th); leg(c, farHip, [a.p[0] + 14, a.p[1]], a.r, shade(suit, -0.12), boot, slim); leg(c, nearHip, [b.p[0] - 8, b.p[1]], b.r, suit, boot, slim); }
  else { leg(c, farHip, [66, -26 - air], hop * 0.35, shade(suit, -0.12), boot, slim); leg(c, nearHip, [-20, -22 - air], hop * 0.35, suit, boot, slim); }

  up(() => {
    torso(c, P, provider, L, coat); if (coat) coatFront(c, L);
    if (L.gear === 'pack' && !helper) for (const [x, y] of [[-24, 0], [80, 4]]) { mark(c, INK, 28, [x - 8, -474 + y], [x + 10, -420, x + 4, -350]); mark(c, '#8a5a34', 17, [x - 8, -474 + y], [x + 10, -420, x + 4, -350]); c.beginPath(); c.roundRect(x - 7, -400, 25, 17, 3); c.fillStyle = '#b8bfc1'; c.fill(); ink(c, 5); }
    const rot = (pose === 'think' ? -0.04 : typing ? 0.06 : pose === 'read' ? 0.12 : talk ? ease * Math.sin(T * 3.4) * 0.045 : joy ? -0.05 * ease : nod) + Math.sin(walk ? th * 2 : T * 1.1) * 0.02;
    head(c, L, T, { rot, pose, typing, helper, say }); if (L.gear === 'scarf' && !helper) scarf(c);
    if (pose === 'read') { c.save(); c.translate(150, -392); c.rotate(-0.14 + Math.sin(T * 1.3) * 0.03); fill(c, path([-46, -62], [46, -62], [46, 58], [-46, 58]), '#8a5a34'); fill(c, path([-37, -52], [38, -52], [38, 48], [-37, 48]), '#f1e7c8', 5); c.fillStyle = '#9aa3a6'; c.beginPath(); c.roundRect(-18, -74, 36, 20, 5); c.fill(); ink(c, 5); for (let i = 0; i < 5; i++) mark(c, '#83795f', 5, [-26, -36 + i * 17], [i % 2 ? 14 : 26, -36 + i * 17]); c.restore(); }
    arm(c, S1, n, -nb, near);
    if (pose === 'work') { const k = Math.max(0, Math.sin(T * 7)), { e } = joint(S1, n, 104, 100, -nb); c.save(); c.translate(e[0] + 20, e[1] + 8); c.rotate(-0.25 - k * 0.9); mark(c, INK, 25, [-22, 0], [96, 0]); mark(c, '#a5713f', 13, [-22, 0], [96, 0]); fill(c, path([78, -46], [116, -46], [118, 40], [78, 40]), '#98a3a8'); fill(c, path([-16, -21], [22, -21], [24, 21], [-16, 21]), skin, 7); c.restore(); }
  });
  c.restore();
}
