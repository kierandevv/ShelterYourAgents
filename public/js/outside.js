// The wasteland, the rock around the vault and the black cutaway in front of it.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from './build.js';
import { atlas, noise } from './atlas.js';
import { ROOMS, H, PITCH, SHAFT } from './rooms.js';
import { rng, TAU } from './paint.js';

const BOTTOM = 4 * PITCH + H, E = 15, S0 = ROOMS[0], S1 = ROOMS[1], RIGHT = 1130;
export const GROUND = -H;   // height of the surface, y up
const OUT = [[S0.x - E, E], [S1.x + S1.w + E, E], [S1.x + S1.w + E, -PITCH + E], [RIGHT + E, -PITCH + E], [RIGHT + E, -BOTTOM - E], [-E, -BOTTOM - E], [-E, -PITCH + E], [S0.x - E, -PITCH + E]];
const HILL = [[104, GROUND], [136, -96], [156, -30], [170, 26], [300, 50], [460, 62], [700, 84], [930, 62], [1120, 34], [1330, 52], [1700, 44], [3400, 60]];
const v2 = ([x, y]) => new THREE.Vector2(x, y);

const cloth = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function buildOutside(scene) {
  const far = new THREE.Group(); far.matrixAutoUpdate = false; scene.add(far);
  const card = (tex, x, y, d, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, depthWrite: false })); m.position.set(x, y + h / 2, -d); far.add(m); return m; };
  const r = rng(77);

  card(cloth(1024, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); [['#050b1f', 0], ['#0e2450', 0.42], ['#2b5a8c', 0.74], ['#86a3b0', 0.93], ['#c9b48e', 1]].forEach(([k, s]) => g.addColorStop(s, k)); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(235,243,255,${r() * 0.85})`; const s = r() * 1.5; c.fillRect(r() * w, r() * h * 0.75, s, s); } }), 300, GROUND - 160, 1500, 7600, 2500).renderOrder = -10;
  card(cloth(256, 256, (c) => { let g = c.createRadialGradient(128, 128, 40, 128, 128, 128); g.addColorStop(0, 'rgba(200,225,255,.55)'); g.addColorStop(1, 'rgba(200,225,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); g = c.createRadialGradient(112, 112, 6, 128, 128, 48); g.addColorStop(0, '#fffef4'); g.addColorStop(1, '#c4d0dc'); c.fillStyle = g; c.beginPath(); c.arc(128, 128, 46, 0, TAU); c.fill(); c.fillStyle = 'rgba(120,140,165,.35)'; for (const [x, y, q] of [[112, 118, 10], [142, 142, 8], [138, 106, 5], [118, 146, 6]]) { c.beginPath(); c.arc(x, y, q, 0, TAU); c.fill(); } }), -150, 210, 1450, 300, 300).renderOrder = -9;
  const ridge = (seed, top, side, snow) => cloth(2048, 512, (c, w, h) => { const q = rng(seed); let x = -60; const p = []; while (x < w + 160) { p.push([x, h * (0.28 + q() * 0.5)]); x += 50 + q() * 130; } c.beginPath(); c.moveTo(-90, h); p.forEach((a) => c.lineTo(...a)); c.lineTo(w + 90, h); c.closePath(); const g = c.createLinearGradient(0, 60, 0, h); g.addColorStop(0, top); g.addColorStop(1, snow); c.fillStyle = g; c.fill(); c.clip(); p.forEach(([a, b], i) => { if (!i || p[i - 1][1] < b) return; c.beginPath(); c.moveTo(a, b); c.lineTo(a + 34, b + 90); c.lineTo(a + 8, b + 170); c.lineTo(a + 90, h); c.lineTo(a + 330, h); c.closePath(); c.fillStyle = side; c.fill(); }); });
  card(ridge(3, '#5d7fa3', 'rgba(20,38,74,.5)', '#8fa3ae'), 200, GROUND - 60, 1300, 5600, 720).renderOrder = -8;
  card(ridge(11, '#3f5c7c', 'rgba(12,24,48,.55)', '#7c8c92'), -200, GROUND - 60, 1100, 5200, 420).renderOrder = -7;

  // desert floor, dead trees, boulders and the concrete mouth of the vault
  const b = new Builder(), tan = new THREE.Color('#a89268'); for (let i = 0; i < 46; i++) for (let k = 0; k < 17; k++) { const s = 0.72 + r() * 0.42, x = -2200 + i * 52; b.slab(x, x + 52, k * 60, k * 60 + 60, GROUND, '#' + tan.clone().multiplyScalar(s).getHexString(), 'stone'); }
  const tree = (x, d, s) => { const grow = (x0, y0, d0, a, l, w, n) => { const x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l, d1 = d0 + (r() - 0.5) * l * 0.7, dir = new THREE.Vector3(x1 - x0, y1 - y0, d0 - d1), g = new THREE.CylinderGeometry(w * 0.62, w, dir.length(), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())); g.translate((x0 + x1) / 2, (y0 + y1) / 2, -(d0 + d1) / 2); b.geo(g, '#4a3c33'); if (n) { grow(x1, y1, d1, a + 0.35 + r() * 0.4, l * 0.68, w * 0.6, n - 1); grow(x1, y1, d1, a - 0.3 - r() * 0.4, l * 0.72, w * 0.6, n - 1); } }; grow(x, GROUND - 3, d, 1.5 + r() * 0.2, 34 * s, 4.6 * s, 3); };
  for (const [x, d, s] of [[-60, 90, 1.25], [-250, 200, 1.4], [-430, 120, 1.1], [30, 260, 1.2], [-150, 380, 1.5], [-620, 300, 1.5], [-820, 170, 1.2], [-1100, 260, 1.4]]) tree(x, d, s);
  for (let i = 0; i < 90; i++) { const x = -1500 + r() * 1600, d = 50 + r() * 700, q = 4 + r() * r() * 26, g = new THREE.IcosahedronGeometry(q, 0); g.scale(1.3, 0.75, 1); g.rotateY(r() * 6); g.translate(x, GROUND + q * 0.3, -d); b.geo(g, i % 3 ? '#8b7c62' : '#6f6656'); }
  for (let i = 0; i < 16; i++) { const x = -1500 + i * 105 + r() * 50, h = 50 + r() * 120, w = 30 + r() * 34; b.box(x, GROUND, 760, w, h, 40, '#4d5a68'); b.box(x + w * 0.2, GROUND + h - 2, 760, w * 0.5, 16 + r() * 20, 30, '#435060'); for (let k = 0; k < 5; k++) b.pic(x - w / 3 + r() * w * 0.6, GROUND + 14 + r() * (h - 24), 738, 4, 5, 'white', { tint: r() > 0.72 ? '#ffd27a' : '#1c2632' }); }
  const con = '#8d9296'; b.prism([[84, GROUND], [122, -92], [142, -30], [156, 20], [180, 20], [180, GROUND]], -12, 90, con, { bevel: 2 }); for (let i = 0; i < 4; i++) b.box(160 - i * 2, -132 + i * 34, -13, 26 + (3 - i) * 7, 5, 3, '#5d6265', { bevel: 1 }); b.box(166, 18, 30, 44, 9, 100, '#74797c', { bevel: 2 }); b.box(100, GROUND, 24, 56, 9, 96, '#74797c', { bevel: 2 });
  b.cyl(70, GROUND, 24, 2.4, 60, '#5b4a35', { seg: 8 }); b.box(66, GROUND + 44, 20, 60, 22, 4, '#d9a62e', { bevel: 1 }); b.pic(66, GROUND + 55, 16.6, 52, 15, 'hazard');
  const ground = new THREE.Mesh(b.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas, side: THREE.DoubleSide })); far.add(ground);

  // rock face, level with the front of the rooms
  const face = new THREE.Shape([[-3400, GROUND], ...HILL, [3400, -2600], [-3400, -2600]].map(v2)); face.holes.push(new THREE.Path(OUT.map(v2)));
  const fg = new THREE.ShapeGeometry(face), uv = fg.attributes.position, tex = noise.clone(); tex.repeat.set(1, 1); tex.needsUpdate = true; for (let i = 0; i < uv.count; i++) fg.attributes.uv.setXY(i, uv.getX(i) / 330, uv.getY(i) / 330);
  scene.add(new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: '#2b1d13', map: tex, fog: false })));

  const height = (x) => { if (x < HILL[0][0]) return GROUND; for (let i = 1; i < HILL.length; i++) if (x < HILL[i][0]) { const [a, c] = [HILL[i - 1], HILL[i]]; return a[1] + ((c[1] - a[1]) * (x - a[0])) / (c[0] - a[0]); } return 50; };
  const inside = (x, y, m) => y > -BOTTOM - E - m && x > -E - m && x < RIGHT + E + m && (y < -PITCH + E + m || (x > S0.x - E - m && x < S1.x + S1.w + E + m && y < E + m));
  const g0 = new THREE.IcosahedronGeometry(1, 1), gp = g0.attributes.position, seen = new Map(), q = rng(2); for (let i = 0; i < gp.count; i++) { const k = [gp.getX(i), gp.getY(i), gp.getZ(i)].map((n) => n.toFixed(3)).join(); if (!seen.has(k)) seen.set(k, 0.78 + q() * 0.36); const s = seen.get(k); gp.setXYZ(i, gp.getX(i) * s, gp.getY(i) * s, gp.getZ(i) * s); } g0.computeVertexNormals();
  const spots = []; const add = (x, y, s, k) => { if (!inside(x, y, s * 0.9)) spots.push([x, y, s, k]); };
  for (let gx = -1300; gx < 2500; gx += 27) for (let gy = -1500; gy < 90; gy += 25) { const x = gx + r() * 24, y = gy + r() * 22, top = height(x); if (y > top - 12) continue; const deep = Math.min(1, (top - y) / 900); if (r() > 0.93) continue; add(x, y, 7 + r() * r() * 17, 0.95 - deep * 0.62); }
  for (let x = -1500; x < 2600; x += 9) { const y = height(x); if (x > 96 && x < 206) continue; spots.push([x + r() * 6, y - 3 - r() * 5, 5 + r() * 8, 1.5]); }
  const rocks = new THREE.InstancedMesh(g0, new THREE.MeshLambertMaterial({ flatShading: true, fog: false }), spots.length), o = new THREE.Object3D(), tint = new THREE.Color();
  spots.forEach(([x, y, s, k], i) => { o.position.set(x, y, -s * 0.35); o.rotation.set(r() * 6, r() * 6, r() * 6); o.scale.set(s * (1 + r() * 0.5), s, s * 0.8); o.updateMatrix(); rocks.setMatrixAt(i, o.matrix); tint.set(['#7a6148', '#6b5743', '#8a7054', '#5f5346'][i % 4]).multiplyScalar(k * (0.8 + r() * 0.35)); rocks.setColorAt(i, tint); }); scene.add(rocks);

  // black cutaway with a hole for every room, softened corners and pipes in silhouette
  const mask = new THREE.Shape(OUT.map(v2)), hole = (pts) => mask.holes.push(new THREE.Path(pts.map(v2)));
  for (const m of ROOMS) { const a = m.x + (m.left ? 1 : 3), c = m.x + m.w - (m.left ? 3 : 1), t = -m.y - 1, y = -m.y - H + 1, j = 29, k = 33; hole([[a, y], [c, y], [c, t - k], [c - j, t], [a + j, t], [a, t - k]]); }
  hole([[SHAFT.x + 11, -BOTTOM + 1], [SHAFT.x + SHAFT.w - 11, -BOTTOM + 1], [SHAFT.x + SHAFT.w - 11, -1], [SHAFT.x + 11, -1]]);
  const black = new THREE.MeshBasicMaterial({ color: '#040505', fog: false }), front = new THREE.Mesh(new THREE.ShapeGeometry(mask), black); front.position.z = 1; scene.add(front);
  const s = new Builder(), ink = '#040505', q2 = rng(31); for (let f = 1; f < 5; f++) s.box(SHAFT.x + SHAFT.w / 2, -f * PITCH + 1, -2, SHAFT.w, PITCH - H - 1, 2, ink);
  for (const m of ROOMS) { const t = -m.y, fl = -m.y - H, a = m.x, w = m.w; for (const side of [0, 1]) { const x = side ? a + w : a, d = side ? -1 : 1, l = 26 + q2() * 40; if (q2() > 0.35) s.pipe([[x, t - 34 - q2() * 14, -3], [x + d * 13, t - 34, -3], [x + d * 13, t, -3]], 2.6, ink); if (q2() > 0.4) s.box(x + d * (30 + l / 2), t - 5, -3, l, 6, 2, ink, { bevel: 0 }); } if (m.id === 'gate' || m.id === 'run') { const x0 = m.id === 'gate' ? a + 6 : a + w - 96, n = 3; for (let i = 0; i <= n; i++) s.box(x0 + i * 30, fl, -3, 2.6, 22, 2, ink, { bevel: 0 }); for (const y of [11, 21]) s.box(x0 + 45, fl + y, -3, 92, 2.6, 2, ink, { bevel: 0 }); } }
  scene.add(new THREE.Mesh(s.geometry(), black));

  // riveted steel edge
  const rim = new Builder(); OUT.forEach(([ax, ay], i) => { const [bx, by] = OUT[(i + 1) % OUT.length], len = Math.hypot(bx - ax, by - ay), n = Math.round(len / 40), hz = Math.abs(by - ay) < 1; rim.box((ax + bx) / 2, (ay + by) / 2 - (hz ? 4 : len / 2), -5, hz ? len + 8 : 8, hz ? 8 : len, 10, '#2f3436', { bevel: 1.6 }); for (let k = 0; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, y = ay + ((by - ay) * k) / n; rim.box(x, y - 7, -6, hz ? 18 : 14, 14, 14, '#454b4d', { bevel: 3 }); rim.ball(x, y, -13.6, 2.2, '#83898a'); } });
  scene.add(new THREE.Mesh(rim.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false })));

  scene.add(new THREE.HemisphereLight('#a9c4ea', '#5b4028', 1.5)); const moon = new THREE.DirectionalLight('#dbe8ff', 2.6); moon.position.set(-0.7, 1, 0.9); scene.add(moon);
  scene.fog = new THREE.Fog('#7d97a8', 1000, 2000); return { far };
}
