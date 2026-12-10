// People: generic invented adults built from simple shapes, drawn as instanced body parts.
import * as THREE from 'three';
import { shadeOutdoorInstances } from './canopy-shadows.js';
import { Mesher } from './vehicles-view.js';

/** Palettes indexed by a person's `look: [skin, top, bottom, hair]`. */
export const LOOKS = {
  skin: [0xf1c9a5, 0xe0ac87, 0xc68b62, 0xa06a45, 0x7a4b2e, 0x553321],
  top: [0x2f5d9e, 0xb8382f, 0xe8e4da, 0x3c7a46, 0x2a2d33, 0xd9a53a, 0x7a4f8f, 0x8c939c, 0x1f7a7a, 0xd66f8f],
  bottom: [0x2c3e5c, 0x23262b, 0x6b5a45, 0xb7a684, 0x51565e, 0x3d4a33],
  hair: [0x1d1612, 0x3b2617, 0x6e4a2a, 0xc9a56b, 0x9a9a96],
};

// Skeleton (metres, standing, feet on y = 0, facing -Z).
const HIP_Y = 0.92;
const HIP_X = 0.1;
const SHOULDER_Y = 0.5; // above the hip centre
const SHOULDER_X = 0.225;
const NECK_Y = 0.56;
const UPPER_ARM = 0.3;
const THIGH = 0.42;

const W = [1, 1, 1];
const STITCH = [0.79, 0.79, 0.78];
const SHOE = [0.34, 0.33, 0.32];
const SOLE = [0.85, 0.82, 0.75];

function headGeometry() {
  const m = new Mesher();
  m.loft([[-0.03, 0.05, 0.05], [0.11, 0.048, 0.048]], 8, [0.93, 0.93, 0.93]);
  m.geometry(new THREE.SphereGeometry(0.105, 10, 7), W, new THREE.Matrix4().compose(new THREE.Vector3(0, 0.19, 0), new THREE.Quaternion(), new THREE.Vector3(0.92, 1.1, 1)));
  m.box(0.03, 0.05, 0.045, 0, 0.175, -0.1, [0.9, 0.9, 0.9]);
  for (const s of [-1, 1]) m.box(0.014, 0.038, 0.026, s * 0.094, 0.185, 0.008, [0.9, 0.9, 0.9]);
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
  m.loft([[-0.07, 0.165, 0.105], [0.08, 0.17, 0.11], [0.26, 0.155, 0.1], [0.42, 0.19, 0.115, -0.008], [0.52, 0.2, 0.105], [0.585, 0.09, 0.065, 0.01]], 12, W);
  // A stitched hem and a raised collar share the shirt's instance colour.
  m.loft([[-0.07, 0.167, 0.107], [-0.053, 0.169, 0.108]], 12, STITCH, null, false);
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
  m.loft([[0.02, 0.043, 0.043], [-0.23, 0.034, 0.034]], 8, W);
  m.box(0.05, 0.1, 0.08, 0, -0.27, -0.005, [0.96, 0.96, 0.96]);
  return m.build();
}

function thighGeometry() {
  const m = new Mesher();
  m.loft([[0.05, 0.085, 0.09], [-0.2, 0.072, 0.078], [-THIGH - 0.01, 0.056, 0.06]], 8, W);
  return m.build();
}

function shinGeometry() {
  const m = new Mesher();
  m.geometry(new THREE.SphereGeometry(0.057, 8, 5), W); // knee
  m.loft([[0.01, 0.058, 0.06], [-0.2, 0.05, 0.055], [-0.43, 0.04, 0.042]], 8, W);
  // Bevel the toe and give the shoe a separate sole without another draw call.
  m.loft([[-0.5, 0.049, 0.121, -0.064], [-0.484, 0.053, 0.125, -0.063]], 10, SOLE);
  m.loft([[-0.484, 0.052, 0.124, -0.063], [-0.453, 0.052, 0.121, -0.061],
    [-0.419, 0.041, 0.078, -0.029], [-0.406, 0.035, 0.043]], 10, SHOE);
  return m.build();
}

function weaponGeometry() {
  // A unit box along -Y from the origin; each instance is scaled to the weapon's size.
  return new Mesher().box(1, 1, 1, 0, -0.5, 0, W).build();
}

const WEAPONS = {
  pistol: { len: 0.2, w: 0.035, h: 0.11, start: 0.5 },
  shotgun: { len: 0.95, w: 0.05, h: 0.085, start: -0.06 },
  rifle: { len: 0.9, w: 0.055, h: 0.11, start: -0.06 },
};
const WEAPON_DARK = 0x1e2024;

/** A pose: angles in radians, offsets in metres. Reused for every person. */
function newPose() {
  return { bodyY: 0, bodyRx: 0, torsoRx: 0, torsoRy: 0, headRx: 0, armL: [0, 0], armR: [0, 0], elbowL: 0, elbowR: 0, legL: [0, 0], legR: [0, 0], kneeL: 0, kneeR: 0 };
}

const TAU = Math.PI * 2;

/** Palette entry for an index, wrapping and tolerating missing values. */
function pick(list, idx) { return list[((Number.isInteger(idx) ? idx : 0) % list.length + list.length) % list.length]; }

