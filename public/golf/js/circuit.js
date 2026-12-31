import { appendReplayFrame, interpolatePose, readCircuitReplay, replayPose, replaySignature, roadVehicleKind } from './circuit-replay.js';
import { circuitMedal, circuitTargets, nextCircuitMedal } from './circuit-awards.js';
import { readProgress, writeProgress } from './progress-session.js';

export const CIRCUIT_BEST_KEY = 'cta.park-lane-circuit.v1';

export function formatCircuitTime(ms) {
  // A run just over a medal limit must not display the qualifying time.
  const centiseconds = Math.ceil(ms / 10);
  const minutes = Math.floor(centiseconds / 6000);
  const seconds = (centiseconds % 6000 / 100).toFixed(2).padStart(5, '0');
  return minutes + ':' + seconds;
}

export function circuitGap(deltaMs, target) {
  if (!Number.isFinite(deltaMs)) return null;
  if (deltaMs === 0) return { tone: 'even', text: 'Matched ' + target };
  const tone = deltaMs < 0 ? 'ahead' : 'behind';
  const seconds = Math.abs(deltaMs) < 10 ? '<0.01' : (Math.abs(deltaMs) / 1000).toFixed(2);
  return { tone, text: seconds + ' s ' + (tone === 'ahead' ? 'ahead of ' : 'behind ') + target };
}

export function circuitGoalText(id, earnedTier = 0) {
  const target = nextCircuitMedal(id, earnedTier);
  if (target) return target.name + ' target · ' + formatCircuitTime(target.targetMs) + ' or faster';
  return circuitTargets(id) ? 'All medals earned' : '';
}

export function circuitVehicle(v) {
  return v && v.id != null && roadVehicleKind(v.kind) && !v.wrecked && v.health > 0;
}

export function gateOffset(gate, x, z, axis = gate.forward) {
  return (x - gate.pos[0]) * axis[0] + (z - gate.pos[1]) * axis[1];
}

// Use the car's swept centre so crossings count even when neither frame lands on the stripe.
function gateCrossing(gate, previous, car) {
  const from = gateOffset(gate, previous.x, previous.z);
  const to = gateOffset(gate, car.x, car.z);
  const alignment = Math.sin(car.heading) * gate.forward[0] - Math.cos(car.heading) * gate.forward[1];
  if (from > 0 || to <= 0 || car.speed <= 0 || alignment < 0.35) return null;
  const t = -from / (to - from);
  const x = previous.x + (car.x - previous.x) * t;
  const y = previous.y + (car.y - previous.y) * t;
  const z = previous.z + (car.z - previous.z) * t;
  return Math.abs(gateOffset(gate, x, z, gate.right)) <= gate.halfWidth && Math.abs(y - gate.y) <= 2 ? t : null;
}

function savedBest(storage, key) {
  try {
    const ms = Number(readProgress(storage(), key));
    return Number.isSafeInteger(ms) && ms > 0 ? ms : null;
  } catch {
    return null;
  }
}

const BACK_ON = 30; // s a rider thrown off has to get on the same motorcycle again

export class CircuitTrial {
  constructor(plan, storage = () => globalThis.localStorage) {
    this.plan = plan;
    this.storage = storage;
    this.bestKey = plan.id ? 'cta.' + plan.id + '.v1' : CIRCUIT_BEST_KEY;
    this.replayKey = this.bestKey + '.replay';
    this.signature = replaySignature(plan.gates);
    this.bestMs = null;
    this.replay = null;
    this.refreshRecords();
    this.cancel();
  }

  get active() { return this.phase === 'approach' || this.phase === 'running'; }
  get gate() { return this.active ? this.plan.gates[this.next] : null; }

  refreshRecords() {
    const saved = savedBest(this.storage, this.bestKey);
    const replay = readCircuitReplay(this.storage, this.replayKey, this.signature, this.plan.gates.length);
    if (replay && (!this.replay || replay.splits.at(-1) < this.replay.splits.at(-1))) this.replay = replay;
    const best = Math.min(this.bestMs ?? Infinity, saved ?? Infinity, this.replay?.splits.at(-1) ?? Infinity);
    this.bestMs = Number.isFinite(best) ? best : null;
  }

  start(car, { restart = false } = {}) {
    if (this.active && !restart) return false;
    this.cancel();
    this.refreshRecords();
    this.chase = this.replay;
    this.phase = 'approach';
    this.sample(car);
    return true;
  }

  cancel() {
    const wasActive = this.active;
    this.phase = 'idle';
    this.next = 0;
    this.elapsed = 0;
    this.lastMs = null;
    this.previous = null;
    this.off = null; // {id, left}: thrown off that motorcycle, seconds to get back on
    this.trace = null;
    this.chase = null;
    this.split = null;
    this.newGhost = false;
    this.result = null;
    return wasActive;
  }

  sample(car) {
    this.previous = circuitVehicle(car) ? {
      id: car.id, x: car.x, y: car.y, z: car.z, heading: car.heading,
      pitch: car.pitch ?? 0, roll: car.roll ?? 0, steer: car.steer ?? 0,
    } : null;
  }

