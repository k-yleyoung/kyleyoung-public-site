// Crimes, witnesses, 911 calls and the police search area. Pure: no DOM, no three.js, no clock
// (the caller passes dt); randomness only through a passed-in rng.
//
// A crime is scored by kind and severity. An officer who sees it radios it in at once; civilians
// who see or hear it phone it in after a delay (shorter with more callers, longer for minor
// crimes); with nobody about, only a body or a fire is found later. Calls about the same crime
// close together are merged into one report. The search area is the circle police comb after
// losing sight: centred on the last sighting or report, it drifts the way the suspect was going
// and widens with uncertainty, then tightens as units sweep it. Heat only cools out of sight, and
// faster outside the circle.

/**
 * Crime kinds. points: heat at severity 1; see/hear: metres at which a witness notices it by
 * sight (needs a clear line) or by ear (gunfire, screams, crashes); delay: [min, max] seconds a
 * civilian takes to call; discover: seconds until it is found with no witness (null: never);
 * label: plain-language dispatch text. Codes are kept to the plain language most dispatchers use.
 */
import { hypot } from './object-shape.js';
export const CRIMES = Object.freeze({
  gunshot: Object.freeze({ points: 4, see: 70, hear: 110, delay: [3, 7], discover: null, label: 'shots fired' }),
  brandish: Object.freeze({ points: 8, see: 25, hear: 0, delay: [6, 12], discover: null, label: 'a person with a gun' }),
  assault: Object.freeze({ points: 6, see: 30, hear: 12, delay: [6, 12], discover: null, label: 'an assault' }),
  robbery: Object.freeze({ points: 18, see: 25, hear: 8, delay: [5, 10], discover: null, label: 'a robbery' }),
  register: Object.freeze({ points: 35, see: 30, hear: 30, delay: [0, 0], discover: 0, label: 'a store robbery, alarm activated' }),
  carTheft: Object.freeze({ points: 10, see: 30, hear: 0, delay: [8, 15], discover: null, label: 'a vehicle theft in progress' }),
  carjack: Object.freeze({ points: 16, see: 35, hear: 15, delay: [4, 8], discover: null, label: 'a carjacking' }),
  hitCar: Object.freeze({ points: 6, see: 40, hear: 30, delay: [7, 13], discover: null, label: 'shots at a vehicle' }),
  hitPed: Object.freeze({ points: 12, see: 45, hear: 20, delay: [4, 9], discover: 60, label: 'a pedestrian struck' }),
  kill: Object.freeze({ points: 30, see: 60, hear: 30, delay: [3, 7], discover: 45, label: 'a person down, possible homicide' }),
  arson: Object.freeze({ points: 24, see: 90, hear: 0, delay: [5, 10], discover: 25, label: 'a structure fire, possible arson' }),
  reckless: Object.freeze({ points: 3, see: 0, hear: 0, delay: [0, 0], discover: null, label: 'a reckless driver' }),
  ramCop: Object.freeze({ points: 14, see: 0, hear: 0, delay: [0, 0], discover: null, label: 'a patrol car rammed' }),
  hitCop: Object.freeze({ points: 26, see: 40, hear: 10, delay: [2, 5], discover: 20, label: 'an officer struck' }),
  shootCop: Object.freeze({ points: 32, see: 60, hear: 110, delay: [2, 5], discover: 20, label: 'shots fired at officers' }),
  killCop: Object.freeze({ points: 60, see: 60, hear: 60, delay: [0, 0], discover: 0, label: 'officer down' }),
  evading: Object.freeze({ points: 0.6, see: 0, hear: 0, delay: [0, 0], discover: null, label: 'a vehicle failing to stop' }),
  trainHijack: Object.freeze({ points: 40, see: 80, hear: 40, delay: [4, 8], discover: 30, label: 'a train hijacking' }),
});

/** The roam.js heat events, as crimes. */
export const EVENT_CRIME = Object.freeze({ shot: 'gunshot', brandish: 'brandish', hitCar: 'hitCar', theft: 'carTheft',
  hitPed: 'hitPed', robbery: 'robbery', kill: 'kill', register: 'register' });

