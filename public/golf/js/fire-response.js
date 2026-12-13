// The fire department: once a fire has been burning a little while someone calls it in, and an engine comes
// down the streets with lights and siren from a few hundred metres out (the police road graph, wanted.js). It
// parks on the nearest road, the crew runs hose lines and sprays the hottest part of the fire; water knocks
// the flames and heat down (fire-grid.js) and raises steam. When the fire is out they pack up and drive off.
// Firefighters wear tan turnout coats with reflective bands, helmets and SCBA air packs; hose lines lie on the
// ground from the pump panel; the streams are solid arcs that break up into spray and mist.
import * as THREE from 'three';
import { Builder } from './fire-ruins.js';
import { inSight } from './despawn-sight.js';

export const BRIGADE = Object.freeze({
  callAfter: 14,     // s of a building burning before an engine is sent
  carCallAfter: 30,  // s of a car fire
  maxEngines: 3,
  speed: 15,         // m/s on the way
  spawnMin: 220, spawnMax: 420,
  hoseReach: 24,     // m from the nozzle to the target
  stand: 9,          // m from the burning wall
  flow: 0.42,        // water per second at the target (fire-grid units)
  crew: 2,
});

/** Engine footprint (m) for traffic and pedestrians: engineGeometry runs from z -5.25 to 5.1. */
export const ENGINE_SIZE = Object.freeze({ length: 10.4, width: 2.5 });

const RED = new THREE.Color(0xa8161a);
const DARK_RED = new THREE.Color(0x7e1114);
const WHITE = new THREE.Color(0xe9e6df);
const CHROME = new THREE.Color(0xb9bcc0);
const GLASS = new THREE.Color(0x1b2633);
const BLACK = new THREE.Color(0x1a1a1a);
const GREY = new THREE.Color(0x5a5d61);

/** An engine body in its own frame (front toward -Z, ground at y = 0). */
export function engineGeometry() {
  const B = new Builder();
  // Cab and its glass.
  B.box(0, 1.75, -4.1, 2.5, 2.3, 2.2, RED);
  B.box(0, 2.15, -5.22, 2.3, 0.9, 0.05, GLASS);
  B.box(1.26, 2.15, -4.4, 0.04, 0.75, 1.2, GLASS);
  B.box(-1.26, 2.15, -4.4, 0.04, 0.75, 1.2, GLASS);
  B.box(0, 0.7, -5.25, 2.5, 0.35, 0.12, CHROME);       // bumper
  B.box(0, 1.15, -5.21, 1.4, 0.4, 0.04, GREY);         // grille
  // Body with roll-up compartment doors and a white stripe.
  B.box(0, 1.6, 1.3, 2.5, 2.0, 7.6, RED);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) B.box(side * 1.255, 1.75, -1.4 + k * 2.4, 0.03, 1.3, 2.1, DARK_RED);
    B.box(side * 1.262, 1.05, 0.6, 0.03, 0.16, 9.6, WHITE);
  }
  // Pump panel and hose bed.
  B.box(1.27, 1.5, -2.65, 0.06, 1.2, 0.7, CHROME);
  B.box(-1.27, 1.5, -2.65, 0.06, 1.2, 0.7, CHROME);
  B.box(0, 2.66, 2.4, 2.1, 0.12, 4.6, GREY);
  // Ladder on the rack.
  for (const x of [-0.42, 0.42]) B.box(x, 2.95, 0.9, 0.06, 0.1, 8.2, CHROME);
  for (let z = -3.0; z <= 4.9; z += 0.55) B.box(0, 2.95, z, 0.84, 0.04, 0.04, CHROME);
  B.box(0, 2.78, -2.9, 0.1, 0.32, 0.1, GREY);
  B.box(0, 2.78, 4.6, 0.1, 0.32, 0.1, GREY);
  // Chassis and rear step.
  B.box(0, 0.55, 0.4, 2.2, 0.3, 10.2, BLACK);
  B.box(0, 0.5, 5.25, 2.5, 0.12, 0.5, CHROME);
  // Wheels (boxy but dark enough to read as tyres from street distance).
  for (const z of [-3.9, 2.4, 3.75]) for (const side of [-1, 1]) {
    B.box(side * 1.1, 0.52, z, 0.38, 1.04, 1.04, BLACK);
    B.box(side * 1.1, 0.52, z, 0.4, 0.6, 0.6, GREY);
  }
  return B.geometry();
}

