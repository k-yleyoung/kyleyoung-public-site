// Small idle habits for standing townspeople, layered over street-gestures.js. Pure: no DOM, no
// three.js; the clock comes in as `t`. Each person repeats their own habits on their own period:
// checking a watch, rubbing the neck, settling hands into pockets, looking round, touching a cap
// brim, and (for some) smoking. Angles follow people.js: arm = [swing forward, out to the side].

/** Flags returned by idleHabit(). */
export const HABIT = Object.freeze({ CIGARETTE: 1, LEFT_POCKET: 2, RIGHT_POCKET: 4 });

export function wearsWatch(seed) {
  return (seed >>> 9) % 5 < 2;
}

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
  if (kind === 0 && wearsWatch(seed)) {
    // Roll the dial toward the eyes on the way up, look back up before
    // lowering the elbow. Let a stronger glance toward a passerby win.
    const free = 1 - ease((Math.abs(p.headRy) - .25) * 3);
    const lift = w * free;
    const read = free * envelope(u - .28, 1.76 + (seed % 3) * .5, .33);
    p.armL[0] = blend(p.armL[0], 1.06, lift);
    p.armL[1] = blend(p.armL[1], .25, lift);
    p.elbowL = blend(p.elbowL, 1.13, lift);
    p.wristTurn = -1.56 * lift;
    p.headRx = blend(p.headRx, -.55, read);
    p.headRy = blend(p.headRy, .26, read);
  } else if (kind === 1) {
    // Rub the back of the neck.
    const rub = Math.sin(t * 6.1) * .06;
    p.armR[0] = blend(p.armR[0], .88 + rub, w);
    p.armR[1] = blend(p.armR[1], .56, w);
    p.elbowR = blend(p.elbowR, 2.55 - rub, w);
    p.headRx -= .12 * w;
  } else if (kind === 3) {
    // The head leads, then the shoulders catch up. Only move the torso
    // a little so the feet can stay planted.
    const side = seed & 1 ? 1 : -1;
    const turn = envelope(u - .19, 2.2 + (seed % 3) * .5, .58);
    p.headRy += side * (.72 * w - .1 * turn);
    p.torsoRy += side * .14 * turn;
  } else if (kind === 4 && capped) {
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

// Street partners spawn with consecutive IDs and share a 9–12 second
// countdown, including across snapshot handoffs. Their personal animation
// clocks differ, so use those only for individual movement between beats.
const TURNS = [0, 1.95, 4.7, 5.95, 7.85, 10.15, 12];

/** Replace the generic chat loop with a conversational turn, leaving the legs planted. */
export function chatHands(p, s, seed, t, umbrella, still) {
  const reach = .72 + ((seed >>> 4) & 7) * .04;
  const bag = s.anim === 'carry-chat';
  // A neutral pose between turns. Keep both hands outboard of the torso.
  p.headRy = p.torsoRy = p.headRoll = p.torsoRx = 0;
  p.headRx = -.025;
  p.armR[0] = p.armL[0] = .055;
  p.armR[1] = .11;
  p.armL[1] = -.11;
  p.elbowR = .34 * reach;
  p.elbowL = .27 * reach;
  if (still) return;

  let u, length, speaker;
  if (Number.isFinite(s.chatRemaining)) {
    const clock = Math.max(0, Math.min(12, 12 - s.chatRemaining));
    let turn = 0;
    while (turn + 2 < TURNS.length && clock >= TURNS[turn + 1]) turn++;
    u = clock - TURNS[turn];
    length = TURNS[turn + 1] - TURNS[turn];
    speaker = (s.id & 1) === (turn & 1);
  } else {
    // Background actors without partners keep the portrait's sin(1.27*t) cadence.
    length = Math.PI / 1.27;
    u = t % length;
    speaker = Math.sin(1.27 * t) > 0;
  }
  const focus = 1 - ease(s.greeting || 0);
  const phrase = envelope(u, length, .32) * focus;
  const accent = envelope(u - .17, .53, .24);
  const follow = length > 1.7 ? envelope(u - length * .57, .52, .24) : 0;
  const side = seed & 16 ? 1 : -1;
  if (!speaker) {
    // Glance down toward the first gesture, then acknowledge it with a
    // delayed nod. Some listeners give a quieter second nod at the handoff.
    const delay = .49 + ((seed >>> 8) & 3) * .035;
    const nod = envelope(u - delay, .4, .19)
      + (length > 1.7 && (seed & 2) ? .63 * envelope(u - length + .63, .32, .16) : 0);
    p.listening = phrase * (.57 + .43 * nod);
    p.headRx -= phrase * (.036 * accent + .145 * nod);
    p.headRoll += side * phrase * (.067 - .035 * nod);
    p.torsoRx -= .04 * p.listening;
    p.torsoRy += side * .043 * phrase;
    return;
  }

  // The hand begins to rise before the mouth opens. Leave air between
  // clauses and let the forearm settle ahead of the partner's reply.
  const pause = length > 2 ? envelope(u - length * .42, .29, .13) : 0;
  p.speech = envelope(u - .13, length - .29, .14) * (1 - .94 * pause) * focus;
  const beat = phrase * (.48 + .52 * accent + .35 * follow);
  const left = umbrella || (!bag && (seed >>> 3) % 5 === 0);
  const direction = left ? -1 : 1;
  p.torsoRx -= .051 * beat;
  p.torsoRy -= direction * .091 * beat;
  p.headRx += phrase * (.037 - .085 * accent - .06 * follow);
  p.headRy += direction * (.062 * beat + .099 * pause * focus);
  if (bag && umbrella) return;
  const lift = reach * beat;
  const arm = left ? p.armL : p.armR;
  arm[0] += .39 * lift;
  arm[1] += direction * (.17 * lift + .08 * follow * phrase);
  if (left) p.elbowL += 1.12 * lift;
  else p.elbowR += 1.12 * lift;
  if (!bag && !umbrella && (seed & 4)) {
    const echo = .45 * lift * (1 - .45 * accent);
    const other = left ? p.armR : p.armL;
    other[0] += .29 * echo;
    other[1] -= direction * .16 * echo;
    if (left) p.elbowR += echo;
    else p.elbowL += echo;
  }
}
