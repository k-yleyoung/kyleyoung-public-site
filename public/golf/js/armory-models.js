// Generic, unbranded weapons for CTA, modelled at real size in metres: a polymer service
// pistol, a pump-action shotgun and a carbine, then a medium-frame revolver, a 9 mm SMG, a short
// AR-pattern carbine, a .22 semi-auto sporter, a scoped .30-06 bolt-action hunting rifle, a
// .308 chassis sniper rifle, a side-by-side double-barrel, a baseball bat, a fixed-blade knife, a
// wrecking bar, a frag grenade and a tear-gas canister. Shared by the store displays, the pawn
// cards and every armed person. Model frame: +X toward the muzzle (or the business end), +Y up,
// +Z the right-hand side; the origin sits at the firing grip, where the shooting hand holds it.
import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';
import { gunDrives } from './combat-gun-motion.js';

const shade = hex => new THREE.Color(hex).toArray();
// Finishes: polymer, parkerized and blued steel, anodised aluminium, walnut, rubber, brass.
// Albedos sit a little above real black finishes so the shapes still read under plain lighting.
const POLY = shade(0x2c2d30), POLY_D = shade(0x1f2022), POLY_L = shade(0x3d3e42);
const STEEL = shade(0x3c4046), STEEL_D = shade(0x25282c), STEEL_L = shade(0x5d6268), BLUED = shade(0x2f353e);
const ALU = shade(0x34373b), ALU_L = shade(0x4b4f55);
const WALNUT = shade(0x7c4b2b), WALNUT_D = shade(0x58331c), RUBBER = shade(0x18181a), BORE = shade(0x050505);
const BRASS = shade(0xc29a48), MAG = shade(0x3b3c3f), SIGHT = shade(0xe6e2d2);
const BIRCH = shade(0x9c6a3c), ASH = shade(0xc9a46c), ASH_D = shade(0x8e6c44), TAPE = shade(0x26272b);
const EARTH = shade(0x6a604f), EARTH_D = shade(0x4a4337), GLASS = shade(0x10161c), OD = shade(0x4b5135), OD_D = shade(0x353a26);
const GREY = shade(0x7d8288), BAND = shade(0xc9b23a), RED = shade(0x9a2a22), RED_D = shade(0x6e1d18);

/**
 * Store accents and the hold: `offset` is how far forward of the shoulder the grip sits; `grip`
 * is how a person holds it: 'pistol' (one-handed, arms out), 'long' (shouldered, the default) or
 * 'hand' (carried in the right fist: melee weapons and grenades, see HAND_GRIP).
 */
export const ARMORY_STYLES = Object.freeze({
  pistol: { offset: 0.5, colour: 0x50c9c3, dark: 0x267879, grip: 'pistol' },
  shotgun: { offset: 0.31, colour: 0xe9a86e, dark: 0x9b4a37 },
  rifle: { offset: 0.29, colour: 0xb0c879, dark: 0x546b56 },
  revolver: { offset: 0.5, colour: 0xd9c38a, dark: 0x7d6a3c, grip: 'pistol' },
  smg: { offset: 0.25, colour: 0x8fb0d8, dark: 0x3e5878 },
  compact: { offset: 0.25, colour: 0xa6c27a, dark: 0x4f6538 },
  rimfire: { offset: 0.32, colour: 0xd9a36a, dark: 0x7a5232 },
  hunting: { offset: 0.34, colour: 0xc98d5c, dark: 0x6d4528 },
  sniper: { offset: 0.34, colour: 0xb7a98c, dark: 0x5a5140 },
  doublebarrel: { offset: 0.35, colour: 0xe0b27c, dark: 0x8a5634 },
  bat: { offset: 0, colour: 0xe2c48e, dark: 0x8e6c44, grip: 'hand' },
  knife: { offset: 0, colour: 0xc8ccd2, dark: 0x5d6268, grip: 'hand' },
  crowbar: { offset: 0, colour: 0xd0574c, dark: 0x6e1d18, grip: 'hand' },
  frag: { offset: 0, colour: 0x9aa36e, dark: 0x4b5135, grip: 'hand' },
  gas: { offset: 0, colour: 0xc9c9a0, dark: 0x6d7278, grip: 'hand' },
});

/** Muzzle and ejection port of each firearm, in the model frame (a scope's eye point too). */
export const ARMORY_POINTS = Object.freeze({
  pistol: Object.freeze({ muzzle: [0.156, 0.027, 0], port: [0.045, 0.04, 0.014] }),
  shotgun: Object.freeze({ muzzle: [0.598, 0.019, 0], port: [0.03, 0.014, 0.018] }),
  rifle: Object.freeze({ muzzle: [0.585, 0.018, 0], port: [0.035, 0.022, 0.016] }),
  revolver: Object.freeze({ muzzle: [0.161, 0.022, 0], port: [0.042, 0.022, 0] }),
  smg: Object.freeze({ muzzle: [0.312, 0.022, 0], port: [0.05, 0.03, 0.022] }),
  compact: Object.freeze({ muzzle: [0.43, 0.018, 0], port: [0.035, 0.022, 0.016] }),
  rimfire: Object.freeze({ muzzle: [0.62, 0.02, 0], port: [0.07, 0.03, 0.016] }),
  hunting: Object.freeze({ muzzle: [0.72, 0.022, 0], port: [0.07, 0.034, 0.017], eye: [-0.1, 0.07, 0] }),
  sniper: Object.freeze({ muzzle: [0.84, 0.022, 0], port: [0.07, 0.036, 0.018], eye: [-0.13, 0.077, 0] }),
  doublebarrel: Object.freeze({ muzzle: [0.74, 0.02, 0], port: [0.07, 0.02, 0] }),
});

/** An XY outline (with optional holes) extruded across Z from z0 to z1, flat-shaded. */
function slab(m, points, z0, z1, face, edge = face, holes = []) {
  const shape = points.map(([x, y]) => new THREE.Vector2(x, y));
  const holeShapes = holes.map(h => h.map(([x, y]) => new THREE.Vector2(x, y)));
  const all = [...points, ...holes.flat()];
  const at = (i, z) => [all[i][0], all[i][1], z];
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(shape, holeShapes)) {
    m.tri(at(a, z0), at(b, z0), at(c, z0), face, [0, 0, -1]);
    m.tri(at(a, z1), at(b, z1), at(c, z1), face, [0, 0, 1]);
  }
  const ring = (pts, inner) => {
    const order = (THREE.ShapeUtils.isClockWise(pts.map(([x, y]) => new THREE.Vector2(x, y))) ? -1 : 1) * (inner ? -1 : 1);
    for (let a = 0; a < pts.length; a++) {
      const b = (a + 1) % pts.length;
      const nx = (pts[b][1] - pts[a][1]) * order, ny = (pts[a][0] - pts[b][0]) * order;
      m.quad([...pts[a], z0], [...pts[b], z0], [...pts[b], z1], [...pts[a], z1], edge, [nx, ny, 0]);
    }
  };
  ring(points, false);
  for (const h of holes) ring(h, true);
}

/** Symmetric slab of total width `w` about z = zc. */
const sym = (m, pts, w, face, edge, holes = [], zc = 0) => slab(m, pts, zc - w / 2, zc + w / 2, face, edge, holes);
/** A round bar along X from x0 to x1 at height y. */
const bar = (m, x0, x1, y, r, colour, seg = 10, z = 0) => m.beam([x0, y, z], [x1, y, z], r, r, colour, seg);
const box = (m, w, h, d, x, y, z, colour, rz = 0) => m.box(w, h, d, x, y, z, colour, 0, 0, rz);
/** A smooth round section along +X: rings of [x, radius y, radius z]. */
const tube = (m, rings, x, y, colour, seg = 12) => m.loft(rings.map(([u, ry, rz]) => [u, ry, rz]), seg, colour,
  new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(x, y, 0));