const ALONG = (pts, cum, s, out) => {
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  const a = pts[i - 1], b = pts[i];
  const t = Math.max(0, Math.min(1, (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1])));
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
  return out;
};

function cumulative(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return cum;
}

/** A path shifted to the right-hand lane. */
function keepRight(pts, offset = 2.2) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    // Right of travel for forward (dx, dz) is (-dz, dx) in this world (x east, z south).
    return [p[0] - (dz / l) * offset, p[1] + (dx / l) * offset];
  });
}

const HOSE_POINTS = 16, HOSE_SIDES = 4;

/** Merge simple geometries with a flat colour each into one vertex-coloured, non-indexed geometry. */
function mergeColoured(parts) {
  const pos = [], nrm = [], col = [];
  for (const { geo, color, matrix } of parts) {
    const g = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(matrix);
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 0; i < P.length; i += 3) {
      pos.push(P[i], P[i + 1], P[i + 2]);
      nrm.push(N[i], N[i + 1], N[i + 2]);
      col.push(color.r, color.g, color.b);
    }
    g.dispose();
    if (g !== geo) geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

/**
 * A firefighter's kit over the drawn figure (feet at the origin, facing -Z): helmet with brim and front shield,
 * SCBA cylinder on a back frame with shoulder straps, and the reflective bands of the turnout coat.
 */
export function gearGeometry() {
  const M = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(sx, sy, sz));
  const helmet = new THREE.Color(0x141414), shield = new THREE.Color(0xd7a92e), steel = new THREE.Color(0xb9bdc0);
  const strap = new THREE.Color(0x202020), band = new THREE.Color(0xd9e35c), silver = new THREE.Color(0xdfe3e6);
  return mergeColoured([
    { geo: new THREE.SphereGeometry(0.15, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), color: helmet, matrix: M(0, 1.655, 0.01, 1.04, 0.95, 1.14) },
    { geo: new THREE.CylinderGeometry(0.19, 0.2, 0.022, 16), color: helmet, matrix: M(0, 1.655, 0.05, 1, 1, 1.3) },
    { geo: new THREE.BoxGeometry(0.08, 0.075, 0.012), color: shield, matrix: M(0, 1.72, -0.155, 1, 1, 1, -0.35) },
    { geo: new THREE.CylinderGeometry(0.085, 0.085, 0.56, 10), color: steel, matrix: M(0, 1.17, 0.215) },
    { geo: new THREE.CylinderGeometry(0.03, 0.03, 0.07, 6), color: strap, matrix: M(0, 1.47, 0.215) },
    { geo: new THREE.BoxGeometry(0.27, 0.56, 0.03), color: strap, matrix: M(0, 1.17, 0.145) },
    { geo: new THREE.BoxGeometry(0.05, 0.03, 0.32), color: strap, matrix: M(-0.1, 1.405, 0.0) },
    { geo: new THREE.BoxGeometry(0.05, 0.03, 0.32), color: strap, matrix: M(0.1, 1.405, 0.0) },
    { geo: new THREE.CylinderGeometry(0.21, 0.21, 0.05, 18, 1, true), color: band, matrix: M(0, 0.98, 0, 1, 1, 0.74) },
    { geo: new THREE.CylinderGeometry(0.212, 0.212, 0.018, 18, 1, true), color: silver, matrix: M(0, 0.98, 0, 1, 1, 0.745) },
    { geo: new THREE.CylinderGeometry(0.22, 0.22, 0.05, 18, 1, true), color: band, matrix: M(0, 1.29, 0, 1, 1, 0.72) },
  ]);
}

