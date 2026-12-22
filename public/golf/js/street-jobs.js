// Driving jobs, with local run state and receipts shared by the wallet.
import { situationPay } from './street-job-events.js';
import { giftOpen, readRiders, rememberRide, riderFor, riderVisit } from './street-riders.js';

export const STREET_JOBS = Object.freeze({
  parkShuttle: { name: 'Park Shuttle', type: 'ride', rider: 'Nora', look: [3, 4, 5, 2],
    stops: ['club', 'park'], pay: 48, bonus: 28, unlock: 0 },
  coffeeDelivery: { name: 'Coffee Delivery', type: 'cargo',
    stops: ['coffee', 'club'], pay: 39, bonus: 26, unlock: 0 },
  greenHillsShuttle: { name: 'Green Hills Shuttle', type: 'ride', rider: 'Eli', look: [5, 2, 4, 1],
    stops: ['club', 'greenHills'], pay: 84, bonus: 44, unlock: 1 },
  breadRun: { name: 'Sliced Bread Run', type: 'cargo',
    stops: ['hyvee', 'slicedBread'], pay: 76, bonus: 40, unlock: 1 },
  tapeRide: { name: 'Tape Run', type: 'ride', rider: 'June', look: [2, 5, 1, 3],
    stops: ['library', 'resale'], pay: 62, bonus: 34, unlock: 1 },
  leagueShuttle: { name: 'League Night Shuttle', type: 'ride', rider: 'Dot', look: [2, 1, 3, 4],
    stops: ['jobCenter', 'fastLane'], pay: 44, bonus: 30, unlock: 2 },
  downtownRelay: { name: 'Downtown Relay', type: 'cargo',
    stops: ['coffee', 'downtown', 'park'], pay: 118, bonus: 66, unlock: 2 },
  pharmacyRun: { name: 'Pharmacy Run', type: 'cargo',
    stops: ['hyvee', 'hedrick'], pay: 100, bonus: 56, unlock: 3 },
  waplesRide: { name: 'Waples Street Ride', type: 'ride', rider: 'Walt', look: [0, 7, 3, 4],
    stops: ['museum', 'waples'], pay: 98, bonus: 54, unlock: 3 },
  airportShuttle: { name: 'Airport Shuttle', type: 'ride', rider: 'Mae', look: [4, 3, 1, 0],
    stops: ['club', 'airport'], pay: 250, bonus: 130, unlock: 5 },
  // `needs` is the rider who has to trust you before this one is offered (street-riders.js).
  hangarRide: { name: 'Hangar Pickup', type: 'ride', rider: 'Wes', look: [1, 0, 4, 1],
    stops: ['airport', 'library'], pay: 265, bonus: 140, unlock: 5, needs: 'mae' },
});

export const STREET_JOB_RADIUS = 5.2;
export const STREET_JOB_HOLD = 0.95;
/** Seconds you may be out of the car mid-trip before the rider or the parcel gives up on you. */
export const STREET_JOB_AWAY = 45;
const STOP_SPEED = 0.8;
const PASSENGER_CARS = new Set(['car', 'suv', 'pickup', 'coupe', 'rally', 'roadster']);
const RECEIPT = /^[a-z0-9-]{12,64}$/;
const RECEIPT_LIMIT = 24;
const bound = (n, max) => Number.isSafeInteger(n) && n >= 0 ? Math.min(n, max) : 0;

export function streetJobVehicle(vehicle, type) {
  return !!vehicle && !vehicle.wrecked && !vehicle.airborne && vehicle.health > 0 &&
    (PASSENGER_CARS.has(vehicle.kind) || (type === 'cargo' && vehicle.kind === 'truck'));
}

export function streetJobTime(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}

export function readStreetJobs(data) {
  const records = {};
  for (const id of Object.keys(STREET_JOBS)) {
    const item = data?.records?.[id];
    const completed = bound(item?.completed, 99_999);
    if (completed) records[id] = {
      completed, stars: Math.max(1, bound(item.stars, 3)), bestMs: bound(item.bestMs, 3_600_000),
    };
  }
  const receipts = Array.isArray(data?.receipts)
    ? [...new Set(data.receipts.filter(id => typeof id === 'string' && RECEIPT.test(id)))].slice(-RECEIPT_LIMIT) : [];
  return { records, receipts, earned: bound(data?.earned, 99_999_999), riders: readRiders(data?.riders) };
}

