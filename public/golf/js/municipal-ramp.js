// The flight system on the real Chillicothe Municipal Airport (CHT). The runway, taxiways, aprons and lights are part
// of the open world (airport-ground-*.js, airport-buildings-*.js); this module puts the air-show flights on them:
// takeoffs and landings on runway 32, N5807R taxiing out of its hangar bay, and the visiting fleet parked on the apron.
import * as THREE from 'three';
import { rampServiceMesh } from './municipal-flight.js';
import { Mesher } from './vehicles-view.js';
import { aircraft, disposeAircraft, FLEET, prepare } from './airshow-fleet.js';
import { clearMaterial, sunSlant } from './aircraft-skin.js';
import { SHADOWS } from './aircraft-designs.js';
import { renderModel } from './garage-renderer.js';
import { FAMILY_HANGAR, FAMILY_PLANE, RUNWAY, STANDS, TAXI_OUT, runwayFrame, runwayLevel } from './airport-ground-layout.js';

const { clamp, damp, smoothstep } = THREE.MathUtils;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Runway 32 in the takeoff direction: from the RWY 32 threshold toward RWY 14 (true heading 323.6). */
const RUNWAY_32 = runwayFrame('32', '14');
/** The takeoff roll starts on the centreline 45 m past the RWY 32 threshold, at u = -793 m (see airshow-pilot.js). */
const ROLL_START = 45;
const [fieldX, fieldZ] = RUNWAY_32.at(ROLL_START + 793);
/**
 * The flight reference on runway 32: distances along the takeoff heading (u) and to the pilot's right (side) are
 * measured from (x, z). Airborne altitudes are measured from y; on the ground they ride the surveyed terrain.
 */
export const FIELD = { x: fieldX, y: 258, z: fieldZ, heading: RUNWAY_32.heading, elevation: 238.75 };
const DIR = [Math.sin(FIELD.heading), -Math.cos(FIELD.heading)],
  RIGHT = [Math.cos(FIELD.heading), Math.sin(FIELD.heading)];
/** World position u metres along the runway 32 heading from FIELD, side metres to the pilot's right. */
export function fieldAt(u, side = 0) {
  return { x: FIELD.x + DIR[0] * u + RIGHT[0] * side, z: FIELD.z + DIR[1] * u + RIGHT[1] * side };
}
/** Distance of a position along the runway 32 heading from FIELD. */
export const fieldAlong = (f) => (f.x - FIELD.x) * DIR[0] + (f.z - FIELD.z) * DIR[1];
/** Move a position d metres along the runway 32 heading. */
export function fieldMove(f, d) {
  f.x += DIR[0] * d;
  f.z += DIR[1] * d;
  return f;
}
/**
 * Height that a flight's altitude is added to: the ground under the wheels (groundAt, else the runway profile) while
 * rolling, easing to the FIELD datum by the time the plane is 78 m up. A hand-flown aircraft in the air knows its own
 * height above sea level (flight-model.js f.y).
 */
export function fieldLevel(f, groundAt) {
  if (f.y != null) return f.y - f.altitude;
  const ground = groundLevel(f.x, f.z, groundAt);
  return ground + (FIELD.y - ground) * smoothstep(f.altitude, 0, 78);
}
/** Top of the paving under (x, z): surveyed terrain from groundAt, else the runway profile. */
export function groundLevel(x, z, groundAt) {
  const terrain = groundAt?.(x, z);
  return (Number.isFinite(terrain) ? terrain : runwayLevel(x, z)) + 0.07;
}

