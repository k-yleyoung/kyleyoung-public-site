// Blood and gore for free roam: always on, at full detail (there is no setting).
//
// A hit throws blood by weapon, range and body part (gore-profile.js): a handgun round leaves a
// small entry with fine backspatter and a forward spray and red mist out of the exit; a rifle or a
// head shot much more; buckshot peppers at range and tears through up close; fists and cars are
// blunt. Wounds stay on the body part that was hit and soak outward into the clothing
// (gore-wounds.js). Drops fly with drag and gravity (solved in closed form when they are thrown,
// so the frame rate never changes where they land) and leave splats on the ground, on building
// walls and on cars (gore-surfaces.js); bodies slide and leave smears, then a pool grows under them
// at a realistic rate and creeps downhill, glossy with the sky in it while wet and clotting dark
// from the rim inward; people who keep moving drip a trail, and anyone who walks or drives through
// a pool prints it onward (gore-tracks.js). Run-over victims mark the bumper, bonnet and
// windscreen. Indoors a `cast` (interior-combat.js) lets drops mark walls, counters and glass.
// The player's own wounds stay until they heal or change clothes (gore-wounds.js). Everything is
// instanced and pooled with fixed budgets; old marks fade slowly. Nothing allocates per frame.
// No child is ever shown with gore.
import * as THREE from 'three';
import { goreArt, goreMaterial, goreBatch } from './gore-art.js';
import { goreProfile } from './gore-profile.js';
import { GoreWounds } from './gore-wounds.js';
import { wallAlong, vehicleAlong, vehicleRoot, hostVehicles } from './gore-surfaces.js';
import { GoreTracks } from './gore-tracks.js';
import { shadeOutdoorInstances } from './canopy-shadows.js';

export const GORE_BUDGET = Object.freeze({ drops: 900, mist: 260, stains: 1200, pools: 64, smears: 280, spatter: 480, prints: 320, gibs: 240 });
const G = 9.81;
const MAX_FLIGHT = 3;
const LIFT = .018; // metres above the visual floor
// Drawn facades sit up to ~6 cm outside a footprint's edge (siding, trim), so wall decals stand out
// that far from the footprint plane; on flush walls the depth nudge hides the small gap.
const WALL_OUT = .068;
const FADE = 30; // seconds of fading at the end of a mark's life
const LIFE = { drop: 160, speck: 120, trail: 170, spray: 130, smear: 200, pool: 280, lobe: 280, wall: 300, run: 300, car: 200, print: 150, tyre: 170 };
const TRAIL_STEP = .3;
const TRAIL_DRIPS = 6;
const SMEAR_STEP = .42;
const HIT_NONE = 0, HIT_GROUND = 1, HIT_WALL = 2, HIT_CAR = 3, HIT_SURFACE = 4;
// How much a fatal wound bleeds out by where it is: the head and trunk empty fastest.
const POOL_PART = { head: 1.12, torso: 1, arm: .78, legs: .9, leg: .9 };
// Indoors (no weather): the wet film mirrors warm ceiling light.
const ROOM_SKY = { uZenith: { value: new THREE.Color(.56, .53, .48) }, uHorizon: { value: new THREE.Color(.34, .31, .28) },
  uGfxHaze: { value: 0 } }; // no outdoor environment probe indoors

const hash = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
const valid = (p) => Array.isArray(p) && p.length >= 3 && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const isDown = (b) => b?.state === 'down' || b?.mode === 'down';

/** Never gore on a child: any of these marks a minor (no child pedestrians exist today). */
export function isChild(body) {
  if (!body || typeof body !== 'object') return false;
  return body.child === true || body.minor === true || body.kid === true || (Number.isFinite(body.age) && body.age < 18);
}

/** Fixed-capacity instanced batch with stable slots, so settled marks are written once. */
class Slots {
  constructor(mesh) {
    this.mesh = mesh;
    this.capacity = mesh.instanceMatrix.count;
    this.used = new Uint8Array(this.capacity);
    this.free = [];
    this.live = 0;
    this.info = mesh.userData.goreInfo?.array ?? null;
    this.dirty = false;
  }

  take() {
    const mesh = this.mesh;
    while (this.free.length) {
      const i = this.free.pop();
      if (i < mesh.count && !this.used[i]) { this.used[i] = 1; this.live++; return i; }
    }
    if (mesh.count >= this.capacity) return -1;
    const i = mesh.count++;
    this.used[i] = 1;
    this.live++;
    return i;
  }

  release(i) {
    if (!(i >= 0) || !this.used[i]) return;
    this.used[i] = 0;
    this.live--;
    this.mesh.setMatrixAt(i, ZERO);
    if (this.info) this.info[i * 4] = 0;
    this.dirty = true;
    if (i === this.mesh.count - 1) {
      let c = i;
      while (c > 0 && !this.used[c - 1]) c--;
      this.mesh.count = c;
      if (this.free.length > this.capacity) this.free.length = 0;
    } else this.free.push(i);
  }

  clear() {
    this.used.fill(0);
    this.free.length = 0;
    this.live = 0;
    this.mesh.count = 0;
  }

  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    const mesh = this.mesh;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (mesh.userData.goreInfo) mesh.userData.goreInfo.needsUpdate = true;
  }
}

