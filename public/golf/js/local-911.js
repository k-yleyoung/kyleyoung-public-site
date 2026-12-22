// A scripted, compressed recreation of the September 11, 2001 attacks on the
// World Trade Center. Two widebody airliners strike the North and South Towers, fires and
// smoke columns burn, and both towers collapse. It starts on a random timer; press 9 to
// replay it manually.
//
// Every mesh and material is made once, with the city, and reused: a showing adds nothing to memory, and no shader
// program is compiled while playing (city.js links the scene's programs behind the loading screen).
import * as THREE from 'three';
import { WTC, WTC_NORTH, WTC_SOUTH, WTC_HALF, WTC_HEIGHTS } from './local-wtc.js';
import { ignoreKey, screenBusy } from './local-gate.js';

/** Seconds until the next automatic showing. The first showing comes quickly; replays are spaced out. */
export const RANDOM_TRIGGER = Object.freeze({ firstMin: 20, firstMax: 45, replayMin: 100, replayMax: 220 });

/** Random seconds to the next showing, bounded by RANDOM_TRIGGER. `random` is Math.random by default. */
export function randomTriggerDelay(random = Math.random, { replay = false } = {}) {
  const lo = replay ? RANDOM_TRIGGER.replayMin : RANDOM_TRIGGER.firstMin;
  const hi = replay ? RANDOM_TRIGGER.replayMax : RANDOM_TRIGGER.firstMax;
  const r = Math.max(0, Math.min(1, Number(random()) || 0));
  return lo + r * (hi - lo);
}

// In the shared city everybody sees the same showing at the same moment. The city's traffic clock is already the same
// for all: the host's snapshots carry it (roam-sync.js), and the next host carries on from it. So the showings have
// fixed places on that clock, one in every turn of SHARED_TURN seconds, 100 to 220 s apart as they are offline.
export const SHARED_TURN = 228;
const SHARED_SPREAD = (RANDOM_TRIGGER.replayMax - RANDOM_TRIGGER.replayMin) / 2; // counts at both ends of a gap
const DRIFT_JUMP = 2; // s behind or ahead of the city before the showing is set to it; less than that is caught up smoothly

/** When the showing in turn `n` starts, in seconds of the city's clock. */
export function sharedStart(n) {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); // any whole number to an even spread, the same in every browser
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return n * SHARED_TURN + ((h ^ (h >>> 16)) >>> 0) / 2 ** 32 * SHARED_SPREAD;
}

/** When the latest showing at `time` on the city's clock started: it is still on, or was the last. -1 before the first. */
export function latestShowing(time) {
  const n = Math.floor(time / SHARED_TURN), start = sharedStart(n);
  return time >= start ? start : n > 0 ? sharedStart(n - 1) : -1;
}

export const ATTACK_TIMES = Object.freeze({
  flight1: 0, impact1: 6,
  flight2: 7, impact2: 16,
  southCollapse: 34, northCollapse: 50,
  end: 68,
});

export const IMPACT = Object.freeze({
  north: Object.freeze({ height: WTC_HEIGHTS.north * 0.845, floor: 94 }),
  south: Object.freeze({ height: WTC_HEIGHTS.south * 0.735, floor: 80 }),
});

const FALL_TIME = { south: 3.8, north: 4.8 }; // s a tower takes to come down

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);

