// Local-only: the downloaded aircraft, parked on runway 14/32 at KCHT and flyable.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AIRPORT } from './local-airport.js';
import { Gps } from './local-gps.js';
const EXOTICS_BASE = globalThis.document?.querySelector?.('meta[name="golf-exotics"]')?.content || '/golf/exotics/'; // set the meta tag to a bucket address to host the models elsewhere

// Sizes and speeds are close to the real aircraft (m, m/s, m/s2). `at` is its own parking spot, `face` the way it points (degrees), toward the runway.
// The three jets park across the runway beside the airliners, clear of the air-show stands on the main apron (airport-ground-layout.js STANDS).
const FLEET = [
  { id: 'a380', name: 'Airbus A380', length: 72.7, yaw: Math.PI, takeoff: 72, top: 290, accel: 3.2, turn: .25, pitch: .25, at: [5001, 2725], face: 233.75 },
  { id: 'zeroe', name: 'Airbus ZEROe concept', length: 40, yaw: Math.PI, takeoff: 65, top: 220, accel: 3.6, turn: .35, pitch: .35, at: [5187, 2973], face: 233.75 },
  { id: 't38', name: 'T-38 Talon', length: 14.1, yaw: -Math.PI / 2, takeoff: 80, top: 380, accel: 8, turn: .85, pitch: .7, at: [5152, 2926], face: 233.75 },
  { id: 'mig21', name: 'MiG-21', length: 14.7, yaw: -Math.PI / 2, takeoff: 90, top: 600, accel: 9, turn: .7, pitch: .65, at: [5132, 2898], face: 233.75, only: 'MIG-21 master 1_10' },
  { id: 'gripen', name: 'Saab Gripen', length: 14.1, yaw: Math.PI / 2, takeoff: 68, top: 610, accel: 10, turn: 1, pitch: .85, at: [5111, 2870], face: 233.75 },
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// A long street sightline can put distant airport meshes in the frustum.
// Start fetching on approach, then submit each parked model only within
// visual range. The hysteresis keeps a circling camera from toggling it.
const APPROACH = 3200;
function parkedInView(plane, eye) {
  const range = clamp(plane.spec.length * 42, 950, 2350) + (plane.root.visible ? 180 : 0);
  return (plane.x-eye.x)**2 + (plane.z-eye.z)**2 < range*range;
}

const at = new THREE.Vector3();
// The lowest point of the model in every 2 m square of its footprint.
function underside(root) {
  const low = new Map(), v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    const P = o.isMesh && o.geometry.getAttribute('position');
    if (P) for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
      const key = Math.round(v.x / 2) + ',' + Math.round(v.z / 2);
      if (!low.has(key) || v.y < low.get(key).y) low.set(key, v.clone());
    }
  });
  return [...low.values()];
}

export class Planes {
  constructor(roam) {
    this.roam = roam; this.keys = new Set(); this.planes = []; this.flying = null; this.chute = null;
    this.gps = new Gps();
    const box = css => { const e = document.createElement('div'); e.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);z-index:1003;display:none;color:#fff;background:#000b;border-radius:10px;padding:9px 16px;font:600 14px ui-monospace,monospace;white-space:pre;text-align:center;' + css; document.body.append(e); return e; };
    this.hud = box('top:14px');
    this.hint = box('bottom:120px');
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('keydown', e => {
      this.keys.add(e.code);
      if (e.repeat) return;
      if (this.flying) {
        if (e.code === 'KeyE') this.leave();
        if (e.code === 'KeyR') this.park(this.flying);
        if (e.code === 'KeyJ') this.jump();
      } else if (this.chute) { if (e.code === 'KeyK') this.chute.open = true; }
      else if (e.code === 'KeyE' && this.near) this.board(this.near);
    });
    addEventListener('blur', () => this.keys.clear());
    setInterval(() => this.tick(), 150);
  }

