import * as THREE from 'three';
import { SURFACE } from './config.js';
import { distanceText, drivingInstruction } from './city-navigation.js';
import { h } from './hud-roam.js';
import { situatedPlan, streetJobJourney, streetJobPlans } from './street-job-plans.js';
import { rideRemark, situationFor, situationPay, SITUATIONS, tripLines } from './street-job-events.js';
import { StreetJobRun, STREET_JOB_AWAY, STREET_JOB_HOLD, STREET_JOB_RADIUS, streetJobCount, streetJobTime, streetJobVehicle } from './street-jobs.js';
import { VEHICLES, doorPosition } from './vehicle.js';

const COLORS = { ride: '#8cdece', cargo: '#ffc484' };
const OPEN_AIR = new Set(['foot', 'vehicle']);
const ENDING = {
  canceled: 'Street job ended.',
  interrupted: 'The trip was cut short.',
  vehicle: 'You were away from the car too long.',
  wrecked: 'The car is wrecked.',
  moved: 'The street job ended when the vehicle changed position.',
  expired: 'The street job expired.',
};
const RETRY_SECONDS = 90;
const LEND_REACH = 260; // m from a stop to a parked car the courier may lend you
const PULL_OUT = 6; // m
const NEXT_BAY = 4.5; // m between cars side by side
const OFFER_REACH = 3.4; // m on foot from a waiting rider or parcel
const HEAT_AFTER = 7; // s from loading a hot parcel to the call about it
const button = (text, onclick, { disabled = false, primary = false, label } = {}) =>
  h('button', { class: primary ? 'btn primary' : 'btn', type: 'button', text, onclick, disabled, 'aria-label': label });
const metres = (a, b) => Math.hypot(a.x - b[0], a.z - b[1]);

class StreetJobMarker {
  constructor(scene, world) {
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'Street job marker';
    this.group.visible = false;
    this.paint = new THREE.MeshBasicMaterial({ color: COLORS.ride, side: THREE.DoubleSide });
    const geometry = new THREE.RingGeometry(STREET_JOB_RADIUS - 0.14, STREET_JOB_RADIUS, 44);
    geometry.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(geometry, this.paint);
    this.icon = new THREE.Mesh(new THREE.OctahedronGeometry(0.43), this.paint);
    this.parcel = new THREE.Group();
    const kraft = new THREE.MeshStandardMaterial({ color: 0xa87442, roughness: 0.88 });
    const tape = new THREE.MeshStandardMaterial({ color: 0xe5cba4, roughness: 0.74 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.63, 0.4, 0.49), kraft);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.013, 0.49), tape);
    box.position.y = 0.2;
    strip.position.y = 0.404;
    this.parcel.add(box, strip);
    this.group.add(this.ring, this.icon, this.parcel);
    scene.add(this.group);
  }

  update(run, time, visible, reducedMotion) {
    this.group.visible = Boolean(visible && run?.active);
    if (!this.group.visible) return;
    const stop = run.stop;
    if (this.stop !== stop) {
      this.stop = stop;
      const [x, z] = stop.pos;
      this.ring.position.set(x, stop.y, z);
      const p = this.ring.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        p.setY(i, this.world.heightAt(x + p.getX(i), z + p.getZ(i)) - stop.y + 0.095);
      }
      p.needsUpdate = true;
      this.ring.geometry.computeBoundingSphere();
      this.icon.position.set(x, stop.y + 2.3, z);
      const [cx, cz] = stop.contact;
      this.parcel.position.set(cx, this.world.heightAt(cx, cz), cz);
    }
    this.paint.color.set(COLORS[run.plan.type]);
    this.icon.rotation.y = reducedMotion ? 0 : time;
    this.parcel.visible = run.plan.type === 'cargo' && run.phase === 'pickup';
  }
}

