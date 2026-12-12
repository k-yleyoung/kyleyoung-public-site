// Original townspeople drawn as instanced body parts.
import * as THREE from 'three';
import { createPortraits } from './portrait-detail.js';
import { StreetOutfits } from './street-outfits.js';
import { StreetProps, streetMotion, streetSeed, waveHello } from './street-gestures.js';
import { dressMaterial } from './person-material.js';
import { HAIRCUTS, hairColour, haircut } from './appearance.js';
import { startFall, fallPose, punchPose, staggerPose } from './impact-motion.js';
import { ARMORY_STYLES, heldArmoryModel } from './armory-models.js';
import { shadeOutdoorInstances } from './canopy-shadows.js';
import { advanceGait, ANKLE_Y, gaitFoot, gaitState, HIP_X, HIP_Y, SHIN, solveLeg, THIGH } from './person-gait.js';
import { Mesher } from './vehicles-view.js';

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

// Cross sections are measured from the joint, in metres. Smooth
// normals along the contour and across the rings follow the actual taper,
// including sloped shoulders, cheekbones and fabric folds.
function contour(m, rings, segments, shade, shape, capBottom = true) {
  const points = rings.map(([y, rx, rz, z = 0, x = 0], i) =>
    Array.from({ length: segments }, (_, j) => {
      const a = TAU * j / segments;
      const p = [x + rx * Math.sin(a), y, z - rz * Math.cos(a)];
      return new THREE.Vector3(...(shape ? shape(p, a, i) : p));
    }));
  // End caps remain visible when a joint flexes or the camera looks down.
  for (const i of [0, rings.length - 1]) {
    if (!i && !capBottom) continue;
    const dir = [0, i ? 1 : -1, 0];
    const end = points[i];
    const color = typeof shade === 'function' ? shade(i || 1) : shade;
    for (let j = 1; j < segments - 1; j++) m.tri(end[0].toArray(), end[j].toArray(), end[j + 1].toArray(), color, dir);
  }
  const normals = points.map((row, i) => row.map((_, j) => {
    const across = row[(j + 1) % segments].clone().sub(row[(j + segments - 1) % segments]);
    const up = points[Math.min(points.length - 1, i + 1)][j].clone().sub(points[Math.max(0, i - 1)][j]);
    return up.cross(across).normalize().toArray();
  }));
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], na = normals[i - 1], nb = normals[i];
    const color = typeof shade === 'function' ? shade(i) : shade;
    for (let j = 0; j < segments; j++) {
      const k = (j + 1) % segments;
      m.tri(a[j].toArray(), b[j].toArray(), b[k].toArray(), color, null, na[j], nb[j], nb[k]);
      m.tri(a[j].toArray(), b[k].toArray(), a[k].toArray(), color, null, na[j], nb[k], na[k]);
    }
  }
}

const FRONT = [0, 0, -1], BACK = [0, 0, 1];
const FOLD = [.57, .57, .59];
const HIGHLIGHT = [1.13, 1.13, 1.12];

// Bake soft contact shadows and fabric colour variation into existing
// vertices. This also works on the standard Three materials in the studio.
function dye(m, shade) {
  for (let i = 0; i < m.p.length; i += 3) {
    const [r, g = r, b = g] = shade(m.p[i], m.p[i + 1], m.p[i + 2]);
    m.c[i] *= r;
    m.c[i + 1] *= g;
    m.c[i + 2] *= b;
  }
}

