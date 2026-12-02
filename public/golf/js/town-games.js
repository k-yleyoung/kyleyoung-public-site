// Ten-pin scorekeeping and ball, river and switchboard simulation. Coordinates are independent of rendering.
import { AroundTheKey } from './town-hoops.js';
import { PlatformSet } from './town-platform.js';
import { ThreeBall } from './town-billiards.js';
export const GAME_NAMES = {
  bowling: 'Ten-pin bowling',
  river: 'River Relay',
  signal: 'Signal Box',
  pool: 'Three-ball pool',
  lift: 'Platform Set',
  hoops: 'Around the Key',
};
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export const PINS = Array.from({ length: 4 }, (_, row) =>
  Array.from({ length: row + 1 }, (_, col) => ({ x: (col - row / 2) * 0.47, y: 0.88 + row * 0.029 }))
).flat();

export class BowlingCard {
  constructor() {
    this.frames = [[]];
    this.remaining = 10;
    this.done = false;
  }
  roll(count) {
    if (this.done || !Number.isInteger(count) || count < 0 || count > this.remaining) return false;
    const f = this.frames.at(-1);
    f.push(count);
    this.remaining -= count;
    if (this.frames.length < 10) {
      if (count === 10 || f.length === 2) {
        this.frames.push([]);
        this.remaining = 10;
      }
    } else {
      this.done = f.length === 3 || (f.length === 2 && f[0] + f[1] < 10);
      if (!this.done && this.remaining === 0) this.remaining = 10;
    }
    return true;
  }
  totals() {
    const rolls = this.frames.flat();
    let index = 0,
      total = 0;
    return this.frames.map((f, i) => {
      const from = index;
      index += f.length;
      if (i === 9 && !this.done) return null;
      const length = i === 9 ? f.length : f[0] === 10 || (f.length === 2 && f[0] + f[1] === 10) ? 3 : 2;
      if (!f.length || rolls.length < from + length) return null;
      total += rolls.slice(from, from + length).reduce((a, b) => a + b, 0);
      return total;
    });
  }
  marks(f, index) {
    return f
      .map((n, i) => {
        const fresh =
          i === 0 ||
          (index === 9 && (i === 1 ? f[0] === 10 : f[1] === 10 || (f[0] + f[1] === 10 && f[0] !== 10)));
        return fresh && n === 10 ? 'X' : !fresh && f[i - 1] + n === 10 ? '/' : n || '–';
      })
      .join(' ');
  }
}
const ballX = (aim, power, t) => aim * (0.48 + 0.93 * t) - (power - 0.65) * 0.63 * t * t;
export class Bowling {
  constructor() {
    this.card = new BowlingCard();
    this.standing = PINS.map(() => true);
    this.aim = 0;
    this.clock = 0;
    this.power = 0.65;
    this.phase = 'aim';
    this.message = 'Line up your shot and release on the power meter.';
  }
  shift(dir) {
    if (this.phase === 'aim') this.aim = clamp(this.aim + dir * 0.09, -1, 1);
  }
  action() {
    if (this.phase !== 'aim') return;
    this.phase = 'rolling';
    this.travel = 0;
    this.hitCount = 0;
    this.hitAt = [];
    this.before = this.standing.slice();
    this.gutter = false;
    this.message = 'Ball on the lane';
  }
  get x() {
    return ballX(this.aim, this.power, this.travel ?? 0);
  }
  step(dt) {
    if (this.phase === 'aim') {
      this.clock += dt;
      this.power = 0.66 + 0.32 * Math.sin(this.clock * 3.4);
    } else if (this.phase === 'rolling') {
      this.travel += dt * (0.5 + this.power * 0.45);
      this.gutter ||= Math.abs(this.x) > 1.05;
      for (let i = 0; i < PINS.length; i++) {
        const p = PINS[i];
        if (!this.standing[i] || this.travel < p.y || this.gutter) continue;
        const direct = Math.abs(ballX(this.aim, this.power, p.y) - p.x) <= 0.26;
        // A struck pin carries outward to the next rank. Weak rolls transfer less energy.
        const link = this.hitAt.some(
          ({ x, y, energy }) => p.y > y && p.y - y < 0.035 && Math.abs(p.x - x) < 0.26 && energy > 0.28
        );
        if (direct || link) {
          const parent = this.hitAt.filter(
            (q) => Math.abs(q.x - p.x) < 0.26 && p.y > q.y && p.y - q.y < 0.035
          );
          const energy = direct ? this.power : Math.max(...parent.map((q) => q.energy)) - 0.16;
          this.standing[i] = false;
          this.hitCount++;
          this.hitAt.push({ ...p, energy });
        }
      }
      if (this.travel >= 1.15) {
        this.card.roll(this.hitCount);
        const score = this.card.totals().filter(Number.isFinite).at(-1) ?? 0;
        this.message = this.card.done
          ? 'Final score · ' + score
          : this.hitCount === 10
            ? 'Strike!'
            : this.hitCount && this.standing.every((p) => !p)
              ? 'Spare!'
              : this.gutter
                ? 'Gutter ball'
                : this.hitCount + ' pins down';
        if (this.card.done) {
          this.done = true;
          this.score = score;
          this.phase = 'finished';
        } else {
          this.phase = 'reset';
          this.wait = 0.6;
        }
      }
    } else if (this.phase === 'reset' && (this.wait -= dt) <= 0) {
      if (this.card.remaining === 10) this.standing.fill(true);
      this.phase = 'aim';
      this.travel = 0;
    }
  }
}

