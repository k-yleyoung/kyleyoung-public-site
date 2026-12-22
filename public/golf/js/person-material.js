// Model coordinates keep the weave and worn patches attached to each joint.
// This shader is shared across all the instanced body parts. The avatar
// preview on native WebGPU also has the baked colours and sculpted seams.
//
// Two per-instance attributes (written by people.js, copied onto worn garments by
// street-outfits.js) carry what a stable street identity looks like:
//   aBody  = torso joint: belly, bust, hips, muscle: shapes everything worn there;
//            upper arm and thigh: elbow or knee bend, side * girth ratio of the part below, then the
//            shoulder's or hip's own two angles; forearm and shin: bend and side * ratio of the part
//            above, and for the forearm whether the sculpted fingers are drawn (z). With these the
//            shader bends both halves of a joint to one shared ring, and holds shoulder caps and the
//            seat in the trunk's frame, so instanced rigid parts read as one skinned body;
//            shoes: how far the toes bend up at the ball (x);
//   aCloth = fabric code (npc-wardrobe.js FABRIC, plus sleeve flags) and per-part values:
//            torso joint: how far each thigh swings under the hem (y left, z right);
//            upper arm with short sleeves, forearm with long ones, bare shins: the colour
//            ratio of the uncovered (or covering) region to the instance colour (y, z, w);
//            head and face: flush (x, under .5), stubble (y), age (z) and freckles (w);
//            caps: the patch emblem (y); hair cards: worn under a cap (w).
//   On the head (portrait batches, hair cards), aBody is the face shape from npc-face.js:
//   jaw, nose, fullness and structure, each -1..1.
// Folds, seams and creases are a procedural detail normal (derivative bump mapping) that
// fades out with distance, so street-distance people cost the same as before.
import * as THREE from 'three';

const cloth = new Set([
  'hoodie',
  'vest',
  'jacket',
  'chore',
  'daypack',
  'sleeve',
  'cuff',
  'torso',
  'upperArm',
  'bag',
  'cap',
  'thigh',
  'shin',
]);

// Joint frames the shapes below are written in (metres in each joint's frame).
const FRAMES = {
  torso: 1, hoodie: 1, jacket: 1, vest: 1, chore: 1, daypack: 1, 'uniform-belt': 1, 'uniform-chest': 1,
  upperArm: 2, sleeve: 2, 'uniform-patch-left': 2, 'uniform-patch-right': 2,
  forearm: 3, cuff: 3, thigh: 4, shin: 5, cap: 6, shoe: 6, trainer: 6, boot: 6, head: 7, hair: 7,
};
function frameOf(name) {
  if (Object.hasOwn(FRAMES, name)) return FRAMES[name];
  return /^(portrait-|hair-)/.test(name) ? 7 : 0;
}

function kindOf(name) {
  return cloth.has(name)
    ? 1
    : name === 'head' || name.includes('skin') || /^(forearm|grip|fingers|wave)/.test(name)
      ? 2
      : name.includes('hair') || name.includes('beard')
        ? 3
        : name === 'umbrella'
          ? 4
          : 0;
}

/** Give every part its fabric kind and joint frame, and the two per-instance attributes. */
export function dressParts(parts) {
  // The shared shader also draws clothes and hair. One zero record covers
  // those batches without adding any per-person uploads to the distant rig.
  const neutral = new THREE.InstancedBufferAttribute(new Float32Array(4), 4, false, 65535);
  const still = new THREE.InstancedBufferAttribute(new Float32Array(2), 2, false, 65535);
  for (const [name, mesh] of Object.entries(parts)) {
    const geometry = mesh.geometry;
    const n = geometry.attributes.position.count;
    const textile = new Uint8Array(n).fill(geometry.userData.shirtDetail ? 9 : kindOf(name) + 8 * frameOf(name));
    // +64 marks the collar, placket and pocket that a crew neck (aCloth.w = 1) folds away.
    const collar = geometry.userData.shirtCollar;
    if (collar) for (let i = collar[0]; i < Math.min(n, collar[1]); i++) textile[i] += 64;
    geometry.setAttribute('aTextile', new THREE.BufferAttribute(textile, 1));
    const count = mesh.instanceMatrix?.count ?? 1;
    if (/^portrait-(skin|brows|beard)-/.test(name)) {
      geometry.userData.expression = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4)
        .setUsage(THREE.DynamicDrawUsage);
    }
    geometry.setAttribute('aExpression', geometry.userData.expression ?? neutral);
    if (!geometry.attributes.aInner) geometry.setAttribute('aInner', still);
    for (const key of ['aBody', 'aCloth']) {
      if (geometry.attributes[key]?.count === count) continue;
      geometry.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage));
    }
  }
}