/** Whether a fare is offered yet: enough trips made, and known to the rider it comes through. */
export const streetJobOpen = (job, progress) => job.unlock <= streetJobCount(progress) && (!job.needs || giftOpen(progress.riders, job.needs));

export function streetJobCount(progress) {
  return Object.values(progress.records).reduce((sum, record) => sum + record.completed, 0);
}

function jobGrade(spec, elapsedMs, limitMs, condition, share) {
  const onTime = elapsedMs <= limitMs;
  const stars = onTime && condition >= 88 ? 3 : condition >= 60 ? 2 : 1;
  const timeCredit = onTime ? 1 : Math.max(0, 1 - (elapsedMs - limitMs) / 60_000);
  const pay = Math.round((spec.pay + spec.bonus * Math.max(0, (condition - 35) / 65) * (timeCredit * 0.6 + 0.4)) * share);
  return { stars, pay, onTime };
}

// The receipt guards retries and a second tab writing the same local wallet.
export function recordStreetJob(progress, action, roomInWallet) {
  const spec = Object.hasOwn(STREET_JOBS, action.id) ? STREET_JOBS[action.id] : null;
  const { receipt, elapsedMs, limitMs, condition } = action;
  const rider = riderFor(action.id);
  const visit = action.visit == null ? null : riderVisit(rider, action.visit);
  const share = action.visit == null || visit ? situationPay(action.situation, elapsedMs <= limitMs) * (visit?.share ?? 1) : 0;
  if (!spec || !share || typeof receipt !== 'string' || !RECEIPT.test(receipt)
      || !Number.isInteger(elapsedMs) || elapsedMs < 950 || elapsedMs > 3_600_000
      || !Number.isInteger(limitMs) || limitMs < 15_000 || limitMs > 1_200_000
      || !Number.isInteger(condition) || condition < 0 || condition > 100) return { status: 'unavailable', delta: 0 };
  if (progress.receipts.includes(receipt)) return { status: 'already-paid', delta: 0 };
  const result = jobGrade(spec, elapsedMs, limitMs, condition, share);
  const delta = Math.min(roomInWallet, result.pay);
  const previous = progress.records[action.id];
  const record = {
    completed: Math.min(99_999, (previous?.completed ?? 0) + 1),
    stars: Math.max(previous?.stars ?? 0, result.stars),
    bestMs: Math.min(previous?.bestMs || Infinity, elapsedMs),
  };
  progress.records[action.id] = record;
  progress.earned = Math.min(99_999_999, progress.earned + delta);
  progress.receipts.push(receipt);
  if (progress.receipts.length > RECEIPT_LIMIT) progress.receipts.shift();
  const known = rider ? rememberRide(progress.riders ??= {}, rider, { visit: visit?.id, stars: result.stars, onTime: result.onTime, bumps: action.bumps }) : null;
  return { status: 'street-job-paid', delta, ...result, best: !previous || elapsedMs < previous.bestMs, ...(known ? { known } : {}) };
}

function headingChange(now, then) {
  const difference = now - then;
  return Math.atan2(Math.sin(difference), Math.cos(difference));
}

export class StreetJobRun {
  /** @param {{index: number, elapsed: number, condition: number}|null} [from] a checkpoint to go again from */
  constructor(plan, receipt, from = null) {
    this.plan = plan;
    this.receipt = receipt;
    this.phase = 'pickup';
    this.index = from?.index ?? 0;
    this.hold = 0;
    this.elapsed = from?.elapsed ?? 0;
    this.condition = from?.condition ?? 100;
    this.checkpoint = { index: this.index, elapsed: this.elapsed, condition: this.condition };
    this.away = 0;
    this.bumps = 0; // knocks the rider felt, for their memory of the ride
    this.vehicleId = null;
    this.previous = null;
  }

  get active() { return this.phase === 'pickup' || this.phase === 'driving'; }
  get stop() { return this.plan.stops[this.index]; }
  get secondsLeft() { return this.plan.limit - this.elapsed; }

  cancel(reason = 'canceled') {
    if (!this.active) return null;
    this.phase = 'ended';
    return { type: 'ended', reason };
  }

