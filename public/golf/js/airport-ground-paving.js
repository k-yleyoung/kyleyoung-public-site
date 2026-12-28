// The airfield's paving as one mesh: runway 14/32, connectors, aprons, taxiway A, taxilanes, lots and walks, with every
// marking, stain, repair and crack in the same draw. Colour, joints, cracks, rubber, wear and rain are computed in the
// fragment shader from the surface kind and its own along/across metres, so nothing tiles and nothing is loaded.
//
//   const paving = buildPaving({ heightAt, road, uniforms, roads, tieDowns });   paving.mesh, paving.verge
//
// The lighting uniforms are the road material's own objects (roads.js): the same sun, sky, shade, rain, snow, street
// lamps and headlights, whatever the weather or the day's light does to them.
import * as THREE from 'three';
import { BUILDINGS, byId, openBays, rectangle, toWorld } from './airport-buildings-data.js';
import { ARP, HOLDS, RUNWAY, TAXIWAYS, TURF, runwayFrame } from './airport-ground-layout.js';
import { nearRun } from './airport-range.js';
import { A_STRIP, CRACKS, KIND, LANES, PAVED, REPAIRS, STAINS, TAXI_LINES, TURF_STRIPE } from './airport-ground-paved.js';
import { CANOPY_SHADOW_GLSL } from './canopy-shadows.js';
import { HEADLIGHT_GLSL } from './headlight-shader.js';
import { MAT_LIGHTS_GLSL, matCollectLights } from './mat-lights.js';
import { LAWN } from './mat-ground.js';
import { MAT_CLOCK, MAT_PBR_GLSL, matEnvironmentGLSL } from './mat-pbr.js';
import { MAT_WET_GLSL } from './mat-wet.js';
import { STREET_LIGHT_GLSL } from './street-lights.js';
import { PAVING_GLSL } from './surface-material.js';
import { ATMOSPHERE_GLSL, NOISE_GLSL } from './terrain.js';

const ORIGIN = [ARP.x, ARP.z];
const MAIN = runwayFrame('14', '32');
const HALF = RUNWAY.width / 2;
const LIFT = 0.05, ROAD_LIFT = 0.074, MARK_LIFT = 0.009;
/** The worn lip is a pixel wide by here (m). */
const VERGE_RANGE = 110;
/** The paving's grid (m), and how far (m) a bump in the ground may rise into it before its corners are lifted, and by how much at most. */
const CELL = 6, BUMP = 0.015, MAX_BUMP = 0.06;

// ---------------------------------------------------------------- planar geometry

/** Keep the part of a polygon with nx*x + nz*z <= d. */
function clip(poly, nx, nz, d) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = nx * a[0] + nz * a[1] - d, db = nx * b[0] + nz * b[1] - d;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

export function area(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

export function bbox(poly) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of poly) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  return [x0, z0, x1, z1];
}
const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/** A convex region as inward half-planes, with its bounding box. */
function region(convex) {
  const cx = convex.reduce((s, p) => s + p[0], 0) / convex.length;
  const cz = convex.reduce((s, p) => s + p[1], 0) / convex.length;
  const planes = [];
  for (let i = 0; i < convex.length; i++) {
    const a = convex[i], b = convex[(i + 1) % convex.length];
    let nx = b[1] - a[1], nz = a[0] - b[0];
    const len = Math.hypot(nx, nz);
    if (len < 1e-9) continue;
    nx /= len;
    nz /= len;
    let d = nx * a[0] + nz * a[1];
    if (nx * cx + nz * cz > d) {
      nx = -nx;
      nz = -nz;
      d = -d;
    }
    planes.push([nx, nz, d]);
  }
  return { planes, box: bbox(convex) };
}

/** Convex pieces of a convex polygon outside a convex region. */
function subtract(poly, r) {
  if (!overlaps(bbox(poly), r.box)) return [poly];
  const out = [];
  let rest = poly;
  for (const [nx, nz, d] of r.planes) {
    const outside = clip(rest, -nx, -nz, -d);
    if (outside.length >= 3 && Math.abs(area(outside)) > 1e-3) out.push(outside);
    rest = clip(rest, nx, nz, d);
    if (rest.length < 3 || Math.abs(area(rest)) < 1e-3) return out.length ? out : [poly];
  }
  return out;
}
function subtractAll(polys, regions) {
  let pieces = polys;
  for (const r of regions) pieces = pieces.flatMap((p) => subtract(p, r));
  return pieces;
}
/** A convex polygon less some regions, which may take all of it. */
function cutOut(poly, regions) {
  let pieces = [poly];
  for (const r of regions) pieces = pieces.flatMap((p) => (intersect(p, r) ? subtract(p, r).filter((q) => q !== p || !within(p, r)) : [p]));
  return pieces;
}
const within = (poly, r) => poly.every(([x, z]) => r.planes.every(([nx, nz, d]) => nx * x + nz * z <= d + 1e-3));
/** The part of a convex polygon inside a convex region, or null. */
function intersect(poly, r) {
  if (!overlaps(bbox(poly), r.box)) return null;
  let rest = poly;
  for (const [nx, nz, d] of r.planes) {
    rest = clip(rest, nx, nz, d);
    if (rest.length < 3) return null;
  }
  return Math.abs(area(rest)) > 1e-5 ? rest : null;
}

/** Simple polygon to triangles, joined back into convex pieces where two neighbours allow it. */
function convexPieces(poly) {
  if (poly.length === 3) return [poly];
  const contour = poly.map(([x, z]) => new THREE.Vector2(x, z));
  let pieces = THREE.ShapeUtils.triangulateShape(contour, []);
  const sign = Math.sign(area(poly));
  const convex = (ring) => ring.every((_, i) => {
    const [a, b, c] = [ring[i], ring[(i + 1) % ring.length], ring[(i + 2) % ring.length]].map((k) => poly[k]);
    return ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) * sign >= -1e-6;
  });
  pieces = pieces.map((t) => (Math.sign(area(t.map((i) => poly[i]))) === sign ? t : [...t].reverse()));
  for (let merged = true; merged;) {
    merged = false;
    outer: for (let i = 0; i < pieces.length; i++) {
      for (let j = i + 1; j < pieces.length; j++) {
        const p = pieces[i], q = pieces[j];
        for (let k = 0; k < p.length; k++) {
          const a = p[k], b = p[(k + 1) % p.length], m = q.indexOf(b);
          if (m < 0 || q[(m + 1) % q.length] !== a) continue;
          const ring = [];
          for (let n = 1; n <= p.length; n++) ring.push(p[(k + n) % p.length]);
          for (let n = 2; n < q.length; n++) ring.push(q[(m + n) % q.length]);
          if (!convex(ring)) continue;
          pieces[i] = ring;
          pieces.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }
  return pieces.map((ring) => ring.map((i) => poly[i]));
}

/** Nearest point on a polyline: segment index, parameter, point, unit direction and distance. */
export function nearestOn(pts, x, z) {
  let d2 = Infinity, i = 0, t = 0;
  for (let k = 0; k + 1 < pts.length; k++) {
    const a = pts[k], b = pts[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const u = l2 ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
    const ex = x - a[0] - dx * u, ez = z - a[1] - dz * u, e2 = ex * ex + ez * ez;
    if (e2 < d2) {
      d2 = e2;
      i = k;
      t = u;
    }
  }
  const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  return { i, t, p: [a[0] + dx * t, a[1] + dz * t], dir: [dx / l, dz / l], d: Math.sqrt(d2) };
}

export function inside(poly, x, z) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

/** Left and right offsets of a polyline at `o` metres, mitred at the bends. */
function mitred(pts, o) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const u = i ? unit(a, p) : unit(p, b), v = i + 1 < pts.length ? unit(p, b) : u;
    const nx = -(u[1] + v[1]), nz = u[0] + v[0], k = 2 / Math.max(1.2, nx * nx + nz * nz);
    return [p[0] + nx * o * k, p[1] + nz * o * k];
  });
}
function unit(a, b) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
}
/** Convex quads of a polyline strip between two offsets, sharing their mitred ends. */
function strip(pts, o0, o1) {
  const l = mitred(pts, o0), r = mitred(pts, o1), out = [];
  for (let i = 0; i + 1 < pts.length; i++) out.push([l[i], l[i + 1], r[i + 1], r[i]]);
  return out;
}

