// Per-building wear for the facade and roof materials: a coarse world-space map with one
// value per building footprint (dilated past the eaves), sampled by the building shader.
//
// Wear runs from 0 (new or freshly painted) to 1 (old, neglected). A fit may set it through
// `style.condition` (or `condition` on the building): a number from 0 (ruined) to 1 (like
// new), or one of the words in CONDITION_WORDS. Buildings without one get a stable value
// from their id or footprint, so the same house always weathers the same way.
import * as THREE from 'three';
import { eachInside, rowCrossings } from './polygon-rows.js';

export const CONDITION_WORDS = { new: 1, excellent: 0.9, good: 0.72, fair: 0.5, worn: 0.32, poor: 0.18, derelict: 0.05 };

const placeholder = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RedFormat);
placeholder.needsUpdate = true;

/** Shared by reference into every building material (`matFacadeUniforms`). */
export const MAT_CONDITION = {
  tMatCondition: { value: placeholder },
  // x0, z0, 1 / width, 1 / depth of the map in metres; zero size means no map yet.
  uMatCondition: { value: new THREE.Vector4(0, 0, 0, 0) },
};

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return (h >>> 0) / 4294967295;
}

/** Fitted condition (0 ruined .. 1 like new) or null. */
export function fittedCondition(b) {
  const c = b?.style?.condition ?? b?.condition;
  if (typeof c === 'string' && Object.hasOwn(CONDITION_WORDS, c)) return CONDITION_WORDS[c];
  return Number.isFinite(c) ? Math.max(0, Math.min(1, c)) : null;
}

/** Wear (0 new .. 1 neglected) of one building. Pure and stable. */
export function buildingWear(b) {
  const fitted = fittedCondition(b);
  if (fitted != null) return 1 - fitted;
  // A building measured from photos already wears its photographed colours: only light, even ageing on top.
  if (b?.industrialSite) return 0.24;
  const poly = b?.poly ?? [];
  let cx = 0, cz = 0;
  for (const [x, z] of poly) { cx += x; cz += z; }
  const key = b?.id != null ? String(b.id) : poly.length ? `${(cx / poly.length).toFixed(1)},${(cz / poly.length).toFixed(1)}` : '';
  const h = hashString(key);
  // Most houses are lived-in and middling; a few are fresh, a few neglected.
  return 0.12 + 0.76 * (0.5 + 0.5 * Math.sign(h - 0.5) * Math.pow(Math.abs(2 * h - 1), 1.6));
}

/**
 * Rasterise every building into the shared map. `buildings` are {poly: [[x, z]...]} in world
 * metres. Returns the texture (also installed into MAT_CONDITION).
 */
export function matConditionMap(buildings, { maxSize = 2048, pad = 1.4 } = {}) {
  const list = (buildings ?? []).filter(b => Array.isArray(b?.poly) && b.poly.length >= 3);
  if (!list.length) return null;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const b of list) for (const [x, z] of b.poly) {
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  minX -= pad + 2; minZ -= pad + 2; maxX += pad + 2; maxZ += pad + 2;
  const cell = Math.max(1, (maxX - minX) / maxSize, (maxZ - minZ) / maxSize);
  const w = Math.ceil((maxX - minX) / cell), h = Math.ceil((maxZ - minZ) / cell);
  const data = new Uint8Array(w * h), crossings = [];
  for (const b of list) {
    const value = 1 + Math.round(254 * buildingWear(b));
    const poly = b.poly;
    let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity;
    for (const [x, z] of poly) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (z < bz0) bz0 = z; if (z > bz1) bz1 = z; }
    const i0 = Math.max(0, Math.floor((bx0 - pad - minX) / cell)), i1 = Math.min(w - 1, Math.ceil((bx1 + pad - minX) / cell));
    const j0 = Math.max(0, Math.floor((bz0 - pad - minZ) / cell)), j1 = Math.min(h - 1, Math.ceil((bz1 + pad - minZ) / cell));
    for (let j = j0; j <= j1; j++) {
      const z = minZ + (j + 0.5) * cell, at = j * w;
      eachInside(rowCrossings(poly, z, crossings), minX, cell, i0, i1 + 1, (i) => { data[at + i] = value; });
      for (let i = i0; i <= i1; i++) {
        const x = minX + (i + 0.5) * cell;
        if (data[at + i] === value) continue; // inside, or a neighbour's of the same wear
        for (let k = 0, n = poly.length; k < n; k++) {
          const ax = poly[k][0], az = poly[k][1], next = poly[k + 1 === n ? 0 : k + 1], qx = next[0], qz = next[1];
          const dx = qx - ax, dz = qz - az, L2 = dx * dx + dz * dz || 1e-9;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
          const ex = x - ax - t * dx, ez = z - az - t * dz;
          if (ex * ex + ez * ez <= pad * pad) { data[at + i] = value; break; }
        }
      }
    }
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RedFormat);
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  MAT_CONDITION.tMatCondition.value = texture;
  MAT_CONDITION.uMatCondition.value.set(minX, minZ, 1 / (w * cell), 1 / (h * cell));
  return texture;
}

export const MAT_CONDITION_GLSL = /* glsl */ `
uniform sampler2D tMatCondition;
uniform vec4 uMatCondition;
// Wear of the building at this facade or roof pixel: 0 new .. 1 neglected.
float matWearAt(vec3 pos, vec3 N) {
  vec2 p = pos.xz - N.xz * 0.45;
  vec2 uv = (p - uMatCondition.xy) * uMatCondition.zw;
  if (uMatCondition.z > 0.0 && all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)))) {
    float v = textureLod(tMatCondition, uv, 0.0).r;
    if (v > 0.002) return clamp((v * 255.0 - 1.0) / 254.0, 0.0, 1.0);
  }
  return 0.25 + 0.5 * matHash(floor(pos.xz / 18.0) + 71.0);
}
`;
