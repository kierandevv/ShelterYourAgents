// Just enough protobuf decoding to read Antigravity's step records.
// Returns { fieldNumber: [values] }; nested messages stay as bytes.
export function decode(b) {
  const out = {};
  let i = 0;
  const varint = () => {
    let r = 0n, s = 0n;
    for (;;) {
      if (i >= b.length || s > 70n) throw new Error('bad varint');
      const x = b[i++];
      r |= BigInt(x & 127) << s;
      if (x < 128) return r;
      s += 7n;
    }
  };
  while (i < b.length) {
    const key = Number(varint());
    const field = key >>> 3, wire = key & 7;
    let v;
    if (wire === 0) v = varint();
    else if (wire === 1) { v = null; i += 8; }
    else if (wire === 5) { v = null; i += 4; }
    else if (wire === 2) { const n = Number(varint()); if (i + n > b.length) throw new Error('short'); v = b.subarray(i, i += n); }
    else throw new Error('bad wire type');
    (out[field] ||= []).push(v);
  }
  return out;
}

// Follow a path of field numbers; undefined if any part is missing.
export function dig(b, ...path) {
  let v = b;
  for (const f of path) {
    if (!(v instanceof Uint8Array)) return undefined;
    try { v = decode(v)[f]?.[0]; } catch { return undefined; }
  }
  return v;
}

export const text = (v) => (v instanceof Uint8Array ? Buffer.from(v).toString('utf8') : '');
export const num = (v) => (typeof v === 'bigint' ? Number(v) : 0);
