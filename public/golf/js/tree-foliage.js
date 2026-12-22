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

/** What the photo shows of one crown, written into out[at...] as hue, saturation, lightness and how much was green. */
export function readCrown(sample, x, z, radius, out, at = 0) {
  let weight = 0, observedHue = 0, observedLight = 0, observedSat = 0;
  if (sample && radius >= 1.8) for (const [dx, dz, w] of CROWN_TAPS) {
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
  out[at] = observedHue; out[at + 1] = observedSat; out[at + 2] = observedLight; out[at + 3] = weight;
  return out;
}

const reading = [0, 0, 0, 0];

/**
 * Match the foliage hue to leaf-on imagery where several crown samples are green. `seen` (readCrown) stands in for the
 * photo when it was read before.
 */
export function crownColour(sample, x, z, radius, conifer, random, seen = null) {
  const hue = conifer ? 0.30 + 0.052 * random() : 0.22 + 0.064 * random();
  const saturation = 0.26 + 0.12 * random();
  const lightness = conifer ? 0.28 + 0.061 * random() : 0.345 + 0.075 * random();
  const fallback = new THREE.Color().setHSL(hue, saturation, lightness, THREE.SRGBColorSpace);
  const [observedHue, observedSat, observedLight, weight] = seen ?? readCrown(sample, x, z, radius, reading);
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

const SIZE = 256;
const TAU = Math.PI * 2;

// One texture holds coverage and brightness for broad leaves (RG) and needles (BA).
// Both masks are generated once per world so the game doesn't download foliage art.
export function makeLeafTexture() {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < data.length; i += 4) data[i + 1] = data[i + 3] = 214;

  for (const needle of [false, true]) {
    const channel = needle ? 2 : 0;
    const random = treeRandom(needle ? 6017 : 10701);
    // A complete twig and its leaf blades share the same mask. This gives
    // branches a continuous silhouette against the sky, even between lobes.
    const paint = (px, py, coverage, light) => {
      const index = (py * SIZE + px) * 4 + channel;
      if (coverage <= 0 || coverage < data[index]) return;
      data[index] = Math.min(255, coverage);
      data[index + 1] = Math.min(255, light);
    };
    const twig = (x, y, u, v) => {
      const steps = Math.ceil(Math.hypot(u - x, v - y) * 1.4);
      for (let i = 0; i < steps; i++) {
        const a = Math.floor(x + (u - x) * i / steps);
        const b = Math.floor(y + (v - y) * i / steps);
        paint(a, b, 220, 68);
        paint(a + 1, b, 152, 94);
      }
    };
    const sprigs = needle ? 23 : 26;
    const forks = [[SIZE / 2, SIZE / 2]];
    for (let c = 0; c < sprigs; c++) {
      const direction = c * 2.39996;
      const spread = 85 * Math.sqrt((c + .5) / sprigs);
      const x = SIZE / 2 + Math.cos(direction) * spread;
      const y = SIZE / 2 + Math.sin(direction) * spread;
      // Join the closest inner branch instead of sending a straight
      // spoke from every spray back to the centre of the card.
      let parent = forks[0], best = Infinity;
      for (const f of forks) {
        const d = (f[0] - x) ** 2 + (f[1] - y) ** 2;
        if (d < best) { best = d; parent = f; }
      }
      twig(parent[0], parent[1], x, y);
      forks.push([x, y]);
      for (let fork = -1; fork <= 1; fork++) {
        const axis = direction + fork * 1.04 + (random() - .5) * .65;
        const dx = Math.cos(axis) * (18 + 7 * random());
        const dy = Math.sin(axis) * (18 + 7 * random());
        twig(x, y, x + dx, y + dy);
        const count = needle ? 24 : 12;
        for (let i = 0; i < count; i++) {
          const t = (i + random()) / count;
          const angle = axis + (i % 2 ? 1 : -1) * (.54 + random() * 1.03);
          const cos = Math.cos(angle), sin = Math.sin(angle);
          const length = needle ? 5.6 + 3 * random() : 4.7 + random() * 2.9;
          const width = needle ? .85 + random() * .77 : length * (.36 + .26 * random());
          const cx = x + dx * t + cos * length * .82;
          const cy = y + dy * t + sin * length * .82;
          const shade = 118 + 81 * random() + 28 * t;
          for (let py = Math.max(0, Math.floor(cy - length)); py < Math.min(SIZE, cy + length); py++) {
            for (let px = Math.max(0, Math.floor(cx - length)); px < Math.min(SIZE, cx + length); px++) {
              const a = px + .5 - cx, b = py + .5 - cy;
              const u = (a * cos + b * sin) / length;
              const v = (-a * sin + b * cos) / width;
              // Pointed tip, fuller base and a highlight down the midrib.
              const shape = 1 - u * u - Math.abs(v) * (.84 + .21 * u);
              const vein = !needle && Math.abs(v) < .16 ? 34 : 0;
              paint(px, py, shape * 890, shade + vein + 27 * u - 31 * v);
            }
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
      // A slight fold along the diagonal keeps the cluster from collapsing
      // to a straight line when viewed under the tree.
      if (u !== v) p.addScaledVector(normal, -.19 * width);
      pos.push(p.x, THREE.MathUtils.clamp(p.y, -1, 1), p.z);
      // Curve the light across each spray without tessellating the card.
      const leafNormal = normal.clone().addScaledVector(right, (u - .5) * .72)
        .addScaledVector(up, (v - .5) * .84).normalize();
      normals.push(leafNormal.x, leafNormal.y, leafNormal.z);
      uv.push(u, v);
      shades.push(shade * (.82 + .25 * v));
      surfaces.push(needle ? 2 : 1);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  const stem = (y) => new THREE.Vector3(.029 * (y + 1), y, -.018 * (y + 1));
  // The trunk ends inside this tapered leader. Keep its base inside
  // the trunk so a wide, shallow crown cannot create a hanging stump.
  parts.push(branch(stem(-.82), stem(.93), needle ? .032 : .024, .12));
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
        const thickness = (needle ? .014 : .029) * (1 - i / tiers.length * 0.65);
        if (needle || lowDetail) {
          parts.push(branch(start, end, thickness));
        } else {
          const elbow = start.clone().lerp(end, 0.46);
          elbow.y += .052;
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
