// Wounds that stay on the body part they hit, and blood that soaks outward into the clothing.
// People (people.js) draws everyone as instanced parts; a wounded person is found each frame
// by their torso instance (nearest to where they were), and every wound is stored in that
// part's own surface coordinates (angle around, height along), so it rides the torso, head,
// arms and legs through walking, falls and getting up. Read-only on people.js: it only reads
// the instance matrices People already uploads. Children (small people) never show wounds.
// The local player's wounds are kept while the avatar is out of sight and are shared with the
// interior being visited (CARRIED), so blood stays on their clothes until they heal or change.
import * as THREE from 'three';
import { goreArt, goreMaterial, goreBatch } from './gore-art.js';
import { shadeOutdoorInstances } from './canopy-shadows.js';
import { TORSO_SECTIONS } from './person-shapes.js';

const MAX_WOUNDS = 120;
const PER_OWNER = 14;
const MAX_OWNERS = 32;
const SOAK_PER_WOUND = 5;
const LOST_AFTER = 1.5; // seconds unseen before a person's wounds are dropped
const NECK_Y = .56, UPPER_ARM = .3, FOREARM = .25, THIGH = .42, SHIN = .43;
const CHILD_SCALE = .85; // People draws adults at 0.9 to 1.09 scale
const HAND = .05; // metres past the wrist to the middle of the hand

/** The local player's wounds, written by the street's GoreWounds and mirrored indoors. */
const CARRIED = { list: [], version: 0, owner: null };

const isDown = (b) => b?.state === 'down' || b?.mode === 'down';

// Torso cross-sections drawn by person-shapes.js (height, half-width, half-depth, front offset).
const TORSO = TORSO_SECTIONS;
const HEAD = { cy: NECK_Y + .19, cz: -.005, rx: .086, ry: .118, rz: .1 };
const LIMB = {
  upperArm: { length: UPPER_ARM, r: .062, pair: true },
  forearm: { length: FOREARM, r: .043, pair: true },
  thigh: { length: THIGH, r: .083, pair: true },
  shin: { length: SHIN, r: .058, pair: true },
};
const PARTS = ['torso', 'head', 'upperArm', 'forearm', 'thigh', 'shin'];
// combat.js body parts to the parts drawn.
const HINT = { head: ['head'], torso: ['torso'], arm: ['upperArm', 'forearm'], legs: ['thigh', 'shin'], leg: ['thigh', 'shin'] };

// torsoGeometry squares off the low hem toward the corners: depth * (1 + .65 hem sin^2 a).
const hem = (i) => Math.max(0, 1 - i * .24);

/** Half width, half depth, front offset and hem squaring of the torso at height y. */
function torsoAt(y, out) {
  if (y <= TORSO[0][0]) { out[0] = TORSO[0][1]; out[1] = TORSO[0][2]; out[2] = TORSO[0][3] ?? 0; out[3] = hem(0); return out; }
  for (let i = 1; i < TORSO.length; i++) {
    const b = TORSO[i];
    if (y > b[0]) continue;
    const a = TORSO[i - 1], s = (y - a[0]) / (b[0] - a[0]);
    out[0] = a[1] + (b[1] - a[1]) * s; out[1] = a[2] + (b[2] - a[2]) * s; out[2] = (a[3] ?? 0) + ((b[3] ?? 0) - (a[3] ?? 0)) * s;
    out[3] = hem(i - 1) + (hem(i) - hem(i - 1)) * s;
    return out;
  }
  const last = TORSO.at(-1);
  out[0] = last[1]; out[1] = last[2]; out[2] = last[3] ?? 0; out[3] = 0;
  return out;
}

const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/**
 * The torso joint's reshaping (person-material.js VERTEX_SHAPE: belly, bust, hips, muscle, the
 * per-instance aBody), added to local point q so wounds sit on the body as it is drawn.
 */
export function bodyShift(q, shape) {
  const [belly, bustK, hips, muscle] = shape;
  if (!belly && !bustK && !hips && !muscle) return q;
  const front = smooth(-.03, .08, -q.z), side = q.x < 0 ? -1 : 1;
  const fat = Math.max(belly, 0), bs = .12 + .04 * fat, by = (q.y - .15 + .03 * fat) / bs;
  const b = belly * Math.exp(-by * by);
  const centre = (.35 + .65 * Math.exp(-q.x * q.x / .014)) * front;
  let dx = side * b * .011 * smooth(.06, .16, Math.abs(q.x)), dy = 0, dz = -b * .036 * centre;
  const sy = (q.y - .37) / .055, sx = (Math.abs(q.x) - .082) / .055;
  const bust = bustK * front * Math.exp(-sy * sy - sx * sx);
  dz -= bust * .034; dy -= bust * .006;
  const hipBand = smooth(.17, -.03, q.y), wy = (q.y - .215) / .075;
  dx += q.x * hips * (.1 * hipBand - .06 * Math.exp(-wy * wy));
  dz += hips * .014 * hipBand * smooth(0, .09, q.z);
  const cy = (q.y - .4) / .075, chest = muscle * Math.exp(-cy * cy);
  dz -= chest * .012 * front; dx += q.x * chest * .05;
  dy += muscle * .011 * smooth(.5, .575, q.y) * Math.exp(-q.x * q.x / .012);
  q.x += dx; q.y += dy; q.z += dz;
  return q;
}

