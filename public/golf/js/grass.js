// Near ground plants in two instanced draws.
// Blades: half-metre tufts of mown lawn, each a few upright cards whose blades are cut out in
// the fragment shader. They stand thick around the player and thin out one by one, so there
// is no ring where they stop, and take the colour of the very patch they stand on
// (lawn-ground.js). Longer grass fringes sidewalks, drives, walls and tree trunks; clover,
// dandelions and weeds in sidewalk cracks; and taller unmown grass on Green Hills' native
// rough and along the railway and creek banks. Crops: corn and soybean rows outside town.
// All of it bends in the weather wind and away from the player or their car, and
// follows the season (veg-uniforms.js).
import * as THREE from 'three';
import { SURFACE, discard } from './config.js';
import { GROUND_AMBIENT, GROUND_SUN, CROWN_SKY, NOISE_GLSL } from './terrain.js';
import { CANOPY_SHADOW_GLSL } from './canopy-shadows.js';
import { weatherSurfaceLight } from './weather-light.js';
import { LAWN_TONE_GLSL } from './lawn-ground.js';
import { yardIndex } from './lawn-profiles.js';
import { STREET_LIGHT_GLSL } from './street-lights.js';
import { HEADLIGHT_GLSL } from './headlight-shader.js';
import { vegUniforms, VEG_SEASON_GLSL } from './veg-uniforms.js';
import { createFieldCrops } from './field-crops.js';
import { hasLandFields, landFields } from './land-fields.js';
import { MOWN } from './airport-ground-layout.js';
import { createThickets } from './veg-hedges.js';
import { readStrips } from './atlas-memory.js';

