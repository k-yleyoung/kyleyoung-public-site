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
  wash: 3,      // how firmly a held slide finds its pace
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
