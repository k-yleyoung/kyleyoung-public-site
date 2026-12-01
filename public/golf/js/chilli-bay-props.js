// Horizontal routes from 2023 MSDIS and 2024 NAIP. Tower and board datums from
// Nov. 2020 3DEP. Inferred occluded routes and earlier paint from the city and
// original designer's gallery. Positions are in world metres, ordered x, y, z.
import * as THREE from 'three';

const RIDES = [
  // Green open slide.
  {
    width: 1.05, bank: 0.43,
    inside: '#7accaa', outside: '#288767', rim: '#7accaa',
    route: [
      [-93.3, 234.9, 274.6], [-93.3, 234.65, 276.4], [-93.9, 234.3, 278], [-95, 233.95, 279.4],
      [-96.7, 233.6, 280.2], [-98, 233.3, 279.9], [-98.7, 233.05, 279.1], [-98.7, 232.8, 277.9],
      [-97.8, 232.55, 277.4], [-96.6, 232.3, 277.45], [-95.8, 232.05, 278.05], [-95, 231.85, 278.8],
      [-93.65, 231.55, 279.2], [-92.45, 231.25, 280], [-92.15, 231.02, 281.3], [-92.4, 230.7, 283],
      [-93.1, 230.3, 284.7], [-94.1, 229.92, 286.15], [-94.5, 229.6, 287.55], [-94.1, 229.3, 289],
      [-92.9, 229.02, 289.45], [-91.6, 228.77, 288.9], [-91.3, 228.58, 288], [-91.95, 228.42, 287],
      [-93.15, 228.25, 286.73], [-95.5, 228.06, 286.72], [-97.9, 227.93, 286.8], [-99.85, 227.84, 286.85],
      [-100.25, 227.58, 286.85],
    ],
  },
  // Orange speed slide.
  {
    width: 1.15, bank: 0.33,
    inside: '#ef9a4e', outside: '#ea671d', rim: '#ef9a4e', tube: true,
    route: [
      [-91.6, 237.4, 274.6], [-91.5, 236.62, 276.5], [-91.35, 235.55, 278.1], [-91.2, 234.95, 279.9],
      [-91.38, 234.35, 281.9], [-92.25, 233.95, 283.45], [-93.75, 233.58, 284.7], [-94.85, 233.28, 285.85],
      [-95.42, 233, 287.2], [-95.45, 232.72, 288.55], [-94.78, 232.45, 289.75], [-93.55, 232.15, 290.42],
      [-92, 231.84, 290.35], [-90.8, 231.37, 289.65], [-90.25, 230.95, 288.4], [-90.45, 230.38, 286.95],
      [-90.98, 229.87, 285.25], [-91.9, 229.29, 284.16], [-93.35, 228.8, 284.03], [-95.6, 228.51, 284.02],
      [-97.7, 228.22, 284.05], [-99.95, 228.07, 284.1], [-100.3, 227.58, 284.1],
    ],
  },
  // Open raft slide.
  {
    width: 1.8, bank: 0.58,
    inside: '#f2e6c8', outside: '#8d382b', rim: '#dfc88b',
    route: [
      [-58.3, 233, 275.9], [-57.75, 232.65, 274.4], [-57, 232.3, 272.4], [-57.1, 232.02, 270.45],
      [-58.45, 231.8, 268.95], [-60.65, 231.64, 268.52], [-62.75, 231.42, 269.12], [-64.9, 231.21, 269.58],
      [-66.55, 231.03, 269.2], [-67.8, 230.83, 267.98], [-68.45, 230.63, 266.32], [-68.1, 230.45, 264.84],
      [-66.85, 230.2, 263.85], [-65.18, 230.02, 263.83], [-63.7, 229.86, 264.46], [-62.65, 229.67, 265.82],
      [-62.35, 229.47, 267.75], [-62.3, 229.24, 269.65], [-62, 229.01, 271.72], [-61.1, 228.74, 273.2],
      [-59.75, 228.47, 273.57], [-58.8, 228.2, 272.95], [-58.6, 228.02, 271.8], [-59.35, 227.75, 270.8],
      [-60.75, 227.53, 270.65], [-62.23, 227.32, 271.52], [-63.15, 227.04, 273.21], [-63.62, 226.78, 275.35],
      [-63.98, 226.04, 278.1], [-64.35, 225.08, 281.1], [-64.45, 224.63, 281.8],
    ],
  },
  {
    width: 3.1, bank: 0.28, inside: '#8ed8e6', outside: '#5baebe', rim: '#a1dfeb',
    route: [[-106.7, 231.15, 273.95], [-108.4, 230.79, 273.95], [-111.4, 228.25, 273.92], [-113.55, 227.7, 273.90]],
  },
];