export class HitEffects {
  /**
   * @param {THREE.Object3D} parent
   * @param {(x: number, z: number, y?: number) => number|null} heightAt visual floor (null over water)
   * @param {{random?: () => number, host?: object, people?: object, world?: object,
   *   shadows?: object, weather?: object, player?: () => object|null, walkers?: () => Iterable<object>,
   *   cast?: (ro: number[], rd: number[], max: number) => ({t: number, point: number[], normal: number[],
   *   kind: string, material?: string}|null)}} [o] host: the free-roam game (people, world, vehicles
   *   and their views); player: the local player's body (their wounds persist); walkers: people on
   *   foot who print through pools; cast: a ray against walls, furniture and glass (interiors).
   *   Each part is optional and only adds detail.
   */
  constructor(parent, heightAt, { random = Math.random, host = null, people = host?.people ?? null, world = host?.world ?? null,
    shadows = host?.view?.textures?.canopyShadows ?? null, weather = host?.view?.textures?.weatherUniforms ?? null,
    player = host ? () => host.player ?? null : null, walkers = host ? () => host.systems?.peds?.peds ?? null : null, cast = null } = {}) {
    this.level = 'full';
    this.heightAt = heightAt;
    this.random = random;
    this.host = host;
    this.world = world;
    this.playerOf = typeof player === 'function' ? player : null;
    this.cast = typeof cast === 'function' ? cast : null;
    this._wardrobe = undefined;
    this._down = false;
    this._pools = null;
    this.drops = [];
    this.mists = [];
    this.marks = [];
    this.settling = [];
    this.pending = [];
    this.spareDrops = [];
    this.spareMarks = [];
    this.spareMists = [];
    this.gibBits = [];
    this.gibSpare = [];
    this.profile = {};
    this.frame = 0;
    this.last = 0;
    this.spawned = 0;
    this.roots = new Map();
    this.liveVehicles = new Set();
    this.vehicleCheckAt = 0;
    // Scratch (reused every frame).
    this._dir = new THREE.Vector3();
    this._u = new THREE.Vector3();
    this._w = new THREE.Vector3();
    this._v = new THREE.Vector3();
    this._n = new THREE.Vector3();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._m = new THREE.Matrix4();
    this._m2 = new THREE.Matrix4();
    this._inv = new THREE.Matrix4();
    this._basis = new THREE.Matrix4();
    this._euler = new THREE.Euler();
    this._color = new THREE.Color();
    this._arr = [0, 0, 0];
    this._exit = [0, 0, 0];
    this._hurt = { part: 'torso', side: 1, lateral: 0, height: .5, weight: 0 };
    this._src = [0, 0, 0];
    this._ro = [0, 0, 0];
    this._rd = [0, 0, 0];
    this.up = new THREE.Vector3(0, 1, 0);
    this.transform = new THREE.Object3D();

    const art = goreArt();
    const shade = (m) => { shadeOutdoorInstances(m, shadows, weather); return m; };
    // The wet film mirrors the sky: the shared weather uniforms by reference (uZenith, uHorizon and
    // gfx-sky.js's uGfx* set), so mat-pbr.js's environment hook (gfx-environment.js) reflects the
    // real sky, sun glare, cloud and the town's night glow, as the wet roads do. Indoors, the room.
    const sky = weather?.uZenith && weather?.uHorizon ? weather : ROOM_SKY;
    const drop = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .14, metalness: 0 });
    this.droplets = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), drop, GORE_BUDGET.drops);
    this.droplets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.droplets.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(GORE_BUDGET.drops * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.droplets.count = 0;
    this.droplets.frustumCulled = false;
    this.droplets.name = 'gore-drops';
    this.mist = goreBatch('gore-mist', new THREE.PlaneGeometry(1, 1), goreMaterial({ map: null, atlas: false, billboard: true, roughness: .9, wet: .9, soft: true }), GORE_BUDGET.mist);
    // Meat, brain and bone chunks thrown out of the worst wounds. They bounce once or twice, lie
    // in the blood and fade after a few minutes. One instanced low-poly mesh, no per-gib objects
    // after warm-up.
    this.gibMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .38, metalness: 0 }), GORE_BUDGET.gibs);
    this.gibMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.gibMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(GORE_BUDGET.gibs * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.gibMesh.count = 0;
    this.gibMesh.frustumCulled = false;
    this.gibMesh.castShadow = true;
    this.gibMesh.receiveShadow = true;
    this.gibMesh.name = 'gore-gibs';
    this.stains = goreBatch('gore-splats', new THREE.PlaneGeometry(1, 1), shade(goreMaterial({ map: art.splat, roughness: .58, wet: .08, gloss: .7, sky, clot: true })), GORE_BUDGET.stains);
    this.pools = goreBatch('gore-pools', new THREE.PlaneGeometry(1, 1), shade(goreMaterial({ map: art.pool, roughness: .5, wet: .03, gloss: 1, sky, clot: true })), GORE_BUDGET.pools);
    this.smears = goreBatch('gore-smears', new THREE.PlaneGeometry(1, 1), shade(goreMaterial({ map: art.smear, roughness: .6, wet: .1, nudge: .012, gloss: .5, sky })), GORE_BUDGET.smears);
    this.spatter = goreBatch('gore-spatter', new THREE.PlaneGeometry(1, 1), shade(goreMaterial({ map: art.splat, roughness: .5, wet: .08, nudge: .015, gloss: .55, sky, clot: true })), GORE_BUDGET.spatter);
    this.prints = goreBatch('gore-prints', new THREE.PlaneGeometry(1, 1), shade(goreMaterial({ map: art.print, roughness: .7, wet: .2, gloss: .35, sky })), GORE_BUDGET.prints);
    this.pools.renderOrder = 1;
    this.stains.renderOrder = this.smears.renderOrder = this.prints.renderOrder = 2;
    this.spatter.renderOrder = 3;
    this.mist.renderOrder = 4;
    for (const mesh of [this.stains, this.pools, this.smears, this.spatter, this.prints, this.droplets]) mesh.receiveShadow = true;
    this.slots = new Map([this.stains, this.pools, this.smears, this.spatter, this.prints, this.mist].map((m) => [m, new Slots(m)]));
    this.slotList = [...this.slots.values()];
    parent.add(this.pools, this.stains, this.smears, this.prints, this.spatter, this.droplets, this.mist, this.gibMesh);
    this.wounds = people ? new GoreWounds(parent, { people, shadows, weather, random, player: this.playerOf, mirror: !host,
      onDrip: (x, y, z, vx, vz, time, size) => this.#drip(x, y, z, vx, vz, time, size) }) : null;
    // Footprints and tyre tracks through wet pools.
    this.tracks = new GoreTracks({
      pools: (out) => this.#wetPools(out),
      place: (kind, x, z, y, angle, strength, tile, time) => this.#print(kind, x, z, y, angle, strength, tile, time),
      walkers: typeof walkers === 'function' ? walkers : null,
      vehicles: host ? () => hostVehicles(host) : null,
      player: this.playerOf,
      dims: (v) => host?.vviews?.dims?.[v.kind] ?? null,
    });
  }

  /** Kept for old callers: gore is always shown at full detail. */
  setLevel() {}

  // ---- hits -------------------------------------------------------------------------------

  /**
   * Blood for one hit on a person.
   * @param {number[]} point where the hit landed
   * @param {number[]|null} from where it came from (the muzzle, or a car's approach)
   * @param {number} time seconds
   * @param {{intense?: boolean, body?: object, light?: boolean, weapon?: string, part?: string,
   *   dir?: number[], distance?: number, damage?: number, pellets?: number, vehicle?: object,
   *   speed?: number, child?: boolean}} [o] intense: a kill (a pool follows); body: the ped
   *   (wounds follow it, pools form under it); part: head | torso | arm | legs.
   */
  burst(point, from, time, o = {}) {
    if (!valid(point) || !Number.isFinite(time)) return;
    const { intense = false, light = false, part = null, vehicle = null } = o;
    let body = o.body ?? null;
    if (!body && this.playerOf) {
      // A hit on the local player (the police, another player): their own wounds, kept until healed.
      const me = this.playerOf();
      if (me && Number.isFinite(me.x) && Math.hypot(point[0] - me.x, point[2] - me.z) < 1.1
        && (!Number.isFinite(me.y) || (point[1] > me.y - .3 && point[1] < me.y + 2.3))) body = me;
    }
    if (o.child || isChild(body)) return;
    const random = this.random;
    const d = this._dir;
    if (valid(o.dir)) d.set(o.dir[0], o.dir[1], o.dir[2]);
    else if (valid(from)) d.set(point[0] - from[0], point[1] - from[1], point[2] - from[2]);
    else { const a = random() * Math.PI * 2; d.set(Math.cos(a), 0, Math.sin(a)); }
    if (!(d.lengthSq() > 1e-8)) d.set(1, 0, 0);
    d.normalize();
    const distance = Number.isFinite(o.distance) ? o.distance
      : valid(from) ? Math.hypot(point[0] - from[0], point[1] - from[1], point[2] - from[2]) : 8;
    const weapon = o.weapon ?? (light ? 'fist' : vehicle ? 'vehicle' : undefined);
    let pellets = o.pellets;
    if (!Number.isFinite(pellets)) pellets = weapon === 'shotgun' && Number.isFinite(o.damage) ? clamp(Math.round(o.damage / 9), 1, 8) : 8;
    const speed = Number.isFinite(o.speed) ? o.speed : Math.abs(vehicle?.speed ?? 0);
    const pr = goreProfile(weapon, { distance, intense, light, speed, pellets, part }, this.profile);
    const dir = this._arr;
    dir[0] = d.x; dir[1] = d.y; dir[2] = d.z;
    const wound = this.wounds?.hit(point, dir, pr, time, { body, pellets, intense, part }) ?? null;
    if (wound?.child) return;
    const entry = wound?.entry ?? point;
    let exit = wound?.exit ?? null;
    if (!wound && !pr.blunt && random() < pr.exit) {
      const t = part === 'head' ? .17 : part === 'arm' || part === 'legs' || part === 'leg' ? .11 : .26;
      exit = this._exit;
      exit[0] = point[0] + d.x * t; exit[1] = point[1] + d.y * t; exit[2] = point[2] + d.z * t;
    }
    const c0 = this.spawned;
    if (pr.blunt) {
      // Fists and cars: blood thrown along the blow (and up off a bonnet), no exit.
      const up = pr.kind === 'vehicle' ? .35 : .12;
      this.#spray(entry, d.x, d.y + up, d.z, pr.drops, pr.speed, pr.cone, .006, .03 * pr.size, time, 'drop', pr.spread);
      if (pr.mist) this.#mists(entry, d.x * .6, .3, d.z * .6, pr.mist, time, .7);
    } else {
      // Entry: a puff of blood at the hole, fine backspatter toward the shooter, and drops that
      // spray out sideways and fall from the wound.
      this.#spray(entry, -d.x, -d.y + .1, -d.z, pr.back + 2, 2.6, .6, .0025, .006, time, 'speck', 0);
      this.#spray(entry, -d.x * .3, .15, -d.z * .3, pr.drops, 1.6, 1.3, .005, .02 * pr.size, time, 'drop', pr.spread);
      this.#mists(entry, -d.x * .5, .15, -d.z * .5, 2 + Math.ceil(pr.mist * .4), time, .55);
      if (exit) {
        // Exit: the main spray, a jet core and a red mist that carries forward.
        const n = pr.exitDrops;
        this.#spray(exit, d.x, d.y + .06, d.z, Math.ceil(n * .65), pr.exitSpeed, pr.exitCone, .004, .03 * pr.size, time, 'drop', 0);
        this.#spray(exit, d.x, d.y + .04, d.z, Math.ceil(n * .35), pr.exitSpeed * .8, pr.exitCone * 1.5, .0025, .006, time, 'speck', 0);
        this.#mists(exit, d.x, d.y + .05, d.z, pr.exitMist, time, 1);
      } else if (pr.mist) {
        // A round that stays in: a short forward puff from the impact only.
        this.#mists(entry, d.x * .4, .15, d.z * .4, Math.ceil(pr.mist * .5), time, .55);
      }
    }
    const origin = exit ?? entry;
    // Overkill pass: fatal hits, headshots and centre-fire rifle/buckshot wounds throw an arterial
    // fountain, a wide radial red cloud and meat / brain / bone gibs in addition to the normal
    // entry and exit spray above.
    const head = part === 'head';
    if (!pr.blunt) {
      const gore = intense || head || pr.kind === 'shotgun' || pr.kind === 'rifle';
      if (gore) {
        const power = (intense ? 1.35 : 1) * (head ? 1.35 : 1) * (pr.kind === 'rifle' ? 1.25 : pr.kind === 'shotgun' ? 1.15 : .85);
        const fountain = Math.round((intense ? 26 : 13) * power);
        this.#spray(origin, d.x * .65, .9, d.z * .65, fountain, 4.8 * Math.sqrt(power), .72, .004, .038 * pr.size, time, 'drop', 0);
        this.#mists(origin, d.x * .3, .55, d.z * .3, Math.min(18, 7 + Math.round(pr.mist * .5 * power)), time, 1.2);
        if (head || pr.kind === 'shotgun') {
          for (let i = 0; i < 3; i++) this.#mists(origin, (random() - .5) * 1.7, .25 + random() * .55, (random() - .5) * 1.7, 5, time, 1.05);
        }
      }
    }
    this.#gibs(origin, d, pr, time, { part, intense });
    const reach = exit ? pr.reach : pr.blunt ? 1.6 : 1.1;
    const first = this.drops.length - Math.min(this.drops.length, this.spawned - c0);
    this.#resolveWalls(origin, d, reach, first);
    if (this.cast) this.#resolveCast(first);
    if (exit) this.#exitSplash(exit, d, pr, time);
    if (this.host && first < this.drops.length) {
      // Flat list of [drop, generation] so a recycled drop is never mistaken for one of these.
      const list = [];
      for (let i = first; i < this.drops.length; i++) list.push(this.drops[i], this.drops[i].gen);
      this.pending.push({ kind: 'spray', x: origin[0], y: origin[1], z: origin[2], dx: d.x, dy: d.y, dz: d.z, reach, list });
    }
    if (vehicle && speed > 1.5) this.pending.push({ kind: 'runover', vehicle, x: point[0], y: point[1], z: point[2], speed, time });
    // A body on the ground: drag smears, then a pool. A non-lethal knock-down bleeds a little.
    if (intense || body) this.#settle(body, point, d, time, pr, intense);
  }

  // Random directions inside a cone around (dx, dy, dz); radii skewed small.
  #spray(o, dx, dy, dz, count, speed, cone, rMin, rMax, time, kind, spread) {
    if (!(count > 0)) return;
    const random = this.random;
    const d = this._v.set(dx, dy, dz);
    if (!(d.lengthSq() > 1e-8)) d.set(0, 1, 0);
    d.normalize();
    const u = this._u.set(-d.z, 0, d.x);
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
    u.normalize();
    const w = this._w.crossVectors(d, u);
    for (let i = 0; i < count; i++) {
      const p = this.#newDrop();
      if (!p) return;
      const a = cone * Math.sqrt(random()), phi = random() * Math.PI * 2;
      const s = Math.sin(a), c = Math.cos(a);
      const size = random() ** 2.2;
      const v = speed * (.4 + .8 * random()) * (1 - .35 * size);
      const ox = spread ? (random() - .5) * spread : 0, oy = spread ? (random() - .5) * spread : 0;
      p.x = o[0] + u.x * ox; p.y = o[1] + oy; p.z = o[2] + u.z * ox;
      p.vx = (d.x * c + (u.x * Math.cos(phi) + w.x * Math.sin(phi)) * s) * v;
      p.vy = (d.y * c + (u.y * Math.cos(phi) + w.y * Math.sin(phi)) * s) * v;
      p.vz = (d.z * c + (u.z * Math.cos(phi) + w.z * Math.sin(phi)) * s) * v;
      p.r = rMin + (rMax - rMin) * size;
      p.k = kind === 'speck' ? 3.4 : 2.9 - 2.1 * size;
      p.kind = kind;
      p.mark = kind === 'speck' ? random() < .7 : size > .08 || random() < .45;
      this.#launch(p, time);
    }
  }

  #newDrop() {
    if (this.drops.length >= GORE_BUDGET.drops) {
      // The oldest drop gives way (it is about to land anyway).
      const old = this.drops.shift();
      this.spareDrops.push(old);
    }
    const p = this.spareDrops.pop() ?? { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, k: 1, born: 0, end: 0, hit: 0, kind: 'drop',
      mark: false, dark: 0, angle: NaN, floor: 0, wnx: 0, wnz: 0, vehicle: null, lx: 0, ly: 0, lz: 0, lnx: 0, lny: 0, lnz: 0, gen: 0 };
    p.vehicle = null;
    p.angle = NaN;
    p.gen++;
    this.spawned++;
    this.drops.push(p);
    return p;
  }

  // Times a drop's flight: where it meets the floor (solved once, here).
  #launch(p, time) {
    p.born = time;
    p.dark = this.random();
    p.hit = HIT_NONE;
    p.end = MAX_FLIGHT;
    const t = this.#landing(p);
    if (t < p.end) { p.end = t; p.hit = HIT_GROUND; }
  }

  #yAt(p, t) {
    const term = G / p.k;
    return p.y + (p.vy + term) * (-Math.expm1(-p.k * t)) / p.k - term * t;
  }

  #xzAt(p, t, out) {
    const f = -Math.expm1(-p.k * t) / p.k;
    out.x = p.x + p.vx * f;
    out.z = p.z + p.vz * f;
    return out;
  }

  #fallTime(p, h) {
    if (this.#yAt(p, 0) <= h) return .02;
    const term = G / p.k;
    const apex = p.vy > 0 ? Math.log((p.vy + term) / term) / p.k : 0;
    let lo = apex, hi = Math.max(apex * 2, .08);
    while (this.#yAt(p, hi) > h) {
      lo = hi;
      hi *= 2;
      if (hi > MAX_FLIGHT * 2) return Infinity;
    }
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2;
      if (this.#yAt(p, mid) > h) lo = mid; else hi = mid;
    }
    return hi;
  }

  #landing(p) {
    let h = this.heightAt(p.x, p.z, p.y);
    if (!Number.isFinite(h)) return Infinity;
    let t = Infinity;
    for (let i = 0; i < 4; i++) {
      t = this.#fallTime(p, h + .005);
      if (!Number.isFinite(t)) return Infinity;
      const at = this.#xzAt(p, t, this._p);
      const next = this.heightAt(at.x, at.z, p.y);
      if (!Number.isFinite(next)) return Infinity;
      if (Math.abs(next - h) < .01) break;
      h = next;
    }
    p.floor = h;
    return t;
  }

  // Building walls in the spray's path: drops that reach one before the floor mark it.
  #resolveWalls(o, d, reach, from) {
    if (!this.world?.buildingAt || !(reach > 0)) return;
    const h = Math.hypot(d.x, d.z);
    if (h < .2) return;
    const wall = wallAlong(this.world, o[0], o[1], o[2], d.x, d.z, reach + .5);
    if (!wall) return;
    for (let i = from; i < this.drops.length; i++) {
      const p = this.drops[i];
      const D = (p.x - wall.x) * wall.nx + (p.z - wall.z) * wall.nz;
      const vn = -(p.vx * wall.nx + p.vz * wall.nz);
      if (!(D > 0) || !(vn > 0)) continue;
      const q = D * p.k / vn;
      if (q >= 1) continue;
      const t = -Math.log(1 - q) / p.k;
      if (!(t < p.end)) continue;
      const y = this.#yAt(p, t);
      if (y < wall.y0 + .03 || y > wall.y1) continue;
      const at = this.#xzAt(p, t, this._p);
      if (!this.world.buildingAt(at.x - wall.nx * .08, at.z - wall.nz * .08)) continue;
      p.end = t;
      p.hit = HIT_WALL;
      p.wnx = wall.nx;
      p.wnz = wall.nz;
    }
  }

  // Indoors: each drop's arc, as a few chords, against the room's walls, furniture and glass.
  // Called once per hit; casts stop at the first surface before the drop would reach the floor.
  #resolveCast(from) {
    const ro = this._ro, rd = this._rd, P = this._p;
    for (let i = from; i < this.drops.length; i++) {
      const p = this.drops[i];
      if (!p.mark || p.hit === HIT_WALL || !(p.end > 0)) continue;
      const end = Math.min(p.end, MAX_FLIGHT);
      let t0 = 0;
      this.#xzAt(p, 0, P);
      let x0 = P.x, y0 = this.#yAt(p, 0), z0 = P.z;
      for (let k = 1; k <= 4; k++) {
        const t1 = end * k / 4;
        this.#xzAt(p, t1, P);
        const x1 = P.x, y1 = this.#yAt(p, t1), z1 = P.z;
        const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
        if (len > 1e-4) {
          ro[0] = x0; ro[1] = y0; ro[2] = z0;
          rd[0] = (x1 - x0) / len; rd[1] = (y1 - y0) / len; rd[2] = (z1 - z0) / len;
          const hit = this.cast(ro, rd, len);
          if (hit && hit.kind !== 'floor' && hit.kind !== 'outside' && hit.kind !== 'water' && Array.isArray(hit.normal) && Number.isFinite(hit.t)) {
            p.end = Math.max(.01, t0 + (t1 - t0) * Math.min(1, hit.t / len));
            p.hit = HIT_SURFACE;
            p.lx = hit.point[0]; p.ly = hit.point[1]; p.lz = hit.point[2];
            p.lnx = hit.normal[0]; p.lny = hit.normal[1]; p.lnz = hit.normal[2];
            p.glass = hit.material === 'glass';
            break;
          }
        }
        t0 = t1; x0 = x1; y0 = y1; z0 = z1;
      }
    }
  }

  // Where the exit cone meets a wall close behind the victim it leaves one dense, wet splash
  // with a fine-mist halo and runs, as well as the separate drops.
  #exitSplash(o, d, pr, time) {
    if (!(pr.reach > 0) || Math.hypot(d.x, d.z) < .3) return;
    if (this.cast) return this.#exitSplashIndoors(o, d, pr, time);
    if (!this.world?.buildingAt) return;
    const wall = wallAlong(this.world, o[0], o[1], o[2], d.x, d.z, Math.min(2.6, pr.reach * .7));
    if (!wall) return;
    const h = Math.hypot(d.x, d.z), along = wall.t / h;
    const y = o[1] + d.y * along - .25 * along * along;
    if (y < wall.y0 + .1 || y > wall.y1) return;
    this.#splash(wall.x, y, wall.z, this._n.set(wall.nx, 0, wall.nz), wall.t, pr, time, WALL_OUT, false);
  }

  #exitSplashIndoors(o, d, pr, time) {
    const ro = this._ro, rd = this._rd;
    ro[0] = o[0]; ro[1] = o[1]; ro[2] = o[2];
    rd[0] = d.x; rd[1] = d.y - .08; rd[2] = d.z;
    const l = Math.hypot(rd[0], rd[1], rd[2]);
    rd[0] /= l; rd[1] /= l; rd[2] /= l;
    const hit = this.cast(ro, rd, Math.min(2.6, pr.reach * .7));
    if (!hit || hit.kind === 'floor' || hit.kind === 'outside' || hit.kind === 'water' || !Array.isArray(hit.normal)) return;
    const n = this._n.set(hit.normal[0], hit.normal[1], hit.normal[2]);
    if (n.y > .7) {
      // A counter or table top: a wet splash lying on it.
      const size = clamp(.16 + .012 * pr.exitMist, .14, .4);
      const m = this.#planeMark(this.stains, 'drop', time + hit.t / Math.max(1, pr.exitSpeed), hit.point[0], hit.point[1] + .004, hit.point[2], n, this.random() * 6.28, size, 1.4, 3);
      if (m) { m.dry = .025; m.wetFor = 60; }
      return;
    }
    if (Math.abs(n.y) > .5) return;
    this.#splash(hit.point[0], hit.point[1], hit.point[2], n, hit.t, pr, time, .004, hit.material === 'glass');
  }

  // A dense splash on an upright surface (normal n, horizontal), with a halo and runs.
  #splash(x, y, z, n, dist, pr, time, out, glass) {
    const near = 1 - .5 * Math.min(1, dist / 2.6);
    const size = clamp((.25 + .016 * pr.exitMist) * near * (.85 + .3 * this.random()), .18, .64);
    const born = time + dist / Math.max(1, pr.exitSpeed);
    const halo = this.#planeMark(this.spatter, 'wall', born, x + n.x * out, y, z + n.z * out, n, this.random() * 6.28, size * 1.6, 1, 2);
    if (halo) halo.alpha = .85;
    const core = this.#planeMark(this.spatter, 'wall', born, x + n.x * (out + .0015), y, z + n.z * (out + .0015), n, this.random() * 6.28, size, 1, 3);
    if (!core) return;
    // Satellite drops flung round the splash, elongated outward.
    for (let i = 0, k = 8 + Math.floor(8 * this.random()); i < k; i++) {
      const a = this.random() * Math.PI * 2, r = size * (.55 + .6 * this.random());
      const sx = Math.cos(a) * r, sy = Math.sin(a) * r;
      this.#planeMark(this.spatter, 'wall', born, x - n.z * sx + n.x * (out + .001), y + sy, z + n.x * sx + n.z * (out + .001), n,
        Math.atan2(sy, sx), .025 + .035 * this.random(), 1.6 + this.random(), 1);
    }
    // Heavy blood runs down: further on smooth glass, never past the floor.
    const floor = this.heightAt(x + n.x * .3, z + n.z * .3, y);
    for (let i = 0, runs = 4 + Math.floor(4 * this.random() * near); i < runs; i++) {
      const sx = (this.random() - .5) * size * .8;
      const rx = x - n.z * sx, rz = z + n.x * sx;
      const top = y - size * (.1 + .2 * this.random());
      const room = Number.isFinite(floor) ? Math.max(.01, top - floor - .025) : 1.2;
      const run = this.#planeMark(this.smears, 'run', born + .3 + i * .25, rx + n.x * (out + .002), top, rz + n.z * (out + .002), n, 0, .05 + .055 * this.random(), 1, i % 2 ? 3 : 0);
      if (run) { run.run = Math.min(room, (.45 + .9 * this.random() * near) * (glass ? 1.5 : 1)); run.top = top; run.grow = 3 + 5 * this.random(); run.aspect = 1; }
    }
  }

  // Cars in the spray's path (resolved while drawing, when the car meshes match this frame).
  #resolveCar(job) {
    const ro = this._src, rd = this._exit;
    ro[0] = job.x; ro[1] = job.y; ro[2] = job.z;
    const h = Math.hypot(job.dx, job.dz) || 1;
    rd[0] = job.dx; rd[1] = job.dy; rd[2] = job.dz;
    const hit = vehicleAlong(this.host, ro, rd, job.reach + .6);
    if (!hit) {
      // Also look a little lower: blood falls as it flies.
      rd[0] = job.dx / h * .9; rd[1] = -.35; rd[2] = job.dz / h * .9;
      const low = vehicleAlong(this.host, ro, rd, job.reach + .6);
      if (!low) return;
      return this.#assignCar(job, low);
    }
    this.#assignCar(job, hit);
  }

  #assignCar(job, hit) {
    const inv = this._inv.copy(hit.root).invert();
    const n = hit.normal, P = hit.point;
    for (let i = 0; i < job.list.length; i += 2) {
      const p = job.list[i];
      if (p.gen !== job.list[i + 1] || p.hit === HIT_WALL) continue;
      // First time the drop crosses the surface plane (bisection on the signed distance).
      const f = (t) => { this.#xzAt(p, t, this._p); return n.x * (this._p.x - P.x) + n.y * (this.#yAt(p, t) - P.y) + n.z * (this._p.z - P.z); };
      if (f(0) <= 0) continue;
      let lo = 0, hi = -1;
      for (let s = 1; s <= 10; s++) {
        const t = p.end * s / 10;
        if (f(t) <= 0) { hi = t; break; }
        lo = t;
      }
      if (hi < 0) continue;
      for (let k = 0; k < 10; k++) { const mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; }
      this.#xzAt(p, hi, this._p);
      const local = this._v.set(this._p.x, this.#yAt(p, hi), this._p.z).applyMatrix4(inv);
      const dims = this.host?.vviews?.dims?.[hit.vehicle.kind] ?? { length: 4.6, width: 1.85, height: 1.5 };
      if (Math.abs(local.x) > dims.width / 2 + .08 || local.y < .05 || local.y > dims.height + .08 || Math.abs(local.z) > dims.length / 2 + .08) continue;
      const ln = this._n.copy(n).transformDirection(inv);
      p.end = hi;
      p.hit = HIT_CAR;
      p.vehicle = hit.vehicle;
      p.lx = local.x; p.ly = local.y; p.lz = local.z;
      p.lnx = ln.x; p.lny = ln.y; p.lnz = ln.z;
    }
  }

  #mists(o, dx, dy, dz, count, time, power) {
    const random = this.random;
    count = Math.min(count, 18);
    for (let i = 0; i < count; i++) {
      if (this.mists.length >= GORE_BUDGET.mist) this.spareMists.push(this.mists.shift());
      const m = this.spareMists.pop() ?? { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, born: 0, life: 1, s0: .05, s1: .3, a: .5, tone: 0 };
      const v = (.35 + 1.5 * random()) * power;
      m.x = o[0]; m.y = o[1]; m.z = o[2];
      m.vx = (dx + (random() - .5) * .9) * v;
      m.vy = (dy + (random() - .5) * .6) * v;
      m.vz = (dz + (random() - .5) * .9) * v;
      m.born = time + random() * .03;
      m.life = (.45 + .55 * random()) * (.6 + .4 * power);
      m.s0 = .07 + .06 * random();
      m.s1 = (.3 + .38 * random()) * (.5 + .5 * power);
      m.a = (.6 + .35 * random()) * Math.min(1, .6 + power * .4);
      m.tone = random();
      this.mists.push(m);
    }
  }

  // One falling drop from a wound (a moving person's trail).
  #drip(x, y, z, vx, vz, time, size) {
    const p = this.#newDrop();
    if (!p) return;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vz = vz; p.vy = -.2;
    p.r = size;
    p.k = 1.2;
    p.kind = 'trail';
    p.mark = true;
    this.#launch(p, time);
    p.angle = Math.atan2(vz, vx);
  }

  // ---- bodies on the ground ------------------------------------------------------------------

  #settle(body, point, d, time, pr, intense) {
    let s = body ? this.settling.find((q) => q.body === body) : null;
    if (s) {
      s.bleed = Math.min(2, s.bleed + pr.bleed);
      s.kill ||= intense;
      if (intense && s.pool && !s.pool.cap) this.#growPool(s, time);
      return;
    }
    const bx = Number.isFinite(body?.x) ? body.x : point[0], bz = Number.isFinite(body?.z) ? body.z : point[2];
    s = { body, x: point[0], y: point[1], z: point[2], heading: Math.atan2(d.z, d.x), at: time + .8, bleed: pr.bleed, kill: intense,
      lastX: bx, lastZ: bz, drips: 0, smearX: bx, smearZ: bz, smears: 0, seed: Math.floor(this.random() * 997), pool: null, lobes: [],
      still: 0, px: bx, pz: bz, until: time + 150, part: pr.part, heavy: pr.kind === 'shotgun' || pr.kind === 'rifle' || pr.kind === 'vehicle' || pr.part === 'head',
      born: time, nextSpurt: time + .1, spurts: 0 };
    this.settling.push(s);
    if (this.settling.length > 24) this.settling.shift();
  }

  // Drips (and on a heavy bleed, smears) along the path a body slides, spaced by distance.
  #trail(s, time) {
    const body = s.body;
    if (!body || !isDown(body) || !Number.isFinite(body.x) || !Number.isFinite(body.z)) return;
    let dx = body.x - s.lastX, dz = body.z - s.lastZ, dist = Math.hypot(dx, dz);
    if (dist > 6) { s.lastX = s.smearX = body.x; s.lastZ = s.smearZ = body.z; return; }
    while (s.kill && dist >= TRAIL_STEP && s.drips < TRAIL_DRIPS) {
      const ux = dx / dist, uz = dz / dist;
      s.lastX += ux * TRAIL_STEP;
      s.lastZ += uz * TRAIL_STEP;
      const n = hash(s.seed + ++s.drips), side = (hash(s.seed * 3 + s.drips) - .5) * .16;
      const x = s.lastX - uz * side, z = s.lastZ + ux * side;
      const floor = this.heightAt(x, z, s.y);
      if (Number.isFinite(floor)) {
        const p = this.#newDrop();
        p.x = x; p.y = floor + .3; p.z = z;
        p.vx = ux * .35; p.vz = uz * .35; p.vy = 0;
        p.r = .011 + .01 * n;
        p.k = 2;
        p.kind = 'trail';
        p.mark = true;
        this.#launch(p, time);
        p.angle = Math.atan2(uz, ux);
      }
      dx = body.x - s.lastX; dz = body.z - s.lastZ; dist = Math.hypot(dx, dz);
    }
    if (!s.kill || !(s.bleed > .55) || s.smears >= 14) return;
    dx = body.x - s.smearX; dz = body.z - s.smearZ; dist = Math.hypot(dx, dz);
    while (dist >= SMEAR_STEP && s.smears < 14) {
      const ux = dx / dist, uz = dz / dist;
      const x = s.smearX + ux * SMEAR_STEP * .5, z = s.smearZ + uz * SMEAR_STEP * .5;
      s.smearX += ux * SMEAR_STEP;
      s.smearZ += uz * SMEAR_STEP;
      s.smears++;
      const floor = this.heightAt(x, z, s.y);
      if (Number.isFinite(floor)) {
        this.stain(x, floor, z, Math.atan2(uz, ux), .5 + .2 * hash(s.seed + s.smears), time, false,
          { kind: 'smear', stretch: 1, aspect: .42, tile: s.smears % 3 === 2 ? 2 : 1, alpha: .62 + .2 * hash(s.seed * 5 + s.smears) });
      }
      dx = body.x - s.smearX; dz = body.z - s.smearZ; dist = Math.hypot(dx, dz);
    }
  }

  // The pool starts under the worst wound once the body has come to rest.
  #startPool(s, time) {
    let x, z;
    const src = s.body && this.wounds?.source(s.body, this._src);
    if (src) { x = src[0]; z = src[2]; } else {
      x = (s.body?.x ?? s.x) + .17 * Math.cos(s.heading);
      z = (s.body?.z ?? s.z) + .17 * Math.sin(s.heading);
    }
    const y = Number.isFinite(s.body?.y) ? s.body.y + .5 : s.y;
    const floor = this.heightAt(x, z, y);
    if (!Number.isFinite(floor)) { s.pool = { cap: 1, dead: true }; return; }
    const random = this.random;
    const kill = s.kill;
    // A fatal wound empties a litre or two across the ground: 1.3 to 2.4 m by where the wound is
    // and what made it; a knock-down a palm or two.
    const part = POOL_PART[s.part] ?? 1;
    const size = kill ? (1.65 + .65 * Math.min(1.2, s.bleed) + .35 * random()) * part * (s.heavy ? 1.22 : 1) : (.22 + .22 * Math.min(1, s.bleed)) * part;
    const main = this.stain(x, floor, z, random() * Math.PI * 2, size, time, true, { flowing: true, grow: kill ? 12 : 6 });
    if (!main) { s.pool = { cap: 1, dead: true }; return; }
    s.pool = main;
    s.y = floor;
    // One pool, its lobed outline painted (gore-art.js); it spreads faster one way than the other.
    main.skew = .7 + .6 * random();
  }

  #growPool(s, time) {
    // A second fatal hit on someone already bleeding: the pool reaches further.
    const p = s.pool;
    if (p?.batch && !p.cap) { p.size = Math.min(3.8, p.size * 1.2); p.next = time; }
  }

  // Stops a pool growing where it is (the person got up or was taken away).
  #freeze(s, time) {
    for (const m of [s.pool, ...s.lobes]) {
      if (!m?.batch || m.cap) continue;
      const age = Math.max(0, time - m.born);
      m.cap = Math.max(.02, 1 - Math.exp(-age / m.grow));
      m.next = time;
    }
  }

  #updateSettling(time, dt) {
    let live = 0;
    for (const s of this.settling) {
      const body = s.body;
      // The crowd marks the dead (pellets may each look light); a player who goes down is wasted.
      if (body?._hard || body?.dead || (body && body.mode === 'down' && body === this.playerOf?.())) s.kill = true;
      const gone = body && (body.state === 'gone' || !Number.isFinite(body.x));
      const down = !body || isDown(body);
      if (time > s.until || (s.pool && (gone || !down))) {
        if (s.pool && (gone || !down)) this.#freeze(s, time);
        continue;
      }
      if (s.pool) { this.settling[live++] = s; continue; }
      if (gone || (!down && time >= s.at)) continue; // got up before bleeding much: drips only
      if (body) this.#trail(s, time);
      while (s.kill && s.spurts < 4 && time >= s.nextSpurt) {
        // Launch at the scheduled time, not the frame time, so the spurts land identically at any fps.
        this.#spurt(s, s.nextSpurt);
        s.spurts++;
        s.nextSpurt += .15;
      }
      if (time < s.at) { this.settling[live++] = s; continue; }
      if (body) {
        const moved = Math.hypot(body.x - s.px, body.z - s.pz);
        s.px = body.x; s.pz = body.z;
        s.still = moved < Math.max(.004, .06 * dt) ? s.still + dt : 0;
        if (s.still < .3 && time < s.at + 3) { this.settling[live++] = s; continue; }
      }
      this.#startPool(s, time);
      if (!s.pool?.dead) this.settling[live++] = s;
    }
    this.settling.length = live;
  }

  // ---- marks -------------------------------------------------------------------------------

  #newMark(batch, kind, born) {
    const slots = this.slots.get(batch);
    let slot = slots.take();
    if (slot < 0) {
      // Budget full: the oldest mark in this batch well away from the player gives way, else the oldest.
      const me = this.playerOf?.();
      let i = -1;
      for (let k = 0; k < this.marks.length; k++) {
        const o = this.marks[k];
        if (o.batch !== batch) continue;
        if (i < 0) i = k;
        if (!me || !Number.isFinite(me.x) || Math.hypot(o.x - me.x, o.z - me.z) > 40) { i = k; break; }
      }
      if (i < 0) return null;
      this.#retire(this.marks[i]);
      this.marks.splice(i, 1);
      slot = slots.take();
      if (slot < 0) return null;
    }
    const m = this.spareMarks.pop() ?? { q: new THREE.Quaternion(), local: null };
    m.batch = batch; m.slot = slot; m.kind = kind; m.born = born; m.until = born + (LIFE[kind] ?? 150);
    m.x = m.y = m.z = 0; m.size = .1; m.stretch = 1; m.aspect = 1; m.grow = 0; m.cap = 0; m.flow = 0; m.fx = m.fz = 0; m.slope = 0;
    m.dry = .1; m.wetFor = 20; m.tone = this.random(); m.tile = 0; m.alpha = .95; m.vehicle = null; m.run = 0; m.next = born;
    m.pool = batch === this.pools;
    m.skew = 1;
    m.print = false;
    this.marks.push(m);
    return m;
  }

  #retire(m) {
    this.slots.get(m.batch)?.release(m.slot);
    m.vehicle = null;
    this.spareMarks.push(m);
  }

  /**
   * A mark fitted to the floor under it. Large marks shrink until they sit on one plane, so a
   * pool never hangs over a curb, step or interior floor edge; water and steep ground reject it.
   */
  stain(x, y, z, angle, size, born, pool = false, { stretch = 1, kind = pool ? 'pool' : 'drop', flowing = false, grow = 0, tile, aspect, alpha } = {}) {
    if (!Number.isFinite(y) || !Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(size)) return null;
    let normal = null;
    for (let attempt = 0; attempt < 3 && !normal; attempt++) {
      const sample = Math.max(.08, size * .26);
      const dx = this.heightAt(x + sample, z, y);
      const dz = this.heightAt(x, z + sample, y);
      let fits = Number.isFinite(dx) && Number.isFinite(dz);
      const n = fits && this._n.set(y - dx, sample, y - dz).normalize();
      fits = fits && n.y >= .75;
      if (fits && size > .14) {
        const r = size * .42;
        for (const [ox, oz] of [[r, 0], [-r, 0], [0, r], [0, -r], [r * .7, r * .7], [-r * .7, -r * .7], [r * .7, -r * .7], [-r * .7, r * .7]]) {
          const h = this.heightAt(x + ox, z + oz, y);
          if (!Number.isFinite(h) || Math.abs(h - (y - (n.x * ox + n.z * oz) / n.y)) > .05) { fits = false; break; }
        }
      }
      if (fits) normal = n;
      else if (size <= .14) return null;
      else size *= .62;
    }
    if (!normal) return null;
    const slope = Math.hypot(normal.x, normal.z) / normal.y;
    let flow = 0, fx = 0, fz = 0;
    if (flowing && slope > .04) {
      // Pools creep downhill and lengthen along the fall line.
      fx = normal.x / Math.hypot(normal.x, normal.z);
      fz = normal.z / Math.hypot(normal.x, normal.z);
      angle = Math.atan2(fz, fx);
      flow = Math.min(.9, slope * 3.2) * size;
    }
    const batch = pool ? this.pools : kind === 'smear' ? this.smears : kind === 'print' || kind === 'tyre' ? this.prints : this.stains;
    const mark = this.#newMark(batch, kind, born);
    if (!mark) return null;
    mark.rotation = mark.q.setFromUnitVectors(this.up, normal);
    mark.q.multiply(this._q.setFromEuler(this._euler.set(-Math.PI / 2, 0, -angle)));
    mark.x = x; mark.y = y + LIFT; mark.z = z;
    mark.size = size;
    mark.stretch = clamp(stretch, 1, 3.2);
    mark.aspect = aspect ?? (pool ? .87 : .62);
    mark.flow = flow; mark.fx = fx; mark.fz = fz; mark.slope = slope;
    mark.grow = grow;
    mark.tile = tile ?? (pool ? Math.floor(this.random() * 4) : 0);
    mark.alpha = alpha ?? (pool ? .97 : 1);
    // Big pools stay wet and glossy for minutes; specks dry in seconds.
    mark.dry = pool ? .01 : kind === 'speck' ? .05 : kind === 'smear' ? .03 : .025;
    mark.wetFor = pool ? 170 : kind === 'speck' ? 12 : kind === 'smear' ? 50 : 35;
    return mark;
  }

  // A splat (and on big drops a run of blood down the wall) where a drop met a building.
  #wallMark(p, t, time) {
    this.#xzAt(p, t, this._p);
    const x = this._p.x, y = this.#yAt(p, t), z = this._p.z;
    const f = Math.exp(-p.k * t), term = G / p.k;
    const vx = p.vx * f, vz = p.vz * f, vy = (p.vy + term) * f - term;
    const n = this._n.set(p.wnx, 0, p.wnz);
    const speed = Math.hypot(vx, vy, vz) || 1;
    const vn = -(vx * n.x + vz * n.z);
    // Tangential velocity along the wall sets the streak's direction and length.
    const tx = vx + n.x * vn, tz = vz + n.z * vn;
    const side = this._u.set(-n.z, 0, n.x);
    const along = tx * side.x + tz * side.z;
    const angle = Math.atan2(vy, along);
    const stretch = clamp(speed / Math.max(.4, vn), 1, 3);
    const size = (p.kind === 'speck' ? .03 + 3.5 * p.r : .05 + 6.5 * p.r) * (.8 + .4 * Math.min(1, vn / 3));
    const m = this.#planeMark(this.spatter, 'wall', time, x + n.x * WALL_OUT, y, z + n.z * WALL_OUT, n, angle, size, stretch,
      stretch > 1.7 ? 1 : p.r > .014 && vn > 2.5 ? 3 : 0);
    if (!m || p.kind === 'speck') return;
    this.#satellites(this.spatter, 'wall', time, x, y, z, n, angle, size, vn, WALL_OUT + .001, p.dark * 7919);
    if (p.r < .011) return;
    // Heavier drops run down the wall over a few seconds, never past the ground.
    const floor = this.heightAt(x + n.x * .3, z + n.z * .3, y);
    const room = Number.isFinite(floor) ? Math.max(0, y - floor - .03) : 1.2;
    const run = this.#planeMark(this.smears, 'run', time + .3, x + n.x * (WALL_OUT + .001), y, z + n.z * (WALL_OUT + .001), n, 0, .04 + 1.8 * p.r, 1, 0);
    if (run) { run.run = Math.min(room, .3 + 30 * p.r * (.5 + .5 * this.random())); run.top = y; run.grow = 3 + 4 * this.random(); run.aspect = 1; }
  }

  // Tiny satellite drops thrown ahead of a fast drop's impact, along its travel (angle in plane).
  #satellites(batch, kind, born, x, y, z, n, angle, size, speed, out, seed) {
    const k = Math.min(4, Math.floor(speed * .9 * hash(seed)));
    const nx = n.x, nz = n.z;
    for (let i = 0; i < k; i++) {
      const a = angle + (hash(seed + i * 3 + 1) - .5) * 1.1, r = size * (.6 + 1.2 * hash(seed + i * 3 + 2));
      const c = Math.cos(a) * r, s = Math.sin(a) * r;
      // In-plane axes: horizontal (side) and up, as #planeMark uses them.
      this._n.set(nx, 0, nz);
      this.#planeMark(batch, kind, born, x - nz * c + nx * out, y + s, z + nx * c + nz * out, this._n, a, .012 + .022 * hash(seed + i * 3 + 3), 1.4 + hash(seed + i + 40), 1);
    }
  }

  // A drop that met a wall, counter, shelf or window inside (HIT_SURFACE): a splat on that plane,
  // satellites, and on upright surfaces a run.
  #surfaceMark(p, t, time) {
    const n = this._n.set(p.lnx, p.lny, p.lnz);
    if (!(n.lengthSq() > .5)) return;
    const f = Math.exp(-p.k * t), term = G / p.k;
    const vx = p.vx * f, vz = p.vz * f, vy = (p.vy + term) * f - term;
    const speed = Math.hypot(vx, vy, vz) || 1;
    const vn = Math.max(.2, -(vx * n.x + vy * n.y + vz * n.z));
    const stretch = clamp(speed / Math.max(.4, vn), 1, 3);
    const size = (p.kind === 'speck' ? .03 + 3.5 * p.r : .05 + 6.5 * p.r) * (.8 + .4 * Math.min(1, vn / 3));
    const x = p.lx + n.x * .004, y = p.ly + n.y * .004, z = p.lz + n.z * .004;
    if (n.y > .7) {
      // Lying on a counter or table top: like a floor stain, streaked along the travel (on an
      // upward-facing plane #planeMark's streak axis is (-cos a, 0, sin a)).
      const flat = Math.min(2.6, 1 + .75 * Math.hypot(vx, vz) / Math.max(.6, -vy));
      this.#planeMark(this.stains, p.kind === 'speck' ? 'speck' : 'drop', time, x, y, z, n, Math.atan2(vz, -vx), size, flat, flat > 1.8 ? 1 : 0);
      return;
    }
    const side = this._u.set(-n.z, 0, n.x).normalize();
    const along = vx * side.x + vz * side.z;
    const angle = Math.atan2(vy, along);
    const m = this.#planeMark(this.spatter, 'wall', time, x, y, z, n, angle, size, stretch, stretch > 1.7 ? 1 : p.r > .014 && vn > 2.5 ? 3 : 0);
    if (!m || p.kind === 'speck' || Math.abs(n.y) > .5) return;
    this.#satellites(this.spatter, 'wall', time, x, y, z, n, angle, size, vn, .001, p.dark * 7919);
    if (p.r < .011) return;
    const floor = this.heightAt(x + n.x * .3, z + n.z * .3, y);
    const room = Number.isFinite(floor) ? Math.max(0, y - floor - .03) : 1;
    const run = this.#planeMark(this.smears, 'run', time + .3, x + n.x * .001, y, z + n.z * .001, n, 0, .04 + 1.8 * p.r, 1, 0);
    if (run) { run.run = Math.min(room, (.3 + 30 * p.r * (.5 + .5 * this.random())) * (p.glass ? 1.5 : 1)); run.top = y; run.grow = 3 + 4 * this.random(); run.aspect = 1; }
  }

  // A decal on a vertical (or any) plane: +Y of the decal follows `angle` in the plane around n.
  #planeMark(batch, kind, born, x, y, z, n, angle, size, stretch, tile) {
    const m = this.#newMark(batch, kind, born);
    if (!m) return null;
    const up = this._w.set(0, 1, 0).addScaledVector(n, -n.y);
    if (up.lengthSq() < .01) up.set(0, 0, 1).addScaledVector(n, -n.z);
    up.normalize();
    const right = this._s.crossVectors(up, n).normalize();
    // Rotate in the plane: local +X along the streak direction.
    const c = Math.cos(angle), s = Math.sin(angle);
    const ax = this._v.copy(right).multiplyScalar(c).addScaledVector(up, s);
    const ay = this._u.crossVectors(n, ax);
    m.q.setFromRotationMatrix(this._basis.makeBasis(ax, ay, n));
    m.rotation = m.q;
    m.x = x; m.y = y; m.z = z;
    m.size = size;
    m.stretch = stretch;
    m.aspect = .62;
    m.tile = tile;
    m.dry = .02;
    m.wetFor = 40;
    m.alpha = .95;
    return m;
  }

  // A decal anchored to a vehicle: local position and normal in the vehicle's frame.
  #carMark(v, batch, kind, born, lx, ly, lz, nx, ny, nz, angle, size, stretch, tile, forward = 0) {
    const m = this.#newMark(batch, kind, born);
    if (!m) return null;
    m.vehicle = v;
    m.local ??= new THREE.Matrix4();
    const n = this._n.set(nx, ny, nz).normalize();
    // On the bonnet and roof the streak runs along the car; on the sides and bumpers, downward.
    const up = Math.abs(n.y) > .7 ? this._w.set(0, 0, forward || -1).addScaledVector(n, -n.z) : this._w.set(0, 1, 0).addScaledVector(n, -n.y);
    up.normalize();
    const right = this._s.crossVectors(up, n).normalize();
    const c = Math.cos(angle), s = Math.sin(angle);
    const ax = this._v.copy(right).multiplyScalar(c).addScaledVector(up, s);
    const ay = this._u.crossVectors(n, ax);
    m.local.makeBasis(ax, ay, n).setPosition(lx + n.x * .006, ly + n.y * .006, lz + n.z * .006);
    m.size = size;
    m.stretch = stretch;
    m.aspect = .62;
    m.tile = tile;
    m.dry = .02;
    m.wetFor = 45;
    m.alpha = .96;
    this.#rootOf(v);
    return m;
  }

  #rootOf(v) {
    let r = this.roots.get(v);
    if (!r) { r = { m: new THREE.Matrix4(), frame: -1, x: v.x, z: v.z, gone: false }; this.roots.set(v, r); }
    if (r.frame !== this.frame) {
      r.frame = this.frame;
      if (Math.hypot(v.x - r.x, v.z - r.z) > 25) r.gone = true; // a recycled traffic car
      r.x = v.x; r.z = v.z;
      vehicleRoot(this.host, v, r.m);
    }
    return r;
  }

  // Run-over: blood on the bumper and grille, smeared up the bonnet and onto the windscreen.
  #splashVehicle(job, time) {
    const v = job.vehicle, host = this.host;
    if (!v || !Number.isFinite(v.x)) return;
    const dims = host?.vviews?.dims?.[v.kind] ?? { length: 4.6, width: 1.85, height: 1.5 };
    const root = this.#rootOf(v).m;
    const inv = this._m2.copy(root).invert();
    const local = this._p.set(job.x, job.y, job.z).applyMatrix4(inv);
    const front = local.z <= 0 ? -1 : 1;
    const L = dims.length / 2, W = dims.width, H = dims.height;
    const cx = clamp(local.x, -W * .32, W * .32);
    const speed = job.speed;
    const power = clamp(speed / 14, .2, 1.6);
    const random = this.random;
    const ro = this._src, rd = this._exit;
    const cast = (ox, oy, oz, dx, dy, dz, max) => {
      const o = this._v.set(ox, oy, oz).applyMatrix4(root), d = this._w.set(dx, dy, dz).transformDirection(root);
      ro[0] = o.x; ro[1] = o.y; ro[2] = o.z; rd[0] = d.x; rd[1] = d.y; rd[2] = d.z;
      const hit = vehicleAlong(host, ro, rd, max, v);
      if (!hit) return null;
      const lp = hit.point.applyMatrix4(inv), ln = hit.normal.transformDirection(inv);
      return { lp, ln };
    };
    const place = (hit, batch, kind, size, stretch, tile, angle, delay) => hit && this.#carMark(v, batch, kind, time + delay,
      hit.lp.x, hit.lp.y, hit.lp.z, hit.ln.x, hit.ln.y, hit.ln.z, angle, size, stretch, tile, front);
    // Bumper and grille.
    const bumper = Math.round(clamp(speed / 2.2, 2, 8));
    for (let i = 0; i < bumper; i++) {
      const hit = cast(cx + (random() - .5) * .9, .35 + .5 * random(), front * (L + 1.2), 0, -.05, -front, 3);
      place(hit, this.spatter, 'car', (.08 + .14 * random()) * (.7 + .4 * power), 1 + random(), random() < .5 ? 3 : 0, random() * 6.28, .02 * i);
    }
    if (speed < 4.5) return;
    // Bonnet: splats thrown up by the impact and a smear where the body slid.
    const bonnet = Math.round(clamp(speed / 1.6, 3, 12));
    for (let i = 0; i < bonnet; i++) {
      const hit = cast(cx + (random() - .5) * 1.1, H + 1.5, front * (L - .25 - 1.3 * random()), 0, -1, 0, 4);
      if (hit && hit.ln.y > .45) place(hit, this.spatter, 'car', (.06 + .16 * random()) * power, 1.2 + 1.4 * random(), random() < .6 ? 1 : 3, (random() - .5) * .8 - Math.PI / 2, .05 + .03 * i);
    }
    if (speed >= 6.5) {
      const hit = cast(cx, H + 1.5, front * (L - .55), 0, -1, 0, 4);
      if (hit && hit.ln.y > .45) place(hit, this.smears, 'car', .65 + .3 * power, 1, 1, -Math.PI / 2 + (random() - .5) * .3, .12);
    }
    if (speed < 8.5) return; // from about 30 km/h an adult's head and shoulders reach the glass
    // Windscreen: the body's impact leaves a large splash with runs and spray around it. Aim from
    // above the bonnet down at the lower middle of the glass so the ray clears the bonnet.
    for (let i = 0; i < 6; i++) {
      const tx = cx * .6 + (random() - .5) * (i ? .9 : .3), ty = H * (.72 + .08 * random()), tz = front * L * (.22 + .16 * random());
      const ox = tx, oy = H + .9, oz = front * (L + .6);
      const hit = cast(ox, oy, oz, tx - ox, ty - oy, tz - oz, 6);
      if (!hit || hit.lp.y < H * .6 || hit.lp.z * front < 0) continue; // glass, not the roof
      if (i === 0) place(hit, this.spatter, 'car', .42 + .25 * power, 1.1, 3, random() * 6.28, .1);
      else if (i < 3) place(hit, this.smears, 'car', .16 + .1 * random(), 1, 3, 0, .14);
      else place(hit, this.spatter, 'car', .08 + .14 * random(), 1.5 + random(), 1, Math.PI / 2 + (random() - .5), .12);
    }
  }

  // ---- per frame -------------------------------------------------------------------------

  draw(time) {
    if (!Number.isFinite(time)) return;
    const dt = clamp(time - this.last, 0, .25);
    this.last = time;
    this.frame++;
    this.wounds?.update(time);
    if (this.pending.length) {
      const n = Math.min(4, this.pending.length);
      for (let i = 0; i < n; i++) {
        const job = this.pending[i];
        if (job.kind === 'spray') this.#resolveCar(job);
        else this.#splashVehicle(job, job.time);
      }
      this.pending.splice(0, n);
    }
    this.#updateSettling(time, dt);
    if (this.playerOf) this.#playerCare(time);
    this.tracks.update(time);
    this.#drawDrops(time);
    this.#drawMists(time);
    this.#drawMarks(time);
    this.#drawGibs(time, dt);
    for (const s of this.slotList) s.flush();
  }

  // A dying body's arterial spurts: short upward fountains while the heart is still going.
  #spurt(s, time) {
    const body = s.body;
    const x = Number.isFinite(body?.x) ? body.x : s.x;
    const z = Number.isFinite(body?.z) ? body.z : s.z;
    const base = Number.isFinite(body?.y) ? body.y : s.y;
    const y = base + (body && isDown(body) ? .38 : 1.05);
    // A per-pulse generator keeps the arterial pulses identical at any frame rate and leaves the
    // shared random stream (and every other drop's landing) untouched.
    const shared = this.random;
    let seed = (Math.imul(((s.seed ?? 1) + s.spurts * 131 + 17) >>> 0, 2654435761) >>> 0) || 1;
    this.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    try {
      const random = this.random;
      this.#spray([x, y, z], (random() - .5) * .35, 1, (random() - .5) * .35, 12 + Math.floor(random() * 9), 3.8 + random() * 1.5, .48, .004, .024, time, 'drop', 0);
      this.#mists([x, y, z], (random() - .5) * .25, .8, (random() - .5) * .25, 2 + Math.floor(random() * 2), time, .7);
    } finally {
      this.random = shared;
    }
  }

  // Meat, brain and bone chunks for a gory hit. Quiet hits on limbs only leave a few; fatal hits,
  // headshots, close buckshot and centre-fire rifle wounds throw a proper spray of chunks.
  #gibs(o, d, pr, time, { part = null, intense = false } = {}) {
    const random = this.random;
    const head = part === 'head';
    let count = 0;
    if (pr.blunt) {
      if (intense) count = pr.kind === 'vehicle' ? 6 + Math.floor(random() * 5) : 2 + Math.floor(random() * 3);
    } else if (pr.kind === 'shotgun') {
      count = intense ? 11 + Math.floor(random() * 6) : (pr.energy > .72 ? 5 + Math.floor(random() * 3) : 0);
    } else if (pr.kind === 'rifle') {
      count = intense ? 12 + Math.floor(random() * 7) : (head ? 9 + Math.floor(random() * 4) : 2 + Math.floor(random() * 3));
    } else if (intense) {
      count = 6 + Math.floor(random() * 4);
    } else if (head) {
      count = 5 + Math.floor(random() * 3);
    }
    if (head && count) count += 5 + Math.floor(random() * 4);
    if (!count) return;
    const speed = pr.blunt ? 2.6 + (Number.isFinite(pr.energy) ? pr.energy : 1) * 2.0 : Math.max(3.0, pr.exitSpeed * .82);
    const dl = Math.hypot(d.x, d.z) || 1;
    const px = -d.z / dl, pz = d.x / dl;
    for (let i = 0; i < count; i++) {
      if (this.gibBits.length >= GORE_BUDGET.gibs) this.gibSpare.push(this.gibBits.shift());
      const g = this.gibSpare.pop() ?? { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: .02, rx: 0, ry: 0, rz: 0, ax: 0, ay: 0, az: 0,
        sx: 1, sy: 1, sz: 1, kind: 'meat', dark: 0, born: 0, bounces: 0, settled: false, until: 0 };
      const a = random() * Math.PI * 2, rad = random() * .16;
      g.x = o[0] + Math.cos(a) * rad; g.y = o[1] + (random() - .5) * .14; g.z = o[2] + Math.sin(a) * rad;
      const cone = pr.blunt ? 1.4 : (pr.exitCone ?? .55) + .55;
      const sp = speed * (.32 + .82 * random()) * (head ? 1.22 : 1);
      const theta = cone * Math.sqrt(random()), phi = random() * Math.PI * 2;
      const st = Math.sin(theta);
      g.vx = (d.x * Math.cos(theta) + px * st * Math.cos(phi)) * sp;
      g.vz = (d.z * Math.cos(theta) + pz * st * Math.cos(phi)) * sp;
      g.vy = (d.y * Math.cos(theta) + st * Math.sin(phi) * .85 + .72) * sp * .72;
      g.born = time;
      g.bounces = 0; g.settled = false; g.until = time + 320;
      const brain = head && random() < .55;
      const bone = !brain && (head || pr.kind === 'rifle' || pr.kind === 'shotgun') && random() < .24;
      g.kind = brain ? 'brain' : bone ? 'bone' : 'meat';
      g.r = (brain ? .04 : bone ? .028 : .036) * (.65 + random() * .95) * (pr.size ?? 1) * (head ? 1.15 : 1);
      if (bone) g.r *= 1.15;
      g.sx = .72 + random() * .6; g.sy = .64 + random() * .62; g.sz = .72 + random() * .62;
      g.rx = random() * 6.28; g.ry = random() * 6.28; g.rz = random() * 6.28;
      g.ax = (random() - .5) * 26; g.ay = (random() - .5) * 26; g.az = (random() - .5) * 26;
      g.dark = random();
      this.gibBits.push(g);
    }
  }

  #drawGibs(time, dt) {
    let live = 0;
    const mesh = this.gibMesh, tr = this.transform;
    for (const g of this.gibBits) {
      if (time > g.until) { this.gibSpare.push(g); continue; }
      const age = time - g.born;
      if (age < 0) { this.gibBits[live++] = g; continue; }
      if (!g.settled) {
        const step = dt;
        // Fixed small integration steps keep the chunks frame-rate independent.
        const sub = Math.max(1, Math.ceil(step / .012));
        const h = step / sub;
        for (let k = 0; k < sub && !g.settled; k++) {
          g.vy -= G * h;
          g.x += g.vx * h; g.y += g.vy * h; g.z += g.vz * h;
          g.rx += g.ax * h; g.ry += g.ay * h; g.rz += g.az * h;
          const floor = this.heightAt(g.x, g.z, g.y);
          if (!Number.isFinite(floor) || g.y - g.r * .55 > floor + LIFT + .006) continue;
          g.y = floor + LIFT + g.r * .55;
          if (g.bounces < 2 && Math.abs(g.vy) > .65) {
            g.vy = Math.abs(g.vy) * .3; g.vx *= .52; g.vz *= .52;
            g.ax *= .45; g.ay *= .45; g.az *= .45; g.bounces++;
          } else {
            g.settled = true; g.vx = g.vy = g.vz = 0; g.ax = g.ay = g.az = 0;
            g.until = time + 230 + this.random() * 50;
            g.rx = Math.round(g.rx / 1.5708) * 1.5708; g.rz = Math.round(g.rz / 1.5708) * 1.5708;
          }
        }
      }
      tr.position.set(g.x, g.y, g.z);
      this._euler.set(g.rx, g.ry, g.rz, 'XYZ');
      tr.quaternion.setFromEuler(this._euler);
      const sq = g.settled ? .62 : 1;
      tr.scale.set(g.r * g.sx * sq, g.r * g.sy * sq, g.r * g.sz * sq);
      tr.updateMatrix();
      mesh.setMatrixAt(live, tr.matrix);
      if (g.kind === 'brain') this._color.setRGB(.7 + .14 * g.dark, .4 + .12 * g.dark, .36 + .08 * g.dark);
      else if (g.kind === 'bone') this._color.setRGB(.84, .8, .66);
      else this._color.setRGB(.24 + .16 * g.dark, .014 + .012 * g.dark, .016);
      mesh.setColorAt(live, this._color);
      this.gibBits[live++] = g;
    }
    this.gibBits.length = mesh.count = live;
    if (live) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
  }

  #drawDrops(time) {
    let live = 0;
    const mesh = this.droplets;
    const tr = this.transform;
    for (const p of this.drops) {
      const age = time - p.born;
      if (age < 0) { this.drops[live++] = p; continue; }
      if (age >= p.end) {
        this.#finish(p, time);
        this.spareDrops.push(p);
        continue;
      }
      const f = Math.exp(-p.k * age), term = G / p.k;
      const vx = p.vx * f, vy = (p.vy + term) * f - term, vz = p.vz * f;
      this.#xzAt(p, age, tr.position);
      tr.position.y = this.#yAt(p, age);
      const dir = this._v.set(vx, vy, vz);
      const speed = dir.length();
      const r = p.r * Math.min(1, (p.end - age) * 20 + .5);
      // Fast drops read as short streaks.
      tr.scale.set(.8 * r, r * (1 + Math.min(4, speed * .22 * (p.kind === 'speck' ? 2 : 1))), .8 * r);
      if (speed > 1e-4) tr.quaternion.setFromUnitVectors(this.up, dir.multiplyScalar(1 / speed));
      tr.updateMatrix();
      mesh.setMatrixAt(live, tr.matrix);
      this._color.setRGB(.22 + .16 * p.dark, .003 + .005 * p.dark, .005);
      mesh.setColorAt(live, this._color);
      this.drops[live++] = p;
    }
    this.drops.length = mesh.count = live;
    if (live) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }

  // Where a drop's flight ended: a splat on the floor, a wall or a car.
  #finish(p, time) {
    if (!p.mark || p.hit === HIT_NONE) return;
    const t = p.end, born = p.born + t;
    if (p.hit === HIT_WALL) return this.#wallMark(p, t, born);
    if (p.hit === HIT_SURFACE) return this.#surfaceMark(p, t, born);
    const f = Math.exp(-p.k * t), term = G / p.k;
    const along = Math.hypot(p.vx, p.vz) * f;
    const down = Math.abs((p.vy + term) * f - term);
    const angle = Number.isFinite(p.angle) ? p.angle : Math.atan2(p.vz, p.vx);
    if (p.hit === HIT_CAR) {
      if (!p.vehicle) return;
      const stretch = clamp(1 + .6 * Math.hypot(along, down) / 3, 1, 2.6);
      this.#carMark(p.vehicle, this.spatter, 'car', born, p.lx, p.ly, p.lz, p.lnx, p.lny, p.lnz, this.random() * 6.28,
        p.kind === 'speck' ? .02 + 3 * p.r : .04 + 5.5 * p.r, stretch, stretch > 1.6 ? 1 : 0);
      return;
    }
    this.#xzAt(p, t, this._p);
    const x = this._p.x, z = this._p.z;
    // Shallow, fast arrivals leave longer streaks than drops that land straight down.
    const stretch = 1 + .75 * along / Math.max(.6, down);
    const kind = p.kind === 'speck' ? 'speck' : p.kind === 'trail' ? 'trail' : 'drop';
    const size = kind === 'speck' ? .025 + 4 * p.r : .045 + 5.6 * p.r;
    const tile = kind === 'speck' ? 0 : stretch > 1.8 ? 1 : p.r > .016 && down > 3 ? 3 : kind === 'trail' && this.random() < .5 ? 3 : 0;
    const m = this.stain(x, p.floor, z, angle, size, born, false, { kind, stretch, tile });
    if (!m || kind !== 'drop' || p.r < .006) return;
    // Satellite droplets thrown ahead of a fast landing, along its travel. Seeded by the drop, so
    // the frame rate never changes them.
    const seed = p.dark * 7919;
    const k = Math.min(4, Math.floor(Math.hypot(along, down) * .7 * hash(seed) * Math.min(1.5, p.r / .01)));
    for (let i = 0; i < k; i++) {
      const a = angle + (hash(seed + i * 3 + 1) - .5) * .9, r = size * (.6 + .9 * hash(seed + i * 3 + 2)) * Math.min(2, stretch);
      this.stain(x + Math.cos(a) * r, p.floor, z + Math.sin(a) * r, a, .014 + .022 * hash(seed + i * 3 + 3), born, false,
        { kind: 'speck', stretch: 1.3 + .8 * hash(seed + i + 40), tile: 1, aspect: .5 });
    }
  }

  // The player's blood: wounds close when they are back to full health; a change of clothes or a
  // fresh start (after going down) takes the blood off. Only the street's HitEffects does this.
  #playerCare(time) {
    if (!this.host || !this.wounds) return;
    const me = this.playerOf();
    if (!me) return;
    const wardrobe = this.host.wardrobe;
    if (this._wardrobe !== undefined && wardrobe !== this._wardrobe) this.wounds.changeClothes(me, time);
    this._wardrobe = wardrobe;
    const down = isDown(me);
    if (this._down && !down) this.wounds.forget(me);
    this._down = down;
    if (!down && Number.isFinite(me.health) && me.health >= (me.maxHealth ?? 100)) this.wounds.heal(me);
  }

  // Wet pools for the footprints and tyre tracks: [x, z, radius, y] each.
  #wetPools(out) {
    let n = 0;
    const time = this.last, cap = out.length / 4;
    for (const m of this.marks) {
      if (!m.pool || n >= cap) continue;
      const age = time - m.born;
      if (age < .5 || age > m.wetFor * 1.2 || m.until - time < FADE) continue;
      let growth = m.grow > 0 ? 1 - Math.exp(-age / m.grow) : 1;
      if (m.cap) growth = Math.min(growth, m.cap);
      const r = .36 * m.size * growth + m.flow * growth * .5;
      if (r < .12) continue;
      out[n * 4] = m.x + m.fx * m.flow * growth * .25; out[n * 4 + 1] = m.z + m.fz * m.flow * growth * .25;
      out[n * 4 + 2] = r; out[n * 4 + 3] = m.y - LIFT;
      n++;
    }
    return n;
  }

  // One footprint or tyre tread segment, as strong as the blood still on the sole or tyre.
  #print(kind, x, z, y, angle, strength, tile, time) {
    const floor = this.heightAt(x, z, y + .3);
    if (!Number.isFinite(floor)) return;
    const tyre = kind === 'tyre';
    // A rolling tyre lays blood unevenly: patchy blocks, the dry tread once it is mostly wiped off.
    const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; // per spot, not the shared random stream
    const k = clamp(strength, 0, 1) * (tyre ? .8 + .25 * (h - Math.floor(h)) : 1);
    const m = this.stain(x, floor, z, angle, tyre ? .62 : .29, time, false,
      { kind, stretch: 1, aspect: tyre ? .34 : .4, tile: tyre && k < .45 ? 3 : tile, alpha: clamp(k, 0, 1) * (tyre ? .9 : .95) });
    if (m) { m.dry = .02; m.wetFor = 25; m.print = true; }
  }

  #drawMists(time) {
    const slots = this.slots.get(this.mist);
    const mesh = this.mist, info = slots.info, tr = this.transform;
    let live = 0;
    for (const m of this.mists) {
      const age = time - m.born;
      if (age > m.life) { this.spareMists.push(m); continue; }
      this.mists[live] = m;
      if (age < 0) { mesh.setMatrixAt(live, ZERO); info[live * 4] = 0; live++; continue; }
      // Mist slows quickly and settles slowly.
      const k = 5, f = -Math.expm1(-k * age) / k;
      tr.position.set(m.x + m.vx * f, m.y + m.vy * f - .25 * age * age, m.z + m.vz * f);
      const s = m.s0 + (m.s1 - m.s0) * Math.sqrt(age / m.life);
      tr.scale.set(s, s, s);
      tr.quaternion.identity();
      tr.updateMatrix();
      mesh.setMatrixAt(live, tr.matrix);
      const u = age / m.life;
      info[live * 4] = m.a * (1 - u) * (1 - u) * Math.min(1, age * 30);
      info[live * 4 + 1] = 0;
      this._color.setRGB(.25 + .12 * m.tone, .012, .014);
      mesh.setColorAt(live, this._color);
      live++;
    }
    this.mists.length = live;
    mesh.count = live;
    slots.live = live;
    if (live) slots.dirty = true;
  }

  #drawMarks(time) {
    // Every second, forget cars that left the game (their blood goes with them).
    if (this.host && time >= this.vehicleCheckAt) {
      this.vehicleCheckAt = time + 1;
      this.liveVehicles.clear();
      for (const v of hostVehicles(this.host)) this.liveVehicles.add(v);
      for (const [v, r] of this.roots) {
        if (!this.liveVehicles.has(v)) r.gone = true;
        if (r.gone || r.frame < this.frame - 600) this.roots.delete(v);
      }
    }
    let live = 0;
    for (const m of this.marks) {
      let expired = m.until <= time;
      if (m.vehicle && (this.#rootOf(m.vehicle).gone || (this.host && !this.liveVehicles.has(m.vehicle) && this.vehicleCheckAt > 0))) expired = true;
      if (expired) { this.#retire(m); continue; }
      this.marks[live++] = m;
      if (time < m.next && !m.vehicle) continue;
      this.#writeMark(m, time);
    }
    this.marks.length = live;
  }

  #writeMark(m, time) {
    const slots = this.slots.get(m.batch);
    const mesh = m.batch, info = slots.info, i = m.slot;
    const age = time - m.born;
    if (age < 0) {
      mesh.setMatrixAt(i, ZERO);
      info[i * 4] = 0;
      slots.dirty = true;
      m.next = m.born;
      return;
    }
    let growth;
    if (m.grow > 0 && m.kind !== 'run') {
      growth = 1 - Math.exp(-age / m.grow);
      if (m.cap) growth = Math.min(growth, m.cap);
      growth = Math.max(.06, growth);
    } else growth = Math.min(1, .5 + age * 9);
    const fade = clamp((m.until - time) / FADE, 0, 1);
    const tr = this.transform;
    if (m.vehicle) {
      const root = this.#rootOf(m.vehicle).m;
      const s = m.size * growth;
      this._m.multiplyMatrices(root, m.local).multiply(this._m2.makeScale(s * m.stretch, s * m.aspect / Math.sqrt(m.stretch), 1));
      mesh.setMatrixAt(i, this._m);
    } else if (m.kind === 'run') {
      // A run hangs from where the drop struck and lengthens downward.
      const len = m.run * (1 - Math.exp(-age / m.grow));
      const w = m.size;
      const h = Math.max(w, len + w * .5);
      tr.position.set(m.x, m.top - h * .5 + w * .25, m.z);
      tr.quaternion.copy(m.q);
      tr.scale.set(w * 1.4, h, 1);
      tr.updateMatrix();
      mesh.setMatrixAt(i, tr.matrix);
    } else {
      // A pool spreads unevenly: one axis leads, the other catches up.
      let gy = growth;
      if (m.skew !== 1 && m.grow > 0) {
        growth = Math.max(.06, 1 - Math.exp(-age / (m.grow * m.skew)));
        gy = Math.max(.06, 1 - Math.exp(-age / (m.grow / m.skew)));
        if (m.cap) { growth = Math.min(growth, m.cap); gy = Math.min(gy, m.cap); }
      }
      const scale = m.size * growth;
      // Downhill creep: the uphill edge stays put while the pool lengthens along the slope.
      const run = m.flow * growth * (1 - Math.exp(-age * .08));
      const half = run * .5;
      tr.position.set(m.x + m.fx * half, m.y - m.slope * half, m.z + m.fz * half);
      tr.quaternion.copy(m.q);
      tr.scale.set(scale * m.stretch + run, m.size * gy * m.aspect / Math.sqrt(m.stretch), 1);
      tr.updateMatrix();
      mesh.setMatrixAt(i, tr.matrix);
    }
    // Fresh glossy crimson darkens to a brown-black crust; small marks dry first. A deep pool is
    // nearly black-red, and clots from its rim inward over a minute or two (goreInfo.w).
    const dry = 1 - Math.exp(-age * m.dry), wet = Math.exp(-age / m.wetFor);
    const tone = .88 + .24 * m.tone;
    // Prints and tyre tread carry a thin film: darker, browner than a fresh splash.
    const red = m.pool ? .16 + .07 * wet : m.print ? .14 + .05 * wet : .26 + .09 * wet;
    this._color.setRGB((red * (1 - dry) + .045 * dry) * tone, (.003 * (1 - dry) + .013 * dry) * tone, (.005 * (1 - dry) + .009 * dry) * tone);
    mesh.setColorAt(i, this._color);
    info[i * 4] = m.alpha * fade * Math.min(1, .35 + age * 8);
    info[i * 4 + 1] = wet;
    info[i * 4 + 2] = m.tile;
    info[i * 4 + 3] = 1 - Math.exp(-age / (m.pool ? 70 : 25));
    slots.dirty = true;
    // Growing, fading or anchored marks redraw every frame; settled ones only now and then.
    const busy = age < 1.5 || (m.grow > 0 && age < m.grow * 5 && !(m.cap && age > 2)) || time > m.until - FADE;
    m.next = busy ? time : time + .5 + .3 * m.tone;
  }

  /**
   * A person's worst wound for animation (clutching it, limping on a leg wound):
   * `{part, side, bleed, at, kill}` or null. Parts: torso, head, upperArm, forearm, thigh, shin.
   */
  woundOf(body, out = {}) {
    return body && this.wounds ? this.wounds.worst(body, out) : null;
  }

  /**
   * The pose hint people.js layers on a wounded person (gore-pose.js hurtPose): a hand to the
   * wound, a hunch, a favoured leg. One reused object (read it before the next call), or null.
   */
  hurtOf(body) {
    return body && this.wounds?.owners.length ? this.wounds.hurt(body, this.last, this._hurt) : null;
  }

  /** Counts for tests and the evidence scripts. */
  stats() {
    const kinds = {};
    for (const m of this.marks) kinds[m.kind] = (kinds[m.kind] ?? 0) + 1;
    return { drops: this.drops.length, mist: this.mists.length, gibs: this.gibBits.length, marks: this.marks.length, kinds,
      wounds: this.wounds?.count ?? 0, settling: this.settling.length, pending: this.pending.length };
  }

  /** Removes all blood at once (a new session or a reset). */
  clear() {
    for (const m of this.marks) this.#retire(m);
    this.marks.length = this.drops.length = this.mists.length = this.settling.length = this.pending.length = 0;
    this.gibSpare.push(...this.gibBits);
    this.gibBits.length = 0;
    this.gibMesh.count = 0;
    for (const s of this.slots.values()) { s.clear(); s.dirty = true; s.flush(); }
    this.droplets.count = 0;
    this.roots.clear();
    this.wounds?.clear();
    this.tracks.clear();
  }

  dispose() {
    for (const mesh of [this.pools, this.stains, this.smears, this.spatter, this.prints, this.droplets, this.mist, this.gibMesh]) {
      mesh.removeFromParent();
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.wounds?.dispose();
  }
}