// Face shape in the head frame (metres from the neck pivot, face toward -Z), as smooth fields in
// millimetres: m = (jaw, nose, fullness, structure). Everything drawn on the head (skin, eyes,
// lashes, brows, beard, glasses, hair) moves together, so the features stay registered.
const FACE_MORPH = `attribute vec4 aExpression;
float faceBell(float x) { return exp(-x * x); }

// Head frame in millimetres. The jaw, lip corners, brow and eyelids drive
// both the skin and its attached hair, including the lashes and moustache.
vec3 expressionShift(vec3 q, vec4 e) {
  float x = abs(q.x);
  vec3 d = vec3(0.);
  if (q.z > -40. || q.y < 63. || q.y > 229. || x > 76.) return d;
  float front = smoothstep(40., 72., -q.z);
  float smile = e.x, jaw = e.y;
  float corner = smoothstep(3., 25., x) * (1. - smoothstep(26., 47., x)) *
    (1. - smoothstep(3., 24., abs(q.y - 120.)));
  float cheek = (1. - smoothstep(3., 28., abs(x - 42.))) * (1. - smoothstep(5., 33., abs(q.y - 151.)));
  float hinge = (1. - smoothstep(5., 64., x)) * (1. - smoothstep(116., 122., q.y));
  float lip = (1. - smoothstep(5., 23., x)) * (1. - smoothstep(2., 11., abs(q.y - 121.)));
  d.x = sign(q.x) * (3.6 * smile * corner - 1.6 * jaw * corner);
  d.y = smile * (5.4 * corner + 2.5 * cheek) + jaw * (1.6 * lip - 7.1 * hinge);
  d.z = smile * (2.2 * corner - 1.9 * cheek) + 2.8 * jaw * hinge;
  float brow = smoothstep(192., 198., q.y) * (1. - smoothstep(207., 226., q.y))
    * smoothstep(2., 14., x) * (1. - smoothstep(39., 62., x));
  d.y += e.z * brow * (q.x > 0. ? 4.5 : 3.7);
  float lid = smoothstep(13., 22., x) * (1. - smoothstep(42., 52., x)) *
    smoothstep(174., 180., q.y) * (1. - smoothstep(191., 197., q.y));
  d.y -= (q.y - 182.) * lid * e.w;
  d.z -= 1.8 * lid * e.w;
  return d * front;
}
vec3 faceMorph(vec3 position, vec4 m) {
  if (dot(m, m) < 1e-6) return position;
  vec3 q = position * 1000.;
  float ax = abs(q.x), side = q.x < 0. ? -1. : 1.;
  float front = smoothstep(-40., -85., q.z);
  vec3 d = vec3(0.);
  // Jaw: a broader, squarer lower face and a longer chin.
  d.x += q.x * .085 * m.x * smoothstep(150., 95., q.y) * smoothstep(40., 75., q.y);
  d.y -= 5. * m.x * faceBell(q.x / 28.) * smoothstep(108., 80., q.y) * front;
  // Nose: projection grows toward the tip, the tip drops a little and the wings widen.
  float nose = faceBell(q.x / 20.) * faceBell((q.y - 150.) / 26.) * smoothstep(-103., -108., q.z);
  d.z += (q.z + 105.) * .3 * m.y * nose;
  d.y -= 3. * m.y * nose;
  d.x += q.x * .18 * m.y * faceBell((q.y - 147.) / 9.) * smoothstep(-100., -112., q.z) * smoothstep(26., 8., ax);
  // Fullness: cheeks and jowls fill out (or hollow below the cheekbones), a soft double chin.
  float fx = side * m.z;
  d.x += fx * (5. * faceBell((ax - 52.) / 18.) * faceBell((q.y - 128.) / 24.) + 4. * faceBell((ax - 50.) / 20.) * faceBell((q.y - 95.) / 18.)) * smoothstep(-20., -70., q.z);
  d.z -= 3. * m.z * faceBell((ax - 45.) / 16.) * faceBell((q.y - 132.) / 20.) * front;
  float under = max(m.z, 0.) * faceBell(q.x / 36.) * faceBell((q.y - 74.) / 13.) * smoothstep(-40., -80., q.z);
  d.y -= 5. * under; d.z -= 4. * under;
  d.x += q.x * .07 * m.z * smoothstep(75., 35., q.y) * smoothstep(-45., -5., q.y);
  // Structure: brow ridge, cheekbones and chin.
  d.z -= 2.6 * m.w * faceBell(q.x / 34.) * faceBell((q.y - 201.) / 7.) * front;
  float malar = faceBell((ax - 56.) / 14.) * faceBell((q.y - 165.) / 12.);
  d.x += side * 2.5 * m.w * malar;
  d.z -= 2. * m.w * malar * front;
  d.z -= 4. * m.w * faceBell(q.x / 20.) * faceBell((q.y - 90.) / 14.) * front;
  if (dot(aExpression, aExpression) > 0.) d += expressionShift(q, aExpression);
  return position + d * .001;
}
`;

// Joint skinning for the instanced parts (metres in each part's own frame, +y up the limb).
const SKIN_JOINTS = `attribute vec2 aInner;
vec3 stowed(vec3 p) { return vec3(p.x, -p.y - 64., -p.z); }
vec3 turnX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }
vec3 turnZ(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z); }
// The part above a hinge of angle a at height -len: its last stretch turns with the part below.
void bendBelow(inout vec3 q, inout vec3 n, float len, float reach, float a, float ratio) {
  float w = 1. - smoothstep(-reach, reach, q.y + len);
  if (w <= 0.) return;
  q.xz *= mix(1., ratio, w);
  q.y += len;
  q = turnX(q, a * w);
  n = turnX(n, a * w);
  q.y -= len;
}
// The part below, hinged at its origin: its first stretch lags toward the part above.
void bendAbove(inout vec3 q, inout vec3 n, float reach, float a, float ratio) {
  float w = 1. - smoothstep(-reach, reach, -q.y);
  if (w <= 0.) return;
  q.xz *= mix(1., ratio, w);
  q = turnX(q, -a * w);
  n = turnX(n, -a * w);
}
`;

const VERTEX_HEAD = SKIN_JOINTS + 'attribute float aTextile; attribute vec4 aBody; attribute vec4 aCloth; varying vec4 vCloth; varying vec4 vTrim; varying vec4 vShape;\n' + FACE_MORPH;

