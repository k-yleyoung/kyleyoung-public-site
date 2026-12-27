// Train routes on the surveyed track that rail-district.js draws (course.railway, with the rail bed of
// train-corridor.js). Pure: no DOM, no three.js.
// A route chains polylines end to end, then samples the top of both rails exactly where the drawn ribbons are
// (rail-district.js: stations every 3 m, rails at +-0.718 m, 0.207 m above the bed, 0.093 m on road panels,
// bridges on a straight grade), so wheels sit on the visible rails through curves, crossings and bridges.
import { SURFACE } from './config.js';

export const GAUGE = 1.435;
const RAIL_EDGE = 0.718;
const RAIL_TOP = 0.207;
const PANEL_TOP = 0.093;
const STATION = 3;
const STEP = 0.5;
const JOIN = 0.75;

// The railway as the renderer splits it: polyline points subdivided into stations at most 3 m apart.
function stations(points) {
  const split = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
    if (length < .001) continue;
    const count = Math.ceil(length / STATION);
    for (let n = 1; n <= count; n++) split.push([ax + dx * n / count, az + dz * n / count]);
  }
  let along = 0;
  return split.map(([x, z], i) => {
    const a = split[Math.max(0, i - 1)], b = split[Math.min(i + 1, split.length - 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz) || 1;
    along += Math.hypot(x - a[0], z - a[1]);
    return { x, z, along, nx: -dz / length, nz: dx / length };
  });
}

const lineLength = (pts) => pts.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - pts[i][0], z - pts[i][1]), 0);

/** The railway polylines with their ends, as drawn. */
export function railLines(course) {
  return (course?.railway ?? []).filter(l => Array.isArray(l?.pts) && l.pts.length >= 2).map((line, index) => ({
    index, id: line.id ?? null, operator: line.operator ?? '', bridge: !!line.bridge, pts: line.pts,
    length: lineLength(line.pts),
  }));
}

/**
 * Follow the straightest way through the network from the line end nearest `from`: at each end, continue onto the
 * line that starts (or ends) there and keeps closest to the current direction, never turning more than maxTurn.
 * @returns {Array<{line:object, reverse:boolean}>}
 */
export function chainLines(lines, from, { maxTurn = 0.5, reach = 6 } = {}) {
  let best = null;
  for (const line of lines) {
    for (const reverse of [false, true]) {
      const [x, z] = reverse ? line.pts.at(-1) : line.pts[0];
      const d = Math.hypot(x - from[0], z - from[1]);
      if (d <= reach && (!best || d < best.d)) best = { d, line, reverse };
    }
  }
  if (!best) return [];
  const chain = [{ line: best.line, reverse: best.reverse }];
  const used = new Set([best.line]);
  for (;;) {
    const { line, reverse } = chain.at(-1);
    const pts = reverse ? [...line.pts].reverse() : line.pts;
    const [ex, ez] = pts.at(-1), [px, pz] = pts.at(-2);
    const heading = Math.atan2(ex - px, ez - pz);
    let next = null;
    for (const other of lines) {
      if (used.has(other)) continue;
      for (const rev of [false, true]) {
        const o = rev ? [...other.pts].reverse() : other.pts;
        if (Math.hypot(o[0][0] - ex, o[0][1] - ez) > JOIN) continue;
        const turn = Math.abs(Math.atan2(Math.sin(Math.atan2(o[1][0] - o[0][0], o[1][1] - o[0][1]) - heading),
          Math.cos(Math.atan2(o[1][0] - o[0][0], o[1][1] - o[0][1]) - heading)));
        if (turn <= maxTurn && (!next || turn < next.turn)) next = { line: other, reverse: rev, turn };
      }
    }
    if (!next) break;
    used.add(next.line);
    chain.push({ line: next.line, reverse: next.reverse });
  }
  return chain;
}

/**
 * A route along chained lines, sampled every 0.5 m. Positions follow the polylines; heights are the drawn rail tops,
 * eased over 2 m so a car rolls over a crossing panel instead of stepping. Outside 0..length it runs straight on.
 */