/** Crime kind for a name from any caller (roam.js events, other agents' aliases); null when unknown. */
export function crimeKind(kind) {
  if (typeof kind !== 'string') return null;
  if (Object.hasOwn(CRIMES, kind)) return kind;
  if (Object.hasOwn(EVENT_CRIME, kind)) return EVENT_CRIME[kind];
  const alias = { theft: 'carTheft', 'car-theft': 'carTheft', stolenCar: 'carTheft', gunfire: 'gunshot', shots: 'gunshot',
    murder: 'kill', fire: 'arson', 'train-hijack': 'trainHijack', hijack: 'trainHijack', officerDown: 'killCop' };
  return alias[kind] ?? null;
}

/**
 * What a 911 caller can report without naming a crime or an offender (a call for service). Police
 * go and check; nobody gets heat for it. `urgent` calls get two units with lights and siren.
 */
export const CALL_NATURES = Object.freeze({
  shots: Object.freeze({ label: 'shots heard', urgent: true, words: ['shots heard', 'shots fired', 'gunshots', 'gunshots heard', 'gunfire heard', 'shooting'] }),
  fight: Object.freeze({ label: 'a fight in progress', urgent: true, words: ['fight', 'brawl', 'assault in progress', 'person with a gun', 'man with a gun'] }),
  prowler: Object.freeze({ label: 'a prowler', urgent: false, words: ['prowler', 'trespasser', 'someone in my yard'] }),
  suspicious: Object.freeze({ label: 'a suspicious person', urgent: false, words: ['suspicious', 'suspicious person', 'suspicious vehicle', 'suspicious activity'] }),
  disturbance: Object.freeze({ label: 'a disturbance', urgent: false, words: ['disturbance', 'noise', 'noise complaint', 'domestic', 'loud music', 'yelling'] }),
  welfare: Object.freeze({ label: 'a welfare check', urgent: false, words: ['welfare', 'welfare check', 'check on someone'] }),
  crash: Object.freeze({ label: 'a crash', urgent: true, words: ['crash', 'accident', 'collision', 'car crash', 'wreck'] }),
  holdup: Object.freeze({ label: 'a robbery in progress', urgent: true, words: ['robbery', 'holdup', 'hold-up', 'store robbery', 'stickup'] }),
  check: Object.freeze({ label: 'a request for an officer', urgent: false, words: ['police', 'officer', 'help', 'check', 'call', 'emergency'] }),
});

/**
 * The CALL_NATURES key for a caller's words ('shots heard', 'Suspicious person', null). Anything
 * unrecognised is a plain request for an officer ('check').
 */
export function callNature(text) {
  if (typeof text !== 'string') return 'check';
  if (Object.hasOwn(CALL_NATURES, text)) return text;
  const t = text.trim().toLowerCase().replace(/[_-]+/g, ' ');
  for (const [key, n] of Object.entries(CALL_NATURES)) if (n.words.includes(t)) return key;
  for (const [key, n] of Object.entries(CALL_NATURES)) if (key !== 'check' && n.words.some((w) => t.includes(w))) return key;
  return 'check';
}

export const DESK = Object.freeze({
  merge: 60, // m: calls about the same kind this close are one call
  repeat: 0.5, // each further merged incident adds this share of its points
  officerRange: 120, // m an officer sees a crime from (with a clear line)
  minSeverity: 0.25,
  maxSeverity: 4,
  late: 150, // s after a report goes out that a 911 call about the same incident joins it instead
  filed: 24, // reports kept for that
});

/**
 * A vehicle in a report, cleaned: {kind, colour, plate, id} (each null when unknown), or null when
 * nothing usable was given. `plate` up to 12 characters, `id` the world vehicle id.
 */
export function reportVehicle(v) {
  if (!v || typeof v !== 'object') return null;
  const out = {
    kind: typeof v.kind === 'string' && v.kind.length <= 24 ? v.kind : null,
    colour: Number.isFinite(v.colour) ? v.colour >>> 0 & 0xffffff : null,
    plate: typeof v.plate === 'string' && v.plate.trim() ? v.plate.trim().slice(0, 12) : null,
    id: typeof v.id === 'string' && v.id.length <= 64 ? v.id : null,
  };
  return out.kind || out.colour != null || out.plate || out.id ? out : null;
}