const hash = (n) => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };

/**
 * Local surface point, tangent around and tangent along for a part at (u, v):
 * torso and limbs: u = angle around (0 faces front, -Z), v = height; head: u = angle, v = elevation.
 */
function surface(part, u, v, pos, around, along, shape = null) {
  if (part === 'torso') {
    const r = torsoAt(v, surface.r), su = Math.sin(u), cu = Math.cos(u), k = .65 * r[3], z = r[2] - r[1] * cu;
    pos.set(r[0] * su, v, z * (1 + k * su * su));
    around.set(r[0] * cu, 0, r[1] * su * (1 + k * su * su) + z * 2 * k * su * cu);
    along.set(0, 1, 0);
    if (shape && (shape[0] || shape[1] || shape[2] || shape[3])) {
      // The reshaped surface tilts over a belly or bust: take its tangents from neighbours.
      const e = .02, q = surface.q;
      bodyShift(pos, shape);
      torsoPoint(u + e, v, shape, q[0]); torsoPoint(u - e, v, shape, q[1]);
      around.subVectors(q[0], q[1]).multiplyScalar(.5 / e);
      torsoPoint(u, v + e, shape, q[0]); torsoPoint(u, v - e, shape, q[1]);
      along.subVectors(q[0], q[1]).multiplyScalar(.5 / e);
    }
  } else if (part === 'head') {
    const ce = Math.cos(v), se = Math.sin(v);
    pos.set(HEAD.rx * ce * Math.sin(u), HEAD.cy + HEAD.ry * se, HEAD.cz - HEAD.rz * ce * Math.cos(u));
    around.set(HEAD.rx * Math.cos(u), 0, HEAD.rz * Math.sin(u));
    along.set(-HEAD.rx * se * Math.sin(u), HEAD.ry * ce, HEAD.rz * se * Math.cos(u));
  } else {
    const r = LIMB[part].r;
    pos.set(r * Math.sin(u), v, -r * Math.cos(u));
    around.set(r * Math.cos(u), 0, r * Math.sin(u));
    along.set(0, 1, 0);
  }
}
surface.r = [0, 0, 0, 0];
surface.q = [new THREE.Vector3(), new THREE.Vector3()];

function torsoPoint(u, v, shape, out) {
  const r = torsoAt(v, torsoPoint.r), su = Math.sin(u);
  return bodyShift(out.set(r[0] * su, v, (r[2] - r[1] * Math.cos(u)) * (1 + .65 * r[3] * su * su)), shape);
}
torsoPoint.r = [0, 0, 0, 0];

/** Ray (local origin o, local direction d, unnormalised) against a part: [tNear, tFar] or null. */
function intersect(part, o, d) {
  let a, b, c, lo = -Infinity, hi = Infinity;
  if (part === 'head') {
    const ox = o.x / HEAD.rx, oy = (o.y - HEAD.cy) / HEAD.ry, oz = (o.z - HEAD.cz) / HEAD.rz;
    const dx = d.x / HEAD.rx, dy = d.y / HEAD.ry, dz = d.z / HEAD.rz;
    a = dx * dx + dy * dy + dz * dz; b = 2 * (ox * dx + oy * dy + oz * dz); c = ox * ox + oy * oy + oz * oz - 1;
  } else {
    let rx, rz, oz = o.z;
    if (part === 'torso') { rx = .196; rz = .122; lo = -.04; hi = .56; } else { rx = rz = LIMB[part].r; lo = -LIMB[part].length; hi = 0; }
    const ox = o.x / rx; oz /= rz;
    const dx = d.x / rx, dz = d.z / rz;
    a = dx * dx + dz * dz; b = 2 * (ox * dx + oz * dz); c = ox * ox + oz * oz - 1;
  }
  if (!(a > 1e-12)) return null;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const t0 = (-b - s) / (2 * a), t1 = (-b + s) / (2 * a);
  if (part !== 'head') {
    const y0 = o.y + d.y * t0;
    if (!(y0 >= lo && y0 <= hi)) return null;
  }
  return t1 > 0 ? [t0, t1] : null;
}

/** Surface coordinates (u, v) of a local point on a part. */
function coords(part, p, out) {
  if (part === 'head') {
    const x = p.x / HEAD.rx, y = (p.y - HEAD.cy) / HEAD.ry, z = (p.z - HEAD.cz) / HEAD.rz;
    out[0] = Math.atan2(x, -z);
    out[1] = Math.atan2(y, Math.hypot(x, z));
  } else if (part === 'torso') {
    out[1] = Math.max(-.03, Math.min(.55, p.y));
    const r = torsoAt(out[1], surface.r);
    out[0] = Math.atan2(p.x / r[0], -(p.z - r[2]) / r[1]);
  } else {
    out[0] = Math.atan2(p.x, -p.z);
    out[1] = Math.max(-LIMB[part].length + .02, Math.min(-.02, p.y));
  }
  return out;
}

