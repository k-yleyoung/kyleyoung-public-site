import * as THREE from 'three';
import { FLEET, aircraft, disposeAircraft, prepare } from './airshow-fleet.js';
import { matTier } from './mat-pbr.js';
import { FAMILY_PLANE, boardingCandidate, fieldLevel, groundLevel, municipalField, project, shadow, taxiStart } from './municipal-ramp.js';
import { takeoff, fly, flightControls, lineUp } from './airshow-pilot.js';
import { comfortSettings, saveComfort, tuneMovement } from './player-comfort.js';
import { FlightEye, Veil } from './flight-camera.js';
import { FlightRuns } from './flight-runs-view.js';
import { instruments, airSound } from './flight-instruments.js';
import { pedestrianAnimation, pedestrianLook } from './peds.js';
import { VEHICLES } from './vehicle.js';
import { SURFACE } from './config.js';
import { FlightMotion } from './aircraft-motion.js';
import { COCKPIT, SEATS } from './aircraft-cockpit.js';
import { FlightPanel } from './flight-panel.js';
import { FlightFx } from './airport-ground-flightfx.js';
import { brushWith, crashLoads, crashProbe, roofAt, thrownClear } from './airport-ground-crash.js';
import { arrival, isHurt, lostParts, soundAirframe, strike, wear } from './flight-damage.js';
import { knock } from './flight-model.js';
import { GROUND_BUMP, canLeave, classifyArrival, doorPoint, freeStart, groundRoll, isMilitary, onApron, toRunway } from './airport-ground-roll.js';
import { AirportLife } from './airport-life.js';
import { Parachute } from './parachute.js';
import { drawFrame } from './linear-frame.js';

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
const LOOK = new THREE.Quaternion(), GAZE = new THREE.Euler(), AT = new THREE.Vector3();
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

const TRAFFIC_TO_FLEET = { single: 'sky', turboprop: 'cargo', bizjet: 'twin', airliner: 'twin', heavy: 'jumbo', fighter: 'falcon', bomber: 'wing' };
const fleetById = (id) => FLEET.find((s) => s.id === id) ?? FLEET[0];

