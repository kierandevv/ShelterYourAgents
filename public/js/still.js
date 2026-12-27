// A picture of everything that stands still, with its depth, so that people and
// moving parts can be drawn over it and still pass behind the furniture.
import * as THREE from '../vendor/three/three.module.js';

export const STILL = 1;   // the layer for things that never move
export class Still {
  constructor(gl) {
    this.gl = gl; this.key = ''; this.taken = false;
    this.mat = new THREE.ShaderMaterial({ uniforms: { pic: { value: null }, deep: { value: null } }, depthFunc: THREE.AlwaysDepth, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp sampler2D; uniform sampler2D pic, deep; varying vec2 q; void main(){ gl_FragColor = vec4(texture2D(pic, q).rgb, 1.); gl_FragDepth = texture2D(deep, q).r; }' });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); m.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(m); this.eye = new THREE.Camera();
  }
  drop() { this.taken = false; this.key = ''; }
  // What to do for this frame: draw 'all' while the view changes, 'take' the picture once it rests, then only 'live' things on top.
  // lights: how bright each room is. A room that changed is painted again by itself; dim says which.
  plan(key, lights) {
    this.dim = []; if (key !== this.key) { this.key = key; this.taken = false; return 'all'; }
    if (this.taken) this.dim = lights.flatMap((v, i) => (v === this.lights[i] ? [] : [i])); this.lights = lights; if (this.taken) return 'live'; this.taken = true; return 'take';
  }
  target() {
    const { width: w, height: h } = this.gl.domElement; if (this.rt && this.rt.width === w && this.rt.height === h) return this.rt; this.rt?.dispose(); this.rt?.depthTexture.dispose();
    const rt = this.rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8', depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    rt.isXRRenderTarget = true;   // makes three.js write the very same colours as on the page, so nothing shifts when the picture takes over
    this.mat.uniforms.pic.value = rt.texture; this.mat.uniforms.deep.value = rt.depthTexture; return rt;
  }
  paint(back, dpr, eye, draw) {
    const { gl } = this, rt = this.target(); eye.layers.set(STILL);
    // Each part is cleared, drawn and finished by itself: phones may forget the rest in between.
    draw((x, y, w, h) => { const l = Math.round(x * dpr), a = Math.round(y * dpr); rt.scissorTest = true; rt.scissor.set(l, a, Math.round((x + w) * dpr) - l, Math.round((y + h) * dpr) - a); gl.setRenderTarget(rt); gl.setClearColor(back); gl.clear(); }); gl.setRenderTarget(null);
  }
  show() { this.gl.render(this.scene, this.eye); }
}
