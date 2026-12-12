// Flight-only scenery in metres relative to FIELD. The municipal apron and
// approach are flat. The land outside them rolls into the distant terrain.
// None of this illustrative farmland changes the surveyed driving map.
import * as THREE from 'three';

const up = [0, 1, 0],
  level = -0.235;
const tint = ([r, g, b], s) => [r * s, g * s, b * s];
const clamp = (n) => Math.max(0, Math.min(1, n));
function ease(x) {
  const n = clamp(x);
  return n * n * (3 - 2 * n);
}
const crops = [
  [0.124, 0.193, 0.054],
  [0.174, 0.245, 0.074],
  [0.282, 0.273, 0.111],
  [0.212, 0.191, 0.077],
  [0.109, 0.173, 0.052],
  [0.228, 0.257, 0.089],
  [0.256, 0.174, 0.092],
  [0.074, 0.142, 0.049],
];
const leaves = [
  [0.058, 0.113, 0.026],
  [0.083, 0.163, 0.045],
  [0.041, 0.107, 0.045],
  [0.119, 0.178, 0.043],
  [0.092, 0.142, 0.022],
];
const pavement = [0.162, 0.161, 0.145],
  verge = [0.294, 0.256, 0.165],
  mown = [0.143, 0.235, 0.065];
const lanesX = [-1092, 1120, 1650],
  lanesZ = [-894, -298, 217, 832];
const farms = [
  [-668, 297],
  [-97, 297],
  [798, 297],
  [-769, -378],
  [249, -378],
  [950, -378],
  [1255, 297],
  [1410, -378],
  [-380, 912],
  [690, -974],
];

function land(x, z) {
  const distance = Math.max(0, Math.abs(x) - 950, -z - 243, z - 151);
  const roll = ease(distance / 330);
  const hills =
    4.7 * Math.sin(x * 0.008 + z * 0.0043) + 3.8 * Math.sin(z * 0.011 - x * 0.002) + 2.1 * Math.cos(x * 0.017 - z * 0.01);
  // Stagger the blend under the terrain apron. The west side stops
  // before reaching the mapped edge, 1665 metres west of the runway.
  const wobble = 54 * Math.sin(x * 0.0093 + z * 0.005);
  const edge = Math.max((-x - 1090 + wobble) / 503, (x - 1850 + wobble) / 610, (Math.abs(z) - 1240 + wobble) / 641);
  return level + roll * (8 + hills) - ease(edge) * 79;
}

