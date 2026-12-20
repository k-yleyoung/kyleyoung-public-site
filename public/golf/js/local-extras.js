// Local-only: the Starship behind the Dale Drive house, and a repair and paint garage at Max Curnow.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VEHICLES } from './vehicle.js';

import { Launch } from './local-launch.js';
import { launchLevels, padSilhouette } from './launch-lod.js';

import { Roadster } from './local-roadster.js';

import { Tower } from './local-tower.js';

import { WorldTradeCenter } from './local-wtc.js';

import { airportModel, extendWorld } from './local-airport.js';

import { Planes } from './local-planes.js';
const EXOTICS_BASE = globalThis.document?.querySelector?.('meta[name="golf-exotics"]')?.content || '/golf/exotics/'; // set the meta tag to a bucket address to host the models elsewhere

export const ROCKET = [201, -493];
export const GARAGE = [295, 196];
// The open patch of floor in the workshop model, measured from the file (2.7 m clear all round).
const SPOT = { x: -2, z: -2, floor: .05 };
const PAINTS = ['#c8102e', '#ff6a00', '#ffd400', '#1faa4b', '#0a66ff', '#6a1fb5', '#ff4fa3', '#f4f4f4', '#8d939b', '#0b0b0d'];
const NOT_PAINT = /glass|window|tire|tyre|wheel|rim|brake|caliper|light|lamp|interior|seat|leather|mirror|chrome|grill|logo|badge|decal|carbon|plastic|rubber|shadow|engine|exhaust|disk|disc/i;

// The body shell: materials named like paint, else the biggest one that is not an obvious other part.
function paintMaterials(car) {
  const meshes = [];
  car.traverse(o => { if (o.isMesh) meshes.push(o); });
  const named = meshes.filter(o => /paint|body|coloured|colored|primary|exterior/i.test(o.material.name) && !NOT_PAINT.test(o.material.name));
  if (named.length) return named.map(o => o.material);
  const rest = meshes.filter(o => !NOT_PAINT.test(o.material.name) && !o.material.transparent)
    .sort((a, b) => b.geometry.getAttribute('position').count - a.geometry.getAttribute('position').count);
  return rest.slice(0, 1).map(o => o.material);
}

function repaint(car, hex) {
  car.userData.paint ??= paintMaterials(car).map(m => ({ m, map: m.map, colour: m.color.clone() }));
  for (const { m, map, colour } of car.userData.paint) {
    m.map = hex ? null : map;
    if (hex) m.color.set(hex); else m.color.copy(colour);
    m.needsUpdate = true;
  }
}

function sign(text) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#10261d'; g.fillRect(0, 0, 1024, 128);
  g.fillStyle = '#ffd86b'; g.font = 'bold 58px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 512, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(9, 1.15), new THREE.MeshBasicMaterial({ map: t }));
}

// A real building: three walls, a roof and a roll-up door facing the road (west).
function garage(y) {
  const g = new THREE.Group();
  const add = (w, h, d, x, py, z, colour, inside = false) => {
    const Material = inside ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new Material({ color: colour }));
    m.position.set(x, py, z); g.add(m); return m;
  };
  add(10, .06, 10, 0, .05, 0, 0x53575c, true);
  add(.3, 4.4, 10, 5, 2.2, 0, 0xb9bec4);                       // back wall
  for (const side of [-1, 1]) add(10.3, 4.4, .3, 0, 2.2, side * 5, 0xb9bec4);
  add(10.8, .4, 10.8, 0, 4.6, 0, 0x2b3137);                    // roof
  for (const side of [-1, 1]) add(.3, 3.4, 1.6, -5, 1.7, side * 4.2, 0xc8102e);
  add(.3, 1, 10, -5, 3.9, 0, 0xc8102e);                         // header over the door
  for (const z of [-2.6, 2.6]) add(7, .02, .2, 0, .09, z, 0xffd400, true);
  const s = sign('CURNOW GARAGE  ·  PRESS G');
  s.position.set(-5.18, 3.9, 0); s.rotation.y = -Math.PI / 2; g.add(s);
  const lamp = new THREE.PointLight(0xfff2dd, 30, 14); lamp.position.set(0, 3.9, 0); g.add(lamp);
  const door = add(.15, 3.4, 6.8, -5, 1.7, 0, 0x8b9299);
  g.position.set(GARAGE[0], y, GARAGE[1]);
  g.userData.door = door;
  return g;
}