// N5807R's taxi route, smoothed and sampled every metre: position and heading by distance.
const ROUTE = (() => {
  const curve = new THREE.CatmullRomCurve3(TAXI_OUT.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  curve.arcLengthDivisions = 4000;
  const n = Math.ceil(curve.getLength()),
    points = curve.getSpacedPoints(n);
  const x = new Float64Array(n + 1),
    z = new Float64Array(n + 1),
    h = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) {
    x[i] = points[i].x;
    z[i] = points[i].z;
  }
  for (let i = 0; i <= n; i++) {
    const a = points[Math.max(0, i - 1)],
      b = points[Math.min(n, i + 1)];
    h[i] = Math.atan2(b.x - a.x, -(b.z - a.z));
  }
  h[n] = FIELD.heading;
  return { x, z, h, n, length: curve.getLength() };
})();
export const TAXI_LENGTH = ROUTE.length;
/** Flight state for N5807R in its bay, engine off; the chase camera starts in front of the hangar. */
export function taxiStart() {
  return { phase: 'start', startT: 0, engine: 0, angle: 0.37, taxi: 0, x: ROUTE.x[0], z: ROUTE.z[0], heading: ROUTE.h[0], speed: 0, power: 0, orbit: Math.PI * 0.86, orbitHold: 5.5 };
}
/**
 * Engine start in the bay (seconds from boarding): master and beacon on, the starter cranks the propeller through its
 * compressions (about 2.5 turns a second, slowing on each stroke), the engine catches with a cough of exhaust, runs up
 * and settles to a fast idle, then the taxi begins. `engine` goes 0 to 1 from the catch to idle.
 */
export const ENGINE_START = { crank: 0.5, catch: 2.0, idle: 3.1, done: 4.3 };
export function engineStart(f, dt) {
  const t = (f.startT = (f.startT ?? 0) + dt), S = ENGINE_START;
  let spin = 0;
  if (t >= S.crank && t < S.catch) {
    f.engine = 0;
    spin = 15.5 * (0.55 + 0.45 * Math.abs(Math.cos(f.angle))); // a two-blade prop slows over each compression
  } else if (t >= S.catch) {
    // a couple of stumbles as the first cylinders fire, then a clean run-up
    const k = smoothstep(t, S.catch, S.idle);
    f.engine = clamp(0.18 + 0.82 * k - 0.16 * Math.max(0, Math.sin((t - S.catch) * 17)) * (1 - k), 0.04, 1);
    spin = 16 + 56 * f.engine;
  }
  const want = t < S.catch ? 0 : t < S.idle ? 0.34 : 0.14;
  f.power = damp(f.power ?? 0, want, t < S.idle ? 5 : 2.4, dt);
  f.angle = ((f.angle ?? 0) + spin * dt) % (Math.PI * 2);
  if (t >= S.done) Object.assign(f, { phase: 'taxi', engine: 1 });
  return f;
}
/** Assisted taxi along the route (W faster, S slower); slows for the turns and lines up on runway 32. */
export function taxi(f, dt, throttle = 0) {
  const step = ROUTE.length / ROUTE.n,
    i = Math.min(ROUTE.n, Math.floor(f.taxi / step)),
    ahead = Math.min(ROUTE.n, i + Math.round(16 / step));
  let bend = 0;
  for (let k = i; k < ahead; k++) bend = Math.max(bend, Math.abs(wrap(ROUTE.h[k + 1] - ROUTE.h[i])));
  const want = 7.5 + 4 * Math.max(0, throttle) - 4.5 * Math.max(0, -throttle);
  const limit = Math.min(want, 11.5 - 8.5 * smoothstep(bend, 0.2, 1.1), 3.5 + (ROUTE.length - f.taxi) * 0.4);
  f.speed = damp(f.speed, clamp(limit, 1.5, 11.5), 1.1, dt);
  f.taxi = Math.min(ROUTE.length, f.taxi + f.speed * dt);
  const u = Math.min(ROUTE.n - 1e-6, f.taxi / step),
    k = Math.floor(u),
    t = u - k;
  f.x = ROUTE.x[k] + (ROUTE.x[k + 1] - ROUTE.x[k]) * t;
  f.z = ROUTE.z[k] + (ROUTE.z[k + 1] - ROUTE.z[k]) * t;
  f.heading = wrap(ROUTE.h[k] + wrap(ROUTE.h[k + 1] - ROUTE.h[k]) * t);
  f.power = damp(f.power, 0.16 + 0.03 * f.speed, 2, dt);
  // the chase camera waits in front of the hangar until the plane has turned onto the taxilane (behind it, it would sit in the roof)
  if (f.taxi < 22) f.orbitHold = Math.max(f.orbitHold ?? 0, 1.2);
  if (f.taxi >= ROUTE.length) Object.assign(f, fieldAt(-793, 0), { phase: 'roll', heading: FIELD.heading });
  return f;
}