const TAN = '#c9b38a';
const RAIL = '#e1d1ac';
const POST = '#b6a27d';
const STEP = '#a89a82';
const CAP = '#d7ba85';
const FOOTING = '#afa79c';
const Y = new THREE.Vector3(0, 1, 0);
const vec = (p) => new THREE.Vector3(...p);

class Props {
  position = [];
  color = [];

  face(color, a, b, c, d) {
    const s = new THREE.Color(color);
    for (const point of d ? [a, b, c, a, c, d] : [a, b, c]) {
      this.position.push(point.x, point.y, point.z);
      this.color.push(s.r, s.g, s.b);
    }
  }

  box(color, [x, y, z], [w, h, d], angle = 0) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const corner = (a, b, k) => new THREE.Vector3(x + c * a - s * k, y + b, z + s * a + c * k);
    const p = [
      corner(-w / 2, -h / 2, -d / 2), corner(w / 2, -h / 2, -d / 2),
      corner(w / 2, -h / 2, d / 2), corner(-w / 2, -h / 2, d / 2),
      corner(-w / 2, h / 2, -d / 2), corner(w / 2, h / 2, -d / 2),
      corner(w / 2, h / 2, d / 2), corner(-w / 2, h / 2, d / 2),
    ];
    for (const [a, b, c, d] of [[0,1,2,3],[1,0,4,5],[2,1,5,6],[3,2,6,7],[0,3,7,4],[4,7,6,5]]) {
      this.face(color, p[a], p[b], p[c], p[d]);
    }
  }

  rod(color, start, end, radius) {
    const axis = end.clone().sub(start);
    if (axis.lengthSq() < 0.00001) return;
    const frame = new THREE.Quaternion().setFromUnitVectors(Y, axis.normalize());
    const verts = Array.from({ length: 8 }, (_, i) => {
      const a = i * Math.PI / 4;
      return new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius).applyQuaternion(frame);
    });
    for (let i = 0; i < verts.length; i++) {
      const a = verts[i], b = verts[(i + 1) % verts.length];
      this.face(color, start.clone().add(a), end.clone().add(a), end.clone().add(b), start.clone().add(b));
    }
  }

  mesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.computeVertexNormals();
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const result = new THREE.Mesh(g, material);
    result.name = 'Chilli Bay slides, towers and boards';
    return result;
  }
}

function railing(out, a, b, color = RAIL) {
  const lift = (p, h) => p.clone().addScaledVector(Y, h);
  for (const height of [0.58, 1.04]) out.rod(color, lift(a, height), lift(b, height), 0.029);
  const n = Math.max(1, Math.round(a.distanceTo(b) / 0.44));
  for (let i = 0; i <= n; i++) {
    const p = a.clone().lerp(b, i / n);
    out.rod(color, p, lift(p, 1.04), i === 0 || i === n ? 0.033 : 0.018);
  }
}

function stairs(out, from, to, width) {
  const a = vec(from), b = vec(to), travel = b.clone().sub(a);
  const depth = Math.hypot(travel.x, travel.z);
  const across = new THREE.Vector3(travel.z / depth, 0, -travel.x / depth);
  const n = Math.max(3, Math.ceil(travel.y / 0.21));
  const angle = Math.atan2(-travel.x, travel.z);
  for (let i = 1; i <= n; i++) {
    const p = a.clone().lerp(b, (i - 0.5) / n);
    out.box(STEP, p.toArray(), [width, 0.085, depth / n + 0.035], angle);
  }
  for (const t of [-0.5, 0.5]) {
    const p = a.clone().addScaledVector(across, width * t);
    const q = b.clone().addScaledVector(across, width * t);
    railing(out, p, q);
    out.rod(POST, p.clone().addScaledVector(Y, -0.17), q.clone().addScaledVector(Y, -0.17), 0.085);
  }
}

