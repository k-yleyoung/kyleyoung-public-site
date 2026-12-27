// The police pursuit controller for free roam: crimes and 911 calls in, stars, the search area,
// the escalating response (patrol cars, sheriff's SUVs, highway patrol, roadblocks with spike
// strips on the bridges and ramps, the helicopter, tactical units), officers who shoot back and
// arrest on foot, radio chatter, and the two endings: Busted (fine, weapons taken, out of the
// Chillicothe Police Department) and Wasted (hospital bill, out of Hedrick Medical Center's ER).
//
// Rules live in pure modules: police-crime.js (crimes, witnesses, delayed calls, search area),
// police-pursuit.js (PIT, ram, box, block), police-response.js (chokepoints, roadblocks, spikes,
// helicopter, places), police-scanner.js (radio), wanted.js (heat, stars, units), npc-officers.js
// (officers on foot). This file wires them to roam.js and draws through police-view.js,
// police-hud.js and police-audio.js.
//
// Other modules report crimes through `roam.chase.reportCrime(kind, x, z, severity, witnesses)`;
// 911 calls with no crime or offender (the phone's `emergency-call`, 'shots heard', 'suspicious
// person') go through `dispatchCall(x, z, {nature})` (see local/gameplay-dec12/police/NOTES.md).

import { reportPoints, starsFor, heatForStars, HEAT, unitType, UNIT_TYPES, lineOfSight, activePolice } from './wanted.js';
import { CRIMES, crimeKind, witnessesOf, CrimeDesk, SearchArea, SEARCH, recklessNearPolice, CALL_NATURES, callNature, reportVehicle, sameVehicle } from './police-crime.js';
import { PursuitTactics } from './police-pursuit.js';
import { RESPONSE, Places, chokepoints, chokeAhead, layoutRoadblock, Helicopter, HELI, spikeTyres } from './police-response.js';
import { Scanner, compass, describeVehicle, callsign, speedCall } from './police-scanner.js';
import { CREW, PoliceCrews } from './npc-officers.js';
import { recordHit, warnFrom } from './combat-play.js';
import { WEAPONS, fire, canFight, combatWorld, vehicleHitDamage } from './combat.js';
import { FireControl, carInLine, dulled, lobAngle, onScreen } from './combat-tactics.js';
import { GRENADE, launch, zoneWithin } from './combat-grenades.js';
import { lineBlocked } from './cover.js';
import { bodyHeight } from './avatar.js';
import { distToBox } from './roam-core.js';
import { drivebySway } from './combat-driveby.js';
import { VEHICLES, puncture, wheelPoint } from './vehicle.js';
import * as cmb from './roam-combat.js';
import { SHOPS } from './car-theft-shops.js';
import { LOSS_SHARE, feeFor, getawayCard } from './police-getaway.js';
import { PoliceView, liveryColour } from './police-view.js';
import { PoliceHud } from './police-hud.js';
import { PoliceAudio } from './police-audio.js';
import { packScene, unpackScene, shouldSend, sceneBytes, RemoteScenes, PZ, packCall, unpackCall } from './police-net.js';
import { authorityOf } from './roam-sync.js';
import { Cover } from './police-cover.js';
import { inSight } from './despawn-sight.js';
import { hypot, hypot3 } from './object-shape.js';

/** Real places in Chillicothe (OpenStreetMap): the police department and the hospital's emergency entrance. */
export const STATIONS = Object.freeze({
  police: Object.freeze({ name: 'Chillicothe Police Department', building: 87529062, at: Object.freeze([-19.9, 1698.9]) }),
  hospital: Object.freeze({ name: 'Hedrick Medical Center', at: Object.freeze([377, -940.7]), door: Object.freeze([350.69, -885.47]) }),
});

export const CHASE = Object.freeze({
  fine: [0, 120, 200, 320, 480, 650], // dollars by stars at the arrest, at most (police-getaway.js feeFor)
  evadeBonus: [0, 60, 140, 260, 420, 650], // dollars awarded for shaking a wanted level alive
  hospitalBill: 260,
  arrestScene: 4.8, // s from the bust to the fade-out
  wastedScene: 3.6,
  footArrestHold: 1.1, // s an officer must hold a still suspect on foot
  tackleHold: 0.5, // s of contact before a chasing officer takes a running suspect down
  footArrestStars: 2, // officers on foot cuff at up to this many stars
  // At up to `stars` someone on foot is told to stay where they are first: at least `after` s from then to the cuffs,
  // and a car alone needs `need` s (`needFar` from further off). Time to run, or to stand still and give up.
  order: Object.freeze({ stars: 2, after: 4, need: 4.5, needFar: 5.5, near: 18, again: 14 }),
  shootRange: { pistol: 42, shotgun: 24, rifle: 110 },
  aimBase: { pistol: 0.034, shotgun: 0.02, rifle: 0.014 },
  burst: { pistol: [2, 3], shotgun: [1, 1], rifle: [3, 4] },
  burstGap: { pistol: 0.34, shotgun: 1.05, rifle: 0.12 },
  pauseAfter: { pistol: [1.1, 2.2], shotgun: [1.2, 2], rifle: [0.9, 1.7] },
  gas: Object.freeze({ stars: 5, after: 11, still: 6, every: 26, near: 10, far: 27 }), // tear gas at someone who stays within `still` m for `after` s
  coverRange: 46, // m round the player that parked cars count as cover
  carShootStars: 4, // officers fire from moving cars at this many stars (or 3 once fired upon)
  heliDelay: 9, // s after reaching the heli stars before it arrives
  evadeCap: 3, // stars evading alone can reach
  ramCooldown: 3,
  boloLife: 600, // s police keep looking for a car named in a report
  boloRange: 45, // m a unit or officer recognises a wanted car from (a clear line of sight)
  boloAgain: 60, // s before the same car can start another chase
  callerSight: 220, // m: a caller still sees the suspect leave this far from the crime (the search drifts that way)
  // s out of sight before heat starts to cool, by stars: a big response keeps looking longer.
  grace: Object.freeze([10, 10, 12, 15, 18, 22]),
});

const DROPPED_ROUNDS = Object.freeze({ pistol: 10, shotgun: 4, rifle: 18 }); // left in a weapon an officer lost
const MARKS = Object.freeze([0.75, 0.93]); // the chest, then the head, as shares of the body's height
const NEAR_LINE = 9; // m from the player that low things in the line are looked for
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const isUnitId = (id) => typeof id === 'string' && /^police-\d{1,9}$/.test(id);

export class PoliceChase {
  /** @param {object} roam the Roam instance (roam.js) */
  constructor(roam) {
    this.roam = roam;
    this.rng = roam.rng ?? Math.random;
    this.desk = new CrimeDesk({ rng: this.rng });
    this.search = new SearchArea();
    this.scanner = new Scanner({ rng: this.rng });
    this.places = new Places(roam.course);
    this.chokes = chokepoints(roam.course);
    const world = roam.world;
    this.clear = (ax, az, bx, bz) => lineOfSight(world, ax, az, bx, bz);
    this.tactics = new PursuitTactics({ clear: this.clear, specOf: (k) => VEHICLES[k] ?? null });
    this.stars = 0;
    this.peakStars = 0; // stars at the moment of an arrest or a death, for the fine
    this.weaponsFree = false; // the suspect fired on officers
    this.heli = null;
    this.heliIn = null;
    this.heliSees = false;
    this.roadblocks = [];
    this.roadblockIn = 0;
    this.strips = [];
    this.leftovers = []; // lifted roadblocks' flares and strips, left lying until nobody can see them
    this.outcome = null; // {kind: 'busted'|'wasted', t, stars}
    this.seenBefore = false;
    this.wasInVehicle = false;
    this.lastReport = null;
    this.reckless = { t: 0 };
    const fireRules = { rng: this.rng, burst: CHASE.burst, gap: CHASE.burstGap, pause: CHASE.pauseAfter };
    this.fire = new FireControl(fireRules); // which officers may fire, and how true (combat-tactics.js)
    this.npcFire = new FireControl(fireRules); // the same for anyone else using shootAtPlayer()
    this.camp = { x: 0, z: 0, t: 0, gasAt: -Infinity }; // how long the player has stayed in one place
    this.ramAt = new Map();
    this.copHitAt = new Map();
    this.footArrest = 0;
    this.tackle = 0;
    this.noteIn = 0;
    this.updateIn = 14;
    this.time = 0;
    this.sparks = 0;
    this.lastLine = null;
    this._wheelsPrev = null;
    this._stationCache = new Map();
    // The shared scene: what other players' chases put up (police-net.js).
    this.remote = new RemoteScenes();
    this.netSend = { last: -Infinity, key: '', empty: true };
    /** Calls for service the radio has announced: call id -> {onScene: said}. */
    this._callsSaid = new Map();
    this._callFrom = new Map();
    /** Lookouts: cars named in reports, {car, crime, label, t, spotted}. */
    this.bolo = [];
    this.boloIn = 0;
    /** An owned car left during a chase: {id, t} (impounded if police reach it or on an arrest). */
    this.abandoned = null;
    this._lastCar = null;
    this.attached = false;
    this.view = null;
    this.hud = null;
    this.audio = null;
    this._subscribe();
  }

  /** Hook into the police simulation once it exists. */
  _attach() {
    const r = this.roam;
    const police = r.systems?.police;
    if (!police || this.attached) return !!police;
    police.tactics = this.tactics;
    police.starsOf = (s) => (s.id === r.playerId ? this.stars : Math.min(3, s.level | 0));
    // Officers on foot sized to each unit's vehicle; they fire when the suspect is fair game.
    const crews = r.policeCrews ??= new PoliceCrews(r.world, VEHICLES.police, { sizeOf: (k) => VEHICLES[k] ?? null });
    crews.sizeOf ??= (k) => VEHICLES[k] ?? null;
    crews.shootAt = (s) => (s.id === r.playerId ? this.weaponsFree || this.stars >= RESPONSE.shootStars : (s.level | 0) >= 3);
    // A crew on a call for service gets out at the scene and checks round it.
    crews.sceneOf = (unit) => {
      const c = police.calls?.find((q) => q.id === unit.suspectId);
      if (!c) return null;
      const s = c.scene ??= { id: c.id, x: c.x, z: c.z, call: true, urgent: c.urgent, level: 1, inVehicle: false, speed: 0 };
      s.urgent = c.urgent;
      return s;
    };
    // Alleys and parking lots cut how far ground units can see a suspect.
    this.cover ??= new Cover(r.course);
    police.coverOf = (s) => this.cover.sight(s.x, s.z);
    // Out of sight, units make for the search area's centre: it drifts the way the suspect was going.
    police.searchOf = (s) => (s.id === r.playerId && this.stars > 0 && this.search.active ? this.search : null);
    // A unit drives off only once its officers are back in.
    police.crewAboard = (u) => !(crews.crews.get(u.id)?.officers.some((o) => !o.down && o.state !== 'seated'));
    // ...and is not taken away while an officer of its crew is out in view: they would vanish with it.
    police.crewSeen = (u, players) => !!crews.crews.get(u.id)?.officers.some((o) => o.visible && !o.down && inSight(players, o.x, o.z));
    this.attached = true;
    return true;
  }