// A 45-second river mail route. Read the approaching gaps, steer between paired buoys and collect parcels.
export class RiverRelay {
  constructor(random = Math.random) {
    this.random = random;
    this.boat = 0;
    this.velocity = 0;
    this.gates = [];
    this.hull = 3;
    this.time = 0;
    this.next = 0.35;
    this.score = 0;
    this.deliveries = 0;
    this.phase = 'ready';
    this.message = 'Steer through the buoys. Collect the gold mailbags.';
  }
  action() {
    if (this.phase === 'ready') {
      this.phase = 'running';
      this.message = 'Mail run underway';
    }
  }
  step(dt, direction = 0) {
    if (this.phase !== 'running') return;
    this.time += dt;
    this.next -= dt;
    this.velocity += (direction * 1.55 - this.velocity) * Math.min(1, dt * 7);
    this.boat = clamp(this.boat + this.velocity * dt, -0.94, 0.94);
    if (this.next <= 0) {
      const last = this.gates.at(-1)?.center ?? 0;
      this.gates.push({
        center: clamp(last + (this.random() - 0.5) * 1.4, -0.68, 0.68),
        y: -0.1,
        passed: false,
      });
      this.next = 1.6 - Math.min(this.time / 120, 0.36);
    }
    for (const gate of this.gates) {
      gate.y += dt * (0.31 + this.time * 0.002);
      if (gate.passed || gate.y < 0.81) continue;
      gate.passed = true;
      const offset = Math.abs(gate.center - this.boat);
      if (offset < 0.12) {
        this.score += 100;
        this.deliveries++;
        this.message = 'Mailbag aboard · +100';
      } else if (offset < 0.34) {
        this.score += 35;
        this.message = 'Clean passage · +35';
      } else {
        this.hull--;
        this.message = 'Missed channel · hull damaged';
      }
    }
    this.gates = this.gates.filter((g) => g.y < 1.15);
    if (this.hull <= 0 || this.time >= 45) {
      this.done = true;
      this.phase = 'finished';
      this.message = this.hull > 0 ? 'Route complete' : 'Boat returned to the dock';
    }
  }
}

// Each tile has N/E/S/W ports (bits 0..3). Original, solvable rail diagrams.
const TRACKS = [
  [0, 1, 5, 6, 10, 11],
  [4, 0, 1, 5, 9, 10, 6, 7, 11],
  [8, 4, 5, 1, 2, 6, 10, 11, 7],
];
const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
const direction = (a, b) => (b === a - 4 ? 0 : b === a + 1 ? 1 : b === a + 4 ? 2 : 3);
export const turnTile = (mask) => ((mask << 1) | (mask >> 3)) & 15;
export class SignalBox {
  constructor(random = Math.random) {
    this.random = random;
    this.level = 0;
    this.moves = 0;
    this.time = 0;
    this.score = 0;
    this.nextBoard();
  }
  nextBoard() {
    const path = TRACKS[this.level];
    this.start = path[0];
    this.end = path.at(-1);
    this.cursor = this.start;
    this.tiles = Array.from({ length: 12 }, () => (this.random() < 0.5 ? 3 : 5));
    path.forEach((p, i) => {
      this.tiles[p] =
        (1 << (i ? direction(p, path[i - 1]) : 3)) |
        (1 << (i + 1 < path.length ? direction(p, path[i + 1]) : 1));
    });
    for (let i = 0; i < 12; i++)
      for (let n = Math.floor(this.random() * 4); n > 0; n--) this.tiles[i] = turnTile(this.tiles[i]);
    if (this.trace().complete) this.tiles[this.start] = turnTile(this.tiles[this.start]);
    this.phase = 'switching';
    this.message = 'Link the incoming rail on the left to the outbound rail on the right.';
  }
  trace() {
    const lit = new Set();
    let at = this.start,
      incoming = 3;
    while (!lit.has(at) && this.tiles[at] & (1 << incoming)) {
      lit.add(at);
      const out = DIRS.findIndex((_, i) => i !== incoming && this.tiles[at] & (1 << i));
      if (at === this.end && out === 1) return { lit, complete: true };
      if (out < 0) break;
      const x = (at % 4) + DIRS[out][0],
        y = Math.floor(at / 4) + DIRS[out][1];
      if (x < 0 || x > 3 || y < 0 || y > 2) break;
      at = y * 4 + x;
      incoming = (out + 2) % 4;
    }
    return { lit, complete: false };
  }
  move(dx, dy) {
    this.cursor =
      clamp(Math.floor(this.cursor / 4) + dy, 0, 2) * 4 + clamp((this.cursor % 4) + dx, 0, 3);
  }
  action(cell = this.cursor) {
    if (this.done || !Number.isInteger(cell) || cell < 0 || cell >= 12) return;
    if (this.phase === 'cleared') {
      this.level++;
      this.nextBoard();
      return;
    }
    this.cursor = cell;
    this.tiles[cell] = turnTile(this.tiles[cell]);
    this.moves++;
    if (this.trace().complete) {
      this.score += Math.max(80, 500 - this.moves * 4 - Math.floor(this.time));
      this.moves = 0;
      this.time = 0;
      if (this.level === TRACKS.length - 1) {
        this.done = true;
        this.phase = 'finished';
        this.message = 'All three dispatches delivered';
      } else {
        this.phase = 'cleared';
        this.message = 'Train dispatched! Continue to the next yard.';
      }
    }
  }
  step(dt) {
    if (this.phase === 'switching') this.time += dt;
  }
}
export function makeTownGame(key) {
  if (key === 'bowling') return new Bowling();
  if (key === 'river') return new RiverRelay();
  if (key === 'signal') return new SignalBox();
  if (key === 'pool') return new ThreeBall();
  if (key === 'lift') return new PlatformSet();
  if (key === 'hoops') return new AroundTheKey();
  throw new RangeError('Unknown town game');
}
