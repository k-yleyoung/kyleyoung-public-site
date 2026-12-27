// How the town's fires, smoke and explosions behave, as recipes for the one particle system (effect-particles.js).
// A recipe writes its particles once: later moments (debris trailing smoke, a column that builds) are born ahead of
// time with later birthdays, so an explosion costs the CPU one frame and nothing after it.
import { FX, NO_FLOOR, PATH } from './effect-particles.js';

const TAU = Math.PI * 2;
/** Share of the full recipe drawn per tier; fewer puffs are drawn a little larger. */
const SHARE = { low: 0.45, medium: 0.75, high: 1 };
const share = P => SHARE[P.tier] ?? 1;

/**
 * A hand grenade: a flash of a few hundredths of a second, dirt thrown up in spikes, a skirt of dust racing out along
 * the ground, a short dirty orange heart that is soot within half a second, and brown-grey smoke that hangs and drifts.
 * `dust` and `chip` are the ground's own colours (linear). `column`: false when the fire system keeps the smoke going.
 */
export function groundBlast(P, rnd, x, y, z, floorY, time, { dust, chip, indoor = false, column = true } = {}) {
  const q = share(P), big = q < 0.6 ? 1.3 : q < 1 ? 1.1 : 1, n = count => Math.max(1, Math.round(count * q));
  const [dr, dg, db] = dust, [cr, cg, cb] = chip;
  P.emit(FX.STAR, x, y + 0.35, z, 0, 0, 0, time, 0.075, 2.4, 4.4, 0, 0, 1, 1, 1, 1, rnd());
  // The heart: a ball of burning gas that has mixed itself out within half a second and leaves its soot behind.
  for (let i = 0, m = n(15); i < m; i++) {
    const a = i / m * TAU + rnd() * 0.6, up = rnd(), out = (5 + rnd() * 6) * Math.sqrt(1 - up * up * 0.8), g = 0.030 + rnd() * 0.035;
    P.emit(FX.PUFF, x + Math.cos(a) * 0.25, y + 0.25 + up * 0.3, z + Math.sin(a) * 0.25, Math.cos(a) * out, 2 + up * 9, Math.sin(a) * out,
      time, 1.5 + rnd() * 1.3, 0.32, (1.25 + rnd() * 0.75) * big, -1.4, 5.5, g * 1.1, g, g * 0.9, 0.92, rnd(), floorY, 0.85, 1.25 + rnd() * 0.3, 4.2 + rnd() * 2.6, 0.5);
  }
  // Spikes of earth: each a string of clods and dust with the fastest in front.
  if (!indoor) for (let i = 0, m = n(9); i < m; i++) {
    const a = rnd() * TAU, lean = 0.25 + rnd() * 0.75, s = 9 + rnd() * 9, vx = Math.cos(a) * lean, vz = Math.sin(a) * lean;
    for (let k = 1; k <= 4; k++) {
      const v = s * (0.25 + 0.25 * k), dark = 0.55 + 0.3 * rnd();
      P.emit(FX.PUFF, x + vx * 0.3, floorY + 0.15, z + vz * 0.3, vx * v, v, vz * v, time, 0.9 + rnd() * 0.7, 0.10 + 0.03 * k, (0.42 + 0.22 * rnd()) * big, 7.5, 1.9,
        dr * dark, dg * dark, db * dark, 0.85, rnd(), floorY, 0.8, 0, 1, 0.3);
    }
  }
  // The skirt: dust knocked loose by the shock, quick at first, then rolling and hanging.
  for (let i = 0, m = n(28); i < m; i++) {
    const a = i / m * TAU + rnd() * 0.25, s = 10 + rnd() * 9, v = 0.8 + 0.2 * rnd();
    P.emit(FX.PUFF, x + Math.cos(a) * 0.5, floorY + 0.18, z + Math.sin(a) * 0.5, Math.cos(a) * s, 0.3 + rnd() * 1.1, Math.sin(a) * s, time, 2.2 + rnd() * 2.4,
      0.30, (1.35 + rnd() * 0.8) * big, -0.05, 3.4, dr * v, dg * v, db * v, 0.5, rnd(), floorY, 1, 0, 1, 0.55);
  }
  // What stays in the air.
  for (let i = 0, m = n(column ? 11 : 5); i < m; i++) {
    const g = 0.10 + rnd() * 0.08;
    P.emit(FX.PUFF, x + (rnd() - 0.5) * 1.4, y + 0.6 + rnd() * 1.2, z + (rnd() - 0.5) * 1.4, (rnd() - 0.5) * 1.8, 1.2 + rnd() * 2.2, (rnd() - 0.5) * 1.8,
      time + 0.05 + rnd() * 0.35, column ? 5 + rnd() * 4 : 3 + rnd() * 2, 0.9, (3.0 + rnd() * 1.6) * big, -0.5, 0.9, (g + dr) * 0.5, (g + dg) * 0.5, (g + db) * 0.5, 0.42, rnd(), floorY, 1, 0, 1, 0.9);
  }
  for (let i = 0, m = n(52); i < m; i++) {
    const a = rnd() * TAU, u = 0.2 + rnd() * 0.8, s = 5 + rnd() * 13;
    P.emit(FX.CHIP, x, y + 0.2, z, Math.cos(a) * s * (1 - u * 0.6), s * u, Math.sin(a) * s * (1 - u * 0.6), time, 1 + rnd() * 1.4,
      0.012 + rnd() * rnd() * 0.05, 0.012, 9.8, 0.25, cr, cg, cb, 1, rnd(), floorY + 0.004, 1 + rnd());
  }
  for (let i = 0, m = n(44); i < m; i++) {
    const a = rnd() * TAU, s = 12 + rnd() * 26, slow = rnd() < 0.3;
    P.emit(FX.SPARK, x, y + 0.3, z, Math.cos(a) * s, (slow ? 4 : 1) + rnd() * 9, Math.sin(a) * s, time, slow ? 0.45 + rnd() * 0.5 : 0.12 + rnd() * 0.2, 0.013, 0.005, 9.8, slow ? 2.4 : 0.6,
      1, 1, 1, 1, rnd(), floorY + 0.01, slow ? 0.03 : 0.045);
  }
}

