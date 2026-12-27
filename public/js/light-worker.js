import { light } from './light.js';

onmessage = ({ data: { id, b, w, h, dep } }) => { const r = light(b, w, h, dep); postMessage({ id, ...r }, [r.out.buffer, r.half.buffer]); };
