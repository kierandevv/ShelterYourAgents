import { pixels } from './painter.js';

onmessage = ({ data: { id, res, who } }) => { const pic = pixels(res, who); postMessage({ id, pic }, [pic.data.buffer]); };
