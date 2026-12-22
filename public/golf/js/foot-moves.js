// What the player asks of their own body on foot, and where the camera looks from while they do it. Pure: no DOM,
// no three.js. avatar.js moves the body; roam.js stepFoot and updateCamera call these.
import { dodgeAvatar } from './avatar.js';
import { cameraDistance, shoulderPoint } from './roam-core.js';

/**
 * This frame's input for avatarStep: run by default, Shift sprints, Alt walks. Aiming walks and squares the body to
 * the view; a shot from the hip (roam.hipAim, seconds left) squares it too, at up to a run; roam.fightBusy (seconds
 * left) holds back a sprint. Both are set by the fighting. Jump while aiming with a direction held rolls that way.
 */
export function footInput(roam, i, move) {
  const facing = roam.fightFace ?? null, aiming = !!roam.aiming || facing !== null, hip = roam.hipAim > 0, walk = !!i.walk || aiming;
  let jump = !!i.jump;
  if (jump && aiming && Math.hypot(move[0], move[1]) > 0.3) {
    dodgeAvatar(roam.avatar, move);
    jump = false;
  }
  return { move, run: !walk, sprint: !!i.run && !walk && !hip && !(roam.fightBusy > 0), jump, crouch: !!i.crouch,
    face: facing ?? (aiming || hip ? roam.cam.yaw : null), assist: true };
}

const LOOK = Object.freeze({ step: 14, air: 22, snap: 1.4, aim: 16, hip: 9, side: 0.55, eye: 1.62, aimArm: 2.2, hipArm: 3, crouch: 0.5, low: 0.75, sprint: 4 });
const toward = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

/**
 * The point the camera turns about on foot, and how long its arm may be. Kerbs, stairs, jumps and crouching move it
 * smoothly instead of in one frame; aiming brings it over the right shoulder, stopping short of a wall there.
 * @param {object} c roam.cam, which keeps `footEye` (height) and `shoulder` (0 behind .. 1 over the shoulder)
 * @param {object} a the avatar
 * @param {{height: number, want: number, aiming: boolean, hip: boolean, solid: Function, dt: number}} o
 * @returns {{focus: number[], want: number, wide: number}} wide: degrees of extra view while sprinting
 */
export function footCamera(c, a, { height, want, aiming, hip, solid, dt }) {
  const eye = a.y + height - (a.slide || a.dodge ? LOOK.low : LOOK.crouch * (a.crouch || 0));
  if (c.fresh || !Number.isFinite(c.footEye) || Math.abs(eye - c.footEye) > LOOK.snap) c.footEye = eye;
  else c.footEye = toward(c.footEye, eye, a.onGround ? LOOK.step : LOOK.air, dt);
  const over = aiming || hip ? 1 : 0;
  c.shoulder = c.fresh ? over : toward(c.shoulder ?? 0, over, aiming ? LOOK.aim : LOOK.hip, dt);
  if (c.shoulder < 0.002) c.shoulder = 0;
  let focus = [a.x, c.footEye, a.z];
  if (aiming) c.aimArm = LOOK.aimArm; else if (hip) c.aimArm = LOOK.hipArm;
  if (c.shoulder > 0) {
    focus[1] += (LOOK.eye - height) * c.shoulder;
    const out = shoulderPoint(focus, c.yaw, LOOK.side).map((v, k) => v - focus[k]);
    const clear = cameraDistance(focus, out, solid, { min: 0, margin: 0.2 }) / LOOK.side;
    focus = focus.map((v, k) => v + out[k] * Math.min(clear, 1) * c.shoulder);
    want += (Math.min(want, c.aimArm ?? LOOK.aimArm) - want) * c.shoulder;
  }
  const speed = Math.hypot(a.vx, a.vz);
  return { focus, want, wide: LOOK.sprint * Math.max(0, Math.min(1, (speed - 7) / 2)) };
}
