// The surveyed pavements, drives, walks and verges as outlines a point is looked up in, thousands of times while the
// streets are parked. All corners lie in one row of numbers: as lists of [x, z] pairs they took 19 MB on every phone.
const CELL = 24;  // metres, of the grid that finds the outlines near a point
const BAND = 6;   // metres in z: a long outline is asked only for the edges that reach the point's band
const LONG = 16;  // edges; a shorter ring is walked in full

const column = (x) => (Math.floor(x / CELL) + 32768) * 65536;
const row = (z) => Math.floor(z / CELL) + 32768;

export class StreetSurfaces {
  /** @param {{poly: number[][], holes?: number[][][], surface: number}[]} outlines the first that holds a point counts */
  constructor(outlines) {
    this.count = outlines.length;
    let corners = 0, rings = 0;
    for (const { poly, holes } of outlines) {
      corners += poly.length;
      rings++;
      for (const ring of holes ?? []) { corners += ring.length; rings++; }
    }
    const at = this.at = new Float64Array(2 * corners);
    this.codes = new Uint8Array(outlines.length);
    this.firstRing = new Uint32Array(outlines.length + 1);
    this.firstCorner = new Uint32Array(rings + 1);
    this.box = new Float64Array(4 * outlines.length); // x0, z0, x1, z1
    this.bands = new Array(rings).fill(null);
    const cells = new Map();
    let corner = 0, ring = 0;
    const add = (points) => {
      for (const [x, z] of points) { at[2 * corner] = x; at[2 * corner + 1] = z; corner++; }
      this.firstCorner[++ring] = corner;
      if (points.length > LONG) this.bands[ring - 1] = bandsOf(points);
    };
    outlines.forEach(({ poly, holes, surface }, n) => {
      this.codes[n] = surface;
      this.firstRing[n] = ring;
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      for (const [x, z] of poly) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (z < top) top = z;
        if (z > bottom) bottom = z;
      }
      this.box.set([left, top, right, bottom], 4 * n);
      add(poly);
      for (const hole of holes ?? []) add(hole);
      for (let i = column(left); i <= column(right); i += 65536) for (let j = row(top); j <= row(bottom); j++) {
        const list = cells.get(i + j);
        if (list) list.push(n); else cells.set(i + j, [n]);
      }
    });
    this.firstRing[outlines.length] = ring;
    this.cells = cells;
  }

  /** The surface code of the first outline around the point, or -1. */
  codeAt(x, z) {
    const near = this.cells.get(column(x) + row(z));
    if (near === undefined) return -1;
    const { box } = this;
    for (let k = 0; k < near.length; k++) {
      const n = near[k], b = 4 * n;
      if (x < box[b] || z < box[b + 1] || x > box[b + 2] || z > box[b + 3]) continue;
      let ring = this.firstRing[n];
      const end = this.firstRing[n + 1];
      if (!this.inRing(ring, x, z)) continue;
      while (++ring < end && !this.inRing(ring, x, z));
      if (ring === end) return this.codes[n];
    }
    return -1;
  }

  /** world.js pointInPolygon on one ring. */
  inRing(ring, x, z) {
    const { at } = this, from = this.firstCorner[ring], to = this.firstCorner[ring + 1], bands = this.bands[ring];
    let inside = false;
    if (bands === null) {
      for (let i = from, j = to - 1; i < to; j = i++) if (crosses(at, i, j, x, z)) inside = !inside;
      return inside;
    }
    const band = Math.floor(z / BAND) - bands.first;
    if (band < 0 || band >= bands.start.length - 1) return false; // above or below all of it
    for (let k = bands.start[band]; k < bands.start[band + 1]; k++) {
      const i = from + bands.edges[k];
      if (crosses(at, i, i === from ? to - 1 : i - 1, x, z)) inside = !inside;
    }
    return inside;
  }
}

function crosses(at, i, j, x, z) {
  const zi = at[2 * i + 1], zj = at[2 * j + 1];
  if ((zi > z) === (zj > z)) return false;
  const xi = at[2 * i];
  return x < ((at[2 * j] - xi) * (z - zi)) / (zj - zi) + xi;
}

/** Which edges (by their second corner) reach each band of z. */
function bandsOf(points) {
  let low = Infinity, high = -Infinity;
  for (const [, z] of points) { if (z < low) low = z; if (z > high) high = z; }
  const first = Math.floor(low / BAND), count = Math.floor(high / BAND) - first + 1;
  const start = new Uint32Array(count + 1), reach = (i) => {
    const a = points[i][1], b = points[i ? i - 1 : points.length - 1][1];
    return [Math.floor(Math.min(a, b) / BAND) - first, Math.floor(Math.max(a, b) / BAND) - first];
  };
  for (let i = 0; i < points.length; i++) { const [a, b] = reach(i); for (let k = a; k <= b; k++) start[k + 1]++; }
  for (let k = 0; k < count; k++) start[k + 1] += start[k];
  const edges = new Uint16Array(start[count]), next = start.slice();
  for (let i = 0; i < points.length; i++) { const [a, b] = reach(i); for (let k = a; k <= b; k++) edges[next[k]++] = i; }
  return { first, start, edges };
}