// Torso-joint shaping. A belly sits forward and low, breasts sit on the chest, hips and
// seat widen below a narrower waist, and muscle fills the chest, lats and trapezius.
// The normal follows the belly and bust so they read in the light, not just in silhouette.
const VERTEX_SHAPE = `#include <beginnormal_vertex>
  float textileKind = mod(aTextile + .5, 8.) - .5;
  float textileFrame = mod(floor((aTextile + .5) / 8.), 8.);
  vec3 bodyShift = vec3(0.);
  if (textileFrame > .5 && textileFrame < 1.5) {
    // A skirt is modelled turned over and STOW metres down (street-outfits.js).
    bool gown = aInner.x > 8.5;
    vec3 q = gown ? stowed(position) : position;
    if (gown) objectNormal.yz = -objectNormal.yz;
    float front = smoothstep(-.03, .08, -q.z);
    float side = q.x < 0. ? -1. : 1.;
    float fat = max(aBody.x, 0.);
    float bs = .12 + .04 * fat;
    float by = (q.y - .15 + .03 * fat) / bs;
    float belly = aBody.x * exp(-by * by);
    float centre = (.35 + .65 * exp(-q.x * q.x / .014)) * front;
    bodyShift.z -= belly * .036 * centre;
    bodyShift.x += side * belly * .011 * smoothstep(.06, .16, abs(q.x));
    float sy = (q.y - .37) / .055, sx = (abs(q.x) - .082) / .055;
    float bust = aBody.y * front * exp(-sy * sy - sx * sx);
    bodyShift.z -= bust * .034;
    bodyShift.y -= bust * .006;
    float lift = -objectNormal.z;
    objectNormal.y += lift * (.072 * centre * belly * by / bs + .068 * bust * sy / .055);
    objectNormal.x += lift * .068 * bust * sx / .055 * side;
    float hipBand = smoothstep(.17, -.03, q.y);
    float wy = (q.y - .215) / .075;
    bodyShift.x += q.x * aBody.z * (.1 * hipBand - .06 * exp(-wy * wy));
    bodyShift.z += aBody.z * .014 * hipBand * smoothstep(0., .09, q.z);
    float cy = (q.y - .4) / .075;
    float chest = aBody.w * exp(-cy * cy);
    bodyShift.z -= chest * .012 * front;
    bodyShift.x += q.x * chest * .05;
    bodyShift.y += aBody.w * .011 * smoothstep(.5, .575, q.y) * exp(-q.x * q.x / .012);
    // Hips keep an adult's width under narrow shoulders, so the hem always covers the seat.
    float across = length(instanceMatrix[0].xyz) / length(instanceMatrix[1].xyz);
    bodyShift.x += q.x * max(0., 1. / max(across, .5) - 1.) * smoothstep(.16, .0, q.y);
    bool tucked = aCloth.x > 31.5 && aCloth.x < 95.5;
    if (gown) {
      // A skirt drapes from the waist over both thighs: its front goes with the leading leg, its
      // back with the trailing one, stretched between the two.
      float own = mix(aCloth.y, aCloth.z, smoothstep(-.12, .12, q.x)), rival = aCloth.y + aCloth.z - own;
      float lead = mix(own, max(own, rival), .92), trail = mix(own, min(own, rival), .8);
      float drop = smoothstep(.04, -.16, q.y);
      float ahead = smoothstep(.11, .0, q.z), sat = smoothstep(.6, 1.05, trail);
      float a = mix(min(trail, 0.) * .85 + max(trail, 0.) * sat, max(lead, 0.) * 1.03, ahead) * drop;
      // The cloth hangs over the leg, so the hem stays level in a stride and lifts only for a lap.
      // On a seat it lies close along both thighs.
      float lap = smoothstep(.6, 1.05, min(own, rival)) * drop, flat_ = q.z * (1. - .5 * lap);
      vec3 hung = turnX(vec3(0., min(q.y, 0.), 0.), a) + mix(vec3(0., 0., q.z), turnX(vec3(0., 0., flat_), a), smoothstep(.6, 1.05, abs(a)));
      hung.y += max(q.y, 0.);
      // Room for the knee, straight ahead and to its own side.
      float knee = min(max(lead, 0.) * 2.2, 1.) * drop * smoothstep(.02, -.1, q.z) * (1. - lap);
      hung.z -= .035 * knee;
      bodyShift.x += q.x * (.26 * knee - .2 * lap);
      bodyShift.yz += hung.yz - q.yz;
      objectNormal = turnX(objectNormal, a);
    } else if (aInner.x > 7.5) {
      // Daypack straps are routed over a coat; over a shirt alone (aCloth.y) they lie closer.
      float strap = aCloth.y * smoothstep(.12, .02, q.z);
      bodyShift.z += strap * (.044 + .02 * smoothstep(.44, .54, q.y)) * smoothstep(.0, -.08, q.z);
      bodyShift.y -= strap * .034 * smoothstep(.46, .56, q.y);
      bodyShift.x -= side * strap * .042 * smoothstep(.33, .24, q.y);
    } else if (tucked) {
      // The shirt follows the waist into the waistband; below the belt the trousers' own seat shows.
      float under = min(0., q.y - .004);
      bodyShift.y -= under;
      bodyShift.xz -= q.xz * (.1 * smoothstep(.17, .05, q.y) + .1 * smoothstep(0., -.03, under));
    } else {
      // Loose hems ride on the thighs under them (aCloth.yz): out and up over a lifted leg, out
      // behind over a trailing one.
      float swing = mix(aCloth.y, aCloth.z, smoothstep(-.07, .07, q.x));
      float hem = smoothstep(.11, -.07, q.y);
      float rise = max(swing, 0.), trail = max(-swing, 0.);
      bodyShift.z -= hem * front * min(rise, 1.6) * .085;
      bodyShift.y += hem * front * min(rise, 1.6) * .045;
      bodyShift.z += hem * smoothstep(-.02, .08, q.z) * min(trail, .8) * .075;
    }
    // Light runs smoothly over the armhole into the sleeve.
    objectNormal.x *= 1. - .75 * smoothstep(.11, .17, abs(q.x)) * smoothstep(.27, .38, q.y);
    objectNormal = normalize(objectNormal);
    if (gown) { bodyShift.yz = -bodyShift.yz; objectNormal.yz = -objectNormal.yz; }
  } else if (textileFrame > 1.5 && textileFrame < 5.5) {
    vec3 q = position;
    float side = aBody.y < 0. ? -1. : 1.;
    float ratio = max(abs(aBody.y), .5);
    float inward = -q.x * side;
    if (textileFrame < 2.5) {
      // A long sleeve runs straight through the short one's hem.
      float covered = floor((aCloth.x + .5) / 32.);
      if (textileKind > .5 && covered != 1.) q.xz *= mix(1., 1.13, smoothstep(-.292, -.25, q.y) * step(q.y, -.142));
      if (inward > 0.) objectNormal.x *= 1. - .75 * smoothstep(-.13, -.04, q.y);
      bendBelow(q, objectNormal, .3, .07, aBody.x, ratio);
      // The shoulder cap stays with the trunk, most of all toward the neck.
      float hold = smoothstep(-.115, .05, position.y + .4 * inward);
      if (hold > 0.) {
        float girth = length(instanceMatrix[0].xyz) / length(instanceMatrix[1].xyz);
        vec3 g = vec3(girth, 1., girth);
        float a0 = aBody.z, a1 = aBody.w;
        // It slopes down from the neck, so the shoulder line runs unbroken into the sleeve.
        q.y += smoothstep(-.09, .01, position.y) * (.42 * inward - .003);
        q = turnZ(turnX(turnZ(q * g, a1 * (1. - hold)), -a0 * hold), -a1) / g;
        objectNormal = turnZ(turnX(turnZ(objectNormal, a1 * (1. - hold)), -a0 * hold), -a1);
      }
    } else if (textileFrame < 3.5) {
      bendAbove(q, objectNormal, .07, aBody.x, ratio);
      if (aBody.z > .5 && position.y < -.3115) q = vec3(0., -.29, 0.);
    } else if (textileFrame < 4.5) {
      if (inward > 0.) {
        q.xz += aInner;
        float flatten = min(1., length(aInner) * 24.);
        objectNormal = normalize(mix(objectNormal, vec3(objectNormal.x * .15, objectNormal.y, objectNormal.z + sign(objectNormal.z) * .2), flatten));
      }
      // Shorts and skirts: the bare leg is slimmer than cloth below their hem.
      if (aCloth.x > 31.5 && aCloth.x < 63.5) q.xz *= mix(1., .87, step(q.y, -.341));
      bendBelow(q, objectNormal, .42, .085, -aBody.x, ratio);
      float hold = smoothstep(-.2, .02, position.y + .7 * max(inward, -.03));
      if (hold > 0.) {
        q = turnX(turnZ(turnX(q, aBody.z * (1. - hold)), -aBody.w * hold), -aBody.z);
        objectNormal = turnX(turnZ(turnX(objectNormal, aBody.z * (1. - hold)), -aBody.w * hold), -aBody.z);
      }
    } else {
      // Bare legs (code 96 and up) taper to the ankle.
      if (aCloth.x > 95.5 && aCloth.x < 127.5) {
        float slim = mix(.87, .64, smoothstep(-.15, -.37, q.y));
        q.xz *= slim;
      }
      bendAbove(q, objectNormal, .085, -aBody.x, ratio);
    }
    bodyShift = q - position;
  } else if (textileFrame > 5.5 && textileFrame < 6.5 && textileKind < .5) {
    // The shoe bends over the ball of the foot, so the toes stay on the ground as the heel lifts.
    float toe = aBody.x * smoothstep(-.1, -.15, position.z);
    vec3 hinge = vec3(position.x, -.07, -.125);
    bodyShift = hinge + turnX(position - hinge, toe) - position;
    objectNormal = turnX(objectNormal, toe);
  } else if (textileFrame > 6.5) bodyShift = faceMorph(position, aBody) - position;`;

