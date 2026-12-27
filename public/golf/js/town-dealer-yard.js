// Randy’s Auto Sales as the June 2026 street photos show it (N Washington St, photo-index 2245 and 2247): a gravel
// lot with portable display sheds along the north side (grey with a red roof and white X doors, white with a blue
// metal roof, an open timber lean-to, a stained wood one), plus what the in-game note promises: a pole sign by the
// street, a small sales office with Randy beside it, and pennants. Drawn in code (real business signs are allowed;
// no photo pixels). The sheds and the office are solid to walkers, cars and the camera (custom building records, as
// local-wtc.js registers its towers), and nothing here touches the sales desk spot or the cars on the lot.
import * as THREE from 'three';
import { mergeGeometries } from './scenery.js';

/** Randy: grey hair, red dealership polo, khakis (people.js LOOKS indices: skin, top, bottom, hair). */
export const RANDY_LOOK = [0, 1, 3, 4];

const C = {
  greyWall: 0x8f8f86, redRoof: 0x8e3a33, trim: 0xf1efe6, whiteWall: 0xe9e8e2, blueRoof: 0x34507a, wood: 0xa8683a,
  greyRoof: 0x6f7378, timber: 0x9a6b42, officeWall: 0xd8cdb3, officeRoof: 0x4e5257, door: 0x5d4a3a, glass: 0x2b3640,
  post: 0x7d8184, step: 0x8a8a84, rope: 0x30302c,
};

/**
 * The yard plan in world metres from the lot outline (town-dealer-lot.js: the vacated lot, west edge on the street).
 * Pure: no three.js, so the tests can check it against the desk and the cars.
 */
export function yardPlan(poly) {
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const shed = (kind, xa, length, depth = 2.5) => ({ kind, x: xa, z: z0 + 1.0, length, depth });
  const sheds = [
    shed('grey', x0 + 5.0, 3.6),
    shed('white', x0 + 9.3, 3.6),
    shed('leanto', x0 + 13.6, 3.4),
    shed('wood', x0 + 17.6, Math.min(2.6, x1 - 0.4 - (x0 + 17.6))),
  ];
  // The office stands just north-east of the sales desk with its door to the street; Randy waits at its corner.
  const office = { x: x0 + 6.3, z: z0 + 9.0, length: 2.8, depth: 4.0 };
  return {
    bounds: [x0, z0, x1, z1],
    sheds,
    office,
    sign: { x: x0 + 0.7, z: z0 + 0.9, width: 3.4 },
    randy: { x: office.x + 0.35, z: office.z + office.depth + 0.95 },
    // Where a customer pulls in: straight off the street, clear of the desk, the stock and the demonstrators east of it.
    bay: { x: x0 + 0.6, z: office.z + office.depth / 2 + 2.6 },
    // Cars for sale beyond the two on the floor (town-life.js): nose to the street, clear of the desk and sheds.
    stock: [
      { kind: 'coupe', x: x0 + 4.0, z: z1 - 3.4 },
      { kind: 'rally', x: x1 - 3.4, z: z0 + 9.0 },
      { kind: 'vesper', x: x1 - 3.4, z: z0 + 16.6 },
    ],
    // Three motorcycles side by side on their stands, in front of the sheds.
    bikes: ['cruiser', 'standard', 'sportbike'].map((kind, i) => ({ kind, x: x0 + 2.7, z: z0 + 5.6 + 1.6 * i })),
  };
}

/** Outline rectangles [x0, z0, x1, z1] of what stands solid on the lot. */
export function yardSolids(plan) {
  const out = plan.sheds.map((s) => ({ id: `lot:dealer:${s.kind}`, rect: [s.x, s.z, s.x + s.length, s.z + s.depth], height: s.kind === 'leanto' ? 2.7 : 2.9 }));
  const o = plan.office;
  out.push({ id: 'lot:dealer:office', rect: [o.x, o.z, o.x + o.length, o.z + o.depth], height: 3.1 });
  const s = plan.sign;
  for (const dx of [0, s.width]) out.push({ id: 'lot:dealer:sign', rect: [s.x + dx - 0.12, s.z - 0.12, s.x + dx + 0.12, s.z + 0.12], height: 5.2 });
  return out;
}

