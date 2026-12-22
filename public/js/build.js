// Builds one merged mesh per room out of simple solids.
// Room space: x from the left wall, y up from the floor, d = depth away from the viewer.
import * as THREE from '../vendor/three/three.module.js';
import { cell } from './atlas.js';

const tmp = new THREE.Color(), V = THREE.Vector3;
const lin = (hex) => { tmp.set(hex); return [tmp.r, tmp.g, tmp.b]; };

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

  tri(a, b, c, color, em = 0, uvs, normals) {
    const p = [a, b, c].map((v) => new V(...v).applyMatrix4(this.m));
    const n = normals ? null : new V().subVectors(p[1], p[0]).cross(new V().subVectors(p[2], p[0])).normalize();
    for (let i = 0; i < 3; i++) {
      const k = normals ? new V(...normals[i]).transformDirection(this.m) : n;
      this.pos.push(p[i].x, p[i].y, p[i].z); this.nor.push(k.x, k.y, k.z); this.col.push(...color); this.em.push(em);
      const t = uvs ? uvs[i] : [0.5, 0.5], u = uvs?.cell || this.white; this.uv.push(u[0] + t[0] * u[2], u[1] + t[1] * u[3]);
    }
  }
  quad(a, b, c, d, color, em, tex) {   // counter-clockwise from bottom left
    const u = tex && cell(tex), A = [[0, 0], [1, 0], [1, 1]], B = [[0, 0], [1, 1], [0, 1]]; if (u) A.cell = B.cell = u;
    this.tri(a, b, c, color, em, u && A); this.tri(a, c, d, color, em, u && B);
  }

  // Box standing on y, centred on x and d, with worn, lighter edges.
  box(x, y, d, w, h, dep, hex, o = {}) {
    const c = lin(hex), e = c.map((v) => Math.min(1, v * 1.5 + 0.015)), em = o.em || 0, b = Math.min(o.bevel ?? 1.1, w / 3, h / 3, dep / 3);
    const go = () => {
      const X = w / 2, Y = h / 2, Z = dep / 2, H = [X, Y, Z], p = (i, j, k, s) => { const v = [0, 0, 0]; v[i] = s[0]; v[j] = s[1]; v[k] = s[2]; return v; };
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {   // faces
        const j = (i + 1) % 3, k = (i + 2) % 3, a = H[j] - b, q = H[k] - b, f = s * H[i], P = (m, n) => p(i, j, k, [f, m * a, n * q]);
        s > 0 ? this.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), c, em) : this.quad(P(-1, -1), P(-1, 1), P(1, 1), P(1, -1), c, em);
      }
      if (b > 0.25) for (let i = 0; i < 3; i++) for (const s of [-1, 1]) for (const t of [-1, 1]) {   // chamfers
        const j = (i + 1) % 3, k = (i + 2) % 3, l = H[i] - b, P = (m, u) => p(i, j, k, u ? [m * l, s * H[j], t * (H[k] - b)] : [m * l, s * (H[j] - b), t * H[k]]);
        s * t > 0 ? this.quad(P(-1, 1), P(1, 1), P(1, 0), P(-1, 0), e, em) : this.quad(P(-1, 0), P(1, 0), P(1, 1), P(-1, 1), e, em);
      }
    };
    const keep = this.m; this.m = keep.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)).setPosition(x, y + h / 2, -d)); go(); this.m = keep;
    if (o.front) this.pic(x, y + h / 2, d - dep / 2 - 0.3, w - b * 2, h - b * 2, o.front, { em: o.frontEm });
  }

  // Round solid from a [radius, height] outline.
  lathe(x, y, d, prof, hex, o = {}) {
    const c = lin(hex), n = o.seg || 14, keep = this.m;
    this.m = keep.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)).setPosition(x, y, -d));
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], dy = y1 - y0, dr = r1 - r0, len = Math.hypot(dy, dr) || 1, ny = -dr / len, nr = dy / len;
      const cc = Math.abs(dr) > 0.1 && Math.abs(dr) < 2.6 && Math.abs(dy) > 0.1 && Math.abs(dy) < 2.6 ? c.map((v) => Math.min(1, v * 1.4)) : c;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, P = (r, yy, t) => [Math.cos(t) * r, yy, -Math.sin(t) * r], N = (t) => [Math.cos(t) * nr, ny, -Math.sin(t) * nr];
        if (r0 > 0.01) this.tri(P(r0, y0, a), P(r0, y0, b), P(r1, y1, b), cc, o.em, null, [N(a), N(b), N(b)]);
        if (r1 > 0.01) this.tri(P(r0, y0, a), P(r1, y1, b), P(r1, y1, a), cc, o.em, null, [N(a), N(b), N(a)]);
      }
    }
    this.m = keep;
  }
  cyl(x, y, d, r, h, hex, o = {}) { const b = Math.min(1, r / 3, h / 3), t = o.top ?? r; this.lathe(x, y, d, [[0, 0], [r - b, 0], [r, b], [t, h - b], [t - b, h], [0, h]], hex, o); }
  ball(x, y, d, r, hex, o = {}) { const p = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI - Math.PI / 2; p.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * (o.sy || 1)]); } this.lathe(x, y, d, p, hex, o); }

  geo(g, hex, em = 0) {   // any three.js geometry, already placed (z = -d)
    const c = lin(hex), q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal, v = (a, i) => [a.getX(i), a.getY(i), a.getZ(i)];
    for (let i = 0; i < p.count; i += 3) this.tri(v(p, i), v(p, i + 1), v(p, i + 2), c, em, null, [v(n, i), v(n, i + 1), v(n, i + 2)]);
    g.dispose();
  }
  pipe(pts, r, hex, o = {}) {   // pts: [x, y, d]
    const path = new THREE.CurvePath(), P = pts.map(([x, y, d]) => new V(x, y, -d)), R = r * 2.4; let from = P[0];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i].clone().add(P[i - 1].clone().sub(P[i]).setLength(R)), b = P[i].clone().add(P[i + 1].clone().sub(P[i]).setLength(R));
      path.add(new THREE.LineCurve3(from, a)); path.add(new THREE.QuadraticBezierCurve3(a, P[i], b)); from = b;
    }
    path.add(new THREE.LineCurve3(from, P[P.length - 1]));
    this.geo(new THREE.TubeGeometry(path, Math.max(1, (pts.length - 1) * 9), r, 9), hex, o.em);
    if (o.joints !== false) for (let i = 1; i < P.length - 1; i++) for (const q of [P[i - 1], P[i + 1]]) { const dir = q.clone().sub(P[i]), at = P[i].clone().add(dir.clone().setLength(R * 1.1)); const g = new THREE.CylinderGeometry(r * 1.35, r * 1.35, r * 0.9, 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), dir.normalize())); g.translate(at.x, at.y, at.z); this.geo(g, hex); }
  }
  ring(x, y, d, r, t, hex, o = {}) { const g = new THREE.TorusGeometry(r, t, 8, o.seg || 28); if (o.rx) g.rotateX(o.rx); g.translate(x, y, -d); this.geo(g, hex, o.em); }
  prism(pts, d0, d1, hex, o = {}) {   // outline in x,y pushed back from d0 to d1
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); for (const h of o.holes || []) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    const g = new THREE.ExtrudeGeometry(s, { depth: d1 - d0, bevelEnabled: o.bevel !== 0, bevelSize: o.bevel || 0.8, bevelThickness: 0.8, bevelSegments: 1, curveSegments: 10 }); g.translate(0, 0, -d1); this.geo(g, hex, o.em);
  }

  pic(x, y, d, w, h, tex, o = {}) {   // flat picture facing the viewer
    const c = lin(o.tint || '#ffffff'); this.at(x, y, d, o.ry || 0, () => this.quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], c, o.em || 0, tex));
  }
  slab(x0, x1, d0, d1, y, hex, tex, down) {   // floor or ceiling piece
    const c = lin(hex); down ? this.quad([x0, y, -d1], [x1, y, -d1], [x1, y, -d0], [x0, y, -d0], c, 0, tex) : this.quad([x0, y, -d0], [x1, y, -d0], [x1, y, -d1], [x0, y, -d1], c, 0, tex);
  }
  screen(x, y, d, w, h, [u, v, uw, vh], ry = 0) {
    this.at(x, y, d, ry, () => { const P = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], U = [[u, v], [u + uw, v], [u + uw, v + vh], [u, v + vh]]; for (const i of [0, 1, 2, 0, 2, 3]) { const p = new V(P[i][0], P[i][1], 0.4).applyMatrix4(this.m); this.live.pos.push(p.x, p.y, p.z); this.live.uv.push(...U[i]); } });
  }
  beam(x, y, d, r0, r1, h, hex, a = 0.2) {   // soft cone of light under a lamp
    const c = lin(hex), n = 14, B = this.beams; for (let i = 0; i < n; i++) { const s = (i / n) * 6.2832, t = ((i + 1) / n) * 6.2832, P = (r, yy, q) => [x + Math.cos(q) * r, yy, -d + Math.sin(q) * r * 0.6]; const T = [P(r0, y, s), P(r0, y, t)], L = [P(r1, y - h, s), P(r1, y - h, t)]; for (const [p, k] of [[T[0], a], [L[0], 0], [L[1], 0], [T[0], a], [L[1], 0], [T[1], a]]) { B.pos.push(...p); B.col.push(c[0] * k, c[1] * k, c[2] * k); } }
  }
  shaft(pts, hex, a) { const c = lin(hex); pts.forEach(([x, y, d, k]) => { this.beams.pos.push(x, y, -d); this.beams.col.push(c[0] * a * k, c[1] * a * k, c[2] * a * k); }); }
  lamp(x, y, d, hex, power, o = {}) { this.lamps.push({ x, y, d, c: lin(hex), power, down: !!o.down }); if (o.glow) this.glows.push({ x, y, d, hex, r: o.glow }); }

  geometry() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('color', f(this.col, 3)); g.setAttribute('uv', f(this.uv, 2)); g.setAttribute('em', f(this.em, 1)); return g;
  }
}