function pistol(m, part = () => m) {
  // Slide with a bevelled nose and top, rear and front serrations, sights and the barrel hood.
  const sl = part('slide');
  sym(sl, [[-0.036, 0.012], [0.150, 0.012], [0.153, 0.016], [0.153, 0.034], [0.146, 0.043], [-0.028, 0.043], [-0.036, 0.036]], 0.025, STEEL, STEEL_D);
  sym(sl, [[-0.03, 0.043], [0.144, 0.043], [0.14, 0.046], [-0.026, 0.046]], 0.016, STEEL, STEEL_D);
  for (let i = 0; i < 6; i++) {
    for (const zs of [-1, 1]) box(sl, 0.0022, 0.022, 0.002, -0.030 + i * 0.0045, 0.027, zs * 0.0124, STEEL_D, -0.18);
  }
  for (let i = 0; i < 3; i++) for (const zs of [-1, 1]) box(sl, 0.0022, 0.016, 0.002, 0.118 + i * 0.0045, 0.025, zs * 0.0124, STEEL_D, -0.18);
  box(sl, 0.042, 0.012, 0.0018, 0.045, 0.036, 0.0127, STEEL_D);
  box(sl, 0.034, 0.008, 0.0016, 0.045, 0.037, 0.0133, STEEL_L);
  box(sl, 0.006, 0.007, 0.004, 0.139, 0.049, 0, POLY_D);
  box(sl, 0.009, 0.007, 0.02, -0.024, 0.049, 0, POLY_D);
  box(sl, 0.0024, 0.0024, 0.0006, 0.139, 0.0505, -0.0021, SIGHT);
  for (const zs of [-1, 1]) box(sl, 0.0024, 0.0024, 0.0006, -0.0285, 0.0505, zs * 0.006, SIGHT);
  // The barrel's chamber hood, seen in the port when the slide runs back.
  box(m, 0.03, 0.012, 0.016, 0.04, 0.033, 0, STEEL_L);
  bar(m, 0.146, 0.1545, 0.027, 0.0068, STEEL_L, 10);
  bar(m, 0.1545, 0.1552, 0.027, 0.0046, BORE, 8);
  // Polymer frame: dust cover with an accessory rail, trigger guard, grip, magazine base.
  const guard = [[0.017, -0.013], [0.061, -0.013], [0.061, -0.03], [0.055, -0.038], [0.027, -0.039], [0.017, -0.033]];
  sym(m, [[-0.036, 0.012], [0.141, 0.012], [0.141, -0.006], [0.074, -0.008], [0.068, -0.012], [0.069, -0.031], [0.063, -0.041],
    [0.050, -0.045], [0.022, -0.046], [0.011, -0.041], [0.004, -0.06], [-0.013, -0.117], [-0.046, -0.117], [-0.051, -0.104],
    [-0.039, -0.058], [-0.035, -0.032], [-0.041, -0.012], [-0.046, 0.002], [-0.04, 0.012]], 0.027, POLY, POLY_D, [guard]);
  for (let i = 0; i < 3; i++) box(m, 0.006, 0.004, 0.028, 0.095 + i * 0.013, -0.006, 0, POLY_D);
  // Stippled grip panels and the finger rest.
  for (const zs of [-1, 1]) {
    slab(m, [[0.002, -0.05], [-0.011, -0.104], [-0.042, -0.104], [-0.048, -0.08], [-0.036, -0.05]],
      zs * 0.0135, zs * 0.0148, POLY_D, POLY_D);
  }
  // The magazine: a steel body inside the grip (seen once it slides out) and its base plate.
  const mg = part('mag');
  sym(mg, [[-0.004, -0.052], [-0.017, -0.112], [-0.044, -0.112], [-0.031, -0.052]], 0.019, MAG, STEEL_D);
  box(mg, 0.046, 0.009, 0.03, -0.031, -0.121, 0, POLY_L, 0.06);
  box(m, 0.006, 0.006, 0.004, 0.018, 0.005, -0.0148, STEEL_L);
  // Trigger with its safety blade.
  sym(m, [[0.034, -0.013], [0.041, -0.013], [0.04, -0.023], [0.036, -0.032], [0.032, -0.031], [0.035, -0.022]], 0.006, POLY_D, POLY_D);
  box(m, 0.002, 0.008, 0.0065, 0.0375, -0.022, 0, STEEL_L);
}

function shotgun(m, part = () => m) {
  // Receiver, ejection port, barrel with a brass bead, the tube magazine and action bars.
  sym(m, [[-0.105, -0.036], [-0.105, 0.03], [-0.08, 0.04], [0.118, 0.04], [0.124, 0.03], [0.124, -0.024], [0.105, -0.036]], 0.034, BLUED, STEEL_D);
  sym(m, [[-0.08, 0.04], [0.118, 0.04], [0.112, 0.044], [-0.072, 0.044]], 0.012, STEEL_L, STEEL_D);
  box(m, 0.07, 0.02, 0.002, 0.03, 0.014, 0.0172, STEEL_D);
  box(m, 0.05, 0.004, 0.003, -0.05, -0.036, 0, STEEL_D);
  bar(m, 0.118, 0.595, 0.019, 0.0118, BLUED, 12);
  bar(m, 0.595, 0.598, 0.019, 0.0105, STEEL, 12);
  bar(m, 0.598, 0.5986, 0.019, 0.0092, BORE, 10);
  m.box(0.005, 0.005, 0.005, 0.588, 0.033, 0, BRASS, 0.785, 0, 0.785);
  bar(m, 0.124, 0.528, -0.0115, 0.0112, STEEL, 12);
  bar(m, 0.528, 0.552, -0.0115, 0.0128, STEEL_L, 12);
  box(m, 0.006, 0.012, 0.034, 0.552, 0.004, 0, BLUED);
  // Walnut forend with grip grooves, on its action bars (they run back with the pump).
  const pump = part('pump');
  for (const zs of [-1, 1]) box(pump, 0.08, 0.004, 0.002, 0.14, -0.004, zs * 0.0135, STEEL_L);
  tube(pump, [[0, 0.019, 0.0235], [0.012, 0.0222, 0.0255], [0.188, 0.0222, 0.0255], [0.2, 0.019, 0.0235]], 0.165, -0.0115, WALNUT);
  for (let i = 0; i < 7; i++) bar(pump, 0.19 + i * 0.022, 0.195 + i * 0.022, -0.0115, 0.0259, WALNUT_D, 12);
  // Trigger guard and trigger.
  sym(m, [[-0.07, -0.036], [0.04, -0.036], [0.04, -0.048], [0.024, -0.064], [-0.04, -0.066], [-0.07, -0.052]], 0.016, STEEL_D, STEEL_D,
    [[[-0.058, -0.04], [0.028, -0.04], [0.016, -0.057], [-0.036, -0.058], [-0.058, -0.049]]]);
  sym(m, [[-0.006, -0.036], [0.002, -0.036], [0.0, -0.05], [-0.008, -0.056], [-0.011, -0.054], [-0.006, -0.046]], 0.006, STEEL_L, STEEL_D);
  // Walnut stock with a dropped comb and a rubber recoil pad.
  sym(m, [[-0.1, 0.03], [-0.182, 0.022], [-0.344, 0.014], [-0.344, -0.118], [-0.264, -0.1], [-0.174, -0.078], [-0.125, -0.064], [-0.1, -0.038]], 0.036, WALNUT, WALNUT_D);
  sym(m, [[-0.182, 0.022], [-0.344, 0.014], [-0.344, -0.03], [-0.182, -0.02]], 0.04, WALNUT, WALNUT_D);
  sym(m, [[-0.344, 0.016], [-0.362, 0.014], [-0.364, -0.122], [-0.344, -0.12]], 0.042, RUBBER, RUBBER);
  box(m, 0.006, 0.006, 0.006, -0.315, -0.1, 0, STEEL_L);
}

