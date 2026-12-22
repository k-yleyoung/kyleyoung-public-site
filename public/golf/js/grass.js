// Near ground plants in two instanced draws.
// Blades: mown lawn tufts with worn and lush patches, clover, dandelions and weeds in
// sidewalk cracks, plus taller unmown grass on Green Hills' native rough and along the
// railway and creek banks. Crops: corn and soybean rows in the fields outside town.
// All of it bends in the weather wind and away from the player or their car, and
// follows the season (veg-uniforms.js).
import * as THREE from 'three';
import { SURFACE } from './config.js';
import { STREET_LIGHT_GLSL } from './street-lights.js';
import { HEADLIGHT_GLSL } from './headlight-shader.js';
import { vegUniforms, VEG_SEASON_GLSL } from './veg-uniforms.js';
import { atlasCell, makeLeafDetailTexture } from './veg-tree-models.js';
import { NOISE_GLSL } from './terrain.js';
import { createThickets } from './veg-hedges.js';

const STEP = 0.48, RADIUS = 20;
const MASK_MARGIN = 16;
// grassType: 0 lawn, 0.71..1 unmown (scaled taller), -1 clover, -2 dandelion, -3 crack weed.
export const GRASS = Object.freeze({ LAWN: 0, CLOVER: -1, DANDELION: -2, WEED: -3 });
const VERGE_RAIL = 7.5, VERGE_WATER = 6;
const CROP_RANGE = 72, CROP_SEGMENT = 4, CROP_ROW = 0.76;
// A crop pixel counts only inside a real field: most of the cover pixels within FIELD_CORE
// (about 28 m square at 4 m per pixel) must be field too. No rows near buildings or on
// surveyed mown lawns.
const FIELD_CORE = 3, FIELD_SHARE = 0.7, CROP_BUILDING_CLEAR = 40, CROP_CELL = 32;

/**
 * Keep only field pixels (value 3) whose (2r+1)^2 neighbourhood is at least `share` field;
 * isolated or thin patches (a lawn the aerial classifier mistook for a crop) become
 * `fallback(i)`. Pure: works on any Uint8Array mask of width w.
 */
export function fieldCore(mask, w, h, r = FIELD_CORE, share = FIELD_SHARE, fallback = () => 0) {
  const sum = new Uint32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let line = 0;
    for (let x = 0; x < w; x++) {
      line += mask[y * w + x] === 3 ? 1 : 0;
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + line;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mask[i] !== 3) continue;
      const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1);
      const n = sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0];
      if (n < share * (x1 - x0) * (y1 - y0)) mask[i] = fallback(i);
    }
  }
  return mask;
}

// The lawn classes of one atlas pixel pair (see classify below), as bits for the compact copy on medium. Cover: blue
// > 56 is a crop field; red > 132 with green < 124 is lawn. Finish: red <= 82 is unpaved; blue >= 100 is grass;
// blue > 193 is a lawn island.
const BIT_FIELD = 1, BIT_LAWN = 2, BIT_UNPAVED = 4, BIT_GRASS = 8, BIT_ISLAND = 16;
const DENSITY = new Uint8Array(32);
for (let b = 0; b < 32; b++) {
  DENSITY[b] = b & BIT_FIELD ? (b & BIT_UNPAVED ? 3 : 0) : !(b & BIT_UNPAVED) || !(b & BIT_GRASS) ? 0 : b & BIT_ISLAND ? 2 : b & BIT_LAWN ? 1 : 0;
}

/**
 * The two ground atlases, read once per texture version at the cover's size and alignment (the finish image may be a
 * different resolution), for the density windows below. Reading any part of an atlas copies the whole atlas canvas
 * back from the GPU (about 10 ms whatever the part's size) and every getImageData costs a few ms more, so the windows
 * read these copies instead of drawing their own. High keeps the pixels (about 16 MB per atlas in the city); `compact`
 * (medium, phones) keeps one byte of lawn classes per pixel (about 4 MB), for a little more work at each read.
 * Exported for tests.
 */
export function atlasPixels(cover, finish, { compact = false } = {}) {
  const { width, height } = cover.image;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const pixels = image => {
    canvas.width = width; canvas.height = height;
    ctx.drawImage(image, 0, 0, width, height);
    const data = ctx.getImageData(0, 0, width, height).data;
    canvas.width = canvas.height = 1;
    return data;
  };
  const bits = compact ? new Uint8Array(width * height) : null;
  // The texture versions read (none yet) and, on high, their pixels.
  let coverRead = NaN, finishRead = NaN, plants = null, surface = null;
  const update = () => {
    if (!Object.is(coverRead, cover.version)) {
      coverRead = cover.version;
      plants = null; // let the old pixels go before reading the new ones
      const p = pixels(cover.image);
      if (!bits) plants = p;
      else for (let i = 0, k = 0; i < bits.length; i++, k += 4) {
        bits[i] = (bits[i] & ~(BIT_FIELD | BIT_LAWN)) | (p[k + 2] > 56 ? BIT_FIELD : 0) | (p[k] > 132 && p[k + 1] < 124 ? BIT_LAWN : 0);
      }
    }
    if (!Object.is(finishRead, finish.version)) {
      finishRead = finish.version;
      surface = null;
      const f = pixels(finish.image);
      if (!bits) surface = f;
      else for (let i = 0, k = 0; i < bits.length; i++, k += 4) {
        bits[i] = (bits[i] & (BIT_FIELD | BIT_LAWN)) | (f[k] <= 82 ? BIT_UNPAVED : 0) | (f[k + 2] >= 100 ? BIT_GRASS : 0) | (f[k + 2] > 193 ? BIT_ISLAND : 0);
      }
    }
  };
  return {
    width, height,
    /**
     * Lawn density (0 none, 1 lawn, 2 lawn island, 3 crop field) and grass (1 where the finish atlas says unpaved
     * grass) for the w x h window at column x, row z.
     */
    classify(x, z, w, h, density, grass) {
      update();
      for (let r = 0, i = 0; r < h; r++) {
        if (bits) {
          for (let c = 0, k = (z + r) * width + x; c < w; c++, i++, k++) {
            const b = bits[k];
            density[i] = DENSITY[b];
            grass[i] = (b & BIT_UNPAVED) && (b & BIT_GRASS) ? 1 : 0;
          }
          continue;
        }
        for (let c = 0, p = ((z + r) * width + x) * 4; c < w; c++, i++, p += 4) {
          grass[i] = surface[p] <= 82 && surface[p + 2] >= 100 ? 1 : 0;
          // Crop fields (cover blue) are kept separately for the row crops.
          if (plants[p + 2] > 56) { if (surface[p] <= 82) density[i] = 3; continue; }
          if (surface[p] > 82 || surface[p + 2] < 100) continue;
          const island = surface[p + 2] > 193;
          if (island || (plants[p] > 132 && plants[p + 1] < 124)) density[i] = island ? 2 : 1;
        }
      }
    },
    release() { coverRead = finishRead = NaN; plants = surface = null; },
  };
}

/** Lawn density around the player: 0 none, 1 lawn, 2 lawn island, 3 crop field. Exported for tests. */
export function lawnMask(atlas, { minX, minZ, maxX, maxZ }, margin = MASK_MARGIN) {
  const { width, height } = atlas;
  const column = x => Math.floor((x - minX) * width / (maxX - minX));
  const row = z => Math.floor((z - minZ) * height / (maxZ - minZ));
  let area = null;

  function prepare(x0, z0, x1, z1) {
    const left = Math.max(0, column(x0)), top = Math.max(0, row(z0));
    const right = Math.min(width, column(x1) + 1), bottom = Math.min(height, row(z1) + 1);
    if (right <= left || bottom <= top) return;
    if (area && left >= area.x && top >= area.z && right <= area.right && bottom <= area.bottom) return;

    // A padded window around the nearby clusters.
    const x = Math.max(0, left - margin), z = Math.max(0, top - margin);
    const endX = Math.min(width, right + margin), endZ = Math.min(height, bottom + margin);
    const w = endX - x, h = endZ - z;
    const density = new Uint8Array(w * h), grass = new Uint8Array(w * h);
    atlas.classify(x, z, w, h, density, grass);
    // Mistaken field pixels in town go back to lawn where the surface atlas says grass.
    fieldCore(density, w, h, FIELD_CORE, FIELD_SHARE, i => grass[i]);
    area = { x, z, right: endX, bottom: endZ, width: w, density };
  }

  function densityAt(x, z) {
    const c = column(x), r = row(z);
    if (!area || c < area.x || r < area.z || c >= area.right || r >= area.bottom) return 0;
    return area.density[(r - area.z) * area.width + c - area.x];
  }

  return { prepare, densityAt, invalidate() { area = null; } };
}