/** Position, heading target and bank for one of the two flights, t in 0..1. */
export function flightPose(kind, t, base) {
  const s = clamp01(t);
  if (kind === 'north') {
    const p0 = [WTC_NORTH[0] - 650, base + IMPACT.north.height + 170, WTC_NORTH[1] - 360];
    const p1 = [WTC_NORTH[0], base + IMPACT.north.height, WTC_NORTH[1]];
    const x = lerp(p0[0], p1[0], s), y = lerp(p0[1], p1[1], s), z = lerp(p0[2], p1[2], s);
    return { x, y, z, tx: p1[0], ty: p1[1], tz: p1[2], bank: 0.08 + 0.08 * s };
  }
  const p0 = [WTC_SOUTH[0] - 420, base + IMPACT.south.height + 210, WTC_SOUTH[1] + 660];
  const p2 = [WTC_SOUTH[0], base + IMPACT.south.height, WTC_SOUTH[1]];
  const p1 = [WTC_SOUTH[0] - 150, base + IMPACT.south.height + 150, WTC_SOUTH[1] + 300];
  const a = (1 - s) * (1 - s), b = 2 * (1 - s) * s, c = s * s;
  const x = a * p0[0] + b * p1[0] + c * p2[0];
  const y = a * p0[1] + b * p1[1] + c * p2[1];
  const z = a * p0[2] + b * p1[2] + c * p2[2];
  const dx = 2 * (1 - s) * (p1[0] - p0[0]) + 2 * s * (p2[0] - p1[0]);
  const dy = 2 * (1 - s) * (p1[1] - p0[1]) + 2 * s * (p2[1] - p1[1]);
  const dz = 2 * (1 - s) * (p1[2] - p0[2]) + 2 * s * (p2[2] - p1[2]);
  return { x, y, z, tx: x + dx, ty: y + dy, tz: z + dz, bank: Math.sin(Math.PI * s) * 0.42 };
}

function airlinerModel({ fuselage = 0xd9dde2, stripe = 0x1c3f8f, tail = 0x1c3f8f, belly = 0xb8bdc3 } = {}) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhongMaterial({ color: fuselage, specular: 0x9aa7b4, shininess: 55 });
  const dark = new THREE.MeshPhongMaterial({ color: 0x12171d, shininess: 20 });
  const accent = new THREE.MeshPhongMaterial({ color: stripe, shininess: 45 });
  const metal = new THREE.MeshPhongMaterial({ color: 0x8a929a, specular: 0xdfe5ea, shininess: 90 });
  const finMat = new THREE.MeshPhongMaterial({ color: tail, shininess: 40 });
  const bellyMat = new THREE.MeshPhongMaterial({ color: belly, shininess: 30 });

  // Fuselage: long widebody tube aligned with local +Z as forward.
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 25, 18, 1, false), paint);
  body.rotation.x = Math.PI / 2; body.position.z = 0.5; g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.05, 4.2, 18), paint);
  nose.rotation.x = Math.PI / 2; nose.position.z = 15.1; g.add(nose);
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(2.05, 5.0, 18), paint);
  tailCone.rotation.x = -Math.PI / 2; tailCone.position.z = -14.5; g.add(tailCone);
  const bellyStrip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 22), bellyMat);
  bellyStrip.position.set(0, -1.65, 0); g.add(bellyStrip);
  for (const side of [-1, 1]) {
    const cheat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 23.5), accent);
    cheat.position.set(side * 2.04, 0.55, 0.5); g.add(cheat);
    const windows = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 20), dark);
    windows.position.set(side * 2.06, 1.1, 0.5); g.add(windows);
  }
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.9, 1.0), dark);
  cockpit.position.set(0, 1.15, 12.4); cockpit.rotation.x = -0.35; g.add(cockpit);

  // Swept wings.
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.42, 4.7), paint);
    wing.position.set(side * 8.1, -0.3, -2.0);
    wing.rotation.y = side * -0.23; wing.rotation.z = side * 0.055; g.add(wing);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.34, 2.5), accent);
    tip.position.set(side * 15.0, -0.25, -3.6); tip.rotation.y = side * -0.23; g.add(tip);
    // Engine nacelles and pylons.
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 4.2, 14), metal);
    engine.rotation.x = Math.PI / 2; engine.position.set(side * 5.7, -1.55, 0.6); g.add(engine);
    const intake = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.15, 8, 18), dark);
    intake.position.set(side * 5.7, -1.55, 2.75); g.add(intake);
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.8, 2.2), metal);
    pylon.position.set(side * 5.7, -0.8, 0.2); g.add(pylon);
    const stab = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.28, 2.0), paint);
    stab.position.set(side * 3.2, 0.35, -11.5); stab.rotation.y = side * -0.28; g.add(stab);
  }

  // Vertical stabilizer (triangular fin in the YZ plane, thickness along X).
  const finShape = new THREE.Shape();
  finShape.moveTo(-2.4, 0); finShape.lineTo(2.2, 0); finShape.lineTo(1.0, 6.8); finShape.lineTo(-0.8, 6.8); finShape.closePath();
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.36, bevelEnabled: false }), finMat);
  fin.rotation.y = Math.PI / 2; fin.position.set(0.18, 0.9, -10.7); g.add(fin);
  const finStripe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 3.0), accent);
  finStripe.position.set(0, 4.2, -10.6); finStripe.rotation.x = -0.2; g.add(finStripe);
  g.name = 'airliner';
  return g;
}