export class StreetJobs {
  constructor(roam) {
    this.r = roam;
    const { origin } = roam.course;
    this.available = origin?.e === 452450 && origin?.n === 4406715;
    this.lentCars = new Set();
    // In the scene from the start, so its programs are linked with the rest of the city's (program-warmup.js).
    if (this.available && roam.scene && roam.world) this.marker = new StreetJobMarker(roam.scene, roam.world);
    // The routes too, while the loading screen is up: fares wait at their stops from the first minute.
    if (this.available && roam.env && roam.world?.course) this.ready();
  }

  get active() { return !!this.run?.active; }

  get loaner() {
    const { r } = this;
    const vehicle = r.vehicles.get(r.teePlan?.loanerId);
    if (!vehicle || !streetJobVehicle(vehicle, 'ride') || (vehicle.driver && vehicle.driver !== 'me')) return null;
    return metres(vehicle, r.teePlan.board) <= 55 ? vehicle : null;
  }

  /**
   * Cars you may get into without stealing them: the one lent for this trip, and the club pickup, which
   * Cora leaves you once First Tee Favor is done.
   */
  canBorrow(id) {
    if (!id) return false;
    if (this.lentCars.has(id)) return true;
    return id === this.r.teePlan?.loanerId && (!!this.r.teeFavor?.unlocked || (this.run?.phase === 'pickup' && this.loaner?.id === id));
  }

  /** The parked car nearest [x, z] that would do for a job and can pull out, or null. */
  spareCar(type, [x, z]) {
    let best = null, shortest = LEND_REACH;
    for (const v of this.r.vehicles.values()) {
      if (typeof v.id !== 'string' || !v.id.startsWith('park:') || v.driver || v.licence || v.foreignOwner || !streetJobVehicle(v, type)) continue;
      const far = metres(v, [x, z]);
      if (far < shortest && this.canPullOut(v)) { shortest = far; best = v; }
    }
    return best;
  }

  /** A car's length free ahead or behind, so a lent car is never boxed in by its neighbours. */
  canPullOut(v) {
    return [PULL_OUT, -PULL_OUT].some((ahead) => {
      const x = v.x + Math.sin(v.heading) * ahead, z = v.z - Math.cos(v.heading) * ahead;
      if (this.r.env.blocked(x, z, 1)) return false;
      for (const other of this.r.vehicles.values()) if (other !== v && metres(other, [x, z]) < 2.6) return false;
      return true;
    });
  }

  /** On foot with no car of your own by the stop: the courier lends a parked one. */
  lend() {
    const { r, run } = this;
    if (r.player.mode === 'vehicle' || run?.phase !== 'pickup') return;
    const [x, z] = run.stop.pos;
    this.lendCar(this.carNear(run.plan.type, [x, z]));
  }

  /** A car to use near [x, z]: the one you came in, then the club pickup, then a parked one to lend. */
  carNear(type, at) {
    const mine = this.r.vehicles.get(this.r.lastRide);
    if (mine && !mine.driver && !mine.wrecked && streetJobVehicle(mine, type) && metres(mine, at) < 60) return mine;
    return this.loaner && metres(this.loaner, at) < 90 ? this.loaner : this.spareCar(type, at);
  }

  /** Yours to use from now on, this session. In a tight row the wrong door is an honest mistake: its neighbours count too. */
  lendCar(vehicle) {
    this.lent = vehicle?.id ?? null;
    if (!vehicle) return;
    for (const v of this.r.vehicles.values()) {
      if (v === vehicle || (String(v.id).startsWith('park:') && !v.driver && metres(v, [vehicle.x, vehicle.z]) < NEXT_BAY)) this.lentCars.add(v.id);
    }
  }

  ready() {
    if (!this.available) return false;
    if (!this.plans) this.plans = streetJobPlans(this.r.world, this.r.env);
    return this.plans.length > 0;
  }

