// Police uniform details for officers on foot: a duty belt with holster, magazine pouch, radio and
// cuff case, a badge and name plate, epaulettes, a shoulder microphone and sleeve patches; and by
// department, a patrol cap, a highway patrol campaign hat, or a tactical helmet and plate carrier.
// Each piece is one shared instanced batch fitted to People's torso, upper-arm and head joints
// (metres, facing -Z). Belt and chest colours are baked into the vertices (instance colour white);
// hats, helmets and vests take their department colour as the instance colour. Generic department
// looks only: no real agency marks.
import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';

/** Shirt and trouser colours for the instanced body parts (city police). */
export const UNIFORM_SHIRT = 0x1d2738;
export const UNIFORM_TROUSERS = 0x1a1f2a;
export const UNIFORM_CAP = 0x161d2b;

/**
 * Uniforms by department (wanted.js unit groups): city police navy; the county sheriff tan shirt
 * and brown trousers; highway patrol grey-blue shirt, dark blue trousers and a campaign hat; the
 * tactical team olive drab with a plate carrier and a helmet. Hex colours; `head` picks the
 * headgear.
 */
export const DEPARTMENTS = Object.freeze({
  patrol: Object.freeze({ shirt: UNIFORM_SHIRT, trousers: UNIFORM_TROUSERS, cap: UNIFORM_CAP, head: 'cap' }),
  sheriff: Object.freeze({ shirt: 0xb09a72, trousers: 0x4b3a28, cap: 0x40311f, head: 'cap' }),
  trooper: Object.freeze({ shirt: 0x8a96a3, trousers: 0x263246, cap: 0x4a5260, head: 'hat' }),
  tactical: Object.freeze({ shirt: 0x4d5336, trousers: 0x464b31, cap: 0x3c4130, head: 'helmet', vest: 0x535a3b }),
});

const COLOURS = new Map();
/**
 * A shared THREE.Color for a department's `part` ('shirt', 'trousers', 'cap', 'vest'); null for an
 * unknown department or part (people.js then keeps the city police colours). Never mutate it.
 */
export function uniformColour(dept, part) {
  const d = DEPARTMENTS[dept];
  if (!d || !Number.isFinite(d[part])) return null;
  const key = `${dept}:${part}`;
  let c = COLOURS.get(key);
  if (!c) COLOURS.set(key, (c = new THREE.Color(d[part])));
  return c;
}

const LEATHER = [0.035, 0.036, 0.04];
const NYLON = [0.06, 0.062, 0.068];
const STEEL = [0.42, 0.43, 0.46];
const GOLD = [1.55, 1.18, 0.42];
const GOLD_DARK = [0.78, 0.55, 0.2];
const SILVER = [1.05, 1.06, 1.1];
const NAVY = [0.1, 0.135, 0.2];
const PATCH = [0.62, 0.68, 0.8];
const FRONT = [0, 0, -1];

