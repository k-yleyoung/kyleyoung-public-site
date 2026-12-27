// How a held gun's moving parts and the hands move, pure: the slide, bolt carrier or pump after
// each shot, the bolt worked on a bolt-action, a magazine dropped and a fresh one seated, the
// charging handle, slide or bolt worked at the end of a reload, a cylinder swung out or a
// double broken open. The drives are 0..1 values that armory-models.js turns into part
// positions (ARMORY_PARTS); gunArms adjusts people.js arm angles so the left hand goes to the
// magazine well, the pump or the barrels and the right hand to a bolt. Timings match the reload
// sounds (combat-audio.js RELOADS) and the action sounds (combat-fx.js GUN_FEEL).
//
// No DOM, no three.js, no clock: times come in as arguments.

/**
 * Reload steps as fractions of the reload: magazine `out` (unlatched) and `gone` (fallen clear),
 * a fresh one fetched from `fetch` and `seat`ed; the action worked over `work`; a cylinder or
 * breech `open` and closed again over `close`.
 */
export const RELOAD_STEPS = Object.freeze({
  pistol: { out: 0.16, gone: 0.22, fetch: 0.42, seat: 0.6, work: [0.8, 0.93], drive: 'action' },
  rifle: { out: 0.18, gone: 0.25, fetch: 0.4, seat: 0.56, work: [0.76, 0.9], drive: 'charge' },
  compact: { out: 0.18, gone: 0.25, fetch: 0.4, seat: 0.56, work: [0.76, 0.9], drive: 'charge' },
  smg: { out: 0.2, gone: 0.27, fetch: 0.42, seat: 0.58, work: [0.78, 0.92], drive: 'charge' },
  rimfire: { out: 0.22, gone: 0.29, fetch: 0.44, seat: 0.6, work: [0.8, 0.93], drive: 'action' },
  sniper: { out: 0.18, gone: 0.25, fetch: 0.4, seat: 0.58, work: [0.76, 0.94], drive: 'action' },
  shotgun: { work: [0.82, 0.96], drive: 'action', load: [0.08, 0.78] },
  hunting: { open: [0.02, 0.1], close: [0.88, 0.98], drive: 'action', load: [0.12, 0.84] },
  revolver: { open: [0.04, 0.14], close: [0.84, 0.94], load: [0.4, 0.66] },
  doublebarrel: { open: [0.03, 0.12], close: [0.84, 0.94], load: [0.36, 0.68] },
});

/** After a shot: how the action cycles. kind 'auto' (recoil-driven), 'pump', 'bolt'; at/length in seconds. */
export const SHOT_CYCLE = Object.freeze({
  pistol: { kind: 'auto', length: 0.07 }, rifle: { kind: 'auto', length: 0.06 }, compact: { kind: 'auto', length: 0.06 },
  smg: { kind: 'auto', length: 0.05 }, rimfire: { kind: 'auto', length: 0.05 },
  shotgun: { kind: 'pump', at: 0.2, length: 0.34 }, hunting: { kind: 'bolt', at: 0.26, length: 0.5 },
  sniper: { kind: 'bolt', at: 0.28, length: 0.5 },
});

const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const bump = (r, [a, b]) => (r > a && r < b ? Math.sin(Math.PI * (r - a) / (b - a)) : 0);
/** 0 before a, rising to 1 by b, back to 0 from c to d. */
const plateau = (r, a, b, c, d) => (r <= a || r >= d ? 0 : r < b ? (r - a) / (b - a) : r <= c ? 1 : (d - r) / (d - c));

/**
 * The drives of `weapon` now: {action, charge, mag, open, load} each 0..1. `mag` at 1 means the
 * magazine is out of the gun (not drawn); between, how far it has slid out of the well.
 * @param {string} weapon
 * @param {{reload?: number, sinceShot?: number, empty?: boolean}} state reload: 0..1 progress (0: not reloading);
 *   sinceShot: seconds since the last shot; empty: no rounds left (a pistol's slide locks back);
 *   bare: the magazine is out (a reload broken off half way)
 * @param {object} [out]
 */
