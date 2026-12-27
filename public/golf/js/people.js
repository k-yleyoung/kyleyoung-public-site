// Original townspeople drawn as instanced body parts.
import * as THREE from 'three';
import { createPortraits } from './portrait-detail.js';
import { StreetAccessories } from './street-accessories.js';
import { StreetOutfits } from './street-outfits.js';
import { CivilianShirts } from './civilian-shirts.js';
import { StreetProps, streetMotion, streetSeed, waveHello } from './street-gestures.js';
import { dressCards, dressMaterial } from './person-material.js';
import { faceGenes } from './npc-face.js';
import { strandTexture } from './npc-hair.js';
import { handGeometry } from './npc-hands.js';
import { HAIRCUTS, hairColour, haircut } from './appearance.js';
import { startFall, fallPose, punchPose, staggerPose } from './impact-motion.js';
import { ARMORY_STYLES, HAND_GRIP, heldArmoryModel, ARMORY_PARTS, ARMORY_PART_KEYS, partPose } from './armory-models.js';
import { gunArms } from './combat-gun-motion.js';
import { shadeOutdoorInstances } from './canopy-shadows.js';
import { advanceGait, ANKLE_Y, gaitState, HIP_X, HIP_Y, SEATING, SHIN, softMin, solveLeg, stanceShare, stepFeet, THIGH } from './person-gait.js';
import { skatePose } from './rink-stride.js';
import { advanceMotion, applyMotion, motionState } from './human-motion.js';
import { PoliceUniform, UNIFORM_CAP, UNIFORM_SHIRT, UNIFORM_TROUSERS, uniformColour } from './npc-uniform.js';
import { bodyPose, crouchPose } from './human-body.js';
import { hurtPose } from './gore-pose.js';
import { UPPER_ARM, headGeometry, hairGeometry, cutGeometry, torsoGeometry, cigarette,
  upperArmGeometry, forearmGeometry, shoppingBag, thighGeometry, shinGeometry, shoeGeometry } from './person-shapes.js';
import { BARE, FABRIC, LONG_SLEEVE, SHORT_SLEEVE, chillFor, dressZone, physique, wardrobe } from './npc-wardrobe.js';
import { HABIT, idleHabit } from './npc-habits.js';
import { vegUniforms } from './veg-uniforms.js';
import { rainPose, rainWeight } from './pedestrian-weather.js';
import { uploadPrefix } from './upload-prefix.js';

/** Palettes indexed by a person's `look: [skin, top, bottom, hair]`. */
export const LOOKS = {
  skin: [0xf0cdb3, 0xe2b496, 0xc99674, 0xa47a5c, 0x7e5a44, 0x593f31],
  top: [0x2f5d9e, 0xb8382f, 0xe8e4da, 0x3c7a46, 0x2a2d33, 0xd9a53a, 0x7a4f8f, 0x8c939c, 0x1f7a7a, 0xd66f8f],
  bottom: [0x2c3e5c, 0x23262b, 0x6b5a45, 0xb7a684, 0x51565e, 0x3d4a33],
  hair: HAIRCUTS.flatMap(() => [0x1d1612, 0x3b2617, 0x6e4a2a, 0xc9a56b, 0x9a9a96]),
};

// Skeleton (metres, standing, feet on y = 0, facing -Z).
const SHOULDER_Y = 0.49; // above the hip centre
// Shoulder joints at an adult's measured breadth, players included. phone-hand.js reads the drawn
// right forearm from people.forearmJoint rather than rebuilding the arm from this width.
const SHOULDER_X = 0.19;
const NECK_Y = 0.56;
const SOCKS = new THREE.Color(0xe4e2dc);
const UPRIGHT = new Set(['idle', 'walk', 'chat', 'browse', 'watch-traffic']);
const TAU = Math.PI * 2;

const LOOSE = Object.freeze({ reloadProgress: 0, gun: null }); // a weapon at rest (partPose)
const ARMORY_MODELS = [...Object.keys(ARMORY_STYLES), ...ARMORY_PART_KEYS]; // guns, then their moving parts (slides, bolts, magazines)
const NO_PARTS = [];
const BODY_ATTRS = ['aBody', 'aCloth'];
const EXPRESSION_ATTRS = [...BODY_ATTRS, 'aExpression'];

// Townspeople normally keep both their palette and their place in a batch.
// Compare the final active prefix because LOD switches, outfit edits and
// changing uniforms can all reshuffle slots even when the crowd is unchanged.
// Three's WebGPU backend uploads DynamicDrawUsage unconditionally, so these
// attributes use versioned updates. Joint matrices remain streaming buffers.
const previousValues = new WeakMap();
function updateInstances(attr, instances) {
  const length = instances * attr.itemSize;
  const values = attr.array;
  let prev = previousValues.get(attr);
  if (!prev) {
    prev = { values: new Float32Array(values.length), length: 0 };
    previousValues.set(attr, prev);
  }
  let i = 0;
  const shared = Math.min(length, prev.length);
  while (i < shared && values[i] === prev.values[i]) i++;
  prev.length = length;
  if (i === length) return;
  for (; i < length; i++) prev.values[i] = values[i];
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, length);
  attr.needsUpdate = true;
}

// Shoe pitch per foot for poses that put the feet flat (or the rear toes) on the ground.
const PLANT_FLAT = [0, 0];
const PLANT_KNEEL = [0, -1.25];
// Street reactions and police stances that keep both soles planted for contact shadows.
const PLANTED = new Set(['chat', 'browse', 'idle', 'hands-up', 'gawk', 'phone-call', 'cower', 'kneel']);

/** A pose: angles in radians, offsets in metres. Reused for every person. */
function newPose() {
  return { bodyY: 0, bodyRx: 0, bodyRy: 0, twistL: 0, twistR: 0, torsoRx: 0, torsoRy: 0, headRx: 0, headRy: 0,
    armL: [0, 0], armR: [0, 0], elbowL: 0, elbowR: 0, legL: [0, 0, 0], legR: [0, 0, 0], kneeL: 0, kneeR: 0, bodyRz: 0, saddle: false,
    feet: [{}, {}] };
}

/**
 * Lower someone standing in front of a street seat onto it: `e` runs 0 standing to 1 seated. The feet stay where
 * they stood (a stool's lift to its footrail) while the hips travel back and down.
 */
function seatPose(p, e, kind, scale, planted, prop) {
  const { h, out, rail } = SEATING[kind], to = (a, b) => a + (b - a) * e, lean = Math.sin(Math.PI * e);
  p.bodyY = to(p.bodyY, (h + .1) / scale - HIP_Y);
  p.torsoRx = to(p.torsoRx, .02) - .5 * lean;
  p.headRx += .3 * lean;
  p.torsoRy *= 1 - .6 * e; p.roll *= 1 - e; p.headRoll *= 1 - .5 * e;
  if (!prop) { p.armR[0] = to(p.armR[0], .13); p.armR[1] = to(p.armR[1], -.01); p.elbowR = to(p.elbowR, .8); }
  p.armL[0] = to(p.armL[0], .1); p.armL[1] = to(p.armL[1], .02); p.elbowL = to(p.elbowL, .84);
  for (let side = 0; side < 2; side++) {
    const foot = p.feet[side], sign = side ? 1 : -1;
    if (!planted) { foot.x = foot.forward = foot.shoePitch = foot.shoeYaw = foot.toe = 0; foot.y = ANKLE_Y; }
    foot.forward = rail ? to(foot.forward, .3) : foot.forward + out / scale * e;
    foot.x = to(foot.x, sign * .015);
    foot.y += rail / scale * e;
    solveLeg(foot, HIP_Y + p.bodyY);
    const leg = side ? p.legR : p.legL;
    leg[0] = foot.thigh; leg[1] = foot.roll;
    if (side) p.kneeR = foot.knee; else p.kneeL = foot.knee;
  }
  p.plant = PLANT_FLAT;
}

const LOW_SEAT = { thigh: 1.6, knee: .3 }; // legs out ahead in a low car, above its floor
/**
 * Getting into or out of a car (vehicle-boarding.js): `e` runs 0 on the feet to 1 at the wheel. The hips go in
 * first, the back bends and the head ducks under the roof last.
 */
function boardPose(p, e, side, low) {
  const to = (a, b) => a + (b - a) * e, duck = Math.sin(Math.PI * e);
  p.bodyY = to(p.bodyY, -HIP_Y + .1);
  p.torsoRx = to(p.torsoRx, .06) - .62 * duck; p.torsoRy *= 1 - e;
  p.roll = to(p.roll, 0) - .3 * side * duck;
  p.headRx = to(p.headRx, 0) + .12 * duck; p.headRy *= 1 - e; p.headRoll *= 1 - e;
  p.armL[0] = to(p.armL[0], .75); p.armR[0] = to(p.armR[0], .75); p.armL[1] = to(p.armL[1], -.05); p.armR[1] = to(p.armR[1], .05);
  p.elbowL = to(p.elbowL, .55); p.elbowR = to(p.elbowR, .55);
  // The leg by the door is the last one in.
  const last = e * e;
  for (let n = 0; n < 2; n++) {
    const leg = n ? p.legR : p.legL, u = (n ? 1 : -1) === side ? last : 1 - (1 - e) * (1 - e);
    leg[0] += ((low ? LOW_SEAT.thigh : 1.5) - leg[0]) * u; leg[1] += ((n ? .08 : -.08) - leg[1]) * u;
    const knee = low ? LOW_SEAT.knee : .7;
    if (n) p.kneeR += (knee - p.kneeR) * u; else p.kneeL += (knee - p.kneeL) * u;
    p.feet[n].shoePitch += (.8 - p.feet[n].shoePitch) * u; p.feet[n].shoeYaw *= 1 - u; p.feet[n].toe *= 1 - u;
  }
}

/** Palette entry for an index, wrapping and tolerating missing values. */
const GREYING = new THREE.Color(0x8c8a86);
function pick(list, idx) { return list[((Number.isInteger(idx) ? idx : 0) % list.length + list.length) % list.length]; }