function rifle(m, part = () => m) {
  // Lower receiver with the magazine well, upper with the port and brass deflector.
  sym(m, [[-0.088, 0.0], [0.128, 0.0], [0.128, -0.012], [0.1, -0.026], [0.097, -0.07], [0.026, -0.07], [0.022, -0.036], [-0.06, -0.034], [-0.088, -0.014]], 0.025, ALU, STEEL_D);
  sym(m, [[-0.088, 0.0], [0.13, 0.0], [0.13, 0.036], [0.118, 0.04], [-0.08, 0.04], [-0.088, 0.03]], 0.028, ALU, STEEL_D);
  box(m, 0.06, 0.018, 0.002, 0.035, 0.021, 0.0145, STEEL_D);
  // The bolt carrier, bright in the port; it runs back with each shot.
  box(part('bolt'), 0.044, 0.013, 0.0016, 0.03, 0.021, 0.0152, STEEL_L);
  box(m, 0.014, 0.012, 0.008, -0.012, 0.024, 0.016, ALU_L);
  bar(m, 0.0, 0.03, 0.026, 0.0055, ALU_L, 8, 0.017);
  box(part('charge'), 0.014, 0.008, 0.044, -0.09, 0.036, 0, ALU_L);
  box(m, 0.008, 0.012, 0.006, 0.01, -0.008, -0.0148, STEEL_L);
  // Picatinny rail along the upper and the handguard, cut as one notched outline.
  const rail = [[-0.084, 0.04]];
  for (let x = -0.084; x < 0.43; x += 0.0158) rail.push([x, 0.045], [x + 0.003, 0.049], [x + 0.0128, 0.049], [x + 0.0158, 0.045]);
  rail.push([rail.at(-1)[0], 0.04]);
  sym(m, rail.reverse(), 0.021, ALU_L, STEEL_D);
  // Free-float handguard with side slots, barrel, birdcage flash hider.
  tube(m, [[0, 0.024, 0.026], [0.31, 0.024, 0.026]], 0.13, 0.017, ALU, 8);
  for (let i = 0; i < 4; i++) for (const zs of [-1, 1]) box(m, 0.034, 0.009, 0.002, 0.18 + i * 0.06, 0.012, zs * 0.0255, STEEL_D);
  bar(m, 0.44, 0.528, 0.018, 0.0088, STEEL, 10);
  bar(m, 0.528, 0.583, 0.018, 0.0112, STEEL_L, 10);
  for (let i = 0; i < 3; i++) bar(m, 0.538 + i * 0.013, 0.546 + i * 0.013, 0.018, 0.0114, STEEL_D, 8);
  bar(m, 0.583, 0.5838, 0.018, 0.0075, BORE, 8);
  // Folding sights.
  sym(m, [[-0.072, 0.049], [-0.048, 0.049], [-0.05, 0.067], [-0.058, 0.074], [-0.066, 0.074], [-0.07, 0.066]], 0.018, ALU_L, STEEL_D);
  sym(m, [[0.405, 0.049], [0.43, 0.049], [0.424, 0.066], [0.418, 0.081], [0.413, 0.081], [0.41, 0.066]], 0.012, ALU_L, STEEL_D);
  // Curved 30-round magazine with reinforcing ribs; its top rides up inside the well.
  const mg = part('mag');
  box(mg, 0.062, 0.04, 0.02, 0.062, -0.05, 0, MAG);
  sym(mg, [[0.03, -0.068], [0.093, -0.068], [0.098, -0.11], [0.108, -0.15], [0.122, -0.19], [0.128, -0.206], [0.072, -0.219],
    [0.058, -0.18], [0.046, -0.14], [0.037, -0.105]], 0.022, MAG, STEEL_D);
  for (const zs of [-1, 1]) {
    slab(mg, [[0.05, -0.08], [0.06, -0.08], [0.074, -0.15], [0.088, -0.195], [0.078, -0.197], [0.064, -0.152]], zs * 0.011, zs * 0.0118, STEEL_D, STEEL_D);
  }
  box(mg, 0.062, 0.008, 0.026, 0.1, -0.213, 0, POLY_D, 0.22);
  // Trigger guard, trigger, pistol grip.
  box(m, 0.04, 0.004, 0.016, 0.006, -0.056, 0, ALU);
  box(m, 0.004, 0.022, 0.016, 0.026, -0.046, 0, ALU);
  sym(m, [[0.002, -0.034], [0.008, -0.034], [0.006, -0.046], [0.0, -0.052], [-0.003, -0.05], [0.002, -0.044]], 0.006, STEEL_L, STEEL_D);
  sym(m, [[-0.03, -0.034], [-0.006, -0.034], [-0.017, -0.062], [-0.036, -0.118], [-0.066, -0.121], [-0.069, -0.108], [-0.05, -0.062]], 0.029, POLY, POLY_D);
  // Buffer tube and a collapsible stock with its rubber pad.
  bar(m, -0.29, -0.088, 0.013, 0.0145, ALU, 10);
  sym(m, [[-0.15, 0.036], [-0.3, 0.036], [-0.31, 0.03], [-0.31, -0.07], [-0.292, -0.076], [-0.25, -0.042], [-0.19, -0.014], [-0.15, -0.006]], 0.037, POLY, POLY_D);
  sym(m, [[-0.31, 0.032], [-0.322, 0.031], [-0.322, -0.073], [-0.31, -0.072]], 0.04, RUBBER, RUBBER);
  box(m, 0.02, 0.008, 0.039, -0.2, -0.02, 0, POLY_L, 0.42);
}

