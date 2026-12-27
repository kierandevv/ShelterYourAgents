// Works out the light of several rooms at once, each on its own processor core, and
// turns the answers into textures. Without workers it does the same on the page itself.
import * as THREE from '../vendor/three/three.module.js';
import { light, VOX } from './light.js';

const jobs = new Map(), team = []; let next = 0;
function start() {
  const n = Math.max(1, Math.min(5, (navigator.hardwareConcurrency || 2) - 1));
  for (let i = 0; i < n; i++) try {
    const w = new Worker(new URL('./light-worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { const j = jobs.get(data.id); jobs.delete(data.id); w.load--; j?.done(data); };
    w.onerror = () => { team.splice(team.indexOf(w), 1); w.terminate(); for (const [id, j] of jobs) if (j.w === w) { jobs.delete(id); j.here(); } };
    w.load = 0; team.push(w);
  } catch { break; }
}
const solve = (b, w, h, dep) => new Promise((done) => {
  const here = () => setTimeout(() => done(light(b, w, h, dep)), 0), t = team.reduce((a, c) => (!a || c.load < a.load ? c : a), null); if (!t) { here(); return; }
  const id = next++, small = { pos: Float32Array.from(b.pos), nor: Float32Array.from(b.nor), col: Float32Array.from(b.col), em: Float32Array.from(b.em), lamps: b.lamps, wallTint: b.wallTint };
  t.load++; jobs.set(id, { done, here, w: t }); t.postMessage({ id, b: small, w, h, dep }, [small.pos.buffer, small.nor.buffer, small.col.buffer, small.em.buffer]);
});

export const crew = { start, stop() { for (const w of team.splice(0)) w.terminate(); } };
export async function bake(b, w, h, dep) {
  const { out, half, nx, ny, nz } = await solve(b, w, h, dep);
  const tex = new THREE.Data3DTexture(half, nx, ny, nz); tex.format = THREE.RGBAFormat; tex.type = THREE.HalfFloatType; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  const read = (x, y, d) => { const c = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(v / VOX))), k = c(x, nx) + nx * (c(y, ny) + ny * c(d, nz)); return [out[k * 3], out[k * 3 + 1], out[k * 3 + 2]]; };
  return { tex, size: new THREE.Vector3(nx * VOX, ny * VOX, nz * VOX), read };
}