  get crews() {
    return this.roam.policeCrews ?? null;
  }

  _subscribe() {
    const r = this.roam;
    r.on?.('hit', (e) => this._onHit(e));
    r.on?.('fire', (e) => this._onMyFire(e));
    r.on?.('busted', () => this._onBusted());
    r.on?.('down', (e) => this._onDown(e));
    r.on?.('respawn', (e) => this._onRespawn(e));
    r.on?.('draw-people', (people) => this.drawPeople(people));
    r.on?.('remote-police', (e) => this._onRemote(e));
    r.on?.('emergency-call', (call) => this._onEmergency(call));
  }

  // ---------- calls for service (911 with no crime) ----------

  /**
   * Send police to check a place: a 911 call with no crime type or offender ('shots heard',
   * 'suspicious person', or nothing). Nobody gets heat for it.
   * @param {number} x @param {number} z
   * @param {{nature?: string|null}} [opts] the caller's words (police-crime.js callNature)
   * @returns {{status: 'dispatched'|'joined'|'holding'|'relayed'|'ignored', nature: string, eta: number|null, unit: string|null, callsign: string|null, line: string}}
   */
  dispatchCall(x, z, { nature = null } = {}) {
    const r = this.roam;
    const key = callNature(nature);
    const n = CALL_NATURES[key];
    const place = this.places.radioPlace(x, z);
    const out = { status: 'ignored', nature: key, eta: null, unit: null, callsign: null, line: '' };
    if (!finite(x) || !finite(z) || !r.world?.inBounds?.(x, z)) return out;
    if (combatWorld(r.world).safeZoneAt?.(x, z)) {
      out.line = 'School resource officers have that campus. I will pass it on.';
      return out;
    }
    this._attach();
    const police = r.systems?.police;
    const host = r.systems?.authority === 'host';
    if (!host || !police?.respondTo) {
      // A client: the host runs the police. Pass the call over the shared channel.
      if (r.net?.online && typeof r.net.sendLiveEv === 'function') {
        r.net.sendLiveEv(packCall(x, z, key));
        out.status = 'relayed';
        out.line = `Police are on the way to ${place || 'your location'}.`;
      }
      return out;
    }
    const res = police.respondTo(x, z, { nature: key, urgent: n.urgent });
    if (!res) return out;
    const id = res.unit?.id ?? null;
    out.unit = id;
    out.callsign = id ? callsign(id) : null;
    out.eta = res.eta != null ? Math.round(res.eta) : null;
    out.status = res.joined ? 'joined' : id ? 'dispatched' : 'holding';
    out.line = res.joined ? `We already have officers headed to ${place || 'that location'} for that.`
      : id ? `I have an officer on the way to ${place || 'your location'}${n.urgent ? ', lights and siren' : ''}.`
      : 'All units are tied up right now. Your call is holding and the next free unit will come to you.';
    if (!res.joined) {
      this.scanner.say(n.urgent ? 'callUrgent' : 'callRoutine', { label: n.label, place });
      if (id) this.scanner.say('callTake', { unit: id, eta: out.eta ? `${Math.max(1, Math.round(out.eta / 60))} minute${out.eta > 90 ? 's' : ''}` : '' });
    }
    return out;
  }

  /** The phone's 911 (phone-system.js): police calls become calls for service. */
  _onEmergency(call) {
    if (!call || call.service !== 'police' || call.handled) return;
    const res = this.dispatchCall(call.x, call.z, { nature: call.nature ?? call.reason ?? null });
    if (res.status === 'ignored') return;
    call.handled = true;
    call.units = res.callsign ? [res.callsign] : [];
    call.eta = res.eta;
    call.line = res.line;
  }

  /** Radio for calls: on scene, and clear when they leave (host). */
  _stepCalls() {
    const police = this.roam.systems?.police;
    const calls = police?.calls ?? [];
    for (const c of calls) {
      let said = this._callsSaid.get(c.id);
      if (!said) this._callsSaid.set(c.id, (said = { on: false, place: this.places.radioPlace(c.x, c.z) }));
      if (!said.on && c.onScene > 0) {
        said.on = true;
        said.unit = police.units.find((u) => u.suspectId === c.id)?.id;
        this.scanner.say('callOnScene', { unit: said.unit, place: said.place });
      }
    }
    if (this._callsSaid.size) {
      for (const [id, said] of this._callsSaid) {
        if (calls.some((c) => c.id === id)) continue;
        if (said.on) this.scanner.say('callClear', { unit: said.unit, place: said.place });
        this._callsSaid.delete(id);
      }
    }
  }

  // ---------- impound ----------

  /** The owned-car record (home-life.js) for a world vehicle, or null. */
  _owned(v) {
    const homes = this.roam.homes;
    if (!v?.id || typeof homes?.vehicle !== 'function') return null;
    try { return homes.vehicle(v.id) ?? null; } catch { return null; }
  }

  /** Tow an owned car to the impound lot (the player pays to get it back on the phone). */
  _impound(id, reason) {
    const homes = this.roam.homes;
    if (!id || typeof homes?.impoundVehicle !== 'function') return false;
    try {
      const res = homes.impoundVehicle(id, { reason });
      if (res?.ok) this.scanner.say('tow', { unit: this._nearestUnit(this.roam.player.x, this.roam.player.z)?.id });
      return !!res?.ok;
    } catch { return false; }
  }

  /** An owned car left behind with police after you: towed when officers reach it. */
  _stepAbandoned(dt, v, stars) {
    const r = this.roam;
    const own = v && v.kind !== 'heli' ? this._owned(v) : null;
    if (own) { this._lastCar = v.id; if (this.abandoned?.id === v.id) this.abandoned = null; }
    else if (this._lastCar) {
      if (stars > 0) this.abandoned = { id: this._lastCar, t: 0 };
      this._lastCar = null;
    }
    const a = this.abandoned;
    if (!a) return;
    const car = r.vehicles?.get?.(a.id);
    if (!car || car.driver) { if (!car) this.abandoned = null; return; }
    const p = r.player;
    const near = this._nearestUnit(car.x, car.z);
    const away = hypot(p.x - car.x, p.z - car.z) > 45;
    if (near && away && hypot(near.vehicle.x - car.x, near.vehicle.z - car.z) < 25) a.t += dt;
    // Towed off once officers have it, but not while the player can see it go (despawn-sight.js).
    if (a.t > 6 && (a.t > 600 || !inSight([{ x: p.x, z: p.z, heading: p.heading, view: r.cam?.yaw }], car.x, car.z))) {
      this._impound(a.id, 'abandoned in a pursuit');
      this.abandoned = null;
    }
    else if (!stars && a.t === 0) this.abandoned = null; // got away and nobody found it
  }

  // ---------- the shared scene (police-net.js) ----------

  /** A scene event from another player (roam-net.js passes 'pz' events through). */
  _onRemote(e) {
    const r = this.roam;
    const from = e?.remote?.id;
    if (typeof from !== 'string') return;
    const session = r.net?.session;
    const fromHost = !!session && authorityOf(session.players, session.host) === from;
    const scene = unpackScene(e.msg, r.net?.bounds ?? null, { fromHost });
    if (scene) this.remote.apply(from, scene, this.time);
    // Another player's 911 call: the host sends a unit.
    const call = unpackCall(e.msg, r.net?.bounds ?? null);
    if (call && r.systems?.authority === 'host' && !(this.time - (this._callFrom.get(from) ?? -Infinity) < 20)) {
      this._callFrom.set(from, this.time); // one call per player every 20 s
      this.dispatchCall(call.x, call.z, { nature: call.nature });
    }
  }

  /** Send my part of the scene: my helicopter, and the roadblocks and strips if I run the police. */
  _stepNet(host) {
    const net = this.roam.net;
    if (!net?.online || typeof net.sendLiveEv !== 'function') return;
    // Looked at ten times a second; packed only then.
    if (this.time - (this.netSend.checked ?? -Infinity) < 0.1) return;
    this.netSend.checked = this.time;
    const h = this.heli;
    const payload = packScene({ heli: h && !h.leaving ? h : null, roadblocks: this.roadblocks, strips: this.strips }, { host });
    if (!shouldSend(this.netSend, payload, this.time)) return;
    if (sceneBytes(payload) > PZ.maxBytes) { payload.rb = payload.rb?.slice(0, 1); payload.sp = payload.sp?.slice(0, 1); }
    net.sendLiveEv(payload);
  }

  /** Every helicopter in the sky (mine first, then other players'), for drawing and sound. */
  helicopters() {
    const out = this._heliBuf ??= [];
    out.length = 0;
    if (this.heli) out.push(this.heli);
    for (const h of this.remote.helis()) out.push(h);
    return out;
  }

  /** The nearest helicopter to (x, z), mine or another player's. */
  nearestHeli(x, z) {
    let best = null, bd = Infinity;
    for (const h of this.helicopters()) {
      const d = hypot(h.x - x, h.z - z);
      if (d < bd) { bd = d; best = h; }
    }
    return best;
  }

  /** Roadblocks to draw: mine and the host's (and the flares of lifted ones still in sight). */
  allRoadblocks() {
    const remote = this.remote.roadblocks();
    if (!remote.length && !this.leftovers.length) return this.roadblocks;
    const out = this._blockBuf ??= [];
    out.length = 0;
    for (const b of this.roadblocks) out.push(b);
    for (const b of remote) out.push(b);
    for (const b of this.leftovers) out.push(b);
    return out;
  }

