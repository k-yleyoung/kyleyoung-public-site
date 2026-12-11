import * as THREE from 'three';
import { SURFACE } from './config.js';
import { CUP_RADIUS } from './physics.js';

const PUTT_PAINT = [0xf4cc62, 0x7edec3, 0x8fc5fa];
const PAD_LIFT = 0.012;
const MAT_LIFT = 0.021;

const point = at => at?.length >= 2 && Number.isFinite(at[0]) && Number.isFinite(at[1]);
const paint = (color, fallback) => new THREE.Color(/^#[0-9a-f]{6}$/i.test(color ?? '') ? color : fallback);
const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** One bounded draw per practice area surface or set of fixtures. */
class PracticeMesh {
  constructor(world) {
    this.world = world;
    this.positions = [];
    this.colors = [];
  }

  ground([x, z], lift) {
    return [x, this.world.heightAt(x, z) + lift, z];
  }

  triangle(a, b, c, tint) {
    this.positions.push(...a, ...b, ...c);
    for (const vertex of [a, b, c]) {
      const color = typeof tint === 'function' ? tint(vertex) : tint;
      this.colors.push(color.r, color.g, color.b);
    }
  }

  quad(a, b, c, d, tint) {
    this.triangle(a, b, c, tint);
    this.triangle(a, c, d, tint);
  }

  finish(name, drawDistance, map = null) {
    if (!this.positions.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    if (map) {
      const uv = [];
      for (let i = 0; i < this.positions.length; i += 3)
        uv.push(this.positions[i] / 0.50, this.positions[i + 2] / 0.50);
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    }
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const material = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.userData.practiceDrawDistance = drawDistance;
    return mesh;
  }
}

function aggregateTexture() {
  const side = 64;
  const pixels = new Uint8Array(side * side * 4);
  let seed = 71;
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const grain = seed >>> 26;
    const value = grain < 7 ? 182 + grain * 7 : 226 + (grain >> 1) - ((i / 4) % 8 === 0 ? 6 : 0);
    pixels.fill(value, i, i + 3);
    pixels[i + 3] = 255;
  }
  const texture = new THREE.DataTexture(pixels, side, side);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function surface(mesh, at, [left, back, right, front], columns, rows, lift, tint) {
  const grid = Array.from({ length: rows + 1 }, (_, z) => Array.from({ length: columns + 1 }, (_, x) =>
    mesh.ground(at(left + (right - left) * x / columns, back + (front - back) * z / rows), lift)));
  for (let z = 0; z < rows; z++) for (let x = 0; x < columns; x++)
    mesh.quad(grid[z][x], grid[z + 1][x], grid[z + 1][x + 1], grid[z][x + 1], tint);
}

function concrete(mesh, corners) {
  const [a, b, c, d] = corners;
  const at = (u, v) => [0, 1].map(axis =>
    (a[axis] + (b[axis] - a[axis]) * u) * (1 - v) + (d[axis] + (c[axis] - d[axis]) * u) * v);
  const columns = Math.ceil(distance(a, b) / 0.9);
  const color = new THREE.Color(0xa7a193);
  surface(mesh, at, [0, 0, 1, 1], columns, 5, PAD_LIFT, ([x, , z]) =>
    color.clone().multiplyScalar(1 + .07 * Math.sin(x * 2.7 + z * 1.3) * Math.sin(z * 3.1)));
  // Darkened edges meet the surrounding turf at the surveyed slab boundary.
  const edge = new THREE.Color(0x878375);
  for (const [from, to] of [[0, 0.025], [0.975, 1]])
    surface(mesh, at, [0, from, 1, to], columns, 1, PAD_LIFT + 0.001, edge);
  // These fine control joints are a material detail on the slab, clear of the mat face.
  const joint = new THREE.Color(0x79776e);
  const bays = Math.max(1, Math.round(distance(a, b) / 3.65));
  for (let i = 1; i < bays; i++)
    surface(mesh, at, [i / bays - .00032, .025, i / bays + .00032, .975], 1, 5, PAD_LIFT + 0.002, joint);
}

function practiceMat(mesh, tee, across, forward) {
  const at = (u, v) => [tee[0] + across[0] * u + forward[0] * v, tee[1] + across[1] * u + forward[1] * v];
  const rubber = new THREE.Color(0x333630);
  surface(mesh, at, [-.87, -1.06, .87, .49], 12, 10, MAT_LIFT - .003, rubber);
  const turf = new THREE.Color(0x3a6150);
  surface(mesh, at, [-.82, -1.01, .82, .44], 12, 10, MAT_LIFT, ([x, , z]) =>
    turf.clone().multiplyScalar(.96 + .10 * Math.sin(x * 14) * Math.cos(z * 5.5)));
  const wovenMark = new THREE.Color(0x6f8e69);
  for (const u of [-.62, .62])
    surface(mesh, at, [u - .009, -.88, u + .009, .32], 1, 10, MAT_LIFT + .001, wovenMark);
}

function column(mesh, [x, y, z], baseRadius, endRadius, height, color, sides = 8) {
  const top = [x, y + height, z];
  for (let i = 0; i < sides; i++) {
    const a = i * Math.PI * 2 / sides, b = (i + 1) * Math.PI * 2 / sides;
    const groundA = [x + baseRadius * Math.cos(a), y, z + baseRadius * Math.sin(a)];
    const groundB = [x + baseRadius * Math.cos(b), y, z + baseRadius * Math.sin(b)];
    const topA = [x + endRadius * Math.cos(a), top[1], z + endRadius * Math.sin(a)];
    const topB = [x + endRadius * Math.cos(b), top[1], z + endRadius * Math.sin(b)];
    mesh.quad(groundA, topA, topB, groundB, color);
    mesh.triangle(top, topB, topA, color);
  }
}

function pennant(mesh, [x, y, z], across, width, height, color) {
  const at = (u, v, ripple) => [
    x + u * across[0] - ripple * across[1], y + v, z + u * across[1] + ripple * across[0],
  ];
  const a = at(0, 0, 0), b = at(width * .48, -.06 * height, width * .045);
  const c = at(width, -.28 * height, -width * .02);
  const d = at(width * .47, -.92 * height, width * .035), e = at(0, -height, 0);
  mesh.quad(a, b, d, e, color);
  mesh.triangle(b, c, d, color.clone().multiplyScalar(.91));
}

function rangeScenery(world, range) {
  const [a, b] = range?.teeLine ?? [];
  if (!point(a) || !point(b) || distance(a, b) < 1) return [];
  const length = distance(a, b);
  const across = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  if (point(range.end) && (range.end[1] - a[1]) * across[0] < (range.end[0] - a[0]) * across[1]) {
    across[0] *= -1;
    across[1] *= -1;
  }
  const forward = [-across[1], across[0]];
  const tee = new PracticeMesh(world);
  const { concrete: corners } = range;
  if (corners?.length === 4 && corners.every(point) && distance(corners[0], corners[1]) > 1) concrete(tee, corners);
  const mat = range.stations?.find(station => station.id === 'mat')?.tee;
  if (point(mat)) practiceMat(tee, mat, across, forward);
  const white = new THREE.Color(0xdfded0);
  const grass = range.stations?.find(station => station.id === 'grass')?.tee;
  if (point(grass)) for (const offset of [-1.30, 1.30]) {
    const at = [grass[0] + across[0] * offset, grass[1] + across[1] * offset];
    if (world.surfaceAt(...at) !== SURFACE.TEE) continue;
    const base = tee.ground(at, -.004);
    column(tee, base, .079, .070, .083, new THREE.Color(0x5d6850));
    column(tee, [base[0], base[1] + .083, base[2]], .070, .064, .013, white);
  }

  const flags = new PracticeMesh(world);
  const ferrule = new THREE.Color(0x353a32);
  for (const target of range.targets ?? []) {
    if (!point(target.pos)) continue;
    const [x, y, z] = flags.ground(target.pos, -.015);
    column(flags, [x, y, z], .025, .020, .48, ferrule);
    column(flags, [x, y + .48, z], .020, .014, 1.68, white);
    pennant(flags, [x, y + 2.12, z], across, .74, .43, paint(target.color, PUTT_PAINT[0]));
  }
  return [
    tee.positions.length ? tee.finish('Green Hills range slab and stations', 115, aggregateTexture()) : null,
    flags.finish('Green Hills range flags', 290),
  ];
}

function cup(mesh, pin) {
  const inside = new THREE.Color(0x222920);
  const liner = new THREE.Color(0xacada0);
  const center = mesh.ground(pin, .014);
  const corner = (radius, angle) => mesh.ground([pin[0] + radius * Math.cos(angle), pin[1] + radius * Math.sin(angle)], .014);
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12, b = (i + 1) * Math.PI / 12;
    const innerA = corner(CUP_RADIUS * .82, a), innerB = corner(CUP_RADIUS * .82, b);
    mesh.quad(corner(CUP_RADIUS, a), innerA, innerB, corner(CUP_RADIUS, b), liner);
    mesh.triangle(center, innerB, innerA, inside);
  }
}

function puttingScenery(world, green) {
  if (!green?.putts?.length) return null;
  const mesh = new PracticeMesh(world);
  const white = new THREE.Color(0xe9e6d6);
  for (const [i, { tee, pin, color }] of green.putts.entries()) {
    if (!point(tee) || !point(pin)) continue;
    const length = distance(tee, pin);
    if (length < .5 || world.surfaceAt(...tee) !== SURFACE.GREEN || world.surfaceAt(...pin) !== SURFACE.GREEN) continue;
    const across = [(pin[1] - tee[1]) / length, (tee[0] - pin[0]) / length];
    const tint = paint(color, PUTT_PAINT[i % PUTT_PAINT.length]);
    const [x, y, z] = mesh.ground(pin, 0);
    cup(mesh, pin);
    column(mesh, [x, y, z], .008, .006, .60, white);
    pennant(mesh, [x, y + .59, z], across, .22, .123, tint);
    const mark = [tee[0] + across[0] * .42, tee[1] + across[1] * .42];
    if (world.surfaceAt(...mark) === SURFACE.GREEN) column(mesh, mesh.ground(mark, 0), .030, .028, .012, tint);
  }
  return mesh.finish((green.name ?? 'Putting green') + ' practice fixtures', 105);
}

/** Scenery belongs to the existing practice plans. It does not add colliders or paint new lies. */
export function buildPracticeScenery(world, range, green) {
  return [...rangeScenery(world, range), puttingScenery(world, green)].filter(Boolean);
}
