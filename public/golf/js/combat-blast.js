// A grenade's blast wave, pure: peak overpressure by distance (Kinney and Graham's free-air fit
// for a TNT-equivalent charge), and from it who and what the wave knocks over, rocks, throws or
// breaks, when the bang and the shock reach the listener, and how hard the camera shakes. The
// fragments' wounds are blastDamage's business (combat.js); this is the push of the air.
//
// No DOM, no three.js, no clock; randomness comes in as `rng`.

/** TNT-equivalent charge per thrown weapon, kg (a frag carries about 180 g of Composition B). */
export const CHARGE = Object.freeze({ frag: 0.24 });
export const SPEED_OF_SOUND = 343;
const P0 = 101.325; // kPa, sea-level air

const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const step = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/**
 * Peak side-on overpressure (kPa) at `distance` m from `charge` kg TNT in free air (Kinney and
 * Graham 1985). About 70 kPa at 2 m, 19 kPa at 4 m, 7 kPa at 8 m and 3 kPa at 16 m for a frag.
 */
export function overpressure(distance, charge) {
  if (!(charge > 0)) return 0;
  const z = Math.max(0.05, distance) / Math.cbrt(charge);
  const top = 808 * (1 + (z / 4.5) ** 2);
  const bottom = Math.sqrt((1 + (z / 0.048) ** 2) * (1 + (z / 0.32) ** 2) * (1 + (z / 1.35) ** 2));
  return P0 * top / bottom;
}

/**
 * What the wave does to a standing person `distance` m away: 'thrown' (lifted off the feet and
 * flung, from about 35 kPa), 'down' (knocked flat, from about 14 kPa), 'stagger' (from 6 kPa)
 * or null, with the launch speed (m/s) away from the blast and upward.
 * Exaggerated a little over the real thing so a blast reads on screen.
 */
export function personPush(distance, charge) {
  const p = overpressure(distance, charge);
  if (p >= 35) {
    const v = Math.min(8.5, 2.2 + 0.055 * p);
    return { effect: 'thrown', p, speed: v, up: Math.min(4.5, 1.2 + 0.022 * p) };
  }
  if (p >= 14) return { effect: 'down', p, speed: 1.4 + 0.06 * p, up: 0.6 };
  if (p >= 6) return { effect: 'stagger', p, speed: 0.8 + 0.05 * p, up: 0 };
  return { effect: null, p, speed: 0, up: 0 };
}

/** Chance (0..1) that an ordinary annealed house or shop window breaks: from about 1.5 kPa, nearly sure past 7 kPa. */
export function windowBreakChance(distance, charge) {
  return step(1.5, 7, overpressure(distance, charge));
}

/**
 * A parked or passing car `distance` m from the blast. `facing` is the side the wave arrives on
 * ('front' | 'rear' | 'left' | 'right'). Returns the push (m/s, along the blast direction), the
 * body's rock (pitch and roll rates, rad/s), panel dents (0..1 on the facing side), the share of
 * health lost, the chance each window on the facing side breaks (tempered glass is tougher than
 * a house window; fragments do much of it close in), whether a tyre goes and the chance spilled
 * fuel or a pierced line catches.
 */
export function carBlast(distance, charge) {
  const p = overpressure(distance, charge);
  return {
    p,
    push: Math.min(1.6, p / 90),
    rock: Math.min(2.4, 0.25 + p / 45) * step(4, 12, p),
    dent: step(12, 160, p) * 0.75,
    health: step(25, 260, p) * 0.7,
    glass: Math.max(step(7, 30, p), distance < 6 ? 0.55 * (1 - distance / 6) : 0),
    farGlass: step(18, 80, p),
    tyre: distance < 2.6,
    fire: distance < 2.4 ? 0.45 * (1 - distance / 3.2) + 0.12 : 0,
  };
}

/**
 * Camera and ears at `distance` m: the bang and shock arrive after distance / 343 s; shake
 * 0..2.4 by the overpressure (hard within a few metres, a tremor to about 40 m); ringing ears
 * below about 12 m.
 */