/**
 * Petrol going up: the vapour flashes, a ball of fire rolls over itself and climbs on its own heat, skins over with
 * soot from the outside, and leaves a black column. Burning scraps fly out on arcs, each trailing its own smoke.
 */
export function fuelBlast(P, rnd, x, y, z, floorY, time, { size = 1, dust = null } = {}) {
  const q = share(P), big = (q < 0.6 ? 1.3 : q < 1 ? 1.1 : 1) * size, n = count => Math.max(1, Math.round(count * q));
  P.emit(FX.STAR, x, y + 0.8, z, 0, 0, 0, time, 0.11, 4.5 * size, 8 * size, 0, 0, 1, 1, 1, 1, rnd());
  for (let i = 0, m = n(30); i < m; i++) {
    const a = i * 2.399 + rnd() * 0.5, up = rnd(), out = (4 + rnd() * 8) * Math.sqrt(1 - up * up * 0.85), g = 0.012 + rnd() * 0.016;
    P.emit(FX.PUFF, x + Math.cos(a) * rnd() * 1.1, y + 0.4 + rnd() * 0.9, z + Math.sin(a) * rnd() * 1.1, Math.cos(a) * out, 2.5 + up * 8.5, Math.sin(a) * out,
      time + rnd() * 0.06, 2.4 + rnd() * 1.9, 0.75 * size, (2.3 + rnd() * 1.3) * big, -3.4, 2.5, g * 1.1, g, g * 0.95, 0.97, rnd(), floorY, 0.9, 1.35 + rnd() * 0.35, 1.0 + rnd() * 1.1, 0.5);
  }
  // The crown that rolls up out of it.
  for (let i = 0, m = n(13); i < m; i++) {
    const a = rnd() * TAU, r = rnd() * 0.9, g = 0.012 + rnd() * 0.014;
    P.emit(FX.PUFF, x + Math.cos(a) * r, y + 1.2, z + Math.sin(a) * r, Math.cos(a) * r * 2.6, 9 + rnd() * 6, Math.sin(a) * r * 2.6, time + 0.03 + rnd() * 0.12, 3.6 + rnd() * 2.2,
      0.9 * size, (3.2 + rnd() * 1.5) * big, -2.6, 1.45, g, g, g, 0.97, rnd(), NO_FLOOR, 0.85, 1.4 + rnd() * 0.25, 0.75 + rnd() * 0.5, 0.7);
  }
  // Fire along the ground where the fuel ran.
  for (let i = 0, m = n(20); i < m; i++) {
    const a = rnd() * TAU, r = 0.6 + rnd() * 2.6;
    P.emit(FX.TONGUE, x + Math.cos(a) * r, floorY + 0.5, z + Math.sin(a) * r, Math.cos(a) * 1.4, 1.6 + rnd() * 1.6, Math.sin(a) * 1.4, time + 0.05 + rnd() * 0.7, 0.7 + rnd() * 0.6,
      0.6 * size, (1.1 + rnd() * 0.7) * size, -1.5, 0.8, 1, 1, 1, 0.95, rnd(), floorY, 1, 1.2, 0, 0.3);
  }
  // Black smoke that climbs for a quarter of a minute.
  for (let i = 0, m = n(18); i < m; i++) {
    const g = 0.014 + rnd() * 0.02;
    P.emit(FX.PUFF, x + (rnd() - 0.5) * 2.2, y + 1.5 + rnd() * 1.5, z + (rnd() - 0.5) * 2.2, (rnd() - 0.5) * 0.8, 3.2 + rnd() * 1.6, (rnd() - 0.5) * 0.8, time + 0.25 + i / m * 3.2, 9 + rnd() * 6,
      1.7 * size, (7 + rnd() * 4) * big, 0, 0, g, g, g, 0.72, rnd(), NO_FLOOR, 1, 0.5 * (1 - i / m), 1.6, 1, PATH.COLUMN);
  }
  if (dust) for (let i = 0, m = n(22); i < m; i++) {
    const a = i / m * TAU + rnd() * 0.25, s = 12 + rnd() * 9;
    P.emit(FX.PUFF, x + Math.cos(a), floorY + 0.25, z + Math.sin(a), Math.cos(a) * s, 0.4 + rnd(), Math.sin(a) * s, time, 2.4 + rnd() * 2.2, 0.45, (1.9 + rnd()) * big, -0.05, 2.7,
      dust[0], dust[1], dust[2], 0.42, rnd(), floorY, 1, 0, 1, 0.55);
  }
  // Scraps on fire. Their smoke is laid along the arc they will fly.
  for (let i = 0, m = n(8); i < m; i++) {
    const a = rnd() * TAU, s = 6 + rnd() * 7, vx = Math.cos(a) * s, vy = 7 + rnd() * 8, vz = Math.sin(a) * s;
    P.emit(FX.EMBER, x, y + 0.8, z, vx, vy, vz, time, 1.9, 0.09, 0.05, 9.8, 0, 1, 1, 1, 1, 0.7 + rnd() * 0.3, floorY + 0.05, 0.05);
    for (let k = 0; k < 9; k++) {
      const t = 0.06 + k * 0.13, py = y + 0.8 + vy * t - 4.9 * t * t, g = 0.03 + rnd() * 0.03;
      if (py < floorY) break;
      P.emit(FX.PUFF, x + vx * t, py, z + vz * t, vx * 0.08, 0.3, vz * 0.08, time + t, 1.0 + rnd() * 0.9, 0.13 * size, (0.5 + 0.3 * rnd()) * big, -0.5, 1.2,
        g, g, g, 0.62, rnd(), floorY, 1, 1.15 - k * 0.07, 5, 0.7);
    }
  }
  for (let i = 0, m = n(70); i < m; i++) {
    const a = rnd() * TAU, s = 2 + rnd() * 9;
    P.emit(FX.EMBER, x, y + 1, z, Math.cos(a) * s, 3 + rnd() * 12, Math.sin(a) * s, time + rnd() * 0.1, 1.2 + rnd() * 2.4, 0.03 + rnd() * 0.03, 0.012, 3.4, 0.9, 1, 1, 1, 1, rnd(), floorY + 0.03, 0.035, 0, 1, 0.8);
  }
  for (let i = 0, m = n(46); i < m; i++) {
    const a = rnd() * TAU, s = 12 + rnd() * 20;
    P.emit(FX.SPARK, x, y + 0.6, z, Math.cos(a) * s, 2 + rnd() * 14, Math.sin(a) * s, time, 0.25 + rnd() * 0.6, 0.02, 0.008, 9.8, 0.9, 1, 1, 1, 1, rnd(), floorY + 0.01, 0.04);
  }
  for (let i = 0, m = n(40); i < m; i++) {
    const a = rnd() * TAU, u = 0.3 + rnd() * 0.7, s = 6 + rnd() * 12, g = 0.02 + rnd() * 0.05;
    P.emit(FX.CHIP, x, y + 0.6, z, Math.cos(a) * s * (1 - u * 0.6), s * u, Math.sin(a) * s * (1 - u * 0.6), time, 1.4 + rnd() * 1.4,
      0.02 + rnd() * rnd() * 0.09, 0.02, 9.8, 0.2, g, g, g, 1, rnd(), floorY + 0.01, 1 + rnd() * 1.6);
  }
}

