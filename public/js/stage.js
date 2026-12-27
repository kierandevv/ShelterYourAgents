// Draws the vault: 3D rooms seen by one camera, flat painted dwellers standing in them.
import * as THREE from '../vendor/three/three.module.js';
import { font } from './paint.js';
import { atlas, noise, liveTex, drawScreens } from './atlas.js';
import { ROOMS, H, SHAFT, DEEP, PITCH } from './rooms.js';
import { buildRoom, buildShaft, buildCabin } from './interiors.js';
import { buildOutside, GROUND } from './outside.js';
import { bake, crew as lighters } from './bake.js';
import { Still, STILL } from './still.js';
import { Crew } from './crew.js';
import { badge, PROVIDERS } from './dweller.js';
import { Painter, CARD } from './painter.js';
import { layout, frame, FULL, SHORT, DOT } from './labels.js';
import { column, bandOf, viewOf } from './column.js';

const BOUNDS = { x: -34, y: -26, w: 1198, h: 5 * PITCH + 26, notch: { x: 140, y: 152 } }, FOV = 46, TAN = Math.tan((FOV * Math.PI) / 360);
const EYE = 64;                        // each room is seen from this height above its floor…
const SLIDE = { x: 0.34, y: 0.2 };     // …and this much of the true perspective is left in, as parallax
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const lerp = (a, b, t) => a + (b - a) * t, ramp = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

const VERT = `attribute vec3 color; attribute float em; uniform mat4 uLocal; varying vec3 vL, vN, vC; varying float vE; varying vec2 vU;
void main(){ vec4 l = uLocal * vec4(position, 1.); vL = l.xyz; vN = normalize(mat3(uLocal) * normal); vC = color; vE = em; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAG = `precision highp sampler3D; uniform sampler3D uVol; uniform sampler2D uAtlas, uNoise; uniform vec3 uSize; uniform float uOn, uLit, uSelf; varying vec3 vL, vN, vC; varying float vE; varying vec2 vU;
void main(){
  vec3 n = normalize(vN), a = abs(n), p = vec3(vL.xy, -vL.z), m = vec3(n.xy, -n.z);
  vec2 q = a.z > a.x && a.z > a.y ? vL.xy : a.x > a.y ? vL.zy : vL.xz;
  float g = texture2D(uNoise, q / 150.).r * .6 + texture2D(uNoise, q / 47. + .37).r * .4;
  vec3 alb = vC * texture2D(uAtlas, vU).rgb * mix(.62, 1.38, g);
  vec3 light = texture(uVol, (p + m * 7.) / uSize).rgb;
  light *= .74 + .26 * dot(n, normalize(vec3(-.25, .75, .6)));
  light = mix(vec3(.16, .18, .22), light, uOn) * uLit;
  vec3 c = alb * light * 1.75 * uSelf + vC * texture2D(uAtlas, vU).rgb * vE * mix(.45, 1., uLit);
  c = 1. - exp(-c * 1.5); float y = dot(c, vec3(.3, .59, .11)); c = max(vec3(0.), mix(vec3(y), c, 1.16));
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;
const blank = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); blank.needsUpdate = true;
const lit = (local) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { uSelf: { value: 1 }, uVol: { value: blank }, uAtlas: { value: atlas }, uNoise: { value: noise }, uSize: { value: new THREE.Vector3(1, 1, 1) }, uOn: { value: 0 }, uLit: { value: 1 }, uLocal: { value: local || new THREE.Matrix4() } } });
const glass = (color, power, base) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, k: { value: 1 } }, vertexShader: 'varying vec3 n, v; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); n = normalize(mat3(modelViewMatrix) * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: `uniform vec3 c; uniform float k; varying vec3 n, v; void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(v))), ${power.toFixed(1)}); float s = smoothstep(.93, .99, dot(normalize(n), normalize(vec3(-.55, .1, .8)))); gl_FragColor = vec4(c * (f + ${base.toFixed(2)}) * k + s * .4, 1.); }` });

const radial = (stops) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([s, k]) => q.addColorStop(s, k)); g.fillStyle = q; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const haloTex = radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.38)'], [0.6, 'rgba(255,255,255,.09)'], [1, 'rgba(255,255,255,0)']]), blobTex = radial([[0, 'rgba(0,0,0,.72)'], [0.55, 'rgba(0,0,0,.4)'], [1, 'rgba(0,0,0,0)']]);
const halo = (hex, r, a) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: hex, transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(r * 2); s.renderOrder = 6; return s; };

