// Small mapped lots, curbs and painted markings share the streamed street mesh.
import * as THREE from 'three';
import { MAT } from './houses.js';
import { finish } from './stream-work.js';
import { outside } from './kerb-parking.js';

const SURFACES = {
  asphalt: { tint: '#717277', mat: MAT.ASPHALT, lift: 0.064, paving: true },
  concrete: { tint: '#c2bdb3', mat: MAT.WALK_SLAB, lift: 0.089, paving: true },
  gravel: { tint: '#b7af9f', mat: MAT.GRAVEL, lift: 0.058, paving: true },
  'park-chips': { tint: '#8a7360', mat: MAT.GRAVEL, lift: 0.055, paving: true },
  'park-rubber': { tint: '#a49a90', mat: MAT.ASPHALT, lift: 0.055, paving: true },
  kerb: { tint: '#c3bfb6', mat: MAT.CONCRETE, lift: 0.175, paving: true },
  paint: { tint: '#e7e3d8', mat: MAT.PLAIN, lift: 0.087 },
  'stall-paint': { tint: '#dcd6c6', mat: MAT.PARKING_PAINT, lift: 0.121 },
  tactile: { tint: '#9d5b46', mat: MAT.WALK_SLAB, lift: 0.14 },
};

const INSIDE = [[1 / 3, 1 / 3, 1 / 3], [2 / 3, 1 / 6, 1 / 6], [1 / 6, 2 / 3, 1 / 6], [1 / 6, 1 / 6, 2 / 3]];

export function planSurveyedPavement(course, add) {
  const validRing = ring => Array.isArray(ring) && ring.length >= 3
    && ring.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
  for (const row of course.features?.surveyedPavement ?? []) {
    const style = SURFACES[row.material];
    if (!style || !validRing(row.poly) || (row.holes && (!Array.isArray(row.holes) || !row.holes.every(validRing)))) continue;
    const count = row.poly.length;
    const x = row.poly.reduce((sum, p) => sum + p[0], 0) / count;
    const z = row.poly.reduce((sum, p) => sum + p[1], 0) / count;
    add({ ...row, type: 'surveyed-pavement', x, z, paving: style.paving });
  }
}

/** Whether the boxes of two convex shapes share ground. */
function meets(p, q) {
  for (const k of [0, 1]) {
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (const v of p) { a = Math.min(a, v[k]); b = Math.max(b, v[k]); }
    for (const v of q) { c = Math.min(c, v[k]); d = Math.max(d, v[k]); }
    if (b <= c || d <= a) return false;
  }
  return true;
}

// Three times the largest surveyed lot. A shape that would split for ever stops here and lies a little flatter.
const MOST_PIECES = 120000;

export function buildSurveyedPavement(buf, world, item) { finish(pavementSteps(buf, world, item)); }