/** Fill `p` for an animation at clock `t` (seconds). */
function pose(p, anim, t, look, carrying = false) {
  p.bodyY = 0; p.bodyRx = 0; p.torsoRx = 0; p.torsoRy = 0; p.headRx = 0; p.headRy = 0;
  p.roll = p.headRoll = 0; p.plant = null; p.phone = false;
  p.bodyRy = p.twistL = p.twistR = 0; p.shift = p.legTwist = p.ankle = null; // the pelvis's own turn and the upper arms' roll (golfer.js)
  p.armL[0] = 0.02; p.armL[1] = -0.08; p.armR[0] = 0.02; p.armR[1] = 0.08; p.elbowL = 0.12; p.elbowR = 0.12;
  p.legL[0] = 0; p.legL[1] = -0.02; p.legR[0] = 0; p.legR[1] = 0.02; p.kneeL = 0.03; p.kneeR = 0.03;
  p.legL[2] = p.legR[2] = p.bodyRz = 0; p.saddle = false; // astride a leaning bike (bike-pose.js)
  switch (anim) {
    case 'chat': {
      // Let speakers trade emphasis, with occasional nods and a weight shift.
      const phrase = Math.max(0, Math.sin(t * 1.27));
      const beat = Math.sin(t * 5.4);
      p.headRx = -.035 + .082 * beat * (1 - phrase);
      p.headRy = .12 * Math.sin(t * 1.56);
      p.torsoRy = .11 * Math.sin(t * 1.14);
      p.armR[0] = .1 + phrase * (.31 + .16 * beat);
      p.armR[1] = .15 + phrase * .31;
      p.elbowR = .46 + phrase * (.82 - .16 * beat);
      p.armL[0] = .16 - .13 * beat;
      p.elbowL = .48 + .36 * phrase;
      p.legL[1] = -.09;
      p.legR[1] = .07;
      break;
    }
    case 'browse': {
      const glance = Math.sin(t * .93);
      p.headRy = .36 * glance;
      p.headRx = .13 * Math.sin(t * 1.19) - .05;
      p.torsoRy = .1 * glance;
      p.armL[0] = .16; p.elbowL = .71;
      p.armR[0] = .21; p.armR[1] = -.13; p.elbowR = .96;
      break;
    }
    case 'watch-traffic': {
      const glance = Math.sin(t * 2.4);
      p.headRy = 0.37 * glance;
      p.torsoRy = 0.09 * glance;
      p.headRx = -0.04;
      p.armL[1] = -0.14; p.armR[1] = 0.14;
      break;
    }
    case 'repair-bike': {
      const bend = Math.min(t * 4, 1);
      const work = Math.sin(t * 14) * bend;
      p.bodyY = -0.14 * bend;
      p.torsoRx = -0.39 * bend;
      p.headRx = -0.25 * bend;
      p.legL[0] = p.legR[0] = 0.52 * bend;
      p.kneeL = p.kneeR = 1.05 * bend;
      p.armL[0] = 0.55 + 0.10 * work;
      p.armR[0] = 0.57 - 0.14 * work;
      p.elbowL = p.elbowR = 0.65;
      break;
    }
    case 'hands-up': {
      // Held at gunpoint: elbows out at shoulder height, palms forward, a nervous tremble.
      const shake = .032 * Math.sin(t * 9.3) + .018 * Math.sin(t * 5.1);
      p.armL[0] = 1.42 + shake; p.armL[1] = -1.3;
      p.armR[0] = 1.42 - shake; p.armR[1] = 1.3;
      p.elbowL = 1.66 + shake; p.elbowR = 1.66 - shake;
      p.torsoRx = .05; p.headRx = -.07 + .03 * Math.sin(t * 1.7); p.headRy = .06 * Math.sin(t * .9);
      p.legL[1] = -.07; p.legR[1] = .07;
      break;
    }
    case 'cower': {
      // Crouched low facing away, arms wrapped over the head, trembling.
      const tremble = .035 * Math.sin(t * 11.3);
      p.bodyY = -.53;
      p.legL[0] = p.legR[0] = 1.7; p.legL[1] = -.17; p.legR[1] = .17;
      p.kneeL = p.kneeR = 2.25;
      p.torsoRx = -.6 + tremble * .4; p.headRx = -.5;
      p.armL[0] = 2.5; p.armR[0] = 2.5; p.armL[1] = -.38; p.armR[1] = .38;
      p.elbowL = 2.25 + tremble; p.elbowR = 2.25 - tremble;
      p.plant = PLANT_FLAT;
      break;
    }
    case 'phone-call': {
      // Phone at the right ear, the other forearm across the waist, talking and watching.
      const talk = Math.sin(t * 1.9);
      p.armR[0] = .34; p.armR[1] = .5; p.elbowR = 2.45;
      p.armL[0] = .34; p.armL[1] = .36; p.elbowL = 1.5;
      p.headRoll = .11; p.headRx = -.04 + .04 * talk; p.headRy = .1 * Math.sin(t * .7);
      p.torsoRy = .05 * talk; p.legL[1] = -.1; p.legR[1] = .05;
      p.phone = true;
      break;
    }
    case 'gawk': {
      // Staring at an incident: a hand over the mouth, or both hands on the head.
      const v = carrying ? 1 : ((look?.[0] ?? 0) + (look?.[2] ?? 0)) % 2;
      const shake = Math.sin(t * 2.3) * Math.max(0, Math.sin(t * .45));
      p.headRy = .17 * shake; p.headRx = -.06;
      p.legL[1] = -.1; p.legR[1] = .08;
      if (v) {
        p.armR[0] = .58; p.armR[1] = -.24; p.elbowR = 2.3;
        p.armL[0] = .3; p.armL[1] = .38; p.elbowL = 1.5;
      } else {
        p.armL[0] = 2.25; p.armL[1] = -.55; p.elbowL = 2.2;
        p.armR[0] = 2.25; p.armR[1] = .55; p.elbowR = 2.2;
        p.torsoRx = .04;
      }
      break;
    }
    case 'kneel': {
      // Down on the right knee behind cover, left foot planted forward.
      p.bodyY = -.385;
      p.legL[0] = 1.45; p.kneeL = 1.45; p.legL[1] = -.12;
      p.legR[0] = .05; p.kneeR = 1.55; p.legR[1] = .1;
      p.torsoRx = -.06;
      p.plant = PLANT_KNEEL;
      break;
    }
    case 'jump':
      p.legL[0] = 0.75; p.legR[0] = 0.35; p.kneeL = 1.15; p.kneeR = 0.85;
      p.armL[0] = 0.6; p.armR[0] = 0.6; p.armL[1] = -0.45; p.armR[1] = 0.45; p.elbowL = 0.6; p.elbowR = 0.6;
      p.torsoRx = -0.08;
      break;
    case 'fall': {
      const w = Math.sin(t * 8);
      p.armL[0] = 2.0 + 0.4 * w; p.armR[0] = 2.0 - 0.4 * w; p.armL[1] = -0.9; p.armR[1] = 0.9; p.elbowL = 0.4; p.elbowR = 0.4;
      p.legL[0] = 0.4 + 0.3 * Math.sin(t * 7); p.legR[0] = 0.4 - 0.3 * Math.sin(t * 7); p.legL[1] = -0.15; p.legR[1] = 0.15;
      p.kneeL = 0.7; p.kneeR = 0.7; p.torsoRx = 0.1;
      break;
    }
    case 'swim': {
      // Face down along the heading, back at the water line (y), head lifted; freestyle roll and flutter kick.
      const ph = t * 0.72 * TAU;
      const roll = Math.sin(ph);
      p.bodyRx = -(Math.PI / 2 - 0.18);
      p.bodyY = -HIP_Y - 0.12;
      p.headRx = 0.62;
      p.headRy = -0.14 * roll;
      p.torsoRy = 0.32 * roll;
      p.roll = 0.18 * roll;
      p.armL[0] = ph % TAU; p.armR[0] = (ph + Math.PI) % TAU; p.armL[1] = -0.16; p.armR[1] = 0.16;
      p.elbowL = 0.32 + 0.72 * Math.max(0, Math.sin(ph));
      p.elbowR = 0.32 + 0.72 * Math.max(0, -Math.sin(ph));
      p.legL[0] = 0.24 * Math.sin(ph * 3); p.legR[0] = -0.24 * Math.sin(ph * 3); p.kneeL = 0.24; p.kneeR = 0.24;
      break;
    }
    case 'sit':
    case 'passenger': {
      // Both poses share the seat cushion. Only the driver's hands reach forward to the wheel.
      const passenger = anim === 'passenger';
      p.bodyY = -HIP_Y + 0.1; p.torsoRx = passenger ? 0.03 : 0.06;
      p.legL[0] = 1.5; p.legR[0] = 1.5; p.legL[1] = -0.08; p.legR[1] = 0.08; p.kneeL = 0.7; p.kneeR = 0.7;
      p.armL[0] = p.armR[0] = passenger ? 0.20 : 0.75;
      p.armL[1] = -0.05; p.armR[1] = 0.05;
      p.elbowL = p.elbowR = passenger ? 0.78 : 0.55;
      break;
    }
    case 'down': {
      // Lying on the back, at rest. Small variation per person so a crowd does not look cloned.
      const v = ((look?.[0] ?? 0) + (look?.[1] ?? 0)) % 3;
      p.bodyRx = Math.PI / 2; p.bodyY = -HIP_Y + 0.12;
      p.armL[0] = 0.1; p.armR[0] = 0.15 * v; p.armL[1] = -0.5 - 0.15 * v; p.armR[1] = 0.6; p.elbowL = 0.3; p.elbowR = 0.5;
      p.legL[1] = -0.12; p.legR[1] = 0.1 + 0.05 * v; p.kneeL = 0.15 * v; p.kneeR = 0.1;
      p.headRx = -0.1;
      break;
    }
    default: { // idle, stand
      const b = Math.sin(t * 1.65);
      const sway = Math.sin(t * 0.58);
      p.armL[0] = 0.03 + 0.03 * b; p.armR[0] = 0.03 - 0.03 * b;
      p.elbowL = 0.18 + 0.03 * b; p.elbowR = 0.18 - 0.03 * b;
      p.kneeL = 0.05; p.kneeR = 0.04;
      p.torsoRx = 0.015 * b;
      p.headRy = 0.06 * sway;
    }
  }
}

