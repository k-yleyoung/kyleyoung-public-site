// Original, solid decorative silhouettes for CTA. The shapes are shared by the store displays and avatars.
import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';

const shade = hex => new THREE.Color(hex).toArray();
const DARK = shade(0x242c35), GRAPHITE = shade(0x3d4851);
const SILVER = shade(0xb7c2bf), WOOD = shade(0x95633e), WALNUT = shade(0x5a3d32);

export const ARMORY_STYLES = Object.freeze({
  pistol: { offset: 0.51, colour: 0x50c9c3, dark: 0x267879 },
  shotgun: { offset: 0.27, colour: 0xe9a86e, dark: 0x9b4a37 },
  rifle: { offset: 0.28, colour: 0xb0c879, dark: 0x546b56 },
});

// Profile points describe a shape along +X with a flat, closed surface on both sides.
function profile(m, points, depth, face, edge) {
  const shape = points.map(([x, y]) => new THREE.Vector2(x, y));
  const index = THREE.ShapeUtils.triangulateShape(shape, []);
  const at = (i, z) => [points[i][0], points[i][1], z];
  const front = -depth / 2, rear = depth / 2;
  for (const [a, b, c] of index) {
    m.tri(at(a, front), at(b, front), at(c, front), face, [0, 0, -1]);
    m.tri(at(a, rear), at(b, rear), at(c, rear), face, [0, 0, 1]);
  }
  const order = THREE.ShapeUtils.isClockWise(shape) ? -1 : 1;
  for (let a = 0; a < points.length; a++) {
    const b = (a + 1) % points.length;
    const nx = (points[b][1] - points[a][1]) * order, ny = (points[a][0] - points[b][0]) * order;
    m.quad(at(a, front), at(b, front), at(b, rear), at(a, rear), edge, [nx, ny, 0]);
  }
}

function compact(m, accent, shell) {
  profile(m, [[-0.061, 0.037], [-0.031, 0.058], [0.153, 0.052], [0.198, 0.033], [0.198, -0.016],
    [0.149, -0.042], [0.044, -0.046], [0.016, -0.125], [-0.047, -0.133], [-0.060, -0.110]], 0.056, shell, DARK);
  profile(m, [[-0.052, 0.031], [-0.029, 0.050], [0.141, 0.043], [0.176, 0.024],
    [0.149, -0.005], [0.034, -0.014], [-0.024, 0.003]], 0.067, accent, GRAPHITE);
  profile(m, [[-0.054, -0.049], [0.008, -0.057], [-0.014, -0.118], [-0.049, -0.117]], 0.062, DARK, GRAPHITE);
  m.box(0.020, 0.035, 0.057, 0.187, 0.007, 0, SILVER);
  m.box(0.053, 0.008, 0.071, 0.084, 0.013, 0, SILVER, 0, 0, 0.06);
}

function field(m, accent, shell) {
  profile(m, [[-0.378, -0.014], [-0.312, 0.048], [-0.193, 0.071], [-0.101, 0.047], [0.560, 0.049],
    [0.589, 0.031], [0.583, -0.016], [0.433, -0.036], [0.138, -0.046], [0.013, -0.065],
    [-0.088, -0.045], [-0.223, -0.091], [-0.371, -0.072]], 0.064, shell, DARK);
  profile(m, [[-0.373, -0.014], [-0.290, 0.041], [-0.174, 0.046], [-0.090, 0.018],
    [-0.234, -0.076], [-0.352, -0.069]], 0.077, WOOD, WALNUT);
  profile(m, [[0.090, 0.033], [0.317, 0.055], [0.474, 0.039], [0.431, -0.017],
    [0.298, -0.040], [0.127, -0.035]], 0.089, WOOD, DARK);
  m.box(0.086, 0.018, 0.083, 0.012, 0.016, 0, accent);
  m.box(0.112, 0.013, 0.070, 0.398, 0.017, 0, accent, 0, 0, -0.05);
  m.box(0.025, 0.033, 0.065, 0.574, 0.015, 0, accent);
}

function range(m, accent, shell) {
  profile(m, [[-0.301, -0.030], [-0.244, 0.068], [-0.117, 0.062], [-0.065, 0.092], [0.152, 0.092],
    [0.218, 0.062], [0.511, 0.049], [0.552, 0.019], [0.537, -0.027], [0.385, -0.049], [0.170, -0.075],
    [0.069, -0.084], [0.038, -0.132], [-0.062, -0.131], [-0.098, -0.065], [-0.221, -0.079]], 0.072, shell, DARK);
  profile(m, [[-0.217, 0.045], [-0.099, 0.051], [-0.060, 0.075], [0.146, 0.077],
    [0.185, 0.046], [0.125, 0.014], [-0.094, -0.011], [-0.216, -0.043]], 0.087, GRAPHITE, DARK);
  profile(m, [[0.146, 0.042], [0.411, 0.040], [0.510, 0.021], [0.455, -0.022],
    [0.205, -0.046], [0.160, -0.014]], 0.087, accent, shell);
  for (let i = 0; i < 3; i++) m.box(0.023, 0.031, 0.093, 0.247 + 0.053 * i, -0.011 + i * 0.006, 0, DARK, 0, 0, -0.43);
  m.box(0.104, 0.013, 0.091, -0.090, 0.030, 0, accent);
  m.box(0.026, 0.037, 0.079, 0.529, 0.007, 0, SILVER);
}

const models = { pistol: compact, shotgun: field, rifle: range };

export function armoryModel(id) {
  const style = ARMORY_STYLES[id];
  const m = new Mesher();
  if (Object.hasOwn(models, id)) models[id](m, shade(style.colour), shade(style.dark));
  return m.build();
}

// Keep the avatar's existing parent transform. In that frame the forward axis is -Y, and up is -Z.
const heldFrame = new THREE.Matrix4().set(0, 0, 1, 0, -1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 0, 1);

export function heldArmoryModel(id) { return armoryModel(id).applyMatrix4(heldFrame); }