function revolver(m, part = () => m) {
  // Medium frame: the top strap and recoil shield around the cylinder window, a 4-inch barrel
  // with a full underlug, a fluted six-shot cylinder, the hammer and a walnut grip.
  const Y = 0.01, B = 0.022; // cylinder axis and bore line
  sym(m, [[-0.034, 0.041], [0.057, 0.041], [0.057, -0.009], [0.046, -0.012], [0.002, -0.012], [-0.004, -0.018], [-0.014, -0.022],
    [-0.028, -0.03], [-0.034, -0.03], [-0.042, -0.01], [-0.044, 0.02]], 0.024, BLUED, STEEL_D,
    [[[-0.003, -0.008], [0.043, -0.008], [0.043, 0.035], [-0.003, 0.035]]]);
  // The fluted cylinder on its crane: it swings out to the left for loading.
  const cyl = part('cylinder');
  tube(cyl, [[0, 0.0168, 0.0168], [0.002, 0.0183, 0.0183], [0.038, 0.0183, 0.0183], [0.041, 0.0165, 0.0165]], 0.0005, Y, BLUED, 12);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    cyl.box(0.024, 0.006, 0.0035, 0.02, Y + Math.cos(a) * 0.0177, Math.sin(a) * 0.0177, STEEL_D, a, 0, 0);
    const b = a - Math.PI / 6;
    bar(cyl, 0.0415, 0.042, Y + Math.cos(b) * 0.012, 0.0046, BORE, 8, Math.sin(b) * 0.012);
    bar(cyl, -0.0005, 0.0, Y + Math.cos(b) * 0.012, 0.0042, BRASS, 8, Math.sin(b) * 0.012);
  }
  bar(m, 0.057, 0.16, B, 0.0086, BLUED, 12);
  bar(m, 0.16, 0.1606, B, 0.0046, BORE, 8);
  sym(m, [[0.057, B - 0.003], [0.16, B - 0.003], [0.16, B - 0.016], [0.152, B - 0.02], [0.057, B - 0.021]], 0.0145, BLUED, STEEL_D);
  sym(m, [[0.057, B + 0.006], [0.158, B + 0.006], [0.158, B + 0.012], [0.057, B + 0.012]], 0.007, BLUED, STEEL_D);
  sym(m, [[0.138, B + 0.012], [0.156, B + 0.012], [0.156, B + 0.022], [0.15, B + 0.022]], 0.004, STEEL_D, STEEL_D);
  box(m, 0.008, 0.005, 0.012, -0.026, 0.0435, 0, STEEL_D);
  // Hammer, latch, trigger guard and trigger.
  sym(m, [[-0.036, 0.026], [-0.03, 0.03], [-0.034, 0.048], [-0.046, 0.055], [-0.05, 0.051], [-0.042, 0.04]], 0.008, STEEL_D, STEEL_D);
  box(m, 0.012, 0.006, 0.003, -0.012, 0.022, -0.0135, STEEL_L);
  sym(m, [[-0.004, -0.012], [0.034, -0.012], [0.037, -0.02], [0.031, -0.036], [0.012, -0.041], [-0.006, -0.034]], 0.008, BLUED, STEEL_D,
    [[[0.0, -0.014], [0.03, -0.014], [0.027, -0.031], [0.01, -0.035], [-0.002, -0.03]]]);
  sym(m, [[0.012, -0.012], [0.019, -0.012], [0.018, -0.024], [0.013, -0.032], [0.009, -0.03], [0.012, -0.022]], 0.006, STEEL_L, STEEL_D);
  // Walnut grip with finger grooves and a steel grip frame between the panels.
  sym(m, [[-0.012, -0.018], [-0.028, -0.03], [-0.036, -0.058], [-0.046, -0.1], [-0.05, -0.117], [-0.074, -0.113], [-0.076, -0.09],
    [-0.066, -0.05], [-0.052, -0.014], [-0.044, -0.006]], 0.033, WALNUT, WALNUT_D);
  for (let i = 0; i < 3; i++) box(m, 0.006, 0.004, 0.034, -0.034 - i * 0.004, -0.044 - i * 0.022, 0, WALNUT_D, 0.35);
}

function smg(m, part = () => m) {
  // Stamped tubular receiver with a cocking tube above, polymer lower and handguard, a straight
  // 30-round magazine and a collapsed two-rod stock.
  tube(m, [[0, 0.02, 0.02], [0.006, 0.022, 0.022], [0.28, 0.022, 0.022], [0.29, 0.018, 0.018]], -0.09, 0.024, BLUED, 12);
  bar(m, 0.02, 0.272, 0.052, 0.0085, BLUED, 10);
  box(part('charge'), 0.024, 0.008, 0.016, 0.2, 0.052, -0.016, STEEL_L);
  box(m, 0.06, 0.016, 0.002, 0.06, 0.03, 0.022, STEEL_D);
  tube(m, [[0, 0.024, 0.024], [0.01, 0.027, 0.026], [0.12, 0.027, 0.026], [0.13, 0.024, 0.024]], 0.12, 0.012, POLY, 10);
  for (let i = 0; i < 5; i++) bar(m, 0.135 + i * 0.022, 0.141 + i * 0.022, 0.012, 0.0272, POLY_D, 10);
  bar(m, 0.25, 0.3, 0.022, 0.0085, STEEL, 10);
  bar(m, 0.29, 0.312, 0.022, 0.0112, STEEL_L, 10);
  bar(m, 0.312, 0.3125, 0.022, 0.0048, BORE, 8);
  sym(m, [[0.262, 0.06], [0.28, 0.06], [0.28, 0.086], [0.262, 0.086]], 0.022, BLUED, STEEL_D, [[[0.266, 0.066], [0.276, 0.066], [0.276, 0.082], [0.266, 0.082]]]);
  bar(m, -0.07, -0.05, 0.064, 0.011, BLUED, 10);
  // Lower with the trigger group and grip.
  sym(m, [[-0.07, 0.004], [0.11, 0.004], [0.11, -0.01], [0.04, -0.014], [0.036, -0.04], [0.026, -0.046], [-0.01, -0.046],
    [-0.02, -0.03], [-0.07, -0.026]], 0.03, POLY, POLY_D, [[[0.0, -0.016], [0.03, -0.016], [0.026, -0.04], [-0.004, -0.04]]]);
  sym(m, [[0.01, -0.016], [0.016, -0.016], [0.014, -0.03], [0.009, -0.036], [0.006, -0.034], [0.01, -0.026]], 0.006, STEEL_L, STEEL_D);
  sym(m, [[-0.022, -0.026], [-0.004, -0.04], [-0.02, -0.07], [-0.034, -0.118], [-0.062, -0.12], [-0.064, -0.106], [-0.05, -0.06], [-0.046, -0.026]],
    0.03, POLY, POLY_D);
  // Straight double-stack magazine, slightly curved toward the base.
  const mg = part('mag');
  sym(mg, [[0.058, -0.01], [0.088, -0.01], [0.092, -0.12], [0.1, -0.226], [0.104, -0.236], [0.074, -0.24], [0.07, -0.226], [0.064, -0.12]], 0.022, MAG, STEEL_D);
  box(mg, 0.036, 0.008, 0.026, 0.089, -0.24, 0, POLY_D, 0.06);
  // Collapsed stock: two rods and the butt plate.
  for (const [y, z] of [[0.042, 0.016], [0.042, -0.016], [0.006, 0]]) bar(m, -0.26, -0.08, y, 0.0045, STEEL, 6, z);
  sym(m, [[-0.262, 0.06], [-0.248, 0.06], [-0.248, -0.05], [-0.262, -0.06]], 0.042, RUBBER, RUBBER);
}