  /** Today's version of a plan: the situation it comes with, fitted to the route. */
  trip(plan) {
    const progress = this.r.wallet.town.streetJobs;
    const completed = progress.records[plan.id]?.completed ?? 0;
    const trips = streetJobCount(progress);
    const key = completed + ':' + trips;
    this.trips ??= new Map();
    const held = this.trips.get(plan.id);
    if (held?.key === key) return held.trip;
    const trip = situatedPlan(this.r.world, plan, situationFor(plan.id, plan.type, completed, trips));
    this.trips.set(plan.id, { key, trip });
    return trip;
  }

  /** The fare to take at each stop: open ones first driven least. Refreshed when a trip is finished. */
  offers() {
    if (!this.ready()) return [];
    const progress = this.r.wallet.town.streetJobs;
    const count = streetJobCount(progress);
    if (this.offered?.count === count) return this.offered.list;
    const done = (plan) => progress.records[plan.id]?.completed ?? 0;
    const stops = new Map();
    for (const plan of this.plans) {
      if (plan.unlock > count) continue;
      const at = plan.stops[0].id;
      if (!stops.has(at) || done(plan) < done(stops.get(at))) stops.set(at, plan);
    }
    this.offered = { count, list: [...stops.values()] };
    return this.offered.list;
  }

  /** The closest open fare to [x, z]: what a "drive a fare" goal points to. */
  nearestOffer(x, z) {
    let best = null, shortest = Infinity;
    for (const plan of this.offers()) {
      const far = Math.hypot(plan.stops[0].pos[0] - x, plan.stops[0].pos[1] - z);
      if (far < shortest) { shortest = far; best = plan; }
    }
    return best;
  }

  /** E beside a waiting rider or parcel takes the job; with nothing else in reach, E goes again after a failure. */
  candidate(p) {
    if (this.active || !this.available || p.mode !== 'foot' || this.startReason()) return null;
    for (const plan of this.offers()) {
      const [x, z] = plan.stops[0].contact;
      if (Math.abs(x - p.x) > OFFER_REACH || Math.abs(z - p.z) > OFFER_REACH) continue;
      const trip = this.trip(plan);
      return { kind: 'mission', id: 'fare', fare: plan, x, z, reach: OFFER_REACH,
        label: (plan.type === 'ride' ? 'Drive ' + plan.rider + ' · ' : 'Take ') + plan.name + ' · $' + this.pays(trip)[0] };
    }
    if (this.retry && this.r.time < this.retry.until) {
      // Set at arm's length and more, so any door, car or person in reach comes first (roam-core.js pickInteraction).
      return { kind: 'mission', id: 'retry', fare: this.retry.plan, x: p.x + 6.5, z: p.z, reach: 7, label: 'Try ' + this.retry.plan.name + ' again' };
    }
    return null;
  }

  take(target) {
    if (target.id === 'retry') return this.again();
    return this.start(target.fare);
  }

  /** What a trip pays, rough and perfect. */
  pays(trip) {
    const share = situationPay(trip.situation) ?? 1;
    return [Math.round(trip.pay * share), Math.round((trip.pay + trip.bonus) * share)];
  }

  /** Go again from the last stop you made, beside a car that is lent to you. */
  async again() {
    const { r } = this;
    const { retry } = this;
    if (!retry || this.active) return false;
    const reason = this.startReason();
    if (reason) { r.hud.showNotice(reason); return false; }
    this.retry = null;
    this.begin(retry.plan, retry.from);
    const [x, z] = this.run.stop.pos;
    // At the wheel you keep your car and drive back to that stop; on foot you are put beside one there.
    const car = r.player.mode === 'foot' ? r.vehicles.get(this.lent) ?? this.spareCar(retry.plan.type, [x, z]) : null;
    if (car) {
      this.lendCar(car);
      const door = [doorPosition(car, 'left'), doorPosition(car, 'right')].find(([a, b]) => !r.env.blocked(a, b, 0.35) && !r.world.waterAt(a, b));
      if (door) {
        await r.teleport(door[0], door[1], car.heading);
        r.net?.syncPosition?.();
      }
    }
    return true;
  }