/** A hose line as a thin tube: HOSE_POINTS rings of HOSE_SIDES vertices, rewritten as the crew moves. */
function hoseGeometry() {
  const g = new THREE.BufferGeometry();
  const n = HOSE_POINTS * HOSE_SIDES;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const index = [];
  for (let i = 0; i < HOSE_POINTS - 1; i++) for (let j = 0; j < HOSE_SIDES; j++) {
    const a = i * HOSE_SIDES + j, b = i * HOSE_SIDES + (j + 1) % HOSE_SIDES;
    index.push(a, a + HOSE_SIDES, b, b, a + HOSE_SIDES, b + HOSE_SIDES);
  }
  g.setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return g;
}

/** Write a tube of radius rad along points (x, y, z triples) into a hoseGeometry. */
function tube(g, pts, rad) {
  const P = g.attributes.position.array, N = g.attributes.normal.array;
  const n = pts.length / 3;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3;
    let tx = pts[b] - pts[a], ty = pts[b + 1] - pts[a + 1], tz = pts[b + 2] - pts[a + 2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    // Side: horizontal, across the hose; up: perpendicular to both.
    let sx = -tz, sz = tx;
    const sl = Math.hypot(sx, sz) || 1;
    sx /= sl; sz /= sl;
    const ux = -ty * sz, uy = tz * sx - tx * sz, uz = ty * sx;
    for (let j = 0; j < HOSE_SIDES; j++) {
      const ang = (j / HOSE_SIDES) * Math.PI * 2 + Math.PI / 4;
      const c = Math.cos(ang), s = Math.sin(ang);
      const nx = sx * c + ux * s, ny = uy * s, nz = sz * c + uz * s;
      const k = (i * HOSE_SIDES + j) * 3;
      P[k] = pts[i * 3] + nx * rad; P[k + 1] = pts[i * 3 + 1] + ny * rad + rad * 0.6; P[k + 2] = pts[i * 3 + 2] + nz * rad;
      N[k] = nx; N[k + 1] = ny; N[k + 2] = nz;
    }
  }
  g.attributes.position.needsUpdate = true;
  g.attributes.normal.needsUpdate = true;
}

export class FireBrigade {
  constructor(sys) {
    this.sys = sys;
    this.roam = sys.roam;
    this.engines = [];
    this.nextId = 1;
    this.called = new Map(); // incident key -> engine count sent
    this.clock = 0;
    this.group = new THREE.Group();
    this.group.name = 'fire engines';
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.geometry = engineGeometry();
    this.lightMats = [new THREE.MeshBasicMaterial({ color: 0xff2020 }), new THREE.MeshBasicMaterial({ color: 0xffffff })];
    this.lightGeo = new THREE.BoxGeometry(0.5, 0.16, 0.26);
    this.hoseMat = new THREE.MeshLambertMaterial({ color: 0xc9b25a, side: THREE.DoubleSide });
    // Helmets, air packs and coat bands for up to a dozen firefighters, drawn over the people (roam 'draw-people').
    this.gearMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.gear = new THREE.InstancedMesh(gearGeometry(), this.gearMat, BRIGADE.maxEngines * BRIGADE.crew * 2);
    this.gear.name = 'firefighter gear';
    this.gear.frustumCulled = false;
    this.gear.count = 0;
    this.gearCount = 0;
    this.group.add(this.gear);
    this.roam.scene.add(this.group);
    this._v = [0, 0, 0];
    this._m = new THREE.Matrix4();
    this._lean = new THREE.Matrix4();
    this._tilt = new THREE.Matrix4();
    this._hips = new THREE.Matrix4().makeTranslation(0, -0.92, 0);
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this._up = new THREE.Vector3(0, 1, 0);
    this._hose = new Float32Array(HOSE_POINTS * 3);
  }

  /** Called a few times a second with the fires worth a response: [{key, x, z, age, kind, target}]. */
  review(incidents) {
    // A fire that is out and has no engine left on it can be called in again if it flares up later.
    if (this.called.size) {
      for (const key of this.called.keys()) {
        if (incidents.some((i) => i.key === key) || this.engines.some((e) => e.inc.key === key && e.state !== 'leaving')) continue;
        this.called.delete(key);
      }
    }
    for (const inc of incidents) {
      const wait = inc.kind === 'car' ? BRIGADE.carCallAfter : BRIGADE.callAfter;
      if (inc.age < wait || this.called.has(inc.key)) continue;
      if (this.engines.filter(e => e.state !== 'leaving').length >= BRIGADE.maxEngines) break;
      const want = inc.kind === 'structure' && inc.intensity > 0.45 ? 2 : 1;
      let sent = 0;
      for (let k = 0; k < want; k++) if (this.dispatch(inc, k)) sent++;
      if (sent) this.called.set(inc.key, sent);
    }
  }

