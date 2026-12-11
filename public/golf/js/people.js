// Original townspeople drawn as instanced body parts.
import * as THREE from 'three';
import { ARMORY_STYLES, heldArmoryModel } from './armory-models.js';
import { shadeOutdoorInstances } from './canopy-shadows.js';
import { advanceGait, ANKLE_Y, gaitFoot, gaitState, HIP_X, HIP_Y, SHIN, solveLeg, THIGH } from './person-gait.js';
import { Mesher } from './vehicles-view.js';

/** Palettes indexed by a person's `look: [skin, top, bottom, hair]`. */
export const LOOKS = {
  skin: [0xf1c9a5, 0xe0ac87, 0xc68b62, 0xa06a45, 0x7a4b2e, 0x553321],
  top: [0x2f5d9e, 0xb8382f, 0xe8e4da, 0x3c7a46, 0x2a2d33, 0xd9a53a, 0x7a4f8f, 0x8c939c, 0x1f7a7a, 0xd66f8f],
  bottom: [0x2c3e5c, 0x23262b, 0x6b5a45, 0xb7a684, 0x51565e, 0x3d4a33],
  hair: [0x1d1612, 0x3b2617, 0x6e4a2a, 0xc9a56b, 0x9a9a96],
};

// Skeleton (metres, standing, feet on y = 0, facing -Z).
const SHOULDER_Y = 0.49; // above the hip centre
const SHOULDER_X = 0.212;
const NECK_Y = 0.56;
const UPPER_ARM = 0.3;

const W = [1, 1, 1];
const STITCH = [0.79, 0.79, 0.78];
const SHOE = [0.16, 0.15, 0.14];
const SOLE = [0.49, 0.47, 0.43];
const TAU = Math.PI * 2;

function ellipsoid(m, x, y, z, rx, ry, rz, shade, segments = 8, rings = 5) {
  const shape = new THREE.SphereGeometry(1, segments, rings).scale(rx, ry, rz).translate(x, y, z);
  m.geometry(shape, shade);
}

function headGeometry() {
  const m = new Mesher();
  m.loft([[-0.024, 0.054, 0.049, 0.012], [0.111, 0.045, 0.041, 0.009]], 8, [0.88, 0.86, 0.84], null, false);
  const skull = new THREE.SphereGeometry(1, 12, 9);
  const vertices = skull.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
    const jaw = 1 - 0.24 * Math.max(0, -y);
    const face = z < 0 ? -0.099 * Math.pow(-z, 0.64) : 0.102 * z;
    vertices.setXYZ(i, 0.1 * x * jaw, 0.181 + 0.114 * y, face);
  }
  skull.computeVertexNormals();
  m.geometry(skull, W);
  ellipsoid(m, 0, 0.166, -0.099, 0.014, 0.027, 0.019, [1.02, 0.98, 0.95]);
  ellipsoid(m, 0, 0.129, -0.091, 0.025, 0.004, 0.006, [0.66, 0.49, 0.47], 8, 3);
  for (const side of [-1, 1]) {
    ellipsoid(m, side * 0.094, 0.18, 0.004, 0.013, 0.024, 0.013, [0.86, 0.76, 0.72], 6, 4);
    ellipsoid(m, side * 0.036, 0.192, -0.094, 0.016, 0.007, 0.004, [1.22, 1.18, 1.13], 6, 3);
    ellipsoid(m, side * 0.035, 0.192, -0.098, 0.006, 0.006, 0.003, [0.12, 0.115, 0.105], 6, 3);
    ellipsoid(m, side * 0.039, 0.209, -0.088, 0.02, 0.0045, 0.008, [0.48, 0.40, 0.36], 6, 3);
  }
  return m.build();
}

function hairGeometry() {
  const m = new Mesher();
  const s = new THREE.Vector3(0.95, 1.1, 1.03);
  // A cap tilted back so the forehead shows, plus the back of the head.
  m.geometry(new THREE.SphereGeometry(0.112, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), W,
    new THREE.Matrix4().compose(new THREE.Vector3(0, 0.195, 0.006), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.38), s));
  m.geometry(new THREE.SphereGeometry(0.11, 6, 4, 0, Math.PI, 0.3, Math.PI * 0.42), W,
    new THREE.Matrix4().compose(new THREE.Vector3(0, 0.19, 0.008), new THREE.Quaternion(), s));
  return m.build();
}

