// The destruction side of the game: binds the shared damage state (destruct-state.js) to the city, turns its events
// into rebuilt building meshes (destruct-mesh.js), rigid-body debris (destruct-physics.js) and falling fixtures
// (destruct-fixtures.js), feeds car impacts into it through vehicleStep's breakable-obstacle hooks, and keeps settled
// rubble as a low pile cars climb (slowly) and people walk on. Created once by Roam; everything is local to this
// browser session.
import * as THREE from 'three';
import { MAT, GeoBuffer } from './houses.js';
import { SURFACE } from './config.js';
import { VEHICLES } from './vehicle.js';
import { bindDestruction, onDestruct, WALL } from './destruct-state.js';
import { DebrisPhysics, quatFrom, quatAlong } from './destruct-physics.js';
import { buildDamaged, describeGeometry, intactBuilding, paletteOf, forgetBuilding, pinBuilding, setIntactSource, paneAt, DEBRIS_COLOURS as C } from './destruct-mesh.js';
import { DestructionEffects } from './destruct-effects.js';
import { edgeFrames, nearestEdge } from './destruct-collide.js';
import { FixtureView } from './destruct-fixtures.js';
import { inSight } from './despawn-sight.js';
import { hypot, hypot3 } from './object-shape.js';

const BRICK_WALLS = new Set([MAT.BRICK, MAT.VARIEGATED_BRICK, MAT.BLENDED_BRICK]);
const DUST_MAX = 120;
const RUBBLE_PER_BUILDING = 520;
const PILE_CELL = 0.5;
const RESTORE_FAR = 600; // m: damage further than this from the player, out of view, is put back (restoreFar)
const REBUILD_AFTER = 60; // s: damaged/collapsed houses automatically rebuild after this idle period once clear
const FIXTURE_REBUILD_AFTER = 55; // s: knocked-down poles/signs/trees stand back up once clear
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Dust colours (linear): plaster and drywall, brick, earth and roofing, smoke.
const DUST = { plaster: [0.8, 0.77, 0.72], wall: [0.62, 0.58, 0.52], brick: [0.52, 0.32, 0.25], earth: [0.44, 0.38, 0.31], smoke: [0.16, 0.15, 0.15] };
const FIBREGLASS = [0.86, 0.68, 0.32];
const DENSITY = { wood: 520, brick: 1850, plaster: 900, glass: 2500, metal: 2600, concrete: 2300, shingle: 1100, interior: 400 };