  startReason() {
    const { r } = this;
    if (this.settling) return 'Your previous job is being paid.';
    if (!OPEN_AIR.has(r.player.mode)) return 'Head outside to take a street job.';
    if (r.heatState.level) return 'Lose police attention before taking a job.';
    if (r.teeFavor?.active || r.circuit?.active || r.town.state.active) {
      return 'Finish or end your current activity first.';
    }
    return '';
  }

  menu() {
    if (!this.available) return;
    const { r } = this;
    this.ready();
    r.wallet.refresh();
    const progress = r.wallet.town.streetJobs;
    const count = streetJobCount(progress);
    const active = this.active ? this.run.plan : null;
    const reason = active ? '' : this.startReason();
    const header = h('div', { class: 'street-jobs-summary' },
      h('p', { class: 'street-jobs-intro', text: 'Take a fare or carry a delivery across town. Stop in each marked bay. Smooth, timely trips pay a bonus.' }),
      count ? h('p', { class: 'street-jobs-totals', text: count + (count === 1 ? ' trip' : ' trips') + ' · $' + progress.earned + ' earned' }) : null);
    const controls = h('div', { class: 'town-actions' }, button(active ? 'Resume ' + active.name : 'Close', () => r.town.close(), { primary: !!active }),
      active ? button('End job', () => { this.end(); r.town.close(); }) : null);
    if (!active && !reason && this.retry && r.time < this.retry.until) {
      controls.prepend(button('Try ' + this.retry.plan.name + ' again', () => { r.town.close(); void this.again(); }, { primary: true }));
    }
    const cards = (this.plans ?? []).map(base => {
      const plan = this.trip(base);
      const record = progress.records[plan.id];
      const rule = SITUATIONS[plan.situation];
      const locked = Math.max(0, plan.unlock - count);
      const tag = plan.type === 'ride' ? 'Shuttle' : 'Fragile delivery';
      const labels = plan.stops.map(stop => stop.name).join(' → ');
      return h('article', { class: 'town-row street-job-offer', 'data-service': plan.type, 'aria-label': plan.name },
        h('div', {},
          h('small', { class: 'street-job-type', text: tag }),
          h('strong', { text: plan.name }),
          h('p', { text: labels }),
          rule && !locked ? h('p', { class: 'street-job-situation', text: rule.label + ' · “' + rule[plan.type] + '”' }) : null,
          h('small', { text: distanceText(plan.distance) + ' · ' + streetJobTime(plan.limit) + ' target' }),
          record ? h('small', { class: 'street-job-record', text: 'Best ' + record.stars + '/3 stars · ' + streetJobTime(record.bestMs / 1000) }) : null),
        h('div', { class: 'street-job-offer-action' },
          h('strong', { class: 'street-job-pay', text: '$' + this.pays(plan).join('–$') }),
          active?.id === plan.id ? h('small', { text: 'In progress' })
            : locked ? h('small', { text: 'Unlocks after ' + locked + (locked === 1 ? ' more trip' : ' more trips') })
            : button('Take job', () => this.start(base), { primary: !active && !reason, disabled: !!active || !!reason,
              label: 'Take job · ' + plan.name })));
    });
    const message = reason || (cards.length ? '' : 'The stop locations are unavailable in this city build.');
    r.town.show('Street jobs', [header, controls, message ? h('p', { role: 'status', text: message }) : null, ...cards], false);
    r.town.panel.classList.add('street-jobs-panel');
  }

  start(base) {
    const { r } = this;
    r.wallet.refresh();
    if (this.active || this.startReason() || streetJobCount(r.wallet.town.streetJobs) < base.unlock) {
      this.menu();
      return false;
    }
    const plan = this.trip(base);
    r.town.close();
    this.begin(plan);
    r.hud.toast(plan.name + ' accepted', 'good');
    return true;
  }