function headGeometry() {
  const m = new Mesher();
  contour(m, [[-.024, .065, .056, .013], [.058, .049, .05, .012], [.126, .054, .056, .012]], 10, [.77, .72, .68]);
  // Narrow chin, jaw hinge behind the ears and a flatter plane over the eyes.
  contour(m, [[.073, .025, .02, -.061], [.083, .044, .056, -.038],
    [.106, .066, .077, -.022], [.143, .079, .094, -.006], [.169, .085, .099],
    [.187, .084, .098, .003], [.205, .085, .102, .001], [.231, .086, .099, .003],
    [.264, .076, .086, .005], [.289, .05, .06, .006], [.30, .009, .015]], 16, W,
    ([x, y, z], a, i) => {
      const f = Math.max(0, Math.cos(a));
      const cheek = i === 3 ? .005 * Math.sin(2 * a) * f : 0;
      return [x + cheek, y + (i < 3 ? (3 - i) * (i === 0 ? .0035 : .009) * (1 - f) : 0), z - f * (1 - f) * .046];
    });
  dye(m, (x, y, z) => {
    const shade = y < .073 ? .74 : y < .09 ? .82 : y > .23 ? .92 : 1;
    if (z < -.046 && y > .155 && y < .206 && Math.abs(x) > .017) {
      return y > .179 && y < .197 ? [.79, .7, .66] : [1.06, .93, .87];
    }
    return [shade];
  });
  contour(m, [[.144, .01, .005, -.096], [.151, .015, .012, -.101], [.157, .011, .015, -.107],
    [.171, .009, .011, -.100], [.205, .008, .006, -.095]], 8, i => i === 1 ? [.77, .66, .6] : W);
  for (const side of [-1, 1]) {
    ellipsoid(m, side * .082, .166, 0, .012, .025, .014, [.9, .76, .72], 7, 4);
    ellipsoid(m, side * .091, .167, -.004, .004, .014, .007, [.62, .42, .36], 6, 3);
    // Eye surfaces sweep back at each temple. The upper lash line and
    // brow follow the same curve.
    const pt = (u, y, depth = 0) => [side * u, y, -.101 + .31 * (u - .02) + depth];
    const outer = pt(.049, .187);
    const inner = pt(.016, .184);
    const upper = pt(.031, .190, -.002);
    const lower = pt(.031, .179, -.002);
    const high = [inner, pt(.024, .189, -.001), upper, pt(.041, .189, -.001), outer];
    const low = [inner, pt(.025, .18, -.001), lower, pt(.041, .181, -.001), outer];
    const shift = (p, d) => [p[0], p[1] + d, p[2] - .0003];
    for (let j = 1; j < high.length; j++) {
      const a = high[j - 1], b = high[j], c = low[j], d = low[j - 1];
      m.quad(a, b, c, d, [2.35, 3.94, 6.44], FRONT);
      m.quad(a, b, shift(b, .0019), shift(a, .0019), [.18, .12, .1], FRONT);
      m.quad(c, d, shift(d, -.0014), shift(c, -.0014), [.72, .49, .43], FRONT);
    }
    // A curved iris, dark pupil and a pin of reflected daylight. Both
    // glints face the same direction even when the head is turned.
    const iris = (i, r, dz) => pt(.032 + r * Math.cos(i * TAU / 8), .185 + r * Math.sin(i * TAU / 8), dz);
    for (let i = 0; i < 8; i++) {
      m.tri(pt(.032, .185, -.005), iris(i, .0056, -.0027), iris(i + 1, .0056, -.0027),
        i < 4 ? [.07, .063, .055] : [.2, .26, .23], FRONT);
      m.tri(pt(.032, .185, -.0056), iris(i, .0032, -.0051), iris(i + 1, .0032, -.0051),
        [.018, .017, .02], FRONT);
    }
    const glint = .032 + side * .0017;
    m.tri(pt(glint - .0015, .186, -.006), pt(glint + .0015, .186, -.006),
      pt(glint, .1886, -.006), [4.6, 7.5, 10], FRONT);
    m.tri([side * .004, .149, -.113], [side * .0116, .151, -.109],
      [side * .009, .148, -.109], [.21, .135, .092], FRONT);
    m.quad(pt(.014, .202, -.006), pt(.015, .208, -.006), pt(.038, .210, -.005), pt(.037, .205, -.006), [.22, .18, .15], FRONT);
    m.tri(pt(.038, .210, -.005), pt(.055, .204, -.004), pt(.037, .205, -.006), [.29, .21, .17], FRONT);
    m.quad([0, .123, -.103], [side * .009, .125, -.103], [side * .025, .121, -.098], [0, .119, -.104], [.66, .37, .34], FRONT);
    m.tri([0, .119, -.105], [side * .024, .121, -.099], [0, .1178, -.105], [.32, .17, .12], FRONT);
    m.tri([0, .119, -.104], [side * .025, .121, -.098], [0, .114, -.103], [.87, .52, .49], FRONT);
  }
  return m.build();
}