export function listenerBlast(distance, charge) {
  const p = overpressure(distance, charge);
  const shake = Math.min(2.4, Math.max(0, 0.85 * Math.log10(Math.max(1e-3, p) / 1.1)));
  return { delay: Math.max(0, distance) / SPEED_OF_SOUND, p, shake, ring: p >= 4.5 ? step(4.5, 30, p) : 0 };
}

/**
 * The blast's plan for everything round it, so the caller can apply it to its own systems.
 * people: [{id, x, y, z}] (standing people); cars: [{id, x, z, heading, length?, width?}];
 * windows: [{key, x, y, z}] (panes on nearby buildings). Returns per-person pushes (velocity
 * vectors), per-car effects (with the side the wave struck and which glass breaks) and the panes
 * that break, each with its delay (the wave travels at about the speed of sound).
 */
export function blastPlan(kind, point, { people = [], cars = [], windows = [], rng = Math.random } = {}) {
  const charge = CHARGE[kind] ?? 0;
  const [bx, by, bz] = point;
  const out = { charge, people: [], cars: [], windows: [] };
  if (!(charge > 0)) return out;
  for (const q of people) {
    const dx = q.x - bx, dz = q.z - bz;
    const dy = (Number.isFinite(q.y) ? q.y + 1 : by) - by;
    const d = Math.hypot(dx, dy, dz);
    const push = personPush(d, charge);
    if (!push.effect) continue;
    const h = Math.hypot(dx, dz);
    const ux = h > 1e-3 ? dx / h : 1, uz = h > 1e-3 ? dz / h : 0;
    out.people.push({ id: q.id, distance: d, effect: push.effect, p: push.p, velocity: [ux * push.speed, push.up, uz * push.speed], delay: d / SPEED_OF_SOUND });
  }
  for (const c of cars) {
    const dx = c.x - bx, dz = c.z - bz;
    const d = Math.max(0, Math.hypot(dx, dz) - Math.min(c.width ?? 1.8, c.length ?? 4.5) / 2);
    const fx = carBlast(d, charge);
    if (fx.p < 4) continue;
    // Which side faces the blast, in the car's frame (heading 0 points -z; x right).
    const s = Math.sin(c.heading ?? 0), k = Math.cos(c.heading ?? 0);
    const along = -dx * s + dz * k; // > 0: the blast is ahead (the wave hits the front)
    const across = -dx * k - dz * s; // > 0: the blast is to the right
    const side = Math.abs(along) * 0.5 >= Math.abs(across) ? (along > 0 ? 'front' : 'rear') : (across > 0 ? 'right' : 'left');
    const panes = [];
    const tryPane = (name, chance) => { if (chance > 0 && rng() < chance) panes.push(name); };
    if (side === 'front') tryPane('front', fx.glass * 0.6);
    else if (side === 'rear') tryPane('rear', fx.glass);
    else {
      tryPane(side, fx.glass);
      tryPane(side === 'left' ? 'rearLeft' : 'rearRight', fx.glass * 0.9);
      tryPane(side === 'left' ? 'quarterLeft' : 'quarterRight', fx.glass * 0.7);
    }
    for (const name of ['front', 'rear', 'left', 'right']) if (name !== side) tryPane(name, fx.farGlass * 0.5);
    const h = Math.hypot(dx, dz) || 1;
    out.cars.push({ id: c.id, distance: d, side, ...fx, dir: [dx / h, dz / h], panes, burns: fx.fire > 0 && rng() < fx.fire,
      tyre: fx.tyre ? (along > 0 ? (across > 0 ? 'fr' : 'fl') : (across > 0 ? 'rr' : 'rl')) : null, delay: d / SPEED_OF_SOUND });
  }
  for (const w of windows) {
    const d = Math.hypot(w.x - bx, (w.y ?? by) - by, w.z - bz);
    const chance = windowBreakChance(d, charge);
    if (chance > 0 && rng() < chance) out.windows.push({ ...w, distance: d, delay: d / SPEED_OF_SOUND });
  }
  return out;
}
