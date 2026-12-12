// Walks through commercial lots are absent from the road graph. These paths
// stay on the shop side of bollards, fuel islands and parking aisles. Passing
// them through buildWalkways keeps the same entrance, water and zone checks.
import { VEHICLES } from './vehicle.js';
import { FILE_REACH, PAIR_LANE, PAIR_REACH, pairFormation, pairSqueezed } from './civilian-pairs.js';

const fronts = new Map([
  [
    389998617,
    [
      // Supercenter. Keep the pinch points at the two entrances clear.
      [
        [-39.8, 3558],
        [-38.1, 3566],
        [-37.8, 3579],
        [-40, 3586],
        [-40, 3619],
        [-37.7, 3625],
        [-37.7, 3637],
        [-40.4, 3644],
      ],
      [
        [-38.9, 3645],
        [-39.2, 3664],
        [-42, 3677],
      ],
    ],
  ],
  [
    519184126,
    [
      [
        [101.8, 2226.9],
        [116.2, 2226.9],
        [117.46, 2225.1],
        [117.46, 2210.8],
        [121.4, 2205],
        [124.5, 2198],
      ],
    ],
  ],
  [
    104748739,
    [
      [
        [239.6, 2319.3],
        [239.6, 2294.5],
        [238.1, 2291.6],
        [238.1, 2264],
      ],
    ],
  ],
  [
    133910660,
    [
      [
        [138.8, 2256],
        [138.8, 2303],
        [135.8, 2306.15],
        [125.6, 2306.15],
        [120, 2311.1],
        [103, 2311.1],
      ],
    ],
  ],
  [
    429843175,
    [
      [
        [136.8, 2102],
        [136.8, 2136],
      ],
    ],
  ],
  [
    382,
    [
      [
        [123.6, 201.6],
        [126.6, 207.3],
        [130.1, 207.85],
      ],
      [
        [139.7, 196.9],
        [147.5, 192.82],
      ],
    ],
  ],
]);

export function commercialWalks(course) {
  if (!course?.buildings?.length) return [];
  const paths = [];
  for (const b of course.buildings) {
    const site = fronts.get(b.id);
    if (!site) continue;
    const [x, z] = site[0][0];
    if (b.poly?.some(([a, c]) => Math.hypot(a - x, c - z) < 29)) paths.push(...site);
  }
  return paths;
}

// Parked cars are intentionally omitted from the moving threat list. Index
// their actual, oriented footprints once per half-second. Moving drivers are
// handled by the normal approach and yield simulation.
const key = (x, z) => (Math.floor(x / 12) + 32768) * 65536 + Math.floor(z / 12);
export class SidewalkObstacles {
  constructor() {
    this.next = 0;
    this.cells = new Map();
  }
  update(parked, time) {
    if (!parked?.size) {
      this.cells.clear();
      this.next = 0;
      return;
    }
    if (time < this.next && parked === this.parked) return;
    this.parked = parked;
    this.next = time + 0.5;
    const cells = this.cells;
    cells.clear();
    for (const car of parked.values()) {
      if (car.driver != null || car.kind === 'heli' || Math.abs(car.speed) > 0.3) continue;
      const shape = VEHICLES[car.kind];
      const w = (car.width ?? shape?.width ?? 1.9) * 0.5 + 0.34;
      const l = (car.length ?? shape?.length ?? 4.6) * 0.5 + 0.34;
      const r = Math.hypot(w, l);
      const item = { x: car.x, z: car.z, c: Math.cos(car.heading), s: Math.sin(car.heading), l, w };
      for (let i = Math.floor((car.x - r) / 12); i <= Math.floor((car.x + r) / 12); i++)
        for (let j = Math.floor((car.z - r) / 12); j <= Math.floor((car.z + r) / 12); j++) {
          const id = (i + 32768) * 65536 + j;
          if (!cells.has(id)) cells.set(id, []);
          cells.get(id).push(item);
        }
    }
  }
  overlaps(x, z) {
    const list = this.cells.get(key(x, z));
    if (!list) return false;
    for (const q of list) {
      const dx = x - q.x,
        dz = z - q.z;
      if (Math.abs(dx * q.s - dz * q.c) < q.l && Math.abs(dx * q.c + dz * q.s) < q.w) return true;
    }
    return false;
  }
}