/** Is the car `v` (a world vehicle) the one described in `want` (reportVehicle)? Same id, same plate, or same body and paint. */
export function sameVehicle(want, v) {
  if (!want || !v) return false;
  if (want.id && v.id === want.id) return true;
  if (want.plate && typeof v.plate === 'string' && v.plate.trim().toUpperCase() === want.plate.toUpperCase()) return true;
  return !want.id && !want.plate && !!want.kind && want.colour != null && v.kind === want.kind && ((v.colour ?? v.color) >>> 0 & 0xffffff) === want.colour;
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * Who noticed a crime at (x, z): civilians by sight (within `see`, a clear line) or ear (within
 * `hear`), officers within DESK.officerRange with a clear line or within `hear`.
 * @param {string} kind crime kind
 * @param {number} x
 * @param {number} z
 * @param {{civilians?: Array<{x, z, state?}>, officers?: Array<{x, z}>, clear?: (ax, az, bx, bz) => boolean}} who
 * @returns {{civilians: number, officers: number, nearest: number}} nearest: metres to the closest witness
 */
export function witnessesOf(kind, x, z, { civilians = [], officers = [], clear = () => true } = {}) {
  const c = CRIMES[crimeKind(kind)] ?? CRIMES.assault;
  let civ = 0, cops = 0, nearest = Infinity;
  for (const q of civilians) {
    if (!q || q.state === 'down' || q.state === 'gone' || !finite(q.x) || !finite(q.z)) continue;
    const dx = q.x - x, dz = q.z - z;
    if (Math.abs(dx) > Math.max(c.see, c.hear) || Math.abs(dz) > Math.max(c.see, c.hear)) continue;
    const d = hypot(dx, dz);
    if (d <= c.hear || (d <= c.see && clear(q.x, q.z, x, z))) { civ++; nearest = Math.min(nearest, d); }
  }
  for (const o of officers) {
    if (!o || !finite(o.x) || !finite(o.z) || o.down) continue;
    const d = hypot(o.x - x, o.z - z);
    if (d <= c.hear || (d <= DESK.officerRange && clear(o.x, o.z, x, z))) { cops++; nearest = Math.min(nearest, d); }
  }
  return { civilians: civ, officers: cops, nearest };
}

/**
 * The dispatch desk: crimes in, delayed reports out.
 */
export class CrimeDesk {
  constructor({ rng = Math.random } = {}) {
    this.rng = rng;
    this.time = 0;
    /** @type {Array<{kind, x, z, points, due, by, offender, count, label, vehicle}>} */
    this.pending = [];
    /** Reports that went out lately, for late 911 calls about the same incident. */
    this.filed = [];
    this.log = [];
  }

  /**
   * Report a crime.
   * @param {string} kind a CRIMES kind (or roam.js heat event / alias)
   * @param {number} x
   * @param {number} z
   * @param {number} [severity] multiplier on the kind's points (0.25..4)
   * @param {number|{civilians?: number, officers?: number}} [witnesses] civilian count, or both counts
   * @param {{offender?: *, immediate?: boolean, vehicle?: object}} [opts] immediate: a call already placed
   *   (a 911 caller); vehicle: {kind, colour, plate?, id?} the suspect's car, for the description and lookouts
   * @returns {{status: 'radioed'|'calling'|'discovery'|'merged'|'unseen'|'ignored', delay: number, points: number}}
   *   merged: a 911 call about an incident already reported (no new heat; a car description it adds is kept)
   */
  report(kind, x, z, severity = 1, witnesses = 0, { offender = null, immediate = false, vehicle = null } = {}) {
    const k = crimeKind(kind);
    if (!k || !finite(x) || !finite(z)) return { status: 'ignored', delay: 0, points: 0 };
    const c = CRIMES[k];
    const points = c.points * clamp(finite(severity) ? severity : 1, DESK.minSeverity, DESK.maxSeverity);
    const civ = typeof witnesses === 'number' ? Math.max(0, witnesses | 0) : Math.max(0, witnesses?.civilians | 0);
    const cops = typeof witnesses === 'number' ? 0 : Math.max(0, witnesses?.officers | 0);
    let delay, by;
    if (immediate || cops > 0 || (c.delay[1] === 0 && (civ > 0 || c.discover === 0))) {
      delay = 0;
      by = cops > 0 ? 'officer' : immediate ? 'caller' : 'alarm';
    } else if (civ > 0) {
      const [lo, hi] = c.delay;
      delay = (lo + (hi - lo) * this.rng()) / (1 + 0.3 * (Math.min(civ, 6) - 1));
      by = 'caller';
    } else if (c.discover != null) {
      delay = c.discover * (0.8 + 0.4 * this.rng());
      by = 'discovery';
    } else return { status: 'unseen', delay: 0, points: 0 };
    const car = reportVehicle(vehicle);
    // A 911 call arriving after the incident was already reported is about that incident: it joins
    // it (and fills in the car if the first report had none) instead of filing a second report.
    if (by === 'caller' && immediate) {
      const old = this.filed.find((f) => f.kind === k && f.offender === offender && hypot(f.x - x, f.z - z) < DESK.merge && this.time - f.t <= DESK.late);
      if (old) {
        if (car && !old.vehicle) { old.vehicle = car; old.described = true; }
        return { status: 'merged', delay: 0, points: 0 };
      }
    }
    const due = this.time + delay;
    // Merge with a pending call about the same thing nearby: callers describe one incident.
    const open = this.pending.find((p) => p.kind === k && p.offender === offender && hypot(p.x - x, p.z - z) < DESK.merge);
    if (open) {
      open.points += points * DESK.repeat;
      open.count++;
      open.due = Math.min(open.due, due);
      if (by === 'officer') open.by = 'officer';
      if (car && !open.vehicle) open.vehicle = car;
    } else {
      this.pending.push({ kind: k, x, z, points, due, by, offender, count: 1, label: c.label, vehicle: car });
    }
    return { status: by === 'officer' ? 'radioed' : by === 'discovery' ? 'discovery' : 'calling', delay, points };
  }

  /** Advance by dt; returns the reports due now (oldest first). */
  step(dt) {
    if (dt > 0) this.time += dt;
    if (!this.pending.length) return [];
    const due = [];
    this.pending = this.pending.filter((p) => {
      if (p.due > this.time + 1e-9) return true;
      due.push(p);
      return false;
    });
    due.sort((a, b) => a.due - b.due);
    for (const r of due) {
      this.log.push({ kind: r.kind, by: r.by, t: this.time });
      if (this.log.length > 32) this.log.shift();
      this.filed.push({ kind: r.kind, x: r.x, z: r.z, offender: r.offender, t: this.time, vehicle: r.vehicle ?? null });
    }
    if (this.filed.length > DESK.filed || (this.filed.length && this.time - this.filed[0].t > DESK.late)) {
      this.filed = this.filed.filter((f) => this.time - f.t <= DESK.late).slice(-DESK.filed);
    }
    return due;
  }

  /** Calls still to come for an offender (they can still be stopped by leaving no witnesses... or not). */
  pendingFor(offender) {
    return this.pending.filter((p) => p.offender === offender);
  }

  /** Drop everything (after an arrest or a respawn). */
  clear(offender = undefined) {
    this.pending = offender === undefined ? [] : this.pending.filter((p) => p.offender !== offender);
    this.filed = offender === undefined ? [] : this.filed.filter((p) => p.offender !== offender);
  }
}

/** Search-area radius (m) by stars. */
export const SEARCH = Object.freeze({
  radius: Object.freeze([0, 90, 125, 165, 215, 270]),
  seenShare: 0.55, // the circle's size the moment sight is lost, as a share of the full radius
  widen: 8, // s to widen to full size
  tighten: Object.freeze([18, 70]), // s window over which units tighten it to `tightShare`
  tightShare: 0.7,
  drift: 6, // s time constant of the predicted drift along the last heading
  outsideGrace: 3, // s outside the circle before the extra cooling starts
  outsideCool: 1.6, // extra heat lost per second outside, as a share of HEAT.decay
});

/**
 * The last-seen circle. While the suspect is seen it follows them; when sight is lost it starts
 * from the last sighting, drifts the way they were heading (police predict the escape route),
 * widens, then tightens as the search goes on. A fresh report recentres it.
 */
export class SearchArea {
  constructor() {
    this.active = false;
    this.x = 0;
    this.z = 0;
    this.r = 0;
    this.vx = 0;
    this.vz = 0;
    this.age = 0;
    this.outside = 0;
  }

  /**
   * @param {number} dt
   * @param {{stars: number, seen: boolean, suspect?: {x, z, vx?, vz?}, report?: number[]|null}} ctx report: [x, z] or [x, z, vx, vz]
   */
  update(dt, { stars = 0, seen = false, suspect = null, report = null }) {
    const s = clamp(Math.round(stars) || 0, 0, 5);
    if (!s) {
      this.active = false;
      this.outside = 0;
      return this;
    }
    const full = SEARCH.radius[s];
    if (seen && suspect) {
      this.active = true;
      this.x = suspect.x;
      this.z = suspect.z;
      this.vx = finite(suspect.vx) ? suspect.vx : 0;
      this.vz = finite(suspect.vz) ? suspect.vz : 0;
      this.age = 0;
      this.r = full * SEARCH.seenShare;
      this.outside = 0;
      return this;
    }
    if (report) {
      if (!this.active || hypot(report[0] - this.x, report[1] - this.z) > this.r * 0.5) {
        this.x = report[0];
        this.z = report[1];
        // A caller who saw which way the suspect went ([x, z, vx, vz]): the search drifts that way.
        this.vx = finite(report[2]) ? report[2] : 0;
        this.vz = finite(report[3]) ? report[3] : 0;
        this.age = 0;
      }
      this.active = true;
    }
    if (!this.active) {
      if (!suspect) return this;
      // An alert with no sighting yet: centre on where it was raised.
      this.active = true;
      this.x = suspect.x;
      this.z = suspect.z;
      this.vx = this.vz = 0;
      this.age = 0;
    }
    if (dt > 0) {
      const k = Math.exp(-this.age / SEARCH.drift);
      this.x += this.vx * k * dt;
      this.z += this.vz * k * dt;
      this.age += dt;
    }
    const widen = SEARCH.seenShare + (1 - SEARCH.seenShare) * Math.min(1, this.age / SEARCH.widen);
    const [t0, t1] = SEARCH.tighten;
    const tight = 1 - (1 - SEARCH.tightShare) * clamp((this.age - t0) / (t1 - t0), 0, 1);
    this.r = full * widen * tight;
    if (suspect && dt > 0) this.outside = this.contains(suspect.x, suspect.z) ? 0 : this.outside + dt;
    return this;
  }

  contains(x, z) {
    return this.active && hypot(x - this.x, z - this.z) <= this.r;
  }

  /** Extra heat to remove this step (points), for a suspect out of sight beyond the circle. */
  extraCooling(dt, decay) {
    if (!this.active || this.outside < SEARCH.outsideGrace || !(dt > 0)) return 0;
    return SEARCH.outsideCool * decay * dt;
  }
}

/**
 * Reckless driving that police notice: a car at speed close past an active unit with a clear
 * line, or a crash into one. Returns the crime kind or null; `state` keeps the cooldown.
 * @param {{x, z, speed}} car the suspect's car (speed m/s)
 * @param {Array<{x, z}>} cops active police vehicles
 * @param {{t: number}} state mutated: seconds until the next report
 * @param {number} dt
 * @param {(ax, az, bx, bz) => boolean} clear
 */
export function recklessNearPolice(car, cops, state, dt, clear = () => true) {
  state.t = Math.max(0, (state.t ?? 0) - (dt > 0 ? dt : 0));
  if (!car || state.t > 0 || !(Math.abs(car.speed) > 24)) return null;
  for (const c of cops) {
    const d = hypot(c.x - car.x, c.z - car.z);
    if (d < 55 && clear(c.x, c.z, car.x, car.z)) {
      state.t = 8;
      return 'reckless';
    }
  }
  return null;
}
