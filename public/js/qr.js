// A small QR code maker: one size (version 4, 33 by 33), up to 78 bytes, enough for a link.
const N = 33, DATA = 80, ECC = 20;

const mul = (a, b) => { let r = 0; for (let i = 7; i >= 0; i--) { r = (r << 1) ^ ((r >>> 7) * 0x11d); r ^= ((b >>> i) & 1) * a; } return r; };
function checksum(data) {
  const gen = new Array(ECC).fill(0); gen[ECC - 1] = 1; let root = 1;
  for (let i = 0; i < ECC; i++) { for (let j = 0; j < ECC; j++) { gen[j] = mul(gen[j], root); if (j + 1 < ECC) gen[j] ^= gen[j + 1]; } root = mul(root, 2); }
  const rem = new Array(ECC).fill(0); for (const b of data) { const f = b ^ rem.shift(); rem.push(0); gen.forEach((g, i) => (rem[i] ^= mul(g, f))); } return rem;
}

export function qr(text) {   // rows of booleans, true = dark
  const bytes = [...new TextEncoder().encode(text)]; if (bytes.length > DATA - 2) throw new Error('Link is too long for the code');
  // length header is 4 + 8 bits, so every byte sits half a byte across
  const nib = [4, bytes.length >> 4, bytes.length & 15, ...bytes.flatMap((b) => [b >> 4, b & 15]), 0], words = [];
  for (let i = 0; i < nib.length; i += 2) words.push((nib[i] << 4) | nib[i + 1]); for (let p = 0xec; words.length < DATA; p ^= 0xec ^ 0x11) words.push(p);
  words.push(...checksum(words));

  const m = Array.from({ length: N }, () => new Array(N).fill(false)), fixed = Array.from({ length: N }, () => new Array(N).fill(false));
  const put = (x, y, v) => { if (x >= 0 && y >= 0 && x < N && y < N) { m[y][x] = !!v; fixed[y][x] = true; } };
  for (let i = 0; i < N; i++) { put(6, i, i % 2 === 0); put(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); put(cx + x, cy + y, d !== 2 && d !== 4); }
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) put(26 + x, 26 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  // format: error level L, mask 0
  const f = 0b111011111000100, bit = (i) => (f >>> i) & 1;
  for (let i = 0; i <= 5; i++) put(8, i, bit(i)); put(8, 7, bit(6)); put(8, 8, bit(7)); put(7, 8, bit(8)); for (let i = 9; i < 15; i++) put(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) put(N - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) put(8, N - 15 + i, bit(i)); put(8, N - 8, 1);
  // data zigzags up and down in pairs of columns
  let k = 0;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; const up = ((right + 1) & 2) === 0;
    for (let v = 0; v < N; v++) for (const x of [right, right - 1]) { const y = up ? N - 1 - v : v; if (fixed[y][x]) continue; const b = k < words.length * 8 ? (words[k >> 3] >>> (7 - (k & 7))) & 1 : 0; k++; m[y][x] = !!(b ^ ((x + y) % 2 === 0 ? 1 : 0)); }
  }
  return m;
}
