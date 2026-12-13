// Five-finger hands for the nearest people, in the forearm frame (person-shapes.js): metres, the
// wrist toward +Y, the knuckles at y -.306, fingers spread across Z (index toward -Z, the thumb's
// side), the palm facing -X on the right hand (side 1) and +X on the left. The palm itself stays in
// the forearm mesh; these are the fingers and thumb, each a chain of tapered phalanges with knuckle
// pads, creases and nails, posed by flexion angles so one builder makes every grip.
import * as THREE from 'three';

const { sin, cos, PI } = Math;
const SKIN = [1, 1, 1];
const CREASE = [.84, .79, .76];
const KNUCKLE = [1.02, .95, .93];
const NAIL = [1.12, .99, .97];

// Index, middle, ring, little: knuckle height offset, phalanx lengths (m), base radius.
const FINGERS = [
  { z: -.0318, y: 0, lengths: [.039, .024, .019], r: .0088 },
  { z: -.0133, y: -.002, lengths: [.043, .027, .02], r: .0091 },
  { z: .0052, y: -.001, lengths: [.04, .025, .019], r: .0085 },
  { z: .0237, y: .006, lengths: [.032, .019, .017], r: .0074 },
];

/**
 * Poses: per finger [knuckle, middle, end] flexion (radians, toward the palm) and spread (radians
 * across the hand), and the thumb [opposition, base, tip] flexion.
 */
export const HAND_POSES = Object.freeze({
  // Hanging at the side: a gentle cascade, the little finger curled most.
  relaxed: { fingers: [[.32, .42, .22], [.38, .5, .26], [.44, .58, .3], [.52, .66, .34]], spread: .05, thumb: [.55, .25, .2] },
  // A wave or open-palm gesture.
  open: { fingers: [[.04, .06, .03], [.03, .05, .03], [.05, .06, .03], [.08, .08, .04]], spread: .16, thumb: [.2, .05, .05] },
  // Closed round a handle below the palm (umbrella, bag, rail): the old grip's shape.
  fist: { fingers: [[.3, 1.35, 1.0], [.28, 1.38, 1.02], [.3, 1.4, 1.02], [.36, 1.42, 1.0]], spread: 0, thumb: [1.05, .55, .35] },
  // A phone in the palm: fingers wrap its back, the thumb lies along the screen.
  phone: { fingers: [[.55, .85, .45], [.5, .9, .5], [.55, .95, .5], [.62, .95, .45]], spread: .03, thumb: [.85, .1, .05] },
  // A cup: a loose C round its side.
  cup: { fingers: [[.45, .7, .4], [.42, .72, .42], [.46, .75, .42], [.52, .8, .4]], spread: .07, thumb: [1.0, .3, .15] },
  // A pistol grip: the trigger finger along the guard, the rest closed, the thumb down the side.
  pistol: { fingers: [[.2, .55, .2], [.3, 1.38, 1.0], [.32, 1.4, 1.0], [.38, 1.42, 1.0]], spread: 0, thumb: [.7, .2, .1] },
  // The supporting hand under a grip or a fore-end: wrapped, a little looser.
  support: { fingers: [[.5, 1.1, .7], [.48, 1.15, .75], [.5, 1.15, .75], [.56, 1.15, .7]], spread: .02, thumb: [.9, .35, .2] },
  // Round a steering wheel rim.
  wheel: { fingers: [[.55, 1.25, .85], [.52, 1.28, .88], [.55, 1.3, .88], [.6, 1.3, .85]], spread: .03, thumb: [.95, .45, .25] },
});

class Builder {
  positions = [];
  normals = [];
  colours = [];
  indices = [];