// One tuft per STEP cell. Every tuft has its own reach, between NEAR and FAR metres from the
// player, where it has sunk into the ground: all of them stand close by, none past FAR.
const STEP = 0.48;
const REACH = Object.freeze({ high: { near: 4.6, far: 13 }, medium: { near: 3, far: 8.4 } });
const SINK = 2.4;
// Height (m) from which grass may lean over a paving slab.
const FRINGE = 0.075;
// Street furniture with uncut grass round its foot: radius (m) of the foot.
const POSTS = Object.freeze({ pole: 0.16, mailbox: 0.06, light: 0.12 });
// Cell cache, a torus of SLOTS x SLOTS cells round the player: walking on only sows the new edge.
const SLOTS = 64, FIELDS = 15;
const MASK_MARGIN = 16;
// grassType: 0 lawn, 0.71..1 unmown (scaled taller), -1 clover, -2 dandelion, -3 crack weed.
export const GRASS = Object.freeze({ LAWN: 0, CLOVER: -1, DANDELION: -2, WEED: -3 });
// Stands for the yard's dryness where a tuft grows on the golf course.
const GOLF = -1;
const VERGE_RAIL = 7.5, VERGE_WATER = 6;
// A crop pixel counts only inside a real field: most of the cover pixels within FIELD_CORE
// (about 28 m square at 4 m per pixel) must be field too.
const FIELD_CORE = 3, FIELD_SHARE = 0.7;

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
// blue > 193 is a lawn island; black is land without a finish atlas.
const BIT_FIELD = 1, BIT_LAWN = 2, BIT_UNPAVED = 4, BIT_GRASS = 8, BIT_ISLAND = 16, BIT_BLANK = 32;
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
 * A strip that arrives late ('patch', atlas-memory.js stripPortions) brings its own pixels, so the atlas isn't read again.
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
  // Take the w x h pixels at column x, row z of the cover (p) or the finish (f) into the compact copy.
  const sortCover = (p, x, z, w, h) => {
    for (let r = 0, k = 0; r < h; r++) {
      for (let c = 0, i = (z + r) * width + x; c < w; c++, i++, k += 4) {
        bits[i] = (bits[i] & ~(BIT_FIELD | BIT_LAWN)) | (p[k + 2] > 56 ? BIT_FIELD : 0) | (p[k] > 132 && p[k + 1] < 124 ? BIT_LAWN : 0);
      }
    }
  };
  const sortFinish = (f, x, z, w, h) => {
    for (let r = 0, k = 0; r < h; r++) {
      for (let c = 0, i = (z + r) * width + x; c < w; c++, i++, k += 4) {
        bits[i] = (bits[i] & (BIT_FIELD | BIT_LAWN)) | (f[k] <= 82 ? BIT_UNPAVED : 0) | (f[k + 2] >= 100 ? BIT_GRASS : 0) | (f[k + 2] > 193 ? BIT_ISLAND : 0) | (f[k] || f[k + 2] ? 0 : BIT_BLANK);
      }
    }
  };
  const update = () => {
    if (!Object.is(coverRead, cover.version)) {
      coverRead = cover.version;
      plants = null; // let the old pixels go before reading the new ones
      const p = pixels(cover.image);
      if (bits) { sortCover(p, 0, 0, width, height); discard(p); } else plants = p; // 15 MB, given back at once
    }
    if (!Object.is(finishRead, finish.version)) {
      finishRead = finish.version;
      surface = null;
      const f = pixels(finish.image);
      if (bits) { sortFinish(f, 0, 0, width, height); discard(f); } else surface = f;
    }
  };
  // A late strip, at this copy's size. An atlas that hasn't been read yet has the strip in it when it is.
  const patched = (texture, sort) => texture.addEventListener?.('patch', e => {
    if (!Object.is(texture === cover ? coverRead : finishRead, texture.version)) return;
    const s = width / texture.image.width, x = Math.round(e.x * s), z = Math.round(e.y * s);
    const w = Math.min(width, Math.round((e.x + e.width) * s)) - x, h = Math.min(height, Math.round((e.y + e.height) * s)) - z;
    if (w < 1 || h < 1) return;
    let { data } = e;
    if (s !== 1) {
      canvas.width = w; canvas.height = h;
      ctx.drawImage(e.canvas, 0, 0, e.width, e.height, 0, 0, w, h);
      ({ data } = ctx.getImageData(0, 0, w, h));
      canvas.width = canvas.height = 1;
    }
    if (bits) { sort(data, x, z, w, h); return; }
    const whole = texture === cover ? plants : surface;
    for (let r = 0; r < h; r++) whole.set(data.subarray(r * w * 4, (r + 1) * w * 4), ((z + r) * width + x) * 4);
  });
  patched(cover, sortCover);
  patched(finish, sortFinish);
  return {
    width, height,
    /**
     * Lawn density (0 none, 1 lawn, 2 lawn island, 3 crop field) and grass (1 where the finish atlas says unpaved
     * grass, 2 where there is no finish atlas) for the w x h window at column x, row z.
     */
    classify(x, z, w, h, density, grass) {
      update();
      for (let r = 0, i = 0; r < h; r++) {
        if (bits) {
          for (let c = 0, k = (z + r) * width + x; c < w; c++, i++, k++) {
            const b = bits[k];
            density[i] = DENSITY[b & 31];
            grass[i] = b & BIT_BLANK ? 2 : (b & BIT_UNPAVED) && (b & BIT_GRASS) ? 1 : 0;
          }
          continue;
        }
        for (let c = 0, p = ((z + r) * width + x) * 4; c < w; c++, i++, p += 4) {
          grass[i] = surface[p] || surface[p + 2] ? (surface[p] <= 82 && surface[p + 2] >= 100 ? 1 : 0) : 2;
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
    fieldCore(density, w, h, FIELD_CORE, FIELD_SHARE, i => grass[i] === 1);
    area = { x, z, right: endX, bottom: endZ, width: w, density, grass };
  }

  function densityAt(x, z) {
    const c = column(x), r = row(z);
    if (!area || c < area.x || r < area.z || c >= area.right || r >= area.bottom) return 0;
    return area.density[(r - area.z) * area.width + c - area.x];
  }

  /** Not 0 where the finish atlas has unpaved grass or nothing, whatever the aerial shows above it (crowns, shade). */
  function grassAt(x, z) {
    const c = column(x), r = row(z);
    if (!area || c < area.x || r < area.z || c >= area.right || r >= area.bottom) return 0;
    return area.grass[(r - area.z) * area.width + c - area.x];
  }

  return {
    prepare, densityAt, grassAt,
    invalidate() { area = null; },
    /** Whether any of this rectangle (world m) is in the window. */
    covers: (x0, z0, x1, z1) => area !== null && column(x0) < area.right && column(x1) >= area.x && row(z0) < area.bottom && row(z1) >= area.z,
  };
}

/**
 * Where a ground atlas is above each of `levels` ([channel, value] pairs), one bit per pixel. Read once, when the plants
 * are made, and kept up to date by the strips that arrive later. In play the page must not read the atlas: it would wait
 * for the graphics chip to hand the whole canvas back, 11 to 15 ms each time the player had gone 200 m.
 * `over(n, x, z)`: whether the pixel at world x, z is above level n; false outside the atlas. Exported for tests.
 */
export function atlasBits(texture, { minX, minZ, maxX, maxZ }, levels) {
  const { width, height } = texture.image;
  const planes = levels.map(() => new Uint8Array(Math.ceil(width * height / 8)));
  const take = (p, x, z, w, h) => planes.forEach((plane, n) => {
    const [channel, level] = levels[n];
    for (let r = 0; r < h; r++) {
      let k = r * w * 4 + channel, i = (z + r) * width + x;
      for (const end = i + w; i < end;) {
        const at = i >> 3;
        let byte = plane[at], bit = 1 << (i & 7);
        do {
          byte = p[k] > level ? byte | bit : byte & ~bit;
          bit <<= 1; i++; k += 4;
        } while (bit < 256 && i < end);
        plane[at] = byte;
      }
    }
  });
  let ctx = texture.image.getContext?.('2d'), copy = null;
  if (!ctx) { // a plain picture, not put together from regions
    copy = Object.assign(document.createElement('canvas'), { width, height });
    ctx = copy.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(texture.image, 0, 0, width, height);
  }
  readStrips(ctx, width, height, (p, first, count) => take(p, 0, first / width, width, count / width));
  if (copy) copy.width = copy.height = 0;
  texture.addEventListener?.('patch', e => take(e.data, e.x, e.y, e.width, e.height));
  return {
    over(n, x, z) {
      const c = Math.floor((x - minX) * width / (maxX - minX)), r = Math.floor((z - minZ) * height / (maxZ - minZ));
      if (c < 0 || r < 0 || c >= width || r >= height) return false;
      const i = r * width + c;
      return (planes[n][i >> 3] >> (i & 7) & 1) === 1;
    },
  };
}

const CARDS = 9, CARD_FOOT = 0.6;
function blades() {
  // Small upright cards scattered over a half-metre cell, each a clump of blades fanning out
  // from its foot: one triangle standing on its point, CARD_FOOT of its height below the
  // ground. And one level card for clover leaves and flower heads (folded away unless the
  // tuft has them). Height 1 is the tuft's height.
  // card: across, up, card seed, 0 blades or 1 level.
  const points = [], cards = [];
  for (let k = 0; k < CARDS; k++) {
    const yaw = k * 1.94 + 0.3, side = k * 2.4, out = 0.24 * Math.sqrt((k + 0.3) / CARDS);
    const x = Math.cos(side) * out, z = Math.sin(side) * out, half = 0.09 + 0.02 * (k % 3);
    const dx = Math.cos(yaw) * half, dz = Math.sin(yaw) * half, lx = -Math.sin(yaw) * 0.02, lz = Math.cos(yaw) * 0.02;
    points.push(x, -CARD_FOOT, z, x + dx + lx, 1, z + dz + lz, x - dx + lx, 1, z - dz + lz);
    cards.push(0.5, -CARD_FOOT, k, 0, 1, 1, k, 0, 0, 1, k, 0);
  }
  const level = [[-0.2, 0.92, -0.2], [0.2, 0.92, -0.2], [0.2, 0.92, 0.2], [-0.2, 0.92, 0.2]];
  for (const k of [0, 1, 2, 0, 2, 3]) {
    points.push(...level[k]);
    cards.push(k === 1 || k === 2 ? 1 : 0, k > 1 ? 1 : 0, 0, 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('card', new THREE.Float32BufferAttribute(cards, 4));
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

const f1 = n => n.toFixed(3);
const BLADE_VERTEX = /* glsl */ `
  uniform sampler2D shade;
  uniform vec4 bounds;
  uniform vec2 uGrassCenter;
  uniform vec3 uSunColor, uAmbient;
  uniform float uNight, uCloud;
  uniform vec4 uVegPush;
  attribute vec4 card;
  attribute vec4 aBlade; // type, yard dryness, reach, roll
  varying vec3 vTint;
  varying vec4 vCard;
  varying vec4 vKind; // type, wild, roll, how far off (0 near .. 1)
  ${VEG_SEASON_GLSL}
  ${NOISE_GLSL}
  // The crown map filters by the pixel's size; a tuft is lit as one spot of about its own.
  #define fwidth(v) (0.0 * (v) + 0.2)
  ${CANOPY_SHADOW_GLSL}
  #undef fwidth
  #ifdef MT_TURF_ATLAS
  uniform sampler2D tLawn;
  #endif
  ${LAWN_TONE_GLSL}
  #ifdef STREET_LIGHTING
  ${HEADLIGHT_GLSL}
  ${STREET_LIGHT_GLSL}
  #endif
  void main() {
    vec3 root = instanceMatrix[3].xyz;
    float wild = clamp(aBlade.x, 0.0, 1.0);
    float kind = aBlade.x < -0.5 ? -aBlade.x : 0.0;
    vKind = vec4(kind, wild, aBlade.w, (1.0 - wild) * smoothstep(3.5, 11.0, length(cameraPosition - root)));
    vCard = card;
    // Each tuft sinks into the ground at its own distance.
    float stand = 1.0 - smoothstep(aBlade.z - ${f1(SINK)}, aBlade.z, length(uGrassCenter - root.xz));
    // Snow buries the lawn; dormant winter turf lies flatter.
    float season = uVegSeason.z;
    stand *= 1.0 - smoothstep(0.25, 0.75, uVegSeason.w) * (1.0 - 0.6 * wild);
    if (stand <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vTint = vec3(0.0); return; }
    float clover = 0.0, thin = 0.0;
    vec3 col;
    if (wild > 0.0) {
      vec3 nativeGreen = mix(vec3(0.198,0.244,0.083), vec3(0.405,0.342,0.142), aBlade.w);
      col = 1.15 * mix(vec3(0.42,0.35,0.17), nativeGreen, season);
    } else {
      // The colour of the ground this tuft stands on.
      col = mtLawnTone(mtWideField(root.xz), mtCloseField(root.xz), mtLotLevel(aBlade.y), clover, thin);
      col = mix(mix(vec3(0.26,0.22,0.11), vec3(0.36,0.30,0.16), aBlade.w), col, season);
      // Clover leaves only where the ground has its clover patch.
      if (kind < 1.5) kind = step(0.2 + 0.6 * aBlade.w, clover);
      if (aBlade.y < 0.0) col *= vec3(0.90, 0.96, 0.98); // the golf course's own rough
      if (kind > 2.5) col *= vec3(0.55, 0.68, 0.6);
      vKind.x = kind;
      stand *= 1.0 - 0.75 * smoothstep(0.55, 0.95, thin);
    }
    float phase = uVegSeason.x;
    float flowering = smoothstep(0.12, 0.3, phase) * (1.0 - smoothstep(1.6, 2.0, phase));
    vec3 local = position;
    if (card.w > 0.5) {
      // Clover keeps its leaves; a dandelion only shows its head while it flowers.
      if (kind < 0.5 || kind > 2.5) local *= 0.0;
      else if (kind > 1.5) local *= vec3(0.22, 1.25, 0.22) * step(0.01, flowering);
    } else if (kind > 0.5 && kind < 1.5) local.y *= 0.8;
    local.y *= stand * mix(0.72, 1.0, season);
    vec4 p = instanceMatrix * vec4(local, 1.0);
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
    // The ground's own light (terrain.js): sun through crowns and baked shade, and open sky.
    float baked = 0.61 * (1.0 - cascadeNear(root));
    float light = mix(1.0 - baked, 1.0, clamp((texture2D(shade, (root.xz - bounds.xy) / bounds.zw).r - 0.41) / 0.59, 0.0, 1.0));
    float sun = mix(1.0, light, 0.67 * (1.0 - 0.63 * uCloud)) * mix(0.24 + 0.50 * uCloud, 1.0, canopySun(root));
    vec3 illumination = uAmbient * mix(${CROWN_SKY.toFixed(2)}, 1.0, canopyLight(root)) + uSunColor * sun;
    #ifdef STREET_LIGHTING
    if (uHeadlightCount > 0 || uStreetNight > 0.001) {
      vec3 up = vec3(0.0, 1.0, 0.0);
      illumination += streetLightAt(root, up) + headlightAt(root, up);
    }
    #endif
    vTint = col * illumination;
    // Mown grass is drawn where it stands on the screen, but at the depth of the lawn behind
    // it: the frame's sun shadows and corner shading then treat it as lawn, not as little
    // walls, and a drive or walk slab lying on the grass hides it. Only the edge of a
    // fringe that hangs over the slab, and the weeds in its cracks, come above it.
    if (wild == 0.0) {
      // A fringe leans, and its cards on that side (blades() sets them there) lie on the slab.
      vec2 lean = instanceMatrix[1].xz;
      bool over = kind > 2.5 || dot(lean, lean) > 0.0 && sin(card.z * 2.4) < 0.0;
      float surface = over ? 0.056 : 0.006;
      p.xyz += (p.xyz - cameraPosition) * (local.y * instanceMatrix[1].y - surface) / max(0.4, cameraPosition.y - p.y);
    }
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

const BLADE_FRAGMENT = /* glsl */ `
  uniform vec4 uVegSeason;
  varying vec3 vTint;
  varying vec4 vCard;
  varying vec4 vKind;
  float bladeHash(float n) { return fract(sin(n * 12.9898 + vKind.z * 57.31) * 43758.5453); }
  void main() {
    vec3 col = vTint;
    float up = vCard.y, wild = vKind.y;
    // Blades across the card, fanning out from its foot.
    float across = ((vCard.x - 0.5) * ${f1(1 + CARD_FOOT)} / max(up + ${f1(CARD_FOOT)}, 0.1) + 0.5) * 9.0;
    float pixel = min(fwidth(across), 0.7);
    if (vCard.w < 0.5) {
      if (up < -0.12) discard; // a little deeper than the ground, for sloping lawns
      // Three rows crossing each other. Every blade has its own place, height and shade, and
      // some are missing.
      float shade = -1.0, tip = 0.0, dry = 0.0;
      for (int k = 0; k < 3; k++) {
        float row = float(k), turn = bladeHash(3.1 * row + 17.0 * vCard.z) - 0.5;
        float s = across + 0.37 * row + (1.5 * row - 1.5 + turn) * up * up, id = floor(s);
        float r = bladeHash(id + 37.0 * vCard.z + 311.0 * row), other = fract(r * 91.7);
        if (id < 0.0 || id > 8.0 || other < 0.22) continue;
        float top = 0.35 + 0.65 * fract(r * 17.3), v = up / top;
        float x = fract(s) - 0.5 - 0.5 * (fract(r * 43.1) - 0.5);
        float wide = mix(0.09 + 0.05 * other, 0.19, wild) * (1.0 - v * v) + 0.20 * pixel;
        if (v < 1.0 && abs(x) < wide) { shade = mix(0.58, 0.80, wild) + mix(0.72, 0.36, wild) * r; tip = v; dry = step(0.90, fract(r * 7.7)); }
      }
      if (shade < 0.0) discard;
      // Farther off the lawn below shows no single blades either: these even out with it.
      col *= mix(shade * mix(mix(0.60, 0.30, wild), mix(1.18, 1.24, wild), smoothstep(0.0, 0.85, up)), 1.0, 0.8 * vKind.w);
      // Cut ends are pale; a few stems have dried.
      col *= mix(vec3(1.0), vec3(1.10, 1.03, 0.90), smoothstep(0.45, 1.0, tip));
      col = mix(col, dot(col, vec3(0.3, 0.6, 0.1)) * vec3(1.42, 1.16, 0.62), dry * 0.7);
    } else {
      vec2 q = vCard.xy;
      if (vKind.x < 1.5) {
        // Clover: round leaflets in threes, and here and there a white head.
        vec2 g = q * 7.0, o = fract(g) - 0.5;
        float r = bladeHash(floor(g.x) + 9.0 * floor(g.y));
        o += 0.24 * (vec2(fract(r * 31.0), fract(r * 77.0)) - 0.5);
        float a = atan(o.y, o.x) + r * 6.28;
        float leaf = 0.24 + 0.13 * abs(cos(1.5 * a));
        float d = length(o);
        if (d > leaf || r < 0.22) discard;
        bool head = r > 0.955 && d < 0.14 && uVegSeason.x > 0.2 && uVegSeason.x < 1.9;
        col = head ? vTint.ggg * vec3(1.75, 1.75, 1.5) : col * (0.72 + 0.5 * r) * mix(0.75, 1.1, d / leaf);
      } else {
        float d = length(q - 0.5) * 2.0;
        if (d > 0.42) discard;
        col = uVegSeason.x > 1.2 ? vTint.ggg * vec3(2.6, 2.6, 2.5) : vTint.ggg * vec3(3.1, 2.3, 0.16);
        col *= 1.05 - 0.5 * d;
      }
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

/**
 * `streetItems`: the planned street furniture (streetkit.js planStreets, a map of lists); grass
 * grows long round its poles and mailboxes, as it does round trunks and along walls.
 */
export function createLawnBlades(world, tex, { compactAtlas = false, tier = compactAtlas ? 'medium' : 'high', streetItems = null } = {}) {
  const reach = REACH[tier]; // how far the blades stand, whichever copy of the atlas is read
  // One read of each atlas for the density window.
  const atlas = tex.cover?.image && tex.finish?.image && typeof document !== 'undefined'
    ? atlasPixels(tex.cover, tex.finish, { compact: compactAtlas }) : null;
  const lawn = atlas ? lawnMask(atlas, world.bounds) : null;
  const survey = tex.golf?.survey ? tex.golf : null;
  if (!lawn && !survey) return null;
  const { minX, minZ, maxX, maxZ } = world.bounds;
  const center = new THREE.Vector2();
  const unmown = world.course.unmownYards ?? [];
  const lawns = (world.course.mownLawns ?? []).map(l => l.bounds);
  const veg = vegUniforms();
  const common = { shade: { value: tex.shade }, bounds: { value: new THREE.Vector4(minX, minZ, maxX - minX, maxZ - minZ) },
    uNight: { value: 0 }, uCloud: { value: 0 }, ...tex.weatherUniforms, ...veg };
  common.uHourLand ??= { value: new THREE.Vector3(1, 1, 1) };
  const radius = Math.ceil(reach.far / STEP) + 1;
  // The blades stand in the ground's light, through any weather.
  const light = { uSunColor: { value: new THREE.Color(...GROUND_SUN) }, uAmbient: { value: new THREE.Color(...GROUND_AMBIENT) } };
  const setLight = weatherSurfaceLight(light);
  const material = new THREE.ShaderMaterial({
    defines: { ...(tex.weatherUniforms?.uStreetNight ? { STREET_LIGHTING: 1 } : {}), ...(tex.canopyShadows ? { CANOPY_SHADOWS: 1 } : {}),
      ...(tex.lawn ? { MT_TURF_ATLAS: 1 } : {}) },
    uniforms: { ...common, ...light, ...tex.canopyShadows?.uniforms,
      uOutdoorCloud: tex.canopyShadows?.uniforms?.uOutdoorCloud ?? common.uCloud,
      tLawn: { value: tex.lawn ?? null }, uGrassCenter: { value: center } },
    vertexShader: BLADE_VERTEX, fragmentShader: BLADE_FRAGMENT, side: THREE.DoubleSide,
  });
  // Room for every cell within NEAR, the thinning ring beyond it and all the fringes.
  const capacity = Math.ceil(Math.PI * reach.far * reach.far / (STEP * STEP) * 0.9);
  const aBlade = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const geometry = blades();
  geometry.setAttribute('aBlade', aBlade);
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.name = 'Nearby lawn blades';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;

  const group = new THREE.Group();
  group.name = 'Ground plants';
  const crops = createFieldCrops(world, common, { hash });
  group.add(mesh, crops.mesh);

  // Unmown grass out to TALL_RANGE and undergrowth out to THICKET_RANGE.
  const browser = typeof document !== 'undefined';
  const cover = tex.cover?.image && browser ? atlasBits(tex.cover, world.bounds, [[2, 56], [1, 140]]) : null; // crop fields; woodland
  const finish = tex.finish?.image && browser ? atlasBits(tex.finish, world.bounds, [[0, 82]]) : null; // paved or built
  const ground = typeof world.streetSurfaceAt === 'function' ? groundContext(world) : null;
  const slab = finish && ((x, z) => finish.over(0, x, z));
  const tilled = (x, z) => slab?.(x, z) || !!cover?.over(0, x, z); // crop fields have their own rows
  const tall = ground ? createTallGrass(world, ground, common, { skip: tilled }) : null;
  const thickets = ground ? createThickets(world, ground, common, {
    canopyShadows: tex.canopyShadows,
    wooded: cover && ((x, z) => cover.over(1, x, z)),
    skip: slab,
  }) : null;
  if (tall) group.add(tall.mesh);
  if (thickets) group.add(thickets.mesh);

  const rails = (world.course.railway ?? []).filter(l => Array.isArray(l?.pts) && l.pts.length >= 2).map(l => l.pts);
  const waters = (world.course.water ?? []).map(w => w?.poly ?? w).filter(p => Array.isArray(p) && p.length > 2).map(p => [...p, p[0]]);
  const bbox = (pts) => pts.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [Infinity, Infinity, -Infinity, -Infinity]);
  const railBoxes = rails.map(bbox), waterBoxes = waters.map(bbox);
  let coverVersion = tex.cover?.version, finishVersion = tex.finish?.version;
  let oldX, oldZ;
  let lastSeason = -1, litCloud = 0, litNight = 0, litTwilight = 0;
  let lastTime = 0, lastX = NaN, lastZ = NaN, pushSpeed = 0;
  // Part of an atlas came after the plants there were laid out: only those are laid out again.
  const patched = ({ target, x, y, width, height }) => {
    const mx = (maxX - minX) / target.image.width, mz = (maxZ - minZ) / target.image.height;
    const box = [minX + x * mx, minZ + y * mz, minX + (x + width) * mx, minZ + (y + height) * mz];
    if (lawn?.covers(...box)) { lawn.invalidate(); oldX = Infinity; }
    tall?.forget(...box);
    thickets?.forget(...box);
  };
  for (const texture of [tex.cover, tex.finish]) texture?.addEventListener?.('patch', patched);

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

  const homes = yardIndex(world), yard = { home: 0, wall: 0, dry: 0 };
  // Sown cells: which cell a slot holds, and type (NaN: nothing grows), x, y, z, the long
  // axis of the tuft and its depth against it, height, dryness, reach, roll, the ground's
  // slope to the east and south, so the cards follow a bank, and how far it leans that way.
  const cellI = new Int32Array(SLOTS * SLOTS).fill(0x7fffffff), cellJ = new Int32Array(SLOTS * SLOTS);
  const cells = new Float32Array(SLOTS * SLOTS * FIELDS);
  // What a mower goes round: x, z and radius of tree trunks and posts near the player.
  const trunks = [], posts = [];
  for (const items of streetItems?.values() ?? []) {
    for (const it of items) if (POSTS[it?.type]) posts.push(it.x, it.z, POSTS[it.type]);
  }
  let trunksX = Infinity, trunksZ = Infinity;
  const paved = (x, z) => { const s = world.streetSurfaceAt(x, z); return s === SURFACE.PATH || s === SURFACE.ROAD ? 1 : 0; };

  /** Sow one cell: what grows there and how it stands. The caller has prepared the lists around it. */
  function sow(i, j, slot, lines) {
    const at = slot * FIELDS;
    cellI[slot] = i; cellJ[slot] = j;
    cells[at] = NaN;
    const rotation = hash(i, j), jitter = hash(j, ~i), roll = hash(i * 5 + 1, j * 3 + 2);
    let px = (i + 0.09 + 0.82 * rotation) * STEP, pz = (j + 0.09 + 0.82 * jitter) * STEP;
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
    const field = density === 3;
    if (field) density = 0;
    const surface = world.streetSurfaceAt(px, pz);
    let type = GRASS.LAWN, size = 0.65 + 0.69 * jitter;
    if (!wild && !density && surface === SURFACE.ROUGH && lines.length) {
      const v = verge(lines, px, pz);
      const patch = tuftPatch(px, pz);
      if (v > 0 && jitter < 0.3 + 0.6 * v * (0.4 + 0.6 * patch)) wild = 0.75 + 0.25 * patch;
    }
    let tended = density > 0;
    for (let k = 0; k < _nearbyLawns.length && !tended; k++) {
      const box = _nearbyLawns[k];
      tended = px > box[0] && px < box[2] && pz > box[1] && pz < box[3];
    }
    // Tuft axes (m per half-metre card) and height (m).
    let ax = Math.cos(rotation * Math.PI * 2), az = Math.sin(rotation * Math.PI * 2), wide = 1, deep = 1, tall, leanX = 0, leanZ = 0;
    let far = reach.near + SINK * 0.5 + (reach.far - reach.near - SINK * 0.5) * roll;
    yard.dry = 0;
    if (wild) {
      if (surface !== SURFACE.ROUGH) return;
      wide = deep = 0.7 + 0.45 * rotation; tall = 0.095 * (2.4 + 4.65 * rotation);
    } else if (surface === SURFACE.PATH) {
      // A few weeds where the sidewalk slabs and driveway cracks meet.
      if (jitter > 0.016 || !tended && hash(i * 3, j * 5) > 0.5) return;
      type = GRASS.WEED; wide = deep = 0.16 + 5 * jitter; tall = 0.075 + 2 * jitter;
    } else {
      if (surface !== SURFACE.ROUGH && !(density === 2 && surface === SURFACE.ROAD)) return;
      homes.at(px, pz, yard);
      // A home's yard is lawn wherever the ground is grass, also under the crowns that hide it from the air.
      if (!tended && (field || yard.home >= 18 || !lawn?.grassAt(px, pz))) return;
      const plant = lawnPlant(px, pz, jitter);
      if (!plant) return;
      type = plant.type; size = plant.scale;
      if (yard.home > 15 && world.inProperty?.(px, pz)) { yard.dry = GOLF; far = Math.min(far, 6); }
      tall = (0.034 + 0.018 * size) * (roll < 0.05 ? 1.25 : 1);
      // The mower and trimmer miss the grass along paving, against walls and around trunks.
      const e = 0.34;
      let gx = paved(px + e, pz) - paved(px - e, pz), gz = paved(px, pz + e) - paved(px, pz - e);
      if (gx || gz) {
        const g = 1 / Math.hypot(gx, gz);
        gx *= g; gz *= g;
        let lo = 0, hi = e * 1.45;
        if (paved(px + gx * hi, pz + gz * hi)) {
          for (let k = 0; k < 4; k++) { const m = (lo + hi) / 2; if (paved(px + gx * m, pz + gz * m)) hi = m; else lo = m; }
          px += gx * (lo - 0.05 * roll); pz += gz * (lo - 0.05 * roll);
          ax = -gz; az = gx; wide = 1.12; deep = 0.3;
          tall = FRINGE + 0.035 * jitter * jitter;
          // It lies over the edge of the slab, here more than there.
          leanX = gx * (0.1 + 0.6 * rotation); leanZ = gz * (0.1 + 0.6 * rotation);
          far = reach.far; type = GRASS.LAWN;
        }
      } else if (yard.wall < 0.42 && rotation < 0.8) tall = FRINGE * 0.9 + 0.08 * jitter;
      else for (let k = 0; k < trunks.length; k += 3) {
        const d = Math.hypot(px - trunks[k], pz - trunks[k + 1]);
        if (d < trunks[k + 2] + 0.34 && d > trunks[k + 2]) { tall = FRINGE * 0.9 + 0.07 * jitter; break; }
      }
    }
    cells[at] = wild || type;
    const y = world.heightAt(px, pz);
    cells[at + 1] = px; cells[at + 2] = y - 0.004; cells[at + 3] = pz;
    cells[at + 4] = ax * wide; cells[at + 5] = az * wide; cells[at + 6] = deep / wide; cells[at + 7] = tall;
    cells[at + 8] = yard.dry; cells[at + 9] = wild ? Math.max(far, reach.near + 2) : far; cells[at + 10] = roll;
    cells[at + 11] = (world.heightAt(px + 0.3, pz) - y) / 0.3; cells[at + 12] = (world.heightAt(px, pz + 0.3) - y) / 0.3;
    cells[at + 13] = leanX; cells[at + 14] = leanZ;
  }

  function placeBlades(x, z) {
    const cx = 2 * Math.round(x / (2 * STEP)), cz = 2 * Math.round(z / (2 * STEP));
    if (cx === oldX && cz === oldZ) return;
    if (oldX === Infinity) cellI.fill(0x7fffffff); // the maps changed: sow everything again
    oldX = cx; oldZ = cz;
    lawn?.prepare((cx - radius) * STEP, (cz - radius) * STEP, (cx + radius + 1) * STEP, (cz + radius + 1) * STEP);
    const near = reach.far + 3;
    _nearbyLawns.length = 0;
    for (let i = 0; i < lawns.length; i++) {
      const box = lawns[i];
      if (x > box[0] - near && x < box[2] + near && z > box[1] - near && z < box[3] + near) _nearbyLawns.push(box);
    }
    _unmown.length = 0;
    for (const box of unmown) {
      if (x > box[0]-near && x < box[2]+near && z > box[1]-near && z < box[3]+near) _unmown.push(box);
    }
    if ((x - trunksX) ** 2 + (z - trunksZ) ** 2 > 36) {
      trunksX = x; trunksZ = z; trunks.length = 0;
      for (const n of world.treesNear?.(x, z, near + 7) ?? []) trunks.push(world.trees[n * 5], world.trees[n * 5 + 1], 0.22);
      for (let k = 0; k < posts.length; k += 3) {
        if (Math.abs(posts[k] - x) < near + 7 && Math.abs(posts[k + 1] - z) < near + 7) trunks.push(posts[k], posts[k + 1], posts[k + 2]);
      }
    }
    const lines = vergeLines(x, z, near + VERGE_RAIL);
    const matrices = mesh.instanceMatrix.array, traits = aBlade.array;
    let count = 0;
    for (let dj = -radius; dj <= radius; dj++) {
      for (let di = -radius; di <= radius; di++) {
        const away = Math.sqrt(di * di + dj * dj) * STEP - 1.1; // the tuft may stand in the near corner, the player off centre
        if (away > reach.far) continue;
        const i = cx + di, j = cz + dj, slot = (i & (SLOTS - 1)) + (j & (SLOTS - 1)) * SLOTS;
        if (cellI[slot] !== i || cellJ[slot] !== j) sow(i, j, slot, lines);
        const at = slot * FIELDS, type = cells[at];
        if (type !== type || away > cells[at + 9] || count === capacity) continue;
        const ax = cells[at + 4], az = cells[at + 5], deep = cells[at + 6], sx = cells[at + 11], sz = cells[at + 12], m = count * 16, b = count * 4;
        matrices[m] = ax; matrices[m + 1] = ax * sx + az * sz; matrices[m + 2] = az; matrices[m + 3] = 0;
        const tall = cells[at + 7];
        matrices[m + 4] = cells[at + 13] * tall; matrices[m + 5] = tall; matrices[m + 6] = cells[at + 14] * tall; matrices[m + 7] = 0;
        matrices[m + 8] = -az * deep; matrices[m + 9] = (ax * sz - az * sx) * deep; matrices[m + 10] = ax * deep; matrices[m + 11] = 0;
        matrices[m + 12] = cells[at + 1]; matrices[m + 13] = cells[at + 2]; matrices[m + 14] = cells[at + 3]; matrices[m + 15] = 1;
        traits[b] = type; traits[b + 1] = cells[at + 8]; traits[b + 2] = cells[at + 9]; traits[b + 3] = cells[at + 10];
        count++;
      }
    }
    mesh.count = count;
    for (const attribute of [mesh.instanceMatrix, aBlade]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, Math.max(1, count) * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  function update(x, z, eyeHeight) {
    // A distant surface can finish streaming after a fast travel. Refresh
    // the density window even if the player hasn't moved since arrival.
    if (coverVersion !== tex.cover?.version || finishVersion !== tex.finish?.version) {
      coverVersion = tex.cover?.version;
      finishVersion = tex.finish?.version;
      lawn?.invalidate();
      tall?.reset();
      thickets?.reset();
      oldX = Infinity;
      crops.reset();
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
    if (Math.abs(veg.uVegSeason.value.x - lastSeason) > 0.05) { lastSeason = veg.uVegSeason.value.x; crops.reset(); }
    mesh.visible = eyeHeight < 18;
    if (eyeHeight < 75) crops.update(x, z);
    tall?.update(x, z, eyeHeight);
    thickets?.update(x, z, eyeHeight);
    if (!mesh.visible) return;
    const cloud = common.uCloud.value, night = common.uNight.value, twilight = common.uTwilight?.value ?? 0;
    if (cloud !== litCloud || night !== litNight || twilight !== litTwilight) setLight(litCloud = cloud, litNight = night, litTwilight = twilight);
    center.set(x, z);
    placeBlades(x, z);
  }
  return {
    mesh: group, blades: mesh, crops: crops.mesh, tall: tall?.mesh ?? null, thickets: thickets?.mesh ?? null, update,
    /** Everything around a new place at once, while nobody can see it (arrival.js). */
    arrive(x, z, eyeHeight) { tall?.reset(); thickets?.reset(); update(x, z, eyeHeight); },
    stats: () => ({ ...tall?.stats(), ...thickets?.stats() }),
    dispose() {
      mesh.dispose(); geometry.dispose(); material.dispose(); crops.dispose();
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
const TALL_CHUNK = 16, TALL_STEP = 1.25, TALL_CAPACITY = 6500;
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
const AROUND = [[12, 0], [-12, 0], [0, 12], [0, -12], [8, 8], [8, -8], [-8, 8], [-8, -8]];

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
export function groundContext(world, { fields = hasLandFields(world.course) ? landFields() : [] } = {}) {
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
  const ROAD_REACH = 16, BUILD_REACH = 100, WATER_REACH = 12, MARGIN = 3;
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
  // Fences round the yards: the mower leaves a fringe along them.
  for (const b of course.buildings ?? []) for (const { kind, path } of b.fit?.features ?? []) {
    if (kind !== 'board-fence' || !Array.isArray(path)) continue;
    for (let k = 1; k < path.length; k++) {
      const [ax, az] = path[k - 1], [bx, bz] = path[k];
      bucket('e', Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), [ax, az, bx, bz]);
    }
  }
  // Farm fields (land-fields.js): what grows in them, and their edges.
  for (const field of fields) {
    bucket('f', field.minX, field.minZ, field.maxX, field.maxZ, field);
    if (field.kind !== 'mown') field.poly.forEach(([ax, az], k) => {
      const [bx, bz] = field.poly[(k + 1) % field.poly.length];
      bucket('h', Math.min(ax, bx) - MARGIN, Math.min(az, bz) - MARGIN, Math.max(ax, bx) + MARGIN, Math.max(az, bz) + MARGIN, [ax, az, bx, bz]);
    });
  }
  for (const lawn of course.mownLawns ?? []) {
    const [l, t, r, b] = lawn.bounds;
    bucket('m', l - 2, t - 2, r + 2, b + 2, [l - 2, t - 2, r + 2, b + 2]);
  }
  const managedRings = [];
  if (Array.isArray(course.boundary) && course.boundary.length > 2) managedRings.push(course.boundary);
  for (const g of course.golfCourses ?? []) if (Array.isArray(g?.boundary) && g.boundary.length > 2) managedRings.push(g.boundary);
  for (const z of course.zones ?? []) if (Array.isArray(z?.poly) && z.poly.length > 2) managedRings.push(z.poly);
  if (course.airportAtlas) managedRings.push(...MOWN);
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
  const wilds = new Map();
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
    /** Distance to the edge of the nearest farm field, up to 3 m. */
    margin: (x, z) => nearestLine('h', x, z, MARGIN),
    /** Open land nobody mows: no road or drive within 70 m. */
    wild(x, z) {
      const key = Math.floor(x / 8) * 65536 + Math.floor(z / 8);
      let far = wilds.get(key);
      if (far === undefined) {
        far = true;
        for (let i = -1; far && i < 2; i++) for (let j = -1; far && j < 2; j++) {
          far = !(at('r', x + i * GRID, z + j * GRID) ?? []).some(s => segment(s, x, z) - s[4] < 70);
        }
        if (wilds.size > 40000) wilds.clear();
        wilds.set(key, far);
      }
      return far;
    },
    /**
     * Pasture or hay within a few steps, on this side of the road: beside it the verge is left to
     * grow. Not where mown ground lies between them: who mows that mows the verge too (photo 3695).
     */
    rough(x, z) {
      let grown = false;
      for (const [dx, dz] of AROUND) {
        const kind = this.field(x + dx, z + dz);
        if (kind !== 'pasture' && kind !== 'hay' && kind !== 'mown') continue;
        if (this.road(x + dx / 3, z + dz / 3).edge <= 0 || this.road(x + dx / 1.5, z + dz / 1.5).edge <= 0) continue;
        if (kind === 'mown') return false;
        grown = true;
      }
      return grown;
    },
    /** The kind of farm field at a point, or null. */
    field: (x, z) => at('f', x, z)?.find(f => x > f.minX && x < f.maxX && z > f.minZ && z < f.maxZ && insideRing(x, z, f.poly))?.kind ?? null,
    /** Yard fences that reach into a square: [ax, az, bx, bz]. */
    fences(x0, z0, x1, z1) {
      const found = new Set();
      for (let i = Math.floor(x0 / GRID); i <= Math.floor(x1 / GRID); i++) for (let j = Math.floor(z0 / GRID); j <= Math.floor(z1 / GRID); j++) {
        for (const line of grid.get(`e${i},${j}`) ?? []) found.add(line);
      }
      return found;
    },
    mown(x, z) {
      for (const [l, t, r, b] of at('m', x, z) ?? []) if (x > l && x < r && z > t && z < b) return true;
      return false;
    },
    /** Golf courses, school and church grounds, parks, cemeteries and the airfield: kept mown. */
    managed(x, z) {
      for (const [px, pz] of at('p', x, z) ?? []) if ((x - px) ** 2 + (z - pz) ** 2 < MANAGED_RADIUS * MANAGED_RADIUS) return true;
      for (const ring of at('g', x, z) ?? []) if (insideRing(x, z, ring)) return true;
      return false;
    },
  };
}

/**
 * What grows at one point of open ground, or null: { cell, height, width, seeded }. `roll`, `patch`
 * and `field` are 0..1 (a per-point hash, a few-metre and a field-sized noise); `ctx` is
 * groundContext. Long grass belongs outside town: in pasture and hay and on the verge beside them,
 * on pond and lake banks, along the railway, and on open land far from any road. All other
 * verges and open ground round the town are mown: so are they on nine in ten of the 240 street
 * photos that look at them.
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
  let height = 0.5 + 0.5 * patch, width = 1.4 + 0.8 * patch, seeded = false;
  // Ditches and verges past a mown shoulder strip, where pasture or hay lies behind them.
  if (!managed && road.street && house > 28 && road.edge > 1.4 + 1.4 * patch && road.edge < 9 + 4 * patch && few(3) && (ctx.rough?.(x, z) ?? true)) {
    chance = 0.94; height += 0.15;
  }
  const water = ctx.water(x, z);
  if (!managed && water > 0.3 && water < 2.3) {
    chance = Math.max(chance, 0.9); cell = TALL.REEDS; height = 0.9 + 0.6 * patch;
  } else if (!managed && water < 6.5 && few(4)) chance = Math.max(chance, 0.85);
  const rail = ctx.rail(x, z);
  if (rail > 2.8 && rail < 9.5 && few(2)) { chance = Math.max(chance, 0.9); height += 0.1; }
  // Open land well away from houses: meadow and old field, nearly continuous, thinning only
  // in broad patches. Meadow tussocks are wider so they close up into one sward.
  const kind = managed ? null : ctx.field?.(x, z);
  if (kind === 'mown') return null;
  if (kind === 'pasture' || kind === 'hay') {
    // Pasture and hay stand knee high or more and have gone to seed (photos 3741 to 3769), up
    // to the last house beside them; a hayfield is even, with bands of white fleabane.
    seeded = true; chance = 0.985; width += 0.8;
    if (kind === 'hay') { height = 0.55 + 0.14 * patch; cell = roll > 0.9 - 0.45 * field ? TALL.FLOWERS : TALL.MEADOW; }
  } else if (!managed && house > 45 && field > 0.1 && few(1) && (ctx.wild?.(x, z) ?? true)) {
    const meadow = 0.97 * Math.min(1, (field - 0.1) / 0.16);
    if (meadow > chance) { chance = meadow; width += 0.7; }
  }
  // The unmown strip a field, its fence and its neighbour leave between them; not towards a road.
  if (!managed && house > 16 && road.edge > 14 && (ctx.margin?.(x, z) ?? 3) < 1.7 && few(6)) {
    chance = Math.max(chance, 0.93); height = 0.42 + 0.3 * patch;
  }
  if (roll * 0.999 >= chance) return null;
  return { cell, height: Math.min(1.45, height), width, seeded };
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
    const sward = cell === TALL.MEADOW || cell === TALL.FLOWERS;
    const count = cell === TALL.REEDS ? 46 : sward ? 140 : 110;
    for (let i = 0; i < count; i++) {
      // Roots crowd the middle; blades shorten and lean out toward the sides, so a card is a
      // tussock with a ragged dome, not a rectangle.
      // Meadow grass spreads to the ends of its card, so neighbours close into one stand.
      const across = sward ? (random() + random()) / 2 : (random() + random() + random()) / 3, x = left + span * across, id = random();
      const dome = Math.sin(Math.PI * across) ** (sward ? 0.35 : 0.7);
      const h = tall * dome * (cell === TALL.REEDS ? 0.55 + 0.45 * random() : 0.3 + 0.7 * random() ** 0.8);
      const lean = (random() - 0.5) * (cell === TALL.REEDS ? 0.18 : 0.45) + (across - 0.5) * (cell === TALL.REEDS ? 0.2 : 0.9);
      const w = cell === TALL.REEDS ? 4 + 3 * random() : sward ? 1.6 + 1.5 * random() : 2.2 + 2.2 * random();
      // Grass stands on uneven feet: on one line they would show as the lower edge of a panel.
      const [tx, ty] = blade(x, sward ? base - 0.13 * tall * random() ** 1.5 : base, h, w, lean, id, clip);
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
  uniform float uCloud;
  uniform vec3 uHourLand;
  uniform vec4 uVegPush;
  attribute vec4 aTall; // atlas cell, seed, flip, gone to seed
  varying vec2 vUv;
  varying vec3 vLight;
  varying float vSeed, vFade, vDist, vHeight, vHeads;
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
    vLight = (0.13 + 0.85 * light) * uHourLand;
    float cell = aTall.x;
    vec2 cellOrigin = vec2(mod(cell, 2.0), floor(cell / 2.0)) * 0.5;
    float u = aTall.z > 0.5 ? 1.0 - uv.x : uv.x;
    vUv = cellOrigin + vec2(0.012 + 0.976 * u, 0.988 - 0.976 * uv.y) * 0.5;
    vSeed = aTall.y;
    vHeads = aTall.w * smoothstep(0.85, 1.15, uVegSeason.x);
    vDist = dist;
    vHeight = uv.y;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

const TALL_FRAGMENT = /* glsl */ `
  uniform sampler2D tTall;
  uniform vec4 uVegSeason;
  varying vec2 vUv;
  varying vec3 vLight;
  varying float vSeed, vFade, vDist, vHeight, vHeads;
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
    vec3 leaf = mix(vec3(0.115, 0.185, 0.045), vec3(0.265, 0.315, 0.088), id);
    vec3 col = mix(vec3(0.088, 0.132, 0.036), leaf, smoothstep(0.0, 0.45, tone)); // the foot is the lawn's tone: no dark rim round a clump
    col = mix(col, vec3(0.265, 0.300, 0.110), smoothstep(0.65, 1.0, tone) * (0.15 + 0.3 * fract(id * 5.3)));
    vec3 straw = mix(vec3(0.16, 0.12, 0.06), vec3(0.44, 0.36, 0.18), tone);
    // Fescue and brome in seed: the tops of the stand are tan, the leaves below still green.
    col = mix(col, vec3(0.40, 0.325, 0.150), vHeads * smoothstep(0.42, 0.85, vHeight) * (0.35 + 0.6 * id));
    col = mix(straw, col, green);
    float code = t.a * 255.0;
    if (code > 225.0) col = mix(vec3(0.36, 0.3, 0.1), vec3(0.86, 0.66, 0.05), green);        // yellow flowers
    else if (code > 160.0) col = mix(vec3(0.4, 0.36, 0.3), vec3(0.8, 0.8, 0.74), green);      // white flowers
    else if (code > 90.0) col = mix(col, vec3(0.3, 0.29, 0.15), 0.6);                           // seed heads
    else if (code > 30.0 && min(vUv.x, vUv.y) > 0.5) col = vec3(0.22, 0.13, 0.06);                                          // cattails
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
    uniforms: { ...common, uHourLand: common?.uHourLand ?? { value: new THREE.Vector3(1, 1, 1) }, tTall: { value: texture } },
    vertexShader: TALL_VERTEX, fragmentShader: TALL_FRAGMENT, side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, TALL_CAPACITY);
  mesh.name = 'Tall grass and weeds';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  const chunks = new Map(), stale = new Set(); // stale: laid out before the map there was complete; shown until redone
  const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), scale = new THREE.Vector3();
  let lastX = Infinity, lastZ = Infinity, pending = false, arriving = false, built = 0;

  function chunk(ci, cj) {
    const key = ci * 100003 + cj;
    let data = chunks.get(key);
    if (data && !stale.delete(key)) return data;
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
      out.push(x, world.heightAt(x, z), z, roll * 6.283, plant.width * (0.85 + 0.3 * jz), plant.height * (0.85 + 0.3 * jx), plant.cell + (plant.seeded ? 4 : 0), hash(gi, gj * 5));
    }
    // A fringe along the yard fences, where a mower doesn't reach.
    const x0 = ci * TALL_CHUNK, z0 = cj * TALL_CHUNK;
    for (const [ax, az, bx, bz] of ctx.fences?.(x0, z0, x0 + TALL_CHUNK, z0 + TALL_CHUNK) ?? []) {
      const length = Math.hypot(bx - ax, bz - az), steps = Math.max(1, Math.round(length / 0.45));
      for (let s = 0; s < steps; s++) {
        const roll = hash(Math.round(ax * 10) + s * 17, Math.round(az * 10) - s * 5), t = (s + 0.2 + 0.6 * roll) / steps;
        const side = 0.16 * (hash(s * 11, Math.round(bx * 10)) - 0.5);
        const x = ax + (bx - ax) * t - (bz - az) / length * side, z = az + (bz - az) * t + (bx - ax) / length * side;
        if (Math.floor(x / TALL_CHUNK) !== ci || Math.floor(z / TALL_CHUNK) !== cj || roll > 0.84) continue;
        if (world.streetSurfaceAt(x, z) !== SURFACE.ROUGH) continue;
        out.push(x, world.heightAt(x, z), z, roll * 6.283, 0.5 + 0.35 * roll, 0.2 + 0.24 * hash(s, Math.round(az * 10)), roll < 0.16 ? TALL.WEEDS : TALL.MEADOW, roll);
      }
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
      let data = chunks.get(key);
      if (!data || stale.has(key)) {
        if ((globalThis.performance?.now?.() ?? Date.now()) - start < budgetMs) data = chunk(ci, cj);
        else { complete = false; if (!data) continue; }
      }
      for (let k = 0; k < data.length && count < TALL_CAPACITY; k += 8) {
        const dx = data[k] - x, dz = data[k + 2] - z;
        if (dx * dx + dz * dz > TALL_RANGE * TALL_RANGE) continue;
        q.setFromAxisAngle(up, data[k + 3]);
        matrix.compose(pos.set(data[k], data[k + 1], data[k + 2]), q, scale.set(data[k + 4], data[k + 5], data[k + 4]));
        mesh.setMatrixAt(count, matrix);
        aTall.setXYZW(count, data[k + 6] % 4, data[k + 7], data[k + 7] > 0.5 ? 1 : 0, data[k + 6] > 3 ? 1 : 0);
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
        if (Math.hypot((ci + 0.5) * TALL_CHUNK - x, (cj + 0.5) * TALL_CHUNK - z) > TALL_RANGE * 3) { chunks.delete(key); stale.delete(key); }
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
      // The first time everything at once; while moving a little per frame, nearest first; in a jump's own frame nothing, then some more
      // (everything was 45 to 95 ms in one frame, while the houses there were still going up).
      const jump = moved > 60 * 60;
      pending = !fill(x, z, moved === Infinity ? Infinity : jump ? 0 : arriving ? 5 : 2.5);
      arriving ||= jump;
      arriving &&= pending;
      lastX = x; lastZ = z;
      mesh.visible = mesh.count > 0;
    },
    /** Forget cached chunks (the cover map changed). */
    reset() { chunks.clear(); stale.clear(); lastX = lastZ = Infinity; },
    /** The map changed within these bounds: do the chunks there again, a little per frame. */
    forget(x0, z0, x1, z1) {
      for (const key of chunks.keys()) {
        const ci = Math.round(key / 100003), cj = key - ci * 100003;
        if ((ci + 1) * TALL_CHUNK > x0 && ci * TALL_CHUNK < x1 && (cj + 1) * TALL_CHUNK > z0 && cj * TALL_CHUNK < z1) { stale.add(key); pending = true; }
      }
    },
    stats: () => ({ tallGrass: mesh.count, tallChunks: chunks.size, tallBuilt: built }),
    dispose() { geometry.dispose(); material.dispose(); texture.dispose(); },
  };
}