  /** Strips to draw: those anyone can run over and lifted ones still lying in the road. */
  drawnStrips() {
    const live = this.allStrips();
    if (!this.leftovers.length) return live;
    const out = this._drawBuf ??= [];
    out.length = 0;
    for (const s of live) out.push(s);
    for (const l of this.leftovers) for (const s of l.strips) out.push(s);
    return out;
  }

  /** A lifted roadblock: its flares burn on and its strips lie inert where they were until out of everyone's sight. */
  _leaveBehind(b) {
    const strips = this.strips.filter((s) => s.block === b).map((s) => ({ ...s, block: null, inert: true }));
    if (!b.flares?.length && !strips.length) return;
    this.leftovers.push({ x: b.x, z: b.z, flares: b.flares ?? [], strips, units: [], age: 0, lifted: true });
    if (this.leftovers.length > 4) this.leftovers.shift();
  }

  _stepLeftovers(dt) {
    if (!this.leftovers.length) return;
    const r = this.roam, p = r.player;
    const players = [{ x: p.x, z: p.z, heading: p.heading, view: r.cam?.yaw }];
    this.leftovers = this.leftovers.filter((l) => (l.age += dt) < 600 && inSight(players, l.x, l.z, 300));
  }

  /** Spike strips anyone can run over: mine and the host's. */
  allStrips() {
    const remote = this.remote.strips();
    if (!remote.length) return this.strips;
    const out = this._stripBuf ??= [];
    out.length = 0;
    for (const s of this.strips) out.push(s);
    for (const s of remote) out.push(s);
    return out;
  }

  // ---------- crimes in ----------

  /**
   * Report a crime by the local player (the one route for every module).
   * @param {string} kind a police-crime.js CRIMES kind or alias ('gunshot', 'assault', 'carTheft', 'arson', 'hitPed', ...)
   * @param {number} x @param {number} z where it happened
   * @param {number} [severity] 0.25..4 times the kind's heat
   * @param {number|{civilians?: number, officers?: number}|null} [witnesses] counts, or null to look round for them
   * @param {{offender?: string, immediate?: boolean, caller?: number, vehicle?: {kind?: string, colour?: number, plate?: string, id?: string}, call?: boolean}} [opts]
   *   vehicle: the suspect's car, read out with the call and looked out for afterwards
   * @returns {{status: string, delay: number, points: number}}
   */
  reportCrime(kind, x, z, severity = 1, witnesses = null, opts = {}) {
    const r = this.roam;
    const k = opts.call ? null : crimeKind(kind);
    // No crime named (or opts.call): a caller with a location and no offender. Send a unit to check.
    if (!k) {
      if (!finite(x) || !finite(z)) return { status: 'ignored', delay: 0, points: 0 };
      const res = this.dispatchCall(x, z, { nature: kind });
      return { status: res.status, delay: res.eta ?? 0, points: 0, ...res };
    }
    if (!finite(x) || !finite(z)) return { status: 'ignored', delay: 0, points: 0 };
    const p = r.player;
    // Golf rounds and school grounds are off limits; everywhere else, indoors included, counts.
    if (p?.protected || p?.mode === 'golf' || combatWorld(r.world).safeZoneAt?.(x, z)) return { status: 'ignored', delay: 0, points: 0 };
    this._attach();
    let w = witnesses;
    let found = null;
    if (w == null) {
      found = witnessesOf(k, x, z, { civilians: this._civilians(), officers: this._officerPoints(), clear: this.clear });
      w = { civilians: found.civilians, officers: found.officers };
    }
    const offender = opts.offender ?? r.playerId;
    const civ = typeof w === 'number' ? w : w?.civilians | 0;
    const cops = typeof w === 'number' ? 0 : w?.officers | 0;
    // Civilians who saw it run, then phone 911 (peds.js, host only): the call comes back through takeCalls().
    if (!opts.immediate && !cops && civ > 0 && r.systems?.authority === 'host' && CRIMES[k].delay[1] > 0) {
      const caller = this._caller(k, x, z);
      if (caller != null) {
        r.systems.peds.victimOfCrime(caller.x, caller.z, { id: caller.id, from: [x, z], offender, crime: k, react: 'call' });
      }
    }
    const res = this.desk.report(k, x, z, severity, { civilians: civ, officers: cops }, { offender, immediate: !!opts.immediate, vehicle: opts.vehicle ?? null });
    if (res.status === 'merged') this._described();
    if (k === 'register' && r.inside) r.heatIncidentInterior = r.inside.b.id;
    // Officers saw it: radio traffic now.
    if (res.status === 'radioed') this._dueNow();
    return res;
  }

  /** roam.js reportHeat(event, at) lands here. Returns true when handled. */
  crime(event, at) {
    const k = crimeKind(event);
    if (!k) return false;
    const [x, z] = at ?? [this.roam.player.x, this.roam.player.z];
    // The roam.js events already know someone saw: a theft from traffic has its driver, a robbery its victim.
    const known = { theft: 1, robbery: 1, register: 1, hitCar: 0, shot: 0, hitPed: 0, kill: 0, brandish: 1 }[event];
    let w = null;
    if (known) {
      const found = witnessesOf(k, x, z, { civilians: this._civilians(), officers: this._officerPoints(), clear: this.clear });
      w = { civilians: Math.max(known, found.civilians), officers: found.officers };
    }
    // A car taken from traffic: the driver saw it and can describe it.
    const car = event === 'theft' || event === 'robbery' ? this.roam.myVehicle?.() : null;
    this.reportCrime(k, x, z, 1, w, car && car.kind !== 'heli' ? { vehicle: { kind: car.kind, colour: car.colour, plate: car.plate, id: car.id } } : {});
    return true;
  }

  /** A 911 call from peds.takeCalls(): `{id, x, z, crime}`. */
  call(c) {
    if (!c || c.id !== this.roam.playerId) return;
    const k = crimeKind(c.crime) ?? 'brandish';
    const open = this.desk.pending.find((q) => q.kind === k && hypot(q.x - c.x, q.z - c.z) < 90);
    if (open) { open.due = this.desk.time; open.by = 'caller'; }
    // A late call about an incident already reported joins it (police-crime.js CrimeDesk).
    else if (this.desk.report(k, c.x, c.z, 1, 1, { offender: c.id, immediate: true, vehicle: c.vehicle ?? null }).status === 'merged') this._described();
  }

  /** A late caller described the car of a report already out: radio it and look out for it. */
  _described() {
    for (const f of this.desk.filed) {
      if (!f.described) continue;
      f.described = false;
      if (f.offender !== this.roam.playerId) continue;
      this._lookout(f.vehicle, f.kind, CRIMES[f.kind]?.label);
      this.scanner.say('describe', { vehicle: describeVehicle(f.vehicle.kind, f.vehicle.colour), plate: f.vehicle.plate ? `plate ${f.vehicle.plate}` : '', label: CRIMES[f.kind]?.label });
    }
  }

  /** Police look out for this car from now on. */
  _lookout(car, crime, label) {
    if (!car) return;
    const old = this.bolo.find((b) => (car.id && b.car.id === car.id) || (car.plate && b.car.plate === car.plate));
    if (old) { old.t = this.time; old.crime = crime; old.label = label; return; }
    this.bolo.push({ car, crime, label, t: this.time, spotted: -Infinity });
    if (this.bolo.length > 8) this.bolo.shift();
  }

  /** A unit or an officer sees a car named in a report with you at the wheel: a new chase. */
  _stepBolo(dt, v, stars) {
    if (!this.bolo.length || (this.boloIn -= dt) > 0) return;
    this.boloIn = 0.5;
    if (this.bolo.some((b) => this.time - b.t > CHASE.boloLife)) this.bolo = this.bolo.filter((b) => this.time - b.t <= CHASE.boloLife);
    if (!v || stars > 0 || this.outcome) return;
    const b = this.bolo.find((q) => sameVehicle(q.car, v));
    if (!b || this.time - b.spotted < CHASE.boloAgain) return;
    let who = null;
    for (const u of this.roam.systems?.police?.units ?? []) {
      const pv = u.vehicle;
      if (!pv || pv.wrecked || hypot(pv.x - v.x, pv.z - v.z) > CHASE.boloRange || !this.clear(pv.x, pv.z, v.x, v.z)) continue;
      who = u;
      break;
    }
    if (!who) {
      for (const o of this.crews?.officers ?? []) {
        if (o.down || hypot(o.x - v.x, o.z - v.z) > CHASE.boloRange || !this.clear(o.x, o.z, v.x, v.z)) continue;
        who = { id: o.unit, vehicle: o };
        break;
      }
    }
    if (!who) return;
    b.spotted = this.time;
    const crime = CRIMES[b.crime] ? b.crime : 'carTheft';
    this._apply({ kind: crime, x: v.x, z: v.z, points: CRIMES[crime].points, by: 'bolo', offender: this.roam.playerId, label: b.label ?? CRIMES[crime].label,
      vehicle: b.car, unit: who.id, dir: compass(v.heading) });
  }

  _dueNow() {
    for (const rep of this.desk.step(0)) this._apply(rep);
  }