const FRAGMENT_HEAD = 'uniform float uClothRain; varying vec4 vCloth; varying vec4 vTrim; varying vec4 vShape;\n';

// Declared just before main(), after the material's own varyings (vViewPosition).
const FRAGMENT_FUNCTIONS = `float clothHeight = 0.;
float clothSq(float x) { return x * x; }
// 1 inside a band of relative width w centred in each unit of t, antialiased.
float clothBand(float t, float w) {
  float d = max(fwidth(t), 1e-4);
  return 1. - smoothstep(w - d, w + d, abs(fract(t) - .5) * 2.);
}
// Detail normal from a height field in metres (screen-space derivatives).
vec3 clothBump(vec3 n, float h, float face) {
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * face;
  if (abs(det) < 1e-14 || (hx == 0. && hy == 0.)) return n;
  return normalize(abs(det) * n - sign(det) * (hx * r1 + hy * r2));
}
// Distance (m) from p to the segment ab.
float clothSegment(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  return length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0., 1.));
}
`;

const FRAGMENT_COLOUR = `#include <color_fragment>
  float skinGlow = 0., skinShine = 0., hairShade = 0.;
  vec3 seam = vCloth.xyz;
  float thread = fwidth(seam.y)+fwidth(seam.x)+fwidth(seam.z);
  float kind = mod(vCloth.w + .5, 8.) - .5;
  float frame = mod(floor((vCloth.w + .5) / 8.), 8.);
  float code = floor(vTrim.x + .5);
  float sleeves = floor((code + .5) / 32.);
  float fabric = code - 32. * sleeves;
  float fine = 1. - smoothstep(.002, .009, thread);
  float closeup = 1. - smoothstep(.012, .032, thread);
  float around = atan(seam.x, -seam.z);
  // Short sleeves end above the elbow; long ones run to the wrist; shorts leave bare shins.
  if ((frame == 2. || frame == 4.) && sleeves > .5 && sleeves < 1.5) {
    float hem = seam.y + (frame == 2. ? .138 : .34) - .003 * sin(around * 2.);
    if (hem < 0.) { diffuseColor.rgb *= vTrim.yzw; kind = 2.; }
    else {
      float fold = 1. - smoothstep(.006, .012, hem);
      diffuseColor.rgb *= 1. - .14 * fold + .08 * (1. - smoothstep(.001, .003, hem));
      clothHeight += .0012 * fold * closeup;
    }
  } else if (frame > 2.5 && frame < 3.5 && sleeves > 1.5 && sleeves < 2.5 && kind > 1.5) {
    float cuff = seam.y + .212;
    if (cuff > 0.) {
      diffuseColor.rgb *= vTrim.yzw;
      kind = 1.;
      diffuseColor.rgb *= 1. - .14 * (1. - smoothstep(.02, .026, cuff)) * closeup;
    }
  } else if (frame > .5 && frame < 1.5 && sleeves > .5 && sleeves < 1.5) {
    // A shirt tucked in at a belt: trousers (vTrim.yzw, their colour over the shirt's) below the
    // waistband, a leather belt with loops and a buckle, the shirt bloused a little above it.
    float around1 = atan(seam.x, -seam.z);
    if (seam.y < .05) {
      diffuseColor.rgb *= vTrim.yzw;
      float belt = step(.017, seam.y) * step(seam.y, .045);
      float loops = (1. - smoothstep(.004, .006, abs(fract(around1 / 1.05 + .5) - .5) * 1.05 * length(seam.xz))) * belt;
      vec3 leather = vec3(.07, .045, .03);
      diffuseColor.rgb = mix(diffuseColor.rgb, leather, belt * (1. - loops));
      vec2 bk = vec2(seam.x / .019, (seam.y - .031) / .016);
      float buckle = step(max(abs(bk.x), abs(bk.y)), 1.) * (1. - step(max(abs(bk.x), abs(bk.y)), .62)) * step(seam.z, -.05);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .47, .4), buckle);
      clothHeight += .0016 * belt + .001 * buckle;
      clothHeight -= .0008 * (1. - smoothstep(.0, .003, abs(seam.y - .046)));
      // A fly seam down the front below the buckle.
      float fly = (1. - smoothstep(.0008, .002, abs(seam.x + .012))) * step(seam.y, .015) * step(-.06, seam.y) * step(seam.z, -.05);
      diffuseColor.rgb *= 1. - .25 * fly * fine;
    } else clothHeight += .0016 * sin(around1 * 13.) * exp(-clothSq((seam.y - .07) / .018)) * closeup;
  } else if (frame > .5 && frame < 1.5 && sleeves > 1.5 && sleeves < 2.5) {
    // A sundress: a scooped neck, wide straps and a low back (vTrim.yzw, skin over the cloth).
    float ax = abs(seam.x);
    float line = seam.z < 0. ? .432 + 5.5 * ax * ax : .4 + 5.5 * ax * ax;
    float strap = smoothstep(.0715, .073, ax) * (1. - smoothstep(.108, .1095, ax)) * step(seam.y, .56);
    float bare = smoothstep(line, line + .0015, seam.y) * (1. - strap);
    if (bare > .5) { diffuseColor.rgb *= vTrim.yzw; kind = 2.; }
    else clothHeight += .0009 * closeup * (1. - smoothstep(.003, .006, line - seam.y));
  } else if (sleeves > 2.5) {
    kind = 2.;
    if (fabric > .5 && frame > 4.5 && frame < 5.5 && seam.y < -.33) diffuseColor.rgb *= vTrim.yzw;
  }
  vec3 fibreNormal=normalize(vNormal);
  float edgeLight = pow(max(0.,1.-abs(dot(normalize(vViewPosition),fibreNormal))),3.);
  float exposed = smoothstep(-.15,.87,inverseTransformDirection(fibreNormal,viewMatrix).y);
  float damp = uClothRain * (.32 + .68 * exposed);
  if(kind > .5 && kind < 1.5) {
    float x = seam.x + .78 * seam.z;
    float y = seam.y;
    float fleck = sin(1365.*x + 367.*y) * sin(1134.*y-405.*x);
    float nap = sin(166.*x + 19.*sin(18.*y)) * sin(319.*y + 27.*x);
    float weave = .085*fleck*(1.-smoothstep(.0008,.0037,thread))+
      .038*nap*(1.-smoothstep(.003,.015,thread));
    float scuff = .036*sin(x*61.+y*30.)*sin(y*92.+6.*x);
    float folds = .8;
    vec3 tone = vec3(1.);
    if (fabric > .5 && fabric < 1.5) {
      // Flannel: a woven check with darker crossings and a thin light overcheck.
      float u = (seam.x + .55 * seam.z) * 15.5, v = seam.y * 15.5;
      float a = clothBand(u, .5), b = clothBand(v, .5);
      float check = mix(1., .62, max(a, b)) * mix(1., .45, a * b);
      check = mix(check, 1.5, max(clothBand(u + .5, .07), clothBand(v + .5, .07)) * (1. - a * b));
      tone *= mix(.66, check, 1. - smoothstep(.02, .06, thread));
      folds = .8;
    } else if (fabric > 1.5 && fabric < 2.5) {
      // Denim: a right-hand twill, worn lighter over the thighs and knees, whiskers at the hip.
      float twill = sin((seam.y + .7 * (seam.x + seam.z)) * 1150.);
      tone *= 1. + .07 * twill * fine;
      float fore = smoothstep(.0, .05, -seam.z);
      if (frame > 3.5 && frame < 4.5) {
        tone *= 1. + .2 * fore * exp(-clothSq((seam.y + .2) / .12));
        float whisker = clothBand((seam.y - abs(seam.x) * .9) * 34., .18) * smoothstep(-.16, -.03, seam.y) * fore;
        tone *= 1. + .16 * whisker * closeup;
        clothHeight += .0008 * whisker * closeup;
      } else if (frame > 4.5 && frame < 5.5) tone *= 1. + .16 * fore * exp(-clothSq((seam.y + .03) / .07));
      if (frame > 3.5 && frame < 4.5 && abs(vShape.y) > .4) {
        float legSide = sign(vShape.y);
        // Front pocket mouths curving down to the outseam, a copper rivet at each top corner,
        // and patch pockets on the seat with their stitched outline (vShape.y: left or right leg).
        float r = length(seam.xz), u = atan(seam.x, -seam.z) * legSide * r;
        float mouth = min(clothSegment(vec2(u, seam.y), vec2(.04, -.004), vec2(.058, -.05)),
          clothSegment(vec2(u, seam.y), vec2(.058, -.05), vec2(.105, -.078)));
        float line = 1. - smoothstep(.0007, .0007 + max(thread * .4, 1e-5), mouth);
        tone *= 1. - .45 * line * fine;
        clothHeight -= .0009 * (1. - smoothstep(0., .003, mouth)) * closeup;
        float stitchIn = (1. - smoothstep(.0004, .0004 + max(thread * .4, 1e-5), abs(mouth - .004))) * step(.45, fract((seam.y + u) * 260.));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .43, .22), .8 * stitchIn * fine);
        float rivet = 1. - smoothstep(.0018, .0026, length(vec2(u, seam.y) - vec2(.04, -.006)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .4, .22) * (1. + 1.5 * edgeLight), rivet * closeup);
        clothHeight += .0008 * rivet * closeup;
        float aroundB = atan(seam.x, -seam.z);
        float ub = (aroundB > 0. ? 3.14159 - aroundB : -3.14159 - aroundB) * legSide * r; // from the back line, + outward
        vec2 q = vec2(ub - .012, seam.y + .07);
        float pocket = max(abs(q.x) - .055, abs(q.y) - .052 + .012 * smoothstep(-.02, -.052, q.y) * (1. - abs(q.x) / .055));
        float outline = (1. - smoothstep(.0006, .0006 + max(thread * .4, 1e-5), abs(pocket + .003))) * step(0., seam.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .43, .22), .7 * outline * fine);
        clothHeight += .0005 * step(pocket, 0.) * step(0., seam.z) * closeup;
      }
      folds = 1.3;
    } else if (fabric > 2.5 && fabric < 3.5) {
      // Canvas duck: a coarse plain weave, mottled with wear.
      tone *= 1. + .06 * sin(x * 720.) * sin(y * 690.) * fine + .07 * sin(x*23.+y*17.) * sin(y*31.-x*13.);
      folds = 1.1;
    } else if (fabric > 3.5 && fabric < 4.5) {
      tone *= 1. + .05 * sin(1900.*x + 800.*y) * sin(1500.*y - 700.*x) * fine + .03 * sin(x*90.) * sin(y*77.);
      folds = .6;
    } else if (fabric > 4.5 && fabric < 5.5) {
      // Nylon: quilted, with a soft sheen along the edges.
      float quilt = clothBand(seam.y * 9., .07) * step(.5, frame) * step(frame, 2.5);
      tone *= 1. - .22 * quilt * closeup;
      clothHeight -= .0025 * quilt * closeup;
      diffuseColor.rgb += .06 * pow(edgeLight, .5) * vec3(.9, .95, 1.);
      folds = 1.2;
    } else if (fabric > 5.5 && fabric < 6.5) {
      tone *= 1. + .035 * sin(x * 2600.) * fine + .025 * sin(x*140.+y*90.) * sin(y*170.);
      folds = .5;
    } else if (fabric > 6.5 && fabric < 7.5) {
      tone *= 1. + .02 * sin(x * 1800.) * fine;
      folds = .7;
    } else if (fabric > 7.5 && fabric < 8.5) {
      tone *= 1. + .05 * sin((seam.y + .7 * (seam.x + seam.z)) * 1400.) * fine;
      folds = .9;
    } else if (fabric > 8.5 && fabric < 9.5) {
      tone *= 1. + .05 * clothBand(seam.x * 95., .3) * closeup + .03 * sin(y * 1500.) * fine;
      folds = .7;
    } else if (fabric > 11.5 && fabric < 12.5) {
      // Hi-vis: fluorescent with two reflective bands round the body and one on each sleeve.
      tone *= 1.18;
      float bands = frame > .5 && frame < 1.5 ? max(clothBand((seam.y - .25) * 6., .09), clothBand((seam.y - .335) * 6., .09)) * step(seam.y, .4)
        : frame > 1.5 && frame < 2.5 ? clothBand((seam.y + .07) * 6., .09) : 0.;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .64, .66) * (1. + 1.6 * edgeLight), bands);
    } else if (fabric > 12.5 && fabric < 13.5) {
      // Woodland camouflage blotches.
      float n = sin(seam.x*31.+2.*sin(seam.y*23.)) + sin(seam.y*27.+2.3*sin(seam.x*19.+seam.z*17.)) + .5*sin((seam.x+seam.y-seam.z)*53.);
      tone *= n > .9 ? vec3(.36, .34, .3) : n > .1 ? vec3(.8, .62, .46) : n < -.9 ? vec3(1.4, 1.3, 1.05) : vec3(1.);
      folds = 1.;
    }
    else if (fabric > 13.5 && fabric < 14.5) {
      // A small scattered flower print.
      vec2 at = vec2(abs(seam.z) > abs(seam.x) * .8 ? seam.x : seam.z, seam.y) * 21.;
      at.x += .5 * mod(floor(at.y), 2.);
      vec2 cell = floor(at), f = fract(at) - .5;
      float pick = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
      f += .22 * vec2(pick - .5, fract(pick * 7.3) - .5);
      float petal = length(f) - .17 - .06 * cos(5. * atan(f.y, f.x) + 6.28 * pick);
      float soft = clamp(fwidth(at.y) * .7, .01, .3);
      float flower = (1. - smoothstep(-soft, soft, petal)) * step(.22, pick);
      vec3 bloom = pick < .5 ? vec3(.86, .82, .74) : pick < .78 ? vec3(.72, .3, .26) : vec3(.8, .6, .2);
      diffuseColor.rgb = mix(diffuseColor.rgb, bloom, flower * (1. - .5 * smoothstep(.1, .3, soft)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .42, .1), flower * (1. - smoothstep(.045, .045 + soft, length(f))));
      folds = .7;
    }
    // Side seams and the outseam of each leg, with tan double stitching on denim.
    float r = length(seam.xz);
    float seamGap = abs(abs(around) - 1.5708) * r;
    float pixel = max(thread * .4, 1e-5);
    if (frame > .5 && frame < 5.5) {
      float seamLine = 1. - smoothstep(.0012, .0012 + pixel, seamGap);
      tone *= 1. - .3 * seamLine * fine;
      clothHeight += .0005 * (1. - smoothstep(0., .004, seamGap)) * closeup;
      if (fabric > 1.5 && fabric < 2.5) {
        float stitch = (1. - smoothstep(.0005, .0005 + pixel, abs(seamGap - .0045))) * step(.45, fract(seam.y * 240.));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .43, .22), .85 * stitch * fine);
      }
    }
    // Folds: at the waist and armpits, the inside of the elbow, cuffs, crotch, the back of the knee
    // and where trousers stack over the shoe.
    float h = 0.;
    // Bent joints (vShape.x: the elbow or knee angle) crowd the cloth into deeper folds.
    float bend = clamp(vShape.x, 0., 2.);
    if (frame > .5 && frame < 1.5) {
      // Cloth hangs from the chest and shoulder blades in a few long drapes that cross low down.
      float side1 = seam.x + .35 * seam.z;
      float hang = sin(side1 * 62. + seam.y * 9. + 1.7 * sin(seam.y * 11.)) * smoothstep(.34, .02, seam.y);
      float slack = sin(seam.y * 74. + side1 * 31. + 2.1 * sin(side1 * 17. + 1.3)) * exp(-clothSq((seam.y - .13) / .06));
      h += .0011 * hang * (.55 + .45 * sin(side1 * 23. + 2.)) + .0009 * slack * (.5 + .5 * sin(side1 * 29. - 1.));
      h += .0014 * sin((seam.y - abs(seam.x) * .8) * 180.) * smoothstep(.11, .16, abs(seam.x)) * exp(-clothSq((seam.y - .41) / .05));
    } else if (frame > 1.5 && frame < 2.5) {
      h += .0013 * (1. + 1.4 * bend) * sin(seam.y * 260. + seam.x * 40.) * smoothstep(.2, .27, -seam.y) * smoothstep(-.01, -.04, seam.z);
    } else if (frame > 2.5 && frame < 3.5) {
      h += .0011 * sin(seam.y * 210. + 3. * sin(around * 2.)) * exp(-clothSq((seam.y + .19) / .04));
      h += .0014 * bend * sin(seam.y * 230. + 3. * sin(around * 3.)) * smoothstep(-.06, 0., seam.y) * smoothstep(-.01, -.04, seam.z);
    } else if (frame > 3.5 && frame < 4.5) {
      // A few creases fan out from the crotch across the front of each hip.
      float fan = seam.y + abs(seam.x) * .8 + .012 * sin(seam.x * 60.);
      h += .0009 * (1. + bend) * sin(fan * 105.) * smoothstep(-.13, -.05, seam.y) * smoothstep(.02, -.04, seam.y) * smoothstep(.02, .07, -seam.z);
      h += .0012 * (.6 + 1.4 * bend) * sin(seam.y * 190. + 21. * seam.x + 1.4 * sin(seam.x * 47. + 1.)) * exp(-clothSq((seam.y + .39) / .035)) * smoothstep(0., .04, seam.z) * (.6 + .4 * sin(seam.x * 55.));
    } else if (frame > 4.5 && frame < 5.5) {
      h += .0016 * sin(seam.y * 170. + 3. * sin(around * 3.)) * smoothstep(-.29, -.39, seam.y);
      h += .0014 * bend * sin(seam.y * 200. + 2. * sin(around * 4.)) * smoothstep(-.07, 0., seam.y) * smoothstep(0., .04, seam.z);
    }
    h *= folds * closeup;
    clothHeight += h;
    tone *= 1. + 45. * h;
    diffuseColor.rgb *= tone * (1. + weave + scuff) * (1. - .32*damp);
    diffuseColor.rgb += damp * edgeLight * vec3(.09,.115,.14);
    diffuseColor.rgb += (vec3(.035)+.08*diffuseColor.rgb)*edgeLight;
  } else if(kind > 1.5 && kind < 2.5) {
    diffuseColor.rgb *= vec3(1.02,.965,.935);
    diffuseColor.rgb += vec3(.04,.02,.013)*edgeLight;
    skinGlow = .5 * closeup;
    if (frame > 6.5 && sleeves < .5) {
      // Living skin, near people only: flushed cheeks, nose and ears; freckles; age spots;
      // pores; an oily sheen on the forehead and nose; light scattering under the surface.
      vec3 mm = seam * 1000.;
      float amx = abs(mm.x);
      float cheeks = exp(-clothSq((amx - 46.) / 17.) - clothSq((mm.y - 146.) / 17.)) * smoothstep(-60., -90., mm.z);
      float tip = exp(-clothSq(mm.x / 11.) - clothSq((mm.y - 153.) / 10.)) * smoothstep(-110., -118., mm.z);
      float ears = smoothstep(84., 92., amx) * smoothstep(195., 175., mm.y) * smoothstep(130., 145., mm.y);
      float flush = clamp(vTrim.x * (cheeks + .8 * tip + .6 * ears) + .05 * cheeks, 0., 1.);
      diffuseColor.rgb *= mix(vec3(1.), vec3(1.05, .84, .82), flush * closeup);
      float speck = sin(mm.x * 1.9 + 3. * sin(mm.y * .7)) * sin(mm.y * 1.7 + mm.z * 1.3) * sin((mm.x - mm.y) * 1.1);
      float freckle = smoothstep(.3, .7, speck) * vTrim.w * (1.2 * cheeks + exp(-clothSq(mm.x / 22.) - clothSq((mm.y - 165.) / 18.)) + .25);
      diffuseColor.rgb *= mix(vec3(1.), vec3(.8, .66, .55), clamp(freckle, 0., 1.) * closeup);
      float blot = sin(mm.x * .42 + 1.7) * sin(mm.y * .38 + mm.z * .29) * sin((mm.x + mm.z) * .51);
      float spots = smoothstep(.55, .8, blot) * smoothstep(.45, .9, vTrim.z) * smoothstep(160., 200., mm.y);
      diffuseColor.rgb *= mix(vec3(1.), vec3(.84, .74, .66), .8 * spots * closeup);
      float pore = sin(seam.x * 5300.) * sin(seam.y * 4900. + seam.z * 4100.);
      float pores = 1. - smoothstep(.0008, .0022, thread);
      clothHeight -= .00005 * smoothstep(.45, 1., pore) * pores * (.4 + cheeks + tip);
      skinGlow = closeup;
      skinShine = closeup * (exp(-clothSq(mm.x / 34.) - clothSq((mm.y - 228.) / 22.)) + exp(-clothSq(mm.x / 9.) - clothSq((mm.y - 165.) / 22.)) + .35 * cheeks);
      // Faces: stubble over the jaw and upper lip, and lines that deepen with age.
      float ax = abs(seam.x);
      float stubble = vTrim.y * smoothstep(.142, .128, seam.y) * smoothstep(.068, .084, seam.y) * smoothstep(.0, -.035, seam.z)
        * (1. - (1. - smoothstep(.026, .032, ax)) * smoothstep(.108, .112, seam.y) * smoothstep(.13, .126, seam.y));
      float grain = .5 + .5 * sin(seam.x * 2300.) * sin(seam.y * 2100. + seam.z * 1700.);
      diffuseColor.rgb *= 1. - stubble * (.22 + .18 * grain * fine) * vec3(1., .97, .93);
      float age = vTrim.z;
      if (age > .01) {
        float fy = seam.y + .0025 * sin(seam.x * 70.);
        float brow = clothBand(fy * 95., .14) * smoothstep(.212, .222, seam.y) * smoothstep(.258, .246, seam.y)
          * smoothstep(.052, .03, ax) * smoothstep(-.05, -.08, seam.z);
        vec2 eye = vec2(ax - .056, seam.y - .186);
        float crow = clothBand(atan(eye.y, eye.x) * 2.6, .2) * smoothstep(.003, .007, length(eye))
          * smoothstep(.021, .012, length(eye)) * smoothstep(-.003, .002, eye.x);
        float crease = 1. - smoothstep(.0008, .003, clothSegment(vec2(ax, seam.y), vec2(.021, .146), vec2(.034, .108)));
        float bag = exp(-clothSq((seam.y - .1725 - 8. * clothSq(ax - .032)) / .004)) * smoothstep(.05, .04, ax) * smoothstep(.016, .022, ax);
        float lines = brow * .7 + crow * .8 + crease + .5 * bag;
        diffuseColor.rgb *= 1. - age * closeup * (.13 * lines) * vec3(.95, 1., 1.05);
        clothHeight -= age * closeup * .00035 * (brow + crow + 1.6 * crease);
      }
    }
  } else if(kind > 3.5) {
    diffuseColor.rgb = diffuseColor.rgb * (1. - .29*damp) + .088*damp*vec3(.78,.9,1.);
  } else if(kind > 2.5) {
    hairShade = 1.;
    float lock = sin((seam.x+seam.z*.52)*964.+18.*sin(seam.y*19.));
    diffuseColor.rgb *= .97+.12*lock*(1.-smoothstep(.001,.006,thread));
    diffuseColor.rgb += vec3(.045,.04,.034)*edgeLight;
    clothHeight += .00035 * lock * (1. - smoothstep(.002, .01, thread));
  }
  if (frame > 5.5 && frame < 6.5 && kind > .5 && kind < 1.5 && fabric > 9.5) {
    // Farm caps: white front panels and mesh behind (trucker), or a plain cap with an emblem patch.
    float front = step(abs(atan(seam.x, -(seam.z - .004))), 1.05) * step(.212, seam.y) * step(-.095, seam.z);
    if (fabric < 10.5) {
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .73, .7), front);
      float netting = clothBand(seam.x * 260., .45) * clothBand(seam.y * 260., .45);
      diffuseColor.rgb *= 1. - (1. - front) * step(.214, seam.y) * .35 * netting * fine;
    }
    vec2 pc = vec2(seam.x / .0295, (seam.y - .259) / .0195);
    if (seam.z < -.118 && abs(pc.x) < 1. && abs(pc.y) < 1.) {
      float e = floor(vTrim.y + .5);
      vec3 ink = e < .5 ? vec3(.12, .36, .13) : e < 1.5 ? vec3(.78, .58, .1) : vec3(.55, .12, .1);
      float mark = e < .5 ? 1. - smoothstep(.62, .7, length(vec2((pc.x - .45 * pc.y) * 1.7, pc.y * 1.05)))
        : e < 1.5 ? (1. - smoothstep(.2, .28, abs(pc.x))) * step(abs(pc.y), .8) * (.6 + .4 * clothBand(pc.y * 3.5, .6))
        : (1. - smoothstep(.5, .58, length(pc * vec2(1., .9)))) * (1. - clothBand(pc.y * 1.6 + .5, .25));
      diffuseColor.rgb = mix(vec3(.86, .85, .8), ink, mark);
    }
  }`;

