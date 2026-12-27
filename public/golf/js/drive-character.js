// What makes each car feel like itself under the player's hands (vehicle.js with `assist`), and the slide a player
// can start, hold and catch. Everyone stepped without `assist` (traffic, police, ambulances) drives the plain tyre
// model of drive-tyres.js, which these numbers never touch. Pure: no DOM, no three.js, no clock, no randomness.
//
// A slide starts the way it does in a real car: the handbrake, too much throttle in a rear-drive car, or the weight
// thrown across (steer away, then in, off the power). Once the rear is out and the throttle is open, holding the wheel
// into the turn holds the slide at the car's own angle, half a stick holds a shallower one, letting the wheel go runs
// it straight again and steering against it catches it at once. Lifting off gives the car back to the plain model,
// which straightens it. So keys, a stick and a thumb do the same thing, and nobody has to balance opposite lock.
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const ramp = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/**
 * `grip`, `brake`, `pull`: shares of the vehicle table's tyre grip, brakes and engine. `lock`: how much of the
 * speed-limited steering there is, `steer`: how fast the wheel turns. `loose`: how far the throttle may break the driven
 * wheels away while cornering (1: never, traction control holds the line). `slide`: the angle (rad) a slide holds with
 * the wheel into it. `turn`: how quickly the body takes up and leaves that angle (1/s). `pace`: the speed (m/s) it
 * settles at with the wheel hard over: front drive washes off, rear and four-wheel drive carry it.
 * `carry`: share of the engine that still reaches the road in it, `power`: the share of that angle the throttle alone
 * brings on (the handbrake and a flick bring all of it).
 * `flick`: grip the rear gives up when the weight is thrown across or the driver lifts or brakes in a bend.
 * `lean`, `dive`: how far the body rolls and pitches on its springs, against its class's own (drive-dynamics.js).
 */
const BASE = { grip: 1.12, brake: 1.2, pull: 1, lock: 1.26, steer: 1.7, loose: 1, slide: .4, turn: 3.6, pace: 8, carry: .32, power: .6, flick: .1, lean: 1.15, dive: 1.15 };
const make = (over) => Object.freeze({ ...BASE, ...over });

export const CHARACTER = Object.freeze({
  // The family saloon: forgiving, pushes wide when overdriven, slides on the handbrake and washes the speed off.
  car: make({}),
  suv: make({ grip: 1.06, lock: 1.2, steer: 1.45, slide: .36, turn: 2.8, flick: .08, lean: 1.2, dive: 1.25, carry: .4, pace: 8 }),
  // Long, heavy at the front and empty at the back: slow to answer, then the tail comes round in a big lazy arc.
  pickup: make({ grip: 1.04, lock: 1.18, steer: 1.4, loose: 1.7, slide: .54, turn: 2.6, flick: .2, lean: 1.25, dive: 1.35, carry: .72, power: .75, pace: 11 }),
  truck: make({ grip: 1.05, brake: 1.15, lock: 1.15, steer: 1.4, slide: .3, turn: 1.8, flick: .04, lean: 1.2, dive: 1.2, carry: .56, pace: 8 }),
  police: make({ grip: 1.17, brake: 1.24, steer: 1.9, loose: 1.35, slide: .46, turn: 3.8, flick: .16, lean: 1.2, carry: .68, power: .5, pace: 13 }),
  coupe: make({ grip: 1.16, brake: 1.24, lock: 1.28, steer: 1.9, loose: 1.5, slide: .56, turn: 4.2, flick: .22, lean: 1.1, carry: .68, power: .6, pace: 15 }),
  // Light and short: the tail follows the wheel at once, and comes back as quickly.
  roadster: make({ grip: 1.14, brake: 1.22, lock: 1.32, steer: 2.05, loose: 1.45, slide: .62, turn: 5, flick: .3, lean: 1.6, dive: 1.3, carry: .72, power: .7, pace: 14 }),
  // Four driven wheels: drifts with all of them, keeps its speed, and is at home on gravel.
  rally: make({ grip: 1.14, brake: 1.24, lock: 1.32, steer: 2, loose: 1.6, slide: .5, turn: 4.6, flick: .34, lean: 1.4, dive: 1.3, carry: .76, power: .7, pace: 17 }),
  // Big engine, modest tyres, soft springs.
  muscle: make({ grip: 1.06, brake: 1.12, lock: 1.2, steer: 1.6, loose: 2.4, slide: .76, turn: 3, flick: .24, lean: 1.75, dive: 1.8, carry: .64, power: .8, pace: 11 }),
  // Old supercars: fast, and they let go sooner than new ones.
  classic: make({ grip: 1.08, lock: 1.24, steer: 1.45, loose: 1.7, slide: .6, turn: 4, flick: .28, lean: 1.2, carry: .6, power: .7, pace: 16 }),
  // New ones: glued down, sharp, a shallow slide that ends the moment you ask.
  super: make({ grip: 1.15, brake: 1.22, lock: 1.28, steer: 1.8, slide: .42, turn: 6, flick: .08, lean: .8, dive: .8, carry: .32, pace: 18 }),
  // Racing cars: no body movement at all, and nothing gentle about losing the rear.
  track: make({ grip: 1.18, brake: 1.24, lock: 1.3, steer: 1.9, slide: .3, turn: 8, flick: .04, lean: .35, dive: .35, carry: .24, pace: 22 }),
  electric: make({ grip: 1.1, brake: 1.22, lock: 1.26, steer: 1.7, loose: 1.3, slide: .44, turn: 4, flick: .1, lean: 1, carry: .48, pace: 14 }),
});