/** Round the bends of a surveyed line: extra points on a Catmull-Rom curve wherever the direction changes. */
function rounded(pts) {
  const out = [pts[0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const p1 = pts[i], p2 = pts[i + 1], len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = len < 16 ? Math.max(1, Math.round(len / 1.4)) : 1;
    const p0 = pts[i - 1] ?? p1, p3 = pts[i + 2] ?? p2;
    // A long straight neighbour must not swing the tangent: keep its direction at the length of this step.
    const reach = (a, b) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = Math.min(1, len / l);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    };
    const q0 = reach(p1, p0), q3 = reach(p2, p3);
    for (let k = 1; k <= n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((c) => 0.5 * (2 * p1[c] + (p2[c] - q0[c]) * t + (2 * q0[c] - 5 * p1[c] + 4 * p2[c] - q3[c]) * t2 + (3 * p1[c] - q0[c] - 3 * p2[c] + q3[c]) * t3)));
    }
  }
  return out;
}

// ---------------------------------------------------------------- pavement plan

const TAXI_A = rounded(A_STRIP.pts);
const lengths = (pts) => pts.reduce((s, p, i) => (i ? [...s, s[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])] : [0]), []);
const A_LENGTHS = lengths(TAXI_A);
/** Along and across metres on a centre line, + to the right. */
function lineFrame(pts, sums, x, z) {
  const q = nearestOn(pts, x, z);
  return [sums[q.i] + q.t * (sums[q.i + 1] - sums[q.i]), (x - q.p[0]) * -q.dir[1] + (z - q.p[1]) * q.dir[0]];
}
const LANE_SUMS = LANES.map((l) => lengths(l.pts));
const laneFor = (x, z) => (nearestOn(LANES[0].pts, x, z).d < nearestOn(LANES[1].pts, x, z).d ? 0 : 1);

/** The surface shader's coordinates at a point: [along, across, half width of the lane or 0]. */
function surfaceAt(kind, x, z) {
  if (kind === KIND.SEALED) return [...lineFrame(TAXI_A, A_LENGTHS, x, z), A_STRIP.width / 2];
  if (kind === KIND.WORN && x > 5260) {
    const k = laneFor(x, z);
    return [...lineFrame(LANES[k].pts, LANE_SUMS[k], x, z), LANES[k].width / 2];
  }
  return [...MAIN.local(x, z), 0];
}

let planned = null;
/**
 * Every paved surface as convex pieces cut so that no two overlap: `pieces` as { kind, poly }, and the same polygons
 * grouped as runway, concrete, asphalt and gravel. Pure: used by the view, the tests and the surface raster tool.
 */
export function pavementPlan() {
  if (planned) return planned;
  const runway = [MAIN.at(0, -HALF), MAIN.at(MAIN.length, -HALF), MAIN.at(MAIN.length, HALF), MAIN.at(0, HALF)];
  const pieces = [{ kind: KIND.RUNWAY, poly: runway }];
  const taken = [region(runway)];
  const lay = (kind, polys) => {
    const cut = polys.flatMap((p) => subtractAll([p], taken));
    for (const poly of cut) pieces.push({ kind, poly });
    return cut;
  };
  const a = lay(KIND.SEALED, strip(TAXI_A, -A_STRIP.width / 2, A_STRIP.width / 2));
  taken.push(...a.map(region));
  for (const { kind, poly } of PAVED) {
    const cut = lay(kind, convexPieces(poly));
    taken.push(...cut.map(region));
  }
  const of = (...kinds) => pieces.filter((p) => kinds.includes(p.kind)).map((p) => p.poly);
  planned = {
    pieces,
    runway: of(KIND.RUNWAY),
    concrete: of(KIND.NEW, KIND.APRON, KIND.PAD, KIND.OLD, KIND.WALK),
    asphalt: of(KIND.SEALED, KIND.WORN),
    gravel: of(KIND.GRAVEL),
  };
  return planned;
}

const OUTLINES = PAVED.map((p) => ({ poly: p.poly, box: bbox(p.poly) }));
function edgeDistance(poly, x, z) {
  return nearestOn([...poly, poly[0]], x, z).d;
}
/** True where (x, z) is on any paved surface (runway, taxiways, aprons, lots), with a margin in metres. */
export function onPavement(x, z, margin = 0) {
  const [s, t] = MAIN.local(x, z);
  if (s >= -margin && s <= MAIN.length + margin && Math.abs(t) <= HALF + margin) return true;
  if (nearestOn(TAXI_A, x, z).d <= A_STRIP.width / 2 + margin) return true;
  for (const { poly, box } of OUTLINES) {
    if (x < box[0] - margin || x > box[2] + margin || z < box[1] - margin || z > box[3] + margin) continue;
    if (inside(poly, x, z) || (margin > 0 && edgeDistance(poly, x, z) <= margin)) return true;
  }
  return false;
}

/** A square hash over the plan's pieces, for the many point and overlap queries of the build. */
function pieceIndex(pieces, cell = 24) {
  const map = new Map();
  pieces.forEach((p) => {
    p.region = region(p.poly);
    const [x0, z0, x1, z1] = p.region.box;
    for (let i = Math.floor(x0 / cell); i * cell <= x1; i++) {
      for (let j = Math.floor(z0 / cell); j * cell <= z1; j++) {
        const key = i * 4096 + j;
        (map.get(key) ?? map.set(key, []).get(key)).push(p);
      }
    }
  });
  return {
    has(x, z) {
      const list = map.get(Math.floor(x / cell) * 4096 + Math.floor(z / cell));
      return !!list && list.some((p) => p.region.planes.every(([nx, nz, d]) => nx * x + nz * z <= d + 1e-6));
    },
    near([x0, z0, x1, z1]) {
      const out = new Set();
      for (let i = Math.floor(x0 / cell); i * cell <= x1; i++) {
        for (let j = Math.floor(z0 / cell); j * cell <= z1; j++) for (const p of map.get(i * 4096 + j) ?? []) out.add(p);
      }
      return out;
    },
  };
}

// ---------------------------------------------------------------- draped mesh

const MARK = { NONE: 0, LINE: 1, EDGED: 2, HOLD: 3, WHITE: 4, STAIN: 5, REPAIR: 6, CRACK: 7, SEAL: 8 };
const NO_MARK = [0, 0, 0, 0];

/** Visit clipped cells in mesh order. Return the number of candidate cells clipped. */
export function visitPavingCells(poly, visit) {
  const [x0, z0, x1, z1] = bbox(poly);
  const firstX = Math.floor(x0 / CELL), firstZ = Math.floor(z0 / CELL), endZ = Math.ceil(z1 / CELL);
  // A mark within a single column or row cannot benefit from tighter bounds.
  const trimRows = (firstX + 1) * CELL < x1 && firstZ + 1 < endZ;
  let candidates = 0;
  for (let gx = firstX; gx * CELL < x1; gx++) {
    const column = clip(clip(poly, 1, 0, (gx + 1) * CELL), -1, 0, -gx * CELL);
    if (column.length < 3) continue;
    let from = firstZ, to = endZ;
    if (trimRows) {
      // The diagonal runway spans only a few rows here. Both clip planes include
      // equality, so retain even rows touching this column at a grid line.
      const [, low, , high] = bbox(column);
      from = Math.max(firstZ, Math.ceil(low / CELL) - 1);
      to = Math.min(endZ, Math.floor(high / CELL) + 1);
    }
    for (let gz = from; gz < to; gz++) {
      candidates++;
      const cell = clip(clip(column, 0, 1, (gz + 1) * CELL), 0, -1, -gz * CELL);
      if (cell.length >= 3) visit(gx, gz, cell);
    }
  }
  return candidates;
}

