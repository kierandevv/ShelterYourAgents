// Builds one merged mesh per room out of simple solids.
// Room space: x from the left wall, y up from the floor, d = depth away from the viewer.
import * as THREE from '../vendor/three/three.module.js';
import { cell } from './atlas.js';

const tmp = new THREE.Color(), V = THREE.Vector3, up = new V(0, 1, 0);
export const lin = (hex) => { if (Array.isArray(hex)) return hex; tmp.set(hex); return [tmp.r, tmp.g, tmp.b]; };
const times = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
const tall = (h) => (h > 9 ? 1 : h > 4 ? 0.5 : 0);   // how strongly a solid is painted darker towards its foot
const paint = (c, f, h) => { const k = tall(h); return times(c, 1 + k * (-0.2 + 0.3 * f)); };

export class Builder {
  constructor() {
    this.pos = []; this.nor = []; this.col = []; this.uv = []; this.em = [];
    this.live = { pos: [], uv: [] };          // animated screens
    this.beams = { pos: [], col: [] };        // light shafts, drawn additively
    this.lamps = []; this.glows = [];
    this.m = new THREE.Matrix4(); this.white = cell('white');
  }

  // Run fn with everything it builds moved to x,y,d and turned by ry.
  at(x, y, d, ry, fn) {
    const keep = this.m; this.m = keep.clone().multiply(new THREE.Matrix4().makeRotationY(ry || 0).setPosition(x, y, -d)); fn(); this.m = keep;
  }
  // The same, turned any way: o.rx, o.ry, o.rz.
  turn(x, y, d, o, fn) {
    const keep = this.m; this.m = keep.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)).setPosition(x, y, -d)); fn(); this.m = keep;
  }

  tri(a, b, c, color, em = 0, uvs, normals) {   // color: one, or one for each corner
    const e = this.m.elements, P = this.pos, at = P.length, many = Array.isArray(color[0]), u = uvs?.cell || this.white; let nx = 0, ny = 0, nz = 0;   // plain sums: this runs a few hundred thousand times
    for (let i = 0; i < 3; i++) { const v = i ? (i > 1 ? c : b) : a, x = v[0], y = v[1], z = v[2]; P.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); }
    if (!normals) { const x1 = P[at + 3] - P[at], y1 = P[at + 4] - P[at + 1], z1 = P[at + 5] - P[at + 2], x2 = P[at + 6] - P[at], y2 = P[at + 7] - P[at + 1], z2 = P[at + 8] - P[at + 2]; nx = y1 * z2 - z1 * y2; ny = z1 * x2 - x1 * z2; nz = x1 * y2 - y1 * x2; }
    for (let i = 0; i < 3; i++) {
      if (normals) { const [x, y, z] = normals[i]; nx = e[0] * x + e[4] * y + e[8] * z; ny = e[1] * x + e[5] * y + e[9] * z; nz = e[2] * x + e[6] * y + e[10] * z; }
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, q = many ? color[i] : color; this.nor.push(nx / l, ny / l, nz / l); this.col.push(q[0], q[1], q[2]); this.em.push(em);
      this.uv.push(u[0] + (uvs ? uvs[i][0] : 0.5) * u[2], u[1] + (uvs ? uvs[i][1] : 0.5) * u[3]);
    }
  }
  // Counter-clockwise from bottom left. tex: a picture's name, or { t, u: [from, to], v: [from, to] } for a part of it.
  quad(a, b, c, d, color, em, tex, nor) {
    const k = Array.isArray(color[0]) ? color : [color, color, color, color], [u0, u1] = tex?.u || [0, 1], [v0, v1] = tex?.v || [0, 1], T = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], N = nor || null;
    for (const [i, j, l] of [[0, 1, 2], [0, 2, 3]]) { const P = [a, b, c, d], U = tex && [T[i], T[j], T[l]]; if (U) U.cell = cell(tex.t || tex); this.tri(P[i], P[j], P[l], [k[i], k[j], k[l]], em, U, N && [N[i], N[j], N[l]]); }
  }
  // Cover a flat stretch with pictures of size tw by th, cut off at the ends. at(u, v) gives the place. The pictures are mixed and mirrored so none repeats side by side.
  tiled(at, u0, u1, v0, v1, tw, th, names, tint, r) {
    const n = Math.max(1, Math.round((u1 - u0) / tw)), m = Math.max(1, Math.round((v1 - v0) / th)), du = (u1 - u0) / n, dv = (v1 - v0) / m; let last = '';
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      let t; do t = names[Math.floor(r() * names.length)]; while (names.length > 1 && t === last); last = t; const f = r() > 0.5, a = u0 + i * du, b = a + du, c = v0 + j * dv, d = c + dv, w = Math.min(1, du / tw);
      this.quad(at(a, c), at(b, c), at(b, d), at(a, d), [tint(a, c), tint(b, c), tint(b, d), tint(a, d)], 0, { t, u: f ? [w, 0] : [0, w] });
    }
  }

  // Box standing on y, centred on x and d. The rounded edges are lighter, as if worn.
  box(x, y, d, w, h, dep, hex, o = {}) {
    const c = lin(hex), em = o.em || 0, b = Math.min(o.bevel ?? 1.1, w / 3, h / 3, dep / 3), X = w / 2, Y = h / 2, Z = dep / 2, H = [X, Y, Z], col = (v, k = 1) => times(em > 0.5 ? c : paint(c, (v[1] + Y) / h, h), k);
    const axis = (i, s) => { const n = [0, 0, 0]; n[i] = s; return n; }, p = (i, j, k, s) => { const v = [0, 0, 0]; v[i] = s[0]; v[j] = s[1]; v[k] = s[2]; return v; };
    this.turn(x, y + h / 2, d, o, () => {
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {   // faces
        const j = (i + 1) % 3, k = (i + 2) % 3, a = H[j] - b, q = H[k] - b, f = s * H[i], P = (m, n) => p(i, j, k, [f, m * a, n * q]), Q = s > 0 ? [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)] : [P(-1, -1), P(-1, 1), P(1, 1), P(1, -1)];
        this.quad(...Q, Q.map((v) => col(v)), em, o.tex);
      }
      if (b <= 0.15) return;
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) for (const t of [-1, 1]) {   // edges, shaded as if round
        const j = (i + 1) % 3, k = (i + 2) % 3, l = H[i] - b, P = (m, u) => p(i, j, k, u ? [m * l, s * H[j], t * (H[k] - b)] : [m * l, s * (H[j] - b), t * H[k]]), J = axis(j, s), K = axis(k, t);
        const [Q, N] = s * t > 0 ? [[P(-1, 1), P(1, 1), P(1, 0), P(-1, 0)], [J, J, K, K]] : [[P(-1, 0), P(1, 0), P(1, 1), P(-1, 1)], [K, K, J, J]]; this.quad(...Q, Q.map((v) => col(v, 1.42)), em, null, N);
      }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {   // corners
        const A = [sx * X, sy * (Y - b), sz * (Z - b)], B = [sx * (X - b), sy * Y, sz * (Z - b)], C = [sx * (X - b), sy * (Y - b), sz * Z], k = col(B, 1.42), N = [axis(0, sx), axis(1, sy), axis(2, sz)];
        sx * sy * sz > 0 ? this.tri(A, B, C, k, em, null, N) : this.tri(A, C, B, k, em, null, [N[0], N[2], N[1]]);
      }
    });
    if (o.front) this.pic(x, y + h / 2, d - dep / 2 - 0.3, w - b * 2, h - b * 2, o.front, { em: o.frontEm });
  }
  // A chunky box with rounded corners, seen from the front. r: corner radius, or [top, bottom]. bevel: how far the front edge rolls back.
  rbox(x, y, d, w, h, dep, hex, o = {}) {
    const c = lin(hex), em = o.em || 0, lim = Math.min(w, h) / 2, R = [].concat(o.r ?? 4), rt = Math.min(R[0], lim), rb = Math.min(R[1] ?? R[0], lim), b = Math.min(o.bevel ?? 2, dep / 2), pts = [], n = o.seg || (lim < 4 || rt < 1.6 ? 2 : rt < 3.4 ? 3 : 5);
    for (const [sx, sy, a0, r] of [[1, 1, 0, rt], [-1, 1, 1, rt], [-1, -1, 2, rb], [1, -1, 3, rb]]) for (let i = 0; i <= n; i++) { const a = (a0 + i / n) * Math.PI / 2, C = Math.cos(a), S = Math.sin(a); pts.push([sx * (w / 2 - r) + C * r, sy * (h / 2 - r) + S * r, C, S]); }
    const rings = [[b, 0, 1], [b * 0.62, b * 0.08, 0.86], [b * 0.08, b * 0.62, 0.4], [0, b, 0], [0, dep, 0]], half = Math.min(w, h) / 2, P = ([px, py, C, S], [q, z]) => { const k = Math.min(q, half - 0.05); return [px - C * k, py - S * k, dep / 2 - z]; }, col = (v, k = 1) => times(em > 0.5 ? c : paint(c, (v[1] + h / 2) / h, h), k);
    this.turn(x, y + h / 2, d, o, () => {
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01 && Math.abs(p[2] - q[2]) < 0.01) continue;
        const a = P(p, rings[0]), e = P(q, rings[0]), o0 = [0, 0, dep / 2]; this.tri(o0, a, e, [col(o0), col(a), col(e)], em, null, [[0, 0, 1], [0, 0, 1], [0, 0, 1]]);
        for (let k = 0; k < rings.length - 1; k++) {
          const s = rings[k], t = rings[k + 1], N = (g, u) => { const z = u[2], m = Math.sqrt(1 - z * z); return [g[2] * m, g[3] * m, z]; }, A = P(p, s), B = P(p, t), C = P(q, t), D = P(q, s), l = k < 3 ? 1.22 : 1;
          this.quad(A, B, C, D, [col(A, l), col(B, l), col(C, l), col(D, l)], em, null, [N(p, s), N(p, t), N(q, t), N(q, s)]);
        }
      }
      if (o.back) this.quad([w / 2, -h / 2, -dep / 2], [-w / 2, -h / 2, -dep / 2], [-w / 2, h / 2, -dep / 2], [w / 2, h / 2, -dep / 2], c, em);
    });
  }

  // Round solid from a [radius, height] outline. Gentle bends are shaded smoothly, sharp ones stay crisp.
  lathe(x, y, d, prof, hex, o = {}) {
    const c = lin(hex), big = Math.max(...prof.map((p) => p[0])), n = o.seg || (big < 3 ? 8 : big < 8 ? 14 : big < 20 ? 22 : 34), y0 = prof[0][1], hh = prof[prof.length - 1][1] - y0, em = o.em || 0;
    const seg = prof.slice(1).map(([r1, y1], k) => { const dy = y1 - prof[k][1], dr = r1 - prof[k][0], l = Math.hypot(dy, dr) || 1; return [dy / l, -dr / l, l]; }), join = (k, s) => { const a = seg[k], b = seg[k + s]; if (!b || a[0] * b[0] + a[1] * b[1] < 0.72) return a; const r = a[0] + b[0], u = a[1] + b[1], l = Math.hypot(r, u); return [r / l, u / l]; };
    this.turn(x, y, d, o, () => {
      for (let k = 0; k < prof.length - 1; k++) {
        const [r0, a0] = prof[k], [r1, a1] = prof[k + 1], thin = seg[k][2] < 3.2 && Math.abs(r1 - r0) > 0.1 && Math.abs(a1 - a0) > 0.1 && big > 3 && !o.smooth, l = thin ? 1.35 : 1, f = (v) => (em > 0.5 || hh <= 0 ? times(c, l) : times(paint(c, (v - y0) / hh, hh), l)), c0 = f(a0), c1 = f(a1), M = join(k, -1), N = join(k, 1);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, P = (r, yy, t) => [Math.cos(t) * r, yy, -Math.sin(t) * r], Q = (t, m) => [Math.cos(t) * m[0], m[1], -Math.sin(t) * m[0]];
          if (r0 > 0.01) this.tri(P(r0, a0, a), P(r0, a0, b), P(r1, a1, b), [c0, c0, c1], em, null, [Q(a, M), Q(b, M), Q(b, N)]);
          if (r1 > 0.01) this.tri(P(r0, a0, a), P(r1, a1, b), P(r1, a1, a), [c0, c1, c1], em, null, [Q(a, M), Q(b, N), Q(a, N)]);
        }
      }
    });
  }
  cyl(x, y, d, r, h, hex, o = {}) { const b = Math.min(o.bevel ?? 1, r / 3, h / 3), t = o.top ?? r; this.lathe(x, y, d, [[0, 0], [r - b, 0], [r, b], [t, h - b], [t - b, h], [0, h]], hex, o); }
  ball(x, y, d, r, hex, o = {}) { const p = [], n = o.n || (r < 3 ? 4 : r < 9 ? 8 : 14); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI - Math.PI / 2; p.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * (o.sy || 1)]); } this.lathe(x, y, d, p, hex, { smooth: true, ...o }); }

  geo(g, hex, em = 0) {   // any three.js geometry, already placed (z = -d); hex may be a function of the place
    const c = typeof hex === 'function' ? null : lin(hex), q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal, v = (a, i) => [a.getX(i), a.getY(i), a.getZ(i)];
    for (let i = 0; i < p.count; i += 3) { const P = [v(p, i), v(p, i + 1), v(p, i + 2)]; this.tri(...P, c || P.map((k, j) => hex(...k, i + j)), em, null, [v(n, i), v(n, i + 1), v(n, i + 2)]); }
    g.dispose();
  }
  pipe(pts, r, hex, o = {}) {   // pts: [x, y, d]
    const path = new THREE.CurvePath(), P = pts.map(([x, y, d]) => new V(x, y, -d)), R = r * (o.bend || 2.4); let from = P[0];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i].clone().add(P[i - 1].clone().sub(P[i]).setLength(R)), b = P[i].clone().add(P[i + 1].clone().sub(P[i]).setLength(R));
      path.add(new THREE.LineCurve3(from, a)); path.add(new THREE.QuadraticBezierCurve3(a, P[i], b)); from = b;
    }
    path.add(new THREE.LineCurve3(from, P[P.length - 1]));
    this.geo(new THREE.TubeGeometry(path, Math.max(1, (pts.length - 1) * 9), r, r < 2 ? 6 : 11), hex, o.em);
    if (o.joints !== false) for (let i = 1; i < P.length - 1; i++) for (const q of [P[i - 1], P[i + 1]]) { const dir = q.clone().sub(P[i]), at = P[i].clone().add(dir.clone().setLength(R * 1.1)); this.collar(at, dir.normalize(), r, hex); }
    if (o.rings) for (let i = 0; i < P.length - 1; i++) { const dir = P[i + 1].clone().sub(P[i]), l = dir.length(); dir.normalize(); for (let s = R * 1.1 + o.rings; s < l - R * 1.1 - o.rings * 0.4; s += o.rings) this.collar(P[i].clone().addScaledVector(dir, s), dir, r, hex); }
  }
  collar(at, dir, r, hex) { const g = new THREE.CylinderGeometry(r * 1.35, r * 1.35, r * 0.9, 12); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir)); g.translate(at.x, at.y, at.z); this.geo(g, times(lin(hex), 1.18)); }
  cable(a, b, sag, r, hex) {   // hangs loosely between two places
    const A = new V(a[0], a[1], -a[2]), B = new V(b[0], b[1], -b[2]), M = A.clone().add(B).multiplyScalar(0.5); M.y -= sag * 2; this.geo(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, M, B), 14, r, 6), hex);
  }
  ring(x, y, d, r, t, hex, o = {}) { const g = new THREE.TorusGeometry(r, t, r < 8 ? 6 : 9, o.seg || (r < 8 ? 18 : 36)); if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); g.translate(x, y, -d); this.geo(g, hex, o.em); }
  prism(pts, d0, d1, hex, o = {}) {   // outline in x,y pushed back from d0 to d1
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); for (const h of o.holes || []) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    const g = new THREE.ExtrudeGeometry(s, { depth: d1 - d0, bevelEnabled: o.bevel !== 0, bevelSize: o.bevel || 0.8, bevelThickness: Math.min(o.bevel || 0.8, o.round ? 9 : 1.6), bevelSegments: o.round || 1, curveSegments: 10 }); g.translate(0, 0, -d1); this.geo(g, hex, o.em);
  }

  pic(x, y, d, w, h, tex, o = {}) {   // flat picture facing the viewer
    const c = lin(o.tint || '#ffffff'); this.turn(x, y, d, o, () => this.quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], c, o.em || 0, tex));
  }
  disk(x, y, d, r, tex, o = {}) {   // round picture facing the viewer
    const c = lin(o.tint || '#ffffff'), n = o.seg || (r < 6 ? 16 : 32), P = (a) => [Math.cos(a) * r, Math.sin(a) * r, 0], U = (a) => [0.5 + Math.cos(a) * 0.49, 0.5 + Math.sin(a) * 0.49];
    this.turn(x, y, d, o, () => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, u = [[0.5, 0.5], U(a), U(b)]; u.cell = cell(tex); this.tri([0, 0, 0], P(a), P(b), c, o.em || 0, u); } });
  }
  slab(x0, x1, d0, d1, y, hex, tex, down) {   // floor or ceiling piece
    const c = lin(hex); down ? this.quad([x0, y, -d1], [x1, y, -d1], [x1, y, -d0], [x0, y, -d0], c, 0, tex) : this.quad([x0, y, -d0], [x1, y, -d0], [x1, y, -d1], [x0, y, -d1], c, 0, tex);
  }
  screen(x, y, d, w, h, [u, v, uw, vh], ry = 0) {
    this.at(x, y, d, ry, () => { const P = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], U = [[u, v], [u + uw, v], [u + uw, v + vh], [u, v + vh]]; for (const i of [0, 1, 2, 0, 2, 3]) { const p = new V(P[i][0], P[i][1], 0.4).applyMatrix4(this.m); this.live.pos.push(p.x, p.y, p.z); this.live.uv.push(...U[i]); } });
  }
  // Soft light under a lamp: a flat sheet that fades towards its sides and its foot, so no edge shows.
  beam(x, y, d, r0, r1, h, hex, a = 0.2) {
    const c = lin(hex), n = 12, m = 5, B = this.beams, K = (u, v) => a * 3.8 * (1 - u * u) ** 2 * (1 - v) ** 1.25 * (0.35 + 0.65 * Math.min(1, v * 12 + 0.4)), P = (u, v) => [x + u * (r0 + (r1 - r0) * v) * 1.12, y - h * v, -d + (v ? 2 : 0)];
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const u0 = (i / n) * 2 - 1, u1 = ((i + 1) / n) * 2 - 1, v0 = (j / m) ** 1.5, v1 = ((j + 1) / m) ** 1.5; for (const [u, v] of [[u0, v1], [u1, v1], [u1, v0], [u0, v1], [u1, v0], [u0, v0]]) { const k = K(u, v); B.pos.push(...P(u, v)); B.col.push(c[0] * k, c[1] * k, c[2] * k); } }
  }
  shaft(pts, hex, a) { const c = lin(hex); pts.forEach(([x, y, d, k]) => { this.beams.pos.push(x, y, -d); this.beams.col.push(c[0] * a * k, c[1] * a * k, c[2] * a * k); }); }
  lamp(x, y, d, hex, power, o = {}) { this.lamps.push({ x, y, d, c: lin(hex), power, down: !!o.down }); if (o.glow) this.glows.push({ x, y, d, hex, r: o.glow }); }

  geometry() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n), n = this.nor, k = n.length / 3, small = new Int8Array(k * 4), uv = new Uint16Array(this.uv.length);   // normals and texture places packed small: less to send to the graphics card
    for (let i = 0; i < k; i++) for (let j = 0; j < 3; j++) small[i * 4 + j] = Math.round(n[i * 3 + j] * 127); for (let i = 0; i < uv.length; i++) uv[i] = Math.round(Math.min(1, Math.max(0, this.uv[i])) * 65535);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(small, 4, true)); g.setAttribute('color', f(this.col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('em', f(this.em, 1)); return g;
  }
}