/**
 * Optional landing assist on final: with no steering input it slides the plane back to the centre stripe, quick
 * enough to settle before the flare locks the line (ease, 1 far out to 0 at contact). Returns the steer to use.
 */
export function landingAssist(f, steer, ease) {
  if (!f.assist || Math.abs(steer) > 0.05) return steer;
  const want = clamp(-(f.side ?? 0) * 0.75, -7, 7);
  return clamp(want / (8 * Math.max(ease, 0.25)), -1, 1);
}

const RUNWAY_14 = runwayFrame('14', '32');
/**
 * Where a free-flying plane meets runway 14/32: `{ along, offset, aligned }` when (x, z) is on the paving (offset from
 * the centreline in metres, aligned when the heading is within 25 degrees of either runway direction), else null.
 */
export function onRunway(x, z, heading) {
  const [u, t] = RUNWAY_14.local(x, z);
  if (u < 0 || u > RUNWAY_14.length || Math.abs(t) > RUNWAY.width / 2) return null;
  const off = Math.abs(wrap(heading - RUNWAY_14.heading));
  return { along: u, offset: t, aligned: Math.min(off, Math.PI - off) < 0.44 };
}

export { FAMILY_PLANE };
const PARKED = FAMILY_HANGAR.parked,
  NOSE = (FAMILY_HANGAR.heading * Math.PI) / 180;
/** Where the player boards N5807R: beside the pilot's door on the left, 1.7 m out from the fuselage. */
export const BOARDING = [PARKED[0] - Math.cos(NOSE) * 1.7 + Math.sin(NOSE) * 0.4, PARKED[1] - Math.sin(NOSE) * 1.7 - Math.cos(NOSE) * 0.4];
/** The interact candidate at N5807R's door, when the airport is on the map and the player is beside the plane. */
export function boardingCandidate(p, world) {
  if (Math.abs(p.x - PARKED[0]) > 9 || Math.abs(p.z - PARKED[1]) > 9 || !world?.inBounds?.(PARKED[0], PARKED[1])) return null;
  return { kind: 'plane', id: 'N5807R', x: BOARDING[0], z: BOARDING[1], reach: 2.4, label: 'Fly N5807R' };
}

const grey = [0.32, 0.342, 0.33],
  dark = [0.084, 0.09, 0.099],
  grass = [0.166, 0.24, 0.076],
  white = [0.87, 0.83, 0.724],
  navy = [0.043, 0.093, 0.147],
  safety = [0.96, 0.483, 0.042];
