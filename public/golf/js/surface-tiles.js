// The town's ground grid holds one code per square metre, 62 MB, and most of it is the same code for blocks on end.
// Here it is kept as 16 m squares: a uniform one is a number in the index, only the others keep their 256 codes (10 MB).
// Packing takes a few dozen short steps in quiet frames; until it is done, and in the tests, the plain grid answers.

import { discard } from './config.js';

const BITS = 4, SIZE = 1 << BITS, MASK = SIZE - 1, AREA = SIZE * SIZE, PLAIN = 256;

export class SurfaceTiles {
  /** @param {Uint8Array} raw codes, row by row @param {number} w @param {number} h */
  constructor(raw, w, h) {
    this.raw = raw;
    this.w = w;
    this.h = h;
    this.length = raw.length;
    this.columns = Math.ceil(w / SIZE);
    this.rows = Math.ceil(h / SIZE);
    this.index = new Uint32Array(this.columns * this.rows); // below 256 the code itself, else 256 + the square's number
    this.cells = new Uint8Array(4096 * AREA);
    this.used = 0;
    this.row = 0; // rows of squares packed so far
  }

  /** The code of column i, row j (both inside the grid). */
  at(i, j) {
    if (this.raw !== null) return this.raw[j * this.w + i];
    const tile = this.index[(j >> BITS) * this.columns + (i >> BITS)];
    return tile < PLAIN ? tile : this.cells[(tile - PLAIN) * AREA + ((j & MASK) << BITS) + (i & MASK)];
  }

  get(k) { return this.at(k % this.w, Math.floor(k / this.w)); }

  set(k, code) {
    const i = k % this.w, j = Math.floor(k / this.w);
    if (this.raw !== null) this.raw[k] = code;
    if ((j >> BITS) >= this.row) return; // not packed yet: it will be read from the grid
    const at = (j >> BITS) * this.columns + (i >> BITS), tile = this.index[at];
    if (tile === code) return;
    const n = tile < PLAIN ? this.#open(at, tile) : tile - PLAIN;
    this.cells[n * AREA + ((j & MASK) << BITS) + (i & MASK)] = code;
  }

  /** A square of its own for a tile that stops being uniform. */
  #open(at, code) {
    if ((this.used + 1) * AREA > this.cells.length) {
      const grown = new Uint8Array(this.cells.length + 4096 * AREA);
      grown.set(this.cells);
      discard(this.cells);
      this.cells = grown;
    }
    const n = this.used++;
    this.cells.fill(code, n * AREA, (n + 1) * AREA);
    this.index[at] = PLAIN + n;
    return n;
  }

  /** Pack until `until` (performance.now); true once the plain grid is gone. */
  pack(until = Infinity) {
    const { raw, w, h } = this;
    if (raw === null) return true;
    while (this.row < this.rows) {
      const z0 = this.row * SIZE, z1 = Math.min(h, z0 + SIZE);
      for (let c = 0; c < this.columns; c++) {
        const x0 = c * SIZE, x1 = Math.min(w, x0 + SIZE), at = this.row * this.columns + c, code = raw[z0 * w + x0];
        let same = true;
        for (let z = z0; z < z1 && same; z++) for (let k = z * w + x0, end = z * w + x1; k < end; k++) if (raw[k] !== code) { same = false; break; }
        if (same) { this.index[at] = code; continue; }
        const n = this.#open(at, code) * AREA;
        for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) this.cells[n + ((z - z0) << BITS) + x - x0] = raw[z * w + x];
      }
      this.row++;
      if (performance.now() >= until) return false;
    }
    this.raw = null;
    return true;
  }
}

/** Code k of a ground grid, packed or plain. */
export const surfaceCode = (grid, k) => grid instanceof SurfaceTiles ? grid.get(k) : grid[k];
export const setSurfaceCode = (grid, k, code) => { if (grid instanceof SurfaceTiles) grid.set(k, code); else grid[k] = code; };