// A two-step with weight over the outside leg and a small lift on the
// opposite foot. Use the same ankle targets and leg solver as walking.
function dancePose(p, beat) {
  const sway=Math.sin(Math.PI*beat), pulse=Math.cos(TAU*beat), hips=.12*sway;
  p.bodyY=-.084-.044*pulse;
  for(let side=0;side<2;side++){
    const foot=p.feet[side], sign=side?1:-1, lift=Math.max(0,-sway*sign);
    foot.x=.084*sign-hips;
    foot.y=ANKLE_Y+.108*lift;
    foot.forward=.036*sign+.104*lift;
    foot.shoePitch=.13*lift;
    solveLeg(foot,HIP_Y+p.bodyY);
    const leg=side?p.legR:p.legL;
    leg[0]=foot.thigh; leg[1]=foot.roll;
    if(side)p.kneeR=foot.knee; else p.kneeL=foot.knee;
    const arm=side?p.armR:p.armL;
    arm[0]=.59+.52*sign*sway;
    arm[1]=sign*(.55+.33*lift);
  }
  p.elbowR=.91+.36*pulse; p.elbowL=.91-.36*pulse;
  p.torsoRy=.42*sway; p.torsoRx=.065*pulse;
  p.headRy=-.29*sway; p.headRx=.068*pulse;
  p.roll=.087*sway; p.headRoll=-.05*sway;
  return hips;
}

const STAND = { rest: { width: 0, stagger: 0, toe: 0 }, balance: 0, width: 0.05 };

function locomotionPose(p, anim, gait, heading, scale, floorAt, balance = 0, relaxed = false, wetStep = 0, wide = 0) {
  const { feet } = p;
  const { weight, run } = gait;
  const sprint = gait.sprint ?? 0;
  // A relaxed stand has one foot a little ahead, toes out; armed or on guard the feet stay square.
  STAND.rest.width = relaxed ? 0.14 + wide : 0.115;
  STAND.rest.stagger = relaxed ? 0.065 : 0;
  STAND.rest.toe = relaxed ? 0.15 : 0.08;
  STAND.balance = balance;
  STAND.width = 0.052 + wide - 0.022 * run;
  const st = stepFeet(feet, gait, heading, scale, floorAt, STAND);
  // A softer knee and flatter toe-off on wet ground. The contact points,
  // step length, step clock and floor samples are unchanged.
  const caution = wetStep * weight;
  if (caution) {
    feet[0].shoePitch *= 1 - .24 * caution;
    feet[1].shoePitch *= 1 - .24 * caution;
  }
  // The hips ride over each planted leg like a pendulum, and sink onto it at a run.
  const S = stanceShare(gait);
  const sink = (0.022 * run + 0.012 * sprint) * (1 + Math.cos(TAU * 2 * (gait.phase - S * 0.5))) * weight;
  const ideal = HIP_Y + 0.004 - 0.002 * (1 - weight) - 0.02 * run - sink;
  const reach = softMin(feet[0].hipLimit, feet[1].hipLimit, 0.03);
  // Kerbs and stairs: the drawn body rises and falls over a step smoothly. Its place in the world
  // is the simulation's own.
  const dt = Math.min(0.24, Math.max(0, gait.time - (st.at ?? gait.time)));
  st.at = gait.time;
  if (Math.abs(st.floor - gait.y) < 0.45) st.floor += (gait.y - st.floor) * (1 - Math.exp(-(13 + 12 * run) * dt));
  else st.floor = gait.y;
  let hip = softMin(reach, ideal + (st.floor - gait.y) / scale, 0.02);
  // Toe-off releases the hips upward over a few frames rather than at once.
  if (hip > st.hip) hip = st.hip + (hip - st.hip) * (1 - Math.exp(-(18 + 10 * run) * dt));
  st.hip = hip;
  hip -= 0.016 * caution;
  solveLeg(feet[0], hip);
  solveLeg(feet[1], hip);
  p.bodyY = hip - HIP_Y;
  p.legL[0] = feet[0].thigh; p.legL[1] = feet[0].roll; p.kneeL = feet[0].knee;
  p.legR[0] = feet[1].thigh; p.legR[1] = feet[1].roll; p.kneeR = feet[1].knee;

  // Arms counter the legs from the shoulder, the elbow closing as each swings forward.
  const stride = Math.cos((gait.phase - 0.055) * TAU);
  const pace = Math.min(1, 0.45 + 0.4 * (gait.speed ?? 0));
  const arm = stride * weight * (0.34 * pace + 0.42 * run + 0.26 * sprint) * gait.forward;
  p.armL[0] -= arm - (0.02 - 0.1 * run) * weight;
  p.armR[0] += arm + (0.02 - 0.1 * run) * weight;
  // Natural cross-body arm drive when running fast, plus outward clearance on sidestep.
  const tuck = (0.05 + 0.04 * run + 0.07 * sprint) * weight * Math.max(0, gait.forward);
  p.armL[1] += tuck * Math.max(0, -stride) - 0.19 * Math.abs(gait.side) * weight;
  p.armR[1] -= tuck * Math.max(0, stride) - 0.19 * Math.abs(gait.side) * weight;
  p.elbowL += (0.02 + 1.08 * run + 0.38 * sprint + 0.3 * Math.max(0, -stride)) * weight;
  p.elbowR += (0.02 + 1.08 * run + 0.38 * sprint + 0.3 * Math.max(0, stride)) * weight;
  p.torsoRy += stride * (0.075 + 0.105 * run + 0.075 * sprint) * weight;
  p.torsoRx -= (0.028 + 0.17 * run + 0.13 * sprint) * weight * gait.forward;
  p.headRx += (0.012 + 0.11 * run + 0.09 * sprint) * weight * gait.forward;
  p.headRy -= stride * (0.05 + 0.07 * run + 0.05 * sprint) * weight;
  p.roll += (0.022 + 0.026 * run + 0.016 * sprint) * weight * Math.sin(gait.phase * TAU);
  if (anim === 'flee') {
    p.armL[0] += (0.58 + 0.15 * stride) * weight;
    p.armR[0] += (0.36 - 0.15 * stride) * weight;
    p.armL[1] -= 0.22 * weight;
    p.armR[1] += 0.22 * weight;
    p.headRy = 0.24 * stride * weight;
  }
  if (anim === 'push-bike') {
    p.armR[0] = 0.73;
    p.armR[1] = 0.27;
    p.elbowR = 0.43;
    p.torsoRy -= 0.07;
  }
}

/** One batch per visible body part, independent of crowd size. */
export class People {
  /** @param {number} [max] largest crowd drawn in one frame */
  constructor(max = 64, shadows = null, weather = null) {
    this.max = max;
    this.group = new THREE.Group();
    this.group.name = 'people';
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    shadeOutdoorInstances(material, shadows, weather);
    const make = (name, geo, perPerson, look = material) => {
      const cap = max * perPerson;
      const mesh = new THREE.InstancedMesh(geo, look, cap);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.count = 0;
      mesh.visible = false;
      mesh.name = `person-${name}`;
      this.group.add(mesh);
      return mesh;
    };
    this.make = make;
    this._lighting = [shadows, weather];
    this.rainUniform = weather?.uRain;
    this.parts = {
      head: make('head', headGeometry(), 1),
      hair: make('hair', hairGeometry(), 1),
      torso: make('torso', torsoGeometry(), 1),
      upperArm: make('upper-arm', upperArmGeometry(), 2),
      forearm: make('forearm', forearmGeometry(), 2),
      thigh: make('thigh', thighGeometry(), 2),
      shin: make('shin', shinGeometry(), 2),
      shoe: make('shoe', shoeGeometry(), 2),
      bag: make('shopping-bag', shoppingBag(), 1),
    };
    for (const id of ARMORY_MODELS) this.parts[id] = make(`held-${id}`, heldArmoryModel(id, { body: true }), 1);
    // Each cut is shared by every person wearing it. Empty cuts are
    // skipped by both renderers and never require frame buffer uploads.
    this.haircuts = [this.parts.hair];
    for (let i = 1; i < HAIRCUTS.length; i++) {
      const name = 'hair-' + HAIRCUTS[i].toLowerCase();
      this.parts[name] = make(name, cutGeometry(i), 1);
      this.haircuts.push(this.parts[name]);
    }
    this.list = Object.values(this.parts);
    this.count = 0;
    this.n = { head: 0, hair: 0, pistol: 0, shotgun: 0, rifle: 0 };
    this.gaits = new Map();
    this.falls = new Map();
    this.sitters = new Map(); // id -> how far down onto a street seat (seatPose)
    this.clock = 0;
    this.pruneAt = 0;
    this.palette = {};
    for (const [k, list] of Object.entries(LOOKS)) this.palette[k] = list.map((h) => new THREE.Color(h));
    this._pose = newPose();
    this._root = new THREE.Matrix4();
    this._body = new THREE.Matrix4();
    this._torso = new THREE.Matrix4();
    this._upper = new THREE.Matrix4();
    this._lower = new THREE.Matrix4();
    this._tmp = new THREE.Matrix4();
    this._tmp2 = new THREE.Matrix4();
    this._e = new THREE.Euler();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    this._shirt = new THREE.Color(UNIFORM_SHIRT);
    this._trousers = new THREE.Color(UNIFORM_TROUSERS);
    this._cap = new THREE.Color(UNIFORM_CAP);
    this._up = new THREE.Vector3(0, 1, 0);
    // Townspeople: body, clothes and habits from npc-wardrobe.js / npc-habits.js, reused per add().
    this._phys = {};
    this._hex = new Map();
    this._ratio = new THREE.Color();
    this._limb = new THREE.Matrix4();
    this._scale = new THREE.Matrix4();
    this._skinTone = new THREE.Color();
    this._outfit = { outer: -1, outerColor: new THREE.Color(), outerFabric: 0, boots: false,
      shoeColor: new THREE.Color(), pack: false, packIndex: 0, skirt: 0, skirtColor: new THREE.Color(), skirtFabric: 0, swingL: 0, swingR: 0, pelvis: new THREE.Matrix4() };
    this._traits = { face: 0, beard: false, glasses: false, stubble: 0, age: 0, genes: null, style: 0 };
    this._hairTint = new THREE.Color();
    // Hero LOD: only the nearest few people get the sculpted portrait head, hair cards and
    // five-finger hands; the range is the n-th nearest distance seen last frame.
    this.heroes = 6;
    this.heroRange = Infinity;
    this._near = new Float32Array(max);
    this._nearN = 0;
    this._best = new Float32Array(8);
    this.chill = 0;
    this.dressCodes = new Map();
    this.dressGen = 0;
    this._seasonChill = NaN;
  }

