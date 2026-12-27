// What stands wholly behind buildings is not drawn. On a town street four fifths of everything beyond 200 m is out of
// sight behind the nearest houses and shops, and all of it still went through the graphics chip.
//
// Around the camera the outlook is cut into BINS directions. For each, the buildings on screen say how high a line of
// sight has to climb to clear them (its slope: metres up per metre along the ground). A box is hidden when it is farther
// away than those buildings and its highest corner stays below that slope in every direction it covers. No picture can
// change by it: a building counts only while it is drawn, as far as its own triangles were found to leave no gap
// (wallOf), and everything is rounded towards "in sight".
import { Mesh, StaticDrawUsage, Vector3 } from 'three';
import { finish } from './stream-work.js';

const BINS = 1024, TURN = 2 * Math.PI;
/** A building hides what is farther away than the end of the ring it is in (m). */
const RINGS = [45, 80, 130, 200, 300];
/** The outlook serves until the camera has moved this far (m); outlines are drawn in by as much. */
const SLACK = 0.5;
/** So close to a wall the camera can look through it: the near plane cuts it open. */
const TOO_CLOSE = 1.2;
/** Room for what sways or is lifted by a shader (m). */
const SPARE = 0.6;
/** How a building is looked through: this many directions, and squares this wide (m), at most COLUMNS side by side. */
const DIRECTIONS = 18, SQUARE = 0.45, COLUMNS = 64, ROWS = 24;
/** What may count as closed, best first: [drawn in at both ends (m), share of the height up to the lowest eaves]. */
const TRIES = [[0.15, 1], [0.7, 1], [0.7, 0.7], [1.5, 0.7], [1.5, 0.45]];
/** Between the ground and the foot of a wall: squares this high (m). */
const FOOT = 0.15;

/** Not Math.hypot: that packs every number it is given on the heap, a few hundred kB a frame here. */
const length = (x, z) => Math.sqrt(x * x + z * z);

const open = new Uint8Array(COLUMNS * ROWS), floor = new Float32Array(COLUMNS);
/**
 * Whether no level line in direction `a` gets through the triangles between `lo` and `hi` across it, `y0` and `y1` up.
 * `rim`, the ground along the outline [x, y, z, ...], stops a line as well: under a wall that ends above it one looks through.
 */
function closed(pos, idx, cx, cz, a, lo, hi, y0, y1, rim = null) {
  const nx = Math.cos(a), nz = Math.sin(a), columns = Math.min(COLUMNS, Math.ceil((hi - lo) / SQUARE)), rows = Math.min(ROWS, Math.ceil((y1 - y0) / (rim ? FOOT : SQUARE)));
  const w = (hi - lo) / columns, h = (y1 - y0) / rows;
  let left = columns * rows;
  open.fill(1, 0, left);
  if (rim) {
    floor.fill(-Infinity, 0, columns);
    for (let i = 0; i < rim.length; i += 3) {
      const c = Math.floor(((rim[i] - cx) * nx + (rim[i + 2] - cz) * nz - lo) / w);
      if (c >= 0 && c < columns && rim[i + 1] > floor[c]) floor[c] = rim[i + 1];
    }
    for (let c = 0; c < columns; c++) for (let r = 0; r < rows && y0 + (r + 0.5) * h <= floor[c]; r++) { open[r * columns + c] = 0; left--; }
    if (!left) return true;
  }
  for (let i = 0; i < idx.length; i += 3) {
    const A = idx[i] * 3, B = idx[i + 1] * 3, C = idx[i + 2] * 3;
    // In squares, so that a square's middle is at a whole number.
    const ax = ((pos[A] - cx) * nx + (pos[A + 2] - cz) * nz - lo) / w - 0.5, bx = ((pos[B] - cx) * nx + (pos[B + 2] - cz) * nz - lo) / w - 0.5, dx = ((pos[C] - cx) * nx + (pos[C + 2] - cz) * nz - lo) / w - 0.5;
    const c0 = Math.max(0, Math.ceil(Math.min(ax, bx, dx))), c1 = Math.min(columns - 1, Math.floor(Math.max(ax, bx, dx)));
    if (c0 > c1) continue;
    const ay = (pos[A + 1] - y0) / h - 0.5, by = (pos[B + 1] - y0) / h - 0.5, dy = (pos[C + 1] - y0) / h - 0.5;
    const r0 = Math.max(0, Math.ceil(Math.min(ay, by, dy))), r1 = Math.min(rows - 1, Math.floor(Math.max(ay, by, dy)));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const k = r * columns + c;
      if (!open[k]) continue;
      const e = (bx - ax) * (r - ay) - (by - ay) * (c - ax), f = (dx - bx) * (r - by) - (dy - by) * (c - bx), g = (ax - dx) * (r - dy) - (ay - dy) * (c - dx);
      if (e >= 0 && f >= 0 && g >= 0 || e <= 0 && f <= 0 && g <= 0) { open[k] = 0; left--; }
    }
    if (!left) return true;
  }
  return false;
}

