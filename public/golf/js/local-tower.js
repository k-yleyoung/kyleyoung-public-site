// Local-only: a round three-floor car park beside the Dale Drive house, with a lift to browse the cars.
import * as THREE from 'three';
import { SURFACE } from './config.js';
import { ignoreKey, screenBusy, show, typing } from './local-gate.js';
import { joinStill } from './still-meshes.js';

export const TOWER = [166, -474];
const FLOOR = 4.4, RADIUS = 17, RING = 11.8, EXIT = [TOWER[0], TOWER[1] + RADIUS + 13];
const PER_FLOOR = [8, 9, 9];

// Where each car stands: nose towards the lift, with a gap on the ground floor for the way in.
function bays() {
  const out = [];
  PER_FLOOR.forEach((count, floor) => {
    for (let i = 0; i < count; i++) {
      const gap = floor === 0 ? .7 : 0;
      const a = Math.PI / 2 + gap + (i + .5) * (Math.PI * 2 - 2 * gap) / count;
      out.push({ floor, x: TOWER[0] + Math.cos(a) * RING, z: TOWER[1] + Math.sin(a) * RING, heading: Math.atan2(-Math.cos(a), Math.sin(a)), a });
    }
  });
  return out;
}
export const BAYS = bays();

const APRON = 23;

/** Radius of the paved lot, ramp and lift around TOWER, in metres. */
export const TOWER_CLEARING = 25;

/** No trees grow through the car park or its ramp: hide every tree (flat records [x, z, height, crown, ...]) on it. */
export function clearTowerTrees(trees) {
  for (let i = 0; i < trees.length; i += 5) {
    if (Math.hypot(trees[i] - TOWER[0], trees[i + 1] - TOWER[1]) < TOWER_CLEARING) trees[i + 2] = trees[i + 3] = 0;
  }
  return trees;
}

// The lot slopes. Put the floor above the highest ground under it, with a ramp all round,
// and teach the world that this is flat pavement.
export function towerBase(world) {
  if (world.towerFloor != null) return world.towerFloor;
  const ground = world.heightAt.bind(world), surface = world.surfaceAt.bind(world);
  let high = -Infinity, low = Infinity;
  for (let x = -APRON; x <= APRON; x += 1) for (let z = -APRON; z <= APRON; z += 1) {
    if (Math.hypot(x, z) > APRON) continue;
    const y = ground(TOWER[0] + x, TOWER[1] + z);
    if (Math.hypot(x, z) <= RADIUS) high = Math.max(high, y);
    low = Math.min(low, y);
  }
  const floor = high + .3;
  world.towerFloor = floor; world.towerLow = low - .5;
  const reach = (x, z) => Math.hypot(x - TOWER[0], z - TOWER[1]);
  // Fixed arguments, no rest arrays: these run for every height and surface query in the game. city.js installs them
  // at load, before any object uses the world as a prototype, so the queries' optimised code stays valid.
  // Nearly all of them are elsewhere in town and go straight through.
  const x0 = TOWER[0] - APRON, x1 = TOWER[0] + APRON, z0 = TOWER[1] - APRON, z1 = TOWER[1] + APRON;
  const elsewhere = (x, z) => x >= x1 || x <= x0 || z >= z1 || z <= z0; // as in local-wtc.js: no garbage
  (world.reshaped ??= []).push([x0, z0, x1, z1]); // roam-map.js reads the raster itself everywhere else
  const flat = (before) => (x, z, e) => {
    if (elsewhere(x, z)) return before(x, z, e);
    const r = reach(x, z), y = before(x, z, e);
    return r >= APRON ? y : r <= RADIUS ? floor : floor + (y - floor) * (r - RADIUS) / (APRON - RADIUS);
  };
  for (const name of ['heightAt', 'terrainHeightAt']) if (world[name]) world[name] = flat(world[name].bind(world));
  world.surfaceAt = (x, z) => !elsewhere(x, z) && reach(x, z) < APRON ? SURFACE.ROAD : surface(x, z);
  world.surfaceAt.pavedOver = true; // still the map's raster, with pavement on top (vehicle.js openGround)
  return floor;
}

export function placeInTower(roam, names) {
  const base = towerBase(roam.world);
  names.forEach((name, i) => {
    const v = roam.vehicles.get('exotic:' + name), b = BAYS[i];
    if (v && b) Object.assign(v, { x: b.x, z: b.z, heading: b.heading, y: base + b.floor * FLOOR, pitch: 0, roll: 0 });
  });
}