/** World polygons in; local positions, surface (kind, along, across, half width) and mark (kind, u, v, half size) out. */
class Drape {
  constructor(heightAt) {
    Object.assign(this, { heightAt, p: [], s: [], m: [], nodes: new Map() });
  }
  /** Ground at a grid corner, lifted where the survey's 2 m bumps would otherwise come up through the slabs round it. */
  node(gx, gz) {
    const key = gx * 8192 + gz;
    let y = this.nodes.get(key);
    if (y !== undefined) return y;
    const at = (i, j) => this.heightAt(gx * CELL + i, gz * CELL + j), h = CELL / 2;
    y = at(0, 0);
    let bump = 0;
    for (const [i, j] of [[1, 0], [0, 1], [1, 1]]) {
      bump = Math.max(bump, at(i * h, j * h) - (y + at(i * CELL, j * CELL)) / 2, at(-i * h, -j * h) - (y + at(-i * CELL, -j * CELL)) / 2);
    }
    y += Math.min(MAX_BUMP, Math.max(0, bump - BUMP));
    this.nodes.set(key, y);
    return y;
  }
  /** The slab surface at a point, as `convex` lays it. */
  surface(x, z) {
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL), u = x / CELL - gx, w = z / CELL - gz;
    const a = this.node(gx, gz), d = this.node(gx + 1, gz + 1);
    if (u <= w) {
      const c = this.node(gx, gz + 1);
      return a + (d - c) * u + (c - a) * w;
    }
    const b = this.node(gx + 1, gz);
    return a + (b - a) * u + (d - b) * w;
  }
  /**
   * A convex polygon laid on the grid: every cell is two triangles between its corners, and slabs and marks are cut on
   * the same lines, so nothing gaps where pieces meet and paint never sinks into its slab.
   */
  convex(poly, kind, markAt = null) {
    const lift = markAt ? MARK_LIFT : 0;
    visitPavingCells(poly, (gx, gz, cell) => {
      const a = this.node(gx, gz), b = this.node(gx + 1, gz), c = this.node(gx, gz + 1), d = this.node(gx + 1, gz + 1);
      const cut = (gx - gz) * CELL;
      for (const side of [1, -1]) {
        const p = clip(cell, side * Math.SQRT1_2, -side * Math.SQRT1_2, side * cut * Math.SQRT1_2);
        if (p.length < 3) continue;
        const v = p.map(([x, z]) => {
          const surf = surfaceAt(kind, x, z), u = x / CELL - gx, w = z / CELL - gz;
          const y = side > 0 ? a + (d - c) * u + (c - a) * w : a + (b - a) * u + (d - b) * w;
          return [x - ORIGIN[0], y + lift, z - ORIGIN[1], kind, surf[0], surf[1], surf[2], ...(markAt ? markAt(x, z) : NO_MARK)];
        });
        for (let i = 1; i + 1 < v.length; i++) this.tri(v[0], v[i], v[i + 1]);
      }
    });
  }
  tri(a, b, c) {
    const cross = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (Math.abs(cross) < 1e-6) return;
    for (const v of cross < 0 ? [a, c, b] : [a, b, c]) {
      this.p.push(v[0], v[1], v[2]);
      this.s.push(v[3], v[4], v[5], v[6]);
      this.m.push(v[7], v[8], v[9], v[10]);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.s, 4));
    g.setAttribute('aMark', new THREE.Float32BufferAttribute(this.m, 4));
    g.computeBoundingSphere();
    return g;
  }
}

const byTaxiway = Object.fromEntries(TAXIWAYS.map((t) => [t.id, t]));

/** Direction along the taxiway at a hold, pointing at the runway it protects. */
export function holdDirection(hold) {
  const { dir, p } = nearestOn(byTaxiway[hold.taxiway].pts, ...hold.at);
  const frame = hold.runway === '2/20' ? runwayFrame('2', '20', TURF) : MAIN;
  const [, t0] = frame.local(...p);
  const [, t1] = frame.local(p[0] + dir[0], p[1] + dir[1]);
  return Math.abs(t1) < Math.abs(t0) ? dir : [-dir[0], -dir[1]];
}

/** Every painted line, stain, repair and crack as { quads, markAt }: convex polygons and their mark coordinates. */
function marks(tieDowns) {
  const out = [];
  const line = (pts, kind, half, reach) => {
    let u = 0;
    const quads = strip(pts, -reach, reach);
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], d = unit(a, pts[i + 1]), u0 = u;
      out.push({ poly: quads[i], markAt: (x, z) => [kind, u0 + (x - a[0]) * d[0] + (z - a[1]) * d[1], (x - a[0]) * -d[1] + (z - a[1]) * d[0], half] });
      u += Math.hypot(pts[i + 1][0] - a[0], pts[i + 1][1] - a[1]);
    }
  };
  for (const s of STAINS) {
    const [cx, cz, rl, rw, bearing, strength] = s, b = (bearing * Math.PI) / 180, f = [Math.sin(b), -Math.cos(b)];
    const poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [cx + f[0] * rl * 1.25 * i - f[1] * rw * 1.25 * j, cz + f[1] * rl * 1.25 * i + f[0] * rw * 1.25 * j]);
    out.push({ poly, markAt: (x, z) => [MARK.STAIN, ((x - cx) * f[0] + (z - cz) * f[1]) / rl, ((x - cx) * -f[1] + (z - cz) * f[0]) / rw, strength] });
  }
  for (const poly of REPAIRS) {
    const c = [(poly[0][0] + poly[2][0]) / 2, (poly[0][1] + poly[2][1]) / 2], d = unit(poly[0], poly[1]);
    const hu = Math.hypot(poly[1][0] - poly[0][0], poly[1][1] - poly[0][1]) / 2, hv = Math.hypot(poly[2][0] - poly[1][0], poly[2][1] - poly[1][1]) / 2;
    out.push({ poly, markAt: (x, z) => [MARK.REPAIR, (x - c[0]) * d[0] + (z - c[1]) * d[1], (x - c[0]) * -d[1] + (z - c[1]) * d[0], Math.round(hu * 50) + hv / 100] });
  }
  for (const c of CRACKS) line(c.pts, c.seal ? MARK.SEAL : MARK.CRACK, c.seal ? 0.045 : 0.012, 0.32);
  for (const l of TAXI_LINES) line(rounded(l.pts), l.edged ? MARK.EDGED : MARK.LINE, l.faint ? 0.03 : 0.075, l.edged ? 0.3 : 0.14);
  line(TURF_STRIPE.pts, MARK.WHITE, TURF_STRIPE.width / 2, TURF_STRIPE.width / 2 + 0.18);
  for (const { at, tail } of tieDowns) {
    const b = (tail * Math.PI) / 180, t = [Math.sin(b), -Math.cos(b)], r = [-t[1], t[0]];
    line([[at[0] - r[0] * 2.6, at[1] - r[1] * 2.6], [at[0] + r[0] * 2.6, at[1] + r[1] * 2.6]], MARK.LINE, 0.06, 0.12);
    line([[at[0] + t[0] * 0.06, at[1] + t[1] * 0.06], [at[0] + t[0] * 4.1, at[1] + t[1] * 4.1]], MARK.LINE, 0.06, 0.12);
    // Drips from the engine of whatever is usually tied here.
    const nose = [at[0] - t[0] * 2.4, at[1] - t[1] * 2.4], h = Math.abs(Math.sin(at[0] * 12.9 + at[1] * 78.2));
    out.push({
      poly: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [nose[0] + i * 0.7, nose[1] + j * 0.7]),
      markAt: (x, z) => [MARK.STAIN, (x - nose[0]) / 0.55, (z - nose[1]) / 0.55, 0.3 + 0.5 * h],
    });
  }
  for (const hold of HOLDS) {
    const d = holdDirection(hold), r = [-d[1], d[0]], [cx, cz] = hold.at, w = byTaxiway[hold.taxiway].width / 2 + 0.15;
    const poly = [[-1.4, -w], [1.4, -w], [1.4, w], [-1.4, w]].map(([i, j]) => [cx + d[0] * i + r[0] * j, cz + d[1] * i + r[1] * j]);
    out.push({ poly, markAt: (x, z) => [MARK.HOLD, (x - cx) * r[0] + (z - cz) * r[1], (x - cx) * d[0] + (z - cz) * d[1], hold.runway === '2/20' ? 0 : 1] });
  }
  return out;
}

/** Distance to the edge of the nearest service road round the field, exact up to `reach` metres and larger beyond. */
function roadDistance(roads, reach) {
  const spans = [];
  for (const { pts, width } of roads) {
    for (let i = 0; pts && i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], m = width / 2 + reach;
      const box = [Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m];
      if (overlaps(box, [4680, 2500, 5480, 3640])) spans.push([box, ax, az, bx - ax, bz - az, width / 2]);
    }
  }
  return (x, z) => {
    let d = reach + 1;
    for (const [b, ax, az, dx, dz, half] of spans) {
      if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t) - half);
    }
    return d;
  };
}

