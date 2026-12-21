// Residents out in their front yards: a neighbour in a lawn chair on a summer evening, someone weeding the
// bed along the front of the house, a man mowing in stripes, a woman standing out by the drive on the phone.
// Who is out is decided by a hash of the house and the two-hour slot, so every player in the room sees
// the same people and they are still there when you come back down the street. They wave as you walk by,
// turn to watch you, and go inside at gunfire, a drawn gun or a car on the lawn. Drawn through the shared
// People batch (no new draw calls for people); lawn chairs and mowers are two small instanced meshes.
import * as THREE from 'three';
import { SURFACE } from './config.js';
import { Mesher } from './vehicles-view.js';
import { shadeOutdoorInstances } from './canopy-shadows.js';
import { LOOK_SIZES } from './peds.js';
import { resolveStyle } from './houses.js';

export const YARD_REACH = 60; // m: houses this close to the player can have someone out front
export const YARD_LIMIT = 8; // people drawn at once
const SLOT = 80; // s of game time (two game hours) per decision
const ID_BASE = 1_600_000_000; // People ids for residents, clear of the crowd's
const LAWN = new Set([SURFACE.ROUGH, SURFACE.FAIRWAY, SURFACE.FRINGE]);
const TAU = Math.PI * 2;
const hyp = (x, z) => Math.sqrt(x * x + z * z); // Math.hypot is slow in hot loops
const smooth = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Integer hash of a house id and a slot: the same answer on every client. */
export function yardHash(id, slot, salt = 0) {
  let n = (Math.imul((id | 0) ^ 0x5bd1e995, 0x2c1b3c6d) + Math.imul(slot | 0, 0x297a2d39) + salt) | 0;
  n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return (n ^ (n >>> 16)) >>> 0;
}

/** Part of the day for yard life, from the visible weather (so a manual "After dark" sky gets night yards). */
export function yardHour(w) {
  const night = Number.isFinite(w?.night) ? w.night : 0;
  if (night > 0.62) return 'night';
  if ((w?.twilight ?? 0) > 0.3 || night > 0.3) return w?.morning ? 'morning' : 'evening';
  return w?.morning ? 'morning' : 'midday';
}

// Chance someone is out at a house, and what they are doing, by part of the day.
const ODDS = {
  morning: [0.07, [['garden', 0.45], ['mow', 0.25], ['stand', 0.3]]],
  midday: [0.07, [['mow', 0.4], ['garden', 0.25], ['stand', 0.2], ['chair', 0.15]]],
  evening: [0.11, [['chair', 0.55], ['stand', 0.3], ['garden', 0.15]]],
  night: [0.035, [['chair', 0.6], ['stand', 0.4]]],
};

/**
 * What the resident of `houseId` is doing in this slot, or null. Mowing and gardening wait for a dry lawn
 * in summer; nobody sits out in the rain.
 */
export function yardPlan(houseId, slot, w) {
  const hour = yardHour(w);
  const [odds, acts] = ODDS[hour];
  const rain = w?.rain ?? 0, wet = w?.wetness ?? 0, snow = w?.snow ?? 0;
  if (rain > 0.25 || snow > 0.3) return null;
  const h = yardHash(houseId, slot);
  if ((h % 10000) / 10000 >= odds * (1 - 0.6 * smooth(wet, 0.2, 0.7))) return null;
  let pick = ((h >>> 14) % 1000) / 1000;
  for (const [act, p] of acts) {
    if ((pick -= p) > 0) continue;
    if ((act === 'mow' || act === 'garden') && (wet > 0.35 || snow > 0.05)) return { act: 'stand', hash: h };
    return { act, hash: h };
  }
  return { act: acts[0][0], hash: h };
}

