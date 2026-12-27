// The city's height grid in squares of 16 x 16 samples. Within a square the ground seldom differs by more than 255 of
// its own steps (a centimetre in most of the survey), so a byte a sample is enough: 19 MB instead of 33, and not one
// height changes. Steep squares keep their samples as they are.
import { discard } from './config.js';

const BITS = 4, SIZE = 1 << BITS, MASK = SIZE - 1, AREA = SIZE * SIZE, GROW = 4096 * AREA;

function grown(array) {
  const next = new array.constructor(array.length + GROW);
  next.set(array);
  discard(array);
  return next;
}

export class HeightTiles {
  /** @param {Uint16Array} raw @param {{x0: number, z0: number, cell: number, w: number, h: number, offset: number}} grid where it lies in `raw` */
  constructor(raw, grid) {
    this.raw = raw;
    this.offset = grid.offset;
    this.x0 = grid.x0;
    this.z0 = grid.z0;
    this.cell = grid.cell;
    this.w = grid.w;
    this.h = grid.h;
    this.lastColumn = grid.w - 1.000001;
    this.lastRow = grid.h - 1.000001;
    this.columns = Math.ceil(grid.w / SIZE);
    this.rows = Math.ceil(grid.h / SIZE);
    const count = this.columns * this.rows;
    // Four numbers a square, side by side because every query reads them: where its samples start, its lowest sample, and
    // its step (0: the samples are in `words`; else each is lowest + step * byte).
    this.squares = new Int32Array(4 * count);
    this.bytes = new Uint8Array(GROW);
    this.words = new Uint16Array(GROW);
    this.usedBytes = AREA; // the first square is all zeros: every level square is that one, with a base of its own
    this.usedWords = 0;
    this.row = 0; // rows of squares packed so far
  }

  /** The sample of column i, row j (both inside the grid), once packed. */
  at(i, j) {
    const { squares } = this, t = ((j >> BITS) * this.columns + (i >> BITS)) << 2, k = squares[t] + ((j & MASK) << BITS) + (i & MASK), step = squares[t + 2];
    return step !== 0 ? squares[t + 1] + step * this.bytes[k] : this.words[k];
  }

  /** What sampleGrid (map-files.js) gives for the plain grid, to the last bit. */
  sample(x, z) {
    let u = (x - this.x0) / this.cell, v = (z - this.z0) / this.cell;
    if (u < 0) u = 0; else if (u > this.lastColumn) u = this.lastColumn;
    if (v < 0) v = 0; else if (v > this.lastRow) v = this.lastRow;
    const i = u | 0, j = v | 0, fu = u - i, fv = v - j; // whole numbers: twice as quick as through Math.floor
    let a, b, c, d;
    if ((i & MASK) !== MASK && (j & MASK) !== MASK) { // all four in one square
      const { squares } = this, t = ((j >> BITS) * this.columns + (i >> BITS)) << 2, k = squares[t] + ((j & MASK) << BITS) + (i & MASK), step = squares[t + 2];
      if (step !== 0) {
        const base = squares[t + 1], { bytes } = this;
        a = base + step * bytes[k]; b = base + step * bytes[k + 1]; c = base + step * bytes[k + SIZE]; d = base + step * bytes[k + SIZE + 1];
      } else {
        const { words } = this;
        a = words[k]; b = words[k + 1]; c = words[k + SIZE]; d = words[k + SIZE + 1];
      }
    } else {
      a = this.at(i, j); b = this.at(i + 1, j); c = this.at(i, j + 1); d = this.at(i + 1, j + 1);
    }
    return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
  }

  /** Pack until `until` (performance.now); true once all is packed. The plain grid is only read, and let go at the end. */
  pack(until = Infinity) {
    const { raw, w, h } = this;
    if (raw === null) return true;
    while (this.row < this.rows) {
      const z0 = this.row * SIZE, z1 = Math.min(h, z0 + SIZE);
      for (let c = 0; c < this.columns; c++) this.#square((this.row * this.columns + c) << 2, c * SIZE, Math.min(w, (c + 1) * SIZE), z0, z1);
      this.row++;
      if (performance.now() >= until) return false;
    }
    this.raw = null;
    return true;
  }

  #square(t, x0, x1, z0, z1) {
    const { raw, w, offset, squares } = this, first = raw[offset + z0 * w + x0];
    let low = first, high = first, step = 0;
    for (let z = z0; z < z1; z++) for (let k = offset + z * w + x0, end = k + x1 - x0; k < end; k++) {
      const v = raw[k];
      if (v < low) low = v; else if (v > high) high = v;
      if (step !== 1) for (let rest = Math.abs(v - first); rest;) [step, rest] = [rest, step % rest]; // the greatest step they share
    }
    squares[t + 1] = low;
    if (low === high) { squares[t + 2] = 1; return; }
    if ((high - low) / step <= 255) {
      if (this.usedBytes + AREA > this.bytes.length) this.bytes = grown(this.bytes);
      squares[t] = this.usedBytes;
      squares[t + 2] = step;
      for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) this.bytes[this.usedBytes + ((z - z0) << BITS) + x - x0] = (raw[offset + z * w + x] - low) / step;
      this.usedBytes += AREA;
    } else {
      if (this.usedWords + AREA > this.words.length) this.words = grown(this.words);
      squares[t] = this.usedWords;
      for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) this.words[this.usedWords + ((z - z0) << BITS) + x - x0] = raw[offset + z * w + x];
      this.usedWords += AREA;
    }
  }
}
