// Secondary motion and handheld items follow the same joints as the hands.
// Stable identity keeps a walker's build and belongings across host transfers.
import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';
import { hasUmbrella } from './pedestrian-weather.js';

const TAU = 2 * Math.PI;
const clamp = THREE.MathUtils.clamp;
const ivory = [0.89, 0.83, 0.73];
const carbon = [0.022, 0.024, 0.026];
const metal = [0.25, 0.26, 0.28];
const berries = [0x78516b, 0x456775, 0xb94f39, 0xd09538, 0x3d514e, 0x394765].map((c) => new THREE.Color(c));

export function streetSeed(id) {
  let n = (id | 0) + 0x9e3779b9;
  n = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
  n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
  return (n ^ (n >>> 15)) >>> 0;
}

function coffee() {
  const m = new Mesher();
  m.loft(
    [
      [-0.069, 0.032, 0.032],
      [0.071, 0.043, 0.043],
    ],
    16,
    ivory,
  );
  m.loft(
    [
      [-0.044, 0.035, 0.035],
      [0.026, 0.041, 0.041],
    ],
    16,
    [0.5, 0.285, 0.112],
    null,
    false,
  );
  m.loft(
    [
      [0.064, 0.046, 0.046],
      [0.074, 0.046, 0.046],
      [0.077, 0.042, 0.042],
      [0.084, 0.04, 0.04],
    ],
    16,
    carbon,
  );
  m.loft(
    [
      [0.084, 0.031, 0.031],
      [0.085, 0.031, 0.031],
    ],
    12,
    [0.08, 0.064, 0.052],
  );
  m.box(0.014, 0.003, 0.005, 0, 0.086, -0.034, carbon);
  m.geometry(
    new THREE.SphereGeometry(1, 12, 6).scale(0.016, 0.016, 0.003).translate(0, -0.008, -0.038),
    [0.03, 0.102, 0.061],
  );
  m.beam([-0.005, -0.015, -0.042], [0.005, -0.003, -0.042], 0.001, 0.0015, ivory, 5);
  return m.build();
}

function phone() {
  const m = new Mesher();
  m.box(0.073, 0.146, 0.01, 0, 0.024, 0, carbon);
  m.box(0.066, 0.131, 0.001, 0, 0.024, 0.0055, [0.18, 0.37, 0.55]);
  m.box(0.045, 0.021, 0.001, -0.006, 0.067, 0.0065, [0.64, 0.8, 0.91]);
  for (let i = 0; i < 4; i++) m.box(0.039 - 0.004 * (i % 2), 0.003, 0.001, -0.008, 0.04 - i * 0.012, 0.0065, ivory);
  m.box(0.012, 0.002, 0.002, 0, 0.093, 0.005, metal);
  for (const y of [0.068, 0.083]) m.beam([-0.021, y, -0.005], [-0.021, y, -0.008], 0.006, 0.006, metal, 10);
  return m.build();
}

// Curved tensioned gores. The ribs sit below the crown and an array of small
// ferrules closes each scallop at the end of its spoke.
function umbrella() {
  const m = new Mesher(),
    ribs = 8;
  const point = (a, r, t) => {
    const bow = Math.sin(t * Math.PI);
    const length = r * (0.599 - 0.024 * r * bow);
    return [length * Math.sin(a), 0.948 - 0.232 * r * r + 0.026 * r * bow, -length * Math.cos(a)];
  };
  for (let i = 0; i < ribs; i++) {
    const p = (r, t = 0) => point(((i + t) * TAU) / ribs, r, t);
    for (let j = 0; j < 4; j++) {
      const a = j / 4,
        b = (j + 1) / 4;
      m.beam(p(a), p(b), 0.0038, 0.0034, carbon, 4);
      for (let k = 0; k < 4; k++) {
        const l = k / 4,
          r = (k + 1) / 4;
        const q = [p(a, l), p(b, l), p(b, r), p(a, r)];
        const c = (i % 2 ? 0.94 : 1.06) * (1 - 0.043 * j);
        m.quad(...q, [c, c, c], [0, 1, 0]);
        m.quad(...q, [0.39, 0.4, 0.46], [0, -1, 0]);
        if (j === 3) m.beam(q[1], q[2], 0.004, 0.004, [0.31, 0.31, 0.33], 4);
      }
    }
    m.beam([0, 0.535, 0], p(0.57), 0.003, 0.003, metal, 4);
    m.beam(p(1), p(1.025), 0.005, 0.004, carbon, 6);
  }
  m.beam([0, -0.042, 0], [0, 0.974, 0], 0.008, 0.005, metal, 8);
  m.beam([0, 0.943, 0], [0, 0.997, 0], 0.015, 0.009, carbon, 10);
  m.beam([0, -0.104, 0], [0, 0.059, 0], 0.014, 0.013, carbon, 8);
  const hook = (a) => [0.033 * (1 - Math.cos(a)), -0.104 - 0.033 * Math.sin(a), 0];
  for (let j = 0; j < 8; j++) m.beam(hook((j * Math.PI) / 8), hook(((j + 1) * Math.PI) / 8), 0.012, 0.012, carbon, 6);
  return m.build();
}

