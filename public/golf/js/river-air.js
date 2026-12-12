import * as THREE from 'three';
import { FLEET, aircraft, disposeAircraft } from './airshow-fleet.js';
import { FIELD, municipalField, project, shadow } from './municipal-ramp.js';
import { takeoff, fly, flightControls } from './airshow-pilot.js';
import { instruments, airSound } from './flight-instruments.js';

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
  start(spec = FLEET[0], manual = false) {
    if (this.active || !this.available()) return;
    const r = this.r;
    r.town.close();
    this.spec = spec;
    this.state = manual ? takeoff(spec) : { ...departure(), speed: spec.speed, tour: spec };
    this.group = new THREE.Group();
    this.bird = aircraft(spec, false);
    this.gear = manual && spec.id !== 'sky' ? aircraft(spec, true) : this.bird;
    this.group.add(this.bird.root);
    if (this.gear !== this.bird) this.group.add(this.gear.root);
    if (manual) {
      this.field = municipalField(spec);
      this.shade = shadow(this.gear);
      this.group.add(this.field, this.shade);
    }
    this.ambient = r.scene.getObjectByName('Grand River Air · municipal flyover');
    if (this.ambient) this.ambient.visible = false;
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
  end() {
    if (!this.active) return;
    this.active = false;
    const r = this.r;
    r.scene.remove(this.group);
    disposeAircraft(this.group);
    this.field = this.shade = this.group = this.bird = this.gear = null;
    this.audio?.stop();
    this.audio = null;
    if (this.ambient) this.ambient.visible = true;
    this.display.remove();
    r.input.keys.clear();
    r.touch?.release();
    r.hud.visible = true;
    r.cam.fresh = true;
    r.hud.toast('Back in Chillicothe');
  }
  step(dt, i) {
    const r = this.r;
    if (i.interact || i.pause || r.hud.overlayOpen || r.socialOpen || r.player.mode !== 'foot') return this.end();
    if (this.state.spec) fly(this.state, dt, i);
    else pilot(this.state, dt, i);
    this.audio?.update(this.state);
    r.systems.update(dt, r.systems.authority === 'host' ? r.systemsContext() : { idle: r.vehicles.values() });
  }
  render(dt) {
    const { state: f, r, spec } = this,
      { camera } = r;
    const still = r.reducedMotion?.matches;
    const bank = still ? f.bank * 0.32 : f.bank;
    const height = f.spec ? FIELD.y : 235;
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
        project(this.shade, model, FIELD.y);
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
    if (this.field)
      this.field.getObjectByName('Apron edge lights').visible = night > 0.04 || (r.visibleWeather.rain ?? 0) > 0.24;
    this.display.update(f, spec, night, still);
    model.update(f.angle ?? r.time * 25, f.power ?? 0.81, night, still, r.time);
    r.updateHeadlights(null, 0, true);
    r.view.update(f.x, f.z, dt);
    r.contacts.begin(f.x, f.z);
    r.contacts.end();
    if (r.lighting && (r.weatherFrame.graphicsRung ?? 0) < 2) r.lighting.render(r.scene, camera, r.visibleWeather);
    else {
      r.lighting?.hide();
      r.renderer.render(r.scene, camera);
    }
  }
}
