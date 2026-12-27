import * as THREE from 'three';
import { bridgeFrame, bridgeSurface } from './bridge.js';
import { grownTree, residentialCrownLookup } from './residential-photo-trees.js';
import { HEADLIGHT_GLSL } from './headlight-shader.js';
import { STREET_LIGHT_GLSL } from './street-lights.js';
import { SPECIES, placeGrid, speciesFor, speciesHints, hintKey } from './veg-species.js';

export const CANOPY_SHADOW_GLSL = /* glsl */ `
uniform float uOutdoorCloud;
float diffuseWeather() { return smoothstep(0.22, 0.98, uOutdoorCloud); }
#ifdef CANOPY_SHADOWS
uniform sampler2D tCanopyShadows;
uniform vec4 uCanopyBounds;
uniform vec3 uCanopyHeights;
uniform vec2 uLightSlope;
// Season and wind from the vegetation (veg-trees.js). Both default to zero: full summer
// shade and still flecks.
uniform float uCanopyBare;
uniform vec3 uCanopySway;

// Interpolate the gaps between leaves in light space. Integer cell colours
// alone would stamp the same square grid across the lawn, walls and roof.
float canopyGaps(vec2 p) {
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 delta = vec2(0.06711056, 0.00583715);
  vec4 offsets = vec4(0.0, delta.x, delta.y, delta.x + delta.y);
  vec4 h = fract(52.9829189 * fract(dot(floor(p), delta) + offsets));
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}

float canopyLight(vec3 point) {
  vec2 projected = point.xz - uLightSlope * (point.y - uCanopyHeights.x);
  vec2 uv = (projected - uCanopyBounds.xy) / uCanopyBounds.zw;
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 1.0;
  vec4 shadow = texture2D(tCanopyShadows, uv);
  float tree = uCanopyHeights.y + uCanopyHeights.z * shadow.r / max(shadow.g, 0.005);
  float solid = uCanopyHeights.y + uCanopyHeights.z * shadow.b / max(shadow.a, 0.005);
  float leafShade = shadow.g * smoothstep(0.45, 1.75, tree - point.y);
  float structureShade = shadow.a * smoothstep(0.48, 1.25, solid - point.y);
  // Resolve small openings in the crown close up and average them in the distance.
  float close = 1.0 - smoothstep(0.115, 0.45, length(fwidth(projected)));
  // Bare winter crowns only cast the thin shade of their limbs.
  leafShade *= 1.0 - 0.74 * uCanopyBare;
  if (leafShade > 0.0 && close > 0.0) {
    // Sun flecks drift as gusts move the crown overhead.
    vec2 sway = uCanopySway.xy * sin(uCanopySway.z + dot(projected, vec2(0.21, 0.17)));
    vec2 axis = mat2(0.8, -0.6, 0.6, 0.8) * (projected + sway);
    float flecks = mix(canopyGaps(axis * 4.1), canopyGaps((projected + sway * 0.6) * 10.3), 0.36);
    leafShade *= mix(1.0, mix(1.13, 0.53, smoothstep(0.48, 0.81, flecks)), close);
  }
  leafShade = min(pow(leafShade, 0.88), 1.0);
  return 1.0 - max(leafShade, structureShade) * mix(1.0, 0.18, diffuseWeather());
}
// Direct sun through the crowns. Within uCascadeReach metres of the camera the WebGPU pass
// casts tree and building shadows from the real geometry, so this map stops darkening the sun
// there (shading twice made the ground under trees far too dark). Zero on the WebGL paths.
uniform float uCascadeReach;
float cascadeNear(vec3 point) {
  if (uCascadeReach <= 0.0) return 0.0;
  return 1.0 - smoothstep(0.8 * uCascadeReach, uCascadeReach, distance(point, cameraPosition));
}
float canopySun(vec3 point) { return mix(canopyLight(point), 1.0, cascadeNear(point)); }
#else
float canopyLight(vec3 point) { return 1.0; }
float cascadeNear(vec3 point) { return 0.0; }
float canopySun(vec3 point) { return 1.0; }
#endif
`;

// Metres around the camera inside which the WebGPU sun cascades shadow trees and buildings
// (the far map reaches ~115 m to the sides and further ahead). city-lighting.js sets it only
// while the WebGPU pass renders the scene.
export const CASCADE_REACH_M = 100;
export const CASCADE_REACH = { value: 0 };

