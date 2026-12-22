import * as THREE from 'three';

// Where nearby cars and people stood one frame ago. The temporal pass (city-lighting.js) follows the camera by itself;
// a pixel on something that moves by itself finds its own past only through this list. GroundContacts fills it, since it
// already sees the drawn pose of every vehicle and person near the player; aircraft are read from the drawn scene.

export const MOVER_LIMIT = 16;
const FLOATS = 28; // three rows into the mover's box, and the way back to last frame's screen
/** The size of the list as the pass reads it: a count, then the movers. */
export const MOVER_FLOATS = 4 + MOVER_LIMIT * FLOATS;
export const MOVERS_WGSL = /* wgsl */ `
struct Mover { across: vec4f, up: vec4f, along: vec4f, back: mat4x4f };
struct Movers { count: vec4f, list: array<Mover, ${MOVER_LIMIT}> };
// From this frame's view space to last frame's screen, for the thing that stands at this point.
fn wayBack(view: vec4f, still: mat4x4f) -> mat4x4f {
  for (var i = 0u; i < u32(movers.count.x); i++) {
    let m = movers.list[i];
    if (all(abs(vec3f(dot(m.across, view), dot(m.up, view), dot(m.along, view))) < vec3f(1.))) { return m.back; }
  }
  return still;
}`;

// Slower than this between two frames is standing still; faster was moved by the game, not by its engine.
const STILL = .001, JUMP = 6, AIR_JUMP = 30;
// Aircraft are looked for this often, in frames; a new one waits that long for its place on the list.
const LOOK_EVERY = 30;

/** The aircraft among the scene's groups: the fleet models (airshow-fleet.js, their first part is the skin) and the airliners. */
function aircraftIn(scene, out) {
  out.length = 0;
  for (const group of scene.children) for (const o of group.children) {
    if (o.name === 'airliner' || (o.isGroup && o.children[0]?.name.endsWith(' skin'))) out.push(o);
  }
}

export class Movers {
  constructor() {
    this.poses = new Map();
    this.list = [];
    this.count = 0;
    this.frame = 0;
    this.euler = new THREE.Euler();
    this.centre = new THREE.Vector3();
    this.toBox = new THREE.Matrix4();
    this.back = new THREE.Matrix4();
    this.aircraft = [];
    this.bounds = new WeakMap();
    this.box = new THREE.Box3();
  }

  /** Start a frame. */
  begin() {
    this.count = 0;
    // Who has not been seen for a while is forgotten.
    if (++this.frame % 300 === 0) for (const [key, pose] of this.poses) if (this.frame - pose.seen > 300) this.poses.delete(key);
  }

  /** A body in its drawn pose: `y` is the ground under it, the sizes are whole metres. */
  note(key, s, width, length, height) {
    if (key === undefined || key === null) return;
    const pose = this.#turn(key);
    if (!pose) return;
    pose.now.makeRotationFromEuler(this.euler.set(s.pitch || 0, -(s.heading || 0), -(s.roll || 0), 'YXZ')).setPosition(s.x, s.y, s.z);
    pose.half.set(width / 2, height / 2, length / 2);
    // The box stands on the ground, a finger's width up, so the road under it keeps its own past.
    pose.middle.set(0, height / 2 + .04, 0);
    this.#list(pose, length, JUMP);
  }

  /** The aircraft of a scene that has just been drawn, as they stand in it. */
  noteAircraft(scene) {
    if (this.scene !== scene || this.frame % LOOK_EVERY === 0) { this.scene = scene; aircraftIn(scene, this.aircraft); }
    for (const craft of this.aircraft) {
      if (!craft.visible || !craft.parent?.visible) continue;
      const pose = this.#turn(craft);
      if (!pose) continue;
      let size = this.bounds.get(craft);
      if (!size) this.bounds.set(craft, size = this.#measure(craft));
      pose.now.copy(craft.matrixWorld);
      pose.half.copy(size.half);
      pose.middle.copy(size.middle);
      this.#list(pose, size.half.length() * 2 * craft.scale.x, AIR_JUMP);
    }
  }

  /** The box around a model in its own space, a hand's width more for the edge pixels. */
  #measure(root) {
    const box = new THREE.Box3();
    this.toBox.copy(root.matrixWorld).invert();
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(this.box.copy(o.geometry.boundingBox).applyMatrix4(this.back.multiplyMatrices(this.toBox, o.matrixWorld)));
    });
    box.expandByScalar(.2);
    return { half: box.getSize(new THREE.Vector3()).multiplyScalar(.5), middle: box.getCenter(new THREE.Vector3()) };
  }

  /** The pose record for this frame, last frame's kept as `before`; null when it already has one. */
  #turn(key) {
    let pose = this.poses.get(key);
    if (!pose) {
      this.poses.set(key, pose = { seen: 0, known: false, now: new THREE.Matrix4(), before: new THREE.Matrix4(), half: new THREE.Vector3(), middle: new THREE.Vector3(), rank: 0 });
    } else if (pose.seen === this.frame) return null; // drawn twice in a frame (a mirror): the first time counts
    pose.known = pose.seen > 0 && this.frame - pose.seen === 1;
    pose.seen = this.frame;
    pose.before.copy(pose.now);
    return pose;
  }

  /** On the list if it moved, and not so far that the game must have put it there. */
  #list(pose, length, jump) {
    if (!pose.known) return;
    const a = pose.now.elements, b = pose.before.elements;
    const step = Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]);
    const turn = (Math.abs(a[8] - b[8]) + Math.abs(a[9] - b[9]) + Math.abs(a[1] - b[1])) * length;
    if (!(step + turn > STILL) || step > jump) return;
    this.list[this.count++] = pose;
  }

  /** Write the movers that fill most of the picture; `last` is last frame's view and projection. */
  write(camera, last, out) {
    const n = this.count;
    this.list.length = n;
    if (n > MOVER_LIMIT) {
      for (const pose of this.list) pose.rank = pose.half.length() / (1 + this.centre.setFromMatrixPosition(pose.now).distanceTo(camera.position));
      this.list.sort((a, b) => b.rank - a.rank);
    }
    const count = Math.min(n, MOVER_LIMIT);
    out[0] = count;
    for (let i = 0; i < count; i++) {
      const { now, before, half, middle } = this.list[i], at = 4 + i * FLOATS;
      this.toBox.copy(now).invert().multiply(camera.matrixWorld);
      this.back.multiplyMatrices(last, before).multiply(this.toBox).toArray(out, at + 12);
      const e = this.toBox.elements;
      for (let k = 0; k < 4; k++) {
        const end = k === 3;
        out[at + k] = (e[4 * k] - (end ? middle.x : 0)) / half.x;
        out[at + 4 + k] = (e[4 * k + 1] - (end ? middle.y : 0)) / half.y;
        out[at + 8 + k] = (e[4 * k + 2] - (end ? middle.z : 0)) / half.z;
      }
    }
    this.count = 0; // used up: a second picture of the same frame has no step to undo
    return count;
  }
}

/** The one list of the running game. */
export const movers = new Movers();