  load() {
    const scene = this.roam.vviews?.group.parent;
    const ready = this.roam.world.airportReady;
    if (!scene || this.loaded) return;
    this.scene = scene; // The parachute can be deployed anywhere, even before the aircraft load.
    const eye = this.roam.camera.position;
    if (!ready || (eye.x-AIRPORT.x)**2 + (eye.z-AIRPORT.z)**2 > APPROACH**2) return;
    // airportReady is a promise: wait until the real ground heights are in before parking anything on them.
    // Wait once. The planes park inside the town's map, so they go out whether or not the country beyond loaded.
    if (!this.grounded) { if (!this.waiting) this.waiting = ready.then(() => { this.grounded = true; }, () => { this.grounded = true; }); return; }
    // Stagger model decoding instead of scheduling the whole fleet on one frame.
    this.loader ??= new GLTFLoader();
    this.pending ??= FLEET.slice();
    const spec = this.pending.shift();
    this.loaded = this.pending.length === 0;
    this.loader.load(EXOTICS_BASE + spec.id + '.glb', gltf => {
      const model = spec.only ? gltf.scene.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(spec.only)) ?? gltf.scene : gltf.scene;
      model.removeFromParent();
      const turned = new THREE.Group(); turned.add(model); turned.rotation.y = spec.yaw;
      let b = new THREE.Box3().setFromObject(turned);
      const size = b.getSize(new THREE.Vector3());
      const scaled = new THREE.Group(); scaled.add(turned); scaled.scale.setScalar(spec.length / size.z);
      b = new THREE.Box3().setFromObject(scaled);
      const mid = b.getCenter(new THREE.Vector3());
      scaled.position.set(-mid.x, -b.min.y, -mid.z);
      model.traverse(o => { if (o.isMesh && 'metalness' in o.material) { o.material.metalness = Math.min(o.material.metalness, .35); o.material.roughness = Math.max(o.material.roughness, .4); } });
      const root = new THREE.Group(); root.add(scaled); root.rotation.order = 'YXZ';
      const under = underside(root);
      const plane = { spec, root, under };
      this.park(plane);
      scene.add(root);
      this.planes.push(plane);
    }, undefined, e => console.error('plane failed', spec.id, e));
  }

  park(plane) {
    const [x, z] = plane.spec.at;
    Object.assign(plane, { x, z, y: this.ground(x, z), heading: plane.spec.face * Math.PI / 180, air: false, pitch: 0, bank: 0, speed: 0, throttle: 0 });
    this.place(plane);
    plane.root.visible = plane === this.flying || parkedInView(plane,this.roam.camera.position);
  }

  place(p) {
    p.root.position.set(p.x, p.y, p.z);
    p.root.rotation.set(p.pitch, -p.heading, -p.bank);
    // Raise the model until no part of its underside is in the ground (slopes, nose-up on the runway, banking).
    let lift = 0;
    for (const q of p.under) {
      at.copy(q).applyEuler(p.root.rotation);
      lift = Math.max(lift, this.ground(p.x + at.x, p.z + at.z) - (p.y + at.y));
    }
    p.root.position.y += lift;
  }

  tick() {
    this.load();
    const me = this.roam.player;
    this.near = null;
    let best = 11;
    for (const plane of this.planes) {
      plane.root.visible = plane === this.flying || parkedInView(plane,this.roam.camera.position);
      if (this.flying || this.chute || me.mode !== 'foot' || Math.abs(plane.y-me.y) >= 5) continue;
      const gap = Math.hypot(plane.x-me.x,plane.z-me.z) - plane.spec.length / 2;
      if (gap < best) { this.near = plane; best = gap; }
    }
    this.hint.style.display = this.near ? 'block' : 'none';
    if (this.near) this.hint.textContent = `Press E to fly the ${this.near.spec.name}`;
  }

  board(plane) {
    plane.root.visible = true;
    this.flying = plane; this.keys.clear(); this.near = null;
    this.hint.style.display = 'none';
    this.roam.wantLock = false; this.roam.input.unlock();
    const cam = this.roam.camera;
    this.far = cam.far; cam.far = 30000; cam.updateProjectionMatrix();
    this.hud.style.display = 'block';
    // Thin the haze so the country below can be seen.
    const fog = this.scene?.fog;
    if (fog && !this.fog) { this.fog = { far: fog.far, density: fog.density }; if (fog.far) fog.far *= 5; if (fog.density) fog.density *= .2; }
  }

  // Only on the ground and slow: you get out beside the wing.
  leave() {
    const p = this.flying;
    if (p.air || Math.abs(p.speed) > 8) return;
    this.flying = null; p.speed = 0; p.throttle = 0;
    this.finish();
    const out = p.spec.length / 2 + 4;
    this.roam.teleport(p.x + Math.cos(p.heading) * out, p.z + Math.sin(p.heading) * out, p.heading);
  }

  ground(x, z) { return this.roam.world.heightAt(x, z); }

  finish() {
    this.hud.style.display = 'none'; this.gps.hide();
    const cam = this.roam.camera; cam.far = this.far; cam.updateProjectionMatrix();
    const fog = this.scene?.fog;
    if (fog && this.fog) Object.assign(fog, this.fog.far != null ? { far: this.fog.far } : { density: this.fog.density });
    this.fog = null;
    this.roam.cam.fresh = true;
    this.roam.cam.hideAvatar = false;
  }

  // Keep the player under whatever is flying, so the town loads as you pass over it.
  carry(x, z) {
    const y = this.ground(x, z);
    Object.assign(this.roam.avatar, { x, z, y, stuck: false });
    Object.assign(this.roam.player, { x, z, y });
  }

  person() {
    if (this.diver) return this.diver;
    const g = this.diver = new THREE.Group(), canopy = g.userData.canopy = new THREE.Group();
    const part = (to, geo, colour, x, y, z) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: colour, side: THREE.DoubleSide })); m.position.set(x, y, z); to.add(m); return m; };
    part(g, new THREE.BoxGeometry(.5, .7, .3), 0xc89a2a, 0, 1.15, 0);
    part(g, new THREE.SphereGeometry(.17, 16, 12), 0xc99a77, 0, 1.68, 0);
    for (const s of [-1, 1]) { part(g, new THREE.BoxGeometry(.18, .8, .2), 0x22262d, s * .14, .4, 0); part(g, new THREE.BoxGeometry(.14, .65, .14), 0xc89a2a, s * .36, 1.3, 0).rotation.z = s * .7; }
    for (let i = 0; i < 7; i++) part(canopy, new THREE.SphereGeometry(3.4, 6, 8, i * Math.PI / 3.5, Math.PI / 3.6, 0, Math.PI / 3), i % 2 ? 0xffffff : 0xe8361f, 0, 3.2, 0).scale.set(1.35, .75, .8);
    for (const x of [-3.6, -1.2, 1.2, 3.6]) canopy.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(x, 4.6, 0)]), new THREE.LineBasicMaterial({ color: 0x222222 })));
    g.add(canopy); this.scene.add(g);
    return g;
  }

  startChute(x, y, z, heading, speed = 50) {
    if (!this.scene) return;
    const cam = this.roam.camera;
    this.far ??= cam.far; cam.far = 30000; cam.updateProjectionMatrix();
    this.hud.style.display = 'block';
    this.chute = { x, y, z, heading, speed: Math.min(60, speed * .3), vy: 0, open: false };
    this.person().visible = true;
  }

  jump() {
    const p = this.flying;
    if (p.y - this.ground(p.x, p.z) < 30) return;
    this.chute = { x: p.x, y: p.y, z: p.z, heading: p.heading, speed: Math.min(60, p.speed * .3), vy: 0, open: false };
    this.person().visible = true;
    this.flying = null; this.park(p);
  }

  fall(dt) {
    const c = this.chute, turn = this.held('KeyD', 'ArrowRight') - this.held('KeyA', 'ArrowLeft');
    c.heading += turn * 1.4 * dt;
    const want = c.open ? (this.held('KeyW', 'ArrowUp') ? 16 : this.held('KeyS', 'ArrowDown') ? 4 : 10) : (this.held('KeyW', 'ArrowUp') ? 40 : 12);
    c.speed += (want - c.speed) * Math.min(1, dt * 1.2);
    // Terminal velocity about 55 m/s falling, 5 m/s under the canopy.
    const drop = c.open ? -5 : -55;
    c.vy += c.open ? (drop - c.vy) * Math.min(1, dt * 2.5) : Math.max(drop - c.vy, -9.8 * dt);
    c.x += Math.sin(c.heading) * c.speed * dt; c.z -= Math.cos(c.heading) * c.speed * dt; c.y += c.vy * dt;
    const under = this.ground(c.x, c.z), height = c.y - under;
    this.carry(c.x, c.z);
    const d = this.person();
    d.position.set(c.x, c.y, c.z); d.rotation.set(c.open ? 0 : 1.2, -c.heading, 0, 'YXZ');
    d.userData.canopy.visible = c.open;
    const fx = Math.sin(c.heading), fz = -Math.cos(c.heading), cam = this.roam.camera;
    cam.up.set(0, 1, 0);
    cam.position.set(c.x - fx * 14, c.y + 6, c.z - fz * 14);
    cam.lookAt(c.x + fx * 6, c.y + 1, c.z + fz * 6);
    this.roam.setRoamFov(72);
    this.hud.style.display = 'block';
    this.hud.textContent = `${c.open ? 'PARACHUTE OPEN' : 'FREEFALL'}   ${Math.round(height * 3.281)} ft   ${Math.round(-c.vy * 2.237)} mph down\n${c.open ? 'W faster   S slower   A/D steer' : 'K open parachute   A/D steer'}`;
    this.gps.draw(c.x, c.z, c.heading);
    if (height <= 0) {
      const hard = c.vy < -15;
      this.chute = null; d.visible = false; this.finish();
      this.roam.teleport(c.x, c.z, c.heading);
      this.roam.hud.toast(hard ? 'SPLAT. Press K sooner next time.' : 'Landed.', hard ? undefined : 'good');
    }
    return true;
  }

  held(...codes) { return codes.some(c => this.keys.has(c)) ? 1 : 0; }

  // Camera and flight model. Returns true while you are flying.
  frame(dt) {
    const p = this.flying;
    if (!p && !this.chute) return false;
    this.roam.input.keys.clear();
    this.roam.cam.hideAvatar = true;
    dt = Math.min(dt, .1);
    if (this.chute) return this.fall(dt);
    const s = p.spec;
    p.throttle = clamp(p.throttle + (this.held('KeyW') - this.held('KeyS')) * 1.3 * dt, 0, 1);
    const turn = this.held('KeyD', 'ArrowRight') - this.held('KeyA', 'ArrowLeft');
    const nose = this.held('ArrowDown', 'Space') - this.held('ArrowUp', 'ShiftLeft', 'ShiftRight');
    const onGround = !p.air;
    // Thrust, drag that sets the top speed, and weight along the flight path.
    // Holding S at a standstill with no throttle backs up, so you can pull out of a tight spot.
    const backing = onGround && this.held('KeyS') && p.throttle === 0 && p.speed <= .2;
    p.speed += (s.accel * 1.25 * p.throttle - s.accel * (p.speed / s.top) ** 2 - (onGround ? .4 * Math.sign(p.speed) : 0) - 9.8 * Math.sin(p.pitch) * .35) * dt;
    if (backing) p.speed = Math.max(-4, p.speed - 3 * dt);
    else if (onGround && p.throttle === 0) p.speed -= Math.sign(p.speed) * Math.min(Math.abs(p.speed), (this.held('KeyS') || p.speed < 0 ? 7 : 0) * dt); // wheel brakes
    p.speed = clamp(p.speed, onGround ? -4 : 0, s.top);
    if (onGround) {
      p.heading += turn * clamp(p.speed / 8, -.95, .95) * dt * (p.speed > 40 ? .45 : 1.15);
      p.bank = 0;
      p.pitch = p.speed > s.takeoff * .82 ? clamp(p.pitch + nose * s.pitch * 1.35 * dt, 0, .35) : 0;
    } else {
      p.bank += (turn * 1.12 - p.bank) * Math.min(1, dt * 4.2);
      p.heading += p.bank * s.turn * 1.35 * dt;
      p.pitch = clamp(p.pitch + nose * s.pitch * 1.35 * dt, -1.25, 1.25);
    }
    // Too slow to stay up: the wings give out, the nose drops.
    const lift = clamp(p.speed / s.takeoff, 0, 1);
    let climb = p.speed * Math.sin(p.pitch) - (onGround ? 0 : (1 - lift) * 24);
    if (!onGround && lift < .8) p.pitch = Math.max(-.55, p.pitch - .45 * dt);
    p.x += Math.sin(p.heading) * Math.cos(p.pitch) * p.speed * dt;
    p.z -= Math.cos(p.heading) * Math.cos(p.pitch) * p.speed * dt;
    const under = this.ground(p.x, p.z);
    // On the wheels you follow the ground, bumps and all, until you rotate at flying speed.
    if (!p.air && p.speed >= s.takeoff && p.pitch >= .025) p.air = true;
    if (!p.air) p.y = under;
    else {
      p.y += climb * dt;
      if (p.y <= under) {
        p.y = under;
        if (climb < -22 || Math.abs(p.bank) > .85 || p.pitch < -.42) { this.roam.hud.toast('Crashed. Back to parking.'); this.park(p); }
        else if (climb <= 0) { p.air = false; p.pitch = 0; p.bank = 0; }
      }
    }
    this.place(p);
    this.carry(p.x, p.z);
    this.gps.draw(p.x, p.z, p.heading);
    const fx = Math.sin(p.heading), fz = -Math.cos(p.heading), back = 14 + s.length * 1.1;
    const cam = this.roam.camera;
    cam.up.set(0, 1, 0);
    cam.position.set(p.x - fx * back * Math.cos(p.pitch), Math.max(under + 2, p.y + s.length * .28 + 4 - Math.sin(p.pitch) * back), p.z - fz * back * Math.cos(p.pitch));
    cam.lookAt(p.x + fx * s.length * .5, p.y + s.length * .12, p.z + fz * s.length * .5);
    this.roam.setRoamFov(62 + Math.min(14, (p.speed / s.top) * 14));
    this.hud.textContent = `${s.name}   ${Math.round(p.speed * 1.944)} kt   ${Math.round((p.y - under) * 3.281)} ft   throttle ${Math.round(p.throttle * 100)}%   lift off at ${Math.round(s.takeoff * 1.944)} kt\n`
      + 'W/S throttle (hold S when stopped to back up)   A/D turn   Space or ↓ nose up   Shift or ↑ nose down   J jump out   R reset   E get out';
    return true;
  }
}
