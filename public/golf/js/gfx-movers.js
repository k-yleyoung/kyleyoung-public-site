import * as THREE from 'three';

// Where nearby cars and people stood one frame ago. The temporal pass (city-lighting.js) follows the camera by itself;
// a pixel on something that moves by itself finds its own past only through this list. GroundContacts fills it, since it
// already sees the drawn pose of every vehicle and person near the player.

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
const STILL = .001, JUMP = 6;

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
    let pose = this.poses.get(key);
    const known = pose && this.frame - pose.seen === 1;
    if (!pose) this.poses.set(key, pose = { seen: 0, now: new THREE.Matrix4(), before: new THREE.Matrix4(), half: new THREE.Vector3(), rank: 0 });
    // Drawn twice in a frame (a mirror): the first time counts.
    else if (pose.seen === this.frame) return;
    pose.seen = this.frame;
    pose.before.copy(pose.now);
    pose.now.makeRotationFromEuler(this.euler.set(s.pitch || 0, -(s.heading || 0), -(s.roll || 0), 'YXZ')).setPosition(s.x, s.y, s.z);
    if (!known) return;
    const a = pose.now.elements, b = pose.before.elements;
    const step = Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]);
    const turn = (Math.abs(a[8] - b[8]) + Math.abs(a[9] - b[9]) + Math.abs(a[1] - b[1])) * length;
    if (!(step + turn > STILL) || step > JUMP) return;
    pose.half.set(width / 2, height / 2, length / 2);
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
      const { now, before, half } = this.list[i], at = 4 + i * FLOATS;
      this.toBox.copy(now).invert().multiply(camera.matrixWorld);
      this.back.multiplyMatrices(last, before).multiply(this.toBox).toArray(out, at + 12);
      const e = this.toBox.elements;
      for (let k = 0; k < 4; k++) {
        out[at + k] = e[4 * k] / half.x;
        // The box stands on the ground, a finger's width up, so the road under it keeps its own past.
        out[at + 4 + k] = (e[4 * k + 1] - (k === 3 ? half.y + .04 : 0)) / half.y;
        out[at + 8 + k] = e[4 * k + 2] / half.z;
      }
    }
    this.count = 0; // used up: a second picture of the same frame has no step to undo
    return count;
  }
}

/** The one list of the running game. */
export const movers = new Movers();