/** The everyday road models (vehicle-variants.js) against their kind. */
export const MODELS = Object.freeze({
  // The hot hatch of the car park: light, eager, and lifting off in a bend brings the tail round.
  hatchback: make({ grip: 1.18, brake: 1.24, pull: 1.12, lock: 1.36, steer: 2.3, slide: .5, turn: 5.2, flick: .42, lean: 1.35, dive: 1.25, carry: .44, pace: 10 }),
  midsize: make({ grip: 1.1, lock: 1.22, steer: 1.55, turn: 3.2, lean: 1.25, dive: 1.25 }),
  sedan2000: make({ grip: 1.04, brake: 1.1, pull: .92, lock: 1.2, steer: 1.45, slide: .44, turn: 3, flick: .16, lean: 1.5, dive: 1.45 }),
  smallcross: make({ grip: 1.08, pull: .95, lock: 1.24, steer: 1.6, turn: 3.2, lean: 1.4, dive: 1.3 }),
  evsedan: make({ grip: 1.12, brake: 1.22, pull: 1.4, steer: 1.75, loose: 1.2, slide: .4, turn: 3.8, lean: .9, dive: .9, pace: 10 }),
  crossover: make({ grip: 1.09, lock: 1.24, steer: 1.6, slide: .38, turn: 3.2, lean: 1.15, dive: 1.2 }),
  minivan: make({ grip: 1.02, pull: .92, lock: 1.14, steer: 1.3, slide: .34, turn: 2.4, flick: .06, lean: 1.35, dive: 1.4 }),
  offroad: make({ grip: 1.03, lock: 1.18, steer: 1.4, loose: 1.4, slide: .48, turn: 2.8, flick: .14, lean: 1.35, dive: 1.4, carry: .56, pace: 10 }),
  fullsize: make({ grip: 1.02, pull: 1.05, lock: 1.14, steer: 1.3, loose: 1.3, slide: .4, turn: 2.4, flick: .08, lean: 1.3, dive: 1.35, carry: .56, pace: 9 }),
  van: make({ grip: 1, pull: .9, lock: 1.14, steer: 1.3, loose: 1.3, slide: .4, turn: 2.2, flick: .1, lean: 1.35, dive: 1.3, carry: .56, pace: 8 }),
  lifted: make({ grip: 1, lock: 1.14, steer: 1.3, loose: 1.7, slide: .54, turn: 2.4, flick: .22, lean: 1.5, dive: 1.6, carry: .72, power: .75, pace: 11 }),
  pickup_mid: make({ grip: 1.08, pull: 1.06, lock: 1.22, steer: 1.6, loose: 1.6, slide: .54, turn: 3.2, flick: .22, lean: 1.2, dive: 1.3, carry: .72, power: .75, pace: 12 }),
});

const cache = new WeakMap();
/** The character of a handling spec: its own `style` (test cars), its road model, or its kind. */
export function characterOf(s, kind) {
  let c = cache.get(s);
  if (!c) cache.set(s, c = CHARACTER[s.style] ?? MODELS[s.variant] ?? CHARACTER[kind] ?? CHARACTER.car);
  return c;
}