// One pixel (RGBA bytes) of a world-aligned atlas image, read from a window around the queries.
function atlasReader(texture, { minX, minZ, maxX, maxZ }, reach = 96) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const pixel = [0, 0, 0, 0];
  let area = null;
  return {
    at(x, z) {
      const { width, height } = texture.image;
      const c = Math.floor((x - minX) * width / (maxX - minX)), r = Math.floor((z - minZ) * height / (maxZ - minZ));
      pixel[0] = pixel[1] = pixel[2] = pixel[3] = 0;
      if (c < 0 || r < 0 || c >= width || r >= height) return pixel;
      if (!area || c < area.x || r < area.z || c >= area.x + area.w || r >= area.z + area.h) {
        const x0 = Math.max(0, c - reach), z0 = Math.max(0, r - reach);
        const w = Math.min(width, c + reach) - x0, h = Math.min(height, r + reach) - z0;
        canvas.width = w; canvas.height = h;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(texture.image, -x0, -z0, width, height);
        area = { x: x0, z: z0, w, h, data: ctx.getImageData(0, 0, w, h).data };
      }
      const k = ((r - area.z) * area.w + c - area.x) * 4;
      for (let i = 0; i < 4; i++) pixel[i] = area.data[k + i];
      return pixel;
    },
    invalidate() { area = null; },
  };
}