function axis(parcels, lanes) {
  const points = [];
  for (let i = 1; i < parcels.length; i++) {
    const a = parcels[i - 1],
      b = parcels[i],
      count = Math.ceil((b - a) / 54);
    for (let j = 0; j < count; j++) points.push(a + ((b - a) * j) / count);
  }
  points.push(parcels.at(-1));
  for (const p of lanes) {
    for (const d of [-6, -3.6, 3.6, 6]) points.push(p + d);
  }
  return points.sort((a, b) => a - b);
}
// Height along the very same diagonal the Mesher uses for each quad.
// Shadows and yard details follow the ground instead of hovering.
function topography(m, rng) {
  const X = [-1645, -1350, -1092, -813, -420, -219, 177, 440, 734, 986, 1120, 1511, 1650, 2060, 2510];
  const Z = [-1960, -1200, -894, -591, -421, -298, -238, -96, 24, 125, 217, 420, 648, 832, 1084, 1340, 1960];
  const xs = axis(X, lanesX),
    zs = axis(Z, lanesZ);
  const rows = zs.map((z) => xs.map((x) => [x, land(x, z), z]));
  for (let j = 1; j < zs.length; j++) {
    const z = (zs[j - 1] + zs[j]) * 0.5,
      col = Z.findIndex((t) => z < t);
    for (let i = 1; i < xs.length; i++) {
      const x = (xs[i - 1] + xs[i]) * 0.5,
        row = X.findIndex((t) => x < t);
      const dist = Math.min(...lanesX.map((t) => Math.abs(t - x)), ...lanesZ.map((t) => Math.abs(t - z)));
      const seed = (row * 371 + col * 137 + row * col * 37) % 109;
      const turf = Math.abs(x) < 986 && z > -298 && z < 217;
      const barley = crops[seed % crops.length];
      const cut = (seed % 3 ? i : j) % 2;
      const value = (cut ? 0.976 : 1.026) + Math.sin(x * 0.068 + z * 0.013) * 0.025 + rng() * 0.039;
      let tone = turf ? mown : barley;
      if (dist < 3.6) tone = pavement;
      else if (dist < 6) tone = verge;
      else if (!turf && ((z > -421 && z < -298) || (z < 420 && z > 217))) tone = crops[1];
      const horizontal = seed % 3 === 0;
      const repeat = turf ? 65 : dist < 6 ? 21 : 154;
      fieldQuad(
        m,
        rows[j - 1][i - 1],
        rows[j - 1][i],
        rows[j][i],
        rows[j][i - 1],
        tint(tone, value),
        repeat,
        horizontal && !turf,
      );
    }
  }
  const cell = (a, t) => {
    let i = 0,
      hi = a.length - 1;
    while (hi - i > 1) {
      const k = (i + hi) >> 1;
      if (a[k] <= t) i = k;
      else hi = k;
    }
    return i;
  };
  return (x, z) => {
    const i = cell(xs, x),
      j = cell(zs, z);
    const u = (x - xs[i]) / (xs[i + 1] - xs[i]),
      v = (z - zs[j]) / (zs[j + 1] - zs[j]);
    return (
      rows[j][i][1] * (1 - Math.max(u, v)) +
      rows[j + 1][i + 1][1] * Math.min(u, v) +
      Math.abs(u - v) * (u > v ? rows[j][i + 1][1] : rows[j + 1][i][1])
    );
  };
}

function grass(m, rng) {
  // Stripe the turf on the long axis with skips and cross-cuts near the road.
  for (const [a, b, x0, x1] of [
    [22, 150, -948, 948],
    [-242, -22, -948, -657],
    [-242, -22, 657, 948],
    [-242, -235, -657, 657],
  ]) {
    for (let z = a; z < b; z += 5.6) {
      const y = level + 0.026,
        t = Math.min(z + 5.6, b),
        n = Math.floor((z - a) / 5.6);
      for (let x = x0; x < x1; x += 63) {
        const r = Math.min(x + 63, x1),
          shade = (n % 2 ? 0.92 : 1.015) + 0.046 * rng() + 0.042 * Math.sin(x * 0.02 + z * 0.033);
        fieldQuad(m, [x, y, z], [r, y, z], [r, y, t], [x, y, t], tint(mown, shade), 65, false);
      }
    }
  }
  // Broken tufts on the near shoulder. Keep every blade outside the runway.
  for (let k = 0; k < 1100; k++) {
    const x = rng() * 1800 - 900,
      z = 22.5 + 45 * rng(),
      y = level + 0.028;
    const w = 0.08 + rng() * 0.14,
      h = 0.045 + rng() * 0.1;
    m.tri([x - w, y, z], [x + 0.02, y + h, z + 0.09], [x + w, y, z + 0.17], tint(mown, 0.7 + rng() * 0.69), up);
  }
}