// After the lights: warm subsurface bleed past the terminator and through thin edges (ears,
// nostrils, fingers), and a soft specular sheen on the face's oily zones from the sun.
// Hair shades itself: the open sky reaches into it far less than onto skin or cloth.
const HAIR_AMBIENT = `{
  vec3 amb = reflectedLight.indirectDiffuse;
  reflectedLight.indirectDiffuse = mix(amb, vec3(dot(amb, vec3(.3, .59, .11))), .6) * .72;
}`;

const SKIN_LIGHT = `if (hairShade > 0.) ${HAIR_AMBIENT}
if (skinGlow > 0.) {
  float litSkin = dot(reflectedLight.directDiffuse, vec3(.3, .59, .11)) / max(dot(diffuseColor.rgb, vec3(.3, .59, .11)), .02);
  reflectedLight.indirectDiffuse += skinGlow * edgeLight * diffuseColor.rgb * vec3(.32, .1, .05) * (.25 + min(litSkin, 1.5));
  #if NUM_DIR_LIGHTS > 0
  vec3 sunDir = directionalLights[0].direction;
  float sunN = dot(normal, sunDir);
  float wrap = max(0., (sunN + .4) / 1.4) - max(0., sunN);
  reflectedLight.directDiffuse += skinGlow * wrap * min(litSkin * 3., 1.) * directionalLights[0].color * diffuseColor.rgb * vec3(.46, .16, .09);
  float sheen = pow(max(dot(normal, normalize(sunDir + normalize(vViewPosition))), 0.), 26.);
  reflectedLight.directDiffuse += skinShine * sheen * .085 * min(litSkin, 1.2) * directionalLights[0].color;
  #endif
}
#include <aomap_fragment>`;