  // Only the street and portrait cameras request the close-up meshes.
  // Course crowds, pilots and distant passersby keep the eight-part rig.
  enableDetail() {
    if (this.portraits) return;
    // Hair, brows and lashes are strand cards: alpha-tested strips with a drawn strand texture.
    const cards = (this.cardMaterial = new THREE.MeshLambertMaterial({ map: strandTexture(), vertexColors: true, alphaTest: .42, side: THREE.DoubleSide }));
    shadeOutdoorInstances(cards, ...this._lighting);
    const makeCards = (name, geo, perPerson) => {
      const mesh = this.make(name, geo, perPerson, cards);
      mesh.castShadow = false;
      return mesh;
    };
    this.portraits = createPortraits(this.make, this.parts, makeCards);
    this.outfits = new StreetOutfits(this.make, this.parts);
    this.shirts = new CivilianShirts(this.make, this.parts);
    this.items = new StreetProps(this.make, this.parts);
    this.accessories = new StreetAccessories(this.make, this.parts);
    this.uniform = new PoliceUniform(this.make, this.parts);
    // Five-finger hands (npc-hands.js), one batch per pose and side.
    const hand = (key, pose, side) => (this.parts[key] = this.make(key, handGeometry(side, pose), 1));
    this.hands = [hand('fingersL', 'relaxed', -1), hand('fingersR', 'relaxed', 1), hand('gripL', 'fist', -1),
      hand('gripR', 'fist', 1), hand('wave', 'open', 1), hand('fingersPhone', 'phone', 1), hand('fingersCup', 'cup', 1),
      hand('fingersPistol', 'pistol', 1), hand('fingersSupport', 'support', -1), hand('fingersWheelL', 'wheel', -1),
      hand('fingersWheelR', 'wheel', 1)];
    this.parts.cigarette = this.make('cigarette', cigarette(), 1);
    this.list = Object.values(this.parts);
    dressMaterial(this.parts.head.material, this.parts, this.rainUniform);
    dressCards(cards);
    // Batches whose per-instance body and fabric values are rewritten every frame.
    const P = this.parts;
    this.shaped = [P.torso, P.upperArm, P.forearm, P.thigh, P.shin, P.head, P.cap, ...this.outfits.batches, ...this.shirts.batches,
      ...Object.keys(P).filter((key) => key.startsWith('portrait-') || key.startsWith('hair-cards-')).map((key) => P[key])];
    for (const { geometry } of this.shaped) {
      for (const key of geometry.userData.expression ? EXPRESSION_ATTRS : BODY_ATTRS)
        geometry.attributes[key].setUsage(THREE.StaticDrawUsage);
    }
    this.headJoint = new THREE.Matrix4();
    // The drawn right forearm (elbow pivot, unscaled) of the last near person added: a hand anchor.
    this.forearmJoint = new THREE.Matrix4();
    this._dye = new THREE.Color();
    this._pants = new THREE.Color();
  }

  /** Start a frame. The optional position is the lens, in world metres. */
  begin(time = 0, camera = null, { tier = 'high', rain = 0, reducedMotion = false, view = null } = {}) {
    if (camera) this.enableDetail();
    this.camera = camera;
    this.view = view; // view-cull.js: who can be in the picture (null draws everybody)
    this.rain = rain;
    this.rainForce = rainWeight(rain);
    this.wind = this.rainForce ? vegUniforms().uVegWind.value : null;
    this.still = reducedMotion;
    this.closeRange = tier === 'low' ? 8 : tier === 'medium' ? 13 : 19;
    this.heroes = tier === 'low' ? 4 : tier === 'medium' ? 5 : 6;
    this.heroRange = this.#heroRange();
    this.portraits?.begin();
    this.outfits?.begin();
    this.shirts?.begin();
    this.items?.begin();
    this.accessories?.begin();
    this.uniform?.begin();
    if (this.items) {
      for (const mesh of this.hands) mesh.count = 0;
      this.parts.cigarette.count = 0;
    }
    if (this.portraits) {
      // Season (vegetation calendar, pulled toward winter by snow) and rain set the layers.
      const season = vegUniforms().uVegSeason.value;
      this.chill = chillFor(season.x, season.w, rain);
      // When the season itself turns (not a passing shower), people already on the street re-dress.
      const seasonal = chillFor(season.x, season.w, 0);
      if (!(Math.abs(seasonal - this._seasonChill) <= .15)) { this._seasonChill = seasonal; this.dressGen++; }
    }
    this.count = 0;
    this.n.head = 0; this.n.hair = 0;
    this.parts.bag.count = 0;
    for (const hair of this.haircuts) hair.count = 0;
    for (const id of ARMORY_MODELS) this.n[id] = 0;
    this.clock = time;
    if (time >= this.pruneAt) {
      this.pruneAt = time + 2;
      for (const [id, state] of this.falls) if (time - state.seen > 1) this.falls.delete(id);
      for (const [id, state] of this.sitters) if (time - state.seen > 1) this.sitters.delete(id);
      for (const [id, state] of this.gaits) if (time - state.time > 1) this.gaits.delete(id);
      for (const [id, code] of this.dressCodes) if (time - code.seen > 30 || time < code.seen) this.dressCodes.delete(id);
    }
  }