  /** Send an engine now (also used by scripted scenes). */
  dispatch(inc, k = 0) {
    const graph = this.roam.systems?.police?.graph;
    if (!graph) return null;
    const goal = graph.nearest(inc.x, inc.z, true) ?? graph.nearest(inc.x, inc.z);
    if (!goal) return null;
    // Start on a road a few hundred metres away, preferring a spot the player is not looking at.
    const p = this.roam.player;
    let start = null, best = -Infinity;
    const ring = BRIGADE.spawnMin + (BRIGADE.spawnMax - BRIGADE.spawnMin) * 0.5;
    for (const s of graph.nearbySamples(goal.x, goal.z, BRIGADE.spawnMax)) {
      const d = Math.hypot(s.x - goal.x, s.z - goal.z);
      if (d < BRIGADE.spawnMin || d > BRIGADE.spawnMax) continue;
      const seen = Math.hypot(s.x - p.x, s.z - p.z);
      const score = -Math.abs(d - ring) * 0.3 + Math.min(seen, 200) * 0.5 + Math.random() * 30 - k * 10;
      if (score > best) { best = score; start = s; }
    }
    let path = start ? graph.route(start.x, start.z, goal.x, goal.z) : null;
    if (!path || path.length < 2) path = [[goal.x + 120, goal.z], [goal.x, goal.z]];
    // Park short of the nearest point, the second engine behind the first.
    path = keepRight(path, 2.0);
    const cum = cumulative(path);
    const total = cum[cum.length - 1];
    const stop = Math.max(0, total - 6 - k * 13);
    const id = this.nextId++;
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.name = `fire engine ${id}`;
    mesh.castShadow = true;
    const bar = new THREE.Group();
    const lights = [-0.8, -0.3, 0.3, 0.8].map((x, i) => {
      const m = new THREE.Mesh(this.lightGeo, this.lightMats[i === 1 || i === 2 ? 1 : 0]);
      m.position.set(x, 3.0, -4.6);
      bar.add(m);
      return m;
    });
    mesh.add(bar);
    this.group.add(mesh);
    const hoses = [];
    for (let c = 0; c < BRIGADE.crew; c++) {
      const line = new THREE.Mesh(hoseGeometry(), this.hoseMat);
      line.name = 'hose line';
      line.frustumCulled = false;
      line.visible = false;
      this.group.add(line);
      hoses.push(line);
    }
    const e = {
      id, inc, path, cum, s: 0, stop, total, speed: 0, x: path[0][0], z: path[0][1], y: 0, heading: 0, pitch: 0,
      state: 'driving', mesh, lights, hoses, crew: [], parkedAt: 0, outFor: 0, age: 0, phase: Math.random() * 5,
    };
    ALONG(path, cum, 0, this._v);
    e.heading = this._v[2];
    this.engines.push(e);
    return e;
  }

