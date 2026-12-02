// Three-ball pool uses metres on a 7-foot table. Each player gets the same break.
export const TABLE = Object.freeze({ width: 2, height: 1, radius: 0.025, pocket: 0.057 });
export const POCKETS = [
  [0, 0],
  [1, 0],
  [2, 0],
  [0, 1],
  [1, 1],
  [2, 1],
];
const drag = 0.46;
const TAU = 2 * Math.PI;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const ball = (id, x, y) => ({ id, x, y, vx: 0, vy: 0, sunk: false });

export class ThreeBall {
  constructor(players = 1) {
    this.players = players === 2 ? 2 : 1;
    this.player = 0;
    this.results = [];
    this.score = 0;
    this.rack();
  }
  rack() {
    const r = TABLE.radius;
    this.balls = [
      ball(0, 0.49, 0.5),
      ball(1, 1.39, 0.5),
      ball(2, 1.39 + Math.sqrt(3) * r + 0.0002, 0.5 - r - 0.0001),
      ball(3, 1.39 + Math.sqrt(3) * r + 0.0002, 0.5 + r + 0.0001),
    ];
    this.strokes = 0;
    this.phase = 'aim';
    this.angle = 0;
    this.power = 0.72;
    this.message = 'Break the rack. Clear all three balls in the fewest strokes.';
  }
  setPlayers(n) {
    if (this.phase === 'aim' && !this.strokes && !this.player) this.players = n === 2 ? 2 : 1;
  }
  aimAt(x, y) {
    const cue = this.balls[0];
    if (this.phase === 'aim' && Number.isFinite(x + y) && Math.hypot(x - cue.x, y - cue.y) > 0.002)
      this.angle = Math.atan2(y - cue.y, x - cue.x);
  }
  turn(radians) {
    if (this.phase === 'aim') this.angle = (this.angle + radians) % TAU;
  }
  strength(delta) {
    if (this.phase === 'aim') this.power = clamp(this.power + delta, 0.12, 1);
  }
  action() {
    if (this.phase === 'change') {
      this.player++;
      this.rack();
      return;
    }
    if (this.phase !== 'aim') return;
    const speed = 0.35 + 2.65 * this.power;
    const cue = this.balls[0];
    cue.vx = Math.cos(this.angle) * speed;
    cue.vy = Math.sin(this.angle) * speed;
    this.strokes++;
    this.scratch = false;
    this.potted = 0;
    this.phase = 'rolling';
    this.message = 'Balls in motion';
  }
  step(dt) {
    if (this.phase !== 'rolling' || !Number.isFinite(dt)) return;
    for (let left = Math.min(dt, 0.15); left > 1e-9 && this.phase === 'rolling'; ) {
      const h = Math.min(left, 1 / 240);
      left -= h;
      for (const b of this.balls) if (!b.sunk) this.roll(b, h);
      for (let i = 0; i < this.balls.length; i++)
        for (let j = i + 1; j < this.balls.length; j++) {
          const a = this.balls[i],
            b = this.balls[j];
          if (!a.sunk && !b.sunk) this.contact(a, b);
        }
      if (!this.balls.some((b) => !b.sunk && (b.vx || b.vy))) this.settle();
    }
  }
  roll(b, dt) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (POCKETS.some(([x, y]) => Math.hypot(x - b.x, y - b.y) < TABLE.pocket)) {
      b.sunk = true;
      b.vx = b.vy = 0;
      if (b.id) this.potted++;
      else this.scratch = true;
      return;
    }
    const r = TABLE.radius;
    if (b.x < r || b.x > TABLE.width - r) {
      const side = b.x < r ? 1 : -1;
      b.x = clamp(b.x, r, TABLE.width - r);
      if (b.vx * side < 0) b.vx *= -0.84;
    }
    if (b.y < r || b.y > TABLE.height - r) {
      const side = b.y < r ? 1 : -1;
      b.y = clamp(b.y, r, TABLE.height - r);
      if (b.vy * side < 0) b.vy *= -0.84;
    }
    const speed = Math.hypot(b.vx, b.vy);
    if (speed <= Math.max(0.013, drag * dt)) {
      b.vx = b.vy = 0;
      return;
    }
    const damp = (speed - drag * dt) / speed;
    b.vx *= damp;
    b.vy *= damp;
  }
  contact(a, b) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      d = Math.hypot(dx, dy);
    if (d >= 2 * TABLE.radius) return;
    const nx = d > 1e-9 ? dx / d : 1,
      ny = d > 1e-9 ? dy / d : 0;
    const push = (2 * TABLE.radius - d + 0.000001) / 2;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
    const impulse = ((a.vx - b.vx) * nx + (a.vy - b.vy) * ny) * 0.97;
    if (impulse <= 0) return;
    a.vx -= impulse * nx;
    a.vy -= impulse * ny;
    b.vx += impulse * nx;
    b.vy += impulse * ny;
  }
  settle() {
    if (this.scratch) this.strokes++;
    if (this.balls.slice(1).every((b) => b.sunk)) {
      this.results.push(this.strokes);
      if (this.results.length < this.players) {
        this.phase = 'change';
        this.message =
          'Player 1 finished in ' + this.strokes + ' strokes. Pass the controls to Player 2.';
      } else {
        this.phase = 'finished';
        this.done = true;
        this.score = Math.max(1, 1000 - 20 * (Math.min(...this.results) - 1));
        this.message =
          this.players === 1
            ? 'Rack cleared in ' + this.strokes + ' strokes.'
            : this.results[0] === this.results[1]
              ? 'Tied rack · ' + this.strokes + ' strokes each.'
              : 'Player ' +
                (this.results[0] < this.results[1] ? 1 : 2) +
                ' wins · ' +
                this.results.join(' to ') +
                ' strokes.';
      }
      return;
    }
    if (this.scratch) {
      // With just three object balls, this set of separated head-table spots always has a free one.
      const y = [0.5, 0.35, 0.65, 0.2, 0.8].find((y) =>
        this.balls
          .slice(1)
          .every((b) => b.sunk || Math.hypot(0.49 - b.x, y - b.y) > 2 * TABLE.radius + 0.002)
      );
      this.balls[0] = ball(0, 0.49, y);
    }
    this.phase = 'aim';
    this.message = this.scratch
      ? 'Scratch · one penalty stroke. Cue ball returned to the head of the table.'
      : this.potted
        ? 'Pocketed ' + this.potted + '. Line up the next shot.'
        : 'Table at rest. Line up the next shot.';
  }
}