// Only play gestures when the right hand is free. A glance may accompany a
// greeting or a conversation, but never overrides the crossing pose.
export function streetMotion(p, s, anim, gait, seed, t, rain) {
  const walking = anim === 'walk';
  const watching = anim === 'watch-traffic';
  const casual = walking || watching || anim === 'idle' || anim === 'chat' || anim === 'browse';
  if (!casual) {
    // Keep the same canopy through a crossing without changing the traffic glance.
    return anim === 'sidestep' && hasUmbrella(seed, rain) ? 'umbrella' : null;
  }
  const phase = (seed & 1023) * 0.00614;
  const breathe = Math.sin(t * (1.35 + ((seed >>> 10) & 7) * 0.078) + phase);
  const stroll = gait?.weight || 0;
  const cycle = (gait?.phase ?? 0) * TAU;
  const lean = ((seed >>> 13) & 15) / 15;
  const sway = Math.sin(t * 0.73 + phase);
  const shift = 0.038 * sway * (1 - stroll);
  p.torsoRx -= 0.012 + 0.099 * lean + 0.011 * breathe;
  p.headRx += 0.065 * lean + 0.014 * Math.sin(t * 2 + phase);
  // People supplies the driver's bearing while stopped. Ease the usual
  // walking head movements back in after that last look down the lane.
  const casualLook = watching ? 0 : 1 - (gait?.curb || 0);
  p.torsoRy += shift * casualLook;
  p.headRy += (0.1 * sway + 0.12 * Math.sin(t * 0.63 + phase * 2) - 0.35 * p.torsoRy) * casualLook;
  p.roll = -0.027 * Math.sin(cycle - 0.25) * stroll + shift * 0.48;
  p.headRoll = 0.035 * Math.cos(t * 0.71 + phase) - p.roll * 0.78;
  if (anim === 'idle' || walking || watching) {
    const swing = (lean - 0.5) * 0.22 * stroll * Math.cos(cycle);
    p.elbowL += 0.045 + 0.16 * lean;
    p.elbowR += 0.17 - 0.1 * lean;
    p.armR[0] += swing + 0.016 * breathe;
    p.armL[0] -= swing + 0.012 * breathe;
    p.armR[1] += 0.024 * (1 + lean);
    p.armL[1] -= 0.026 * (1 + lean);
  }
  const glance = clamp(s.glance || 0, -0.88, 0.88);
  if (!watching) {
    p.headRy -= glance * 0.84;
    p.torsoRy -= glance * 0.16;
  }
  const greet = watching ? 0 : clamp(s.greeting || 0, 0, 1);
  p.headRx -= greet * 0.085;
  // Each speaker has a different reach and emphasis. Listeners shift
  // their gaze between the other person's face and their hand gestures.
  if (anim === 'chat') {
    const speaking = Math.max(0, Math.sin(1.27*t));
    const weight = .54 + .46*lean;
    const nod = Math.sin(t*4.72+phase);
    p.headRoll += .067*(1-speaking)*sway;
    p.headRx -= .064*(1-speaking)*(1+nod);
    p.torsoRy += .105*speaking*nod;
    p.armR[1] += (.21*lean-.19)*speaking;
    p.armR[0] *= weight;
    p.elbowR += .19*speaking*Math.sin(7*t+phase);
    p.armL[1] -= .15*(1-speaking)*(1+nod);
    p.elbowL += .29*weight*(1+nod);
  }
  let item = hasUmbrella(seed, rain) ? 'umbrella' : null;
  if (!item && (anim === 'idle' || walking || watching || anim === 'browse')) {
    if (seed % 6 === 2) item = 'coffee';
    else if ((seed % 6 === 3 || seed % 6 === 4) && !walking && !watching) item = 'phone';
  }
  if (item === 'coffee') {
    const raise = Math.max(0, Math.sin(.74*t+phase)) ** 4;
    p.armR[0] = .15+.035*sway+.32*raise;
    p.armR[1] = .095-.21*raise;
    p.elbowR = 1.38+.11*breathe+.47*raise;
    p.headRx -= .081*raise;
  } else if (item === 'phone') {
    const check = Math.max(0, Math.cos(.87*t+phase))**3;
    const read = 1 - Math.max(Math.abs(glance),check);
    p.armR[0] = .18+.17*read;
    p.armR[1] = -.11-.08*read;
    p.elbowR = 1.19+.68*read+.08*sway;
    p.headRx -= (.47+.03*breathe)*read;
    p.headRy -= .21*read;
    p.headRoll += .065*sway*read;
  } else if (greet && !item) {
    waveHello(p, greet, t);
  }
  return item;
}