function cutGeometry(cut) {
  const m = new Mesher();
  const long = cut === 3, curls = cut === 2;
  const rows = curls ? 6 : 8;
  const segments = curls ? 32 : 24;
  // Build each cut over the scalp, raising the fringe above the brows.
  // The bob falls behind the jaw, outside both ears and above the collar.
  // Return the hairline into the scalp rather than closing a flat disk
  // across the face. The folded edge is also visible in profile.
  const rings = Array.from({ length: rows + 1 }, (_, i) => [Math.max(0, i - 1) / (rows - 1), 1, 1]);
  contour(m, rings, segments, i => i === 1 ? FOLD : W, ([, t], a, i) => {
    const f = Math.cos(a), side = Math.sin(a);
    const part = Math.abs(Math.sin(a - .38));
    const fringe = long ? .061 + .187 * THREE.MathUtils.smoothstep(f, .245, .63) + .005 * Math.sin(7 * a)
      : .126 + .055 * (1 + f) + .008 * Math.cos(4 * a);
    const crown = long ? .327 : curls ? .339 : .316;
    const y = fringe + (crown - fringe) * Math.sin(t * Math.PI * .5);
    const radius = Math.sqrt(Math.max(.004, 1 - (Math.max(0, y - .204) / (crown - .204)) ** 2));
    const curl = curls ? .009 * Math.sin(11 * a + 2.6 * Math.max(0, i - 1)) * (1 - t) : 0;
    const wave = long ? .005 * Math.cos(7 * a + t * 3.7) + .012 * (1 - t) : 0;
    const width = curls ? .111 : long ? .102 : .097;
    const r = radius * (width + curl + wave) * (i === 0 ? .63 : 1);
    const lift = i === 0 ? Math.max(.009, (.208 - y) * .69) : 0;
    return [r * side, y + curl + lift - (long && f > 0 ? .009 * (1 - t) * Math.exp(-70 * part * part) : 0),
      .004 - (r + radius * .017) * f + (long && y < .15 ? .018 * (1 - t) : 0)];
  }, false);
  dye(m, (x, y, z) => {
    const a = Math.atan2(x, .004 - z);
    const sheen = .94 + (curls ? .28 : .17) * Math.sin(a * (curls ? 11 : 9) + y * (curls ? 92 : 7));
    return [sheen * (y < .174 ? .69 : y < .236 ? .84 : 1.05)];
  });
  return m.build();
}

function hairGeometry() {
  const m = new Mesher();
  // Tapered nape, short temples, and an off-centre part with a swept fringe.
  contour(m, [[.126, .072, .087, .011], [.182, .094, .11, .006], [.221, .097, .113, .005],
    [.263, .091, .105, .003], [.301, .063, .072, .001], [.32, .015, .018]], 20, i => i < 2 ? FOLD : W,
    ([x, y, z], a, i) => {
      const f = Math.max(0, Math.cos(a));
      const part = Math.sin(a - .42);
      const rise = .042 * (1 + Math.cos(a)) + .032 * f + .008 * Math.sin(4 * a);
      const r = i < 2 ? 1 - f * .29 : 1;
      return [x - .014 * (i / 5) ** 2, y + rise * [1, .66, .34, .16, .06, 0][i] - .012 * (i === 5 ? 0 : f) * Math.exp(-75 * part * part),
        .006 + (z - .006) * r];
    });
  for (const side of [-1, 1]) {
    m.loft([[.164, .005, .008, -.022, side * .083], [.213, .013, .025, -.014, side * .081]], 6, FOLD, null, false);
  }
  for (let i = 0; i < 3; i++) {
    const lock = new THREE.SphereGeometry(1, 8, 4).scale(.061 - i * .006, .019, .029)
      .rotateZ(.19 + i * .08).translate(-.023, .262 + .012 * i, -.081 + .01 * i);
    m.geometry(lock, i === 1 ? HIGHLIGHT : W);
  }
  dye(m, (x, y, z) => [.88 + .13 * Math.sin(Math.atan2(x, z) * 9 + 19 * y) + (y > .24 ? .15 : 0)]);
  return m.build();
}

