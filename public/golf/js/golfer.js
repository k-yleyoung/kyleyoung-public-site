// Right-handed golfer in ball-local coordinates. The target is -Z and the chest faces +X at address.
import * as THREE from 'three';
import { ANKLE_Y, HIP_X, HIP_Y, solveLeg } from './person-gait.js';
import { golfClubGeometry, golfClubProfile } from './golf-club-model.js';
import { M, Mesher } from './vehicles-view.js';

const shade = hex => new THREE.Color(hex).toArray();
const SKIN = shade(0xdba882), WARM = shade(0xb78562), HAIR = shade(0x4a3c32);
const TROUSERS = shade(0x364455), BELT = shade(0x353635);
const WHITE = shade(0xf1eee2), SOLE = shade(0x626963), STEEL = shade(0xc4cbd0);
const UP = new THREE.Vector3(0, 1, 0), TOE = new THREE.Vector3(0.121, 0.008, 0);
const WAIST = new THREE.Vector3(-0.14, -0.37, 0);
const PLANE = new THREE.Vector3(0.90, 0.43, 0).normalize();
const PUTT_PIVOT = new THREE.Vector3(-0.51, 1.24, 0);
const UPPER_ARM = 0.326, FOREARM = 0.293, THIGH = 0.420, SHIN = 0.407;
const STANCE = {
  wood: { x: -0.812, spread: 0.233, y: 0.897 },
  iron: { x: -0.768, spread: 0.208, y: 0.885 },
  putter: { x: -0.704, spread: 0.163, y: 0.865 },
};

// The town's own body (people.js), in its joint frames: shoulders over the hips, elbow, and the middle of the fist.
const BODY = { shoulderX: 0.19, shoulderY: 0.49, upper: 0.3, fist: 0.318, neckY: 0.56 };
const BALL_EYE = new THREE.Vector3(0, 0.03, 0);
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const _m = new THREE.Matrix4(), _pelvis = new THREE.Matrix4(), _trunk = new THREE.Matrix4(), _inverse = new THREE.Matrix4();
const _e = new THREE.Euler(), _turn = new THREE.Matrix4();
const _shoulder = [new THREE.Vector3(), new THREE.Vector3()], _fist = [new THREE.Vector3(), new THREE.Vector3()];
// Ball-local (chest +X, target -Z) to a body facing -Z.
const toBody = (v) => v.set(v.z, v.y, -v.x);

function oval(m, center, size, color, tilt = 0, segments = 8, rings = 5) {
  m.geometry(new THREE.SphereGeometry(1, segments, rings), color, M(...center, 0, 0, tilt, ...size));
}

function hipsGeometry() {
  const m = new Mesher();
  m.loft([[-0.135, 0.103, 0.149], [-0.041, 0.124, 0.178],
    [0.008, 0.136, 0.178], [0.037, 0.130, 0.174]], 12, TROUSERS);
  m.loft([[0.011, 0.137, 0.180], [0.039, 0.133, 0.178]], 12, BELT);
  m.box(0.013, 0.029, 0.045, 0.133, 0.026, 0, STEEL);
  for (const side of [-1, 1]) m.box(0.018, 0.045, 0.020, 0.107, 0.025, side * 0.106, TROUSERS);
  return m.build();
}

function shirtGeometry(shirt) {
  const m = new Mesher();
  m.loft([[-0.37, 0.129, 0.172, 0, -0.14], [-0.20, 0.14, 0.18, 0, -0.094],
    [0.038, 0.147, 0.209, 0, -0.015], [0.114, 0.119, 0.189, 0, 0.018],
    [0.156, 0.091, 0.125, 0, 0.036]], 12, shirt);
  m.beam([0.042, 0.122, 0], [0.076, 0.224, 0], 0.064, 0.057, SKIN, 8);
  m.loft([[0.147, 0.099, 0.105, 0, 0.037], [0.166, 0.081, 0.092, 0, 0.043]], 10, WHITE);
  for (const side of [-1, 1]) {
    m.tri([0.135, 0.151, 0], [0.115, 0.155, side * 0.063], [0.132, 0.104, side * 0.041],
      WHITE, [1, 0, 0]);
  }
  m.tri([0.128, 0.057, -0.019], [0.135, 0.061, 0.012], [0.139, 0.084, -0.004], WHITE, [1, 0, 0]);
  return m.build();
}

