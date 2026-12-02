// Five marks around the key, two shots per mark. Coordinates are in metres from the rim.
export const SHOT_SPOTS = [
  { name: 'Left baseline', x: -4.3, z: 1.8 },
  { name: 'Left elbow', x: -2.7, z: 4.1 },
  { name: 'Free-throw line', x: 0, z: 4.6 },
  { name: 'Right elbow', x: 2.7, z: 4.1 },
  { name: 'Right baseline', x: 4.3, z: 1.8 },
];
const GRAVITY = 9.81,
  RELEASE_HEIGHT = 1.85,
  RIM_HEIGHT = 3.05;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

export class AroundTheKey {
  constructor() {
    this.score = 0;
    this.shots = [];
    this.done = false;
    this.lineUp();
  }
  get spot() {
    return SHOT_SPOTS[Math.min(4, Math.floor(this.shots.length / 2))];
  }
  get targetPower() {
    return 0.54 + this.spot.z * 0.035;
  }
  lineUp() {
    this.phase = 'aim';
    this.aim = this.shots.length % 2 ? 0.57 : -0.57;
    this.clock = 0;
    this.power = 0.27;
    this.ball = { x: this.spot.x, y: RELEASE_HEIGHT, z: this.spot.z };
    this.message =
      (this.last ? this.last + ' ' : '') +
      this.spot.name +
      ' · aim at the rim and shoot in the gold band.';
  }
  aimAt(offset) {
    if (this.phase === 'aim' && Number.isFinite(offset)) this.aim = clamp(offset, -1.5, 1.5);
  }
  action() {
    if (this.phase !== 'aim') return;
    const { x, z } = this.spot;
    const t = 0.91 + Math.hypot(x, z) * 0.036;
    const force = 1 + (this.power - this.targetPower) * 1.23;
    this.vx = ((this.aim - x) / t) * force;
    this.vz = (-z / t) * force;
    this.vy = (RIM_HEIGHT - RELEASE_HEIGHT + 0.5 * GRAVITY * t * t) / t;
    this.rimTime = t;
    this.landTime =
      (this.vy + Math.sqrt(this.vy * this.vy + 2 * GRAVITY * (RELEASE_HEIGHT - 0.12))) / GRAVITY;
    this.elapsed = 0;
    this.phase = 'flight';
    this.result = null;
    this.message = 'Shot away.';
  }
  step(dt, direction = 0) {
    if (this.done || !Number.isFinite(dt) || dt <= 0) return;
    if (this.phase === 'aim') {
      this.aimAt(this.aim + clamp(direction, -1, 1) * dt * 1.2);
      this.clock = (this.clock + dt * 0.72) % 2;
      this.power = 0.27 + 0.7 * (1 - Math.abs(this.clock - 1));
      return;
    }
    this.elapsed += dt;
    const t = Math.min(this.elapsed, this.landTime);
    const { x, z } = this.spot;
    this.ball = {
      x: x + this.vx * t,
      y: RELEASE_HEIGHT + this.vy * t - 0.5 * GRAVITY * t * t,
      z: z + this.vz * t,
    };
    if (!this.result && this.elapsed >= this.rimTime) {
      const missX = x + this.vx * this.rimTime,
        missZ = z + this.vz * this.rimTime;
      const made = Math.hypot(missX, missZ) <= 0.245;
      this.result = made
        ? 'Basket!'
        : Math.hypot(missX, missZ) < 0.49
          ? 'Off the rim.'
          : Math.abs(missZ) > Math.abs(missX)
            ? missZ > 0
              ? 'Short.'
              : 'Long.'
            : missX < 0
              ? 'Wide left.'
              : 'Wide right.';
      this.made = made;
      this.message = this.result;
    }
    if (this.elapsed < this.landTime) return;
    const bounce = Math.min(0.45, this.elapsed - this.landTime);
    this.ball.y = 0.12 + Math.max(0, 2.2 * bounce - 0.5 * GRAVITY * bounce * bounce);
    this.ball.x += this.vx * bounce * 0.28;
    this.ball.z += this.vz * bounce * 0.28;
    if (this.elapsed < this.landTime + 0.48) return;
    this.shots.push(this.made);
    if (this.made) this.score++;
    this.last = this.result;
    if (this.shots.length === 10) {
      this.phase = 'done';
      this.done = true;
      this.message = 'Round complete · ' + this.score + ' of 10 baskets.';
    } else this.lineUp();
  }
}
