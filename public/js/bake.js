// Bakes each room's lighting once, into a small 3D texture. Lamps, soft shadows,
// one bounce of coloured light and dark corners all come out of this, so drawing a
// frame costs a single texture read per pixel. Sprites are lit from the same data.
import * as THREE from '../vendor/three/three.module.js';

export const VOX = 8;
const DIRS = [...Array(30)].map((_, i) => { const y = 1 - (2 * (i + 0.5)) / 30, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });

export function bake(b, w, h, dep, sky = [0.012, 0.016, 0.022]) {
  const nx = Math.ceil(w / VOX), ny = Math.ceil(h / VOX), nz = Math.ceil(dep / VOX), N = nx * ny * nz, at = (x, y, z) => x + nx * (y + ny * z);
  const solid = new Uint8Array(N), alb = new Float32Array(N * 3), cnt = new Uint16Array(N), P = b.pos, C = b.col;

  // mark every cell a surface passes through
  for (let i = 0; i < P.length; i += 9) {
    if (b.em[i / 3] > 0.5) continue;
    const e1 = Math.hypot(P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]), e2 = Math.hypot(P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]);
    if (e1 > w * 0.4 && e2 > h * 0.4) continue;   // walls are handled by the edge of the grid
    const n = Math.min(60, Math.ceil(Math.max(e1, e2) / (VOX * 0.6))) || 1, nxn = b.nor[i], nyn = b.nor[i + 1], nzn = b.nor[i + 2];
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
      const s = u / n, t = v / n, r = 1 - s - t;
      const x = Math.floor((P[i] * r + P[i + 3] * s + P[i + 6] * t - nxn * 2) / VOX), y = Math.floor((P[i + 1] * r + P[i + 4] * s + P[i + 7] * t - nyn * 2) / VOX), z = Math.floor((-(P[i + 2] * r + P[i + 5] * s + P[i + 8] * t) + nzn * 2) / VOX);
      if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) continue;
      const k = at(x, y, z); solid[k] = 1; if (cnt[k] < 60) { cnt[k]++; for (let j = 0; j < 3; j++) alb[k * 3 + j] += C[i + j]; }
    }
  }
  for (let k = 0; k < N; k++) if (cnt[k]) for (let j = 0; j < 3; j++) alb[k * 3 + j] /= cnt[k];

  const clear = (x, y, z, X, Y, Z) => {   // is the straight line free?
    const dx = X - x, dy = Y - y, dz = Z - z, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz))); let block = 0;
    for (let i = 1; i < n; i++) { const f = i / n, a = Math.floor(x + dx * f), b2 = Math.floor(y + dy * f), c = Math.floor(z + dz * f); if (a >= 0 && b2 >= 0 && c >= 0 && a < nx && b2 < ny && c < nz && solid[a + nx * (b2 + ny * c)] && ++block > 1) return 0; }
    return block ? 0.5 : 1;
  };
  const direct = new Float32Array(N * 3), jit = [[-1.6, 0, -1], [1.6, 0, -1], [0, 0, 1.4]];
  for (const l of b.lamps) {
    const lx = l.x / VOX, ly = l.y / VOX - 0.6, lz = l.d / VOX, far = 34;
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = Math.max(0, Math.floor(lx - far)); x < Math.min(nx, lx + far); x++) {
      const k = at(x, y, z); if (solid[k]) continue;
      const px = x + 0.5, py = y + 0.5, pz = z + 0.5, dx = lx - px, dy = ly - py, dz = lz - pz, dd = dx * dx + dy * dy + dz * dz;
      let f = l.power / (1 + dd / 42); if (l.down) f *= 0.22 + 0.78 * Math.max(0, dy / Math.sqrt(dd + 1)); if (f < 0.004) continue;
      let v = 0; for (const j of jit) v += clear(px, py, pz, lx + j[0], ly + j[1], lz + j[2]); f *= v / 3;
      for (let j = 0; j < 3; j++) direct[k * 3 + j] += l.c[j] * f;
    }
  }
  const out = new Float32Array(N * 3), wall = b.wallTint || [0.4, 0.4, 0.4];
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const k = at(x, y, z); if (solid[k]) continue; let r = 0, g = 0, bl = 0;
    for (let i = 0; i < DIRS.length; i++) {
      const dx = DIRS[i][0], dy = DIRS[i][1], dz = DIRS[i][2]; let px = x + 0.5, py = y + 0.5, pz = z + 0.5, last = k;
      for (let s = 0; s < 44; s++) {
        px += dx; py += dy; pz += dz; const a = Math.floor(px), c = Math.floor(py), e = Math.floor(pz);
        if (e < 0) { r += sky[0] * 8; g += sky[1] * 8; bl += sky[2] * 8; break; }
        const out_ = a < 0 || c < 0 || a >= nx || c >= ny || e >= nz, q = out_ ? -1 : at(a, c, e);
        if (out_ || solid[q]) { const A = out_ ? wall : alb, o = out_ ? 0 : q * 3; r += direct[last * 3] * A[o]; g += direct[last * 3 + 1] * A[o + 1]; bl += direct[last * 3 + 2] * A[o + 2]; break; }
        last = q;
      }
    }
    const m = 2.6 / DIRS.length; out[k * 3] = direct[k * 3] + r * m + sky[0]; out[k * 3 + 1] = direct[k * 3 + 1] + g * m + sky[1]; out[k * 3 + 2] = direct[k * 3 + 2] + bl * m + sky[2];
  }
  // Cells inside objects borrow light from their neighbours, slightly darker: that is the contact shadow.
  for (let pass = 0; pass < 2; pass++) { const add = []; for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const k = at(x, y, z); if (!solid[k]) continue; let n = 0, s = [0, 0, 0]; for (const [a, c, e] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + a, Y = y + c, Z = z + e; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue; const q = at(X, Y, Z); if (solid[q]) continue; n++; for (let j = 0; j < 3; j++) s[j] += out[q * 3 + j]; } if (n) add.push([k, s.map((v) => (v / n) * 0.72)]); } for (const [k, s] of add) { solid[k] = 0; out.set(s, k * 3); } }

  const half = new Uint16Array(N * 4), F = THREE.DataUtils.toHalfFloat; for (let k = 0; k < N; k++) { for (let j = 0; j < 3; j++) half[k * 4 + j] = F(out[k * 3 + j]); half[k * 4 + 3] = F(1); }
  const tex = new THREE.Data3DTexture(half, nx, ny, nz); tex.format = THREE.RGBAFormat; tex.type = THREE.HalfFloatType; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  const read = (x, y, d) => { const c = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(v / VOX))), k = at(c(x, nx), c(y, ny), c(d, nz)); return [out[k * 3], out[k * 3 + 1], out[k * 3 + 2]]; };
  return { tex, size: new THREE.Vector3(nx * VOX, ny * VOX, nz * VOX), read };
}
