// Local ground detail from mapped building walls, trees and paved polygons.
import * as THREE from 'three';
import { pointInPolygon } from './world.js';

export const GROUND_DETAIL_GLSL = /* glsl */ `
#ifdef GROUND_DETAIL
uniform sampler2D tGroundDetail;
uniform vec4 uGroundDetailBounds;
uniform vec2 uGroundDetailLevels;
uniform vec4 uGroundDetailTile;
uniform vec4 uForecourtBounds;
uniform vec4 uForecourtTile;

vec4 groundDetailAt(vec2 position) {
  vec2 uv = (position - uGroundDetailBounds.xy) / uGroundDetailBounds.zw;
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return vec4(0.0);
  vec2 sampleUv = clamp(uv * uGroundDetailTile.xy, uGroundDetailTile.zw, uGroundDetailTile.xy - uGroundDetailTile.zw);
  return texture2D(tGroundDetail, sampleUv);
}
float forecourtAt(vec2 position) {
  if (uForecourtTile.z <= 0.0) return 0.0;
  vec2 uv = (position - uForecourtBounds.xy) / uForecourtBounds.zw;
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 0.0;
  return texture2D(tGroundDetail, uForecourtTile.xy + uv * uForecourtTile.zw).a;
}
float contactFromDetail(vec4 detail, float pointHeight) {
  // Decoding both height bytes linearly preserves the hardware texture interpolation.
  float groundHeight = uGroundDetailLevels.x + dot(detail.gb, vec2(255.0, 65280.0)) * uGroundDetailLevels.y;
  return detail.r * (1.0 - smoothstep(0.25, 1.4, pointHeight - groundHeight));
}
#else
vec4 groundDetailAt(vec2 position) { return vec4(0.0); }
float contactFromDetail(vec4 detail, float pointHeight) { return 0.0; }
#endif

float contactShadow(vec3 point) {
  return contactFromDetail(groundDetailAt(point.xz), point.y);
}
`;

function paintSegment(atlas, ax, az, bx, bz, core, reach, density) {
  const { values, x0, z0, width, height, cell, channels } = atlas;
  const left = Math.max(0, Math.floor((Math.min(ax, bx) - reach - x0) / cell));
  const right = Math.min(width, Math.ceil((Math.max(ax, bx) + reach - x0) / cell));
  const top = Math.max(0, Math.floor((Math.min(az, bz) - reach - z0) / cell));
  const bottom = Math.min(height, Math.ceil((Math.max(az, bz) + reach - z0) / cell));
  const dx = bx - ax, dz = bz - az;
  const invLength = 1 / (dx * dx + dz * dz || 1);
  const reachSquared = reach * reach;
  for (let j = top; j < bottom; j++) {
    const z = z0 + (j + 0.5) * cell - az;
    for (let i = left; i < right; i++) {
      const x = x0 + (i + 0.5) * cell - ax;
      const along = Math.max(0, Math.min(1, (x * dx + z * dz) * invLength));
      const offX = x - dx * along, offZ = z - dz * along;
      const squared = offX * offX + offZ * offZ;
      if (squared >= reachSquared) continue;
      const opacity = 1 - THREE.MathUtils.smoothstep(Math.sqrt(squared), core, reach);
      const at = (j * width + i) * channels;
      values[at] = Math.max(values[at], Math.round(density * opacity));
    }
  }
}

function paintPavement(atlas, polygon) {
  const { values, x0, z0, width, height, cell } = atlas;
  const xs = polygon.map(([x]) => x), zs = polygon.map(([, z]) => z);
  const left = Math.max(0, Math.floor((Math.min(...xs) - x0) / cell));
  const right = Math.min(width, Math.ceil((Math.max(...xs) - x0) / cell));
  const top = Math.max(0, Math.floor((Math.min(...zs) - z0) / cell));
  const bottom = Math.min(height, Math.ceil((Math.max(...zs) - z0) / cell));
  for (let j = top; j < bottom; j++) {
    const z = z0 + (j + 0.5) * cell;
    for (let i = left; i < right; i++) {
      const x = x0 + (i + 0.5) * cell;
      if (pointInPolygon(x, z, polygon)) values[(j * width + i) * 4 + 3] = 255;
    }
  }
}