  begin(plan, from = null) {
    const { r } = this;
    const receipt = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    this.run = new StreetJobRun(plan, receipt, from);
    this.lines = tripLines(plan.id, plan.type, r.wallet.town.streetJobs.records[plan.id]?.completed ?? 0, plan.situation);
    this.legFrom = null;
    this.heatAt = null;
    this.remarkAt = 0;
    this.result = null;
    this.arrival = null;
    this.retry = null;
    this.lent = null;
    this.lend();
    r.hud.showJobLine('');
    r.mapClock = 0;
  }

  end(reason) {
    const event = this.run?.cancel(reason);
    if (event) this.changed(event);
  }

  /** Stopped in the marked bay of a waiting fare: honk to take it. */
  hail() {
    const { r } = this;
    const honked = r.nextHornAt !== this.hornSeen;
    this.hornSeen = r.nextHornAt;
    const v = r.player.mode === 'vehicle' ? r.myVehicle() : null;
    if (honked && v && !this.hailed && this.retry && r.time < this.retry.until && streetJobVehicle(v, this.retry.plan.type)) { void this.again(); return; }
    if (!v || Math.abs(v.speed) > 0.8) { this.hailed = null; return; }
    if (r.time < (this.hailAt ?? 0)) { if (honked && this.hailed) this.start(this.hailed); return; }
    this.hailAt = r.time + 0.4;
    const plan = this.offers().find((q) => metres(v, q.stops[0].pos) < STREET_JOB_RADIUS && streetJobVehicle(v, q.type));
    if (!plan || this.startReason()) { this.hailed = null; return; }
    if (this.hailed !== plan) {
      this.hailed = plan;
      const how = { pad: 'Honk (press the left stick)', touch: 'Tap the horn' }[r.device] ?? 'Honk (B)';
      r.hud.showJobLine((plan.type === 'ride' ? plan.rider + ' needs a ride: ' : 'Parcel waiting: ') + plan.name + ', $' + this.pays(this.trip(plan)).join('–$') + '. ' + how + ' to take it.', 8);
    }
    if (honked) this.start(plan);
  }

  /** Talk on the way, the call about a hot parcel, and what the rider thinks of your corners. */
  chatter() {
    const { r, run } = this;
    if (run.phase !== 'driving') return;
    if (this.heatAt != null && r.time >= this.heatAt) {
      this.heatAt = null;
      r.chase?.reportCrime?.('robbery', r.player.x, r.player.z, 1.3, 1, { immediate: true });
      r.hud.showNotice('Somebody called in the parcel. Lose the police before the drop.', 4.5);
    }
    const last = run.index === run.plan.stops.length - 1;
    const [x, z] = run.stop.pos;
    const left = Math.hypot(x - r.player.x, z - r.player.z);
    if (this.legFrom?.index !== run.index) this.legFrom = { index: run.index, length: Math.max(1, left), at: r.time };
    // The whole trip runs 0 to 1 over its legs, so a line is said once however many stops there are.
    const legs = run.plan.stops.length - 1;
    const gone = (run.index - 1 + Math.max(0, 1 - left / this.legFrom.length)) / legs;
    const opening = this.lines.length === 3 && r.time - this.legFrom.at > 1.5; // the rider speaks up as you pull out
    if (this.lines.length && (opening || gone >= this.lines[0].at) && (this.lines.length > 1 || last)) {
      const { text } = this.lines.shift();
      r.hud.showJobLine(run.plan.type === 'ride' ? run.plan.rider + ': “' + text + '”' : text, 6);
      this.remarkAt = r.time + 6;
    } else if (run.jolt && run.plan.type === 'ride' && r.time >= this.remarkAt) {
      this.remarkAt = r.time + 14;
      r.hud.showJobLine(run.plan.rider + ': “' + rideRemark(run.jolt, Math.floor(r.time)) + '”', 4);
    }
  }