function building(y, low, world) {
  const g = new THREE.Group();
  const lambert = color => new THREE.MeshLambertMaterial({ color });
  const put = (geo, mat, x, py, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, py, z); g.add(m); return m; };
  for (let f = 0; f <= 3; f++) {
    const top = f === 3;
    const slab = put(new THREE.RingGeometry(2.6, RADIUS, 64), new THREE.MeshBasicMaterial({ color: top ? 0x6d747b : 0x8a9096, side: THREE.DoubleSide }), 0, f * FLOOR + (f ? -.08 : .04), 0);
    slab.rotation.x = -Math.PI / 2;
    if (!f) continue;
    const edge = put(new THREE.TorusGeometry(RADIUS, .22, 10, 96), lambert(0xc8102e), 0, f * FLOOR - .15, 0);
    edge.rotation.x = Math.PI / 2;
    if (!top) { const rail = put(new THREE.TorusGeometry(RADIUS - .1, .06, 8, 96), lambert(0xe8e8e8), 0, f * FLOOR + 1, 0); rail.rotation.x = Math.PI / 2; }
    // Ceiling lights, so the floor below is not gloomy.
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; put(new THREE.BoxGeometry(.25, .08, 2.6), new THREE.MeshBasicMaterial({ color: 0xfff6dc }), Math.cos(a) * 7, f * FLOOR - .14, Math.sin(a) * 7).rotation.y = Math.PI / 2 - a; }
  }
  for (let i = 0; i < 12; i++) {
    const a = Math.PI / 2 + (i + .5) * Math.PI / 6;
    put(new THREE.CylinderGeometry(.25, .25, FLOOR * 3, 12), lambert(0xd5d8dc), Math.cos(a) * (RADIUS - .5), FLOOR * 1.5, Math.sin(a) * (RADIUS - .5));
  }
  // The far wall of the glass shaft, then the near one: one two-sided material would be looked up again twice a frame.
  const shaft = new THREE.CylinderGeometry(2.5, 2.5, FLOOR * 3 + 1.4, 32, 1, true);
  for (const side of [THREE.BackSide, THREE.FrontSide]) {
    put(shaft, new THREE.MeshLambertMaterial({ color: 0x9fd4ef, transparent: true, opacity: .22, side, depthWrite: false }), 0, FLOOR * 1.5 + .7, 0);
  }
  const car = put(new THREE.CylinderGeometry(2.2, 2.2, .2, 32), lambert(0xffd400), 0, .15, 0);
  g.userData.lift = car;
  // Solid base under the floor, and a concrete ramp down to the grass all the way round.
  put(new THREE.CylinderGeometry(RADIUS, RADIUS, y - low, 96, 1, true), lambert(0x5c6167), 0, -(y - low) / 2, 0);
  const ramp = new THREE.RingGeometry(RADIUS, APRON, 96, 8), p = ramp.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    // RingGeometry lies in x/y; lay it flat and follow the same slope the wheels use.
    const x = p.getX(i), z = -p.getY(i);
    p.setXYZ(i, x, world.heightAt(TOWER[0] + x, TOWER[1] + z) - y + .16, z);
  }
  ramp.computeVertexNormals();
  g.add(new THREE.Mesh(ramp, new THREE.MeshLambertMaterial({ color: 0x8f9498, side: THREE.DoubleSide })));
  joinStill(g, [car]);
  g.position.set(TOWER[0], y, TOWER[1]);
  return g;
}