const FIREBALLS = 14, DEBRIS = 48; // seven and twenty-four per strike

/** Everything a showing draws, hidden until it is used: { group, planes, fireballs, debris, damage }. */
export function eventProps() {
  const group = new THREE.Group(); group.name = 'september11-attack';
  const hidden = (mesh) => { mesh.visible = false; group.add(mesh); return mesh; };
  const planes = {
    north: hidden(airlinerModel({ fuselage: 0xd7dce3, stripe: 0x1e4a9a, tail: 0x1e4a9a, belly: 0xb9bec5 })),
    south: hidden(airlinerModel({ fuselage: 0xf0f3f6, stripe: 0x24579e, tail: 0x1d4f93, belly: 0xbec5cc })),
  };
  const ball = new THREE.SphereGeometry(1, 10, 8), chip = new THREE.BoxGeometry(1, 1, 1);
  const fire = [0xfff0b0, 0xff9a2e, 0xff4a12];
  const fireballs = Array.from({ length: FIREBALLS }, (_, i) => hidden(new THREE.Mesh(ball, // its own material: each fades by itself
    new THREE.MeshBasicMaterial({ color: fire[i % 7 % 3], transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }))));
  const steel = new THREE.MeshBasicMaterial({ color: 0x4a4e55 }), brass = new THREE.MeshBasicMaterial({ color: 0x9a6a3e });
  const debris = Array.from({ length: DEBRIS }, (_, i) => {
    const mesh = hidden(new THREE.Mesh(chip, i % 4 ? steel : brass));
    mesh.scale.set(rand(0.25, 0.8), rand(0.12, 0.35), rand(0.3, 0.9));
    return mesh;
  });
  const dark = new THREE.MeshBasicMaterial({ color: 0x0b0d10, side: THREE.DoubleSide });
  const ember = new THREE.MeshBasicMaterial({ color: 0xff6a1c, side: THREE.DoubleSide });
  const scorch = new THREE.MeshBasicMaterial({ color: 0x1b1b1b, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const burning = new THREE.MeshBasicMaterial({ color: 0xff7a1e, transparent: true, opacity: 0.38, depthWrite: false });
  const w = 14, h = 11;
  const back = new THREE.PlaneGeometry(w, h), hole = new THREE.PlaneGeometry(w * 0.72, h * 0.62), glow = new THREE.PlaneGeometry(w * 0.45, h * 0.28);
  const floors = new THREE.BoxGeometry(WTC_HALF * 2 + 0.75, 2.4, WTC_HALF * 2 + 0.75);
  const damage = {};
  for (const [key, [cx, cz]] of [['north', WTC_NORTH], ['south', WTC_SOUTH]]) {
    const panels = damage[key] = [];
    const add = (geometry, material, x, y, z, turn = 0) => {
      const mesh = hidden(new THREE.Mesh(geometry, material));
      mesh.position.set(x, y, z); mesh.rotation.y = turn; mesh.userData.y = y; // heights are measured from the strike
      panels.push(mesh);
    };
    // The west and south faces: a black scorch, the hole and its glowing core, each a little further out.
    const west = cx - WTC_HALF - 0.18, south = cz + WTC_HALF + 0.18;
    add(back, scorch, west, 0, cz, -Math.PI / 2); add(hole, dark, west - 0.05, 0.2, cz, -Math.PI / 2); add(glow, ember, west - 0.11, 0.2, cz, -Math.PI / 2);
    add(back, scorch, cx, 0, south); add(hole, dark, cx, 0.2, south + 0.05); add(glow, ember, cx, 0.2, south + 0.11);
    add(floors, burning, cx, -3.5, cz); // the burning floors around the strike
  }
  return { group, planes, fireballs, debris, damage };
}

export class September11 {
  constructor(roam, wtc) {
    this.roam = roam;
    this.wtc = wtc;
    this.active = false; this.pending = false; this.finished = false;
    this.shared = false; // the showing that is on is the whole city's
    this.from = -1; // when the last one of those seen here started, on the city's clock
    this.elapsed = 0; this.base = 0; this.towers = null; this.fx = null; this.group = null;
    this.planeNorth = null; this.planeSouth = null;
    this.impacted = { north: false, south: false };
    this.burning = { north: false, south: false };
    this.collapse = { north: null, south: null };
    this.fireballs = []; this.debris = [];
    this.emitAcc = 0; this.bannerKey = '';
    this.props = eventProps();
    this.group = this.props.group; this.planeNorth = this.props.planes.north; this.planeSouth = this.props.planes.south;
    roam.scene?.add(this.group); // now, so the loading screen links its programs
    this.clock = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000;
    this.nextAt = this.clock() + randomTriggerDelay();
    this.ui = (css) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;z-index:1004;display:none;' + css; document.body.append(d); return d; };
    this.banner = this.ui('left:50%;top:max(15%,104px);transform:translateX(-50%);max-width:min(92vw,640px);text-align:center;padding:10px 18px;background:#0a0f14e6;color:#f4efe4;border:1px solid #ffffff38;border-radius:12px;font:600 16px/1.35 Georgia,serif;box-shadow:0 8px 28px #0008;pointer-events:none');
    if (this.banner) this.banner.className = 'city-banner'; // golf.css: beside an open card, not over it
    addEventListener('keydown', (e) => {
      if (e.repeat || e.code !== 'Digit9' || ignoreKey(this.roam, e) || screenBusy(this.roam)) return;
      e.preventDefault();
      if (!this.shared) this.start(); // the city's own showing is not started again for one player
    }, true);
    this.roam.on?.('tick', (dt) => { if (!this.roam.paused) this.frame(dt); });
    setInterval(() => this.tick(), 200);
  }

  prepare() {
    const model = this.wtc?.model;
    if (!model?.userData?.towers) return false;
    const scene = model.parent;
    if (!scene) return false;
    this.base = this.roam.world?.wtcFloor ?? 0;
    this.towers = model.userData.towers;
    this.scene = scene;
    this.fx = this.roam.blaze?.fx ?? null;
    if (this.group.parent !== scene) scene.add(this.group);
    return true;
  }

  reset() {
    this.clearEffects();
    if (this.towers) {
      for (const key of ['north', 'south']) {
        const g = this.towers[key];
        if (!g) continue;
        g.scale.set(1, 1, 1); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0);
      }
    }
    this.impacted = { north: false, south: false };
    this.burning = { north: false, south: false };
    this.collapse = { north: null, south: null };
    this.fireballs = []; this.debris = []; this.emitAcc = 0; this.elapsed = 0; this.bannerKey = '';
    if (this.planeNorth) this.planeNorth.visible = false;
    if (this.planeSouth) this.planeSouth.visible = false;
    if (this.banner) { this.banner.style.display = 'none'; this.banner.className = 'city-banner'; }
  }

  clearEffects() {
    for (const x of [...this.fireballs, ...this.debris]) x.mesh.visible = false;
    this.fireballs = []; this.debris = [];
    for (const key of ['north', 'south']) for (const panel of this.props.damage[key]) panel.visible = false;
  }

  start() {
    this.shared = false;
    if (!this.prepare()) { this.pending = true; return; }
    this.pending = false;
    this.reset();
    this.active = true; this.finished = false;
    this.elapsed = 0;
  }

  /** The city's clock in seconds, or null when nobody shares one (offline, or no snapshot from the host yet). */
  cityTime() {
    const net = this.roam.net;
    if (!net?.online || (!net.isHost && net.lastEntAt == null)) return null;
    return this.roam.systems?.traffic?.time ?? null;
  }

  /**
   * Take part in the city's showing that started at `from`, `t` seconds ago: what has burnt or fallen by then is so,
   * without its blast. After its end that leaves the towers as everybody else sees them until the next one.
   */
  join(from, t) {
    if (!this.prepare()) return; // the towers are not built yet: tick() asks again
    this.reset();
    this.from = from;
    this.pending = false;
    this.active = this.shared = true; this.finished = false;
    this.elapsed = t;
    for (const [key, impact, falls] of [['north', ATTACK_TIMES.impact1, ATTACK_TIMES.northCollapse], ['south', ATTACK_TIMES.impact2, ATTACK_TIMES.southCollapse]]) {
      if (t < impact) continue;
      this.impacted[key] = true; this.burning[key] = t < falls;
      this.addDamage(key);
      if (t >= falls) this.collapse[key] = { t: t - falls, dur: FALL_TIME[key], group: this.towers[key], done: false };
    }
  }

  scheduleNext(now = this.clock()) {
    this.nextAt = now + randomTriggerDelay(Math.random, { replay: this.finished });
  }

  tick() {
    const time = this.cityTime();
    if (time !== null) { // together with everybody, whatever this browser's own timer says
      this.nextAt = null;
      this.pending = false;
      const from = latestShowing(time);
      if (from >= 0 && from !== this.from && !this.roam.paused && !screenBusy(this.roam)) this.join(from, time - from);
      return;
    }
    if (this.nextAt === null && !this.active) this.scheduleNext(); // alone again
    if (this.active || this.pending) return;
    const now = this.clock();
    if (now < this.nextAt) return;
    if (this.roam.paused || screenBusy(this.roam)) return;
    this.nextAt = Infinity;
    this.start();
  }

  posePlane(kind, t) {
    const pose = flightPose(kind, t, this.base);
    const group = kind === 'north' ? this.planeNorth : this.planeSouth;
    if (!group) return;
    const fwd = new THREE.Vector3(pose.tx - pose.x, pose.ty - pose.y, pose.tz - pose.z).normalize();
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), fwd);
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    right.normalize();
    const up = new THREE.Vector3().crossVectors(fwd, right).normalize();
    const mat = new THREE.Matrix4().makeBasis(right, up, fwd);
    group.quaternion.setFromRotationMatrix(mat);
    group.rotateZ(pose.bank);
    group.position.set(pose.x, pose.y, pose.z);
    group.visible = true;
  }

  impactPoint(key) {
    const [cx, cz] = key === 'north' ? WTC_NORTH : WTC_SOUTH;
    return [cx, this.base + (key === 'north' ? IMPACT.north.height : IMPACT.south.height), cz];
  }

  triggerImpact(key) {
    if (this.impacted[key]) return;
    this.impacted[key] = true; this.burning[key] = true;
    const plane = key === 'north' ? this.planeNorth : this.planeSouth;
    if (plane) plane.visible = false;
    const [x, y, z] = this.impactPoint(key);
    this.spawnExplosion(x, y, z, key);
    this.addDamage(key);
  }

  spawnExplosion(x, y, z, key) {
    const strike = key === 'north' ? 0 : 1;
    for (let i = 0; i < 7; i++) {
      const m = this.props.fireballs[strike * 7 + i];
      m.position.set(x + rand(-2, 2), y + rand(-2, 2), z + rand(-2, 2)); m.scale.setScalar(1.5); m.material.opacity = 1; m.visible = true;
      this.fireballs.push({ mesh: m, age: 0, dur: rand(0.9, 1.7), s0: 1.5, s1: rand(9, 18) });
    }
    const fx = this.fx; const now = (this.roam.time ?? 0) + 0.02;
    if (fx) {
      const faceX = x;
      for (let i = 0; i < 90; i++) {
        const a = Math.random() * Math.PI * 2, r = rand(0, 7);
        const fx1 = faceX + Math.cos(a) * r;
        const fy1 = y + rand(-5, 5);
        const fz1 = z + Math.sin(a) * r;
        fx.spawnFlame(fx1, fy1, fz1, rand(1.7, 4.5), rand(5, 11), now, rand(0.7, 1.5), rand(-2, 2), rand(1, 4), rand(-2, 2), -0.3);
      }
      for (let i = 0; i < 45; i++) {
        const a = Math.random() * Math.PI * 2, r = rand(0, 6);
        fx.spawnSmoke(faceX + Math.cos(a) * r, y + rand(-3, 6), z + Math.sin(a) * r, rand(3, 6), rand(11, 22), now, rand(24, 46), rand(-1, 1), rand(4, 9), rand(-1, 1), 0.75, true);
      }
      for (let i = 0; i < 50; i++) {
        const a = Math.random() * Math.PI * 2, r = rand(0, 8);
        fx.spawnEmber(faceX + Math.cos(a) * r, y + rand(-4, 4), z + Math.sin(a) * r, now, rand(3, 12), rand(4, 11), rand(4, 9));
      }
    }
    // Flying debris fragments.
    for (let i = 0; i < 24; i++) {
      const m = this.props.debris[strike * 24 + i];
      m.position.set(x + rand(-4, 4), y + rand(-4, 4), z + rand(-4, 4)); m.visible = true;
      this.debris.push({ mesh: m, vx: rand(-26, 26), vy: rand(3, 24), vz: rand(-26, 26), age: 0, dur: rand(2.8, 5.5), spinX: rand(-3, 3), spinY: rand(-3, 3) });
    }
  }

  addDamage(key) {
    if (!this.towers) return;
    const y = this.impactPoint(key)[1];
    for (const panel of this.props.damage[key]) {
      panel.position.y = y + panel.userData.y; panel.visible = true;
      this.towers[key].add(panel); // it falls with its tower
    }
  }

  beginCollapse(key) {
    if (!this.towers || this.collapse[key]) return;
    const g = this.towers[key];
    this.collapse[key] = { t: 0, dur: FALL_TIME[key], group: g, done: false };
    this.burning[key] = false;
    const [cx, cz] = key === 'north' ? WTC_NORTH : WTC_SOUTH;
    const now = (this.roam.time ?? 0) + 0.02;
    if (this.fx) {
      for (let i = 0; i < 55; i++) {
        const a = Math.random() * Math.PI * 2, r = rand(0, 22);
        this.fx.spawnSmoke(cx + Math.cos(a) * r, this.base + rand(2, 18), cz + Math.sin(a) * r, rand(5, 10), rand(18, 36), now, rand(35, 65), Math.cos(a) * rand(2, 7), rand(2, 8), Math.sin(a) * rand(2, 7), 0.32, true);
      }
      for (let i = 0; i < 30; i++) {
        const a = Math.random() * Math.PI * 2, r = rand(0, 16);
        this.fx.spawnFlame(cx + Math.cos(a) * r, this.base + rand(0, 10), cz + Math.sin(a) * r, 2, 8, now, 1.2, rand(-2, 2), 2, rand(-2, 2), -0.2);
      }
    }
  }

  frame(dt) {
    if (this.pending && !this.active) {
      if (this.prepare()) {
        this.pending = false; this.reset();
        this.active = true; this.finished = false; this.elapsed = 0;
      }
    }
    if (!this.active) return;
    if (!this.prepare()) return;
    dt = Math.min(0.25, Math.max(0, dt || 0));
    this.elapsed += dt;
    if (this.shared) {
      const late = (this.cityTime() ?? this.from + this.elapsed) - this.from - this.elapsed;
      if (Math.abs(late) <= DRIFT_JUMP) this.elapsed += Math.max(-0.5, Math.min(0.5, late)) * dt;
      else if (this.elapsed + late >= 0) this.join(this.from, this.elapsed + late); // else tick() finds the one before
    }
    const t = this.elapsed;
    const T = ATTACK_TIMES;
    // Flights.
    for (const [key, start, impact] of [['north', T.flight1, T.impact1], ['south', T.flight2, T.impact2]]) {
      const plane = key === 'north' ? this.planeNorth : this.planeSouth;
      if (!plane) continue;
      if (t >= start && t < impact) this.posePlane(key, (t - start) / (impact - start));
      else if (t < impact) plane.visible = false;
      if (t >= impact && !this.impacted[key]) { this.triggerImpact(key); }
    }
    // Persistent fires and smoke.
    this.emitAcc += dt;
    if (this.fx && this.emitAcc >= 0.10) {
      const step = this.emitAcc; this.emitAcc = 0;
      const now = (this.roam.time ?? 0) + dt;
      for (const key of ['north', 'south']) {
        if (!this.burning[key]) continue;
        const [x, y, z] = this.impactPoint(key);
        const n = Math.max(1, Math.round(step / 0.10));
        for (let i = 0; i < n; i++) {
          const ox = rand(-6, 6), oy = rand(-4, 5), oz = rand(-6, 6);
          this.fx.spawnFlame(x + ox, y + oy, z + oz, rand(1.6, 3.8), rand(5, 10), now, rand(0.7, 1.4), rand(-1.5, 1.5), rand(1, 4), rand(-1.5, 1.5), -0.25);
          if (i === 0) {
            this.fx.spawnSmoke(x + rand(-3, 3), y + rand(0, 6), z + rand(-3, 3), rand(3, 6), rand(12, 24), now, rand(30, 55), rand(-0.7, 0.7), rand(5, 10), rand(-0.6, 0.6), 0.86, true);
            this.fx.spawnSmoke(x + rand(-3, 3), y + rand(-1, 4), z + rand(-3, 3), rand(2, 4), rand(8, 16), now, rand(18, 34), rand(-0.8, 0.8), rand(3, 6), rand(-0.6, 0.6), 0.8, true);
          }
        }
        if (Math.random() < 0.55) this.fx.spawnEmber(x + rand(-5, 5), y + rand(-2, 4), z + rand(-5, 5), now, rand(4, 10), rand(3, 8), rand(4, 8));
      }
    }
    // Fireball expansion/fading.
    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const f = this.fireballs[i]; f.age += dt;
      const k = f.age / f.dur;
      if (k >= 1) { f.mesh.visible = false; this.fireballs.splice(i, 1); continue; }
      const s = lerp(f.s0, f.s1, Math.min(1, Math.sqrt(k)));
      f.mesh.scale.setScalar(s);
      if (f.mesh.material) f.mesh.material.opacity = 1 - k * k;
    }
    // Debris.
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i]; d.age += dt;
      if (d.age >= d.dur) { d.mesh.visible = false; this.debris.splice(i, 1); continue; }
      d.vy -= 9.81 * dt; d.mesh.position.x += d.vx * dt; d.mesh.position.y += d.vy * dt; d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.x += d.spinX * dt; d.mesh.rotation.y += d.spinY * dt;
    }
    // Collapses.
    if (t >= T.southCollapse) this.beginCollapse('south');
    if (t >= T.northCollapse) this.beginCollapse('north');
    for (const key of ['south', 'north']) {
      const c = this.collapse[key];
      if (!c || c.done) continue;
      c.t += dt;
      const p = clamp01(c.t / c.dur);
      const ease = p * p * (3 - 2 * p);
      const s = lerp(1, 0.26, ease);
      c.group.scale.y = s;
      c.group.position.y = this.base * (1 - s);
      c.group.rotation.z = Math.sin(p * 11) * 0.005 * (1 - p);
      if (this.fx && Math.random() < dt * 16) {
        const [cx, cz] = key === 'north' ? WTC_NORTH : WTC_SOUTH;
        const a = Math.random() * Math.PI * 2, r = rand(0, 18);
        this.fx.spawnSmoke(cx + Math.cos(a) * r, this.base + rand(2, 30 * (1 - p) + 6), cz + Math.sin(a) * r, rand(4, 8), rand(16, 30), (this.roam.time ?? 0) + dt, rand(20, 42), Math.cos(a) * rand(1, 4), rand(1, 4), Math.sin(a) * rand(1, 4), 0.5, true);
      }
      if (p >= 1) { c.done = true; }
    }
    // Banner.
    let key = '', text = '';
    if (t < T.impact1) { key = 'approach'; text = '8:46 AM · American Airlines Flight 11 approaches Lower Manhattan'; }
    else if (t < T.impact2) { key = 'hit1'; text = '8:46 AM · American Airlines Flight 11 strikes the North Tower'; }
    else if (t < T.southCollapse) { key = 'hit2'; text = '9:03 AM · United Airlines Flight 175 strikes the South Tower'; }
    else if (t < T.northCollapse) { key = 'fallS'; text = '9:59 AM · The South Tower collapses'; }
    else if (t < T.end) { key = 'fallN'; text = '10:28 AM · The North Tower collapses'; }
    if (key !== this.bannerKey && key) {
      this.bannerKey = key; this.banner.textContent = 'September 11, 2001 · ' + text;
      this.banner.style.display = 'block'; this.banner.className = 'city-banner on';
    }
    if (t >= T.end) {
      this.active = this.shared = false; this.finished = true;
      this.banner.style.display = 'none'; this.banner.className = 'city-banner';
      if (this.planeNorth) this.planeNorth.visible = false;
      if (this.planeSouth) this.planeSouth.visible = false;
      this.scheduleNext();
    }
  }
}

export { airlinerModel };