  step(dt) {
    this.clock += dt;
    const world = this.roam.world;
    for (let i = this.engines.length - 1; i >= 0; i--) {
      const e = this.engines[i];
      e.age += dt;
      if (e.state === 'driving' || e.state === 'leaving') {
        // Slow for bends ahead and for the stopping point.
        const look = ALONG(e.path, e.cum, Math.min(e.total, e.s + 14), this._look ??= [0, 0, 0]);
        const turn = Math.abs(Math.atan2(Math.sin(look[2] - e.heading), Math.cos(look[2] - e.heading)));
        const left = (e.state === 'leaving' ? e.total : e.stop) - e.s;
        const target = Math.min(BRIGADE.speed * (1 - Math.min(0.65, turn * 0.8)), Math.sqrt(Math.max(0, 2 * 2.6 * left)));
        e.speed += Math.max(-6 * dt, Math.min(2.4 * dt, target - e.speed));
        e.s = Math.min(e.state === 'leaving' ? e.total : e.stop, e.s + e.speed * dt);
        ALONG(e.path, e.cum, e.s, this._v);
        e.x = this._v[0]; e.z = this._v[1];
        const dh = Math.atan2(Math.sin(this._v[2] - e.heading), Math.cos(this._v[2] - e.heading));
        e.heading += dh * Math.min(1, dt * 3.5);
        if (e.state === 'driving' && left < 0.6 && e.speed < 0.5) this.park(e);
        // Gone at the end of its run or after two minutes, but only once out of the player's sight.
        if (e.state === 'leaving' && (e.s >= e.total - 1 || e.age > 120) && (e.age > 600 || !this.seen(e))) { this.remove(i); continue; }
      } else if (e.state === 'parked') {
        this.stepCrew(e, dt);
      }
      const fx = Math.sin(e.heading), fz = -Math.cos(e.heading);
      const yF = world.heightAt(e.x + fx * 4, e.z + fz * 4), yB = world.heightAt(e.x - fx * 4, e.z - fz * 4);
      e.y = (yF + yB) / 2;
      e.pitch = Math.atan2(yF - yB, 8);
    }
  }

  park(e) {
    e.state = 'parked';
    e.speed = 0;
    e.parkedAt = this.clock;
    const fx = Math.sin(e.heading), fz = -Math.cos(e.heading);
    for (let c = 0; c < BRIGADE.crew; c++) {
      const side = c % 2 ? -1 : 1;
      e.crew.push({
        id: `ff:${e.id}:${c}`, x: e.x + Math.cos(e.heading) * side * 1.6 - fx * 1.5 * c, z: e.z + Math.sin(e.heading) * side * 1.6 - fz * 1.5 * c,
        y: 0, heading: e.heading, state: 'deploy', delay: 2 + c * 2.5, aim: null, spray: 0, look: [c % 4, 0, 3, (c * 3) % 5], phase: Math.random(),
      });
    }
  }

  /** Where a firefighter stands for a target point on a burning thing. */
  standFor(e, ff, k) {
    const target = this.sys.responseTarget(e.inc, k);
    if (!target) return null;
    // Stand between the engine and the target, BRIGADE.stand from it, on open ground.
    let dx = e.x - target[0], dz = e.z - target[2];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    const spread = (k - 0.5) * 0.9;
    const c = Math.cos(spread), s = Math.sin(spread);
    const ux = dx * c - dz * s, uz = dx * s + dz * c;
    const world = this.roam.world;
    for (let d = BRIGADE.stand; d < BRIGADE.stand + 10; d += 1.5) {
      const x = target[0] + ux * d, z = target[2] + uz * d;
      if (!world.buildingAt?.(x, z)) return { x, z, target };
    }
    return { x: target[0] + ux * (BRIGADE.stand + 10), z: target[2] + uz * (BRIGADE.stand + 10), target };
  }

