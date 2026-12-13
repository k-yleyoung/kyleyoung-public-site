// Small idle habits for standing townspeople, layered over street-gestures.js. Pure: no DOM, no
// three.js; the clock comes in as `t`. Each person repeats their own habits on their own period:
// checking a watch, rubbing the neck, settling hands into pockets, looking round, touching a cap
// brim, and (for some) smoking. Angles follow people.js: arm = [swing forward, out to the side].

/** Flags returned by idleHabit(). */
export const HABIT = Object.freeze({ CIGARETTE: 1, LEFT_POCKET: 2, RIGHT_POCKET: 4 });

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const blend = (from, to, w) => from + (to - from) * w;

/** Weight of an event lasting `length` seconds that starts at 0, with soft edges. */
function envelope(u, length, edge = .45) {
  return ease(u / edge) * ease((length - u) / edge);
}

/**
 * Apply one person's idle habit to pose `p` at clock `t`. `smoker` uses the smoking cycle;
 * `capped` lets the brim touch happen. Returns HABIT flags for the hands and props.
 */
export function idleHabit(p, seed, t, smoker = false, capped = false) {
  const phase = ((seed >>> 5) & 1023) * .0131;
  if (smoker) {
    // A drag every 9 to 14 s: hand to the mouth, hold, exhale with the chin up a little.
    const period = 9 + (seed % 6);
    const u = (t + phase * period) % period;
    const drag = envelope(u, 2.6, .55);
    const exhale = envelope(u - 2.4, 1.6, .4);
    const flick = Math.max(0, Math.sin(t * 7.3)) ** 6 * envelope(u - 5, 1.2, .3);
    p.armR[0] = blend(.12 + .05 * flick, .56, drag);
    p.armR[1] = blend(.06, -.25, drag);
    p.elbowR = blend(1.22 + .1 * flick, 2.36, drag);
    p.headRx += .05 * drag + .09 * exhale;
    p.armL[0] = blend(p.armL[0], .06, .8);
    p.armL[1] = blend(p.armL[1], -.15, .8);
    p.elbowL = blend(p.elbowL, .5, .8);
    return HABIT.CIGARETTE | HABIT.LEFT_POCKET;
  }
  const period = 7 + (seed % 9) * .9;
  const clock = t + phase * period;
  const n = Math.floor(clock / period);
  const u = clock - n * period;
  const kind = (seed + n * 7) % 6;
  if (kind === 2 || kind === 5) {
    // Hands settle into the front pockets for a while.
    const w = envelope(u, period * .7, .6);
    for (const [arm, side] of [[p.armL, -1], [p.armR, 1]]) {
      arm[0] = blend(arm[0], .07, w);
      arm[1] = blend(arm[1], .15 * side, w);
    }
    p.elbowL = blend(p.elbowL, .52, w);
    p.elbowR = blend(p.elbowR, .52, w);
    return w > .6 ? HABIT.LEFT_POCKET | HABIT.RIGHT_POCKET : 0;
  }
  const w = envelope(u, 2.4 + (seed % 3) * .5);
  if (w <= 0) return 0;
  if (kind === 0) {
    // Check the time on the left wrist.
    p.armL[0] = blend(p.armL[0], .5, w);
    p.armL[1] = blend(p.armL[1], .27, w);
    p.elbowL = blend(p.elbowL, 1.78, w);
    p.headRx -= .32 * w;
    p.headRy += .16 * w;
  } else if (kind === 1) {
    // Rub the back of the neck.
    const rub = Math.sin(t * 6.1) * .06;
    p.armR[0] = blend(p.armR[0], .88 + rub, w);
    p.armR[1] = blend(p.armR[1], .56, w);
    p.elbowR = blend(p.elbowR, 2.55 - rub, w);
    p.headRx -= .12 * w;
  } else if (kind === 3) {
    // Look round over a shoulder.
    const side = seed & 1 ? 1 : -1;
    p.headRy += side * .62 * w;
    p.torsoRy += side * .14 * w;
  } else if (capped) {
    // Touch the brim of the cap.
    p.armR[0] = blend(p.armR[0], 1.32, w);
    p.armR[1] = blend(p.armR[1], .16, w);
    p.elbowR = blend(p.elbowR, 2.42, w);
  } else {
    // Stretch the shoulders back.
    p.armL[0] -= .22 * w; p.armR[0] -= .22 * w;
    p.torsoRx += .06 * w; p.headRx += .08 * w;
  }
  return 0;
}

/** Talk with both hands: some speakers open the left hand too, on their own rhythm. */
export function chatHands(p, seed, t) {
  if ((seed >>> 3) % 3) return;
  const speaking = Math.max(0, Math.sin(1.27 * t));
  const beat = Math.sin(t * 4.3 + (seed & 63));
  p.armL[0] += speaking * (.3 + .12 * beat);
  p.armL[1] += speaking * .18;
  p.elbowL += speaking * (.85 + .2 * beat);
}