export const SLIDE = Object.freeze({
  start: .15,   // rad of rear slip at which an open throttle takes the slide up
  begun: .085,  // ...when the handbrake or a flick was meant to start one
  stop: .05,    // and at which it is over
  speed: 4.2,   // m/s
  throttle: .12,
  wash: 16,      // how firmly a held slide finds its pace
  loose: .35,   // loose ground: this much more angle at the least grip
  sway: .4,     // s the weight takes to follow the wheel across
  throw: .55,   // s a full throw of it keeps the rear light
  kick: 14,     // rad/s² a full throw of the weight turns the body, per unit of `flick`
});

/** What `playerHold` hands to the tyre model, reused every step. */
export const HOLD = { strength: 0, aim: 0, rate: 0, spin: 0, scrub: 1, rear: 1, slack: 0, kick: 0 };

/**
 * One physics step of the player's say in the slide. Mutates `v.drift` (0..1, how far a slide is held), `v.meant` (whether
 * it was started on purpose), `v.sway` (where the weight is, -1..1) and `v.thrown` (how much of it was flung across) and
 * fills HOLD: `strength` 0..1; the rear slip angle to `aim` for at `rate` (1/s); `scrub`, the speed it costs (1 the
 * usual); `spin` 0..1, how far the throttle may break the driven wheels away; `rear`, the share of grip left at the
 * rear; `slack` (g), how much more yaw stability control lets through meanwhile; `kick` (rad/s²), the turn the weight gives.
 * @param {object} feel characterOf()
 * @param {{steer:number, throttle:number, braking:boolean, handbrake:boolean, grip:number}} d the driver's inputs and the
 *   ground's share of dry grip
 */
export function playerHold(v, feel, d, h) {
  const speed = v.speed, angle = speed > .5 ? Math.atan2(v.lat, speed) : 0, size = Math.abs(angle);
  const gas = d.braking ? 0 : clamp(d.throttle, 0, 1), side = Math.sign(angle);
  const into = -side * d.steer; // + steering the way the car is turning, - against the slide
  const was = v.drift || 0;
  const held = !d.handbrake && speed > SLIDE.speed && gas > SLIDE.throttle && size > (was ? SLIDE.stop : v.meant ? SLIDE.begun : SLIDE.start);
  let drift = was + clamp((held ? 1 : 0) - was, -6 * h, 10 * h);
  if (drift < 1e-3) drift = 0;
  if (v.drift !== drift) v.drift = drift;
  HOLD.strength = drift;
  if (d.handbrake && speed > SLIDE.speed) { if (v.meant !== 1) v.meant = 1; }
  else if (v.meant && !drift) v.meant = Math.max(0, v.meant - 2 * h);
  if (drift) {
    const most = feel.slide * (feel.power + (1 - feel.power) * (v.meant || 0)) * (.7 + .3 * gas) * (1 + SLIDE.loose * (1 - clamp(d.grip, 0, 1)));
    HOLD.aim = into > 0 ? side * most * into ** .8 : 0;
    // Into the slide, let go, or caught on opposite lock.
    HOLD.rate = feel.turn * (into > 0 ? 1 : .75 + .85 * -into);
  }
  // The weight follows the wheel a moment later. Steer the other way before it has, and it throws the rear out.
  const pace = ramp(8, 16, speed), sway = v.sway || 0;
  let next = sway + (d.steer * pace - sway) * (1 - Math.exp(-h / SLIDE.sway));
  if (Math.abs(next) < 1e-4) next = 0;
  if (v.sway !== next) v.sway = next;
  const turning = Math.abs(d.steer) * pace;
  const across = Math.max(0, -Math.sign(d.steer) * next) * Math.abs(d.steer) * (.3 + .7 * (1 - gas));
  const thrown = Math.max(across, (v.thrown || 0) - h / SLIDE.throw);
  if (thrown !== (v.thrown || 0)) v.thrown = thrown;
  const lift = gas < .05 ? clamp(-(v.axleLoad || 0) / 6, 0, 1) : 0; // weight on the nose
  const loss = turning * Math.min(1, 1.4 * thrown + .35 * lift);
  if (thrown > .3 && feel.flick > .15 && v.meant !== 1) v.meant = 1;
  HOLD.kick = Math.sign(d.steer) * SLIDE.kick * feel.flick * turning * Math.min(1, thrown);
  HOLD.rear = 1 - feel.flick * loss;
  HOLD.spin = Math.max(drift, ramp(.35, .9, Math.abs(d.steer)) * ramp(.5, .95, gas));
  HOLD.slack = 4 * feel.flick * loss;
  // Quicker than its pace the slide costs more speed; slower, the engine pulls the car through it.
  HOLD.scrub = 1 + drift * clamp(SLIDE.wash * (Math.abs(speed) / feel.pace - 1), -2.4, 2);
  return HOLD;
}