export function dressMaterial(material, parts, rain) {
  dressParts(parts);
  const compile = material.onBeforeCompile,
    key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '|street-weave-8';
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader
      .replace('#include <beginnormal_vertex>', VERTEX_SHAPE)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += bodyShift;\nif (aTextile > 63.5 && (aCloth.w > .5 && aCloth.x < 31.5 || aCloth.x > 63.5)) transformed = vec3(0., .5, 0.);\nif (textileFrame == 1. && aInner.x > .5 && abs(aInner.x - aCloth.w) > .5) transformed = vec3(0., .3, 0.);\nvCloth=vec4(textileFrame == 1. && aInner.x > 8.5 ? stowed(position) : position, aTextile);\nvTrim=aCloth;\nvShape=aBody;');
    shader.uniforms.uClothRain = rain ?? { value: 0 };
    shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader
      .replace('void main() {', FRAGMENT_FUNCTIONS + 'void main() {')
      .replace('#include <color_fragment>', FRAGMENT_COLOUR)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = clothBump(normal, clothHeight, faceDirection);')
      .replace('#include <aomap_fragment>', SKIN_LIGHT);
  };
  material.needsUpdate = true;
}

/**
 * The strand-card material (npc-hair.js): the face shape follows the head, cards worn under a
 * cap (aCloth.w) fold in beneath its crown, and both sides of a card shade as the hair volume.
 */