/** Apply outdoor shade and local street light to instanced people and vehicles. */
export function shadeOutdoorInstances(material, shadows, weather = null) {
  const lamps = weather?.uHeadlightCount && weather?.uStreetNight;
  if (!shadows && !lamps) return;
  const compile = material.onBeforeCompile;
  const programKey = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    Object.assign(shader.uniforms, shadows?.uniforms, lamps ? weather : null);
    shader.vertexShader = 'varying vec3 vSunPosition;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vSunPosition = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;`,
    );
    const lighting = lamps ? HEADLIGHT_GLSL + STREET_LIGHT_GLSL : '';
    const shadow = shadows ? '#define CANOPY_SHADOWS\n' + CANOPY_SHADOW_GLSL : '';
    shader.fragmentShader = 'varying vec3 vSunPosition;\n' + shadow + lighting + shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\n' + (shadows ? `
        float sunlight = mix(0.14, 1.0, canopyLight(vSunPosition));
        reflectedLight.directDiffuse *= sunlight;
        reflectedLight.directSpecular *= sunlight;` : '') + (lamps ? `
        if (uHeadlightCount > 0 || uStreetNight > 0.001) {
          vec3 streetNormal = inverseTransformDirection(normal, viewMatrix);
          vec3 streetRadiance = streetLightAt(vSunPosition, streetNormal) + headlightAt(vSunPosition, streetNormal);
          reflectedLight.indirectDiffuse += 0.58 * diffuseColor.rgb * streetRadiance;
        }` : ''),
      );
  };
  material.customProgramCacheKey = () => programKey + (shadows ? '|outdoor-sun' : '') + (lamps ? '|outdoor-lamps' : '');
}

function structureFaces(course, terrain) {
  const triangles = [];
  const quad = (a, b, c, d) => triangles.push([a, b, c], [a, c, d]);
  const at = (y) => ([x, z]) => [x, y, z];
  for (const b of course?.buildings ?? []) {
    if (!(b.poly?.length >= 3) || !(b.height >= 1.5)) continue;
    const roof = b.fit?.roofOutline?.length >= 3 ? b.fit.roofOutline : b.poly;
    const holes = b.courtyards ?? [];
    const grade = b.poly.map(([x, z]) => terrain(x, z));
    const bottom = Math.min(...grade);
    const openCover = b.kind === 'carport' || b.kind === 'pavilion';
    const measuredCover = openCover ? b.roofParts?.[0] : null;
    const top = (measuredCover?.datum ?? bottom) + (measuredCover?.eave ?? b.height);
    if (!Number.isFinite(top)) continue;
    const contour = roof.map(([x, z]) => new THREE.Vector2(x, z));
    const voids = holes.map(ring => ring.map(([x, z]) => new THREE.Vector2(x, z)));
    // ShapeUtils may remove a closing vertex. Index into the normalized rings.
    const faces = THREE.ShapeUtils.triangulateShape(contour, voids);
    const caps = [...contour, ...voids.flat()].map(({ x, y: z }) => [x, top, z]);
    for (const face of faces) triangles.push(face.map(i => caps[i]));
    if (openCover) continue;
    for (const ring of [b.poly, ...holes]) {
      const base = ring.map(at(bottom - 0.3)), eave = ring.map(at(top));
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        quad(base[i], base[j], eave[j], eave[i]);
      }
    }
  }

  for (const record of course?.drivableBridges ?? []) {
    const bridge = bridgeFrame(record);
    if (!(bridge.length > 0)) continue;
    // Sample both abutments and measured changes in grade. The deck casts shade with open sides.
    const stations = new Set([0, bridge.length, ...bridge.deck.map(([f]) => f * bridge.length)]);
    for (let along = 2; along < bridge.length; along += 2) stations.add(along);
    let previous;
    for (const along of [...stations].sort((a, b) => a - b)) {
      const section = [-bridge.half, bridge.half].map(across => {
        const x = bridge.a[0] + bridge.dx * along - bridge.dz * across;
        const z = bridge.a[1] + bridge.dz * along + bridge.dx * across;
        return [x, bridgeSurface(bridge, along, terrain(x, z)), z];
      });
      if (previous) quad(previous[0], previous[1], section[1], section[0]);
      previous = section;
    }
  }
  return triangles;
}

/** Static light-space texture. RG stores canopy height and coverage. BA stores roofs, walls and decks. */
export function buildCanopyShadows(world, sun, terrainDetail = 1, maxTextureSize = 4096, cloudCover = { value: 0 }) {
  const { bounds, trees } = world;
  if (sun.y < 0.1) return null;

  const sx = sun.x / sun.y;
  const sz = sun.z / sun.y;
  const terrain = (x, z) => world.terrainHeightAt?.(x, z) ?? world.heightAt(x, z);
  const reference = terrain((bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2);
  const crowns = [];
  const crownLookup = residentialCrownLookup(world.course);
  // The same species choice as the tree models (veg-trees.js): light crowns cast lighter shade.
  const place = placeGrid(world.course, bounds);
  const hints = speciesHints(world.course);
  let { minX, minZ, maxX, maxZ } = bounds;
  let low = reference;
  let high = reference + 1;
  const faces = structureFaces(world.course, terrain).map(face => face.map(([x, y, z]) => {
    const px = x - sx * (y - reference), pz = z - sz * (y - reference);
    minX = Math.min(minX, px); maxX = Math.max(maxX, px);
    minZ = Math.min(minZ, pz); maxZ = Math.max(maxZ, pz);
    low = Math.min(low, y); high = Math.max(high, y);
    return [px, y, pz];
  }));
  for (let i = 0; i < (trees?.length ?? 0); i += 5) {
    const x = trees[i], z = trees[i + 1], scannedH = trees[i + 2], scannedR = trees[i + 3];
    if (!Number.isFinite(x + z + scannedH + scannedR) || scannedH < 1.5 || scannedR < 0.35) continue;
    const ground = terrain(x, z);
    if (!Number.isFinite(ground)) continue;
    const conifer = trees[i + 4] > 0.5;
    const measured = crownLookup?.(x, z, scannedH, scannedR, trees[i + 4]) ?? null;
    // As tall and as wide as the tree model draws it (veg-trees.js).
    const { h, r: grownR, fit } = grownTree(world.treeSourceIds?.[i / 5] ?? i / 5, scannedH, scannedR, trees[i + 4], measured);
    const radius = conifer ? Math.min(grownR, h * 0.26) : grownR * 0.98;
    const major = fit?.major ?? radius, minor = fit?.minor ?? radius;
    const cosine = fit ? Math.cos(fit.angle) : 1, sine = fit ? Math.sin(fit.angle) : 0;
    const depth = fit ? (h - fit.base) * 0.5 : h * (conifer ? 0.39 : 0.34);
    const y = fit ? ground + h - depth : ground + h * (conifer ? 0.57 : 0.62);
    const px = x - sx * (y - reference), pz = z - sz * (y - reference);
    // Project the crown ellipsoid along the sun direction onto a common horizontal plane.
    const rx = Math.hypot(major * cosine, minor * sine, depth * sx);
    const rz = Math.hypot(major * sine, minor * cosine, depth * sz);
    const invMajor = 1 / major ** 2, invMinor = 1 / minor ** 2;
    const xx = cosine ** 2 * invMajor + sine ** 2 * invMinor;
    const xz = cosine * sine * (invMinor - invMajor);
    const zz = sine ** 2 * invMajor + cosine ** 2 * invMinor;
    const ax = xx * sx + xz * sz, az = xz * sx + zz * sz;
    const lightRay = sx * ax + sz * az + 1 / depth ** 2;
    const index = i / 5;
    const species = SPECIES[speciesFor(world.treeSourceIds?.[index] ?? index, scannedH, scannedR, conifer, place(x, z), measured, hints.get(hintKey(x, z)))];
    const density = conifer ? 0.90 : Math.min(0.9, 0.83 * (species?.density ?? 0.82) / 0.82);
    crowns.push({ x: px, z: pz, y, rx, rz, xx, xz, zz, ax, az, lightRay, density, gaps: conifer ? 0 : (species?.gaps ?? 0.5), seed: index * 0.618 % 1 * 6.283 });
    minX = Math.min(minX, px - rx); maxX = Math.max(maxX, px + rx);
    minZ = Math.min(minZ, pz - rz); maxZ = Math.max(maxZ, pz + rz);
    low = Math.min(low, ground - 1);
    high = Math.max(high, y + depth);
  }
  if (!crowns.length && !faces.length) return null;

  const preferred = terrainDetail >= 1.5 ? 1.15 : terrainDetail >= 1 ? 1.55 : 2.15;
  const limit = Math.min(terrainDetail >= 1.5 ? 4096 : terrainDetail >= 1 ? 3072 : 2304, maxTextureSize);
  const cell = Math.max(preferred, Math.max(maxX - minX, maxZ - minZ) / (limit - 4));
  const x0 = Math.floor(minX / cell) * cell - cell;
  const z0 = Math.floor(minZ / cell) * cell - cell;
  const width = Math.ceil((maxX - x0) / cell) + 1;
  const height = Math.ceil((maxZ - z0) / cell) + 1;
  const values = new Uint8Array(width * height * 4);
  const heightRange = high - low;
  const level = (y) => Math.round(255 * (y - low) / heightRange);

  const columnWave = new Float64Array(width);
  for (const crown of crowns) {
    const { xx, xz, zz, ax, az, lightRay: a } = crown;
    const left = Math.max(0, Math.floor((crown.x - crown.rx - x0) / cell));
    const right = Math.min(width, Math.ceil((crown.x + crown.rx - x0) / cell));
    const top = Math.max(0, Math.floor((crown.z - crown.rz - z0) / cell));
    const bottom = Math.min(height, Math.ceil((crown.z + crown.rz - z0) / cell));
    for (let col = left; col < right; col++) columnWave[col] = 0.25 * Math.sin((x0 + (col + 0.5) * cell - crown.x) * 0.9 + crown.seed);
    for (let row = top; row < bottom; row++) {
      const dz = z0 + (row + 0.5) * cell - crown.z;
      const rowWave = Math.sin(dz * 1.05 - crown.seed);
      const rowLight = dz * az;
      const rowEllipse = dz * dz * zz - 1;
      const rowCross = 2 * dz * xz;
      for (let col = left; col < right; col++) {
        const dx = x0 + (col + 0.5) * cell - crown.x;
        // Intersect the light ray with the crown. Fade density across its shorter edge chords.
        const b = dx * ax + rowLight;
        const c = dx * (dx * xx + rowCross) + rowEllipse;
        const d = b * b - a * c;
        if (d <= 0) continue;
        const receiver = (row * width + col) * 4;
        const leafVariation = ((Math.imul(col, 73856093) ^ Math.imul(row, 19349663)) & 255) / 255;
        // Sub-crowns and openings a few metres across break up each crown's shade.
        const clumps = 0.5 + columnWave[col] * rowWave + 0.25 * Math.sin((dx + dz) * 0.55 + crown.seed * 2);
        const open = 1 - crown.gaps * 0.55 * (1 - Math.min(1, Math.max(0, (clumps - 0.2) / 0.45)));
        const coverage = Math.round(255 * Math.min(d / a / 0.56, 1) * crown.density * open * (0.76 + 0.24 * leafVariation));
        if (!coverage) continue;
        const occluder = crown.y + (Math.sqrt(d) - b) / a;
        values[receiver] = Math.max(values[receiver], level(occluder));
        values[receiver + 1] = Math.max(values[receiver + 1], coverage);
      }
    }
  }
  // Premultiplication keeps height stable as the linear filter crosses from a crown into open light.
  const cells = new Uint32Array(values.buffer); // most of the map is open ground
  for (let n = 0; n < cells.length; n++) if (cells[n]) values[4 * n] = Math.round(values[4 * n] * values[4 * n + 1] / 255);
  for (const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] of faces) {
    const abx = bx - ax, abz = bz - az, acx = cx - ax, acz = cz - az;
    const area = abx * acz - abz * acx;
    if (Math.abs(area) < 1e-4) continue;
    const left = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / cell));
    const right = Math.min(width, Math.ceil((Math.max(ax, bx, cx) - x0) / cell));
    const top = Math.max(0, Math.floor((Math.min(az, bz, cz) - z0) / cell));
    const bottom = Math.min(height, Math.ceil((Math.max(az, bz, cz) - z0) / cell));
    for (let row = top; row < bottom; row++) {
      const dz = z0 + (row + 0.5) * cell - az;
      for (let col = left; col < right; col++) {
        const dx = x0 + (col + 0.5) * cell - ax;
        const u = (dx * acz - dz * acx) / area;
        const v = (abx * dz - abz * dx) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const i = (row * width + col) * 4;
        values[i + 2] = Math.max(values[i + 2], level(ay + u * (by - ay) + v * (cy - ay)));
        values[i + 3] = 255;
      }
    }
  }
  const texture = new THREE.DataTexture(values, width, height, THREE.RGBAFormat);
  texture.name = 'outdoor shadows';
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return {
    texture,
    uniforms: {
      tCanopyShadows: { value: texture },
      uCanopyBounds: { value: new THREE.Vector4(x0, z0, width * cell, height * cell) },
      uCanopyHeights: { value: new THREE.Vector3(reference, low, heightRange) },
      uLightSlope: { value: new THREE.Vector2(sx, sz) },
      uOutdoorCloud: cloudCover,
      uCanopyBare: { value: 0 },
      uCanopySway: { value: new THREE.Vector3() },
      uCascadeReach: CASCADE_REACH,
    },
  };
}