export class Scene {
  constructor(canvas, { onPick, onHover }) {
    this.cv = canvas; this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.over = document.createElement('canvas'); this.over.id = 'labels'; canvas.after(this.over); this.c = this.over.getContext('2d');
    this.gl.autoClear = false; this.scene = new THREE.Scene(); this.still = new Still(this.gl); this.painter = new Painter(); canvas.addEventListener('webglcontextrestored', () => this.still.drop());
    this.eye = new THREE.PerspectiveCamera(FOV, 1, 20, 9000);
    this.cam = { x: 0, y: 0, z: 1 }; this.fitted = true; this.sel = null; this.hover = null; this.t = 0; this.onPick = onPick; this.onHover = onHover; this.pad = { t: 64, r: 0, b: 50, l: 0 }; this.v = this.cam;   // v: the view being drawn, which on a phone is one room at a time
    this.crew = new Crew(calm); this.people = this.crew.people; this.cards = new Map(); this.cabins = []; this.cuts = new Map(); this.labels = [];
    this.build(); this.input(); new ResizeObserver(() => this.resize()).observe(canvas); this.resize();
    const top = document.getElementById('top'), seen = new ResizeObserver(() => this.corner()); if (top) for (const e of [top, ...top.children]) seen.observe(e);   // the cards along the top
    let last = performance.now(), prev = last;
    const loop = (now) => {
      requestAnimationFrame(loop); const gap = now - prev, busy = this.moving(); prev = now; if (busy) this.pace(gap); if (!busy && now - last < 15) return;   // as often as the screen can while something travels, 60 a second otherwise
      const dt = Math.min(60, (now - last) / 1000); last = now; this.t += dt; this.crew.step(dt); this.coast(dt); this.draw(dt); };   // large steps are fine: a hidden tab catches up at once
    requestAnimationFrame(loop);
  }
  sync(agents) { this.crew.sync(agents); }
  moving() { if (this.held || this.slide || this.glide) return true; for (const p of this.people.values()) if (p.path.length || p.joy > 0) return true; return false; }
  // Too slow for a while: draw with fewer pixels. If that does not help, something else is holding it up, so go back.
  pace(gap) {
    if (this.settled || !this.ready || gap > 200) return; const q = (this.beat ||= { n: 0, sum: 0 }); q.n++; q.sum += gap; if (q.n < 60) return; const mean = q.sum / q.n; this.beat = null;
    if (this.trial && mean > this.trial * 0.88) { this.quality /= 0.75; this.settled = true; this.resize(); return; }
    this.trial = 0; if (mean < 20) return; if (this.dpr * this.quality * 0.75 < 1) { this.settled = true; return; } this.trial = mean; this.quality *= 0.75; this.resize();
  }

