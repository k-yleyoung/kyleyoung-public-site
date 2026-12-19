// Shared neutral anatomy. Local joints look down -Z and use metre units.
import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';
import { ANKLE_Y, SHIN, THIGH } from './person-gait.js';

export const UPPER_ARM = 0.3;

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

export function headGeometry() {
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

export function cutGeometry(cut) {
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

export function hairGeometry() {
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

/** Torso cross sections from the hip joint (height, half width, half depth, front offset), metres.
 * Pelvis and seat, a waist drawn in above the belt, ribs, chest, the armpit line, then the
 * shoulders sloping up the trapezius to the base of the neck. */
const step = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
/**
 * How person-material.js reshapes a point on the torso for a body (npc-wardrobe.js physique: belly,
 * bust, hips, muscle), in the torso frame before the instance's breadth and depth scale: the same
 * fields as the shader, so marks on the torso (gore-wounds.js) can sit on the reshaped surface.
 * @returns {number[]} out = [dx, dy, dz] metres
 */
export function torsoShift(body, x, y, z, out = [0, 0, 0]) {
  const b = body?.belly ?? 0, bu = body?.bust ?? 0, hips = body?.hips ?? 0, muscle = body?.muscle ?? 0;
  const front = step(-.03, .08, -z), ax = Math.abs(x), side = x < 0 ? -1 : 1;
  const fat = Math.max(b, 0), bs = .12 + .04 * fat, by = (y - .15 + .03 * fat) / bs;
  const belly = b * Math.exp(-by * by), centre = (.35 + .65 * Math.exp(-x * x / .014)) * front;
  let dx = side * belly * .011 * step(.06, .16, ax), dy = 0, dz = -belly * .036 * centre;
  const sy = (y - .37) / .055, sx = (ax - .082) / .055, bust = bu * front * Math.exp(-sy * sy - sx * sx);
  dz -= bust * .034; dy -= bust * .006;
  const hipBand = step(.17, -.03, y), wy = (y - .215) / .075;
  dx += x * hips * (.1 * hipBand - .06 * Math.exp(-wy * wy));
  dz += hips * .014 * hipBand * step(0, .09, z);
  const cy = (y - .4) / .075, chest = muscle * Math.exp(-cy * cy);
  dz -= chest * .012 * front; dx += x * chest * .05;
  dy += muscle * .011 * step(.5, .575, y) * Math.exp(-x * x / .012);
  out[0] = dx; out[1] = dy; out[2] = dz;
  return out;
}

export const TORSO_SECTIONS = Object.freeze([[-.041, .192, .126], [-.024, .195, .127], [.012, .191, .121],
  [.042, .188, .122, -.002], [.12, .172, .11], [.235, .174, .116], [.341, .19, .131, -.003],
  [.418, .2, .135, -.006], [.492, .198, .112, .001], [.531, .17, .094, .005], [.556, .122, .076, .007],
  [.584, .074, .062, .007]].map(Object.freeze));

/** Front (side -1) or back (side 1) surface depth of the bare torso at (x, y). */
export function torsoSurface(x, y, side = -1) {
  const rows = TORSO_SECTIONS;
  let j = 1;
  while (j < rows.length - 1 && rows[j][0] < y) j++;
  const [y0, rx0, rz0, z0 = 0] = rows[j - 1], [y1, rx1, rz1, z1 = 0] = rows[j];
  const t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
  const rx = rx0 + (rx1 - rx0) * t, rz = rz0 + (rz1 - rz0) * t, z = z0 + (z1 - z0) * t;
  return z + side * rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
}

export function torsoGeometry() {
  const m = new Mesher();
  contour(m, TORSO_SECTIONS.map((row) => [...row]),
    16, i => i === 1 || i === 3 ? STITCH : W,
    ([x, y, z], a, i) => {
      // Square off the low hem to clear each trouser leg at the hip.
      const hem = Math.max(0, 1 - i * .24);
      const tuck = i > 1 && i < 7 ? Math.sin(4 * a + i * 1.7) * .006 : 0;
      // Shoulder blades behind, a pectoral plane in front of the armpits.
      const relief = i === 7 || i === 8 ? .007 * Math.cos(a) * Math.abs(Math.cos(a)) * Math.sin(a) ** 2 : 0;
      return [x + tuck * Math.sin(a), y + (i < 6 ? .011 * Math.sin(a * 3 + .6 * i) : 0),
        z * (1 + .65 * hem * Math.sin(a) ** 2) - tuck * Math.cos(a) - relief];
    });
  dye(m, (x, y, z) => {
    const underArm = Math.abs(x) > .148 && y > .22 && y < .5;
    const folds = y < .29 ? .11 * Math.sin(y * 53 + x * 24) + .06 * Math.cos(x * 43 - z * 21) : 0;
    return [(underArm ? .72 : .99) + folds];
  });
  const front = (x, y, lift = 0) => [x, y, torsoSurface(x, y) - lift];
  const back = (x, y, lift = 0) => [x, y, torsoSurface(x, y, 1) + lift];
  // Back yoke seam and narrow topstitch follow the slope of the shoulders.
  for (const side of [-1, 1]) {
    for (const [off, shade] of [[0, STITCH], [.005, HIGHLIGHT]]) {
      m.quad(back(0, .478 + off, .002), back(side * .079, .468 + off, .002),
        back(side * .079, .463 + off, .002), back(0, .473 + off, .002), shade, BACK);
      m.quad(back(side * .079, .468 + off, .002), back(side * .15, .454 + off, .002),
        back(side * .15, .449 + off, .002), back(side * .079, .463 + off, .002), shade, BACK);
    }
  }
  // Sewn neckband, then the polo collar, placket and breast pocket laid on the chest. The collar
  // run is recorded so person-material.js can fold it away for crew-neck tees and scrubs.
  // A ribbed band hugging the base of the neck, with the front dipping
  // toward the sternum. The top row turns in so it has a finished edge.
  contour(m, [[.561, .117, .083, .007], [.58, .09, .074, .006], [.588, .077, .068, .006],
    [.588, .061, .058, .007]], 12, i => i === 2 ? HIGHLIGHT : STITCH,
    ([x,y,z], a) => [x, y - .006 * Math.max(0, Math.cos(a)), z], false);
  const collarFrom = m.p.length / 3;
  for (const side of [-1, 1]) {
    m.quad(front(side * .008, .55, .005), [side * .055, .582, -.049], front(side * .082, .536, .005),
      front(side * .056, .5, .005), W, FRONT);
    m.quad(front(side * .056, .5, .005), front(side * .082, .536, .005), front(side * .082, .536, .001),
      front(side * .056, .5, .001), FOLD, [side, -1, -1]);
  }
  m.quad(front(-.014, .551, .003), front(.014, .551, .003), front(.014, .491, .004), front(-.014, .491, .004), STITCH, FRONT);
  m.quad(front(-.014, .491, .004), front(.014, .491, .004), front(.014, .42, .004), front(-.014, .42, .004), STITCH, FRONT);
  for (const y of [.527, .483, .44]) {
    m.quad(front(-.005, y, .006), front(0, y + .005, .006), front(.005, y, .006), front(0, y - .005, .006), [2, 2, 2], FRONT);
  }
  for (const [x0, x1] of [[.043, .08], [.08, .128]]) {
    const pocket = (x, y) => front(x, y, .003);
    m.quad(pocket(x0, .428), pocket(x1, .428), pocket(x1, .337), pocket(x0, .337), STITCH, FRONT);
    const edge = (x, y) => front(x, y, .0047);
    m.quad(edge(x0, .418), edge(x1, .418), edge(x1, .414), edge(x0, .414), HIGHLIGHT, FRONT);
    m.tri(pocket(x1, .337), pocket(x0, .337), pocket(.08, .313), STITCH, FRONT);
    m.quad(pocket(x0, .432), pocket(x1, .432), pocket(x1, .428), pocket(x0, .428), FOLD, FRONT);
  }
  const g = m.build();
  g.userData.shirtCollar = [collarFrom, m.p.length / 3];
  return g;
}

export function upperArmGeometry() {
  const m = new Mesher();
  // Deltoid cap over the shoulder joint, biceps in front, triceps behind, narrowing to the elbow.
  // The sleeve hem stitch sits above the biceps where a tee or polo ends.
  // The cap stays under the sloping shoulder line rather than standing proud of it. Sleeve
  // hems are drawn by person-material.js, so a bare upper arm carries no stitched ring.
  contour(m, [[-UPPER_ARM - .032, .019, .022, .009], [-.304, .038, .042, .006],
    [-.251, .044, .05], [-.19, .051, .057, -.004],
    [-.143, .053, .061, -.004], [-.137, .057, .064, -.004], [-.092, .058, .065, -.003],
    [-.035, .063, .069, -.002], [.004, .058, .063], [.027, .042, .047],
    [.038, .009, .013]], 9, W);
  return m.build();
}

export function forearmGeometry() {
  const m = new Mesher();
  contour(m, [[-.239, .028, .035], [-.202, .029, .037], [-.085, .043, .051, -.008],
    [-.045, .045, .052, -.006], [-.008, .042, .045], [.022, .036, .038, .003],
    [.041, .01, .014]], 9, W);
  contour(m, [[-.339, .008, .015, -.005], [-.329, .022, .032, -.005], [-.292, .029, .042],
    [-.265, .028, .044, -.004], [-.232, .024, .032]], 8, [.96, .94, .92]);
  ellipsoid(m, 0, -.278, -.045, .014, .03, .013, W, 5, 3);
  return m.build();
}

// The open and relaxed hands share the original palm at the end of each
// forearm. All four fingers have a different length, knuckle and nail bed.
export function fingers(side, open = false) {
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
export function grip(side) {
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

export function shoppingBag() {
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

export function thighGeometry() {
  const m = new Mesher();
  // The seat rounds out behind the top of each thigh.
  contour(m, [[-THIGH-.018, .057, .063], [-.38, .066, .068], [-.35, .067, .075], [-.337, .064, .072],
    [-.22, .078, .091], [-.116, .089, .107, .006], [-.052, .089, .106, .009], [.002, .085, .099, .014], [.039, .066, .086, .016]],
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

export function shinGeometry() {
  const m = new Mesher();
  // Round the knee into the same contour as the shin. A separate sphere
  // poked through the shorts and left an extra seam under the kneecap.
  contour(m, [[-SHIN+.005, .054, .059], [-.404, .055, .058], [-.376, .05, .053], [-.36, .056, .06],
    [-.31, .05, .055], [-.13, .061, .071, .011], [-.047, .058, .062, .004],
    [-.005, .063, .068, -.002], [.031, .054, .058], [.059, .026, .029]],
    8, i => i === 1 || i === 3 ? STITCH : W);
  return m.build();
}

export function shoeGeometry() {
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

/** A lit cigarette held between the first two fingers of the right hand (forearm frame). */
export function cigarette() {
  const m = new Mesher();
  const y = -.352, z = -.0225;
  m.beam([-.004, y, z], [.018, y, z], .0042, .0042, [.78, .52, .3], 8);
  m.beam([.018, y, z], [.07, y + .004, z], .0041, .0041, [1.25, 1.24, 1.2], 8);
  m.beam([.07, y + .004, z], [.074, y + .0043, z], .0041, .0036, [5.2, 1.5, .4], 8);
  m.beam([.074, y + .0043, z], [.0755, y + .0044, z], .0036, .002, [1.1, 1.05, 1], 6);
  return m.build();
}
