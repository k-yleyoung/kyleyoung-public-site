// Fire in the open city (one browser session; nothing goes over the network).
//
// What burns: buildings (a coarse fire grid per building, fire-grid.js), dry grass and spilled petrol (a sparse
// ground grid), trees, wooden fences, cars and people. Heat moves between them by radiation, contact and
// wind-blown embers, so a house fire can take the garage, the hedge and the car in the drive and, close
// enough and downwind, the house next door. Buildings weaken, char and fall through the shared damage API
// (fire-structure.js over destruct-state.js), whose view draws the structural ruin; fire draws the flames, smoke,
// embers, soot and ash (fire-ruins.js is a stand-in ruin only for when the destruction session is off).
// The kit (fire-items.js) starts fires; shot fuel tanks, hard crashes and wrecks set cars alight and some go up.
// The fire department (fire-response.js) comes to put it out; the police come for the arsonist.
import {
  FIRE, GROUND, GroundFire, newStructure, stepStructure, heatStructure, igniteStructure, waterStructure, cellCentre, collapse,
  newPoint, stepPoint, waterPoint, pointPower, fluxAt, windFactor, storeyHeight, levelBase, roofRise, nearestCell, exposure,
} from './fire-grid.js';
import { FireFx } from './fire-fx.js';
import { Burning, fuelBlast } from './effect-recipes.js';
import { FireAudio } from './fire-audio.js';
import { FireRuins } from './fire-ruins.js';
import { StructureLink } from './fire-structure.js';
import { FireKit } from './fire-items.js';
import { FireBrigade } from './fire-response.js';
import { IndoorBlaze, harmAt } from './fire-interior.js';
import { buildingWindows } from './fire-windows.js';
import { SURFACE } from './config.js';
import { canDamage, combatWorld, WEAPONS } from './combat.js';
import { ENERGY as ROUND_ENERGY } from './combat-impacts.js';
import { HEAT, levelFor } from './wanted.js';

/** police-crime.js CRIMES.arson heat points: the fire's own point values become a reportCrime severity. */
const ARSON_POINTS = 24;
/** Seconds of smoke after a fire is out: a doused house steams and smokes, a ruin smoulders. */
const AFTER = Object.freeze({ doused: 150, ruin: 600 });
import { pedDamage, PED_HEALTH, witnessed } from './roam-combat.js';
import { VEHICLES } from './vehicle.js';
import { frontOf } from './houses.js';
import { wallClass, fixturesNear, damageFixture } from './destruct-state.js';
/** No petrol in it: a golf cart or a bicycle. */
const dry = (v) => v.kind === 'cart' || !!VEHICLES[v.kind]?.pedals;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const frac = (x) => x - Math.floor(x);
const smooth01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

/**
 * Radiant heat browns a tree's leaves without lighting it: the scorch approaches a level set by the heat flux
 * (as a share of what would light it) and never drops back.
 */
export function scorchTree(p, flux, h) {
  const target = Math.min(0.62, (flux / (FIRE.cool * p.ti)) * 0.75);
  const now = p.scorch ?? 0;
  if (target > now) p.scorch = now + (target - now) * Math.min(1, h / 40);
}

/**
 * Muzzle energy (J) of the round in a hit, by its calibre (combat-impacts.js ENERGY), scaled down with range through
 * the hit's damage against the weapon's full damage. One pellet of a shotgun charge carries its share.
 */
export function roundEnergy(hit) {
  const w = WEAPONS[hit?.weapon];
  const cal = hit?.calibre ?? hit?.cal ?? w?.cal;
  let E = ROUND_ENERGY[cal] ?? 500;
  if (w?.pellets > 1) E *= 1 / Math.sqrt(w.pellets); // pellets often strike together
  if (w?.damage > 0 && Number.isFinite(hit?.damage)) E *= clamp(hit.damage / w.damage, 0.2, 1.3);
  return E;
}

/** Chance one round into a fuel tank sets the leak alight: rare for small calibres, likelier for rifles and repeats. */
export function tankIgnition(E, hits = 1) {
  return clamp(0.03 + 0.12 * Math.log2(Math.max(1, E / 300)), 0, 0.5) + 0.08 * Math.max(0, hits - 1);
}

export const SPREAD = Object.freeze({
  tree: 1.0,        // exposure() multipliers by target (buildings 1)
  car: 1.1,
  fence: 1.4,
  point: 0.4,       // share of fluxAt from a car, tree or fence fire
  soak: 60,         // seconds for a neighbouring wall to heat through
  ember: 0.15,      // embers landing per second from a fully involved building
  emberTake: 0.06,  // chance an ember landing on a roof starts a fire there
  emberRange: [8, 34],
  burnPerson: 9,    // ped damage per second while alight
  playerBurn: 7,    // player damage per second while alight
  personAlight: 6,  // seconds a person burns
  carExplode: 0.55, // chance a burning car's tank goes up
  blastEnergy: 2.5e6,
  blastRadius: 9,
});

/** Dry fuel on the ground by surface (December: dormant grass burns). */
const byScore = (a, b) => b.score - a.score;
const GRASS = { [SURFACE.ROUGH]: 0.22, [SURFACE.OB]: 0.32, [SURFACE.FAIRWAY]: 0.14, [SURFACE.FRINGE]: 0.12, [SURFACE.TEE]: 0.08, [SURFACE.GREEN]: 0.03 };

/** Gap between two axis-aligned boxes [x0, z0, x1, z1]. */
function boxGap(a, b) {
  const dx = Math.max(0, a[0] - b[2], b[0] - a[2]);
  const dz = Math.max(0, a[1] - b[3], b[1] - a[3]);
  return Math.hypot(dx, dz);
}

function boxOf(poly) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of poly) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  return [x0, z0, x1, z1];
}

/** Outward normal of a face bit (1 +u, 2 -u, 4 +v, 8 -v) in world x, z. */
function faceNormal(s, bit, out) {
  if (bit === 1) { out[0] = s.cos; out[1] = s.sin; } else if (bit === 2) { out[0] = -s.cos; out[1] = -s.sin; }
  else if (bit === 4) { out[0] = -s.sin; out[1] = s.cos; } else { out[0] = s.sin; out[1] = -s.cos; }
  return out;
}

const PAVEMENT_DUST = [0.30, 0.28, 0.25]; // linear: what a blast lifts off a road

export class FireSystem {
  constructor(roam) {
    this.roam = roam;
    this.world = roam.world;
    this.view = roam.view;
    this.time = 0;
    this.fx = new FireFx(roam.scene, roam.tier ?? 'medium');
    // Flames, smoke and embers are the town's particles (effect-particles.js); `fx` keeps the glows, soot, burning
    // rooms, hoses and firelights, and the pools the September 11 event draws with (local-911.js).
    this.burn = new Burning(() => roam.combatFx?.outdoors ?? null);
    this.audio = new FireAudio(roam.game?.sound);
    this.ruins = new FireRuins(roam.scene);
    this.link = new StructureLink(roam.view);
    this.ground = new GroundFire((x, z) => this.grassAt(x, z));
    this.structures = new Map(); // building id -> record
    this.trees = new Map();      // tree index -> point fire
    this.fences = [];            // fence point fires (dormant until heated)
    this.points = new Set();     // point fires that are warm or burning
    this.cars = new Map();       // vehicle id -> car fire
    this.people = new Map();     // ped id -> {t, until, x, z}
    this.playerFire = 0;         // seconds the player stays alight
    this.lastHealth = new Map();
    this.watched = [];
    this.flashes = [];
    this.simAcc = 0;
    this.tickAcc = 0;
    this.reviewAcc = 0;
    this.decalsAt = 0;
    this.notices = new Map();
    this.stain = new Map();
    this.puddles = new Map();    // ground cell key -> {x, y, z, wet}: water run off from the hoses
    this.hurt = 0;
    this.hurtAt = 0;
    this.index = null;
    this._c = [0, 0, 0];
    this._n = [0, 0];
    this._fires = [];
    this.kit = new FireKit(this);
    this.brigade = new FireBrigade(this);
    this.indoor = new IndoorBlaze(this); // fire inside interiors (fire-interior.js)
    roam.on?.('hit', (e) => this.onHit(e));
    roam.on?.('enter', (e) => this.kit.onEnter(e));
    roam.on?.('draw-people', (people) => this.brigade.drawPeople(people, roam.time));
    this.off = [
      this.link.on('explosion', (e) => {
        if (e.source === 'grenade') this.grenadeBlast(e.point, e.radius); // its blast and flash are combat's; we light what it reaches
        else if (e.source !== 'fire') this.blast(e.point, e.energy, e.radius, null, false);
      }),
      this.link.on('collapse', (e) => this.onCollapse(e)),
      this.link.on('break', (e) => this.onBreak(e)),
      this.link.on('fall', (e) => this.onFall(e)),
      this.link.on('reset', (e) => this.onReset(e)), // a far damaged building put back (destruct-view.js restoreFar)
    ];
    this.pruneIn = 2;
  }

  // ---------- housekeeping ----------

  /** A vehicle the game has removed (roam.js dropVehicle): its fire goes with it. */
  forgetVehicle(id) {
    const c = this.cars.get(id);
    if (!c) return;
    this.points.delete(c.p);
    this.cars.delete(id);
    if (c.v.burnt) this.decalsDirty = true; // its scorch mark goes too
  }

  /** The destruction system put a building back as it was: forget its cold fire record and stains. */
  onReset(e) {
    const ids = e?.id == null ? [...this.structures.keys(), ...this.stain.keys()] : [e.id];
    for (const id of ids) {
      const rec = this.structures.get(id);
      if (rec?.s.burning > 0) continue;
      this.structures.delete(id);
      this.stain.delete(id);
      this.decalsDirty = true;
    }
  }

  /**
   * Every couple of seconds: car fires whose vehicle is gone or that never caught, and building records that
   * only ever warmed (nothing to show, idle two minutes), are dropped, so a long session's records stay bounded.
   */
  prune() {
    const live = new Set(this.vehicles());
    for (const [id, c] of this.cars) {
      const lit = c.t > 0 || c.p.flame > 0 || c.v.burnt;
      if (live.has(c.v) && (lit || c.p.heat >= 0.02)) continue;
      this.points.delete(c.p);
      this.cars.delete(id);
      if (c.v.burnt) this.decalsDirty = true;
    }
    for (const [id, rec] of this.structures) {
      const s = rec.s;
      if (rec.idle < 120 || s.burning > 0 || s.charred > 0.005 || (rec.peak ?? 0) > 0.05 || rec.soot.length
        || s.collapsed || s.roofCollapsed || s.broken?.some?.((b) => b > 0)) continue;
      this.structures.delete(id);
      for (const other of this.structures.values()) other.soak.delete(id);
    }
  }

  // ---------- lookups ----------

  grassAt(x, z) {
    const base = GRASS[this.world.surfaceAt?.(x, z)] ?? 0;
    if (!base) return 0;
    const w = this.roam.visibleWeather ?? {};
    return base * clamp(1 - 0.85 * (w.wetness ?? 0) - 0.6 * (w.rain ?? 0), 0.05, 1);
  }

  /** Buildings on a coarse grid (built once). */
  buildIndex() {
    const cell = 40;
    const map = new Map();
    const list = this.world.course?.buildings ?? [];
    const fences = [];
    list.forEach((b, i) => {
      if (!Array.isArray(b?.poly) || b.poly.length < 3) return;
      const box = boxOf(b.poly);
      const e = { b, id: b.id ?? i, box };
      for (let gx = Math.floor(box[0] / cell); gx <= Math.floor(box[2] / cell); gx++) {
        for (let gz = Math.floor(box[1] / cell); gz <= Math.floor(box[3] / cell); gz++) {
          const key = gx * 100003 + gz;
          if (!map.has(key)) map.set(key, []);
          map.get(key).push(e);
        }
      }
      // Wooden fences surveyed with the lot burn as a row of small fires.
      for (const f of b.fit?.features ?? []) {
        if (f?.kind !== 'board-fence' || f.finish === 'woven-wire' || f.finish === 'beam' || !Array.isArray(f.path)) continue;
        for (let k = 1; k < f.path.length; k++) {
          const [ax, az] = f.path[k - 1], [bx, bz] = f.path[k];
          const len = Math.hypot(bx - ax, bz - az);
          for (let s = 1.2; s < len; s += 2.4) {
            const x = ax + (bx - ax) * s / len, z = az + (bz - az) * s / len;
            fences.push(newPoint('fence', x, this.world.heightAt(x, z) + 0.9, z, { fuel: 0.5, r: 1.2, power: 2.4, ti: 0.4 }));
          }
        }
      }
    });
    const fmap = new Map();
    for (const p of fences) {
      const key = Math.floor(p.x / 20) * 100003 + Math.floor(p.z / 20);
      if (!fmap.has(key)) fmap.set(key, []);
      fmap.get(key).push(p);
    }
    this.index = { cell, map, fmap };
  }

  /** Building entries whose boxes come within r of (x, z). */
  buildingsNear(x, z, r, out = []) {
    if (!this.index) this.buildIndex();
    out.length = 0;
    const { cell, map } = this.index;
    const box = [x - r, z - r, x + r, z + r];
    for (let gx = Math.floor(box[0] / cell); gx <= Math.floor(box[2] / cell); gx++) {
      for (let gz = Math.floor(box[1] / cell); gz <= Math.floor(box[3] / cell); gz++) {
        for (const e of map.get(gx * 100003 + gz) ?? []) {
          if (out.includes(e)) continue;
          if (boxGap(e.box, [x, z, x, z]) <= r) out.push(e);
        }
      }
    }
    return out;
  }

  fencesNear(x, z, r) {
    if (!this.index) this.buildIndex();
    const out = [];
    for (let gx = Math.floor((x - r) / 20); gx <= Math.floor((x + r) / 20); gx++) {
      for (let gz = Math.floor((z - r) / 20); gz <= Math.floor((z + r) / 20); gz++) {
        for (const p of this.index.fmap.get(gx * 100003 + gz) ?? []) if (Math.hypot(p.x - x, p.z - z) <= r) out.push(p);
      }
    }
    return out;
  }