export class DestructionView {
  constructor(roam) {
    this.roam = roam;
    this.world = roam.world;
    this.view = roam.view;
    this.scene = roam.scene;
    this.time = 0;
    const low = roam.tier === 'low' || roam.quality?.terrainDetail < 1;
    this.group = new THREE.Group();
    this.group.name = 'destruction';
    this.scene.add(this.group);
    this.palettes = new Map();
    this.rubble = new Map(); // building id -> baked debris [{c, R, h, color, mat}]
    this.piles = new Map(); // building id -> height field
    this.pileIndex = new Map();
    this.dirty = new Map(); // building id -> time due
    this.frames = new WeakMap(); // poly array -> edge frames
    this.suspend = 0;
    this.state = bindDestruction(this.world, { describe: (b) => this.describe(b), rng: roam.rng ?? Math.random,
      glassAt: (b, x, y, z) => this.glassAt(b, x, y, z) });
    // The city's own near buffer for an undamaged building: describing it then costs no second build.
    setIntactSource((b, lod) => (lod === 'near' ? this.view?.buildingGeometry?.(b.id) ?? null : null));
    this.prepareAt = 0;
    this.physics = new DebrisPhysics({
      groundAt: (x, z) => this.world.heightAt(x, z),
      buildingPush: (x, y, z, ignore) => this.buildingPush(x, y, z, ignore),
      maxBodies: low ? 140 : 240, maxAwake: low ? 80 : 150,
    });
    this.physics.onSleep = (b) => { if (b.data && !b.data.keep) b.data.sleptAt = this.time; };
    this.physics.onHit = (b, hit) => this.bodyHit(b, hit);
    this.physics.onRemove = (b, why) => { if ((why === 'settled' || why === 'baked') && b.data && !b.data.keep) this.bakeBody(b); };
    this.debrisMaterial = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.02 });
    this.barkMaterial = new THREE.MeshStandardMaterial({ color: 0x5a4c3e, roughness: 1 });
    this.leafMaterial = new THREE.MeshStandardMaterial({ color: 0x48602f, roughness: 1, flatShading: true });
    this.debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.debrisMaterial, this.physics.maxBodies);
    this.debris.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.physics.maxBodies * 3), 3);
    this.debris.count = 0;
    this.debris.castShadow = true;
    this.debris.receiveShadow = true;
    this.debris.frustumCulled = false;
    this.debris.name = 'building debris';
    this.group.add(this.debris);
    this.initDust();
    this.effects = new DestructionEffects(this, { low });
    this.m4 = new THREE.Matrix4();
    this.v3 = new THREE.Vector3();
    this.s3 = new THREE.Vector3();
    this.q4 = new THREE.Quaternion();
    this.c3 = new THREE.Color();
    this.vehicleBoxes = [];
    this.people = [];
    this.nearOpts = { fixtures: [], openings: [], onImpact: (e) => this.vehicleImpact(e) };
    this.push = { nx: 0, ny: 0, nz: 0, depth: 0, id: null };
    this.fixtures = new FixtureView(this);
    this.off = onDestruct('*', (e) => { if (e.state === this.state) this.event(e); });
    this.installHeight();
    // avatar.js asks this before a yard fence footprint blocks someone on foot (a knocked-down panel is a gap).
    this.world.footprintGapAt = (x, z, radius) => this.fixtures.gapAt(x, z, radius);
    this.untick = roam.on?.('tick', (dt) => this.update(dt));
    // Multiplayer: what breaks here is sent to the other players and theirs is applied here (roam-net 'ev' k:'destruct').
    this.outbox = [];
    this.sendAt = 0;
    this.origin = new Map(); // building id -> 'local' | 'remote' (who broke it, so only the breaker sends its falls)
    this.unremote = roam.on?.('remote-destruct', (m) => this.receive(m?.msg));
  }

  // ---------- multiplayer ----------

  /** Turn a local damage event into an op for the other players (destruct-state.js applyRemote format). */
  shareEvent(e) {
    if (e.type === 'shatter') {
      if (e.remote) return;
    } else if (e.type === 'break' || e.type === 'fall' || e.type === 'collapse-start') {
      if (e.remote) { this.origin.set(e.id, 'remote'); return; }
      if (e.type === 'break') this.origin.set(e.id, 'local');
      else if (this.origin.get(e.id) === 'remote') return;
    } else if (e.type !== 'fixture' || e.condition !== 'down' || e.remote) return;
    if (!this.roam.net?.online || typeof this.roam.net.sendLiveEv !== 'function') return;
    const q = (v) => Math.round(v * 100) / 100;
    const kind = typeof e.kind === 'string' ? e.kind : 'impact';
    let op = null;
    if (e.type === 'break') {
      const r = this.state.buildings.get(e.id);
      if (r) op = ['b', e.id, e.section, q(e.depth), q(e.y1 - r.floor), kind];
    } else if (e.type === 'fall') op = ['r', e.id, e.element, e.index];
    else if (e.type === 'collapse-start') op = ['c', e.id, e.style, q(e.origin?.[0] ?? e.point[0]), q(e.origin?.[1] ?? e.point[2]), kind];
    else if (e.type === 'shatter') op = ['g', e.id, q(e.point[0]), q(e.point[1]), q(e.point[2]), q(e.normal?.[0] ?? 0), q(e.normal?.[1] ?? 0)];
    else op = ['f', e.id, q(e.dir?.[0] ?? 1), q(e.dir?.[1] ?? 0), kind];
    if (op) this.outbox.push(op);
    if (this.outbox.length > 240) this.outbox.splice(0, this.outbox.length - 240);
  }

  /** Send queued ops: at most ~3 messages a second, each under the relay's 1 KB event limit. */
  flushShared() {
    if (!this.outbox.length || this.time < this.sendAt) return;
    const net = this.roam.net;
    if (!net?.online || typeof net.sendLiveEv !== 'function') { this.outbox.length = 0; return; }
    this.sendAt = this.time + 0.3;
    const ops = [];
    let size = 40;
    while (this.outbox.length) {
      const n = JSON.stringify(this.outbox[0]).length + 1;
      if (size + n > 880 && ops.length) break;
      ops.push(this.outbox.shift());
      size += n;
    }
    net.sendLiveEv({ k: 'destruct', o: ops });
  }

  /** Ops from another player: applied in order, each idempotent; malformed ones are ignored. */
  receive(msg) {
    const ops = msg?.o;
    if (!Array.isArray(ops) || ops.length > 64) return;
    for (const op of ops) {
      if (!Array.isArray(op) || op.length > 8) continue;
      if (op[0] === 'f' && typeof op[1] === 'string' && op[1].startsWith('tree:')) this.fixtures.treeFixture(Number(op[1].slice(5)));
      if (op[0] === 'f' && typeof op[1] === 'string' && !this.state.fixture(op[1])) {
        // A porch post: its building's record registers it.
        const m = /^(.*):porch:\d+:post:\d+$/.exec(op[1]);
        if (m) this.state.record(this.idFrom(m[1]));
      }
      try { this.state.applyRemote(op, { time: this.time }); } catch (err) { globalThis.console?.warn?.('destruct op', err); }
    }
  }

  /**
   * Where a building's rubble lies (for fire's smoulder and hot spots): the heaps of settled debris, largest first,
   * as [{x, y, z, r}] (at most `max`), or [] before anything has settled.
   */
  ruinPile(id, max = 24) {
    const list = this.rubble.get(id) ?? [];
    return list.map(p => ({ x: p.c[0], y: p.c[1], z: p.c[2], r: Math.max(p.h[0], p.h[1], p.h[2]) }))
      .sort((a, b) => b.r - a.r).slice(0, max);
  }

  /** A building id from text (ids are numbers in the city data, strings in some tests). */
  idFrom(text) {
    const n = Number(text);
    return Number.isFinite(n) && this.state.building(n) ? n : text;
  }

  // ---------- building geometry ----------

  describe(b) {
    const opts = this.view?.buildingOptions?.(b.id, 'near');
    if (!opts) return null;
    this.suspend++;
    try {
      const { buf, result } = intactBuilding(b, b.poly.map(p => [p[0], p[1]]), opts, 'near');
      this.palettes.set(b.id, paletteOf(buf));
      return describeGeometry(buf, result, b, edgeFrames(b.poly));
    } finally { this.suspend--; }
  }

  palette(id) {
    return this.palettes.get(id) ?? { wall: C.plaster, wallMat: MAT.PLAIN, roof: C.shingle, roofMat: MAT.SHINGLE };
  }

  builder(id) {
    return (buf, b, opts) => {
      const rec = this.state.buildings.get(id);
      this.suspend++;
      try {
        if (!rec) return intactBuilding(b, b.poly, opts, opts?.lod === 'far' ? 'far' : 'near').result;
        return buildDamaged(buf, b, opts, rec, opts.ground ?? ((x, z) => this.world.heightAt(x, z)),
          { rubble: this.rubble.get(id), fixtureState: (fid) => this.state.fixtureState(fid) });
      } finally { this.suspend--; }
    };
  }

  markDirty(id, delay = 0) {
    if (!this.dirty.has(id)) this.keepIntact(id);
    const due = this.time + delay;
    const was = this.dirty.get(id);
    this.dirty.set(id, was == null ? due : Math.min(was, due));
  }

  /** Hold the undamaged geometry of a building that is being damaged: every rebuild clips it. */
  keepIntact(id) {
    const b = this.state.building(id);
    const r = this.state.buildings.get(id);
    const opts = b && r && this.view?.buildingOptions?.(id, 'near');
    if (!opts) return;
    this.suspend++;
    try { intactBuilding(b, r.poly0, opts, 'near'); pinBuilding(id); } catch { /* the builder builds it */ } finally { this.suspend--; }
  }

  /**
   * Idle frames: index the buildings a slice at a time, then work out the structure of the buildings ahead of the
   * player (sections, bays, porches), so the first crash into one costs only the damage itself.
   */
  prepareNearby() {
    if (this.time < this.prepareAt || this.dirty.size || this.physics.stats.awake > 60) return;
    this.prepareAt = this.time + 0.2;
    if (!this.state.indexBuildings(600)) return;
    const p = this.roam.player;
    if (!p || !Number.isFinite(p.x)) return;
    const v = this.roam.myVehicle?.();
    const lead = v ? clamp(Math.abs(v.speed ?? 0), 0, 25) : 2;
    const h = v?.heading ?? 0;
    const x = p.x + Math.sin(h) * lead, z = p.z + Math.cos(h) * lead;
    let best = null, bestD = Infinity;
    for (const b of this.state.buildingsNear(x, z, v ? 30 : 16)) {
      const id = this.state.idOf(b);
      if (this.state.isReady(id) || b.__destructSkip) continue;
      const box = b.__destructBox;
      const d = hypot((box[0] + box[2]) / 2 - x, (box[1] + box[3]) / 2 - z);
      if (d < bestD) { bestD = d; best = b; }
    }
    if (best && !this.state.prepare(this.state.idOf(best))) best.__destructSkip = true;
    else if (best && !this.warmed) this.warm(this.state.idOf(best));
  }

  /**
   * Once a session, on an idle frame: build a damaged copy of a prepared building and throw it away, so the code
   * that cuts holes is already compiled when the first real crash comes.
   */
  warm(id) {
    this.warmed = true;
    const r = this.state.prepared.get(id);
    const b = r?.building;
    const opts = b && this.view?.buildingOptions?.(id, 'near');
    const s = r?.sections.find(x => x.kind === 'wall');
    if (!opts || !s) return;
    const sections = r.sections.map(x => (x === s ? { ...x, state: 'broken', depth: 1.2, y0: -0.4, y1: 2 } : x));
    const fake = { ...r, sections, cuts: [{ edge: s.edge, t0: s.t0, t1: s.t1, depth: 1.2 }] };
    this.suspend++;
    try { buildDamaged(new GeoBuffer(), b, opts, fake, opts.ground ?? ((x, z) => this.world.heightAt(x, z)), { rubble: [], fixtureState: () => null }); } catch { /* only a warm-up */ } finally { this.suspend--; }
  }

  rebuild() {
    if (!this.dirty.size || !this.view?.replaceBuilding) return;
    const t0 = performance.now();
    for (const [id, due] of this.dirty) {
      if (due > this.time) continue;
      this.dirty.delete(id);
      this.view.replaceBuilding(id, this.builder(id));
      if (performance.now() - t0 > 6) break;
    }
  }

  // ---------- events ----------

  event(e) {
    this.shareEvent(e);
    switch (e.type) {
      case 'break': this.breakDebris(e); this.breakEffects(e); this.markDirty(e.id, 0.012); this.sound(e.point, 0.9, e.material === 'masonry' ? 'stone' : 'timber'); break;
      case 'damage': if (e.cracked) this.markDirty(e.id, 0.1); break;
      case 'fall': this.fallDebris(e); this.fallEffects(e); this.markDirty(e.id); break;
      case 'sag': this.sagEffects(e); this.markDirty(e.id, 0.05); break;
      case 'shatter': this.shatterEffects(e); this.markDirty(e.id, 0.03); break;
      case 'bullet': this.bulletEffects(e); if (e.cracked) this.markDirty(e.id, 0.1); break;
      case 'collapse-start': {
        const r = this.state.buildings.get(e.id);
        if (r) {
          this.dust(e.point[0], r.floor + 1, e.point[2], Math.sqrt(r.area) / 3, 1.5, r.material === 'frame' ? DUST.plaster : DUST.brick);
          this.effects?.burst(e.point[0], r.floor + 1.5, e.point[2], { n: 30, kind: 'grit', colors: [this.palette(e.id).wall, C.plaster, C.mortar],
            speed: 3, up: 3, box: [Math.sqrt(r.area), 2, Math.sqrt(r.area)] });
        }
        this.sound(e.point, 1, 'stone');
        break;
      }
      case 'collapse': this.markDirty(e.id, 0.05); this.effects?.clearHoles(e.id); break;
      case 'char': this.markDirty(e.id, 0.4); break;
      case 'fixture': this.fixtures.onFixture(e); break;
      case 'explosion': {
        const [x, y, z] = e.point;
        this.physics.blast(x, y ?? this.world.heightAt(x, z), z, e.radius, clamp(Math.cbrt(e.energy) / 18, 3, 30));
        this.dust(x, (y ?? this.world.heightAt(x, z)) + 0.5, z, clamp(e.radius / 6, 1, 4), 1.5);
        break;
      }
      case 'reset': this.resetView(e.id); this.effects?.clearHoles(e.id); break;
      default: break;
    }
  }

  /** A porch post or a building's own fixture went down: rebuild the house without it, drop a post. */
  fixtureDown(f, e) {
    this.markDirty(f.building);
    const g = this.world.heightAt(f.x, f.z);
    const h = Math.max(1.6, f.height ?? 2.5);
    const dir = e.dir ?? [1, 0];
    this.spawn({ x: f.x, y: g + h / 2 + 0.1, z: f.z, hx: 0.06, hy: h / 2, hz: 0.06, kind: 'wood', color: C.stud ?? [0.6, 0.5, 0.4],
      mat: MAT.WOOD, source: f.building, vx: dir[0] * Math.min(8, (e.speed ?? 6) * 0.6), vy: 0.5, vz: dir[1] * Math.min(8, (e.speed ?? 6) * 0.6),
      wx: dir[1] * 2, wz: -dir[0] * 2 });
  }

  resetView(id) {
    const ids = id == null ? [...this.rubble.keys(), ...this.dirty.keys(), ...this.state.buildings.keys()] : [id];
    for (const k of ids) {
      this.rubble.delete(k);
      this.removePile(k);
      forgetBuilding(k);
      this.view?.replaceBuilding?.(k, null);
      this.dirty.delete(k);
    }
    for (const b of [...this.physics.bodies]) if (id == null || b.source === id) { b.data && (b.data.keep = true); this.physics.remove(b, 'reset'); }
  }

  // ---------- debris ----------

  spawn({ x, y, z, hx, hy, hz, kind = 'wood', color, mat = MAT.PLAIN, source = null, q, vx = 0, vy = 0, vz = 0, wx, wy, wz, mass }) {
    const m = mass ?? Math.max(0.5, DENSITY[kind] ?? 600) * 8 * hx * hy * hz;
    const r = this.state.rng ?? Math.random;
    return this.physics.spawn({ x, y, z, hx, hy, hz, mass: m, q: q ?? quatFrom(r() * 6.28, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6),
      vx, vy, vz, wx: wx ?? (r() - 0.5) * 6, wy: wy ?? (r() - 0.5) * 6, wz: wz ?? (r() - 0.5) * 6,
      friction: kind === 'glass' ? 0.4 : kind === 'metal' ? 0.45 : 0.7, restitution: kind === 'brick' || kind === 'concrete' ? 0.08 : 0.18,
      source, data: { color, mat, kind } });
  }

  /** Pieces thrown from a section that broke: boards, studs, drywall and siding, or bricks, or glass, or door panels. */
  breakDebris(e) {
    const r = this.state.buildings.get(e.id);
    if (!r) return;
    const pal = this.palette(e.id);
    const rnd = this.state.rng ?? Math.random;
    const [ax, az] = e.a, [bx, bz] = e.b;
    const len = hypot(bx - ax, bz - az) || 1;
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    const n = e.normal ?? [-e.inward[0], -e.inward[1]];
    const into = [-n[0], -n[1]];
    const speed = clamp(Math.sqrt((e.energy ?? 5e4) / 900), 2.5, 13);
    const wall = pal.wall, wallMat = pal.wallMat;
    const kinds = [];
    if (e.part === 'garage-door') {
      for (let k = 0; k < 3; k++) kinds.push(['metal', [len * 0.48, 0.27, 0.025], wall, MAT.SECTIONAL_GARAGE]);
      for (let k = 0; k < 3; k++) kinds.push(['wood', [0.6 + rnd() * 0.6, 0.05, 0.04], C.stud, MAT.WOOD]);
    } else if (e.part === 'storefront') {
      for (let k = 0; k < 10; k++) kinds.push(['glass', [0.12 + rnd() * 0.25, 0.1 + rnd() * 0.3, 0.008], C.glass, MAT.GLASS]);
      for (let k = 0; k < 2; k++) kinds.push(['metal', [0.9 + rnd(), 0.03, 0.05], C.metal, MAT.METAL]);
    } else if (e.part === 'interior') {
      for (let k = 0; k < 6; k++) kinds.push(['plaster', [0.25 + rnd() * 0.45, 0.2 + rnd() * 0.35, 0.007], C.drywall, MAT.PLAIN]);
      for (let k = 0; k < 4; k++) kinds.push(['wood', [0.8 + rnd() * 1.2, 0.045, 0.022], C.stud, MAT.WOOD]);
      for (let k = 0; k < 2; k++) kinds.push(['interior', [0.35 + rnd() * 0.3, 0.3 + rnd() * 0.3, 0.3 + rnd() * 0.3], C.furniture[(rnd() * 4) | 0], MAT.PLAIN]);
    } else if (e.material === 'masonry' || e.material === 'concrete' || e.material === 'veneer') {
      const brick = e.material === 'concrete' ? C.concrete : BRICK_WALLS.has(wallMat) ? wall : C.brick;
      const pieces = Math.round(clamp(len * 5, 8, 16));
      for (let k = 0; k < pieces; k++) {
        const big = rnd() < 0.35;
        kinds.push([e.material === 'concrete' ? 'concrete' : 'brick', big ? [0.18 + rnd() * 0.25, 0.08 + rnd() * 0.12, 0.08 + rnd() * 0.08] : [0.1, 0.035, 0.05],
          brick, e.material === 'concrete' ? MAT.CONCRETE : MAT.BRICK]);
      }
      if (e.material === 'veneer') for (let k = 0; k < 4; k++) kinds.push(['wood', [1 + rnd() * 1.2, 0.045, 0.022], C.stud, MAT.WOOD]);
    } else if (e.material === 'metal') {
      for (let k = 0; k < 4; k++) kinds.push(['metal', [0.5 + rnd() * 0.6, 0.4 + rnd() * 0.4, 0.006], wall, MAT.METAL]);
      for (let k = 0; k < 3; k++) kinds.push(['metal', [1 + rnd(), 0.05, 0.03], C.metal, MAT.METAL]);
    } else {
      const pieces = Math.round(clamp(len * 3.2, 6, 12));
      for (let k = 0; k < pieces; k++) {
        const t = rnd();
        if (t < 0.4) kinds.push(['wood', [0.5 + rnd() * 0.8, 0.08, 0.012], wall, wallMat === MAT.PLAIN ? MAT.SIDING : wallMat]);
        else if (t < 0.65) kinds.push(['wood', [0.7 + rnd() * 1.1, 0.045, 0.022], C.stud, MAT.WOOD]);
        else if (t < 0.88) kinds.push(['plaster', [0.25 + rnd() * 0.35, 0.2 + rnd() * 0.3, 0.007], C.drywall, MAT.PLAIN]);
        else kinds.push(['interior', [0.2 + rnd() * 0.2, 0.15, 0.05], C.insulation, MAT.PLAIN]);
      }
    }
    const y0 = e.y0 + 0.3, y1 = Math.max(y0 + 0.3, e.y1);
    for (const [kind, h, color, mat] of kinds) {
      const t = rnd();
      const x = ax + (bx - ax) * t - into[0] * 0.15, z = az + (bz - az) * t - into[1] * 0.15;
      const y = y0 + rnd() * (y1 - y0);
      const s = speed * (0.35 + rnd() * 0.7);
      const side = (rnd() - 0.5) * 2.2;
      this.spawn({ x, y, z, hx: h[0], hy: h[1], hz: h[2], kind, color: this.tint(color, rnd, r.char), mat, source: e.id,
        q: quatAlong(ux, uz, (rnd() - 0.5) * 1.2, (rnd() - 0.5) * 1.2),
        vx: into[0] * s + ux * side, vy: 0.6 + rnd() * 2.6, vz: into[1] * s + uz * side });
    }
    this.dust((ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2, clamp(len / 2.6, 0.6, 1.6),
      e.material === 'masonry' || e.material === 'veneer' || e.material === 'concrete' ? 1.2 : 0.7);
  }

  tint(color, rnd, char = 0) {
    const k = (0.88 + rnd() * 0.2) * (1 - 0.8 * char);
    return [color[0] * k, color[1] * k, color[2] * k];
  }

  /** A structural element that just fell: a roof bay, the wall over a hole, a wall section, a porch roof. */
  fallDebris(e) {
    const r = this.state.buildings.get(e.id);
    if (!r) return;
    const rnd = this.state.rng ?? Math.random;
    const pal = this.palette(e.id);
    const char = e.char ?? 0;
    const masonry = e.material === 'masonry' || e.material === 'concrete' || e.material === 'veneer';
    if (e.element === 'roof') {
      const [cx, cy, cz] = e.center;
      const w = e.x1 - e.x0, d = e.z1 - e.z0;
      const alongX = w >= d;
      const pieces = Math.max(w, d) > 3.4 ? 2 : 1;
      const thick = 0.12 + 0.08 * (e.floors - 1);
      for (let k = 0; k < pieces; k++) {
        const off = pieces === 1 ? 0 : (k - 0.5) * (alongX ? w : d) / 2;
        const hx = (alongX ? w / pieces : w) / 2 - 0.05, hz = (alongX ? d : d / pieces) / 2 - 0.05;
        this.spawn({ x: cx + (alongX ? off : 0), y: cy, z: cz + (alongX ? 0 : off), hx, hy: thick, hz, kind: 'shingle',
          color: this.tint(pal.roof, rnd, char), mat: pal.roofMat, source: e.id, mass: e.mass / pieces,
          q: quatFrom((rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5), vy: -0.8,
          wx: (rnd() - 0.5) * 1.6, wy: (rnd() - 0.5) * 0.4, wz: (rnd() - 0.5) * 1.6 });
      }
      for (let k = 0; k < 3; k++) {
        this.spawn({ x: cx + (rnd() - 0.5) * w * 0.6, y: cy - 0.4, z: cz + (rnd() - 0.5) * d * 0.6, hx: Math.min(w, d) * 0.4, hy: 0.09, hz: 0.025,
          kind: 'wood', color: this.tint(C.stud, rnd, char), mat: MAT.WOOD, source: e.id, vy: -0.5 });
      }
      for (let k = 0; k < 3; k++) {
        this.spawn({ x: cx + (rnd() - 0.5) * w, y: cy + 0.4, z: cz + (rnd() - 0.5) * d, hx: 0.2 + rnd() * 0.15, hy: 0.015, hz: 0.15 + rnd() * 0.1,
          kind: 'shingle', color: this.tint(pal.roof, rnd, char), mat: pal.roofMat, source: e.id, vy: 1 });
      }
      if (e.floors > 1) {
        this.spawn({ x: cx, y: r.floor + (r.wallTop - r.floor) / 2, z: cz, hx: w / 2 - 0.15, hy: 0.12, hz: d / 2 - 0.15, kind: 'wood',
          color: this.tint(C.floorWood ?? C.stud, rnd, char), mat: MAT.WOOD, source: e.id, mass: e.mass * 0.4, vy: -0.4,
          q: quatFrom(0, (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.3) });
      }
      this.dust(cx, r.wallTop, cz, 1.2, 0.9);
      this.sound([cx, cy, cz], 0.7, 'timber');
      return;
    }
    if (e.element === 'upper' || e.element === 'wall') {
      const [cx, cy, cz] = e.center;
      const [ux, uz] = e.axis;
      const out = [-e.inward[0], -e.inward[1]];
      const len = e.size[0], h = e.size[1];
      const lean = e.lean && hypot(e.lean[0], e.lean[1]) > 0.1 ? e.lean : out;
      // Topple about the wall line, top first, mostly outward (or with the collapse).
      const sign = Math.sign(-uz * lean[0] + ux * lean[1]) || 1;
      const pieces = len > 1.6 ? 2 : 1;
      const rows = e.element === 'wall' && h > 2.2 ? 2 : 1;
      const color = this.tint(pal.wall, rnd, char);
      for (let i = 0; i < pieces; i++) {
        for (let j = 0; j < rows; j++) {
          const off = pieces === 1 ? 0 : (i - 0.5) * len / 2;
          const hy = h / rows / 2 - 0.03, y = e.y0 + (j + 0.5) * h / rows;
          const w = (0.8 + rnd() * 1.2) * sign * (e.element === 'upper' ? 0.6 : 1);
          this.spawn({ x: cx + ux * off, y, z: cz + uz * off, hx: len / pieces / 2 - 0.04, hy, hz: masonry ? 0.13 : 0.08,
            kind: masonry ? 'brick' : 'wood', color, mat: pal.wallMat, source: e.id,
            mass: e.mass / pieces / rows, q: quatAlong(ux, uz, 0, (rnd() - 0.5) * 0.1),
            vx: lean[0] * 0.5, vy: -0.3, vz: lean[1] * 0.5, wx: ux * w, wy: 0, wz: uz * w });
        }
      }
      if (masonry) {
        for (let k = 0; k < 6; k++) {
          const t = rnd() - 0.5;
          this.spawn({ x: cx + ux * t * len, y: e.y0 + rnd() * h, z: cz + uz * t * len, hx: 0.15 + rnd() * 0.15, hy: 0.06 + rnd() * 0.05, hz: 0.08,
            kind: 'brick', color: this.tint(BRICK_WALLS.has(pal.wallMat) ? pal.wall : C.brick, rnd, char), mat: MAT.BRICK, source: e.id,
            vx: lean[0] * 2 + (rnd() - 0.5) * 2, vy: rnd() * 2, vz: lean[1] * 2 + (rnd() - 0.5) * 2 });
        }
      }
      this.dust(cx, e.y0 + 0.5, cz, 0.9, masonry ? 1.2 : 0.7);
      return;
    }
    if (e.element === 'porch') {
      const [cx, cy, cz] = e.center;
      const [ux, uz] = e.axis;
      const out = [-e.inward[0], -e.inward[1]];
      const len = e.size[0], depth = e.size[2];
      // Hinged at the wall: the outer edge drops first.
      const sign = -Math.sign(uz * out[0] - ux * out[1]) || 1;
      const pieces = len > 3.5 ? 2 : 1;
      for (let i = 0; i < pieces; i++) {
        const off = pieces === 1 ? 0 : (i - 0.5) * len / 2;
        this.spawn({ x: cx + ux * off, y: cy, z: cz + uz * off, hx: len / pieces / 2 - 0.05, hy: 0.09, hz: depth / 2 - 0.05, kind: 'shingle',
          color: this.tint(pal.roof, rnd, char), mat: pal.roofMat, source: e.id, mass: e.mass / pieces,
          q: quatAlong(ux, uz), vx: out[0] * 0.4, vy: -0.4, vz: out[1] * 0.4, wx: ux * 1.6 * sign, wy: 0, wz: uz * 1.6 * sign });
      }
      this.spawn({ x: cx, y: cy - 0.3, z: cz, hx: len / 2 - 0.1, hy: 0.1, hz: 0.06, kind: 'wood', color: this.tint(C.stud, rnd, char),
        mat: MAT.WOOD, source: e.id, q: quatAlong(ux, uz), vy: -0.2, wx: ux * sign, wy: 0, wz: uz * sign });
      this.dust(cx, e.y0, cz, 0.8, 0.6);
      this.sound(e.center, 0.6, 'timber');
    }
  }

  bodyHit(b, hit) {
    const energy = 0.5 * b.m * hit.speed * hit.speed;
    if (hit.kind === 'building' && hit.other != null && hit.other !== b.source && energy > 3000) {
      this.state.damageBuilding(hit.other, [hit.x, hit.y, hit.z], energy * 0.6, 'debris', { normal: [hit.nx, hit.nz], width: Math.max(0.6, b.hx * 2), time: this.time });
    } else if (hit.kind === 'vehicle' && energy > 2500) {
      const v = hit.other?.ref;
      if (v && Number.isFinite(v.health)) v.health = Math.max(0, v.health - Math.min(40, energy / 3000));
      this.sound([hit.x, hit.y, hit.z], Math.min(1, energy / 6e4), 'metal');
    } else if (hit.kind === 'person' && energy > 900) {
      const p = hit.other?.ref;
      if (p === this.roam.player && this.roam.player.mode === 'foot') this.roam.damage?.(Math.min(70, energy / 120), 'debris', [b.x, b.y, b.z]);
    } else if (hit.kind === 'ground' && hit.speed > 3 && (b.m > 300 || (b.data?.fixture != null && energy > 150))) {
      if (b.m > 300) this.dust(hit.x, hit.y + 0.3, hit.z, Math.min(2, b.r / 2), 0.5);
      const f = b.data?.fixture != null ? this.state.fixtures.get(b.data.fixture) : null; // a lamp, a pole or a tree lands
      if (f) this.sound([hit.x, hit.y, hit.z], Math.min(1, Math.sqrt(energy / 6e4)), f.tree != null ? 'tree' : f.material === 'metal' ? 'metal' : b.m > 300 ? 'log' : 'timber');
      else this.sound([hit.x, hit.y, hit.z], Math.min(1, energy / 2e5), b.data?.kind === 'brick' ? 'stone' : 'timber');
    }
  }

  /** Is a point inside a standing building (other than the debris's own)? Out along the nearest wall or up. */
  buildingPush(x, y, z, ignore) {
    const w = this.world;
    if (w.surfaceAt(x, z) !== SURFACE.BUILDING) return null;
    const b = w.buildingAt(x, z);
    if (!b || !b.poly?.length) return null;
    const id = b.id ?? w.course.buildings.indexOf(b);
    if (id === ignore) return null;
    const rec = this.state.buildings.get(id);
    const ground = this.baseHeight(x, z);
    const top = rec ? rec.wallTop + (rec.panels.some(p => p.state === 'fallen') ? -0.3 : rec.rise * 0.5) : ground + (b.height ?? 3) + 0.4;
    if (y > top) return null;
    const out = this.push;
    out.id = id;
    if (top - y < 0.45) { out.nx = 0; out.ny = 1; out.nz = 0; out.depth = top - y; return out; }
    let frames = this.frames.get(b.poly);
    if (!frames) { frames = edgeFrames(b.poly); this.frames.set(b.poly, frames); }
    const near = nearestEdge(frames, x, z);
    if (!near) return null;
    out.nx = -near.frame.inward[0]; out.ny = 0; out.nz = -near.frame.inward[1]; out.depth = Math.min(0.5, near.distance);
    return out;
  }

  // ---------- baking and piles ----------

  bakeBody(b) {
    const id = b.source;
    if (id == null) return;
    let list = this.rubble.get(id);
    if (!list) { list = []; this.rubble.set(id, list); }
    list.push({ c: [b.x, b.y, b.z], R: Array.from(b.R), h: [b.hx, b.hy, b.hz], color: b.data.color ?? C.plaster, mat: b.data.mat ?? MAT.PLAIN });
    if (list.length > RUBBLE_PER_BUILDING) {
      list.sort((p, q) => q.h[0] * q.h[1] * q.h[2] - p.h[0] * p.h[1] * p.h[2]);
      list.length = RUBBLE_PER_BUILDING;
    }
    this.addToPile(id, b);
    this.markDirty(id, 0.8);
  }

  pileFor(id) {
    let p = this.piles.get(id);
    if (p) return p;
    const r = this.state.buildings.get(id);
    if (!r) return null;
    const xs = r.poly0.map(q => q[0]), zs = r.poly0.map(q => q[1]);
    const x0 = Math.min(...xs) - 6, z0 = Math.min(...zs) - 6, x1 = Math.max(...xs) + 6, z1 = Math.max(...zs) + 6;
    const nx = Math.ceil((x1 - x0) / PILE_CELL), nz = Math.ceil((z1 - z0) / PILE_CELL);
    const top = new Float32Array(nx * nz), base = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      base[j * nx + i] = top[j * nx + i] = this.baseHeight(x0 + (i + 0.5) * PILE_CELL, z0 + (j + 0.5) * PILE_CELL);
    }
    p = { id, x0, z0, x1, z1, nx, nz, top, base, smooth: base.slice() };
    this.piles.set(id, p);
    for (let gx = Math.floor(x0 / 16); gx <= Math.floor(x1 / 16); gx++) {
      for (let gz = Math.floor(z0 / 16); gz <= Math.floor(z1 / 16); gz++) {
        const k = gx * 100000 + gz;
        if (!this.pileIndex.has(k)) this.pileIndex.set(k, []);
        this.pileIndex.get(k).push(p);
      }
    }
    return p;
  }

  removePile(id) {
    const p = this.piles.get(id);
    if (!p) return;
    this.piles.delete(id);
    for (const [k, list] of this.pileIndex) {
      const i = list.indexOf(p);
      if (i >= 0) list.splice(i, 1);
      if (!list.length) this.pileIndex.delete(k);
    }
  }

  /** Raise the pile under a settled box (sampled over its faces), then re-smooth it. */
  addToPile(id, b) {
    const p = this.pileFor(id);
    if (!p) return;
    const R = b.R, h = [b.hx, b.hy, b.hz];
    let i0 = Infinity, i1 = -1, j0 = Infinity, j1 = -1;
    for (let axis = 0; axis < 3; axis++) {
      const a1 = (axis + 1) % 3, a2 = (axis + 2) % 3;
      const n1 = Math.min(10, Math.ceil(h[a1] * 2 / 0.3)), n2 = Math.min(10, Math.ceil(h[a2] * 2 / 0.3));
      for (const s of [-1, 1]) for (let u = 0; u <= n1; u++) for (let v = 0; v <= n2; v++) {
        const l = [0, 0, 0];
        l[axis] = s * h[axis]; l[a1] = -h[a1] + 2 * h[a1] * u / n1; l[a2] = -h[a2] + 2 * h[a2] * v / n2;
        const x = b.x + R[0] * l[0] + R[1] * l[1] + R[2] * l[2];
        const y = b.y + R[3] * l[0] + R[4] * l[1] + R[5] * l[2];
        const z = b.z + R[6] * l[0] + R[7] * l[1] + R[8] * l[2];
        const i = Math.floor((x - p.x0) / PILE_CELL), j = Math.floor((z - p.z0) / PILE_CELL);
        if (i < 0 || j < 0 || i >= p.nx || j >= p.nz) continue;
        const k = j * p.nx + i;
        const cap = p.base[k] + 1.8;
        const yy = Math.min(y, cap);
        if (yy > p.top[k]) p.top[k] = yy;
        i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j);
      }
    }
    if (i1 < 0) return;
    // Smooth around what changed: a 3x3 mean, never below the ground.
    for (let j = Math.max(0, j0 - 2); j <= Math.min(p.nz - 1, j1 + 2); j++) {
      for (let i = Math.max(0, i0 - 2); i <= Math.min(p.nx - 1, i1 + 2); i++) {
        let s = 0, n = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= p.nx || jj >= p.nz) continue;
          s += p.top[jj * p.nx + ii] - p.base[jj * p.nx + ii]; n++;
        }
        const k = j * p.nx + i;
        p.smooth[k] = p.base[k] + Math.max(0, (s / n) * 0.85 + (p.top[k] - p.base[k]) * 0.15 - 0.04);
      }
    }
    this.pileCount = this.piles.size;
  }

  /** Top of settled rubble at a point, or -Infinity. */
  pileTop(x, z) {
    const list = this.pileIndex.get(Math.floor(x / 16) * 100000 + Math.floor(z / 16));
    if (!list) return -Infinity;
    let best = -Infinity;
    for (const p of list) {
      if (x < p.x0 || z < p.z0 || x >= p.x1 || z >= p.z1) continue;
      const u = (x - p.x0) / PILE_CELL - 0.5, v = (z - p.z0) / PILE_CELL - 0.5;
      const i = clamp(Math.floor(u), 0, p.nx - 2), j = clamp(Math.floor(v), 0, p.nz - 2);
      const fu = clamp(u - i, 0, 1), fv = clamp(v - j, 0, 1);
      const s = p.smooth, n = p.nx;
      const h = s[j * n + i] * (1 - fu) * (1 - fv) + s[j * n + i + 1] * fu * (1 - fv) + s[(j + 1) * n + i] * (1 - fu) * fv + s[(j + 1) * n + i + 1] * fu * fv;
      if (h > best) best = h;
    }
    return best;
  }

  /** Rubble height on top of the world's own (the world method is wrapped on this instance only). */
  installHeight() {
    const world = this.world;
    const base = world.heightAt;
    this.baseHeight = (x, z, e) => base.call(world, x, z, e);
    this.pileCount = 0;
    const view = this;
    const own = Object.hasOwn(world, 'heightAt'); // the tower and plaza flattening (city.js installs it at load)
    world.heightAt = function heightWithRubble(x, z, e) {
      const g = base.call(this, x, z, e);
      if (!view.pileCount || view.suspend) return g;
      const t = view.pileTop(x, z);
      return t > g && t < g + 2 ? t : g;
    };
    // Put back what was there: the world's own wrapper if it had one (deleting it would drop the flattening too).
    this.restoreHeight = () => {
      if (world.heightAt?.name !== 'heightWithRubble') return;
      if (own) world.heightAt = base; else delete world.heightAt;
    };
  }

  // ---------- vehicles ----------

  /** Options for vehicleStep's breakable obstacles (fixtures, openings, onImpact). Arrays are reused. */
  near(v) {
    const o = this.nearOpts;
    o.fixtures.length = 0;
    o.openings.length = 0;
    this.vehicle = v;
    this.fixtures.capsules(v.x, v.z, 12, o.fixtures);
    for (const b of this.physics.bodies) {
      if (b.m < 150 || b.data?.keep || Math.abs(b.x - v.x) > 10 || Math.abs(b.z - v.z) > 10) continue;
      const R = b.R;
      const long = b.hx >= b.hz;
      const ax = long ? R[0] : R[2], az = long ? R[6] : R[8], half = long ? b.hx : b.hz;
      const r = clamp(long ? b.hz : b.hx, 0.15, 0.6);
      let c = b.data.capsule;
      if (!c) c = b.data.capsule = { id: `debris:${b.id}`, r, material: b.data.kind === 'brick' || b.data.kind === 'concrete' ? 'masonry' : 'timber', body: b };
      c.x1 = b.x - ax * Math.max(0, half - r); c.z1 = b.z - az * Math.max(0, half - r);
      c.x2 = b.x + ax * Math.max(0, half - r); c.z2 = b.z + az * Math.max(0, half - r);
      c.r = r;
      c.y = b.y - b.hy;
      o.fixtures.push(c);
    }
    if (this.state.buildings.size) for (const b of this.state.buildingsNear(v.x, v.z, 14)) {
      const rec = this.state.buildings.get(b.id ?? this.world.course.buildings.indexOf(b));
      if (!rec || rec.collapsed?.style === 'rubble') continue;
      for (const s of rec.sections) {
        if (s.state !== 'broken' && !s.fallen) continue;
        const f = rec.frames[s.edge];
        const mid = (s.t0 + s.t1) / 2;
        o.openings.push({ x: f.a[0] + f.dir[0] * mid, z: f.a[1] + f.dir[1] * mid, r: s.length / 2 + 0.15 });
      }
    }
    this.fixtures.openings(o.openings);
    for (const id of this.fenceGaps ?? []) {
      const f = this.state.fixture(id);
      if (f && Math.abs(f.x - v.x) < 20 && Math.abs(f.z - v.z) < 20) o.openings.push(f.gap);
    }
    return o;
  }

  /** vehicleStep's onImpact: walls, fences, fixtures, debris and small trees can give way. */
  vehicleImpact(e) {
    const st = this.state;
    const spec = VEHICLES[e.vehicleKind] ?? VEHICLES.car;
    if (e.kind === 'wall') {
      if (e.id == null) return null;
      // A yard fence shares its house's id: a fence panel near the contact takes the hit (one already down is gone).
      const fence = this.fenceAt(e.x, e.z, true);
      if (fence?.state === 'down') return { broke: true, mass: 0, energy: 0, radius: 1.2 };
      if (fence) {
        const r = st.damageFixture(fence.id, [e.x, e.y, e.z], e.energy, 'vehicle', { dir: [-e.nx, -e.nz], speed: e.speed, time: this.time });
        if (r?.broke) {
          fence.gap = { x: (fence.x + fence.x2) / 2, z: (fence.z + fence.z2) / 2, r: hypot(fence.x2 - fence.x, fence.z2 - fence.z) / 2 + 0.4 };
          (this.fenceGaps ??= new Set()).add(fence.id);
          return { broke: true, mass: r.mass, energy: r.consumed, radius: fence.gap.r };
        }
        return null;
      }
      if (e.speed < 1.8) return null;
      const energy = this.vehicle?.id && e.vehicleId === this.vehicle.id ? e.energy * 1.65 : e.energy;
      const r = st.damageBuilding(e.id, [e.x, (e.y ?? 0) + 0.7, e.z], energy, 'vehicle',
        { normal: [e.nx, e.nz], width: spec.width ?? 1.8, time: this.time });
      // The wall comes apart: the bumper shoves about a third of what came loose, the rest falls aside.
      return r?.broke ? { broke: true, mass: r.mass * 0.35, energy: r.consumed, radius: r.radius } : null;
    }
    if (e.kind === 'fixture') {
      const id = String(e.id);
      if (id.startsWith('debris:')) {
        const c = this.nearOpts.fixtures.find(f => f.id === e.id);
        const b = c?.body;
        if (!b?.alive) return { broke: true, mass: 0, energy: 0, radius: 1 };
        if (b.m > spec.mass * 2.5) return null;
        this.physics.wake(b);
        const k = clamp(spec.mass / (spec.mass + b.m), 0.2, 0.9) * e.speed * 1.2;
        b.vx += -e.nx * k; b.vz += -e.nz * k; b.vy += 1 + e.speed * 0.15;
        b.wx += (Math.random() - 0.5) * 3; b.wz += (Math.random() - 0.5) * 3;
        return { broke: true, mass: b.m, energy: 0.5 * b.m * k * k, radius: Math.max(b.hx, b.hz) + 0.6 };
      }
      if (st.fixtureState(e.id) === 'down') return { broke: true, mass: 0, energy: 0, radius: 0.8 };
      const energy = e.energy * 1.45;
      const r = st.damageFixture(e.id, [e.x, e.y, e.z], energy, 'vehicle', { dir: [-e.nx, -e.nz], speed: e.speed, time: this.time });
      // Snapping a post takes the work at its base; only its foot is shoved along with the car.
      return r?.broke ? { broke: true, mass: r.mass * 0.4, energy: r.consumed * 0.6, radius: r.radius } : null;
    }
    if (e.kind === 'tree') {
      const id = this.fixtures.treeFixture(e.id);
      if (!id) return null;
      if (st.fixtureState(id) === 'down') return { broke: true, mass: 0, energy: 0, radius: 1 };
      const r = st.damageFixture(id, [e.x, e.y, e.z], e.energy, 'vehicle', { dir: [-e.nx, -e.nz], speed: e.speed, time: this.time });
      return r?.broke ? { broke: true, mass: r.mass * 0.4, energy: r.consumed * 0.6, radius: r.radius } : null;
    }
    return null;
  }

  /** The yard fence panel within 0.7 m of a point (standing ones, or any with `all`). */
  fenceAt(x, z, all = false) {
    let best = null, bd = 0.7;
    const list = all ? this.state.fixturesNear(x, z, 2, this.fenceScratch ?? (this.fenceScratch = []), true)
      : this.state.fixturesNear(x, z, 2, this.fenceScratch ?? (this.fenceScratch = []));
    for (const f of list) {
      if (f.type !== 'fence') continue;
      const dx = f.x2 - f.x, dz = f.z2 - f.z, l2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - f.x) * dx + (z - f.z) * dz) / l2, 0, 1);
      const d = hypot(f.x + dx * t - x, f.z + dz * t - z);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  // ---------- dust ----------

  initDust() {
    // Camera-facing quads with a soft, lumpy round alpha (made here, no canvas), so a puff has no hard rim.
    const N = 64, data = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const u = (i + 0.5) / N * 2 - 1, v = (j + 0.5) / N * 2 - 1, a = Math.atan2(v, u);
        const d = hypot(u, v) / (0.82 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7));
        const k = (j * N + i) * 4, alpha = Math.max(0, 1 - d) ** 1.6;
        data[k] = data[k + 1] = data[k + 2] = data[k + 3] = Math.round(255 * alpha); // alphaMap reads green
      }
    }
    const tex = new THREE.DataTexture(data, N, N);
    tex.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.7, alphaMap: tex,
      depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
    // Normals up: a camera-facing puff is lit like the top of a cloud, not darker when the sun is behind it.
    const quad = new THREE.PlaneGeometry(2, 2);
    const up = quad.attributes.normal;
    for (let i = 0; i < up.count; i++) up.setXYZ(i, 0, 1, 0);
    this.dustMesh = new THREE.InstancedMesh(quad, mat, DUST_MAX);
    this.dustMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DUST_MAX * 3), 3);
    this.dustMesh.count = 0;
    this.dustMesh.frustumCulled = false;
    this.dustMesh.name = 'destruction dust';
    this.group.add(this.dustMesh);
    this.puffs = Array.from({ length: DUST_MAX }, () => ({ life: 0 }));
    this.puffAt = 0;
  }

  /** A cloud of dust: size ~metres, amount ~1 per section, colour (linear rgb; DUST.*). */
  dust(x, y, z, size = 1, amount = 1, color = DUST.wall, life = 1) {
    const n = Math.round(clamp(6 * amount * size, 3, 26));
    for (let k = 0; k < n; k++) {
      const p = this.puffs[this.puffAt++ % DUST_MAX];
      const a = Math.random() * Math.PI * 2, s = (0.4 + Math.random() * 1.4) * size;
      Object.assign(p, { x: x + Math.cos(a) * s * 0.6, y: y + (Math.random() - 0.3) * size, z: z + Math.sin(a) * s * 0.6,
        vx: Math.cos(a) * s * 0.9, vy: 0.3 + Math.random() * 0.8, vz: Math.sin(a) * s * 0.9,
        r: (0.3 + Math.random() * 0.5) * Math.sqrt(size), grow: (0.35 + Math.random() * 0.6 * size) * Math.min(1, size * 2), life: (2 + Math.random() * 3) * life, age: 0, color,
        gy: this.world.heightAt(x, z) });
    }
  }

  stepDust(dt) {
    let n = 0;
    const cam = this.roam.camera;
    for (const p of this.puffs) {
      if (!(p.life > 0)) continue;
      p.age += dt;
      if (p.age >= p.life) { p.life = 0; continue; }
      const drag = Math.exp(-1.6 * dt);
      p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag + 0.05 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const t = p.age / p.life;
      const s = Math.min(p.r + p.grow * p.age, 2.4) * (t < 0.1 ? t / 0.1 : 1) * (1 - Math.max(0, t - 0.6) / 0.4 * 0.85);
      // Kept clear of the ground it rolls over (a quad cut by the terrain shows a hard edge).
      if (p.y < p.gy + s * 0.6) p.y = p.gy + s * 0.6;
      if (cam) this.q4.copy(cam.quaternion);
      this.s3.set(s, s * 0.85, s);
      this.v3.set(p.x, p.y, p.z);
      this.m4.compose(this.v3, this.q4, this.s3);
      const c = p.color ?? DUST.wall, shade = 0.92 + 0.08 * Math.sin(p.r * 40);
      this.dustMesh.setColorAt(n, this.c3.setRGB(c[0] * shade, c[1] * shade, c[2] * shade));
      this.dustMesh.setMatrixAt(n++, this.m4);
    }
    this.dustMesh.count = n;
    if (n) { this.dustMesh.instanceMatrix.needsUpdate = true; this.dustMesh.instanceColor.needsUpdate = true; }
  }

  sound(point, strength, material) {
    const cam = this.roam.camera?.position;
    if (!cam || !point) return;
    const d = hypot3(point[0] - cam.x, (point[1] ?? cam.y) - cam.y, point[2] - cam.z);
    if (strength * clamp(1 - d / 120, 0, 1) < 0.05 || this.time - (this.soundAt ?? -1) < 0.12) return;
    this.soundAt = this.time;
    try { this.roam.sfx?.('impact', strength, { material, distance: d, car: false }); } catch { /* sound is optional */ }
  }

  // ---------- small debris and effects (destruct-effects.js) ----------

  /** The building's undamaged near geometry (cached), or null. */
  intact(id) {
    const b = this.state.building(id);
    const opts = b && this.view?.buildingOptions?.(id, 'near');
    if (!opts) return null;
    const r = this.state.buildings.get(id) ?? this.state.prepared?.get(id);
    this.suspend++;
    try { return intactBuilding(b, r?.poly0 ?? b.poly.map(p => [p[0], p[1]]), opts, 'near').buf; } catch { return null; } finally { this.suspend--; }
  }

  /** The state's glassAt: the window pane a bullet struck, from the building's own glass. */
  glassAt(b, x, y, z) {
    const src = this.intact(b.id ?? this.state.idOf(b));
    return src ? paneAt(src, x, y, z) : null;
  }

  /** Centres of window glass in a stretch of wall (a to b, y0 to y1), at most `max`. */
  glassIn(id, a, b, y0, y1, max = 12) {
    const src = this.intact(id);
    const out = [];
    if (!src) return out;
    const { idx, mat, pos } = src;
    const ux = b[0] - a[0], uz = b[1] - a[1], l2 = ux * ux + uz * uz || 1, len = Math.sqrt(l2);
    for (let i = 0; i < idx.length && out.length < max; i += 3) {
      const v = idx[i];
      if (mat[v] !== MAT.GLASS) continue;
      const w = idx[i + 1], q = idx[i + 2];
      const x = (pos[v * 3] + pos[w * 3] + pos[q * 3]) / 3, y = (pos[v * 3 + 1] + pos[w * 3 + 1] + pos[q * 3 + 1]) / 3;
      const z = (pos[v * 3 + 2] + pos[w * 3 + 2] + pos[q * 3 + 2]) / 3;
      if (y < y0 || y > y1) continue;
      const t = ((x - a[0]) * ux + (z - a[1]) * uz) / l2;
      if (t < -0.02 || t > 1.02 || Math.abs((x - a[0]) * uz - (z - a[1]) * ux) / len > 0.5) continue;
      out.push([x, y, z]);
    }
    return out;
  }

  /** Is a bullet hole on the stretch of wall a-b (within `pad` m of it)? */
  static onWall(h, a, b, pad = 0.35) {
    const ux = b[0] - a[0], uz = b[1] - a[1], l2 = ux * ux + uz * uz || 1;
    const t = ((h.x - a[0]) * ux + (h.z - a[1]) * uz) / l2;
    if (t < -0.05 || t > 1.05) return false;
    return hypot(a[0] + ux * t - h.x, a[1] + uz * t - h.z) < pad;
  }

  /** A section broken through: splinters, insulation and plaster from a frame wall, brick grit from masonry, glass. */
  breakEffects(e) {
    const fx = this.effects;
    const r = this.state.buildings.get(e.id);
    if (!fx || !r) return;
    const pal = this.palette(e.id);
    const n = e.normal ?? [-e.inward[0], -e.inward[1]];
    const into = [-n[0], -n[1]];
    const [ax, az] = e.a, [bx, bz] = e.b;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const y0 = Math.max(e.y0, r.floor), y1 = Math.max(y0 + 0.5, e.y1), ym = (y0 + y1) / 2;
    const box = [Math.abs(bx - ax) + 0.2, (y1 - y0) * 0.7, Math.abs(bz - az) + 0.2];
    const speed = clamp(Math.sqrt((e.energy || 5e4) / 900), 2.5, 13);
    const masonry = e.material === 'masonry' || e.material === 'concrete' || e.material === 'veneer';
    const [px, py, pz] = e.point ?? [mx, ym, mz];
    if (e.part === 'interior') {
      fx.burst(px, py + 0.4, pz, { n: 14, kind: 'chip', colors: [C.drywall, C.plaster], dir: into, speed: speed * 0.5, up: 2, box: [1, 1, 1] });
      fx.burst(px, py + 0.4, pz, { n: 7, kind: 'splinter', colors: [C.stud, C.studDark], dir: into, speed: speed * 0.5, up: 1.5, box: [1, 1, 1] });
      fx.burst(px, py + 0.6, pz, { n: 5, kind: 'tuft', colors: [C.insulation, FIBREGLASS], dir: into, speed: 1.2, up: 1, box: [1, 1, 1] });
      this.dust(px, py + 0.5, pz, 0.9, 0.8, DUST.plaster);
      fx.play(e.point, 'crack', 0.6);
      return;
    }
    if (masonry) {
      const brick = e.material === 'concrete' ? C.concrete : BRICK_WALLS.has(pal.wallMat) ? pal.wall : C.brick;
      fx.burst(mx, ym, mz, { n: Math.round(clamp(hypot(bx - ax, bz - az) * 12, 18, 42)), kind: 'grit', colors: [brick, brick, C.mortar], dir: into, speed: speed * 0.6, up: 2.5, spread: 0.5, box });
      fx.burst(mx, ym, mz, { n: 16, kind: 'chip', colors: [C.mortar, brick], dir: n, speed: 2.5, up: 2, spread: 0.7, box });
      this.dust(mx - into[0] * 0.3, ym, mz - into[1] * 0.3, 1.3, 1.1, e.material === 'concrete' ? DUST.wall : DUST.brick);
    } else if (e.part === 'garage-door') {
      fx.burst(mx, ym, mz, { n: 10, kind: 'chip', colors: [pal.wall, C.metal], dir: into, speed: speed * 0.5, up: 1.5, box });
      fx.burst(mx, y1, mz, { n: 6, kind: 'splinter', colors: [C.stud], dir: into, speed: speed * 0.4, up: 1, box });
    } else {
      const span = hypot(bx - ax, bz - az);
      fx.burst(mx, ym, mz, { n: Math.round(clamp(span * 7, 10, 24)), kind: 'splinter', colors: [C.stud, C.studDark, pal.wall], dir: into, speed: speed * 0.7, up: 2, spread: 0.45, box });
      fx.burst(mx, ym, mz, { n: Math.round(clamp(span * 4, 5, 12)), kind: 'tuft', colors: [C.insulation, C.insulation, FIBREGLASS], dir: into, speed: speed * 0.3, up: 1.4, spread: 0.7, box });
      fx.burst(mx, ym, mz, { n: 18, kind: 'chip', colors: [pal.wall, C.drywall], dir: into, speed: speed * 0.5, up: 2, spread: 0.6, box });
      fx.burst(mx, ym, mz, { n: 8, kind: 'grit', colors: [C.drywall, C.plaster], dir: into, speed: speed * 0.4, up: 1.5, spread: 0.6, box, scale: 0.8 });
      this.dust(mx - into[0] * 0.2, ym, mz - into[1] * 0.2, 1, 0.8, DUST.wall);
    }
    // Plaster dust rolls out of the room behind.
    this.dust(mx + into[0] * 0.9, ym, mz + into[1] * 0.9, 1.1, 1, DUST.plaster);
    if (e.part === 'storefront') {
      fx.glassBox([Math.min(ax, bx), y0 + 0.2, Math.min(az, bz), Math.max(ax, bx), y1, Math.max(az, bz)], { dir: into, n: 36, speed: speed * 0.6 });
      fx.play(e.point, 'glass', 1);
    } else {
      const glass = this.glassIn(e.id, e.a, e.b, y0, y1);
      for (const g of glass) for (let k = 0; k < 3; k++) fx.shard(g[0], g[1], g[2], into, speed * 0.6);
      if (glass.length) fx.play(e.point, 'glass', 0.9);
    }
    fx.play(e.point, masonry ? 'chip' : 'crack', 1);
    fx.clearHoles(e.id, h => DestructionView.onWall(h, e.a, e.b) && h.y < y1 + 0.3);
  }

  /** An element down: more grit and dust; roofs shed shingles; walls their glass and splinters. */
  fallEffects(e) {
    const fx = this.effects;
    const r = this.state.buildings.get(e.id);
    if (!fx || !r || !e.center) return;
    const pal = this.palette(e.id);
    const [cx, cy, cz] = e.center;
    const masonry = e.material === 'masonry' || e.material === 'concrete' || e.material === 'veneer';
    if (e.element === 'roof') {
      const w = e.x1 - e.x0, d = e.z1 - e.z0;
      fx.burst(cx, cy + 0.3, cz, { n: Math.round(clamp(w * d * 1.2, 14, 40)), kind: 'shingle', colors: [pal.roof], speed: 2, up: 1.5, box: [w, 0.4, d] });
      fx.burst(cx, cy, cz, { n: 14, kind: 'splinter', colors: [C.stud, C.studDark], speed: 2, up: 1, box: [w * 0.7, 0.4, d * 0.7] });
      fx.burst(cx, cy - 0.4, cz, { n: 8, kind: 'tuft', colors: [C.insulation, FIBREGLASS], speed: 1, up: 0.5, box: [w * 0.7, 0.3, d * 0.7] });
      this.dust(cx, r.wallTop, cz, Math.max(w, d) / 2.5, 1, DUST.plaster);
      return;
    }
    const size = e.size ?? [2, 2, 0.2];
    const box = [Math.abs(size[0] * (e.axis?.[0] ?? 1)) + 0.3, size[1] * 0.8, Math.abs(size[0] * (e.axis?.[1] ?? 0)) + 0.3];
    const out = e.inward ? [-e.inward[0], -e.inward[1]] : null;
    if (masonry) {
      fx.burst(cx, cy, cz, { n: 30, kind: 'grit', colors: [BRICK_WALLS.has(pal.wallMat) ? pal.wall : C.brick, C.mortar], dir: out, speed: 2.5, up: 1.5, spread: 0.7, box });
      this.dust(cx, cy - 0.5, cz, 1.6, 1.2, DUST.brick);
    } else {
      fx.burst(cx, cy, cz, { n: 16, kind: 'splinter', colors: [C.stud, pal.wall], dir: out, speed: 2.5, up: 1.5, spread: 0.7, box });
      fx.burst(cx, cy, cz, { n: 10, kind: 'tuft', colors: [C.insulation, FIBREGLASS], dir: out, speed: 1, up: 1, spread: 0.8, box });
      fx.burst(cx, cy, cz, { n: 14, kind: 'chip', colors: [pal.wall, C.drywall], dir: out, speed: 2, up: 1.5, spread: 0.7, box });
      this.dust(cx, cy - 0.5, cz, 1.4, 1, DUST.plaster);
    }
    if (e.element === 'porch') {
      fx.burst(cx, (e.y1 ?? cy) - 0.2, cz, { n: 16, kind: 'shingle', colors: [pal.roof], dir: out, speed: 1.5, up: 1, box });
      return;
    }
    if (e.a && e.b) {
      const glass = this.glassIn(e.id, e.a, e.b, e.y0 ?? cy - 1, e.y1 ?? cy + 1, 8);
      for (const g of glass) for (let k = 0; k < 3; k++) fx.shard(g[0], g[1], g[2], out, 2.5);
      if (glass.length) fx.play(e.center, 'glass', 0.8);
      fx.clearHoles(e.id, h => DestructionView.onWall(h, e.a, e.b) && h.y > (e.y0 ?? 0) - 0.2);
    }
  }

  /** Roof sagging: shingles work loose, slide down and go over the eave. */
  sagEffects(e) {
    const fx = this.effects;
    const r = this.state.buildings.get(e.id);
    if (!fx || !r) return;
    const pal = this.palette(e.id);
    let budget = 10;
    const shed = (f, along, count) => {
      for (let k = 0; k < count && budget > 0; k++, budget--) {
        const t = along + (Math.random() - 0.5) * 1.6;
        const back = 0.5 + Math.random() * 1.4, rise = back * 0.55;
        const x = f.a[0] + f.dir[0] * t + f.inward[0] * back, z = f.a[1] + f.dir[1] * t + f.inward[1] * back;
        const l = hypot(1, 0.55);
        fx.burst(x, r.wallTop + 0.2 + rise, z, { n: 1, kind: 'shingle', colors: [pal.roof], slide: back * 1.15 + 0.3,
          downslope: [-f.inward[0] / l, -0.55 / l, -f.inward[1] / l] });
      }
    };
    for (const s of r.sections) {
      const up = r.uppers[s.index];
      if (up?.state === 'standing' && up.sag > 0.15) shed(r.frames[s.edge], (s.t0 + s.t1) / 2, 2);
    }
    for (const p of r.panels) {
      if (p.state !== 'standing' || !(p.sag > 0.2) || budget <= 0) continue;
      const near = nearestEdge(r.frames, p.x, p.z);
      if (near) shed(near.frame, near.along, 2);
    }
  }

  /** A window pane shot out: the glass falls out of its frame, glinting. */
  shatterEffects(e) {
    const fx = this.effects;
    if (!fx || !e.pane?.box) return;
    const q = e.pane.box;
    const area = Math.max(0.1, hypot(q[3] - q[0], q[5] - q[2]) * (q[4] - q[1]));
    fx.glassBox(q, { dir: e.dir, n: Math.round(clamp(area * 14, 8, 30)), speed: 2.2 });
    fx.play(e.point, 'glass', 0.85);
  }

  /** A bullet strike: a hole with a chipped ring, chips back toward the shooter, a puff; an exit hole inside. */
  bulletEffects(e) {
    const fx = this.effects;
    if (!fx || !e.point) return;
    const pal = this.palette(e.id);
    const [x, y, z] = e.point;
    const n = e.normal ?? [0, 1];
    const brick = e.material !== 'frame' && e.part !== 'garage-door';
    const ring = e.part === 'garage-door' ? C.metal : brick ? [Math.min(1, pal.wall[0] * 1.5 + 0.05), Math.min(1, pal.wall[1] * 1.5 + 0.05), Math.min(1, pal.wall[2] * 1.5 + 0.05)]
      : [0.62, 0.5, 0.33];
    const size = 0.011 + Math.min(0.008, (e.energy ?? 500) / 4e5);
    fx.hole(e.id, x, y, z, n[0], n[1], { size, ring, crater: brick ? 3.6 : e.part === 'garage-door' ? 1.6 : 2.3 });
    fx.burst(x + n[0] * 0.03, y, z + n[1] * 0.03, { n: brick ? 7 : 4, kind: 'chip', colors: [pal.wall, ring], dir: n, speed: 3, up: 1.2, spread: 0.55 });
    if (!brick && e.part !== 'garage-door' && Math.random() < 0.5) fx.burst(x + n[0] * 0.03, y, z + n[1] * 0.03, { n: 1, kind: 'splinter', colors: [C.stud], dir: n, speed: 2, up: 1, scale: 0.4 });
    this.dust(x + n[0] * 0.35, y, z + n[1] * 0.35, 0.12, 0.3, brick ? DUST.brick : DUST.plaster, 0.3);
    if (e.exit) {
      const d = e.dir ?? [-n[0], -n[1]];
      fx.hole(e.id, e.exit[0], e.exit[1], e.exit[2], d[0], d[1], { size: size * 1.3, ring: C.drywall, crater: 3.4 });
      fx.burst(e.exit[0], e.exit[1], e.exit[2], { n: 5, kind: 'chip', colors: [C.drywall, C.plaster], dir: d, speed: 3, up: 1, spread: 0.5 });
    }
    fx.play(e.point, 'chip', 0.5);
  }

  // ---------- per frame ----------

  gather() {
    const roam = this.roam;
    const boxes = this.vehicleBoxes;
    let n = 0;
    const add = (v) => {
      if (!v || !Number.isFinite(v.x)) return;
      const spec = VEHICLES[v.kind] ?? VEHICLES.car;
      const box = boxes[n] ?? (boxes[n] = {});
      n++;
      box.x = v.x; box.z = v.z; box.y = v.y ?? this.world.heightAt(v.x, v.z); box.heading = v.heading ?? 0;
      box.length = spec.length ?? 4.6; box.width = spec.width ?? 1.8; box.height = spec.height ?? 1.45;
      box.speed = v.speed ?? 0; box.lat = v.lat ?? 0; box.ref = v;
    };
    const bodies = this.physics.bodies;
    if (bodies.length) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const b of bodies) { x0 = Math.min(x0, b.x); z0 = Math.min(z0, b.z); x1 = Math.max(x1, b.x); z1 = Math.max(z1, b.z); }
      const near = (v) => {
        if (v.x < x0 - 26 || v.x > x1 + 26 || v.z < z0 - 26 || v.z > z1 + 26) return false; // most of the town
        for (const b of bodies) if (Math.abs(b.x - v.x) < 25 && Math.abs(b.z - v.z) < 25) return true;
        return false;
      };
      for (const v of roam.vehicles?.values?.() ?? []) if (near(v)) add(v);
      for (const c of roam.systems?.traffic?.cars ?? []) if (near(c)) add(c);
    }
    boxes.length = n;
    const people = this.people;
    people.length = 0;
    const p = roam.player;
    if (p && (p.mode === 'foot' || p.mode === 'interior')) {
      const person = this.player ?? (this.player = { r: 0.3, h: 1.8, ref: p });
      person.x = p.x; person.z = p.z; person.y = Number.isFinite(p.y) ? p.y : this.world.heightAt(p.x, p.z); person.ref = p;
      person.vx = roam.avatar?.vx ?? 0; person.vz = roam.avatar?.vz ?? 0;
      people.push(person);
    }
  }

  update(dt) {
    if (!(dt > 0) || this.roam.paused) return;
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.state.update(dt, this.time);
    if (this.physics.bodies.length) {
      this.gather();
      this.physics.step(dt, { vehicles: this.vehicleBoxes, people: this.people });
      this.bake();
    }
    this.draw();
    this.fixtures.update(dt, this.time);
    this.effects?.update(dt);
    this.stepDust(dt);
    this.rubbleDrag(dt);
    this.rebuild();
    this.prepareNearby();
    this.flushShared();
    this.restoreFar();
  }

  /** Whether a player or nearby moving vehicle overlaps a building's footprint before rebuilding it. */
  occupied(r, margin = 2.5) {
    const roam = this.roam, p = roam.player;
    if (!p) return false;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of r.poly0) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    const hits = (x, z) => x >= x0 - margin && x <= x1 + margin && z >= z0 - margin && z <= z1 + margin;
    if (hits(p.x, p.z)) return true;
    for (const v of roam.vehicles?.values?.() ?? []) if (Math.abs(v.speed) > 0.1 || v === roam.myVehicle()) if (hits(v.x, v.z)) return true;
    return false;
  }

  /**
   * Automatically rebuilds damaged/collapsed buildings and downed fixtures after REBUILD_AFTER seconds (once clear
   * of the player and vehicles) or promptly when far out of view, keeping the city alive and debris bounded.
   */
  restoreFar() {
    if (this.time < (this.restoreAt ?? 0)) return;
    this.restoreAt = this.time + 2;
    const p = this.roam.player;
    if (!p || !Number.isFinite(p.x) || p.mode === 'golf') return;
    if (this.palettes.size > 600) {
      for (const id of this.palettes.keys()) if (!this.state.buildings.has(id) && !this.state.prepared.has(id)) this.palettes.delete(id);
    }
    const clock = this.state.clock ?? this.time ?? 0;
    const players = [{ x: p.x, z: p.z, heading: p.heading, view: this.roam.cam?.yaw }];
    let n = 0;
    for (const [id, r] of [...this.state.buildings]) {
      if (this.state.busy.has(r) || this.dirty.has(id) || !r.poly0?.length) continue;
      if (this.roam.blaze?.structures?.get?.(id)?.s?.burning > 0) continue;
      let cx = 0, cz = 0;
      for (const q of r.poly0) { cx += q[0]; cz += q[1]; }
      cx /= r.poly0.length; cz /= r.poly0.length;
      const farUnseen = hypot(cx - p.x, cz - p.z) >= RESTORE_FAR && !inSight(players, cx, cz, RESTORE_FAR * 1.5);
      const expired = r.lastDamageAt != null && clock - r.lastDamageAt >= REBUILD_AFTER && !this.occupied(r);
      if (!farUnseen && !expired) continue;
      if (!expired && [...this.physics.bodies].some((b) => b.source === id && !b.asleep)) continue;
      this.state.reset(id);
      this.origin.delete(id);
      if (expired && !farUnseen) this.dust(cx, r.floor + 1.2, cz, Math.sqrt(r.area) / 3.5, 0.8, DUST.plaster);
      if (++n >= 4) break;
    }
    // Restore knocked-down poles, hydrants, lights, trees and fences once their timer expires and the spot is clear.
    for (const [id, f] of this.state.fixtures ?? []) {
      if (f.state !== 'down' || f.building != null) continue;
      if (clock - (f.downAt ?? 0) < FIXTURE_REBUILD_AFTER) continue;
      if (hypot(p.x - f.x, p.z - f.z) < 3.5) continue;
      this.state.resetFixture(id);
      if (++n >= 8) break;
    }
  }

  /** Bodies asleep for a while become part of their building's rubble (drawn with it, no longer simulated). */
  bake() {
    if (this.time < (this.bakeAt ?? 0)) return;
    this.bakeAt = this.time + 0.25;
    const cam = this.roam.camera?.position;
    for (const b of [...this.physics.bodies]) {
      if (!b.asleep || !b.data || b.data.keep) continue;
      const far = cam && hypot(b.x - cam.x, b.z - cam.z) > 160;
      if (far || this.time - (b.data.sleptAt ?? this.time) > 2.2) this.physics.remove(b, 'baked');
    }
  }

  draw() {
    const mesh = this.debris;
    let n = 0;
    for (const b of this.physics.bodies) {
      if (b.data?.keep) continue;
      this.q4.set(b.q[0], b.q[1], b.q[2], b.q[3]);
      this.m4.compose(this.v3.set(b.x, b.y, b.z), this.q4, this.s3.set(b.hx * 2, b.hy * 2, b.hz * 2));
      mesh.setMatrixAt(n, this.m4);
      const c = b.data?.color ?? C.plaster;
      mesh.setColorAt(n, this.c3.setRGB(c[0], c[1], c[2]));
      n++;
    }
    if (n || mesh.count) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Climbing over settled rubble costs speed. */
  rubbleDrag(dt) {
    if (!this.pileCount) return;
    const v = this.roam.myVehicle?.();
    if (!v || v.kind === 'heli') return;
    const h = this.pileTop(v.x, v.z) - this.baseHeight(v.x, v.z);
    if (h > 0.12) v.speed *= Math.exp(-dt * (0.6 + 1.6 * Math.min(h, 1.2)));
  }

  // ---------- debugging and other systems ----------

  /** A blast (for weapons, the fire's gas explosions, a train): see explodeAt in destruct-state.js. */
  explode(x, y, z, energy = 8e6, opts = {}) { return this.state.explode([x, y, z], energy, { time: this.time, ...opts }); }

  stats() {
    return { bodies: this.physics.bodies.length, awake: this.physics.stats.awake, contacts: this.physics.stats.contacts,
      damaged: this.state.buildings.size, rubble: [...this.rubble.values()].reduce((s, l) => s + l.length, 0), piles: this.piles.size };
  }

  dispose() {
    this.off?.();
    this.untick?.();
    this.unremote?.();
    this.restoreHeight?.();
    setIntactSource(null);
    this.effects?.dispose();
    if (this.world.footprintGapAt) delete this.world.footprintGapAt;
    this.scene.remove(this.group);
  }
}