export class Extras {
  constructor(roam) {
    this.roam = roam;
    this.colours = JSON.parse(localStorage.getItem('cta.paint') ?? '{}');
    this.painted = new Set();
    this.panel = document.createElement('div');
    this.panel.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:1002;display:none;padding:12px 14px;background:#0f1c17ee;border-radius:12px;color:#f3efe2;font:600 14px system-ui;text-align:center;white-space:nowrap';
    const button = (css, text, run) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = text;
      b.style.cssText = 'margin:4px;border:1px solid #fff6;border-radius:8px;cursor:pointer;' + css;
      b.onclick = () => { run(); b.blur(); };
      return b;
    };
    const title = document.createElement('div');
    title.textContent = 'Curnow Garage';
    const row = document.createElement('div');
    for (const hex of PAINTS) row.append(button(`width:30px;height:30px;background:${hex}`, '', () => this.paint(hex)));
    this.panel.append(title, button('padding:8px 18px;background:#1d3129;color:#fff', 'Repair', () => this.repair()),
      button('padding:8px 18px;background:#1d3129;color:#fff', 'Factory paint', () => this.paint(null)), row);
    this.hint = document.createElement('div');
    this.hint.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:1002;display:none;padding:10px 18px;background:#000c;color:#fff;border-radius:20px;font:700 16px system-ui';
    this.panel.append(button('padding:8px 18px;background:#c8102e;color:#fff', 'Drive out (G)', () => this.leave()));
    this.fade = document.createElement('div');
    this.fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:1001';
    document.body.append(this.panel, this.hint, this.fade);
    this.spin = 0; this.turn = new Set();
    addEventListener('keyup', e => this.turn.delete(e.code));
    addEventListener('keydown', e => {
      this.turn.add(e.code);
      if (e.repeat) return;
      if (this.inGarage && (e.code === 'KeyG' || e.code === 'Escape')) this.leave();
      else if (!this.inGarage && e.code === 'KeyG' && this.atDoor()) this.enter();
    });
    this.launch = new Launch(roam, this, ROCKET);
    this.roadster = new Roadster(roam);
    this.tower = new Tower(roam);
    this.wtc = new WorldTradeCenter(roam);
    this.wtc.init();
    this.planes = new Planes(roam);
    // Add the garage light before the first frame. Introducing a new
    // light count on the first timer tick invalidates the scene programs.
    this.addGarage();
    setInterval(() => this.tick(), 200);
  }

  addGarage() {
    const scene = this.roam.vviews?.group.parent;
    if (!scene || this.building) return;
    this.building = garage(this.roam.world.heightAt(...GARAGE));
    scene.add(this.building);
  }

  build() {
    const scene = this.roam.vviews?.group.parent;
    if (!scene || this.built) return;
    this.built = true;
    extendWorld(this.roam.world).then(ok => { if (ok) scene.add(airportModel(this.roam.world.course.bounds)); });
    this.addGarage();
    const rocket = this.rocket = new THREE.Group();
    rocket.add(padSilhouette());
    rocket.position.set(ROCKET[0], this.roam.world.heightAt(...ROCKET), ROCKET[1]);
    scene.add(rocket);
  }

  // Request the detailed stack before reaching its 380 m LOD threshold.
  // Keep the same transform and boarding state if it arrives during launch.
  loadStack() {
    const rocket = this.rocket;
    if (!rocket || this.stackRequested) return;
    const { x, z } = this.roam.player;
    if (Math.hypot(x - ROCKET[0], z - ROCKET[1]) > 600 && !this.launch.state) return;
    this.stackRequested = true;
    new GLTFLoader().load(EXOTICS_BASE + 'starship.glb', ({ scene: model }) => {
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const k = 60 / size.y;
      model.scale.setScalar(k);
      model.position.set(-mid.x * k, -box.min.y * k, -mid.z * k);
      model.traverse(o => { if (o.isMesh && 'metalness' in o.material) { o.material.metalness = Math.min(o.material.metalness, .35); o.material.roughness = Math.max(o.material.roughness, .4); } });
      const preview = rocket.children[0];
      rocket.add(launchLevels(model));
      rocket.remove(preview);
      preview.geometry.dispose();
      preview.material.dispose();
    }, undefined, e => console.warn('Keeping the launch pad model', e));
  }

  paint(hex) {
    const v = this.roam.myVehicle();
    if (!v) return;
    const name = /^exotic:(\w+)$/.exec(v.id)?.[1];
    if (name) {
      this.colours[name] = hex;
      localStorage.setItem('cta.paint', JSON.stringify(this.colours));
      this.painted.delete(name);
    } else if (hex) v.colour = parseInt(hex.slice(1), 16);
  }

  repair() {
    const v = this.roam.myVehicle();
    if (!v) return;
    v.health = VEHICLES[v.kind].health;
    v.wrecked = false;
    delete v.damageZone;
    this.roam.hud.toast('Car repaired. Pick a colour below.', 'good');
  }

  atDoor() {
    const v = this.roam.myVehicle();
    return !!v && v.kind !== 'heli' && Math.hypot(v.x - GARAGE[0], v.z - GARAGE[1]) < 22;
  }

  park(x) {
    const v = this.roam.myVehicle();
    if (v) Object.assign(v, { x, z: GARAGE[1], heading: -Math.PI / 2, speed: 0, lat: 0, steer: 0, pitch: 0, roll: 0, y: this.roam.world.heightAt(x, GARAGE[1]) });
  }

  enter() {
    this.inGarage = true; this.t = 0; this.spin = 2.4;
    this.repair();
    this.roam.wantLock = false; this.roam.input.unlock();
    this.loadInterior();
  }

  leave() {
    this.inGarage = false; this.inside = false;
    this.fade.style.opacity = 0;
    if (this.room) this.room.visible = false;
    this.park(GARAGE[0] - 10);
    this.roam.cam.fresh = true;
  }

  // The downloaded workshop sits high above the lot and is only shown while you are in it.
  loadInterior() {
    if (this.room) return;
    const room = this.room = new THREE.Group();
    room.visible = false;
    room.position.set(GARAGE[0], this.roam.world.heightAt(...GARAGE) + 600, GARAGE[1]);
    this.building.parent.add(room);
    new GLTFLoader().load(EXOTICS_BASE + 'garage-interior.glb', ({ scene }) => {
      const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const k = 16 / Math.max(size.x, size.z);
      scene.scale.setScalar(k);
      scene.position.set(-mid.x * k, -box.min.y * k, -mid.z * k);
      scene.traverse(o => { if (o.isMesh) { o.material.side = THREE.DoubleSide; if ('metalness' in o.material) o.material.metalness = Math.min(o.material.metalness, .3); } });
      room.add(scene);
      this.model = scene;
      this.floor = SPOT.floor;
      this.cast = null;
    }, undefined, e => console.error('garage interior failed', e));
    const lamp = new THREE.PointLight(0xfff4e0, 60, 25); lamp.position.set(0, 4, 0); room.add(lamp);
  }

  // Drive-in shot, fade, then an orbit camera in the workshop (A and D turn it).
  frame(dt) {
    if (!this.inGarage) return false;
    const v = this.roam.myVehicle();
    if (!v) { this.leave(); return false; }
    this.roam.input.keys.clear();
    this.t += Math.min(dt, .1);
    const cam = this.roam.camera, y = this.roam.world.heightAt(...GARAGE);
    cam.up.set(0, 1, 0);
    this.fade.style.opacity = this.t < 2.2 ? 0 : this.t < 2.8 ? (this.t - 2.2) / .6 : Math.max(0, 1 - (this.t - 2.8) / .6);
    if (this.t < 2.8) {
      const k = Math.min(1, this.t / 2.5), ease = k * k * (3 - 2 * k);
      this.park(GARAGE[0] - 11 + 11.3 * ease);
      v.speed = 0;
      cam.position.set(GARAGE[0] - 17, y + 3.4, GARAGE[1] + 6);
      cam.lookAt(GARAGE[0] - 3, y + 1, GARAGE[1]);
    } else {
      this.inside = true;
      this.spin += ((this.turn.has('KeyD') ? 1 : 0) - (this.turn.has('KeyA') ? 1 : 0)) * 1.4 * dt;
      const floor = this.room.position.y + (this.floor ?? 0);
      this.room.visible = true;
      const x = GARAGE[0] + SPOT.x, z = GARAGE[1] + SPOT.z;
      Object.assign(v, { x, z, y: floor, heading: -Math.PI / 2, speed: 0, lat: 0, steer: 0, pitch: 0, roll: 0 });
      // Pull the camera in when a wall or shelf is between it and the car.
      if (this.model && this.cast?.spin !== this.spin) {
        const from = new THREE.Vector3(x, floor + 1, z);
        const way = new THREE.Vector3(Math.cos(this.spin) * 5, 1.4, Math.sin(this.spin) * 5);
        const full = way.length();
        const hit = new THREE.Raycaster(from, way.normalize(), 0, full).intersectObject(this.model, true)[0];
        this.cast = { spin: this.spin, at: from.addScaledVector(way, Math.max(2.2, (hit?.distance ?? full) - .3)) };
      }
      if (this.cast) cam.position.copy(this.cast.at); else cam.position.set(x, floor + 2.4, z + 3);
      cam.lookAt(x, floor + .6, z);
    }
    this.roam.setRoamFov(70);
    return true;
  }

  // Keep cars out of the walls.
  collide(v, dt) {
    const hit = [-1.6, 0, 1.6].some(k => {
      const x = v.x + Math.sin(v.heading) * k - GARAGE[0], z = v.z - Math.cos(v.heading) * k - GARAGE[1];
      return (Math.abs(x - 5) < 1 && Math.abs(z) < 5.9) || (Math.abs(x) < 5.9 && Math.abs(Math.abs(z) - 5) < 1);
    });
    if (hit && this.safe?.id === v.id && (v.y - this.roam.world.heightAt(v.x, v.z)) < 4) {
      Object.assign(v, { x: this.safe.x, z: this.safe.z, heading: this.safe.heading, speed: -v.speed * .15, lat: 0 });
    } else this.safe = { id: v.id, x: v.x, z: v.z, heading: v.heading };
  }

  tick() {
    this.build();
    this.loadStack();
    // Cars load one at a time, so apply each saved colour once its model exists.
    for (const [name, car] of this.roam.vviews?.exotics?.cars ?? []) {
      if (this.painted.has(name)) continue;
      this.painted.add(name);
      if (name in this.colours) repaint(car, this.colours[name]);
    }
    const near = this.atDoor();
    this.panel.style.display = this.inside ? 'block' : 'none';
    this.hint.style.display = near && !this.inGarage ? 'block' : 'none';
    this.hint.textContent = 'Press G to enter the garage';
    // The door rolls up as you pull up.
    const door = this.building?.userData.door;
    if (door) { door.visible = !near || this.inGarage; }
  }
}
