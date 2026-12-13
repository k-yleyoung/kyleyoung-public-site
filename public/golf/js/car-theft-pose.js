// Body language for stealing a car, layered over a people.js pose (through People.add's `ringPose` hook).
// Pure: angles in radians on the shared pose object, no three.js, no clock. The thief faces the door; their right
// hand side is toward the back of the car. Conventions follow people.js and impact-motion.js: arm[0] swings the arm
// forward and up, armR[1] > 0 / armL[1] < 0 out to the side, elbows bend positive, torsoRx < 0 leans forward,
// torsoRy > 0 brings the right shoulder forward.

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const bump = (k, a, b) => smooth((k - a) / ((b - a) * .5)) * (1 - smooth((k - (a + b) * .5) / ((b - a) * .5)));

/**
 * How far the figure moves from where it stands, in its own frame: [forward toward the car, right toward the car's
 * back], written into `out` (no allocation).
 */
export function theftOffset(phase, k, out = [0, 0]) {
  let f = 0, r = 0;
  switch (phase) {
    case 'handle': f = .06 * bump(k, .1, .95); break;
    case 'windup': f = -.06 * smooth(k); break;
    case 'strike': f = mix(-.06, .2, smooth(k * 1.4)); break;
    case 'recoil': f = mix(.2, 0, smooth(k)); break;
    case 'reach': f = .24 * bump(k, 0, 1.05); break;
    // The door swings out from its front hinge: step back and toward the tail as it comes, then kneel in the gap
    // between the open door and the pillar.
    case 'open': { const e = smooth((k - .2) / .8); f = mix(.04, -.34, e); r = mix(0, .36, e); break; }
    case 'crouch': f = mix(-.34, .1, smooth(k)); r = mix(.36, -.16, smooth(k)); break;
    case 'hotwire': f = .1; r = -.16; break;
    case 'rise': f = mix(.1, -.02, smooth(k)); r = mix(-.16, -.1, smooth(k)); break;
    case 'grab': f = mix(-.34, .1, smooth(k / .7)); r = mix(.36, -.08, smooth(k / .7)); break;
    case 'yank': f = mix(.1, -.5, smooth(k)); r = mix(-.08, .42, smooth(k)); break;
    default:
  }
  out[0] = f; out[1] = r;
  return out;
}

/**
 * Pose the thief for a beat at progress k (0..1) and clock t (s).
 * @param {object} p people.js pose (armL, armR, legL, legR, elbowL/R, kneeL/R, torsoRx/Ry, headRx/Ry, bodyY)
 * @param {string} phase
 * @param {number} k
 * @param {number} t
 * @param {{locked?: boolean, crouch?: number}} [o]
 */
