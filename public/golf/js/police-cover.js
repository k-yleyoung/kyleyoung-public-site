// Where a suspect can shake ground units: the town's alleys and parking lots. Pure (no DOM, no
// three.js, no clock).
//
// A patrol car on the street loses sight of a car that turns into an alley behind a row of shops,
// or one that pulls in among the parked cars of a lot, much sooner than of one on the open road.
// Alleys are the map's narrow service roads (OpenStreetMap service ways about 4.5 m wide; wider
// service ways are lot aisles and drives); lots are the painted parking bays and the parking
// regions of the map. Away from a street's mouth, sight from ground units is cut to COVER.alley or
// COVER.lot metres. The helicopter is not fooled: there is no roof over an alley.
import { hypot } from './object-shape.js';

export const COVER = Object.freeze({
  alley: 30, // m ground units can see a suspect in an alley
  lot: 40, // m in a parking lot
  alleyWidth: 5, // m: service ways this narrow are alleys, wider ones lot aisles and drives
  mouth: 7, // m from a street's edge where an alley or lot is still in plain view
  pad: 3, // m round the painted bays of a lot
  join: 14, // m: bay lines this close belong to one lot
  cell: 40,
});

const finite = (v) => typeof v === 'number' && Number.isFinite(v);

function segDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
  return hypot(x - ax - dx * t, z - az - dz * t);
}

/** Bounding boxes of painted parking bays, one per lot (lines closer than COVER.join join up). */
export function lotBoxes(markings, pad = COVER.pad) {
  const lines = [];
  for (const g of markings ?? []) for (const l of g?.lines ?? []) if (Array.isArray(l) && l.length >= 4 && l.slice(0, 4).every(finite)) lines.push(l);
  const parent = lines.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const J = COVER.join;
  const box = lines.map((l) => [Math.min(l[0], l[2]) - J, Math.min(l[1], l[3]) - J, Math.max(l[0], l[2]) + J, Math.max(l[1], l[3]) + J]);
  const near = (a, b) => segDist(a[0], a[1], b[0], b[1], b[2], b[3]) < J || segDist(a[2], a[3], b[0], b[1], b[2], b[3]) < J
    || segDist(b[0], b[1], a[0], a[1], a[2], a[3]) < J || segDist(b[2], b[3], a[0], a[1], a[2], a[3]) < J;
  for (let i = 0; i < lines.length; i++) {
    const bi = box[i];
    for (let j = i + 1; j < lines.length; j++) {
      const bj = box[j];
      if (bj[0] > bi[2] || bj[2] < bi[0] || bj[1] > bi[3] || bj[3] < bi[1]) continue;
      if (find(i) !== find(j) && near(lines[i], lines[j])) parent[find(i)] = find(j);
    }
  }
  const boxes = new Map();
  lines.forEach((l, i) => {
    const k = find(i);
    const b = boxes.get(k) ?? [Infinity, Infinity, -Infinity, -Infinity];
    b[0] = Math.min(b[0], l[0], l[2]); b[1] = Math.min(b[1], l[1], l[3]);
    b[2] = Math.max(b[2], l[0], l[2]); b[3] = Math.max(b[3], l[1], l[3]);
    boxes.set(k, b);
  });
  return [...boxes.values()].map((b) => [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad]);
}

export class Cover {
  /** @param {{roads?: object[], parkingMarkings?: object[], parkingEdges?: {regions?: object[]}}} course */
  constructor(course) {
    this.grid = new Map();
    this.lots = lotBoxes(course?.parkingMarkings);
    for (const r of course?.parkingEdges?.regions ?? []) {
      const b = r?.bounds;
      if (Array.isArray(b) && b.length === 4 && b.every(finite)) this.lots.push([b[0], b[1], b[0] + b[2], b[1] + b[3]]);
    }
    for (const road of course?.roads ?? []) {
      if (!Array.isArray(road?.pts) || road.pts.length < 2) continue;
      const service = road.kind === 'service';
      const kind = !service ? 'street' : (road.width ?? 4.5) <= COVER.alleyWidth ? 'alley' : 'lot';
      const half = (road.width ?? (service ? 4.5 : 7)) / 2;
      for (let i = 0; i + 1 < road.pts.length; i++) {
        const [ax, az] = road.pts[i], [bx, bz] = road.pts[i + 1];
        if (![ax, az, bx, bz].every(finite)) continue;
        const seg = [ax, az, bx, bz, half, kind];
        // Each segment goes in every cell within `reach` of it, so a lookup checks one cell.
        const reach = half + COVER.mouth + 2;
        const C = COVER.cell;
        const len = hypot(bx - ax, bz - az);
        for (let i0 = Math.floor((Math.min(ax, bx) - reach) / C), i1 = Math.floor((Math.max(ax, bx) + reach) / C), i = i0; i <= i1; i++) {
          for (let j = Math.floor((Math.min(az, bz) - reach) / C), j1 = Math.floor((Math.max(az, bz) + reach) / C); j <= j1; j++) {
            // Skip cells the segment's band does not touch (long diagonal roads).
            const cx = (i + 0.5) * C, cz = (j + 0.5) * C;
            if (len > C && segDist(cx, cz, ax, az, bx, bz) > reach + C * 0.71) continue;
            const key = i * 65536 + j;
            let list = this.grid.get(key);
            if (!list) this.grid.set(key, (list = []));
            list.push(seg);
          }
        }
      }
    }
  }

  _key(x, z) {
    return Math.floor(x / COVER.cell) * 65536 + Math.floor(z / COVER.cell);
  }

  /** 'alley', 'lot' or null at (x, z). Near a street (its mouth) a place is in plain view. */
  at(x, z) {
    if (!finite(x) || !finite(z)) return null;
    let street = Infinity, alley = Infinity, aisle = Infinity;
    for (const [ax, az, bx, bz, half, kind] of this.grid.get(this._key(x, z)) ?? []) {
      const d = segDist(x, z, ax, az, bx, bz) - half;
      if (kind === 'street') street = Math.min(street, d);
      else if (kind === 'alley') alley = Math.min(alley, d);
      else aisle = Math.min(aisle, d);
    }
    if (street < COVER.mouth) return null;
    if (alley < 1.2) return 'alley';
    if (aisle < 1.5) return 'lot';
    for (const b of this.lots) if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]) return 'lot';
    return null;
  }

  /** How far ground units can see a suspect at (x, z): COVER.alley, COVER.lot or null (no cover). */
  sight(x, z) {
    const k = this.at(x, z);
    return k ? COVER[k] : null;
  }
}