/**
 * A building as something to hide behind: [top, drawn in at the ends, x, z, x, z, ...], or null when one can see
 * through it. Read from the triangles drawn for it (`pos`, `idx`), whatever its data say: outlines come from roofs, and
 * walls stand further in, end lower or are missing (canopies, porches, ruins). Pauses after each direction.
 */
export function* wallSteps(b, { pos, idx }, ground) {
  const { poly } = b, n = poly.length;
  let base = -Infinity, low = Infinity, high = b.height, cx = 0, cz = 0;
  for (const [x, z] of poly) { const y = ground(x, z); base = Math.max(base, y); low = Math.min(low, y); cx += x / n; cz += z / n; }
  for (const part of b.roofParts ?? []) if (part.eave < high) high = part.eave;
  if (!(high > 2)) return null;
  const rim = [];
  for (let i = 0; i < n; i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % n], steps = Math.ceil(Math.hypot(bx - ax, bz - az) / (SQUARE * 0.9)) || 1;
    for (let k = 0; k < steps; k++) { const x = ax + (bx - ax) * k / steps, z = az + (bz - az) * k / steps, y = ground(x, z); rim.push(x, y, z); if (y < low) low = y; }
  }
  yield;
  tries: for (const [inset, share] of TRIES) {
    const top = low + high * share - 0.2;
    if (top < base + 1.2) continue;
    for (let k = 0; k < DIRECTIONS; k++) {
      const a = (k + 0.37) * Math.PI / DIRECTIONS, nx = Math.cos(a), nz = Math.sin(a);
      let lo = Infinity, hi = -Infinity;
      for (const [x, z] of poly) { const s = (x - cx) * nx + (z - cz) * nz; if (s < lo) lo = s; if (s > hi) hi = s; }
      if (hi - lo < 2 * inset + 1) continue tries;
      if (!closed(pos, idx, cx, cz, a, lo + inset, hi - inset, base + 0.3, top) || !closed(pos, idx, cx, cz, a, lo + inset, hi - inset, low, base + 0.3, rim)) { yield; continue tries; }
      yield;
    }
    return [top, inset, ...poly.flat()];
  }
  return null;
}

/** The same at once. */
export const wallOf = (b, drawn, ground) => finish(wallSteps(b, drawn, ground));

const lot = new Float64Array(5); // the box being asked about

export class Outlook {
  constructor() {
    this.slopes = RINGS.map(() => new Float32Array(BINS));
    this.eye = { x: 0, y: 0, z: 0 };
    this.at = { x: Infinity, y: 0, z: 0 };
    this.version = -1;
  }

