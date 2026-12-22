// June's steps out in town (town-tape.js): hold still with the recorder at a landmark, race a reel across
// town, shake the police off it. TownLife ticks the current one and shows its objective; a finished step
// goes through the wallet like every other. Nothing here can fail the chapter: a missed clock or an
// arrest starts the step again from where you are.
import { distanceText, drivingInstruction } from './city-navigation.js';
import { fieldSound } from './town-tape.js';
import { ROAD_CARS } from './town-progress.js';

export const FIELD_STEPS = new Set(['record', 'rush', 'shake']);
export const TAKE_SECONDS = 10;
const STILL = 0.5; // m/s
const RUSH_SPEED = 13; // m/s over the street route: brisk, not reckless
const RUSH_SLACK = 16;
const SECOND_TRY = 1.35;
const ROLLING = 5; // s at speed before the police hear about the reel
const COLOUR = '#e58f7b';
const clock = (s) => Math.floor(Math.max(0, Math.ceil(s)) / 60) + ':' + String(Math.max(0, Math.ceil(s)) % 60).padStart(2, '0');

/** Seconds allowed for a drive of this many metres. */
export const rushTime = (metres, tries = 0) => Math.round((metres / RUSH_SPEED + RUSH_SLACK) * (tries ? SECOND_TRY : 1));

export class TapeField {
  constructor(town) {
    this.town = town;
    this.key = null;
  }

  /** Fresh working state whenever the step changes; a reload starts the step again. */
  state(active) {
    const key = active.run + ':' + active.stage;
    if (this.key !== key) {
      this.key = key;
      Object.assign(this, { taken: 0, limit: 0, left: 0, tries: 0, heated: false, rolling: 0, lent: null });
    }
    return this;
  }

  /** [x, z] of a step: the landmark itself, or the forecourt of a venue. */
  place(step) {
    const t = this.town;
    if (step[1] === 'record') return t.goals?.spots.get(step[0]) ?? null;
    if (step[1] === 'rush') return t.doors[step[0]] ? t.arrival(t.doors[step[0]]) : null;
    return null;
  }

  /** On foot with a drive ahead: June has a car for you, so nobody has to steal one. */
  car() {
    const { r } = this.town, jobs = r.streetJobs, p = r.player;
    const held = r.vehicles?.get(this.lent);
    if (held && !held.driver && !held.wrecked && Math.hypot(held.x - p.x, held.z - p.z) < 300) return held;
    if (!jobs?.carNear || r.time < (this.lookAt ?? 0)) return null;
    this.lookAt = r.time + 1;
    const car = jobs.carNear('ride', [p.x, p.z]);
    if (car) jobs.lendCar(car);
    this.lent = car?.id ?? null;
    return car ?? null;
  }

  still() {
    const { r } = this.town, a = r.avatar;
    return Math.hypot(a?.vx ?? 0, a?.vz ?? 0) < STILL;
  }

  tick(step, active, dt) {
    const { r } = this.town, p = r.player, own = this.state(active);
    if (step[1] === 'record') {
      const at = this.place(step);
      if (!at || p.mode !== 'foot' || r.heatState.level || Math.hypot(p.x - at[0], p.z - at[1]) > (at[2] ?? 32) || !this.still()) return;
      if (!own.taken) r.game?.sound?.tone?.(440, 0.12, { gain: 0.1 });
      own.taken += dt;
      if (own.taken < TAKE_SECONDS) return;
      r.game?.sound?.tone?.(660, 0.2, { gain: 0.12 });
      r.hud.showJobLine('On tape: ' + fieldSound(active.id, step[0]), 7);
      void this.town.advance();
      return;
    }
    if (step[1] === 'rush') {
      const at = this.place(step);
      if (!at) return;
      if (!own.limit) {
        // The clock starts with the car.
        if (p.mode !== 'vehicle') return;
        own.limit = own.left = rushTime(this.town.atlas.routeFor(p, at)?.distance ?? Math.hypot(p.x - at[0], p.z - at[1]) * 1.3, own.tries);
        r.hud.showJobLine('June: “You have ' + clock(own.limit) + '. Go!”', 4);
        return;
      }
      if (p.mode === 'down' || r.busted) {
        // Knocked out or arrested: the next try starts with the next car, from wherever that leaves you.
        own.limit = 0;
        own.tries++;
        return;
      }
      const v = p.mode === 'vehicle' ? r.myVehicle() : null;
      if (v && ROAD_CARS.includes(v.kind) && !v.wrecked && Math.abs(v.speed) <= 1.3 && Math.hypot(v.x - at[0], v.z - at[1]) < 14) {
        r.hud.showJobLine(own.tries ? 'June: “Close enough. They were running the trailers.”' : 'June: “With ' + clock(own.left) + ' to spare! You are hired.”', 6);
        void this.town.advance();
        return;
      }
      own.left -= dt;
      if (own.left > 0) return;
      own.tries++;
      own.limit = 0;
      r.hud.toast('Out of time. June is stalling them: the clock starts over.', 'bad');
      r.sfx?.('pickup', 0.4);
      return;
    }
    // 'shake': the call goes out once you are rolling, and ends when they give up.
    if (p.mode === 'down' || r.busted) { own.heated = false; own.rolling = 0; return; }
    if (!own.heated) {
      const v = p.mode === 'vehicle' ? r.myVehicle() : null;
      if (!v || v.kind === 'heli') { own.rolling = 0; return; }
      // A head start: nobody calls it in until you are on the road.
      if (Math.abs(v.speed) > 5) own.rolling += dt;
      if (own.rolling < ROLLING && !r.heatState.level) return;
      if (!r.heatState.level) r.chase?.reportCrime?.('robbery', p.x, p.z, 1.3, 1, { immediate: true });
      own.heated = r.heatState.level > 0;
      if (own.heated) r.hud.showNotice('Your car is on the police radio. Lose them.', 4);
      return;
    }
    if (!r.heatState.level) void this.town.advance();
  }