/** The paving geometry: base surfaces, then the marks cut to the surface they lie on. */
export function pavingGeometry(heightAt, { roads = [], tieDowns = [] } = {}) {
  const { pieces } = pavementPlan();
  const index = pieceIndex(pieces);
  // Service roads (roads.js, 70 mm up) end on the aprons and lots: rise just over them there.
  const toRoad = roadDistance(roads, 7);
  const lifted = (x, z) => heightAt(x, z) + LIFT + (ROAD_LIFT - LIFT) * (1 - THREE.MathUtils.smoothstep(toRoad(x, z), 1, 6));
  const drape = new Drape(lifted);
  // The open hangars have floors of their own: no slab comes up through them.
  const floors = openBays().map((bay) => {
    const b = byId(bay.id), x0 = bay.x0 + 0.05, x1 = bay.x1 - 0.05, z0 = bay.z0 + 0.05;
    return region([toWorld(b, x0, z0), toWorld(b, x1, z0), toWorld(b, x1, bay.z1), toWorld(b, x0, bay.z1)]);
  });
  const under = (poly) => floors.some((r) => intersect(poly, r));
  for (const { kind, poly } of pieces) for (const part of under(poly) ? cutOut(poly, floors) : [poly]) drape.convex(part, kind);
  const base = drape.p.length / 9;
  for (const { poly, markAt } of marks(tieDowns)) {
    for (const piece of index.near(bbox(poly))) {
      const part = intersect(poly, piece.region);
      if (part) drape.convex(part, piece.kind, markAt);
    }
  }
  return { geometry: drape.geometry(), index, base, triangles: drape.p.length / 9, surface: (x, z) => drape.surface(x, z) };
}

/** Where paving meets grass: runs of [a, b] along the outer edges, grass on the right of a to b. */
export function pavementEdges(index, roads = []) {
  const { pieces } = pavementPlan();
  const walls = BUILDINGS.map((b) => rectangle(b, 0.5)).map((poly) => ({ poly, box: bbox(poly) }));
  const toRoad = roadDistance(roads, 1);
  const open = (x, z) => !index.has(x, z) && !walls.some((w) => x > w.box[0] && x < w.box[2] && z > w.box[1] && z < w.box[3] && inside(w.poly, x, z))
    && toRoad(x, z) > 0.2;
  const out = [];
  for (const { poly } of pieces) {
    const s = area(poly) > 0 ? 1 : -1;
    for (let i = 0; i < poly.length; i++) {
      const [a, b] = s > 0 ? [poly[i], poly[(i + 1) % poly.length]] : [poly[(i + 1) % poly.length], poly[i]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.02) continue;
      const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], n = Math.max(1, Math.ceil(len / 3));
      let from = -1;
      for (let k = 0; k <= n; k++) {
        const m = ((k + 0.5) / n) * len;
        const edge = k < n && open(a[0] + d[0] * m + d[1] * 0.12, a[1] + d[1] * m - d[0] * 0.12);
        if (edge && from < 0) from = k;
        // Long runs stay in 6 m steps so the strip follows the ground.
        if (from >= 0 && (!edge || k - from >= 2)) {
          const at = (j) => [a[0] + (d[0] * j * len) / n, a[1] + (d[1] * j * len) / n];
          out.push([at(from), at(k)]);
          from = edge ? k : -1;
        }
      }
    }
  }
  return out;
}

/** The worn lip as strips along every edge, in order along the runway, and where each stretch of it starts. */
function vergeGeometry(index, heightAt, surface, roads) {
  const parts = new Map();
  let u = 0;
  // Runs are halved until the strip lies within a centimetre of its slab.
  const follow = ([a, b]) => {
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1.5 || Math.abs(surface(...m) - (surface(...a) + surface(...b)) / 2) < 0.01) return [[a, b]];
    return [...follow([a, m]), ...follow([m, b])];
  };
  for (const [a, b] of pavementEdges(index, roads).flatMap(follow)) {
    const stretch = Math.floor(MAIN.local((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)[0] / 60);
    if (!parts.has(stretch)) parts.set(stretch, { p: [], e: [] });
    const { p, e } = parts.get(stretch);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const at = (q, o, along) => {
      const x = q[0] + d[1] * o, z = q[1] - d[0] * o;
      return [x - ORIGIN[0], o > 0.1 ? heightAt(x, z) + 0.028 : surface(x, z) + 0.012, z - ORIGIN[1], u + along, o];
    };
    const rows = [-0.45, 0.02, 0.75].map((o) => [at(a, o, 0), at(b, o, len)]);
    for (let k = 0; k < 2; k++) {
      const [q0, q1] = rows[k], [q2, q3] = rows[k + 1];
      for (const v of [q0, q1, q2, q1, q3, q2]) {
        p.push(v[0], v[1], v[2]);
        e.push(v[3], v[4]);
      }
    }
    u += len;
  }
  const p = [], e = [], pieces = [];
  for (const [, part] of [...parts].sort((a, b) => a[0] - b[0])) {
    pieces.push({ start: p.length / 3, count: part.p.length / 3 });
    for (const v of part.p) p.push(v);
    for (const v of part.e) e.push(v);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(e, 2));
  g.computeBoundingSphere();
  return { geometry: g, pieces };
}

// ---------------------------------------------------------------- shaders

const num = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(+x.toFixed(4)));
const v3 = (c) => `vec3(${c.map(num).join(', ')})`;

// Past 100 m or so the lawn is drawn on coarser tiles that can stand above the slabs, so there the paving is drawn as if a
// pixel or two nearer. Close by its lift is enough, and pulling it forward showed sunlit slab through the foot of a wall.
const NEARER = /* glsl */ `
vec4 nearer(vec4 clip, vec3 world, float share) {
  if (projectionMatrix[3][3] != 0.0) return clip;
  float d = distance(cameraPosition, world);
  float k = 1.0 - share - smoothstep(90.0, 220.0, d) * min(0.4, d / (max(cameraPosition.y - world.y, 1.0) * 350.0));
  clip.z = (projectionMatrix[3][2] - projectionMatrix[2][2] * clip.w * k) / k;
  return clip;
}`;

const VERTEX = /* glsl */ `
${NEARER}
attribute vec4 aSurf, aMark;
varying vec4 vSurf, vMark;
varying vec3 vWorld;
void main() {
  vSurf = aSurf;
  vMark = aMark;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = nearer(projectionMatrix * viewMatrix * world, vWorld, 0.002);
  // Marks share the draw with the slab they lie on: a hair nearer than it at any range.
  gl_Position.z -= min(aMark.x, 1.0) * 2.4e-6 * gl_Position.w;
}`;

/** Uniforms and helpers both airfield shaders share with the roads. */
const COMMON = /* glsl */ `
uniform sampler2D tShade, tGrain;
uniform vec4 uWorld;
uniform vec3 uFogColor, uSunDir, uSunColor, uAmbient, uZenith, uHorizon;
uniform float uFogDensity, uNight, uSnow, uWetness, uCloud;
varying vec3 vWorld;
${NOISE_GLSL}
${ATMOSPHERE_GLSL}
`;

const { bars, numerals: N, centreline } = RUNWAY;
const STRIPE = (centreline.last - centreline.first - (centreline.count - 1) * 24.38) / centreline.count;
const PERIOD = (centreline.last - centreline.first - STRIPE) / (centreline.count - 1);