/** A lawn-mowing pass at time t: stripes across the front lawn, turning at each end. */
export function mowerAt(spot, t, out = {}) {
  const { width, rows, x, z, out: o, near } = spot;
  const speed = 1.05, cycle = width * rows;
  const s = ((t * speed) % (2 * cycle) + 2 * cycle) % (2 * cycle);
  // Out across the lawn row by row, then back again.
  const back = s >= cycle;
  const r0 = Math.floor((back ? s - cycle : s) / width);
  const row = back ? rows - 1 - r0 : r0;
  const along = (back ? s - cycle : s) - r0 * width;
  const dir = row % 2 ? -1 : 1;
  const lat = (dir > 0 ? along : width - along) - width / 2;
  const depth = near + row * 0.55;
  const ox = Math.sin(o), oz = -Math.cos(o), lx = Math.cos(o), lz = Math.sin(o);
  out.x = x + ox * depth + lx * lat;
  out.z = z + oz * depth + lz * lat;
  out.heading = o + (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
  out.turning = Math.min(along, width - along) < 0.6 ? 1 : 0;
  return out;
}

function lawn(world, x, z) {
  return LAWN.has(world?.surfaceAt?.(x, z));
}

/**
 * Where an activity happens in front of a door: { x, z, heading, ... } on open lawn, or null when the yard
 * is too small, paved or crowded with other buildings. `door` is roam's exterior access [x, z, outward].
 */
export function yardSpot(world, door, plan, porchDepth = 0) {
  const [dx, dz, o] = door;
  const ox = Math.sin(o), oz = -Math.cos(o), lx = Math.cos(o), lz = Math.sin(o);
  const at = (out, lat) => [dx + ox * out + lx * lat, dz + oz * out + lz * lat];
  const side = plan.hash & 1 ? 1 : -1;
  const ok = (...pts) => pts.every(([x, z]) => lawn(world, x, z));
  if (plan.act === 'mow') {
    const width = 7 + (plan.hash >>> 3) % 5, rows = 6, near = 3.6;
    const corners = [at(near, -width / 2), at(near, width / 2), at(near + rows * 0.55, -width / 2), at(near + rows * 0.55, width / 2), at(near + 1.6, 0)];
    if (!ok(...corners)) return null;
    return { act: 'mow', x: dx, z: dz, out: o, width, rows, near };
  }
  if (plan.act === 'garden') {
    // Weeding the bed by the foundation, beside the steps.
    const lat = side * (3.4 + ((plan.hash >>> 5) % 3) * 0.6);
    // In front of a full-width porch deck rather than under it.
    const out = porchDepth > 1.5 ? porchDepth + 0.6 : 1.4;
    const [x, z] = at(out, lat);
    if (!ok([x, z], at(out + 1, lat)) || world?.surfaceAt?.(...at(0.6, lat)) === SURFACE.ROAD) return null;
    return { act: 'garden', x, z, heading: o + Math.PI + (side * 0.3) };
  }
  if (plan.act === 'chair') {
    const lat = side * (2.2 + ((plan.hash >>> 6) % 4) * 0.5), out = 4.2 + ((plan.hash >>> 9) % 3) * 0.6;
    const [x, z] = at(out, lat);
    if (!ok([x, z], at(out + 2, lat), at(out, lat + side * 1.2))) return null;
    // A couple some evenings: a second chair beside the first.
    const pair = (plan.hash >>> 11) % 3 === 0;
    const [x2, z2] = at(out + 0.25, lat + side * 1.1);
    return { act: 'chair', x, z, heading: o + side * 0.25, pair: pair && ok([x2, z2]) ? { x: x2, z: z2, heading: o - side * 0.1 } : null };
  }
  const lat = side * (1.5 + ((plan.hash >>> 7) % 4)), out = 5 + ((plan.hash >>> 10) % 4);
  const [x, z] = at(out, lat);
  if (!ok([x, z])) return null;
  return { act: 'stand', x, z, heading: o, phone: (plan.hash >>> 12) % 3 === 0 };
}

const PORCH_DEPTH = { full: 2.2, portico: 2.0, stoop: 1.3, recessed: 1.3 };
function porchDepth(b) {
  try { return b?.poly ? PORCH_DEPTH[(resolveStyle(b)).porch] ?? 0 : 0; } catch { return 0; }
}

function residentLook(hash) {
  return LOOK_SIZES.map((n, i) => (hash >>> (i * 5 + 3)) % n);
}

function chairGeometry() {
  const m = new Mesher(), frame = [0.82, 0.83, 0.85], web = [0.95, 0.95, 0.95];
  // Folding lawn chair: aluminium tubes and webbing, seat 40 cm up, facing -Z.
  m.box(0.5, 0.03, 0.44, 0, 0.4, 0, web);
  m.box(0.5, 0.5, 0.03, 0, 0.66, 0.24, web, -0.22);
  for (const sx of [-0.25, 0.25]) {
    m.beam([sx, 0, -0.24], [sx, 0.4, 0.18], 0.012, 0.012, frame, 5);
    m.beam([sx, 0, 0.22], [sx, 0.4, -0.2], 0.012, 0.012, frame, 5);
    m.beam([sx, 0.58, -0.2], [sx, 0.58, 0.2], 0.018, 0.018, frame, 5);
    m.beam([sx, 0.4, 0.18], [sx, 0.9, 0.3], 0.012, 0.012, frame, 5);
  }
  return m.build();
}

function mowerGeometry() {
  const m = new Mesher(), deck = [1, 1, 1], black = [0.05, 0.05, 0.05], steel = [0.55, 0.56, 0.58];
  // Push mower, deck centred on the origin, handle back toward +Z (the operator), engine on top.
  m.box(0.52, 0.16, 0.56, 0, 0.17, 0, deck);
  m.box(0.22, 0.2, 0.22, 0, 0.34, -0.02, [0.18, 0.18, 0.2]);
  for (const [x, z] of [[-0.27, -0.22], [0.27, -0.22], [-0.27, 0.22], [0.27, 0.22]]) m.box(0.05, 0.17, 0.17, x, 0.085, z, black);
  for (const sx of [-0.2, 0.2]) m.beam([sx, 0.24, 0.26], [sx * 1.1, 0.95, 0.85], 0.012, 0.012, steel, 5);
  m.beam([-0.22, 0.95, 0.85], [0.22, 0.95, 0.85], 0.014, 0.014, black, 5);
  m.box(0.3, 0.32, 0.3, 0, 0.33, 0.45, [0.25, 0.3, 0.18]);
  return m.build();
}

const MOWER_COLOURS = [[0.62, 0.08, 0.06], [0.1, 0.38, 0.14], [0.85, 0.65, 0.08], [0.15, 0.17, 0.2]];
const CHAIR_COLOURS = [[0.22, 0.52, 0.3], [0.2, 0.33, 0.6], [0.75, 0.25, 0.18], [0.9, 0.86, 0.75]];

export class YardLife {
  /**
   * @param {THREE.Scene} scene
   * @param {object} world
   * @param {Array<{b: object, x: number, z: number, heading: number, exit?: number[]}>} doors roam.doors
   */
  constructor(scene, world, doors, { shadows = null, weather = null } = {}) {
    this.world = world;
    this.cells = new Map();
    for (const d of doors ?? []) {
      if (d?.b?.kind !== 'house' || !Number.isFinite(d.x)) continue;
      const out = d.exit ? d.exit[2] : d.heading + Math.PI;
      const k = this.#key(d.x, d.z);
      if (!this.cells.has(k)) this.cells.set(k, []);
      this.cells.get(k).push({ id: Number.isFinite(+d.b.id) ? +d.b.id : yardHash(String(d.b.id).length, 7), door: [d.x, d.z, out], b: d.b });
    }
    this.residents = new Map(); // house id -> resident
    this.inside = new Map(); // house id -> slot they went in
    this.next = 0;
    this.time = 0;
    this.sources = [];
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    shadeOutdoorInstances(material, shadows, weather);
    const make = (geometry, name, cap) => {
      const mesh = new THREE.InstancedMesh(geometry, material, cap);
      mesh.name = name;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.count = 0;
      mesh.visible = false;
      scene?.add(mesh);
      return mesh;
    };
    this.chairs = make(chairGeometry(), 'yard-chairs', YARD_LIMIT * 2);
    this.mowers = make(mowerGeometry(), 'yard-mowers', 3);
    this._m = new THREE.Matrix4();
    this._p = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._s = new THREE.Vector3(1, 1, 1);
  }

  #key(x, z) { return (Math.floor(x / 40) + 32768) * 65536 + (Math.floor(z / 40) + 32768); }

  /** Houses with a door within `reach` of (x, z), nearest first. */
  housesNear(x, z, reach = YARD_REACH) {
    const out = [];
    const i0 = Math.floor((x - reach) / 40), i1 = Math.floor((x + reach) / 40), j0 = Math.floor((z - reach) / 40), j1 = Math.floor((z + reach) / 40);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      for (const h of this.cells.get((i + 32768) * 65536 + (j + 32768)) ?? []) {
        const d = hyp(h.door[0] - x, h.door[1] - z);
        if (d < reach) out.push({ h, d });
      }
    }
    out.sort((a, b) => a.d - b.d);
    return out.map((o) => o.h);
  }

  /**
   * @param {number} dt
   * @param {{focus: {x, z}, player?: {x, z, mode, armed}, weather: object, alarm?: boolean, vehicles?: Array<{x, z, speed}>}} frame
   */
  update(dt, { focus, player = null, weather, alarm = false, vehicles = [] }) {
    if (!focus) return;
    dt = Math.min(Math.max(dt, 0), 0.25);
    this.time += dt;
    const slot = Math.floor((weather?.time ?? 0) / SLOT);
    if (this.time >= this.next) {
      // Re-plan the street twice a second: who is out within reach of the player.
      this.next = this.time + 0.5;
      const keep = new Set();
      for (const h of this.housesNear(focus.x, focus.z)) {
        if (keep.size >= YARD_LIMIT) break;
        if (this.inside.get(h.id) === slot) continue;
        let r = this.residents.get(h.id);
        if (r && r.slot !== slot && r.state !== 'leaving') r = null;
        if (!r) {
          const plan = yardPlan(h.id, slot, weather);
          const spot = plan && yardSpot(this.world, h.door, plan, plan.act === 'garden' ? porchDepth(h.b) : 0);
          if (!spot) continue;
          r = { id: ID_BASE + (h.id % 100_000_000), house: h.id, slot, door: h.door, spot, plan, state: 'out', greet: 0, greeted: -99, look: residentLook(plan.hash),
            x: spot.x, z: spot.z, heading: spot.heading ?? h.door[2], t0: (plan.hash % 997) * 0.37, colour: plan.hash };
          if (spot.pair) r.partner = { id: r.id + 50_000_000, look: residentLook(plan.hash >>> 3) };
          this.residents.set(h.id, r);
        }
        keep.add(h.id);
      }
      for (const [id, r] of this.residents) if (!keep.has(id) && r.state !== 'leaving') this.residents.delete(id);
      if (this.inside.size > 256) for (const [id, s] of this.inside) if (s !== slot) this.inside.delete(id);
    }
    // Threats send everyone in.
    const p = player;
    for (const r of this.residents.values()) {
      if (r.state === 'leaving') continue;
      const dp = p ? hyp(p.x - r.x, p.z - r.z) : Infinity;
      let scared = alarm && hyp(focus.x - r.x, focus.z - r.z) < 90;
      if (p?.armed && dp < 25) scared = true;
      for (const v of vehicles) if (!scared && Math.abs(v.speed) > 3 && hyp(v.x - r.x, v.z - r.z) < 7 && lawn(this.world, v.x, v.z)) scared = true;
      if (scared) {
        r.state = 'leaving';
        r.anim = 'run';
        this.inside.set(r.house, slot);
        continue;
      }
      // A wave for a neighbour walking past; standing residents turn to watch.
      if (p?.mode === 'foot' && dp < 10 && this.time - r.greeted > 30) r.greeted = this.time;
      const since = this.time - r.greeted;
      r.greet = since < 2.6 ? Math.sin(Math.PI * since / 2.6) : 0;
      if (r.plan.act === 'stand' && dp < 14) {
        const want = Math.atan2(p.x - r.x, -(p.z - r.z));
        r.heading += Math.atan2(Math.sin(want - r.heading), Math.cos(want - r.heading)) * Math.min(1, dt * 3);
      }
    }
    for (const [id, r] of this.residents) {
      if (r.state !== 'leaving') continue;
      const [tx, tz] = r.door;
      const d = hyp(tx - r.x, tz - r.z);
      if (d < 0.6) { this.residents.delete(id); continue; }
      const step = Math.min(d, 4.2 * dt);
      r.heading = Math.atan2(tx - r.x, -(tz - r.z));
      r.x += (tx - r.x) / d * step;
      r.z += (tz - r.z) / d * step;
    }
  }

  /** Add the residents to the People batch and place the chairs and mowers; returns the mower sound sources. */
  draw(people, time, focus) {
    const { world, _m: m } = this;
    let chairs = 0, mowers = 0;
    const sources = this.sources;
    sources.length = 0;
    const colour = (mesh, n, palette, hash) => {
      const c = palette[hash % palette.length];
      mesh.instanceColor.array.set(c, n * 3);
    };
    const { _p: pos, _q: q, _e: e, _s: one } = this;
    const place = (mesh, n, x, z, heading) => {
      e.set(0, -heading, 0);
      m.compose(pos.set(x, world.heightAt(x, z), z), q.setFromEuler(e), one);
      mesh.setMatrixAt(n, m);
    };
    for (const r of this.residents.values()) {
      const far = focus ? hyp(r.x - focus.x, r.z - focus.z) > 40 : false;
      const t = time + r.t0;
      let anim = 'idle', x = r.x, z = r.z, heading = r.heading, y = null;
      const act = r.plan.act;
      if (act === 'chair' && chairs + 2 <= YARD_LIMIT * 2) {
        place(this.chairs, chairs, r.spot.x, r.spot.z, r.spot.heading);
        colour(this.chairs, chairs++, CHAIR_COLOURS, r.colour >>> 4);
        if (r.spot.pair) {
          place(this.chairs, chairs, r.spot.pair.x, r.spot.pair.z, r.spot.pair.heading);
          colour(this.chairs, chairs++, CHAIR_COLOURS, r.colour >>> 6);
        }
      }
      if (act === 'mow' && mowers < 3) {
        // Left where it was when the mower went in.
        const at = r.state === 'leaving' && r.mow ? r.mow : mowerAt(r.spot, t, r.mow ??= {});
        place(this.mowers, mowers, at.x, at.z, at.heading);
        colour(this.mowers, mowers++, MOWER_COLOURS, r.colour >>> 8);
        if (r.state !== 'leaving') {
          sources.push({ id: r.house, kind: 'mower', x: at.x, z: at.z, load: at.turning ? 0.8 : 1 });
          // The operator walks behind the handle.
          x = at.x - Math.sin(at.heading) * 0.95;
          z = at.z + Math.cos(at.heading) * 0.95;
          heading = at.heading;
          r.x = x; r.z = z;
          anim = 'push-bike';
        }
      }
      if (r.state === 'leaving') anim = 'run';
      else if (act === 'chair') { anim = 'passenger'; y = world.heightAt(x, z) + 0.36; }
      else if (act === 'garden') anim = 'repair-bike';
      else if (act === 'stand') anim = r.spot.phone ? 'phone-call' : 'idle';
      people.add({ id: r.id, civilian: true, x, y: y ?? world.heightAt(x, z), z, heading, anim, t, look: r.look, greeting: r.greet, staticPose: far });
      if (r.partner && r.state !== 'leaving' && act === 'chair') {
        const s = r.spot.pair;
        people.add({ id: r.partner.id, civilian: true, x: s.x, y: world.heightAt(s.x, s.z) + 0.36, z: s.z, heading: s.heading, anim: 'passenger', t: t + 3.1, look: r.partner.look, greeting: r.greet, staticPose: far });
      }
    }
    for (const [mesh, n] of [[this.chairs, chairs], [this.mowers, mowers]]) {
      mesh.count = n;
      mesh.visible = n > 0;
      if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
    }
    return sources;
  }

  stats() {
    const acts = {};
    for (const r of this.residents.values()) acts[r.state === 'leaving' ? 'leaving' : r.plan.act] = (acts[r.state === 'leaving' ? 'leaving' : r.plan.act] || 0) + 1;
    return acts;
  }

  dispose() {
    for (const mesh of [this.chairs, this.mowers]) { mesh.removeFromParent(); mesh.geometry.dispose(); }
    this.chairs.material.dispose();
  }
}