/** True when a circle of `radius` at (x, z) overlaps a solid. */
export function yardBlocked(solids, x, z, radius = 0) {
  for (const { rect: [a, b, c, d] } of solids) {
    const dx = Math.max(a - x, 0, x - c), dz = Math.max(b - z, 0, z - d);
    if (dx * dx + dz * dz < radius * radius || (dx === 0 && dz === 0)) return true;
  }
  return false;
}

// ---------------------------------------------------------------- drawing

const tmpColor = new THREE.Color();
function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  tmpColor.setHex(color);
  const n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = tmpColor.r; arr[i * 3 + 1] = tmpColor.g; arr[i * 3 + 2] = tmpColor.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(name)) g.deleteAttribute(name);
  return g;
}

/** A box (w along x, h up, d along z) with its base centre at (x, y, z), turned by rx/ry/rz. */
function box(parts, w, h, d, x, y, z, color, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2, 0);
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  parts.push(colored(g, color));
}

/** A gable end triangle prism along x from xa to xb over a depth d centred on z, from height y up `rise`. */
function gable(parts, xa, xb, z, d, y, rise, color) {
  const g = new THREE.BufferGeometry();
  const h = d / 2;
  const v = [
    [xa, y, z - h], [xa, y, z + h], [xa, y + rise, z],
    [xb, y, z - h], [xb, y, z + h], [xb, y + rise, z],
  ];
  const tri = [[0, 1, 2], [3, 5, 4], [0, 2, 5], [0, 5, 3], [1, 4, 5], [1, 5, 2]];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tri.flat().flatMap((i) => v[i])), 3));
  g.computeVertexNormals();
  parts.push(colored(g, color));
}

/** A pitched roof over x from xa to xb (ridge along x), eaves at height y, `rise` to the ridge. */
function roof(parts, xa, xb, z, d, y, rise, color, over = 0.18) {
  const half = d / 2, pitch = Math.atan2(rise, half), slope = Math.hypot(half, rise) + over;
  for (const side of [-1, 1]) {
    const g = new THREE.BoxGeometry(xb - xa + over * 2, 0.06, slope);
    g.applyMatrix4(new THREE.Matrix4().makeRotationX(side * pitch));
    g.translate((xa + xb) / 2, y + rise / 2 + 0.03, z + side * (half / 2));
    parts.push(colored(g, color));
  }
}

/** Double barn doors with the white X trim on the west gable face at x. */
function barnDoors(parts, x, y, z, color, trim) {
  const w = 1.5, h = 1.85, t = 0.05;
  box(parts, t, h, w, x - t / 2, y, z, color);
  box(parts, t + 0.02, 0.08, w + 0.08, x - t, y + h - 0.04, z, trim);
  box(parts, t + 0.02, 0.08, w + 0.08, x - t, y, z, trim);
  for (const dz of [-w / 2, 0, w / 2]) box(parts, t + 0.02, h, 0.07, x - t, y, z + dz, trim);
  const leaf = w / 2, diag = Math.hypot(leaf, h - 0.1), ang = Math.atan2(h - 0.1, leaf);
  for (const c of [-leaf / 2, leaf / 2]) for (const s of [1, -1]) {
    const g = new THREE.BoxGeometry(0.05, 0.07, diag);
    g.applyMatrix4(new THREE.Matrix4().makeRotationX(s * ang));
    g.translate(x - t - 0.01, y + h / 2, z + c);
    parts.push(colored(g, trim));
  }
}