  /** Look from (x, y, z). `walls(x, z, reach)` lists what can hide something there; asked again when `version` changes. */
  look(x, y, z, version, walls) {
    const { eye } = this;
    eye.x = x; eye.y = y; eye.z = z;
    const { at } = this;
    if (version === this.version && (x - at.x) ** 2 + (y - at.y) ** 2 + (z - at.z) ** 2 <= SLACK * SLACK) return;
    this.version = version;
    at.x = x; at.y = y; at.z = z;
    for (const ring of this.slopes) ring.fill(-Infinity);
    const near = walls(x, z, RINGS.at(-1));
    for (let i = 0; i < near.length; i++) this.add(near[i]);
    for (let r = 1; r < RINGS.length; r++) {
      const inner = this.slopes[r - 1], ring = this.slopes[r];
      for (let k = 0; k < BINS; k++) if (inner[k] > ring[k]) ring[k] = inner[k];
    }
  }

  add(wall) {
    const { x, y, z } = this.at, n = wall.length;
    let far = 0, near = Infinity, first = 0, last = 0, lo = 0, hi = 0, turned = 0;
    for (let i = 2; i < n; i += 2) {
      const dx = wall[i] - x, dz = wall[i + 1] - z, d = length(dx, dz), a = Math.atan2(dx, -dz);
      if (d > far) far = d;
      const j = i + 2 < n ? i + 2 : 2, ex = wall[j] - wall[i], ez = wall[j + 1] - wall[i + 1], l = ex * ex + ez * ez;
      const t = l ? Math.max(0, Math.min(1, -(dx * ex + dz * ez) / l)) : 0;
      near = Math.min(near, length(dx + ex * t, dz + ez * t));
      if (i === 2) first = last = a;
      let turn = a - last;
      if (turn > Math.PI) turn -= TURN; else if (turn < -Math.PI) turn += TURN;
      turned += turn; last = a;
      if (turned < lo) lo = turned;
      if (turned > hi) hi = turned;
    }
    if (near < TOO_CLOSE || hi - lo > 3.1) return; // hi - lo: a full turn when the camera is inside the outline
    let r = 0; // no function here: it would keep `far` on the heap
    while (r < RINGS.length && far + SLACK > RINGS[r]) r++;
    if (r === RINGS.length) return;
    const drop = wall[0] - y - SLACK, slope = drop / (drop > 0 ? far + SLACK : near - SLACK);
    const off = Math.asin(Math.min(1, (SLACK + wall[1]) / near)), ring = this.slopes[r];
    const end = Math.floor((first + hi - off) / TURN * BINS);
    for (let k = Math.ceil((first + lo + off) / TURN * BINS); k < end; k++) if (ring[k & BINS - 1] < slope) ring[k & BINS - 1] = slope;
  }

  /** Whether nothing of the box (up to `y1`) can be seen. */
  hides(x0, z0, x1, z1, y1) {
    lot[0] = x0; lot[1] = z0; lot[2] = x1; lot[3] = z1; lot[4] = y1; // small enough to be compiled into its caller: no numbers on the heap
    return this.hidesLot();
  }