  stepCrew(e, dt) {
    const world = this.roam.world;
    const active = this.sys.incidentActive(e.inc);
    e.outFor = active ? 0 : e.outFor + dt;
    let home = 0;
    e.crew.forEach((ff, k) => {
      ff.phase += dt;
      if (ff.delay > 0) { ff.delay -= dt; ff.y = world.heightAt(ff.x, ff.z); return; }
      if (e.outFor > 8) ff.state = 'return';
      if (ff.state === 'deploy' || (ff.state === 'spray' && (!ff.goal || this.clock - (ff.retarget ?? 0) > 3))) {
        const st = this.standFor(e, ff, k);
        ff.retarget = this.clock;
        if (st) {
          const far = !ff.goal || Math.hypot(st.x - ff.goal.x, st.z - ff.goal.z) > 3;
          ff.goal = far ? { x: st.x, z: st.z } : ff.goal;
          ff.aim = st.target;
          if (ff.state === 'deploy' || far) ff.state = 'move';
        }
      }
      const goal = ff.state === 'return' ? { x: e.x + Math.cos(e.heading) * 1.6, z: e.z + Math.sin(e.heading) * 1.6 } : ff.goal;
      if ((ff.state === 'move' || ff.state === 'return') && goal) {
        const dx = goal.x - ff.x, dz = goal.z - ff.z, d = Math.hypot(dx, dz);
        const v = Math.min(d, 3.2 * dt);
        if (d > 0.3) {
          let nx = ff.x + (dx / d) * v, nz = ff.z + (dz / d) * v;
          if (world.buildingAt?.(nx, nz)) { nx = ff.x + (-dz / d) * v; nz = ff.z + (dx / d) * v; } // sidestep a wall
          ff.x = nx; ff.z = nz;
          ff.heading = Math.atan2(dx, -dz);
        } else if (ff.state === 'move') ff.state = 'spray';
        else home++;
      }
      ff.y = world.heightAt(ff.x, ff.z);
      ff.spray = 0;
      if (ff.state === 'spray' && ff.aim) {
        const t = this.sys.responseTarget(e.inc, k);
        if (t) ff.aim = t;
        const dx = ff.aim[0] - ff.x, dz = ff.aim[2] - ff.z;
        ff.heading = Math.atan2(dx, -dz);
        if (Math.hypot(dx, dz) <= BRIGADE.hoseReach) {
          ff.spray = 1;
          this.sys.water(ff.aim, BRIGADE.flow * dt, 3.6, ff);
        }
      }
    });
    if (e.outFor > 8 && home >= e.crew.length) this.leave(e);
  }

  leave(e) {
    const graph = this.roam.systems?.police?.graph;
    e.crew.length = 0;
    for (const h of e.hoses) h.visible = false;
    let path = null;
    if (graph) {
      const samples = [...graph.nearbySamples(e.x, e.z, 400)].filter(s => Math.hypot(s.x - e.x, s.z - e.z) > 250);
      const s = samples[Math.floor(Math.random() * samples.length)];
      if (s) path = graph.route(e.x, e.z, s.x, s.z);
    }
    if (!path || path.length < 2) path = [[e.x, e.z], [e.x + Math.sin(e.heading) * 300, e.z - Math.cos(e.heading) * 300]];
    e.path = keepRight(path, 2.0);
    e.cum = cumulative(e.path);
    e.total = e.cum[e.cum.length - 1];
    e.s = 0;
    e.state = 'leaving';
    e.age = 0;
  }

  /** Whether the player could see this engine (despawn-sight.js). */
  seen(e) {
    const p = this.roam.player;
    if (!p) return false;
    return inSight([{ x: p.x, z: p.z, heading: p.heading, view: this.roam.cam?.yaw }], e.x, e.z);
  }

  remove(i) {
    const e = this.engines[i];
    e.mesh.removeFromParent();
    for (const h of e.hoses) { h.removeFromParent(); h.geometry.dispose(); }
    this.engines.splice(i, 1);
  }

  /**
   * Host systems context (roam.js calls it beside the EMS hook): engines are obstacles and movers for traffic and
   * pedestrians, and those on their way (lights and siren) join ctx.sirens so traffic pulls over for them.
   */
  context(ctx) {
    if (!ctx || !this.engines.length) return;
    const r = ENGINE_SIZE.length / 2, width = ENGINE_SIZE.width;
    for (const e of this.engines) {
      const ob = e.obstacle ??= { x: 0, y: 0, z: 0, r, width, heading: 0, speed: 0 };
      ob.x = e.x; ob.y = e.y ?? 0; ob.z = e.z; ob.heading = e.heading; ob.speed = e.speed ?? 0;
      ctx.obstacles?.push(ob);
      ctx.movers?.push(ob);
      if (e.state === 'driving') (ctx.sirens ??= []).push(e);
    }
  }

  /** The nearest engine with its siren on, for the audio. */
  siren(listenerX, listenerZ) {
    let best = null;
    for (const e of this.engines) {
      if (e.state !== 'driving') continue;
      const d = Math.hypot(e.x - listenerX, e.z - listenerZ);
      if (!best || d < best.distance) best = { distance: d, phase: this.clock + e.phase, horn: e.speed > 6 };
    }
    return best;
  }