function compact(m, part = () => m) {
  // The carbine's receiver group with a 10.5-inch barrel, a short handguard and the stock collapsed.
  sym(m, [[-0.088, 0.0], [0.128, 0.0], [0.128, -0.012], [0.1, -0.026], [0.097, -0.07], [0.026, -0.07], [0.022, -0.036], [-0.06, -0.034], [-0.088, -0.014]], 0.025, ALU, STEEL_D);
  sym(m, [[-0.088, 0.0], [0.13, 0.0], [0.13, 0.036], [0.118, 0.04], [-0.08, 0.04], [-0.088, 0.03]], 0.028, ALU, STEEL_D);
  box(m, 0.06, 0.018, 0.002, 0.035, 0.021, 0.0145, STEEL_D);
  box(part('bolt'), 0.044, 0.013, 0.0016, 0.03, 0.021, 0.0152, STEEL_L);
  box(m, 0.014, 0.012, 0.008, -0.012, 0.024, 0.016, ALU_L);
  box(part('charge'), 0.014, 0.008, 0.044, -0.09, 0.036, 0, ALU_L);
  const rail = [[-0.084, 0.04]];
  for (let x = -0.084; x < 0.31; x += 0.0158) rail.push([x, 0.045], [x + 0.003, 0.049], [x + 0.0128, 0.049], [x + 0.0158, 0.045]);
  rail.push([rail.at(-1)[0], 0.04]);
  sym(m, rail.reverse(), 0.021, ALU_L, STEEL_D);
  tube(m, [[0, 0.024, 0.026], [0.19, 0.024, 0.026]], 0.13, 0.017, ALU, 8);
  for (let i = 0; i < 3; i++) for (const zs of [-1, 1]) box(m, 0.034, 0.009, 0.002, 0.17 + i * 0.05, 0.012, zs * 0.0255, STEEL_D);
  box(m, 0.04, 0.05, 0.02, 0.2, -0.02, 0, POLY_D);
  bar(m, 0.32, 0.39, 0.018, 0.0088, STEEL, 10);
  bar(m, 0.39, 0.43, 0.018, 0.0112, STEEL_L, 10);
  for (let i = 0; i < 2; i++) bar(m, 0.398 + i * 0.013, 0.406 + i * 0.013, 0.018, 0.0114, STEEL_D, 8);
  bar(m, 0.43, 0.4308, 0.018, 0.0075, BORE, 8);
  sym(m, [[-0.072, 0.049], [-0.048, 0.049], [-0.05, 0.067], [-0.058, 0.074], [-0.066, 0.074], [-0.07, 0.066]], 0.018, ALU_L, STEEL_D);
  sym(m, [[0.285, 0.049], [0.31, 0.049], [0.304, 0.066], [0.298, 0.081], [0.293, 0.081], [0.29, 0.066]], 0.012, ALU_L, STEEL_D);
  const mg = part('mag');
  box(mg, 0.062, 0.04, 0.02, 0.062, -0.05, 0, MAG);
  sym(mg, [[0.03, -0.068], [0.093, -0.068], [0.098, -0.11], [0.108, -0.15], [0.122, -0.19], [0.128, -0.206], [0.072, -0.219],
    [0.058, -0.18], [0.046, -0.14], [0.037, -0.105]], 0.022, MAG, STEEL_D);
  box(mg, 0.062, 0.008, 0.026, 0.1, -0.213, 0, POLY_D, 0.22);
  box(m, 0.04, 0.004, 0.016, 0.006, -0.056, 0, ALU);
  box(m, 0.004, 0.022, 0.016, 0.026, -0.046, 0, ALU);
  sym(m, [[0.002, -0.034], [0.008, -0.034], [0.006, -0.046], [0.0, -0.052], [-0.003, -0.05], [0.002, -0.044]], 0.006, STEEL_L, STEEL_D);
  sym(m, [[-0.03, -0.034], [-0.006, -0.034], [-0.017, -0.062], [-0.036, -0.118], [-0.066, -0.121], [-0.069, -0.108], [-0.05, -0.062]], 0.029, POLY, POLY_D);
  bar(m, -0.25, -0.088, 0.013, 0.0145, ALU, 10);
  sym(m, [[-0.11, 0.036], [-0.26, 0.036], [-0.27, 0.03], [-0.27, -0.07], [-0.252, -0.076], [-0.21, -0.042], [-0.15, -0.014], [-0.11, -0.006]], 0.037, POLY, POLY_D);
  sym(m, [[-0.27, 0.032], [-0.282, 0.031], [-0.282, -0.073], [-0.27, -0.072]], 0.04, RUBBER, RUBBER);
}

function rimfire(m, part = () => m) {
  // A .22 semi-auto sporter: a one-piece birch stock, a slim receiver, an 18.5-inch barrel with
  // a band, open sights and a flush ten-round rotary magazine.
  sym(m, [[-0.34, -0.032], [-0.2, -0.012], [-0.06, -0.004], [-0.03, 0.006], [0.15, 0.008], [0.42, 0.009], [0.43, 0.0], [0.42, -0.024],
    [0.2, -0.032], [0.06, -0.04], [0.04, -0.05], [-0.018, -0.052], [-0.04, -0.06], [-0.09, -0.072], [-0.2, -0.1], [-0.34, -0.138]], 0.04, BIRCH, WALNUT_D);
  sym(m, [[-0.34, -0.03], [-0.355, -0.03], [-0.356, -0.14], [-0.34, -0.138]], 0.042, RUBBER, RUBBER);
  tube(m, [[0, 0.016, 0.013], [0.004, 0.019, 0.0145], [0.176, 0.019, 0.0145], [0.18, 0.016, 0.013]], -0.03, 0.022, POLY_D, 10);
  box(m, 0.05, 0.012, 0.002, 0.07, 0.028, 0.0146, STEEL_D);
  box(part('bolt'), 0.012, 0.008, 0.014, 0.075, 0.026, 0.02, STEEL_L);
  bar(m, 0.15, 0.62, 0.02, 0.0095, BLUED, 10);
  bar(m, 0.62, 0.6205, 0.02, 0.0028, BORE, 6);
  box(m, 0.012, 0.03, 0.044, 0.38, 0.004, 0, STEEL_D);
  box(m, 0.008, 0.012, 0.004, 0.605, 0.034, 0, STEEL_D);
  box(m, 0.01, 0.01, 0.014, 0.3, 0.032, 0, STEEL_D);
  box(part('mag'), 0.04, 0.03, 0.03, 0.06, -0.03, 0, MAG);
  sym(m, [[-0.012, -0.03], [0.036, -0.03], [0.036, -0.044], [0.026, -0.062], [-0.004, -0.064], [-0.016, -0.05]], 0.012, ALU, STEEL_D,
    [[[-0.006, -0.034], [0.03, -0.034], [0.022, -0.056], [-0.002, -0.058], [-0.01, -0.048]]]);
  sym(m, [[0.008, -0.03], [0.014, -0.03], [0.012, -0.044], [0.007, -0.05], [0.004, -0.048], [0.008, -0.04]], 0.006, STEEL_L, STEEL_D);
}

/** A riflescope along X from x0, its axis at height y: eyepiece, tube, turrets and objective bell. */
function scope(m, x0, y, len, tubeR, bellR, bellLen) {
  tube(m, [[0, 0.016, 0.016], [0.01, 0.019, 0.019], [0.055, 0.0185, 0.0185], [0.07, tubeR, tubeR], [len, tubeR, tubeR],
    [len + 0.03, bellR, bellR], [len + bellLen, bellR, bellR]], x0, y, POLY_D, 14);
  bar(m, x0 - 0.0005, x0 + 0.001, y, 0.013, GLASS, 12);
  bar(m, x0 + len + bellLen, x0 + len + bellLen + 0.0006, y, bellR * 0.86, GLASS, 14);
  const mid = x0 + 0.07 + (len - 0.07) * 0.45;
  bar(m, mid - 0.013, mid + 0.013, y, tubeR * 1.35, POLY_D, 10);
  m.beam([mid, y, 0], [mid, y + tubeR + 0.022, 0], 0.012, 0.012, POLY, 10);
  m.beam([mid, y, 0], [mid, y, tubeR + 0.02], 0.011, 0.011, POLY, 10);
}