  step(dt, player, vehicle, { paved = true, wanted = false } = {}) {
    if (!this.active || !(dt > 0) || !Number.isFinite(dt)) return null;
    if (player.mode === 'down' || player.mode === 'golf') return this.cancel('interrupted');
    const driving = player.mode === 'vehicle' && streetJobVehicle(vehicle, this.plan.type);
    if (this.phase === 'driving') {
      this.elapsed += dt;
      if (this.elapsed >= 3600) return this.cancel('expired');
      if (player.mode !== 'vehicle') {
        // Out of the car: the trip waits a little, and the clock does not.
        this.hold = 0;
        this.away += dt;
        if (this.away >= STREET_JOB_AWAY) return this.cancel('vehicle');
        return this.away === dt ? { type: 'left' } : null;
      }
      if (!driving || vehicle.id !== this.vehicleId) return this.cancel(vehicle?.wrecked ? 'wrecked' : 'vehicle');
      if (this.away) {
        this.away = 0;
        this.remember(vehicle);
      }
      if (!this.travel(dt, vehicle, paved)) return this.cancel('moved');
    }

    const [x, z] = this.stop.pos;
    const parked = driving && Math.hypot(vehicle.x - x, vehicle.z - z) <= STREET_JOB_RADIUS
      && Math.abs(vehicle.speed) <= STOP_SPEED && Math.abs(vehicle.y - this.stop.y) < 2.1;
    if (!parked || (wanted && (this.phase === 'pickup' || this.plan.hot))) {
      this.hold = 0;
      return null;
    }
    this.hold += dt;
    if (this.hold < STREET_JOB_HOLD) return null;
    this.hold = 0;

    if (this.phase === 'pickup') {
      this.phase = 'driving';
      this.vehicleId = vehicle.id;
      this.remember(vehicle);
      this.index++;
      return { type: 'loaded' };
    }
    if (this.index + 1 < this.plan.stops.length) {
      this.checkpoint = { index: this.index, elapsed: this.elapsed, condition: this.condition };
      this.index++;
      return { type: 'delivered' };
    }

    this.phase = 'complete';
    return {
      type: 'completed',
      action: {
        type: 'street-job-result',
        id: this.plan.id,
        receipt: this.receipt,
        elapsedMs: Math.max(950, Math.round(this.elapsed * 1000)),
        limitMs: Math.round(this.plan.limit * 1000),
        condition: Math.round(this.condition),
        ...(this.plan.situation ? { situation: this.plan.situation } : {}),
        ...(this.plan.visit ? { visit: this.plan.visit, bumps: Math.min(99, this.bumps) } : {}),
      },
    };
  }

  remember(vehicle) {
    this.previous = { x: vehicle.x, z: vehicle.z, speed: vehicle.speed, heading: vehicle.heading, health: vehicle.health };
  }

  travel(dt, vehicle, paved) {
    const last = this.previous;
    const speed = Math.abs(vehicle.speed);
    if (Math.hypot(vehicle.x - last.x, vehicle.z - last.z) > 8 + Math.max(speed, Math.abs(last.speed)) * dt * 2) return false;
    const loss = Math.max(0, last.health - vehicle.health);
    const lateral = speed * Math.abs(headingChange(vehicle.heading, last.heading)) / dt;
    const braking = Math.max(0, Math.abs(last.speed) - speed) / dt;
    let wear = loss * (this.plan.type === 'cargo' ? 1.8 : 1.45);
    if (this.plan.type === 'cargo') {
      wear += dt * (Math.max(0, braking - 6.8) * 0.74 + (!paved && speed > 5 ? (speed - 5) * 0.42 : 0));
    } else {
      wear += dt * (Math.max(0, lateral - 4.2) * 0.86 + Math.max(0, braking - 6.1) * 0.65);
    }
    wear *= this.plan.wear ?? 1;
    const jolt = loss > 0 ? 'bump' : wear > dt * 5 ? 'swerve' : null;
    if (jolt === 'bump' && this.jolt !== 'bump') this.bumps++;
    this.jolt = jolt;
    this.condition = Math.max(0, this.condition - wear);
    this.remember(vehicle);
    return true;
  }
}