export function theftPose(p, phase, k, t, o = {}) {
  switch (phase) {
    case 'handle': {
      // Reach for the handle (down and to the right), pull; a locked door rattles twice.
      const reach = smooth(k / .35) * (1 - smooth((k - .85) / .15));
      const tug = o.locked ? Math.max(bump(k, .4, .6), bump(k, .6, .8)) : bump(k, .45, .85);
      p.armR[0] = mix(p.armR[0], .72 - .22 * tug, reach);
      p.armR[1] = mix(p.armR[1], .22, reach);
      p.elbowR = mix(p.elbowR, .42 + .5 * tug, reach);
      p.torsoRx -= .1 * reach;
      p.torsoRy += .12 * reach;
      p.headRx -= .18 * reach;
      p.headRy -= .25 * reach;
      break;
    }
    case 'look': {
      // A quick look up and down the street before doing it.
      const s = Math.sin(k * Math.PI * 2);
      p.headRy += .85 * s * smooth(k / .2) * (1 - smooth((k - .8) / .2));
      p.torsoRy += .22 * s;
      p.headRx -= .05;
      break;
    }
    case 'windup': {
      const e = smooth(k);
      // Elbow up and drawn back, fist at the chest, weight on the back foot.
      p.armR[0] = mix(p.armR[0], 1.38, e);
      p.armR[1] = mix(p.armR[1], .62, e);
      p.elbowR = mix(p.elbowR, 2.3, e);
      p.armL[0] = mix(p.armL[0], .55, e); p.elbowL = mix(p.elbowL, 1.2, e);
      p.torsoRy -= .5 * e;
      p.torsoRx += .05 * e;
      p.headRy += .2 * e;
      p.bodyY -= .03 * e;
      break;
    }
    case 'strike': {
      // Drive the point of the elbow through the glass: the shoulder whips round, the body follows it in.
      const e = smooth(k * 1.3);
      p.armR[0] = mix(1.38, 1.62, e);
      p.armR[1] = mix(.62, .02, e);
      p.elbowR = 2.3;
      p.armL[0] = .5; p.elbowL = 1.25;
      p.torsoRy += mix(-.5, .42, e);
      p.torsoRx -= .2 * e;
      p.headRy += mix(.2, -.1, e);
      p.bodyY -= .05;
      break;
    }
    case 'recoil': {
      // Pull back and shake out the arm.
      const e = 1 - smooth(k);
      const shake = Math.sin(t * 31) * .12 * e;
      p.armR[0] = mix(p.armR[0], 1.1, e);
      p.armR[1] = mix(p.armR[1], .25, e);
      p.elbowR = mix(p.elbowR, 1.7 + shake, e);
      p.torsoRy += .25 * e;
      p.headRx -= .12 * e;
      break;
    }
    case 'reach': {
      // Reach in through the broken window for the lock.
      const e = bump(k, 0, 1.05);
      const feel = Math.sin(t * 7) * .06 * smooth((k - .4) / .2);
      p.armR[0] = mix(p.armR[0], 1.5 + feel, e);
      p.armR[1] = mix(p.armR[1], -.05, e);
      p.elbowR = mix(p.elbowR, .22, e);
      p.torsoRx -= .26 * e;
      p.torsoRy += .3 * e;
      p.headRx -= .2 * e;
      break;
    }
    case 'open': {
      // Pull the door open and step back with it.
      const e = smooth(k / .3) * (1 - smooth((k - .8) / .2));
      p.armR[0] = mix(p.armR[0], mix(.8, .52, smooth(k)), e);
      p.armR[1] = mix(p.armR[1], .3, e);
      p.elbowR = mix(p.elbowR, mix(.35, 1.1, smooth(k)), e);
      p.torsoRx += .06 * e;
      p.headRy -= .15 * e;
      break;
    }
    case 'crouch':
    case 'hotwire':
    case 'rise': {
      // Down on one knee at the sill, head and both hands up under the steering column, working the wires.
      const c = o.crouch ?? 1;
      const work = phase === 'hotwire' ? 1 : c;
      const pick = Math.sin(t * 8.3) * .09 + Math.sin(t * 13.7) * .05;
      const tug = phase === 'hotwire' ? Math.max(0, Math.sin(t * 2.1)) ** 6 * .25 : 0;
      p.bodyY *= c; p.legL[0] *= c; p.legR[0] *= c; p.kneeL *= c; p.kneeR *= c;
      p.torsoRx = mix(p.torsoRx, -.42 + tug * .4, work);
      p.headRx = mix(p.headRx, .32, work); // looking up under the dash
      p.armR[0] = mix(p.armR[0], 1.75 + pick, work);
      p.armL[0] = mix(p.armL[0], 1.6 - pick, work);
      p.armR[1] = mix(p.armR[1], .12, work); p.armL[1] = mix(p.armL[1], -.18, work);
      p.elbowR = mix(p.elbowR, 1.05 - tug, work);
      p.elbowL = mix(p.elbowL, 1.2 + pick, work);
      break;
    }
    case 'grab': {
      // Both hands in for the driver's collar and arm.
      const e = smooth(k / .7);
      p.armR[0] = mix(p.armR[0], 1.4, e); p.armL[0] = mix(p.armL[0], 1.32, e);
      p.armR[1] = mix(p.armR[1], -.05, e); p.armL[1] = mix(p.armL[1], .08, e);
      p.elbowR = mix(p.elbowR, .35, e); p.elbowL = mix(p.elbowL, .45, e);
      p.torsoRx -= .34 * e;
      p.headRx -= .1 * e;
      break;
    }
    case 'yank': {
      // Haul them out and fling them aside: lean back, elbows drive back, the body twists toward the throw.
      const e = smooth(k);
      p.armR[0] = mix(1.4, .7, e); p.armL[0] = mix(1.32, .9, e);
      p.elbowR = mix(.35, 1.8, smooth(k / .6)); p.elbowL = mix(.45, 1.6, smooth(k / .6));
      p.armR[1] = mix(-.05, .35, e);
      p.torsoRx += mix(-.34, .16, smooth(k / .5)) - .1 * e;
      p.torsoRy += .55 * e;
      p.headRy += .35 * e;
      p.bodyY -= .05 * bump(k, 0, 1);
      break;
    }
    case 'getin': {
      // Turn the back to the seat, duck the head under the roof line and drop in, right leg first.
      const e = smooth(k / .7);
      p.bodyY -= .34 * e;
      p.torsoRx -= .4 * e;
      p.headRx -= .3 * e;
      p.legR[0] += 1.1 * e; p.kneeR += 1.15 * e;
      p.legL[0] += .5 * e; p.kneeL += .9 * e;
      p.armR[0] = mix(p.armR[0], 1.25, e); p.elbowR = mix(p.elbowR, .9, e); // a hand on the roof edge
      break;
    }
    default:
  }
}