function headGeometry(shirt) {
  const m = new Mesher();
  m.loft([[-0.024, 0.065, 0.057, 0, 0.010], [0.012, 0.077, 0.072, 0, 0.017],
    [0.069, 0.092, 0.081, 0, 0.011], [0.114, 0.081, 0.077, 0, 0.006]], 12, SKIN);
  oval(m, [0.105, 0.042, 0], [0.024, 0.021, 0.019], SKIN);
  for (const side of [-1, 1]) {
    oval(m, [-0.015, 0.041, side * 0.078], [0.019, 0.024, 0.012], WARM, 0, 6, 4);
    m.box(0.006, 0.006, 0.018, 0.094, 0.062, side * 0.034, HAIR);
  }
  m.box(0.006, 0.004, 0.037, 0.092, 0.006, 0, WARM);
  m.loft([[0.092, 0.089, 0.084], [0.115, 0.100, 0.090],
    [0.153, 0.090, 0.083], [0.174, 0.050, 0.054]], 12, WHITE);
  m.loft([[0.093, 0.092, 0.087], [0.101, 0.095, 0.089]], 12, shirt);
  oval(m, [0.101, 0.095, 0], [0.073, 0.009, 0.074], WHITE, -0.06, 10, 4);
  return m.build();
}

function shoeGeometry() {
  const m = new Mesher();
  m.loft([[0.003, 0.151, 0.059, 0, 0.009], [0.023, 0.154, 0.063, 0, 0.009],
    [0.033, 0.144, 0.060, 0, 0.008]], 12, SOLE);
  m.loft([[0.024, 0.145, 0.060, 0, 0.009], [0.052, 0.141, 0.056, 0, 0.006],
    [0.066, 0.120, 0.051, 0, -0.007], [0.098, 0.078, 0.047, 0, -0.054]], 12, WHITE);
  for (let i = 0; i < 3; i++) m.box(0.009, 0.005, 0.066, -0.015 + 0.016 * i, 0.085 - 0.007 * i, 0, SOLE, 0, 0, -0.39);
  return m.build();
}

function armGeometry(shirt) {
  const sleeve = new Mesher(), forearm = new Mesher();
  sleeve.loft([[-0.10, 0.060, 0.061], [0.22, 0.073, 0.071], [0.58, 0.060, 0.059]], 10, shirt);
  sleeve.loft([[0.56, 0.061, 0.061], [0.61, 0.058, 0.058]], 10, WHITE);
  sleeve.loft([[0.58, 0.051, 0.052], [1, 0.043, 0.043]], 8, SKIN);
  forearm.loft([[-0.123, 0.035, 0.035], [0.02, 0.046, 0.044], [0.28, 0.047, 0.043],
    [1, 0.029, 0.032]], 8, SKIN);
  return [sleeve.build(), forearm.build()];
}

function handGeometry(gloved) {
  const m = new Mesher(), color = gloved ? WHITE : SKIN;
  oval(m, [-0.004, 0, 0], [0.040, 0.037, 0.031], color);
  oval(m, [0.018, 0.011, 0.017], [0.026, 0.019, 0.014], color, -0.47, 6, 4);
  if (gloved) m.box(0.004, 0.016, 0.022, -0.042, -0.008, 0, SOLE);
  return m.build();
}