function blades() {
  const points = [], tones = [], parts = [];
  // A bent central spray surrounded by lower blades on the outside of
  // the tuft. The outer roots sit a little deeper for sloping lawns.
  for (let i = 0; i < 9; i++) {
    const tall = i < 3;
    const a = i * 2.4, extent = .013 + .008 * (i % 4) + (tall ? 0 : .043);
    const height = .043 + .017 * (i % 3) + (tall ? .021 : 0);
    const x = Math.cos(a) * extent, z = Math.sin(a) * extent;
    const width = tall ? .0065 + i * .0007 : .005;
    const acrossX = -Math.sin(a) * width, acrossZ = Math.cos(a) * width;
    const base = tall ? 0 : -.009;
    const left = [x - acrossX, base, z - acrossZ];
    const right = [x + acrossX, base, z + acrossZ];
    const reach = tall ? 2.12 : 1.24 + .22 * Math.sin(i * 1.953);
    const tip = [x * reach, height, z * reach];
    if (tall) {
      const shoulder = [x * 1.31 + 0.48 * acrossX, height * 0.63, z * 1.31 + 0.48 * acrossZ];
      points.push(...left, ...right, ...shoulder, ...left, ...shoulder, ...tip);
      tones.push(0.08, 0.22, 0.62, 0.08, 0.62, 0.82 + i * 0.07);
    } else {
      points.push(...left, ...right, ...tip);
      tones.push(0.16, 0.26, 0.69 + (i % 3) * 0.09);
    }
  }
  while (parts.length < tones.length) parts.push(0);
  // Clover leaves (three round leaflets) and a flower head: collapsed unless the
  // instance is clover, a dandelion or a weed.
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + .4, r = .016;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const y = .022 + .004 * k;
    for (const [dx, dz] of [[-.011, -.011], [.011, -.011], [.011, .011], [-.011, -.011], [.011, .011], [-.011, .011]]) {
      points.push(cx + dx, y, cz + dz);
      tones.push(0.55 + .1 * k);
      parts.push(1);
    }
  }
  // Flower head: a small double-sided disc on a stem at the top of the tuft.
  const head = .072;
  for (const [dx, dz] of [[-.009, 0], [.009, 0], [0, .009], [-.009, 0], [0, .009], [0, -.009], [.009, 0], [0, -.009], [0, .009]]) {
    points.push(dx, head + (dx === 0 && dz === 0 ? .004 : 0), dz);
    tones.push(1);
    parts.push(2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('tone', new THREE.Float32BufferAttribute(tones, 1));
  geometry.setAttribute('part', new THREE.Float32BufferAttribute(parts, 1));
  return geometry;
}

function hash(x, z) {
  let n = Math.imul(x, 0x1f1f1f1f) ^ Math.imul(z, 0x5bd1e995);
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

function valueNoise(x, z, size, salt = 0) {
  const sx = x / size, sz = z / size;
  const ix = Math.floor(sx), iz = Math.floor(sz), fx = sx - ix, fz = sz - iz;
  const smooth = t => t * t * (3 - 2 * t);
  const u = smooth(fx), v = smooth(fz);
  const h = (a, b) => hash(a + salt * 7919, b - salt * 104729);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(h(ix, iz), h(ix + 1, iz), u),
    THREE.MathUtils.lerp(h(ix, iz + 1), h(ix + 1, iz + 1), u), v);
}

function tuftPatch(x, z) {
  return valueNoise(x, z, 6.8);
}

/** What grows in one lawn cell: { type, scale } by deterministic patches. Pure; exported for tests. */
export function lawnPlant(px, pz, roll) {
  const clover = valueNoise(px, pz, 2.3, 1);
  const worn = valueNoise(px, pz, 9.5, 2);
  // Thin, worn ground under heavy use and in dry spots.
  if (worn > 0.74 && roll < (worn - 0.74) * 2.6) return null;
  if (clover > 0.7) return { type: GRASS.CLOVER, scale: 0.8 + 0.4 * roll };
  if (roll < 0.018 + 0.05 * Math.max(0, worn - 0.45)) return { type: GRASS.DANDELION, scale: 0.9 + 0.5 * roll / 0.07 };
  return { type: GRASS.LAWN, scale: 0.65 + 0.69 * roll };
}

/** Distance (m) from (x, z) to a polyline [[x, z], ...]. */
export function polylineDistance(pts, x, z) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

const BLADE_VERTEX = /* glsl */ `
  uniform sampler2D shade;
  uniform vec4 bounds;
  uniform vec2 uGrassCenter;
  uniform float uNight, uCloud;
  uniform vec4 uVegPush;
  attribute float tone, part;
  attribute float grassType;
  varying vec3 tint;
  ${VEG_SEASON_GLSL}
  ${NOISE_GLSL}
  #ifdef STREET_LIGHTING
  ${HEADLIGHT_GLSL}
  ${STREET_LIGHT_GLSL}
  #endif
  void main() {
    vec3 root = instanceMatrix[3].xyz;
    float wild = clamp(grassType, 0.0, 1.0);
    float kind = grassType < -0.5 ? -grassType : 0.0;
    float dist = length(cameraPosition.xz - root.xz);
    float fade = 1.0 - smoothstep(mix(4.5, 7.1, wild), mix(8.6, 13.7, wild), dist);
    float edge = 1.0 - smoothstep(6.35, 8.16, length(uGrassCenter - root.xz));
    fade *= edge;
    // Snow buries the lawn; dormant winter turf lies flatter.
    float season = uVegSeason.z;
    fade *= 1.0 - smoothstep(0.25, 0.75, uVegSeason.w) * (1.0 - 0.6 * wild);
    vec3 local = position;
    // Clover leaves only on clover; flower heads on clover, dandelions and weeds.
    float showLeaf = kind > 0.5 && kind < 1.5 ? 1.0 : 0.0;
    float phase = uVegSeason.x;
    float flowering = smoothstep(0.12, 0.3, phase) * (1.0 - smoothstep(1.6, 2.0, phase));
    float showHead = (kind > 0.5 && kind < 2.5 ? 1.0 : 0.0) * flowering;
    if (part > 1.5) local *= showHead;
    else if (part > 0.5) local *= showLeaf;
    else if (kind > 0.5 && kind < 1.5) local *= vec3(0.75, 0.55, 0.75);
    local.y *= mix(0.72, 1.0, season);
    vec4 p = instanceMatrix * vec4(local * fade, 1.0);
    // Bend: tips lean downwind in gusts and away from whoever walks or drives through.
    float h = max(0.0, p.y - root.y);
    float gust = vegGust(root.xz);
    float t = uVegTime * (2.1 + 0.6 * wild) + dot(root.xz, vec2(0.37, 0.29));
    vec2 sway = uVegWind.xy * uVegWind.z * (0.05 + 0.09 * gust) * (0.6 + 0.4 * sin(t));
    sway += vec2(-uVegWind.y, uVegWind.x) * uVegWind.z * 0.02 * sin(t * 1.3 + 1.0);
    vec2 away = root.xz - uVegPush.xy;
    float near = 1.0 - smoothstep(uVegPush.z * 0.35, uVegPush.z, length(away));
    vec2 push = normalize(away + 1e-4) * near * uVegPush.w * 1.6;
    p.xz += (sway + push) * h * (1.0 + 1.2 * wild);
    p.y -= h * near * uVegPush.w * 0.45;
    float light = texture2D(shade, (root.xz - bounds.xy) / bounds.zw).r;
    light = mix(light, 0.70, uCloud * 0.68);
    vec3 illumination = (0.13 + 0.85 * light) * mix(vec3(1.0), vec3(0.16,0.20,0.27), uNight);
    #ifdef STREET_LIGHTING
    if (fade > 0.0 && (uHeadlightCount > 0 || uStreetNight > 0.001)) {
      vec3 up = vec3(0.0, 1.0, 0.0);
      illumination += 0.84 * (streetLightAt(root, up) + headlightAt(root, up));
    }
    #endif
    float sunBleached = fract(instanceMatrix[0].x * 5.39 + instanceMatrix[2].x * 3.71);
    // Lush and worn patches a few metres across, so the lawn is never one flat colour.
    float lush = vnoise(root.xz * 0.29) * 0.65 + vnoise(root.xz * 1.1 + 4.0) * 0.35;
    // Matches the photo-graded lawn below (mat-ground.js LAWN), a shade darker in the blades.
    vec3 green = mix(vec3(0.17,0.225,0.062), vec3(0.25,0.255,0.078), sunBleached);
    green = mix(green * vec3(1.18, 1.0, 0.82), green * vec3(0.78, 0.98, 0.8), smoothstep(0.3, 0.75, lush));
    vec3 straw = mix(vec3(0.21,0.18,0.09), vec3(0.32,0.27,0.14), sunBleached);
    vec3 lawn = mix(vec3(0.052,0.071,0.026), mix(straw, green, season), tone);
    vec3 nativeGreen = mix(vec3(0.198,0.244,0.083), vec3(0.405,0.342,0.142), sunBleached);
    vec3 native = mix(vec3(0.084,0.102,0.032), mix(vec3(0.42,0.35,0.17), nativeGreen, season), tone * tone);
    vec3 col = mix(lawn, native, wild);
    if (kind > 0.5 && kind < 1.5) col = part > 1.5 ? vec3(0.74, 0.72, 0.66) : mix(vec3(0.05,0.075,0.03), vec3(0.10,0.17,0.06), tone) * mix(0.6, 1.0, season);
    else if (kind > 1.5 && kind < 2.5) col = part > 1.5 ? (phase > 1.2 ? vec3(0.7, 0.7, 0.66) : vec3(0.85, 0.62, 0.04)) : col * vec3(0.85, 1.05, 0.8);
    else if (kind > 2.5) col = mix(vec3(0.06,0.08,0.03), vec3(0.17,0.22,0.07), tone) * mix(0.7, 1.0, season);
    tint = col * illumination;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

const CROP_VERTEX = /* glsl */ `
  uniform sampler2D shade;
  uniform vec4 bounds;
  uniform float uNight, uCloud;
  attribute vec4 aCrop; // kind (0 corn, 1 soy), seed, length fraction, row side
  varying vec2 vUv;
  varying vec3 vLight;
  varying float vKind, vSeed, vFade, vSide;
  varying vec3 vWorld;
  ${VEG_SEASON_GLSL}
  void main() {
    vec3 root = instanceMatrix[3].xyz;
    float phase = uVegSeason.x;
    float growth = smoothstep(0.35, 1.05, phase) * (1.0 - smoothstep(2.35, 2.6, phase));
    float stubble = smoothstep(2.4, 2.6, phase) * (1.0 - smoothstep(3.6, 3.95, phase));
    float tall = aCrop.x < 0.5 ? 2.5 : 0.85;
    float height = max(tall * growth, (aCrop.x < 0.5 ? 0.28 : 0.12) * stubble);
    height *= 1.0 - smoothstep(0.3, 0.8, uVegSeason.w) * 0.85;
    vec3 local = position;
    // Soy cards lean apart into a mound; corn stalks stand upright.
    if (aCrop.x > 0.5) local.z += sign(local.z) * 0.2 * position.y;
    local.y *= height;
    vec4 p = instanceMatrix * vec4(local, 1.0);
    float gust = vegGust(root.xz);
    float t = uVegTime * 1.6 + dot(root.xz, vec2(0.11, 0.07));
    p.xz += uVegWind.xy * uVegWind.z * (0.012 + 0.03 * gust) * (0.7 + 0.3 * sin(t)) * position.y * position.y * height;
    float dist = length(cameraPosition.xz - root.xz);
    vFade = (1.0 - smoothstep(${(CROP_RANGE - 22).toFixed(1)}, ${(CROP_RANGE - 4).toFixed(1)}, dist)) * step(0.05, height);
    float light = texture2D(shade, (root.xz - bounds.xy) / bounds.zw).r;
    light = mix(light, 0.70, uCloud * 0.68);
    vLight = (0.13 + 0.85 * light) * mix(vec3(1.0), vec3(0.16,0.20,0.27), uNight);
    vUv = uv;
    vKind = aCrop.x;
    vSeed = aCrop.y;
    vSide = aCrop.w;
    vWorld = p.xyz;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

const CROP_FRAGMENT = /* glsl */ `
  uniform sampler2D tLeafAtlas;
  uniform vec4 uSoyCell;
  uniform vec4 uVegSeason;
  varying vec2 vUv;
  varying vec3 vLight;
  varying float vKind, vSeed, vFade, vSide;
  varying vec3 vWorld;
  float pixelNoise(vec2 pixel) {
    vec3 p = fract(pixel.xyx * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  void main() {
    if (pixelNoise(gl_FragCoord.xy) > vFade) discard;
    float phase = uVegSeason.x;
    float ripe = smoothstep(1.6, 2.15, phase);
    float harvested = smoothstep(2.4, 2.6, phase) * (1.0 - smoothstep(3.6, 3.95, phase));
    vec3 col;
    float along = vUv.x * ${(CROP_SEGMENT).toFixed(1)};
    float y = vUv.y;
    if (vKind < 0.5) {
      // Corn: a stalk every 0.2 m with long arching leaves and a tassel on top.
      float slot = along / 0.2 + vSeed * 7.0;
      float id = floor(slot);
      float x = (fract(slot) - 0.5) * 0.2;
      float r = fract(sin(id * 12.9898 + vSeed * 78.2) * 43758.5);
      bool keep = abs(x) < 0.011 + 0.006 * (1.0 - y);
      for (int k = 0; k < 6; k++) {
        float hk = 0.22 + 0.12 * float(k) + 0.04 * r;
        float side = mod(float(k) + r * 2.0, 2.0) < 1.0 ? 1.0 : -1.0;
        float dx = x * side;
        float reach = 0.34 + 0.12 * r;
        float curve = hk + 0.55 * dx - 0.9 * dx * dx / reach;
        float width = 0.016 * (1.0 - dx / reach);
        if (dx > 0.0 && dx < reach && abs(y - curve) < width) keep = true;
      }
      if (y > 0.9 && abs(x) < 0.03 * (1.0 - (y - 0.9) * 8.0) && fract(x * 90.0) < 0.5) keep = true;
      if (harvested > 0.5) keep = abs(x) < 0.02 && y < 0.95;
      if (!keep) discard;
      vec3 green = mix(vec3(0.16, 0.27, 0.07), vec3(0.24, 0.33, 0.09), r);
      vec3 dry = mix(vec3(0.45, 0.38, 0.22), vec3(0.55, 0.47, 0.3), r);
      col = mix(green, dry, max(ripe, harvested));
      if (y > 0.9) col = mix(col, vec3(0.55, 0.45, 0.25), 0.6);
    } else {
      // Soybeans: rounded plants about 0.34 m apart along the row, each a little different in
      // height, with leafy rims from two overlapping tiles of the broad clump leaf cell.
      float slot = along / 0.34 + vSeed * 5.0 + vSide * 0.5;
      float r = fract(sin(floor(slot) * 12.9898 + vSeed * 78.2) * 43758.5);
      float x = fract(slot) - 0.5;
      float dome = (0.7 + 0.3 * r) * sqrt(max(0.0, 1.0 - 1.6 * x * x));
      float v = clamp(y * 0.62 + 0.06, 0.0, 1.0);
      vec4 a = texture2D(tLeafAtlas, uSoyCell.xy + vec2(0.04 + 0.92 * fract(along / 0.9 + vSeed), 1.0 - v) * 0.25);
      vec4 b = texture2D(tLeafAtlas, uSoyCell.xy + vec2(0.04 + 0.92 * fract(along / 0.9 + vSeed + 0.5), 1.0 - v * 0.9 - 0.04) * 0.25);
      vec4 leaf = a.r >= b.r ? a : b;
      if (y > dome || leaf.r < mix(0.5, 0.75, smoothstep(dome - 0.3, dome, y))) discard;
      if (harvested > 0.5 && fract(leaf.g * 13.0) > 0.3) discard;
      float tone = (0.75 + 0.5 * leaf.b) * (0.86 + 0.28 * r) * (0.9 + 0.2 * fract(leaf.g * 7.0));
      vec3 green = vec3(0.14, 0.25, 0.07) * tone;
      vec3 yellow = vec3(0.5, 0.42, 0.12) * tone;
      vec3 brown = vec3(0.36, 0.27, 0.15) * tone;
      col = mix(green, yellow, smoothstep(1.6, 1.95, phase) * (0.7 + 0.3 * r));
      col = mix(col, brown, smoothstep(1.95, 2.25, phase) + harvested);
    }
    float shadeSide = vSide > 0.5 ? 0.8 : 1.0;
    gl_FragColor = vec4(col * vLight * shadeSide * (0.55 + 0.6 * vUv.y), 1.0);
    #include <colorspace_fragment>
  }`;

function cropGeometry() {
  // Two cards along the row, slightly splayed, so the row has body from every angle.
  const positions = [], uvs = [], indices = [];
  for (const [yaw, offset] of [[0.06, -0.12], [-0.08, 0.12]]) {
    const base = positions.length / 3;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const x = (u - 0.5) * CROP_SEGMENT;
      positions.push(x * c, v, offset + x * s);
      uvs.push(u, v);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return g;
}

export function createLawnBlades(world, tex, { compactAtlas = false } = {}) {
  // One read of each atlas for both density windows.
  const atlas = tex.cover?.image && tex.finish?.image && typeof document !== 'undefined'
    ? atlasPixels(tex.cover, tex.finish, { compact: compactAtlas }) : null;
  const lawn = atlas ? lawnMask(atlas, world.bounds) : null;
  const fields = atlas ? lawnMask(atlas, world.bounds, 48) : null;
  const survey = tex.golf?.survey ? tex.golf : null;
  if (!lawn && !survey) return null;
  const { minX, minZ, maxX, maxZ } = world.bounds;
  const center = new THREE.Vector2();
  const unmown = world.course.unmownYards ?? [];
  const lawns = (world.course.mownLawns ?? []).map(l => l.bounds);
  // Coarse cells near buildings or on surveyed lawns, where no crop row may stand.
  const yards = new Set();
  const markYard = (x0, z0, x1, z1, pad) => {
    for (let cx = Math.floor((x0 - pad) / CROP_CELL); cx <= Math.floor((x1 + pad) / CROP_CELL); cx++)
      for (let cz = Math.floor((z0 - pad) / CROP_CELL); cz <= Math.floor((z1 + pad) / CROP_CELL); cz++) yards.add(cx * 100003 + cz);
  };
  for (const b of world.course.buildings ?? []) {
    if (!b.poly?.length) continue;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [px, pz] of b.poly) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); }
    markYard(x0, z0, x1, z1, CROP_BUILDING_CLEAR);
  }
  for (const [l, t, r, b] of lawns) markYard(l, t, r, b, 8);
  const inYard = (x, z) => yards.has(Math.floor(x / CROP_CELL) * 100003 + Math.floor(z / CROP_CELL));
  const veg = vegUniforms();
  const common = { shade: { value: tex.shade }, bounds: { value: new THREE.Vector4(minX, minZ, maxX - minX, maxZ - minZ) },
    uNight: { value: 0 }, uCloud: { value: 0 }, ...tex.weatherUniforms, ...veg };
  const material = new THREE.ShaderMaterial({
    defines: tex.weatherUniforms?.uStreetNight ? { STREET_LIGHTING: 1 } : {},
    uniforms: { ...common, uGrassCenter: { value: center } },
    vertexShader: BLADE_VERTEX,
    fragmentShader: `
      varying vec3 tint;
      void main() {
        gl_FragColor = vec4(tint, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
  });
  const capacity = (RADIUS * 2 + 1) ** 2;
  const grassType = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
  const geometry = blades();
  geometry.setAttribute('grassType', grassType);
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.name = 'Nearby lawn blades';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;

  // Row crops share the season and wind, and use the soybean leaf cell of the tree atlas.
  const cropCapacity = 7200;
  const cropGeo = cropGeometry();
  const aCrop = new THREE.InstancedBufferAttribute(new Float32Array(cropCapacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  cropGeo.setAttribute('aCrop', aCrop);
  const [su, sv] = atlasCell('broad', true);
  const cropMaterial = new THREE.ShaderMaterial({
    uniforms: { ...common, tLeafAtlas: { value: makeLeafDetailTexture() }, uSoyCell: { value: new THREE.Vector4(su, sv, 0, 0) } },
    vertexShader: CROP_VERTEX, fragmentShader: CROP_FRAGMENT, side: THREE.DoubleSide,
  });
  const crops = new THREE.InstancedMesh(cropGeo, cropMaterial, cropCapacity);
  crops.name = 'Crop rows';
  crops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  crops.frustumCulled = false;
  crops.count = 0;
  crops.visible = false;

  const group = new THREE.Group();
  group.name = 'Ground plants';
  group.add(mesh, crops);

  // Unmown grass out to TALL_RANGE and undergrowth out to THICKET_RANGE.
  const browser = typeof document !== 'undefined';
  const coverAt = tex.cover?.image && browser ? atlasReader(tex.cover, world.bounds) : null;
  const finishAt = tex.finish?.image && browser ? atlasReader(tex.finish, world.bounds) : null;
  const ground = typeof world.streetSurfaceAt === 'function' ? groundContext(world) : null;
  // Paved or built finish, and crop fields (the row crops have them).
  const tilled = (x, z) => (finishAt && finishAt.at(x, z)[0] > 82) || (coverAt && coverAt.at(x, z)[2] > 56);
  const tall = ground ? createTallGrass(world, ground, common, { skip: tilled }) : null;
  const thickets = ground ? createThickets(world, ground, common, {
    canopyShadows: tex.canopyShadows,
    coverAt: coverAt && ((x, z) => coverAt.at(x, z)[1] / 255),
    skip: finishAt && ((x, z) => finishAt.at(x, z)[0] > 82),
  }) : null;
  if (tall) group.add(tall.mesh);
  if (thickets) group.add(thickets.mesh);

  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
  const rails = (world.course.railway ?? []).filter(l => Array.isArray(l?.pts) && l.pts.length >= 2).map(l => l.pts);
  const waters = (world.course.water ?? []).map(w => w?.poly ?? w).filter(p => Array.isArray(p) && p.length > 2).map(p => [...p, p[0]]);
  const bbox = (pts) => pts.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [Infinity, Infinity, -Infinity, -Infinity]);
  const railBoxes = rails.map(bbox), waterBoxes = waters.map(bbox);
  let coverVersion = tex.cover?.version, finishVersion = tex.finish?.version;
  let oldX, oldZ, cropX = Infinity, cropZ = Infinity;
  let lastSeason = -1;
  let lastTime = 0, lastX = NaN, lastZ = NaN, pushSpeed = 0;

  function nativeRough(x, z) {
    if (!survey) return false;
    const { minX, minZ, maxX, maxZ } = survey.bounds;
    if (x <= minX || z <= minZ || x >= maxX || z >= maxZ) return false;
    const { data, width, height } = survey.mask.image;
    const column = Math.floor((x - minX) / (maxX - minX) * width);
    const row = Math.floor((z - minZ) / (maxZ - minZ) * height);
    if (column < 1 || column >= width - 1 || row < 1 || row >= height - 1) return false;
    const at = (row * width + column) * 4 + 3, stride = width * 4;
    // Leave the collar next to a bunker, path or fairway at the normal rough height.
    return data[at] === 255 && data[at - 4] === 255 && data[at + 4] === 255
      && data[at - stride] === 255 && data[at + stride] === 255;
  }

  const _nearLines = [], _nearbyLawns = [], _unmown = [];
  // Unmown verges: railway shoulders and creek and pond banks near the player.
  function vergeLines(x, z, reach) {
    _nearLines.length = 0;
    for (let i = 0; i < rails.length; i++) {
      const b = railBoxes[i];
      if (x > b[0] - reach && x < b[2] + reach && z > b[1] - reach && z < b[3] + reach) _nearLines.push([rails[i], 2.6, VERGE_RAIL]);
    }
    for (let i = 0; i < waters.length; i++) {
      const b = waterBoxes[i];
      if (x > b[0] - reach && x < b[2] + reach && z > b[1] - reach && z < b[3] + reach) _nearLines.push([waters[i], 0.6, VERGE_WATER]);
    }
    return _nearLines;
  }
  function verge(lines, x, z) {
    for (const [pts, inner, outer] of lines) {
      const d = polylineDistance(pts, x, z);
      if (d > inner && d < outer) return 1 - (d - inner) / (outer - inner);
    }
    return 0;
  }

  function placeBlades(x, z) {
    const cx = 4 * Math.round(x / (4 * STEP)), cz = 4 * Math.round(z / (4 * STEP));
    if (cx === oldX && cz === oldZ) return;
    oldX = cx; oldZ = cz;
    lawn?.prepare((cx - RADIUS) * STEP, (cz - RADIUS) * STEP, (cx + RADIUS + 1) * STEP, (cz + RADIUS + 1) * STEP);
    _nearbyLawns.length = 0;
    for (let i = 0; i < lawns.length; i++) {
      const box = lawns[i];
      if (x > box[0] - 11 && x < box[2] + 11 && z > box[1] - 11 && z < box[3] + 11) _nearbyLawns.push(box);
    }
    const nearby = _nearbyLawns;
    _unmown.length = 0;
    for (const box of unmown) {
      if (x > box[0]-11 && x < box[2]+11 && z > box[1]-11 && z < box[3]+11) _unmown.push(box);
    }
    const lines = vergeLines(x, z, RADIUS * STEP + VERGE_RAIL);
    let count = 0;
    for (let j = cz - RADIUS; j <= cz + RADIUS; j++) {
      for (let i = cx - RADIUS; i <= cx + RADIUS; i++) {
        const rotation = hash(i, j), jitter = hash(j, ~i);
        const px = (i + 0.09 + 0.82 * rotation) * STEP, pz = (j + 0.09 + 0.82 * jitter) * STEP;
        let wild = 0;
        // Use the same wind-bent stems as native rough. The surface
        // check below cuts the clumps around foundations and walks.
        for (let k=0;k<_unmown.length;k++) {
          const box = _unmown[k];
          if (px>box[0] && px<box[2] && pz>box[1] && pz<box[3]) {
            const patch = tuftPatch(px,pz);
            if (jitter < .39+.59*patch) wild = .71+.29*patch;
          }
        }
        if (!wild && nativeRough(px, pz)) {
          const patch = tuftPatch(px, pz);
          if (jitter < 0.10 + 0.57 * patch * patch) wild = 0.71 + 0.29 * patch;
        }
        let density = wild ? 0 : lawn?.densityAt(px, pz) ?? 0;
        if (density === 3) density = 0;
        const surface = world.streetSurfaceAt(px, pz);
        let type = GRASS.LAWN, size = 0.65 + 0.69 * jitter;
        if (!wild && !density && surface === SURFACE.ROUGH && lines.length) {
          const v = verge(lines, px, pz);
          const patch = tuftPatch(px, pz);
          if (v > 0 && jitter < 0.3 + 0.6 * v * (0.4 + 0.6 * patch)) wild = 0.75 + 0.25 * patch;
        }
        if (!wild && surface === SURFACE.PATH) {
          // A few weeds where the sidewalk slabs and driveway cracks meet.
          if (jitter > 0.03 || !density && !nearby.length && hash(i * 3, j * 5) > 0.5) continue;
          type = GRASS.WEED; size = 0.8 + 6 * jitter;
        } else {
          if (!wild && !density && !nearby.some(([l, t, r, b]) => px > l && px < r && pz > t && pz < b)) continue;
          if (surface !== SURFACE.ROUGH && !(density === 2 && surface === SURFACE.ROAD)) continue;
          if (!wild) {
            const plant = lawnPlant(px, pz, jitter);
            if (!plant) continue;
            type = plant.type; size = plant.scale;
          }
        }
        matrix.makeRotationY(rotation * Math.PI * 2);
        if (wild) scale.set(1.55 + 0.95 * rotation, 2.4 + 4.65 * rotation, 1.55 + 0.95 * rotation);
        else if (type === GRASS.WEED) scale.set(size, size * 1.3, size);
        else scale.setScalar(size);
        matrix.scale(scale);
        matrix.setPosition(px, world.heightAt(px, pz) - 0.006, pz);
        grassType.setX(count, wild || type);
        mesh.setMatrixAt(count++, matrix);
      }
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    grassType.needsUpdate = true;
  }

  // Crop rows within CROP_RANGE. Rows run with the field: east-west or north-south per
  // 160 m block; corn or soybeans per block, rotated as farmers do.
  function placeCrops(x, z) {
    if (!fields) return;
    const growing = veg.uVegSeason.value.x;
    const inSeason = growing > 0.35 && growing < 3.9;
    if (!inSeason) { crops.count = 0; crops.visible = false; return; }
    if ((x - cropX) ** 2 + (z - cropZ) ** 2 < 100) return;
    cropX = x; cropZ = z;
    fields.prepare(x - CROP_RANGE, z - CROP_RANGE, x + CROP_RANGE, z + CROP_RANGE);
    let count = 0;
    const blocks = new Map();
    const blockOf = (px, pz) => {
      const bx = Math.floor(px / 160), bz = Math.floor(pz / 160), key = bx * 100003 + bz;
      if (!blocks.has(key)) blocks.set(key, { eastWest: hash(bx, bz) < 0.5, corn: hash(bz * 3, bx * 7) < 0.55 });
      return blocks.get(key);
    };
    for (const eastWest of [true, false]) {
      const rows = Math.floor(2 * CROP_RANGE / CROP_ROW);
      for (let r = 0; r <= rows && count < cropCapacity; r++) {
        const across = Math.floor((eastWest ? z : x) / CROP_ROW) * CROP_ROW + (r - rows / 2) * CROP_ROW;
        const start = Math.floor(((eastWest ? x : z) - CROP_RANGE) / CROP_SEGMENT);
        for (let k = 0; k <= 2 * CROP_RANGE / CROP_SEGMENT && count < cropCapacity; k++) {
          const along = (start + k + 0.5) * CROP_SEGMENT;
          const px = eastWest ? along : across, pz = eastWest ? across : along;
          if ((px - x) ** 2 + (pz - z) ** 2 > CROP_RANGE * CROP_RANGE) continue;
          const block = blockOf(px, pz);
          if (block.eastWest !== eastWest) continue;
          if (fields.densityAt(px, pz) !== 3 || inYard(px, pz)) continue;
          const ground = world.streetSurfaceAt(px, pz);
          if (ground !== SURFACE.ROUGH && ground !== SURFACE.OB) continue;
          matrix.makeRotationY(eastWest ? 0 : Math.PI / 2);
          matrix.setPosition(px, world.heightAt(px, pz) - 0.05, pz);
          crops.setMatrixAt(count, matrix);
          aCrop.setXYZW(count, block.corn ? 0 : 1, hash(Math.round(px * 3), Math.round(pz * 3)), 1, (r % 2));
          count++;
        }
      }
    }
    crops.count = count;
    crops.visible = count > 0;
    crops.instanceMatrix.needsUpdate = true;
    aCrop.needsUpdate = true;
  }

  function update(x, z, eyeHeight) {
    // A distant surface can finish streaming after a fast travel. Refresh
    // both density windows even if the player hasn't moved since arrival.
    if (coverVersion !== tex.cover?.version || finishVersion !== tex.finish?.version) {
      coverVersion = tex.cover?.version;
      finishVersion = tex.finish?.version;
      lawn?.invalidate();
      fields?.invalidate();
      coverAt?.invalidate();
      finishAt?.invalidate();
      tall?.reset();
      thickets?.reset();
      oldX = cropX = Infinity;
    }
    // The player (or their car) pushes the nearby blades aside; faster means wider.
    const now = (globalThis.performance?.now?.() ?? Date.now()) / 1000;
    if (Number.isFinite(lastX) && now > lastTime) {
      const speed = Math.hypot(x - lastX, z - lastZ) / Math.max(1 / 240, now - lastTime);
      pushSpeed += (Math.min(speed, 30) - pushSpeed) * Math.min(1, (now - lastTime) * 4);
    }
    lastTime = now; lastX = x; lastZ = z;
    const moving = Math.min(1, pushSpeed / 5);
    veg.uVegPush.value.set(x, z, 0.7 + 1.5 * moving, 0.25 + 0.75 * moving);
    if (Math.abs(veg.uVegSeason.value.x - lastSeason) > 0.05) { lastSeason = veg.uVegSeason.value.x; cropX = Infinity; }
    mesh.visible = eyeHeight < 18;
    if (eyeHeight < 75) placeCrops(x, z);
    tall?.update(x, z, eyeHeight);
    thickets?.update(x, z, eyeHeight);
    if (!mesh.visible) return;
    center.set(x, z);
    placeBlades(x, z);
  }
  return {
    mesh: group, blades: mesh, crops, tall: tall?.mesh ?? null, thickets: thickets?.mesh ?? null, update,
    stats: () => ({ ...tall?.stats(), ...thickets?.stats() }),
    dispose() {
      mesh.dispose(); geometry.dispose(); material.dispose(); crops.dispose(); cropGeo.dispose(); cropMaterial.dispose();
      tall?.dispose(); thickets?.dispose();
      atlas?.release();
    },
  };
}

// ---------------------------------------------------------------- unmown ground cover
// Street View shows tall grass, weeds and wildflowers in the ditches and verges outside
// town, on pond and lake banks, along the railway and over open land away from houses.
// They are cheap crossed cards out to TALL_RANGE, built per TALL_CHUNK chunk once and
// cached, and drawn in one instanced call. Thickets (veg-hedges.js) share the context.
export const TALL_RANGE = 60;
const TALL_CHUNK = 16, TALL_STEP = 1.3, TALL_CAPACITY = 6500;
const TALL_ATLAS = 512, TALL_CELL = 256;
// Atlas cells: meadow grass with seed heads, grass and broad weeds, flowering, reeds.
export const TALL = Object.freeze({ MEADOW: 0, WEEDS: 1, FLOWERS: 2, REEDS: 3 });
// Road kinds whose verges are left long outside town; residential and service streets are mown.
const RURAL_ROADS = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link',
  'trunk', 'trunk_link', 'unclassified', 'track', 'motorway', 'motorway_link']);
// Places kept as mown grounds (no meadow or thicket within MANAGED_RADIUS of them).
const MANAGED_PLACES = new Set(['park', 'cemetery', 'golf_course', 'stadium_arena', 'school', 'elementary_school',
  'high_school', 'water_park', 'garden', 'community_centre', 'community_center', 'place_of_worship', 'hospital']);
const MANAGED_RADIUS = 110;
const GRID = 64;

function insideRing(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Where the ground is left to grow: distances to roads, buildings, water and the railway,
 * mown lawns and managed grounds, from coarse buckets built once. Pure apart from `world`;
 * exported for veg-hedges.js and tests.
 */
export function groundContext(world) {
  const course = world.course;
  const grid = new Map();
  const bucket = (layer, x0, z0, x1, z1, item) => {
    for (let i = Math.floor(x0 / GRID); i <= Math.floor(x1 / GRID); i++)
      for (let j = Math.floor(z0 / GRID); j <= Math.floor(z1 / GRID); j++) {
        const key = `${layer}${i},${j}`;
        let list = grid.get(key);
        if (!list) grid.set(key, list = []);
        list.push(item);
      }
  };
  const at = (layer, x, z) => grid.get(`${layer}${Math.floor(x / GRID)},${Math.floor(z / GRID)}`);
  const ROAD_REACH = 16, BUILD_REACH = 100, WATER_REACH = 12;
  for (const road of course.roads ?? []) {
    const pts = road.pts;
    if (!Array.isArray(pts) || pts.length < 2) continue;
    const half = (road.width ?? 7) / 2, rural = RURAL_ROADS.has(road.kind) ? 2 : road.kind === 'service' ? 0 : 1;
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
      bucket('r', Math.min(ax, bx) - ROAD_REACH, Math.min(az, bz) - ROAD_REACH, Math.max(ax, bx) + ROAD_REACH, Math.max(az, bz) + ROAD_REACH,
        [ax, az, bx, bz, half, rural]);
    }
  }
  for (const b of course.buildings ?? []) {
    if (!b?.poly?.length) continue;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of b.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    bucket('b', x0 - BUILD_REACH, z0 - BUILD_REACH, x1 + BUILD_REACH, z1 + BUILD_REACH, [x0, z0, x1, z1]);
  }
  for (const w of course.water ?? []) {
    const poly = w?.poly ?? w;
    if (!Array.isArray(poly) || poly.length < 3 || w?.kind === 'pool') continue;
    for (let k = 0; k < poly.length; k++) {
      const [ax, az] = poly[k], [bx, bz] = poly[(k + 1) % poly.length];
      bucket('w', Math.min(ax, bx) - WATER_REACH, Math.min(az, bz) - WATER_REACH, Math.max(ax, bx) + WATER_REACH, Math.max(az, bz) + WATER_REACH, [ax, az, bx, bz]);
    }
  }
  for (const line of course.railway ?? []) {
    const pts = line?.pts;
    if (!Array.isArray(pts)) continue;
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
      bucket('t', Math.min(ax, bx) - WATER_REACH, Math.min(az, bz) - WATER_REACH, Math.max(ax, bx) + WATER_REACH, Math.max(az, bz) + WATER_REACH, [ax, az, bx, bz]);
    }
  }
  for (const lawn of course.mownLawns ?? []) {
    const [l, t, r, b] = lawn.bounds;
    bucket('m', l - 2, t - 2, r + 2, b + 2, [l - 2, t - 2, r + 2, b + 2]);
  }
  const managedRings = [];
  if (Array.isArray(course.boundary) && course.boundary.length > 2) managedRings.push(course.boundary);
  for (const g of course.golfCourses ?? []) if (Array.isArray(g?.boundary) && g.boundary.length > 2) managedRings.push(g.boundary);
  for (const z of course.zones ?? []) if (Array.isArray(z?.poly) && z.poly.length > 2) managedRings.push(z.poly);
  for (const ring of managedRings) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    bucket('g', x0, z0, x1, z1, ring);
  }
  for (const place of course.places ?? []) {
    if (!MANAGED_PLACES.has(place?.kind) || !Array.isArray(place.pos)) continue;
    const [x, z] = place.pos;
    bucket('p', x - MANAGED_RADIUS, z - MANAGED_RADIUS, x + MANAGED_RADIUS, z + MANAGED_RADIUS, [x, z]);
  }
  const segment = (s, x, z) => {
    const dx = s[2] - s[0], dz = s[3] - s[1], len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / len2));
    return Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t);
  };
  const nearestLine = (layer, x, z, cap) => {
    let best = cap;
    for (const s of at(layer, x, z) ?? []) best = Math.min(best, segment(s, x, z));
    return best;
  };
  return {
    /**
     * Distance from the edge of the nearest road (up to ROAD_REACH); rural: a highway or
     * county road kind; street: anything but a service drive.
     */
    road(x, z) {
      let best = ROAD_REACH, kind = 1;
      for (const s of at('r', x, z) ?? []) {
        const d = segment(s, x, z) - s[4];
        if (d < best) { best = d; kind = s[5]; }
      }
      return { edge: best, rural: kind === 2, street: kind > 0 };
    },
    /** Distance to the nearest building's bounding box, up to 60 m. */
    building(x, z) {
      let best = 60;
      for (const [x0, z0, x1, z1] of at('b', x, z) ?? []) {
        const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
        best = Math.min(best, Math.hypot(dx, dz));
      }
      return best;
    },
    /** Buildings within `radius` (at most 100 m) of a point: how built up the place is. */
    houses(x, z, radius = 100) {
      let n = 0;
      for (const [x0, z0, x1, z1] of at('b', x, z) ?? []) {
        const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
        if (dx * dx + dz * dz < radius * radius) n++;
      }
      return n;
    },
    water: (x, z) => nearestLine('w', x, z, WATER_REACH),
    rail: (x, z) => nearestLine('t', x, z, WATER_REACH),
    mown(x, z) {
      for (const [l, t, r, b] of at('m', x, z) ?? []) if (x > l && x < r && z > t && z < b) return true;
      return false;
    },
    /** Golf courses, school and church grounds, parks and cemeteries: kept mown. */
    managed(x, z) {
      for (const [px, pz] of at('p', x, z) ?? []) if ((x - px) ** 2 + (z - pz) ** 2 < MANAGED_RADIUS * MANAGED_RADIUS) return true;
      for (const ring of at('g', x, z) ?? []) if (insideRing(x, z, ring)) return true;
      return false;
    },
  };
}

/**
 * What grows at one point of open ground, or null: { cell, height, width }. `roll`, `patch`
 * and `field` are 0..1 (a per-point hash, a few-metre and a field-sized noise); `ctx` is
 * groundContext. Long grass belongs outside town: ditches and verges where there are few
 * buildings, pond and lake banks, the rail corridor, and open land well away from houses.
 * Pure apart from the context; exported for tests.
 */
export function tallPlant(ctx, x, z, roll, patch, field = patch) {
  if (ctx.mown(x, z)) return null;
  const road = ctx.road(x, z);
  if (road.edge < 1.0) return null;
  const house = ctx.building(x, z);
  if (house < 12) return null;
  const managed = ctx.managed(x, z);
  let built = -1;
  const few = (n) => { if (built < 0) built = ctx.houses(x, z, 100); return built <= n; };
  let chance = 0, cell = roll < 0.2 ? TALL.WEEDS : roll > 0.84 ? TALL.FLOWERS : TALL.MEADOW;
  let height = 0.5 + 0.5 * patch, width = 1.4 + 0.8 * patch;
  // Ditches and verges past a mown shoulder strip, where the road leaves town.
  if (!managed && road.street && house > 28 && road.edge > 1.4 + 1.4 * patch && road.edge < 9 + 4 * patch && few(3)) {
    chance = 0.94; height += 0.15;
  }
  const water = ctx.water(x, z);
  if (!managed && water > 0.3 && water < 2.3) {
    chance = Math.max(chance, 0.9); cell = TALL.REEDS; height = 0.9 + 0.6 * patch;
  } else if (!managed && water < 6.5 && few(4)) chance = Math.max(chance, 0.85);
  const rail = ctx.rail(x, z);
  if (rail > 2.8 && rail < 9.5) { chance = Math.max(chance, 0.9); height += 0.1; }
  // Open land well away from houses: meadow and old field, nearly continuous, thinning only
  // in broad patches. Meadow tussocks are wider so they close up into one sward.
  if (!managed && house > 45 && field > 0.1 && few(1)) {
    const meadow = 0.97 * Math.min(1, (field - 0.1) / 0.16);
    if (meadow > chance) { chance = meadow; width += 0.7; }
  }
  if (roll * 0.999 >= chance) return null;
  return { cell, height: Math.min(1.45, height), width };
}

/** Painted RGBA atlas: R coverage, G height tone, B blade id, A flower/seed code. Deterministic. */
let tallAtlasCache = null;
export function tallGrassAtlas() {
  if (tallAtlasCache) return tallAtlasCache;
  const size = TALL_ATLAS, data = new Uint8Array(size * size * 4);
  let seed = 9173;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const plot = (px, py, cover, tone, id, code, clip) => {
    if (px < clip[0] || py < clip[1] || px >= clip[2] || py >= clip[3] || cover <= 0) return;
    const k = (py * size + px) * 4;
    if (cover * 255 < data[k]) return;
    data[k] = Math.round(255 * Math.min(1, cover));
    data[k + 1] = Math.round(255 * Math.min(1, Math.max(0, tone)));
    data[k + 2] = Math.round(255 * id);
    data[k + 3] = code;
  };
  // A tapering blade from its root (x0, base) rising h pixels, bending `lean` at the top.
  const blade = (x0, base, h, w0, lean, id, clip, code = 0, curl = 2) => {
    const steps = Math.ceil(h * 1.5);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, y = base - t * h, x = x0 + lean * h * Math.pow(t, curl);
      const half = Math.max(0.35, w0 * 0.5 * Math.pow(1 - t, 0.7));
      const py = Math.round(y);
      for (let px = Math.floor(x - half - 1); px <= Math.ceil(x + half + 1); px++) {
        const cover = Math.min(1, half + 0.5 - Math.abs(px + 0.5 - x));
        plot(px, py, cover, 0.15 + 0.85 * t, id, code, clip);
      }
    }
    return [x0 + lean * h, base - h];
  };
  const blob = (cx, cy, rx, ry, id, code, clip, tone = 1) => {
    for (let py = Math.floor(cy - ry - 1); py <= cy + ry + 1; py++)
      for (let px = Math.floor(cx - rx - 1); px <= cx + rx + 1; px++) {
        const d = Math.hypot((px + 0.5 - cx) / rx, (py + 0.5 - cy) / ry);
        plot(px, py, Math.min(1, (1 - d) * Math.min(rx, ry) + 0.5), tone, id, code, clip);
      }
  };
  for (let cell = 0; cell < 4; cell++) {
    const x0 = (cell % 2) * TALL_CELL, y0 = Math.floor(cell / 2) * TALL_CELL;
    const clip = [x0 + 4, y0 + 4, x0 + TALL_CELL - 4, y0 + TALL_CELL - 4];
    const base = y0 + TALL_CELL - 6, left = x0 + 10, span = TALL_CELL - 20;
    const tall = TALL_CELL - 14;
    const count = cell === TALL.REEDS ? 46 : 110;
    for (let i = 0; i < count; i++) {
      // Roots crowd the middle; blades shorten and lean out toward the sides, so a card is a
      // tussock with a ragged dome, not a rectangle.
      const across = (random() + random() + random()) / 3, x = left + span * across, id = random();
      const dome = Math.sin(Math.PI * across) ** 0.7;
      const h = tall * dome * (cell === TALL.REEDS ? 0.55 + 0.45 * random() : 0.3 + 0.7 * random() ** 0.8);
      const lean = (random() - 0.5) * (cell === TALL.REEDS ? 0.18 : 0.45) + (across - 0.5) * (cell === TALL.REEDS ? 0.2 : 0.9);
      const w = cell === TALL.REEDS ? 4 + 3 * random() : 2.2 + 2.2 * random();
      const [tx, ty] = blade(x, base, h, w, lean, id, clip);
      if ((cell === TALL.MEADOW || cell === TALL.FLOWERS) && random() < 0.12) {
        // A seed head: a short spike of grains along the tip.
        for (let g = 0; g < 7; g++) blob(tx - lean * g * 1.6, ty + g * 2.2, 1.6, 2.2, id, 120, clip, 0.95);
      }
      if (cell === TALL.REEDS && random() < 0.22) blob(tx, ty + 9, 3.2, 9, id, 60, clip, 0.6);
    }
    if (cell === TALL.WEEDS || cell === TALL.FLOWERS) {
      // Broad-leaved weeds: a stem with alternate leaves, some with a flower head.
      for (let i = 0; i < (cell === TALL.WEEDS ? 16 : 9); i++) {
        const across = 0.15 + 0.7 * random(), x = left + span * across, id = random();
        const h = tall * Math.sin(Math.PI * across) * (0.35 + 0.6 * random());
        const [tx, ty] = blade(x, base, h, 3, (random() - 0.5) * 0.2, id, clip, 0, 1);
        const leaves = 3 + Math.floor(random() * 4);
        for (let k = 1; k <= leaves; k++) {
          const t = k / (leaves + 1), side = k % 2 ? 1 : -1, len = (1 - 0.5 * t) * (14 + 12 * random());
          const sx = x + (tx - x) * t, sy = base - h * t;
          blade(sx, sy + 2, len, 7 + 4 * random(), side * 1.6, id, clip, 0, 1.4);
        }
        if (cell === TALL.FLOWERS || random() < 0.3) blob(tx, ty, 5, 4, id, random() < 0.6 ? 250 : 200, clip);
      }
    }
    if (cell === TALL.FLOWERS) {
      // Clover and daisy-like flowers scattered through the upper grass.
      for (let i = 0; i < 26; i++) {
        const across = 0.15 + 0.7 * random();
        blob(left + span * across, base - tall * Math.sin(Math.PI * across) * (0.25 + 0.6 * random()), 3.2, 2.6, random(), random() < 0.55 ? 250 : 200, clip);
      }
    }
  }
  tallAtlasCache = data;
  return data;
}

function tallTexture() {
  const texture = new THREE.DataTexture(tallGrassAtlas(), TALL_ATLAS, TALL_ATLAS);
  texture.name = 'tall grass atlas';
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function tallCardGeometry() {
  // Two crossed vertical cards, base at y = 0, unit width and height.
  const positions = [], uvs = [], indices = [];
  for (const yaw of [0, Math.PI / 2]) {
    const base = positions.length / 3, c = Math.cos(yaw), s = Math.sin(yaw);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      positions.push((u - 0.5) * c, v - 0.04, (u - 0.5) * s);
      uvs.push(u, v);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return g;
}

const TALL_VERTEX = /* glsl */ `
  uniform sampler2D shade;
  uniform vec4 bounds;
  uniform float uNight, uCloud;
  uniform vec4 uVegPush;
  attribute vec4 aTall; // atlas cell, seed, flip, unused
  varying vec2 vUv;
  varying vec3 vLight;
  varying float vSeed, vFade, vDist, vHeight;
  ${VEG_SEASON_GLSL}
  void main() {
    vec3 root = instanceMatrix[3].xyz;
    float dist = length(cameraPosition.xz - root.xz);
    vFade = 1.0 - smoothstep(${(TALL_RANGE - 18).toFixed(1)}, ${(TALL_RANGE - 2).toFixed(1)}, dist);
    vec3 local = position;
    // Snow presses it down; winter leaves it shorter and broken.
    local.y *= 1.0 - 0.55 * smoothstep(0.3, 0.8, uVegSeason.w);
    vec4 p = instanceMatrix * vec4(local, 1.0);
    float h = max(0.0, p.y - root.y);
    float gust = vegGust(root.xz);
    float t = uVegTime * 1.9 + dot(root.xz, vec2(0.37, 0.29)) + aTall.y * 6.0;
    vec2 sway = uVegWind.xy * uVegWind.z * (0.04 + 0.08 * gust) * (0.6 + 0.4 * sin(t));
    sway += vec2(-uVegWind.y, uVegWind.x) * uVegWind.z * 0.015 * sin(t * 1.3 + 1.0);
    vec2 away = root.xz - uVegPush.xy;
    float near = 1.0 - smoothstep(uVegPush.z * 0.4, uVegPush.z * 1.3, length(away));
    p.xz += (sway + normalize(away + 1e-4) * near * uVegPush.w * 0.9) * h * h;
    p.y -= h * near * uVegPush.w * 0.3;
    float light = texture2D(shade, (root.xz - bounds.xy) / bounds.zw).r;
    light = mix(light, 0.70, uCloud * 0.68);
    vLight = (0.13 + 0.85 * light) * mix(vec3(1.0), vec3(0.16, 0.20, 0.27), uNight);
    float cell = aTall.x;
    vec2 cellOrigin = vec2(mod(cell, 2.0), floor(cell / 2.0)) * 0.5;
    float u = aTall.z > 0.5 ? 1.0 - uv.x : uv.x;
    vUv = cellOrigin + vec2(0.012 + 0.976 * u, 0.988 - 0.976 * uv.y) * 0.5;
    vSeed = aTall.y;
    vDist = dist;
    vHeight = uv.y;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

const TALL_FRAGMENT = /* glsl */ `
  uniform sampler2D tTall;
  uniform vec4 uVegSeason;
  varying vec2 vUv;
  varying vec3 vLight;
  varying float vSeed, vFade, vDist, vHeight;
  float pixelNoise(vec2 pixel) {
    vec3 p = fract(pixel.xyx * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  void main() {
    if (pixelNoise(gl_FragCoord.xy) > vFade) discard;
    vec4 t = texture2D(tTall, vUv);
    // Mipmaps thin the blades: accept lower coverage further away so the stand keeps its body.
    if (t.r < mix(0.5, 0.26, smoothstep(6.0, 40.0, vDist))) discard;
    float tone = t.g, id = fract(t.b * 7.31 + vSeed * 3.7);
    float green = uVegSeason.z;
    vec3 leaf = mix(vec3(0.16, 0.22, 0.055), vec3(0.25, 0.285, 0.08), id);
    vec3 col = mix(vec3(0.095, 0.125, 0.038), leaf, smoothstep(0.0, 0.4, tone));
    col = mix(col, vec3(0.3, 0.31, 0.12), smoothstep(0.65, 1.0, tone) * (0.15 + 0.3 * fract(id * 5.3)));
    vec3 straw = mix(vec3(0.16, 0.12, 0.06), vec3(0.44, 0.36, 0.18), tone);
    col = mix(straw, col, green);
    float code = t.a * 255.0;
    if (code > 225.0) col = mix(vec3(0.36, 0.3, 0.1), vec3(0.86, 0.66, 0.05), green);        // yellow flowers
    else if (code > 160.0) col = mix(vec3(0.4, 0.36, 0.3), vec3(0.8, 0.8, 0.74), green);      // white flowers
    else if (code > 90.0) col = mix(col, vec3(0.3, 0.29, 0.15), 0.6);                           // seed heads
    else if (code > 30.0) col = vec3(0.22, 0.13, 0.06);                                          // cattails
    gl_FragColor = vec4(col * vLight, 1.0);
    #include <colorspace_fragment>
  }`;

/**
 * Tall grass cards near the camera, in chunks cached by key. `ctx` is groundContext(world);
 * `fields` (optional) answers densityAt(x, z) === 3 inside crop fields.
 */
export function createTallGrass(world, ctx, common, { skip = null } = {}) {
  const geometry = tallCardGeometry();
  const aTall = new THREE.InstancedBufferAttribute(new Float32Array(TALL_CAPACITY * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aTall', aTall);
  const texture = tallTexture();
  const material = new THREE.ShaderMaterial({
    uniforms: { ...common, tTall: { value: texture } },
    vertexShader: TALL_VERTEX, fragmentShader: TALL_FRAGMENT, side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, TALL_CAPACITY);
  mesh.name = 'Tall grass and weeds';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  const chunks = new Map();
  const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), scale = new THREE.Vector3();
  let lastX = Infinity, lastZ = Infinity, pending = false, built = 0;

  function chunk(ci, cj) {
    const key = ci * 100003 + cj;
    let data = chunks.get(key);
    if (data) return data;
    const out = [];
    const n = Math.round(TALL_CHUNK / TALL_STEP);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const gi = ci * n + a, gj = cj * n + b;
      const roll = hash(gi * 7 + 3, gj * 13 + 1), jx = hash(gj, ~gi), jz = hash(~gj, gi);
      const x = (gi + 0.1 + 0.8 * jx) * TALL_STEP, z = (gj + 0.1 + 0.8 * jz) * TALL_STEP;
      if (world.streetSurfaceAt(x, z) !== SURFACE.ROUGH) continue;
      if (skip?.(x, z)) continue;
      const plant = tallPlant(ctx, x, z, roll, valueNoise(x, z, 7.5, 5), valueNoise(x, z, 23, 6));
      if (!plant) continue;
      out.push(x, world.heightAt(x, z), z, roll * 6.283, plant.width * (0.85 + 0.3 * jz), plant.height * (0.85 + 0.3 * jx), plant.cell, hash(gi, gj * 5));
    }
    data = new Float32Array(out);
    chunks.set(key, data);
    built++;
    return data;
  }

  // Chunk offsets nearest first, so a full buffer drops the far edge.
  const reach = Math.ceil(TALL_RANGE / TALL_CHUNK) + 1, order = [];
  for (let di = -reach; di <= reach; di++) for (let dj = -reach; dj <= reach; dj++) order.push([di, dj, Math.hypot(di, dj)]);
  order.sort((a, b) => a[2] - b[2]);

  function fill(x, z, budgetMs) {
    const start = globalThis.performance?.now?.() ?? Date.now();
    const ci0 = Math.floor(x / TALL_CHUNK), cj0 = Math.floor(z / TALL_CHUNK);
    let count = 0, complete = true;
    for (const [di, dj] of order) {
      const ci = ci0 + di, cj = cj0 + dj;
      // Chunk centre distance: skip chunks wholly outside the range.
      const cx = (ci + 0.5) * TALL_CHUNK - x, cz = (cj + 0.5) * TALL_CHUNK - z;
      if (Math.hypot(cx, cz) > TALL_RANGE + TALL_CHUNK * 0.75) continue;
      const key = ci * 100003 + cj;
      if (!chunks.has(key) && (globalThis.performance?.now?.() ?? Date.now()) - start > budgetMs) { complete = false; continue; }
      const data = chunk(ci, cj);
      for (let k = 0; k < data.length && count < TALL_CAPACITY; k += 8) {
        const dx = data[k] - x, dz = data[k + 2] - z;
        if (dx * dx + dz * dz > TALL_RANGE * TALL_RANGE) continue;
        q.setFromAxisAngle(up, data[k + 3]);
        matrix.compose(pos.set(data[k], data[k + 1], data[k + 2]), q, scale.set(data[k + 4], data[k + 5], data[k + 4]));
        mesh.setMatrixAt(count, matrix);
        aTall.setXYZW(count, data[k + 6], data[k + 7], data[k + 7] > 0.5 ? 1 : 0, 0);
        count++;
      }
    }
    mesh.count = count;
    mesh.visible = count > 0;
    for (const attribute of [mesh.instanceMatrix, aTall]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, Math.max(1, count) * attribute.itemSize);
      attribute.needsUpdate = true;
    }
    // Forget chunks well out of range.
    if (chunks.size > 900) {
      for (const key of chunks.keys()) {
        const ci = Math.round(key / 100003), cj = key - ci * 100003;
        if (Math.hypot((ci + 0.5) * TALL_CHUNK - x, (cj + 0.5) * TALL_CHUNK - z) > TALL_RANGE * 3) chunks.delete(key);
      }
    }
    return complete;
  }

  return {
    mesh,
    update(x, z, eyeHeight) {
      mesh.visible = eyeHeight < 40 && mesh.count > 0;
      if (eyeHeight >= 40) return;
      const moved = (x - lastX) ** 2 + (z - lastZ) ** 2;
      if (moved < 16 && !pending) return;
      // After a jump, build everything at once; while moving, a little per frame.
      pending = !fill(x, z, moved > 60 * 60 ? Infinity : 2.5);
      lastX = x; lastZ = z;
      mesh.visible = mesh.count > 0;
    },
    /** Forget cached chunks (the cover map changed). */
    reset() { chunks.clear(); lastX = lastZ = Infinity; },
    stats: () => ({ tallGrass: mesh.count, tallChunks: chunks.size, tallBuilt: built }),
    dispose() { geometry.dispose(); material.dispose(); texture.dispose(); },
  };
}
