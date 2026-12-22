// The airport's living side, owned by river-air.js: the parked fleet the player can board (airport-fleet.js), the air
// traffic overhead and at CHT (airport-air-traffic.js, drawn by airport-air-view.js), gunfire at aircraft, crashes
// through the shared damage and fire systems (airport-ground-crash.js crashLoads, fire-system.js), the burning wrecks
// they leave, the police after a stolen military jet, and the air traffic radio (on the flight strip in the air, as
// HUD notes near the field). Aircraft on the ground and their wrecks are solid to cars and to the player on foot
// (airport-solids.js, handed over through river-air.js). Stepped from roam.js's 'tick' event; nothing runs per frame
// away from what is near.
import * as THREE from 'three';
import { FLEET, aircraft } from './airshow-fleet.js';
import { AirportFleet, AIRPORT_CENTRE } from './airport-fleet.js';
import { AirTraffic, FIELD_Y, KINDS, onRunwayArea } from './airport-air-traffic.js';
import { AirTrafficView, LOOK } from './airport-air-view.js';
import { FlightFx } from './airport-ground-flightfx.js';
import { crashLoads, roofAt } from './airport-ground-crash.js';
import { WEAPONS } from './combat.js';
import { reportPoints } from './wanted.js';
import { VEHICLES } from './vehicle.js';
import { placeSolids, solidsNear, solidOwner, ramDamage, SOLID } from './airport-solids.js';

const SPEC = Object.fromEntries(FLEET.map((s) => [s.id, s]));
export const WRECK = Object.freeze({ burn: 110, smoulder: 260, clear: 1500, max: 4 });
/** Hit points of a parked aircraft (gunfire): light singles go quickly, the heavies take a while. */
export const frameHealth = (spec) => Math.round(90 + spec.span * 7);

/** A burnt-out airframe on the ground: flames for WRECK.burn seconds, then smoke, cleared once out of sight. */
class Wreck {
  constructor(life, at, specId, heading, scale = 1) {
    const spec = SPEC[specId] ?? SPEC.sky;
    const model = aircraft(spec, true);
    const char = (Wreck.char ??= new THREE.MeshLambertMaterial({ color: 0x2a2826 }));
    model.root.traverse((o) => { if (o.isMesh) { o.material = char; } });
    for (let i = 3; i < model.root.children.length; i++) model.root.children[i].visible = false;
    model.root.children[1].visible = model.root.children[2].visible = false;
    this.root = model.root;
    this.root.name = `wreck of ${spec.name}`;
    this.root.position.set(at[0], at[1] - 0.25, at[2]);
    this.root.rotation.set(0.05, -heading + 0.4, 0.12);
    this.root.scale.set(scale, scale * 0.6, scale * 0.85);
    this.flames = [];
    const n = Math.min(6, 2 + Math.round(spec.span / 10));
    for (let i = 0; i < n; i++) {
      const f = new THREE.Mesh(life.flameGeo, life.flameMat);
      f.position.set((Math.random() - 0.5) * spec.span * 0.5, 0.5, (Math.random() - 0.5) * spec.span * 0.5);
      this.root.add(f);
      this.flames.push(f);
    }
    this.x = at[0]; this.y = at[1]; this.z = at[2];
    this.span = spec.span * scale;
    this.model = spec.id; this.heading = heading - 0.4; this.scale = scale; this.n = ++Wreck.count;
    this.t = 0;
    this.carry = 0;
    life.group.add(this.root);
  }
  get burning() { return this.t < WRECK.burn; }
  step(dt, smoke, time) {
    this.t += dt;
    const burn = Math.max(0, 1 - this.t / WRECK.burn);
    for (let i = 0; i < this.flames.length; i++) {
      const f = this.flames[i];
      f.visible = burn > 0.02;
      const s = (0.6 + 0.4 * Math.sin(time * 23 + i * 1.7)) * (1.5 + this.span * 0.06) * Math.sqrt(burn);
      f.scale.set(s, s * 1.6, s);
    }
    const rate = burn > 0 ? 7 : this.t < WRECK.smoulder ? 1.2 : 0;
    this.carry += dt * rate;
    while (this.carry >= 1) {
      this.carry -= 1;
      const r = this.span * 0.25;
      smoke.spawn(this.x + (Math.random() - 0.5) * r, this.y + 1.5, this.z + (Math.random() - 0.5) * r, (Math.random() - 0.5) * 1.5, 3 + 3 * burn, (Math.random() - 0.5) * 1.5,
        burn > 0 ? 9 : 6, 2 + this.span * 0.05, 10 + this.span * 0.35 * (0.4 + burn), 0.5 * (0.3 + burn), 0, 1);
    }
  }
}