  // ---- building ----
  build() {
    this.outside = buildOutside(this.scene); this.far = this.outside.far; this.land = this.scene.children.filter((o) => !o.isLight && o.material?.name !== 'cutaway'); this.scene.traverse((o) => { if (o.isLight) o.layers.enable(STILL); else o.layers.set(STILL); }); this.sets = ROOMS.map((r) => this.furnish(r, buildRoom(r), DEEP + 46, H));
    const total = 4 * PITCH + H, b = buildShaft(total, PITCH); this.well = this.furnish({ id: 'lift', x: SHAFT.x, y: 0, w: SHAFT.w, floorY: -total + 0, base: 0 }, { b, parts: [] }, 104, PITCH, true);
    this.cabinGeo = buildCabin().geometry();
    const jobs = [...this.sets].sort((a, b2) => (a.r.id === 'rest' ? -1 : 0) - (b2.r.id === 'rest' ? -1 : 0)); jobs.push(this.well);
    lighters.start(); this.bright = 0; Promise.all(jobs.map((s) => this.light(s))).then(() => { this.ready = true; lighters.stop(); });   // rooms light up as they are worked out
  }
  furnish(r, { b, parts }, dep, tall) {
    const g = new THREE.Group(), set = { r, g, b, dep, tall, parts: [], mats: [], glows: [], lit: 1, door: parts.door }; g.matrixAutoUpdate = false; this.scene.add(g);
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; g.add(m); return m; };
    const main = lit(); set.mats.push(main); add(b.geometry(), main).layers.set(STILL);
    if (b.live.pos.length) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(b.live.pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(b.live.uv, 2)); set.screens = add(q, new THREE.MeshBasicMaterial({ map: liveTex, fog: false, side: THREE.DoubleSide })); }
    if (b.beams.pos.length) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(b.beams.pos, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(b.beams.col, 3)); set.beams = add(q, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); set.beams.renderOrder = 7; }
    for (const l of b.glows) { const s = halo(l.hex, l.r, 0.5); s.position.set(l.x, l.y, -l.d + 8); g.add(s); set.glows.push(s); }
    for (const p of parts) { const m = lit(new THREE.Matrix4()); const mesh = add(p.b.geometry(), m); mesh.matrixAutoUpdate = false; m.uniforms.uSelf.value = p.shade ?? 1; set.mats.push(m); set.parts.push({ ...p, mesh, m }); }
    const tube = (o, mat, open) => { const m = add(new THREE.CylinderGeometry(o.r, o.r, o.h, 40, 1, true), mat); m.position.set(o.x, o.y + o.h / 2, -o.d); m.renderOrder = 5; return m; };
    if (parts.glass) tube(parts.glass, glass('#9fefff', 2.2, 0.05)); if (parts.core) { set.core = glass('#2fd8ff', 1.4, 0.3); tube(parts.core, set.core); }
    if (parts.scan) { const s = parts.scan; set.scan = add(new THREE.PlaneGeometry(s.w, s.dep), new THREE.MeshBasicMaterial({ color: '#4dff8a', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false })); set.scan.rotation.x = -Math.PI / 2; set.scan.position.set(s.x, s.y, -s.d); set.scanAt = s; }
    if (parts.arcs) set.arcs = parts.arcs.map((a) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(14 * 3), 3)); const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: '#dffcff', side: THREE.DoubleSide, fog: false })); q.setIndex([...Array(6)].flatMap((_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2])); m.frustumCulled = false; g.add(m); const l = halo('#6fe8ff', 40, 0.7); l.position.set((a[0] + a[3]) / 2, a[1], -a[2] + 10); g.add(l); return { a, m, l }; });
    if (parts.papers) set.papers = [...Array(8)].map((_, i) => { const m = add(new THREE.PlaneGeometry(11, 14), new THREE.MeshBasicMaterial({ color: '#8fdcff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.userData.i = i; return m; });
    return set;
  }
  async light(s) {
    if (s === this.well) {   // the same storey over and over: bake one and repeat it
      const n = s.b.lamps.length / 6; const one = { pos: s.b.pos, nor: s.b.nor, col: s.b.col, em: s.b.em, wallTint: s.b.wallTint, lamps: s.b.lamps.slice(0, n) }, k = await bake(one, SHAFT.w, PITCH, s.dep); k.tex.wrapT = THREE.RepeatWrapping; s.vol = k;
    } else s.vol = await bake(s.b, s.r.w, s.tall, s.dep);
    for (const m of s.mats) { m.uniforms.uVol.value = s.vol.tex; m.uniforms.uSize.value = s.vol.size; m.uniforms.uOn.value = 1; } if (s === this.well) { s.vol.size.y = PITCH; }
    s.b = null; this.bright++;
  }

  // ---- camera: a page position (cam.x, cam.y) and a scale, turned into a real camera ----
  resize() {
    this.dpr = Math.min(2, devicePixelRatio || 1); this.vw = Math.max(1, this.cv.clientWidth); this.vh = Math.max(1, this.cv.clientHeight);
    this.fine = this.dpr * (this.quality ||= 1); this.gl.setPixelRatio(this.fine); this.gl.setSize(this.vw, this.vh, false); this.over.width = this.vw * this.dpr; this.over.height = this.vh * this.dpr; this.eye.aspect = this.vw / this.vh; this.eye.updateProjectionMatrix();
    const tall = this.vw <= 720 || this.vh <= 480, turned = tall !== !!this.tall; this.tall = tall && column(this.vw); if (!tall) { this.pad.t = 64; this.pad.b = 50; } if (this.fitted || turned) this.fit(); else { this.measure(); this.clamp(); }
  }
  fit() { this.glide = null; this.measure(); this.kept = this.blocks[0]; this.cam = this.framed(); this.fitted = true; this.slide = 0; }
  framed() { return this.tall ? { x: 0, y: -this.pad.t, z: 1 } : frame(BOUNDS, this.vw, this.vh, this.pad, this.vw > 560 && this.kept); }
  // Where the page's own cards are now, the one in the top left corner first.
  measure() { const b = this.cv.getBoundingClientRect(), box = (e) => { const q = e?.getBoundingClientRect(); return { x: q ? q.left - b.left : 0, y: q ? q.top - b.top : 0, w: q?.width || 0, h: q?.height || 0 }; }; this.blocks = [box(document.querySelector('#top .left')), ...[...document.querySelectorAll('#top > :not(.left)')].map(box)]; if (this.tall) this.edges(); }
  // Phones: the rooms run between the cards at the top and the buttons at the bottom.
  edges() { const [a, ...rest] = this.blocks, nav = rest.find((q) => q.h && q.y > this.vh / 2); this.pad.t = a.h ? a.y + a.h + 6 : 8; this.pad.b = nav ? this.vh - nav.y + 6 : 8; }
  sheet(open) { if (this.open === open) return; this.open = open; if (this.tall && !open) this.glideTo(this.clamped({ ...this.cam })); }
  glideTo(to) { this.slide = 0; if (this.t < 1 || calm.matches) { this.cam = to; this.glide = null; } else this.glide = { from: { ...this.cam }, to, t: this.t }; }
  coast(dt) { if (!this.slide || this.held) return; if (!this.tall || calm.matches || Math.abs(this.slide) < 12) { this.slide = 0; return; } const y = this.cam.y -= (this.slide * dt) / this.cam.z; this.slide *= Math.exp(-3.2 * dt); this.clamp(); if (this.cam.y !== y) this.slide = 0; }
  // That card comes, goes and changes height with the news. Make room when it grows, but keep the room when it shrinks, so the view rests.
  corner() {
    this.measure(); if (this.tall) { if (this.fitted) this.glideTo(this.framed()); return; }
    const n = this.blocks[0], c = this.kept; if (!this.fitted || (c && n.x + n.w <= c.x + c.w + 1 && n.y + n.h <= c.y + c.h + 1)) return;
    this.kept = c ? { ...n, w: Math.max(n.x + n.w, c.x + c.w) - n.x, h: Math.max(n.y + n.h, c.y + c.h) - n.y } : n; this.glideTo(this.framed());
  }
  zoom(k, sx = this.vw / 2, sy = this.vh / 2) { const c = this.cam, z = this.tall ? Math.max(1, Math.min(4, c.z * k)) : Math.max(0.35, Math.min(5, c.z * k)); c.x += sx / c.z - sx / z; c.y += sy / c.z - sy / z; c.z = z; this.fitted = false; this.glide = null; this.clamp(); }
  clamp() { this.clamped(this.cam); }
  clamped(c) {
    const w = this.vw / c.z, h = this.vh / c.z, q = (v, a, b) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));
    if (this.tall) { const T = this.pad.t / c.z, D = (this.open ? this.vh * 0.62 : this.pad.b) / c.z; c.x = q(c.x, 0, this.vw - w); c.y = Math.max(-T, Math.min(c.y, this.tall.h + D - h)); return c; }
    c.x = q(c.x, -420, 1550 - w); c.y = q(c.y, -330, 1010 - h); return c;
  }
  focus(id) {
    const p = this.people.get(id); if (!p) return;
    if (this.tall) { const b = this.tall.bands.find((q) => q.id === p.room) || bandOf(this.tall, p); if (b) { this.open = true; this.fitted = false; this.glideTo(this.clamped({ x: 0, y: b.top - this.pad.t, z: 1 })); } return; }
    if (this.fitted) return; const c = this.cam; c.x = p.x - (this.vw - this.pad.r) / 2 / c.z; c.y = p.y - this.vh / 2 / c.z; this.clamp();
  }
  input() {
    const cv = this.cv, ptr = new Map(); let moved = 0, pinch = 0, when = 0; const at = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener('wheel', (e) => { e.preventDefault(); if (this.tall && !e.ctrlKey) { this.cam.y += e.deltaY / this.cam.z; this.fitted = false; this.glide = null; this.clamp(); return; } this.zoom(Math.exp(-e.deltaY * 0.0014), ...at(e)); }, { passive: false });
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, at(e)); moved = 0; pinch = 0; this.held = true; this.slide = 0; when = e.timeStamp; });
    cv.addEventListener('pointermove', (e) => {
      const p = at(e), o = ptr.get(e.pointerId);
      if (!o) { const h = this.hit(...p); if (h?.id !== this.hover?.id || h?.type !== this.hover?.type) { this.hover = h; cv.style.cursor = h ? 'pointer' : 'grab'; this.onHover?.(h); } return; }
      moved += Math.hypot(p[0] - o[0], p[1] - o[1]); ptr.set(e.pointerId, p);
      if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; this.slide = 0; return; }
      if (this.tall && e.timeStamp > when) { this.slide = this.slide * 0.6 + ((p[1] - o[1]) / (e.timeStamp - when)) * 400; when = e.timeStamp; }
      if (moved > 5) { this.cam.x -= (p[0] - o[0]) / this.cam.z; this.cam.y -= (p[1] - o[1]) / this.cam.z; this.fitted = false; this.glide = null; this.clamp(); }
    });
    const up = (e) => { if (e.timeStamp - when > 90) this.slide = 0; if (this.held && ptr.size <= 1) this.held = false; if (ptr.delete(e.pointerId) && e.type === 'pointerup' && moved <= 5) this.onPick(this.hit(...at(e))); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { this.hover = null; });
  }
  hit(sx, sy) {
    for (const l of this.labels) if (sx >= l.x && sx <= l.x + l.w && sy >= l.y && sy <= l.y + l.h) return { type: 'agent', id: l.id };
    const under = this.labels.find((l) => l.also && sx >= l.also.x && sx <= l.also.x + l.also.w && sy >= l.also.y && sy <= l.also.y + l.also.h); if (under) return { type: 'agent', id: under.id };   // it opened somewhere else
    let best = null, bd = 1e9;
    for (const p of this.people.values()) { const a = this.spot(p, 0), lie = p.pose === 'sleep', dx = Math.abs(sx - a.x) / a.k, dy = (a.y - sy) / a.k; if (dx < (lie ? 34 : 17) && dy > -6 && dy < (lie ? 26 : 80) && dx + p.z * 0.1 < bd) { bd = dx + p.z * 0.1; best = p; } }
    if (best) return { type: 'agent', id: best.id };
    if (this.tall) { const y = this.cam.y + sy / this.cam.z, b = this.tall.bands.find((q) => y > q.top && y < q.top + q.h); return b ? { type: 'room', id: b.id } : null; }
    const x = this.cam.x + sx / this.cam.z, y = this.cam.y + sy / this.cam.z, r = ROOMS.find((q) => x > q.x && x < q.x + q.w && y > q.y && y < q.y + H); return r ? { type: 'room', id: r.id } : null;
  }

  // How far things slide sideways per unit of depth, so a space centred on cx,cy (y up) is seen head-on.
  lean(cx, cy) { const e = this.eye.position; return [((cx - e.x) * (1 - SLIDE.x)) / e.z, ((cy - e.y) * (1 - SLIDE.y)) / e.z]; }
  leanFor(p) {   // people change from one space to the next as they pass a doorway
    const f = Math.max(0, Math.min(4, Math.round((p.y - H) / PITCH))), rm = (left) => { const r = ROOMS[f * 2 + (left ? 0 : 1)]; return r.x + r.w / 2; }, mid = SHAFT.x + SHAFT.w / 2; let cx = p.x < mid ? lerp(rm(true), mid, ramp(p.x, 538, mid)) : lerp(mid, rm(false), ramp(p.x, mid, 672)), cy = -(p.lift ? p.y : f * PITCH + H) + EYE;
    if (f === 0 && p.x < 205) { const k = ramp(p.x, 120, 200); cx = lerp(-60, cx, k); cy = lerp(GROUND + 96, cy, k); } return this.lean(cx, cy);
  }
  spot(p, up) {
    if (this.tall) { const q = bandOf(this.tall, p); if (!q) return { x: -1e4, y: -1e4, k: 1 }; this.aim(viewOf(q, this.cam)); }
    const [a, b] = this.leanFor(p), e = this.eye.position, k = (e.z / (e.z + p.z)) * this.v.z; return { x: this.vw / 2 + (p.x + a * p.z - e.x) * k, y: this.vh / 2 - (-p.y + up + b * p.z - e.y) * k, k };
  }
  aim(c) { this.v = c; this.eye.position.set(c.x + this.vw / 2 / c.z, -(c.y + this.vh / 2 / c.z), this.vh / 2 / TAN / c.z); }

  // ---- frame ----
  draw(dt) {
    if (this.glide) { const { from, to, t } = this.glide, k = ramp(this.t, t, t + 0.6); this.cam = { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k), z: lerp(from.z, to.z, k) }; if (k >= 1) this.glide = null; }
    const t = calm.matches ? 1 : this.t;
    const busy = {}; let alarm = false; for (const p of this.people.values()) { if (!p.path.length && p.room) busy[p.room] = (busy[p.room] || 0) + 1; if (p.a.status === 'waiting') alarm = true; }
    if (!this.tv || t - this.tv > 0.1 || alarm !== this.alarm) { drawScreens(t, alarm); this.tv = t; this.alarm = alarm; }
    const place = (g, x, y, cx, cy) => { const [a, b] = this.lean(cx, cy); g.matrix.set(1, 0, -a, x, 0, 1, -b, y, 0, 0, 1, 0, 0, 0, 0, 1); g.matrixWorldNeedsUpdate = true; };
    // Nearly everything stands still nearly all the time. While the view rests, that part comes from a picture taken once.
    const near = 1 - Math.exp(-dt * 3.7); for (const s of this.sets) { const on = busy[s.r.id] ? 1 : 0.5; s.lit = Math.abs(on - s.lit) < 0.004 ? on : s.lit + (on - s.lit) * near; }
    const c0 = this.cam, how = this.still.plan([c0.x, c0.y, c0.z, this.vw, this.vh, this.fine, this.outside.stamp, this.bright].join(), this.sets.map((s) => s.lit));
    const e = this.eye.position, pass = (view, band, first = true, bare = false) => {
      this.aim(view); this.eye.updateMatrixWorld(); this.scene.fog.near = e.z + 180; this.scene.fog.far = e.z + 1500; place(this.far, 0, 0, -60, GROUND + 96);
      for (const o of this.land) { const s = o.userData.patch; o.visible = !bare && (!band || (band.sky && (!s || (s.center.x + s.radius > band.x && s.center.x - s.radius < band.x + band.w && s.center.y + s.radius > -band.y - band.h && s.center.y - s.radius < -band.y)))); } this.well.g.visible = !band;
      for (const s of this.sets) if (!band || s.r.id === band.id) this.animate(s, t, busy[s.r.id] || 0, place); else s.g.visible = false;
      if (!band) place(this.well.g, SHAFT.x, -H, SHAFT.x + SHAFT.w / 2, e.y); if (first) this.actors(t, band); this.gl.render(this.scene, this.eye);
    }, { gl, tall, cam } = this;
    const all = (cut, first) => {
      if (!tall) { cut(0, 0, this.vw, this.vh); pass(cam, null, first); return; }   // on a phone: the same camera again and again, moved so that each room lands in its own strip
      for (const b of tall.bands) { const y = (b.top - cam.y) * cam.z, h = b.h * cam.z; if (y + h < 0 || y > this.vh) continue; cut(0, this.vh - y - h, this.vw, h); pass(viewOf(b, cam), b, first); }
    }, back = tall ? '#040505' : '#060d22';
    if (how === 'take') this.still.paint(back, this.fine, this.eye, (cut) => all(cut, false));
    else for (const i of this.still.dim) {   // only the opening of the room whose light is changing
      const r = this.sets[i].r, band = tall ? tall.bands[i] : null, v = band ? viewOf(band, cam) : cam, x = Math.max(0, (r.x - v.x) * v.z), y = Math.max(0, (r.y - v.y) * v.z), X = Math.min(this.vw, (r.x + r.w - v.x) * v.z), Y = Math.min(this.vh, (r.y + H - v.y) * v.z); if (X - x < 1 || Y - y < 1) continue;
      this.still.paint(back, this.fine, this.eye, (cut) => { cut(x, this.vh - Y, X - x, Y - y); pass(v, band, false, true); });
    }
    gl.setScissorTest(false); if (how === 'all') { gl.setClearColor(back); gl.clear(); this.eye.layers.enableAll(); } else { this.still.show(); this.eye.layers.set(0); }
    gl.setScissorTest(!!tall); all((x, y, w, h) => gl.setScissor(x, y, w, h), true);
    const o = this.c; o.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); o.clearRect(0, 0, this.vw, this.vh); this.plates(o); this.tags(o, dt); this.signs(o);
  }
  animate(s, t, n, place) {
    const r = s.r, c = this.v; s.g.visible = r.x < c.x + this.vw / c.z && r.x + r.w > c.x && r.y < c.y + this.vh / c.z && r.y + H > c.y; if (!s.g.visible) return; place(s.g, r.x, -r.y - H, r.x + r.w / 2, -r.y - H + EYE); for (const m of s.mats) m.uniforms.uLit.value = s.lit;
    if (s.screens) s.screens.material.color.setScalar(0.35 + s.lit * 0.75); if (s.beams) s.beams.material.opacity = s.lit; for (const g of s.glows) g.material.opacity = 0.55 * s.lit * s.lit;
    if (s.door) s.door.open = this.crew.door; for (const p of s.parts) { const m = { x: 0, y: 0, rx: 0, ry: 0, rz: 0, scale: 1 }; p.move(m, t, n); const o = (this.tmp ||= new THREE.Object3D()); o.position.set(p.x + m.x, p.y + m.y, -p.d + (m.z || 0)); o.rotation.set(m.rx, m.ry, m.rz); o.scale.setScalar(m.scale); o.updateMatrix(); p.mesh.matrix.copy(o.matrix); p.mesh.matrixWorldNeedsUpdate = true; p.m.uniforms.uLocal.value.copy(o.matrix); }
    if (s.core) s.core.uniforms.k.value = (n ? 1.15 + Math.sin(t * 5) * 0.2 : 0.6 + Math.sin(t * 1.5) * 0.08);
    if (s.scan) s.scan.position.y = s.scanAt.y + (0.5 + 0.5 * Math.sin(t * (n ? 2 : 0.6))) * s.scanAt.h;
    if (s.papers) for (const m of s.papers) { const i = m.userData.i; m.visible = i < 2 + Math.min(6, n * 3); m.position.set(40 + ((t * 15 + i * 57) % 400), 104 + Math.sin(t * 1.4 + i * 1.9) * 9, -(60 + ((i * 37) % 90))); m.rotation.set(Math.sin(t + i) * 0.3, Math.sin(t * 0.8 + i * 2) * 0.7, Math.sin(t * 0.6 + i) * 0.25); }
    if (s.arcs) s.arcs.forEach(({ a, m, l }, i) => { const show = n && Math.sin(t * 9 + i * 2) > 0.1; m.visible = l.visible = !!show; if (!show) return; const p = m.geometry.attributes.position; for (let k = 0; k < 7; k++) { const f = k / 6, j = k && k < 6 ? (Math.random() - 0.5) * 13 : 0, x = lerp(a[0], a[3], f), y = lerp(a[1], a[4], f) + j, z = -lerp(a[2], a[5], f) + 2; p.setXYZ(k * 2, x, y - 0.9, z); p.setXYZ(k * 2 + 1, x, y + 0.9, z); } p.needsUpdate = true; });
  }

  // ---- the flat people ----
  card(p) {
    const tex = new THREE.DataTexture(new Uint8Array(4), 1, 1); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const geo = (this.cardGeo ||= new THREE.PlaneGeometry(CARD.w, CARD.h).translate(0, CARD.h / 2 - CARD.foot, 0)), mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.02, premultipliedAlpha: true, side: THREE.DoubleSide, fog: false });
    const mesh = new THREE.Mesh(geo, mat), blob = new THREE.Mesh((this.blobGeo ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: false })), glow = halo('#ffd98a', 62, 0.6); mesh.renderOrder = 3; blob.renderOrder = 2; glow.renderOrder = 1; blob.scale.set(44, 1, 17); this.scene.add(mesh, blob, glow);
    const k = { tex, mesh, blob, glow, at: -1, res: 0 }; this.cards.set(p.id, k); return k;
  }
  actors(t, band) {
    let lifts = 0;
    for (const p of this.people.values()) {
      const k = this.cards.get(p.id) || this.card(p), v = this.v, here = band ? bandOf(this.tall, p) === band : p.x > v.x - 70 && p.x < v.x + this.vw / v.z + 70 && p.y > v.y - 20 && p.y < v.y + this.vh / v.z + 110; k.mesh.visible = here; if (!here) { k.blob.visible = k.glow.visible = false; continue; } const [a, b] = this.leanFor(p), x = p.x + a * p.z, y = -p.y + b * p.z, lie = p.pose === 'sleep';
      k.mesh.position.set(x, y, -p.z); k.mesh.scale.x = p.d < 0 && !lie ? -1 : 1; k.blob.visible = !lie; k.blob.position.set(x, y + 0.5, -p.z - 1); k.glow.visible = p.id === this.sel || (this.hover?.type === 'agent' && this.hover.id === p.id); k.glow.position.set(x, y + 38, -p.z - 6);
      // take on the light of the room
      const s = p.lift || (p.x > SHAFT.x && p.x < SHAFT.x + SHAFT.w) ? null : this.sets.find((q) => p.x >= q.r.x && p.x <= q.r.x + q.r.w && Math.abs(p.y - q.r.y - H + (p.spot?.up || 0) * 0) < PITCH - 8 && p.y <= q.r.y + H + 1 && p.y > q.r.y); let L = [1, 0.92, 0.8];
      if (s?.vol) { const v = s.vol.read(p.x - s.r.x, 44 + (s.r.y + H - p.y), p.z), m = Math.max(...v, 0.05), bright = Math.min(1.04, 0.62 + m * 0.42) * lerp(0.75, 1, s.lit); L = v.map((q) => bright * lerp(1, q / m, 0.42)); } else if (p.x < 190 && p.y < H + 1) L = [0.8, 0.87, 1];
      k.tint = k.tint ? k.tint.map((q, i) => lerp(q, L[i], 0.15)) : L; k.mesh.material.color.setRGB(...k.tint);
      if (p.lift) this.cabin(lifts++, p, b);
      // repaint only as often, and as large, as it shows
      const e = this.eye.position, need = this.v.z * this.fine * (e.z / (e.z + p.z)), res = [1.5, 2.5, 4, 6].find((q) => q >= need * 0.95) || 6, rate = lie ? 6 : p.pose === 'walk' || p.pose === 'joy' ? 60 : 20;
      if (k.asked || (res === k.res && t - k.at < 1 / rate && k.pose === p.pose)) continue;
      k.at = t; k.pose = p.pose; k.res = res; k.asked = true;
      this.painter.paint(res, { provider: p.a.provider, look: p.look, pose: p.pose, t, helper: !!p.a.parent }, ({ data, w, h }) => { k.asked = false; if (this.cards.get(p.id) !== k) return; if (k.tex.image.width !== w) k.tex.dispose(); k.tex.image = { data, width: w, height: h }; k.tex.needsUpdate = true; });
    }
    for (const [id, k] of this.cards) if (!this.people.has(id)) { for (const m of [k.mesh, k.blob, k.glow]) { this.scene.remove(m); m.material.dispose(); } k.tex.dispose(); this.cards.delete(id); }
    this.cabins.forEach((m, i) => (m.visible = i < lifts));
  }
  cabin(i, p) {
    let m = this.cabins[i]; if (!m) { m = new THREE.Mesh(this.cabinGeo, lit()); m.matrixAutoUpdate = false; m.frustumCulled = false; m.material.uniforms.uLit.value = 3.3; this.scene.add(m); this.cabins.push(m); }
    const [a, b] = this.lean(p.x, -p.y + EYE); m.matrix.set(1, 0, -a, p.x, 0, 1, -b, -p.y, 0, 0, 1, 0, 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true;
  }

  // ---- writing on top ----
  plates(c) {   // where the room names go; the bubbles keep clear of them
    const px = this.px = this.tall ? 14 : Math.max(11, Math.min(17, 13.5 * this.cam.z)); c.font = font(px);
    this.boards = ROOMS.map((r) => { const cam = this.tall ? viewOf(this.tall.bands.find((b) => b.id === r.id), this.cam) : this.cam; return { r, long: r.w * cam.z, high: H * cam.z, x: (r.x - cam.x) * cam.z - 2, y: (r.y - cam.y) * cam.z - 2, w: this.wide(c, r.name, px, 700) + px * 1.2 + 10, h: px * 1.55 + 2 }; });
  }
  signs(c) {
    const px = this.px; c.font = font(px); c.textBaseline = 'middle'; c.textAlign = 'left';
    for (const { r, x, y, w, h } of this.boards) {
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w - 8, y + h); c.lineTo(x, y + h); c.closePath(); c.fillStyle = '#040505'; c.fill();
      c.fillStyle = r.id === 'office' && this.alarm ? '#ffcf5c' : '#f1efe4'; c.fillText(r.name, x + 2 + px * 0.5, y + 1 + h / 2);
    }
  }
  // Text widths are asked for again and again, so they are remembered.
  wide(c, s, px, weight) { const k = `${weight} ${px} ${s}`; let w = this.cuts.get(k); if (w === undefined) { if (this.cuts.size > 900) this.cuts.clear(); c.font = font(px, weight); this.cuts.set(k, (w = c.measureText(s).width)); } return w; }
  cut(c, s, max, weight) { const k = `${weight} <${max} ${s}`; let v = this.cuts.get(k); if (v === undefined) { v = s; c.font = font(13, weight); if (c.measureText(v).width > max) { while (v.length > 1 && c.measureText(v + '…').width > max) v = v.slice(0, -1); v = v.trimEnd() + '…'; } this.cuts.set(k, v); } return v; }
  // Name and current job above everyone who is busy, shorter where it is crowded; the rest only on hover.
  tags(c, dt) {
    const items = [], faces = [], text = new Map(); c.textBaseline = 'middle'; c.textAlign = 'left';
    for (const p of this.people.values()) {
      const a = p.a, sel = p.id === this.sel, hover = this.hover?.type === 'agent' && this.hover.id === p.id, lie = p.pose === 'sleep', walk = p.path.length > 0;
      if (lie && !walk) { const s = this.spot(p, 18); c.fillStyle = '#e8f3ff'; for (let i = 0; i < 2; i++) { const f = (this.t * 0.35 + i * 0.5 + p.look.seed) % 1; c.globalAlpha = Math.sin(f * Math.PI) * 0.9; c.font = font((6 + f * 5) * s.k); c.fillText('z', s.x + (-10 + f * 12) * s.k, s.y - f * 11 * s.k); } c.globalAlpha = 1; }
      const s = this.spot(p, lie ? 28 : a.parent ? 66 : p.pose.startsWith('sit') ? 71 : 86), r = 14 * s.k; if (s.x < -10 || s.x > this.vw + 10 || s.y < -40 || s.y > this.vh + 80) continue;
      if (this.tall && (s.y < this.pad.t || s.y > this.vh - this.pad.b)) continue;   // behind the cards or the buttons
      faces.push({ id: p.id, walk, x: s.x - r, y: s.y, w: 2 * r, h: (lie ? 18 : 30) * s.k });
      if (p.gone || (a.status === 'idle' && !sel && !hover)) continue;
      const name = this.cut(c, a.title, 170, 700), job = this.cut(c, a.status === 'idle' ? 'Taking a break' : a.act?.detail || 'Thinking', 186, 400), brief = this.cut(c, a.title, 96, 700); text.set(p.id, { a, name, job, brief, hot: sel || hover });
      const b = this.boards.find(({ r: q }) => p.x >= q.x && p.x <= q.x + q.w && p.y > q.y && p.y <= q.y + H + 1); items.push({ id: p.id, home: b && { x: b.x, w: b.long, y: b.y, h: this.tall && b.high }, sx: s.x, sy: s.y, r, walk, sel, hover, wait: a.status === 'waiting', idle: a.status === 'idle', sizes: [{ w: Math.max(this.wide(c, name, 13, 700) + 20, this.wide(c, job, 13, 400)) + 16, h: 39 }, { w: this.wide(c, brief, 13, 700) + 34, h: 25 }, { w: 24, h: 22 }] });
    }
    const view = this.tall ? { x: 4, y: this.pad.t, w: this.vw - 8, h: this.vh - this.pad.t - this.pad.b } : { x: 4, y: 4, w: this.vw - 8 - this.pad.r, h: this.vh - 8 }, { labels, mem } = layout(items, { signs: this.boards, faces, blocks: this.blocks, view }, this.mem, this.t, dt); this.mem = mem;
    const top = (l) => text.get(l.id).hot; labels.sort((a, b) => top(a) - top(b));
    for (const l of labels) {   // the pointers first, so none crosses another bubble
      const beside = l.y + l.h > l.sy + 1, right = l.x > l.sx, x = beside ? (right ? l.x : l.x + l.w) : Math.max(l.x + 11, Math.min(l.x + l.w - 11, l.sx)), y = beside ? l.y + l.h / 2 : l.y + l.h; l.ink = l.wait ? '#ffcf5c' : PROVIDERS[text.get(l.id).a.provider].ui;
      const r = items.find((i) => i.id === l.id).r, ex = beside ? l.sx + (right ? r : -r) : l.sx, ey = beside ? l.sy + r : l.sy, far = Math.hypot(ex - x, ey - y) > 16 ? 3 : 5;
      c.beginPath(); if (beside) { c.moveTo(x, y - far); c.lineTo(ex, ey); c.lineTo(x, y + far); } else { c.moveTo(x - far, y - 0.6); c.lineTo(ex, ey); c.lineTo(x + far, y - 0.6); } c.closePath(); c.lineWidth = 2; c.strokeStyle = 'rgba(4,8,7,.8)'; c.stroke(); c.fillStyle = l.ink; c.fill();
    }
    for (const l of labels) {
      const { a, name, job, brief, hot } = text.get(l.id), ink = l.wait ? '#1a1206' : l.ink; c.beginPath(); c.roundRect(l.x, l.y, l.w, l.h, 6); c.fillStyle = l.wait ? '#ffcf5c' : 'rgba(8,14,12,.88)'; c.fill(); c.lineWidth = hot ? 2.4 : 1.5; c.strokeStyle = ink; c.stroke();
      badge(c, a.provider, l.x + (l.mode === DOT ? 12 : 14), l.y + (l.mode === DOT ? 11 : l.mode === SHORT ? 12.5 : 13), 5.4, ink); if (l.mode === DOT) continue;
      c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = font(13); c.fillStyle = l.wait ? '#1a1206' : '#fff'; c.fillText(l.mode === FULL ? name : brief, l.x + 25, l.y + (l.mode === FULL ? 13.5 : 13)); if (l.mode === FULL) { c.font = font(13, 400); c.fillStyle = l.wait ? '#3d2b06' : '#a9f5c6'; c.fillText(job, l.x + 8, l.y + 28.5); }
    }
    this.labels = labels.reverse();   // topmost first, for the pointer
  }
}