export class RailPath {
  constructor(world, chain, { name = 'route', bed: beds = null } = {}) {
    this.name = name;
    this.chain = chain;
    const xs = [], zs = [], left = [], right = [], from = [];
    const terrain = (x, z) => world.terrainHeightAt?.(x, z) ?? world.heightAt(x, z);
    for (const { line, reverse } of chain) {
      const st = stations(line.pts);
      const first = line.pts[0], last = line.pts.at(-1);
      const base = terrain(...first), slope = (terrain(...last) - base) / (line.length || 1);
      // The rail bed rail-district.js draws on (train-corridor.js), else the ground as surveyed.
      const height = beds?.get(line.pts) ?? (line.bridge ? (x, z, s) => base + s.along * slope : (x, z) => terrain(x, z));
      // Per drawn segment: the rail tops at both ends (+normal side and -normal side).
      const seg = [];
      for (let i = 1; i < st.length; i++) {
        const a = st[i - 1], b = st[i];
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
        const onRoad = world.surfaceAt?.(mx, mz) === SURFACE.ROAD && !world.bridgeAt?.(mx, mz);
        const top = onRoad ? PANEL_TOP : RAIL_TOP;
        const rail = (s, w) => height(s.x + s.nx * w, s.z + s.nz * w, s) + top;
        seg.push({ a, b, pa: rail(a, RAIL_EDGE), pb: rail(b, RAIL_EDGE), ma: rail(a, -RAIL_EDGE), mb: rail(b, -RAIL_EDGE) });
      }
      if (reverse) seg.reverse();
      for (const g of seg) {
        const [a, b] = reverse ? [g.b, g.a] : [g.a, g.b];
        // The station normal points right of the line's own direction (x east, z south), so travelling the line
        // forward the left rail is the -normal one; reversed, it is the +normal one.
        const [l0, l1, r0, r1] = reverse ? [g.pb, g.pa, g.mb, g.ma] : [g.ma, g.mb, g.pa, g.pb];
        if (!xs.length || Math.hypot(xs.at(-1) - a.x, zs.at(-1) - a.z) > 1e-6) {
          xs.push(a.x); zs.push(a.z); left.push(l0); right.push(r0); from.push(line);
        } else {
          // A joint between drawn segments: keep the mean of both ends.
          left[left.length - 1] = (left.at(-1) + l0) / 2;
          right[right.length - 1] = (right.at(-1) + r0) / 2;
        }
        xs.push(b.x); zs.push(b.z); left.push(l1); right.push(r1); from.push(line);
      }
    }
    // Cumulative distance of the vertices, then uniform samples.
    const cum = [0];
    for (let i = 1; i < xs.length; i++) cum.push(cum[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]));
    this.length = cum.at(-1) ?? 0;
    const n = Math.max(2, Math.floor(this.length / STEP) + 2);
    this.step = this.length / (n - 1);
    this.x = new Float64Array(n);
    this.z = new Float64Array(n);
    this.y = new Float32Array(n);
    this.roll = new Float32Array(n);
    this.curv = new Float32Array(n);
    this.bridge = new Uint8Array(n);
    const yl = new Float32Array(n), yr = new Float32Array(n);
    let j = 0;
    for (let i = 0; i < n; i++) {
      const s = Math.min(this.length, i * this.step);
      while (j < cum.length - 2 && cum[j + 1] < s) j++;
      const span = cum[j + 1] - cum[j] || 1, t = Math.min(1, Math.max(0, (s - cum[j]) / span));
      this.x[i] = xs[j] + (xs[j + 1] - xs[j]) * t;
      this.z[i] = zs[j] + (zs[j + 1] - zs[j]) * t;
      yl[i] = left[j] + (left[j + 1] - left[j]) * t;
      yr[i] = right[j] + (right[j + 1] - right[j]) * t;
      this.bridge[i] = from[j + 1]?.bridge ? 1 : 0;
    }
    // Ease the rail tops (2 m box filter, twice) to take the step out of the crossing panels.
    const ease = (src, radius = 1) => {
      let out = src;
      for (let pass = 0; pass < 2; pass++) {
        const next = new Float32Array(n), w = Math.max(1, Math.round(radius / this.step));
        let sum = 0, count = 0;
        for (let i = -w; i < n + w; i++) {
          if (i + w < n) { sum += out[i + w]; count++; }
          if (i - w - 1 >= 0) { sum -= out[i - w - 1]; count--; }
          if (i >= 0 && i < n) next[i] = sum / count;
        }
        out = next;
      }
      return out;
    };
    const L = ease(yl), R = ease(yr);
    // The drawn rails follow the 2 m terrain grid, including culvert dips and ditch banks a real roadbed fills.
    // A 40 m running median says where the bed is; the wheels keep to the drawn rails within 0.2 m of it and
    // ride the bed line beyond 0.5 m (listed in local/gameplay-dec12/train/NOTES.md).
    const centre = new Float32Array(n);
    for (let i = 0; i < n; i++) centre[i] = (L[i] + R[i]) / 2;
    const stride = Math.max(1, Math.round(2 / this.step)), half = 10;
    const coarse = [];
    for (let i = 0; i < n; i += stride) coarse.push(centre[i]);
    const bed = coarse.map((_, c) => {
      const window = coarse.slice(Math.max(0, c - half), Math.min(coarse.length, c + half + 1)).sort((a, b) => a - b);
      return window[window.length >> 1];
    });
    // A roadbed climbs at most 2%: carry the bed across hollows and through humps both ways, then round it off.
    const rise = 0.02 * stride * this.step;
    for (let c = 1; c < bed.length; c++) bed[c] = Math.min(bed[c - 1] + rise, Math.max(bed[c - 1] - rise, bed[c]));
    const down = [...bed];
    for (let c = bed.length - 2; c >= 0; c--) down[c] = Math.min(down[c + 1] + rise, Math.max(down[c + 1] - rise, down[c]));
    for (let c = 0; c < bed.length; c++) bed[c] = (bed[c] + down[c]) / 2;
    for (let pass = 0; pass < 3; pass++) {
      const prev = [...bed];
      for (let c = 1; c < bed.length - 1; c++) bed[c] = (prev[c - 1] + 2 * prev[c] + prev[c + 1]) / 4;
    }
    const fit = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const f = i / stride, c = Math.min(bed.length - 2, Math.floor(f)), t = Math.min(1, f - c);
      const m = bed.length > 1 ? bed[c] + (bed[c + 1] - bed[c]) * t : bed[0];
      const d = centre[i] - m, w = Math.min(1, Math.max(0, (0.5 - Math.abs(d)) / 0.3));
      fit[i] = m + d * w;
    }
    const level = ease(fit, 3);
    for (let i = 0; i < n; i++) {
      this.y[i] = level[i];
      // Cross-level of the drawn rails, damped: the bed on a side slope tilts both rails with the ground.
      this.roll[i] = Math.max(-.05, Math.min(.05, .35 * Math.atan2(L[i] - R[i], GAUGE + .07)));
    }
    this.curv = this._curvature(12);
    // Curvature for speed: over 40 m, so a wiggle in the survey does not read as a sharp curve.
    this.curvLong = this._curvature(40);
    this._buildIndex();
  }

  // 1/m, + turning right, from the change of heading over `reach` metres either side.
  _curvature(reach) {
    const n = this.x.length, out = new Float32Array(n);
    const k = Math.max(1, Math.round(reach / this.step));
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - k), b = Math.min(n - 1, i + k), c = i;
      const d = (b - a) * this.step;
      if (c === a || c === b || d < 1) continue;
      const h1 = Math.atan2(this.x[c] - this.x[a], this.z[a] - this.z[c]);
      const h2 = Math.atan2(this.x[b] - this.x[c], this.z[c] - this.z[b]);
      out[i] = Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1)) / (d / 2);
    }
    return out;
  }

  /** The route's two ends, [x, z]. */
  get ends() { return [[this.x[0], this.z[0]], [this.x.at(-1), this.z.at(-1)]]; }

  /**
   * Sample s metres along the route into out: x, y (rail top), z, heading (0 north, + east, of increasing s),
   * roll (rad, + left rail higher), curv (1/m), inside (on drawn track).
   */
  at(s, out = {}) {
    const n = this.x.length, step = this.step;
    const f = s / step;
    let i = Math.floor(f);
    if (i < 0) i = 0; else if (i > n - 2) i = n - 2;
    const t = f - i;
    const x0 = this.x[i], x1 = this.x[i + 1], z0 = this.z[i], z1 = this.z[i + 1];
    out.x = x0 + (x1 - x0) * t;
    out.z = z0 + (z1 - z0) * t;
    const clampT = t < 0 ? 0 : t > 1 ? 1 : t;
    out.y = this.y[i] + (this.y[i + 1] - this.y[i]) * clampT;
    out.roll = this.roll[i] + (this.roll[i + 1] - this.roll[i]) * clampT;
    out.curv = this.curv[i] + (this.curv[i + 1] - this.curv[i]) * clampT;
    out.heading = Math.atan2(x1 - x0, -(z1 - z0));
    out.inside = s >= 0 && s <= this.length;
    return out;
  }

  /** The curvature alone, as `at` gives it. */
  curvAt(s) {
    const n = this.x.length, f = s / this.step;
    let i = Math.floor(f);
    if (i < 0) i = 0; else if (i > n - 2) i = n - 2;
    const t = f - i;
    return this.curv[i] + (this.curv[i + 1] - this.curv[i]) * (t < 0 ? 0 : t > 1 ? 1 : t);
  }

  _buildIndex() {
    const CELL = 24;
    this._cell = CELL;
    this._grid = new Map();
    const n = this.x.length;
    const every = Math.max(1, Math.round(4 / this.step));
    for (let i = 0; i < n; i += every) {
      const key = Math.floor(this.x[i] / CELL) * 100003 + Math.floor(this.z[i] / CELL);
      let list = this._grid.get(key);
      if (!list) this._grid.set(key, list = []);
      list.push(i);
    }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i++) {
      x0 = Math.min(x0, this.x[i]); x1 = Math.max(x1, this.x[i]); z0 = Math.min(z0, this.z[i]); z1 = Math.max(z1, this.z[i]);
    }
    this.bounds = { x0, x1, z0, z1 };
  }

  /**
   * The closest point of the route to (x, z) within `range` metres: {s, d, side} (side + left of increasing s),
   * or null. Uses a 24 m bucket grid, then refines on the segment.
   */
  nearest(x, z, range = 30) {
    const { x0, x1, z0, z1 } = this.bounds;
    if (x < x0 - range || x > x1 + range || z < z0 - range || z > z1 + range) return null;
    const C = this._cell, r = Math.ceil(range / C) + 1;
    const ci = Math.floor(x / C), cj = Math.floor(z / C);
    let best = -1, bestD = Infinity;
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
      const list = this._grid.get(i * 100003 + j);
      if (!list) continue;
      for (const k of list) {
        const d = (this.x[k] - x) ** 2 + (this.z[k] - z) ** 2;
        if (d < bestD) { bestD = d; best = k; }
      }
    }
    if (best < 0) return null;
    const n = this.x.length, every = Math.max(1, Math.round(4 / this.step)) + 1;
    let s = best * this.step, d = Math.sqrt(bestD), side = 0;
    for (let k = Math.max(0, best - every); k < Math.min(n - 1, best + every); k++) {
      const ax = this.x[k], az = this.z[k], dx = this.x[k + 1] - ax, dz = this.z[k + 1] - az;
      const len2 = dx * dx + dz * dz || 1e-9;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / len2));
      const ex = x - ax - dx * t, ez = z - az - dz * t, e = Math.hypot(ex, ez);
      if (e < d) { d = e; s = (k + t) * this.step; side = dx * ez - dz * ex; }
    }
    if (d > range) return null;
    return { s, d, side: side >= 0 ? -1 : 1 };
  }
}