// Two soft shoe shadows share a draw. Their placement follows the measured grade of each foot.
function footShadows() {
  const positions = [], colors = [], index = [];
  const rings = 12;
  for (let foot = 0; foot < 2; foot++) {
    const start = positions.length / 3;
    positions.push(0, 0, 0); colors.push(0, 0, 0, 0.34);
    for (const [radius, opacity] of [[0.48, 0.24], [1, 0]]) {
      for (let i = 0; i < rings; i++) {
        const angle = Math.PI * 2 * i / rings;
        positions.push(0.26 * radius * Math.cos(angle), 0, 0.15 * radius * Math.sin(angle));
        colors.push(0, 0, 0, opacity);
      }
    }
    for (let i = 0; i < rings; i++) {
      const a = start + 1 + i, b = start + 1 + (i + 1) % rings;
      index.push(start, b, a, a, b, a + rings, b, b + rings, a + rings);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geo.setIndex(index);
  const model = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  return { model, local: geo.attributes.position.array.slice(), verticesPerFoot: 2 * rings + 1 };
}

export function makeGolfer(color, world) {
  const group = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const shirt = new THREE.Color(color).toArray();
  const mesh = (geo, name) => {
    const part = new THREE.Mesh(geo, material);
    part.name = name;
    return part;
  };
  const hips = mesh(hipsGeometry(), 'golfer pelvis');
  const torso = mesh(shirtGeometry(shirt), 'golfer torso');
  const head = mesh(headGeometry(shirt), 'golfer head');
  head.position.set(0.078, 0.212, 0);
  torso.add(head);
  const equipment = new THREE.Group(), bag = new THREE.Group();
  equipment.add(bag);
  const shadows = footShadows();
  group.add(shadows.model, hips, torso, equipment);
  const clubs = {};
  for (const kind of Object.keys(STANCE)) {
    clubs[kind] = mesh(new THREE.BufferGeometry(), kind);
    bag.add(clubs[kind]);
  }
  const [sleeve, forearm] = armGeometry(shirt);
  const thighModel = new Mesher().loft([[0, 0.102, 0.093], [0.45, 0.091, 0.082], [1, 0.070, 0.071]], 10, TROUSERS).build();
  const shinModel = new Mesher().loft([[-0.125, 0.056, 0.056], [0.008, 0.077, 0.075],
    [0.18, 0.076, 0.074], [0.40, 0.072, 0.069], [1, 0.059, 0.055]], 10, TROUSERS).build();
  const shoeModel = shoeGeometry();
  const limbs = [-1, 1].map(side => {
    const name = side < 0 ? 'lead' : 'trail';
    const upper = mesh(sleeve, name + ' sleeve'), lower = mesh(forearm, name + ' forearm');
    const hand = mesh(handGeometry(side < 0), name + ' hand');
    equipment.add(hand);
    const thigh = mesh(thighModel, name + ' thigh'), shin = mesh(shinModel, name + ' shin'), shoe = mesh(shoeModel, name + ' shoe');
    group.add(upper, lower, thigh, shin, shoe);
    return {
      side, upper, lower, hand, thigh, shin, shoe, shoulder: new THREE.Vector3(), foot: new THREE.Vector3(), toe: new THREE.Vector3(),
      solePitch: 0, soleRoll: 0,
    };
  });
  const direction = new THREE.Vector3(), bend = new THREE.Vector3(), joint = new THREE.Vector3();
  const start = new THREE.Vector3(), end = new THREE.Vector3(), shaft = new THREE.Vector3(), pivot = new THREE.Vector3();
  let profile = null, stance = STANCE.wood, pose = 0, grade = 0, aim = 0;

  function segment(part, from, to) {
    direction.subVectors(to, from);
    part.position.copy(from);
    part.scale.y = direction.length();
    part.quaternion.setFromUnitVectors(UP, direction.normalize());
  }
  // The elbow or knee sits on the plane aimed by its bend vector, with a fixed length on each side.
  function limbJoint(from, to, first, second) {
    direction.subVectors(to, from);
    const length = Math.max(direction.length(), 0.0001);
    const reach = Math.min(length, first + second - 0.0001);
    direction.multiplyScalar(1 / length);
    const along = (reach * reach + first * first - second * second) / (2 * reach);
    bend.addScaledVector(direction, -bend.dot(direction)).normalize();
    joint.copy(from).addScaledVector(direction, along).addScaledVector(bend, Math.sqrt(Math.max(0, first * first - along * along)));
  }
  function poseBody() {
    const putting = profile.kind === 'putter', t = Math.abs(pose);
    const follow = Math.max(0, pose), back = Math.max(0, -pose);
    const turn = putting ? 0.03 * pose : 1.17 * follow - 0.85 * back;
    hips.position.set(stance.x - 0.047 + 0.025 * t,
      stance.y + grade + (putting ? 0 : 0.052 * follow - 0.024 * Math.sin(Math.PI * back)),
      putting ? 0 : 0.104 * back - 0.133 * follow);
    hips.rotation.set(putting ? 0 : 0.12 * follow - 0.034 * back,
      putting ? 0 : 0.80 * follow - 0.37 * back, 0);
    torso.rotation.set((putting ? 0.12 : -0.13) * pose, turn, putting ? -0.064 : 0.12 * follow - 0.06 * back, 'YXZ');
    torso.position.copy(WAIST).applyQuaternion(torso.quaternion).multiplyScalar(-1).add(hips.position);
    const lookThrough = THREE.MathUtils.smoothstep(follow, 0.32, 0.92);
    head.rotation.set(0, -turn * (1 - lookThrough), (putting ? -0.40 : -0.33) + 0.31 * lookThrough, 'YXZ');
    for (const limb of limbs) {
      limb.shoulder.set(0.023, 0.105, limb.side * 0.174).applyQuaternion(torso.quaternion).add(torso.position);
    }
    if (putting) {
      equipment.quaternion.setFromAxisAngle(PLANE, 0.27 * pose);
      equipment.position.copy(profile.grip).sub(PUTT_PIVOT).applyQuaternion(equipment.quaternion).add(PUTT_PIVOT);
    } else {
      equipment.quaternion.setFromAxisAngle(PLANE, pose * (2.75 - 0.41 * t ** 4));
      equipment.position.copy(profile.grip);
      equipment.position.x -= 0.238 * t * t;
      equipment.position.y += 0.56 * t + 0.095 * back * back + 0.052 * follow * follow;
      equipment.position.z += back * (0.92 - 0.51 * back) - follow * (0.97 - 0.58 * follow);
    }
    shaft.copy(profile.shaft).applyQuaternion(equipment.quaternion);
    // Keep the grip reachable before posing either elbow. Preserve exact ball contact at zero.
    if (!putting && t > 0) {
      for (let pass = 0; pass < 3; pass++) {
        for (const limb of limbs) {
          end.copy(equipment.position).addScaledVector(shaft, limb.side * 0.037).sub(limb.shoulder);
          const distance = end.length(), maxReach = UPPER_ARM + FOREARM - 0.012;
          if (distance > maxReach) equipment.position.addScaledVector(end, maxReach / distance - 1);
        }
      }
    }
    for (const limb of limbs) {
      const { side, shoulder, shoe, foot, toe } = limb;
      end.copy(equipment.position).addScaledVector(shaft, side * 0.037);
      bend.set(-0.75, -0.48 - 0.16 * t, side * (0.50 + 0.24 * t));
      limbJoint(shoulder, end, UPPER_ARM, FOREARM);
      segment(limb.upper, shoulder, joint);
      segment(limb.lower, joint, end);
      const lift = side > 0 && !putting ? THREE.MathUtils.smoothstep(follow, 0.16, 1) : 0;
      shoe.rotation.set(limb.soleRoll, -side * 0.14 + 0.58 * lift, limb.solePitch - 0.87 * lift, 'YXZ');
      pivot.copy(TOE).applyQuaternion(shoe.quaternion);
      shoe.position.copy(toe).sub(pivot);
      end.set(-0.052, 0.089, 0).applyQuaternion(shoe.quaternion).add(shoe.position);
      start.set(0.0, -0.064, side * 0.122).applyQuaternion(hips.quaternion).add(hips.position);
      bend.set(1, -0.15, side * (putting ? 0.24 : 0.42));
      limbJoint(start, end, THIGH, SHIN);
      segment(limb.thigh, start, joint);
      segment(limb.shin, joint, end);
    }
  }
  function setSwing(s) {
    const next = Number.isFinite(s) && Math.abs(s) >= 0.0001 ? THREE.MathUtils.clamp(s, -1, 1) : 0;
    if (pose === next) return;
    pose = next;
    poseBody();
  }
  function fitStance() {
    const { x, y, z } = group.position;
    const c = Math.cos(aim), s = Math.sin(aim);
    const height = (u, v) => world ? world.heightAt(x + u * c - v * s, z + u * s + v * c) - y : 0;
    const { model, local, verticesPerFoot } = shadows;
    const vertices = model.geometry.attributes.position;
    for (let n = 0; n < limbs.length; n++) {
      const limb = limbs[n], u = stance.x, v = limb.side * stance.spread;
      const base = height(u, v);
      const slopeX = (height(u + 0.12, v) - height(u - 0.12, v)) / 0.24;
      const slopeZ = (height(u, v + 0.07) - height(u, v - 0.07)) / 0.14;
      limb.foot.set(u, base, v);
      limb.soleRoll = -Math.atan(slopeZ);
      limb.solePitch = Math.atan(slopeX);
      limb.shoe.rotation.set(limb.soleRoll, -limb.side * 0.14, limb.solePitch, 'YXZ');
      limb.toe.copy(TOE).applyQuaternion(limb.shoe.quaternion).add(limb.foot);
      const first = n * verticesPerFoot;
      for (let i = first; i < first + verticesPerFoot; i++) {
        const dx = local[3 * i], dz = local[3 * i + 2];
        vertices.setXYZ(i, u + dx, base + dx * slopeX + dz * slopeZ + 0.014, v + dz);
      }
    }
    grade = (limbs[0].foot.y + limbs[1].foot.y) * 0.5;
    vertices.needsUpdate = true;
    model.geometry.computeBoundingSphere();
  }
  function setClub(id) {
    const next = golfClubProfile(id);
    if (profile === next) return;
    const stanceChanged = profile?.kind !== next.kind;
    profile = next;
    stance = STANCE[next.kind];
    const club = clubs[next.kind];
    if (club.userData.clubId !== next.id) {
      club.geometry.dispose();
      club.geometry = golfClubGeometry(next);
      club.userData.clubId = next.id;
    }
    for (const kind of Object.keys(clubs)) clubs[kind].visible = kind === next.kind;
    for (const limb of limbs) {
      limb.hand.position.copy(next.shaft).multiplyScalar(limb.side * 0.037);
      limb.hand.quaternion.setFromUnitVectors(UP, next.shaft);
    }
    if (stanceChanged) fitStance();
    poseBody();
  }
  function place(pos, heading) {
    if (group.position.x === pos[0] && group.position.y === pos[1] && group.position.z === pos[2] && aim === heading) return;
    group.position.fromArray(pos);
    aim = heading;
    group.rotation.y = -heading;
    fitStance();
    poseBody();
  }
  /**
   * Pose one of People's figures (people.js, `s.swing`) on this swing: the same hips, spine, feet and grip,
   * solved again for that body's own limbs. `k` is its scale and `breadth` its shoulders'.
   */
  function posePerson(p, k, breadth) {
    const follow = Math.max(0, pose), putting = profile.kind === 'putter';
    const hipY = (hips.position.y - 0.05) / k;
    p.bodyY = hipY - HIP_Y; p.bodyRx = 0;
    toBody(_a.set(1, 0, 0).applyQuaternion(hips.quaternion));
    p.bodyRy = Math.atan2(-_a.x, -_a.z);
    _pelvis.makeRotationY(p.bodyRy);
    // Spine and chest.
    toBody(_y.set(-WAIST.x, -WAIST.y, 0).applyQuaternion(torso.quaternion)).normalize();
    toBody(_z.set(-1, 0, 0).applyQuaternion(torso.quaternion));
    _z.addScaledVector(_y, -_z.dot(_y)).normalize();
    _trunk.makeBasis(_x.crossVectors(_y, _z), _y, _z);
    for (let n = 0; n < 2; n++) {
      end.copy(equipment.position).addScaledVector(shaft, limbs[n].side * 0.037).sub(hips.position);
      _fist[n].copy(toBody(end)).divideScalar(k);
      _fist[n].y += hips.position.y / k - hipY;
    }
    // Lean into the grip where these arms would not quite reach it.
    const reach = BODY.upper + BODY.fist - 0.004;
    for (let pass = 0; pass < 4; pass++) {
      for (let n = 0; n < 2; n++) {
        const s = _shoulder[n].set((n ? 1 : -1) * BODY.shoulderX * breadth, BODY.shoulderY, 0).applyMatrix4(_trunk);
        _a.subVectors(_fist[n], s);
        const short = _a.length() - reach;
        if (short <= 0) continue;
        _a.normalize();
        _b.crossVectors(s, _a);
        const lever = _b.length();
        if (lever > 0.05) _trunk.premultiply(_turn.makeRotationAxis(_b.divideScalar(lever), Math.min(0.2, short / lever)));
      }
    }
    _inverse.copy(_pelvis).invert();
    _e.setFromRotationMatrix(_m.multiplyMatrices(_inverse, _trunk), 'XYZ');
    p.torsoRx = _e.x; p.torsoRy = _e.y; p.roll = _e.z;
    _inverse.copy(_trunk).invert();
    for (let n = 0; n < 2; n++) {
      const { side, shoe } = limbs[n], arm = n ? p.armR : p.armL, foot = p.feet[n], leg = n ? p.legR : p.legL;
      // Arm: the elbow keeps to the side the swing's own solver chose, then everything in the chest's frame.
      const s = _shoulder[n].set((n ? 1 : -1) * BODY.shoulderX * breadth, BODY.shoulderY, 0).applyMatrix4(_trunk);
      toBody(bend.set(-0.75, -0.48 - 0.16 * Math.abs(pose), side * (0.5 + 0.24 * Math.abs(pose))));
      limbJoint(s, _fist[n], BODY.upper, BODY.fist);
      _a.subVectors(joint, s).normalize().transformDirection(_inverse);
      _b.subVectors(_fist[n], joint).normalize().transformDirection(_inverse);
      const cos = THREE.MathUtils.clamp(_a.dot(_b), -1, 1);
      _z.copy(_b).addScaledVector(_a, -cos);
      if (_z.lengthSq() < 1e-6) _z.set(0, 0, -1).addScaledVector(_a, _a.z);
      _z.normalize().negate(); _y.copy(_a).negate();
      _e.setFromRotationMatrix(_m.makeBasis(_x.crossVectors(_y, _z), _y, _z), 'XZY');
      arm[0] = _e.x; arm[1] = _e.z;
      if (n) { p.twistR = _e.y; p.elbowR = Math.acos(cos); } else { p.twistL = _e.y; p.elbowL = Math.acos(cos); }
      // Leg: the ankle where the shoe holds it, seen from the turned pelvis.
      toBody(_a.set(-0.052, 0, 0).applyQuaternion(shoe.quaternion).add(shoe.position).sub(hips.position)).divideScalar(k);
      _b.set(0, 1, 0).applyQuaternion(shoe.quaternion);
      _a.y = shoe.position.y / k + ANKLE_Y * _b.y - 0.052 * Math.sin(shoe.rotation.z);
      const c = Math.cos(p.bodyRy), sn = Math.sin(p.bodyRy);
      foot.x = _a.x * c - _a.z * sn - side * HIP_X;
      foot.forward = -(_a.x * sn + _a.z * c);
      foot.y = _a.y;
      foot.shoePitch = shoe.rotation.z; foot.shoeYaw = shoe.rotation.y;
      foot.toe = 0;
      solveLeg(foot, hipY);
      leg[0] = foot.thigh; leg[1] = foot.roll;
      if (n) p.kneeR = foot.knee; else p.kneeL = foot.knee;
    }
    // Eyes on the ball until it has gone, then up after it.
    const through = putting ? 0 : THREE.MathUtils.smoothstep(follow, 0.32, 0.92);
    _a.copy(BALL_EYE).lerp(_b.set(0, 1.6, -30), through ** 3).sub(hips.position);
    toBody(_a).divideScalar(k);
    _a.y += hips.position.y / k - hipY;
    _a.sub(_b.set(0, BODY.neckY + 0.1, 0).applyMatrix4(_trunk)).transformDirection(_inverse);
    p.headRy = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(-_a.x, -1, 1)), -1.15, 1.15);
    p.headRx = THREE.MathUtils.clamp(Math.atan2(_a.y, -_a.z), -0.85, 0.5);
    p.headRoll = 0;
  }
  const figure = [hips, torso, ...limbs.flatMap(({ upper, lower, hand, thigh, shin, shoe }) => [upper, lower, hand, thigh, shin, shoe])];

  const plain = { id: 'golfer:' + group.uuid, look: [2, 1, 1, 1], tint: new THREE.Color(color).getHex(), outfit: -1 };

  setClub('DR');
  const golfer = {
    /**
     * Draw this golfer as one of the townspeople or players, dressed as `who` (else in their
     * own shirt colour); the plain figure is for scenes without People. The clubs and the shadow under the shoes stay as they are.
     */
    person(people, who) {
      if (!group.visible) return;
      if (hips.visible) for (const part of figure) part.visible = false;
      const c = Math.cos(aim), s = Math.sin(aim), { x, z } = hips.position;
      people.add({ t: people.clock, ...(who ?? plain), x: group.position.x + x * c - z * s, y: group.position.y, z: group.position.z + x * s + z * c,
        heading: aim + Math.PI / 2, anim: 'golf', swing: golfer, weapon: null });
    },
    pose: posePerson,
    group, setSwing, setClub, place,
    get swingPose() { return pose; },
    setVisible(visible) { group.visible = visible; },
  };
  return golfer;
}