function dutyBelt() {
  const m = new Mesher();
  // The belt sits over the shirt hem, slightly proud of the torso at every angle.
  m.loft([[-0.016, 0.214, 0.146], [0.038, 0.216, 0.148]], 28, LEATHER, null, false);
  m.loft([[-0.008, 0.2165, 0.1485], [-0.004, 0.2165, 0.1485]], 28, [0.12, 0.12, 0.13], null, false);
  m.loft([[0.03, 0.2175, 0.1495], [0.034, 0.2175, 0.1495]], 28, [0.12, 0.12, 0.13], null, false);
  // Buckle.
  m.box(0.05, 0.04, 0.008, 0, 0.011, -0.149, STEEL);
  m.box(0.036, 0.026, 0.009, 0, 0.011, -0.15, LEATHER);
  // Holster on the right hip with the pistol grip showing.
  m.box(0.042, 0.15, 0.07, 0.222, -0.05, 0.03, NYLON, 0, 0, 0.05);
  m.box(0.046, 0.04, 0.074, 0.223, 0.022, 0.03, LEATHER, 0, 0, 0.05);
  m.box(0.026, 0.06, 0.03, 0.222, 0.062, 0.046, [0.02, 0.02, 0.022], -0.35, 0, 0.05);
  // Double magazine pouch at the left front, flashlight ring and baton at the left hip.
  for (const x of [-0.105, -0.142]) {
    m.box(0.032, 0.062, 0.03, x, 0.004, -0.15 + Math.abs(x) * 0.12, NYLON, 0, Math.sign(x) * 0.35, 0);
    m.box(0.034, 0.012, 0.032, x, 0.037, -0.15 + Math.abs(x) * 0.12, LEATHER, 0, Math.sign(x) * 0.35, 0);
  }
  m.beam([-0.205, -0.03, -0.04], [-0.215, -0.2, -0.02], 0.016, 0.016, [0.05, 0.05, 0.055], 10);
  m.beam([-0.205, 0.04, -0.04], [-0.205, -0.03, -0.04], 0.02, 0.02, LEATHER, 10);
  // Radio on the left hip, behind, with its antenna.
  m.box(0.04, 0.1, 0.058, -0.21, 0.035, 0.075, [0.03, 0.032, 0.035], 0, 0.5, 0);
  m.beam([-0.215, 0.085, 0.085], [-0.215, 0.165, 0.09], 0.005, 0.004, [0.02, 0.02, 0.02], 6);
  // Cuff case and a glove pouch at the back.
  m.box(0.06, 0.05, 0.035, 0.09, 0.012, 0.158, NYLON);
  m.box(0.05, 0.045, 0.03, -0.07, 0.012, 0.158, NYLON);
  for (const x of [-0.16, 0.16]) m.box(0.022, 0.05, 0.012, x, 0.012, x > 0 ? 0.12 : -0.122, LEATHER, 0, Math.sign(x) * 0.9, 0); // keepers
  return m.build();
}

/** A rounded star-in-shield badge facing -Z, centred at the origin. */
function badgeShape(m, w, h, colour, rim) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI * (i / 16);
    // Shield: flat-ish top with ears, pointed bottom.
    const x = -Math.cos(a) * w;
    const top = h * (0.5 + 0.08 * Math.sin(a * 6));
    pts.push([x, top]);
  }
  const bottom = [[w * 0.92, 0.05 * h], [w * 0.55, -0.32 * h], [0, -0.5 * h], [-w * 0.55, -0.32 * h], [-w * 0.92, 0.05 * h]];
  const outline = [...pts, ...bottom];
  const centre = [0, 0.05 * h, 0];
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    m.tri(centre, [a[0], a[1], -0.002], [b[0], b[1], -0.002], rim, FRONT);
    m.tri([0, 0.05 * h, -0.0035], [a[0] * 0.72, a[1] * 0.72 + 0.014 * h, -0.0035], [b[0] * 0.72, b[1] * 0.72 + 0.014 * h, -0.0035], colour, FRONT);
  }
  // Raised star in the centre.
  for (let i = 0; i < 5; i++) {
    const a0 = (i / 5) * Math.PI * 2, a1 = ((i + 0.5) / 5) * Math.PI * 2, a2 = ((i + 1) / 5) * Math.PI * 2;
    const r = w * 0.42, q = w * 0.18;
    const p = (a, rr) => [Math.sin(a) * rr, 0.05 * h + Math.cos(a) * rr, -0.0048];
    m.tri([0, 0.05 * h, -0.0048], p(a0, r), p(a1, q), rim, FRONT);
    m.tri([0, 0.05 * h, -0.0048], p(a1, q), p(a2, r), rim, FRONT);
  }
}

function chest() {
  const m = new Mesher();
  // Badge over the left breast, name plate over the right, both following the chest curve.
  const badge = new Mesher();
  badgeShape(badge, 0.026, 0.06, GOLD, GOLD_DARK);
  const place = (sub, x, y, z, yaw) => m.geometry(sub.build(), null, new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z));
  place(badge, -0.088, 0.405, -0.128, 0.3);
  const plate = new Mesher();
  plate.box(0.064, 0.014, 0.004, 0, 0, 0, SILVER);
  plate.box(0.05, 0.004, 0.0012, 0, 0, -0.0026, [0.12, 0.12, 0.14]);
  place(plate, 0.09, 0.447, -0.128, -0.3);
  // Epaulettes along each shoulder with a button at the collar end.
  for (const side of [-1, 1]) {
    m.beam([side * 0.07, 0.565, 0.004], [side * 0.192, 0.512, 0.004], 0.014, 0.016, NAVY, 6);
    m.beam([side * 0.08, 0.578, 0.004], [side * 0.08, 0.582, 0.004], 0.006, 0.006, STEEL, 6);
  }
  // Shoulder microphone on the left, clipped to the epaulette, with its coiled lead.
  m.box(0.036, 0.054, 0.024, -0.135, 0.49, -0.085, [0.025, 0.026, 0.03], -0.2, 0.25, 0);
  m.box(0.026, 0.03, 0.002, -0.135, 0.495, -0.099, [0.07, 0.07, 0.075], -0.2, 0.25, 0);
  m.beam([-0.15, 0.462, -0.09], [-0.17, 0.4, -0.105], 0.004, 0.004, [0.02, 0.02, 0.02], 5);
  m.beam([-0.17, 0.4, -0.105], [-0.178, 0.34, -0.11], 0.004, 0.004, [0.02, 0.02, 0.02], 5);
  // Pen in the right pocket and a reflective pin.
  m.beam([0.07, 0.425, -0.131], [0.07, 0.38, -0.132], 0.0035, 0.0035, [0.05, 0.05, 0.06], 6);
  m.box(0.008, 0.008, 0.002, 0.07, 0.43, -0.134, STEEL);
  return m.build();
}