function hangar(m, x, z, w, h, d, open = false) {
  const l = x - w / 2,
    r = x + w / 2,
    front = z + d / 2;
  for (const s of [-1, 1]) {
    m.box(0.26, h, d, x + (s * w) / 2, h / 2, z, grey);
    m.box(w * 0.524, 0.252, d + 1.4, x + s * w * 0.25, h + w * 0.044, z, navy, 0, 0, -s * 0.166);
    m.box(0.35, 1.06, d, x + (s * w) / 2, 0.53, z, navy);
    for (let j = 0; j < d - 2; j += 2) m.box(0.36, h, 0.108, x + (s * w) / 2, h / 2, z - d / 2 + j, white);
  }
  m.box(w, h, 0.32, x, h / 2, z - d / 2, grey);
  m.tri([l, h, front], [r, h, front], [x, h + w * 0.084, front], white, [0, 0, 1]);
  m.tri([l, h, z - d / 2], [r, h, z - d / 2], [x, h + w * 0.084, z - d / 2], grey, [0, 0, 1]);
  m.box(w, 0.39, 0.35, x, h - 0.19, front, navy);
  const doorH = open ? 0.14 * h : h - 0.4;
  m.box(w, doorH, 0.2, x, h - doorH * 0.5 - 0.38, front, white);
  for (let i = l + 0.5; i < r; i += 0.64)
    m.box(0.052, doorH, 0.024, i, h - doorH * 0.5 - 0.38, front + 0.104, grey);
  m.box(w, 0.42, 0.23, x, h - doorH + 0.017, front, navy);
  for (const i of [l, r]) {
    m.box(0.837, h, 0.547, i, h * 0.5, front, white);
    m.beam([i, 0.01, front + 0.604], [i, 1.214, front + 0.604], 0.118, 0.118, safety, 10);
    m.box(0.479, 0.196, 0.441, i, h - 0.743, front + 0.338, navy);
  }
}
// An open bay for the family airplane, used by the aircraft preview.
function familyHangar(m, x, z) {
  const red = [0.43, 0.047, 0.04],
    sand = [0.62, 0.541, 0.4],
    alum = [0.545, 0.579, 0.568];
  hangar(m, x, z, 17, 5.36, 18, true);
  m.box(16.77, 0.254, 0.2, x, 1.34, z - 8.802, navy);
  for (const s of [-1, 1]) {
    for (let j = -7; j < 9; j += 2) {
      m.box(0.142, 5.19, 0.127, x + s * 8.25, 2.6, z + j, alum);
      m.beam([x + s * 8.16, 0.4, z + j], [x + s * 8.16, 4.75, z + j + 1.89], 0.025, 0.025, grey, 5);
    }
    for (let j = 0; j < 4; j++) {
      m.box(2.27, 0.046, 0.261, x + s * 3.83, 4.24, z - 6 + j * 3.81, white);
      m.box(0.953, 1.046, 0.135, x + s * (1.62 + j * 1.24), 2.846, z - 8.744, navy);
      m.box(0.871, 0.977, 0.041, x + s * (1.62 + j * 1.24), 2.846, z - 8.625, [0.462, 0.692, 0.786]);
    }
    m.box(0.074, 0.01, 13, x + s * 6.14, 0.017, z + 3, safety);
    for (const u of [1, 5]) {
      m.box(1.79, 0.127, 0.693, x + s * (2.916 + u), 0.891, z - 7.611, sand);
      for (const v of [-0.711, 0.711]) m.box(0.077, 0.898, 0.42, x + s * (2.916 + u) + v, 0.45, z - 7.61, navy);
    }
    for (let i = 0; i < 3; i++) {
      m.box(0.884, 0.825, 0.513, x + s * 7.287, 0.49, z + 2.371 + i * 0.871, i === 2 ? navy : red);
      for (let n = 0; n < 5; n++)
        m.box(0.021, 0.031, 0.254, x + s * 6.835, 0.22 + n * 0.139, z + 2.371 + i * 0.871, alum);
    }
  }
  for (let i = -7; i <= 7; i += 2) m.box(0.12, 4.91, 0.17, x + i, 2.47, z - 8.726, alum);
  for (let i = 0; i < 4; i++) {
    m.box(16.63, 0.127, 0.122, x, 4.633, z - 6 + i * 3.81, grey);
    const v = z - 6 + i * 3.81;
    m.box(16.66, 0.087, 0.098, x, 5.21, v, alum);
    for (let j = 0; j < 14; j++) {
      const u = x - 8 + j * 1.13;
      m.beam([u, 4.671, v], [u + 0.565, 5.21, v], 0.033, 0.033, alum);
      m.beam([u + 1.13, 4.671, v], [u + 0.565, 5.21, v], 0.033, 0.033, alum);
    }
  }
  for (const s of [-1, 1]) {
    const a = x + s * 7.078,
      b = z + 7.7;
    m.box(0.48, 0.051, 0.48, a, 0.036, b, navy);
    m.beam([a, 0.046, b], [a, 0.731, b], 0.224, 0.034, safety, 10);
    m.beam([a, 0.346, b], [a, 0.477, b], 0.149, 0.11, white, 10);
  }
  m.box(16.62, 0.022, 17.65, x, 0.002, z, [0.192, 0.195, 0.188]);
}