function torsoGeometry() {
  const m = new Mesher();
  m.loft([[-0.039, 0.175, 0.108], [-0.02, 0.184, 0.112], [0.11, 0.159, 0.107],
    [0.25, 0.155, 0.101], [0.41, 0.188, 0.117, -0.008], [0.5, 0.205, 0.108],
    [0.551, 0.16, 0.093, 0.004], [0.585, 0.09, 0.065, 0.01]], 12, W);
  // A stitched hem and a raised collar share the shirt's instance colour.
  m.loft([[-0.04, 0.177, 0.11], [-0.024, 0.185, 0.113]], 12, STITCH, null, false);
  m.loft([[0.555, 0.145, 0.089, 0.006], [0.582, 0.099, 0.073, 0.009], [0.6, 0.086, 0.063, 0.01]], 12, STITCH, null, false);
  return m.build();
}

function upperArmGeometry() {
  const m = new Mesher();
  m.geometry(new THREE.SphereGeometry(0.054, 8, 6), W);
  m.loft([[-UPPER_ARM + 0.025, 0.045, 0.047], [-0.15, 0.05, 0.052], [0.025, 0.056, 0.056]], 8, W);
  m.loft([[-UPPER_ARM + 0.024, 0.047, 0.049], [-UPPER_ARM + 0.043, 0.048, 0.05]], 8, STITCH, null, false);
  return m.build();
}

function forearmGeometry() {
  const m = new Mesher();
  m.geometry(new THREE.SphereGeometry(0.041, 7, 5), W); // elbow
  m.loft([[-0.238, 0.028, 0.033], [-0.1, 0.042, 0.047], [0.02, 0.043, 0.043]], 8, W, null, false);
  ellipsoid(m, 0, -0.272, -0.004, 0.027, 0.053, 0.037, [0.96, 0.94, 0.92]);
  return m.build();
}

function thighGeometry() {
  const m = new Mesher();
  m.loft([[-THIGH - 0.014, 0.056, 0.06], [-0.2, 0.072, 0.08], [-0.075, 0.09, 0.099],
    [0.035, 0.105, 0.102], [0.067, 0.09, 0.094]], 8, W);
  return m.build();
}

function shinGeometry() {
  const m = new Mesher();
  m.geometry(new THREE.SphereGeometry(0.057, 8, 5), W); // knee
  m.loft([[-SHIN + 0.014, 0.039, 0.043], [-0.24, 0.045, 0.05],
    [-0.124, 0.05, 0.055], [0.01, 0.058, 0.06]], 8, W, null, false);
  m.loft([[-SHIN + 0.012, 0.04, 0.044], [-SHIN + 0.027, 0.041, 0.045]], 8, STITCH, null, false);
  return m.build();
}

function shoeGeometry() {
  const m = new Mesher();
  m.loft([[-ANKLE_Y, 0.046, 0.119, -0.063], [-0.062, 0.051, 0.125, -0.063]], 8, SOLE);
  m.loft([[-0.062, 0.05, 0.124, -0.063], [-0.036, 0.05, 0.12, -0.06],
    [-0.004, 0.042, 0.083, -0.026], [0.024, 0.035, 0.047]], 8, SHOE);
  return m.build();
}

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