export function dressCards(material) {
  const compile = material.onBeforeCompile,
    key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '|hair-cards-4';
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.vertexShader = 'attribute vec4 aBody; attribute vec4 aCloth; varying float vCardEdge;\n' + FACE_MORPH + shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed = faceMorph(position, aBody);
      if (aCloth.w > .5) {
        vec3 crown = vec3(0., .206, .002);
        vec3 r = (transformed - crown) / vec3(.084, .097, .104);
        float e = length(r);
        if (e > 1.05) transformed = mix(transformed, crown + (transformed - crown) * 1.05 / e, smoothstep(.222, .238, transformed.y));
      }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
      // Past the alpha test a strand is opaque: partial alpha would let the page show through the canvas.
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\ndiffuseColor.a = 1.;')
      .replace('#include <aomap_fragment>', HAIR_AMBIENT + `
      #if NUM_DIR_LIGHTS > 0
      {
        // A soft sheen where the sun catches the outer strands.
        vec3 sunDir = directionalLights[0].direction;
        float lit = dot(reflectedLight.directDiffuse, vec3(.3, .59, .11)) / max(dot(diffuseColor.rgb, vec3(.3, .59, .11)), .01);
        float sheen = pow(max(dot(normal, normalize(sunDir + normalize(vViewPosition))), 0.), 14.);
        reflectedLight.directDiffuse += sheen * .05 * min(lit, 1.2) * directionalLights[0].color * (.35 + diffuseColor.rgb);
      }
      #endif
      #include <aomap_fragment>`);
  };
  material.needsUpdate = true;
}