  /** Hose noise level at the listener (0..1). */
  hoseLevel(x, z) {
    let k = 0;
    for (const e of this.engines) for (const ff of e.crew) if (ff.spray) k = Math.max(k, 1 / (1 + (Math.hypot(ff.x - x, ff.z - z) / 12) ** 2));
    return k;
  }

  render(fx, time) {
    for (const e of this.engines) {
      const m = e.mesh;
      m.position.set(e.x, e.y, e.z);
      m.rotation.set(-e.pitch, -e.heading, 0, 'YXZ');
      // Lights: alternating red, white flashes; on while parked too.
      const flash = Math.floor((time + e.phase) * 7) % 4;
      for (let i = 0; i < e.lights.length; i++) e.lights[i].visible = e.state !== 'leaving' && (flash === i || flash === 3 - i);
      if (e.state !== 'leaving') {
        const fxh = Math.sin(e.heading), fzh = -Math.cos(e.heading), rx = Math.cos(e.heading), rz = Math.sin(e.heading);
        for (let i = 0; i <= 3; i += 3) {
          if (!e.lights[i].visible) continue;
          const side = i ? 0.8 : -0.8;
          fx.glows.add(e.x + rx * side + fxh * 4.6, e.y + 3.05, e.z + rz * side + fzh * 4.6, 1.3, 1, 0.12, 0.08, 0.9, 0, 0, 0, i);
        }
        if (e.lights[1].visible) fx.glows.add(e.x + fxh * 4.6, e.y + 3.05, e.z + fzh * 4.6, 1.1, 1, 1, 1, 0.7, 0, 0, 0, 2);
      }
      // Hose lines from the pump panel to each nozzle, lying on the ground, and each firefighter's kit.
      for (let k = 0; k < e.crew.length; k++) {
        const ff = e.crew[k], h = e.hoses[k];
        if (ff.delay <= 0) this.placeGear(ff);
        if (!h) continue;
        h.visible = ff.delay <= 0 && ff.state !== 'return';
        if (!h.visible) continue;
        const side = k % 2 ? -1 : 1;
        const fxh = Math.sin(e.heading), fzh = -Math.cos(e.heading);
        const ax = e.x + Math.cos(e.heading) * side * 1.32 + fxh * 2.65, az = e.z + Math.sin(e.heading) * side * 1.32 + fzh * 2.65;
        const pts = this._hose, last = HOSE_POINTS - 1;
        const nx = ff.x - Math.sin(ff.heading) * 0.5, nz = ff.z + Math.cos(ff.heading) * 0.5; // behind the nozzle hand
        for (let j = 0; j < HOSE_POINTS; j++) {
          const t = j / last;
          const x = ax + (nx - ax) * t + Math.sin(t * Math.PI) * side * 1.2, z = az + (nz - az) * t + Math.sin(t * Math.PI * 2) * 0.6;
          pts[j * 3] = j === last ? ff.x + Math.sin(ff.heading) * 0.35 : x;
          pts[j * 3 + 1] = j === 0 ? e.y + 1.3 : j === last ? ff.y + 1.05 : j === last - 1 ? ff.y + 0.5 : this.roam.world.heightAt(x, z) + 0.05;
          pts[j * 3 + 2] = j === last ? ff.z - Math.cos(ff.heading) * 0.35 : z;
        }
        tube(h.geometry, pts, 0.038);
        if (ff.spray && ff.aim) this.spray(fx, ff, time);
      }
    }
    this.gear.count = this.gearCount;
    this.gear.instanceMatrix.needsUpdate = true;
    this.gearCount = 0;
  }

  /** A firefighter's helmet, air pack and coat bands at the drawn figure (leaning into a run). */
  placeGear(ff) {
    if (this.gearCount >= this.gear.instanceMatrix.count) return;
    const moving = ff.state === 'move' || ff.state === 'return';
    this._q.setFromAxisAngle(this._up, -ff.heading);
    this._m.compose(this._p.set(ff.x, ff.y, ff.z), this._q, this._s);
    if (moving) {
      // Lean forward about the hips.
      this._tilt.makeRotationX(-0.16);
      this._lean.makeTranslation(0, 0.92, 0).multiply(this._tilt).multiply(this._hips);
      this._m.multiply(this._lean);
    }
    this.gear.setMatrixAt(this.gearCount++, this._m);
  }

