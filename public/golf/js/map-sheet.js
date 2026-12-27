// The city map as squares: roam-map.js paints them, this keeps the ones in view.
const SQUARE = 512; // canvas pixels a side
const LEVELS = [.25, .5, 1]; // canvas pixels per map pixel
const SPARE = 10; // squares kept beyond the ones in view, 1 MB each
const SLICE_MS = 2; // of painting ahead in one quiet moment: a whole square takes 5 to 16

/**
 * The whole city map without a canvas of the whole city (that was 65 MB on a phone, 93 MB on a desktop): squares at
 * three levels of detail, each drawn the first time something looks at it.
 */
export class MapSheet {
  /** `scale`: map pixels per metre; `paint(g, sheet, area)` is a generator that draws one part, with `trees`; `relief()` makes the small hill shading. */
  constructor({ course, makeCanvas, scale, paint, trees, relief }) {
    const b = course.bounds;
    this.width = Math.ceil((b.maxX - b.minX) * scale);
    this.height = Math.ceil((b.maxZ - b.minZ) * scale);
    this.course = course;
    this.makeCanvas = makeCanvas;
    this.paint = paint;
    this.trees = trees;
    this.relief = relief?.() ?? null; // while the city loads, not at the first look
    this.squares = new Map(); // oldest use first
    this.next = []; // [level, column, row] to draw in quiet moments
    this.half = null; // the one being drawn in them: { key, canvas, steps }
    this.boxes = new WeakMap(); // outline -> its bounds, so a square skips what lies elsewhere
  }

  _square(level, i, j) {
    const key = level * 4e6 + j * 1000 + i;
    let canvas = this.squares.get(key);
    if (canvas) this.squares.delete(key);
    else {
      const { steps, ...begun } = this.half?.key === key ? this.half : this._begin(level, i, j);
      while (!steps.next().done);
      if (this.half?.key === key) this.half = null;
      ({ canvas } = begun);
    }
    this.squares.set(key, canvas);
    return canvas;
  }

  _begin(level, i, j) {
    const size = SQUARE / level, edge = 1 / level; // one more pixel all round, so neighbours overlap without a seam
    const canvas = this.makeCanvas(SQUARE + 2, SQUARE + 2), g = canvas.getContext('2d');
    g.setTransform(level, 0, 0, level, 1 - i * SQUARE, 1 - j * SQUARE);
    return { key: level * 4e6 + j * 1000 + i, canvas, steps: this.paint(g, this, [i * size - edge, j * size - edge, (i + 1) * size + edge, (j + 1) * size + edge]) };
  }

  /** The level that shows `detail` canvas pixels per map pixel, and its squares over a stretch of the map: [level, i0, i1, j0, j1]. */
  _over(x0, y0, x1, y1, detail) {
    const level = LEVELS.find(l => l >= detail * .8) ?? 1, size = SQUARE / level;
    const range = (from, to, limit) => [Math.max(0, Math.floor(from / size)), Math.min(Math.ceil(limit / size), Math.ceil(to / size))];
    return [level, ...range(x0, x1, this.width), ...range(y0, y1, this.height)];
  }

  /** This stretch (map pixels) will be drawn shortly: its squares are painted first, in the moments left until then. */
  prepare(x0, y0, x1, y1, detail) {
    const [level, i0, i1, j0, j1] = this._over(x0, y0, x1, y1, detail), first = [];
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (!this.squares.has(level * 4e6 + j * 1000 + i)) first.push([level, i, j]);
    if (!first.length) return;
    this.next = first.concat(this.next.filter(n => !first.some(f => f.every((v, k) => v === n[k]))));
    this.soon = true;
    this._ahead();
  }

  /** Draw the map with its north-west corner at (x, y), `k` units a map pixel, under the transform `g` has now. */
  draw(g, x, y, k) {
    const m = g.getTransform(), a = m.a * k, b = m.b * k, c = m.c * k, d = m.d * k, det = a * d - b * c;
    if (!det) return;
    const e = m.a * x + m.c * y + m.e, f = m.b * x + m.d * y + m.f;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; // what the canvas shows, in map pixels
    for (const [px, py] of [[0, 0], [g.canvas.width, 0], [0, g.canvas.height], [g.canvas.width, g.canvas.height]]) {
      const u = (d * (px - e) - c * (py - f)) / det, v = (a * (py - f) - b * (px - e)) / det;
      x0 = Math.min(x0, u); y0 = Math.min(y0, v); x1 = Math.max(x1, u); y1 = Math.max(y1, v);
    }
    const detail = Math.sqrt(Math.abs(det)), [level, i0, i1, j0, j1] = this._over(x0, y0, x1, y1, detail), size = SQUARE / level, edge = 1 / level;
    if (i1 <= i0 || j1 <= j0) return;
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    g.beginPath();
    g.rect(0, 0, this.width, this.height);
    g.clip();
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      g.drawImage(this._square(level, i, j), i * size - edge, j * size - edge, size + 2 * edge, size + 2 * edge);
    }
    g.restore();
    const keep = (i1 - i0) * (j1 - j0) + SPARE;
    for (const [key, canvas] of this.squares) {
      if (this.squares.size <= keep) break;
      this.squares.delete(key);
      canvas.width = canvas.height = 0; // Safari holds a canvas's pixels until it is collected or resized
    }
    // The next squares along, before the view reaches them, so a drive does not stutter at their edge.
    this.next = [];
    this.soon = false;
    const px = (x1 - x0) / 3, py = (y1 - y0) / 3;
    const [, ni0, ni1, nj0, nj1] = this._over(x0 - px, y0 - py, x1 + px, y1 + py, detail);
    for (let j = nj0; j < nj1; j++) for (let i = ni0; i < ni1; i++) {
      if (this.next.length < SPARE && !this.squares.has(level * 4e6 + j * 1000 + i)) this.next.push([level, i, j]);
    }
    this._ahead();
  }

  /** One square, or a part of one, in each quiet moment (Safari has no idle callback: a pause then). */
  _ahead() {
    if (this.waiting || !this.next.length) return;
    this.waiting = true;
    const idle = globalThis.requestIdleCallback ?? (run => setTimeout(run, 120));
    idle((deadline) => {
      this.waiting = false;
      const [square] = this.next, left = deadline?.didTimeout ? SLICE_MS / 2 : deadline?.timeRemaining?.() ?? SLICE_MS, end = performance.now() + Math.min(SLICE_MS, left);
      if (!square) { this.half = null; return; }
      const key = square[0] * 4e6 + square[2] * 1000 + square[1];
      if (this.squares.has(key)) this.next.shift(); // drawn in the meantime, because it was needed at once
      else {
        if (this.half?.key !== key) this.half = this._begin(...square);
        let done;
        do ({ done } = this.half.steps.next()); while (!done && performance.now() < end);
        if (done) { this.next.shift(); this._square(...square); } // takes it over
      }
      this._ahead();
    }, { timeout: this.soon ? 100 : 1500 });
  }
}
