import * as THREE from 'three';

export const CANOPY_SHADOW_GLSL = /* glsl */ `
#ifdef CANOPY_SHADOWS
uniform sampler2D tCanopyShadows;
uniform vec4 uCanopyBounds;
uniform vec3 uCanopyHeights;
uniform vec2 uLightSlope;

float canopyLight(vec3 point) {
  vec2 projected = point.xz - uLightSlope * (point.y - uCanopyHeights.x);
  vec2 uv = (projected - uCanopyBounds.xy) / uCanopyBounds.zw;
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 1.0;
  vec2 sampleTree = texture2D(tCanopyShadows, uv).rg;
  float occluderHeight = uCanopyHeights.y + uCanopyHeights.z * sampleTree.r / max(sampleTree.g, 0.005);
  float coverage = sampleTree.g * smoothstep(0.45, 1.75, occluderHeight - point.y);
  return 1.0 - coverage;
}
#else
float canopyLight(vec3 point) { return 1.0; }
#endif
`;

/** A shared, static light-space texture. The red channel stores canopy height premultiplied by coverage. */
export function buildCanopyShadows(world, sun, terrainDetail = 1, maxTextureSize = 3072) {
  const { bounds, trees } = world;
  if (!trees?.length || sun.y < 0.1) return null;

  const sx = sun.x / sun.y;
  const sz = sun.z / sun.y;
  const reference = world.heightAt((bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2);
  const crowns = [];
  let { minX, minZ, maxX, maxZ } = bounds;
  let low = reference;
  let high = reference + 1;
  for (let i = 0; i < trees.length; i += 5) {
    const x = trees[i], z = trees[i + 1], h = trees[i + 2], measuredRadius = trees[i + 3];
    if (!Number.isFinite(x + z + h + measuredRadius) || h < 1.5 || measuredRadius < 0.35) continue;
    const ground = world.heightAt(x, z);
    if (!Number.isFinite(ground)) continue;
    const conifer = trees[i + 4] > 0.5;
    const radius = conifer ? Math.min(measuredRadius, h * 0.26) : measuredRadius * 0.98;
    const depth = h * (conifer ? 0.39 : 0.34);
    const y = ground + h * (conifer ? 0.57 : 0.62);
    const px = x - sx * (y - reference), pz = z - sz * (y - reference);
    // Project the crown ellipsoid along the sun direction onto a common horizontal plane.
    const rx = Math.hypot(radius, depth * sx), rz = Math.hypot(radius, depth * sz);
    crowns.push({ x: px, z: pz, y, radius, depth, rx, rz, density: conifer ? 0.90 : 0.83 });
    minX = Math.min(minX, px - rx); maxX = Math.max(maxX, px + rx);
    minZ = Math.min(minZ, pz - rz); maxZ = Math.max(maxZ, pz + rz);
    low = Math.min(low, ground - 1);
    high = Math.max(high, y + depth);
  }
  if (!crowns.length) return null;

  const preferred = terrainDetail >= 1.5 ? 1.15 : terrainDetail >= 1 ? 1.55 : 2.15;
  const limit = Math.min(3072, maxTextureSize);
  const cell = Math.max(preferred, Math.max(maxX - minX, maxZ - minZ) / (limit - 4));
  const x0 = Math.floor(minX / cell) * cell - cell;
  const z0 = Math.floor(minZ / cell) * cell - cell;
  const width = Math.ceil((maxX - x0) / cell) + 1;
  const height = Math.ceil((maxZ - z0) / cell) + 1;
  const values = new Uint8Array(width * height * 2);
  const heightRange = high - low;

  for (const crown of crowns) {
    const invRadius = 1 / (crown.radius * crown.radius);
    const a = (sx * sx + sz * sz) * invRadius + 1 / (crown.depth * crown.depth);
    const left = Math.max(0, Math.floor((crown.x - crown.rx - x0) / cell));
    const right = Math.min(width, Math.ceil((crown.x + crown.rx - x0) / cell));
    const top = Math.max(0, Math.floor((crown.z - crown.rz - z0) / cell));
    const bottom = Math.min(height, Math.ceil((crown.z + crown.rz - z0) / cell));
    for (let row = top; row < bottom; row++) {
      const dz = z0 + (row + 0.5) * cell - crown.z;
      for (let col = left; col < right; col++) {
        const dx = x0 + (col + 0.5) * cell - crown.x;
        // Intersect the light ray with the crown. Fade density across its shorter edge chords.
        const b = (dx * sx + dz * sz) * invRadius;
        const c = (dx * dx + dz * dz) * invRadius - 1;
        const d = b * b - a * c;
        if (d <= 0) continue;
        const receiver = (row * width + col) * 2;
        const leafVariation = ((Math.imul(col, 73856093) ^ Math.imul(row, 19349663)) & 255) / 255;
        const coverage = Math.round(255 * Math.min(d / a / 0.56, 1) * crown.density * (0.76 + 0.24 * leafVariation));
        if (!coverage) continue;
        const occluder = crown.y + (Math.sqrt(d) - b) / a;
        const level = Math.round(255 * (occluder - low) / heightRange);
        values[receiver] = Math.max(values[receiver], level);
        values[receiver + 1] = Math.max(values[receiver + 1], coverage);
      }
    }
  }
  // Premultiplication keeps height stable as the linear filter crosses from a crown into open light.
  for (let i = 0; i < values.length; i += 2) values[i] = Math.round(values[i] * values[i + 1] / 255);
  const texture = new THREE.DataTexture(values, width, height, THREE.RGFormat);
  texture.name = 'canopy shadows';
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return {
    texture,
    uniforms: {
      tCanopyShadows: { value: texture },
      uCanopyBounds: { value: new THREE.Vector4(x0, z0, width * cell, height * cell) },
      uCanopyHeights: { value: new THREE.Vector3(reference, low, heightRange) },
      uLightSlope: { value: new THREE.Vector2(sx, sz) },
    },
  };
}