  step(dt) {
    const { r } = this;
    if (!this.active && !r.paused && !r.hud.overlayOpen && this.available) this.hail();
    if (!this.active || r.paused || r.hud.overlayOpen || r.homeAccountOpen) return;
    const v = r.myVehicle();
    const surface = v && (r.world.streetSurfaceAt?.(v.x, v.z) ?? r.world.surfaceAt(v.x, v.z));
    const event = this.run.step(dt, r.player, v, {
      paved: surface === SURFACE.ROAD || surface === SURFACE.PATH,
      wanted: r.heatState.level > 0,
    });
    if (event) this.changed(event);
    if (this.active) this.chatter();
  }

  changed(event) {
    const { r } = this;
    r.mapClock = 0;
    if (event.type === 'ended') {
      const { plan, checkpoint } = this.run;
      r.hud.toast(ENDING[event.reason]);
      r.hud.showJobLine('');
      if (event.reason === 'canceled' || event.reason === 'expired') return;
      // Everything else was not the player's choice: go again from the last stop.
      this.retry = { plan, from: checkpoint, until: r.time + RETRY_SECONDS };
      return;
    }
    if (event.type === 'left') {
      r.hud.toast(this.run.plan.type === 'ride' ? this.run.plan.rider + ' is waiting in the car' : 'The parcel is still in the car');
      return;
    }
    if (event.type === 'loaded') {
      if (this.run.plan.type === 'cargo') r.hud.showJobLine('Cargo loaded.');
      if (this.run.plan.hot) this.heatAt = r.time + HEAT_AFTER;
      r.sfx('pickup', 0.65);
      return;
    }
    if (event.type === 'delivered') {
      r.hud.toast(this.run.plan.type === 'ride' ? this.run.plan.rider + ' is back. On to the last stop.' : 'Delivery made. Head to the next stop.', 'good');
      r.sfx('pickup', 0.7);
      return;
    }
    const vehicle = r.myVehicle();
    if (this.run.plan.type === 'ride' && vehicle) {
      const from = doorPosition(vehicle, 'right');
      const to = this.run.stop.contact;
      const duration = Math.min(4.5, Math.max(0.65, Math.hypot(to[0] - from[0], to[1] - from[1]) / 2));
      this.arrival = { id: this.run.receipt, from, to, duration, start: r.time, look: this.run.plan.look };
    }
    void this.pay(event.action);
  }

  async pay(action) {
    const { r } = this;
    this.settling = true;
    try {
      const result = await r.wallet.updateTown(action);
      if (result.status !== 'street-job-paid') return;
      r.hud.setCash(r.wallet.cash);
      r.emit?.('job-paid', { delta: result.delta }); // crew riding along earn too (together.js)
      const { plan } = this.run;
      const title = plan.name;
      if (plan.type === 'ride') {
        const say = rideRemark(result.stars === 3 ? 'great' : !result.onTime ? 'late' : 'rough', Math.floor(r.time));
        r.hud.showJobLine(plan.rider + ': “' + say + '”', 6);
      }
      const opened = (this.plans ?? []).filter((q) => q.unlock === streetJobCount(r.wallet.town.streetJobs));
      if (opened.length) setTimeout(() => r.hud.toast('New street jobs · ' + opened.map((q) => q.name).join(', '), 'good'), 2600);
      const text = (result.onTime ? 'On time' : 'Delivered late') + ' · ' + result.stars + '/3 stars';
      this.result = { title, text, result: true, clock: '+$' + result.delta, colour: COLORS[this.run.plan.type], until: r.time + 8 };
      r.hud.toast(title + ' complete · +$' + result.delta, 'good');
      r.game.sound?.play?.('city-complete');
    } catch {
      r.hud.toast('The job finished. Your payment could not be saved.', 'bad');
    } finally {
      this.settling = false;
    }
  }