/** Fill `p` for an animation at clock `t` (seconds). */
function pose(p, anim, t, speed, look) {
  p.bodyY = 0; p.bodyRx = 0; p.torsoRx = 0; p.torsoRy = 0; p.headRx = 0;
  p.armL[0] = 0.02; p.armL[1] = -0.08; p.armR[0] = 0.02; p.armR[1] = 0.08; p.elbowL = 0.12; p.elbowR = 0.12;
  p.legL[0] = 0; p.legL[1] = -0.02; p.legR[0] = 0; p.legR[1] = 0.02; p.kneeL = 0.03; p.kneeR = 0.03;
  switch (anim) {
    case 'walk': {
      const f = Number.isFinite(speed) && speed > 0.2 ? THREE.MathUtils.clamp(speed / 1.6, 0.6, 1.4) : 0.95;
      const ph = t * f * TAU;
      const s = Math.sin(ph), c = Math.cos(ph);
      p.legL[0] = 0.42 * s; p.legR[0] = -0.42 * s;
      p.kneeL = 0.08 + 0.65 * Math.max(0, c); p.kneeR = 0.08 + 0.65 * Math.max(0, -c);
      p.armL[0] = -0.36 * s; p.armR[0] = 0.36 * s;
      p.elbowL = 0.2 + 0.18 * Math.max(0, -s); p.elbowR = 0.2 + 0.18 * Math.max(0, s);
      p.torsoRy = 0.07 * s; p.torsoRx = -0.03;
      p.bodyY = -0.035 * Math.abs(s);
      break;
    }
    case 'run':
    case 'flee': {
      const f = Number.isFinite(speed) && speed > 1 ? THREE.MathUtils.clamp(speed / 3.9, 1.1, 1.7) : 1.45;
      const ph = t * f * TAU;
      const s = Math.sin(ph), c = Math.cos(ph);
      p.legL[0] = 0.2 + 0.7 * s; p.legR[0] = 0.2 - 0.7 * s;
      p.kneeL = 0.35 + 1.1 * Math.max(0, c); p.kneeR = 0.35 + 1.1 * Math.max(0, -c);
      p.armL[0] = -0.6 * s; p.armR[0] = 0.6 * s; p.armL[1] = -0.12; p.armR[1] = 0.12;
      p.elbowL = 1.35; p.elbowR = 1.35;
      p.torsoRx = -0.17; p.torsoRy = 0.12 * s;
      p.bodyY = 0.05 * Math.abs(c) - 0.04;
      if (anim === 'flee') {
        const w = Math.sin(ph * 2) * 0.25;
        p.armL[0] = 2.6 + w; p.armR[0] = 2.6 - w; p.armL[1] = -0.35; p.armR[1] = 0.35;
        p.elbowL = 0.5; p.elbowR = 0.5; p.torsoRx = -0.08;
      }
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
      // (x, y, z) is the top of a seat cushion (see vehicleSeatOffsets); hands forward on a wheel.
      p.bodyY = -HIP_Y + 0.1; p.torsoRx = 0.06;
      p.legL[0] = 1.5; p.legR[0] = 1.5; p.legL[1] = -0.08; p.legR[1] = 0.08; p.kneeL = 0.7; p.kneeR = 0.7;
      p.armL[0] = 0.75; p.armR[0] = 0.75; p.armL[1] = -0.05; p.armR[1] = 0.05; p.elbowL = 0.55; p.elbowR = 0.55;
      break;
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

/**
 * All people as instanced body parts: head, hair, torso, upper arms, forearms, thighs, shins and
 * held weapons (8 draw calls whatever the crowd size). Per frame: `begin()`, `add(state)` for each
 * person, `end()`.
 */
export class People {
  /** @param {number} [max] largest crowd drawn in one frame */
  constructor(max = 64, shadows = null) {
    this.max = max;
    this.group = new THREE.Group();
    this.group.name = 'people';
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    shadeOutdoorInstances(material, shadows);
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
      weapon: make('weapon', weaponGeometry(), 1),
    };
    this.list = Object.values(this.parts);
    this.count = 0;
    this.n = { head: 0, hair: 0, weapon: 0 };
    this.palette = {};
    for (const [k, list] of Object.entries(LOOKS)) this.palette[k] = list.map((h) => new THREE.Color(h));
    this.weaponColor = new THREE.Color(WEAPON_DARK);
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
  begin() {
    this.count = 0;
    this.n.head = 0; this.n.hair = 0; this.n.weapon = 0;
  }

  /** out = parent * T(x, y, z) * R(rx, ry, rz) (XYZ order: the z swing applies first). */
  #joint(out, parent, x, y, z, rx, ry, rz) {
    this._e.set(rx, ry, rz, 'XYZ');
    this._tmp.makeRotationFromEuler(this._e);
    this._tmp.setPosition(x, y, z);
    return out.multiplyMatrices(parent, this._tmp);
  }

  /**
   * Queue one person for this frame.
   * @param {{x: number, y: number, z: number, heading: number, anim?: string, t?: number,
   *   look?: number[], tint?: number, weapon?: null|'pistol'|'shotgun'|'rifle', pitch?: number,
   *   speed?: number, noHead?: boolean}} s
   *   y is the ground under the feet (for 'swim' the water surface, for 'sit' the seat cushion).
   *   `speed` (m/s) tunes walk and run cadence; `noHead` hides head and hair for a close camera.
   */
  add(s) {
    if (this.count >= this.max) return;
    this.contacts?.person(s);
    const i = this.count++;
    const P = this.parts;
    const anim = s.anim ?? 'idle';
    const t = Number.isFinite(s.t) ? s.t : 0;
    const look = s.look ?? null;
    const pitch = THREE.MathUtils.clamp(Number.isFinite(s.pitch) ? s.pitch : 0, -1.2, 1.2);
    const p = this._pose;
    pose(p, anim, t, s.speed, look);
    if (s.punch >= 0 && s.punch < 1) {
      const extension = Math.sin(Math.PI * Math.sqrt(s.punch));
      p.torsoRy = -0.28 * extension;
      p.armR[0] = 0.55 + 1.06 * extension;
      p.elbowR = 1.48 * (1 - extension);
      p.armL[0] = 0.44;
      p.elbowL = 1.55;
    }

    const armed = s.weapon && WEAPONS[s.weapon] && anim !== 'swim' && anim !== 'down' && anim !== 'sit';
    if (armed) {
      // Aim along heading and pitch; the torso's lean is taken out so the aim holds while running.
      const a = Math.PI / 2 + pitch - p.torsoRx;
      p.torsoRy = 0;
      p.headRx = pitch * 0.6;
      if (s.weapon === 'pistol') {
        p.armR[0] = a; p.armR[1] = -0.25; p.elbowR = 0;
        p.armL[0] = a - 0.05; p.armL[1] = 0.42; p.elbowL = 0.15;
      } else {
        p.armR[0] = a - 0.57; p.armR[1] = -0.35; p.elbowR = 1.25;
        p.armL[0] = a - 0.1; p.armL[1] = 0.45; p.elbowL = 0.25;
      }
    }

    // Root: position, heading, a per-look height of plus or minus 3.6 per cent.
    const hv = look ? ((((look[0] | 0) * 7 + (look[1] | 0) * 3 + (look[2] | 0) * 5 + (look[3] | 0) + 3) % 7) + 7) % 7 - 3 : 0;
    const k = 1 + hv * 0.012;
    this._q.setFromAxisAngle(this._up, -(Number.isFinite(s.heading) ? s.heading : 0));
    this._p.set(Number.isFinite(s.x) ? s.x : 0, Number.isFinite(s.y) ? s.y : 0, Number.isFinite(s.z) ? s.z : 0);
    const root = this._root.compose(this._p, this._q, this._s.set(k, k, k));
    // Body: rotate the whole figure about the hip centre (swim, down), then put the hips back.
    this.#joint(this._tmp2, root, 0, HIP_Y + p.bodyY, 0, p.bodyRx, 0, 0);
    this._tmp.makeTranslation(0, -HIP_Y, 0);
    const body = this._body.multiplyMatrices(this._tmp2, this._tmp);

    // Legs.
    for (let side = 0; side < 2; side++) {
      const leg = side ? p.legR : p.legL;
      const j = i * 2 + side;
      this.#joint(this._upper, body, side ? HIP_X : -HIP_X, HIP_Y, 0, leg[0], 0, leg[1]);
      P.thigh.setMatrixAt(j, this._upper);
      this.#joint(this._lower, this._upper, 0, -THIGH, 0, -(side ? p.kneeR : p.kneeL), 0, 0);
      P.shin.setMatrixAt(j, this._lower);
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
      this.#joint(this._upper, torso, 0, NECK_Y, 0, p.headRx, 0, 0);
      P.head.setMatrixAt(this.n.head++, this._upper);
      P.hair.setMatrixAt(this.n.hair++, this._upper);
    }
    if (armed) {
      const w = WEAPONS[s.weapon];
      this.#joint(this._upper, torso, 0.09, SHOULDER_Y - 0.03, 0.03, Math.PI / 2 + pitch - p.torsoRx, 0, 0);
      this._tmp.compose(this._p.set(0, -w.start, 0), this._q.identity(), this._s.set(w.w, w.len, w.h));
      P.weapon.setMatrixAt(this.n.weapon, this._lower.multiplyMatrices(this._upper, this._tmp));
      P.weapon.setColorAt(this.n.weapon++, this.weaponColor);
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
  }

  /** Finish the frame: set instance counts and flag the buffers for upload. */
  end() {
    const n = this.count;
    const P = this.parts;
    P.torso.count = n;
    P.upperArm.count = P.forearm.count = P.thigh.count = P.shin.count = n * 2;
    P.head.count = this.n.head;
    P.hair.count = this.n.hair;
    P.weapon.count = this.n.weapon;
    for (const mesh of this.list) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Free GPU resources. */
  dispose() {
    const P = Object.values(this.parts);
    P[0].material.dispose();
    for (const mesh of P) { mesh.geometry.dispose(); mesh.dispose(); }
  }
}
