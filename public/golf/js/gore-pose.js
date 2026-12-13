// How a wounded person carries themselves: a hand pressed to the worst wound, a hunch over a torso
// hit, a stiff, favoured leg after a leg hit. Layered by people.js over whatever pose the person is
// in (walking, fleeing, standing), after the bullet's flinch; HitEffects.hurtOf() supplies `hurt`.
// Pose conventions (people.js): arm[0] raises the arm forward, arm[1] swings it out (left arm:
// negative is out; right arm: positive is out), elbow bends the forearm; side +1 is the right.

const SKIP = new Set(['down', 'sit', 'swim', 'passenger', 'jump', 'dance', 'drive', 'ride']);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, k) => a + (b - a) * k;

function set(p, side, raise, inward, elbow, k) {
  const arm = side > 0 ? p.armR : p.armL;
  arm[0] = mix(arm[0], raise, k);
  arm[1] = mix(arm[1], side > 0 ? -inward : inward, k);
  if (side > 0) p.elbowR = mix(p.elbowR, elbow, k); else p.elbowL = mix(p.elbowL, elbow, k);
}

/**
 * @param {object} p a people.js pose, changed in place
 * @param {{part: string, side: number, height: number, weight: number}|null} hurt part is torso,
 *   head, upperArm, forearm, thigh or shin; side +1 right, -1 left; height 0 (hip) to 1 (neck) on
 *   the torso; weight 0..1
 * @param {string} anim the person's animation
 * @param {number} t their animation clock (s)
 */
export function hurtPose(p, hurt, anim, t = 0) {
  const k = clamp(hurt?.weight ?? 0, 0, 1);
  if (!(k > 0) || SKIP.has(anim)) return;
  const side = hurt.side >= 0 ? 1 : -1;
  const moving = anim === 'walk' || anim === 'run' || anim === 'flee' || anim === 'sidestep';
  // A slow breathing sway so the held pose never looks frozen.
  const sway = .04 * Math.sin(t * 2.1);
  if (k > .5) p.phone = false; // the hand that held a phone is busy now
  switch (hurt.part) {
    case 'head': {
      // Hand to the side of the head, head bowed and turned from the hurt side.
      set(p, side, .45 + sway, -.45, 2.45, k);
      p.headRx += .16 * k;
      p.headRy -= side * .12 * k;
      p.torsoRx += .05 * k;
      break;
    }
    case 'upperArm':
    case 'forearm': {
      // The other hand grips the hurt arm, which is held in against the body.
      const lower = hurt.part === 'forearm';
      if (lower) {
        set(p, side, .22 + sway * .5, .3, 1.35, k);
        set(p, -side, .3, .62, 1.25, k);
      } else {
        set(p, side, .08 + sway * .5, .08, .45, k);
        set(p, -side, .42, .95, 1.45, k);
      }
      p.torsoRy += side * .1 * k;
      p.torsoRx += .06 * k;
      break;
    }
    case 'thigh':
    case 'shin': {
      // A stiff, favoured leg: less knee, a lean onto the good side, a hand on the thigh while
      // still; moving, the arms help balance instead.
      if (side > 0) p.kneeR *= 1 - .55 * k; else p.kneeL *= 1 - .55 * k;
      const leg = side > 0 ? p.legR : p.legL;
      leg[0] *= 1 - .3 * k;
      p.torsoRx += (moving ? .14 : .2) * k;
      p.torsoRy -= side * .08 * k;
      p.bodyY -= .025 * k;
      if (moving) set(p, -side, .35, -.25, .5, k * .8);
      else set(p, side, .12, .06, .35 + sway, k);
      break;
    }
    default: {
      // Torso: a hand pressed over the wound (the same-side hand, or the right across the middle),
      // hunched round it; low wounds take the forearm across the belly.
      const h = clamp(hurt.height ?? .5, 0, 1);
      const lateral = Math.abs(hurt.lateral ?? 0) > .35;
      const hand = lateral ? side : 1;
      const across = lateral ? .22 : hand === side ? .3 : .5;
      set(p, hand, mix(.3, .6, h) + sway * .5, across + .12 * (1 - h), mix(1.45, 2.05, h), k);
      if (moving) set(p, -hand, .42, .3, 1.25, k * .45);
      p.torsoRx += (.12 + .08 * (1 - h)) * k;
      p.torsoRy += side * .06 * k;
      p.headRx += .08 * k;
    }
  }
}