function ground(m) {
  const w = 113;
  m.box(2 * w, 0.24, 220, 0, -0.121, -127, grey);
  for (let i = -w; i < w; i += 9) m.box(0.034, 0.009, 211, i, 0.004, -127, dark);
  for (let i = -226; i < -19; i += 9) m.box(w * 2, 0.01, 0.032, 0, 0.004, i, dark);
  m.box(w * 1.98, 0.017, 0.252, 0, 0.014, -49, safety);
  for (let x = -w + 10; x < w; x += 39) {
    m.box(0.19, 0.015, 53, x, 0.013, -76, safety);
    m.box(12, 0.015, 0.181, x, 0.013, -102, safety);
  }
}
const flat = new Map();
/** One type's shadow outlines (aircraft-designs.js) with their left halves: rows of height, rounding, four corners. */
function outlines(id) {
  if (!flat.has(id)) {
    const { mid, both } = SHADOWS[id];
    flat.set(id, [...mid, ...both.flatMap((r) => [r, r.map((v, i) => (i > 1 && i % 2 === 0 ? -v : v))])]);
  }
  return flat.get(id);
}
let pad = null;
/** The soft shadow under an aircraft: one flat patch of ground on which the shader draws its outlines (aircraft-skin.js). */
export function shadow(model) {
  if (!pad) {
    pad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    pad.setAttribute('aPaint', new THREE.BufferAttribute(new Uint8Array(16), 4));
    pad.setAttribute('aSkin', new THREE.BufferAttribute(new Uint8Array([3, 0, 0, 255, 3, 0, 0, 255, 3, 0, 0, 255, 3, 0, 0, 255]), 4));
    pad.userData.shared = true;
  }
  const material = clearMaterial(model.state, { shade: true });
  Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const mesh = new THREE.Mesh(pad, material);
  mesh.name = `${model.spec.name} on the ground`;
  mesh.matrixAutoUpdate = false;
  return mesh;
}
const corner = new THREE.Vector3();
/** Lay the shadow of a model where it falls on ground at `level` (sloping by `slope` metres per metre east and south). */
export function project(shade, model, level, slope = null) {
  const { root, spec } = model, u = shade.material.uniforms, out = u.uShapes.value, rows = outlines(spec.id), [sx, sz] = sunSlant();
  root.updateMatrix();
  const { x: cx, z: cz } = root.position, gx = slope?.[0] ?? 0, gz = slope?.[1] ?? 0, k = root.scale.x;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  out.fill(0);
  rows.forEach((r, i) => {
    let mean = 0;
    for (let c = 0; c < 4; c++) {
      corner.set(r[2 + c * 2], r[0], r[3 + c * 2]).applyMatrix4(root.matrix);
      const h = Math.max(0, corner.y - level - gx * (corner.x - cx) - gz * (corner.z - cz)), x = corner.x + sx * h, z = corner.z + sz * h, wide = 0.6 + h * 0.75;
      out[i * 12 + c * 2] = x; out[i * 12 + c * 2 + 1] = z;
      mean += h / 4;
      x0 = Math.min(x0, x - wide, corner.x - wide); x1 = Math.max(x1, x + wide, corner.x + wide);
      z0 = Math.min(z0, z - wide, corner.z - wide); z1 = Math.max(z1, z + wide, corner.z + wide);
    }
    out[i * 12 + 8] = r[1] * k; out[i * 12 + 9] = mean; out[i * 12 + 11] = 1;
  });
  u.uShade.value.set(1, sx, sz);
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
  shade.matrix.set(hx, 0, 0, mx, gx * hx, 1, gz * hz, level + 0.03 + gx * (mx - cx) + gz * (mz - cz), 0, 0, hz, mz, 0, 0, 0, 1);
  shade.matrixWorldNeedsUpdate = true;
}
/**
 * The visiting air-show fleet parked at its stands on the real apron and turf runway (airport-ground-layout.js STANDS),
 * leaving out the aircraft being flown. N5807R stays in its bay in the open world. groundAt(x, z) gives terrain heights.
 */
