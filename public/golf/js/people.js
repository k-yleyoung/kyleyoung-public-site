// Original townspeople drawn as instanced body parts.
import * as THREE from 'three';
import { createPortraits } from './portrait-detail.js';
import { StreetAccessories } from './street-accessories.js';
import { StreetOutfits } from './street-outfits.js';
import { StreetProps, streetMotion, streetSeed, waveHello } from './street-gestures.js';
import { dressMaterial } from './person-material.js';
import { HAIRCUTS, hairColour, haircut } from './appearance.js';
import { startFall, fallPose, punchPose, staggerPose } from './impact-motion.js';
import { ARMORY_STYLES, heldArmoryModel } from './armory-models.js';
import { shadeOutdoorInstances } from './canopy-shadows.js';
import { advanceGait, ANKLE_Y, gaitFoot, gaitState, HIP_X, HIP_Y, SHIN, solveLeg, THIGH } from './person-gait.js';
import { skatePose } from './rink-stride.js';
import { advanceMotion, applyMotion, motionState } from './human-motion.js';
import { UPPER_ARM, headGeometry, hairGeometry, cutGeometry, torsoGeometry,
  upperArmGeometry, forearmGeometry, fingers, grip, shoppingBag, thighGeometry, shinGeometry, shoeGeometry } from './person-shapes.js';

/** Palettes indexed by a person's `look: [skin, top, bottom, hair]`. */
export const LOOKS = {
  skin: [0xf1c9a5, 0xe0ac87, 0xc68b62, 0xa06a45, 0x7a4b2e, 0x553321],
  top: [0x2f5d9e, 0xb8382f, 0xe8e4da, 0x3c7a46, 0x2a2d33, 0xd9a53a, 0x7a4f8f, 0x8c939c, 0x1f7a7a, 0xd66f8f],
  bottom: [0x2c3e5c, 0x23262b, 0x6b5a45, 0xb7a684, 0x51565e, 0x3d4a33],
  hair: HAIRCUTS.flatMap(() => [0x1d1612, 0x3b2617, 0x6e4a2a, 0xc9a56b, 0x9a9a96]),
};

// Skeleton (metres, standing, feet on y = 0, facing -Z).
const SHOULDER_Y = 0.49; // above the hip centre
const SHOULDER_X = 0.212;
const NECK_Y = 0.56;
const TAU = Math.PI * 2;

const ARMORY_MODELS = Object.keys(ARMORY_STYLES);

/** A pose: angles in radians, offsets in metres. Reused for every person. */
function newPose() {
  return { bodyY: 0, bodyRx: 0, torsoRx: 0, torsoRy: 0, headRx: 0, headRy: 0,
    armL: [0, 0], armR: [0, 0], elbowL: 0, elbowR: 0, legL: [0, 0], legR: [0, 0], kneeL: 0, kneeR: 0,
    feet: [{}, {}] };
}

/** Palette entry for an index, wrapping and tolerating missing values. */
function pick(list, idx) { return list[((Number.isInteger(idx) ? idx : 0) % list.length + list.length) % list.length]; }

