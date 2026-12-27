// What a knock does to a hand-flown aircraft and how it flies afterwards. Each part keeps its own hurt: a wing that lost
// skin lifts less, drags and pulls to its side; an engine that took a blow runs rough, loses oil and stops half a minute
// later; legs that folded leave it sliding on its belly. Everything can still be landed or jumped out of. No
// three.js, no clock: the flight model reads `engine`, `pull`, `lift` and `drag`, river-air.js shows the smoke and the
// missing parts.
import { PART } from './aircraft-geo.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const ROUGH = 0.72; // an engine worse than this loses oil
export const DEAD = 0.24; // and stops here
/** Share of the engine lost each second once it loses oil: about half a minute from a hard knock to silence. */
const OIL = 0.014;

export const soundAirframe = () => ({ engine: 1, left: 0, right: 0, gear: 1, pull: 0, lift: 1, drag: 0, jolt: 0, tree: -1, scrape: 0, out: false });
/** True once anything on it is worth telling the pilot about. */
export const isHurt = (h) => !!h && (h.engine < 0.999 || h.left > 0 || h.right > 0 || h.gear < 0.999);

function settle(h) {
  h.left = clamp(h.left, 0, 1);
  h.right = clamp(h.right, 0, 1);
  h.pull = (h.right - h.left) * 1.1;
  h.lift = 1 - 0.27 * (h.left + h.right);
  h.drag = 0.05 * (h.left + h.right) + (h.gear < 0.5 ? 0.012 : 0);
}
/**
 * A blow of `amount` (0..1: 1 takes the part off) to 'left', 'right' (wings), 'nose' (the engine) or 'gear'.
 * Returns what the pilot should hear about it, or null for a scratch.
 */
export function strike(h, part, amount) {
  const before = { left: h.left, right: h.right, engine: h.engine, gear: h.gear };
  if (part === 'nose') h.engine = Math.max(0, h.engine - amount);
  else if (part === 'gear') h.gear = Math.max(0, h.gear - amount);
  else h[part] += amount;
  h.jolt = Math.max(h.jolt, clamp(amount * 1.6, 0.25, 1));
  settle(h);
  if (part === 'nose') return h.engine < DEAD ? stopEngine(h) : h.engine < ROUGH && before.engine >= ROUGH ? 'Engine hit · Losing oil · Find a place to land' : null;
  if (part === 'gear') return h.gear < 0.5 && before.gear >= 0.5 ? 'The landing gear folded' : null;
  const side = part === 'left' ? 'Left' : 'Right';
  return h[part] >= 0.999 && before[part] < 0.999 ? `${side} wing breaking up · Jump!` : h[part] > 0.25 && before[part] <= 0.25 ? `${side} wing damaged · It pulls to the ${part}` : null;
}
/** The engine stops for good. Returns the line for the pilot the first time. */
export function stopEngine(h) {
  h.engine = 0;
  if (h.out) return null;
  h.out = true;
  return 'Engine out · Keep it gliding · Any runway, road or field will do';
}
/** Time passes: the jolt dies away and an engine that lost its oil gets worse until it stops. */
export function wear(h, dt) {
  h.jolt = Math.max(0, h.jolt - dt * 1.7);
  h.scrape = Math.max(0, h.scrape - dt);
  if (!(h.engine > 0) || h.engine >= ROUGH) return null;
  h.engine -= OIL * dt;
  return h.engine < DEAD ? stopEngine(h) : null;
}

/** How hard an arrival was, by its sink rate (m/s) and how rough the ground is: what the pilot feels and what breaks. */
export function arrival(sink, rough = false) {
  const s = sink * (rough ? 1.2 : 1);
  if (s < 0.9) return { name: 'Greased it', gear: 0, bounce: 0 };
  if (s < 2.2) return { name: 'Smooth landing', gear: 0, bounce: 0 };
  if (s < 3.4) return { name: 'Firm landing', gear: 0, bounce: 0.12 };
  if (s < 5) return { name: 'Hard landing', gear: 0.3, bounce: 0.3 };
  return { name: 'The gear gave way', gear: 1, bounce: 0 };
}

/** What is wrong with it, in a few words for the strip, or null. */
export function hurtNote(h) {
  if (!isHurt(h)) return null;
  const list = [];
  if (h.out) list.push('engine out'); else if (h.engine < ROUGH) list.push('engine losing oil'); else if (h.engine < 0.999) list.push('engine knocked');
  if (h.left > 0) list.push(h.left > 0.25 ? 'left wing damaged' : 'left wing scratched');
  if (h.right > 0) list.push(h.right > 0.25 ? 'right wing damaged' : 'right wing scratched');
  if (h.gear < 0.5) list.push('no landing gear'); else if (h.gear < 0.999) list.push('gear bent');
  const text = list.join(', ');
  return text[0].toUpperCase() + text.slice(1);
}

const LEGS = [PART.LEG_L, PART.LEG_R, PART.LEG_N, PART.LEG_L2, PART.LEG_R2, PART.AXLE_L, PART.AXLE_R, PART.AXLE_N, PART.AXLE_L2, PART.AXLE_R2, PART.AXLE_L3, PART.AXLE_R3, PART.AXLE_L4, PART.AXLE_R4];
/** The parts it flies without: the aileron of a hurt wing, then its flaps, and folded legs. Fills and returns `lost`. */
export function lostParts(h, lost = new Set()) {
  lost.clear();
  if (h.left > 0.25) lost.add(PART.AIL_L);
  if (h.right > 0.25) lost.add(PART.AIL_R);
  if (h.left > 0.6) lost.add(PART.FLAP_L).add(PART.FLAPO_L);
  if (h.right > 0.6) lost.add(PART.FLAP_R).add(PART.FLAPO_R);
  if (h.gear < 0.5) for (const p of LEGS) lost.add(p);
  return lost;
}