function sleevePatch(side) {
  const m = new Mesher();
  // An arched shoulder patch on the outside of the sleeve (upper-arm joint, arm hanging along -Y).
  const r = 0.0712;
  const at = (u, y) => {
    const a = side * (Math.PI / 2) + u * 0.62;
    return [Math.sin(a) * r, y, -Math.cos(a) * r * 1.06];
  };
  const rows = 4, cols = 6;
  for (let i = 0; i < cols; i++) {
    const u0 = i / cols - 0.5, u1 = (i + 1) / cols - 0.5;
    for (let j = 0; j < rows; j++) {
      const y0 = -0.06 - j * 0.022, y1 = y0 - 0.022;
      const arch = (u) => 0.012 * (1 - 4 * u * u);
      const shade = j === 0 || i === 0 || i === cols - 1 || j === rows - 1 ? GOLD_DARK : j === 1 ? PATCH : [0.2, 0.3, 0.55];
      m.quad(at(u0, y0 + (j === 0 ? arch(u0) : 0)), at(u1, y0 + (j === 0 ? arch(u1) : 0)), at(u1, y1), at(u0, y1), shade, [side, 0, 0]);
    }
  }
  return m.build();
}

/** A ballistic helmet on the head joint: shell, rim, side rails and a front mount (instance-coloured). */
function helmet() {
  const m = new Mesher();
  const shell = [0.92, 0.92, 0.92], rail = [0.42, 0.42, 0.4], dark = [0.12, 0.12, 0.12];
  m.loft([
    [0.178, 0.124, 0.146, 0.012],
    [0.215, 0.127, 0.149, 0.01],
    [0.262, 0.123, 0.144, 0.008],
    [0.302, 0.106, 0.126, 0.006],
    [0.332, 0.078, 0.092, 0.005],
    [0.35, 0.042, 0.05, 0.004],
    [0.357, 0.008, 0.01, 0.004],
  ], 26, shell);
  // Rim trim and the rails along each side.
  m.loft([[0.176, 0.126, 0.148, 0.012], [0.183, 0.127, 0.149, 0.012]], 26, dark, null, false);
  for (const side of [-1, 1]) m.box(0.012, 0.022, 0.12, side * 0.124, 0.232, 0.018, rail, 0, 0, side * 0.12);
  // Night-vision mount on the brow and a strobe at the back.
  m.box(0.05, 0.034, 0.014, 0, 0.27, -0.142, rail, -0.35, 0, 0);
  m.box(0.026, 0.018, 0.02, 0, 0.292, 0.134, dark, 0.5, 0, 0);
  return m.build();
}

/** A highway patrol campaign hat: a broad flat brim and a pinched crown with a band (instance-coloured). */
function campaignHat() {
  const m = new Mesher();
  const felt = [0.95, 0.95, 0.95], band = [0.35, 0.3, 0.22];
  const oval = (y) => new THREE.Matrix4().makeScale(1, 1, 1.12).setPosition(0, y, 0.006);
  m.geometry(new THREE.CylinderGeometry(0.205, 0.205, 0.012, 30), felt, oval(0.236));
  m.geometry(new THREE.CylinderGeometry(0.084, 0.112, 0.105, 24), felt, oval(0.294));
  m.geometry(new THREE.CylinderGeometry(0.114, 0.114, 0.024, 24), band, oval(0.252));
  // The four dents of the pinched crown.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    m.box(0.03, 0.05, 0.012, Math.sin(a) * 0.075, 0.33, 0.006 - Math.cos(a) * 0.084, [0.7, 0.7, 0.7], 0.5 * Math.cos(a), a, 0);
  }
  return m.build();
}

