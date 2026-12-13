import * as THREE from 'three';
import { FLEET, aircraft, disposeAircraft } from './airshow-fleet.js';
import { FAMILY_PLANE, boardingCandidate, fieldLevel, groundLevel, municipalField, project, shadow, taxiStart } from './municipal-ramp.js';
import { takeoff, fly, flightControls } from './airshow-pilot.js';
import { instruments, airSound } from './flight-instruments.js';
import { pedestrianAnimation, pedestrianLook } from './peds.js';
import { VEHICLES } from './vehicle.js';
import { SURFACE } from './config.js';
import { FlightFx } from './airport-ground-flightfx.js';
import { crashLoads, crashProbe, thrownClear } from './airport-ground-crash.js';

export const SIGHTS = [
  [1550, 1900, 'East Side'],
  [168, 1730, 'Courthouse Square'],
  [-1150, 1250, 'West Side'],
  [-785, 186, 'Fairview'],
  [-353, -875, 'North Fair'],
  [680, -1210, 'North Washington'],
  [899, -178, 'Waters Edge'],
  [650, 995, 'East neighborhoods'],
  [580, 2090, 'Rail district'],
  [189, 3410, 'South Washington'],
  [830, 3690, 'International Road'],
  [1750, 3132, 'Industrial park'],
];
const circuit = new THREE.CatmullRomCurve3(
  SIGHTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
  true
);
circuit.arcLengthDivisions = 1600;
export const CIRCUIT_LENGTH = circuit.getLength();
const { clamp, damp } = THREE.MathUtils;
const bearing = (x, z) => Math.atan2(x, -z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function station(dist, side) {
  const t = (((dist / CIRCUIT_LENGTH) % 1) + 1) % 1;
  const p = circuit.getPointAt(t),
    v = circuit.getTangentAt(t);
  return { x: p.x - v.z * side, z: p.z + v.x * side, heading: bearing(v.x, v.z) };
}
export function departure() {
  return {
    ...station(0, 0),
    along: 0,
    speed: 74,
    side: 0,
    lateral: 0,
    altitude: 205,
    climb: 0,
    bank: 0,
    pitch: 0.012,
    orbit: 0,
    orbitHold: 0,
    view: 0,
    lap: 0,
  };
}
// The captain keeps forward speed and follows the municipal sightseeing loop.
// The player flies across a corridor, controls climb and can orbit the aircraft.
export function pilot(f, dt, input) {
  const [steer, lift] = flightControls(f, dt, input);
  const speed = f.tour?.speed ?? 74;
  f.climb = damp(f.climb, lift * (f.tour?.climb ?? 16), 2.5, dt);
  f.altitude = clamp(f.altitude + dt * f.climb, 117, 380);
  if (f.altitude === 117 || f.altitude === 380) f.climb = 0;
  f.speed = damp(f.speed, speed - f.climb * 0.41, 1.4, dt);
  f.along += f.speed * dt;
  if (f.along >= CIRCUIT_LENGTH) {
    f.along -= CIRCUIT_LENGTH;
    f.lap++;
  }
  f.lateral = damp(f.lateral, steer * 24 * clamp((175 - Math.sign(steer) * f.side) / 55, 0, 1), 1.85, dt);
  f.side = clamp(f.side + f.lateral * dt, -175, 175);
  const here = station(f.along, f.side),
    next = station(f.along + 60, f.side);
  const ahead = wrap(next.heading - here.heading);
  const turn = clamp(Math.atan((f.speed * f.speed * ahead) / (60 * 9.81)), -0.54, 0.54);
  f.bank = damp(f.bank, clamp(turn + 0.29 * (steer - f.lateral / 24), -0.68, 0.68), 1.7, dt);
  f.pitch = damp(f.pitch, 0.012 + Math.atan2(f.climb, f.speed), 2.6, dt);
  f.heading = here.heading + Math.atan2(f.lateral, f.speed);
  f.x = here.x;
  f.z = here.z;
  return f;
}

export class RiverAir {
  constructor(r) {
    this.r = r;
    this.active = false;
  }
  available() {
    const r = this.r;
    return (
      r.player.mode === 'foot' &&
      !r.boat?.active &&
      !r.boat?.pending &&
      !r.town.state.active &&
      !r.town.heist?.run &&
      !r.teeFavor?.active &&
      !r.streetJobs?.active &&
      !r.circuit?.active &&
      !r.heatState?.level &&
      !!r.world.course.outerSouthAtlas
    );
  }
  // N5807R waits in its hangar bay at the airport: walk up to the pilot's door and press E to taxi out (municipal-ramp.js).
  candidate(p) {
    return this.active || !this.available() ? null : boardingCandidate(p, this.r.world);
  }
  board() {
    this.start(FLEET[0], true, true);
  }
  /** Optional landing assist (B in flight, or the Assist button): holds the centre stripe on final. Remembered. */
  get assist() {
    if (this._assist === undefined) {
      try { this._assist = globalThis.localStorage?.getItem('cta-landing-assist') === '1'; } catch { this._assist = false; }
    }
    return this._assist;
  }
  toggleAssist() {
    this._assist = !this.assist;
    try { globalThis.localStorage?.setItem('cta-landing-assist', this._assist ? '1' : '0'); } catch { /* private mode */ }
    if (this.state) this.state.assist = this._assist;
    this.r.hud.toast(this._assist ? 'Landing assist on' : 'Landing assist off');
  }
  start(spec = FLEET[0], manual = false, hangar = false) {
    if (this.active || !this.available()) return;
    const r = this.r;
    r.town.close();
    this.spec = spec;
    this.state = manual ? takeoff(spec) : { ...departure(), speed: spec.speed, tour: spec };
    if (manual && hangar) Object.assign(this.state, taxiStart());
    this.state.assist = this.assist;
    this.ground = (x, z) => r.world.terrainHeightAt(x, z);
    this.fx = manual ? new FlightFx(r.scene, r.game.sound) : null;
    this.group = new THREE.Group();
    this.bird = aircraft(spec, false);
    this.gear = manual && spec.id !== 'sky' ? aircraft(spec, true) : this.bird;
    this.group.add(this.bird.root);
    if (this.gear !== this.bird) this.group.add(this.gear.root);
    if (manual) {
      this.field = municipalField(spec, this.ground);
      this.shade = shadow(this.gear);
      this.group.add(this.field, this.shade);
    }
    this.ambient = r.scene.getObjectByName('Grand River Air · municipal flyover');
    if (this.ambient) this.ambient.visible = false;
    this.parked = spec.id === 'sky' ? r.scene.getObjectByName(FAMILY_PLANE) : null;
    if (this.parked) this.parked.visible = false;
    r.scene.add(this.group);
    this.display = instruments(this, SIGHTS);
    this.audio = airSound(r.game.sound, spec);
    r.wantLock = false;
    r.input.unlock();
    r.input.keys.clear();
    r.hud.visible = false;
    r.touch?.setMode('vehicle', 'Return', 'plane');
    r.touch?.setCombat({ show: false });
    r.touch?.showButton('horn', false);
    r.updateCityAudio(null, false);
    this.active = true;
  }
  end(reason = null) {
    if (!this.active) return;
    this.active = false;
    const r = this.r;
    r.scene.remove(this.group);
    disposeAircraft(this.group);
    this.fx?.dispose();
    this.fx = null;
    this.field = this.shade = this.group = this.bird = this.gear = null;
    this.audio?.stop();
    this.audio = null;
    if (this.ambient) this.ambient.visible = true;
    if (this.parked) this.parked.visible = true;
    this.display.remove();
    r.input.keys.clear();
    r.touch?.release();
    r.hud.visible = true;
    r.cam.fresh = true;
    r.hud.toast(reason === 'crash' ? `${this.spec?.name ?? 'The plane'} went down` : 'Back in Chillicothe');
  }
  /**
   * The plane met a building or the ground (airport-ground-crash.js): the flight ends, the pilot is thrown clear on
   * the ground beside the wreck, the airframe's energy goes into the wall and the fuel goes up (destruction and fire
   * take it from there), and the pilot does not walk away from it.
   */
  crash(hit) {
    const r = this.r, f = this.state, spec = this.spec;
    const [x, z] = thrownClear(f, hit, r.world);
    this.end('crash');
    r.teleport?.(x, z, f.heading)?.catch?.(() => {});
    const loads = crashLoads(f, spec, hit);
    r.blaze?.igniteAt?.(hit.point, 1);
    r.damage?.(500, 'crash', hit.point);
    this.lastCrash = { kind: hit.kind, parts: hit.parts, point: hit.point, building: hit.building?.id ?? hit.airport ?? null, energy: loads.energy, blast: loads.blast,
      broke: !!(loads.impact?.building?.broke), at: [x, z] };
    r.emit?.('plane-crash', this.lastCrash);
  }
  step(dt, i) {
    const r = this.r;
    if (i.interact || i.pause || r.hud.overlayOpen || r.socialOpen || r.player.mode !== 'foot') return this.end();
    const f = this.state;
    if (f.spec && i.horn) this.toggleAssist();
    if (f.spec) fly(f, dt, i);
    else pilot(f, dt, i);
    if (f.spec) {
      const hit = crashProbe(f, this.spec, r.world, this.ground);
      if (hit?.kind === 'touchdown') {
        // flown down by hand onto runway 14/32: wheels on, score the centreline, roll out ahead
        Object.assign(f, { phase: 'brake', free: true, altitude: 0, climb: 0, score: Math.max(0, Math.round(100 - 5.7 * Math.abs(hit.runway.offset))) });
      } else if (hit) return this.crash(hit);
    }
    this.audio?.update(f);
    r.systems.update(dt, r.systems.authority === 'host' ? r.systemsContext() : { idle: r.vehicles.values() });
  }
  // The town keeps moving under the plane: pedestrians, other players and their cars, traffic and police are drawn
  // live around it (the pilot is in the cockpit, so the local avatar is the one person left out).
  drawStreets(fx, fz, night) {
    const r = this.r, people = r.people, cars = r.vviews;
    if (people) {
      people.begin(r.time, r.camera.position, { tier: r.tier, rain: r.visibleWeather?.rain, reducedMotion: r.reducedMotion?.matches });
      for (const q of r.systems.peds.peds) {
        if (q.state === 'gone' || Math.abs(q.x - fx) > 160 || Math.abs(q.z - fz) > 160) continue;
        people.add({ id: q.id, civilian: true, x: q.x, y: Number.isFinite(q.y) ? q.y : r.world.heightAt(q.x, q.z), z: q.z, heading: q.heading,
          vx: q._vx, vz: q._vz, staticPose: Math.hypot(q.x - fx, q.z - fz) > 70, anim: pedestrianAnimation(q), t: r.time + q.id * 0.37, look: pedestrianLook(q) });
      }
      for (const d of r.systems.traffic.walkers ?? []) {
        if (Math.abs(d.x - fx) > 160 || Math.abs(d.z - fz) > 160) continue;
        people.add({ id: d.id, x: d.x, y: r.world.heightAt(d.x, d.z), z: d.z, heading: d.heading, anim: d.anim, t: r.time, look: d.look });
      }
      r.emit('draw-people', people); // other players (roam-net.js)
      people.end();
    }
    if (!cars) return;
    const lights = night > 0.35;
    cars.begin(r.camera.position);
    for (const u of r.vehicles.values()) {
      if (Math.abs(u.x - fx) > 450 || Math.abs(u.z - fz) > 450) continue;
      cars.add({ kind: u.kind, x: u.x, y: u.y, z: u.z, heading: u.heading, pitch: u.pitch, roll: u.roll, steer: u.steer, speed: u.speed,
        signal: u.remote ? u.remoteSignal : 0, colour: u.colour, trimId: u.trimId, damageZone: u.damageZone, glassBroken: u.glassBroken,
        health: u.health, maxHealth: VEHICLES[u.kind]?.health, wrecked: u.wrecked, burning: u.burning, burnt: u.burnt, rotor: u.rotor, lights: lights && !!u.driver && u.kind !== 'heli', id: u.id });
    }
    for (const c of r.systems.traffic.cars) {
      if (Math.abs(c.x - fx) > 450 || Math.abs(c.z - fz) > 450) continue;
      cars.add({ kind: c.kind, x: c.x, y: c.y ?? r.world.heightAt(c.x, c.z), z: c.z, heading: c.heading, speed: c.speed, signal: c.indicator ?? 0,
        braking: c.braking, lights: lights || c.flashing, colour: c.color, id: `traffic:${c.id}`, damageZone: c.damageZone, health: c.health,
        maxHealth: c.maxHealth, wrecked: c.wrecked });
    }
    for (const u of r.systems.police.units) {
      const pv = u.vehicle;
      if (Math.abs(pv.x - fx) > 450 || Math.abs(pv.z - fz) > 450) continue;
      cars.add({ kind: pv.kind ?? 'police', x: pv.x, y: pv.y, z: pv.z, heading: pv.heading, pitch: pv.pitch, roll: pv.roll, steer: pv.steer, speed: pv.speed,
        damageZone: pv.damageZone, health: pv.health, maxHealth: VEHICLES[pv.kind ?? 'police']?.health, wrecked: pv.wrecked, burning: pv.burning, burnt: pv.burnt, siren: u.siren, lights: true, id: u.id });
    }
    cars.end(r.time);
  }
  render(dt) {
    const { state: f, r, spec } = this,
      { camera } = r;
    const still = r.reducedMotion?.matches;
    const bank = still ? f.bank * 0.32 : f.bank;
    const height = f.spec ? fieldLevel(f, this.ground) : 235;
    const y = height + f.altitude + spec.height;
    const landing = f.spec && f.altitude < 42;
    const model = landing ? this.gear : this.bird,
      plane = model.root;
    this.gear.root.visible = this.bird.root.visible = false;
    plane.visible = f.view === 0 || f.view === 3;
    // Rotate around the mass of the body, not the ground under the tyres.
    plane.rotation.set(f.pitch, -f.heading, -bank, 'YXZ');
    plane.position.set(0, -spec.height, 0).applyQuaternion(plane.quaternion);
    plane.position.x += f.x;
    plane.position.y += y;
    plane.position.z += f.z;
    if (this.field) {
      this.field.visible = f.x > 1650;
      this.shade.visible = landing && f.view !== 2;
      if (this.shade.visible) {
        this.shade.material.color.setHex(0x21252b);
        project(this.shade, model, groundLevel(f.x, f.z, this.ground) - 0.03);
      }
    }
    if (f.view === 1) {
      camera.position.set(f.x, y + spec.height * 0.36, f.z);
      camera.rotation.set(f.pitch - 0.047, -f.heading - THREE.MathUtils.clamp(f.orbit, -1.33, 1.33), -bank, 'YXZ');
    } else if (f.view === 3) {
      const d = spec.span;
      const reach = Math.max(0.79, 1.04 / camera.aspect) * (spec.id === 'dart' ? 1.48 : 1);
      const wingtip = plane.localToWorld(new THREE.Vector3(d * reach, spec.height + d * 0.122, d * 0.132));
      camera.position.copy(wingtip);
      camera.lookAt(
        plane.localToWorld(
          new THREE.Vector3(d * 0.028, spec.height - d * 0.018, d * (0.056 + Math.sin(f.orbit) * 0.66))
        )
      );
    } else if (f.view === 2) {
      const a = f.heading + f.orbit;
      camera.position.set(f.x - Math.sin(a) * 28, y + 63, f.z + Math.cos(a) * 28);
      camera.lookAt(f.x + Math.sin(a) * 31, y - 72, f.z - Math.cos(a) * 31);
    } else {
      const a = f.heading + f.orbit,
        d = spec.span * (spec.id === 'dart' ? 1.99 : 1.53) * Math.max(1, 1.27 / camera.aspect);
      const above = d * (0.241 + 0.139 * THREE.MathUtils.smoothstep(f.altitude, 0, 100));
      camera.position.set(f.x - Math.sin(a) * d, y + above, f.z + Math.cos(a) * d);
      camera.lookAt(f.x + Math.sin(a) * d * 0.16, y + f.pitch * d * 0.38, f.z - Math.cos(a) * d * 0.16);
    }
    r.updateWeatherView(dt, null);
    const night = r.visibleWeather.night || 0;
    this.display.update(f, spec, night, still);
    // with the engine running on the ground the prop shows its blur disc even at idle; before the catch it only turns
    const power = f.power ?? 0.81, shown = f.engine === undefined ? power : f.engine > 0.3 ? Math.max(power, 0.24) : Math.min(power, 0.1);
    model.update(f.angle ?? r.time * 25, shown, night, still, r.time);
    this.fx?.update(dt, f, spec, { groundAt: this.ground, paved: this.paved ??= (x, z) => { const k = r.world.surfaceAt?.(x, z); return k === SURFACE.PATH || k === SURFACE.ROAD; },
      night, viewport: r.renderer.domElement?.height ?? 800 });
    r.updateHeadlights(null, 0, true);
    r.view.update(f.x, f.z, dt);
    r.contacts.begin(f.x, f.z);
    this.drawStreets(f.x, f.z, night);
    r.contacts.end();
    if (r.lighting && (r.weatherFrame.graphicsRung ?? 0) < 2) r.lighting.render(r.scene, camera, r.visibleWeather);
    else {
      r.lighting?.hide();
      r.renderer.render(r.scene, camera);
    }
  }
}