function torsoGeometry() {
  const m = new Mesher();
  contour(m, [[-.041, .198, .127], [-.024, .201, .127], [.012, .197, .121], [.042, .197, .124, -.002],
    [.12, .182, .112], [.235, .179, .117], [.341, .192, .131, -.002], [.418, .209, .135, -.005],
    [.492, .212, .112], [.535, .193, .096, .003], [.558, .15, .078, .004], [.584, .079, .061, .006]],
    16, i => i === 1 || i === 3 ? STITCH : W,
    ([x, y, z], a, i) => {
      // Square off the low hem to clear each trouser leg at the hip.
      const hem = Math.max(0, 1 - i * .24);
      const tuck = i > 1 && i < 7 ? Math.sin(4 * a + i * 1.7) * .006 : 0;
      return [x + tuck * Math.sin(a), y + (i < 6 ? .011 * Math.sin(a * 3 + .6 * i) : 0),
        z * (1 + .65 * hem * Math.sin(a) ** 2) - tuck * Math.cos(a)];
    });
  dye(m, (x, y, z) => {
    const underArm = Math.abs(x) > .153 && y > .22 && y < .52;
    const folds = y < .29 ? .11 * Math.sin(y * 53 + x * 24) + .06 * Math.cos(x * 43 - z * 21) : 0;
    return [(underArm ? .69 : .99) + folds];
  });
  // Back yoke seam and narrow topstitch follow the slope of the shoulders.
  for (const side of [-1, 1]) {
    for (const [off, shade] of [[0, STITCH], [.005, HIGHLIGHT]]) {
      m.quad([0, .478 + off, .119], [side * .079, .468 + off, .113],
        [side * .079, .463 + off, .115], [0, .473 + off, .121], shade, BACK);
      m.quad([side * .079, .468 + off, .113], [side * .158, .454 + off, .084],
        [side * .158, .449 + off, .085], [side * .079, .463 + off, .115], shade, BACK);
    }
  }
  // Sewn polo collar, placket and left breast pocket.
  m.loft([[.56, .115, .086, .006], [.6, .087, .073, .005], [.616, .078, .068, .006]], 12, STITCH, null, false);
  for (const side of [-1, 1]) {
    m.quad([side * .008, .552, -.09], [side * .076, .609, -.051], [side * .109, .522, -.096],
      [side * .077, .487, -.116], HIGHLIGHT, FRONT);
  }
  m.quad([-.014, .551, -.091], [.014, .551, -.091], [.014, .491, -.118], [-.014, .491, -.118], STITCH, FRONT);
  m.quad([-.014, .491, -.118], [.014, .491, -.118], [.014, .42, -.144], [-.014, .42, -.144], STITCH, FRONT);
  for (const [y, z] of [[.527, -.104], [.483, -.124], [.44, -.14]]) {
    m.quad([-.005, y, z], [0, y + .005, z], [.005, y, z], [0, y - .005, z], [2, 2, 2], FRONT);
  }
  for (const [x0, x1] of [[.043, .08], [.08, .134]]) {
    const pocket = (x, y) => [x, y, -.145 * Math.sqrt(1 - (x / .211) ** 2) + (.42 - y) * .117];
    m.quad(pocket(x0, .428), pocket(x1, .428), pocket(x1, .337), pocket(x0, .337), STITCH, FRONT);
    const edge = (x, y) => { const v = pocket(x, y); v[2] -= .0017; return v; };
    m.quad(edge(x0, .418), edge(x1, .418), edge(x1, .414), edge(x0, .414), HIGHLIGHT, FRONT);
    m.tri(pocket(x1, .337), pocket(x0, .337), pocket(.08, .313), STITCH, FRONT);
    m.quad(pocket(x0, .432), pocket(x1, .432), pocket(x1, .428), pocket(x0, .428), FOLD, FRONT);
  }
  return m.build();
}

function upperArmGeometry() {
  const m = new Mesher();
  contour(m, [[-UPPER_ARM + .023, .055, .057], [-.252, .057, .058], [-.216, .055, .055],
    [-.18, .062, .064], [-.086, .066, .071], [-.012, .068, .076], [.022, .059, .061], [.038, .036, .04], [.045, .002, .002]],
    10, i => i === 1 ? STITCH : W);
  m.loft([[-.254, .0585, .0595], [-.249, .0585, .0595]], 10, HIGHLIGHT, null, false);
  return m.build();
}

function forearmGeometry() {
  const m = new Mesher();
  contour(m, [[-.239, .028, .035], [-.202, .029, .037], [-.083, .043, .051, -.008],
    [-.035, .046, .054, -.006], [.011, .042, .046], [.045, .025, .033]], 9, W);
  contour(m, [[-.339, .008, .015, -.005], [-.329, .022, .032, -.005], [-.292, .029, .042],
    [-.265, .028, .044, -.004], [-.232, .024, .032]], 8, [.96, .94, .92]);
  ellipsoid(m, 0, -.278, -.045, .014, .03, .013, W, 6, 4);
  return m.build();
}