  /** A report reaches dispatch: heat, the incident for units to drive to, radio. */
  _apply(rep) {
    const r = this.roam;
    if (rep.offender !== r.playerId) return;
    const added = reportPoints(r.heatState, rep.points, { protected: r.player.protected || r.player.mode === 'golf', world: combatWorld(r.world), at: [rep.x, rep.z] });
    if (!(added > 0)) return;
    r.systems?.police?.noteIncident(r.playerId, [rep.x, rep.z]);
    this.lastReport = [rep.x, rep.z, ...this._seenLeaving(rep)];
    // The suspect's car: from the report, or the one the car-theft module pinned on the call.
    const car = rep.vehicle ?? (typeof rep.theftCar === 'string' ? reportVehicle({ id: rep.theftCar, ...this._carOf(rep.theftCar) }) : null);
    if (car) this._lookout(car, rep.kind, rep.label);
    const described = !!car && (car.kind || car.colour != null) && !/\(/.test(rep.label ?? '');
    let kind = rep.by === 'officer' ? 'radioed' : rep.by === 'alarm' ? 'alarm' : rep.by === 'discovery' ? 'discovery' : rep.by === 'bolo' ? 'bolo' : 'call';
    if (described && (kind === 'call' || kind === 'radioed')) kind += 'Car';
    this.scanner.say(kind, { label: rep.label, place: this.places.radioPlace(rep.x, rep.z), street: this.places.radioStreet(rep.x, rep.z),
      unit: rep.unit ?? this._nearestUnit(rep.x, rep.z)?.id, dir: rep.dir ?? '',
      vehicle: described ? describeVehicle(car.kind, car.colour) : '', plate: car?.plate ? `plate ${car.plate}` : '' });
  }

  /**
   * [vx, vz] of the suspect as a caller watched them go (the search area drifts that way, police-crime.js),
   * or [] for an alarm, a discovery or a suspect already out of the caller's sight.
   */
  _seenLeaving(rep) {
    const r = this.roam;
    if (rep.by === 'alarm' || rep.by === 'discovery') return [];
    const p = r.player;
    const v = r.myVehicle?.();
    const vx = v ? Math.sin(v.heading) * v.speed : r.avatar?.vx ?? 0;
    const vz = v ? -Math.cos(v.heading) * v.speed : r.avatar?.vz ?? 0;
    if (!(hypot(vx, vz) > 3) || hypot(p.x - rep.x, p.z - rep.z) > CHASE.callerSight) return [];
    return [vx, vz];
  }

  /** {kind, colour} of a world vehicle by id, for a description. */
  _carOf(id) {
    const v = this.roam.vehicles?.get?.(id);
    return v ? { kind: v.kind, colour: v.colour, plate: v.plate } : {};
  }

  _civilians() {
    return this.roam.systems?.peds?.peds ?? [];
  }

  /** Police who could witness: units in cars and officers on foot. */
  _officerPoints() {
    const out = this._officerBuf ??= [];
    out.length = 0;
    for (const u of this.roam.systems?.police?.units ?? []) if (activePolice(u)) out.push(u.vehicle);
    for (const o of this.crews?.officers ?? []) if (!o.down) out.push(o);
    return out;
  }

  /** The witness nearest the crime who could phone it in. */
  _caller(k, x, z) {
    const c = CRIMES[k];
    let best = null, bd = Infinity;
    for (const q of this._civilians()) {
      if (q.state === 'down' || q.state === 'gone' || q.child) continue;
      const d = hypot(q.x - x, q.z - z);
      if (d < bd && (d <= c.hear || (d <= c.see && this.clear(q.x, q.z, x, z)))) { best = q; bd = d; }
    }
    return best;
  }

  _nearestUnit(x, z) {
    let best = null, bd = Infinity;
    for (const u of this.roam.systems?.police?.units ?? []) {
      if (!activePolice(u)) continue;
      const d = hypot(u.vehicle.x - x, u.vehicle.z - z);
      if (d < bd) { best = u; bd = d; }
    }
    return best;
  }

  // ---------- events ----------

  _onHit(e) {
    const r = this.roam;
    if (!e || e.by === 'police') return;
    const id = e.id;
    if (typeof id === 'string' && id.startsWith('officer:')) {
      // My bullet, fist or car struck an officer on foot.
      const crews = this.crews;
      const o = crews?.find(id);
      if (!o) return;
      const well = o.health >= CREW.shaken;
      const res = crews.hit(id, e.damage ?? 0, { from: e.from ? [e.from[0], e.from[2]] : null, part: e.part, weapon: e.weapon, heavy: e.heavy });
      if (res?.hit) recordHit(r.pedHits, id, e.part, e.from, e.point, r.time);
      if (res?.dropped) r.dropped?.add(res.dropped, o, [(o.vx ?? 0) * 0.8 + Math.cos(o.heading), (o.vz ?? 0) * 0.8 + Math.sin(o.heading)], o.heading, DROPPED_ROUNDS[res.dropped] ?? 6);
      // roam.js marks the hit before the officer's own health is known here: a takedown shows as one.
      if (res?.killed && e.weapon !== 'vehicle') r.hud?.hitMarker?.(true, e.part);
      this.weaponsFree = this.weaponsFree || e.weapon !== 'fist';
      const kind = res?.killed ? 'killCop' : e.weapon === 'fist' ? 'assault' : e.weapon === 'vehicle' ? 'hitCop' : 'shootCop';
      this.reportCrime(kind, o.x, o.z, 1, { officers: 1 }, { immediate: true });
      this.scanner.say(res?.killed ? 'officerDown' : well && o.health < CREW.shaken ? 'officerHurt' : 'shots', { unit: o.unit, place: this.places.radioPlace(o.x, o.z), street: this.places.radioStreet(o.x, o.z) });
      return;
    }
    if (!isUnitId(id)) return;
    const u = r.systems?.police?.units.find((q) => q.id === id);
    if (!u) return;
    const last = this.copHitAt.get(id) ?? -Infinity;
    if (e.weapon === 'vehicle') {
      if (!(e.speed > 4) || this.time - last < CHASE.ramCooldown) return;
      this.copHitAt.set(id, this.time);
      this.reportCrime('ramCop', u.vehicle.x, u.vehicle.z, clamp(e.speed / 10, 0.5, 2), { officers: 1 }, { immediate: true });
      this.scanner.say('ramCop', { unit: id, street: this.places.radioStreet(u.vehicle.x, u.vehicle.z) });
    } else {
      this.weaponsFree = true;
      if (this.time - last < 2) return;
      if (this.copHitAt.size > 32) for (const [k, t] of this.copHitAt) if (this.time - t > 30) this.copHitAt.delete(k);
      this.copHitAt.set(id, this.time);
      this.reportCrime('shootCop', u.vehicle.x, u.vehicle.z, 1, { officers: 1 }, { immediate: true });
      this.scanner.say('shots', { unit: id, street: this.places.radioStreet(u.vehicle.x, u.vehicle.z) });
    }
  }

  _onBusted() {
    const r = this.roam;
    // The car you were arrested in (or left in the chase) is towed once you are out of it.
    const v = r.myVehicle?.();
    this.impoundAfter = (v && this._owned(v) ? v.id : null) ?? this.abandoned?.id ?? null;
    this.abandoned = null;
    this.outcome = { kind: 'busted', t: 0, stars: Math.max(1, this.peakStars), at: [r.player.x, r.player.z], heading: r.player.heading };
    this.scanner.clear();
    this.scanner.say('busted', { unit: this._nearestUnit(r.player.x, r.player.z)?.id });
    this.audio?.radio();
    this._reset(false);
  }

  _onDown(e) {
    const r = this.roam;
    if (r.busted || e?.cause === 'busted') return;
    this.outcome = { kind: 'wasted', t: 0, stars: this.peakStars, at: [r.player.x, r.player.z] };
    if (this.peakStars > 0) {
      this.scanner.clear();
      this.scanner.say('wasted', { unit: this._nearestUnit(r.player.x, r.player.z)?.id, place: this.places.radioPlace(r.player.x, r.player.z) });
    }
  }

  _onRespawn(e) {
    const r = this.roam;
    const o = this.outcome;
    this.outcome = null;
    this._reset(true);
    if (this.impoundAfter) { this._impound(this.impoundAfter, 'seized at your arrest'); this.impoundAfter = null; }
    if (!o) return;
    const fee = o.kind === 'busted' ? CHASE.fine[clamp(o.stars | 0, 1, 5)] : e?.reason === 'down' ? CHASE.hospitalBill : 0;
    if (fee > 0) this._charge(feeFor(fee, r.wallet?.cash ?? 0, o.kind === 'busted' ? LOSS_SHARE.fine : LOSS_SHARE.hospital), o.kind === 'busted' ? 'Fine' : 'Hospital bill');
    this.hud?.outcome(null);
  }

  /** Take money from the wallet, as much as there is. */
  _charge(amount, what) {
    const r = this.roam;
    const w = r.wallet;
    if (!w?.lock) return;
    Promise.resolve(w.lock(() => {
      w.refresh?.();
      const paid = Math.min(Math.max(0, w.cash), amount);
      w.cash -= paid;
      w.save?.();
      return paid;
    })).then((paid) => {
      r.hud?.setCash?.(w.cash);
      const text = paid >= amount ? `${what} $${paid}` : paid > 0 ? `${what} $${amount} · paid $${paid}, the rest written off` : `${what} $${amount} · no cash, written off`;
      r.hud?.toast?.(text, 'bad');
    }).catch(() => {});
  }

  /** Award cash and an adrenaline breather for shaking a wanted level alive. */
  _rewardEscape(stars) {
    const r = this.roam;
    const bonus = CHASE.evadeBonus[clamp(stars | 0, 1, 5)] ?? 0;
    r.adrenalineHeal?.(6 + stars * 2);
    if (!(bonus > 0)) return;
    r.wallet?.awardCash?.(bonus)?.then?.((earned) => {
      if (earned > 0) {
        r.hud?.setCash?.(r.wallet.cash);
        r.hud?.showNotice?.(`Escaped ${stars}★ +$${earned}`, 2.1);
      }
    })?.catch?.(() => {});
  }

  /** What the HUD shows someone police are after (city-goals-view.js, town-tape-field.js). */
  getaway() {
    return getawayCard(this, SHOPS.spray.at);
  }

  /** The street route to the body shop, refreshed once a second. */
  shopRoute(shop) {
    const r = this.roam, c = this._shopRoute;
    if (c && this.time - c.t < 1) return c.nav;
    const nav = r.town?.atlas?.routeFor(r.player, [shop[0], shop[1]]) ?? null;
    this._shopRoute = { t: this.time, nav };
    return nav;
  }

  /** Lift everything (arrest, death, cold). */
  _reset(all) {
    const police = this.roam.systems?.police;
    for (const b of this.roadblocks) { for (const u of b.units) u.parked = false; this._leaveBehind(b); }
    this.roadblocks.length = 0;
    this.strips.length = 0;
    if (this.heli) this.heli.leaving = true;
    this.heliIn = null;
    this.weaponsFree = false;
    this.footArrest = 0;
    this.tackle = 0;
    this.fire.clear();
    this.npcFire.clear();
    this.desk.clear();
    this.search.active = false;
    if (police) for (const u of police.units) { u.role = null; u.pit = null; u.blockAt = null; }
  }

  // ---------- every frame ----------

  /** Called from roam.js stepCombat before heat steps. */
  step(dt) {
    const r = this.roam;
    if (!(dt > 0) || !this._attach()) return;
    this.time += dt;
    const p = r.player;
    const heat = r.heatState;
    const host = r.systems.authority === 'host';
    for (const rep of this.desk.step(dt)) this._apply(rep);
    const v = r.myVehicle();
    const speed = v ? hypot(v.speed, v.lat ?? 0) : hypot(r.avatar?.vx ?? 0, r.avatar?.vz ?? 0);
    const heading = v ? v.heading : p.heading;
    const vx = v ? Math.sin(v.heading) * v.speed : r.avatar?.vx ?? 0;
    const vz = v ? -Math.cos(v.heading) * v.speed : r.avatar?.vz ?? 0;
    const seen = !!r.seenByPolice;
    const live = p.mode !== 'down' && p.mode !== 'golf';

    // Stars from heat; the 2-bit level everyone else uses follows from the same value.
    const stars = heat.level > 0 ? clamp(starsFor(heat.value), 1, 5) : 0;
    if (stars > this.stars && live) {
      if (stars === 4) this.scanner.say('escalate4');
      if (stars === 5) this.scanner.say('escalate5');
      if (stars >= RESPONSE.shootStars && !this.weaponsFree) this.scanner.say('weaponsFree');
    }
    if (stars === 0 && this.stars > 0 && live) {
      // Escape money is for a chase: police have to have seen you.
      if (!this.outcome && this.contact) {
        this._rewardEscape(clamp(Math.max(this.peakStars, this.stars) | 0, 1, 5));
        r.town?.update?.({ type: 'police-shaken' })?.catch?.(() => {});
      }
      this.scanner.say('cleared');
      this._reset(true);
    }
    this.stars = stars;
    if (!stars) { this.contact = false; this.coldFrom = 0; }
    else if (seen || this.heliSees) this.contact = true;
    if (stars > 0) this.peakStars = stars;
    else if (!this.outcome) this.peakStars = 0;

    if (live && stars > 0) {
      // Pursuit radio traffic as sight comes and goes.
      const unit = this._nearestUnit(p.x, p.z)?.id;
      const street = this.places.radioStreet(p.x, p.z);
      if (seen && !this.seenBefore) {
        // A car sitting still is not yet "failing to yield".
        this.scanner.say(v ? (speed < 3 ? 'stopped' : 'pursuit') : 'onFoot', { unit, street, dir: compass(heading), vehicle: v ? describeVehicle(v.kind, v.colour) : '', speed: speedCall(speed) });
        this.updateIn = 14;
      } else if (!seen && this.seenBefore) {
        // Lost in an alley or a parking lot, or just lost.
        const cover = this.cover?.at(p.x, p.z);
        this.scanner.say(cover === 'alley' ? 'lostAlley' : cover === 'lot' ? 'lostLot' : 'lost',
          { unit, street, dir: compass(heading), place: this.places.radioPlace(p.x, p.z) });
      }
      // The lead car calls the chase as it goes: direction, street, cross streets, speed.
      if (seen && v && (this.updateIn -= dt) <= 0) {
        this.updateIn = 13 + this.rng() * 8;
        this.scanner.say('update', { unit, street, dir: compass(heading), speed: speedCall(speed), cross: this.places.crossAhead(p.x, p.z, heading, this.places.street(p.x, p.z)) });
      }
      if (seen && this.wasInVehicle && !v) this.scanner.say('footPursuit', { unit, street, dir: compass(heading) });
      // Failing to stop for lights and siren raises heat, up to three stars by itself.
      if (seen && speed > (v ? 9 : 3.5)) {
        const cap = heatForStars(CHASE.evadeCap + 1) - 1;
        if (heat.value < cap) {
          const k = v ? clamp(speed / 20, 0.5, 2) : 0.5;
          heat.value = Math.min(cap, heat.value + CRIMES.evading.points * k * dt);
          heat.quiet = 0;
        }
      }
      // While seen, units radio the suspect's position (the dispatch point follows).
      this.noteIn -= dt;
      if ((seen || this.heliSees) && this.noteIn <= 0) {
        this.noteIn = 1.5;
        r.systems.police.noteIncident(r.playerId, [p.x, p.z]);
      }
    }
    this.seenBefore = seen && stars > 0;
    this.wasInVehicle = !!v;

    // Reckless driving past a patrol car.
    if (live && v && v.kind !== 'heli') {
      const cops = this._officerPoints();
      if (recklessNearPolice(v, cops, this.reckless, dt, this.clear)) {
        this.reportCrime('reckless', v.x, v.z, 1, { officers: 1 }, { immediate: true });
        if (!stars) this.scanner.say('reckless', { unit: this._nearestUnit(v.x, v.z)?.id, street: this.places.radioStreet(v.x, v.z), dir: compass(v.heading), vehicle: describeVehicle(v.kind, v.colour), speed: speedCall(speed) });
      }
      this._runOverOfficers(v);
    }

    // The search area: where police comb after losing sight. Heat cools slowly while the suspect
    // hides inside it and faster once they slip out of it.
    this.search.update(dt, { stars, seen: seen || this.heliSees, suspect: { x: p.x, z: p.z, vx, vz }, report: this.lastReport });
    this.lastReport = null;
    heat.grace = CHASE.grace[stars] ?? CHASE.grace[0];
    if (!stars || seen || this.heliSees) heat.cool = 1;
    else if (this.search.contains(p.x, p.z)) heat.cool = 0.4;
    else heat.cool = this.search.outside >= SEARCH.outsideGrace ? 1 + SEARCH.outsideCool : 1;

    // Escalation.
    this._stepHeli(dt, stars, live, vx, vz);
    if (host) this._stepRoadblocks(dt, stars, live, v, speed);
    this._stepLeftovers(dt);
    this._stepSpikes(dt, v);
    this.remote.step(this.time, dt);
    this._stepNet(host);
    if (host) this._stepCalls();
    this._stepAbandoned(dt, v, stars);
    this._stepBolo(dt, v, stars);
    for (const ev of this.tactics.take()) {
      if (ev.suspect !== r.playerId) continue;
      if (ev.type === 'pit') { this.scanner.say('pit', { unit: ev.unit }); this._pitWatch = { unit: ev.unit, t: 0, yaw: v?.heading ?? 0 }; }
      else if (ev.type === 'ram') this.scanner.say('ram', { unit: ev.unit });
      else if (ev.type === 'block') this.scanner.say('block', { unit: ev.unit, street: this.places.radioStreet(ev.at[0], ev.at[1]) });
      else if (ev.type === 'box') this.scanner.say('box', { unit: ev.unit });
    }
    if (this._pitWatch && v) {
      const w = this._pitWatch;
      w.t += dt;
      if (Math.abs(Math.atan2(Math.sin(v.heading - w.yaw), Math.cos(v.heading - w.yaw))) > 0.7) { this.scanner.say('pitDone', { unit: w.unit }); this._pitWatch = null; }
      else if (w.t > 4) this._pitWatch = null;
    }

    // Officers on foot shoot back and make arrests.
    if (live && stars > 0) {
      this._stepShooting(dt, v);
      this._stepOrder(v);
      this._stepFootArrest(dt, v, speed);
    } else { this.fire.clear(); this.orderedAt = null; }

    // Busted: hold the fade while the officer walks up and cuffs.
    const o = this.outcome;
    if (o) {
      o.t += dt;
      const scene = o.kind === 'busted' ? CHASE.arrestScene : CHASE.wastedScene;
      if (p.mode === 'down') p.downFor = Math.min(p.downFor, 3.5 * clamp(o.t / scene, 0, 1));
    }
    const line = this.scanner.step(dt);
    if (line) { this.lastLine = line; this.audio?.radio(); }
  }

  /**
   * How far ground units can see the local player (roam.js passes it to policeSees): cut short in
   * alleys and parking lots, undefined (the default range) in the open.
   */
  sightRange(me) {
    return (me && this.cover?.sight(me.x, me.z)) ?? undefined;
  }

  /** Is the suspect seen from the air (feeds roam.js seenByPolice)? */
  sees() {
    return this.heliSees;
  }

  _stepHeli(dt, stars, live, vx, vz) {
    const r = this.roam;
    const p = r.player;
    if (stars >= RESPONSE.heliStars && live) {
      if (!this.heli || this.heli.leaving) {
        this.heliIn ??= CHASE.heliDelay;
        this.heliIn -= dt;
        if (this.heliIn <= 0) {
          this.heliIn = null;
          // From the hospital helipad side of town, or wherever is far enough away.
          const a = Math.atan2(p.x - 443, -(p.z + 439));
          const x = p.x - Math.sin(a) * HELI.arrive, z = p.z + Math.cos(a) * HELI.arrive;
          if (!this.heli || this.heli.leaving) this.heli = new Helicopter(x, z, r.world.heightAt(x, z));
          this.heli.leaving = false;
          this.scanner.say('heli');
        }
      }
    } else if (this.heli && !this.heli.leaving && stars < 2) this.heli.leaving = true;
    const h = this.heli;
    if (!h) { this.heliSees = false; return; }
    const known = !!r.seenByPolice || this.search.contains(p.x, p.z);
    const covered = (x, z) => p.mode === 'interior' || !!r.world.buildingAt?.(x, z);
    const wasSeeing = this.heliSees;
    h.step(dt, live ? { x: p.x, z: p.z, vx, vz, known } : null, (x, z) => r.world.heightAt(x, z), covered);
    this.heliSees = !h.leaving && h.sees && live && !p.protected;
    if (wasSeeing && !this.heliSees && live && stars > 0) this.scanner.say('heliLost', { street: this.places.radioStreet(p.x, p.z) });
    if (h.leaving && hypot(h.x - p.x, h.z - p.z) > 700) this.heli = null;
  }

  _stepRoadblocks(dt, stars, live, v, speed) {
    const r = this.roam;
    const p = r.player;
    const remote = r.remoteSuspects ?? [];
    // Lift blocks their suspect has passed, that are stale, or whose suspect is no longer wanted.
    for (const b of this.roadblocks) {
      b.age += dt;
      const mine = (b.suspect ?? r.playerId) === r.playerId;
      const s = mine ? p : remote.find((q) => q.id === b.suspect);
      const wanted = mine ? stars >= 2 : (s?.level | 0) >= 2;
      const fx = Math.sin(b.heading), fz = -Math.cos(b.heading);
      const beyond = s ? (s.x - b.x) * fx + (s.z - b.z) * fz : Infinity;
      if (b.age > RESPONSE.roadblockLife || beyond > RESPONSE.roadblockPassed || !wanted) {
        for (const u of b.units) u.parked = false; // they join the chase
        b.done = true;
      }
    }
    if (this.roadblocks.some((b) => b.done)) {
      for (const b of this.roadblocks) if (b.done) this._leaveBehind(b);
      this.roadblocks = this.roadblocks.filter((b) => !b.done);
      this.strips = this.strips.filter((s) => this.roadblocks.includes(s.block) || !s.block);
    }
    const used = new Set(this.roadblocks.map((b) => b.road));
    // Other players with three or more stars (the wire carries levels up to 3) get them too.
    this.remoteBlockIn ??= new Map();
    for (const s of remote) {
      let t = (this.remoteBlockIn.get(s.id) ?? 0) - dt;
      if ((s.level | 0) >= 3 && s.inVehicle && !s.protected && Math.abs(s.speed) >= 10 && t <= 0
        && this.roadblocks.length < RESPONSE.maxRoadblocks && !this.roadblocks.some((b) => b.suspect === s.id)) {
        t = RESPONSE.roadblockEvery;
        const c = chokeAhead(this.chokes, { x: s.x, z: s.z, heading: s.heading, speed: Math.abs(s.speed) }, used);
        if (c && this.placeRoadblock(c, { x: s.x, z: s.z }, 3, s.id)) used.add(c.road);
      }
      this.remoteBlockIn.set(s.id, t);
    }
    this.roadblockIn -= dt;
    if (!live || !v || v.kind === 'heli' || stars < RESPONSE.roadblockStars || speed < 10 || this.roadblockIn > 0) return;
    if (this.roadblocks.length >= RESPONSE.maxRoadblocks) return;
    this.roadblockIn = RESPONSE.roadblockEvery;
    const c = chokeAhead(this.chokes, { x: p.x, z: p.z, heading: v.heading, speed }, used, (x, z) => this.clear(p.x, p.z, x, z));
    if (c) this.placeRoadblock(c, { x: p.x, z: p.z }, stars);
  }

  /**
   * Put up a roadblock at a chokepoint for a suspect (the local player unless `suspectId` names
   * another player; also used by evidence scripts).
   * @returns {object|null} the roadblock {x, z, heading, units, spikes, flares, name, suspect}
   */
  placeRoadblock(c, from, stars = this.stars, suspectId = this.roam.playerId) {
    const r = this.roam;
    const police = r.systems?.police;
    if (!police) return null;
    const plan = layoutRoadblock(c, from);
    const units = [];
    plan.cars.forEach((car, k) => {
      const type = stars >= 4 ? (k === 1 ? 'trooper' : 'sheriff') : k === 1 ? 'patrol' : 'sheriff';
      const u = police.placeUnit({ type, x: car.x, z: car.z, heading: car.heading, suspectId });
      if (u) units.push(u);
    });
    if (!units.length) return null;
    const block = { ...plan, units, age: 0, suspect: suspectId };
    this.roadblocks.push(block);
    const mine = suspectId === r.playerId;
    if (stars >= RESPONSE.spikeStars) {
      const strip = { ...plan.spikes, block, hit: false };
      this.strips.push(strip);
      if (mine) this.scanner.say('spikes', { unit: units[0].id, place: plan.name });
    } else if (mine) this.scanner.say('roadblock', { unit: units[0].id, place: plan.name });
    if (mine && stars >= RESPONSE.spikeStars) this.scanner.say('roadblock', { unit: units[0].id, place: plan.name });
    return block;
  }

  _stepSpikes(dt, v) {
    const wheels = this._wheelsPrev ??= [[0, 0], [0, 0], [0, 0], [0, 0]];
    if (!v || v.kind === 'heli' || wheels.car !== v) { wheels.primed = false; wheels.car = v?.kind === 'heli' ? null : v; }
    this.sparks = 0;
    if (!wheels.car) return;
    // Each tyre that rolls across a strip is punctured (vehicle.js lets it down over a few seconds,
    // then the car runs on its rims: less grip, more drag, a pull to the flat side).
    const hit = this._stripsHit ??= [];
    if (spikeTyres(v, this.allStrips(), wheels, puncture, wheelPoint, hit)) {
      this.audio?.pop();
      for (const s of hit) {
        if (!s.hit) this.scanner.say('spiked', { unit: s.block?.units?.[0]?.id });
        s.hit = true;
      }
    }
    // Bare rims on the road strike sparks.
    if (v.rimScrape > 3) this.sparks = v.rimScrape;
  }


  /** My car striking officers on foot (they are not in vehicle.js's body list). */
  _runOverOfficers(v) {
    const crews = this.crews;
    if (!crews) return;
    const spec = VEHICLES[v.kind] ?? VEHICLES.car;
    const sp = hypot(v.speed, v.lat ?? 0);
    if (sp < 3) return;
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
    for (const o of crews.officers) {
      if (o.down) continue;
      const dx = o.x - v.x, dz = o.z - v.z;
      if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue;
      const along = dx * fx + dz * fz, side = -dx * fz + dz * fx;
      if (Math.abs(along) > spec.length / 2 + 0.3 || Math.abs(side) > spec.width / 2 + 0.3) continue;
      const damage = vehicleHitDamage(sp);
      const point = [o.x, o.y + 0.9, o.z];
      const from = [v.x, v.y + 0.6, v.z];
      this.roam.hitEffects?.burst(point, from, this.roam.time, { intense: sp >= 12, weapon: 'vehicle', damage, speed: sp, vehicle: v });
      this._onHit({ kind: 'player', id: o.id, damage, weapon: 'vehicle', from, speed: sp });
    }
  }

  // ---------- officers fire back ----------

  _stepShooting(dt, v) {
    const r = this.roam;
    const p = r.player;
    const f = this.fire;
    if (this.crews && this.time >= (this.parkedAt ?? 0)) { this.parkedAt = this.time + 0.4; this.crews.parked = this._parkedCars(); }
    if (p.protected || p.mode === 'interior' || p.mode === 'swim' || !(this.weaponsFree || this.stars >= RESPONSE.shootStars)) { f.clear(); return; }
    f.begin(this.time, this.stars);
    // On foot.
    for (const o of this.crews?.officers ?? []) {
      o.up = false;
      o.reloadProgress = f.reload(o.id);
      if (!o.canShoot || o.down) continue;
      this._take(f, o.id, o.gun, [o.x, o.y + (o.kneel ? 1.08 : 1.46), o.z], v, { cover: !!o.hid, hurt: o.health < 50, words: 'Police! Drop the weapon!' });
      o.up = !!f.get(o.id)?.up;
      o.blind = f.get(o.id)?.mark ? 0 : o.blind + dt; // no line for a while: npc-officers.js brings them round
    }
    this._stepGas(dt, v);
    // From cars: the partner leans out at high stars (combat-driveby.js sway for a moving car).
    if (this.stars < (this.weaponsFree ? 3 : CHASE.carShootStars)) return;
    for (const u of r.systems.police.units) {
      if (u.suspectId !== r.playerId || u.state !== 'chase' || !activePolice(u) || u.parked) continue;
      if ((UNIT_TYPES[unitType(u.id)]?.crew ?? 2) < 2) continue;
      const c = u.vehicle;
      if (Math.abs(c.x - p.x) > 45 || Math.abs(c.z - p.z) > 45) continue;
      if (this.crews?.crews.get(u.id)?.out) continue; // they are out on foot instead
      const spec = VEHICLES[c.kind] ?? VEHICLES.police;
      // The passenger window on the side facing the suspect.
      const rx = Math.cos(c.heading), rz = Math.sin(c.heading);
      const side = (p.x - c.x) * rx + (p.z - c.z) * rz >= 0 ? 1 : -1;
      this._take(f, `${u.id}:car`, UNIT_TYPES[unitType(u.id)].weapon, [c.x + rx * side * (spec.width / 2 + 0.25), (c.y ?? 0) + 1.25, c.z + rz * side * (spec.width / 2 + 0.25)], v,
        { sway: drivebySway(1, c.speed, false), ownCar: c, words: v ? 'Police! Pull over!' : 'Police! Drop the weapon!' });
    }
  }

  /** Parked cars and stopped units near the player, as places to fight from behind (combat-tactics.js pickCover). */
  _parkedCars() {
    const r = this.roam, p = r.player, out = this._parked ??= [];
    out.length = 0;
    const add = (v) => {
      const s = v && VEHICLES[v.kind];
      if (!s || !(s.height >= 1.2) || s.length > 9 || v.kind === 'heli' || v.kind === 'plane' || Math.hypot(v.speed ?? 0, v.lat ?? 0) > 0.4) return;
      if (Math.abs(v.x - p.x) > CHASE.coverRange || Math.abs(v.z - p.z) > CHASE.coverRange) return;
      out.push({ x: v.x, z: v.z, heading: v.heading, length: s.length, width: s.width, height: s.height, y: finite(v.y) ? v.y : r.world.heightAt(v.x, v.z) });
    };
    for (const v of r.vehicles?.values?.() ?? []) add(v);
    for (const u of r.systems?.police?.units ?? []) add(u.vehicle);
    return out;
  }

  /**
   * Hook for other armed NPCs (combat-foes.js): call it every step a shooter wants to fire at the local player. The
   * same rules as for officers: a warning, bursts, line of sight, holding fire for bystanders, and drive-by sway from
   * a moving car. The caller decides whether the shooter is hostile; this raises no heat.
   * @param {string} id a stable shooter id
   * @param {number[]} origin the muzzle, [x, y, z]
   * @param {string} [weapon] a combat.js weapon id
   * @param {{car?: object, seat?: number, skill?: number, words?: string, cover?: boolean, hurt?: boolean}} [opts] the shooter's
   *   car: its body is not hit and its speed adds sway; skill 1..5 as stars; words they shout first
   * @returns {boolean} true if a shot was fired this step
   */
  shootAtPlayer(id, origin, weapon = 'pistol', { car = null, seat = 1, skill = 2, words = 'Back off!', cover = false, hurt = false } = {}) {
    const r = this.roam;
    const p = r.player;
    if (!p || p.protected || p.mode === 'golf' || p.mode === 'interior' || p.mode === 'swim' || p.mode === 'down') return false;
    if (!Array.isArray(origin) || !origin.every(Number.isFinite)) return false;
    this.npcFire.begin(this.time, skill);
    return this._take(this.npcFire, String(id), weapon, origin, r.myVehicle?.() ?? null, { sway: car ? drivebySway(seat, car.speed ?? 0, false) : 0, ownCar: car, words, cover, hurt });
  }

  /** One opponent's turn: aim, warn, fire a round or wait, as the fire control `f` says. True when a round left. */
  _take(f, id, gun, origin, v, { sway = 0, ownCar = null, cover = false, hurt = false, words = '' } = {}) {
    const p = this.roam.player, range = CHASE.shootRange[gun] ?? 40;
    if (Math.abs(origin[0] - p.x) > range || Math.abs(origin[2] - p.z) > range) return false;
    const last = f.get(id);
    // Whether they have a line is worked out eight times a second and just before a round.
    let mark = last?.mark ?? null;
    if (!last || this.time >= (last.lookAt ?? 0)) mark = this._mark(origin, v);
    const seen = this._inView(origin);
    let say = f.ask(id, gun, { line: !!mark, seen, cover, hurt });
    const st = f.get(id);
    if (!last || this.time >= (st.lookAt ?? 0)) st.lookAt = this.time + 0.12;
    st.mark = mark;
    if (say === 'warn') { warnFrom(this.roam, origin, words); return false; }
    if (say !== 'fire') return false;
    st.mark = mark = this._mark(origin, v);
    if (!mark || !this._fireFrom(id, origin, gun, sway, v, ownCar, mark, f, seen)) { f.held(id); return false; }
    f.fired(id);
    return true;
  }

  /** Is someone at `origin` on the player's screen? */
  _inView(origin) {
    const r = this.roam, cam = r.camera, yaw = r.cam?.yaw;
    if (!cam || !finite(yaw)) return true;
    const half = Math.atan(Math.tan(((cam.fov ?? 60) * Math.PI) / 360) * (cam.aspect ?? 1.6)) * 0.94;
    return onScreen(yaw, half, origin[0] - (cam.position?.x ?? r.player.x), origin[2] - (cam.position?.z ?? r.player.z));
  }

  /**
   * What a round from `origin` could strike of the player now, [x, y, z]: the chest, else the head over the top of
   * what they hide behind, else null. Fences, low walls and parked cars count at their height (cover.js lineBlocked).
   */
  _mark(origin, v) {
    const r = this.roam, p = r.player, cars = this._parked ?? [];
    if (!this.clear(origin[0], origin[2], p.x, p.z)) return null;
    const ground = finite(p.y) ? p.y : r.world.heightAt(p.x, p.z);
    if (v) { const to = [p.x, (v.y ?? ground) + 0.95, p.z]; return carInLine(cars, origin, to) ? null : to; }
    const h = r.avatar ? bodyHeight(r.avatar) : 1.8;
    for (const k of MARKS) { const to = [p.x, ground + k * h, p.z]; if (this._open(origin, to) && !carInLine(cars, origin, to)) return to; }
    return null;
  }

  /** Is the last stretch to `to` free of low things too? Buildings are lineOfSight's work; the cars near the player are in footEnv. */
  _open(from, to) {
    const env = this.roam.footEnv ?? this.roam.env;
    if (!env?.blocked) return true;
    const d = hypot3(to[0] - from[0], to[1] - from[1], to[2] - from[2]), k = d > NEAR_LINE ? 1 - NEAR_LINE / d : 0;
    return lineBlocked(env, from.map((q, i) => q + (to[i] - q) * k), to) === null;
  }

  /**
   * One shot at the local player through combat.js: bystanders in the way hold fire, parked cars and low walls stop
   * rounds, damage to the player or their car, people struck behind them, and the shot's flash, tracer and sound
   * through roam.combatFx.
   */
  _fireFrom(id, origin, gun, extraSway, v, ownCar, aim, f, seen) {
    const r = this.roam;
    const p = r.player;
    const world = r.world;
    if (!canFight(world, [origin[0], origin[2]], {})) return false;
    const dx = aim[0] - origin[0], dy = aim[1] - origin[1], dz = aim[2] - origin[2];
    const d = hypot3(dx, dy, dz);
    const range = CHASE.shootRange[gun] ?? 40;
    if (d > range || d < 0.5) return false;
    // Hold fire with a bystander or another officer close to the line.
    for (const q of this._civilians()) {
      if (q.state === 'down' || q.state === 'gone' || q.id === id) continue;
      if (lineNear(origin, aim, q.x, q.z, 1.1)) return false;
    }
    for (const o of this.crews?.officers ?? []) if (!o.down && lineNear(origin, aim, o.x, o.z, 0.9) && hypot(o.x - origin[0], o.z - origin[2]) > 0.8) return false;
    const a = r.avatar, speed = v ? Math.abs(v.speed) : hypot(a?.vx ?? 0, a?.vz ?? 0);
    const wide = f.error(id, { dodging: !v && !!(a?.dodge || a?.slide), low: !v && a?.crouch > 0.5, hidden: !v && !!a?.cover, seen });
    const sway = Math.min(0.2, ((CHASE.aimBase[gun] ?? 0.03) + d * 0.0008 + speed * 0.0032) * wide + extraSway);
    const dir = [dx / d, dy / d, dz / d];
    const targets = this._targets(origin, range, v, ownCar, id);
    const hits = fire(gun, origin, dir, world, targets, this.rng, { shooter: { x: origin[0], z: origin[2] }, sway })
      .filter((h) => v || h.id !== r.playerId || this._open(origin, h.point));
    const first = hits.reduce((m, h) => (!m || h.distance < m.distance ? h : m), null);
    const end = first?.point ?? origin.map((o, k) => o + dir[k] * Math.min(range, r.solidAlong ? r.solidAlong(origin, dir, range) : range));
    r.combatFx?.shot({ weapon: gun, origin, dir, end, hits, time: r.time, local: false });
    r.addThreat?.(origin[0], origin[2], 30, 4, 'shot');
    for (const h of hits) this._applyPoliceHit(h, origin, gun, v);
    return true;
  }

  _targets(origin, range, v, ownCar, id = null) {
    const r = this.roam;
    const p = r.player;
    const peds = this._civilians().filter((q) => !q.child && q.id !== id);
    const h = r.avatar ? bodyHeight(r.avatar) : 1.8;
    const remote = v ? [] : [{ id: r.playerId, kind: 'player', x: p.x, y: finite(p.y) ? p.y : r.world.heightAt(p.x, p.z), z: p.z, r: 0.33, h }];
    // Parked cars stop rounds too, but for the one the shooter leans over and the ones beside the player (_open knows their real shape).
    const cars = v ? [v] : [];
    for (const c of r.vehicles?.values?.() ?? []) {
      const s = VEHICLES[c.kind];
      if (c === v || c === ownCar || !s || Math.abs(c.x - origin[0]) > range || Math.abs(c.z - origin[2]) > range) continue;
      const box = { x: c.x, z: c.z, heading: c.heading, length: s.length, width: s.width };
      if (distToBox(box, origin[0], origin[2]) < 1.3 || distToBox(box, p.x, p.z) < 1.6) continue;
      cars.push(c);
    }
    return cmb.shotTargets({ peds, cars: r.systems.traffic?.cars ?? [], vehicles: cars, remote,
      exclude: ownCar?.id ?? null, origin, range, heightAt: (x, z) => r.world.heightAt(x, z) });
  }

  /** My own rounds going past officers keep their heads down. */
  _onMyFire(e) {
    const w = WEAPONS[e?.weapon];
    if (!w || w.melee || w.thrown || !Array.isArray(e.origin) || !Array.isArray(e.dir)) return;
    for (const o of this.crews?.officers ?? []) {
      if (o.down) continue;
      const dx = o.x - e.origin[0], dz = o.z - e.origin[2], along = dx * e.dir[0] + dz * e.dir[2];
      if (along < 2 || along > Math.min(w.range, 70) || Math.abs(dx * e.dir[2] - dz * e.dir[0]) > 1.3) continue;
      this.fire.pin(o.id);
    }
  }

  /** At five stars, someone who stays put behind their cover gets tear gas, with a shout first. */
  _stepGas(dt, v) {
    const r = this.roam, p = r.player, c = this.camp, G = CHASE.gas;
    if (hypot(p.x - c.x, p.z - c.z) > G.still) { c.x = p.x; c.z = p.z; c.t = 0; }
    c.t += dt;
    if (this.stars < G.stars || v || p.mode !== 'foot' || !r.arms?.grenades || c.t < G.after || this.time - c.gasAt < G.every) return;
    let best = null, bd = Infinity;
    for (const o of this.crews?.officers ?? []) {
      const d = hypot(o.x - p.x, o.z - p.z);
      if (o.canShoot && !o.down && d > G.near && d < G.far && d < bd && this.clear(o.x, o.z, p.x, p.z)) { best = o; bd = d; }
    }
    if (!best || zoneWithin(r.world, p.x, p.z, WEAPONS.gas.radius + 4)) return; // never where it would drift onto school grounds
    const a = lobAngle(bd - 1.5, GRENADE.speed, GRENADE.gravity);
    if (a === null) return;
    c.gasAt = this.time;
    const from = [best.x, best.y + 1.75, best.z], flat = Math.cos(a - GRENADE.lob);
    warnFrom(r, from, 'Gas! Move!');
    r.arms.grenades.push(launch('gas', from, [((p.x - best.x) / bd) * flat, Math.sin(a - GRENADE.lob), ((p.z - best.z) / bd) * flat], { owner: 'police', id: r.arms.ids++ }));
  }

  _applyPoliceHit(h, origin, gun, v) {
    const r = this.roam;
    if (h.id == null) return;
    if (h.kind === 'player' && h.id === r.playerId) {
      r.hitEffects?.burst(h.point, origin, r.time, { weapon: gun, part: h.part, damage: h.damage });
      r.damage(dulled(h.damage, gun, h.part), 'shot', origin, { part: h.part, weapon: gun });
      if (r.pedHits) recordHit(r.pedHits, 'local-avatar', h.part, origin, h.point, r.time);
    } else if (h.kind === 'vehicle' && v && h.id === v.id) {
      cmb.vehicleDamage(v, h.damage * 0.7);
      v.moved = true;
      // Rounds through the glass reach the people inside.
      if (h.part === 'glass') {
        r.hitEffects?.burst(h.point, origin, r.time, { weapon: gun, part: 'torso', damage: h.damage * 0.55 });
        r.damage(dulled(h.damage, gun) * 0.55, 'shot', origin);
      }
    } else if (h.kind === 'ped' && r.systems.authority === 'host') {
      const body = r.systems.peds.peds.find((q) => q.id === h.id) ?? null;
      const hp = cmb.pedDamage(r.pedHealth?.get(h.id) ?? cmb.PED_HEALTH, h.damage, { part: h.part, weapon: gun, speed: body?.speed });
      r.pedHealth?.set(h.id, hp.health);
      r.systems.peds.hit(h.id, { from: [origin[0], origin[2]], force: hp.force, stagger: hp.stagger });
      r.hitEffects?.burst(h.point, origin, r.time, { weapon: gun, part: h.part, damage: h.damage, body, intense: hp.kill });
    }
  }

  // ---------- arrests on foot ----------

  /** The first officer or car to reach someone on foot tells them to stay where they are. */
  _stepOrder(v) {
    const r = this.roam, p = r.player, O = CHASE.order, now = r.time;
    if (v || p.mode !== 'foot' || p.protected || this.stars > O.stars) { this.orderedAt = null; return; }
    if (this.orderedAt != null && now - this.orderNear > O.again) this.orderedAt = null; // they got away: told again next time
    let from = null;
    for (const o of this.crews?.officers ?? []) if (!o.down && o.visible && o.state === 'engage' && Math.hypot(o.x - p.x, o.z - p.z) < O.near) { from = [o.x, o.y ?? p.y, o.z]; break; }
    if (!from && r.arrest?.t > 0) {
      let best = O.near;
      for (const u of r.systems.police.units) { const c = u.vehicle, d = Math.hypot(c.x - p.x, c.z - p.z); if (u.suspectId === r.playerId && d < best) { best = d; from = [c.x, c.y ?? p.y, c.z]; } }
    }
    if (!from) return;
    this.orderNear = now;
    if (this.orderedAt == null) { this.orderedAt = now; warnFrom(r, from, 'Police! Stay where you are!'); }
  }

  /** How long a car has to hold someone before the arrest (wanted.js arrestStep), or none for its own times. */
  arrestTerms() {
    const r = this.roam;
    return r.player.mode === 'foot' && this.stars > 0 && this.stars <= CHASE.order.stars ? CHASE.order : null;
  }

  /** Has someone on foot who was told to stay had their time? */
  hadTime() { return this.stars > CHASE.order.stars || (this.orderedAt != null && this.roam.time - this.orderedAt >= CHASE.order.after); }


  _stepFootArrest(dt, v, speed) {
    const r = this.roam;
    const p = r.player;
    if (v || p.mode !== 'foot' || this.stars > CHASE.footArrestStars || p.protected) { this.footArrest = this.tackle = 0; return; }
    let holding = false, tackling = false;
    for (const o of this.crews?.officers ?? []) {
      if (o.down || !(o.reach < 2.6)) continue;
      if (o.role === 'arrest' && o.reach < 1.8 && speed < 1) holding = true;
      if (o.role === 'chase' && o.reach < 2.4) tackling = true;
    }
    this.footArrest = holding ? this.footArrest + dt : 0;
    this.tackle = tackling ? this.tackle + dt : 0;
    if ((this.footArrest >= CHASE.footArrestHold || this.tackle >= CHASE.tackleHold) && this.hadTime()) {
      this.footArrest = this.tackle = 0;
      r.bust();
    }
  }

  // ---------- endings ----------

  /**
   * The camera while the player is down (roam.js asks each frame; false keeps its own top-down
   * view). Busted: a wide two-shot, side on to the player and the arresting officer, at a low
   * angle. Wasted: a slow, rising orbit over the body. Turns `c.yaw`/`c.pitch` and moves `focus`
   * (in place) toward the camera so the shot is wider than the on-foot zoom.
   * @param {{yaw: number, pitch: number}} c roam.js camera state
   * @param {number[]} focus [x, y, z] the camera orbits and looks at
   */
  frameDown(c, focus, dt) {
    const o = this.outcome;
    if (!o || !c || !Array.isArray(focus) || !(dt >= 0)) return false;
    const r = this.roam;
    const ease = (k) => 1 - Math.exp(-k * dt);
    let mx = focus[0], mz = focus[2], pitch, back;
    if (o.kind === 'busted') {
      const off = this._arrestOfficer;
      if (off && finite(off.x)) { mx = (focus[0] + off.x) / 2; mz = (focus[2] + off.z) / 2; }
      // Side on to the line between them, on whichever side the camera is already nearer.
      const h = o.heading ?? r.player.heading ?? 0;
      const sides = [h + Math.PI / 2, h - Math.PI / 2];
      const want = Math.abs(wrapAngle(sides[0] - c.yaw)) < Math.abs(wrapAngle(sides[1] - c.yaw)) ? sides[0] : sides[1];
      c.yaw = wrapAngle(c.yaw + wrapAngle(want + 0.35 - c.yaw) * ease(1.8));
      pitch = 0.32;
      back = 2.4;
      // Camera and pivot raised together: the pair sit in the lower half, under the BUSTED title.
      focus[1] += 1.7;
    } else {
      c.yaw = wrapAngle(c.yaw + 0.12 * dt);
      pitch = 0.55 + 0.25 * clamp(o.t / 4, 0, 1);
      back = 1.2 + 1.6 * clamp(o.t / 4, 0, 1);
    }
    c.pitch += (pitch - c.pitch) * ease(2.2);
    // Slide the pivot toward the lens: same view line, a wider shot.
    const cp = Math.cos(c.pitch);
    focus[0] = mx - Math.sin(c.yaw) * cp * back;
    focus[2] = mz + Math.cos(c.yaw) * cp * back;
    focus[1] += Math.sin(c.pitch) * back;
    return true;
  }

  /** The player's pose during the arrest (roam.js asks while busted). */
  arrestAnim() {
    const o = this.outcome;
    if (!o || o.kind !== 'busted') return 'idle';
    return o.t < 1.5 ? 'hands-up' : 'kneel';
  }

  /** Where to respawn: out of the police station after an arrest, the hospital otherwise. [x, z, heading] */
  respawnPoint(busted = this.roam.busted) {
    const key = busted ? 'police' : 'hospital';
    if (this._stationCache.has(key)) return this._stationCache.get(key);
    const r = this.roam;
    const at = this._stationSpot(busted ? STATIONS.police : STATIONS.hospital);
    if (at) this._stationCache.set(key, at);
    return at;
  }

  _stationSpot(st) {
    const r = this.roam;
    const world = r.world;
    const course = r.course;
    let [cx, cz] = st.at;
    const b = st.building != null ? (course.buildings ?? []).find((q) => q.id === st.building) : null;
    if (b?.door) [cx, cz] = [b.door[0], b.door[1]];
    const blocked = (x, z) => !world.inBounds?.(x, z) || r.env?.blocked?.(x, z, 0.6) || !!world.waterAt?.(x, z) || !!world.buildingAt?.(x, z);
    // Nearest open ground to the entrance, preferring the street side.
    for (let ring = 1; ring <= 40; ring++) {
      const rad = ring * 1.5;
      const n = 8 + ring * 2;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const x = cx + Math.sin(a) * rad, z = cz - Math.cos(a) * rad;
        if (!blocked(x, z)) return [x, z, Math.atan2(x - cx, -(z - cz))];
      }
    }
    return null;
  }