function windowFrame(parts, x, y, z, faceX, trim) {
  // a small window on a north/south side wall (faceX false) or a west wall (faceX true)
  if (faceX) {
    box(parts, 0.06, 0.62, 0.82, x, y, z, trim);
    box(parts, 0.07, 0.5, 0.7, x - 0.01, y + 0.06, z, C.glass);
  } else {
    box(parts, 0.82, 0.62, 0.06, x, y, z, trim);
    box(parts, 0.7, 0.5, 0.07, x, y + 0.06, z - 0.01, C.glass);
  }
}

function drawShed(parts, s, ground) {
  const { x, z, length: L, depth: D } = s, cz = z + D / 2, y = ground(x + L / 2, cz);
  const wall = 2.0, rise = 0.75;
  const scheme = { grey: [C.greyWall, C.redRoof], white: [C.whiteWall, C.blueRoof], wood: [C.wood, C.greyRoof], leanto: [C.timber, C.greyRoof] }[s.kind];
  if (s.kind === 'leanto') {
    // an open timber pavilion: four posts, a back knee wall and a shed roof falling to the back
    for (const [px, pz] of [[x + 0.1, z + 0.1], [x + L - 0.1, z + 0.1], [x + 0.1, z + D - 0.1], [x + L - 0.1, z + D - 0.1]]) box(parts, 0.15, 2.3, 0.15, px, y, pz, C.timber);
    box(parts, L, 1.0, 0.1, x + L / 2, y, z + 0.05, C.wood);
    box(parts, 0.1, 1.0, D, x + L - 0.05, y, cz, C.wood);
    box(parts, L, 0.14, 0.18, x + L / 2, y + 2.2, z + D - 0.1, C.timber);
    box(parts, L + 0.4, 0.06, D + 0.4, x + L / 2, y + 2.42, cz, scheme[1], Math.atan2(0.35, D));
    box(parts, L, 0.08, D, x + L / 2, y, cz, 0x6c5a45);
    return;
  }
  box(parts, L, wall, D, x + L / 2, y, cz, scheme[0]);
  gable(parts, x, x + L, cz, D, y + wall, rise, scheme[0]);
  roof(parts, x, x + L, cz, D, y + wall, rise, scheme[1]);
  // corner trim
  for (const [px, pz] of [[x, z], [x + L, z], [x, z + D], [x + L, z + D]]) box(parts, 0.09, wall, 0.09, px, y, pz, C.trim);
  barnDoors(parts, x, y + 0.08, cz, s.kind === 'wood' ? C.wood : scheme[0], C.trim);
  if (s.kind === 'grey' || s.kind === 'white') windowFrame(parts, x + L / 2, y + 1.1, z + D + 0.03, false, C.trim);
  box(parts, L + 0.1, 0.1, D + 0.1, x + L / 2, y - 0.02, cz, 0x5f5a50); // skids
}

function drawOffice(parts, o, ground) {
  const { x, z, length: L, depth: D } = o, cz = z + D / 2, y = ground(x + L / 2, cz) + 0.25;
  box(parts, L + 0.1, 0.27, D + 0.1, x + L / 2, y - 0.27, cz, 0x6e6a62); // blocks
  box(parts, L, 2.4, D, x + L / 2, y, cz, C.officeWall);
  box(parts, L + 0.4, 0.12, D + 0.5, x + L / 2, y + 2.4, cz, C.officeRoof, 0, 0, -Math.atan2(0.25, L)); // low shed roof
  box(parts, 0.06, 2.0, 0.9, x - 0.03, y, z + D - 0.9, C.door); // door at the south end of the street wall
  box(parts, 0.07, 0.08, 1.04, x - 0.04, y + 2.0, z + D - 0.9, C.trim);
  windowFrame(parts, x - 0.03, y + 1.0, z + 1.2, true, C.trim);
  windowFrame(parts, x + L / 2, y + 1.0, z + D + 0.03, false, C.trim);
  box(parts, 0.9, 0.18, 1.2, x - 0.45, y - 0.25, z + D - 0.9, C.step); // step
  // A wall unit and the window AC on the north side.
  box(parts, 0.6, 0.4, 0.45, x + L / 2, y + 1.2, z - 0.22, 0xcfd2cf);
}

function signTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 216;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f5f2e8';
  ctx.fillRect(0, 0, 512, 216);
  ctx.fillStyle = '#b8261f';
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillRect(0, 194, 512, 22);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b8261f';
  ctx.font = '900 76px Impact, "Arial Black", system-ui, sans-serif';
  ctx.fillText('RANDY’S', 256, 98);
  ctx.fillStyle = '#1d2f55';
  ctx.font = '800 44px "Arial Black", system-ui, sans-serif';
  ctx.fillText('AUTO SALES', 256, 148);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('USED CARS · TEST DRIVES', 256, 182);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function officeSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1d2f55';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#f5f2e8';
  ctx.textAlign = 'center';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText('OFFICE', 128, 45);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function gravelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#a9a294';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1400; i++) {
    const k = 130 + Math.floor(rnd() * 80);
    ctx.fillStyle = `rgb(${k},${k - 6},${k - 16})`;
    ctx.fillRect(Math.floor(rnd() * 128), Math.floor(rnd() * 128), 1 + Math.floor(rnd() * 2), 1 + Math.floor(rnd() * 2));
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Pennants on a line from a to b (each [x, y, z]): alternating red, yellow, blue and white flags. */
function pennants(parts, a, b) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.floor(len / 0.55));
  const colors = [0xc8302a, 0xf0c23a, 0x2f5fb0, 0xf2f0ea];
  for (let i = 0; i < n; i++) {
    const t0 = (i + 0.1) / n, t1 = (i + 0.9) / n, tm = (i + 0.5) / n;
    const sag = (t) => 0.45 * 4 * t * (1 - t);
    const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag(t), a[2] + (b[2] - a[2]) * t];
    const p0 = at(t0), p1 = at(t1), pm = at(tm);
    const g = new THREE.BufferGeometry();
    const tip = [pm[0], pm[1] - 0.32, pm[2]];
    const pos = [...p0, ...p1, ...tip, ...p1, ...p0, ...tip];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.computeVertexNormals();
    parts.push(colored(g, colors[i % colors.length]));
  }
}

/**
 * Build the yard's meshes. ground(x, z) is the terrain height. Returns a THREE.Group: one merged vertex-coloured mesh
 * for the structures, one for the gravel, and the two faces of the pole sign and the office sign.
 */
