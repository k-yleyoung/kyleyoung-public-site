// Grand River Cab: a real taxi for the phone. Booking sends a yellow cab from a few blocks away; it drives the
// streets on vehicle.js physics (keeping right, stopping at red lights and for traffic and people, the
// driving code the ambulance uses, ems-core.js) and pulls in at the kerb beside you. Walk up and press E to
// get in the back; it drives the route at city speed while the meter runs. After a few seconds you can skip
// the rest of the ride (the screen fades and you arrive), or press E to be let out early. The fare is charged
// to your card when you get out. C switches between the chase view and a cinematic roadside view.
//
// The cab is a roam vehicle with an NPC driver (like the homes agent's delivery truck), so it is drawn and is
// solid like any car; this module steers it and draws its roof sign, the driver and you in the back.
import * as THREE from 'three';
import { newVehicle, vehicleStep, VEHICLES, seatPosition } from './vehicle.js';
import { drive, backUp, cumulative, pointAt, offsetPath, kerbOffset, skirtKerb, headingOf } from './ems-core.js';
import { StopLines, Pool, gatherAround, roadRoute } from './ems-system.js';
import { taxiFare, money } from './phone-core.js';
import { h } from './hud-roam.js';
import { inSight } from './despawn-sight.js';

export const CAB = Object.freeze({
  name: 'Grand River Cab', kind: 'car', colour: 0xf3c41c,
  cap: 13.4, // m/s in town (30 mph)
  open: 17.9, // on the highway and main roads (40 mph)
  lane: 1.75, kerb: 3.0, // m right of the road centre line: driving, pulling in
  spawn: Object.freeze([150, 320]), // m from the caller
  wait: 90, // s at the kerb before giving up
  skipAfter: 4, // s riding before the ride can be skipped
  board: 5.5, // m from the cab to get in
  leave: 45, // s driving off before it is gone
});
const DRIVER_LOOK = [2, 4, 0, 1];
const MAJOR = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link']);
const P = [0, 0], Q = [0, 0];
const _v = new THREE.Vector3(), _t = new THREE.Vector3();

function signTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f7f1d8';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#1b1b1b';
  g.font = '900 44px Arial Black, Helvetica, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('TAXI', 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class CabRide {
  constructor(ph) {
    this.ph = ph;
    this.r = ph.r;
    this.state = null; // 'coming' | 'waiting' | 'riding' | 'leaving'
    this.v = null;
    this.route = null;
    this.dest = null;
    this.input = { throttle: 0, brake: 1, steer: 0, handbrake: false, desired: 0, left: 0 };
    this.opts = { cap: CAB.cap, stopAt: NaN, crawl: NaN, obstacles: null, halfLength: VEHICLES.car.length / 2, halfWidth: VEHICLES.car.width / 2,
      wheelbase: 2.7, maxSteer: 0.5, decel: 3.6, lateral: 3.0 };
    this.pool = new Pool();
    this.others = [];
    this.bodies = [];
    this.lights = { committed: -1, lastId: -1, lastRed: false };
    this.t = 0;
    this.metres = 0;
    this.stuck = 0;
    this.backing = 0;
    this.view = 'chase';
    this.camPos = new THREE.Vector3();
    this.camFresh = true;
    this.sign = null;
    this.hud = null;
    this.skipping = false;
    this.serial = 0;
    const safe = (fn) => (arg) => { try { fn(arg); } catch (err) { if (!this.faulted) { this.faulted = true; console.warn('Cab:', err); } } };
    this.r.on?.('tick', safe((dt) => this.tick(dt)));
    this.r.on?.('draw-people', safe((people) => this.drawPeople(people)));
    this.r.on?.('down', () => this.cancel('down'));
    this.r.on?.('busted', () => this.cancel('down'));
  }

  get riding() { return this.state === 'riding'; }
  get active() { return this.state === 'coming' || this.state === 'waiting' || this.state === 'riding'; }

  graph() { return this.r.systems?.police?.graph ?? null; }

  /** A road route between two points, kept to the right and pulling in at the end. */
  routeBetween(ax, az, bx, bz) {
    const found = roadRoute(this.graph(), ax, az, bx, bz);
    if (!found) return null;
    const path = skirtKerb(offsetPath(found.raw, kerbOffset(CAB.lane, CAB.kerb, 26)), this.r.parkedFleet?.inLane, 2 * this.opts.halfWidth);
    const cum = cumulative(path);
    return { path, cum, progress: 0, length: cum.at(-1) };
  }

  /**
   * Book a cab to `dest` ({name, pos}). Returns {ok, eta, message}. The fare is charged at the end of the ride.
   */
  book(dest) {
    const r = this.r, p = r.player;
    if (this.active) return { ok: false, message: 'A cab is already on its way to you.' };
    const g = this.graph();
    if (!g) return { ok: false, message: 'Dispatch can’t see the streets right now.' };
    const pick = g.nearest(p.x, p.z, true) ?? g.nearest(p.x, p.z);
    if (!pick || pick.d > 90) return { ok: false, message: 'We can’t get a cab to you there. Walk to a street and call again.' };
    // Start out of sight: a road 150-320 m away, behind the camera when possible.
    const cam = r.camera?.position, yaw = r.cam?.yaw ?? 0;
    const fx = Math.sin(yaw), fz = -Math.cos(yaw);
    let best = null;
    for (const s of g.nearbySamples(p.x, p.z, CAB.spawn[1])) {
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < CAB.spawn[0] || d > CAB.spawn[1]) continue;
      if (r.world?.buildingAt?.(s.x, s.z) || !(r.world?.inBounds?.(s.x, s.z) ?? true)) continue;
      const behind = cam ? ((s.x - cam.x) * fx + (s.z - cam.z) * fz < 0 ? 0 : 80) : 0;
      const score = Math.abs(d - 210) + behind;
      if (!best || score < best.score) best = { s, score };
    }
    if (!best) return { ok: false, message: 'No cabs are free near you right now.' };
    const route = this.routeBetween(best.s.x, best.s.z, pick.x, pick.z);
    if (!route || route.length > 900) return { ok: false, message: 'No cabs are free near you right now.' };
    pointAt(route.path, route.cum, 0, P);
    pointAt(route.path, route.cum, 6, Q);
    const id = `cab:${++this.serial}`;
    const v = newVehicle(CAB.kind, [P[0], P[1]], headingOf(Q[0] - P[0], Q[1] - P[1]), { id, colour: CAB.colour });
    v.y = r.world?.heightAt?.(P[0], P[1]) ?? 0;
    try { vehicleStep(v, {}, r.world, 1 / 60); } catch { /* settles next step */ }
    Object.assign(v, { driver: 'npc', moved: false, lights: true, cab: true });
    r.addVehicle?.(v) ?? r.vehicles?.set(id, v);
    this.v = v;
    this.route = route;
    this.dest = dest;
    this.pickup = [pick.x, pick.z];
    this.state = 'coming';
    this.t = 0;
    this.metres = 0;
    this.stuck = 0;
    this.lights.committed = -1;
    const eta = Math.round(route.length / (CAB.cap * 0.62) + 3);
    return { ok: true, eta, message: `A cab is ${Math.max(1, Math.round(eta / 60))} minute${eta > 90 ? 's' : ''} away. It’ll pull up at the kerb.` };
  }

  /** Neutralise walking and handle E (get in, get out), Space (skip) and C (view) while involved. Mutates `i`. */
  filter(i) {
    const r = this.r, p = r.player;
    if (this.state === 'waiting' && i.interact && p.mode === 'foot' && this.v && Math.hypot(p.x - this.v.x, p.z - this.v.z) < CAB.board) {
      i.interact = false;
      this.board();
      return;
    }
    if (this.state !== 'riding') return;
    if (i.interact) this.stopEarly();
    if ((i.jump || i.jumpHeld) && this.t > CAB.skipAfter && !this.skipping && this.route.length - this.route.progress > 80) this.skip();
    if (i.camera) {
      this.view = this.view === 'chase' ? 'cinema' : 'chase';
      this.anchor = null;
      this.camFresh = true;
      r.hud?.showNotice?.(this.view === 'cinema' ? 'Cinematic view' : 'Chase view', 1.1);
    }
    i.forward = 0; i.strafe = 0; i.run = false; i.jump = false; i.jumpHeld = false; i.interact = false; i.camera = false;
    i.aim = false; i.fire = false; i.firePressed = false; i.reload = false; i.greet = false; i.anotherTip = false;
  }

  board() {
    const r = this.r, v = this.v;
    this.ph.view.setFade(true, '');
    r.sfx?.('door', 0.7);
    setTimeout(() => {
      if (this.state !== 'waiting' || !this.v) { this.ph.view.setFade(false); return; }
      const route = this.routeBetween(v.x, v.z, this.dest.pos[0], this.dest.pos[1]);
      if (!route) {
        this.ph.view.setFade(false);
        this.ph.text(CAB.name, 'Sorry, the driver can’t find a way there. No charge.');
        this.leave();
        return;
      }
      this.route = route;
      this.state = 'riding';
      this.t = 0;
      this.metres = 0;
      this.view = 'chase';
      this.camFresh = true;
      v.protected = true; // nobody inside gets "hit" by the cab they ride in
      if (r.cam) { r.cam.yaw = v.heading; r.cam.pitch = 0.18; }
      this.glue();
      this.showMeter(true);
      setTimeout(() => this.ph.view.setFade(false), 250);
    }, 420);
  }

  /** Keep the player's (hidden) body in the back seat so the map, streaming and police follow the cab. */
  glue() {
    const r = this.r, a = r.avatar, v = this.v;
    if (!a || !v) return;
    const [sx, , sz] = seatPosition(v, 3);
    a.x = sx; a.z = sz;
    a.vx = 0; a.vz = 0;
    a.heading = v.heading;
    const p = r.player;
    p.x = sx; p.z = sz; p.heading = v.heading;
  }

  skip() {
    const r = this.r;
    this.skipping = true;
    this.ph.view.setFade(true, CAB.name + ' · ' + this.dest.name);
    setTimeout(async () => {
      if (this.state !== 'riding') { this.skipping = false; this.ph.view.setFade(false); return; }
      const route = this.route;
      const before = route.progress;
      route.progress = Math.max(route.progress, route.length - 70);
      this.metres += route.progress - before;
      pointAt(route.path, route.cum, route.progress, P);
      pointAt(route.path, route.cum, route.progress + 5, Q);
      const v = this.v;
      Object.assign(v, { x: P[0], z: P[1], heading: headingOf(Q[0] - P[0], Q[1] - P[1]), speed: 7, lat: 0 });
      v.y = r.world?.heightAt?.(v.x, v.z) ?? v.y;
      this.lights.committed = -1;
      this.camFresh = true;
      try { await r.teleport?.(P[0], P[1], v.heading); } catch (err) { console.error(err); }
      this.glue();
      if (r.cam) r.cam.yaw = v.heading;
      this.skipping = false;
      setTimeout(() => this.ph.view.setFade(false), 300);
    }, 750);
  }

  stopEarly() {
    if (this.state !== 'riding' || this.stopping) return;
    this.stopping = true;
    this.r.hud?.showNotice?.('The driver pulls over', 1.6);
  }

  arrive() {
    const r = this.r, v = this.v;
    const fare = taxiFare(this.metres);
    this.state = 'leaving';
    this.stopping = false;
    this.t = 0;
    // Out on the kerb side, behind the right rear door.
    const rx = Math.cos(v.heading), rz = Math.sin(v.heading);
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
    let x = v.x + rx * 1.7 - fx * 0.8, z = v.z + rz * 1.7 - fz * 0.8;
    if (r.env?.blocked?.(x, z, 0.4)) { x = v.x - rx * 1.7 - fx * 0.8; z = v.z - rz * 1.7 - fz * 0.8; }
    v.protected = false;
    this.showMeter(false);
    const a = r.avatar;
    if (a) { a.x = x; a.z = z; a.y = r.world?.heightAt?.(x, z) ?? a.y; a.vx = a.vz = 0; a.heading = v.heading; r.syncFromAvatar?.(); }
    if (r.cam) { r.cam.yaw = v.heading; r.cam.fresh = true; }
    r.sfx?.('door', 0.7);
    this.ph.chargeCab(fare, this.dest?.name ?? 'your stop');
    // Drive on and away.
    const g = this.graph();
    const ahead = [v.x + fx * 260, v.z + fz * 260];
    const node = g?.nearest(ahead[0], ahead[1], true);
    this.route = (node && this.routeBetween(v.x + fx * 6, v.z + fz * 6, node.x, node.z)) || { path: [[v.x, v.z], ahead], cum: [0, 260], progress: 0, length: 260 };
  }

  leave() {
    this.state = 'leaving';
    this.t = 0;
    this.showMeter(false);
    if (this.v) this.v.protected = false;
    const v = this.v;
    if (!v) return;
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
    const g = this.graph();
    const node = g?.nearest(v.x + fx * 260, v.z + fz * 260, true);
    this.route = (node && this.routeBetween(v.x + fx * 6, v.z + fz * 6, node.x, node.z)) || { path: [[v.x, v.z], [v.x + fx * 260, v.z + fz * 260]], cum: [0, 260], progress: 0, length: 260 };
  }

  cancel(why) {
    if (!this.state) return;
    if (this.state === 'riding') {
      const v = this.v;
      if (v) v.protected = false;
      this.showMeter(false);
      if (why !== 'down') this.ph.chargeCab(taxiFare(this.metres), 'where you got out');
    }
    if (this.state === 'coming' || this.state === 'waiting' || this.state === 'riding') this.leave();
  }

  remove() {
    if (this.v) this.r.vehicles?.delete(this.v.id);
    this.v = null;
    this.state = null;
    this.route = null;
    if (this.sign) this.sign.visible = false;
  }

  tick(dt) {
    const r = this.r;
    if (!this.state || r.paused || !(dt > 0) || dt > 0.5) return;
    const v = this.v;
    if (!v || !r.vehicles?.has(v.id) || v.driver !== 'npc') {
      // Taken over (someone jacked it) or removed.
      if (this.state === 'riding') this.showMeter(false);
      this.v = null; this.state = null;
      return;
    }
    this.t += dt;
    const p = r.player;
    if (v.wrecked || v.health < 25) {
      if (this.state === 'riding') this.arrive();
      else if (this.state !== 'leaving') { this.ph.text(CAB.name, 'Your cab was in an accident and can’t make it. No charge.'); this.leave(); }
    }
    if (this.state === 'coming' && (r.heatState?.level ?? 0) > 0) {
      this.ph.text(CAB.name, 'Our driver turned back: too much police activity. No charge.');
      this.leave();
    }
    if (this.state === 'waiting') {
      this.hold(dt);
      if (this.t > CAB.wait) { this.ph.text(CAB.name, 'Your driver waited but had to go. Call us again anytime.'); this.leave(); }
      else if ((this.hintIn = (this.hintIn ?? 0) - dt) <= 0 && Math.hypot(p.x - v.x, p.z - v.z) < 40) {
        this.hintIn = 6;
        r.hud?.showNotice?.(r.device === 'keys' ? 'Your cab is here · press E by the car to get in' : 'Your cab is here · interact by the car to get in', 3.2);
      }
      return;
    }
    // Gone once it has driven off, but never in plain view (despawn-sight.js), for at most five minutes.
    if (this.state === 'leaving' && (this.t > CAB.leave || Math.hypot(p.x - v.x, p.z - v.z) > 230)
        && (this.t > 300 || !inSight([{ x: p.x, z: p.z, heading: p.heading, view: r.cam?.yaw }], v.x, v.z))) { this.remove(); return; }
    // Driving.
    const route = this.route;
    const before = route.progress;
    const roadCap = this.majorAt(v) ? CAB.open : CAB.cap;
    const o = this.opts;
    o.cap = this.stopping ? Math.min(roadCap, 6) : roadCap;
    o.obstacles = gatherAround(r, v, this.pool, this.others, this.bodies, { skip: v, extra: this.ambulances() });
    o.stopAt = this.stopLines()?.redAhead(v, route, 60, this.lights) ?? NaN;
    if (this.stopping) o.stopAt = Math.min(Number.isFinite(o.stopAt) ? o.stopAt : Infinity, route.progress + 22 + this.opts.halfLength);
    const input = drive(route, v, o, this.input);
    const speed = Math.abs(v.speed || 0);
    if (this.backing > 0) {
      this.backing -= dt;
      this.step(v, backUp(input.steer, this._back ??= { throttle: 0, brake: 0, steer: 0, handbrake: false }), dt);
    } else {
      if (speed < 0.4 && input.desired > 2) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - 2 * dt);
      if (this.stuck > 5) { this.stuck = 0; this.backing = 1.4; }
      this.step(v, input, dt);
    }
    if (this.state === 'riding') { this.metres += Math.max(0, route.progress - before); this.glue(); this.updateMeter(); }
    const left = route.length - route.progress;
    const stopped = speed < 0.5;
    if (this.state === 'coming' && ((left < 2.5 && stopped) || (left < 18 && stopped && this.t > 3 && input.desired < 1))) {
      this.state = 'waiting';
      this.t = 0;
      this.hintIn = 0;
      this.ph.text(CAB.name, 'Your cab is outside. It’s the yellow car at the kerb.', null, { silent: !this.ph.isOpen });
      r.sfx?.('horn', 0.5, v);
    } else if (this.state === 'riding' && ((left < 2.5 && stopped) || (this.stopping && stopped && this.t > 1))) this.arrive();
  }

  step(v, input, dt) {
    try { vehicleStep(v, input, this.r.world, dt, this._stepOpts ??= { others: this.others, bodies: this.bodies }); } catch { /* next frame */ }
  }

  hold(dt) {
    const v = this.v;
    this.others.length = 0;
    this.bodies.length = 0;
    this.step(v, this._park ??= { throttle: 0, brake: 1, steer: 0, handbrake: true }, dt);
  }

  majorAt(v) {
    if ((this._majorIn = (this._majorIn ?? 0) - 1) > 0) return this._major;
    this._majorIn = 20;
    const g = this.graph();
    const near = g?.nearest(v.x, v.z);
    this._major = !!near && MAJOR.has(g.edges[near.edge]?.kind);
    return this._major;
  }

  ambulances() {
    const out = this._amb ??= [];
    out.length = 0;
    for (const u of this.r.ems?.units ?? []) out.push(u.v);
    return out;
  }

  stopLines() {
    const t = this.r.systems?.traffic;
    if (!t) return null;
    if (!this.stops || this.stops.traffic !== t) this.stops = new StopLines(t);
    return this.stops;
  }

  // ---------- the ride's view ----------

  /**
   * A roadside camera for the cinematic view: on the verge some way ahead along the route, a little above
   * head height, clear of buildings. Picked again once the cab has gone well past it.
   */
  pickAnchor(v) {
    const r = this.r, route = this.route;
    const ahead = Math.min(route.length, route.progress + 16 + 1.1 * Math.abs(v.speed || 0));
    pointAt(route.path, route.cum, ahead, P);
    pointAt(route.path, route.cum, Math.min(route.length, ahead + 4), Q);
    const h = headingOf(Q[0] - P[0], Q[1] - P[1]);
    const rx = Math.cos(h), rz = Math.sin(h);
    this.anchorSide = -(this.anchorSide || 1);
    for (const side of [this.anchorSide, -this.anchorSide]) {
      for (const off of [4.5, 3.2]) {
        const x = P[0] + rx * side * off, z = P[1] + rz * side * off;
        if (r.world?.buildingAt?.(x, z)) continue;
        const a = (this.anchor ??= new THREE.Vector3());
        a.set(x, (r.world?.heightAt?.(x, z) ?? v.y) + 1.5 + (this.serial % 3) * 0.35, z);
        return a;
      }
    }
    return null;
  }

  /** After the game camera: the chase or cinematic camera while riding. */
  camera(dt) {
    const r = this.r, cam = r.camera, v = this.v;
    if (!this.riding || !cam || !v) return;
    const c = r.cam;
    if (c) c.hideAvatar = true;
    let a = this.view === 'cinema' ? this.anchor : null;
    if (this.view === 'cinema') {
      // Gone well past the camera (or too far from it): cut to the next one ahead.
      const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
      const passed = a && ((a.x - v.x) * fx + (a.z - v.z) * fz < -9 || Math.hypot(a.x - v.x, a.z - v.z) > 45);
      if (!a || passed) a = this.pickAnchor(v);
    }
    if (a) {
      cam.position.copy(a);
      _t.set(v.x, v.y + 0.9, v.z);
      cam.lookAt(_t);
      this.camFresh = true;
    } else {
      // Mouse to look around; left alone it swings back behind the cab.
      if (c && (c.idle ?? 0) > 1.4) {
        const d = Math.atan2(Math.sin(v.heading - c.yaw), Math.cos(v.heading - c.yaw));
        c.yaw += d * Math.min(1, dt * 1.6);
      }
      const yaw = c?.yaw ?? v.heading;
      const pitch = Math.max(0.05, Math.min(0.7, c?.pitch ?? 0.18));
      const dist = 7.2;
      _t.set(v.x, v.y + 1.25, v.z);
      _v.set(v.x - Math.sin(yaw) * Math.cos(pitch) * dist, v.y + 1.25 + Math.sin(pitch) * dist + 0.6, v.z + Math.cos(yaw) * Math.cos(pitch) * dist);
      const k = this.camFresh ? 1 : 1 - Math.exp(-dt * 9);
      this.camPos.lerp(_v, k);
      if (this.camFresh) this.camPos.copy(_v);
      this.camFresh = false;
      cam.position.copy(this.camPos);
      cam.lookAt(_t);
    }
    cam.updateMatrixWorld();
  }

  /** The roof sign (lit at night), placed every frame while the cab exists. */
  render() {
    const r = this.r, v = this.v;
    if (!v || !r.scene) { if (this.sign) this.sign.visible = false; return; }
    if (!this.sign) {
      const tex = signTexture();
      const lit = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
      const shell = new THREE.MeshStandardMaterial({ color: 0xf1ead2, roughness: 0.5 });
      this.sign = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.26), [shell, shell, shell, shell, lit, lit]);
      this.sign.name = 'cab-sign';
      this.signLit = lit;
      r.scene.add(this.sign);
    }
    const s = this.sign;
    s.visible = r.player?.mode !== 'interior';
    const roof = (VEHICLES.car.height ?? 1.45) + 0.08;
    s.position.set(v.x - Math.sin(v.heading) * 0.15, v.y + roof, v.z + Math.cos(v.heading) * 0.15);
    s.rotation.set(v.pitch ?? 0, -v.heading, 0, 'YXZ');
    // Lit while it is for hire (coming to you), dark with a fare aboard.
    const night = r.visibleWeather?.night ?? 0;
    const k = this.state === 'riding' ? 0.45 : 0.7 + night * 0.9;
    this.signLit.color.setRGB(k, k, k);
  }

  drawPeople(people) {
    const r = this.r, v = this.v;
    if (!v || !people || r.player?.mode === 'interior') return;
    const [dx, dy, dz] = seatPosition(v, 0);
    const d = (this._driver ??= { id: 'cab-driver', look: DRIVER_LOOK, x: 0, y: 0, z: 0, heading: 0, anim: 'sit', t: 0 });
    d.x = dx; d.y = dy; d.z = dz; d.heading = v.heading; d.t = r.time;
    people.add(d);
    if (this.riding) {
      const [sx, sy, sz] = seatPosition(v, 3);
      const me = (this._me ??= { id: 'cab-rider', x: 0, y: 0, z: 0, heading: 0, anim: 'passenger', t: 0, look: null });
      Object.assign(me, r.wardrobe ?? {});
      me.id = 'cab-rider'; me.x = sx; me.y = sy; me.z = sz; me.heading = v.heading; me.anim = 'passenger'; me.t = r.time; me.look = r.cityLook ?? me.look;
      people.add(me);
    }
  }

  showMeter(on) {
    if (!on) { if (this.hud) this.hud.hidden = true; return; }
    if (!this.hud) {
      this.hudFare = h('strong', { text: '$0' });
      this.hudLeft = h('span', { text: '' });
      this.hudKeys = h('small', { text: '' });
      this.hud = h('div', { class: 'ph-meter', role: 'status' }, h('b', { text: CAB.name }), this.hudFare, this.hudLeft, this.hudKeys);
      document.body.append(this.hud);
    }
    this.hud.hidden = false;
    this.updateMeter(true);
  }

  updateMeter(force = false) {
    if (!this.hud || this.hud.hidden) return;
    if (!force && (this._meterIn = (this._meterIn ?? 0) - 1) > 0) return;
    this._meterIn = 10;
    const left = Math.max(0, this.route.length - this.route.progress);
    this.hudFare.textContent = money(taxiFare(this.metres));
    this.hudLeft.textContent = (left / 1609.34).toFixed(1) + ' mi to ' + (this.dest?.name ?? 'your stop');
    const keys = this.r.device === 'keys';
    this.hudKeys.textContent = this.t > CAB.skipAfter && left > 80 ? (keys ? 'Space skip ride · E get out · C view' : 'Jump: skip ride · Interact: get out') : (keys ? 'E get out · C view' : 'Interact: get out');
  }

  /** For tests and the evidence script. */
  stats() {
    const v = this.v;
    return { state: this.state, x: v ? Math.round(v.x) : null, z: v ? Math.round(v.z) : null, speed: v ? +(v.speed || 0).toFixed(1) : 0,
      left: this.route ? Math.round(this.route.length - this.route.progress) : null, metres: Math.round(this.metres), fare: taxiFare(this.metres), view: this.view };
  }
}