/** The same, in slices for a lot that streams in: a large one takes 20 to 40 ms. Pauses every 250 pieces. */
export function* pavementSteps(buf, world, item) {
  const style = SURFACES[item.material];
  const lift = item.lift ?? style.lift;
  const colour = new THREE.Color(item.colour ?? style.tint).toArray();
  const at = ([x, z], offset = lift) => [x, world.heightAt(x, z) + offset, z];
  const dist = (a, b) => (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
  // Pieces split at the middle of their edges, so that neighbours share the new corners, and only where the ground
  // bends under an edge: a centimetre for ordinary paving, three for broad lots. Paint and kerbs lie on top of the
  // paving with little room below them, so they keep following the ground in short steps.
  const broadLot = item.venueLot && item.driveable || item.broad;
  const follows = style.paving && item.material !== 'kerb';
  const short = broadLot ? 2.2 : style.paving ? 2.8 : 1.4, long = follows ? 12 : short;
  const bend = broadLot ? 0.033 : 0.01;
  // A long edge can lie flat while two thirds of it crosses a bump, and halving would then swap between the same few
  // shapes for ever: a sliver follows the ground well enough.
  const needsSplit = (a, b, d2, sliver) => {
    if (d2 > long * long) return true;
    if (d2 <= short * short || sliver) return false;
    const n = Math.ceil(Math.sqrt(d2) / 1.4), from = world.heightAt(...a), rise = world.heightAt(...b) - from;
    for (let k = 1; k < n; k++) {
      const f = k / n;
      if (Math.abs(world.heightAt(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f) - from - rise * f) > bend) return true;
    }
    return false;
  };
  // A hollow or a bump can also lie inside a piece whose edges are all straight.
  const bulges = (a, b, c) => {
    const ha = world.heightAt(...a), hb = world.heightAt(...b), hc = world.heightAt(...c);
    return INSIDE.some(([u, v, w]) => Math.abs(world.heightAt(u * a[0] + v * b[0] + w * c[0], u * a[1] + v * b[1] + w * c[1])
      - u * ha - v * hb - w * hc) > 1.5 * bend);
  };
  let pieces = 0;
  // Halve the longest edge that needs it until none does, first half first.
  function* drape(...corners) {
    const left = [corners];
    while (left.length) {
      let [a, b, c] = left.pop();
      const ab = dist(a, b), bc = dist(b, c), ca = dist(c, a);
      const sliver = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 0.1;
      const whole = pieces >= MOST_PIECES;
      let splitAB = !whole && needsSplit(a, b, ab, sliver) ? ab : 0;
      let splitBC = !whole && needsSplit(b, c, bc, sliver) ? bc : 0;
      let splitCA = !whole && needsSplit(c, a, ca, sliver) ? ca : 0;
      if (!whole && !splitAB && !splitBC && !splitCA && !sliver && Math.max(ab, bc, ca) > short * short && bulges(a, b, c)) {
        [splitAB, splitBC, splitCA] = [ab, bc, ca];
      }
      if (++pieces % 250 === 0) yield;
      if (!splitAB && !splitBC && !splitCA) {
        buf.face([at(a), at(c), at(b)], colour, style.mat, [a, c, b]);
        continue;
      }
      if (splitBC > splitAB && splitBC >= splitCA) [a, b, c] = [b, c, a];
      else if (splitCA > splitAB) [a, b, c] = [c, a, b];
      const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
      left.push([mid, b, c], [a, mid, c]);
    }
  }
  // The last `cuts` holes may cross the rim and each other (paving-clear.js): they are cut from the triangles instead.
  const { poly } = item, all = item.holes ?? [], loose = item.cuts ?? 0;
  const holes = all.slice(0, all.length - loose);
  const contour = poly.map(p => new THREE.Vector2(...p));
  const islands = holes.map(ring => ring.map(p => new THREE.Vector2(...p)));
  const faces = THREE.ShapeUtils.triangulateShape(contour, islands);
  const vertices = islands.length ? [contour, ...islands].flat().map(p => p.toArray()) : poly;
  if (!loose) for (const [a, b, c] of faces) yield* drape(vertices[a], vertices[b], vertices[c]);
  else {
    const cuts = all.slice(-loose).flatMap(ring => THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(...p)), [])
      .map(corners => corners.map(i => ring[i])));
    for (const face of faces) {
      let left = [face.map(i => vertices[i])];
      for (const cut of cuts) left = left.flatMap(part => meets(part, cut) ? outside(part, cut) : [part]);
      for (const part of left) for (let i = 2; i < part.length; i++) yield* drape(part[0], part[i - 1], part[i]);
    }
  }

  if (item.material !== 'kerb') return;
  const edge = colour.map(c => c * 0.85);
  for (const [i, a] of poly.entries()) {
    const b = poly[(i + 1) % poly.length];
    const segments = Math.ceil(Math.sqrt(dist(a, b)) / 1.4);
    for (let j = 0; j < segments; j++) {
      const s = j / segments, t = (j + 1) / segments;
      const p = [(1 - s) * a[0] + s * b[0], (1 - s) * a[1] + s * b[1]];
      const q = [(1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]];
      buf.face([at(p, 0.01), at(q, 0.01), at(q), at(p)], edge, style.mat);
    }
  }
}