export function gunDrives(weapon, { reload = 0, sinceShot = Infinity, empty = false, bare = false } = {}, out = {}) {
  out.action = 0; out.charge = 0; out.mag = 0; out.open = 0; out.load = 0;
  const steps = RELOAD_STEPS[weapon];
  const r = reload > 0 && reload < 1 ? reload : 0;
  if (r && steps) {
    if (steps.out != null) {
      out.mag = r < steps.out ? 0 : r < steps.gone ? 0.5 * (r - steps.out) / (steps.gone - steps.out)
        : r < steps.fetch ? 1 : r < steps.seat ? 0.55 * (1 - (r - steps.fetch) / (steps.seat - steps.fetch)) : 0;
    }
    if (steps.work) out[steps.drive ?? 'action'] = Math.max(out[steps.drive ?? 'action'], bump(r, steps.work));
    if (steps.open) out.open = plateau(r, steps.open[0], steps.open[1], steps.close[0], steps.close[1]);
    if (steps.load) out.load = r > steps.load[0] && r < steps.load[1] ? 0.5 + 0.5 * Math.sin((r - steps.load[0]) * 40) : 0;
    // A bolt gun's bolt stays open while it is loaded through the top.
    if (weapon === 'hunting') out.action = Math.max(out.action, out.open);
    if (steps.out != null && empty && weapon === 'pistol' && r < steps.work[0]) out.action = 1; // slide locked back until released
    return out;
  }
  if (bare && steps?.out != null) out.mag = 1;
  const cycle = SHOT_CYCLE[weapon];
  if (cycle && Number.isFinite(sinceShot) && sinceShot >= 0) {
    if (cycle.kind === 'auto') {
      const t = sinceShot / cycle.length;
      out.action = t < 0.35 ? t / 0.35 : sat(1 - (t - 0.35) / 0.65);
    } else {
      const t = (sinceShot - cycle.at) / cycle.length;
      out.action = t > 0 && t < 1 ? Math.sin(Math.PI * t) : 0;
    }
  }
  if (empty && (weapon === 'pistol' || weapon === 'rimfire')) out.action = 1; // empty: the slide or bolt stays back
  return out;
}

/**
 * The hands while the action is worked or the gun reloaded, on people.js's armed pose (arm
 * angles [raise, swing], elbows): `p` after the armed pose is set. `grip` 'pistol' or 'long'.
 * The left hand leaves the handguard for the magazine well, a belt pouch and back, the pump
 * follows the forend, the right hand works a bolt.
 */
export function gunArms(p, weapon, grip, gun, reload = 0) {
  if (!p?.armL || !p?.armR) return p;
  const steps = RELOAD_STEPS[weapon];
  const r = reload > 0 && reload < 1 ? reload : 0;
  const pistol = grip === 'pistol';
  if (r && steps) {
    if (steps.out != null) {
      // To the well as the magazine drops, down to the pouch for a fresh one, up to seat it.
      const toWell = plateau(r, steps.out - 0.08, steps.out, steps.gone, steps.gone + 0.04) + plateau(r, steps.fetch + 0.02, steps.fetch + 0.08, steps.seat, steps.seat + 0.08);
      const toPouch = plateau(r, steps.gone, steps.gone + 0.06, steps.fetch - 0.02, steps.fetch + 0.06);
      const work = steps.work ? plateau(r, steps.work[0] - 0.06, steps.work[0], steps.work[1], steps.work[1] + 0.05) : 0;
      if (pistol) {
        p.armL[0] -= 0.55 * toWell + 1.15 * toPouch + 0.05 * work;
        p.armL[1] += -0.05 * toWell - 0.3 * toPouch + 0.1 * work;
        p.elbowL += 0.55 * toWell + 0.35 * toPouch + 0.45 * work;
      } else {
        p.armL[0] -= 0.42 * toWell + 1.0 * toPouch + 0.2 * work;
        p.armL[1] += 0.08 * toWell - 0.35 * toPouch + 0.12 * work;
        p.elbowL += 1.05 * toWell + 0.4 * toPouch + 1.2 * work;
      }
    } else if (steps.load) {
      // Shells or rounds fed one at a time: the left hand shuttles between the gun and the belt.
      const feeding = plateau(r, steps.load[0] - 0.04, steps.load[0] + 0.02, steps.load[1], steps.load[1] + 0.04);
      const shuttle = feeding * (0.5 + 0.5 * Math.sin(r * 40));
      p.armL[0] -= 0.25 * feeding + 0.55 * shuttle;
      p.elbowL += 0.7 * feeding - 0.2 * shuttle;
      if (gun?.open > 0) {
        p.armL[0] -= 0.15 * gun.open; // pressing a breech or cylinder open
        p.armR[1] -= 0.24 * gun.open;
        p.elbowR += 0.32 * gun.open;
      }
    }
  }
  const a = gun?.action ?? 0;
  if (a > 0) {
    const cycle = SHOT_CYCLE[weapon];
    const kick = pistol ? 0.14 : 0.1;
    p.armR[0] += kick * a;
    p.armL[0] += (pistol ? 0.11 : 0.07) * a;
    if (typeof p.torsoRx === 'number') p.torsoRx -= 0.045 * a;
    if (typeof p.headRx === 'number') p.headRx -= (pistol ? 0.025 : 0.035) * a;
    if (cycle?.kind === 'pump' || weapon === 'shotgun') { p.elbowL += 0.55 * a; p.armR[0] += 0.08 * a; } // the left hand rides the forend back
    else if (cycle?.kind === 'bolt' || weapon === 'hunting') { p.elbowR += 0.55 * a; p.armR[1] += 0.12 * a; } // up and back on the bolt
  }
  if (gun?.charge > 0) { p.elbowL += 0.4 * gun.charge; p.armL[0] -= 0.1 * gun.charge; }
  return p;
}