export function municipalField(chosen, groundAt) {
  const group = new THREE.Group();
  group.name = 'Air-show visitors';
  for (const spec of FLEET) {
    const stand = STANDS[spec.id];
    if (spec === chosen || !stand) continue;
    const [x, z, nose] = stand,
      terrain = groundAt?.(x, z),
      y = (Number.isFinite(terrain) ? terrain : runwayLevel(x, z)) + 0.045;
    const plane = aircraft(spec, true),
      shade = shadow(plane);
    plane.root.rotation.y = -(nose * Math.PI) / 180;
    plane.root.position.set(x, y, z);
    if (spec.id === 'jumbo') {
      plane.root.add(rampServiceMesh(plane));
    }
    project(shade, plane, y);
    group.add(plane.root, shade);
  }
  return group;
}

export function previewAircraft(canvas, index, spec) {
  const scene = new THREE.Scene(),
    plane = aircraft(spec, true, { studio: true });
  scene.background = new THREE.Color(0xacd3ee);
  scene.fog = new THREE.FogExp2(0xd8e6f1, 0.0028);
  const sun = new THREE.DirectionalLight(0xfff0d9, 2.26);
  sun.position.set(-3, 5, -4);
  const m = new Mesher(),
    size = spec.span;
  ground(m);
  const side = index === 0 || index === 1 ? -1 : 1;
  if (index === 4) familyHangar(m, 0, -100);
  else if (spec.id === 'jumbo' && index === 0) {
    plane.root.add(rampServiceMesh(plane));
  }
  if (index !== 4)
    for (const i of [-1, 0, 1])
      hangar(
        m,
        i * (size * 1.22 + 8),
        -100 - side * size * 1.683,
        size * 1.204,
        size * 0.32 + 1.86,
        size * 0.95,
        i === 0
      );
  m.box(2200, 0.1, 2200, 0, -0.277, -100, grass);
  const shade = shadow(plane);
  plane.root.position.z = -100;
  if (index === 4) {
    plane.root.rotation.y = -Math.PI + 0.282;
    plane.root.position.set(0, 0.015, -97.65);
    sun.position.set(-1.4, 3.6, 6.21);
  }
  project(shade, plane, 0);
  scene.add(
    plane.root,
    shade,
    new THREE.Mesh(m.build(), new THREE.MeshLambertMaterial({ vertexColors: true })),
    sun,
    new THREE.HemisphereLight(0xe4f1ff, 0xddc59d, 1.75)
  );
  const camera = new THREE.PerspectiveCamera(23, canvas.width / canvas.height, 0.1, 1800);
  const b = plane.body.geometry.boundingBox;
  const centre = new THREE.Vector3(0, b.max.y * 0.478, (b.max.z + b.min.z) / 2 - 100);
  const dir = [
    [-0.81, 0.235, -0.86],
    [-1, 0.09, 0],
    [-0.373, 1.39, 0.62],
    [0.788, 0.133, 0.74],
    [0, 0, 1],
  ][index];
  // Fit all vertices to the preview at the requested angle, including the wing tips.
  camera.position.copy(centre);
  camera.lookAt(centre.clone().sub(new THREE.Vector3(...dir)));
  const inv = camera.quaternion.clone().invert(),
    p = new THREE.Vector3(),
    pos = plane.body.geometry.attributes.position;
  const slope = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  let range = 0;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).add(plane.root.position).sub(centre).applyQuaternion(inv);
    range = Math.max(range, p.z + (Math.max(Math.abs(p.y), Math.abs(p.x) / camera.aspect) * 1.125) / slope);
  }
  camera.position.addScaledVector(new THREE.Vector3(...dir).normalize(), range);
  if (index === 4) {
    camera.position.set(2.18, 1.672, -82.359);
    camera.lookAt(0, 1.899, -98);
  }
  // one still, drawn as soon as the near model is there
  let closed = false, cancel = null;
  plane.update(0, 0, 0, true);
  plane.rig.write();
  plane.body.onBeforeRender = () => {};
  const draw = () => {
    if (closed) return;
    if (!prepare(spec.id, 2)) return void setTimeout(draw, 30);
    plane.detail(2);
    plane.rig.write();
    cancel = renderModel(canvas, scene, camera, { shaders: true });
  };
  draw();
  return () => {
    closed = true;
    cancel?.();
    disposeAircraft(scene);
  };
}