function hunting(m, part = () => m) {
  // A .30-06 bolt-action sporter: a walnut stock with a Monte Carlo comb and pistol grip, a round
  // receiver and a 22-inch tapered barrel, a scope in two rings, the bolt handle on the right.
  sym(m, [[-0.36, 0.002], [-0.24, 0.004], [-0.2, 0.02], [-0.08, 0.018], [-0.05, 0.006], [0.0, 0.006], [0.2, 0.008], [0.47, 0.009],
    [0.485, 0.0], [0.47, -0.026], [0.2, -0.04], [0.11, -0.048], [0.1, -0.056], [0.0, -0.058], [-0.02, -0.066], [-0.028, -0.096],
    [-0.062, -0.1], [-0.07, -0.078], [-0.12, -0.08], [-0.36, -0.142]], 0.042, WALNUT, WALNUT_D);
  sym(m, [[-0.36, 0.0], [-0.375, 0.0], [-0.376, -0.145], [-0.36, -0.142]], 0.044, RUBBER, RUBBER);
  for (const zs of [-1, 1]) slab(m, [[-0.0, -0.03], [-0.02, -0.06], [-0.05, -0.064], [-0.04, -0.03]], zs * 0.021, zs * 0.0216, WALNUT_D, WALNUT_D);
  tube(m, [[0, 0.015, 0.015], [0.004, 0.0165, 0.0165], [0.22, 0.0165, 0.0165]], -0.04, 0.022, BLUED, 12);
  // The bolt: its shroud behind the receiver, the handle and knob on the right.
  const bolt = part('bolt');
  bar(bolt, -0.065, -0.04, 0.022, 0.0125, BLUED, 10);
  box(m, 0.06, 0.014, 0.002, 0.07, 0.03, 0.0166, STEEL_D);
  bolt.beam([-0.024, 0.022, 0.014], [-0.03, 0.006, 0.055], 0.0042, 0.0042, BLUED, 8);
  bolt.box(0.016, 0.016, 0.016, -0.03, 0.006, 0.058, BLUED, 0.5, 0.4, 0.3);
  m.beam([0.18, 0.022, 0], [0.72, 0.022, 0], 0.0135, 0.0085, BLUED, 12);
  bar(m, 0.72, 0.7205, 0.022, 0.0039, BORE, 8);
  sym(m, [[0.0, -0.052], [0.11, -0.052], [0.11, -0.058], [0.0, -0.06]], 0.03, BLUED, STEEL_D);
  sym(m, [[-0.014, -0.058], [0.04, -0.058], [0.038, -0.07], [0.02, -0.084], [-0.006, -0.084], [-0.016, -0.072]], 0.012, BLUED, STEEL_D,
    [[[-0.008, -0.06], [0.034, -0.06], [0.018, -0.08], [-0.004, -0.08], [-0.01, -0.07]]]);
  sym(m, [[0.006, -0.058], [0.012, -0.058], [0.01, -0.072], [0.005, -0.078], [0.002, -0.076], [0.006, -0.068]], 0.006, STEEL_L, STEEL_D);
  for (const x of [0.0, 0.13]) box(m, 0.022, 0.05, 0.03, x, 0.05, 0, STEEL_D);
  scope(m, -0.1, 0.07, 0.26, 0.0127, 0.023, 0.08);
  for (const x of [-0.31, 0.4]) box(m, 0.008, 0.012, 0.008, x, x < 0 ? -0.12 : -0.032, 0, STEEL_L);
}

function sniper(m, part = () => m) {
  // A .308 bolt-action in an aluminium chassis: adjustable stock and cheek riser, vertical grip,
  // a free-float forend, a heavy 24-inch barrel with a brake, a large scope and a folded bipod.
  sym(m, [[-0.06, 0.0], [0.56, 0.0], [0.56, -0.034], [0.06, -0.04], [0.04, -0.03], [-0.06, -0.03]], 0.05, EARTH, EARTH_D);
  for (let i = 0; i < 6; i++) for (const zs of [-1, 1]) box(m, 0.05, 0.012, 0.002, 0.15 + i * 0.065, -0.016, zs * 0.0252, EARTH_D);
  sym(m, [[-0.02, -0.03], [0.004, -0.03], [-0.004, -0.06], [-0.018, -0.12], [-0.048, -0.122], [-0.05, -0.108], [-0.04, -0.06], [-0.04, -0.03]], 0.032, POLY, POLY_D);
  sym(m, [[0.0, -0.03], [0.05, -0.03], [0.05, -0.046], [0.03, -0.066], [0.008, -0.066], [-0.002, -0.05]], 0.014, ALU, STEEL_D,
    [[[0.006, -0.034], [0.044, -0.034], [0.028, -0.06], [0.01, -0.06], [0.004, -0.05]]]);
  sym(m, [[0.016, -0.03], [0.022, -0.03], [0.02, -0.044], [0.015, -0.05], [0.012, -0.048], [0.016, -0.04]], 0.006, STEEL_L, STEEL_D);
  box(part('mag'), 0.06, 0.06, 0.03, 0.09, -0.06, 0, MAG);
  bar(m, -0.26, -0.06, -0.004, 0.016, ALU, 10);
  sym(m, [[-0.2, 0.026], [-0.34, 0.03], [-0.35, 0.024], [-0.35, -0.11], [-0.33, -0.116], [-0.3, -0.06], [-0.2, -0.03]], 0.04, POLY, POLY_D);
  sym(m, [[-0.31, 0.044], [-0.21, 0.044], [-0.21, 0.03], [-0.31, 0.034]], 0.03, POLY_L, POLY_D);
  sym(m, [[-0.35, 0.028], [-0.37, 0.028], [-0.37, -0.114], [-0.35, -0.11]], 0.044, RUBBER, RUBBER);
  tube(m, [[0, 0.0165, 0.0165], [0.004, 0.018, 0.018], [0.23, 0.018, 0.018]], -0.05, 0.022, STEEL_D, 12);
  box(m, 0.06, 0.014, 0.002, 0.07, 0.03, 0.0182, STEEL_D);
  const bolt = part('bolt');
  bolt.beam([-0.02, 0.022, 0.015], [-0.03, 0.004, 0.062], 0.0045, 0.0045, STEEL_D, 8);
  bolt.beam([-0.03, 0.004, 0.058], [-0.03, 0.004, 0.074], 0.011, 0.011, POLY_D, 10);
  m.beam([0.18, 0.022, 0], [0.78, 0.022, 0], 0.0155, 0.012, STEEL_D, 12);
  for (let i = 0; i < 6; i++) for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    m.box(0.08, 0.004, 0.003, 0.3 + i * 0.065, 0.022 + Math.cos(a) * 0.0138, Math.sin(a) * 0.0138, BORE, a, 0, 0);
  }
  bar(m, 0.78, 0.84, 0.022, 0.016, STEEL, 10);
  for (let i = 0; i < 3; i++) for (const zs of [-1, 1]) box(m, 0.008, 0.012, 0.004, 0.795 + i * 0.015, 0.022, zs * 0.015, BORE);
  bar(m, 0.84, 0.8405, 0.022, 0.0045, BORE, 8);
  const rail = [[-0.04, 0.04]];
  for (let x = -0.04; x < 0.2; x += 0.0158) rail.push([x, 0.045], [x + 0.003, 0.049], [x + 0.0128, 0.049], [x + 0.0158, 0.045]);
  rail.push([rail.at(-1)[0], 0.04]);
  sym(m, rail.reverse(), 0.021, ALU_L, STEEL_D);
  for (const x of [0.0, 0.15]) box(m, 0.024, 0.024, 0.042, x, 0.06, 0, STEEL_D);
  scope(m, -0.13, 0.077, 0.32, 0.017, 0.031, 0.1);
  for (const zs of [-1, 1]) {
    m.beam([0.53, -0.04, zs * 0.016], [0.3, -0.05, zs * 0.02], 0.007, 0.006, POLY_D, 8);
    m.beam([0.3, -0.05, zs * 0.02], [0.28, -0.05, zs * 0.02], 0.009, 0.009, RUBBER, 8);
  }
  box(m, 0.03, 0.016, 0.05, 0.535, -0.04, 0, POLY_D);
}