  /**
   * The water stream: a solid arc from the nozzle (a ribbon), breaking up into drops over its far half, with
   * spray and mist where it lands (steam off the fire comes from FireSystem.water).
   */
  spray(fx, ff, time) {
    const hx = Math.sin(ff.heading), hz = -Math.cos(ff.heading);
    const ox = ff.x + hx * 0.75, oy = ff.y + 1.15, oz = ff.z + hz * 0.75;
    const tx = ff.aim[0] - ox, ty = ff.aim[1] - oy, tz = ff.aim[2] - oz;
    const dist = Math.hypot(tx, tz);
    const T = Math.max(0.35, dist / 21);
    const g = -9.8;
    const vx = tx / T, vz = tz / T, vy = (ty - 0.5 * g * T * T) / T;
    const r = Math.random;
    // A little nozzle sway keeps the stream alive.
    const sway = Math.sin(time * 1.7 + ff.phase * 3) * 0.6, swayY = Math.sin(time * 2.3 + ff.phase) * 0.35;
    const svx = vx - hz * sway, svz = vz + hx * sway, svy = vy + swayY;
    fx.streams.add(ox, oy, oz, svx, svy, svz, T, this.roam.camera.position, ff.phase % 1);
    for (let i = 0; i < 4; i++) {
      const u = 0.4 + r() * 0.6, t = u * T;
      fx.water.spawn(ox + svx * t, oy + svy * t + 0.5 * g * t * t, oz + svz * t, time - r() * 0.016,
        svx * 0.9 + (r() - 0.5) * 2.2, svy + g * t + (r() - 0.5) * 2.2, svz * 0.9 + (r() - 0.5) * 2.2,
        Math.max(0.2, (1 - u) * T + 0.3), 0.07, 0.42, r(), 0);
    }
    // Spray off the wall and a mist cloud round the target.
    for (let i = 0; i < 2; i++) {
      fx.water.spawn(ff.aim[0] + (r() - .5) * 1.6, ff.aim[1] + (r() - .5) * 1.2, ff.aim[2] + (r() - .5) * 1.6, time,
        (r() - .5) * 4, 1 + r() * 2.5, (r() - .5) * 4, 0.6 + r() * 0.4, 0.12, 0.5, r(), 0);
    }
    if (r() < 0.7) {
      fx.water.spawn(ff.aim[0] + (r() - .5) * 2, ff.aim[1], ff.aim[2] + (r() - .5) * 2, time,
        (r() - .5) * 1.5, 0.8 + r(), (r() - .5) * 1.5, 1.4, 0.7, 2.6, r(), 0);
    }
  }

  /** Firefighters in tan turnout gear holding the hose (roam 'draw-people'). */
  drawPeople(people, time) {
    for (const e of this.engines) for (const ff of e.crew) {
      if (ff.delay > 0) continue;
      const moving = ff.state === 'move' || ff.state === 'return';
      people.add({
        id: ff.id, x: ff.x, y: ff.y, z: ff.z, heading: ff.heading, anim: moving ? 'run' : 'idle', t: time + ff.phase,
        look: ff.look, tint: 0x9a7a3e,
        ringPose: moving ? null : (p) => {
          p.armR[0] = 1.15; p.armR[1] = -0.18; p.elbowR = 0.55;
          p.armL[0] = 1.35; p.armL[1] = 0.32; p.elbowL = 0.25;
          p.torsoRy = -0.18;
        },
      });
    }
  }

  dispose() {
    for (let i = this.engines.length - 1; i >= 0; i--) this.remove(i);
    this.group.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    this.lightGeo.dispose();
    for (const m of this.lightMats) m.dispose();
    this.hoseMat.dispose();
    this.gear.geometry.dispose();
    this.gearMat.dispose();
  }
}