  // A tube through `rings`: each ring is [centre, radius x (palm axis), radius z (across), up
  // (palm-to-back axis), colour], closed at the tip.
  tube(rings, sides = 8) {
    const start = this.positions.length / 3;
    for (let k = 0; k < rings.length; k++) {
      const [c, rx, rz, up, colour, along, , dir] = rings[k];
      // Across the finger: up x dir, so every ring winds the same way on either hand.
      let across = [up[1] * dir[2] - up[2] * dir[1], up[2] * dir[0] - up[0] * dir[2], up[0] * dir[1] - up[1] * dir[0]];
      const la = Math.hypot(...across) || 1;
      across = across.map((v) => v / la);
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * 2 * PI;
        const ca = cos(a), sa = sin(a);
        const nx = up[0] * ca + across[0] * sa, ny = up[1] * ca + across[1] * sa, nz = up[2] * ca + across[2] * sa;
        this.positions.push(c[0] + up[0] * rx * ca + across[0] * rz * sa, c[1] + up[1] * rx * ca + across[1] * rz * sa,
          c[2] + up[2] * rx * ca + across[2] * rz * sa);
        // Round the tip's normals toward the fingertip.
        const t = along ?? 0;
        const l = Math.hypot(nx * (1 - t), ny * (1 - t), nz * (1 - t)) || 1;
        this.normals.push(nx * (1 - t) / l, ny * (1 - t) / l, nz * (1 - t) / l);
        // Creases on the palm side of each joint, lighter knuckle pads on the back.
        const back = ca > .2 ? ca : 0, palm = ca < -.2 ? -ca : 0;
        this.colours.push(...colour.map((v, i) => v * (1 + .05 * back) - (colour === CREASE ? 0 : .02 * palm * (i ? 1 : .6))));
      }
    }
    for (let k = 0; k < rings.length - 1; k++) {
      for (let j = 0; j < sides; j++) {
        const a = start + k * sides + j, b = start + k * sides + ((j + 1) % sides);
        this.indices.push(a, a + sides, b + sides, a, b + sides, b);
      }
    }
    // Tip cap.
    const tip = rings[rings.length - 1], centre = this.positions.length / 3;
    const [c, , , , colour, , end] = tip;
    this.positions.push(...end);
    const d = [end[0] - c[0], end[1] - c[1], end[2] - c[2]], l = Math.hypot(...d) || 1;
    this.normals.push(d[0] / l, d[1] / l, d[2] / l);
    this.colours.push(...colour);
    const last = start + (rings.length - 1) * sides;
    for (let j = 0; j < sides; j++) this.indices.push(last + j, centre, last + ((j + 1) % sides));
  }

  ellipsoid(c, axes, r, colour, w = 6, h = 4) {
    const g = new THREE.SphereGeometry(1, w, h);
    const p = g.attributes.position, start = this.positions.length / 3;
    const m = new THREE.Matrix4().makeBasis(...axes.map((a) => new THREE.Vector3(...a)));
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    const nm = new THREE.Matrix3().getNormalMatrix(new THREE.Matrix4().copy(m).scale(new THREE.Vector3(...r)));
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      n.copy(v).applyMatrix3(nm).normalize();
      v.multiply(new THREE.Vector3(...r)).applyMatrix4(m);
      this.positions.push(c[0] + v.x, c[1] + v.y, c[2] + v.z);
      this.normals.push(n.x, n.y, n.z);
      this.colours.push(...colour);
    }
    for (let i = 0; i < g.index.count; i++) this.indices.push(start + g.index.array[i]);
    g.dispose();
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    g.setIndex(this.indices);
    g.computeBoundingSphere();
    return g;
  }
}

