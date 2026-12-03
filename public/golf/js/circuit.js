export const CIRCUIT_BEST_KEY = 'cta.park-lane-circuit.v1';

export function formatCircuitTime(ms) {
  const centiseconds = Math.floor(ms / 10);
  const minutes = Math.floor(centiseconds / 6000);
  const seconds = (centiseconds % 6000 / 100).toFixed(2).padStart(5, '0');
  return minutes + ':' + seconds;
}

export function circuitVehicle(v) {
  return v && v.id != null && v.kind !== 'cart' && v.kind !== 'heli' && !v.wrecked && v.health > 0;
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

function savedBest(storage) {
  try {
    const ms = Number(storage()?.getItem(CIRCUIT_BEST_KEY));
    return Number.isSafeInteger(ms) && ms > 0 ? ms : null;
  } catch {
    return null;
  }
}

export class ParkLaneCircuit {
  constructor(plan, storage = () => globalThis.localStorage) {
    this.plan = plan;
    this.storage = storage;
    this.bestMs = savedBest(storage);
    this.cancel();
  }

  get active() { return this.phase === 'approach' || this.phase === 'running'; }
  get gate() { return this.active ? this.plan.gates[this.next] : null; }

  start(car) {
    if (this.active) return false;
    this.cancel();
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
    return wasActive;
  }

  sample(car) {
    this.previous = circuitVehicle(car) ? { id: car.id, x: car.x, y: car.y, z: car.z } : null;
  }

  step(dt, car) {
    if (!this.active) return null;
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
    const crossing = gateCrossing(this.gate, previous, car);
    if (this.phase === 'approach') {
      if (crossing === null) return null;
      this.phase = 'running';
      this.elapsed = dt * (1 - crossing);
      this.next = 1;
      return 'go';
    }
    if (crossing === null) {
      this.elapsed += dt;
      return null;
    }
    this.next++;
    if (this.next < this.plan.gates.length) {
      this.elapsed += dt;
      return 'gate';
    }
    this.elapsed += dt * crossing;
    this.phase = 'complete';
    this.lastMs = Math.max(1, Math.round(this.elapsed * 1000));
    const saved = savedBest(this.storage);
    if (saved !== null) this.bestMs = Math.min(this.bestMs ?? Infinity, saved);
    if (this.bestMs !== null && this.bestMs <= this.lastMs) return 'finish';
    this.bestMs = this.lastMs;
    try { this.storage()?.setItem(CIRCUIT_BEST_KEY, String(this.bestMs)); }
    catch { /* Keep the current session's best when storage is unavailable. */ }
    return 'record';
  }

  status() {
    return {
      phase: this.phase, next: this.active ? this.next : null, gates: this.plan.gates.length,
      elapsedMs: Math.round(this.elapsed * 1000), lastMs: this.lastMs, bestMs: this.bestMs,
    };
  }
}