/**
 * Metal dragged over a road or a wall: a fan of white-hot flecks thrown along (vx, vy, vz) m/s. The fast ones are gone
 * in a tenth of a second; a few fall, hop and die orange on the ground.
 */
export function strikeSparks(P, rnd, x, y, z, vx, vy, vz, spread, count, time, floorY) {
  const fall = Math.min(1.4, Math.sqrt(Math.max(0, y - floorY) / 4.9)); // from a pole top they rain all the way down
  for (let i = 0; i < count; i++) {
    const s = 0.35 + rnd() * 0.95, slow = rnd() < 0.3;
    P.emit(FX.SPARK, x, y, z, vx * s + (rnd() - 0.5) * spread, vy * s + rnd() * spread * 0.45, vz * s + (rnd() - 0.5) * spread, time - rnd() * 0.016,
      slow ? 0.4 + fall + rnd() * 0.65 : 0.10 + rnd() * 0.24, slow ? 0.009 : 0.007, 0.003, 9.8, slow ? 1.6 : 0.5, 1, 1, 1, 1, rnd(), floorY + 0.008, 0.028 + rnd() * 0.02);
  }
}

/**
 * Dust knocked out of a wall, a ceiling or the ground: pushed out at first, soon held up by nothing but the air, then
 * drifting off as it thins. `size` in metres, `amount` about 1 for a wall section, `color` linear.
 */