  /** The building standing at (or within reach of) a point. */
  buildingAtPoint(x, z, reach = 0) {
    const b = this.world.buildingAt?.(x, z);
    if (b) return this.buildingsNear(x, z, 0.1).find(e => e.b === b) ?? null;
    if (!reach) return null;
    let best = null, bestD = reach;
    for (const e of this.buildingsNear(x, z, reach)) {
      const d = boxGap(e.box, [x, z, x, z]);
      if (d <= bestD && this.edgeDistance(e.b.poly, x, z) <= reach) { best = e; bestD = d; }
    }
    return best;
  }

  edgeDistance(poly, x, z) {
    let best = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1);
      best = Math.min(best, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z));
    }
    return best;
  }

  /** The fire record of a building (its grid is made on first heat). */
  structureFor(entry) {
    let rec = this.structures.get(entry.id);
    if (rec) return rec;
    if (this.link.collapsed(entry.id) === 'rubble') return null;
    const b = entry.b;
    const info = this.view?.buildingInfo?.(entry.id);
    const floor = Number.isFinite(info?.floor) ? info.floor : this.world.heightAt(...this.centreOf(entry.box));
    const eave = floor + (Number.isFinite(info?.builtEave) ? info.builtEave : b.height ?? 3);
    const ridge = floor + (Number.isFinite(info?.builtRidge) ? info.builtRidge : b.ridge ?? (b.height ?? 3) + 1.5);
    const style = info?.style ?? b.style ?? {};
    const wall = wallClass({ ...b, style });
    const masonry = wall === 'masonry' || wall === 'concrete';
    const F = frontOf(b);
    const kind = b.kind ?? 'house';
    const s = newStructure({
      id: entry.id, poly: b.poly, floor, eave, ridge, storeys: Number.isFinite(style.storeys) ? style.storeys : undefined,
      front: [Math.sin(F), -Math.cos(F)], porch: !!style.porch && style.porch !== 'none' && kind === 'house', masonry,
      commercial: !(kind === 'house' || kind === 'garage' || kind === 'shed'),
      fuel: wall === 'metal' ? 0.5 : wall === 'concrete' ? 0.45 : kind === 'shed' || kind === 'garage' ? 0.85 : undefined,
    });
    let cells = 0;
    for (let k = 0; k < s.plan; k++) cells += s.inside[k];
    const span = Math.max(entry.box[2] - entry.box[0], entry.box[3] - entry.box[1]);
    rec = {
      pfull: Math.max(1.5, cells * (s.du * s.dv / 9) * (1 + 0.8 * s.storeys) * 0.7),
      d0: clamp(Math.sqrt(Math.max(2.5, eave - floor) * span) / 2.5, 3, 7),
      id: entry.id, entry, b, s, soak: new Map(), info: { id: entry.id, poly: b.poly.map(p => [p[0], p[1]]), floor, eave, ridge, style, kind, front: b.front, door: b.door },
      box: entry.box, cx: s.cx, cz: s.cz, masonry, kind, owner: null, burnSent: 0, soot: [], style: null, incident: null,
      targetsAt: -1, targets: [], reported: false, outAt: -1, idle: 0,
    };
    // Real window openings from the building's geometry: glass breaks there and flames come out of them.
    const wins = buildingWindows(b, info, (x, z) => this.world.heightAt(x, z));
    if (wins.length) {
      s.glass = new Uint8Array(s.plan * s.levels);
      rec.byCell = new Map();
      for (const w of wins) {
        const idx = nearestCell(s, w.x - w.nx * 0.8, Math.min(w.y, s.eave - 0.3), w.z - w.nz * 0.8);
        if (Math.floor(idx / s.plan) >= s.storeys || !s.faces[idx % s.plan]) continue;
        s.glass[idx] = 1;
        if (!rec.byCell.has(idx)) rec.byCell.set(idx, []);
        rec.byCell.get(idx).push(w);
      }
      if (!rec.byCell.size) { s.glass = null; rec.byCell = null; }
    }
    this.structures.set(entry.id, rec);
    return rec;
  }

  centreOf(box) { return [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]; }

  treePoint(i) {
    let p = this.trees.get(i);
    if (p) return p;
    const t = this.world.trees;
    const x = t[i * 5], z = t[i * 5 + 1], hgt = t[i * 5 + 2] || 6, crown = t[i * 5 + 3] || 2.5;
    const y = this.world.heightAt(x, z);
    p = newPoint('tree', x, y + hgt * 0.62, z, { fuel: 0.9, r: Math.max(1.2, crown), power: 2.5 + crown * 1.3, ti: 0.7 }); // living trees are hard to light
    p.base = y; p.height = hgt; p.index = i;
    this.trees.set(i, p);
    return p;
  }

  /** Vehicles that can burn: parked/taken ones and police cars (traffic burns once it stops as a wreck). */
  *vehicles() {
    yield* this.roam.vehicles?.values?.() ?? [];
    for (const u of this.roam.systems?.police?.units ?? []) if (u.vehicle) yield u.vehicle;
  }

  vehicleById(id) {
    return this.roam.vehicles?.get?.(id) ?? this.roam.systems?.police?.units?.find(u => u.id === id)?.vehicle ?? null;
  }

  /** A traffic car becomes a stopped vehicle so it can burn (host only). */
  claimTraffic(car) {
    if (this.roam.systems?.authority !== 'host') return null;
    return this.roam.takeTraffic?.(car.id, false, true) ?? null; // the driver bails out and runs
  }

  carFire(v, create = true) {
    let c = this.cars.get(v.id);
    if (!c && create) {
      const spec = VEHICLES[v.kind] ?? {};
      if (dry(v) || v.burnt) return null; // a burnt-out shell has nothing left to burn
      c = { id: v.id, v, p: newPoint('car', v.x, (v.y ?? 0) + 0.9, v.z, { fuel: 1, r: Math.max(1.6, (spec.length ?? 4.5) / 2), power: 8, ti: 0.5 }),
        t: 0, owner: null, scorch: v.scorch ?? 0, explodeAt: Math.random() < SPREAD.carExplode ? 18 + Math.random() * 22 : Infinity, exploded: false, doused: 0, length: spec.length ?? 4.5 };
      this.cars.set(v.id, c);
    }
    return c ?? null;
  }

  // ---------- starting fires ----------

  /** Light whatever is at a point: a car, a building wall or porch, a tree, petrol or dry grass. */
  igniteAt(at, strength = 1, owner = null, source = 'flame') {
    const [x, y, z] = at;
    for (const v of this.vehicles()) {
      if (Math.hypot(v.x - x, v.z - z) > 2.4) continue;
      const c = this.carFire(v);
      if (c && (source !== 'lighter' || c.doused > 0.2 || v.wrecked)) { this.igniteCar(v, strength, owner); return 'car'; }
    }
    const cell = this.ground.cell(x, z, false);
    if (cell && cell.gas > 0.03) { this.ground.ignite(x, z, 1, owner); this.ownerCheck(owner, x, z, 6, 'ground'); this.audio.play('whoosh', this.listenerDistance(x, z), 0.8); return 'gas'; }
    const e = this.buildingAtPoint(x, z, 1.6);
    if (e) { this.igniteBuilding(e, at, strength, owner); return 'building'; }
    for (const i of this.world.treesNear?.(x, z, 1.4) ?? []) {
      if (source === 'lighter') break;
      const p = this.treePoint(i);
      p.heat = Math.max(p.heat, p.ti + 0.2); this.points.add(p);
      return 'tree';
    }
    for (const p of this.fencesNear(x, z, 1.4)) { p.heat = Math.max(p.heat, p.ti + 0.2); p.owner = owner; this.points.add(p); return 'fence'; }
    if (this.grassAt(x, z) > 0.12) { this.ground.ignite(x, z, strength, owner); this.ownerCheck(owner, x, z, 6, 'ground'); return 'grass'; }
    return null;
  }

  pourAt(at, litres, owner = null) {
    const [x, , z] = at;
    const c = this.ground.pour(x, z, litres, owner);
    for (const v of this.vehicles()) {
      if (Math.hypot(v.x - x, v.z - z) < 2.2) { const f = this.carFire(v); if (f) f.doused += litres; }
    }
    this.decalsDirty = true;
    return c;
  }

  igniteBuilding(entry, at, strength = 1, owner = null) {
    const rec = this.structureFor(entry);
    if (!rec) return null;
    const [x, y, z] = at;
    const was = rec.s.burning;
    igniteStructure(rec.s, x, Number.isFinite(y) ? y : rec.s.floor + 1, z, strength);
    if (owner && !rec.owner) rec.owner = owner;
    if (!was) this.ownerCheck(owner, x, z, HEAT.events.register, 'structure');
    return rec;
  }

  igniteCar(v, strength = 1, owner = null) {
    const c = this.carFire(v);
    if (!c) return null;
    const p = c.p;
    const was = p.flame > 0;
    p.heat = Math.max(p.heat, p.ti + 0.3 * strength);
    p.flame = Math.max(p.flame, 0.08 * strength + (c.doused > 0.2 ? 0.25 : 0));
    p.wet = 0;
    this.points.add(p);
    if (owner && !c.owner) c.owner = owner;
    if (!was) {
      this.audio.play('whoosh', this.listenerDistance(v.x, v.z), 0.6);
      this.ownerCheck(owner, v.x, v.z, 12, 'car');
    }
    return c;
  }

  /** A Molotov breaks: burning petrol splashes round the point and sets what it hit alight. */
  molotovAt(at, hit, owner = null, vel = null) {
    const [x, y, z] = at;
    const d = this.listenerDistance(x, z);
    this.audio.play('smash', d, 1);
    this.audio.play('whoosh', d, 1);
    const ground = this.world.heightAt(x, z);
    // Splash: petrol over a couple of metres, thrown a little forward.
    const fx = vel ? vel[0] / (Math.hypot(vel[0], vel[2]) || 1) : 0, fz = vel ? vel[2] / (Math.hypot(vel[0], vel[2]) || 1) : 0;
    for (let k = 0; k < 9; k++) {
      const a = k * 2.399, r = k === 0 ? 0 : 0.8 + (k % 3) * 0.55;
      const px = x + Math.cos(a) * r + fx * 0.8, pz = z + Math.sin(a) * r + fz * 0.8;
      this.ground.pour(px, pz, 0.12, owner);
      this.ground.ignite(px, pz, 1, owner);
    }
    const t = this.roam.time;
    for (let k = 0; k < 26; k++) {
      this.burn.spawnFlame(x + (Math.random() - .5) * 2.4, ground + 0.2 + Math.random() * 0.6, z + (Math.random() - .5) * 2.4, 0.5, 0.9, t, 0.7,
        (Math.random() - .5) * 3, 2.5, (Math.random() - .5) * 3);
    }
    for (let k = 0; k < 10; k++) this.burn.spawnEmber(x, ground + 0.4, z, t, 3, 5, 2);
    this.flashes.push({ x, y: ground + 1, z, t, life: 0.5, size: 7 });
    if (hit?.kind === 'building' && hit.entry) {
      const rec = this.igniteBuilding(hit.entry, at, 1.6, owner);
      // Through a window: the room behind it starts burning and the glass is gone.
      if (rec && hit.window) {
        const idx = nearestCell(rec.s, x, y, z);
        rec.s.broken[idx] = 1;
        rec.s.heat[idx] = Math.max(rec.s.heat[idx], FIRE.ti + 0.4);
        rec.s.flame[idx] = Math.max(rec.s.flame[idx], 0.25);
      }
    } else if (hit?.kind === 'car' && hit.v) this.igniteCar(hit.v, 1.5, owner);
    else if (hit?.kind === 'ped' && hit.q) this.setPersonAlight(hit.q, owner);
    else this.ownerCheck(owner, x, z, 8, 'ground');
    this.roam.addThreat?.(x, z, 25, 4, 'fire');
    this.decalsDirty = true;
  }

  /** What a bottle in flight hits (buildings, vehicles, people). */
  projectileHit(p) {
    const e = this.buildingAtPoint(p.x, p.z, 0);
    if (e) {
      const rec = this.structures.get(e.id);
      const floor = rec?.s.floor ?? this.world.heightAt(p.x, p.z);
      const top = rec ? rec.s.ridge : floor + (e.b.ridge ?? e.b.height ?? 4) + 1;
      if (p.y < top + 0.3) {
        const eave = rec ? rec.s.eave : floor + (e.b.height ?? 3);
        return { kind: 'building', entry: e, window: p.y < eave && p.y > floor + 0.8 };
      }
    }
    for (const v of this.vehicles()) {
      if (Math.abs(v.x - p.x) < 2.6 && Math.abs(v.z - p.z) < 2.6 && Math.hypot(v.x - p.x, v.z - p.z) < 2 && p.y < (v.y ?? 0) + 1.7) return { kind: 'car', v };
    }
    for (const c of this.roam.systems?.traffic?.cars ?? []) {
      if (Math.abs(c.x - p.x) < 2 && Math.abs(c.z - p.z) < 2 && p.y < this.world.heightAt(c.x, c.z) + 1.6) {
        const v = this.claimTraffic(c);
        if (v) return { kind: 'car', v };
      }
    }
    for (const q of this.roam.systems?.peds?.peds ?? []) {
      if (q.state === 'gone' || Math.abs(q.x - p.x) > 0.7 || Math.abs(q.z - p.z) > 0.7) continue;
      if (p.y < this.world.heightAt(q.x, q.z) + 1.9) return { kind: 'ped', q };
    }
    return null;
  }

  setPersonAlight(q, owner = null) {
    if (q.child || q.state === 'gone') return;
    const f = this.people.get(q.id);
    if (f) { f.until = Math.max(f.until, this.time + SPREAD.personAlight); return; }
    this.people.set(q.id, { t: this.time, until: this.time + SPREAD.personAlight, owner });
    this.audio.play('scream', this.listenerDistance(q.x, q.z), 1);
    if (owner === 'me' && !this.report('assault', q.x, q.z, 1)) this.arsonHeat(HEAT.events.hitPed, [q.x, q.z]);
  }

  // ---------- heat for the arsonist ----------

  /**
   * The player set something alight. Reported as arson through the police route (police-chase.js reportCrime):
   * witnesses in sight run and phone 911, officers who see it radio it in, and an unseen fire is found later.
   * Severity scales with what was lit (a patch of grass a quarter, a house one, a fuel-tank blast more).
   */
  ownerCheck(owner, x, z, points) {
    if (owner !== 'me') return;
    if (this.report('arson', x, z, points / ARSON_POINTS)) return;
    const peds = this.roam.systems?.peds?.peds, units = this.roam.systems?.police?.units;
    if (witnessed(peds, units, x, z, 60)) this.arsonHeat(points, [x, z]);
  }

  /** roam.chase.reportCrime when the police system is there; null otherwise (then the fallback heat applies). */
  report(kind, x, z, severity, witnesses = null) {
    const chase = this.roam.chase;
    if (!chase?.reportCrime) return null;
    try {
      return chase.reportCrime(kind, x, z, clamp(severity, 0.25, 4), witnesses) ?? { status: 'unseen' };
    } catch (err) {
      if (!this.reportFailed) { this.reportFailed = true; console.warn('Fire: crime report failed', err); }
      return null;
    }
  }

  arsonHeat(points, at) {
    const r = this.roam, p = r.player, h = r.heatState;
    if (!h || !(points > 0) || p.protected || p.mode === 'golf') return 0;
    if (combatWorld(this.world).safeZoneAt?.(at[0], at[1])) return 0;
    const before = h.value;
    h.value = Math.min(HEAT.max, h.value + points);
    h.quiet = 0;
    h.level = Math.max(h.level, levelFor(h.value));
    if (h.value > before) r.systems?.police?.noteIncident?.(r.playerId, at);
    return h.value - before;
  }

  // ---------- events from the game ----------

  onHit(e) {
    if (e?.kind !== 'vehicle' || !Array.isArray(e.point)) return;
    const v = this.vehicleById(e.id);
    if (!v || dry(v)) return;
    const spec = VEHICLES[v.kind] ?? {};
    const len = spec.length ?? 4.5;
    const fx = Math.sin(v.heading ?? 0), fz = -Math.cos(v.heading ?? 0);
    const along = (e.point[0] - v.x) * fx + (e.point[2] - v.z) * fz;
    const low = e.point[1] - (v.y ?? 0) < 0.95;
    const c = this.carFire(v);
    if (!c) return;
    // The tank sits low under the back; a round there can start a leak and the leak can catch.
    if (along < -len * 0.18 && low) {
      // A .22 or a single buckshot pellet mostly dents the tank; a full-power rifle round holes it.
      const E = roundEnergy(e);
      if (E < 200 && Math.random() > E / 200) return;
      c.tankHits = (c.tankHits ?? 0) + 1;
      const rx = v.x - fx * len * 0.35, rz = v.z - fz * len * 0.35;
      const leak = 0.15 + 0.3 * clamp(E / 2000, 0, 1);
      this.ground.pour(rx, rz, leak, 'me');
      c.doused += leak;
      this.decalsDirty = true;
      if (c.p.flame <= 0 && Math.random() < tankIgnition(roundEnergy(e), c.tankHits)) {
        this.igniteCar(v, 1.2, 'me');
        this.ground.ignite(rx, rz, 1, 'me');
      }
    }
  }

  onCollapse(e) {
    const rec = this.structures.get(e?.id);
    if (rec && !rec.s.collapsed && rec.s.burning) collapse(rec.s);
  }

  /** Part of a burning building came down in the destruction model: a fallen roof bay opens the fire to the sky. */
  onFall(e) {
    const rec = this.structures.get(e?.id);
    if (!rec || !Array.isArray(e.center)) return;
    const s = rec.s;
    const [x, y, z] = e.center;
    const reach = Math.max(1.5, ...(Array.isArray(e.size) ? e.size.slice(0, 1) : [3])) / 2;
    const c = this._c;
    for (let k = 0; k < s.plan; k++) {
      const L = e.element === 'roof' ? s.storeys : Math.min(s.storeys - 1, Math.max(0, Math.floor((y - s.floor) / storeyHeight(s))));
      const idx = L * s.plan + k;
      if (!s.inside[k]) continue;
      cellCentre(s, idx, c);
      if (Math.hypot(c[0] - x, c[2] - z) > reach + Math.max(s.du, s.dv) / 2) continue;
      if (e.element === 'roof') { if (s.burning > 0) { s.burnt[idx] = 1; s.fuel[idx] = 0; s.flame[idx] = 0; } }
      else if (s.faces[k]) s.broken[idx] = 1;
    }
    if (s.burning && e.element === 'roof') this.emberBurst(rec, 30);
  }

  onBreak(e) {
    const rec = this.structures.get(e?.id);
    if (!rec || !Array.isArray(e.a) || !Array.isArray(e.b)) return;
    const x = (e.a[0] + e.b[0]) / 2, z = (e.a[1] + e.b[1]) / 2;
    const y = Number.isFinite(e.y0) && Number.isFinite(e.y1) ? (e.y0 + e.y1) / 2 + rec.s.floor : rec.s.floor + 1.2;
    rec.s.broken[nearestCell(rec.s, x, y, z)] = 1;
  }

  // ---------- simulation ----------

  env() {
    const w = this.roam.visibleWeather ?? {};
    return { windX: w.windX ?? 0, windZ: w.windZ ?? 0, rain: w.rain ?? 0 };
  }

  step(dt) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.kit.step(dt);
    this.watchVehicles(dt);
    if ((this.pruneIn -= dt) <= 0) { this.pruneIn = 2; this.prune(); }
    const env = this.env();
    this.simAcc += dt;
    if (this.simAcc >= 1 / 15) { this.simulate(this.simAcc, env); this.simAcc = 0; }
    this.tickAcc += dt;
    if (this.tickAcc >= 0.25) { this.interact(this.tickAcc, env); this.tickAcc = 0; }
    this.stepPlayer(dt);
    this.brigade.step(dt);
    // Interiors are drawn in their own scene without the outdoor render pass: run and draw the indoor fire here.
    this.indoor.step(dt);
    if (this.roam.player?.mode === 'interior') this.indoor.frame(dt);
  }

  /** Heat a building from a fire in one of its rooms (fire-interior.js): world x/z, floor index, heat. */
  heatFromInside(id, x, z, floor, q) {
    const rec = this.structures.get(id);
    if (!rec || !(q > 0)) return;
    heatStructure(rec.s, x, rec.s.floor + 1 + floor * storeyHeight(rec.s), z, q);
  }

  simulate(h, env) {
    this.ground.step(h, env);
    for (const rec of this.structures.values()) {
      const s = rec.s;
      // Cold, untouched grids sleep.
      const warm = s.burning > 0 || s.heat.some(v => v > 0.04) || s.porch.some(p => p.heat > 0.04 || p.flame > 0);
      if (!warm) { rec.idle += h; continue; }
      rec.idle = 0;
      stepStructure(s, h, env);
      this.structureEvents(rec);
      if (s.charred - rec.burnSent > 0.02) {
        rec.burnSent = s.charred;
        this.link.burn(rec.id, s.charred);
      }
    }
    for (const p of this.points) {
      stepPoint(p, h, env);
      if (p.flame <= 0 && p.heat < 0.02 && (p.kind !== 'car' || !this.cars.get(p.vid))) this.points.delete(p);
    }
    for (const c of this.cars.values()) this.stepCar(c, h);
  }

  structureEvents(rec) {
    const s = rec.s;
    if (!s.events.length) return;
    const d = this.listenerDistance(rec.cx, rec.cz);
    for (const ev of s.events) {
      if (ev.type === 'window') {
        this.audio.play('glass', d, 1);
        const L = Math.floor(ev.idx / s.plan);
        for (const bit of [1, 2, 4, 8]) if (ev.face & bit) { rec.soot.push({ idx: ev.idx, bit, L, t: this.time }); break; }
        this.decalsDirty = true;
        // A burst of glass glitter and flame out of the opening.
        const c = this.windowPoint(rec, ev.idx, ev.face, this._c);
        if (c) for (let k = 0; k < 6; k++) this.burn.spawnEmber(c[0], c[1], c[2], this.roam.time, 2, 4, 1.5);
      } else if (ev.type === 'flashover') {
        this.audio.play('whoosh', d, 1.2);
      } else if (ev.type === 'roof') {
        this.audio.play('roof', d, 1);
        this.roofFalls(rec);
        this.emberBurst(rec, 60);
      } else if (ev.type === 'collapse') {
        this.audio.play('collapse', d, 1.3);
        rec.style = this.link.collapse(rec.id, { masonry: rec.masonry, point: [rec.cx, s.floor, rec.cz] });
        // With the shared destruction session its view draws the structural ruin (stubs, rubble, shell); the
        // stand-in ruin is only for when it is off. Fire keeps the soot, ash, embers and smoke.
        if (!this.link.shared) this.ruins.add(rec.info, rec.style);
        this.emberBurst(rec, 120);
        this.decalsDirty = true;
        const t = this.roam.time;
        for (let k = 0; k < 14; k++) {
          this.burn.spawnSmoke(rec.cx + (Math.random() - .5) * 8, s.floor + 2, rec.cz + (Math.random() - .5) * 8, 4, 14, t, 12, 0, 3, 0, 0.5);
        }
      } else if (ev.type === 'out') {
        rec.outAt = this.time;
      }
    }
    s.events.length = 0;
  }

  /** A burnt-through roof: the pitched roof goes, leaving a black, open top at the eaves. */
  roofFalls(rec) {
    const base = rec.info.style;
    if (!base || rec.s.collapsed) return;
    rec.roofGone = true;
    // The shared destruction view owns the building's mesh (its char darkens the roof); only the stand-in flattens it.
    if (!this.link.shared) this.link.roofGone(rec.id);
  }

  /** A reused record for the per-frame list of fires (lights, audio and the smoke glow pick from it). */
  fireSlot(n, x, y, z, power, d, light) {
    const f = (this._fireSlots ??= [])[n] ??= { x: 0, y: 0, z: 0, power: 0, d: 0, light: 0, score: 0 };
    f.x = x; f.y = y; f.z = z; f.power = power; f.d = d; f.light = light; f.score = 0;
    return f;
  }

  emberBurst(rec, n) {
    const t = this.roam.time;
    for (let k = 0; k < n; k++) {
      this.burn.spawnEmber(rec.cx + (Math.random() - .5) * 6, rec.s.eave, rec.cz + (Math.random() - .5) * 6, t, 9, 6, 5);
    }
  }

  stepCar(c, h) {
    const v = c.v, p = c.p;
    p.x = v.x; p.z = v.z; p.y = (v.y ?? 0) + 0.9;
    p.vid = v.id;
    if (p.flame > 0 || p.heat > 0.02) this.points.add(p);
    if (p.flame <= 0) {
      c.doused = Math.max(0, c.doused - h * 0.01);
      // Radiant heat from a fire alongside blisters the paint and melts the lights without lighting the car:
      // v.scorch 0..1 for the car looks, and past 0.6 the existing scorch look (the car-looks `burning` char).
      const sc = Math.min(1, p.heat / p.ti);
      if (sc > (c.scorch ?? 0) + 0.05) {
        c.scorch = sc;
        v.scorch = Math.round(sc * 10) / 10;
        if (sc >= 0.6 && !v.burnt) v.burning = true;
      }
      return;
    }
    c.t += h;
    const max = VEHICLES[v.kind]?.health ?? 100;
    if (!v.burnt) {
      v.burning = true;
      v.health = Math.max(0, (Number.isFinite(v.health) ? v.health : max) - p.flame * 2.2 * h * max / 100);
      if (v.health <= 0) v.wrecked = true;
      if (this.roam.vehicles?.has?.(v.id)) v.moved = true;
    }
    if (!c.exploded && c.t > c.explodeAt && p.flame > 0.35) {
      c.exploded = true;
      v.wrecked = true;
      v.health = 0;
      p.flame = Math.min(1, p.flame + 0.4);
      this.blast([v.x, (v.y ?? 0) + 0.6, v.z], SPREAD.blastEnergy, SPREAD.blastRadius, c.owner, true);
    }
    if (p.fuel <= 0.01 && p.flame < 0.05 && !v.burnt) {
      v.burning = false;
      v.burnt = true;
      v.wrecked = true;
      v.health = 0;
      this.decalsDirty = true;
    }
  }

  /** Crashes and wrecks: a hard hit can start an engine fire. */
  watchVehicles(dt) {
    let n = 0;
    for (const v of this.roam.vehicles?.values?.() ?? []) this.watchVehicle(v, n++);
    for (const u of this.roam.systems?.police?.units ?? []) if (u.vehicle) this.watchVehicle(u.vehicle, n++);
    this.watched.length = n;
    if (this.lastHealth.size > 400) { this.lastHealth.clear(); this.watched.length = 0; }
  }

  /** `n` is its place in the round: nearly every vehicle is the one that stood there last time, no worse than then. */
  watchVehicle(v, n) {
    const seen = this.watched[n];
    if (seen === undefined) this.watched[n] = { v, id: v.id, health: v.health };
    else if (seen.v === v && seen.id === v.id && seen.health === v.health) return;
    else { seen.v = v; seen.id = v.id; seen.health = v.health; }
    const max = VEHICLES[v.kind]?.health ?? 100;
    const hp = Number.isFinite(v.health) ? v.health : max;
    const last = this.lastHealth.get(v.id);
    this.lastHealth.set(v.id, hp);
    if (last == null || dry(v) || v.burnt) return;
    const c = this.cars.get(v.id);
    if (c && c.p.flame > 0) return;
    const drop = last - hp;
    if (drop <= 0) return;
    const wreck = hp <= 0 && last > 0;
    const hard = drop > 0.3 * max && hp < 0.5 * max;
    if ((wreck && Math.random() < 0.6) || (hard && Math.random() < 0.4)) {
      const f = this.igniteCar(v, 0.8, null);
      // Engine fires start at the front.
      if (f) f.front = true;
    }
  }

  /** Radiation, contact and embers between everything that burns; damage to people; reporting. */
  interact(h, env) {
    const { windX, windZ } = env;
    const near = [];
    const vehicles = [...this.vehicles()];
    const traffic = this.roam.systems?.traffic?.cars ?? [];
    // Buildings.
    for (const rec of this.structures.values()) {
      const s = rec.s;
      const P = s.power;
      const I = clamp(P / rec.pfull, 0, 1.15);
      rec.intensity = I;
      if (I < 0.02) continue;
      // The worst it got: the yard round it is scorched in proportion (writeDecals).
      if (I > (rec.peak ?? 0) + 0.1) { rec.peak = Math.min(1, I); this.decalsDirty = true; }
      const reach = Math.min(30, rec.d0 * 3.6);
      const halfDiag = Math.hypot(rec.box[2] - rec.box[0], rec.box[3] - rec.box[1]) / 2;
      for (const e of this.buildingsNear(rec.cx, rec.cz, reach + halfDiag, near)) {
        if (e.id === rec.id) continue;
        const gap = boxGap(rec.box, e.box);
        if (gap > reach) continue;
        const [ex, ez] = this.centreOf(e.box);
        const rate = exposure(I, gap, rec.d0, windFactor(ex - rec.cx, ez - rec.cz, windX, windZ));
        if (rate < 0.012 && !this.structures.get(e.id)?.soak.get(rec.id)) {
          // Too far to catch: smoke stains the side facing the fire.
          if (rate > 0.004 && !this.structures.has(e.id) && this.link.shared) {
            const st = Math.min(0.3, (this.stain.get(e.id) ?? 0) + rate * h * 0.2);
            this.stain.set(e.id, st);
            this.link.char(e.id, st);
          }
          continue;
        }
        const other = this.structureFor(e);
        if (!other) continue;
        // The exposed wall takes time to heat through: the heat reaching it lags the fire by about a minute.
        const soak = (other.soak.get(rec.id) ?? 0) + (rate - (other.soak.get(rec.id) ?? 0)) * Math.min(1, h / SPREAD.soak);
        other.soak.set(rec.id, soak < 1e-4 && rate < 0.012 ? 0 : soak);
        const q = soak * h;
        const px = clamp(rec.cx, e.box[0], e.box[2]), pz = clamp(rec.cz, e.box[1], e.box[3]);
        heatStructure(other.s, px, other.s.floor + 1.6, pz, q);
        heatStructure(other.s, px, other.s.eave + 0.3, pz, q * 0.5);
        if (!other.owner && rec.owner) other.owner = rec.owner;
      }
      for (const i of this.world.treesNear?.(rec.cx, rec.cz, reach + halfDiag) ?? []) {
        const p = this.treePoint(i);
        const gap = Math.max(0, boxGap(rec.box, [p.x, p.z, p.x, p.z]) - p.r);
        const q = exposure(I, gap, rec.d0, windFactor(p.x - rec.cx, p.z - rec.cz, windX, windZ)) * SPREAD.tree * h;
        if (q > 0.01 * h) { p.heat += q / (1 + p.wet * 3); this.points.add(p); scorchTree(p, q / h, h); }
      }
      this.heatVehicles(vehicles, traffic, rec.box, I, reach, rec.cx, rec.cz, env, h, rec.owner, null, rec.d0);
      for (const p of this.fencesNear(rec.cx, rec.cz, reach + halfDiag)) {
        const gap = boxGap(rec.box, [p.x, p.z, p.x, p.z]);
        const q = exposure(I, gap, rec.d0, windFactor(p.x - rec.cx, p.z - rec.cz, windX, windZ)) * SPREAD.fence * h;
        if (q > 0.01 * h) { p.heat += q / (1 + p.wet * 3); this.points.add(p); }
      }
      // The yard round a burning house catches near the walls (falling debris, radiant heat).
      if (I > 0.3) {
        const n = 6;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + this.time;
          const x = clamp(rec.cx + Math.cos(a) * 99, rec.box[0] - 1.5, rec.box[2] + 1.5);
          const z = clamp(rec.cz + Math.sin(a) * 99, rec.box[1] - 1.5, rec.box[3] + 1.5);
          if (this.grassAt(x, z) > 0.25) this.ground.heat(x, z, 0.3 * I * h);
        }
      }
      // Embers carried downwind.
      const wind = Math.hypot(windX, windZ);
      let embers = I * SPREAD.ember * h * (1 + wind * 0.4);
      while (embers > 0) {
        if (Math.random() >= Math.min(1, embers)) break;
        embers -= 1;
        const [r0, r1] = SPREAD.emberRange;
        const dist = r0 + Math.random() * (r1 - r0) * Math.min(1, 0.4 + wind * 0.15);
        const dir = wind > 0.2 ? Math.atan2(windZ, windX) + (Math.random() - .5) * 0.9 : Math.random() * Math.PI * 2;
        const x = rec.cx + Math.cos(dir) * dist, z = rec.cz + Math.sin(dir) * dist;
        const e = this.buildingAtPoint(x, z, 0);
        if (e && e.id !== rec.id) {
          // Most embers die on a roof; now and then one finds something dry and takes.
          const other = this.structureFor(e);
          if (other && !other.s.masonry && Math.random() < SPREAD.emberTake) igniteStructure(other.s, x, other.s.eave + 0.5, z, 0.4);
          else if (other) heatStructure(other.s, x, other.s.eave + 0.5, z, 0.05);
        } else if (this.grassAt(x, z) > 0.25) this.ground.heat(x, z, 0.25);
      }
      if (!rec.reported && s.t > 20 && rec.owner === 'me' && I > 0.3) {
        rec.reported = true;
        const p = this.roam.player;
        // A house going up gets seen and called in (merged with the report of lighting it, if there was one).
        if (!this.report('arson', rec.cx, rec.cz, 1 + I * 0.5) && Math.hypot(p.x - rec.cx, p.z - rec.cz) < 140) this.arsonHeat(HEAT.events.robbery, [rec.cx, rec.cz]);
      }
      this.roam.addThreat?.(rec.cx, rec.cz, 14 + I * 20, 1, 'fire');
    }
    // Point fires (trees, fences, cars).
    for (const p of this.points) {
      if (p.flame <= 0.02) continue;
      const P = pointPower(p);
      const reach = 2 + Math.sqrt(P) * 2.4;
      for (const e of this.buildingsNear(p.x, p.z, reach + p.r, near)) {
        const gap = Math.max(0.3, boxGap(e.box, [p.x, p.z, p.x, p.z]) - p.r * 0.5);
        if (gap > reach) continue;
        const q = fluxAt(P, gap, windFactor(e.box[0] - p.x, e.box[1] - p.z, windX, windZ)) * SPREAD.point * (p.kind === 'tree' ? 0.7 : 1) * h;
        if (q < 0.01 * h) continue;
        const rec = this.structureFor(e);
        if (!rec) continue;
        heatStructure(rec.s, clamp(p.x, e.box[0], e.box[2]), Math.min(p.y, rec.s.eave - 0.3), clamp(p.z, e.box[1], e.box[3]), q);
      }
      for (const i of this.world.treesNear?.(p.x, p.z, reach + 3) ?? []) {
        const t = this.treePoint(i);
        if (t === p) continue;
        const gap = Math.max(0.3, Math.hypot(t.x - p.x, t.z - p.z) - t.r - p.r * 0.5);
        const q = fluxAt(P, gap, windFactor(t.x - p.x, t.z - p.z, windX, windZ)) * SPREAD.point * h;
        if (q > 0.01 * h) { t.heat += q / (1 + t.wet * 3); this.points.add(t); scorchTree(t, q / h, h); }
      }
      if (p.kind !== 'tree') this.heatVehicles(vehicles, traffic, [p.x, p.z, p.x, p.z], P, reach, p.x, p.z, env, h, p.owner, p);
      for (const f of this.fencesNear(p.x, p.z, reach)) {
        if (f === p) continue;
        const q = fluxAt(P, Math.max(0.3, Math.hypot(f.x - p.x, f.z - p.z) - 0.5), 1) * SPREAD.point * 1.5 * h;
        if (q > 0.01 * h) { f.heat += q / (1 + f.wet * 3); this.points.add(f); }
      }
      // Burning debris and drips light the ground below.
      const g = this.world.heightAt(p.x, p.z);
      if (this.grassAt(p.x, p.z) > 0.1 || this.ground.cell(p.x, p.z, false)?.gas > 0.02) this.ground.heat(p.x + (Math.random() - .5) * p.r, p.z + (Math.random() - .5) * p.r, P * 0.03 * h);
      if (p.kind === 'tree' && p.y - g < 0) p.y = g + 2;
      this.roam.addThreat?.(p.x, p.z, 8 + Math.sqrt(P) * 2, 1, 'fire');
    }
    // Ground fire against walls, under cars and round trunks.
    let burningCells = 0;
    for (const c of this.ground.burning()) {
      burningCells++;
      if (c.bid === undefined) {
        const e = this.buildingAtPoint(c.x, c.z, 2.2); // walls, porch steps and the door
        c.bid = e ? e.id : null;
        c.entry = e;
      }
      const gas = c.gas > 0.02;
      if (c.entry) {
        const rec = this.structureFor(c.entry);
        if (rec) heatStructure(rec.s, c.x, rec.s.floor + 0.6, c.z, c.flame * (gas ? 1.3 : 0.15) * h);
        if (rec && !rec.owner && c.owner) rec.owner = c.owner;
      }
      for (const v of vehicles) {
        if (Math.abs(v.x - c.x) < 2.4 && Math.abs(v.z - c.z) < 2.4) {
          const f = this.carFire(v);
          if (f) { f.p.heat += c.flame * (gas ? 0.9 : 0.25) * h; this.points.add(f.p); if (!f.owner) f.owner = c.owner; }
        }
      }
      if (burningCells % 3 === 0 || gas) {
        for (const i of this.world.treesNear?.(c.x, c.z, 1.6) ?? []) { const t = this.treePoint(i); t.heat += c.flame * 0.25 * h; this.points.add(t); scorchTree(t, c.flame * 0.08, h); }
        for (const f of this.fencesNear(c.x, c.z, 1.6)) { f.heat += c.flame * 0.5 * h; this.points.add(f); }
      }
    }
    // Fences that burn out come down (shared fixtures).
    for (const p of this.points) {
      if (p.kind === 'fence' && p.burnt > 0.85 && !p.down) {
        p.down = true;
        if (this.link.shared) {
          for (const f of fixturesNear(p.x, p.z, 1.5)) if (f.type === 'fence') damageFixture(f.id, [p.x, p.y, p.z], 1e5, 'fire', { dir: [0, 1] });
        }
      }
    }
    this.burnPeople(h);
    this.burnTrees();
    this.dryPuddles(h);
    this.review(h);
  }

  /**
   * Show fire damage on the trees (veg-trees.js setTreeBurn): scorched brown leaves from radiant heat, leaves
   * falling and bark charring as a tree burns, bare black limbs once it has burnt out. Level kept per session.
   */
  burnTrees() {
    const trees = this.roam.view?.scenery?.trees ?? this.roam.view?.trees; // veg-trees.js API (worldview scenery)
    if (typeof trees?.setTreeBurn !== 'function') return;
    for (const p of this.trees.values()) {
      const lit = p.flame > 0.02 || p.burnt > 0.02;
      const level = Math.max(p.scorch ?? 0, lit ? clamp(0.3 + p.burnt * 0.85 + (p.flame > 0.3 ? 0.08 : 0), 0, 1) : 0);
      const q = Math.round(level * 15);
      if (q === (p.vegQ ?? 0)) continue;
      p.vegQ = q;
      try { trees.setTreeBurn(p.index, q / 15); } catch (err) { this.warnOnce('trees', err); }
      this.decalsDirty = true;
    }
    // Now and then a burnt-out tree, its trunk eaten through, comes down a few minutes later.
    if (typeof trees.fallTree !== 'function') return;
    for (const p of this.trees.values()) {
      if (p.felled || p.burnt < 0.97 || p.flame > 0.05) continue;
      p.fellAt ??= Math.random() < 0.3 ? this.time + 90 + Math.random() * 150 : Infinity;
      if (this.time < p.fellAt) continue;
      p.felled = true;
      const env = this.env(), a = Math.hypot(env.windX, env.windZ) > 0.5 ? Math.atan2(env.windZ, env.windX) + (Math.random() - .5) : Math.random() * Math.PI * 2;
      try { trees.fallTree(p.index, [Math.cos(a), Math.sin(a)], { speed: 2 }); } catch (err) { this.warnOnce('fallTree', err); }
    }
  }

  warnOnce(key, err) {
    this.warned ??= new Set();
    if (this.warned.has(key)) return;
    this.warned.add(key);
    console.warn(`Fire: ${key} hook failed`, err);
  }

  /** Hose water pools where it lands and dries over ten minutes. */
  puddleAt(x, z, amount) {
    const key = (Math.round(x / 2.5) + 20000) * 40000 + Math.round(z / 2.5) + 20000;
    let p = this.puddles.get(key);
    if (!p) {
      if (this.puddles.size >= 160) {
        let driest = null;
        for (const [k, q] of this.puddles) if (!driest || q.wet < driest[1].wet) driest = [k, q];
        this.puddles.delete(driest[0]);
      }
      p = { x, z, y: this.world.heightAt(x, z), wet: 0, shown: 0, seed: frac(x * 0.137 + z * 0.311) };
      this.puddles.set(key, p);
    }
    p.wet = Math.min(1, p.wet + amount);
    if (p.wet - p.shown > 0.08) { p.shown = p.wet; this.decalsDirty = true; }
  }

  dryPuddles(h) {
    for (const [k, p] of this.puddles) {
      p.wet -= h / 600;
      if (p.wet <= 0) { this.puddles.delete(k); this.decalsDirty = true; continue; }
      if (p.shown - p.wet > 0.08) { p.shown = p.wet; this.decalsDirty = true; }
    }
  }

  charOf(id) { return this.structures.get(id)?.s.charred ?? null; }

  /** Heat on cars near a fire: a building (P = intensity, d0 its face size) or a point fire (P = power). */
  heatVehicles(vehicles, traffic, box, P, reach, cx, cz, env, h, owner, self = null, d0 = 0) {
    const heatAt = (gap, wind) => d0 ? exposure(P, gap, d0, wind) * SPREAD.car : fluxAt(P, Math.max(0.4, gap), wind) * SPREAD.point;
    for (const v of vehicles) {
      if (Math.abs(v.x - cx) > reach + 12 || Math.abs(v.z - cz) > reach + 12) continue;
      const c = this.cars.get(v.id);
      if (c && c.p === self) continue;
      const gap = Math.max(0, boxGap(box, [v.x, v.z, v.x, v.z]) - 1.2);
      if (gap > reach) continue;
      const q = heatAt(gap, windFactor(v.x - cx, v.z - cz, env.windX, env.windZ)) * h;
      if (q < 0.01 * h) continue;
      const f = c ?? this.carFire(v);
      if (!f) continue;
      f.p.heat += q / (1 + f.p.wet * 3);
      if (!f.owner) f.owner = owner;
      this.points.add(f.p);
    }
    // A traffic car stuck beside a big fire: the driver bails out and it can catch.
    if (d0 ? P > 0.5 : P > 6) {
      for (const car of traffic) {
        if (Math.abs(car.x - cx) > reach || Math.abs(car.z - cz) > reach) continue;
        const gap = Math.max(0, boxGap(box, [car.x, car.z, car.x, car.z]) - 1.2);
        if (gap > reach * 0.5 || Math.abs(car.speed ?? 0) > 1) continue;
        const q = heatAt(gap, 1) * h;
        if (q < 0.06 * h) continue;
        const v = this.claimTraffic(car);
        if (v) { const f = this.carFire(v); if (f) { f.p.heat += q; this.points.add(f.p); } }
        break;
      }
    }
  }

  /** People who touch flames catch fire; people alight take damage, panic and fall. */
  burnPeople(h) {
    const peds = this.roam.systems?.peds?.peds ?? [];
    const host = this.roam.systems?.authority === 'host';
    const world = combatWorld(this.world);
    for (const q of peds) {
      if (q.state === 'gone') { this.people.delete(q.id); continue; }
      if (!this.people.has(q.id) && this.touchesFlame(q.x, q.z)) {
        if (canDamage(world, { x: q.x, z: q.z })) this.setPersonAlight(q, null);
      }
    }
    for (const [id, f] of this.people) {
      const q = peds.find(o => o.id === id);
      if (!q || q.state === 'gone' || this.time > f.until + 6) { this.people.delete(id); continue; }
      f.x = q.x; f.z = q.z;
      if (this.time > f.until) continue;
      if (!canDamage(world, { x: q.x, z: q.z })) { f.until = this.time; continue; }
      this.roam.addThreat?.(q.x, q.z, 7, 1, 'fire');
      if (!host || q.state === 'down') continue;
      const r = pedDamage(this.roam.pedHealth?.get(id) ?? PED_HEALTH, SPREAD.burnPerson * h);
      this.roam.pedHealth?.set(id, r.health);
      if (r.kill) this.roam.systems.peds.hit(id, { from: [q.x + 0.3, q.z], force: 1.1 });
    }
  }

  /** Flames at a point: burning ground, a car or tree fire, or the outside of a burning building. */
  touchesFlame(x, z) {
    const c = this.ground.cell(x, z, false);
    if (c && c.flame > 0.3) return true;
    for (const p of this.points) {
      if (p.flame > 0.35 && Math.abs(p.x - x) < p.r + 0.6 && Math.abs(p.z - z) < p.r + 0.6 && Math.hypot(p.x - x, p.z - z) < (p.kind === 'tree' ? 1.2 : p.r + 0.5)) return true;
    }
    for (const rec of this.structures.values()) {
      if (!(rec.intensity > 0.08)) continue;
      if (boxGap(rec.box, [x, z, x, z]) > 1.5) continue;
      for (const p of rec.s.porch) if (p.flame > 0.3 && Math.hypot(p.x - x, p.z - z) < 1.6) return true;
      if ((rec.s.collapsed || rec.intensity > 0.45) && this.edgeDistance(rec.b.poly, x, z) < 1 + (rec.s.collapsed ? 1 : 0)) return true;
    }
    return false;
  }

  /** Radiant heat on a person at (x, z): flux from the biggest fires near. */
  radiantAt(x, z, { windX, windZ } = this.env()) {
    let q = 0;
    for (const rec of this.structures.values()) {
      if (!(rec.intensity > 0.05)) continue;
      const gap = boxGap(rec.box, [x, z, x, z]);
      if (gap < 30) q += exposure(rec.intensity, gap, rec.d0, windFactor(x - rec.cx, z - rec.cz, windX, windZ));
    }
    for (const p of this.points) {
      if (p.flame < 0.1) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < 12) q += fluxAt(pointPower(p), Math.max(0.5, d - p.r * 0.6), 1) * SPREAD.point;
    }
    return q;
  }

  stepPlayer(dt) {
    const r = this.roam, p = r.player;
    if (!p || p.mode === 'golf' || p.mode === 'down') { this.playerFire = 0; return; }
    const world = combatWorld(this.world);
    const can = canDamage(world, p) && !p.protected;
    if (p.mode === 'swim') this.playerFire = 0;
    if (p.mode === 'foot' && can && this.touchesFlame(p.x, p.z)) {
      if (this.playerFire <= 0) this.notice('fire', "You're on fire! Get clear of the flames.");
      this.playerFire = 4;
    }
    if (this.playerFire > 0) {
      this.playerFire = Math.max(0, this.playerFire - dt);
      if (can) this.hurt += SPREAD.playerBurn * dt;
    }
    // Inside a burning building, or driving a burning car.
    const room = p.mode === 'interior' && can ? this.indoor.current(false) : null;
    if (room && Math.floor(this.time * 4) !== Math.floor((this.time - dt) * 4)) {
      // In a burning room: the heat near the flames, then choking smoke once the layer is down to head height.
      const a = r.avatar, { heat, choke } = harmAt(room, a?.x ?? 0, a?.z ?? 0, this.indoor.height);
      if (heat > 1.1 && this.playerFire <= 0) { this.notice('fire', "You're on fire! Get clear of the flames."); this.playerFire = 4; }
      if (heat > 0.3) { this.hurt += (heat - 0.3) * 6; this.notice('hot', 'Too hot. Back away from the fire.'); }
      if (choke > 0.05) { this.hurt += choke * 2.5; this.notice('inside', 'Smoke and fire! Get out of the building.'); }
    }
    if (p.mode === 'interior' && can && !room) {
      const rec = this.structures.get(p.interior ?? r.inside?.b?.id);
      if (rec && rec.s.power > 2) {
        this.notice('inside', 'Smoke and fire! Get out of the building.');
        this.hurt += 4 * dt * Math.min(3, rec.s.power / 6);
      }
    }
    if (p.mode === 'vehicle' && can) {
      const v = r.myVehicle?.();
      const c = v && this.cars.get(v.id);
      if (c && c.p.flame > 0.3) {
        this.notice('car', 'Your car is on fire. Get out!');
        if (c.t > 4) this.hurt += 3 * dt;
      }
    }
    // Standing close to a big fire is hot.
    if (p.mode === 'foot' && can && Math.floor(this.time * 4) !== Math.floor((this.time - dt) * 4)) {
      const q = this.radiantAt(p.x, p.z);
      if (q > 0.12) { this.hurt += (q - 0.12) * 40 * 0.25; this.notice('hot', 'Too hot. Back away from the fire.'); }
    }
    if (this.hurt > 0 && this.time - this.hurtAt > 0.25) {
      this.hurtAt = this.time;
      const amount = this.hurt;
      this.hurt = 0;
      r.damage?.(amount, 'fire', null);
    }
  }

  notice(key, text) {
    if (this.time - (this.notices.get(key) ?? -99) < 8) return;
    this.notices.set(key, this.time);
    this.roam.hud?.showNotice?.(text, 2.5);
  }

  /** Report fires to the fire department. */
  review(h) {
    this.reviewAcc += h;
    if (this.reviewAcc < 1) return;
    this.reviewAcc = 0;
    const list = [];
    for (const rec of this.structures.values()) {
      if (!rec.s.burning) continue;
      rec.incident ??= { key: `s:${rec.id}`, kind: 'structure', rec };
      Object.assign(rec.incident, { x: rec.cx, z: rec.cz, age: rec.s.t, power: rec.s.power, intensity: rec.intensity ?? 0 });
      list.push(rec.incident);
    }
    for (const c of this.cars.values()) {
      if (c.p.flame <= 0.05) continue;
      c.incident ??= { key: `c:${c.id}`, kind: 'car', car: c };
      Object.assign(c.incident, { x: c.v.x, z: c.v.z, age: c.t, power: pointPower(c.p) });
      list.push(c.incident);
    }
    list.sort((a, b) => b.power - a.power);
    this.brigade.review(list);
  }

  incidentActive(inc) {
    if (inc.kind === 'structure') return inc.rec.s.burning > 0;
    if (inc.kind === 'car') return inc.car.p.flame > 0.02;
    return false;
  }

  /** The point a hose should hit: the k-th hottest flame the water can reach. */
  responseTarget(inc, k = 0) {
    if (inc.kind === 'car') { const v = inc.car.v; return [v.x, (v.y ?? 0) + 1, v.z]; }
    const rec = inc.rec;
    if (!rec) return null;
    if (this.time - rec.targetsAt > 0.5) {
      rec.targetsAt = this.time;
      const s = rec.s, list = rec.targets;
      list.length = 0;
      const n = s.plan * s.levels;
      for (let idx = 0; idx < n; idx++) {
        const f = s.flame[idx];
        if (f < 0.06) continue;
        const L = Math.floor(idx / s.plan), cell = idx % s.plan;
        const face = s.faces[cell];
        let pos = null;
        if (s.collapsed) pos = cellCentre(s, idx, [0, 0, 0]);
        else if (L === s.storeys) pos = cellCentre(s, idx, [0, 0, 0]);
        else if (face) pos = this.windowPoint(rec, idx, face, [0, 0, 0]);
        else if (s.roofCollapsed && L === s.storeys - 1) pos = cellCentre(s, idx, [0, 0, 0]);
        if (pos) list.push({ f: f * (face && !s.broken[idx] ? 0.5 : 1), pos });
      }
      for (const p of s.porch) if (p.flame > 0.06) list.push({ f: p.flame, pos: [p.x, s.floor + 1, p.z] });
      list.sort((a, b) => b.f - a.f);
    }
    const t = rec.targets;
    if (!t.length) return [rec.cx, rec.s.floor + 2, rec.cz];
    if (k === 0 || t.length === 1) return t[0].pos;
    for (const c of t) if (Math.hypot(c.pos[0] - t[0].pos[0], c.pos[2] - t[0].pos[2]) > 4) return c.pos;
    return t[Math.min(k, t.length - 1)].pos;
  }

  /** Water on a point (hoses, rain on purpose). Returns the flame knocked down. */
  /** Water on the fire at `at` (fire-grid units); `by` the firefighter spraying, for where the run-off pools. */
  water(at, amount, radius = 3.5, by = null) {
    const [x, y, z] = at;
    let removed = 0;
    for (const rec of this.structures.values()) {
      if (boxGap(rec.box, [x, z, x, z]) > radius + 2) continue;
      removed += waterStructure(rec.s, x, y, z, amount, radius);
    }
    removed += this.ground.water(x, z, amount * 2, radius);
    for (const p of this.points) {
      if (Math.hypot(p.x - x, p.z - z) < radius + p.r) removed += waterPoint(p, amount * 1.5);
    }
    // Steam boils off where water meets flame: white clouds, more the more it knocks down.
    if (removed > 0.0015) {
      const t = this.roam.time;
      for (let k = this.count(Math.min(0.5, removed * 12 + amount * 8)); k > 0; k--) {
        this.burn.spawnSmoke(x + (Math.random() - .5) * 2.4, y + Math.random() * 0.8, z + (Math.random() - .5) * 2.4, 1.1, 6.5, t, 7, 0, 2.6, 0, -1);
      }
    }
    // The run-off pools at the foot of the wall on the hose side, or where the stream lands.
    if (by && Number.isFinite(by.x)) {
      const dx = by.x - x, dz = by.z - z, d = Math.hypot(dx, dz) || 1;
      const g = this.world.heightAt(x, z);
      const off = y - g > 0.6 ? 1.1 : 0, along = (Math.random() - 0.5) * 3;
      this.puddleAt(x + (dx / d) * off - (dz / d) * along, z + (dz / d) * off + (dx / d) * along, amount * 0.6);
    }
    return removed;
  }

  /** A blast: fireball, damage and burns round it, and (through the shared API) to buildings and fixtures. */
  /**
   * A frag grenade went off (combat draws the blast and does the damage). No fuel fireball: its flash lights
   * spilled petrol and a carried gas can, fragments can hole a car's tank, and dry grass close in may catch.
   * Buildings only take a little heat. Returns how many things caught.
   */
  grenadeBlast(point, radius = 10, owner = null) {
    if (!Array.isArray(point) || !point.every(Number.isFinite)) return 0;
    const [x, y, z] = point;
    let lit = 0;
    // Petrol on the ground within the fireball's reach goes up at once.
    const reach = Math.min(4, radius * 0.4);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const cx = x + i * GROUND.cell, cz = z + j * GROUND.cell;
      if (Math.hypot(cx - x, cz - z) > reach) continue;
      const c = this.ground.cell(cx, cz, false);
      if (c && c.gas > 0.03 && c.flame <= 0) { this.ground.ignite(cx, cz, 1, owner ?? c.owner); lit++; }
    }
    // Fragments into fuel tanks: a hole, a leak and sometimes a fire, likelier close in or on a wreck.
    for (const v of this.vehicles()) {
      const d = Math.hypot(v.x - x, v.z - z);
      if (d > radius * 0.6 || dry(v)) continue;
      const c = this.carFire(v);
      if (!c || c.p.flame > 0) continue;
      const k = 1 - d / (radius * 0.6);
      if (Math.random() < 0.6 * k) {
        c.tankHits = (c.tankHits ?? 0) + 1;
        const len = VEHICLES[v.kind]?.length ?? 4.5, fx = Math.sin(v.heading ?? 0), fz = -Math.cos(v.heading ?? 0);
        this.ground.pour(v.x - fx * len * 0.35, v.z - fz * len * 0.35, 0.3 * k, owner);
        c.doused += 0.3 * k;
        this.decalsDirty = true;
      }
      if (Math.random() < (v.wrecked ? 0.55 : 0.3) * k + (c.doused > 0.2 ? 0.15 : 0)) { this.igniteCar(v, 1, owner); lit++; }
    }
    // A gas can carried close to it bursts.
    const kit = this.kit, p = this.roam.player;
    if (kit?.stock?.gas > 0.2 && p && Math.hypot(p.x - x, p.z - z) < Math.min(3.5, radius * 0.35)) {
      const at = [p.x, this.world.heightAt(p.x, p.z), p.z];
      this.pourAt(at, kit.stock.gas * 0.6, 'me');
      kit.stock.gas = 0;
      kit.hudDirty = true;
      this.ground.ignite(p.x, p.z, 1, 'me');
      if (p.mode === 'foot') this.playerFire = Math.max(this.playerFire ?? 0, 2.5);
      lit++;
    }
    // Dry grass close in.
    for (let k = 0; k < 6; k++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * Math.min(3, radius * 0.3);
      const gx = x + Math.cos(a) * r, gz = z + Math.sin(a) * r;
      if (this.grassAt(gx, gz) > 0.25 && Math.random() < 0.35) { this.ground.ignite(gx, gz, 0.6, owner); lit++; }
    }
    // Walls close by: a little heat (and only a wood wall right beside it can start to burn).
    for (const e of this.buildingsNear(x, z, Math.min(radius, 5))) {
      const rec = this.structureFor(e);
      if (!rec || rec.masonry) continue;
      const px = clamp(x, e.box[0], e.box[2]), pz = clamp(z, e.box[1], e.box[3]);
      const d = Math.hypot(px - x, pz - z);
      if (d < 4) heatStructure(rec.s, px, Math.max(rec.s.floor + 0.5, y), pz, 0.25 * (1 - d / 4));
    }
    if (lit) this.audio.play('whoosh', this.listenerDistance(x, z), 0.7);
    return lit;
  }

  blast(point, energy = SPREAD.blastEnergy, radius = SPREAD.blastRadius, owner = null, shared = true) {
    const [x, y, z] = point;
    const t = this.roam.time;
    this.audio.play('explosion', this.listenerDistance(x, z), 1.4);
    const P = this.burn.particles();
    if (P) fuelBlast(P, Math.random, x, y, z, this.world.heightAt(x, z), t, { dust: PAVEMENT_DUST });
    this.flashes.push({ x, y: y + 2, z, t, life: 0.9, size: 22 });
    const world = combatWorld(this.world);
    // People.
    const p = this.roam.player;
    const dp = Math.hypot(p.x - x, p.z - z);
    if (dp < radius && canDamage(world, p) && p.mode !== 'golf') {
      this.roam.damage?.(95 * (1 - dp / radius) ** 1.5, 'explosion', point);
      if (dp < radius * 0.4 && p.mode === 'foot') this.playerFire = 3;
    }
    const host = this.roam.systems?.authority === 'host';
    for (const q of this.roam.systems?.peds?.peds ?? []) {
      if (q.child || q.state === 'gone') continue;
      const d = Math.hypot(q.x - x, q.z - z);
      if (d > radius || !canDamage(world, { x: q.x, z: q.z })) continue;
      if (d < radius * 0.5) this.setPersonAlight(q, owner);
      if (!host) continue;
      const r = pedDamage(this.roam.pedHealth?.get(q.id) ?? PED_HEALTH, 110 * (1 - d / radius) ** 1.5);
      this.roam.pedHealth?.set(q.id, r.health);
      this.roam.systems.peds.hit(q.id, { from: [x, z], force: r.kill ? 1.6 : 0.9 });
    }
    // Things round it catch.
    for (const v of this.vehicles()) {
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < 0.5 || d > radius * 0.7) continue;
      const max = VEHICLES[v.kind]?.health ?? 100;
      v.health = Math.max(0, (v.health ?? max) - max * 0.5 * (1 - d / radius));
      if (v.health <= 0) v.wrecked = true;
      if (Math.random() < 0.7) this.igniteCar(v, 1, owner);
    }
    for (const e of this.buildingsNear(x, z, radius)) {
      const rec = this.structureFor(e);
      if (!rec) continue;
      const px = clamp(x, e.box[0], e.box[2]), pz = clamp(z, e.box[1], e.box[3]);
      const d = Math.hypot(px - x, pz - z);
      heatStructure(rec.s, px, rec.s.floor + 1.5, pz, 0.8 * (1 - d / radius));
      if (d < 3) igniteStructure(rec.s, px, rec.s.floor + 1.2, pz, 1);
    }
    for (const i of this.world.treesNear?.(x, z, radius * 0.6) ?? []) { const tp = this.treePoint(i); tp.heat += 0.5; this.points.add(tp); }
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * radius * 0.5;
      this.ground.heat(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.6);
    }
    this.roam.addThreat?.(x, z, 45, 6, 'explosion');
    if (owner === 'me') this.ownerCheck(owner, x, z, HEAT.events.kill);
    if (shared) this.link.explode([x, y, z], energy, radius * 1.3);
    this.decalsDirty = true;
  }

  // ---------- drawing ----------

  listenerDistance(x, z) {
    const c = this.roam.camera?.position;
    return c ? Math.hypot(c.x - x, c.z - z) : 0;
  }

  /** The outside of a window on a face cell: on the wall plane, mid-storey. */
  windowPoint(rec, idx, face, out) {
    const s = rec.s;
    const w = rec.byCell?.get(idx)?.[0];
    if (w) { out[0] = w.x + w.nx * 0.15; out[1] = w.y; out[2] = w.z + w.nz * 0.15; return out; }
    let bit = 1;
    while (bit <= 8 && !(face & bit)) bit <<= 1;
    if (bit > 8) return null;
    cellCentre(s, idx, out);
    const n = faceNormal(s, bit, this._n);
    const half = bit <= 2 ? s.du / 2 : s.dv / 2;
    out[0] += n[0] * (half + 0.12);
    out[2] += n[1] * (half + 0.12);
    const L = Math.floor(idx / s.plan);
    out[1] = levelBase(s, L) + storeyHeight(s) * 0.5;
    return out;
  }

  render(dt) {
    const r = this.roam, fx = this.fx, t = r.time;
    const w = r.visibleWeather ?? {};
    const night = clamp(w.night ?? 0, 0, 1);
    const wind = [clamp(w.windX ?? 0, -8, 8), clamp(w.windZ ?? 0, -8, 8)];
    fx.frame(t, { wind, night, scene: r.scene, camera: r.camera, height: r.drawnHeight ?? 800, sky: r.view?.textures?.weatherUniforms });
    fx.group.visible = r.player?.mode !== 'interior';
    fx.glows.begin();
    fx.shimmer.begin();
    fx.rooms.begin();
    fx.streams.begin();
    const cam = r.camera.position;
    const fires = this._fires;
    fires.length = 0;
    const scale = this.reduced ? 0.6 : 1;
    let loud = 0;
    for (const rec of this.structures.values()) {
      const s = rec.s;
      if (!s.burning) {
        // Out: smoke lingers, and a ruin smoulders for minutes.
        if (rec.outAt >= 0 && this.time - rec.outAt < (s.collapsed ? AFTER.ruin : AFTER.doused)) {
          this.emitAfter(rec, Math.hypot(cam.x - rec.cx, cam.z - rec.cz), dt * scale, t, night, wind);
        }
        continue;
      }
      const d = Math.hypot(cam.x - rec.cx, cam.z - rec.cz);
      this.emitStructure(rec, d, dt * scale, t, night, wind);
      const vis = this.visualPower(rec);
      if (vis > 0.3) fires.push(this.fireSlot(fires.length, rec.cx, s.floor + 2.5, rec.cz, vis, d, 1));
      loud += Math.min(1.2, vis / 12) / (1 + (d / 30) ** 2);
    }
    for (const c of this.ground.burning()) {
      this.decalsDirty = true;
      const d = Math.abs(cam.x - c.x) + Math.abs(cam.z - c.z);
      if (d > 600) continue;
      const gas = c.gas > 0.02;
      c.y ??= this.world.heightAt(c.x, c.z);
      const rate = (gas ? 9 : 3.5) * c.flame * scale;
      for (let _k = this.count(rate * dt); _k > 0; _k--) this.burn.spawnFlame(c.x + (Math.random() - .5) * 1.4, c.y + 0.05, c.z + (Math.random() - .5) * 1.4,
        gas ? 0.4 : 0.22, gas ? 0.75 : 0.42, t, gas ? 0.75 : 0.6, wind[0] * 0.1, gas ? 1.8 : 1.1, wind[1] * 0.1, gas ? -0.5 : 1);
      for (let _k = this.count((gas ? 0.5 : 0.12) * c.flame * dt * scale); _k > 0; _k--) this.burn.spawnSmoke(c.x, c.y + 1, c.z, gas ? 0.8 : 0.6, gas ? 5 : 3.5, t, gas ? 9 : 7, 0, 1.6, 0, gas ? 2.95 : 0.15); // petrol smokes black, a lawn fire thinly
      if (night > 0.2 && Math.random() < 0.08) fx.glows.add(c.x, c.y + 0.12, c.z, 2.6, 1, 0.42, 0.1, 0.25 * c.flame * night, 1, 0, 0, c.i);
      loud += 0.05 * c.flame / (1 + (d / 20) ** 2);
    }
    for (const p of this.points) {
      if (p.flame <= 0.02) continue;
      const d = Math.hypot(cam.x - p.x, cam.z - p.z);
      if (d > 900) continue;
      this.emitPoint(p, d, dt * scale, t, night, wind);
      fires.push(this.fireSlot(fires.length, p.x, p.y, p.z, pointPower(p), d, 0.8));
      loud += Math.min(0.8, pointPower(p) / 10) / (1 + (d / 25) ** 2);
    }
    // People alight.
    for (const [id, f] of this.people) {
      if (this.time > f.until || f.x == null) continue;
      const q = r.systems?.peds?.peds?.find(o => o.id === id);
      const y = this.world.heightAt(f.x, f.z);
      const down = q?.state === 'down';
      for (let _k = this.count(26 * dt); _k > 0; _k--) this.burn.spawnFlame(f.x + (Math.random() - .5) * (down ? 1.2 : 0.4), y + (down ? 0.15 : 0.4 + Math.random() * 1.2),
        f.z + (Math.random() - .5) * (down ? 1.2 : 0.4), 0.3, 0.5, t, 0.55);
      for (let _k = this.count(1.2 * dt); _k > 0; _k--) this.burn.spawnSmoke(f.x, y + 1.8, f.z, 0.5, 3, t, 6, 0, 1.5, 0, 0.8);
    }
    if (this.playerFire > 0 && r.avatar) {
      const a = r.avatar;
      for (let _k = this.count(30 * dt); _k > 0; _k--) this.burn.spawnFlame(a.x + (Math.random() - .5) * 0.4, (a.y ?? 0) + 0.4 + Math.random() * 1.2, a.z + (Math.random() - .5) * 0.4, 0.3, 0.5, t, 0.5);
    }
    // Flashes from blasts and bottles.
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      const k = 1 - (t - f.t) / f.life;
      if (k <= 0) { this.flashes.splice(i, 1); continue; }
      fx.glows.add(f.x, f.y, f.z, f.size * (1.2 - k * 0.4), 1, 0.7, 0.35, k * 1.2, 0, 0, 0, i);
      fires.push(this.fireSlot(fires.length, f.x, f.y, f.z, 40 * k, 0, 1.5));
    }
    this.kit.render(fx, t, this.burn);
    this.brigade.render(fx, t);
    fx.glows.end();
    fx.shimmer.end();
    fx.rooms.end();
    fx.streams.end();
    if (this.decalsDirty && this.time - this.decalsAt > 0.3) { this.decalsAt = this.time; this.decalsDirty = false; this.writeDecals(); }
    for (const f of fires) f.score = f.power / (1 + (f.d / 60) ** 2);
    fires.sort(byScore);
    fx.setFires(fires, t);
    fx.flush(t);
    fx.balance(dt);
    this.burn.balance(dt);
    const P = this.burn.particles();
    if (P) for (let i = 0; i < 4; i++) { const f = fires[i]; if (f) P.fire(i, f.x, f.y, f.z, f.power); else P.fire(i, 0, 0, 0, 0); }
    const siren = this.brigade.siren(cam.x, cam.z);
    this.audio.update(this.time, { loud, hose: this.brigade.hoseLevel(cam.x, cam.z), siren, reduced: this.reduced });
  }

  get reduced() { return !!this.roam.reducedMotion?.matches; }

  /** How many to spawn this frame for an expected (fractional) number: no closures in the emission loops. */
  count(expected) {
    let n = Math.floor(expected);
    if (Math.random() < expected - n) n++;
    return n;
  }

  /** Fire size for drawing: about 25 when fully involved, whatever the building's size. */
  visualPower(rec) {
    const I = clamp(rec.s.power / rec.pfull, 0, 1.15);
    return I * 25 * clamp(Math.sqrt(rec.pfull / 40), 0.6, 1.8);
  }

  emitStructure(rec, d, dt, t, night, wind) {
    const s = rec.s, fx = this.fx;
    const P = this.visualPower(rec);
    const lod = d < 220 ? 2 : d < 700 ? 1 : 0;
    const c = this._c;
    const sh = storeyHeight(s);
    const flameFar = lod === 0 ? 0.25 : lod === 1 ? 0.6 : 1;
    if (rec.byCell && d < 420 && !s.collapsed) this.emitRooms(rec);
    // Cells.
    if (lod > 0 || P > 6) {
      const n = s.plan * s.levels;
      for (let idx = 0; idx < n; idx++) {
        const f = s.flame[idx];
        if (f < 0.05) continue;
        const L = Math.floor(idx / s.plan), k = idx % s.plan;
        const face = s.faces[k];
        if (s.collapsed) {
          if (L > 0) continue;
          cellCentre(s, idx, c);
          for (let _k = this.count(f * 7 * dt * flameFar); _k > 0; _k--) this.burn.spawnFlame(c[0] + (Math.random() - .5) * s.du, s.floor + 0.1 + Math.random() * 0.6,
            c[2] + (Math.random() - .5) * s.dv, 0.45 + f * 0.5, 0.8 + f * 0.9, t, 0.9, wind[0] * 0.15, 2.2, wind[1] * 0.15, 1);
          continue;
        }
        if (L === s.storeys) {
          // Roof: burning through, flames standing up out of it.
          if (s.burnt[idx] < 0.3 && f < 0.35) {
            for (let _k = this.count(f * 0.8 * dt); _k > 0; _k--) { cellCentre(s, idx, c); this.burn.spawnSmoke(c[0], s.eave + roofRise(s, k), c[2], 0.8, 4, t, 8, 0, 1.2, 0, 0.35); }
            continue;
          }
          cellCentre(s, idx, c);
          const top = s.eave + roofRise(s, k) * 0.85;
          for (let _k = this.count(f * 16 * dt * flameFar); _k > 0; _k--) this.burn.spawnFlame(c[0] + (Math.random() - .5) * s.du, top + Math.random() * 0.4,
            c[2] + (Math.random() - .5) * s.dv, 0.7 + f * 0.6, 1.2 + f * 1.2, t, 0.95, wind[0] * 0.25, 2.6, wind[1] * 0.25, 1);
          continue;
        }
        // Inside: through the open roof above the top storey.
        if (s.roofCollapsed && L === s.storeys - 1) {
          cellCentre(s, idx, c);
          for (let _k = this.count(f * 16 * dt * flameFar); _k > 0; _k--) this.burn.spawnFlame(c[0] + (Math.random() - .5) * s.du, s.eave - 0.4 + Math.random() * 0.5,
            c[2] + (Math.random() - .5) * s.dv, 0.8 + f * 0.7, 1.4 + f * 1.3, t, 1.0, wind[0] * 0.25, 2.8, wind[1] * 0.25, 1);
        }
        if (!face) continue;
        if (rec.byCell) {
          const wins = rec.byCell.get(idx);
          if (wins) for (const w of wins) this.emitWindow(w, f, s.broken[idx], lod, dt, t, night, wind, flameFar);
          continue;
        }
        // Windows: glow behind the glass, then flames rolling out and up the wall once it breaks.
        for (let bit = 1; bit <= 8; bit <<= 1) {
          if (!(face & bit)) continue;
          const n = faceNormal(s, bit, this._n);
          cellCentre(s, idx, c);
          const half = bit <= 2 ? s.du / 2 : s.dv / 2;
          const wx = c[0] + n[0] * (half + 0.1), wz = c[2] + n[1] * (half + 0.1);
          const wy = levelBase(s, L) + sh * 0.5;
          if (!s.broken[idx]) {
            if (lod > 0) fx.glows.add(wx, wy, wz, 0.9, 1, 0.48, 0.12, f * (0.35 + night * 0.9), 0, 0, 0, idx + bit, 0.9, 0.3);
            continue;
          }
          if (lod > 0) fx.glows.add(wx, wy, wz, 1.1, 1, 0.55, 0.16, f * (0.5 + night), 0, 0, 0, idx + bit, 0.9, 0.3);
          for (let _k = this.count(f * 6 * dt * flameFar); _k > 0; _k--) this.burn.spawnFlame(wx + (Math.random() - .5) * 0.9, wy - 0.2 + Math.random() * 0.4,
            wz + (Math.random() - .5) * 0.9, 0.5 + f * 0.45, 0.9 + f * 0.8, t, 0.85, n[0] * 1.4 + wind[0] * 0.2, 2.2, n[1] * 1.4 + wind[1] * 0.2, 1);
          // Black smoke curling from the top of the opening.
          for (let _k = this.count(f * 0.7 * dt); _k > 0; _k--) this.burn.spawnSmoke(wx + n[0] * 0.4, wy + sh * 0.4, wz + n[1] * 0.4, 0.7, 4.5, t, 10, n[0] * 0.6, 2.2, n[1] * 0.6, 0.95);
          break; // one face per cell
        }
      }
    }
    // Porch.
    for (const p of s.porch) {
      if (p.flame < 0.05) continue;
      for (let _k = this.count(p.flame * 7 * dt * flameFar); _k > 0; _k--) this.burn.spawnFlame(p.x + (Math.random() - .5) * 1.4, s.floor + 0.2 + Math.random() * 0.8,
        p.z + (Math.random() - .5) * 1.4, 0.55, 1.1, t, 0.8, wind[0] * 0.2, 2.2, wind[1] * 0.2, 1);
      for (let _k = this.count(p.flame * 0.5 * dt); _k > 0; _k--) this.burn.spawnSmoke(p.x, s.floor + 2.5, p.z, 0.8, 5, t, 9, 0, 1.6, 0, 0.7);
    }
    // The column: thick and black while it is fully involved, rising high enough to see across town.
    const top = s.collapsed ? s.floor + 1.5 : Math.max(s.eave, s.ridge - 0.5);
    const rate = Math.min(5, 0.6 + P * 0.2) * (s.collapsed ? 0.6 + 0.4 * Math.exp(-(s.t - s.collapseAt) / 60) : 1);
    const soot = clamp(0.35 + P / 25, 0, 1) * (s.collapsed ? 0.6 : 1);
    const width = Math.max(s.du * s.nu, s.dv * s.nv) * 0.35;
    for (let _k = this.count(rate * dt); _k > 0; _k--) this.burn.spawnSmoke(rec.cx + (Math.random() - .5) * width, top + 0.5, rec.cz + (Math.random() - .5) * width,
      1.8 + Math.sqrt(P) * 0.8, 10 + Math.sqrt(P) * 5, t, 36 + Math.min(24, P), wind[0] * 0.2, 3 + Math.sqrt(P) * 0.9, wind[1] * 0.2, soot, true);
    // Embers out of the column and heat haze over the roof.
    if (lod > 0) for (let _k = this.count(P * 1.2 * dt); _k > 0; _k--) this.burn.spawnEmber(rec.cx + (Math.random() - .5) * width * 2, top, rec.cz + (Math.random() - .5) * width * 2, t, 5 + Math.sqrt(P), 3, 5);
    if (lod > 1 && P > 4) fx.shimmer.add(rec.cx, top + 3 + P * 0.1, rec.cz, Math.min(9, 3 + width), 1, 1, 1, Math.min(1, P / 20), 0, 0, 0, rec.cx, 1.4, -1);
    // Firelight pooled on the ground and a glow round the flames.
    if (P > 0.5) {
      fx.glows.add(rec.cx, s.floor + 0.15, rec.cz, 7 + Math.sqrt(P) * 4.5, 1, 0.42, 0.12, Math.min(1.1, 0.12 + P * 0.035) * (0.15 + 0.85 * night), 1, 0, 0, 0.3);
      if (lod > 0) fx.glows.add(rec.cx, top + 1, rec.cz, 5 + Math.sqrt(P) * 2.5, 1, 0.5, 0.15, Math.min(0.8, P * 0.025) * (0.25 + night), 0, 0, 0, 0.7, 1, -2);
    }
  }

  /**
   * After the flames: a doused house smokes grey and steams from the roof and openings, fading over a couple of
   * minutes; a ruin smoulders for ten, with wisps from the pile, a fading column at first and, at night, embers
   * glowing in the ash.
   */
  emitAfter(rec, d, dt, t, night, wind) {
    const s = rec.s, fx = this.fx, since = this.time - rec.outAt;
    if (d > 1500) return;
    const b = rec.box, w = b[2] - b[0], dz = b[3] - b[1];
    const area = clamp(w * dz / 120, 0.5, 2.5);
    if (s.collapsed) {
      const k = Math.exp(-since / 200);
      for (let _k = this.count((0.5 + 2.6 * k) * area * dt); _k > 0; _k--) {
        const x = b[0] + Math.random() * w, z = b[1] + Math.random() * dz;
        this.burn.spawnSmoke(x, s.floor + 0.3 + Math.random() * 1.2, z, 0.35 + 0.3 * k, 2.5 + 3 * k, t, 12 + 6 * k,
          wind[0] * 0.05, 0.7 + 0.8 * k, wind[1] * 0.05, since < 120 ? 0.3 : -0.2);
      }
      if (since < 150) {
        const c = Math.exp(-since / 45);
        for (let _k = this.count(1.4 * c * area * dt); _k > 0; _k--) this.burn.spawnSmoke(rec.cx + (Math.random() - .5) * w * 0.5, s.floor + 2,
          rec.cz + (Math.random() - .5) * dz * 0.5, 2, 9 + 4 * c, t, 30, wind[0] * 0.2, 2 + 1.5 * c, wind[1] * 0.2, 0.25, true);
      }
      if (d < 300) {
        for (let _k = this.count(0.8 * k * area * dt); _k > 0; _k--) this.burn.spawnEmber(b[0] + Math.random() * w, s.floor + 0.3, b[1] + Math.random() * dz, t, 1.2, 0.8, 2.5);
        if (night > 0.15) {
          // Hot spots in the ash: a few fixed places per ruin, breathing.
          for (let i = 0; i < 6; i++) {
            const u = frac(rec.id * 0.618 + i * 0.381), v = frac(rec.id * 0.414 + i * 0.732);
            const breathe = 0.6 + 0.4 * Math.sin(t * (0.7 + i * 0.13) + i * 2.1);
            fx.glows.add(b[0] + w * (0.15 + 0.7 * u), s.floor + 0.25, b[1] + dz * (0.15 + 0.7 * v), 1.4 + u, 1, 0.3, 0.06,
              0.55 * Math.min(1, k * 1.6) * night * breathe, 1, 0, 0, i * 0.17);
          }
        }
      }
      return;
    }
    // Doused but standing: grey smoke and steam out of the roof and the broken windows.
    const k = Math.exp(-since / 45);
    const top = Math.max(s.eave, s.ridge - 0.5);
    for (let _k = this.count(2.4 * k * area * dt); _k > 0; _k--) this.burn.spawnSmoke(b[0] + Math.random() * w, top, b[1] + Math.random() * dz,
      0.8, 5 + 3 * k, t, 16, wind[0] * 0.1, 1.4 + k, wind[1] * 0.1, Math.random() < 0.4 ? -1 : -0.25);
    if (since < 100) for (let _k = this.count(1.2 * k * area * dt); _k > 0; _k--) this.burn.spawnSmoke(rec.cx, top + 1, rec.cz,
      1.6, 9 + 5 * k, t, 30, wind[0] * 0.2, 2.2 + k, wind[1] * 0.2, -0.2, true);
    if (rec.byCell && d < 400) {
      const cells = rec.cellList ??= [...rec.byCell];
      for (let c = 0; c < cells.length; c++) {
        const idx = cells[c][0], wins = cells[c][1];
        if (!s.broken[idx]) continue;
        for (const win of wins) {
          for (let _k = this.count(0.25 * k * dt); _k > 0; _k--) this.burn.spawnSmoke(win.x + win.nx * 0.4, win.y + win.h * 0.4, win.z + win.nz * 0.4,
            0.4, 2.6, t, 9, win.nx * 0.4, 1.3, win.nz * 0.4, -0.3);
        }
      }
    }
  }

  /**
   * The rooms behind the windows (fire-fx rooms): smoke banking down from the ceiling through the whole house as
   * the fire grows, upper floors first, and flames and firelight in the rooms that are burning.
   */
  emitRooms(rec) {
    const s = rec.s, I = rec.intensity ?? 0, rooms = this.fx.rooms;
    const cells = rec.cellList ??= [...rec.byCell]; // [idx, windows] pairs, made once (no per-frame entries)
    for (let c = 0; c < cells.length; c++) {
      const idx = cells[c][0], wins = cells[c][1];
      const f = s.flame[idx], broken = s.broken[idx];
      if (broken && s.burnt[idx] > 0.9 && f < 0.05) continue; // burnt out: the dark opening (writeDecals)
      const L = Math.floor(idx / s.plan);
      const smoke = clamp(I * 1.5 + f * 0.8 + (L > 0 ? 0.1 : -0.1) + (s.roofCollapsed ? -0.3 : 0), 0, 1);
      if (smoke < 0.06 && f < 0.04) continue;
      const flame = clamp(f * 1.25, 0, 1);
      for (const w of wins) {
        rooms.add(w.x + w.nx * 0.03, w.y, w.z + w.nz * 0.03, w.w * 0.5, flame, smoke, broken ? 1 : 0, frac(w.x * 0.37 + w.z * 0.11),
          2, w.nx, w.nz, 0, w.h / w.w, 0.04);
      }
    }
  }

  /** One window: an orange glow behind the glass, then once it breaks flames rolling out of the top and up the wall. */
  emitWindow(w, f, broken, lod, dt, t, night, wind, flameFar) {
    const fx = this.fx;
    const ox = w.x + w.nx * 0.1, oz = w.z + w.nz * 0.1;
    const tx = -w.nz, tz = w.nx;
    if (!broken) {
      if (lod > 0 && f > 0.08) fx.glows.add(ox, w.y, oz, w.w * 0.62, 1, 0.5, 0.14, Math.min(1, f * 1.4) * (0.12 + night * 0.7), 2, w.nx, w.nz, w.x, w.h / w.w, 0.06);
      return;
    }
    if (lod > 0) fx.glows.add(ox, w.y, oz, w.w * 0.7, 1, 0.55, 0.16, Math.min(1, f * 1.3) * (0.55 + night), 2, w.nx, w.nz, w.x, w.h / w.w, 0.03);
    const top = w.y + w.h * 0.5;
    for (let _k = this.count(f * (2.5 + w.w * 3.5) * dt * flameFar); _k > 0; _k--) {
      const j = (Math.random() - 0.5) * w.w * 0.8;
      const out = 0.6 + f * 1.4;
      this.burn.spawnFlame(ox + tx * j, w.y - w.h * 0.1 + Math.random() * w.h * 0.55, oz + tz * j,
        0.22 + 0.28 * f * Math.min(1.2, w.w), 0.5 + 0.55 * f, t, 0.75, w.nx * out + wind[0] * 0.15, 2.4, w.nz * out + wind[1] * 0.15, 1);
    }
    for (let _k = this.count(f * (0.5 + w.w * 0.4) * dt); _k > 0; _k--) this.burn.spawnSmoke(ox + w.nx * 0.5 + tx * (Math.random() - 0.5) * w.w, top + 0.3, oz + w.nz * 0.5 + tz * (Math.random() - 0.5) * w.w,
      0.5, 4, t, 10, w.nx * 0.8, 2.4, w.nz * 0.8, 0.95);
  }

  emitPoint(p, d, dt, t, night, wind) {
    const fx = this.fx, f = p.flame;
    if (p.kind === 'car') {
      const c = this.cars.get(p.vid);
      const v = c?.v;
      const hd = v?.heading ?? 0;
      const fwd = c?.front && c.t < 12 ? 0.3 : 0;
      const len = c?.length ?? 4.5;
      for (let _k = this.count(f * 18 * dt); _k > 0; _k--) {
        const a = (Math.random() - 0.5 + fwd) * len * 0.8, b = (Math.random() - .5) * 1.4;
        this.burn.spawnFlame(p.x + Math.sin(hd) * a + Math.cos(hd) * b, (v?.y ?? p.y - 0.9) + 0.5 + Math.random() * 0.8, p.z - Math.cos(hd) * a + Math.sin(hd) * b,
          0.55 + f * 0.45, 1.0 + f * 0.9, t, 0.8, wind[0] * 0.2, 2.4, wind[1] * 0.2, -0.95);
      }
      // Oily black smoke from the fuel, plastics and, once the fire is big, the tyres: its own tall column.
      const tyres = f > 0.5 ? 1 + (f - 0.5) * 2 : 1;
      for (let _k = this.count((0.5 + f * 2.2) * tyres * dt); _k > 0; _k--) this.burn.spawnSmoke(p.x + (Math.random() - .5) * len * 0.5, (v?.y ?? 0) + 2, p.z + (Math.random() - .5) * len * 0.5,
        1 + f * 0.4, 8 + f * 5, t, 22 + f * 10, wind[0] * 0.2, 3.4 + f * 1.6, wind[1] * 0.2, 3, f > 0.4);
      if (night > 0.2) fx.glows.add(p.x, (v?.y ?? 0) + 0.12, p.z, 7, 1, 0.42, 0.12, f * 0.8 * night, 1, 0, 0, 0.2);
      return;
    }
    if (p.kind === 'tree') {
      for (let _k = this.count(f * 12 * dt); _k > 0; _k--) {
        const a = Math.random() * Math.PI * 2, rr = Math.random() * p.r * 0.9;
        this.burn.spawnFlame(p.x + Math.cos(a) * rr, (p.base ?? p.y - 3) + (p.height ?? 6) * (0.35 + Math.random() * 0.55), p.z + Math.sin(a) * rr,
          0.6 + f * 0.6, 1.1 + f * 1.1, t, 0.85, wind[0] * 0.25, 2.4, wind[1] * 0.25, 1);
      }
      for (let _k = this.count((0.4 + f * 1.6) * dt); _k > 0; _k--) this.burn.spawnSmoke(p.x, (p.base ?? 0) + (p.height ?? 6), p.z, 1, 7, t, 16, 0, 2.8, 0, 0.55);
      if (d < 300) for (let _k = this.count(f * 8 * dt); _k > 0; _k--) this.burn.spawnEmber(p.x, (p.base ?? 0) + (p.height ?? 6) * 0.8, p.z, t, 4, 3, 4);
      return;
    }
    // Fence boards.
    for (let _k = this.count(f * 7 * dt); _k > 0; _k--) this.burn.spawnFlame(p.x + (Math.random() - .5) * 2, p.y - 0.8 + Math.random() * 0.9, p.z + (Math.random() - .5) * 2,
      0.35 + f * 0.3, 0.7 + f * 0.5, t, 0.7, wind[0] * 0.2, 2, wind[1] * 0.2, 1);
    for (let _k = this.count((0.3 + f) * dt); _k > 0; _k--) this.burn.spawnSmoke(p.x, p.y + 1, p.z, 0.6, 4, t, 10, 0, 1.8, 0, 0.6);
  }

  /** Scorch, petrol, soot and ash (rewritten when something changes). */
  writeDecals() {
    const D = this.fx.decals, S = this.fx.soot;
    D.begin();
    S.begin();
    for (const c of this.ground.cells.values()) {
      if (c.scorch > 0.08) {
        c.y ??= this.world.heightAt(c.x, c.z);
        // Jittered and overlapping, so a burnt lawn reads as one blackened patch rather than a grid of spots.
        const jx = (frac(c.i * 0.7548 + c.j * 0.5698) - 0.5) * 0.8, jz = (frac(c.i * 0.5698 + c.j * 0.7548) - 0.5) * 0.8;
        D.add(c.x + jx, c.y + 0.07, c.z + jz, 1.5, 0.045, 0.04, 0.035, Math.min(0.85, c.scorch * 1.1), 1, 0, 0, (c.i * 0.618 + c.j * 0.31) % 1);
      }
      if (c.gas > 0.03 && c.flame < 0.05) {
        c.y ??= this.world.heightAt(c.x, c.z);
        D.add(c.x, c.y + 0.08, c.z, 1.15, 0.05, 0.042, 0.03, Math.min(0.88, 0.5 + c.gas * 0.8), 1, 0, 0, (c.i * 0.37 + c.j * 0.71) % 1); // dark, wet petrol
      }
    }
    for (const c of this.cars.values()) {
      if (!c.v.burnt && c.p.burnt < 0.4) continue;
      D.add(c.v.x, (c.v.y ?? this.world.heightAt(c.v.x, c.v.z)) + 0.03, c.v.z, 3.2, 0.04, 0.035, 0.03, 0.85, 1, 0, 0, 0.4);
    }
    // Under burnt and scorched trees: dead brown leaves, then ash and black twigs.
    for (const p of this.trees.values()) {
      const q = p.vegQ ?? 0;
      if (q < 4) continue;
      const k = q / 15, ash = smooth01((k - 0.45) / 0.4);
      D.add(p.x, p.base + 0.05, p.z, Math.max(1.4, p.r * 0.95), 0.17 - 0.12 * ash, 0.11 - 0.07 * ash, 0.05 - 0.015 * ash,
        Math.min(0.75, 0.25 + 0.5 * k), 1, 0, 0, frac(p.index * 0.618));
    }
    // A burnt fence leaves a black line on the ground.
    for (const p of this.points) {
      if (p.kind !== 'fence' || p.burnt < 0.3) continue;
      p.g ??= this.world.heightAt(p.x, p.z);
      D.add(p.x, p.g + 0.06, p.z, 1.5, 0.04, 0.035, 0.03, Math.min(0.8, p.burnt), 1, 0, 0, frac(p.x * 0.37 + p.z * 0.13));
    }
    // Hose water standing on the ground.
    for (const p of this.puddles.values()) {
      if (p.wet < 0.05) continue;
      D.add(p.x, p.y + 0.055, p.z, 1.2 + 1.3 * p.wet, 0.02, 0.026, 0.032, Math.min(0.6, 0.15 + 0.5 * p.wet), 1, 0, 0, p.seed);
    }
    // The yard round a house that burnt hard: grass and paths scorched by radiant heat and falling debris,
    // heaviest against the walls. Fixed spots per house, so the pattern stays put.
    for (const rec of this.structures.values()) {
      const pk = rec.peak ?? 0;
      if (pk < 0.4) continue;
      const b = rec.box, reach = 1.5 + 5 * pk;
      for (let ring = 0; ring < 3; ring++) {
        const out = 0.6 + ring * reach / 3;
        const x0 = b[0] - out, x1 = b[2] + out, z0 = b[1] - out, z1 = b[3] + out;
        const per = 2 * (x1 - x0 + z1 - z0), n = Math.ceil(per / 2.2);
        for (let k = 0; k < n; k++) {
          const u0 = frac(rec.id * 0.0137 + k * 0.618 + ring * 0.29);
          if (u0 < 0.2 + ring * 0.2) continue; // gaps: patchy, thinner further out
          let d = (k + frac(k * 0.73 + ring * 0.41) * 0.8) / n * per;
          let x, z;
          if (d < x1 - x0) { x = x0 + d; z = z0; }
          else if ((d -= x1 - x0) < z1 - z0) { x = x1; z = z0 + d; }
          else if ((d -= z1 - z0) < x1 - x0) { x = x1 - d; z = z1; }
          else { d -= x1 - x0; x = x0; z = z1 - d; }
          const y = this.world.heightAt(x, z);
          const a = (0.8 - ring * 0.22) * Math.min(1, pk * 1.2);
          D.add(x, y + 0.065, z, 1.6 + u0 * 0.8, 0.06, 0.05, 0.04, a, 1, 0, 0, u0);
        }
      }
    }
    for (const rec of this.structures.values()) {
      const s = rec.s;
      if (s.collapsed) {
        // Ash over the footprint: overlapping discs along its long axis, no wider than the building.
        const w = rec.box[2] - rec.box[0], dz = rec.box[3] - rec.box[1];
        const r = Math.min(w, dz) * 0.5 + 0.8, long = Math.max(w, dz);
        const n = Math.max(1, Math.ceil(long / (r * 1.4)));
        for (let k = 0; k < n; k++) {
          const t = n === 1 ? 0.5 : (k + 0.5) / n;
          const x = w >= dz ? rec.box[0] + w * t : rec.cx, z = w >= dz ? rec.cz : rec.box[1] + dz * t;
          D.add(x, s.floor + 0.03, z, r, 0.05, 0.045, 0.04, 0.8, 1, 0, 0, (0.1 + k * 0.37) % 1);
        }
        if (rec.style !== 'shell') continue;
      }
      // A dark, burnt-out opening and soot above every window that burst.
      if (rec.byCell) {
        for (const [idx, wins] of rec.byCell) {
          if (!s.broken[idx]) continue;
          for (const w of wins) {
            S.add(w.x + w.nx * 0.06, w.y, w.z + w.nz * 0.06, w.w * 0.52, 0.02, 0.016, 0.014, 0.95, 3, w.nx, w.nz, 0, w.h / w.w * 1.04, 0.02);
            const size = w.w * 0.62;
            S.add(w.x, w.y + w.h * 0.5 + size * 1.25, w.z, size, 0.03, 0.028, 0.025, 0.85, 2, w.nx, w.nz, (w.x * 0.13) % 1, 1.6, 0.05);
          }
        }
        continue;
      }
      // Soot above every window that burst.
      for (const w of rec.soot) {
        const n = faceNormal(s, w.bit, this._n);
        cellCentre(s, w.idx, this._c);
        const half = w.bit <= 2 ? s.du / 2 : s.dv / 2;
        const sh = storeyHeight(s);
        const size = (w.bit <= 2 ? s.dv : s.du) * 0.42;
        const y0 = levelBase(s, w.L) + sh * 0.72;
        S.add(this._c[0] + n[0] * half, y0 + size * 1.3, this._c[2] + n[1] * half, size, 0.03, 0.028, 0.025, 0.88, 2, n[0], n[1], (w.idx * 0.13) % 1, 1.4, 0.06);
      }
    }
    D.end();
    S.end();
  }

  // ---------- scripted scenes and debugging ----------

  /** Set a building alight by id (debug and scripted captures). */
  burnBuilding(id, { strength = 1.5, at = null, owner = null } = {}) {
    if (!this.index) this.buildIndex();
    let entry = null;
    for (const list of this.index.map.values()) { entry = list.find(e => e.id === id); if (entry) break; }
    if (!entry) return null;
    const rec = this.structureFor(entry);
    if (!rec) return null;
    const p = at ?? (rec.s.porch[0] ? [rec.s.porch[0].x, rec.s.floor + 0.5, rec.s.porch[0].z] : [rec.cx, rec.s.floor + 1, rec.cz]);
    igniteStructure(rec.s, p[0], p[1], p[2], strength);
    if (owner) rec.owner = owner;
    return rec;
  }

  /**
   * Host systems context, called by roam.js beside the EMS hook: fire engines are obstacles for traffic and
   * pedestrians, and those on their way with lights and siren go in ctx.sirens so traffic pulls over.
   */
  context(ctx) {
    this.brigade?.context?.(ctx);
  }

  /** Run the fire (and the fire department: dispatch, driving, hoses) forward without drawing. Debug and captures. */
  advance(seconds, step = 0.1) {
    const env = this.env();
    for (let t = 0; t < seconds; t += step) {
      this.time += step;
      this.simulate(step, env);
      this.interact(step, env);
      this.brigade.step(step);
    }
  }

  stats() {
    let cells = 0;
    for (const c of this.ground.burning()) if (c) cells++;
    return {
      structures: [...this.structures.values()].map(r => ({ id: r.id, power: +r.s.power.toFixed(1), burning: r.s.burning, charred: +r.s.charred.toFixed(2),
        roof: r.s.roofCollapsed, collapsed: r.s.collapsed, windows: r.s.broken.reduce((a, b) => a + b, 0) })),
      ground: cells, points: [...this.points].filter(p => p.flame > 0).length, cars: [...this.cars.values()].filter(c => c.p.flame > 0).length,
      engines: this.brigade.engines.map(e => ({ state: e.state, x: +e.x.toFixed(1), z: +e.z.toFixed(1), crew: e.crew.map(f => f.state) })),
      people: this.people.size, shared: this.link.shared,
      particles: { live: this.burn.particles()?.live ?? 0,
        keep: Object.fromEntries(Object.entries(this.burn.keep).map(([k, v]) => [k, +v.toFixed(2)])) },
    };
  }

  dispose() {
    for (const off of this.off) off?.();
    this.kit.dispose();
    this.brigade.dispose();
    this.indoor.dispose();
    this.ruins.dispose();
    this.fx.dispose();
    this.audio.dispose();
  }
}
