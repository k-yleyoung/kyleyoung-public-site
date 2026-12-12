// Shared quad-skate stride: one source of truth for where each skate sits and how the skater's body rides it.
// Units: world metres relative to the skater root (x right, forward along heading). Allocation free.
import { ANKLE_Y, HIP_X, HIP_Y, solveLeg } from './person-gait.js';

/** Height of the boot sole above the rink floor (wheel deck). */
export const SKATE_DECK = 0.05;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * Foot target for one skate. side 0 = left, 1 = right. Each foot pushes out and back on its half of the
 * cycle with wheels planted, then lifts a touch and recovers under the hip.
 * @param {{lat?:number, forward?:number, lift?:number, edge?:number, stroke?:number}} out
 * @param {{phase?:number, push?:number}} sk
 */
export function skateFoot(out, sk, side) {
  const push = clamp(+sk?.push || 0, 0, 1), ph = (+sk?.phase || 0) + side * Math.PI, sgn = side ? 1 : -1;
  const c = Math.sin(ph), stroke = Math.max(0, c) * push, recover = Math.max(0, -c) * push;
  out.stroke = stroke;
  out.lat = sgn * (0.1 + 0.085 * stroke);
  out.forward = push * 0.07 * Math.cos(ph) - 0.025 * stroke;
  out.lift = 0.035 * recover * recover * Math.max(0, -Math.cos(ph));
  out.edge = sgn * 0.1 * stroke;            // roll onto the inside edge while pushing
  return out;
}

/** Hip sway toward the gliding foot, in world metres along the skater's right. */
export function skateShift(sk) {
  return -0.04 * clamp(+sk?.push || 0, 0, 1) * Math.sin(+sk?.phase || 0);
}

const _f = {};
/**
 * Overwrite a people.js pose with a planted skating stance. k is the person's scale.
 * Returns the hip shift (world metres to the right) the caller must add to the root.
 */
export function skatePose(p, sk, k = 1) {
  const push = clamp(+sk?.push || 0, 0, 1), s = Math.sin(+sk?.phase || 0);
  const lean = clamp(+sk?.lean || 0, -0.3, 0.3), turn = clamp(+sk?.turn || 0, -1, 1);
  const shift = skateShift(sk);
  p.bodyY = -(0.075 + 0.025 * push) - 0.018 * push * Math.abs(s);
  p.bodyRx = 0;
  p.torsoRx = -(0.15 + 0.09 * push);
  p.torsoRy = 0.13 * push * s + 0.12 * turn;
  p.roll = lean * 0.8 + 0.06 * push * s;
  p.headRoll = -p.roll * 0.6;
  p.headRx = 0.1 + 0.04 * push;
  p.headRy = -p.torsoRy * 0.6 + 0.3 * turn;           // eyes lead into the curve
  p.armL[0] = 0.12 + 0.32 * push * s; p.armR[0] = 0.12 - 0.32 * push * s;
  p.armL[1] = -0.2 - 0.12 * push * Math.max(0, -s) - 0.1 * Math.max(0, lean);
  p.armR[1] = 0.2 + 0.12 * push * Math.max(0, s) + 0.1 * Math.max(0, -lean);
  p.elbowL = 0.45 + 0.2 * push * Math.max(0, s); p.elbowR = 0.45 + 0.2 * push * Math.max(0, -s);
  const hip = HIP_Y + p.bodyY;
  for (let side = 0; side < 2; side++) {
    skateFoot(_f, sk, side);
    const f = p.feet[side];
    f.x = (_f.lat - shift) / k - (side ? HIP_X : -HIP_X);
    f.forward = _f.forward / k;
    f.y = (SKATE_DECK + _f.lift) / k + ANKLE_Y;
    f.shoePitch = 0;
    solveLeg(f, hip);
    const leg = side ? p.legR : p.legL;
    leg[0] = f.thigh; leg[1] = f.roll;
    if (side) p.kneeR = f.knee; else p.kneeL = f.knee;
  }
  return shift;
}
