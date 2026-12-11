import * as THREE from 'three';
import { SURFACE } from './config.js';
import { distanceText, drivingInstruction } from './city-navigation.js';
import { h } from './hud-roam.js';
import { streetJobJourney, streetJobPlans } from './street-job-plans.js';
import { StreetJobRun, STREET_JOB_HOLD, STREET_JOB_RADIUS, streetJobCount, streetJobTime, streetJobVehicle } from './street-jobs.js';
import { VEHICLES, doorPosition } from './vehicle.js';

const COLORS = { ride: '#8cdece', cargo: '#ffc484' };
const OPEN_AIR = new Set(['foot', 'vehicle']);
const ENDING = {
  canceled: 'Street job ended.',
  interrupted: 'The street job ended when your trip was interrupted.',
  vehicle: 'The street job ended when you left the assigned vehicle.',
  wrecked: 'The street job ended after the vehicle was wrecked.',
  moved: 'The street job ended when the vehicle changed position.',
  expired: 'The street job expired.',
};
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
  }

  get active() { return !!this.run?.active; }

  get loaner() {
    const { r } = this;
    const vehicle = r.vehicles.get(r.teePlan?.loanerId);
    if (!vehicle || !streetJobVehicle(vehicle, 'ride') || (vehicle.driver && vehicle.driver !== 'me')) return null;
    return metres(vehicle, r.teePlan.board) <= 55 ? vehicle : null;
  }

  canBorrow(id) {
    return this.run?.phase === 'pickup' && this.loaner?.id === id;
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
    this.plans ??= streetJobPlans(r.world, r.env);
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
    const cards = this.plans.map(plan => {
      const record = progress.records[plan.id];
      const locked = Math.max(0, plan.unlock - count);
      const tag = plan.type === 'ride' ? 'Shuttle' : 'Fragile delivery';
      const labels = plan.stops.map(stop => stop.name).join(' → ');
      return h('article', { class: 'town-row street-job-offer', 'data-service': plan.type, 'aria-label': plan.name },
        h('div', {},
          h('small', { class: 'street-job-type', text: tag }),
          h('strong', { text: plan.name }),
          h('p', { text: labels }),
          h('small', { text: distanceText(plan.distance) + ' · ' + streetJobTime(plan.limit) + ' target' }),
          record ? h('small', { class: 'street-job-record', text: 'Best ' + record.stars + '/3 stars · ' + streetJobTime(record.bestMs / 1000) }) : null),
        h('div', { class: 'street-job-offer-action' },
          h('strong', { class: 'street-job-pay', text: '$' + plan.pay + '–$' + (plan.pay + plan.bonus) }),
          active?.id === plan.id ? h('small', { text: 'In progress' })
            : locked ? h('small', { text: 'Unlocks after ' + locked + (locked === 1 ? ' more trip' : ' more trips') })
            : button('Take job', () => this.start(plan), { primary: !active && !reason, disabled: !!active || !!reason,
              label: 'Take job · ' + plan.name })));
    });
    const message = reason || (cards.length ? '' : 'The stop locations are unavailable in this city build.');
    r.town.show('Street jobs', [header, controls, message ? h('p', { role: 'status', text: message }) : null, ...cards], false);
    r.town.panel.classList.add('street-jobs-panel');
  }

  start(plan) {
    const { r } = this;
    r.wallet.refresh();
    if (this.active || this.startReason() || streetJobCount(r.wallet.town.streetJobs) < plan.unlock) {
      this.menu();
      return false;
    }
    const receipt = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    this.marker ??= new StreetJobMarker(r.scene, r.world);
    this.run = new StreetJobRun(plan, receipt);
    this.result = null;
    this.arrival = null;
    r.town.close();
    r.hud.showJobLine('');
    r.mapClock = 0;
    r.hud.toast(plan.name + ' accepted', 'good');
    return true;
  }

  end(reason) {
    const event = this.run?.cancel(reason);
    if (event) this.changed(event);
  }

  step(dt) {
    const { r } = this;
    if (!this.active || r.paused || r.hud.overlayOpen || r.homeAccountOpen) return;
    const v = r.myVehicle();
    const surface = v && (r.world.streetSurfaceAt?.(v.x, v.z) ?? r.world.surfaceAt(v.x, v.z));
    const event = this.run.step(dt, r.player, v, {
      paved: surface === SURFACE.ROAD || surface === SURFACE.PATH,
      wanted: r.heatState.level > 0,
    });
    if (event) this.changed(event);
  }

  changed(event) {
    const { r } = this;
    r.mapClock = 0;
    if (event.type === 'ended') {
      r.hud.toast(ENDING[event.reason]);
      return;
    }
    if (event.type === 'loaded') {
      r.hud.showJobLine(this.run.plan.type === 'ride' ? this.run.plan.rider + ' is ready to go.' : 'Cargo loaded.');
      r.sfx('pickup', 0.65);
      return;
    }
    if (event.type === 'delivered') {
      r.hud.toast('Delivery made. Head to the next stop.', 'good');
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
      const title = this.run.plan.name;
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
    if (!this.active) return this.result && r.time < this.result.until ? this.result : null;
    const { name } = run.stop;
    const v = r.myVehicle();
    const driving = r.player.mode === 'vehicle' && streetJobVehicle(v, run.plan.type);
    const pickup = run.phase === 'pickup';
    const loaner = pickup && !driving ? this.loaner : null;
    const pos = loaner ? [loaner.x, loaner.z] : run.stop.pos;
    const direct = metres(r.player, pos);
    let navigation = null;
    if (direct > STREET_JOB_RADIUS) {
      navigation = loaner ? r.town.atlas.routeFor(r.player, pos) : streetJobJourney(r.town.atlas, r.player, run.stop);
    }
    const guidance = driving && navigation?.street && direct > 22
      ? drivingInstruction(navigation, r.player.x, r.player.z, v.heading) : null;
    const ride = run.plan.type === 'ride';
    let text;
    if (loaner) text = 'Use the loaner pickup at the Country Club or take your own car.';
    else if (pickup && !driving) text = ride ? 'Get into a street car with a passenger seat.' : 'Get into a street car or truck.';
    else if (pickup && r.heatState.level) text = 'Lose police attention before pickup.';
    else if (run.hold > 0) text = pickup ? (ride ? 'Keep stopped while your rider boards.' : 'Keep stopped while the cargo loads.')
      : (ride ? 'Let your rider out.' : 'Wait for the handoff.');
    else if (direct <= 13) text = 'Stop inside the marked bay.';
    else text = pickup ? (ride ? 'Pick up ' + run.plan.rider + ' at ' : 'Pick up cargo at ') + name + '.'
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
      pace: !pickup && run.plan.stops.length > 2 ? { text: 'Delivery ' + run.index + ' of ' + (run.plan.stops.length - 1), tone } : null,
    };
  }

  render(people, viewX, viewZ, visible, vehicle) {
    const { r } = this;
    const run = this.run;
    this.marker?.update(run, r.time, visible, r.reducedMotion?.matches);
    if (!visible) return;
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

  drawRider(people, id, from, to, blend, look, walking) {
    const x = THREE.MathUtils.lerp(from[0], to[0], blend);
    const z = THREE.MathUtils.lerp(from[1], to[1], blend);
    const { r } = this;
    people.add({ id, x, z, y: r.world.heightAt(x, z), heading: Math.atan2(to[0] - from[0], from[1] - to[1]),
      look, anim: walking ? 'walk' : 'idle', t: r.time });
  }
}