  // ---------- drawing ----------

  /** Called from roam.js renderCombat. */
  render() {
    const r = this.roam;
    if (!r.scene) return;
    if (!this.view) {
      this.view = new PoliceView(r);
      this.hud = r.hud?.root ? new PoliceHud(r) : null;
      this.audio = new PoliceAudio(r);
    }
    this.view?.update(this);
    this.hud?.update(this);
    this.audio?.update(this);
  }

  /** Officers on foot as shot targets (roam.js shotTargetsFor adds them to the remote list). */
  targets() {
    const out = this._targetBuf ??= [];
    out.length = 0;
    for (const o of this.crews?.officers ?? []) {
      if (o.down || !o.visible || o.id === 'officer:arrest') continue;
      out.push({ id: o.id, kind: 'player', x: o.x, y: o.y, z: o.z, r: 0.33, h: o.fell > 0 ? 0.6 : o.kneel ? 1.25 : 1.8 });
    }
    return out;
  }

  /** The helicopter, between vehicles-view.js begin and end (roam.js render). */
  drawVehicles(vv) {
    this.view?.drawVehicles(vv);
  }

  /** Paint for a police unit's vehicle (the patrol car keeps its own livery). */
  unitColour(id) {
    return liveryColour(id);
  }

  /** Extra people to draw: the arresting officer during a bust. */
  drawPeople(people) {
    const o = this.outcome;
    if (!o || o.kind !== 'busted' || !people) return;
    const r = this.roam;
    const p = r.player;
    const k = clamp((o.t - 0.4) / 2.4, 0, 1);
    const h = o.heading ?? p.heading;
    const fx = Math.sin(h), fz = -Math.cos(h);
    const startX = o.at[0] - fx * 7 + Math.cos(h) * 2.5, startZ = o.at[1] - fz * 7 + Math.sin(h) * 2.5;
    const endX = o.at[0] - fx * 0.75, endZ = o.at[1] - fz * 0.75;
    const x = startX + (endX - startX) * k, z = startZ + (endZ - startZ) * k;
    const cuffing = k >= 1;
    const off = this._arrestOfficer ??= { id: 'officer:arrest', look: [2, 4, 1, 6], face: 41, uniform: true, seed: 7 };
    off.x = x;
    off.z = z;
    off.y = r.world.heightAt(x, z);
    off.heading = Math.atan2(o.at[0] - x, -(o.at[1] - z));
    off.anim = cuffing ? (o.t < 4.2 ? 'kneel' : 'idle') : 'walk';
    off.speed = cuffing ? 0 : 1.4;
    off.weapon = cuffing ? null : 'pistol';
    off.pitch = cuffing ? 0 : -0.25;
    off.t = r.time;
    people.add(off);
  }
}

/** Is (x, z) within `r` of the segment a-b (plan view), not counting the ends? */
function lineNear(a, b, x, z, r) {
  const dx = b[0] - a[0], dz = b[2] - a[2];
  const l2 = dx * dx + dz * dz;
  if (!(l2 > 0)) return false;
  const t = ((x - a[0]) * dx + (z - a[2]) * dz) / l2;
  if (t <= 0.04 || t >= 0.96) return false;
  return hypot(x - a[0] - dx * t, z - a[2] - dz * t) < r;
}
