import * as THREE from 'three';

export function treeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const CROWN_TAPS = [
  [0, 0, 1.6], [0.38, 0, 1], [-0.38, 0, 1], [0, 0.38, 1], [0, -0.38, 1],
  [0.5, 0.5, 0.65], [0.5, -0.5, 0.65], [-0.5, 0.5, 0.65], [-0.5, -0.5, 0.65],
];

/** Match the foliage hue to leaf-on imagery where several crown samples are green. */
export function crownColour(sample, x, z, radius, conifer, random) {
  const hue = conifer ? 0.30 + 0.052 * random() : 0.22 + 0.064 * random();
  const saturation = 0.26 + 0.12 * random();
  const lightness = conifer ? 0.28 + 0.061 * random() : 0.345 + 0.075 * random();
  const fallback = new THREE.Color().setHSL(hue, saturation, lightness, THREE.SRGBColorSpace);
  if (!sample || radius < 1.8) return fallback;

  let weight = 0, observedHue = 0, observedLight = 0, observedSat = 0;
  for (const [dx, dz, w] of CROWN_TAPS) {
    const rgb = sample(x + radius * dx, z + radius * dz);
    if (!rgb) continue;
    const [r, g, b] = rgb;
    if (g - r < 5 || g - b < 10 || g < 43 || g > 204) continue;
    const low = Math.min(r, b), chroma = g - low;
    const l = (g + low) / 510;
    observedHue += w * (2 + (b - r) / chroma) / 6;
    observedLight += w * l;
    observedSat += w * (chroma / 255) / (1 - Math.abs(2 * l - 1));
    weight += w;
  }
  if (weight < 2.5) return fallback;
  const { clamp, smoothstep } = THREE.MathUtils;
  const aerialColour = new THREE.Color().setHSL(
    clamp(observedHue / weight, conifer ? 0.24 : 0.19, conifer ? 0.37 : 0.32),
    clamp(0.78 * observedSat / weight, 0.24, 0.43),
    clamp(0.087 + observedLight / weight, conifer ? 0.275 : 0.32, conifer ? 0.405 : 0.475),
    THREE.SRGBColorSpace,
  );
  return fallback.lerp(aerialColour, 0.72 * smoothstep(weight, 2.4, 6.6));
}

const SIZE = 128;
const TAU = Math.PI * 2;

// One texture holds coverage and brightness for broad leaves (RG) and needles (BA).
// Both masks are generated once per world so the game doesn't download foliage art.
export function makeLeafTexture() {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < data.length; i += 4) data[i + 1] = data[i + 3] = 214;

  for (const needle of [false, true]) {
    const channel = needle ? 2 : 0;
    const random = treeRandom(needle ? 6017 : 10701);
    const clumps = needle ? 20 : 16;
    for (let c = 0; c < clumps; c++) {
      const direction = c * 2.39996;
      const spread = 43 * Math.sqrt((c + 0.5) / clumps);
      const x = SIZE / 2 + Math.cos(direction) * spread;
      const y = SIZE / 2 + Math.sin(direction) * spread;
      for (let i = 0; i < (needle ? 46 : 32); i++) {
        const angle = random() * TAU;
        const offset = Math.sqrt(random()) * (needle ? 14 : 16);
        const cx = x + Math.cos(angle) * offset;
        const cy = y + Math.sin(angle) * offset;
        const length = needle ? 3.4 + random() * 3.1 : 2.0 + random() * 2.9;
        const width = needle ? 0.55 + random() * 0.7 : length * (0.37 + random() * 0.28);
        const rotation = needle ? direction + (random() - 0.5) * 1.5 : random() * TAU;
        const cos = Math.cos(rotation);
        const sin = Math.sin(rotation);
        const shade = 158 + Math.round(random() * 97);
        for (let py = Math.max(0, Math.floor(cy - length)); py < Math.min(SIZE, cy + length); py++) {
          for (let px = Math.max(0, Math.floor(cx - length)); px < Math.min(SIZE, cx + length); px++) {
            const dx = px + 0.5 - cx;
            const dy = py + 0.5 - cy;
            const u = (dx * cos + dy * sin) / length;
            const v = (-dx * sin + dy * cos) / width;
            const coverage = Math.min(255, Math.round((1 - u * u - v * v) * 540));
            const index = (py * SIZE + px) * 4 + channel;
            if (coverage <= data[index]) continue;
            data[index] = coverage;
            data[index + 1] = shade;
          }
        }
      }
    }
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const UP = new THREE.Vector3(0, 1, 0);

function branch(from, to, radius, tip = 0.26) {
  const direction = to.clone().sub(from);
  const taper = new THREE.CylinderGeometry(radius * tip, radius, direction.length(), 5, 1, true);
  taper.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, direction.normalize()));
  taper.translate(...from.clone().lerp(to, 0.5).toArray());
  const count = taper.attributes.position.count;
  taper.setAttribute('aShade', new THREE.BufferAttribute(new Float32Array(count).fill(0.85), 1));
  taper.setAttribute('aFoliage', new THREE.BufferAttribute(new Float32Array(count).fill(-1), 1));
  return taper;
}