  objective() {
    const { r } = this;
    const run = this.run;
    if (!this.active) {
      if (this.result && r.time < this.result.until) return this.result;
      if (this.retry && r.time < this.retry.until && !this.startReason()) {
        const how = r.player.mode === 'vehicle' ? { pad: 'Honk', touch: 'Tap the horn' }[r.device] ?? 'Honk (B)'
          : { pad: 'Press Y', touch: 'Tap Use' }[r.device] ?? 'Press E';
        return { title: this.retry.plan.name, result: true, clock: streetJobTime(this.retry.until - r.time), colour: COLORS[this.retry.plan.type],
          text: how + ' to try again from ' + this.retry.plan.stops[this.retry.from.index].name + '.' };
      }
      return null;
    }
    const { name } = run.stop;
    const v = r.myVehicle();
    const driving = r.player.mode === 'vehicle' && streetJobVehicle(v, run.plan.type);
    const pickup = run.phase === 'pickup';
    const left = !pickup && run.away > 0 ? r.vehicles.get(run.vehicleId) : null;
    const lent = r.vehicles.get(this.lent);
    const loaner = left ?? (pickup && !driving && r.player.mode !== 'vehicle' ? (lent && !lent.driver && !lent.wrecked ? lent : this.loaner) : null);
    const pos = loaner ? [loaner.x, loaner.z] : run.stop.pos;
    const direct = metres(r.player, pos);
    const ride = run.plan.type === 'ride';
    if (run.plan.hot && !pickup && !left && driving && r.heatState.level && r.chase?.getaway) {
      // The parcel cannot be handed over yet: the card is about getting away (police-getaway.js).
      const time = run.secondsLeft;
      return { ...r.chase.getaway(), title: run.plan.name, clock: streetJobTime(Math.abs(time)) + (time >= 0 ? ' left' : ' late'), colour: COLORS.cargo };
    }
    let navigation = null;
    if (direct > STREET_JOB_RADIUS && !(pickup && direct < 45)) { // across the lot needs no street route
      navigation = loaner ? r.town.atlas.routeFor(r.player, pos) : streetJobJourney(r.town.atlas, r.player, run.stop);
    }
    const guidance = driving && navigation?.street && direct > 22
      ? drivingInstruction(navigation, r.player.x, r.player.z, v.heading) : null;
    let text;
    if (left) text = 'Get back in the car. ' + (ride ? run.plan.rider : 'The parcel') + ' waits ' + Math.ceil(STREET_JOB_AWAY - run.away) + ' s.';
    else if (loaner) text = 'Take the marked car, it is lent to you, or bring your own.';
    else if (pickup && !driving) text = ride ? 'Get into a street car with a passenger seat.' : 'Get into a street car or truck.';
    else if (pickup && r.heatState.level) text = 'Lose police attention before pickup.';
    else if (run.hold > 0) text = pickup ? (ride ? 'Keep stopped while your rider boards.' : 'Keep stopped while the cargo loads.')
      : (ride ? 'Let your rider out.' : 'Wait for the handoff.');
    else if (direct <= 13) text = 'Stop inside the marked bay.';
    else text = pickup ? (ride ? 'Pick up ' + run.plan.rider + ' at ' : 'Pick up cargo at ') + name + '.'
      : ride && run.index < run.plan.stops.length - 1 ? 'Stop at ' + name + ' for ' + run.plan.rider + '.'
      : (ride ? 'Drop off at ' : 'Deliver to ') + name + '.';

    const value = pickup ? run.hold / STREET_JOB_HOLD * 100 : run.condition;
    const key = pickup ? 'Pickup' : ride ? 'Ride comfort' : 'Cargo condition';
    const tone = pickup || value >= 88 ? 'ahead' : value < 60 ? 'behind' : 'even';
    const time = run.secondsLeft;
    const clock = pickup ? distanceText(navigation?.distance ?? direct) : streetJobTime(Math.abs(time)) + (time >= 0 ? ' left' : ' late');
    return {
      title: run.plan.name, pos, text, clock, distance: direct, active: true, colour: COLORS[run.plan.type],
      route: navigation?.route, navigation, guidance,
      meter: (!pickup || run.hold > 0) ? { key, value: Math.round(value), tone } : null,
      pace: !pickup && run.plan.stops.length > 2 ? { text: 'Stop ' + run.index + ' of ' + (run.plan.stops.length - 1), tone }
        : run.plan.situation ? { text: SITUATIONS[run.plan.situation].label + ' · +' + Math.round(SITUATIONS[run.plan.situation].extra * 100) + '% pay', tone } : null,
    };
  }