/** Fill `p` for an animation at clock `t` (seconds). */
function pose(p, anim, t, look) {
  p.bodyY = 0; p.bodyRx = 0; p.torsoRx = 0; p.torsoRy = 0; p.headRx = 0; p.headRy = 0;
  p.armL[0] = 0.02; p.armL[1] = -0.08; p.armR[0] = 0.02; p.armR[1] = 0.08; p.elbowL = 0.12; p.elbowR = 0.12;
  p.legL[0] = 0; p.legL[1] = -0.02; p.legR[0] = 0; p.legR[1] = 0.02; p.kneeL = 0.03; p.kneeR = 0.03;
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
      // Face down along the heading, back at the water line (y), head lifted; front crawl and flutter kick.
      const ph = t * 0.6 * TAU;
      p.bodyRx = -(Math.PI / 2 - 0.2);
      p.bodyY = -HIP_Y - 0.12;
      p.headRx = 0.65;
      p.armL[0] = ph % TAU; p.armR[0] = (ph + Math.PI) % TAU; p.armL[1] = -0.12; p.armR[1] = 0.12;
      p.elbowL = 0.3; p.elbowR = 0.3;
      p.legL[0] = 0.22 * Math.sin(ph * 3); p.legR[0] = -0.22 * Math.sin(ph * 3); p.kneeL = 0.2; p.kneeR = 0.2;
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
      const b = Math.sin(t * 1.4);
      p.armL[0] = 0.02 + 0.025 * b; p.armR[0] = 0.02 - 0.025 * b;
      p.torsoRx = 0.01 * b;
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

function locomotionPose(p, anim, gait, heading, scale, floorAt, balance = 0, rest = 0) {
  const { feet } = p;
  gaitFoot(feet[0], gait, 0, heading, scale, floorAt);
  gaitFoot(feet[1], gait, 1, heading, scale, floorAt);
  // Transfer weight over the planted foot. The ankle target moves in the
  // opposite direction in hip space, so neither sole slides in world space.
  if (rest || balance) for (let side = 0; side < 2; side++) {
    const f = feet[side];
    const sign = side ? 1 : -1;
    f.x += sign * rest * .045 - balance;
    f.forward += sign * rest * .068;
    if (rest && floorAt) {
      const lateral = (f.x + balance + sign * HIP_X) * scale;
      const forward = f.forward * scale;
      const c = Math.cos(heading), s = Math.sin(heading);
      const h = floorAt(gait.x + c * lateral + s * forward, gait.z + s * lateral - c * forward, gait.y);
      if (Number.isFinite(h)) f.y += rest * (ANKLE_Y + THREE.MathUtils.clamp((h - gait.y)/scale, -.34, .34) - f.y);
    }
    f.hipLimit = f.y + Math.sqrt(Math.max(0, (THIGH + SHIN - .002) ** 2 - f.x ** 2 - f.forward ** 2));
  }
  const hip = Math.min(HIP_Y - 0.014 * gait.run, feet[0].hipLimit, feet[1].hipLimit);
  solveLeg(feet[0], hip);
  solveLeg(feet[1], hip);
  p.bodyY = hip - HIP_Y;
  p.legL[0] = feet[0].thigh; p.legL[1] = feet[0].roll; p.kneeL = feet[0].knee;
  p.legR[0] = feet[1].thigh; p.legR[1] = feet[1].roll; p.kneeR = feet[1].knee;

  const stride = Math.cos((gait.phase - 0.1) * TAU);
  const { weight, run } = gait;
  const arm = stride * weight * (0.32 + 0.4 * run) * gait.forward;
  p.armL[0] -= arm;
  p.armR[0] += arm;
  p.armL[1] -= 0.19 * Math.abs(gait.side) * weight;
  p.armR[1] += 0.19 * Math.abs(gait.side) * weight;
  p.elbowL += (0.08 + 0.91 * run + 0.17 * Math.max(0, -stride)) * weight;
  p.elbowR += (0.08 + 0.91 * run + 0.17 * Math.max(0, stride)) * weight;
  p.torsoRy += stride * (0.05 + 0.07 * run) * weight;
  p.torsoRx -= (0.04 + 0.16 * run) * weight * gait.forward;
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
    const make = (name, geo, perPerson) => {
      const cap = max * perPerson;
      const mesh = new THREE.InstancedMesh(geo, material, cap);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.count = 0;
      mesh.name = `person-${name}`;
      this.group.add(mesh);
      return mesh;
    };
    this.make = make;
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
    for (const id of ARMORY_MODELS) this.parts[id] = make(`held-${id}`, heldArmoryModel(id), 1);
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
    this._up = new THREE.Vector3(0, 1, 0);
  }

  // Only the street and portrait cameras request the close-up meshes.
  // Course crowds, pilots and distant passersby keep the eight-part rig.
  enableDetail() {
    if (this.portraits) return;
    this.portraits = createPortraits(this.make, this.parts);
    this.outfits = new StreetOutfits(this.make, this.parts);
    this.items = new StreetProps(this.make, this.parts);
    this.accessories = new StreetAccessories(this.make, this.parts);
    this.parts.fingersL = this.make('fingers-left', fingers(-1), 1);
    this.parts.fingersR = this.make('fingers-right', fingers(1), 1);
    this.parts.gripL = this.make('grip-left', grip(-1), 1);
    this.parts.gripR = this.make('grip-right', grip(1), 1);
    this.parts.wave = this.make('wave', fingers(1, true), 1);
    this.list = Object.values(this.parts);
    dressMaterial(this.parts.head.material, this.parts, this.rainUniform);
    this.headJoint = new THREE.Matrix4();
    this._dye = new THREE.Color();
    this._pants = new THREE.Color();
  }

  /** Start a frame. The optional position is the lens, in world metres. */
  begin(time = 0, camera = null, { tier = 'high', rain = 0, reducedMotion = false } = {}) {
    if (camera) this.enableDetail();
    this.camera = camera;
    this.rain = rain;
    this.still = reducedMotion;
    this.closeRange = tier === 'low' ? 8 : tier === 'medium' ? 13 : 19;
    this.portraits?.begin();
    this.outfits?.begin();
    this.items?.begin();
    this.accessories?.begin();
    if (this.items) this.parts.fingersL.count = this.parts.fingersR.count = this.parts.wave.count = this.parts.gripL.count = this.parts.gripR.count = 0;
    this.count = 0;
    this.n.head = 0; this.n.hair = 0;
    this.parts.bag.count = 0;
    for (const hair of this.haircuts) hair.count = 0;
    for (const id of ARMORY_MODELS) this.n[id] = 0;
    this.clock = time;
    if (time >= this.pruneAt) {
      this.pruneAt = time + 2;
      for (const [id, state] of this.falls) if (time - state.seen > 1) this.falls.delete(id);
      for (const [id, state] of this.gaits) if (time - state.time > 1) this.gaits.delete(id);
    }
  }

  /** out = parent * T(x, y, z) * R(rx, ry, rz) (XYZ order: the z swing applies first). */
  #joint(out, parent, x, y, z, rx, ry, rz, order = 'XYZ') {
    this._e.set(rx, ry, rz, order);
    this._tmp.makeRotationFromEuler(this._e);
    this._tmp.setPosition(x, y, z);
    return out.multiplyMatrices(parent, this._tmp);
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
    const anim = sk ? 'idle' : carrying ? s.anim.slice(6) : s.anim ?? 'idle';
    const t = Number.isFinite(s.t) ? s.t : 0;
    const look = s.look ?? null;
    const pitch = THREE.MathUtils.clamp(Number.isFinite(s.pitch) ? s.pitch : 0, -1.2, 1.2);
    const x = Number.isFinite(s.x) ? s.x : 0;
    const y = Number.isFinite(s.y) ? s.y : 0;
    const z = Number.isFinite(s.z) ? s.z : 0;
    let heading = Number.isFinite(s.heading) ? s.heading : 0;
    const hair = Math.abs(look?.[3] | 0) % LOOKS.hair.length;
    // Vary heights by up to 3.6%. Apply the same scale to world-space stride distance.
    const hv = look ? ((((look[0] | 0) * 7 + (look[1] | 0) * 3 + (look[2] | 0) * 5 + hairColour(hair) + 3) % 7) + 7) % 7 - 3 : 0;
    const seed = s.civilian ? streetSeed(s.id) : 0;
    const distance = this.camera ? Math.hypot(this.camera.x - x, this.camera.y - y - 1.4, this.camera.z - z) : Infinity;
    const portrait = distance < this.closeRange;
    const dressed = distance < this.closeRange * 2.6;
    const k = seed ? .905 + (seed & 255) * (.183 / 255) : 1 + hv * .012;
    const p = this._pose;
    const quiet = this.still && seed && (anim === 'chat' || anim === 'browse' || anim === 'idle');
    pose(p, anim, quiet ? 0 : t, look);
    p.roll = p.headRoll = 0;
    const walking = anim === 'walk' || anim === 'run' || anim === 'flee' || anim === 'sidestep' || anim === 'push-bike';
    let gait = this.gaits.get(s.id);
    if (!sk && s.id != null && (walking || anim === 'idle' || anim === 'watch-traffic')) {
      if (!gait && (walking || s.floorAt)) {
        gait = gaitState(x, y, z, this.clock);
        this.gaits.set(s.id, gait);
      }
      if (gait) advanceGait(gait, x, y, z, heading, this.clock, k);
    } else if (gait) {
      this.gaits.delete(s.id);
      gait = null;
    }
    if (s.hidden) return gait?.footfall;
    this.contacts?.person(s);
    const i = this.count++;
    const P = this.parts;
    const dancing=anim==='dance' && Number.isFinite(s.danceBeat);
    const articulated = dancing || !!sk || (gait && (gait.weight > 0.008 || s.floorAt));
    const natural = !sk && this.camera && !s.weapon && !s.guard && (anim === 'idle' || anim === 'walk' || anim === 'run');
    const rest = articulated && natural && !walking ? 1 - gait.weight : 0;
    const shift = this.still ? 0 : Math.sin(.81*t + .4*Math.sin(.52*t));
    const balance = dancing ? dancePose(p,s.danceBeat) : articulated && natural ? .043 * shift * rest -
      .031 * gait.weight * Math.sin(TAU * (gait.phase - .064)) : 0;
    const skateShift = sk ? skatePose(p, sk, k) : 0;
    if (articulated && !sk && !dancing) locomotionPose(p, anim, gait, heading, k, s.floorAt, balance, rest);
    if (natural && !seed) {
      p.torsoRx -= .032;
      p.torsoRy += .066 * rest;
      p.headRy -= .086 * rest;
      p.roll = -.53 * balance;
      p.headRoll = -p.roll * .7;
      p.elbowL += .12; p.elbowR += .092;
      p.armL[0] -= .065; p.armR[0] -= .11;
      p.armR[1] += .052; p.armL[1] -= .043;
    }
    const prop = seed ? streetMotion(p, s, anim, gait, seed, this.still ? 0 : t, this.rain) : null;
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
    if (carrying) {
      p.armL[0] *= .42;
      p.armL[1] = -.19;
      p.elbowL = .088;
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
    if (anim === 'down' && s.id != null && !s.staticPose) {
      let fall = this.falls.get(s.id);
      if (!fall || this.clock < fall.seen) {
        fall = startFall(s, this.clock, heading);
        this.falls.set(s.id, fall);
      }
      heading = fallPose(p, fall, s, this.clock, heading, k);
    } else {
      this.falls.delete(s.id);
      if (anim === 'stagger') staggerPose(p, s.stagger ?? .25, s.id);
      if (s.punch >= 0 && s.punch < 1) punchPose(p, s.punch, s.leftHand);
      s.ringPose?.(p);
    }

    const armed = Object.hasOwn(ARMORY_STYLES, s.weapon) && anim !== 'swim' && anim !== 'down' && anim !== 'sit' && anim !== 'passenger';
    const reload = s.reloadProgress > 0 && s.reloadProgress < 1 ? 0.56 * Math.sin(Math.PI * s.reloadProgress) : 0;
    const propPitch = Math.PI / 2 + pitch - p.torsoRx - reload;
    if (armed) {
      // A short lowering of both hands gives the in-game reload timer a readable silhouette.
      const a = propPitch;
      p.torsoRy = 0;
      p.headRx = pitch * 0.6 - 0.19 * reload;
      if (s.weapon === 'pistol') {
        p.armR[0] = a; p.armR[1] = -0.25; p.elbowR = 0;
        p.armL[0] = a - 0.05; p.armL[1] = 0.42; p.elbowL = 0.15;
      } else {
        p.armR[0] = a - 0.57; p.armR[1] = -0.35; p.elbowR = 1.25;
        p.armL[0] = a - 0.1; p.armL[1] = 0.45; p.elbowL = 0.25;
      }
    }

    this._q.setFromAxisAngle(this._up, -heading);
    const lift = anim === 'swim' || anim === 'jump' ? 0 : this.streetLift?.(x, z) ?? 0;
    this._p.set(x + transfer * k * Math.sin(heading) + skateShift * Math.cos(heading), y + lift,
      z - transfer * k * Math.cos(heading) + skateShift * Math.sin(heading));
    const root = this._root.compose(this._p, this._q, this._s.set(k, k, k));
    // Body: rotate the whole figure about the hip centre (swim, down), then put the hips back.
    this.#joint(this._tmp2, root, balance, HIP_Y + p.bodyY, 0, p.bodyRx, 0, 0);
    this._tmp.makeTranslation(0, -HIP_Y, 0);
    const body = this._body.multiplyMatrices(this._tmp2, this._tmp);

    // Legs.
    for (let side = 0; side < 2; side++) {
      const leg = side ? p.legR : p.legL;
      const j = i * 2 + side;
      this.#joint(this._upper, body, side ? HIP_X : -HIP_X, HIP_Y, 0, leg[0], 0, leg[1], articulated ? 'ZXY' : 'XYZ');
      P.thigh.setMatrixAt(j, this._upper);
      this.#joint(this._lower, this._upper, 0, -THIGH, 0, -(side ? p.kneeR : p.kneeL), 0, 0);
      P.shin.setMatrixAt(j, this._lower);
      this._tmp.makeTranslation(0, -SHIN, 0);
      this._upper.multiplyMatrices(this._lower, this._tmp);
      if (articulated) {
        this._p.setFromMatrixPosition(this._upper);
        this._upper.copy(root).setPosition(this._p);
        this._tmp.makeRotationX(p.feet[side].shoePitch);
        if (rest) this._tmp.multiply(this._tmp2.makeRotationY((side ? -.108 : .14) * rest));
        this._upper.multiply(this._tmp);
      }
      P.shoe.setMatrixAt(j, this._upper);
      if (distance < 12 && (articulated || anim === 'chat' || anim === 'browse' || anim === 'idle'))
        this.contacts?.sole?.(this._upper, k, lift);
    }
    // Torso, arms, head.
    const pal = this.palette;
    const skin = pick(pal.skin, look?.[0]);
    const torso = this.#joint(this._torso, body, 0, HIP_Y, 0, p.torsoRx, p.torsoRy, p.roll);
    // Vary shoulder breadth and chest depth without changing stride or height.
    const build = Math.abs(look?.[2] | 0) % 3;
    const breadth = seed ? .88 + ((seed >>> 17) & 15) * .018 : 1 + build * .03;
    const depth = seed ? .925 + ((seed >>> 21) & 15) * .022 : 1 + build * .055;
    this._tmp.makeScale(breadth, 1, depth);
    P.torso.setMatrixAt(i, this._tmp2.multiplyMatrices(torso, this._tmp));
    for (let side = 0; side < 2; side++) {
      const arm = side ? p.armR : p.armL;
      const j = i * 2 + side;
      this.#joint(this._upper, torso, (side ? SHOULDER_X : -SHOULDER_X) * breadth, SHOULDER_Y, 0, arm[0], 0, arm[1]);
      P.upperArm.setMatrixAt(j, this._upper);
      this.#joint(this._lower, this._upper, 0, -UPPER_ARM, 0, side ? p.elbowR : p.elbowL, 0, 0);
      P.forearm.setMatrixAt(j, this._lower);
      if (portrait && !armed && !s.guard) {
        if (!side && seed) this.accessories.wrist(seed, this._lower);
        const wave = side && (s.greeting > .45 || (anim === 'chat' && p.elbowR > .96));
        const hand = side ? (prop ? P.gripR : wave ? P.wave : P.fingersR) : (carrying ? P.gripL : P.fingersL);
        hand.setMatrixAt(hand.count, this._lower);
        hand.setColorAt(hand.count++, skin);
      }
      if (side && prop && distance < 58) this.items.add(prop, this._lower, heading, k, seed, this.still ? 0 : t);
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
    if (!s.noHead && portrait) {
      this.headJoint.copy(this._upper);
      if (seed) this.accessories.head(seed, haircut(hair), this._upper);
      this.portraits.add(this._upper, skin, pal.hair[hair], haircut(hair), seed || s.face || 0,
        this.still ? 0 : t, anim === 'chat', THREE.MathUtils.clamp(s.glance || 0, -.9, .9));
    } else if (!s.noHead) {
      P.head.setMatrixAt(this.n.head++, this._upper);
      // Compress the swept crown toward the brow for shorter cuts.
      const batch = this.haircuts[haircut(hair)];
      const cut = batch === P.hair ? hair % 3 : 0;
      this._tmp.makeScale(1, 1 - cut * .065, 1);
      this._tmp.setPosition(0, .218 * cut * .065, 0);
      batch.setMatrixAt(batch.count, this._tmp2.multiplyMatrices(this._upper, this._tmp));
      batch.setColorAt(batch.count++, this.palette.hair[hair]);
      this.n.hair++;
    }
    if (armed) {
      const w = ARMORY_STYLES[s.weapon];
      this.#joint(this._upper, torso, 0.09, SHOULDER_Y - 0.03, 0.03, propPitch, 0, 0);
      this._tmp.makeTranslation(0, -w.offset, 0);
      P[s.weapon].setColorAt(this.n[s.weapon], s.finish ? this._c.fromArray(s.finish) : this._c.setRGB(1,1,1));
      P[s.weapon].setMatrixAt(this.n[s.weapon]++, this._lower.multiplyMatrices(this._upper, this._tmp));
    }

    // Colours.
    let top = Number.isFinite(s.tint) ? this._c.setHex(s.tint) : pick(pal.top, look?.[1]);
    let bottom = pick(pal.bottom, look?.[2]);
    if (seed && this.camera) {
      // Vary dye saturation and ageing without modifying shared palette entries.
      top = this._dye.copy(top).offsetHSL(((seed >>> 9) % 17 - 8) * .005, -.075, -.095 + ((seed >>> 3) % 18) * .009);
      bottom = this._pants.copy(bottom).offsetHSL(0, -.03, -.042 + (seed % 12) * .009);
    }
    if (!s.noHead && !portrait) {
      P.head.setColorAt(this.n.head - 1, skin);
    }
    P.torso.setColorAt(i, top);
    for (let side = 0; side < 2; side++) {
      P.upperArm.setColorAt(i * 2 + side, top);
      P.forearm.setColorAt(i * 2 + side, skin);
      P.thigh.setColorAt(i * 2 + side, bottom);
      P.shin.setColorAt(i * 2 + side, bottom);
    }
    if (dressed && (seed || s.outfit != null)) {
      const seated = anim === 'sit' || anim === 'passenger';
      this.outfits.add(i, s.civilian ? s.id : 'local-avatar', look, top, bottom, s.outfit, seated ? false : s.pack);
    }
    return gait?.footfall;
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
      if (!mesh.count) continue;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * mesh.instanceMatrix.itemSize);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh !== P.shoe) {
        mesh.instanceColor.clearUpdateRanges();
        mesh.instanceColor.addUpdateRange(0, mesh.count * mesh.instanceColor.itemSize);
        mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  /** Free GPU resources. */
  dispose() {
    const P = Object.values(this.parts);
    P[0].material.dispose();
    for (const mesh of P) { mesh.geometry.dispose(); mesh.dispose(); }
  }
}