export function knockedDust(P, rnd, x, y, z, floorY, time, size, amount, color, life = 1) {
  const q = share(P), big = q < 0.6 ? 1.3 : q < 1 ? 1.1 : 1;
  const m = Math.max(2, Math.round(Math.max(3, Math.min(26, 6 * amount * size)) * q)), root = Math.sqrt(size), hangs = Math.min(1, size / 0.8);
  for (let i = 0; i < m; i++) {
    const a = rnd() * TAU, s = (0.4 + rnd() * 1.4) * size, v = 0.86 + rnd() * 0.2;
    P.emit(FX.PUFF, x + Math.cos(a) * s * 0.5, Math.max(floorY + 0.1, y + (rnd() - 0.35) * size), z + Math.sin(a) * s * 0.5,
      Math.cos(a) * s * 1.5, 0.3 + rnd() * 1.0 * root, Math.sin(a) * s * 1.5, time - rnd() * 0.02, (1.4 + rnd() * 1.6 + hangs * (2 + rnd() * 3.5)) * life,
      (0.16 + rnd() * 0.22) * root, (0.75 + rnd() * 0.75) * (0.35 + 0.65 * hangs) * Math.min(2.1, 0.6 + size * 0.7) * big, 0.05, 1.7,
      color[0] * v, color[1] * v, color[2] * v, 0.34 + 0.2 * Math.min(1, amount), rnd(), floorY, 1, 0, 1, 0.55);
  }
}

/**
 * A hurt engine: white steam from the radiator first, then blue-grey and at last black oil smoke, torn back by the
 * wind of driving. `hurt` 0-1; `vx`, `vz`: the car's own speed. A wreck smoulders in a thin column.
 */