function forecourtAtlas(polygons, limit) {
  if (!polygons.length) return null;
  const points = polygons.flat();
  const xs = points.map(([x]) => x), zs = points.map(([, z]) => z);
  const x0 = Math.floor(Math.min(...xs)) - 1, z0 = Math.floor(Math.min(...zs)) - 1;
  const spanX = Math.ceil(Math.max(...xs)) + 1 - x0, spanZ = Math.ceil(Math.max(...zs)) + 1 - z0;
  const cell = Math.max(0.25, Math.max(spanX, spanZ) / Math.floor(limit / 4));
  const width = Math.ceil(spanX / cell), height = Math.ceil(spanZ / cell);
  const atlas = { values: new Uint8Array(width * height * 4), width, height, x0, z0, cell };
  for (const polygon of polygons) paintPavement(atlas, polygon);
  return atlas;
}

function paintContacts(atlas, world) {
  for (const building of world.course.buildings ?? []) {
    if (building.kind === 'carport' || !Array.isArray(building.poly) || building.poly.length < 3) continue;
    const reach = 1.7 + Math.min(1.35, (building.height ?? 3) * 0.27);
    for (const ring of [building.poly, ...(building.courtyards ?? [])]) {
      for (let p = 0; p < ring.length; p++) {
        const [ax, az] = ring[p];
        const [bx, bz] = ring[(p + 1) % ring.length];
        paintSegment(atlas, ax, az, bx, bz, 0.18, reach, 166);
      }
    }
  }
  const trees = world.trees;
  for (let i = 0; i + 4 < (trees?.length ?? 0); i += 5) {
    const x = trees[i], z = trees[i + 1], crown = trees[i + 3];
    if (!Number.isFinite(x + z + crown) || crown < 0.4) continue;
    const reach = THREE.MathUtils.clamp(crown * 0.38, 1.15, 2.9);
    paintSegment(atlas, x, z, x, z, reach * 0.26, reach, 158);
  }
}