  hidesLot() {
    const x0 = lot[0], z0 = lot[1], x1 = lot[2], z1 = lot[3], y1 = lot[4], { x, y, z } = this.eye;
    const near = length(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
    let r = RINGS.length - 1;
    while (r >= 0 && RINGS[r] > near) r--;
    if (r < 0) return false;
    const up = y1 + SPARE - y, slope = up / (up > 0 ? near : length(Math.max(x1 - x, x - x0), Math.max(z1 - z, z - z0)));
    const ring = this.slopes[r], mid = Math.atan2((x0 + x1) / 2 - x, z - (z0 + z1) / 2);
    if (ring[Math.floor(mid / TURN * BINS) & BINS - 1] < slope) return false; // most of what is in sight ends here
    let lo = 0, hi = 0;
    for (let i = 0; i < 4; i++) {
      let turn = Math.atan2((i & 1 ? x1 : x0) - x, z - (i & 2 ? z1 : z0)) - mid;
      if (turn > Math.PI) turn -= TURN; else if (turn < -Math.PI) turn += TURN;
      if (turn < lo) lo = turn;
      if (turn > hi) hi = turn;
    }
    const end = Math.floor((mid + hi) / TURN * BINS);
    for (let k = Math.floor((mid + lo) / TURN * BINS); k <= end; k++) if (ring[k & BINS - 1] < slope) return false;
    return true;
  }
}

const outlook = new Outlook();
let looking = false;

/** For a part of a mesh in world coordinates (city-batches.js): a Box3 nobody can see in the picture being drawn. */
export const hiddenBox = box => looking && outlook.hides(box.min.x, box.min.z, box.max.x, box.max.z, box.max.y);

/** For anything round: a sphere in world coordinates. */
export const hiddenBall = (x, y, z, r) => looking && outlook.hides(x - r, z - r, x + r, z + r, y + r);

const inFrustum = Mesh.prototype.intersectsFrustum, boxes = new WeakMap(), centre = new Vector3();
/** Ground tiles leave this much room in their spheres (m). */
const ROOM = 4;
/**
 * The box around a mesh that stands straight in the world, or null where only its sphere is to be trusted: corners that
 * change, or that a shader puts somewhere else (crops, flags, grass). There the sphere set by hand doesn't fit the corners.
 */
function boxOf(mesh) {
  const { geometry } = mesh, m = mesh.matrixWorld.elements, { position } = geometry.attributes, sphere = geometry.boundingSphere;
  if (mesh.isInstancedMesh || mesh.isSkinnedMesh || geometry.isInstancedBufferGeometry || m[0] !== 1 || m[5] !== 1 || m[10] !== 1) return null;
  let known = boxes.get(geometry);
  if (known?.sphere !== sphere || known.radius !== sphere.radius || known.version !== position.version) {
    boxes.set(geometry, known = { sphere, radius: sphere.radius, version: position.version, box: null });
    if (position.usage !== StaticDrawUsage) return null;
    if (!geometry.boundingBox && position.array?.length >= 3 * position.count && position.count < 60000) geometry.computeBoundingBox(); // else it is on the chip only
    const box = geometry.boundingBox;
    if (!box) return null;
    const off = box.getCenter(centre).distanceTo(sphere.center) + Math.max(0, sphere.radius - box.min.distanceTo(box.max) / 2);
    if (off < 0.01) known.box = box;
    else if (off < ROOM && sphere.radius > 5 * ROOM) known.box = box.clone().expandByScalar(off);
  }
  return known.box;
}
/** Drawn through walls on purpose: marks and rings. */
const throughWalls = material => Array.isArray(material) ? material.some(throughWalls) : !material.depthTest;
function inSight(frustum) {
  if (!inFrustum.call(this, frustum)) return false;
  if (!looking || throughWalls(this.material)) return true;
  const m = this.matrixWorld.elements, box = boxOf(this);
  if (box) return !outlook.hides(box.min.x + m[12], box.min.z + m[14], box.max.x + m[12], box.max.z + m[14], box.max.y + m[13]);
  const { center: { x, y, z }, radius } = this.boundingSphere ?? this.geometry.boundingSphere, r = radius * this.matrixWorld.getMaxScaleOnAxis();
  return !hiddenBall(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], r);
}

/** Leaves out of the pictures of `scene` through `camera` what stands behind buildings. Mirrors look elsewhere and draw everything. */
export function hideBehindBuildings(scene, camera, version, walls) {
  Mesh.prototype.intersectsFrustum = inSight;
  scene.onBeforeRender = (_renderer, _scene, through) => {
    looking = through === camera;
    if (looking) { const m = camera.matrixWorld.elements; outlook.look(m[12], m[13], m[14], version(), walls); }
  };
  scene.onAfterRender = () => { looking = false; };
}