const FRAGMENT = /* glsl */ `
${COMMON}
varying vec4 vSurf, vMark;
${CANOPY_SHADOW_GLSL}
${HEADLIGHT_GLSL}
${STREET_LIGHT_GLSL}
${PAVING_GLSL}
${MAT_PBR_GLSL}
${matEnvironmentGLSL()}
${MAT_WET_GLSL}
${MAT_LIGHTS_GLSL}
float gRough = 0.86, gF0 = 0.035, gHeight = 0.0, gPool = 0.0, gCavity = 0.0;

// ---- runway designations, traced as unions of strokes in metres: x across, y up from the threshold
float strokeBox(vec2 p, vec2 a, vec2 b) { vec2 d = max(a - p, p - b); return max(d.x, d.y); }
// A stroke between y0 and y1 whose left edge runs l.x to l.y and right edge r.x to r.y.
float strokeSlant(vec2 p, float y0, float y1, vec2 l, vec2 r) {
  float u = (p.y - y0) / (y1 - y0), k = inversesqrt(1.0 + pow((l.y - l.x) / (y1 - y0), 2.0));
  return max(max(mix(l.x, l.y, u) - p.x, p.x - mix(r.x, r.y, u)) * k, max(y0 - p.y, p.y - y1));
}
float designation(vec2 p, bool fourteen) {
  if (fourteen) {
    if (p.x < -2.5) return min(strokeBox(p, vec2(-6.65, 64.0), vec2(-4.85, 82.45)),
      max(strokeBox(p, vec2(-7.25, 79.2), vec2(-6.0, 82.45)), dot(p - vec2(-6.98, 82.12), vec2(-0.76, 0.65))));
    return min(min(strokeBox(p, vec2(4.0, 64.0), vec2(5.8, 76.95)), strokeBox(p, vec2(-0.55, 67.9), vec2(7.3, 71.15))),
      strokeSlant(p, 71.1, 82.45, vec2(-0.55, 2.5), vec2(1.2, 4.3)));
  }
  if (p.x < 0.0) {
    float d = min(strokeBox(p, vec2(-8.45, 79.1), vec2(-2.15, 82.4)), strokeBox(p, vec2(-8.5, 64.0), vec2(-2.15, 67.15)));
    d = min(d, min(strokeBox(p, vec2(-3.85, 77.4), vec2(-2.15, 79.2)), strokeBox(p, vec2(-3.85, 67.0), vec2(-2.15, 72.5))));
    d = min(d, strokeSlant(p, 75.0, 77.75, vec2(-6.7, -3.85), vec2(-4.2, -1.6)));
    d = min(d, strokeSlant(p, 72.2, 75.0, vec2(-3.85, -6.7), vec2(-1.6, -4.2)));
    return max(d, p.x + 2.15);
  }
  float d = min(strokeBox(p, vec2(2.15, 79.1), vec2(8.45, 82.4)), strokeBox(p, vec2(2.15, 64.0), vec2(8.45, 67.15)));
  d = min(d, min(strokeBox(p, vec2(2.15, 77.25), vec2(3.9, 79.2)), strokeBox(p, vec2(6.75, 76.2), vec2(8.45, 79.2))));
  d = min(d, min(strokeBox(p, vec2(2.15, 67.0), vec2(3.85, 69.0)), strokeSlant(p, 68.9, 76.4, vec2(2.15, 6.75), vec2(3.85, 8.5))));
  return d;
}
float inkOf(float d, float fw) { return clamp(0.5 - d / max(fw, 1e-4), 0.0, 1.0); }

// Runway paint at (from the nearer threshold, across, across in the reading frame): x white, y with its dark outline.
vec2 runwayPaint(float s, float ends, float t, vec2 f, bool fourteen) {
  float d = 1e3;
  float at = abs(t);
  if (ends < ${num(bars.from + bars.length + 1)}) {
    float bar = min(min(abs(at - ${num(bars.offsets[0])}), abs(at - ${num(bars.offsets[1])})), abs(at - ${num(bars.offsets[2])})) - ${num(bars.width / 2)};
    vec2 b = vec2(max(${num(bars.from)} - ends, ends - ${num(bars.from + bars.length)}), bar);
    // Bars run away from the viewer: filter each axis by its own footprint.
    vec2 white = clamp(0.5 - b / f, 0.0, 1.0), dark = clamp(0.5 - (b - 0.12) / f, 0.0, 1.0);
    return vec2(white.x * white.y, dark.x * dark.y);
  }
  if (ends < ${num(N.from + N.height + 2)}) {
    float fw = max(f.y, 0.35 * f.x);
    d = designation(vec2(fourteen ? t : -t, ends), fourteen);
    return vec2(inkOf(d, fw), inkOf(d - 0.12, fw));
  }
  float u = s - ${num(centreline.first)};
  if (u < -1.0 || s > ${num(centreline.last + 1)}) return vec2(0.0);
  float k = clamp(floor(u / ${num(PERIOD)} + 0.5 * ${num(1 - STRIPE / PERIOD)}), 0.0, ${num(centreline.count - 1)});
  vec2 b = vec2(abs(u - k * ${num(PERIOD)} - ${num(STRIPE / 2)}) - ${num(STRIPE / 2)}, 0.0);
  float along = clamp(0.5 - b.x / f.x, 0.0, 1.0);
  return along * vec2(matBand(at, ${num(centreline.width / 2)}, f.y), matBand(at, ${num(centreline.width / 2 + 0.1)}, f.y));
}

// ---- jointed concrete
vec3 concrete(int kind, vec2 q, vec2 w, vec2 fq, float fw, vec3 grit, float broad, float mid, float micro, float detail) {
  vec3 tone = kind == ${KIND.RUNWAY} ? vec3(0.565, 0.555, 0.520) : kind == ${KIND.NEW} ? vec3(0.600, 0.585, 0.540)
    : kind == ${KIND.APRON} ? vec3(0.435, 0.402, 0.345) : kind == ${KIND.PAD} ? vec3(0.540, 0.497, 0.415)
    : kind == ${KIND.WALK} ? vec3(0.500, 0.472, 0.418) : vec3(0.375, 0.360, 0.335);
  bool old = kind == ${KIND.OLD}, apron = kind == ${KIND.APRON};
  vec2 size = kind <= ${KIND.NEW} ? vec2(4.572, 3.81) : kind == ${KIND.WALK} ? vec2(1.52) : old ? vec2(6.1, 6.1) : vec2(3.81);
  vec2 cell = floor(q / size), l = (fract(q / size) - 0.5) * size;
  vec2 e = 0.5 * size - abs(l);
  float ed = min(e.x, e.y);
  float h = matHash(cell + 7.0), h2 = matHash(cell + 31.0);
  float age = old ? 1.0 : apron ? 0.7 : kind == ${KIND.PAD} ? 0.35 : 0.12;
  vec3 col = tone * (1.0 + (0.030 + 0.050 * age) * mix(0.4, 1.0, detail) * (h - 0.5));
  // Rain and tyres drag the dirt across the apron: long soft smears that are most of what shows from the air.
  col *= 1.0 + 0.13 * age * (0.6 * vnoise(vec2(q.x * 0.62, q.y * 0.085 + 7.0)) + 0.4 * vnoise(vec2(q.x * 1.9, q.y * 0.21)) - 0.5);
  // Each 25 ft paving pass cured its own shade; weather and traffic mottle the rest.
  col *= 0.975 + 0.05 * matHash(vec2(floor(q.y / 7.62), kind)) * (old ? 0.3 : 1.0);
  col *= 1.0 + (0.05 + 0.10 * age) * (broad - 0.5) + (0.03 + 0.09 * age) * (mid - 0.5);
  col = mix(col, col * vec3(1.045, 1.0, 0.93), age * smoothstep(0.35, 0.8, mid));
  gRough = 0.83;
  gPool = 0.12 + 0.42 * smoothstep(0.52, 0.86, 0.65 * mid + 0.35 * broad) + 0.10 * h * age;
  // Joints: sawn 6 mm, sealed, with a breath of dirt either side that is what shows from the air.
  float wide = apron ? 0.0052 : old ? 0.008 : 0.0042;
  float joint = max(matBand(e.x, wide, fq.x), matBand(e.y, wide, fq.y));
  float grime = 0.35 + 0.65 * vnoise(q * 0.9 + 3.0);
  float halo = max(exp(-e.x * e.x * 130.0) * min(1.0, 0.12 / max(fq.x, 0.12)), exp(-e.y * e.y * 130.0) * min(1.0, 0.12 / max(fq.y, 0.12)));
  col *= 1.0 - (0.05 + 0.15 * age) * grime * halo;
  col = mix(col, vec3(0.105, 0.098, 0.086), joint * (0.42 + 0.26 * age));
  gCavity = 0.5 * joint;
  #ifdef MAT_OFF
  return col * (1.0 + 0.16 * grit.g);
  #endif
  gHeight = -0.0035 * joint + 0.0012 * (h - 0.5) * age;
  gPool += 0.18 * halo;
  // Paste, sand grains and pores; the drag finish runs across the paving pass.
  col *= 1.0 + micro * (0.30 * grit.g + 0.10 * grit.b) + (1.0 - micro) * 0.10 * grit.g * detail;
  if (fw < 0.012) {
    float close = 1.0 - smoothstep(0.004, 0.012, fw);
    float drag = vnoise(vec2(q.x * 210.0, q.y * 6.0)) - 0.5;
    float pit = smoothstep(0.80, 0.93, vnoise(w * 71.0));
    col *= 1.0 + close * (0.09 * drag - 0.24 * pit * (0.3 + 0.7 * age));
    gHeight += close * (0.0005 * drag - 0.0011 * pit) + 0.0008 * grit.g * micro;
  }
  if (detail > 0.0) {
    // One slab in a few has let go: a wandering crack, hairline or routed and sealed; broken corners on the old paving.
    #ifndef MAT_LITE
    if (h2 < 0.05 + 0.34 * age * age) {
      bool turn = h > 0.5;
      vec2 c = turn ? l.yx : l, f = turn ? fq.yx : fq;
      float line = (matHash(cell + 3.0) - 0.5) * 0.55 * size.x + (h2 * 9.0 - 1.0) * 0.10 * c.x
        + 0.55 * (vnoise(vec2(c.x * 0.7, h * 50.0)) - 0.5) + 0.12 * (vnoise(vec2(c.x * 4.3, h * 9.0)) - 0.5) + 0.03 * (vnoise(vec2(c.x * 17.0, 5.0)) - 0.5);
      float d = abs(c.y - line), sealed = step(0.6, matHash(cell + 5.0)) * age;
      float crack = matBand(d, mix(0.0016, 0.011, sealed), f.y) * (sealed > 0.5 ? 0.8 : 0.75) * detail;
      col *= 1.0 - 0.10 * age * exp(-d * d * 500.0) * detail;
      col = mix(col, vec3(0.05, 0.047, 0.042), crack);
      gHeight += crack * mix(-0.003, 0.001, sealed);
      gRough = mix(gRough, 0.4, crack * sealed);
      gCavity = max(gCavity, crack * (1.0 - sealed));
    }
    #endif
    float corner = smoothstep(0.42, 0.18, e.x + e.y + 0.25 * (vnoise(w * 5.0) - 0.5)) * step(0.80, matHash(floor(q / size + 0.5) + 77.0)) * age;
    col = mix(col, col * vec3(0.60, 0.585, 0.56), 0.55 * corner * detail);
    gHeight -= 0.004 * corner * detail;
    float spall = (1.0 - smoothstep(0.0, 0.05, ed)) * smoothstep(0.70, 0.86, vnoise(w * 6.3)) * age;
    col *= 1.0 - 0.35 * spall * detail;
    // Weeds and moss root in the open joints of the older slabs.
    float root = vnoise(q * 0.55 + 21.0) * 0.6 + vnoise(q * 3.7) * 0.4;
    float weed = age * smoothstep(0.60 - 0.05 * age, 0.74, root) * (1.0 - smoothstep(0.004, 0.012 + 0.055 * smoothstep(0.55, 0.9, root), ed + 0.05 * (vnoise(w * 33.0) - 0.4)));
    vec3 leaf = mix(vec3(0.085, 0.105, 0.030), vec3(0.200, 0.180, 0.075), vnoise(w * 11.0)) * (0.65 + 0.8 * vnoise(w * 90.0));
    col = mix(col, leaf, weed * detail);
    gHeight += 0.012 * weed * vnoise(w * 60.0) * micro;
    gRough = mix(gRough, 0.95, weed);
  }
  // Drips and spills nobody scrubbed.
  float drip = smoothstep(0.70, 0.90, vnoise(w * 0.47 + 17.0)) * mix(0.35, smoothstep(0.20, 0.85, vnoise(w * 2.9 + 4.0)), detail);
  col *= 1.0 - (0.03 + 0.20 * age) * drip;
  gRough -= 0.16 * drip * age;
  return col;
}

// ---- asphalt: emulsion seal worn through to grey aggregate, black sealed cracks; 'bare' is how much was never sealed
vec3 asphalt(vec2 q, float hw, vec2 w, vec2 fq, float fw, vec3 grit, float broad, float mid, float micro, float detail, float bare) {
  float s = q.x, t = q.y;
  float side = hw > 0.0 ? smoothstep(hw - 2.4, hw + 0.9, abs(t) + 1.7 * (vnoise(vec2(s * 0.06, t > 0.0 ? 3.0 : 9.0)) - 0.5)) : 0.0;
  float older = smoothstep(560.0, 940.0, s) * step(0.001, hw);
  float streak = 0.50 * vnoise(vec2(s * 0.042, t * 0.95 + 4.0)) + 0.27 * vnoise(vec2(s * 0.19, t * 3.1)) + 0.23 * mid;
  float worn = smoothstep(0.50, 0.74, streak + 0.26 * side + 0.16 * older - 0.07);
  // Old overlay seams leave straight-edged blocks of darker and lighter seal.
  float block = matHash(vec2(floor((s + 3.0 * floor(t / 2.67)) / 37.0), floor(t / 2.67)));
  worn = clamp(worn + 0.35 * (block - 0.62) * (0.3 + 0.7 * older), 0.0, 1.0);
  worn = mix(worn, 0.72 + 0.35 * (streak - 0.5) + 0.2 * (broad - 0.5), bare);
  vec3 seal = vec3(0.066, 0.076, 0.082), grey = mix(vec3(0.205, 0.203, 0.198), vec3(0.262, 0.254, 0.238), bare);
  vec3 col = mix(seal, grey, worn) * (0.90 + 0.20 * broad);
  gRough = mix(0.80, 0.90, worn);
  gPool = 0.14 + 0.50 * smoothstep(0.52, 0.84, 0.6 * mid + 0.4 * broad) + 0.12 * side;
  #ifdef MAT_OFF
  return col * (1.0 + 0.3 * grit.r);
  #endif
  // Stones stand proud where the binder has gone.
  col *= 1.0 + micro * (0.30 + 0.75 * worn) * grit.r + (1.0 - micro) * 0.16 * grit.r * detail;
  gHeight = 0.0026 * grit.r * micro * (0.5 + worn);
  if (fw < 0.6) {
    float seal1 = 0.0, open = 0.0;
    // Thermal cracks straight across every few paces, routed and filled; the paving seams down the length.
    float cell = floor(s / 9.0), h = matHash(vec2(cell, 91.0)), at = (cell + 0.2 + 0.6 * matHash(vec2(cell, 92.0))) * 9.0;
    float bend = 0.75 * (vnoise(vec2(t * 0.45, cell * 3.1)) - 0.5) + 0.12 * (vnoise(vec2(t * 3.3, cell)) - 0.5) + 0.03 * (vnoise(vec2(t * 15.0, cell)) - 0.5);
    float reach = mix(1.0, step(abs(t) * 0.5, 7.0 * matHash(vec2(cell, 94.0))), 0.6);
    float width = 0.016 + 0.022 * matHash(vec2(cell, 95.0)) + 0.012 * vnoise(vec2(t * 1.7, cell + 5.0));
    seal1 = matBand(abs(s - at - bend), width, fq.x) * step(h, 0.74) * reach;
    float seams = min(abs(t), abs(abs(t) - 2.67));
    float lean = 0.10 * (vnoise(vec2(s * 0.8, floor(t * 0.7) + 2.0)) - 0.5) + 0.02 * (vnoise(vec2(s * 5.0, 3.0)) - 0.5);
    float seamOn = smoothstep(0.42, 0.58, vnoise(vec2(s * 0.035, floor(t / 2.0) * 5.0 + 1.0))) * step(0.001, hw);
    seal1 = max(seal1, matBand(abs(seams + lean), 0.017, fq.y) * seamOn);
    #ifndef MAT_LITE
    if (worn > 0.25 && fw < 0.14) {
      // Block cracking through the bare areas.
      float id, cid;
      vec2 g = w / 2.3 + 0.36 * (vec2(vnoise(w * 0.8), vnoise(w * 0.8 + 17.0)) - 0.5) + 0.05 * (vnoise(w * 5.0) - 0.5);
      float e = matCellEdge(g, id, cid) * 2.3;
      float zone = smoothstep(0.25, 0.75, worn) * (0.35 + 0.65 * smoothstep(0.35, 0.65, broad));
      if (id < 0.75 * zone) {
        if (id < 0.32 * zone) seal1 = max(seal1, matBand(e, 0.012, fw) * 0.95);
        else open = matBand(e, 0.0028, fw) * detail;
      }
    }
    #endif
    col = mix(col, vec3(0.030, 0.030, 0.031), clamp(seal1, 0.0, 1.0) * 0.86);
    gRough = mix(gRough, 0.36, seal1);
    col *= 1.0 - 0.72 * open;
    gHeight += 0.0014 * seal1 - 0.005 * open;
    gCavity = open;
    if (detail > 0.0) {
      float tuft = smoothstep(0.70, 0.86, vnoise(w * 1.3 + 8.0) * 0.6 + vnoise(w * 7.0) * 0.4 + 0.10 * side) * max(open, seal1 * 0.5);
      col = mix(col, vec3(0.13, 0.135, 0.05), tuft * detail);
    }
  }
  return col;
}

vec3 gravel(vec2 w, float fw, vec3 grit, float broad, float mid, float micro) {
  vec3 col = mix(vec3(0.335, 0.312, 0.268), vec3(0.440, 0.418, 0.372), 0.6 * mid + 0.4 * vnoise(w * 1.9));
  float grass = smoothstep(0.66, 0.84, 0.6 * broad + 0.4 * vnoise(w * 0.9 + 31.0));
  gRough = 0.95;
  gPool = 0.25 + 0.6 * smoothstep(0.6, 0.85, mid);
  #ifndef MAT_OFF
  if (fw < 0.02) {
    float id, cid, e = matCellEdge(w / 0.036, id, cid);
    float seen = 1.0 - smoothstep(0.007, 0.02, fw);
    col *= mix(1.0, (0.55 + 0.75 * cid) * smoothstep(0.0, 0.25, e + 0.12), seen);
    gHeight = 0.009 * smoothstep(0.02, 0.35, e) * (0.4 + cid) * seen;
  }
  #endif
  col *= 1.0 + 0.5 * grit.b * micro;
  return mix(col, vec3(0.155, 0.160, 0.070), 0.55 * grass);
}

void main() {
  int kind = int(vSurf.x + 0.5), mark = int(vMark.x + 0.5);
  vec2 w = vWorld.xz, q = vSurf.yz;
  vec2 fq = max(fwidth(q), vec2(1e-4)), fm = max(fwidth(vMark.yz), vec2(1e-4)), ws = fwidth(w);
  float fw = max(max(ws.x, ws.y), 1e-4);
  float dist = distance(cameraPosition, vWorld);
  vec3 grit = pavingDetail(tGrain, w);
  float micro = 1.0 - smoothstep(0.004, 0.020, fw), detail = 1.0 - smoothstep(0.035, 0.11, fw);
  float broad = 0.65 * vnoise(w * 0.019 + 3.0) + 0.35 * vnoise(w * 0.071 + 13.0), mid = vnoise(w * 0.23 + 9.0);
  vec3 col;
  if (kind == ${KIND.SEALED} || kind == ${KIND.WORN}) col = asphalt(q, vSurf.w, w, fq, fw, grit, broad, mid, micro, detail, kind == ${KIND.WORN} ? 1.0 : 0.0);
  else if (kind == ${KIND.GRAVEL}) col = gravel(w, fw, grit, broad, mid, micro);
  else col = concrete(kind, q, w, fq, fw, grit, broad, mid, micro, detail);

  // Paint wears off the high spots first and fades in patches.
  float chips = mix(1.0, smoothstep(-0.26, 0.10, grit.r + 0.4 * (vnoise(w * 21.0) - 0.5)), micro);
  float fade = 0.62 + 0.38 * vnoise(w * 0.31 + 4.0);
  float white = 0.0, yellow = 0.0, dark = 0.0;
  vec3 gold = vec3(0.640, 0.420, 0.055);
  if (kind == ${KIND.RUNWAY}) {
    float ends = min(q.x, ${num(MAIN.length)} - q.x);
    vec2 ink = runwayPaint(q.x, ends, q.y, fq, q.x < ${num(MAIN.length / 2)});
    white = ink.x * mix(0.93, 0.86 + 0.14 * chips, micro);
    dark = ink.y * (1.0 - ink.x) * 0.62;
    // Touchdown rubber: the chirp of light tyres, a few metres each, thickest either side of the centreline where the
    // main wheels land, over a grey haze of old ones.
    float zone = smoothstep(60.0, 190.0, ends) * (1.0 - smoothstep(260.0, 520.0, ends));
    if (zone > 0.0) {
      float at = abs(q.y), lay = 0.55 * exp(-(at - 1.3) * (at - 1.3) * 0.55) + 0.45 * exp(-q.y * q.y * 0.06);
      float skids = 0.0;
      for (int k = 0; k < 3; k++) {
        float fk = float(k), lane = q.y / 0.55 + 0.37 * fk, id = floor(lane), run = 19.0 + 7.0 * fk;
        float along = q.x / run + matHash(vec2(id, 5.0 + fk)), n = floor(along), u = fract(along) * run;
        float ra = matHash(vec2(id + 17.0 * fk, n)), rb = matHash(vec2(n + 3.0, id - 29.0 * fk));
        float len = 2.5 + 11.0 * ra * ra, begin = rb * (run - len), v = u - begin;
        float mid_ = 0.25 + 0.5 * matHash(vec2(id + n, 61.0 + fk)) + (v - 0.5 * len) * 0.018 * (ra - 0.5);
        float body = smoothstep(-0.4, 1.6, v) * (1.0 - smoothstep(0.25 * len, len, v)) * step(1.0 - 0.95 * lay, rb * 0.5 + 0.5 * ra);
        float wide = 0.05 + 0.05 * rb, off = abs(fract(lane) - mid_) * 0.55;
        // Laid by a round tyre: densest down the middle, and only on the high spots of the broomed slab.
        float tread = (1.0 - smoothstep(0.35 * wide, wide + max(0.02, fq.y), off)) * min(1.0, 1.6 * wide / max(fq.y, 1e-4));
        skids = max(skids, body * tread * (0.35 + 0.5 * rb));
      }
      float rubber = zone * (skids * (0.55 + 0.45 * vnoise(q * vec2(3.0, 40.0))) + 0.14 * lay * (0.6 + 0.8 * vnoise(vec2(q.x * 0.03, q.y * 1.7))));
      col = mix(col, vec3(0.055, 0.053, 0.052), 0.66 * rubber);
      white *= 1.0 - 0.55 * rubber;
      gRough = mix(gRough, 0.62, rubber);
    }
  }
  if (mark > 0) {
    float v = abs(vMark.z), half_ = vMark.w;
    if (mark == ${MARK.LINE}) {
      // A line thinner than a pixel still reads as a line from the air.
      yellow = min(1.0, matBand(v, max(half_, 0.05), fm.y) * (1.0 + 0.9 * smoothstep(0.05, 0.20, fm.y))) * chips * (0.45 + 0.55 * fade) * (half_ < 0.05 ? 0.45 : 0.92);
      gold = mix(gold, vec3(0.62, 0.48, 0.20), 0.22);
    } else if (mark == ${MARK.EDGED}) {
      yellow = matBand(v, half_, fm.y) * mix(1.0, chips, 0.4) * 0.92;
      dark = matBand(v, half_ + 0.14, fm.y) * (1.0 - yellow) * 0.52;
      gold = vec3(0.565, 0.385, 0.120);
    } else if (mark == ${MARK.HOLD}) {
      // Two solid lines on the holding side, two broken ones toward the runway, over a black bed on concrete.
      float a = vMark.z + 0.9, line = min(min(abs(a), abs(a - 0.6)), min(abs(a - 1.2), abs(a - 1.8)));
      float lines = matBand(line, 0.15, fm.y);
      float gaps = a > 0.9 ? matBand(abs(mod(vMark.y + 0.9, 1.8) - 0.9), 0.45, fm.x) : 1.0;
      yellow = lines * gaps * mix(1.0, chips, 0.5) * 0.95;
      dark = matBand(abs(vMark.z), 1.27, fm.y) * vMark.w * (1.0 - yellow) * 0.80;
    } else if (mark == ${MARK.WHITE}) {
      white = matBand(v, half_, fm.y) * mix(0.9, chips, 0.4) * 0.9;
      dark = matBand(v, half_ + 0.12, fm.y) * (1.0 - white) * 0.5;
    } else if (mark == ${MARK.STAIN}) {
      float r = length(vMark.yz) + 0.55 * (vnoise(w * 0.9 + 5.0) - 0.5) + 0.25 * detail * (vnoise(w * 6.1) - 0.5);
      float oil = (1.0 - smoothstep(0.25, 1.0, r)) * half_;
      col *= mix(vec3(1.0), vec3(0.30, 0.285, 0.27), oil * (0.75 + 0.25 * vnoise(w * 11.0)));
      gRough = mix(gRough, 0.50, oil);
      gPool += 0.2 * oil;
    } else if (mark == ${MARK.REPAIR}) {
      vec2 b = vec2(floor(half_) / 50.0, fract(half_) * 100.0) - abs(vMark.yz);
      float edge = min(b.x, b.y);
      vec3 fresh = vec3(0.61, 0.60, 0.565) * (0.96 + 0.08 * mid + 0.16 * grit.g * micro);
      col = mix(vec3(0.085, 0.08, 0.072), fresh, clamp((edge - 0.012) / max(fw, 0.004), 0.0, 1.0) * 0.4 + 0.6);
      gHeight = 0.0; gCavity = 0.0; gPool = 0.1; gRough = 0.8;
    } else {
      float d = abs(vMark.z + 0.22 * (vnoise(vec2(vMark.y * 0.9, 2.0)) - 0.5) + 0.06 * (vnoise(vec2(vMark.y * 5.0, 7.0)) - 0.5));
      float line = matBand(d, half_ * (0.6 + 0.8 * vnoise(vec2(vMark.y * 1.3, 4.0))), fm.y);
      col = mix(col, vec3(0.045, 0.042, 0.038), line * 0.85);
      col *= 1.0 - 0.16 * exp(-d * d * 60.0);
      gRough = mix(gRough, 0.4, line);
      gHeight -= 0.002 * line;
    }
  }

  float puddle = matWetness(col, gRough, gF0, kind == ${KIND.GRAVEL} ? 0.30 : kind == ${KIND.SEALED} ? 0.46 : 0.40, clamp(gPool, 0.0, 1.2), dist);
  float wetInk = 1.0 - 0.32 * clamp(uWetness, 0.0, 1.0), over = 1.0 - 0.5 * puddle;
  col = mix(col, vec3(0.060, 0.058, 0.056), dark * over);
  col = mix(mix(col, gold * wetInk, yellow * over), vec3(0.760, 0.755, 0.725) * wetInk, white * over);
  float paint = max(yellow, white);
  gRough = mix(gRough, mix(0.60, 0.2, clamp(uWetness, 0.0, 1.0)), paint);
  gHeight += 0.0007 * paint;
  float snowCover = 0.0;
  if (uSnow > 0.0) {
    // Blown thin on the open field, packed in drifts and along the joints.
    snowCover = clamp(uSnow * (0.30 + 0.75 * smoothstep(0.30, 0.72, 0.6 * vnoise(w * vec2(0.09, 0.31)) + 0.4 * mid) + 0.25 * grit.g), 0.0, 0.96);
    col = mix(col, vec3(0.70, 0.75, 0.81) * (0.92 + 0.12 * grit.g), snowCover);
    gRough = mix(gRough, 0.85, snowCover);
    gHeight += 0.008 * snowCover;
    gCavity *= 1.0 - snowCover;
    puddle *= 1.0 - snowCover;
  }

  // Light it exactly as the roads are lit.
  vec3 flatNormal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (flatNormal.y < 0.0) flatNormal = -flatNormal;
  vec3 N = matBump(flatNormal, vWorld, gHeight * (1.0 - puddle));
  N = matWaterNormal(N, w, puddle, dist);
  float sh = clamp((texture2D(tShade, (w - uWorld.xy) / uWorld.zw).r - 0.41) / 0.59, 0.0, 1.0);
  float cloud = clamp(uCloud, 0.0, 1.0);
  float open = canopyLight(vWorld);
  float sun = mix(0.44 + 0.35 * cloud, 1.0, sh) * mix(0.16 + 0.60 * cloud, 1.0, open);
  float relief = clamp(dot(N, uSunDir) / max(dot(flatNormal, uSunDir), 0.12), 0.0, 2.2);
  vec3 lamps = vec3(0.0);
  if (uHeadlightCount > 0 || uStreetNight > 0.001) {
    float beads = (0.30 * yellow + 0.55 * white) * mix(1.0, 0.33, uWetness);
    lamps = streetLightAt(vWorld, N) + headlightAt(vWorld, N, beads);
  }
  col *= uAmbient * (1.0 - 0.6 * gCavity) + uSunColor * sun * relief + lamps;
  vec3 V = normalize(cameraPosition - vWorld);
  col += uSunColor * sun * matFresnel(gF0, max(dot(N, V), 0.0)) * matGGX(N, V, uSunDir, gRough);
  col = matReflect(col, vWorld, N, V, gRough, gF0, puddle, dist, mix(0.45, 1.0, open) * (1.0 - 0.6 * gCavity));
  col += matLampStreaks(vWorld, N, V, gRough, clamp(uWetness, 0.0, 1.0) * mix(0.2, 1.0, clamp(uNight, 0.0, 1.0)) * (1.0 - snowCover));
  col = mix(col, uFogColor, aerialHaze(dist, cameraPosition.y, vWorld.y, uFogDensity));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const VERGE_VERTEX = /* glsl */ `