function tower(out, world, center, size, { crest, openSides = [] } = {}) {
  const [x, y, z] = center, [w, d] = size;
  out.box(TAN, [x, y - 0.14, z], [w, 0.28, d]);
  const corners = [[-1,-1], [1,-1], [1,1], [-1,1]].map(([u, v]) =>
    new THREE.Vector3(x + u * (w / 2 - 0.14), y, z + v * (d / 2 - 0.14)));
  for (const [i, p] of corners.entries()) {
    const ground = world.heightAt(p.x, p.z);
    out.box(FOOTING, [p.x, ground + 0.11, p.z], [0.51, 0.22, 0.51]);
    out.rod(POST, new THREE.Vector3(p.x, ground + 0.08, p.z), p, 0.112);
    const q = corners[(i + 1) % corners.length];
    if (!openSides.includes(i)) railing(out, p, q);
    if (!crest) continue;
    out.rod(TAN, p, new THREE.Vector3(p.x, crest - 0.56, p.z), 0.087);
  }
  if (!crest) return;
  const roof = [[-1,-1], [1,-1], [1,1], [-1,1]].map(([u, v]) =>
    new THREE.Vector3(x + u * (w / 2 + 0.16), crest - 0.55, z + v * (d / 2 + 0.16)));
  const tip = new THREE.Vector3(x, crest, z);
  for (const [i, p] of roof.entries()) out.face(CAP, p, roof[(i + 1) % roof.length], tip);
}

function flume(out, world, { route, width, bank, inside, outside, rim, tube = false, supports = true }) {
  const curve = new THREE.CatmullRomCurve3(route.map(vec));
  const length = curve.getLength();
  const count = Math.ceil(length / 0.45);
  const radial = 14;
  const profile = (i, shell = false) => {
    const t = i / count;
    const center = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    const up = side.clone().cross(tangent).normalize();
    const closed = tube ? THREE.MathUtils.smoothstep(length * (1 - t), 1.65, 2.80) : 0;
    const span = THREE.MathUtils.lerp(1.18, Math.PI, closed);
    const radius = THREE.MathUtils.lerp(width / (2 * Math.sin(1.18)), width / 2 - 0.036, closed);
    const rise = THREE.MathUtils.lerp(bank / (1 - Math.cos(1.18)), radius, closed);
    const thickness = shell ? 0.036 : 0;
    return Array.from({ length: radial + 1 }, (_, j) => {
      const a = (j / radial * 2 - 1) * span;
      const b = (1 - Math.cos(a)) * rise - Math.cos(a) * thickness;
      return center.clone().addScaledVector(side, Math.sin(a) * (radius + thickness)).addScaledVector(up, b);
    });
  };
  let lining = profile(0), shell = profile(0, true);
  const joint = new THREE.Color(outside).multiplyScalar(0.86);
  for (let i = 0; i < count; i++) {
    const nextLining = profile(i + 1), nextShell = profile(i + 1, true);
    const color = tube && i % 6 === 0 && length * (1 - i / count) > 2.8 ? joint : outside;
    for (let j = 0; j < radial; j++) {
      out.face(inside, lining[j], nextLining[j], nextLining[j + 1], lining[j + 1]);
      out.face(color, shell[j], shell[j + 1], nextShell[j + 1], nextShell[j]);
    }
    out.face(rim, shell[0], nextShell[0], nextLining[0], lining[0]);
    out.face(rim, lining[radial], nextLining[radial], nextShell[radial], shell[radial]);
    lining = nextLining;
    shell = nextShell;
  }
  if (!supports) return;
  for (let t = 4 / length; t < 0.93; t += 5.9 / length) {
    const top = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    top.y -= 0.12;
    const height = top.y - world.heightAt(top.x, top.z);
    if (height < 0.58) continue;
    const p = top.clone().addScaledVector(side, -width * 0.5);
    const q = top.clone().addScaledVector(side, width * 0.5);
    out.rod(POST, p, q, 0.095);
    for (const base of [p, q]) {
      const y = world.heightAt(base.x, base.z);
      out.rod(POST, new THREE.Vector3(base.x, y, base.z), base, 0.082);
    }
  }
}