export class GoreWounds {
  /**
   * @param {THREE.Object3D} parent
   * @param {{people?: object, shadows?: object, weather?: object, random?: () => number,
   *   onDrip?: (x: number, y: number, z: number, vx: number, vz: number, time: number, size: number) => void}} [o]
   */
  constructor(parent, { people = null, shadows = null, weather = null, random = Math.random, onDrip = null,
    player = null, mirror = false } = {}) {
    this.people = people;
    this.random = random;
    this.onDrip = onDrip;
    // player: () => the local player's body. mirror: draw the wounds the street recorded (indoors).
    this.player = typeof player === 'function' ? player : null;
    this.mirror = mirror && !!this.player;
    this.carried = -1;
    this.owners = [];
    this.wounds = [];
    this._shape = [0, 0, 0, 0];
    this._hs = { part: 'torso', side: 1, lateral: 0, height: .5, weight: 0, hand: 0 };
    const art = goreArt();
    // Cloth and skin: moist but never mirror-glossy (a glossy flat decal flashes white in the sun).
    const flesh = goreMaterial({ map: art.wound, roughness: .62, wet: .42, nudge: .024 });
    const soak = goreMaterial({ map: art.soak, roughness: .86, wet: .55, nudge: .022 });
    for (const m of [flesh, soak]) shadeOutdoorInstances(m, shadows, weather);
    this.holes = goreBatch('gore-wounds', new THREE.PlaneGeometry(1, 1), flesh, MAX_WOUNDS);
    this.soaks = goreBatch('gore-soak', new THREE.PlaneGeometry(1, 1), soak, MAX_WOUNDS * SOAK_PER_WOUND);
    this.holes.renderOrder = 2;
    this.soaks.renderOrder = 1;
    parent.add(this.soaks, this.holes);
    // Scratch, reused every frame.
    this._m = new THREE.Matrix4();
    this._inv = new THREE.Matrix4();
    this._o = new THREE.Vector3();
    this._d = new THREE.Vector3();
    this._p = new THREE.Vector3();
    this._a = new THREE.Vector3();
    this._b = new THREE.Vector3();
    this._n = new THREE.Vector3();
    this._x = new THREE.Vector3();
    this._y = new THREE.Vector3();
    this._w = new THREE.Vector3();
    this._t = new THREE.Matrix4();
    this._c = new THREE.Color();
    this._uv = [0, 0];
    this.last = 0;
  }

  get count() { return this.wounds.length; }

  // ---- finding people -------------------------------------------------------------------