/** A plate carrier on the torso joint: front and back plates, cummerbund, straps and pouches (instance-coloured). */
function plateCarrier() {
  const m = new Mesher();
  const cloth = [0.95, 0.95, 0.95], pouch = [0.78, 0.78, 0.76], strap = [0.6, 0.6, 0.58], buckle = [0.12, 0.12, 0.12];
  m.box(0.36, 0.33, 0.045, 0, 0.32, -0.15, cloth, 0.04, 0, 0);
  m.box(0.36, 0.33, 0.045, 0, 0.32, 0.155, cloth, -0.03, 0, 0);
  m.loft([[0.155, 0.232, 0.165], [0.285, 0.232, 0.165]], 24, strap, null, false);
  for (const side of [-1, 1]) {
    m.beam([side * 0.1, 0.485, -0.155], [side * 0.11, 0.56, -0.04], 0.026, 0.026, strap, 6);
    m.beam([side * 0.11, 0.56, -0.04], [side * 0.1, 0.485, 0.16], 0.026, 0.026, strap, 6);
  }
  // Magazine pouches across the front, a radio pouch at the left, an admin panel at the chest.
  for (let k = -1; k <= 1; k++) {
    m.box(0.074, 0.1, 0.042, k * 0.092, 0.215, -0.192, pouch);
    m.box(0.076, 0.018, 0.045, k * 0.092, 0.262, -0.193, buckle);
  }
  m.box(0.05, 0.11, 0.05, -0.215, 0.27, -0.06, pouch, 0, 0.4, 0);
  m.box(0.16, 0.07, 0.014, 0, 0.42, -0.18, pouch, 0.04, 0, 0);
  m.box(0.12, 0.034, 0.004, 0, 0.42, -0.188, [0.55, 0.55, 0.55], 0.04, 0, 0);
  return m.build();
}

export class PoliceUniform {
  constructor(make, parts) {
    this.belt = parts['uniform-belt'] = make('uniform-belt', dutyBelt(), 1);
    this.chest = parts['uniform-chest'] = make('uniform-chest', chest(), 1);
    this.patches = [-1, 1].map((side) => (parts[`uniform-patch-${side < 0 ? 'left' : 'right'}`] =
      make(`uniform-patch-${side < 0 ? 'left' : 'right'}`, sleevePatch(side), 1)));
    this.vest = parts['uniform-vest'] = make('uniform-vest', plateCarrier(), 1);
    this.helmet = parts['uniform-helmet'] = make('uniform-helmet', helmet(), 1);
    this.hat = parts['uniform-hat'] = make('uniform-hat', campaignHat(), 1);
    this.white = new THREE.Color(1, 1, 1);
  }

  begin() {
    this.belt.count = this.chest.count = this.patches[0].count = this.patches[1].count = 0;
    this.vest.count = this.helmet.count = this.hat.count = 0;
  }

  /** The fitted (breadth/depth scaled) torso matrix of an officer; `dept` a DEPARTMENTS key. */
  torso(matrix, dept = 'patrol') {
    for (const mesh of [this.belt, this.chest]) {
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.setColorAt(mesh.count++, this.white);
    }
    const vest = uniformColour(dept, 'vest');
    if (vest) {
      this.vest.setMatrixAt(this.vest.count, matrix);
      this.vest.setColorAt(this.vest.count++, vest);
    }
  }

  /** An upper-arm matrix; side 0 left, 1 right. */
  arm(side, matrix) {
    const mesh = this.patches[side];
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count++, this.white);
  }

  /**
   * Headgear on the head joint for departments that do not wear the plain patrol cap. Returns true
   * when it drew a helmet or hat (people.js then skips the cap).
   */
  head(matrix, dept = 'patrol') {
    const kind = DEPARTMENTS[dept]?.head;
    const mesh = kind === 'helmet' ? this.helmet : kind === 'hat' ? this.hat : null;
    if (!mesh) return false;
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count++, uniformColour(dept, 'cap') ?? this.white);
    return true;
  }
}