export function engineSmoke(P, rnd, x, y, z, vx, vz, time, hurt, wreck = false) {
  const px = x + (rnd() - 0.5) * 0.45, pz = z + (rnd() - 0.5) * 0.45, born = time - rnd() * 0.03;
  if (wreck) {
    const g = 0.035 + rnd() * 0.05;
    P.emit(FX.PUFF, px, y, pz, (rnd() - 0.5) * 0.25, 0.9 + rnd() * 0.5, (rnd() - 0.5) * 0.25, born, 7 + rnd() * 4, 0.22, 1.7 + rnd() * 0.9, 0, 0, g, g, g, 0.42, rnd(), NO_FLOOR, 1, 0, 1, 1, PATH.COLUMN);
    return;
  }
  const steam = rnd() > hurt * 1.5, g = steam ? 0.62 + rnd() * 0.16 : 0.22 - 0.19 * hurt + rnd() * 0.05;
  P.emit(FX.PUFF, px, y, pz, vx * 0.55 + (rnd() - 0.5) * 0.5, 1.2 + rnd() * 0.9, vz * 0.55 + (rnd() - 0.5) * 0.5, born, steam ? 1.3 + rnd() * 1.2 : 2.6 + rnd() * 2.2,
    0.14, steam ? 0.9 + rnd() * 0.4 : 1.3 + rnd() * 0.9, -0.7, 1.5, g, g, g * (steam ? 1.03 : 1), steam ? 0.26 + 0.2 * hurt : 0.34 + 0.34 * hurt, rnd(), NO_FLOOR, 1, 0, 1, 0.9);
}

/** Water turning to cloud in cold air behind an idling tailpipe; (vx, vz) is the car's own speed. */
export function coldExhaust(P, rnd, x, y, z, vx, vz, time) {
  const g = 0.72 + rnd() * 0.12;
  P.emit(FX.PUFF, x, y, z, vx * 0.6 + (rnd() - 0.5) * 0.3, 0.12 + rnd() * 0.2, vz * 0.6 + (rnd() - 0.5) * 0.3, time - rnd() * 0.03, 0.9 + rnd() * 1.3, 0.05, 0.38 + rnd() * 0.35, -0.22, 1.7,
    g, g, g * 1.02, 0.17, rnd(), NO_FLOOR, 1, 0, 1, 0.7);
}

/**
 * One wheel's spray off a wet road at `speed` m/s, the car heading (sn, -cs): drops thrown up behind the tyre, and the
 * mist the car drags along in its wake, thin in town and a rolling cloud on the highway. `wet` 0-1.
 */
export function roadSpray(P, rnd, x, floorY, z, sn, cs, side, speed, wet, time) {
  const fast = Math.min(1, Math.max(0, speed - 5) / 22), along = 0.16 + rnd() * 0.22, out = side * (0.3 + rnd() * 0.9), v = 0.66 + rnd() * 0.1;
  P.emit(FX.PUFF, x, floorY + 0.14, z, sn * speed * along + cs * out, 0.5 + rnd() * 0.7 + 1.1 * fast, -cs * speed * along + sn * out, time, 0.55 + rnd() * 0.5 + 1.3 * fast,
    0.13 + 0.1 * rnd(), (0.55 + rnd() * 0.45) * (1 + 1.9 * fast), 0.5, 1.5, v, v * 1.02, v * 1.05, (0.07 + 0.20 * fast) * wet, rnd(), floorY, 1, 0, 1, 0.7);
  for (let i = 0; i < 2; i++) {
    const up = 0.6 + rnd() * (0.8 + 2.2 * fast), off = (rnd() - 0.35) * 0.25;
    P.emit(FX.DROP, x + (rnd() - 0.5) * 0.12, floorY + 0.05, z + (rnd() - 0.5) * 0.12, sn * speed * off + cs * out * 1.3, up, -cs * speed * off + sn * out * 1.3, time, 0.9, 0.004 + rnd() * 0.006, 0.003, 9.8, 0.6,
      0.72, 0.77, 0.80, 0.55 * wet, rnd(), floorY, 0.02 + 0.02 * fast);
  }
}