export function waveHello(p, greet, t) {
  p.armR[0] += (0.32 - p.armR[0]) * greet;
  p.armR[1] += (0.64 + 0.14 * Math.sin(t * 13) - p.armR[1]) * greet;
  p.elbowR += (2.28 - p.elbowR) * greet;
}

export class StreetProps {
  constructor(make, parts) {
    this.batches = {};
    for (const [name, build] of Object.entries({ coffee, phone, umbrella })) {
      this.batches[name] = parts[name] = make(name, build(), 1);
    }
    this.p = new THREE.Vector3();
    this.axis = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
    this.yaw = new THREE.Quaternion();
    this.rotation = new THREE.Euler();
    this.quat = new THREE.Quaternion();
    this.scale = new THREE.Vector3();
    this.mat = new THREE.Matrix4();
  }
  begin() {
    for (const m of Object.values(this.batches)) m.count = 0;
  }
  add(item, arm, heading, k, seed, t, torso, wind) {
    const batch = this.batches[item];
    const canopy = item === 'umbrella';
    const screen = item === 'phone';
    const i = batch.count++;
    this.p.set(screen ? -0.034 : canopy ? -0.018 : -0.046, -0.293, screen ? -0.039 : -0.02).applyMatrix4(arm);
    if (canopy) {
      // Aim above the real head position, allowing for turning, leaning and
      // different builds. A crosswind from the west always tips the crown west.
      const toFace = this.axis.set(0, .76, -.04).applyMatrix4(torso).sub(this.p).multiplyScalar(1 / k);
      const tilt = Math.min(.19, wind.z * .041) * (.91 + .09 * Math.sin(t * 1.9 + (seed & 31)));
      const { x, y, z } = toFace;
      const axis = this.axis.set(.83 * x - wind.x * tilt, 0, .83 * z - wind.y * tilt);
      // At brow height leave 19 cm of horizontal clearance for the face
      // and hat brim. Limit only the component pointing toward the face.
      const span = Math.hypot(x, z);
      if (span > .001 && y > .001) {
        const excess = (x * axis.x + z * axis.z - span * (span - .19) / y) / (span * span);
        if (excess > 0) {
          axis.x -= x * excess;
          axis.z -= z * excess;
        }
      }
      axis.clampLength(0, .51);
      axis.y = 1;
      this.quat.setFromUnitVectors(this.up, axis.normalize()).multiply(this.yaw.setFromAxisAngle(this.up, -heading));
    } else {
      this.rotation.set(screen ? -.56 + .082 * Math.sin(2 * t) : .03, -heading + (screen ? -.34 : 0), .01, 'YXZ');
      this.quat.setFromEuler(this.rotation);
    }
    this.mat.compose(this.p, this.quat, this.scale.setScalar(k));
    batch.setMatrixAt(i, this.mat);
    if (canopy) batch.setColorAt(i, berries[(seed >>> 4) % berries.length]);
  }
}