function copseTree(m, x, z, r, ground, rng) {
  const y = ground(x, z),
    h = r * (1.15 + rng() * 0.81),
    tone = leaves[Math.floor(rng() * leaves.length)];
  const tip = [x + r * 0.19, y + h, z + r * 0.14];
  const bottom = [],
    belt = [],
    shade = [],
    crown = [];
  const sides = Math.abs(z) > 400 ? 5 : 7;
  for (let k = 0; k < sides; k++) {
    const a = (k * 2 * Math.PI) / sides + z;
    const dx = Math.cos(a) * r * (0.77 + rng() * 0.35),
      dz = Math.sin(a) * r * (0.75 + rng() * 0.36);
    bottom.push([x + dx * 0.45, y + h * 0.155, z + dz * 0.47]);
    belt.push([x + dx, y + h * (0.31 + rng() * 0.26), z + dz]);
    crown.push([x + dx * 0.68, y + h * (0.72 + rng() * 0.16), z + dz * 0.63]);
    const X = x + dx * 1.28 + r * 0.53,
      Z = z + dz * 1.13 + r * 0.71;
    shade.push([X, ground(X, Z) + 0.24, Z]);
  }
  const center = [x, y + 0.22, z];
  for (let k = 0; k < sides; k++) {
    const i = (k + 1) % sides,
      away = [belt[k][0] - x, 0, belt[k][2] - z];
    m.tri(center, shade[k], shade[i], [0.041, 0.069, 0.026], up);
    m.quad(bottom[k], bottom[i], belt[i], belt[k], tint(tone, 0.61), away);
    if (sides === 5) m.tri(belt[k], belt[i], tip, tint(tone, 1.16), up);
    else {
      m.quad(belt[k], belt[i], crown[i], crown[k], tone, away);
      m.tri(crown[k], crown[i], tip, tint(tone, 1.24), up);
    }
  }
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI * 0.5;
    m.tri(
      [x + 0.35 * Math.sin(a), y - 0.38, z + 0.35 * Math.cos(a)],
      [x + 0.35 * Math.cos(a), y - 0.38, z - 0.35 * Math.sin(a)],
      [x, y + h * 0.46, z],
      [0.105, 0.069, 0.04],
      [Math.sin(a), 0, Math.cos(a)],
    );
  }
}

function farm(m, x, z, ground, rng) {
  const side = z > 0 ? 1 : -1;
  const red = [0.32, 0.065, 0.031],
    roof = [0.128, 0.138, 0.142],
    trim = [0.65, 0.612, 0.504],
    slate = [0.162, 0.193, 0.207];
  // Gravel lane, grass verge and a sweep beside the barn.
  for (let j = 0; j < 10; j++) {
    const a = z - side * (5 + j * 7),
      b = a - side * 7;
    m.quad(
      ...[
        [x, a],
        [x + 4.5, a],
        [x + 4.5, b],
        [x, b],
      ].map(([u, v]) => [u, ground(u, v) + 0.13, v]),
      verge,
      up,
    );
  }
  const barn = (u, v, w, d, h, wall) => {
    const e = ground(u, v),
      f = e + h,
      l = u - w / 2,
      r = u + w / 2;
    m.box(w, h + 2.1, d, u, e + h / 2 - 1.05, v, wall);
    for (const s of [-1, 1]) {
      const front = v + s * d * 0.5;
      m.tri([l, f, front], [r, f, front], [u, f + w * 0.194, front], wall, [0, 0, s]);
      m.box(w * 0.555, 0.32, d + 1.05, u + s * w * 0.25, f + w * 0.1, v, roof, 0, 0, -s * 0.369);
      m.box(w * 0.48, h * 0.72, 0.18, u, e + h * 0.34, front, trim);
      m.box(0.22, h, 0.22, u + s * w * 0.488, e + h / 2, front, trim);
      for (let n = 0; n < 6; n++)
        m.box(0.13, h * 0.29, 1.5, u + s * w * 0.503, e + h * 0.63, v + ((n - 2.5) * d) / 6.6, slate);
    }
  };
  barn(x - 13, z, 17, 31, 7, red);
  barn(x + 16, z + side * 11, 12, 17, 5, trim);
  for (const u of [x + 12, x + 22]) {
    const v = z - side * 10,
      base = ground(u, v);
    m.beam([u, base - 1, v], [u, base + 10, v], 4.4, 4.4, trim, 12);
    m.beam([u, base + 10, v], [u, base + 12.6, v], 4.6, 0.55, slate, 12);
    for (const dy of [1, 5, 9.7]) m.beam([u, base + dy, v], [u, base + dy + 0.21, v], 4.49, 4.49, roof, 12);
  }
  for (let n = 0; n < 8; n++) copseTree(m, x - 27 + rng() * 56, z + side * (29 + rng() * 8), 4 + rng() * 4, ground, rng);
}