function deckFurniture(out, world) {
  for (let x = -146.5; x < -101.6; x += 1.84) {
    const z = 311.5 + (x + 146.5) * -0.044;
    const y = world.heightAt(x, z) + 0.078;
    out.box('#deddd3', [x, y + 0.23, z], [0.62, 0.08, 1.78], 0.043);
    out.box('#eae9e0', [x, y + 0.41, z - 0.66], [0.62, 0.34, 0.25], 0.043);
    out.box('#cfcec2', [x, y + 0.11, z - 0.53], [0.47, 0.22, 0.13]);
    out.box('#cfcec2', [x, y + 0.11, z + 0.61], [0.47, 0.22, 0.13]);
  }
  const poles = [[-120.2, 231.16, 263.0], [-112.65, 231.71, 264.35],
    [-115.75, 230.72, 270.0], [-121.1, 230.77, 267.4]].map(vec);
  for (const p of poles) {
    const bottom = vec([p.x, Math.min(world.heightAt(p.x, p.z), 227.61), p.z]);
    out.rod('#d7d5c6', bottom, p, 0.077);
  }
  out.face('#d5e1dc', poles[0], poles[3], poles[1]);
  out.face('#ba8b70', poles[1], poles[3], poles[2]);
}

function divingBoard(out, base, tip, deck, width) {
  const a = vec(base), b = vec(tip), stand = '#d9dcd2', top = '#54aab8';
  const length = a.x - b.x;
  out.box(top, [(a.x + b.x) / 2, a.y - 0.058, a.z], [length, 0.116, width]);
  out.box('#aeb2a7', [a.x, deck + 0.10, a.z], [1.08, 0.2, 1.15]);
  for (const side of [-1, 1]) {
    const z = a.z + 0.36 * side;
    out.rod(stand, vec([a.x + 0.45, deck + 0.1, z]), vec([a.x - 1.24, a.y - 0.12, z]), 0.092);
    out.rod(stand, vec([a.x, deck, z]), vec([a.x, a.y - 0.08, z]), 0.075);
  }
  if (a.y - deck > 1.5) stairs(out, [a.x + 2.65, deck + 0.03, a.z], [a.x + 0.14, a.y, a.z], 0.83);
}

export function buildChilliBayProps(world) {
  const out = new Props();
  tower(out, world, [-92.25, 234.90, 272.85], [3.50, 4.0], { openSides: [1, 2] });
  tower(out, world, [-89.55, 237.40, 273.40], [4.20, 3.86], { crest: 238.80, openSides: [0, 3] });
  stairs(out, [-88.0, 227.7, 270.1], [-92.2, 231.3, 270.1], 1.26);
  stairs(out, [-92.2, 231.3, 270.1], [-92.0, 234.9, 274.1], 1.26);
  stairs(out, [-91.7, 234.9, 271.1], [-88.4, 237.4, 271.58], 1.19);
  tower(out, world, [-57.25, 233.0, 276.72], [4.23, 3.87], { crest: 235.35, openSides: [0, 3] });
  stairs(out, [-68.2, 226.25, 275.10], [-63.5, 229.12, 276.30], 1.48);
  stairs(out, [-63.5, 229.12, 276.30], [-58.30, 233.0, 275.90], 1.48);
  for (const ride of RIDES) flume(out, world, ride);
  stairs(out, [-104.10, 227.76, 272.10], [-106.25, 231.15, 273.95], 1.12);
  divingBoard(out, [-97.4, 228.68, 298.25], [-101.35, 228.68, 298.25], 227.85, 0.55);
  divingBoard(out, [-96.75, 230.69, 301.35], [-102.35, 230.69, 301.35], 227.92, 0.65);

  // Small yellow twin slide and its water-play deck in the zero-entry basin.
  tower(out, world, [-120.5, 229.14, 268.95], [1.76, 1.70], { openSides: [1, 2] });
  for (const dz of [-0.37, 0.37]) flume(out, world, {
    route: [[-119.7, 229.14, 268.95 + dz], [-118.5, 228.42, 268.95 + dz], [-117.6, 227.66, 269.05 + dz]],
    width: 0.56, bank: 0.19, inside: '#eec148', outside: '#c89825', rim: '#f5d577', supports: false,
  });
  for (const [x, z, height] of [[-124, 270.1, 1.85], [-115.8, 267.7, 1.37]]) {
    const start = vec([x, 227.52, z]), end = vec([x, 227.52 + height, z]);
    out.rod('#82a84e', start, end, 0.061);
    out.rod('#82a84e', end, end.clone().add(vec([0.34, 0.07, 0])), 0.061);
  }
  deckFurniture(out, world);
  return out.mesh();
}