// The open and relaxed hands share the original palm at the end of each
// forearm. All four fingers have a different length, knuckle and nail bed.
function fingers(side, open = false) {
  const m = new Mesher();
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * .0185 - .004;
    const length = [.073, .08, .075, .061][i];
    const curl = open ? .003 : .023 + .006 * i;
    const joint = (u, r) => [-.306 - u * length, r, r * .94,
      z * (1 + u * (open ? .67 : .17)), side * (.007 - curl * u * u)];
    contour(m, [joint(1, .0035), joint(.96, .007), joint(.71, .0082), joint(.54, .0094),
      joint(.45, .0088), joint(.18, .01), joint(0, .011)], 7, j => j === 4 ? [.83,.78,.73] : W);
    const [, , , nz, nx] = joint(.86, 0);
    ellipsoid(m, nx + side * .0063, -.306 - .86 * length, nz, .0019, .0068, .0053, [1.05,.94,.91], 6, 3);
  }
  m.beam([0,-.282,-.045],[-side*.012,-.31,-.057],.012,.009,[.97,.93,.91],7);
  ellipsoid(m, -side*.012, -.31, -.057, .0094, .011, .01, W, 7, 4);
  return m.build();
}

// Curled fingers close over a handle. The outside hand uses the same
// wrist pivot as an open palm, so switching poses preserves the grip.
function grip(side) {
  const m = new Mesher();
  for (let i=0; i<4; i++) {
    const z = (i-1.5)*.018 - .005;
    const a = [side*.013, -.303, z];
    const b = [side*.002, -.337+(i===3?.008:0), z];
    const c = [-side*.023, -.337+(i===3?.008:0), z+.002];
    const d = [-side*.037, -.321, z+.004];
    m.beam(a,b,.011,.01,W,7);
    m.beam(b,c,.01,.009,[.97,.92,.91],7);
    m.beam(c,d,.009,.007,[.92,.86,.84],7);
    ellipsoid(m,...b,.0105,.0105,.01,W,6,4);
  }
  return m.build();
}

function shoppingBag() {
  const m = new Mesher();
  // Creased kraft sides taper in at the top. Leave a dark opening below
  // the rolled rim rather than filling the bag to its top edge.
  const ring = (y,w,d,fold) => [[-w,y,-d],[0,y,-d+fold],[w,y,-d],[w,y,d],[0,y,d-fold],[-w,y,d]];
  const rows = [ring(-.455,.088,.145,0),ring(-.412,.089,.145,.009),ring(-.17,.078,.145,.023),ring(-.148,.08,.145,.025)];
  for (let j=1;j<rows.length;j++) for (let i=0;i<6;i++) {
    const k=(i+1)%6;
    const shade = j===3 ? STITCH : i%3===1 ? [.68,.66,.63] : W;
    m.quad(rows[j-1][i],rows[j][i],rows[j][k],rows[j-1][k],shade,[rows[j][i][0],0,rows[j][i][2]]);
  }
  m.box(.16,.004,.247,0,-.165,0,[.16,.13,.11]);
  m.box(.174,.006,.286,0,-.452,0,STITCH);
  m.box(.07,.064,.011,.036,-.15,.056,[1.29,1.24,1.2],-.22,.17,-.18);
  for (const side of [-1,1]) {
    m.beam([0,0,side*.04],[side*.057,-.153,side*.086],.008,.009,FOLD,5);
    m.beam([0,0,side*.04],[-side*.057,-.153,side*.086],.008,.009,FOLD,5);
    m.box(.003,.018,.288,side*.089,-.388,0,STITCH);
    const label = new THREE.SphereGeometry(1, 16, 6).scale(.005,.05,.05).translate(side*.085,-.277,0);
    m.geometry(label, [.67,.66,.61]);
    for (let i=0; i<3; i++) m.box(.002,.006,i===1?.064:.044,side*.09,-.274+i*.012,0,FOLD);
  }
  m.beam([0,0,-.04],[0,0,.04],.009,.009,FOLD,5);
  return m.build();
}

