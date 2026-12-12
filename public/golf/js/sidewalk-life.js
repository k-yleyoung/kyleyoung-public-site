// Walks through commercial lots are absent from the road graph. These paths
// stay on the shop side of bollards, fuel islands and parking aisles. Passing
// them through buildWalkways keeps the same entrance, water and zone checks.
import { VEHICLES } from './vehicle.js';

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