function locomotionPose(p, anim, gait, heading, scale, floorAt) {
  const { feet } = p;
  gaitFoot(feet[0], gait, 0, heading, scale, floorAt);
  gaitFoot(feet[1], gait, 1, heading, scale, floorAt);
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
      mesh.count = 0;
      mesh.name = `person-${name}`;
      this.group.add(mesh);
      return mesh;
    };
    this.parts = {
      head: make('head', headGeometry(), 1),
      hair: make('hair', hairGeometry(), 1),
      torso: make('torso', torsoGeometry(), 1),
      upperArm: make('upper-arm', upperArmGeometry(), 2),
      forearm: make('forearm', forearmGeometry(), 2),
      thigh: make('thigh', thighGeometry(), 2),
      shin: make('shin', shinGeometry(), 2),
      shoe: make('shoe', shoeGeometry(), 2),
    };
    for (const id of ARMORY_MODELS) this.parts[id] = make(`held-${id}`, heldArmoryModel(id), 1);
    this.list = Object.values(this.parts);
    this.count = 0;
    this.n = { head: 0, hair: 0, pistol: 0, shotgun: 0, rifle: 0 };
    this.gaits = new Map();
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

  /** Start a frame. */
  begin(time = 0) {
    this.count = 0;
    this.n.head = 0; this.n.hair = 0;
    for (const id of ARMORY_MODELS) this.n[id] = 0;
    this.clock = time;
    if (time >= this.pruneAt) {
      this.pruneAt = time + 2;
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
    const anim = s.anim ?? 'idle';
    const t = Number.isFinite(s.t) ? s.t : 0;
    const look = s.look ?? null;
    const pitch = THREE.MathUtils.clamp(Number.isFinite(s.pitch) ? s.pitch : 0, -1.2, 1.2);
    const x = Number.isFinite(s.x) ? s.x : 0;
    const y = Number.isFinite(s.y) ? s.y : 0;
    const z = Number.isFinite(s.z) ? s.z : 0;
    const heading = Number.isFinite(s.heading) ? s.heading : 0;
    // Vary heights by up to 3.6%. Apply the same scale to world-space stride distance.
    const hv = look ? ((((look[0] | 0) * 7 + (look[1] | 0) * 3 + (look[2] | 0) * 5 + (look[3] | 0) + 3) % 7) + 7) % 7 - 3 : 0;
    const k = 1 + hv * 0.012;
    const p = this._pose;
    pose(p, anim, t, look);
    const walking = anim === 'walk' || anim === 'run' || anim === 'flee' || anim === 'sidestep' || anim === 'push-bike';
    let gait = this.gaits.get(s.id);
    if (s.id != null && (walking || anim === 'idle' || anim === 'watch-traffic')) {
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
    const articulated = gait && (gait.weight > 0.008 || s.floorAt);
    if (articulated) locomotionPose(p, anim, gait, heading, k, s.floorAt);
    if (s.punch >= 0 && s.punch < 1) {
      const extension = Math.sin(Math.PI * Math.sqrt(s.punch));
      p.torsoRy = -0.28 * extension;
      p.armR[0] = 0.55 + 1.06 * extension;
      p.elbowR = 1.48 * (1 - extension);
      p.armL[0] = 0.44;
      p.elbowL = 1.55;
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
    this._p.set(x, y, z);
    const root = this._root.compose(this._p, this._q, this._s.set(k, k, k));
    // Body: rotate the whole figure about the hip centre (swim, down), then put the hips back.
    this.#joint(this._tmp2, root, 0, HIP_Y + p.bodyY, 0, p.bodyRx, 0, 0);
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
        this._upper.multiply(this._tmp);
      }
      P.shoe.setMatrixAt(j, this._upper);
    }
    // Torso, arms, head.
    const torso = this.#joint(this._torso, body, 0, HIP_Y, 0, p.torsoRx, p.torsoRy, 0);
    P.torso.setMatrixAt(i, torso);
    for (let side = 0; side < 2; side++) {
      const arm = side ? p.armR : p.armL;
      const j = i * 2 + side;
      this.#joint(this._upper, torso, side ? SHOULDER_X : -SHOULDER_X, SHOULDER_Y, 0, arm[0], 0, arm[1]);
      P.upperArm.setMatrixAt(j, this._upper);
      this.#joint(this._lower, this._upper, 0, -UPPER_ARM, 0, side ? p.elbowR : p.elbowL, 0, 0);
      P.forearm.setMatrixAt(j, this._lower);
    }
    if (!s.noHead) {
      this.#joint(this._upper, torso, 0, NECK_Y, 0, p.headRx, p.headRy, 0);
      P.head.setMatrixAt(this.n.head++, this._upper);
      P.hair.setMatrixAt(this.n.hair++, this._upper);
    }
    if (armed) {
      const w = ARMORY_STYLES[s.weapon];
      this.#joint(this._upper, torso, 0.09, SHOULDER_Y - 0.03, 0.03, propPitch, 0, 0);
      this._tmp.makeTranslation(0, -w.offset, 0);
      P[s.weapon].setMatrixAt(this.n[s.weapon]++, this._lower.multiplyMatrices(this._upper, this._tmp));
    }

    // Colours.
    const pal = this.palette;
    const skin = pick(pal.skin, look?.[0]);
    const top = Number.isFinite(s.tint) ? this._c.setHex(s.tint) : pick(pal.top, look?.[1]);
    const bottom = pick(pal.bottom, look?.[2]);
    if (!s.noHead) {
      P.head.setColorAt(this.n.head - 1, skin);
      P.hair.setColorAt(this.n.hair - 1, pick(pal.hair, look?.[3]));
    }
    P.torso.setColorAt(i, top);
    for (let side = 0; side < 2; side++) {
      P.upperArm.setColorAt(i * 2 + side, top);
      P.forearm.setColorAt(i * 2 + side, skin);
      P.thigh.setColorAt(i * 2 + side, bottom);
      P.shin.setColorAt(i * 2 + side, bottom);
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
    P.hair.count = this.n.hair;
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
