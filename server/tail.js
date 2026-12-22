import fs from 'node:fs';

const FIRST = 1.5e6;   // read this much of the end when a log is first opened
const WIDE = 12e6;     // ...or this much if that held no complete line
const SKIP = 16e6;     // never chew through more than this in one go

// Follows a .jsonl file that another program is appending to. Session logs can
// reach hundreds of MB, so only the end is ever read.
export class Tail {
  constructor(file) { this.file = file; this.pos = -1; this.rest = Buffer.alloc(0); }

  read(onRow) {
    let size;
    try { size = fs.statSync(this.file).size; } catch { return 0; }
    if (this.pos < 0) {
      const n = this.from(Math.max(0, size - FIRST), size, onRow);
      if (n || size <= FIRST) return n;
      return this.from(Math.max(0, size - WIDE), size, onRow);
    }
    if (size < this.pos) return this.from(0, size, onRow);
    if (size === this.pos) return 0;
    if (size - this.pos > SKIP) return this.from(size - FIRST, size, onRow);
    return this.chunk(this.pos, size, false, onRow);
  }

  from(start, end, onRow) {
    this.rest = Buffer.alloc(0);
    return this.chunk(start, end, start > 0, onRow);
  }

  chunk(start, end, dropFirst, onRow) {
    const buf = Buffer.alloc(end - start);
    let got = 0;
    let fd;
    try {
      fd = fs.openSync(this.file, 'r');
      got = fs.readSync(fd, buf, 0, buf.length, start);
    } catch { return 0; } finally { if (fd !== undefined) fs.closeSync(fd); }
    this.pos = start + got;
    let data = Buffer.concat([this.rest, buf.subarray(0, got)]);
    if (dropFirst) data = data.subarray(data.indexOf(10) + 1 || data.length);
    const cut = data.lastIndexOf(10) + 1;
    this.rest = Buffer.from(data.subarray(cut));
    let n = 0;
    for (const line of data.subarray(0, cut).toString('utf8').split('\n')) {
      if (!line) continue;
      let row;
      try { row = JSON.parse(line); } catch { continue; }
      n++;
      try { onRow(row); } catch { /* one odd row must not stop the feed */ }
    }
    return n;
  }
}

export function headRow(file, bytes = 262144) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const b = Buffer.alloc(bytes);
    const n = fs.readSync(fd, b, 0, bytes, 0);
    const end = b.indexOf(10);
    return JSON.parse(b.subarray(0, end < 0 ? n : end).toString('utf8'));
  } catch { return null; } finally { if (fd !== undefined) fs.closeSync(fd); }
}