  #torso() {
    const t = this.people?.parts?.torso;
    return t?.isInstancedMesh ? t : null;
  }

  /** Nearest torso instance to (x, y, z) within `reach` metres across the ground. */
  #nearest(x, y, z, reach) {
    const torso = this.#torso();
    if (!torso) return -1;
    const a = torso.instanceMatrix.array;
    let best = -1, bestD = reach * reach;
    for (let i = 0; i < torso.count; i++) {
      const o = i * 16;
      const dx = a[o + 12] - x, dz = a[o + 14] - z, dy = a[o + 13] - y;
      if (Math.abs(dy) > 2.2) continue;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  /** The owner's torso shaping (people.js aBody: belly, bust, hips, muscle), or null when plain. */
  #shapeOf(owner) {
    const a = this.#torso()?.geometry.attributes.aBody?.array, o = owner.idx * 4;
    if (!a || owner.idx < 0 || o + 3 >= a.length) return null;
    const s = this._shape;
    s[0] = a[o]; s[1] = a[o + 1]; s[2] = a[o + 2]; s[3] = a[o + 3];
    return s[0] || s[1] || s[2] || s[3] ? s : null;
  }

  #partMatrix(owner, part, side, out) {
    const P = this.people.parts;
    if (part === 'torso' || part === 'head') return out.fromArray(P.torso.instanceMatrix.array, owner.idx * 16);
    const mesh = P[part];
    const j = owner.idx * 2 + side;
    if (!mesh?.isInstancedMesh || j >= mesh.count) return null;
    return out.fromArray(mesh.instanceMatrix.array, j * 16);
  }

  #owner(body, x, y, z, time) {
    for (const o of this.owners) if (body ? o.body === body : !o.body && Math.hypot(o.x - x, o.z - z) < .7) return o;
    const player = !!body && body === this.player?.();
    const idx = this.#nearest(body?.x ?? x, y, body?.z ?? z, player ? .5 : body ? 1.1 : .75);
    if (idx < 0) return null;
    const a = this.#torso().instanceMatrix.array, o = idx * 16;
    // The torso's local up axis carries the person's overall scale (breadth and depth are x/z).
    const scale = Math.hypot(a[o + 4], a[o + 5], a[o + 6]);
    const owner = { body, idx, x: a[o + 12], y: a[o + 13], z: a[o + 14], seen: time, child: scale < CHILD_SCALE,
      bleed: 0, hitAt: time, kill: false, travel: 0, idle: 0, px: a[o + 12], pz: a[o + 14], drips: 0, seed: Math.floor(this.random() * 9973),
      player, hand: 0, handBlood: 0 };
    if (player && !this.mirror) CARRIED.owner = owner;
    if (this.owners.length >= MAX_OWNERS) this.#dropOwner(this.owners.reduce((m, q) => (q.seen < m.seen ? q : m)));
    this.owners.push(owner);
    return owner;
  }

  #dropOwner(owner) {
    if (owner.player && !this.mirror && CARRIED.owner === owner) { CARRIED.owner = null; CARRIED.list = []; CARRIED.version++; }
    const i = this.owners.indexOf(owner);
    if (i >= 0) this.owners.splice(i, 1);
    let live = 0;
    for (const w of this.wounds) if (w.owner !== owner) this.wounds[live++] = w;
    this.wounds.length = live;
  }

  /** The person this body or point belongs to, or null. A child: `{child: true}`. */
  ownerAt(point, body = null, time = 0) {
    const owner = this.#owner(body, point[0], point[1], point[2], time);
    return owner;
  }

  // ---- hits -------------------------------------------------------------------------------

  /**
   * Put wounds on whoever stands at `point`, along the unit shot direction `dir`.
   * @returns {null|{child: true}|{entry: number[], entryNormal: number[], exit: number[]|null, exitNormal: number[]|null, owner: object}}
   */
  hit(point, dir, profile, time, { body = null, pellets = 1, intense = false, part = null } = {}) {
    if (!this.#torso()) return null;
    const owner = this.#owner(body, point[0], point[1], point[2], time);
    if (!owner) return null;
    if (owner.child) return { child: true };
    if (owner.idx < 0) return null;
    owner.bleed = Math.min(1.6, owner.bleed + profile.bleed);
    owner.hitAt = time;
    owner.kill ||= intense;
    // Cast the shot through this person's parts: the part combat.js reported first, then any.
    const hint = HINT[part] ?? null;
    let best = hint ? this.#cast(owner, point, dir, hint) : null;
    best ??= this.#cast(owner, point, dir, PARTS);
    // combat.js tests a capsule a little wider than the drawn body: move the line of the shot
    // onto the nearest reported part so it still goes in (and out) where it was aimed.
    best ??= this.#snap(owner, point, dir, hint ?? PARTS);
    if (!best) {
      const graze = hint?.[0] ?? 'torso';
      const m = this.#partMatrix(owner, graze, 0, this._m);
      this._inv.copy(m).invert();
      const p = this._o.set(...point).applyMatrix4(this._inv);
      coords(graze, p, this._uv);
      best = { part: graze, side: 0, graze: true, u: this._uv[0], v: this._uv[1] };
    }
    const kind = profile.blunt ? 3 : profile.kind === 'shotgun' && pellets > 1 ? 2 : 0;
    const out = { owner, entry: null, entryNormal: null, exit: null, exitNormal: null, part: best.part };
    let u, v;
    if (best.graze) ({ u, v } = best);
    else {
      coords(best.part, this._p.copy(best.d).multiplyScalar(best.t0).add(best.o), this._uv);
      [u, v] = this._uv;
    }
    const scale = best.part === 'head' ? .8 : best.part === 'torso' ? 1 : .75;
    const size = (kind === 2 ? Math.max(.07, profile.spread * 1.6) : profile.wound) * (kind === 3 ? 1.6 : 1);
    this.#add(owner, best.part, best.side, u, v, kind, size, time, profile.bleed * scale, profile.blunt ? .4 : 1);
    if (kind === 2) {
      // Individual pellet holes scattered around the cluster.
      const extra = Math.min(5, Math.max(1, pellets - 2));
      const spread = Math.min(.12, profile.spread * .8) / (best.part === 'head' ? HEAD.rx : .19);
      for (let i = 0; i < extra; i++) {
        this.#add(owner, best.part, best.side, u + (this.random() - .5) * spread * 2,
          v + (this.random() - .5) * Math.min(.16, profile.spread * 1.6), 0, .013, time, profile.bleed * .3, .6);
      }
    }
    out.entry = this.#world(owner, best.part, best.side, u, v, [0, 0, 0], out.entryNormal = [0, 0, 0]);
    // Through and through: the far side of the same part.
    if (!profile.blunt && !best.graze && this.random() < profile.exit) {
      coords(best.part, this._p.copy(best.d).multiplyScalar(best.t1).add(best.o), this._uv);
      const [eu, ev] = this._uv;
      this.#add(owner, best.part, best.side, eu, ev, 1, profile.exitWound, time, profile.bleed * scale * 1.3, 1.25);
      out.exit = this.#world(owner, best.part, best.side, eu, ev, [0, 0, 0], out.exitNormal = [0, 0, 0]);
    }
    return out;
  }

  #cast(owner, point, dir, parts) {
    const ro = this._a.set(point[0] - dir[0] * 1.4, point[1] - dir[1] * 1.4, point[2] - dir[2] * 1.4);
    let best = null;
    for (const part of parts) {
      for (let side = 0; side < (LIMB[part]?.pair ? 2 : 1); side++) {
        const m = this.#partMatrix(owner, part, side, this._m);
        if (!m) continue;
        this._inv.copy(m).invert();
        const o = this._o.copy(ro).applyMatrix4(this._inv);
        const d = this._d.set(ro.x + dir[0], ro.y + dir[1], ro.z + dir[2]).applyMatrix4(this._inv).sub(o);
        const t = intersect(part, o, d);
        if (!t || (best && t[0] >= best.t0)) continue;
        best = { part, side, t0: Math.max(0, t[0]), t1: t[1], o: o.clone(), d: d.clone() };
      }
    }
    return best;
  }

  #snap(owner, point, dir, parts) {
    const ro = this._a.set(point[0] - dir[0] * 1.4, point[1] - dir[1] * 1.4, point[2] - dir[2] * 1.4);
    let best = null, bestMiss = Infinity;
    for (const part of parts) {
      for (let side = 0; side < (LIMB[part]?.pair ? 2 : 1); side++) {
        const m = this.#partMatrix(owner, part, side, this._m);
        if (!m) continue;
        this._inv.copy(m).invert();
        const o = this._o.copy(ro).applyMatrix4(this._inv);
        const d = this._d.set(ro.x + dir[0], ro.y + dir[1], ro.z + dir[2]).applyMatrix4(this._inv).sub(o);
        // Closest approach to the part's axis (or the head's centre), and how far off it passes.
        const cy = part === 'head' ? HEAD.cy : 0, cz = part === 'head' ? HEAD.cz : 0;
        const flat = part !== 'head';
        const dd = flat ? d.x * d.x + d.z * d.z : d.lengthSq();
        if (!(dd > 1e-9)) continue;
        const t = -((o.x) * d.x + (flat ? 0 : (o.y - cy) * d.y) + (o.z - cz) * d.z) / dd;
        const px = o.x + d.x * t, py = o.y + d.y * t, pz = o.z + d.z * t;
        const r = part === 'head' ? HEAD.rx : part === 'torso' ? .19 : LIMB[part].r;
        const lo = part === 'torso' ? -.03 : part === 'head' ? -Infinity : -LIMB[part].length + .02;
        const hi = part === 'torso' ? .55 : part === 'head' ? Infinity : -.02;
        if (flat && (py < lo - .12 || py > hi + .12)) continue;
        const miss = Math.hypot(px, flat ? 0 : py - cy, pz - cz) / r;
        if (miss >= bestMiss || miss > 3.5) continue;
        // Shift the line so it passes at 60% of the radius on the same side.
        const k = .6 / Math.max(miss, .6);
        o.x += (px * k) - px;
        o.z += (cz + (pz - cz) * k) - pz;
        if (!flat) o.y += (cy + (py - cy) * k) - py;
        else if (py < lo || py > hi) o.y += Math.min(hi, Math.max(lo, py)) - py;
        const hit = intersect(part, o, d);
        if (!hit) continue;
        bestMiss = miss;
        best = { part, side, t0: Math.max(0, hit[0]), t1: hit[1], o: o.clone(), d: d.clone() };
      }
    }
    return best;
  }

  #add(owner, part, side, u, v, kind, size, time, bleed, soak) {
    let mine = 0, oldest = -1;
    for (let i = 0; i < this.wounds.length; i++) {
      if (this.wounds[i].owner !== owner) continue;
      if (oldest < 0) oldest = i;
      mine++;
    }
    if (mine >= PER_OWNER) this.wounds.splice(oldest, 1);
    else if (this.wounds.length >= MAX_WOUNDS) this.wounds.shift();
    this.wounds.push({ owner, part, side, u, v, kind, size, born: time, bleed, soak, seed: this.random() * 1000, closed: false, soakFrom: time });
    if (owner.player) this.#publish(owner);
  }

  // The player's wounds, copied for the interiors they visit (only when they change).
  #publish(owner) {
    if (this.mirror) return;
    CARRIED.owner = owner;
    CARRIED.list = this.wounds.filter((w) => w.owner === owner).map(({ owner: _, ...w }) => w);
    CARRIED.version++;
  }

  #playerOwner() {
    const body = this.player?.();
    if (!body) return null;
    for (const o of this.owners) if (o.player) { o.body = body; return o; }
    return null;
  }

  /** The player's wounds close (full health): the holes go and the bleeding stops; the blood stays. */
  heal(body) {
    const o = this.owners.find((q) => q.body === body);
    if (!o) return false;
    let changed = false;
    for (const w of this.wounds) if (w.owner === o && !w.closed) { w.closed = true; changed = true; }
    if (!changed) return false;
    o.bleed = 0;
    o.kill = false;
    if (o.player) this.#publish(o);
    return true;
  }

  /** Clean clothes: closed wounds leave nothing; open ones start soaking the new clothes. */
  changeClothes(body, time) {
    const o = this.owners.find((q) => q.body === body);
    if (!o) return false;
    let live = 0;
    for (const w of this.wounds) {
      if (w.owner === o && w.closed) continue;
      if (w.owner === o) w.soakFrom = time;
      this.wounds[live++] = w;
    }
    this.wounds.length = live;
    o.handBlood = 0;
    if (o.player) this.#publish(o);
    return true;
  }

  /** Every wound on this person goes (a respawn). */
  forget(body) {
    const o = this.owners.find((q) => q.body === body);
    if (o) this.#dropOwner(o);
    return !!o;
  }

  /** World position (and outward normal) of a surface point on an owner's part, from the latest matrices. */
  #world(owner, part, side, u, v, pos, normal) {
    const m = this.#partMatrix(owner, part, side, this._t);
    if (!m) return null;
    surface(part, u, v, this._p, this._a, this._b, this.#shapeOf(owner));
    this._p.applyMatrix4(m);
    this._a.transformDirection(m);
    this._b.transformDirection(m);
    this._n.crossVectors(this._b, this._a).normalize();
    pos[0] = this._p.x; pos[1] = this._p.y; pos[2] = this._p.z;
    if (normal) { normal[0] = this._n.x; normal[1] = this._n.y; normal[2] = this._n.z; }
    return pos;
  }

  /** Where a person's chest is now (for pools under a body), or null. */
  anchor(body) {
    const o = this.owners.find((q) => q.body === body && q.idx >= 0);
    return o ? [o.x, o.y, o.z] : null;
  }

  /**
   * A person's worst open wound: `{part, side, bleed, at, kill}` (part: torso, head, upperArm,
   * forearm, thigh, shin; side 0 left, 1 right) or null. For animation (clutch, limp) and pools.
   */
  worst(body, out = {}) {
    let best = null;
    for (const w of this.wounds) if (w.owner.body === body && (!best || w.bleed > best.bleed)) best = w;
    if (!best) return null;
    out.part = best.part; out.side = best.side; out.bleed = best.owner.bleed; out.at = best.born; out.kill = best.owner.kill;
    return out;
  }

  /**
   * How a living, wounded person should hold themselves (gore-pose.js): `{part, side, lateral,
   * height, weight, hand}` written into `out`, or null. The weight eases in after the flinch and
   * fades over a minute and a half, sooner for a light wound; the player's follows their health
   * and lasts until they heal. `hand` is the hand pressed to the wound (+1 right, -1 left).
   */
  hurt(body, time, out) {
    for (const q of this.owners) if (q.body === body) return this.#hurtState(q, time, out);
    return null;
  }

  #hurtState(o, time, out) {
    if (o.kill || o.child || o.body?._hard || (o.player && isDown(o.body))) return null;
    let best = null;
    for (const w of this.wounds) if (w.owner === o && !w.closed && (!best || w.bleed > best.bleed)) best = w;
    if (!best) return null;
    const age = time - o.hitAt;
    const ease = Math.min(1, Math.max(0, (age - .4) / .6));
    let weight;
    if (o.player) {
      const hp = o.body?.health;
      weight = ease * Math.min(1, Math.max(0, .3 + (Number.isFinite(hp) ? (100 - hp) / 50 : .4)));
    } else weight = ease * Math.min(1, Math.max(0, (90 - age) / 30)) * Math.min(1, .55 + o.bleed);
    if (!(weight > 0)) return null;
    out.part = best.part;
    out.weight = weight;
    if (best.part === 'torso' || best.part === 'head') {
      out.lateral = Math.sin(best.u);
      out.side = out.lateral >= 0 ? 1 : -1;
    } else {
      out.lateral = 1;
      out.side = best.side ? 1 : -1;
    }
    out.height = best.part === 'torso' ? Math.min(1, Math.max(0, best.v / .56)) : .5;
    // The same hand gore-pose.js presses there: the other hand grips a hurt arm, and a wound on the
    // middle of the body takes the right hand across.
    out.hand = best.part === 'upperArm' || best.part === 'forearm' ? -out.side
      : best.part === 'torso' && Math.abs(out.lateral) <= .35 ? 1 : out.side;
    return out;
  }

  /** World position of a person's worst wound now (where a pool starts), written into `out`. */
  source(body, out) {
    let best = null;
    for (const w of this.wounds) if (w.owner.body === body && w.owner.idx >= 0 && (!best || w.bleed > best.bleed)) best = w;
    if (!best) return null;
    return this.#world(best.owner, best.part, best.side, best.u, best.v, out, null);
  }

  // ---- per frame -------------------------------------------------------------------------

  update(time) {
    const dt = Math.min(.25, Math.max(0, time - this.last));
    this.last = time;
    const torso = this.#torso();
    if (!torso) { this.holes.count = this.soaks.count = 0; return; }
    if (this.mirror) this.#mirror(time);
    for (let i = this.owners.length - 1; i >= 0; i--) {
      const o = this.owners[i];
      const gone = o.body && (o.body.state === 'gone');
      let idx;
      if (o.player) {
        // The player's avatar is found where the player is; their wounds wait while it is hidden
        // (a car, an interior, the first-person view).
        const b = o.body;
        idx = gone || !Number.isFinite(b?.x) || !Number.isFinite(b?.z) ? -1 : this.#nearest(b.x, Number.isFinite(b.y) ? b.y + .9 : NaN, b.z, .5);
      } else {
        // Follow the torso from where it was last frame; a ped's own position can sit a metre or
        // more from its torso while it falls and slides.
        idx = gone ? -1 : this.#nearest(o.x, o.y, o.z, .7);
        if (idx < 0 && !gone && o.body) idx = this.#nearest(o.body.x, o.y, o.body.z, 1.8);
      }
      o.idx = idx;
      if (idx < 0) {
        if (!o.player && (time - o.seen > LOST_AFTER || gone)) this.#dropOwner(o);
        continue;
      }
      const a = torso.instanceMatrix.array, k = idx * 16;
      o.px = o.x; o.pz = o.z;
      o.x = a[k + 12]; o.y = a[k + 13]; o.z = a[k + 14];
      o.seen = time;
      if (o.child) continue;
      this.#bleed(o, time, dt);
      // A hand pressed to a wound comes away bloody, and stays that way.
      if (!this.mirror) {
        const h = this.#hurtState(o, time, this._hs);
        if (h && h.weight > .45 && h.hand) { o.hand = h.hand; o.handBlood = Math.min(1, o.handBlood + dt / 3); }
      }
    }
    this.#draw(time);
  }

  // Indoors: the wounds the street recorded on the player, on the avatar drawn here.
  #mirror(time) {
    const src = CARRIED.owner;
    let o = this.#playerOwner();
    if (this.carried !== CARRIED.version) {
      const body = this.player();
      if (!CARRIED.list.length || !body) {
        if (o) this.#dropOwner(o);
        this.carried = CARRIED.version;
        return;
      }
      if (!o) {
        o = this.#owner(body, body.x, Number.isFinite(body.y) ? body.y + .9 : NaN, body.z, time);
        if (!o) return; // not drawn yet: try again next frame
      }
      let live = 0;
      for (const w of this.wounds) if (w.owner !== o) this.wounds[live++] = w;
      this.wounds.length = live;
      for (const c of CARRIED.list) if (this.wounds.length < MAX_WOUNDS) this.wounds.push({ ...c, owner: o });
      this.carried = CARRIED.version;
    }
    if (o && src) {
      o.bleed = src.bleed; o.hitAt = src.hitAt; o.kill = src.kill;
      o.hand = src.hand; o.handBlood = src.handBlood;
    }
  }

  // Drops fall from the lowest fresh wound while the person keeps moving (or slowly while still).
  #bleed(o, time, dt) {
    if (!this.onDrip || !(o.bleed > 0) || !(dt > 0)) return;
    const down = isDown(o.body);
    if (down && o.kill) return; // the pool takes over
    const rate = o.bleed * Math.exp(-(time - o.hitAt) / 55);
    if (rate < .04) return;
    const moved = Math.hypot(o.x - o.px, o.z - o.pz);
    if (moved > 1.5) return; // a teleport or a respawn, not a walk
    o.travel += moved;
    o.idle = moved / dt < .3 ? o.idle + dt : 0;
    const spacing = .22 + .75 * (1 - Math.min(1, rate));
    const wait = 1.8 / (rate + .15);
    let n = 0;
    while ((o.travel >= spacing || o.idle >= wait) && n++ < 3) {
      if (o.travel >= spacing) o.travel -= spacing; else o.idle = 0;
      const w = this.#dripWound(o);
      if (!w) return;
      const p = this.#world(o, w.part, w.side, w.u, w.v, [0, 0, 0], null);
      if (!p) return;
      const vx = (o.x - o.px) / dt * .85, vz = (o.z - o.pz) / dt * .85;
      const r = hash(o.seed + ++o.drips);
      this.onDrip(p[0], p[1] - .05, p[2], vx, vz, time, .009 + .011 * r * Math.min(1, rate + .3));
    }
  }

  #dripWound(o) {
    let best = null;
    for (const w of this.wounds) {
      if (w.owner !== o || w.kind === 3 || w.closed) continue;
      if (!best || w.bleed * (1 + hash(w.seed + o.drips)) > best.bleed) best = w;
    }
    return best;
  }

  #draw(time) {
    const holes = this.holes, soaks = this.soaks;
    let nh = 0, ns = 0;
    const info = holes.userData.goreInfo.array, sinfo = soaks.userData.goreInfo.array;
    for (const w of this.wounds) {
      const o = w.owner;
      if (o.idx < 0 || o.child) continue;
      const m = this.#partMatrix(o, w.part, w.side, this._m);
      if (!m) continue;
      const shape = this.#shapeOf(o);
      const age = Math.max(0, time - w.born);
      // The hole itself.
      // The dark hole is about a third of the decal; the rest is the bruised, bloody rim.
      const hole = Math.max(.032, w.size * 2.4);
      if (!w.closed && this.#decal(m, w.part, w.u, w.v, hole, hole, 0, shape)) {
        holes.setMatrixAt(nh, this._t);
        const c = w.kind === 1 ? this._c.setRGB(.42, .035, .03) : w.kind === 3 ? this._c.setRGB(.36, .08, .07) : this._c.setRGB(.3, .02, .018);
        holes.setColorAt(nh, c);
        const dry = 1 - Math.exp(-age / 70);
        info[nh * 4] = Math.min(1, age * 30 + .3);
        info[nh * 4 + 1] = .9 - .7 * dry;
        info[nh * 4 + 2] = w.kind;
        nh++;
      }
      if (!(w.soak > 0) || ns >= soaks.instanceMatrix.count) continue;
      // Blood wicks outward and runs down the cloth: blots that appear one by one and grow, and on
      // the dead keep spreading for a minute or two.
      const wet = Math.max(0, time - (w.soakFrom ?? w.born));
      const big = o.kill ? 1.6 : 1;
      const spread = 1 + (o.kill ? .6 : .25) * (1 - Math.exp(-wet / 45));
      const base = (w.part === 'torso' ? .15 : w.part === 'head' ? .075 : .09) * w.soak * big * spread * (.65 + .4 * Math.min(1.2, w.bleed));
      const n = w.part === 'torso' ? SOAK_PER_WOUND : w.part === 'head' ? 2 : 3;
      for (let j = 0; j < n && ns < MAX_WOUNDS * SOAK_PER_WOUND; j++) {
        const delay = j * (2 + 2.5 * hash(w.seed + j));
        if (wet < delay) break;
        const grow = 1 - Math.exp(-(wet - delay) / (4 + 4 * j));
        const h1 = hash(w.seed * 1.7 + j), h2 = hash(w.seed * 2.3 + j * 3);
        // Spread sideways a little and downward (along the part, toward the feet) a lot.
        const du = j ? (h1 - .5) * (w.part === 'torso' ? .6 : .9) : 0;
        const dv = j ? -(.035 + .1 * h2) * j * (w.part === 'head' ? .3 : 1) * grow : 0;
        const s = base * (j ? .75 + .35 * h1 : 1) * (.35 + .65 * grow);
        if (!this.#decal(m, w.part, w.u + du, w.v + dv, s, s * (j ? 1.3 : 1), 1, shape)) continue;
        soaks.setMatrixAt(ns, this._t);
        const dry = 1 - Math.exp(-wet / 90);
        soaks.setColorAt(ns, this._c.setRGB(.17 - .08 * dry, .006 + .012 * dry, .008 + .009 * dry));
        sinfo[ns * 4] = .94 * Math.min(1, wet * 4);
        sinfo[ns * 4 + 1] = .7 - .6 * dry;
        sinfo[ns * 4 + 2] = j === 1 || (w.kind === 1 && j === 0) ? 1 : (j + w.kind) % 4;
        ns++;
      }
    }
    // Hands that pressed a wound: blood over the palm and the back of the hand.
    for (const o of this.owners) {
      if (o.idx < 0 || o.child || !o.hand || !(o.handBlood > .05)) continue;
      const m = this.#partMatrix(o, 'forearm', o.hand > 0 ? 1 : 0, this._m);
      if (!m) continue;
      for (let face = -1; face <= 1 && ns < MAX_WOUNDS * SOAK_PER_WOUND; face += 2) {
        this.#handDecal(m, face, .085 + .02 * o.handBlood);
        soaks.setMatrixAt(ns, this._t);
        soaks.setColorAt(ns, this._c.setRGB(.19, .008, .01));
        sinfo[ns * 4] = .9 * Math.min(1, o.handBlood * 1.5);
        sinfo[ns * 4 + 1] = .75;
        sinfo[ns * 4 + 2] = 3;
        ns++;
      }
    }
    holes.count = nh;
    soaks.count = ns;
    for (const mesh of [holes, soaks]) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.userData.goreInfo.needsUpdate = true;
    }
  }

  // A decal over the hand at the end of a forearm, on its palm (face -1) or back (+1), in this._t.
  #handDecal(m, face, size) {
    this._p.set(face * .017, -FOREARM - HAND, -.003).applyMatrix4(m);
    const n = this._n.set(face, 0, 0).transformDirection(m);
    const y = this._y.set(0, 1, 0).transformDirection(m);
    const x = this._x.crossVectors(y, n).normalize();
    y.crossVectors(n, x).normalize();
    this._p.addScaledVector(n, .003);
    const e = this._t.elements, sx = size * .8, sy = size * 1.15;
    e[0] = x.x * sx; e[1] = x.y * sx; e[2] = x.z * sx; e[3] = 0;
    e[4] = y.x * sy; e[5] = y.y * sy; e[6] = y.z * sy; e[7] = 0;
    e[8] = n.x; e[9] = n.y; e[10] = n.z; e[11] = 0;
    e[12] = this._p.x; e[13] = this._p.y; e[14] = this._p.z; e[15] = 1;
  }

  // A decal on a part's surface at (u, v), written to this._t; its +Y runs up the body or the world.
  #decal(m, part, u, v, sx, sy, lift, shape = null) {
    if (part !== 'head' && part !== 'torso') {
      const L = LIMB[part].length;
      if (v < -L || v > 0) return false;
    } else if (part === 'torso' && (v < -.04 || v > .56)) return false;
    surface(part, u, v, this._p, this._a, this._b, shape);
    this._p.applyMatrix4(m);
    this._a.transformDirection(m);
    this._b.transformDirection(m);
    const n = this._n.crossVectors(this._b, this._a).normalize();
    // Up on the surface: world up where the surface is upright, else along the body.
    const y = this._y.set(0, 1, 0).addScaledVector(n, -n.y);
    if (y.lengthSq() < .09) y.copy(this._b).addScaledVector(n, -n.dot(this._b));
    y.normalize();
    const x = this._x.crossVectors(y, n);
    this._p.addScaledVector(n, .002 + lift * .001);
    const e = this._t.elements;
    e[0] = x.x * sx; e[1] = x.y * sx; e[2] = x.z * sx; e[3] = 0;
    e[4] = y.x * sy; e[5] = y.y * sy; e[6] = y.z * sy; e[7] = 0;
    e[8] = n.x; e[9] = n.y; e[10] = n.z; e[11] = 0;
    e[12] = this._p.x; e[13] = this._p.y; e[14] = this._p.z; e[15] = 1;
    return true;
  }

  clear() {
    if (!this.mirror && CARRIED.owner && this.owners.includes(CARRIED.owner)) { CARRIED.owner = null; CARRIED.list = []; CARRIED.version++; }
    this.owners.length = this.wounds.length = 0;
    this.holes.count = this.soaks.count = 0;
    this.carried = -1;
  }

  dispose() {
    for (const mesh of [this.holes, this.soaks]) {
      mesh.removeFromParent();
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