/** Intersections of the route with roads at grade. Road decks over the track and track bridges are left out. */
export function gradeCrossings(world, path) {
  const roads = world.course?.roads ?? [];
  const found = [];
  const n = path.x.length, every = Math.max(1, Math.round(3 / path.step));
  // The box of each stretch of 40 steps: nearly every street lies far from nearly all of the line.
  const run = 40 * every, boxes = [];
  for (let from = 0; from + every < n; from += run) {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = from; i <= Math.min(n - 1, from + run); i += every) {
      box[0] = Math.min(box[0], path.x[i]); box[1] = Math.min(box[1], path.z[i]);
      box[2] = Math.max(box[2], path.x[i]); box[3] = Math.max(box[3], path.z[i]);
    }
    boxes.push(box);
  }
  for (const road of roads) {
    const pts = road.pts ?? [];
    for (let j = 1; j < pts.length; j++) {
      const [cx, cz] = pts[j - 1], [dx, dz] = pts[j];
      const rx0 = Math.min(cx, dx) - 1, rx1 = Math.max(cx, dx) + 1, rz0 = Math.min(cz, dz) - 1, rz1 = Math.max(cz, dz) + 1;
      if (rx1 < path.bounds.x0 || rx0 > path.bounds.x1 || rz1 < path.bounds.z0 || rz0 > path.bounds.z1) continue;
      for (let i = 0; i + every < n; i += every) {
        if (i % run === 0) {
          const box = boxes[i / run];
          if (box[2] < rx0 || box[0] > rx1 || box[3] < rz0 || box[1] > rz1) { i += run - every; continue; }
        }
        const ax = path.x[i], az = path.z[i], bx = path.x[i + every], bz = path.z[i + every];
        if (Math.max(ax, bx) < rx0 || Math.min(ax, bx) > rx1 || Math.max(az, bz) < rz0 || Math.min(az, bz) > rz1) continue;
        const ex = bx - ax, ez = bz - az, fx = dx - cx, fz = dz - cz;
        const den = ex * fz - ez * fx;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((cx - ax) * fz - (cz - az) * fx) / den, u = ((cx - ax) * ez - (cz - az) * ex) / den;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const x = ax + ex * t, z = az + ez * t, s = (i + every * t) * path.step;
        const k = Math.min(n - 1, Math.round(s / path.step));
        if (path.bridge[k]) continue;
        const deck = world.bridgeAt?.(x, z);
        if (deck && deck.bridge?.road === road.id) continue;
        const angle = Math.abs(Math.atan2(ex * fz - ez * fx, ex * fx + ez * fz));
        const dup = found.find(c => Math.hypot(c.x - x, c.z - z) < 4 && (c.name === (road.name ?? '') || c.roadId === road.id));
        if (dup) continue;
        found.push({ s, x, z, roadId: road.id, name: road.name ?? '', kind: road.kind ?? '', width: road.width ?? 7,
          lanes: road.lanes ?? 2, oneway: !!road.oneway, roadHeading: Math.atan2(fx, -fz), skew: Math.min(angle, Math.PI - angle) });
      }
    }
  }
  return found.sort((a, b) => a.s - b.s);
}