Wreck.count = 0;

export class AirportLife {
  constructor(r, air) {
    this.r = r;
    this.air = air;
    const terrain = (x, z) => { const h = r.world.terrainHeightAt?.(x, z); return Number.isFinite(h) ? h : r.world.heightAt?.(x, z) ?? FIELD_Y; };
    this.terrain = terrain;
    // falling aircraft meet roofs as well as the ground
    const fallTo = (x, z) => { const roof = roofAt(r.world, x, z, terrain); return Math.max(terrain(x, z), roof?.top ?? -Infinity); };
    this.fleet = new AirportFleet({ scene: r.scene, groundAt: terrain });
    this.traffic = new AirTraffic({ rng: Math.random, groundAt: fallTo });
    this.view = new AirTrafficView(r.scene, r.game?.sound);
    this.group = new THREE.Group();
    this.group.name = 'Aircraft wrecks';
    r.scene.add(this.group);
    this.flameGeo = new THREE.ConeGeometry(0.9, 3.2, 7).translate(0, 1.6, 0);
    this.flameMat = new THREE.MeshBasicMaterial({ color: 0xff7a22, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
    this.smoke = new FlightFx(r.scene, null);
    this.smoke.points.name = 'aircraft wreck smoke';
    this.wrecks = [];
    this.health = new Map(); // fleet frame id -> hit points left
    this.solids = []; // aircraft on the ground near the player as boxes, rebuilt every step (airport-solids.js)
    this.solidPool = Object.assign([], { n: 0 });
    this.me = { flying: false, x: 0, y: 0, z: 0, heading: 0, speed: 0, vy: 0, span: 11 };
    this.obstacles = [[0, 0, 0], [0, 0, 0]];
    this.focus = [0, 0];
    this.wind = [0, 0];
    this.ctx = { wind: this.wind, player: this.me, blockRunway: false, obstacles: this.obstacles, seen: (x, y, z, rad) => this.seen(x, y, z, rad), focus: this.focus };
    this.seenXZ = (x, z, rad) => this.seen(x, this.terrain(x, z) + 2, z, rad);
    this.frustum = new THREE.Frustum();
    this.m4 = new THREE.Matrix4();
    this.sphere = new THREE.Sphere();
    this.lines = [];
    this.lineAt = -1e9;
    this.time = 0;
  }

  /** In the camera's view and within 2.5 km. */
  seen(x, y, z, rad = 5) {
    const cam = this.r.camera.position;
    if (Math.hypot(x - cam.x, z - cam.z) > 2500) return false;
    this.sphere.center.set(x, y, z);
    this.sphere.radius = rad;
    return this.frustum.intersectsSphere(this.sphere);
  }

  /** The player's plane this step (river-air.js), or null on the ground. */
  flying(f, spec, y) {
    const me = this.me;
    if (!f) { me.flying = false; return; }
    me.flying = f.phase === 'cruise' || f.phase === 'final' || f.phase === 'rotate';
    me.x = f.x; me.y = y; me.z = f.z; me.heading = f.heading; me.speed = f.speed; me.vy = f.climb ?? 0; me.span = spec.span;
  }

  step(dt) {
    const r = this.r, cam = r.camera;
    this.time += dt;
    cam.updateMatrixWorld();
    this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.m4);
    const f = this.air.active ? this.air.state : null;
    if (f) { this.focus[0] = f.x; this.focus[1] = f.z; }
    else { const [x, z] = r.focusXZ?.() ?? [r.player.x, r.player.z]; this.focus[0] = x; this.focus[1] = z; }
    if (!f) this.me.flying = false;
    const w = r.visibleWeather ?? {};
    this.wind[0] = w.windX ?? 1.5; this.wind[1] = w.windZ ?? 0;
    // the runway is blocked by the player (on foot, in a car or on the wheels of a plane) or the car they left there
    const [px, pz] = this.focus;
    this.obstacles[0][0] = px; this.obstacles[0][1] = pz; this.obstacles[0][2] = f ? (this.air.spec?.span ?? 11) * 0.5 : 2.5;
    const v = r.myVehicle?.();
    this.obstacles[1][0] = v?.x ?? -1e6; this.obstacles[1][1] = v?.z ?? -1e6; this.obstacles[1][2] = 3;
    this.ctx.blockRunway = (!this.me.flying && onRunwayArea(px, pz, 25)) || false;
    this.scramble();
    this.traffic.step(dt, this.ctx);
    for (const e of this.traffic.takeEvents()) this.event(e);
    this.fleet.update(dt, this.focus, this.seenXZ);
    this.buildSolids();
    const night = r.visibleWeather?.night ?? 0;
    this.view.update(dt, this.traffic, cam, { night, viewport: r.renderer?.domElement?.height ?? 800, groundAt: this.terrain });
    this.stepWrecks(dt);
    this.stepRadio();
  }

  /**
   * The boxes cars and walkers meet this step: parked airframes, traffic on the ground, wrecks and the player's own
   * plane while it is on its wheels, all within a few hundred metres of the player.
   */
  buildSolids() {
    const list = this.solids, pool = this.solidPool, [fx, fz] = this.focus, R = 420;
    list.length = 0;
    pool.n = 0;
    const near = (x, z) => Math.abs(x - fx) < R && Math.abs(z - fz) < R;
    for (const f of this.fleet.book.frames) {
      if (f.state === 'parked' && near(f.x, f.z)) placeSolids(list, pool, f.id, f.spec.id, f.x, f.z, f.heading, this.terrain(f.x, f.z));
    }
    for (const p of this.traffic.planes) {
      if (!p.onGround || p.gone || !near(p.x, p.z)) continue;
      const [model, scale] = LOOK[p.kind] ?? [];
      if (model) placeSolids(list, pool, `air:${p.id}`, model, p.x, p.z, p.heading, p.y, scale);
    }
    for (const w of this.wrecks) if (near(w.x, w.z)) placeSolids(list, pool, `wreck:${w.n}`, w.model, w.x, w.z, w.heading, w.y - 0.25, w.scale * 0.9, SOLID.wreck);
    const f = this.air.active ? this.air.state : null;
    if (f && !this.me.flying && this.air.spec && near(f.x, f.z)) placeSolids(list, pool, 'me', this.air.spec.id, f.x, f.z, f.heading, this.terrain(f.x, f.z));
  }

  /** Aircraft solids a road vehicle can meet (vehicle.js `others`), by its height. */
  appendOthers(v, out) {
    if (this.solids.length && v) solidsNear(this.solids, v.x, v.z, VEHICLES[v.kind]?.height ?? 1.5, out);
    return out;
  }
  /** Aircraft solids near police units (`near(o)` from roam.js), at a patrol car's height. */
  appendSolids(out, near) {
    for (const o of this.solids) if (o.bottom - o.y < VEHICLES.police.height && near(o)) out.push(o);
    return out;
  }
  /** Parts of aircraft lower than head height near a walker: boxes for roam.js stepFoot. */
  footObstacles(a, out) {
    for (const o of this.solids) {
      const r = (o.length + o.width) / 2 + 2;
      if (o.bottom - o.y < SOLID.head && Math.abs(o.x - a.x) < r && Math.abs(o.z - a.z) < r) out.push(o);
    }
    return out;
  }

  /**
   * The player's car met an aircraft (roam.js 'hit' from the vehicle model, with the closing speed): the car took its
   * share on the impact path already; the aircraft takes damage by the car's speed and mass. A parked one is wrecked
   * like one shot to pieces, traffic on the ground goes up in flames, wrecks and the player's own plane take nothing.
   */
  rammed(e) {
    if (e?.weapon !== 'vehicle' || e.by !== 'me') return;
    const owner = solidOwner(e.id);
    if (!owner || owner === 'me' || owner.startsWith('wreck:')) return;
    const car = this.r.vehicles?.get?.(e.vehicleId);
    const dmg = ramDamage(e.speed, VEHICLES[car?.kind]?.mass ?? 1500);
    if (!(dmg > 0)) return;
    if (owner.startsWith('air:')) {
      const p = this.traffic.planes.find((q) => `air:${q.id}` === owner);
      if (p) this.traffic.hit(p, dmg, 'collision');
      return;
    }
    const f = this.fleet.frameById(owner);
    if (f?.state !== 'parked') return;
    const left = (this.health.get(f.id) ?? frameHealth(f.spec)) - dmg;
    this.health.set(f.id, left);
    if (left <= 0) this.destroyParked(f, 'ram');
  }

  /** A stolen military jet in the air draws a pair of fighters to look it over (once a theft, after a minute). */
  scramble() {
    const me = this.me, frame = this.air.active ? this.air.frame : null;
    if (!frame?.military || !me.flying || this.scrambled === frame.id || this.time - (this.stolenAt ?? 0) < 60) return;
    this.scrambled = frame.id;
    const lead = this.traffic.spawn('fighter', { bearing: Math.random() * 360, over: [me.x, me.z], before: 7000 });
    if (!lead) return;
    for (const p of this.traffic.planes) if (p === lead || p.leader === lead.id) p.y = Math.max(me.y + 120, FIELD_Y + 500);
    this.say(`${lead.callsign}, Kansas City Center, intercept the stolen ${frame.spec.name} near Chillicothe, weapons hold.`);
  }

  event(e) {
    if (e.type === 'radio') this.say(e.text);
    else if (e.type === 'crash') this.crashed(e);
    else if (e.type === 'collide') this.air.midair?.(e);
    else if (e.type === 'eject') this.say(`${e.callsign}: crew ${e.crew > 1 ? 'are' : 'is'} out, good chute${e.crew > 1 ? 's' : ''}.`);
  }

  /** An AI aircraft (or the debris of the player's) hit the ground or a roof: blows, fire, a wreck, the radio. */
  crashed(e) {
    const r = this.r;
    const [specId, scale] = e.kind === 'debris' ? [e.model, 1] : [LOOK[e.kind]?.[0] ?? 'sky', LOOK[e.kind]?.[1] ?? 1];
    // masses for the blast: the fleet type drawn at full size, the light single as N5807R, others by their span
    const spec = { id: e.kind === 'debris' ? e.model : e.kind === 'single' ? 'sky' : scale === 1 ? specId : e.kind, span: e.span ?? 12 };
    const roof = roofAt(r.world, e.x, e.z, this.terrain);
    const point = [e.x, e.y + 0.6, e.z];
    const hit = roof ? { kind: 'building', building: roof.building ?? roof.record ?? null, airport: roof.airport ?? null, point, parts: ['nose'] } : { kind: 'ground', point, parts: ['belly'] };
    const fake = { heading: e.heading, speed: e.speed ?? 60, climb: e.vy ?? -20 };
    try { crashLoads(fake, spec, hit); } catch (err) { console.error(err); }
    try {
      r.blaze?.pourAt?.(point, Math.min(400, 20 + (e.span ?? 12) * 6));
      r.blaze?.igniteAt?.(point, 1, null, 'flame');
    } catch (err) { console.error(err); }
    this.addWreck(point, specId, e.heading, scale);
    if (e.kind !== 'debris') this.say(e.crew ? `Chillicothe traffic, aircraft down ${this.where(e.x, e.z)}, no chute seen.` : `Chillicothe traffic, aircraft down ${this.where(e.x, e.z)}, crew ejected.`);
  }

  addWreck(point, specId, heading, scale = 1) {
    this.wrecks.push(new Wreck(this, point, specId, heading, scale));
    while (this.wrecks.length > WRECK.max) this.removeWreck(this.wrecks[0]);
  }
  removeWreck(w) {
    this.group.remove(w.root);
    w.root.traverse((o) => { if (o.geometry && o.geometry !== this.flameGeo && !o.geometry.userData.shared) o.geometry.dispose(); });
    this.wrecks.splice(this.wrecks.indexOf(w), 1);
  }
  stepWrecks(dt) {
    for (let i = this.wrecks.length - 1; i >= 0; i--) {
      const w = this.wrecks[i];
      w.step(dt, this.smoke, this.time);
      const far = Math.hypot(w.x - this.focus[0], w.z - this.focus[1]);
      if ((w.t > 20 && far > WRECK.clear) || (w.t > WRECK.smoulder && !this.seen(w.x, w.y + 2, w.z, w.span))) this.removeWreck(w);
    }
    if (this.wrecks.length) this.smokeUntil = this.time + 12;
    if (this.time < (this.smokeUntil ?? 0)) {
      this.smoke.uniforms.uViewport.value = this.r.renderer?.domElement?.height ?? 800;
      this.smoke.step(Math.min(dt, 0.1));
    }
  }

  /**
   * Gunfire at aircraft (roam.js 'fire'): a ray against each airframe in the weapon's reach (aircraft are big, so
   * two and a half times the weapon's range). Traffic smokes, catches fire and goes down; parked ones blow up.
   */
  shot(e) {
    const w = WEAPONS[e?.weapon];
    if (!w || w.melee || w.thrown || !e.origin || !e.dir) return;
    const [ox, oy, oz] = e.origin, [dx, dy, dz] = e.dir;
    const reach = Math.max(250, w.range * 2.5);
    const dmg = w.damage * (w.pellets ?? 1);
    const test = (x, y, z, rad) => {
      const t = (x - ox) * dx + (y - oy) * dy + (z - oz) * dz;
      if (t < 0 || t > reach) return -1;
      const qx = ox + dx * t - x, qy = oy + dy * t - y, qz = oz + dz * t - z;
      return qx * qx + qy * qy + qz * qz < rad * rad ? t : -1;
    };
    for (const p of this.traffic.planes) {
      if (p.stricken || KINDS[p.kind].cruiseLevel) continue;
      const scale = LOOK[p.kind]?.[1] ?? 1;
      const t = test(p.x, p.y + 1.5 * scale, p.z, p.span * scale * 0.32);
      if (t < 0) continue;
      this.traffic.hit(p, dmg * (t < w.near * 2 ? 1 : 0.7));
      this.r.reportHeat?.('shot', [ox, oz]);
    }
    for (const f of this.fleet.book.frames) {
      if (f.state !== 'parked') continue;
      if (Math.abs(f.x - ox) > reach || Math.abs(f.z - oz) > reach) continue;
      const y = this.terrain(f.x, f.z) + f.spec.height * 0.6;
      if (test(f.x, y, f.z, f.spec.span * 0.3) < 0) continue;
      const left = (this.health.get(f.id) ?? frameHealth(f.spec)) - dmg;
      this.health.set(f.id, left);
      if (left <= 0) this.destroyParked(f);
    }
  }

  /** A parked aircraft shot (or rammed) to pieces: the fuel goes up and a wreck is left; the stand refills later out of view. */
  destroyParked(frame, cause = 'shot') {
    const y = this.terrain(frame.x, frame.z);
    const point = [frame.x, y + 1, frame.z];
    try { crashLoads({ heading: frame.heading, speed: 0, climb: 0 }, frame.spec, { kind: 'ground', point, parts: ['fuel'] }); } catch (err) { console.error(err); }
    try { this.r.blaze?.pourAt?.(point, 60 + frame.spec.span * 4); this.r.blaze?.igniteAt?.(point, 1, null, 'flame'); } catch (err) { console.error(err); }
    this.fleet.book.lose(frame);
    this.health.delete(frame.id);
    this.addWreck(point, frame.spec.id, frame.heading);
    this.r.reportHeat?.(cause === 'ram' ? 'hitCar' : 'shot', [frame.x, frame.z]);
  }

  /**
   * The player took a guarded military jet: theft with an officer watching (the guard radios it at once), pushed to
   * a three-star response, and the field's radio calls it in.
   */
  stolen(frame) {
    const r = this.r, [x, z] = [frame.x, frame.z];
    this.stolenAt = this.time;
    try {
      // no car description for the lookout: the suspect is in an aircraft
      if (r.chase?.reportCrime) r.chase.reportCrime('carTheft', x, z, 4, { civilians: 2, officers: 1 }, { immediate: true });
      else r.reportHeat?.('theft', [x, z]);
      if (r.heatState && r.heatState.value < 72) {
        reportPoints(r.heatState, 72 - r.heatState.value, { protected: r.player?.protected, at: [x, z] });
        r.systems?.police?.noteIncident?.(r.playerId, [x, z]);
      }
    } catch (err) { console.error(err); }
    this.say(`Chillicothe traffic, unauthorized ${frame.spec.name} taxiing on the ramp, all aircraft hold your position.`);
    this.say('Police dispatch, theft of a military aircraft at the municipal airport, all units respond.');
  }

  where(x, z) {
    const [ax, az] = AIRPORT_CENTRE;
    const d = Math.hypot(x - ax, z - az);
    if (d < 1800) return 'on the airport';
    const b = Math.round(((Math.atan2(x - ax, -(z - az)) * 180) / Math.PI + 360) / 45) % 8;
    return `${(d / 1609).toFixed(0)} miles ${['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][b]} of the field`;
  }

  /** Queue a radio line: on the flight strip in the air, a HUD note on the ground within 5 km of the field. */
  say(text) {
    if (!text) return;
    this.lines.push(text);
    if (this.lines.length > 4) this.lines.shift();
  }
  stepRadio() {
    if (!this.lines.length || this.time - this.lineAt < 4.5) return;
    const text = this.lines.shift();
    this.lineAt = this.time;
    this.last = text;
    if (this.air.active) this.air.display?.radio?.(text);
    else if (Math.hypot(this.focus[0] - AIRPORT_CENTRE[0], this.focus[1] - AIRPORT_CENTRE[1]) < 1500) this.r.hud?.toast?.(`Radio · ${text}`);
  }

  dispose() {
    this.fleet.dispose();
    this.view.dispose();
    for (const w of [...this.wrecks]) this.removeWreck(w);
    this.smoke.dispose();
    this.r.scene.remove(this.group);
  }
}
