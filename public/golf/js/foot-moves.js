// What the player asks of their own body on foot, and where the camera looks from while they do it. Pure: no DOM,
// no three.js. avatar.js moves the body; roam.js stepFoot and updateCamera call these.
import { AVATAR, dodgeAvatar } from './avatar.js';
import { planClimb } from './climb.js';
import { cameraDistance, shoulderPoint } from './roam-core.js';
import { findCover } from './cover.js';
import { sprintLoss } from './stamina.js';

/**
 * This frame's input for avatarStep: run by default, Shift sprints, Alt walks. Aiming walks and squares the body to
 * the view; a shot from the hip (roam.hipAim, seconds left) squares it too, at up to a run; roam.fightBusy (seconds
 * left) holds back a sprint; roam.fightFace is a heading to square up to while blocking or striking, or null. All
 * three are set by the fighting. Jump while aiming with a direction held rolls that way.
 */
export function footInput(roam, i, move) {
  const facing = roam.fightFace ?? null, aiming = !!roam.aiming || facing !== null, hip = roam.hipAim > 0, walk = !!i.walk || aiming;
  let jump = !!i.jump;
  if (jump && aiming && Math.hypot(move[0], move[1]) > 0.3) {
    dodgeAvatar(roam.avatar, move);
    jump = false;
  }
  return { move, run: !walk, sprint: !!i.run && !walk && !hip && !(roam.fightBusy > 0), jump, crouch: !!i.crouch, tired: sprintLoss(roam.stamina),
    face: facing ?? (aiming || hip ? roam.cam.yaw : null), aim: !!roam.aiming, blind: hip && !aiming, look: roam.cam.yaw, assist: true };
}

const LOOK = Object.freeze({ step: 14, duck: 4.2, air: 22, snap: 1.4, aim: 16, hip: 9, side: 0.55, eye: 1.62, aimArm: 2.2, hipArm: 3, crouch: 0.5, low: 0.75, sprint: 4 });
const toward = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

/**
 * The point the camera turns about on foot, and how long its arm may be. Kerbs, stairs, jumps and crouching move it
 * smoothly instead of in one frame; aiming brings it over the right shoulder, stopping short of a wall there.
 * @param {object} c roam.cam, which keeps `footEye` (height), `duck` (how far down) and `shoulder` (0 behind .. 1 over the shoulder)
 * @param {object} a the avatar
 * @param {{height: number, want: number, aiming: boolean, hip: boolean, solid: Function, dt: number}} o
 * @returns {{focus: number[], want: number, wide: number}} wide: degrees of extra view while sprinting
 */
export function footCamera(c, a, { height, want, aiming, hip, solid, dt }) {
  const cover = a.cover, low = a.slide || a.dodge ? LOOK.low : LOOK.crouch * (a.crouch || 0);
  // Down at a steady pace first, then smoothed with the rest: no jolt in the first frame of a slide.
  const down = c.duck = c.fresh || c.duck == null ? low : c.duck + Math.max(-LOOK.duck * dt, Math.min(LOOK.duck * dt, low - c.duck));
  // In low cover the view stays above what hides the body.
  const eye = a.y + Math.max(height - down, cover && !cover.high ? Math.min(height, cover.top + 0.4) : 0);
  if (c.fresh || !Number.isFinite(c.footEye) || Math.abs(eye - c.footEye) > LOOK.snap) c.footEye = eye;
  else c.footEye = toward(c.footEye, eye, a.onGround ? LOOK.step : LOOK.air, dt);
  const over = aiming || hip ? 1 : 0;
  c.shoulder = c.fresh ? over : toward(c.shoulder ?? 0, over, aiming ? LOOK.aim : LOOK.hip, dt);
  if (c.shoulder < 0.002) c.shoulder = 0;
  c.hand = c.shoulder ? toward(c.hand ?? 1, cover?.peek === -1 ? -1 : 1, LOOK.aim, dt) : cover?.peek === -1 ? -1 : 1; // round a left end: over the left shoulder
  let focus = [a.x, c.footEye, a.z];
  if (aiming) c.aimArm = LOOK.aimArm; else if (hip) c.aimArm = LOOK.hipArm;
  if (c.shoulder > 0) {
    focus[1] += (LOOK.eye - height) * c.shoulder;
    const out = shoulderPoint(focus, c.yaw, LOOK.side * c.hand).map((v, k) => v - focus[k]);
    const clear = cameraDistance(focus, out, solid, { min: 0, margin: 0.2 }) / LOOK.side;
    focus = focus.map((v, k) => v + out[k] * Math.min(clear, 1) * c.shoulder);
    want += (Math.min(want, c.aimArm ?? LOOK.aimArm) - want) * c.shoulder;
  }
  const speed = Math.hypot(a.vx, a.vz);
  return { focus, want, wide: LOOK.sprint * Math.max(0, Math.min(1, (speed - 7) / 2)) };
}

/** What the crouch and jump buttons do here and now, for their labels on a touch screen. Looks around eight times a second. */
export function moveLabels(roam) {
  const a = roam.avatar, env = roam.player?.mode === 'foot' ? roam.footEnv : null, at = roam.moveLabels ??= { t: -1, crouch: 'Crouch', jump: 'Jump' };
  if (Math.abs(roam.time - at.t) < 0.125 && at.cover === a.cover && at.down === a.crouched) return at;
  at.t = roam.time; at.cover = a.cover; at.down = a.crouched;
  at.crouch = a.cover ? 'Leave' : a.crouched ? 'Stand' : Math.hypot(a.vx, a.vz) >= 7 ? 'Slide' : env && findCover(a, env, 0.35) ? 'Cover' : 'Crouch';
  // The way it would go over from here: out of cover, over what it hides behind.
  const c = a.cover, dir = c ? [-c.nx, -c.nz] : [Math.sin(a.heading), -Math.cos(a.heading)];
  const over = env && a.onGround && !a.swimming && !a.knocked ? planClimb(a, dir, env, AVATAR.radius) : null;
  at.jump = !over ? 'Jump' : over.kind === 'vault' ? 'Vault' : 'Climb';
  return at;
}

/** Another player's `crouch` (0..1) at time t, eased, from whether they are down now; `r` keeps it. */
export function easeCrouch(r, down, t) {
  const dt = Math.max(0, Math.min(0.1, t - (r.crouchAt ?? t)));
  r.crouchAt = t;
  return (r.crouch = Math.max(0, Math.min(1, (r.crouch || 0) + (down ? dt : -dt) / 0.16)));
}