// One finger as a chain from `base`, bending in the plane of `palm` (unit vector the palm faces)
// and the starting direction `dir`. Returns nothing; adds the tube and nail to `b`.
function chain(b, base, dir, palm, lengths, flex, radius, nail = true, thick = .94) {
  let p = base.slice(), d = dir.slice(), up = palm.map((v) => -v); // up = the back of the finger
  const rings = [];
  const radii = [radius, radius * .9, radius * .8, radius * .66];
  const push = (c, r, colour, along, end) => rings.push([c.slice(), r * thick, r, up.slice(), colour, along, end, d.slice()]);
  push(p, radii[0] * 1.06, KNUCKLE);
  for (let k = 0; k < lengths.length; k++) {
    // Bend at the joint: rotate the direction (and the back) toward the palm.
    const a = flex[k], ca = cos(a), sa = sin(a);
    const nd = [d[0] * ca + palm[0] * sa, d[1] * ca + palm[1] * sa, d[2] * ca + palm[2] * sa];
    const np = [palm[0] * ca - d[0] * sa, palm[1] * ca - d[1] * sa, palm[2] * ca - d[2] * sa];
    d = nd; palm = np; up = palm.map((v) => -v);
    const L = lengths[k], r0 = radii[k], r1 = radii[k + 1];
    if (k) push(p, r0 * 1.05, CREASE); // the joint: a knuckle pad on the back, a crease in front
    const mid = [p[0] + d[0] * L * .5, p[1] + d[1] * L * .5, p[2] + d[2] * L * .5];
    push(mid, (r0 + r1) / 2 * .97, SKIN);
    p = [p[0] + d[0] * L, p[1] + d[1] * L, p[2] + d[2] * L];
    if (k === lengths.length - 1) {
      // The pad narrows to the tip.
      const near = [p[0] - d[0] * r1 * .9, p[1] - d[1] * r1 * .9, p[2] - d[2] * r1 * .9];
      push(near, r1, SKIN, .55, [p[0] + d[0] * r1 * .2, p[1] + d[1] * r1 * .2, p[2] + d[2] * r1 * .2]);
      if (nail) {
        // On the back of the end phalanx, from the cuticle to just short of the tip.
        const c = [p[0] - d[0] * L * .42 + up[0] * r1 * .78, p[1] - d[1] * L * .42 + up[1] * r1 * .78, p[2] - d[2] * L * .42 + up[2] * r1 * .78];
        b.ellipsoid(c, [d, up, [0, 0, 1]], [L * .4, r1 * .32, r1 * .78], NAIL, 6, 3);
      }
    } else push(p, r1 * 1.02, SKIN);
  }
  b.tube(rings);
}

const cache = new Map();
/** Fingers and thumb of one hand (side -1 left, 1 right) in a pose from HAND_POSES. */
export function handGeometry(side, poseName = 'relaxed') {
  const key = side + poseName;
  if (cache.has(key)) return cache.get(key).clone();
  const pose = HAND_POSES[poseName] ?? HAND_POSES.relaxed;
  const b = new Builder();
  const palm = [-side, 0, 0];
  for (const [i, f] of FINGERS.entries()) {
    const spread = (i - 1.2) * pose.spread;
    const dir = [0, -cos(spread), sin(spread)];
    chain(b, [side * .007, -.302 + f.y, f.z], dir, palm, f.lengths, pose.fingers[i], f.r);
  }
  // The thumb leaves the heel of the palm forward (-Z) and toward the palm, then flexes across it.
  const [oppose, flexBase, flexTip] = pose.thumb;
  const dir0 = [-side * .35, -.55, -.76];
  const l0 = Math.hypot(...dir0);
  let dir = dir0.map((v) => v / l0);
  // Opposition swings the thumb round under the fingers.
  const co = cos(oppose * .6), so = sin(oppose * .6);
  dir = [dir[0] * co - side * so * .7, dir[1] * co - so * .3, dir[2] * co + so * .35];
  const ld = Math.hypot(...dir);
  dir = dir.map((v) => v / ld);
  // Flexion bends it toward the palm side of the hand.
  const thumbPalm = [-side * .9, -.1, .4];
  const lt = Math.hypot(...thumbPalm);
  const bendTo = thumbPalm.map((v) => v / lt);
  // Keep the bend axis perpendicular to the thumb.
  const k = bendTo[0] * dir[0] + bendTo[1] * dir[1] + bendTo[2] * dir[2];
  let towards = bendTo.map((v, i) => v - k * dir[i]);
  const lw = Math.hypot(...towards) || 1;
  towards = towards.map((v) => v / lw);
  chain(b, [-side * .011, -.276, -.05], dir, towards, [.036, .03], [flexBase, flexTip], .0105, true, .9);
  const g = b.build();
  cache.set(key, g);
  return g.clone();
}