${NEARER}
attribute vec2 aEdge;
varying vec2 vEdge;
varying vec3 vWorld;
void main() {
  vEdge = aEdge;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = nearer(projectionMatrix * viewMatrix * world, vWorld, 0.003);
}`;
// The worn lip between slab and lawn: blown grit and thatch over the edge, turf creeping back across it in tongues.
const VERGE_FRAGMENT = /* glsl */ `
${COMMON}
varying vec2 vEdge;
void main() {
  float dist = distance(cameraPosition, vWorld);
  float seen = 1.0 - smoothstep(60.0, ${num(VERGE_RANGE)}, dist);
  if (seen <= 0.0) discard;
  vec2 w = vWorld.xz;
  float o = vEdge.y;
  float slow = vnoise(w * 0.37 + 5.0), mid = vnoise(w * 1.9), fine = vnoise(w * 8.3), blades = vnoise(w * 41.0);
  float creep = 0.34 * slow + 0.20 * mid + 0.13 * fine + 0.07 * blades - 0.24;
  float turf = smoothstep(-0.03, 0.05, o - 0.10 + creep) * (0.6 + 0.4 * smoothstep(0.3, 0.55, blades + 0.4 * fine));
  float lip = smoothstep(-0.36, -0.04, o + 0.30 * (mid - 0.5) + 0.12 * (fine - 0.5));
  float soil = lip * (1.0 - smoothstep(0.02, 0.55, o + 0.35 * (slow - 0.5) + 0.2 * (fine - 0.5)));
  vec3 grit = mix(vec3(0.190, 0.158, 0.108), vec3(0.330, 0.292, 0.222), 0.6 * fine + 0.4 * blades);
  vec3 grass = mix(${v3(LAWN.lush)}, ${v3(LAWN.cured)}, smoothstep(0.3, 0.8, mid)) * (0.52 + 0.55 * blades);
  grass = mix(grass, vec3(0.300, 0.262, 0.120), 0.40 * smoothstep(0.45, 0.8, slow + 0.3 * fine - 0.1));
  float alpha = max(0.80 * soil, turf * (1.0 - smoothstep(0.30, 0.75, o)));
  vec3 col = mix(grit, grass, turf);
  col *= 1.0 - 0.30 * clamp(uWetness, 0.0, 1.0);
  col = mix(col, vec3(0.70, 0.75, 0.81), 0.8 * clamp(uSnow, 0.0, 1.0));
  float sh = clamp((texture2D(tShade, (w - uWorld.xy) / uWorld.zw).r - 0.41) / 0.59, 0.0, 1.0);
  col *= uAmbient + uSunColor * mix(0.44 + 0.35 * clamp(uCloud, 0.0, 1.0), 1.0, sh);
  col = mix(col, uFogColor, aerialHaze(dist, cameraPosition.y, vWorld.y, uFogDensity));
  gl_FragColor = vec4(col, alpha * seen);
  #include <colorspace_fragment>
}`;

// ---------------------------------------------------------------- build

const placeholder = () => {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};
/** Stand-ins for the shared uniforms when there is no road material (tests, previews). */
const fallback = () => ({
  uSunDir: { value: new THREE.Vector3(0.4, 0.9, 0.1).normalize() }, uSunColor: { value: new THREE.Color(0.82, 0.77, 0.67) },
  uAmbient: { value: new THREE.Color(0.4, 0.46, 0.54) }, uWorld: { value: new THREE.Vector4(0, 0, 1, 1) },
  tShade: { value: placeholder() }, tGrain: { value: placeholder() },
});

/**
 * Build the paving mesh and the worn verge round it. `road` is the road material whose uniforms and quality defines
 * they share. Returns { mesh, verge, triangles, update(eye), dispose }.
 */
export function buildPaving({ heightAt, road = null, roads = [], tieDowns = [] }) {
  const { geometry, index, triangles, surface } = pavingGeometry(heightAt, { roads, tieDowns });
  const uniforms = { ...fallback(), ...road?.uniforms };
  const { SCENIC_PHOTO, ROAD_AERIAL, WASHINGTON_CROSSINGS, ...defines } = road?.defines ?? {};
  const material = new THREE.ShaderMaterial({
    name: 'airfield-paving', defines, uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Airfield paving';
  // Before the terrain: the lawn shader never runs for the acres under the slabs.
  mesh.renderOrder = -1;
  mesh.matrixAutoUpdate = false;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    MAT_CLOCK.value = performance.now() / 1000;
    matCollectLights(renderer, scene, camera);
  };
  const vergeMaterial = new THREE.ShaderMaterial({
    name: 'airfield-verge', uniforms, vertexShader: VERGE_VERTEX, fragmentShader: VERGE_FRAGMENT, transparent: true, depthWrite: false,
  });
  const worn = vergeGeometry(index, heightAt, surface, roads);
  const verge = new THREE.Mesh(worn.geometry, vergeMaterial);
  verge.name = 'Pavement edges';
  verge.matrixAutoUpdate = false;
  return {
    mesh, verge, triangles: triangles + worn.geometry.attributes.position.count / 3,
    update: nearRun(verge, worn.pieces, VERGE_RANGE, ORIGIN[0], ORIGIN[1]),
    dispose() {
      for (const o of [mesh, verge]) {
        o.geometry.dispose();
        o.material.dispose();
      }
    },
  };
}