  render(people, viewX, viewZ, visible, vehicle) {
    const { r } = this;
    const run = this.run;
    const waitingFare = !run?.active && visible ? this.waiting(viewX, viewZ) : null;
    this.marker?.update(run?.active ? run : waitingFare, r.time, visible, r.reducedMotion?.matches);
    if (!visible) return;
    if (waitingFare?.plan.type === 'ride') {
      const at = waitingFare.stop.contact;
      this.drawRider(people, 'fare:' + waitingFare.plan.id, at, [r.player.x, r.player.z], 0, waitingFare.plan.look, false);
    }
    if (this.arrival) {
      const { id, from, to, duration, start, look } = this.arrival;
      const elapsed = r.time - start;
      if (elapsed > duration + 3) this.arrival = null;
      else if (Math.hypot(to[0] - viewX, to[1] - viewZ) < 115) {
        this.drawRider(people, id, from, to, Math.min(1, elapsed / duration), look, elapsed < duration);
      }
    }
    if (!run?.active || run.plan.type !== 'ride') return;
    const waiting = run.plan.stops[0].contact;
    if (run.phase === 'pickup') {
      if (Math.hypot(waiting[0] - viewX, waiting[1] - viewZ) > 115) return;
      const boarding = run.hold > 0 && vehicle;
      const toward = boarding ? doorPosition(vehicle, 'right') : [r.player.x, r.player.z];
      this.drawRider(people, run.receipt, waiting, toward, boarding ? Math.min(1, run.hold / STREET_JOB_HOLD) : 0, run.plan.look, boarding);
    } else if (vehicle && VEHICLES[vehicle.kind]?.openCabin && r.seatOffsets[vehicle.kind]?.[1]) {
      const [x, y, z] = r.seatOffsets[vehicle.kind][1];
      const c = Math.cos(vehicle.heading);
      const s = Math.sin(vehicle.heading);
      people.add({ id: run.receipt, x: vehicle.x + x * c - z * s, y: vehicle.y + y, z: vehicle.z + x * s + z * c,
        heading: vehicle.heading, look: run.plan.look, anim: 'passenger', t: r.time });
    }
  }

  /** The fare whose rider or parcel stands within sight of the camera, shaped like a run for the marker. */
  waiting(viewX, viewZ) {
    const { r } = this;
    if (r.time >= (this.waitAt ?? 0)) {
      this.waitAt = r.time + 0.5;
      this.fareInView = null;
      if (this.available && !this.startReason()) {
        const plan = this.nearestOffer(viewX, viewZ);
        const stop = plan?.stops[0];
        if (stop && Math.hypot(stop.contact[0] - viewX, stop.contact[1] - viewZ) < 90) this.fareInView = { active: true, plan, stop, phase: 'pickup', hold: 0 };
      }
    }
    return this.fareInView;
  }

  drawRider(people, id, from, to, blend, look, walking) {
    const x = THREE.MathUtils.lerp(from[0], to[0], blend);
    const z = THREE.MathUtils.lerp(from[1], to[1], blend);
    const { r } = this;
    people.add({ id, x, z, y: r.world.heightAt(x, z), heading: Math.atan2(to[0] - from[0], from[1] - to[1]),
      look, anim: walking ? 'walk' : 'idle', t: r.time });
  }
}