const BROADLEAF = [
  [-0.48, 0.50, 4], [-0.19, 0.60, 5], [0.12, 0.61, 5], [0.41, 0.48, 4], [0.67, 0.31, 3], [0.83, 0.12, 2],
];
const SPREADING = [
  [-0.48, 0.48, 3], [-0.23, 0.69, 5], [0.08, 0.77, 6], [0.40, 0.62, 4], [0.62, 0.37, 3], [0.81, 0.14, 2],
];
const DOMED = [
  [-0.57, 0.36, 3], [-0.28, 0.58, 4], [0.05, 0.70, 5], [0.28, 0.64, 5], [0.54, 0.48, 4], [0.82, 0.15, 2],
];
const CONIFER = [
  [-0.84, 0.72, 5], [-0.60, 0.67, 5], [-0.36, 0.58, 5], [-0.11, 0.47, 4],
  [0.15, 0.39, 4], [0.38, 0.30, 4], [0.60, 0.23, 3], [0.80, 0.10, 2],
];

// Leaf cards meet at the branch tips on several planes. Their cutout edges let sky
// and branches show through the crown from both ground level and the helicopter.
export function nearCrownParts(shape, lowDetail) {
  const needle = shape === 'conifer';
  const oval = shape === 'oval';
  const spreading = shape === 'spreading';
  const domed = shape === 'domed';
  const fitted = spreading || domed;
  const random = treeRandom(needle ? 423 : oval ? 437 : spreading ? 503 : domed ? 557 : 461);
  const pos = [], normals = [], uv = [], shades = [], surfaces = [], indices = [];
  const parts = [];

  function card(center, angle, tilt, width, height, shade) {
    const first = pos.length / 3;
    const right = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const up = new THREE.Vector3(-right.z * Math.sin(tilt), Math.cos(tilt), right.x * Math.sin(tilt));
    const normal = new THREE.Vector3(center.x, center.y * 0.7 + 0.24, center.z).normalize();
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const p = center.clone().addScaledVector(right, (2 * u - 1) * width).addScaledVector(up, (2 * v - 1) * height);
      pos.push(p.x, THREE.MathUtils.clamp(p.y, -1, 1), p.z);
      normals.push(normal.x, normal.y, normal.z);
      uv.push(u, v);
      shades.push(shade);
      surfaces.push(needle ? 2 : 1);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  const stem = (y) => new THREE.Vector3(0.045 * (y + 1), y, -0.025 * (y + 1));
  parts.push(branch(stem(-0.92), stem(0.93), needle ? 0.035 : 0.047, 0.11));
  const tiers = needle ? CONIFER : spreading ? SPREADING : domed ? DOMED : BROADLEAF;
  for (let i = 0; i < tiers.length; i++) {
    const [y, radius, count] = tiers[i];
    for (let k = 0; k < count; k++) {
      const angle = k * TAU / count + i * 1.55 + (random() - 0.5) * 0.62;
      const r = radius * (fitted ? 0.64 + 0.58 * random() : 0.77 + 0.43 * random()) * (oval ? 0.88 : 1);
      const c = stem(y + (random() - 0.5) * (needle ? 0.13 : fitted ? 0.48 : 0.22));
      c.x += Math.cos(angle) * r;
      c.z += Math.sin(angle) * r;
      if (k % 2 === 0) {
        const start = stem(Math.max(-0.92, needle ? y + 0.04 : y - 0.33));
        const end = c.clone().lerp(stem(y - 0.1), 0.22);
        const thickness = (needle ? 0.015 : 0.037) * (1 - i / tiers.length * 0.65);
        if (needle || lowDetail) {
          parts.push(branch(start, end, thickness));
        } else {
          const elbow = start.clone().lerp(end, 0.46);
          elbow.y += 0.10;
          elbow.x -= Math.sin(angle) * 0.05;
          elbow.z += Math.cos(angle) * 0.05;
          parts.push(branch(start, elbow, thickness, 0.61), branch(elbow, end, thickness * 0.61));
        }
      }
      const size = needle ? 0.19 + 0.28 * r : (fitted ? 0.29 : 0.26) + 0.09 * random();
      const brightness = (needle ? 0.67 : 0.60) + 0.40 * (y + 1) / 2 + 0.18 * random();
      const nCards = needle || lowDetail ? 2 : 3;
      for (let j = 0; j < nCards; j++) {
        const point = c.clone().lerp(stem(y), j === 0 ? 0.26 : 0);
        point.y += (random() - 0.5) * (fitted ? 0.24 : 0.16);
        card(point, angle + j * 1.84 + random() * 0.5, (j % 2 ? -1 : 1) * (0.2 + random() * 0.8),
          size * (1 + random() * 0.22), size * (needle ? 0.69 : fitted ? 1.08 : 0.93), brightness * (j === 0 ? 0.77 : 1));
      }
    }
  }
  const foliage = new THREE.BufferGeometry();
  foliage.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  foliage.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  foliage.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  foliage.setAttribute('aShade', new THREE.Float32BufferAttribute(shades, 1));
  foliage.setAttribute('aFoliage', new THREE.Float32BufferAttribute(surfaces, 1));
  foliage.setIndex(indices);
  return [...parts, foliage];
}

/** Scale the fitted template to the same unit envelope at matching detail levels. */
export function normalizeCrownEnvelope(geometry) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  geometry.scale(1 / Math.max(-min.x, max.x), 1, 1 / Math.max(-min.z, max.z));
  return geometry;
}