function doublebarrel(m, part = () => m) {
  // A side-by-side 12 gauge: 26-inch barrels with a rib, a box-lock action with a top lever,
  // a splinter forend, double triggers and a walnut pistol-grip stock. The barrels and forend
  // tip down on the hinge pin to load.
  const bb = part('barrels');
  for (const zs of [-1, 1]) {
    bar(bb, 0.07, 0.74, 0.02, 0.0118, BLUED, 12, zs * 0.0118);
    bar(bb, 0.74, 0.7406, 0.02, 0.0093, BORE, 10, zs * 0.0118);
    bar(bb, 0.0694, 0.07, 0.02, 0.0095, BRASS, 10, zs * 0.0118);
  }
  sym(bb, [[0.07, 0.028], [0.74, 0.028], [0.74, 0.034], [0.07, 0.036]], 0.01, BLUED, STEEL_D);
  sym(bb, [[0.07, 0.006], [0.74, 0.008], [0.74, 0.002], [0.07, -0.002]], 0.008, BLUED, STEEL_D);
  bb.box(0.005, 0.005, 0.005, 0.73, 0.038, 0, BRASS, 0.785, 0, 0.785);
  sym(m, [[-0.05, 0.036], [0.075, 0.036], [0.075, -0.012], [0.05, -0.03], [-0.03, -0.032], [-0.05, -0.012]], 0.048, STEEL_L, STEEL_D);
  for (const zs of [-1, 1]) m.beam([0.07, 0.02, zs * 0.0118], [0.06, 0.02, zs * 0.0118], 0.017, 0.017, STEEL_L, 12);
  box(m, 0.04, 0.006, 0.012, -0.05, 0.04, 0.008, STEEL, 0.05);
  sym(bb, [[0.08, -0.004], [0.3, -0.002], [0.31, -0.008], [0.3, -0.016], [0.08, -0.02]], 0.03, WALNUT, WALNUT_D);
  sym(m, [[-0.07, -0.03], [0.05, -0.03], [0.05, -0.04], [0.03, -0.06], [-0.05, -0.062], [-0.07, -0.046]], 0.014, BLUED, STEEL_D,
    [[[-0.058, -0.034], [0.038, -0.034], [0.026, -0.054], [-0.044, -0.056], [-0.058, -0.044]]]);
  for (const x of [-0.006, 0.016]) sym(m, [[x, -0.03], [x + 0.006, -0.03], [x + 0.004, -0.044], [x - 0.001, -0.05], [x - 0.004, -0.048], [x, -0.04]], 0.006, STEEL_L, STEEL_D);
  sym(m, [[-0.05, 0.034], [-0.16, 0.026], [-0.37, 0.016], [-0.37, -0.122], [-0.26, -0.1], [-0.12, -0.08], [-0.08, -0.085], [-0.066, -0.06], [-0.05, -0.03]],
    0.038, WALNUT, WALNUT_D);
  sym(m, [[-0.37, 0.018], [-0.385, 0.017], [-0.386, -0.124], [-0.37, -0.122]], 0.042, RUBBER, RUBBER);
}

function bat(m) {
  // A 33-inch ash bat: knob, a taped handle, the long taper and the barrel to a cupped end.
  bar(m, -0.064, -0.054, 0, 0.022, ASH_D, 12);
  tube(m, [[0, 0.0125, 0.0125], [0.32, 0.0135, 0.0135], [0.45, 0.021, 0.021], [0.56, 0.029, 0.029], [0.64, 0.0325, 0.0325],
    [0.81, 0.0335, 0.0335], [0.83, 0.031, 0.031], [0.835, 0.022, 0.022]], -0.054, 0, ASH, 14);
  tube(m, [[0, 0.0138, 0.0138], [0.2, 0.0142, 0.0142]], -0.052, 0, TAPE, 10);
  bar(m, 0.58, 0.65, 0, 0.0336, ASH_D, 14);
}

function knife(m) {
  // A fixed blade: rubber handle with a guard, a 5-inch clip-point blade with its edge down.
  tube(m, [[0, 0.009, 0.007], [0.01, 0.012, 0.009], [0.09, 0.0125, 0.0095], [0.11, 0.011, 0.0085]], -0.07, 0, RUBBER, 10);
  box(m, 0.006, 0.036, 0.016, 0.043, 0, 0, STEEL_D);
  sym(m, [[0.046, -0.014], [0.14, -0.012], [0.168, -0.002], [0.172, 0.004], [0.15, 0.006], [0.13, 0.012], [0.046, 0.013]], 0.0034, STEEL_L, STEEL);
  sym(m, [[0.05, -0.014], [0.14, -0.012], [0.166, -0.003], [0.14, -0.008], [0.05, -0.01]], 0.0046, STEEL, STEEL);
}

function crowbar(m) {
  // A 24-inch wrecking bar in hexagonal stock: chisel end in the hand, gooseneck and split claw ahead.
  bar(m, -0.09, 0.42, 0, 0.0095, RED, 6);
  m.beam([-0.09, 0, 0], [-0.13, -0.006, 0], 0.0095, 0.004, STEEL, 6);
  const neck = [[0.42, 0], [0.47, 0.008], [0.505, 0.03], [0.522, 0.062], [0.52, 0.095], [0.5, 0.118], [0.47, 0.128]];
  for (let i = 1; i < neck.length; i++) {
    m.beam([neck[i - 1][0], neck[i - 1][1], 0], [neck[i][0], neck[i][1], 0], 0.0095, i === neck.length - 1 ? 0.006 : 0.0095, i > 4 ? STEEL : RED, 6);
  }
  for (const zs of [-1, 1]) m.beam([0.47, 0.128, zs * 0.003], [0.445, 0.122, zs * 0.006], 0.005, 0.002, STEEL, 5);
}

function frag(m) {
  // An olive-drab fragmentation body, the fuse with its spoon pressed along the side, the ring pin.
  tube(m, [[0, 0.004, 0.004], [0.006, 0.02, 0.02], [0.02, 0.029, 0.029], [0.042, 0.031, 0.031], [0.058, 0.026, 0.026], [0.066, 0.016, 0.016]],
    -0.036, 0, OD, 14);
  bar(m, 0.03, 0.046, 0, 0.011, STEEL_L, 10);
  bar(m, 0.046, 0.052, 0, 0.008, STEEL, 10);
  m.box(0.074, 0.004, 0.012, 0.008, 0.03, 0, STEEL, 0, 0, -0.32);
  m.box(0.016, 0.004, 0.012, 0.043, 0.015, 0, STEEL, 0, 0, 0.5);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, b = ((k + 1) / 8) * Math.PI * 2;
    m.beam([0.048 + Math.cos(a) * 0.012, -0.012 + Math.sin(a) * 0.012, 0.016], [0.048 + Math.cos(b) * 0.012, -0.012 + Math.sin(b) * 0.012, 0.016], 0.0015, 0.0015, STEEL_L, 4);
  }
  bar(m, -0.022, -0.016, 0, 0.0265, OD_D, 14);
}

function gas(m) {
  // A tear-gas canister: a grey cylinder with a coloured band, the fuse head, spoon and pin.
  tube(m, [[0, 0.03, 0.03], [0.004, 0.032, 0.032], [0.126, 0.032, 0.032], [0.13, 0.029, 0.029]], -0.065, 0, GREY, 14);
  bar(m, 0.0, 0.026, 0, 0.0324, BAND, 14);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    bar(m, -0.064, -0.062, Math.cos(a) * 0.016, 0.004, BORE, 6, Math.sin(a) * 0.016);
  }
  bar(m, 0.065, 0.085, 0, 0.012, STEEL_L, 10);
  m.box(0.1, 0.004, 0.012, 0.03, 0.034, 0, STEEL, 0, 0, -0.08);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, b = ((k + 1) / 8) * Math.PI * 2;
    m.beam([0.08 + Math.cos(a) * 0.012, -0.014 + Math.sin(a) * 0.012, 0.018], [0.08 + Math.cos(b) * 0.012, -0.014 + Math.sin(b) * 0.012, 0.018], 0.0015, 0.0015, STEEL_L, 4);
  }
}