export function buildGroundDetail(world, detail, maxTextureSize = 3072) {
  const { parking = [], paved = [], forecourt = [] } = world.course.features ?? {};
  const limited = detail < 0.8;
  if (limited && !forecourt.length) return null;
  const { minX, minZ, maxX, maxZ } = world.bounds;
  const spanX = maxX - minX, spanZ = maxZ - minZ;
  const high = detail >= 1.5;
  const limit = Math.min(3072, maxTextureSize);
  const patch = forecourtAtlas(forecourt, limit);
  const cell = Math.max(high ? 0.82 : 1.32, spanX / (limit - (patch?.width ?? 0) - 2), spanZ / (limit - 2),
    Math.sqrt(spanX * spanZ / (high ? 4.4e6 : 2.2e6)));
  const width = limited ? 1 : Math.ceil(spanX / cell), height = limited ? 1 : Math.ceil(spanZ / cell);
  const values = new Uint8Array(width * height * 4);
  const atlas = { values, width, height, x0: minX, z0: minZ, cell, channels: 4 };

  // The driving surface grid also includes road and sidewalk widths. Their own meshes
  // already provide sharp edges, so terrain paving is confined to mapped area polygons.
  if (!limited) {
    paintContacts(atlas, world);
    for (const polygon of [...parking, ...paved]) {
      if (polygon.length >= 3) paintPavement(atlas, polygon);
    }
  }

  const { min: heightFloor, scale: heightScale } = world.course.height;
  const rowStride = width * 4;
  for (let j = 0; j < height; j++) {
    const z = minZ + (j + 0.5) * cell;
    for (let i = 0; i < width; i++) {
      const at = (j * width + i) * 4;
      // Height samples one texel beyond the shadow keep its filtered edge on the ground.
      const hasContact = values[at] || values[at - 4] || values[at + 4] ||
        values[at - rowStride - 4] || values[at - rowStride] || values[at - rowStride + 4] ||
        values[at + rowStride - 4] || values[at + rowStride] || values[at + rowStride + 4];
      if (hasContact) {
        const ground = world.heightAt(minX + (i + 0.5) * cell, z);
        const encoded = THREE.MathUtils.clamp(Math.round((ground - heightFloor) / heightScale), 0, 65535);
        values[at + 1] = encoded & 0xff;
        values[at + 2] = encoded >> 8;
      }
    }
  }

  // Keep a small, finer mask beside the city detail so both can use one sampler.
  const textureWidth = width + (patch?.width ?? 0), textureHeight = Math.max(height, patch?.height ?? 0);
  let data = values;
  if (patch) {
    data = new Uint8Array(textureWidth * textureHeight * 4);
    for (let row = 0; row < height; row++) data.set(values.subarray(row * rowStride, (row + 1) * rowStride), row * textureWidth * 4);
    for (let row = 0; row < patch.height; row++) {
      data.set(patch.values.subarray(row * patch.width * 4, (row + 1) * patch.width * 4), (row * textureWidth + width) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, textureWidth, textureHeight, THREE.RGBAFormat);
  texture.name = 'building and tree contact shade with paved areas';
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return {
    texture,
    uniforms: {
      tGroundDetail: { value: texture },
      uGroundDetailBounds: { value: new THREE.Vector4(minX, minZ, width * cell, height * cell) },
      uGroundDetailLevels: { value: new THREE.Vector2(heightFloor, heightScale) },
      uGroundDetailTile: { value: new THREE.Vector4(width / textureWidth, height / textureHeight, 0.5 / textureWidth, 0.5 / textureHeight) },
      uForecourtBounds: { value: patch ? new THREE.Vector4(patch.x0, patch.z0, patch.width * patch.cell, patch.height * patch.cell) : new THREE.Vector4() },
      uForecourtTile: { value: patch ? new THREE.Vector4(width / textureWidth, 0, patch.width / textureWidth, patch.height / textureHeight) : new THREE.Vector4(0, 0, 0, 0) },
    },
  };
}

// Traced in world metres on MSDIS 2023 leaf-off orthophotography, checked against
// 2024 NAIP. Include only the visible curbside, center-row and access-aisle paint.
const CLUBHOUSE_MARKINGS = [
  // Curbside stalls.
  [[127.9, 218.2], [130.7, 221.7]],
  [[133.9, 211.0], [136.6, 215.1]],
  [[136.2, 208.9], [139.1, 212.7]],
  [[138.6, 207.0], [141.2, 210.8]],
  [[140.9, 205.1], [143.5, 209.2]],
  [[143.3, 203.5], [146.1, 207.5]],
  [[146.3, 201.6], [148.9, 205.4]],
  [[153.2, 200.0], [154.8, 202.5]],
  [[155.5, 196.8], [157.8, 200.9]],
  [[158.3, 195.5], [160.4, 199.7]],
  [[161.0, 194.3], [163.2, 198.4]],
  [[163.8, 193.2], [166.0, 197.3]],
  [[167.1, 191.9], [169.2, 196.3]],
  [[171.4, 193.6], [172.3, 196.2]],
  // Back-to-back stalls.
  [[138.4, 223.1], [143.3, 231.3]],
  [[140.5, 220.9], [145.7, 229.4]],
  [[142.5, 218.8], [147.8, 227.1]],
  [[144.9, 216.7], [150.0, 224.9]],
  [[147.3, 214.8], [152.5, 223.0]],
  [[150.0, 213.2], [154.9, 221.3]],
  [[152.6, 211.5], [157.5, 219.6]],
  [[140.9, 227.1], [146.0, 222.3]],
  [[146.0, 222.3], [150.0, 218.7]],
  [[150.0, 218.7], [155.0, 215.7]],
  // Striped access aisle.
  [[130.1, 215.4], [132.2, 213.0]],
  [[132.2, 213.0], [134.7, 216.6]],
  [[134.7, 216.6], [132.7, 219.2]],
  [[132.7, 219.2], [130.1, 215.4]],
  [[130.6, 216.2], [131.4, 213.8]],
  [[131.3, 217.0], [132.5, 213.4]],
  [[132.0, 217.9], [133.1, 214.4]],
  [[132.7, 218.8], [133.7, 215.4]],
  [[133.4, 218.2], [134.4, 216.3]],
];

export function clubhouseLot(course) {
  return course.features?.paved?.find(polygon => pointInPolygon(149, 218, polygon));
}

export function buildClubhousePaint(world, maxTextureSize = 1024) {
  if (!clubhouseLot(world.course)) return null;

  const x0 = 126, z0 = 190, spanX = 48, spanZ = 43;
  const cell = Math.max(0.05, spanX / Math.min(1024, maxTextureSize));
  const width = Math.ceil(spanX / cell), height = Math.ceil(spanZ / cell);
  const values = new Uint8Array(width * height);
  const atlas = { values, width, height, x0, z0, cell, channels: 1 };
  for (const [[ax, az], [bx, bz]] of CLUBHOUSE_MARKINGS) {
    paintSegment(atlas, ax, az, bx, bz, 0.035, 0.078, 255);
  }
  const texture = new THREE.DataTexture(values, width, height, THREE.RedFormat);
  texture.name = 'Chillicothe Country Club parking markings';
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return {
    texture,
    uniforms: {
      tClubhousePaint: { value: texture },
      uClubhousePaintBounds: { value: new THREE.Vector4(x0, z0, width * cell, height * cell) },
    },
  };
}