// A station can be selected without scanning the whole graph, including on
// long, unsplit sidewalk segments. Each segment is sampled only once per pass.
export function nearbyStations(peds, focus, size) {
  const { x, z, heading } = focus,
    r = 55;
  const seen = new Set(),
    choices = [];
  const fx = Math.sin(heading ?? 0),
    fz = -Math.cos(heading ?? 0);
  for (let i = Math.floor((x - r) / size); i <= Math.floor((x + r) / size); i++)
    for (let j = Math.floor((z - r) / size); j <= Math.floor((z + r) / size); j++) {
      const list = peds._grid.get((i + 32768) * 65536 + j + 32768);
      if (!list) continue;
      for (const packed of list) {
        if (seen.has(packed)) continue;
        seen.add(packed);
        const wi = Math.floor(packed / 65536),
          seg = packed % 65536,
          w = peds._ww[wi];
        if (w.crossing || w.len < 6) continue;
        const mid = peds._project(wi, seg, x, z);
        const start = Math.max(1, w.cum[seg], mid.s - r);
        const end = Math.min(w.len - 1, w.cum[seg + 1], mid.s + r);
        if (end <= start) continue;
        const n = Math.ceil((end - start) / 6.5);
        for (let k = 0; k < n; k++) {
          const s = start + ((end - start) * (k + 0.18 + 0.64 * peds.rng())) / n;
          const p = peds._at(w, s, 0);
          const dx = p.x - x,
            dz = p.z - z,
            d = Math.hypot(dx, dz);
          if (d > r || d < 6) continue;
          const front = (dx * fx + dz * fz) / d;
          const weight = ((w.shop ? 1.8 : 1) * (front > 0.75 ? 1.85 : 1)) / (1 + d / 18);
          choices.push({ wi, s, rank: peds.rng() * weight });
        }
      }
    }
  choices.sort((a, b) => b.rank - a.rank);
  return choices;
}

// People steer in the sidewalk's frame, which stays stable while their
// shoulders turn. Compare passing lines only when a neighbour is in range.
// All scratch space belongs to one crowd, reused sequentially by its walkers.
const LANES = [0, .53, -.53, .93, -.93, 0];
export class SidewalkFlow {
  scores = new Float64Array(LANES.length);