  objective(step, active, title) {
    const t = this.town, { r } = t, p = r.player, own = this.state(active);
    const base = { title, text: step[2], active: true, colour: COLOUR };
    const lent = p.mode === 'foot' && (step[1] === 'shake' ? !r.heatState.level : step[1] === 'rush' && !own.limit) ? this.car() : null;
    if (lent) {
      const far = Math.hypot(p.x - lent.x, p.z - lent.z);
      return { ...base, pos: [lent.x, lent.z], distance: far, detail: distanceText(far),
        text: step[1] === 'rush' ? 'Get in the marked car. The clock starts when you do.' : 'Get in the marked car. The police are looking for the reel.' };
    }
    if (step[1] === 'shake') {
      return r.heatState.level && r.chase?.getaway ? { ...r.chase.getaway(), title } : p.mode === 'vehicle' && !own.heated ? { ...base, text: 'Drive. Somebody is about to call it in.' } : base;
    }
    const at = this.place(step);
    if (!at) return base;
    const direct = Math.hypot(p.x - at[0], p.z - at[1]);
    const near = step[1] === 'record' && direct <= (at[2] ?? 32);
    const navigation = near || direct < 12 ? null : this.navigation(at);
    const v = p.mode === 'vehicle' ? r.myVehicle() : null;
    const guidance = v && v.kind !== 'heli' && !v.wrecked && navigation?.street ? drivingInstruction(navigation, p.x, p.z, v.heading) : null;
    const far = distanceText(navigation?.distance ?? direct);
    const view = { ...base, pos: [at[0], at[1]], distance: direct, navigation, route: navigation?.route, guidance, detail: far };
    if (step[1] === 'rush') {
      if (!own.limit) return { ...view, text: p.mode === 'vehicle' ? step[2] : 'Get in a car. The clock starts when you do.' };
      const share = own.left / own.limit;
      return { ...view, clock: clock(own.left), pace: { text: far + ' to go', tone: share > 0.35 ? 'even' : 'behind' } };
    }
    if (!near) return view;
    const text = r.heatState.level ? 'Lose the police first. Sirens are not on the list.' : p.mode !== 'foot' ? 'Get out and stand still.'
      : own.taken && !this.still() ? 'You are on the tape! Stand still.' : 'Recording. Stand still.';
    return { ...view, text, detail: Math.ceil(TAKE_SECONDS - own.taken) + ' s',
      meter: { key: 'Tape', value: Math.round(own.taken / TAKE_SECONDS * 100), tone: this.still() ? 'ahead' : 'behind' } };
  }

  navigation(at) {
    const { r, atlas } = this.town, p = r.player, c = this.route;
    if (c && c.at === at && c.mode === p.mode && r.time - c.t < 1 && Math.hypot(c.x - p.x, c.z - p.z) < 6) return c.nav;
    const nav = atlas?.routeFor(p, [at[0], at[1]]) ?? null;
    this.route = { at, mode: p.mode, t: r.time, x: p.x, z: p.z, nav };
    return nav;
  }
}