function thighGeometry() {
  const m = new Mesher();
  contour(m, [[-THIGH-.005, .059, .066], [-.38, .066, .068], [-.35, .067, .075], [-.337, .064, .072],
    [-.22, .078, .091], [-.116, .089, .107, .006], [-.052, .089, .104, .004], [.002, .085, .094], [.039, .066, .082]],
    10, i => i === 3 ? STITCH : W);
  for (const side of [-1, 1]) {
    const edge = side * .046;
    m.quad([0, -.063, .114], [edge, -.063, .098], [edge, -.14, .094], [0, -.14, .113], STITCH, BACK);
    m.tri([edge, -.14, .094], [0, -.14, .113], [0, -.163, .109], STITCH, BACK);
    m.quad([0, -.063, .115], [edge, -.063, .099], [edge, -.077, .101], [0, -.077, .117], FOLD, BACK);
  }
  dye(m, (x, y, z) => {
    const worn = z < -.058 ? .15 * Math.sin(y * 32 + x * 19) : 0;
    return [(.88 + worn) * (Math.abs(x) > .08 ? .82 : 1)];
  });
  return m.build();
}

function shinGeometry() {
  const m = new Mesher();
  m.geometry(new THREE.SphereGeometry(.061, 8, 5), W);
  contour(m, [[-SHIN+.005, .054, .059], [-.404, .055, .058], [-.376, .05, .053], [-.36, .056, .06],
    [-.31, .05, .055], [-.13, .061, .071, .011], [-.064, .06, .064, .005], [-.044, .063, .07], [.01, .061, .065]],
    9, i => i === 1 || i === 3 ? STITCH : W);
  return m.build();
}

function shoeGeometry() {
  const m = new Mesher();
  const rubber = [.63, .6, .56];
  const leather = [.063, .067, .075];
  m.loft([[-ANKLE_Y, .054, .134, -.065], [-.069, .058, .138, -.065]], 10, SHOE);
  m.loft([[-.069, .058, .138, -.065], [-.05, .058, .138, -.065]], 10, rubber, null, false);
  contour(m, [[-.052, .057, .134, -.065], [-.026, .057, .13, -.063], [-.013, .054, .115, -.051],
    [.001, .05, .089, -.026], [.036, .043, .053, .003]], 10, i => i === 1 ? SHOE : leather);
  for (const side of [-1, 1]) {
    const p = (y, z) => [side * .054, y, z];
    m.quad(p(-.036, -.093), p(-.029, -.099), p(-.006, -.043), p(-.017, -.031), SOLE, [side, 0, 0]);
  }
  for (let i = 0; i < 4; i++) {
    const z = -.135 + i * .019, y = .016 + (z + .092)*.46;
    m.quad([-.031, y, z], [.031, y, z], [.031, y + .004, z + .007], [-.031, y + .004, z + .007], rubber, [0, 1, -1]);
  }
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
    const carrying = typeof s.anim === 'string' && s.anim.startsWith('carry-');
    const anim = carrying ? s.anim.slice(6) : s.anim ?? 'idle';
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
    pose(p, anim, t, look);
    p.roll = p.headRoll = 0;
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
    const natural = this.camera && !s.weapon && !s.guard && (anim === 'idle' || anim === 'walk' || anim === 'run');
    const rest = articulated && natural && !walking ? 1 - gait.weight : 0;
    const shift = this.still ? 0 : Math.sin(.81*t + .4*Math.sin(.52*t));
    const balance = articulated && natural ? .043 * shift * rest -
      .031 * gait.weight * Math.sin(TAU * (gait.phase - .064)) : 0;
    if (articulated) locomotionPose(p, anim, gait, heading, k, s.floorAt, balance, rest);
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
      if (articulated && gait.weight < .6) {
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
    this._p.set(x + transfer * k * Math.sin(heading), y + lift, z - transfer * k * Math.cos(heading));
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
        const wave = side && s.greeting > .45;
        const hand = side ? (prop ? P.gripR : wave ? P.wave : P.fingersR) : (carrying ? P.gripL : P.fingersL);
        hand.setMatrixAt(hand.count, this._lower);
        hand.setColorAt(hand.count++, skin);
      }
      if (side && prop && distance < 58) this.items.add(prop, this._lower, heading, k, seed, t);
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
      this.portraits.add(this._upper, skin, pal.hair[hair], haircut(hair), seed || s.face || 0, this.still ? 0 : t);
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