  plan(crowd, p, w, h, keepRight) {
    const path = crowd._at(w, p._s, 0);
    const rx = path.nx * p._dir, rz = path.nz * p._dir;
    const offset = (p.x - path.x) * rx + (p.z - path.z) * rz;
    let lane = keepRight, pace = p._pace;
    this.range = 0;
    this.close = false;
    this.limit = Infinity;
    if (p._friend) {
      const q = crowd.peds.find(o => o.id === p._friend);
      const reach = p._file > 0 || q?._file > 0 ? FILE_REACH : PAIR_REACH;
      if (q && q._friend === p.id && q.state === 'walk' && p._dir === q._dir && p._w === q._w &&
          (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < reach ** 2) {
        // Side by side, closing up gradually as the slower companion turns
        // around; single file past oncoming people or a pinch, then rejoin.
        const gap = (q.x - p.x) * rz - (q.z - p.z) * rx;
        const partner = (q.x - path.x) * rx + (q.z - path.z) * rz;
        const side = p.id < q.id ? PAIR_LANE : -PAIR_LANE;
        const squeezed = pairSqueezed(crowd, p, q, w, rx, rz, side);
        const f = pairFormation(p, q, gap, partner, squeezed, h, keepRight);
        lane = f.lane;
        pace = f.pace;
      } else { p._friend = 0; p._file = 0; }
    }
    this.scores.fill(0);
    this.base = lane;
    for (const q of crowd.peds) {
      if (q === p || q.state === 'down' || q.state === 'gone') continue;
      this.neighbour(p, q, rx, rz, offset, false);
    }
    for (const q of crowd._ctx.players) {
      if (q?.onFoot) this.neighbour(p, q, rx, rz, offset, true);
    }
    if (this.range) {
      let cost = Infinity;
      const at = crowd._at(w, p._s + p._dir * Math.min(2.3, this.range), 0);
      for (let i = 0; i < LANES.length; i++) {
        const target = i ? LANES[i] : this.base;
        // Prefer a route already committed to over repeatedly switching sides.
        const score = this.scores[i] + .51 * Math.abs(target - this.base)
          + .31 * Math.abs(target - p._latT * p._dir) + .11 * Math.abs(target - offset);
        if (score >= cost) continue;
        const x = at.x + at.nx * p._dir * target, z = at.z + at.nz * p._dir * target;
        if (crowd._blocked(x, z) || crowd._onStreet(x, z)) continue;
        lane = target;
        cost = score;
      }
      // A narrow sidewalk can be occupied on both sides. Wait behind the
      // closest person rather than walking through them, or into the road.
      if (cost > 2 || Math.abs(lane - offset) < .25) pace = Math.min(pace, this.limit);
    }
    p._latT = lane * p._dir;
    const desired = Math.max(.48, Math.min(pace, this.limit + .62));
    p._cruise = Math.min(desired, (p._cruise ?? p._pace) + h * 1.8);
    return p._cruise;
  }

  neighbour(p, q, rx, rz, offset, visitor) {
    const dx = q.x - p.x, dz = q.z - p.z;
    const d2 = dx * dx + dz * dz;
    if (!(d2 < 25) || Math.abs(q.y - p.y) > 1.5) return;
    if (d2 < 1.45) this.close = true;
    const gap = dx * rz - dz * rx;
    const side = dx * rx + dz * rz;
    const lateral = side + offset;
    if (gap < -.58 || Math.abs(lateral) > 1.72) return;
    const companion = !visitor && q.id === p._friend;
    const velocity = !visitor && q.state === 'walk' ? q.speed * (rz * Math.sin(q.heading) + rx * Math.cos(q.heading)) : 0;
    const following = velocity > .7 && gap > .5;
    // A similar-speed walker in front should not make us change lanes.
    const reach = following ? Math.max(1.3, (p._pace - velocity) * 2 + 1) : Math.min(4.8, 2 + .86 * (p._pace - velocity));
    if (!companion && gap > reach) return;
    const clearance = visitor ? 1.08 : .92;
    if (gap > 0 && Math.abs(side) < .65) {
      const limit = Math.max(0, velocity) + Math.max(0, gap - .71) * 1.16;
      this.limit = Math.min(this.limit, limit);
    }
    // Single file: keep the spacing behind a partner, but don't step around them.
    if (companion && (p._file > 0 || Math.abs(side) > .71)) return;
    this.range = Math.max(this.range, Math.max(.54, gap));
    const weight = 1 / Math.max(1, gap);
    for (let i = 0; i < LANES.length; i++) {
      const target = i ? LANES[i] : this.base;
      const shortfall = clearance - Math.abs(target - lateral);
      if (shortfall > 0) this.scores[i] += weight * (companion ? 10 : 16) * shortfall * shortfall;
      if (velocity < -.5 && target < 0) this.scores[i] += .5;
    }
  }

  // Resolve the last fraction of a step tangentially, e.g. when someone
  // rounds a corner into a queue. Never relocate the player or other walker.
  clearStep(crowd, p, dx, dz) {
    this.dx = dx;
    this.dz = dz;
    for (const q of crowd.peds) {
      if (q !== p && q.state !== 'down' && q.state !== 'gone') this.slide(p, q, .72);
    }
    for (const q of crowd._ctx.players) if (q?.onFoot) this.slide(p, q, .81);
  }

  slide(p, q, clearance) {
    const x = q.x - p.x, z = q.z - p.z;
    const d2 = x * x + z * z;
    if (!(d2 > 0 && d2 < 1.45) || Math.abs(q.y - p.y) > 1.5) return;
    const d = Math.sqrt(d2);
    const inward = (x * this.dx + z * this.dz) / d;
    const trim = inward - Math.max(0, d - clearance);
    if (trim > 0) {
      this.dx -= x * trim / d;
      this.dz -= z * trim / d;
    }
  }
}