  ghost() {
    if (this.phase !== 'running' || !this.chase) return null;
    const pose = replayPose(this.chase, this.elapsed * 1000);
    return pose ? { ...pose, kind: this.chase.kind } : null;
  }

  /** Thrown off motorcycle `id` (bike-ride.js throwRider): the clock runs on, and the course goes on from the saddle. */
  thrown(id) {
    if (this.phase !== 'running' || this.off || this.previous?.id !== id) return false;
    this.off = { id, left: BACK_ON };
    this.trace = null; // no ghost of this run
    return true;
  }

  step(dt, car) {
    if (!this.active || !(dt > 0) || !Number.isFinite(dt)) return null;
    if (this.off) {
      this.off.left -= dt;
      this.elapsed += dt;
      // Allow a remount exactly at the deadline despite accumulated frame rounding.
      if (Math.abs(this.off.left) < 1e-9) this.off.left = 0;
      if (car?.id === this.off.id && this.off.left >= 0) { this.off = null; this.sample(car); }
      else if (car || this.off.left <= 0) { this.cancel(); return 'vehicle'; }
      return null;
    }
    const previous = this.previous;
    this.sample(car);
    if (!this.previous || previous?.id !== car.id) {
      if (this.phase === 'running') {
        this.cancel();
        return 'vehicle';
      }
      return null;
    }
    if (Math.hypot(car.x - previous.x, car.z - previous.z) > Math.max(2, dt * 80 + 0.5)) {
      if (this.phase === 'running') {
        this.cancel();
        return 'moved';
      }
      return null;
    }
    // Crossings are fractions of the original sweep. Only time after START counts.
    const starting = this.phase === 'approach';
    const start = starting ? gateCrossing(this.gate, previous, car) : 0;
    if (start === null) return null;
    if (starting) {
      this.phase = 'running';
      this.next = 1;
      const pose = interpolatePose(previous, this.previous, start);
      this.trace = appendReplayFrame({ version: 1, course: this.signature, kind: car.kind, splits: [0], frames: [] }, 0, pose);
    }
    let last = starting ? start : -1;
    while (this.next < this.plan.gates.length) {
      const crossing = gateCrossing(this.gate, previous, car);
      if (crossing === null || crossing <= last) break;
      last = crossing;
      const elapsed = this.elapsed + dt * (crossing - start);
      const atMs = Math.max(1, Math.round(elapsed * 1000));
      // A replay requires strictly increasing millisecond splits. Keep the real time and the old ghost.
      if (this.trace && atMs <= this.trace.splits.at(-1)) this.trace = null;
      this.trace?.splits.push(atMs);
      if (this.chase) this.split = { atMs, deltaMs: atMs - this.chase.splits[this.next] };
      this.next++;
      if (this.next === this.plan.gates.length) {
        this.elapsed = elapsed;
        return this.finish(atMs, interpolatePose(previous, this.previous, crossing));
      }
    }
    this.elapsed += dt * (1 - start);
    this.trace = appendReplayFrame(this.trace, Math.round(this.elapsed * 1000), this.previous);
    return starting ? 'go' : last >= 0 ? 'gate' : null;
  }

  finish(ms, pose) {
    this.phase = 'complete';
    this.lastMs = ms;
    const ghostMs = this.chase?.splits.at(-1) ?? null;
    const replay = appendReplayFrame(this.trace, ms, pose, true);
    this.trace = null;
    this.chase = null;
    this.refreshRecords();
    const previousBestMs = this.bestMs;
    const record = previousBestMs === null || ms < previousBestMs;
    let saved;
    if (record) {
      this.bestMs = ms;
      saved = this.save(this.bestKey, String(ms));
    }
    if (replay && (!this.replay || ms < this.replay.splits.at(-1))) {
      this.replay = replay;
      this.newGhost = true;
      this.save(this.replayKey, JSON.stringify(replay));
    }
    this.result = { medal: circuitMedal(this.plan.id, ms), record, tied: ms === previousBestMs,
      bestDeltaMs: previousBestMs === null ? null : ms - previousBestMs,
      ghostDeltaMs: ghostMs === null ? null : ms - ghostMs };
    if (saved === false) this.result.saved = false;
    return record ? 'record' : 'finish';
  }

  save(key, value) {
    try {
      const storage = this.storage();
      if (key !== this.replayKey) return !!storage && writeProgress(storage, key, value);
      // Ghosts stay local to this browser, independent of the synced best time.
      storage?.setItem(this.replayKey, value);
      return true;
    } catch { return false; } // Keep the session record.
  }

  status() {
    return {
      phase: this.phase, next: this.active ? this.next : null, gates: this.plan.gates.length,
      elapsedMs: Math.round(this.elapsed * 1000), lastMs: this.lastMs, bestMs: this.bestMs,
    };
  }
}

export { CircuitTrial as ParkLaneCircuit };
