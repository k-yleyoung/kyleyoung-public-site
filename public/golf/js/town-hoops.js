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
// Regulation hardware: an 18 in ring of 5/8 in rod, its inside edge 6 in off a 72 x 42 in glass board whose
// lower edge is 2.90 m up, and a size 7 ball. The ball is simulated against the ring, the glass and the floor.
export const RIM_RADIUS = 0.2286,
  BALL_RADIUS = 0.12;
const ROD = 0.008,
  BOARD = { z: -(RIM_RADIUS + 0.1524), half: 0.915, bottom: 2.9, top: 3.97 };
// Share of the speed into a surface that comes back out of it: rim, glass and hardwood.
const RIM_BOUNCE = 0.55,
  BOARD_BOUNCE = 0.65,
  FLOOR_BOUNCE = 0.84;
// Power off the gold band changes the release speed (both the arc and the length); the band is about the depth
// that still drops, cleanly or off the back rim. The release aims 7 cm past the middle of the ring, as shooters
// are taught to.
const POWER_FORCE = 0.28,
  PAST_CENTRE = 0.07;
// A fixed physics step, so a shot flies the same at every frame rate.
const STEP = 1 / 480,
  SETTLE = 0.48,
  LONGEST = 6;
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
    // The release that drops the ball's centre through the ring at rimTime, a little past the middle: the
    // front of the rim gives nothing back, the back rim and the glass often do.
    const dist = Math.hypot(x, z),
      t = 0.91 + dist * 0.036;
    const force = 1 + (this.power - this.targetPower) * POWER_FORCE;
    this.vx = ((this.aim - x - (x / dist) * PAST_CENTRE) / t) * force;
    this.vz = ((-z - (z / dist) * PAST_CENTRE) / t) * force;
    this.vy = ((RIM_HEIGHT - RELEASE_HEIGHT + 0.5 * GRAVITY * t * t) / t) * force;
    this.rimTime = t;
    this.ball = { x, y: RELEASE_HEIGHT, z };
    this.velocity = { x: this.vx, y: this.vy, z: this.vz };
    this.landTime = Infinity; // set when the ball first meets the floor
    this.elapsed = 0;
    this.simulated = 0;
    this.touched = { rim: false, board: false };
    this.crossed = null;
    this.phase = 'flight';
    this.result = null;
    this.made = false;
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
    while (this.phase === 'flight' && this.simulated + STEP <= this.elapsed + 1e-9) {
      this.simulated += STEP;
      this.tick(STEP);
    }
  }
  /** One physics step of the ball in flight (metres, seconds; the rim's centre is the origin on the floor plan). */
  tick(h) {
    const p = this.ball,
      v = this.velocity,
      above = p.y >= RIM_HEIGHT;
    v.y -= GRAVITY * h;
    p.x += v.x * h;
    p.y += v.y * h;
    p.z += v.z * h;
    // The ring: the nearest point of the rod pushes the ball back out along the line between them.
    const flat = Math.hypot(p.x, p.z);
    if (flat > 1e-6) {
      const k = 1 - RIM_RADIUS / flat,
        nx = p.x * k,
        ny = p.y - RIM_HEIGHT,
        nz = p.z * k;
      const d = Math.hypot(nx, ny, nz),
        reach = BALL_RADIUS + ROD;
      if (d < reach && d > 1e-9) {
        const ux = nx / d,
          uy = ny / d,
          uz = nz / d,
          into = v.x * ux + v.y * uy + v.z * uz;
        if (into < 0) {
          v.x -= (1 + RIM_BOUNCE) * into * ux;
          v.y -= (1 + RIM_BOUNCE) * into * uy;
          v.z -= (1 + RIM_BOUNCE) * into * uz;
        }
        p.x += ux * (reach - d);
        p.y += uy * (reach - d);
        p.z += uz * (reach - d);
        this.touched.rim = true;
      }
    }
    // The glass: a flat pane behind the ring.
    const face = BOARD.z + BALL_RADIUS;
    if (p.z < face && p.z > BOARD.z - 0.05 && Math.abs(p.x) < BOARD.half && p.y > BOARD.bottom && p.y < BOARD.top) {
      if (v.z < 0) v.z *= -BOARD_BOUNCE;
      p.z = face;
      this.touched.board = true;
    }
    if (p.y < BALL_RADIUS) {
      p.y = BALL_RADIUS;
      if (v.y < 0) v.y *= -FLOOR_BOUNCE;
      v.x *= 0.8;
      v.z *= 0.8;
      if (this.landTime === Infinity) this.landTime = this.simulated;
    }
    if (!this.result) {
      if (above && p.y < RIM_HEIGHT && v.y < 0) {
        // The centre drops through the plane of the ring: inside it, the ball is through the net.
        if (Math.hypot(p.x, p.z) < RIM_RADIUS) {
          this.made = true;
          this.result = this.message = 'Basket!';
          v.x *= 0.25; // the net takes the ball's way
          v.z *= 0.25;
        } else this.crossed ??= { x: p.x, z: p.z };
      }
      if (!this.result && ((p.y < RIM_HEIGHT - 0.45 && v.y < 0) || this.landTime < Infinity || this.simulated > LONGEST))
        this.result = this.message = this.miss();
    }
    if (this.simulated < Math.min(this.landTime + SETTLE, LONGEST)) return;
    this.result ??= this.message = this.miss();
    this.shots.push(this.made);
    if (this.made) this.score++;
    this.last = this.result;
    if (this.shots.length === 10) {
      this.phase = 'done';
      this.done = true;
      this.message = 'Round complete · ' + this.score + ' of 10 baskets.';
    } else this.lineUp();
  }
  miss() {
    if (this.touched.rim) return 'Off the rim.';
    if (this.touched.board) return 'Off the glass.';
    const c = this.crossed;
    if (!c) return 'Short.';
    return Math.abs(c.z) > Math.abs(c.x) ? (c.z > 0 ? 'Short.' : 'Long.') : c.x < 0 ? 'Wide left.' : 'Wide right.';
  }
}