export function airfieldLandscape(m) {
  let seed = 570113;
  const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  m.fieldUV = { start: m.p.length / 3, uv: [] };
  const ground = topography(m, rng);
  grass(m, rng);
  for (const [x, z] of farms) farm(m, x, z, ground, rng);
  // Broken windbreaks, planted groves and a meandering drainage belt.
  for (const [z0, amplitude] of [
    [164, 18],
    [-268, 9],
    [442, 36],
    [-635, 52],
    [-963, 27],
    [1000, 76],
  ]) {
    for (let x = -1168; x < 1730; x += 12 + rng() * 23) {
      if (rng() < 0.24) continue;
      const z = z0 + Math.sin(x * 0.011) * amplitude + Math.cos(x * 0.033) * amplitude * 0.35;
      const count = 1 + Math.floor(rng() * (Math.abs(z0) > 420 ? 2.2 : 3.5));
      for (let n = 0; n < count; n++) {
        const u = x + n * 6,
          v = z + (rng() - 0.5) * 19;
        if (
          (Math.abs(u) < 678 && v > -256 && v < 0) ||
          lanesX.some((t) => Math.abs(t - u) < 16) ||
          lanesZ.some((t) => Math.abs(t - v) < 16) ||
          farms.some(([a, b]) => Math.abs(u - a) < 36 && Math.abs(v - b) < 53)
        )
          continue;
        copseTree(m, u, v, 3.6 + rng() * 6.4, ground, rng);
      }
    }
  }
}

// A single seamless grain map keeps the flight a single opaque terrain draw.
// Mipmaps turn the close grass tufts into broader mowing and crop lines aloft.
function fieldQuad(m, a, b, c, d, tone, span, flip) {
  const first = m.p.length;
  m.quad(a, b, c, d, tint(tone, 1.41), up);
  for (let k = first; k < m.p.length; k += 3) {
    const x = m.p[k] / span,
      z = m.p[k + 2] / span;
    m.fieldUV.uv.push(flip ? z : x, flip ? x : z);
  }
}

function grassTexture() {
  const size = 512,
    values = new Uint8Array(size * size * 4);
  let seed = 6924;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5;
  function noise(n) {
    const map = Float32Array.from({ length: n * n }, random);
    return (x, z) => {
      const a = (x * n) / size,
        b = (z * n) / size,
        i = Math.floor(a),
        j = Math.floor(b);
      const u = ease(a - i),
        v = ease(b - j),
        s = (i + 1) % n,
        t = (j + 1) % n;
      return (
        ((1 - u) * map[i + j * n] + u * map[s + j * n]) * (1 - v) + ((1 - u) * map[i + t * n] + u * map[s + t * n]) * v
      );
    };
  }
  const large = noise(5),
    small = noise(24),
    detail = noise(97);
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const p = 4 * (x + z * size);
      const drift = small(x, z);
      const stripe = Math.sin((z * Math.PI) / 8 + drift * 0.67) * 13 + Math.sin((z * Math.PI) / 2) * 12;
      const value = 181 + large(x, z) * 53 + drift * 42 + detail(x, z) * 53 + stripe + random() * 79;
      values[p] = Math.min(255, value + drift * 22);
      values[p + 1] = Math.min(255, value);
      values[p + 2] = Math.min(255, value - drift * 20);
      values[p + 3] = 255;
    }
  values.fill(255, 0, 4); // All non-landscape triangles use this single white texel.
  const map = new THREE.DataTexture(values, size, size, THREE.RGBAFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
export function airfieldMesh(m) {
  const geometry = m.build(),
    map = grassTexture();
  const uv = new Float32Array(geometry.attributes.position.count * 2).fill(0.5 / map.image.width);
  uv.set(m.fieldUV.uv, m.fieldUV.start * 2);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, map });
  material.addEventListener('dispose', () => map.dispose());
  return new THREE.Mesh(geometry, material);
}