const models = { pistol, shotgun, rifle, revolver, smg, compact, rimfire, hunting, sniper, doublebarrel, bat, knife, crowbar, frag, gas };

/**
 * The moving parts of each firearm, each its own mesh so it can move (combat-gun-motion.js
 * drives them; people.js draws them on the gun). In the model frame: `move` is the full travel
 * (m); `spin` a turn about an axis through `pivot` ('x': along the bore, pivot [y, z]; 'z':
 * across, pivot [x, y]); with `split`, the turn takes that share of the drive and the travel
 * the rest (a bolt lifts, then comes back). `drop`: gone at 1 (a magazine out of the gun).
 */
export const ARMORY_PARTS = Object.freeze(Object.fromEntries(Object.entries({
  pistol: [{ name: 'slide', drive: 'action', move: [-0.044, 0, 0] }, { name: 'mag', drive: 'mag', move: [-0.024, -0.118, 0], drop: true }],
  shotgun: [{ name: 'pump', drive: 'action', move: [-0.085, 0, 0] }],
  rifle: [{ name: 'bolt', drive: 'action', move: [-0.04, 0, 0] }, { name: 'charge', drive: 'charge', move: [-0.07, 0, 0] },
    { name: 'mag', drive: 'mag', move: [0.016, -0.2, 0], drop: true }],
  revolver: [{ name: 'cylinder', drive: 'open', spin: { axis: 'x', angle: -1.5, pivot: [-0.008, -0.011] } }],
  smg: [{ name: 'charge', drive: 'charge', move: [-0.075, 0, 0] }, { name: 'mag', drive: 'mag', move: [0.012, -0.26, 0], drop: true }],
  compact: [{ name: 'bolt', drive: 'action', move: [-0.04, 0, 0] }, { name: 'charge', drive: 'charge', move: [-0.07, 0, 0] },
    { name: 'mag', drive: 'mag', move: [0.016, -0.2, 0], drop: true }],
  rimfire: [{ name: 'bolt', drive: 'action', move: [-0.035, 0, 0] }, { name: 'mag', drive: 'mag', move: [0, -0.07, 0], drop: true }],
  hunting: [{ name: 'bolt', drive: 'action', move: [-0.075, 0, 0], spin: { axis: 'x', angle: -1.15, pivot: [0.022, 0] }, split: 0.3 }],
  sniper: [{ name: 'bolt', drive: 'action', move: [-0.08, 0, 0], spin: { axis: 'x', angle: -1.15, pivot: [0.022, 0] }, split: 0.3 },
    { name: 'mag', drive: 'mag', move: [0, -0.12, 0], drop: true }],
  doublebarrel: [{ name: 'barrels', drive: 'open', spin: { axis: 'z', angle: -0.52, pivot: [0.07, -0.004] } }],
}).map(([id, list]) => [id, Object.freeze(list.map((p) => Object.freeze({ ...p, key: `${id}:${p.name}`, weapon: id })))])));
/** Every moving part's mesh key ('pistol:slide', ...). */
export const ARMORY_PART_KEYS = Object.freeze(Object.values(ARMORY_PARTS).flat().map((p) => p.key));

/**
 * A model as one merged geometry. `body`: without its moving parts (they are drawn on their
 * own); `part`: only that part ('slide', 'mag', ...).
 */
export function armoryModel(id, { body = false, part = null } = {}) {
  const m = new Mesher();
  if (!Object.hasOwn(models, id)) return m.build();
  const sink = new Mesher(); // what is left out goes here and is never built
  if (part) models[id](sink, (name) => (name === part ? m : sink));
  else if (body) models[id](m, () => sink);
  else models[id](m);
  return m.build();
}

// Keep the avatar's existing parent transform. In that frame the forward axis is -Y, and up is -Z.
const heldFrame = new THREE.Matrix4().set(0, 0, 1, 0, -1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 0, 1);
const heldInverse = heldFrame.clone().invert();

/**
 * The held mesh: firearms in the shouldered frame, hand-carried items as modelled (see HAND_GRIP).
 * `id` may be a part key ('pistol:slide'); `{body: true}` leaves out the moving parts.
 */
export function heldArmoryModel(id, { body = false } = {}) {
  const [weapon, name] = String(id).split(':');
  const g = name ? armoryModel(weapon, { part: name }) : armoryModel(weapon, { body: body && !!ARMORY_PARTS[weapon] });
  return ARMORY_STYLES[weapon]?.grip === 'hand' ? g : g.applyMatrix4(heldFrame);
}

const _pm = new THREE.Matrix4(), _pr = new THREE.Matrix4(), _pt = new THREE.Matrix4();

/** A moving part's offset at drive value `v` (0..1), as a matrix in the held frame, written into `target`. */
export function partMatrix(part, v, target = new THREE.Matrix4()) {
  const k = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
  const f1 = part.split ? Math.min(1, k / part.split) : k;
  const f2 = part.split ? Math.max(0, (k - part.split) / (1 - part.split)) : k;
  _pm.identity();
  const sp = part.spin;
  if (sp && f1 > 0) {
    const [a, b] = sp.pivot;
    if (sp.axis === 'x') {
      _pr.makeRotationX(sp.angle * f1);
      _pt.makeTranslation(0, a, b);
    } else {
      _pr.makeRotationZ(sp.angle * f1);
      _pt.makeTranslation(a, b, 0);
    }
    _pm.multiply(_pt).multiply(_pr).multiply(_pt.invert());
  }
  if (part.move && f2 > 0) _pm.premultiply(_pt.makeTranslation(part.move[0] * f2, part.move[1] * f2, part.move[2] * f2));
  return target.multiplyMatrices(heldFrame, _pm).multiply(heldInverse);
}

/**
 * Where a person's gun part sits now (people.js), from their gun state `s.gun` (combat-gun-motion
 * gunDrives) or, for others, from the reload alone. Null when the part is out of the gun.
 */
export function partPose(part, s, target) {
  const v = s?.gun ? s.gun[part.drive] ?? 0 : s?.reloadProgress > 0 && s.reloadProgress < 1 ? gunDrives(part.weapon, { reload: s.reloadProgress }, _drives)[part.drive] ?? 0 : 0;
  if (part.drop && v >= 1) return null;
  return partMatrix(part, v, target);
}
const _drives = {};

/**
 * A hand-carried item in the right forearm's frame (people.js: elbow at the origin, the forearm
 * along -Y, the fist round an axis along Z near y = -0.32). The item's +X leaves the fist on the
 * thumb side, tilted a little down the line of the forearm; its +Y faces back along the arm.
 */
export const HAND_GRIP = (() => {
  const a = 0.25;
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -Math.sin(a), -Math.cos(a)), new THREE.Vector3(0, Math.cos(a), -Math.sin(a)),
    new THREE.Vector3(1, 0, 0)).setPosition(-0.004, -0.318, -0.006);
})();

/** A named point of a model (ARMORY_POINTS) in the held frame, written into `target`. */
export function heldPoint(id, name, target = new THREE.Vector3()) {
  const p = ARMORY_POINTS[id]?.[name];
  if (!p) return target.set(NaN, NaN, NaN);
  return target.set(p[0], p[1], p[2]).applyMatrix4(heldFrame);
}