export class RiverAir {
  constructor(r) {
    this.r = r;
    this.active = false;
    this.life = null; // airport-life.js: the boardable parked fleet and the air traffic, once the airport is on the map
    this.frame = null; // the fleet airframe being flown
    this.chute = new Parachute(r); // parachute.js: after a bail-out, roam.js steps it and lets it hold the camera
    r.on?.('tick', (dt) => this.tick(dt));
    r.on?.('fire', (e) => this.life?.shot(e));
    r.on?.('hit', (e) => this.life?.rammed(e)); // a car hit a parked or taxiing aircraft
    r.on?.('respawn', () => { if (this.active) this.end(); }); // Respawn from the pause menu mid-flight: back on the ground
  }
  /** Things to do in the air (flight-runs-view.js); roam.js hands it every frame's intent first. */
  get runs() { return (this._runs ??= new FlightRuns(this.r, this)); }
  /** Aircraft on the ground are solid (airport-life.js): roam.js hands its cars, police cars and walker here. */
  appendOthers(v, out) { return this.life ? this.life.appendOthers(v, out) : out; }
  appendSolids(out, near) { return this.life ? this.life.appendSolids(out, near) : out; }
  footObstacles(a, out) { return this.life ? this.life.footObstacles(a, out) : out; }
  tick(dt) {
    const r = this.r;
    if (this.life === false || !r.scene || !r.world?.course?.outerSouthAtlas) return;
    if (!this.life) {
      try { this.life = new AirportLife(r, this); } catch (err) { console.error('Airport life is off:', err); this.life = false; return; }
    }
    if (!r.paused && dt > 0) this.life.step(Math.min(dt, 0.1));
  }
  /** Hand-flown fleet aircraft may be taken with the police already after the player; the guided flights may not. */
  available(manual = false) {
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
      (manual || !r.heatState?.level) &&
      !!r.world.course.outerSouthAtlas
    );
  }
  // N5807R waits in its hangar bay at the airport: walk up to the pilot's door and press E to taxi out (municipal-ramp.js).
  // With airport life running, every parked aircraft is boardable at its door (airport-fleet.js).
  candidate(p) {
    if (this.active || !this.available(true)) return null;
    const fleet = this.life?.fleet;
    if (!fleet) return this.available() ? boardingCandidate(p, this.r.world) : null;
    const direct = fleet.candidate(p);
    if (direct) return direct;
    // Also allow easy arcade boarding from either side of parked fleet planes or hijacking grounded AI traffic planes.
    let best = null, bestD = 5.5;
    for (const f of fleet.book.frames) {
      if (f.state !== 'parked') continue;
      const d = Math.hypot(f.x - p.x, f.z - p.z) - f.spec.span * 0.25;
      if (d < bestD) { bestD = d; best = { kind: 'plane', id: f.id, x: p.x, z: p.z, reach: 6, frame: f,
        label: f.military ? `Steal ${f.spec.name}` : `Fly ${f.spec.name}` }; }
    }
    for (const q of this.life?.traffic?.planes ?? []) {
      if (!q.onGround || q.stricken || q.gone || q.speed > 18) continue;
      const reach = Math.max(4.5, q.span * 0.45);
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < reach + 3 && d - q.span * 0.2 < bestD) {
        bestD = d - q.span * 0.2;
        best = { kind: 'plane', id: `traffic:${q.id}`, x: p.x, z: p.z, reach: reach + 4, airTraffic: q,
          label: `Hijack ${q.callsign || q.kind}` };
      }
    }
    return best;
  }
  board() {
    const c = this.candidate(this.r.player);
    if (c?.airTraffic) {
      const q = c.airTraffic, planes = this.life.traffic.planes;
      const idx = planes.indexOf(q);
      if (idx >= 0) planes.splice(idx, 1);
      if (this.life.traffic.runwayOwner === q.id) this.life.traffic.runwayOwner = null;
      const spec = fleetById(TRAFFIC_TO_FLEET[q.kind]);
      const synthetic = { id: `hijack:${q.id}`, spec, x: q.x, z: q.z, heading: q.heading, military: isMilitary(spec) };
      this.start(spec, true, false, synthetic);
      if (!this.active) return;
      this.state.phase = 'ground';
      this.state.engine = 1;
      this.state.power = 0.45;
      this.state.speed = Math.max(0, q.speed);
      this.frame = null;
      this.life.stolen({ ...synthetic, spec });
      this.life.say(`Chillicothe traffic, ${q.callsign || spec.name} was just hijacked on the field!`);
      return;
    }
    if (!c?.frame) return this.start(FLEET[0], true, true);
    const book = this.life.fleet.book, frame = book.take(c.frame);
    if (!frame) return;
    this.start(frame.spec, true, false, frame);
    if (!this.active) return book.restore(frame);
    if (frame.military) this.life.stolen(frame);
    else this.life.say(`Chillicothe traffic, ${frame.spec.name}, taking off from Chillicothe.`);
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
  /** Simple flying (it holds its height, never stalls) or full control (flight-model.js): the pause menu's setting. */
  get full() { return this.runs.full || this.r.comfort?.flight === 'full'; }
  toggleControls() {
    if (this.runs.full) return this.tell('Loops and rolls are flown in full control');
    const r = this.r, comfort = (r.comfort ??= comfortSettings());
    comfort.flight = this.full ? 'simple' : 'full';
    saveComfort(comfort);
    r.hud.toast(this.full ? 'Full control · it can stall, loop and roll' : 'Simple flying · let go and it levels off');
  }
  /** L, or the strip's button: on the ground straight to the runway, in the air straight to an approach. */
  shortcut() {
    const f = this.state;
    if (f.phase === 'parked') this.state = takeoff(f.spec);
    else if (this.atRest) {
      const busy = (x, z) => (this.life?.traffic?.planes ?? []).some((q) => q.onGround && Math.hypot(q.x - x, q.z - z) < 90);
      const id = toRunway(f, this.spec, busy);
      this.hintAt = -9;
      this.hint(`Runway ${id} · ${this.r.input?.touch ? 'Hold Up' : 'Hold W'} to take off`);
    } else lineUp(f, this.ground);
    this.cut = true; // the picture jumps with the aircraft instead of gliding after it
  }
  /** By hand on the wheels and slow enough to be put on the runway. */
  get atRest() { const f = this.state; return !!f?.manual && (f.phase === 'ground' || f.phase === 'start') && Math.abs(f.speed) < 14; }
  start(spec = FLEET[0], manual = false, hangar = false, frame = null) {
    if (this.active || !this.available(!!frame)) return;
    const r = this.r;
    r.town.close();
    this.spec = spec;
    this.state = manual ? takeoff(spec) : { ...departure(), speed: spec.speed, tour: spec };
    if (frame) Object.assign(this.state, freeStart(frame.x, frame.z, frame.heading));
    else if (manual && hangar) Object.assign(this.state, taxiStart());
    // a guided or runway flight in a fleet type takes that airframe off its stand until the flight ends
    const book = this.life?.fleet?.book;
    this.frame = frame ?? (manual && book ? book.take(book.frames.find((a) => a.spec === spec && a.home && a.state === 'parked')) : null);
    this.state.assist = this.assist;
    if (manual) this.state.hurt = frame?.hurt ?? soundAirframe(); // as it was left (flight-damage.js)
    // what is under the wheels: the country, water at its level, or a bridge deck when they are above it
    this.wheels = Infinity;
    this.ground = (x, z, y = this.wheels) => {
      const land = r.world.heightAt ? r.world.heightAt(x, z, y + 0.5) : r.world.terrainHeightAt(x, z), water = r.world.waterAt?.(x, z);
      return water && water.level > land ? water.level : land;
    };
    this.fx = manual ? new FlightFx(r.scene, r.game.sound) : null;
    if (manual && r.scene) this.chute.person(); // ready before anybody jumps
    this.eye = new FlightEye();
    this.veil ??= new Veil();
    this.group = new THREE.Group();
    this.bird = aircraft(spec, false);
    prepare(spec.id, 2); prepare(spec.id, COCKPIT); // made while the engine starts
    if (this.state.hurt) lostParts(this.state.hurt, this.bird.rig.lost);
    this.motion = new FlightMotion(this.bird); // controls, gear, wheels and the bumps on the way (aircraft-motion.js)
    if (!manual) Object.assign(this.bird.rig, { gear: 0, dirty: true });
    this.group.add(this.bird.root);
    if (manual) {
      // the parked visitors are part of the open world when airport life runs (airport-fleet.js)
      this.field = book ? null : municipalField(spec, this.ground);
      this.shade = shadow(this.bird);
      this.group.add(this.shade);
      if (this.field) this.group.add(this.field);
    }
    this.ambient = r.scene.getObjectByName('Grand River Air · municipal flyover');
    if (this.ambient) this.ambient.visible = false;
    this.parked = spec.id === 'sky' && !book ? r.scene.getObjectByName(FAMILY_PLANE) : null;
    if (this.parked) this.parked.visible = false;
    r.scene.add(this.group);
    this.display = instruments(this, SIGHTS);
    this.audio = airSound(r.game.sound, spec);
    r.wantLock = false;
    r.input.unlock();
    r.input.keys.clear();
    r.hud.visible = false;
    r.touch?.setCombat({ show: false });
    this.touchButtons();
    r.updateCityAudio(null, false);
    this.active = true;
  }
  /** The leave button says what it does now; in the air it bails out, so touch.js makes it a long press. */
  touchButtons() {
    const f = this.state, high = !!f.manual && f.phase === 'cruise' && f.altitude > 16;
    this.r.touch?.setMode('vehicle', !f.manual ? 'End flight' : high ? 'Jump out' : 'Get out', 'plane', null, { guard: high, fullFlight: !!f.manual && this.full }); // touch-layout.js: full control needs the stick both ways
  }
  end(reason = null) {
    if (!this.active) return;
    this.active = false;
    this.runs.leave();
    const r = this.r;
    // the airframe: left where it stopped, lost in a crash, or (ended in the air) back where it was boarded
    const book = this.life?.fleet?.book, frame = this.frame, f = this.state;
    this.frame = null;
    if (book && frame) {
      if (reason === 'left') book.leave(frame, f.x, f.z, f.heading, r.time);
      else if (reason === 'crash' || reason === 'eject') book.lose(frame);
      else book.restore(frame);
    }
    this.life?.flying(null);
    r.scene.remove(this.group);
    disposeAircraft(this.group);
    this.panel?.dispose();
    this.fx?.dispose();
    this.fx = null;
    this.veil?.set(0);
    this.field = this.shade = this.group = this.bird = this.motion = this.panel = null;
    this.audio?.stop();
    this.audio = null;
    if (this.ambient) this.ambient.visible = true;
    if (this.parked) this.parked.visible = true;
    this.display.remove();
    r.input.keys.clear();
    r.touch?.release();
    r.hud.visible = true;
    r.cam.fresh = true;
    r.hud.toast(reason === 'crash' ? `${this.spec?.name ?? 'The plane'} went down` : reason === 'left' ? `${this.spec?.name ?? 'The plane'} parked` :
      reason === 'eject' ? 'Ejected' : 'Back in Chillicothe');
  }
  /** Stopped on the ground: climb down beside the door and leave the aircraft where it is (airport-fleet.js). */
  exit() {
    const r = this.r, f = this.state, spec = this.spec, frame = this.frame;
    const [x, z] = doorPoint(spec, f.x, f.z, f.heading);
    this.end('left');
    if (frame) frame.hurt = isHurt(f.hurt) && !frame.home ? f.hurt : null; // back on its own stand it is put right
    // facing the aircraft, so the camera behind the player looks at it rather than into the fuselage
    const face = f.heading + Math.PI / 2;
    Promise.resolve(r.teleport?.(x, z, face)).then(() => { if (r.cam) { r.cam.yaw = face; r.cam.fresh = true; } }).catch(() => {});
  }
  /** Bail out in the air: the seat/pilot jumps with a parachute while the plane comes down. */
  eject() {
    const r = this.r, f = this.state, spec = this.spec;
    const y = fieldLevel(f, this.ground) + f.altitude;
    this.life?.traffic.debris(spec.id, f, spec.span, y);
    let x = f.x - Math.cos(f.heading) * 60, z = f.z - Math.sin(f.heading) * 60;
    for (let d = 0; d < 200 && r.world.buildingAt?.(x, z, true); d += 10) { x += Math.sin(f.heading) * 10; z -= Math.cos(f.heading) * 10; }
    const heading = f.heading, speed = f.speed;
    this.end('eject');
    // out of the aircraft into freefall, then the canopy (parachute.js) down to wherever it is steered;
    // without a scene (scripts) straight to the ground beside the wreck
    if (r.scene && r.world?.heightAt) this.chute.start(f.x, y, f.z, heading, speed);
    else r.teleport?.(x, z, heading)?.catch?.(() => {});
  }
  /** A mid-air collision with traffic (airport-air-traffic.js): the player's aircraft breaks up and falls. */
  midair(e) {
    if (!this.active || !this.state.manual) return;
    const f = this.state, spec = this.spec;
    this.life?.traffic.debris(spec.id, f, spec.span, e.y);
    this.crash({ kind: 'midair', point: [e.x, e.y, e.z], parts: ['collision'] }, false);
  }
  /** Something the pilot has to know now, whatever was said a moment ago. */
  tell(text) { if (!text) return; this.hintAt = -9; this.hint(text); }
  /** The airframe's own troubles after a flight step: what it brushes low down, and an engine running out of oil. Returns a crash, or null. */
  trouble(dt) {
    const f = this.state, h = f.hurt, sound = this.r.game?.sound;
    this.tell(wear(h, dt));
    if (h.engine <= 0) f.engine = Math.max(0, (f.engine ?? 1) - dt * 0.8);
    const met = brushWith(f, this.spec, this.r.world, this.ground, h.tree);
    if (!met) return null;
    if (met.crash) return met.crash;
    if (met.tree < 0 && h.scrape > 0) return null;
    h.scrape = 0.4;
    h.tree = met.tree;
    if (h[met.part] >= 1) return { kind: met.tree < 0 ? 'ground' : 'tree', point: met.at, parts: [met.part === 'nose' ? 'nose' : 'wing'] };
    this.tell(strike(h, met.part, met.amount) ?? (met.tree < 0 ? 'Wingtip on the ground' : 'Clipped a tree'));
    lostParts(h, this.bird.rig.lost);
    this.bird.rig.dirty = true;
    knock(f, { slow: 0.05 + 0.1 * met.amount, roll: (met.part === 'right' ? 1 : met.part === 'left' ? -1 : 0) * (0.4 + met.amount) * (met.tree < 0 ? -1 : 1) });
    this.fx?.burst(met.at[0], met.at[1], met.at[2], Math.sin(f.heading) * f.speed, -Math.cos(f.heading) * f.speed);
    sound?.noise?.(0.34, { type: 'bandpass', freq: 520, q: 0.7, gain: 0.5 });
    sound?.noise?.(0.2, { type: 'lowpass', freq: 150, q: 1, gain: 0.7 });
    return null;
  }
  /** The wheels meet the ground by hand: how it went, what it broke, and whether it stays down. */
  touchdown(hit) {
    const f = this.state, h = f.hurt, sink = Math.max(0, -f.climb), a = arrival(sink, !!hit.field), folded = h ? h.gear < 0.5 : false;
    this.runs.touched(sink);
    if (h && a.gear) {
      strike(h, 'gear', a.gear);
      lostParts(h, this.bird.rig.lost);
      this.bird.rig.dirty = true;
    }
    if (this.full && a.bounce && !folded && (!h || h.gear >= 0.5) && f.speed > 15) { // full control: too hard and it is in the air again
      f.bounceAt = f.elapsed;
      knock(f, { up: sink * a.bounce });
      this.tell(`${a.name} · It bounced · Hold it off`);
      return;
    }
    const offset = hit.runway ? Math.abs(hit.runway.offset) : null;
    Object.assign(f, { phase: 'ground', altitude: 0, climb: 0, y: null, air: null, touchdownAt: f.elapsed, arrived: folded ? 'Down on its belly' : a.name,
      score: offset === null ? null : Math.max(0, Math.round(100 - 5.7 * offset)) });
    this.tell(folded || a.gear >= 1 ? `${f.arrived} · Stay in until it stops` : `${a.name}${offset === null ? '' : ` · ${offset < 1 ? 'on the centerline' : `${Math.round(offset)} m off the centerline`}`}`);
    this.life?.say(hit.runway ? `${this.spec.name}, welcome to Chillicothe, clear the runway when able.` : null);
  }
  hint(text) {
    if (this.r.time - (this.hintAt ?? -9) < 3) return;
    this.hintAt = this.r.time;
    this.display?.radio?.(text, true);
  }
  /**
   * The plane met a building or the ground (airport-ground-crash.js): the flight ends, the pilot is thrown clear on
   * the ground beside the wreck, the airframe's energy goes into the wall and the fuel goes up (destruction and fire
   * take it from there), and the pilot does not walk away from it.
   */
  crash(hit, blast = true) {
    if (this.runs.crashed(hit)) return; // in a challenge it costs the attempt, nothing else
    const r = this.r, f = this.state, spec = this.spec;
    const [x, z] = thrownClear(f, hit, r.world);
    this.end('crash');
    r.teleport?.(x, z, f.heading)?.catch?.(() => {});
    if (blast && hit.kind !== 'midair') this.life?.addWreck([hit.point[0], (r.world.terrainHeightAt?.(hit.point[0], hit.point[2]) ?? hit.point[1]) + 0.3, hit.point[2]], spec.id, f.heading);
    const loads = crashLoads(f, spec, hit);
    r.blaze?.igniteAt?.(hit.point, 1);
    r.damage?.(500, 'crash', hit.point);
    this.lastCrash = { kind: hit.kind, parts: hit.parts, point: hit.point, building: hit.building?.id ?? hit.airport ?? null, energy: loads.energy, blast: loads.blast,
      broke: !!(loads.impact?.building?.broke), at: [x, z] };
    r.emit?.('plane-crash', this.lastCrash);
  }
  step(dt, i) {
    const r = this.r;
    const f = this.state, manual = !!f.manual;
    if (r.hud.overlayOpen || r.socialOpen || r.player.mode !== 'foot') return this.end();
    // a fleet aircraft: E gets out on the ground; in the air, E or J bails out with a parachute
    const bail = i.interact || r.input?.keys?.has?.('KeyJ');
    // Esc / P pauses: the City menu opens and the aircraft waits where it is until Resume. E, J, the touch Return
    // button or End flight still leave it.
    if (i.pause) return r.setPaused?.(true);
    this.run = !!i.run;
    if (r.comfort) tuneMovement(i, 'flight', r.comfort); // look speed and direction
    this.touchButtons();
    if (this.runs.holds) return bail && f.crashed ? this.end() : this.wait(dt);
    if (i.beams && this.runs.run) this.runs.leave(); // L: off to land instead
    if (bail) {
      if (!manual) return this.end();
      if (canLeave(f)) return this.exit();
      if (f.phase === 'cruise' && f.altitude > 16) return this.eject();
      if (i.interact) this.hint(f.phase === 'cruise' ? 'Land to exit · E / J to bail out' : 'Stop to get out · S brakes');
    }
    if (f.spec && i.horn) this.toggleAssist();
    else if (manual && i.greet) this.toggleControls();
    if (manual && i.beams && this.atRest) { this.shortcut(); i = { ...i, beams: false }; }
    if (manual && f.phase === 'start' && (i.forward > 0 || i.throttle > 0 || i.run)) {
      Object.assign(f, { phase: 'ground', engine: 1, power: 0.4 });
    }
    if (manual && f.phase === 'ground') {
      const [steer, lift] = flightControls(f, dt, i);
      const x0 = f.x, z0 = f.z;
      f.holdW = lift > 0.25 ? (f.holdW ?? 0) + dt : 0;
      // Holding W (the touch Up pedal) goes to full power by itself only off the apron: there it taxis, and Shift
      // (the only way to more on the ramp) is the pilot's own choice.
      f.apron = onApron(f.x, f.z);
      const boost = !!(i.run || (!f.apron && (f.holdW > 0.45 || f.speed > 11)));
      groundRoll(f, this.spec, dt, { steer, lift, boost, brake: !!(i.jumpHeld || i.handbrake) }, { surfaceAt: this.surfaceAt ??= (x, z) => r.world.surfaceAt?.(x, z) });
      const hit = f.phase === 'ground' ? this.groundHit(f) : null;
      if (hit && Math.abs(f.speed) < GROUND_BUMP) { // a taxiing aircraft is stopped by a wall, it does not blow up
        Object.assign(f, { x: x0, z: z0, speed: 0 });
        this.hint(r.input?.touch ? 'Bumped into a building · hold Down to back up' : 'Bumped into a building · hold S to back up');
      } else if (hit) return this.crash(hit);
      else if (f.phase === 'ground' && r.world.surfaceAt?.(f.x, f.z) === SURFACE.WATER && Math.abs(f.speed) > 2) {
        return this.crash({ kind: 'ground', point: [f.x, this.ground(f.x, f.z) + 0.3, f.z], parts: ['gear'] });
      }
    } else if (f.spec) fly(f, dt, i, { full: this.full, back: r.comfort?.pitch === 'back', groundAt: this.ground });
    else pilot(f, dt, i);
    // hand-flown: no rails after engine start or touchdown, the pilot taxis anywhere on the wheels
    if (manual && f.phase === 'taxi') Object.assign(f, { phase: 'ground', engine: 1 });
    if (manual && f.phase === 'brake') Object.assign(f, { phase: 'ground', touchdownAt: f.elapsed, altitude: 0, climb: 0 });
    if (f.spec) {
      let hit = crashProbe(f, this.spec, r.world, this.ground);
      if (manual) hit = classifyArrival(hit, f, this.spec, r.world);
      if (f.hurt && (!hit || hit.kind === 'touchdown')) hit = this.trouble(dt) ?? hit;
      if (hit?.kind === 'touchdown' && manual) {
        this.touchdown(hit); // on runway 14/32 or a field: it rolls out under the pilot's control
      } else if (hit?.kind === 'touchdown') {
        // flown down by hand onto runway 14/32: wheels on, score the centreline, roll out ahead
        Object.assign(f, { phase: 'brake', free: true, altitude: 0, climb: 0, y: null, air: null, score: Math.max(0, Math.round(100 - 5.7 * Math.abs(hit.runway.offset))) });
      } else if (hit) return this.crash(hit);
    }
    if (f.spec) {
      this.wheels = fieldLevel(f, this.ground) + f.altitude;
      this.life?.flying(f, this.spec, this.wheels);
    }
    this.audio?.update(f, dt);
    r.systems.update(dt, r.systems.authority === 'host' ? r.systemsContext() : { idle: r.vehicles.values() });
  }
  /** The aircraft stays where it is (flight-runs-view.js holds it) while the town goes on. */
  wait(dt) {
    const r = this.r, f = this.state;
    this.audio?.update(f.crashed ? { ...f, power: 0, speed: 0, engine: 0 } : f, dt);
    r.systems.update(dt, r.systems.authority === 'host' ? r.systemsContext() : { idle: r.vehicles.values() });
  }
  /** A building in the way of the nose or a wingtip on the ground (taxiing into a hangar), as a crash hit. */
  groundHit(f) {
    const r = this.r, spec = this.spec, s = Math.sin(f.heading), c = Math.cos(f.heading);
    const L = spec.span * 0.42, W = spec.span * 0.48;
    // the building the aircraft stands in (N5807R's hangar bay) does not stop it rolling out of the door
    const inside = roofAt(r.world, f.x, f.z, this.ground), own = inside && (inside.building ?? inside.record ?? inside.airport);
    for (let k = 0; k < 3; k++) {
      const x = k === 0 ? f.x + s * L : f.x + c * W * (k === 1 ? -1 : 1), z = k === 0 ? f.z - c * L : f.z + s * W * (k === 1 ? -1 : 1);
      const roof = roofAt(r.world, x, z, this.ground);
      if (!roof || roof.top < this.ground(x, z) + 1.2 || (own && (roof.building ?? roof.record ?? roof.airport) === own)) continue;
      return { kind: 'building', building: roof.building ?? roof.record ?? null, airport: roof.airport ?? null, point: [x, this.ground(x, z) + 1.5, z], parts: [k ? 'wing' : 'nose'] };
    }
    return null;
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
    r.parkedFleet?.show(); // every listed one: the chase camera looks anywhere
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
    const landing = f.spec && f.altitude < 90; // its shadow comes up to meet it
    const model = this.bird,
      plane = model.root;
    plane.visible = f.view !== 2 && !f.crashed;
    const belly = f.hurt?.gear < 0.5 && f.altitude < 0.3 ? 0.42 * spec.height : 0; // no legs under it
    this.motion.place(dt, f, { y: height + f.altitude - belly, bank, still, wind: Math.hypot(r.visibleWeather?.windX ?? 2, r.visibleWeather?.windZ ?? 2) });
    if (this.field) this.field.visible = f.x > 1650;
    if (this.shade) {
      this.shade.visible = landing && f.view !== 2 && !f.crashed;
      if (this.shade.visible) project(this.shade, model, groundLevel(f.x, f.z, this.ground) - 0.03);
    }
    if (f.view !== 1) model.sit(false);
    const eye = this.eye;
    if (this.cut || this.seen !== f.view) eye.fresh = true;
    this.cut = false;
    this.seen = f.view;
    if (f.view === 1) {
      // the pilot's own eyes: they sit in the aircraft and lean with it
      const seat = SEATS[spec.id];
      plane.updateMatrix();
      camera.position.set(...seat.eye).applyMatrix4(plane.matrix);
      camera.quaternion.copy(plane.quaternion).multiply(LOOK.setFromEuler(GAZE.set(seat.tilt + clamp(f.tilt ?? 0, -0.6, 0.8), -THREE.MathUtils.clamp(f.orbit, -1.33, 1.33), 0, 'YXZ')));
      const tremble = eye.feel(dt, f, still);
      if (!still) camera.position.y -= 0.012 * clamp((f.load ?? 1) - 1, -2, 5); // the pull presses the head down
      eye.shake(camera, tremble);
      r.setRoamFov?.(camera.aspect < 1 ? Math.min(86, seat.fov + 16) : seat.fov);
      if (model.sit(true)) (this.panel ??= new FlightPanel(model)).update(dt, f, {
        places: SIGHTS, field: r.world.course?.airportMap?.runways?.[0]?.centre ?? null, night: r.visibleWeather.night || 0, slow: matTier() === 'low' });
    } else if (f.view === 3) {
      const d = spec.size ?? spec.span;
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
      const d = (spec.size ?? spec.span) * (spec.id === 'dart' ? 1.99 : 1.53) * Math.max(1, 1.27 / camera.aspect);
      eye.chase(camera, dt, f, AT.set(f.x, y, f.z), plane.quaternion, d, { still, full: this.full, floor: this.floor ??= (x, z) => this.ground(x, z) + 1.5,
        roof: this.roof ??= (x, z) => { const under = r.world.bridgeCeilingAt?.(x, z, this.wheels + 1); return under == null ? null : under - 0.35; } });
      r.setRoamFov?.(eye.fov);
    }
    if (f.view > 1) eye.feel(dt, f, still);
    this.veil?.set(eye.grey);
    r.updateWeatherView(dt, null);
    const night = r.visibleWeather.night || 0;
    this.display.update(f, spec);
    // with the engine running on the ground the prop shows its blur disc even at idle; before the catch it only turns
    const power = f.power ?? 0.81, shown = f.engine === undefined ? power : f.engine > 0.3 ? Math.max(power, 0.24) : Math.min(power, 0.1);
    // the step's own intent (Shift, the touch Run button, a pad's B): input.js has no peek(), so this threw every frame
    // and froze the picture for the whole flight
    const boost = !!(this.run || shown > 0.85);
    model.update(f.angle ?? r.time * 25, shown, night, still, r.time, boost);
    this.fx?.update(dt, f, spec, { groundAt: this.ground, paved: this.paved ??= (x, z) => { const k = r.world.surfaceAt?.(x, z); return k === SURFACE.PATH || k === SURFACE.ROAD; },
      water: this.water ??= (x, z) => r.world.surfaceAt?.(x, z) === SURFACE.WATER, night, viewport: r.drawnHeight ?? 800, mains: model.rig.mains });
    r.updateHeadlights(null, 0, true);
    r.view.update(f.x, f.z, dt);
    r.contacts.begin(f.x, f.z);
    this.drawStreets(f.x, f.z, night);
    r.contacts.end();
    drawFrame(r.renderer, r.lighting, r.scene, camera, r.visibleWeather, r.weatherFrame.graphicsRung); // linear-frame.js
  }
}
