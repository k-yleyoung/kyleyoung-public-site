// First Tee Favor rules. The scene owns the board, the kit and the bay markers.
import { VEHICLES } from './vehicle.js';
import { readProgress, writeProgress } from './progress-session.js';

export const FIRST_TEE_FAVOR_KEY = 'cta.first-tee-favor.v1';
export const FIRST_TEE_FAVOR_REACH = 2.5;
const PARK_SPEED = 0.5;
const YARD_MODES = new Set(['foot', 'vehicle', 'swim']);

function browserStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

function readFavor(storage) {
  let saved;
  try { saved = JSON.parse(readProgress(storage, FIRST_TEE_FAVOR_KEY) ?? 'null'); }
  catch { /* corrupt or unavailable storage */ }
  const seconds = saved?.bestSeconds;
  return {
    bestSeconds: Number.isFinite(seconds) && seconds > 0 ? seconds : null,
    unlocked: saved?.unlocked === true,
  };
}

function within(entity, [x, z], reach) {
  return Number.isFinite(entity?.x) && Number.isFinite(entity?.z)
    && Math.hypot(entity.x - x, entity.z - z) <= reach;
}

function roadworthy(player, vehicle) {
  return player.mode === 'vehicle' && !!vehicle && vehicle.kind !== 'heli'
    && Object.hasOwn(VEHICLES, vehicle.kind) && !vehicle.wrecked && !vehicle.protected
    && (vehicle.health == null || (Number.isFinite(vehicle.health) && vehicle.health > 0))
    && (player.vehicleId == null || player.vehicleId === vehicle.id);
}

export class FirstTeeFavor {
  /**
   * @param {{board: number[], pickup: number[], bay: number[], bayRadius: number,
   *   loanerId: string, outbound: number[][], inbound: number[][]}} plan
   * @param {{getItem: Function, setItem: Function}|null} [storage]
   */
  constructor(plan, storage = browserStorage()) {
    this.plan = plan;
    this.storage = storage;
    this.stage = 'offer';
    this.elapsed = 0;
    const saved = readFavor(storage);
    this.bestSeconds = saved.bestSeconds;
    this.unlocked = saved.unlocked;
  }

  get active() {
    return this.stage !== 'offer' && this.stage !== 'complete';
  }

  interact(action, player) {
    if (player?.mode !== 'foot' || player.health <= 0 || player.protected) return null;
    const { board, pickup } = this.plan;
    if (action === 'brief' && !this.active && within(player, board, FIRST_TEE_FAVOR_REACH)) {
      this.stage = 'ride';
      this.elapsed = 0;
      return { event: 'started' };
    }
    if (action === 'collect' && this.stage === 'pickup' && within(player, pickup, FIRST_TEE_FAVOR_REACH)) {
      this.stage = 'return';
      return { event: 'collected' };
    }
    if (action === 'deliver' && this.stage === 'turn-in' && within(player, board, FIRST_TEE_FAVOR_REACH)) {
      return this.#finish();
    }
    return null;
  }

  step(dt, player, vehicle) {
    if (!this.active || !YARD_MODES.has(player?.mode) || player.protected || player.health <= 0
        || !Number.isFinite(dt) || dt <= 0) return null;
    this.elapsed += dt;
    if (!roadworthy(player, vehicle)) return null;
    if (this.stage === 'ride') {
      this.stage = 'pickup';
      return { event: 'vehicle-ready' };
    }
    if (this.stage === 'return' && within(vehicle, this.plan.bay, this.plan.bayRadius)
        && Math.hypot(vehicle.speed, vehicle.lat ?? 0) <= PARK_SPEED) {
      this.stage = 'turn-in';
      return { event: 'parked' };
    }
    return null;
  }

  reset() {
    if (!this.active) return null;
    this.stage = 'offer';
    this.elapsed = 0;
    return { event: 'abandoned' };
  }

  recover() {
    if (this.stage !== 'return' && this.stage !== 'turn-in') return null;
    this.stage = 'pickup';
    return { event: 'recovered' };
  }

  #finish() {
    // Merge progress from a previously open tab before recording the new result.
    const saved = readFavor(this.storage);
    const previous = Math.min(this.bestSeconds ?? Infinity, saved.bestSeconds ?? Infinity);
    const newBest = this.elapsed < previous;
    const newlyUnlocked = !this.unlocked && !saved.unlocked;
    this.stage = 'complete';
    this.bestSeconds = Math.min(this.elapsed, previous);
    this.unlocked = true;
    const result = { event: 'completed', elapsed: this.elapsed, bestSeconds: this.bestSeconds, newBest, newlyUnlocked };
    try {
      const value = JSON.stringify({ bestSeconds: this.bestSeconds, unlocked: this.unlocked });
      if (!this.storage || !writeProgress(this.storage, FIRST_TEE_FAVOR_KEY, value)) result.saved = false;
    } catch {
      result.saved = false;
      this.storage = null;
    }
    return result;
  }
}