export function buildYard(plan, ground) {
  const group = new THREE.Group();
  group.name = 'randys-auto-sales';
  const parts = [];
  for (const s of plan.sheds) drawShed(parts, s, ground);
  drawOffice(parts, plan.office, ground);
  // the pole sign: two steel posts and a lit box sign side-on to the street, read by traffic both ways
  const sg = plan.sign, gy = ground(sg.x + sg.width / 2, sg.z);
  for (const dx of [0, sg.width]) box(parts, 0.16, 5.0, 0.16, sg.x + dx, gy, sg.z, C.post);
  box(parts, sg.width + 0.3, 1.5, 0.26, sg.x + sg.width / 2, gy + 3.3, sg.z, 0xb8261f);
  // pennants from the sign to the office roof and on to a pole at the front corner
  const o = plan.office, oy = ground(o.x, o.z) + 2.6;
  const [x0, , , z1] = plan.bounds;
  const corner = [x0 + 0.8, z1 - 1.2];
  const cy = ground(...corner);
  box(parts, 0.1, 3.0, 0.1, corner[0], cy, corner[1], C.post);
  pennants(parts, [sg.x + sg.width, gy + 3.2, sg.z], [o.x, oy, o.z]);
  pennants(parts, [o.x, oy, o.z + o.depth], [corner[0], cy + 2.95, corner[1]]);
  const structures = new THREE.Mesh(mergeGeometries(parts, ['position', 'normal', 'color']),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide }));
  structures.name = 'randys-yard';
  structures.castShadow = structures.receiveShadow = true;
  group.add(structures);
  for (const g of parts) g.dispose();

  const faceTex = signTexture();
  const face = new THREE.MeshBasicMaterial({ map: faceTex });
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sg.width + 0.1, 1.32), face);
    m.position.set(sg.x + sg.width / 2, gy + 4.05, sg.z + side * 0.135);
    if (side < 0) m.rotation.y = Math.PI;
    group.add(m);
  }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.28), new THREE.MeshBasicMaterial({ map: officeSignTexture() }));
  plate.position.set(o.x - 0.07, ground(o.x, o.z) + 0.25 + 2.18, o.z + o.depth - 0.9);
  plate.rotation.y = -Math.PI / 2;
  group.add(plate);

  // gravel over the lot, following the ground
  const [gx0, gz0, gx1, gz1] = plan.bounds, nx = 10, nz = 12;
  const geo = new THREE.PlaneGeometry(gx1 - gx0, gz1 - gz0, nx, nz);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + (gx0 + gx1) / 2, z = pos.getZ(i) + (gz0 + gz1) / 2;
    pos.setXYZ(i, x, ground(x, z) + 0.04, z);
    uv.setXY(i, (x - gx0) / 3, (z - gz0) / 3);
  }
  geo.computeVertexNormals();
  const gravel = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: gravelTexture(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  gravel.name = 'randys-gravel';
  gravel.receiveShadow = true;
  group.add(gravel);
  return group;
}

/**
 * Put the yard on the map: the meshes, the solids (course.buildings records, which the cars, the camera and
 * world.buildingAt use, and env.blocked for walkers) and Randy, drawn with the town's people.
 */
export function placeYard(roam, poly) {
  if (!Array.isArray(poly) || poly.length < 3 || roam.dealerYard) return roam.dealerYard ?? null;
  const plan = yardPlan(poly);
  const solids = yardSolids(plan);
  const world = roam.world, ground = (x, z) => world.heightAt(x, z);
  const list = world.course?.buildings;
  if (Array.isArray(list) && !list.some((b) => b?.id === 'lot:dealer:office')) {
    for (const s of solids) {
      const [a, b, c, d] = s.rect;
      list.push({ id: s.id, name: 'Randy’s Auto Sales', kind: 'shed', custom: true, poly: [[a, b], [c, b], [c, d], [a, d]], height: s.height, ridge: s.height });
    }
  }
  const env = roam.env;
  if (env && !env._dealerYard) {
    env._dealerYard = true;
    const base = env.blocked.bind(env);
    env.blocked = (x, z, radius, y) => yardBlocked(solids, x, z, radius) || base(x, z, radius, y);
  }
  let group = null;
  try {
    if (roam.scene && typeof document !== 'undefined') {
      group = buildYard(plan, ground);
      roam.scene.add(group);
    }
  } catch (err) {
    console.warn('Randy’s yard was not drawn:', err);
  }
  const randy = plan.randy;
  roam.on?.('draw-people', (people) => {
    const p = roam.player;
    if (!p || p.mode === 'interior' || Math.abs(p.x - randy.x) > 110 || Math.abs(p.z - randy.z) > 110) return;
    // he turns to whoever is on the lot
    const near = Math.hypot(p.x - randy.x, p.z - randy.z) < 14;
    const heading = near ? Math.atan2(p.x - randy.x, randy.z - p.z) : -Math.PI / 2;
    people.add({ id: 'npc:randy', x: randy.x, y: ground(randy.x, randy.z), z: randy.z, heading, anim: 'idle', t: roam.time, look: RANDY_LOOK });
  });
  roam.dealerYard = { plan, solids, group };
  return roam.dealerYard;
}