  /** out = parent * T(x, y, z) * R(rx, ry, rz) (XYZ order: the z swing applies first). */
  #joint(out, parent, x, y, z, rx, ry, rz, order = 'XYZ') {
    this._e.set(rx, ry, rz, order);
    this._tmp.makeRotationFromEuler(this._e);
    this._tmp.setPosition(x, y, z);
    return out.multiplyMatrices(parent, this._tmp);
  }

  /** A limb's matrix thickened (or thinned) across its length, for drawing only. */
  #limb(matrix, girth) {
    if (girth === 1) return matrix;
    this._scale.makeScale(girth, 1, girth);
    return this._limb.multiplyMatrices(matrix, this._scale);
  }

  /** Write a per-instance shader value (person-material.js aBody / aCloth) when detail is on. */
  #attr(mesh, key, index, a = 0, b = 0, c = 0, d = 0) {
    const attr = mesh.geometry.attributes[key];
    if (!attr) return;
    const o = index * 4, v = attr.array;
    v[o] = a; v[o + 1] = b; v[o + 2] = c; v[o + 3] = d;
  }

  /** Shared linear colour for a 0xRRGGBB value. */
  #colour(hex) {
    let c = this._hex.get(hex);
    if (!c) this._hex.set(hex, (c = new THREE.Color(hex)));
    return c;
  }

  /** Keep the first-seen zone and weather, even after a wardrobe or look change. */
  #dressCode(id, x, z, seed, older) {
    let code = this.dressCodes.get(id);
    if (!code) {
      code = { zone: dressZone(x, z), chill: this.chill, gen: this.dressGen,
        dye: new THREE.Color(), pants: new THREE.Color() };
      this.dressCodes.set(id, code);
    }
    if (code.gen !== this.dressGen) {
      code.chill = this.chill;
      code.gen = this.dressGen;
      code.plan = null;
    }
    if (!code.body || code.seed !== seed || code.body.older !== older) {
      code.seed = seed;
      code.body = physique(seed, older);
      code.plan = code.genes = null;
    }
    if (!code.plan) {
      const plan = code.plan = wardrobe(seed, code.zone, code.chill, code.body);
      this.#dye(seed, this.#colour(plan.top), this.#colour(plan.bottom), code.dye, code.pants);
    }
    code.seen = this.clock;
    return code;
  }

  // Vary dye saturation and ageing without modifying shared palette entries.
  // Bound the lightness shift so dark dyes retain weave and skin under short sleeves.
  #dye(seed, top, bottom, dye, pants) {
    const fade = -.095 + ((seed >>> 3) % 18) * .009;
    const wash = -.042 + (seed % 12) * .009;
    dye.copy(top).offsetHSL(((seed >>> 9) % 17 - 8) * .005, -.075, Math.max(fade, -.23 * Math.max(top.r, top.g, top.b)));
    pants.copy(bottom).offsetHSL(0, -.03, Math.max(wash, -.23 * Math.max(bottom.r, bottom.g, bottom.b)));
  }

  /** How far someone is down onto a bench or stool, easing both ways; null for everyone else. */
  #seat(s, anim, heading) {
    const down = Object.hasOwn(SEATING, anim);
    let seat = this.sitters.get(s.id);
    if (!seat) {
      if (!down) return null;
      // Seen standing a moment ago: sit down now. Otherwise they were here first.
      const gait = this.gaits.get(s.id);
      seat = { k: gait && this.clock - gait.time < .3 && !this.still ? 0 : 1, kind: anim, heading, seen: this.clock };
      if (s.id != null) this.sitters.set(s.id, seat);
    }
    const step = Math.min(.24, Math.max(0, this.clock - seat.seen)) / .75;
    seat.seen = this.clock;
    seat.k = this.still ? +down : Math.min(1, Math.max(0, seat.k + (down ? step : -step)));
    if (down) seat.kind = anim;
    // Struck, startled or gone: straight out of the chair.
    else if (!seat.k || !UPRIGHT.has(anim) || Math.abs(Math.sin((heading - seat.heading) / 2)) > .3) { this.sitters.delete(s.id); return null; }
    return seat;
  }

  /**
   * Queue one person for this frame.
   * @param {{x: number, y: number, z: number, heading: number, anim?: string, t?: number, id?: string|number,
   *   look?: number[], tint?: number, weapon?: null|'pistol'|'shotgun'|'rifle', pitch?: number, reloadProgress?: number,
   *   floorAt?: (x: number, z: number, y: number) => number, hidden?: boolean, noHead?: boolean}} s
   *   y is the ground under the feet (for 'swim' the water surface, for 'sit' the seat cushion).
   *   A stable id lets the gait follow this person's movement between renders.
   */
  add(s) {
    if (this.count >= this.max) return;
    // Opt-in quad-skate stance (rink): no gait, no footfalls, feet planted on rink-stride targets.
    const sk = s.skate && typeof s.skate === 'object' && !s.weapon ? s.skate : null;
    const carrying = !sk && typeof s.anim === 'string' && s.anim.startsWith('carry-');
    let anim = sk ? 'idle' : carrying ? s.anim.slice(6) : s.anim ?? 'idle';
    const t = Number.isFinite(s.t) ? s.t : 0;
    const look = s.look ?? null;
    const pitch = THREE.MathUtils.clamp(Number.isFinite(s.pitch) ? s.pitch : 0, -1.2, 1.2);
    let x = Number.isFinite(s.x) ? s.x : 0;
    let y = Number.isFinite(s.y) ? s.y : 0;
    let z = Number.isFinite(s.z) ? s.z : 0;
    let heading = Number.isFinite(s.heading) ? s.heading : 0;
    const seat = this.#seat(s, anim, heading);
    if (seat && Object.hasOwn(SEATING, anim)) {
      // Everything but the hips and hands goes on as if standing in front of the seat.
      const { h, out } = SEATING[anim];
      x += Math.sin(heading) * out; z -= Math.cos(heading) * out; y -= h;
      anim = 'idle';
    }
    let hair = Math.abs(look?.[3] | 0) % LOOKS.hair.length;
    // Vary heights by up to 3.6%. Apply the same scale to world-space stride distance.
    const hv = look ? ((((look[0] | 0) * 7 + (look[1] | 0) * 3 + (look[2] | 0) * 5 + hairColour(hair) + 3) % 7) + 7) % 7 - 3 : 0;
    const seed = s.civilian ? streetSeed(s.id) : 0;
    // A small Missouri town: complexions run mostly light, and fair hair goes with fair skin.
    let tone = Math.abs(look?.[0] | 0) % LOOKS.skin.length;
    if (seed) {
      if (tone > 2 && (seed >>> 5) % 9 < 5) tone -= 3;
      if (tone > 2 && hairColour(hair) === 3) hair -= 2 + (seed >>> 8) % 2;
    }
    const distance = this.camera ? Math.hypot(this.camera.x - x, this.camera.y - y - 1.4, this.camera.z - z) : Infinity;
    if (distance < this.closeRange && this._nearN < this._near.length) this._near[this._nearN++] = distance;
    const portrait = distance < this.closeRange && distance <= this.heroRange;
    const dressed = distance < this.closeRange * 2.6;
    // Townspeople get an adult body (sex, build, height, age) and, with detail on, clothes for
    // the season and the part of town they were first seen in.
    const older = hairColour(hair) === 4;
    const code = seed && this.portraits ? this.#dressCode(s.id, x, z, seed, older) : null;
    const body = code ? code.body : seed ? physique(seed, older, this._phys) : null;
    const cut = body ? body.cut : haircut(hair);
    const plan = code?.plan;
    const k = body ? body.k : 1 + hv * .012;
    const p = this._pose;
    const quiet = this.still && seed && (anim === 'chat' || anim === 'browse' || anim === 'idle' || anim === 'watch-traffic');
    pose(p, anim, quiet ? 0 : t, look, carrying);
    if (anim === 'watch-traffic' && seed && Number.isFinite(s.glance)) {
      // The body faces partway into the lane. Lead the remaining turn
      // with the eyes and neck, leaving the arms free to carry an umbrella.
      const lookAt = THREE.MathUtils.clamp(s.glance, -.88, .88);
      const scan = .32 * (1 - Math.abs(lookAt));
      p.headRy = scan * p.headRy - .78 * lookAt;
      p.torsoRy = scan * p.torsoRy - .22 * lookAt;
    }
    const walking = anim === 'walk' || anim === 'run' || anim === 'flee' || anim === 'sidestep' || anim === 'push-bike';
    const watching = anim === 'watch-traffic' && seed && !this.still && distance < 36;
    let gait = this.gaits.get(s.id);
    if (!sk && s.id != null && (walking || anim === 'idle' || anim === 'watch-traffic')) {
      if (!gait && (walking || s.floorAt || watching)) {
        gait = gaitState(x, y, z, this.clock);
        this.gaits.set(s.id, gait);
      }
      if (gait) {
        // Keep the brake and weight transfer alive through a curb wait.
        // Release the staggered feet gradually as the stride resumes.
        if (watching) gait.curb = 1;
        else if (gait.curb) {
          const dt = this.clock - gait.time;
          gait.curb = anim === 'walk' && !this.still && dt >= 0 && dt <= .24 ? Math.max(0, gait.curb - 4 * dt) : 0;
        }
        advanceGait(gait, x, y, z, heading, this.clock, k);
      }
    } else if (gait) {
      this.gaits.delete(s.id);
      gait = null;
    }
    if (s.hidden) return gait?.footfall;
    // Out of the picture with their shadow: gait, seat, clothes and place among the nearest above keep going, nothing is
    // drawn. A fall plays from the moment it is first seen, and the phone hangs on the player's arm: those always draw.
    if (this.view && anim !== 'down' && anim !== 'stagger' && s.id !== 'local-avatar' && !this.view.has(x, y + 1, z, 1.7, 2.4)) {
      this.falls.delete(s.id);
      return gait?.footfall;
    }
    if (anim === 'walk' && gait?.curb) {
      // Fade out the curb stance before resuming the idle head sway.
      p.headRy *= 1 - gait.curb;
      p.headRx -= .04 * gait.curb;
      p.armL[1] -= .06 * gait.curb;
      p.armR[1] += .06 * gait.curb;
    }
    this.contacts?.person(s);
    const i = this.count++;
    const P = this.parts;
    const dancing=anim==='dance' && Number.isFinite(s.danceBeat);
    const articulated = dancing || !!sk || !!s.swing || (gait && (gait.weight > 0.008 || s.floorAt || gait.curb));
    const natural = !sk && this.camera && !s.weapon && !s.guard && (anim === 'idle' || anim === 'walk' || anim === 'run' || watching);
    const rest = articulated && natural ? (1 - gait.weight) * (walking ? gait.curb || 0 : 1) : 0;
    const shift = this.still ? 0 : Math.sin(.81*t + .4*Math.sin(.52*t));
    const balance = dancing ? dancePose(p,s.danceBeat) : articulated && natural ? .043 * shift * rest -
      .031 * gait.weight * Math.sin(TAU * (gait.phase - .064)) : 0;
    const skateShift = sk ? skatePose(p, sk, k) : 0;
    const wet = seed && !sk && !s.weapon && !s.guard && !s.hurt && !s.body && !s.ringPose &&
      !(s.punch >= 0 && s.punch < 1) ? this.rainForce : 0;
    if (articulated && !sk && !dancing && !s.swing) locomotionPose(p, anim, gait, heading, k, s.floorAt, balance, natural, anim === 'walk' ? wet : 0,
      body?.type === 'heavy' ? .018 : body?.female ? -.008 : 0);
    if (natural && !seed) {
      p.torsoRx -= .032;
      p.torsoRy += .066 * rest;
      p.headRy -= .086 * rest;
      p.roll = -.53 * balance;
      p.headRoll = -p.roll * .7;
      p.elbowL += .07; p.elbowR += .045;
      p.armL[0] -= .055; p.armR[0] -= .075;
      p.armR[1] += .052; p.armL[1] -= .043;
    }
    const prop = seed ? streetMotion(p, s, anim, gait, seed, this.still ? 0 : t, wet ? this.rain : 0, this.still) : null;
    let habit = 0;
    if (body && !s.weapon && UPRIGHT.has(anim)) {
      // The old stoop a little and keep their eyes up; idle people fidget, smoke or pocket their hands.
      p.torsoRx -= body.stoop;
      p.headRx += body.stoop * .75;
      p.armL[0] += body.stoop * .3; p.armR[0] += body.stoop * .3;
      if (plan && !this.still && !prop && !carrying && !(s.greeting > 0) && anim === 'idle' && !(gait?.weight > .25))
        habit = idleHabit(p, seed, t, plan.smoking, plan.cap >= 0);
    }
    if (natural && !seed && s.greeting > 0) waveHello(p,s.greeting,t);
    if (articulated && natural && gait && !dancing) {
      const motion = gait.motion ??= motionState(this.clock, heading);
      advanceMotion(motion, gait, heading, this.clock);
      const dip = applyMotion(p, motion, this.still ? 0 : t, seed);
      if (dip < -1e-4) {
        // Sink the hips on the settle and re-solve both legs under them so the soles stay put.
        p.bodyY += dip;
        for (let side = 0; side < 2; side++) {
          const foot = p.feet[side];
          solveLeg(foot, HIP_Y + p.bodyY);
          const leg = side ? p.legR : p.legL;
          leg[0] = foot.thigh; leg[1] = foot.roll;
          if (side) p.kneeR = foot.knee; else p.kneeL = foot.knee;
        }
      }
    }
    if (body && gait && walking && !carrying && !s.weapon && UPRIGHT.has(anim) && !this.still) {
      // Walk by build and age: the elbows bend as each arm swings forward; heavy and muscular
      // people carry their arms wider and roll more over each step; the old swing less.
      const w = gait.weight, cycle = gait.phase * TAU;
      const wide = body.type === 'heavy' ? .085 : body.type === 'muscular' ? .06 : body.female ? .01 : .03;
      const swing = body.older ? .72 : 1;
      p.armL[0] *= swing; p.armR[0] *= swing;
      p.elbowL += w * (.12 + .42 * Math.max(0, p.armL[0]));
      p.elbowR += w * (.12 + .42 * Math.max(0, p.armR[0]));
      p.armL[1] -= wide * w; p.armR[1] += wide * w;
      p.roll += w * (body.type === 'heavy' ? .045 : body.female ? .028 : .016) * Math.sin(cycle);
      p.torsoRy += w * (body.female ? .025 : 0) * Math.sin(cycle);
    }
    if (carrying) {
      p.armL[0] *= .42;
      p.armL[1] = -.19;
      p.elbowL = .088;
    }
    const thanks = seed && !this.still && anim === 'walk' && !s.hurt && !s.weapon && !s.guard && s.thanks;
    const shield = wet && !habit ? rainPose(p, seed, t, gait, anim, prop, carrying, s.greeting || thanks, wet, this.wind, heading, this.still) : 0;
    // Thank the driver without interrupting the stride. The nod leads the
    // open hand. A cup or umbrella stays in its grip and gets just the nod.
    const palm = thanks && !prop && seed % 5 !== 0 ? thanks.hand : 0;
    if (thanks) {
      p.headRx -= .21 * thanks.nod;
      p.torsoRy -= .1 * thanks.glance;
      p.armR[0] += (.64 - p.armR[0]) * palm;
      p.armR[1] += (.37 + .14 * thanks.glance - p.armR[1]) * palm;
      p.elbowR += (2.07 - p.elbowR) * palm;
    }
    let transfer = 0;
    if (s.guard > 0 && (anim === 'walk' || anim === 'idle' || anim === 'run')) {
      const weight = s.guard;
      p.armL[0] += (.57 - p.armL[0]) * weight;
      p.armR[0] += (.46 - p.armR[0]) * weight;
      p.elbowL += (1.75 - p.elbowL) * weight;
      p.elbowR += (1.95 - p.elbowR) * weight;
      p.torsoRx -= .087 * weight;
      p.headRx += .035 * weight;
      if (articulated && !sk && gait.weight < .6) {
        // A short staggered stance. Solve both legs under the moving
        // hips so the lead shoe stays planted through each extension.
        const stance = weight * (1 - gait.weight / .6);
        const reach = s.punch < 1 ? Math.sin(Math.PI * s.punch) : 0;
        transfer = stance * (.07 + .145 * reach);
        p.bodyY -= stance * (.07 + .021 * reach);
        for (let side = 0; side < 2; side++) {
          const foot = p.feet[side];
          foot.forward += (side ? -.087 : .235) * stance - transfer;
          foot.x += (side ? .063 : -.063) * stance;
          solveLeg(foot, HIP_Y + p.bodyY);
          const leg = side ? p.legR : p.legL;
          leg[0] = foot.thigh;
          leg[1] = foot.roll;
          if (side) p.kneeR = foot.knee;
          else p.kneeL = foot.knee;
        }
      }
    }
    let lent = null; // a fallen body, on `s` for this pose only: callers keep and reuse theirs
    if (anim === 'down' && s.id != null && !s.staticPose && !s.body) {
      let fall = this.falls.get(s.id);
      if (!fall || this.clock < fall.seen) {
        // Near enough to see it, a body that meets the ground (tumble.js); farther off a formula.
        fall = distance < 30 ? { seen: 0, body: { knocked: false } } : startFall(s, this.clock, heading);
        this.falls.set(s.id, fall);
      }
      if (fall.body) { fall.seen = this.clock; s.body = lent = Object.assign(fall.body, { x, y, z }); }
      else heading = fallPose(p, fall, s, this.clock, heading, k);
    } else if (anim !== 'down') {
      this.falls.delete(s.id);
      if (anim === 'stagger') staggerPose(p, s.stagger ?? .25, s.id, s, heading);
      if (s.punch >= 0 && s.punch < 1) punchPose(p, s.punch, s.leftHand, s.blow);
      s.ringPose?.(p);
    }
    // A simulated avatar's whole-body state (jumps, landings, rolls, knockdowns) from human-body.js.
    if (s.body && !s.staticPose) {
      heading = bodyPose(p, s, heading, articulated, k);
      if (p.shift) { x += p.shift[0]; z += p.shift[1]; } // a body on the ground lies beside the spot it will stand on (tumble.js)
      if (lent) s.body = undefined;
    } else if (s.crouch > 0) crouchPose(p, s.crouch, articulated); // another player, low on their knees (roam-net.js)
    if (s.hurt && !s.staticPose) hurtPose(p, s.hurt, anim, t); // a hand to the wound, a limp (gore-pose.js)

    const build = Math.abs(look?.[2] | 0) % 3;
    const breadth = body ? body.breadth : 1 + build * .03;
    s.swing?.pose(p, k, breadth); // a golf swing (golfer.js)
    const sunk = seat ? seat.k * seat.k * (3 - 2 * seat.k) : 0;
    if (seat) {
      seatPose(p, sunk, seat.kind, k, articulated, prop);
      transfer -= SEATING[seat.kind].out * sunk / k;
    }

    if (s.board > 0) boardPose(p, s.board, s.boardSide, s.lowSeat);
    else if (s.lowSeat && anim === 'sit') { p.legL[0] = p.legR[0] = LOW_SEAT.thigh; p.kneeL = p.kneeR = LOW_SEAT.knee; }

    const armed = !s.board && Object.hasOwn(ARMORY_STYLES, s.weapon) && anim !== 'swim' && anim !== 'down' && anim !== 'sit' && anim !== 'passenger';
    const inFist = armed && ARMORY_STYLES[s.weapon].grip === 'hand'; // melee weapons and grenades ride in the right fist
    const reload = s.reloadProgress > 0 && s.reloadProgress < 1 ? 0.56 * Math.sin(Math.PI * s.reloadProgress) : 0;
    const propPitch = Math.PI / 2 + pitch - p.torsoRx - (s.body?.slide ? p.bodyRx : 0) - reload;
    if (armed && !inFist) {
      // A short lowering of both hands gives the in-game reload timer a readable silhouette;
      // while walking or running un-aimed, relax into a natural low-ready stride cant.
      const moveWeight = gait?.weight ?? 0;
      const sway = !s.aiming && moveWeight > 0.05 ? 0.042 * moveWeight * Math.sin((gait?.phase ?? 0) * TAU) : 0;
      const ready = s.aiming ? 0 : 0.2 * Math.min(1, moveWeight * 0.75 + 0.15);
      const a = propPitch - ready + sway;
      if (s.aiming) p.bodyY -= 0.042;
      if (ARMORY_STYLES[s.weapon].grip === 'pistol') {
        p.torsoRy = -0.14 + ready * 0.2;
        p.headRy = 0.11 - ready * 0.15;
        p.headRx = pitch * 0.65 - 0.19 * reload + (s.aiming ? 0.025 : 0);
        p.armR[0] = a; p.armR[1] = -0.22; p.elbowR = 0.22 + ready * 0.45;
        p.armL[0] = a - 0.06; p.armL[1] = 0.4; p.elbowL = 0.34 + ready * 0.45;
      } else {
        p.torsoRy = -0.16 + ready * 0.24;
        p.headRy = 0.14 - ready * 0.18;
        p.headRx = pitch * 0.65 + 0.07 - 0.19 * reload + (s.aiming ? 0.03 : 0);
        p.armR[0] = a - 0.54; p.armR[1] = -0.32; p.elbowR = 1.32 + ready * 0.18;
        p.armL[0] = a - 0.08; p.armL[1] = 0.44; p.elbowL = 0.28 + ready * 0.25;
      }
      gunArms(p, s.weapon, ARMORY_STYLES[s.weapon].grip ?? 'long', s.gun, s.reloadProgress); // hands to the magazine, pump or bolt (combat-gun-motion.js)
    }

    this._q.setFromAxisAngle(this._up, -heading);
    const lift = anim === 'swim' || anim === 'jump' ? 0 : s.swing?.lift ?? this.streetLift?.(x, z) ?? 0; // on a bike, as its wheels
    this._p.set(x + transfer * k * Math.sin(heading) + skateShift * Math.cos(heading), y + lift,
      z - transfer * k * Math.cos(heading) + skateShift * Math.sin(heading));
    const root = this._root.compose(this._p, this._q, this._s.set(k, k, k));
    // Body: rotate the whole figure about the hip centre (swim, down), then put the hips back.
    this.#joint(this._tmp2, root, balance, HIP_Y + p.bodyY, 0, p.bodyRx, p.bodyRy, p.bodyRz);
    this._tmp.makeTranslation(0, -HIP_Y, 0);
    const frame = this._body.multiplyMatrices(this._tmp2, this._tmp);

    // Legs.
    for (let side = 0; side < 2; side++) {
      const leg = side ? p.legR : p.legL;
      const j = i * 2 + side;
      this.#joint(this._upper, frame, side ? HIP_X : -HIP_X, HIP_Y, 0, leg[0], leg[2] || 0, leg[1], articulated ? 'ZXY' : 'XYZ');
      if (p.legTwist) this._upper.multiply(this._tmp.makeRotationY(p.legTwist[side]));
      P.thigh.setMatrixAt(j, body ? this.#limb(this._upper, body.leg) : this._upper);
      this.#joint(this._lower, this._upper, 0, -THIGH, 0, -(side ? p.kneeR : p.kneeL), 0, 0);
      P.shin.setMatrixAt(j, body ? this.#limb(this._lower, body.shin) : this._lower);
      this._tmp.makeTranslation(0, -SHIN, 0);
      this._upper.multiplyMatrices(this._lower, this._tmp);
      if (articulated || p.plant) {
        this._p.setFromMatrixPosition(this._upper);
        this._upper.copy(p.saddle ? frame : root).setPosition(this._p); // boots on a bike's pegs lean with it
        if (articulated && !sk && !dancing) this._upper.multiply(this._tmp.makeRotationY(p.feet[side].shoeYaw || 0));
        this._upper.multiply(this._tmp.makeRotationX(articulated ? p.feet[side].shoePitch : p.plant[side]));
      }
      if (p.legTwist) this._upper.multiply(this._tmp.makeRotationX(p.ankle[side]));
      if (body?.female) this._upper.multiply(this._scale.makeScale(.92, 1, .93)); // smaller feet
      P.shoe.setMatrixAt(j, this._upper);
      if (distance < 12 && (articulated || PLANTED.has(anim)))
        this.contacts?.sole?.(this._upper, k, lift);
    }
    // Torso, arms, head.
    const pal = this.palette;
    const skin = pal.skin[tone];
    const torso = this.#joint(this._torso, frame, 0, HIP_Y, 0, p.torsoRx, p.torsoRy, p.roll);
    // Vary shoulder breadth and chest depth without changing stride or height.
    const depth = body ? body.depth : 1 + build * .055;
    const shoulderX = SHOULDER_X;
    this._tmp.makeScale(breadth, 1, depth);
    P.torso.setMatrixAt(i, this._tmp2.multiplyMatrices(torso, this._tmp));
    const uniform = s.uniform && dressed && this.uniform;
    if (uniform) this.uniform.torso(this._tmp2, s.dept);
    for (let side = 0; side < 2; side++) {
      const arm = side ? p.armR : p.armL;
      const j = i * 2 + side;
      this.#joint(this._upper, torso, (side ? shoulderX : -shoulderX) * breadth, SHOULDER_Y, 0, arm[0], 0, arm[1]);
      const twist = side ? p.twistR : p.twistL;
      if (twist) this._upper.multiply(this._tmp.makeRotationY(twist));
      if (side ? shield > 0 : shield < 0) this._upper.multiply(this._tmp.makeRotationY(shield));
      P.upperArm.setMatrixAt(j, body ? this.#limb(this._upper, body.arm) : this._upper);
      if (uniform) this.uniform.arm(side, this._upper);
      this.#joint(this._lower, this._upper, 0, -UPPER_ARM, 0, side ? p.elbowR : p.elbowL, 0, 0);
      if (!side && seed && p.wristTurn) this._lower.multiply(this._tmp.makeRotationY(p.wristTurn));
      if (side && palm) this._lower.multiply(this._tmp.makeRotationY((1.12 + .65 * thanks.glance) * palm));
      P.forearm.setMatrixAt(j, body ? this.#limb(this._lower, body.forearm) : this._lower);
      if (side && portrait && this.forearmJoint) this.forearmJoint.copy(this._lower);
      const pocketed = habit & (side ? HABIT.RIGHT_POCKET : HABIT.LEFT_POCKET);
      if (portrait && !pocketed) {
        if (!side && seed && !armed) this.accessories.wrist(seed, this._lower);
        const wave = side && (shield > .45 || palm > .45 || s.greeting > .45 || anim === 'hands-up' || (anim === 'chat' && p.elbowR > .96));
        // A grip for whatever the hand holds: gun, wheel, phone, cup, handle; fists up to fight.
        const hand = anim === 'sit' ? (side ? P.fingersWheelR : P.fingersWheelL)
          : armed ? (side ? (inFist ? P.gripR : P.fingersPistol) : inFist ? P.fingersL : P.fingersSupport)
          : s.guard || s.swing ? (side ? P.gripR : P.gripL)
          : side ? (prop === 'coffee' ? P.fingersCup : prop === 'phone' || p.phone ? P.fingersPhone : prop ? P.gripR : wave ? P.wave : P.fingersR)
          : carrying ? P.gripL : P.fingersL;
        hand.setMatrixAt(hand.count, this._lower);
        hand.setColorAt(hand.count++, skin);
      }
      if (side && (habit & HABIT.CIGARETTE) && distance < 30) P.cigarette.setMatrixAt(P.cigarette.count++, this._lower);
      if (side && prop && distance < 58) this.items.add(prop, this._lower, heading, k, seed, this.still ? 0 : t, torso, this.wind);
      if (side && inFist) {
        P[s.weapon].setColorAt(this.n[s.weapon], this._c.setRGB(1, 1, 1));
        P[s.weapon].setMatrixAt(this.n[s.weapon]++, this._tmp2.multiplyMatrices(this._lower, HAND_GRIP));
      }
      if (!side && carrying) {
        // Place both handles in the hand. The bag hangs vertically even
        // when the arm swings, with a little lag from the walking cycle.
        this._p.set(0,-.29,0).applyMatrix4(this._lower);
        this._e.set(.12 * p.armL[0], -heading, 0, 'YXZ');
        this._q.setFromEuler(this._e);
        const transform = this._tmp2.compose(this._p, this._q, this._s.set(k,k,k));
        P.bag.setMatrixAt(P.bag.count, transform);
        const tint = [0xd8ac77, 0x93bed3, 0xe5e2d3, 0xb64f49][(look?.[2] ?? 0) % 4];
        P.bag.setColorAt(P.bag.count++, this._c.setHex(tint));
      }
    }
    if (!s.noHead) this.#joint(this._upper, torso, 0, NECK_Y, 0, p.headRx, p.headRy, p.headRoll);
    if (!s.noHead && uniform && this.accessories && !this.uniform.head(this._upper, s.dept)) this.accessories.uniformCap(this._upper, uniformColour(s.dept, 'cap') ?? this._cap);
    if (!s.noHead && p.phone && this.items && distance < 58) {
      // Held flat against the right cheek, screen in, tilted from ear to mouth.
      const phone = this.items.batches.phone;
      this._tmp.makeRotationY(-Math.PI / 2).premultiply(this._lower.makeRotationX(.5)).setPosition(.1, .128, -.022);
      phone.setMatrixAt(phone.count++, this._lower.multiplyMatrices(this._upper, this._tmp));
    }
    if (!s.noHead && plan && dressed && plan.cap >= 0) {
      // Farm, seed-company style, camouflage or plain caps, generic and without lettering.
      this.accessories.wear(this._upper, this.#colour(plan.capHex), plan.cap, (seed >>> 13) % 3);
    }
    let traits = null;
    if (body) {
      traits = this._traits;
      traits.face = body.face; traits.beard = body.beard; traits.glasses = body.glasses;
      traits.stubble = body.stubble; traits.age = body.age;
      traits.style = body.style;
      traits.anim = anim;
      traits.greeting = s.greeting || (thanks ? .53 * thanks.hand : 0);
      traits.listening = anim === 'chat' ? p.listening || 0 : 0;
      traits.reading = p.reading || 0;
      traits.rain = wet;
      if (portrait) {
        if (!code.genes || code.tone !== tone) {
          code.genes = faceGenes(seed, body, tone);
          code.tone = tone;
        }
      }
      traits.genes = portrait ? code.genes : null;
    }
    if (!s.noHead && portrait) {
      this.headJoint.copy(this._upper);
      if (seed && !plan) this.accessories.head(seed, cut, this._upper);
      // Anything worn on the head folds the hair cards in beneath its crown.
      const capped = !!uniform || !!(plan && plan.cap >= 0) || !!(seed && !plan && cut <= 1 && (seed >>> 11) % 4 === 1);
      // Salt and pepper through middle age (the old already wear the grey palette).
      const hairTint = traits?.genes?.grey ? this._hairTint.copy(pal.hair[hair]).lerp(GREYING, traits.genes.grey * .5) : pal.hair[hair];
      const speaking = anim === 'chat' && (seed && Number.isFinite(s.chatRemaining) ? p.speech : true);
      this.portraits.add(this._upper, skin, hairTint, cut, seed || s.face || 0,
        this.still ? 0 : t, speaking, THREE.MathUtils.clamp(s.glance || 0, -.9, .9), traits, capped);
    } else if (!s.noHead) {
      P.head.setMatrixAt(this.n.head++, this._upper);
      this.#attr(P.head, 'aCloth', this.n.head - 1, 0, traits?.stubble ?? 0, traits?.age ?? 0);
      // Compress the swept crown toward the brow for shorter cuts.
      const batch = this.haircuts[cut];
      const crop = batch === P.hair ? hair % 3 : 0;
      this._tmp.makeScale(1, 1 - crop * .065, 1);
      this._tmp.setPosition(0, .218 * crop * .065, 0);
      batch.setMatrixAt(batch.count, this._tmp2.multiplyMatrices(this._upper, this._tmp));
      batch.setColorAt(batch.count++, this.palette.hair[hair]);
      this.n.hair++;
    }
    if (armed && !inFist) {
      const w = ARMORY_STYLES[s.weapon];
      this.#joint(this._upper, torso, 0.09, SHOULDER_Y - 0.03, 0.03, propPitch, 0, 0);
      this._tmp.makeTranslation(0, -w.offset, 0);
      P[s.weapon].setColorAt(this.n[s.weapon], s.finish ? this._c.fromArray(s.finish) : this._c.setRGB(1,1,1));
      P[s.weapon].setMatrixAt(this.n[s.weapon]++, this._lower.multiplyMatrices(this._upper, this._tmp));
      // Slide, bolt, pump, cylinder and magazine where the action and the reload have them (armory-models.js).
      for (const part of ARMORY_PARTS[s.weapon] ?? NO_PARTS) {
        const offset = partPose(part, s, this._tmp);
        if (!offset) continue;
        P[part.key].setColorAt(this.n[part.key], s.finish ? this._c.fromArray(s.finish) : this._c.setRGB(1, 1, 1));
        P[part.key].setMatrixAt(this.n[part.key]++, this._tmp2.multiplyMatrices(this._lower, offset));
      }
    }

    // Colours.
    let top, bottom;
    if (code && this.camera && !s.uniform && !Number.isFinite(s.tint)) {
      top = code.dye;
      bottom = code.pants;
    } else {
      top = s.uniform ? uniformColour(s.dept, 'shirt') ?? this._shirt : Number.isFinite(s.tint) ? this._c.setHex(s.tint) : plan ? this.#colour(plan.top) : pick(pal.top, look?.[1]);
      bottom = s.uniform ? uniformColour(s.dept, 'trousers') ?? this._trousers : plan ? this.#colour(plan.bottom) : pick(pal.bottom, look?.[2]);
      if (seed && this.camera) {
        this.#dye(seed, top, bottom, this._dye, this._pants);
        top = this._dye;
        bottom = this._pants;
      }
    }
    if (!s.noHead && !portrait) {
      P.head.setColorAt(this.n.head - 1, skin);
    }
    // Planned civilians: an outer layer covers the shirt; beyond the clothing range its colour
    // and fabric move onto the base torso and arms so the silhouette keeps its colours.
    const coat = plan && plan.outer >= 0 ? plan.outer : -1;
    const coatColour = coat >= 0 ? this.#colour(plan.outerHex) : null;
    const covered = coat >= 0 && !dressed;
    const shirt = covered ? coatColour : top;
    const shirtFabric = plan ? (covered ? plan.outerFabric : plan.topFabric) : 0;
    const sleeves = covered ? coat !== 2 : plan?.longSleeves;
    // Players (local and remote) keep their chosen colours, cut and face, worn as a cotton
    // crew-neck tee with hemmed short sleeves over jeans (Denim) or cotton twill trousers.
    const mine = !plan && !s.civilian && !s.uniform && s.outfit != null;
    const legFabric = plan ? plan.bottomFabric : mine ? ((look?.[2] | 0) === 0 ? FABRIC.DENIM : FABRIC.TWILL) : 0;
    P.torso.setColorAt(i, shirt);
    if (this.shaped) {
      // Each thigh's swing as the shirt feels it: against the trunk, which may be leaning.
      const swingL = p.legL[0] - p.torsoRx, swingR = p.legR[0] - p.torsoRx;
      this.#attr(P.torso, 'aBody', i, body?.belly ?? 0, body?.bust ?? 0, body?.hips ?? 0, body?.muscle ?? 0);
      // Crew necks (tees, scrubs, a hoodie seen from afar) fold away the polo collar and pocket.
      const crew = mine || plan && (covered ? coat === 0 : plan.crew) ? 1 : 0;
      if (plan?.skirt === 2) {
        this.#ratio(skin, shirt);
        this.#attr(P.torso, 'aCloth', i, shirtFabric + LONG_SLEEVE, this._ratio.r, this._ratio.g, this._ratio.b);
      } else if (plan?.tucked && coat < 0 || s.uniform) {
        // Tucked in at a belt (an officer's duty belt too): the trousers' colour over the shirt's rides in the swing slots.
        this.#ratio(bottom, shirt);
        this.#attr(P.torso, 'aCloth', i, shirtFabric + SHORT_SLEEVE, this._ratio.r, this._ratio.g, this._ratio.b);
      } else this.#attr(P.torso, 'aCloth', i, mine ? FABRIC.JERSEY : shirtFabric, swingL, swingR, crew);
    }
    for (let side = 0; side < 2; side++) {
      const j = i * 2 + side;
      const bareArms = plan?.skirt === 2;
      P.upperArm.setColorAt(j, bareArms ? skin : plan ? (covered && coat === 2 ? top : shirt) : top);
      P.forearm.setColorAt(j, skin);
      P.thigh.setColorAt(j, bottom);
      P.shin.setColorAt(j, plan?.shorts ? skin : bottom);
      if (!this.shaped) continue;
      // Elbow and knee bend (deeper folds) and which side (pockets) for the cloth shader.
      const elbow = side ? p.elbowR : p.elbowL, knee = side ? p.kneeR : p.kneeL, hand = side ? 1 : -1;
      const arm = side ? p.armR : p.armL, leg = side ? p.legR : p.legL;
      // Girths meet halfway at the elbow and the knee.
      const wrist = body ? body.forearm / body.arm : 1, calf = body ? body.shin / body.leg : 1;
      this.#attr(P.upperArm, 'aBody', j, elbow, hand * wrist, arm[0], arm[1]);
      this.#attr(P.forearm, 'aBody', j, elbow, hand / wrist, portrait && !(habit & (side ? HABIT.RIGHT_POCKET : HABIT.LEFT_POCKET)) ? 1 : 0);
      this.#attr(P.thigh, 'aBody', j, knee, hand * calf, leg[0], leg[1]);
      this.#attr(P.shin, 'aBody', j, knee, hand / calf);
      this.#attr(P.shoe, 'aBody', j, articulated ? p.feet[side].toe : 0);
      if (plan) {
        const armColour = covered && coat === 2 ? top : shirt;
        const armFabric = covered && coat === 2 ? plan.topFabric : shirtFabric;
        const longArm = covered && coat === 2 ? plan.longSleeves : sleeves;
        this.#ratio(skin, armColour);
        if (bareArms) this.#attr(P.upperArm, 'aCloth', j, BARE);
        else this.#attr(P.upperArm, 'aCloth', j, armFabric + (longArm ? 0 : SHORT_SLEEVE), this._ratio.r, this._ratio.g, this._ratio.b);
        this.#ratio(armColour, skin);
        if (longArm) this.#attr(P.forearm, 'aCloth', j, armFabric + LONG_SLEEVE, this._ratio.r, this._ratio.g, this._ratio.b);
        else this.#attr(P.forearm, 'aCloth', j);
        if (plan.shorts) {
          this.#ratio(skin, bottom);
          this.#attr(P.thigh, 'aCloth', j, plan.bottomFabric + SHORT_SLEEVE, this._ratio.r, this._ratio.g, this._ratio.b);
          this.#ratio(SOCKS, skin);
          this.#attr(P.shin, 'aCloth', j, BARE + (plan.socks ? 1 : 0), this._ratio.r, this._ratio.g, this._ratio.b);
        } else {
          this.#attr(P.thigh, 'aCloth', j, plan.bottomFabric);
          this.#attr(P.shin, 'aCloth', j, plan.bottomFabric);
        }
      } else if (mine) {
        this.#ratio(skin, top);
        this.#attr(P.upperArm, 'aCloth', j, FABRIC.JERSEY + SHORT_SLEEVE, this._ratio.r, this._ratio.g, this._ratio.b);
        this.#attr(P.forearm, 'aCloth', j);
        this.#attr(P.thigh, 'aCloth', j, legFabric);
        this.#attr(P.shin, 'aCloth', j, legFabric);
      } else {
        this.#attr(P.upperArm, 'aCloth', j);
        this.#attr(P.forearm, 'aCloth', j);
        this.#attr(P.thigh, 'aCloth', j);
        this.#attr(P.shin, 'aCloth', j);
      }
    }
    if (dressed && plan && s.outfit == null) {
      const seated = anim === 'sit' || anim === 'passenger';
      const o = this._outfit;
      o.outer = coat;
      if (coatColour) o.outerColor.copy(coatColour);
      o.outerFabric = plan.outerFabric;
      o.boots = plan.boots;
      o.shoeColor.copy(this.#colour(plan.shoeHex));
      o.pack = !seated && (s.pack ?? plan.pack);
      o.packIndex = seed >>> 7;
      o.skirt = plan.skirt;
      if (plan.skirt) {
        o.skirtColor.copy(plan.skirt === 2 ? top : bottom); o.skirtFabric = plan.bottomFabric;
        o.swingL = p.legL[0] - p.torsoRx; o.swingR = p.legR[0] - p.torsoRx;
        // It hangs from the pelvis, which stays with the legs while the shoulders counter-turn.
        this.#joint(o.pelvis, frame, 0, HIP_Y, 0, p.torsoRx, .2 * p.torsoRy, p.roll).multiply(this._tmp.makeScale(breadth, 1, depth));
      }
      this.outfits.dress(i, o);
      if (distance < this.closeRange && !s.uniform) this.shirts.dress(i, plan, top, o.pack);
    } else if (dressed && (seed || s.outfit != null)) {
      const seated = anim === 'sit' || anim === 'passenger';
      this.outfits.add(i, s.civilian ? s.id : 'local-avatar', look, top, bottom, s.outfit, seated ? false : s.pack);
    }
    return gait?.footfall;
  }

  // The heroes-th smallest camera distance added last frame (plus a margin against flicker), or
  // Infinity when no more than that many people were in range.
  #heroRange() {
    const n = this._nearN, k = this.heroes, best = this._best;
    this._nearN = 0;
    if (n <= k) return Infinity;
    best.fill(Infinity);
    for (let i = 0; i < n; i++) {
      const d = this._near[i];
      if (d >= best[k - 1]) continue;
      let j = k - 1;
      while (j > 0 && best[j - 1] > d) { best[j] = best[j - 1]; j--; }
      best[j] = d;
    }
    return best[k - 1] + .4;
  }

  /** this._ratio = a / b per channel (linear), for regions drawn in another colour. */
  #ratio(a, b) {
    this._ratio.setRGB(a.r / Math.max(b.r, .004), a.g / Math.max(b.g, .004), a.b / Math.max(b.b, .004));
  }

  /** A weapon nobody holds, drawn with the held ones: lying at (x, y, z), turned about the vertical, rolled onto its side. */
  looseWeapon(id, x, y, z, turn = 0, roll = Math.PI / 2) {
    const mesh = this.parts[id];
    if (!mesh || !Object.hasOwn(this.n, id) || this.n[id] >= mesh.instanceMatrix.count) return;
    (this._looseTurn ??= new THREE.Euler()).set(Math.PI / 2, turn, roll, 'YXZ');
    this._q.setFromEuler(this._looseTurn);
    mesh.setColorAt(this.n[id], this._c.setRGB(1, 1, 1));
    mesh.setMatrixAt(this.n[id]++, this._tmp.compose(this._p.set(x, y, z), this._q, this._s.set(1, 1, 1)));
    for (const part of ARMORY_PARTS[id] ?? NO_PARTS) {
      const offset = partPose(part, LOOSE, this._tmp2);
      if (!offset) continue;
      this.parts[part.key].setColorAt(this.n[part.key], this._c.setRGB(1, 1, 1));
      this.parts[part.key].setMatrixAt(this.n[part.key]++, this._lower.multiplyMatrices(this._tmp, offset));
    }
  }

  /** Finish the frame: set instance counts and flag the buffers for upload. */
  end() {
    const n = this.count;
    const P = this.parts;
    P.torso.count = n;
    P.upperArm.count = P.forearm.count = P.thigh.count = P.shin.count = P.shoe.count = n * 2;
    P.head.count = this.n.head;
    for (const id of ARMORY_MODELS) P[id].count = this.n[id];
    for (const mesh of this.list) {
      // A zero instance count still pays Three's traversal, sort and material setup.
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      uploadPrefix(mesh.instanceMatrix, mesh.count);
      if (mesh !== P.shoe) updateInstances(mesh.instanceColor, mesh.count);
    }
    for (const mesh of this.shaped ?? []) {
      if (!mesh.count) continue;
      for (const key of mesh.geometry.userData.expression ? EXPRESSION_ATTRS : BODY_ATTRS) {
        updateInstances(mesh.geometry.attributes[key], mesh.count);
      }
    }
  }

  /** Free GPU resources. */
  dispose() {
    const P = Object.values(this.parts);
    P[0].material.dispose();
    this.cardMaterial?.dispose();
    for (const mesh of P) { mesh.geometry.dispose(); mesh.dispose(); }
  }
}
