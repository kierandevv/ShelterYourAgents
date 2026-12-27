// Paints the dwellers' little pictures beside the page, so that a busy moment in the
// vault never holds up a frame. Without that option it paints on the page itself.
import { drawDweller } from './dweller.js';

export const CARD = { w: 116, h: 108, foot: 9 };
let ctx;
// One picture as plain numbers, bottom row first and colours already multiplied by how solid they are: what the graphics card wants.
export function pixels(res, who) {
  const w = CARD.w * res, h = CARD.h * res;
  if (!ctx) { const c = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(w, h); ctx = c.getContext('2d', { willReadFrequently: true }); }
  if (ctx.canvas.width !== w || ctx.canvas.height !== h) { ctx.canvas.width = w; ctx.canvas.height = h; }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h); ctx.setTransform(res, 0, 0, -res, (CARD.w / 2) * res, CARD.foot * res); drawDweller(ctx, who);
  const { data } = ctx.getImageData(0, 0, w, h); for (let i = 3; i < data.length; i += 4) { const a = data[i]; if (a === 255 || !a) continue; data[i - 3] = (data[i - 3] * a) / 255; data[i - 2] = (data[i - 2] * a) / 255; data[i - 1] = (data[i - 1] * a) / 255; }
  return { data: new Uint8Array(data.buffer), w, h };
}

export class Painter {
  constructor() {
    this.waiting = new Map(); this.next = 0; if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') return;
    try { this.w = new Worker(new URL('./painter-worker.js', import.meta.url), { type: 'module' }); } catch { return; }
    this.w.onmessage = ({ data: { id, pic } }) => { const j = this.waiting.get(id); this.waiting.delete(id); j?.done(pic); };
    this.w.onerror = () => { this.w.terminate(); this.w = null; for (const { res, who, done } of this.waiting.values()) done(pixels(res, who)); this.waiting.clear(); };
  }
  paint(res, who, done) { if (!this.w) { done(pixels(res, who)); return; } const id = this.next++; this.waiting.set(id, { res, who, done }); this.w.postMessage({ id, res, who }); }
}