export class Tower {
  constructor(roam) {
    this.roam = roam; this.open = false; this.floor = 0; this.height = 0; this.pick = 0; this.keys = new Set();
    const box = 'position:fixed;left:50%;bottom:calc(70px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:1002;display:none;'
      + 'padding:12px 18px;background:#0f1c17ee;color:#fff;border-radius:12px;font:600 15px system-ui;text-align:center;';
    // The lift's panel: what is on this floor, then buttons for a mouse or a finger (the keys still work).
    this.panel = document.createElement('div');
    this.panel.style.cssText = box + 'max-width:calc(100vw - 24px);box-sizing:border-box';
    this.label = document.createElement('div');
    this.label.style.cssText = 'white-space:pre-line;margin-bottom:8px';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:center;gap:6px';
    const button = (text, title, run) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = text; b.title = title; b.setAttribute('aria-label', title);
      b.style.cssText = 'min-width:44px;min-height:40px;padding:6px 12px;border:1px solid #f7cf78aa;border-radius:9px;background:#1d3329;color:#fff;font:700 14px system-ui;cursor:pointer;touch-action:manipulation';
      b.onclick = (e) => { e.stopPropagation(); run(); b.blur(); };
      row.append(b);
      return b;
    };
    this.floorButtons = [0, 1, 2].map((f) => button(String(f + 1), 'Floor ' + (f + 1), () => this.goFloor(f)));
    button('‹', 'Previous car', () => this.step(-1));
    button('›', 'Next car', () => this.step(1));
    button('Drive it', 'Drive this car', () => this.drive());
    button('Leave', 'Leave the lift', () => this.close());
    this.panel.append(this.label, row);
    // Near the lift: a prompt that is also a button, so a tap or a click calls the lift as G does.
    this.hint = document.createElement('button');
    this.hint.type = 'button';
    this.hint.style.cssText = box + 'border:1px solid #f7cf78aa;cursor:pointer;touch-action:manipulation';
    this.hint.onclick = () => { if (this.near && !this.open) this.start(); this.hint.blur(); };
    document.body.append(this.panel, this.hint);
    addEventListener('keyup', e => this.keys.delete(e.code));
    // Capture: while the lift is open its keys (Esc, 1-3, A/D, arrows, Enter) must not also pause the game,
    // pick a weapon or walk the player; the game's input skips keys whose default was prevented.
    addEventListener('keydown', e => {
      if (!this.open) {
        if (!e.repeat && e.code === 'KeyG' && this.near && !ignoreKey(this.roam, e)) { e.preventDefault(); this.start(); } // not also the fire kit's G
        return;
      }
      if (typing(e)) return;
      const used = ['KeyG', 'Escape', 'KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight', 'Digit1', 'Digit2', 'Digit3', 'Enter'].includes(e.code);
      if (!used) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'KeyG' || e.code === 'Escape') this.close();
      else if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.step(-1);
      else if (e.code === 'KeyD' || e.code === 'ArrowRight') this.step(1);
      else if (/^Digit[123]$/.test(e.code)) this.goFloor(Number(e.code.slice(5)) - 1);
      else if (e.code === 'Enter') this.drive();
    }, true);
    setInterval(() => this.tick(), 150);
  }

  /** The next (1) or previous (-1) car on this floor. */
  step(by) {
    const n = this.cars().length;
    this.pick = n ? (((this.pick + by) % n) + n) % n : 0;
    this.tick();
  }

  goFloor(floor) { this.floor = floor; this.pick = 0; this.tick(); }

  // Cars still standing on the chosen floor.
  cars() {
    const y = this.roam.world.heightAt(...TOWER) + this.floor * FLOOR;
    return [...this.roam.vehicles.values()].filter(v => v.id.startsWith('exotic:') && Math.abs(v.y - y) < 1.5 && Math.hypot(v.x - TOWER[0], v.z - TOWER[1]) < RADIUS);
  }

  tick() {
    const scene = this.roam.vviews?.group.parent;
    if (scene && !this.model) { this.model = building(towerBase(this.roam.world), this.roam.world.towerLow, this.roam.world); scene.add(this.model); }
    const p = this.roam.player;
    this.near = p.mode === 'foot' && Math.hypot(p.x - TOWER[0], p.z - TOWER[1]) < 6;
    const busy = screenBusy(this.roam);
    if (busy && this.open) this.close(); // the City menu or the phone closes the lift
    const touch = !!this.roam.input?.touch;
    const call = touch ? 'Tap for the lift' : 'Press G for the lift';
    if (this.hint.textContent !== call) this.hint.textContent = call;
    show(this.hint, this.near && !this.open && !busy);
    show(this.panel, this.open);
    if (!this.open) return;
    const list = this.cars(), v = list[this.pick % (list.length || 1)];
    const keys = touch ? '' : '\n1 2 3 floor   A / D car   Enter drive it   G leave';
    const text = `FLOOR ${this.floor + 1} of 3  ·  ${v ? v.id.slice(7).toUpperCase() : 'empty'}${keys}`;
    if (this.label.textContent !== text) this.label.textContent = text;
    this.floorButtons.forEach((b, f) => b.setAttribute('aria-pressed', String(f === this.floor)));
  }

  start() { this.open = true; this.floor = 0; this.pick = 0; this.height = 0; this.angle = null; this.roam.wantLock = false; this.roam.input.unlock(); }
  close() { this.open = false; this.roam.cam.fresh = true; if (this.model) this.model.userData.lift.position.y = .15; }

  async drive() {
    const list = this.cars(), v = list[this.pick % (list.length || 1)];
    if (!v) return;
    this.close();
    Object.assign(v, { x: EXIT[0], z: EXIT[1], heading: Math.PI, y: this.roam.world.heightAt(...EXIT), speed: 0 });
    await this.roam.teleport(EXIT[0] + 2.2, EXIT[1], Math.PI);
    // online, tell the relay I am at the exit first: a driver appearing 30 m from where I last stood is refused
    this.roam.net?.syncPosition?.();
    this.roam.enterVehicle({ id: v.id });
  }

  // Camera while in the lift: rides between floors and turns to the chosen car. Returns true while open.
  frame(dt) {
    if (!this.open) return false;
    this.roam.input.keys.clear();
    const base = this.roam.world.heightAt(...TOWER), cam = this.roam.camera;
    this.height += (this.floor * FLOOR - this.height) * Math.min(1, dt * 2.5);
    this.model.userData.lift.position.y = this.height + .15;
    const list = this.cars(), v = list[this.pick % (list.length || 1)];
    this.previewId = v?.id;
    const want = v ? Math.atan2(v.z - TOWER[1], v.x - TOWER[0]) : Math.PI / 2;
    this.angle = this.angle ?? want;
    this.angle += Math.atan2(Math.sin(want - this.angle), Math.cos(want - this.angle)) * Math.min(1, dt * 5);
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    cam.up.set(0, 1, 0);
    cam.position.set(TOWER[0] + c * 3.2, base + this.height + 2.5, TOWER[1] + s * 3.2);
    cam.lookAt(TOWER[0] + c * RING, base + this.height + .6, TOWER[1] + s * RING);
    this.roam.setRoamFov(68);
    return true;
  }
}