/** Leaves and twigs shaken or torn loose: they flutter down slowly and lie about. `color` linear. */
export function shakenLeaves(P, rnd, x, y, z, floorY, time, wide, high, count, color) {
  const m = Math.max(3, Math.round(count * share(P)));
  for (let i = 0; i < m; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * wide, v = 0.6 + rnd() * 0.8, size = 0.014 + rnd() * 0.022, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    P.emit(FX.CHIP, px, y + (rnd() - 0.4) * high, pz, Math.cos(a) * rnd() * 2.2, rnd() * 1.6, Math.sin(a) * rnd() * 2.2, time + rnd() * 0.5, 5 + rnd() * 7, size, size, 3.6, 2.6 + rnd() * 1.6,
      color[0] * v, color[1] * v, color[2] * v, 1, rnd(), floorY + 0.01, 0.6 + rnd(), 0, 1, 0.8);
  }
}

/** Unburnt fuel lighting in a tailpipe: a lick of flame that keeps up with the car and leaves a wisp. */
export function tailFlame(P, rnd, x, y, z, vx, vz, time) {
  P.emit(FX.PUFF, x, y, z, vx * 0.86, 0.1, vz * 0.86, time - rnd() * 0.02, 0.16 + rnd() * 0.12, 0.055, 0.16 + rnd() * 0.10, 0, 3, 0.03, 0.035, 0.05, 0.8, rnd(), NO_FLOOR, 0.5, 1.5, 6);
  if (rnd() < 0.35) P.emit(FX.PUFF, x, y, z, vx * 0.5, 0.25, vz * 0.5, time, 0.7 + rnd() * 0.6, 0.08, 0.5, -0.3, 2.4, 0.3, 0.3, 0.31, 0.16, rnd(), NO_FLOOR, 1, 0, 1, 0.8);
}

/** The smoke of a burning thing by its `soot`: 0-1 wood (black when 1), 2-3 oil and rubber, -1 steam, -0.1 to -0.5 a doused fire. */
const _look = { r: 0, g: 0, b: 0, a: 0, moments: 1 };
export function smokeLook(soot, out = _look) {
  if (soot < -0.55) { out.r = 0.80; out.g = 0.83; out.b = 0.86; out.a = 0.26; return out; }
  if (soot < 0) { out.r = 0.50; out.g = 0.48; out.b = 0.45; out.a = 0.24; return out; }
  const oil = soot > 1.5, k = Math.max(0, Math.min(1, oil ? soot - 2 : soot)), e = k * k * (3 - 2 * k);
  if (oil) { out.r = 0.15 - 0.137 * e; out.g = 0.146 - 0.134 * e; out.b = 0.14 - 0.128 * e; out.a = 0.55 + 0.30 * k; return out; }
  out.r = 0.42 - 0.355 * e; out.g = 0.375 - 0.32 * e; out.b = 0.32 - 0.275 * e; out.a = 0.30 + 0.42 * k;
  return out;
}

/**
 * Flames, smoke and embers of things that keep burning (fire-system.js), with the calls the fire system has always
 * made. When a big fire asks for more than the store holds, a share of them is born, larger.
 */
export class Burning {
  /** @param {() => import('./effect-particles.js').EffectParticles|null} particles */
  constructor(particles, random = Math.random) {
    this.particles = particles;
    this.random = random;
    this.asked = { flame: 0, smoke: 0, plume: 0, ember: 0 };
    this.keep = { flame: 1, smoke: 1, plume: 1, ember: 1 };
    this.life = { flame: 0.85, smoke: 12, plume: 40, ember: 4.5 };
    // What each may take of its ring; the rest is for everything else that smokes and sparks.
    this.part = { flame: 0.30, smoke: 0.20, plume: 0.22, ember: 0.35 };
  }