/**
 * Corner help. On keys the wheel is either straight or hard over and the throttle open or shut, and a car that is too
 * quick for a corner only runs wide: the speed-limited steering (vehicle.js steerLimit) asks for no more than the tyres
 * hold, and the engine goes on pulling all the way round. So with the foot down and the wheel held hard over through
 * more of a turn than a lane change makes, on grip and with no slide meant, the front tyres plough: the speed washes
 * off towards the speed this car takes a street corner at, and the engine eases until it is there. A driver who lifts,
 * feeds the throttle in, brakes, pulls the handbrake or steers with half a stick is driving the corner himself, and
 * nothing changes; nor does it below that speed.
 */
export const CORNER = Object.freeze({
  radius: 11,   // m: the turn a street corner has room for
  use: .8,      // share of the tyres' grip a held corner works at
  from: .7,     // share of the lock the wheel is held at: none of it below this...
  to: .92,      // ...all of it from here
  foot: .65,    // and of the throttle: none of it up to here, all of it from .9
  lane: .1,     // rad the car has turned with the wheel held over before any of it: a tap, a lane change...
  turn: .26,    // ...and from where it is a corner
  off: .2,      // s to let go of it
  wash: 16,     // m/s² lost per corner speed the car is too quick by...
  most: 10,     // ...and the most, m/s²
  ease: .1,     // the engine eases from this share below the corner speed to this share above it
  slide: .3,    // ...and this much later in a car whose throttle is meant to break the rear away (`loose` 2.4)
});

/** The speed (m/s) at which this car's tyres take a street corner, on ground with `grip` of a dry road's. */
export function cornerSpeed(s, feel, grip = 1) {
  return Math.sqrt(CORNER.use * s.grip * feel.grip * clamp(grip, .2, 1) * CORNER.radius);
}

/** What `cornerHelp` hands to vehicle.js, reused every step. */
export const HELP = { ease: 0, scrub: 0 };

/**
 * One physics step of the corner help. Mutates `v.plough` (the turn, rad and signed like the wheel, made with the foot
 * down and the wheel held hard over) and fills HELP: `ease`, the share of the engine's pull taken away, and `scrub`, the
 * speed (m/s²) the front tyres plough off. Returns null when there is none of either.
 * @param {object} s the vehicle's handling spec @param {object} feel characterOf()
 * @param {{steer:number, throttle:number, braking:boolean, handbrake:boolean, grip:number}} d as for playerHold
 */
export function cornerHelp(v, s, feel, d, h) {
  const was = v.plough || 0, side = Math.sign(d.steer);
  const asked = d.handbrake || d.braking || v.drift || v.meant || !(v.speed > 0) ? 0
    : ramp(CORNER.from, CORNER.to, Math.abs(d.steer)) * ramp(CORNER.foot, .9, d.throttle);
  // Held the same way it counts the turn made; let go, lifted or thrown the other way, it is given back.
  let now = asked > 0 && was * side >= 0
    ? side * Math.min(CORNER.turn, Math.abs(was) + asked * Math.abs(v.yawRate || 0) * h)
    : Math.sign(was) * Math.max(0, Math.abs(was) - CORNER.turn * h / CORNER.off);
  if (Math.abs(now) < 1e-5) now = 0;
  if (now !== was) v.plough = now;
  const share = asked * ramp(CORNER.lane, CORNER.turn, Math.abs(now));
  if (!share) return null;
  const over = v.speed / cornerSpeed(s, feel, d.grip) - 1, free = CORNER.slide * clamp((feel.loose - 1) / 1.4, 0, 1);
  HELP.ease = share * ramp(free - CORNER.ease, free + CORNER.ease, over);
  HELP.scrub = over > 0 ? share * Math.min(CORNER.most, CORNER.wash * over) : 0;
  return HELP.ease || HELP.scrub ? HELP : null;
}