  #skip(kind) {
    this.asked[kind]++;
    return this.keep[kind] < 1 && this.random() > this.keep[kind];
  }

  spawnFlame(x, y, z, s0, s1, time, life = 0.8, vx = 0, vy = 1.6, vz = 0, param = 1) {
    if (this.#skip('flame')) return;
    const P = this.particles(), r = this.random;
    if (!P) return;
    const grow = Math.min(1.6, 1 / Math.sqrt(this.keep.flame)), sooty = param < 0;
    P.emit(FX.TONGUE, x, y + s0 * 0.5, z, vx + (r() - 0.5) * 0.5, vy * (0.7 + r() * 0.6), vz + (r() - 0.5) * 0.5, time - r() * 0.016, life * (0.8 + r() * 0.5),
      s0 * grow * (0.95 + r() * 0.45), s1 * grow * (0.9 + r() * 0.45), -2.4, 0.6, 1, sooty ? 0.86 : 1, sooty ? 0.72 : 1, sooty ? 0.95 : 1, r(), NO_FLOOR, 1, 1.02 + r() * 0.3, 0, 0.35);
    // The body of a bigger fire: burning gas rolling up behind its tongues, so that they are one fire and not a row of candles.
    if (s0 < 0.4 || r() > 0.42) return;
    const g = 0.02 + r() * 0.03;
    P.emit(FX.PUFF, x, y + s0 * 0.35, z, vx + (r() - 0.5) * 0.4, vy * (0.8 + r() * 0.5), vz + (r() - 0.5) * 0.4, time - r() * 0.016, life * (0.75 + r() * 0.4),
      s0 * grow * 0.62, s1 * grow * (0.62 + r() * 0.25), -2.2, 0.7, g * 1.2, g, g * 0.8, 0.62, r(), NO_FLOOR, 0.8, sooty ? 1.05 : 1.2 + r() * 0.2, 0.9 + r() * 0.7, 0.4);
  }

  /** `plume` sends it up a tall column that is seen across town. */
  spawnSmoke(x, y, z, s0, s1, time, life, vx, vy, vz, soot, plume = false) {
    if (this.#skip(plume ? 'plume' : 'smoke')) return;
    const P = this.particles(), r = this.random;
    if (!P) return;
    const grow = Math.min(1.5, 1 / Math.sqrt(this.keep[plume ? 'plume' : 'smoke'])), c = smokeLook(soot), v = 0.85 + r() * 0.3;
    P.emit(FX.PUFF, x, y, z, vx + (r() - 0.5) * 0.8, vy * (0.8 + r() * 0.4), vz + (r() - 0.5) * 0.8, time - r() * 0.016, life * (0.8 + r() * 0.4),
      s0 * grow * (0.8 + r() * 0.4), s1 * grow * (0.8 + r() * 0.4), 0, 0, c.r * v, c.g * v, c.b * v, c.a, r(), NO_FLOOR, 1, 0, 1, 1, PATH.COLUMN);
  }

  spawnEmber(x, y, z, time, up = 5, spread = 2.2, life = 4) {
    if (this.#skip('ember')) return;
    const P = this.particles(), r = this.random;
    P?.emit(FX.EMBER, x, y, z, (r() - 0.5) * spread, up * (0.5 + r()), (r() - 0.5) * spread, time - r() * 0.016, life * (0.5 + r() * 0.8),
      0.022 + r() * 0.03, 0.01, 0.6, 0.35, 1, 1, 1, 1, r(), NO_FLOOR, 0.045, 0, 1, 0.9);
  }

  /** Petrol out of a can. */
  pour(x, y, z, vx, vz, time, floorY) {
    const P = this.particles(), r = this.random;
    if (P) for (let i = 0; i < 2; i++) P.emit(FX.DROP, x, y, z, vx + (r() - 0.5) * 0.2, -0.4, vz + (r() - 0.5) * 0.2, time - r() * 0.016, 1, 0.011 + r() * 0.006, 0.007, 9.8, 0.1, 0.62, 0.50, 0.26, 0.7, r(), floorY, 0.05);
  }

  /** After a frame's emission: the share of spawns to keep next frame. */
  balance(dt) {
    const P = this.particles();
    if (!(dt > 0) || !P) return;
    for (const k in this.asked) {
      const live = this.asked[k] / dt * this.life[k], room = (k === 'ember' ? P.sharpEnd - P.sharpStart : P.softEnd) * this.part[k];
      this.keep[k] += (Math.max(0.08, live > 0 ? Math.min(1, room / live) : 1) - this.keep[k]) * Math.min(1, dt * 2);
      this.asked[k] = 0;
    }
  }
}
