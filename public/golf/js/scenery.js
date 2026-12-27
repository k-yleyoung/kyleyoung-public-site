// Sky, water, trees, buildings, flags and tee markers.
import * as THREE from 'three';
import { buildWildlife } from './park-wildlife.js';
import { buildLakeBoats } from './lake-boats.js';
import { buildFlyover, flyoverPose } from './municipal-flight.js';
import { buildAquaticPark } from './aquatic-park.js';
import { CANOPY_SHADOW_GLSL } from './canopy-shadows.js';
import { buildCourseFurniture } from './course-furniture.js';
import { buildParkSurfaces } from './park-surfaces.js';
import { ATMOSPHERE_GLSL, NOISE_GLSL, SKY, sunDirection } from './terrain.js';
import { buildStoneBank, stoneMaterial } from './pond-banks.js';
import { pointInPolygon } from './world.js';
import { WATER_BLOCK, WATER_REFLECTION_GLSL } from './water-reflection.js';
import { CUP_RADIUS } from './physics.js';
import { residentialCrownLookup } from './residential-photo-trees.js';
import { crownColour, makeLeafTexture, nearCrownParts, normalizeCrownEnvelope, treeRandom } from './tree-foliage.js';
import { STREET_LIGHT_GLSL } from './street-lights.js';
import { HEADLIGHT_GLSL } from './headlight-shader.js';
import { directSun, weatherSurfaceLight } from './weather-light.js';
import { buildSpeciesTrees } from './veg-trees.js';
import { addBatch, batchCityMesh } from './city-batches.js';

const SKY_GLSL = /* glsl */ `
uniform float uTwilight;
uniform vec3 uLowSun;
vec3 lowSky(vec3 dir, vec3 base, float cloud) {
  float facing = max(0., dot(dir, uLowSun));
  float glow = uTwilight * (1. - .89 * cloud);
  float band = exp(-max(dir.y,0.) * 4.);
  vec3 air = mix(vec3(.27,.194,.30),vec3(.99,.382,.111),pow(facing,3.));
  vec3 col = mix(base, air, glow * band * .81);
  col += vec3(.72,.292,.087) * glow * pow(facing,28.);
  col += vec3(1.,.709,.31) * glow * pow(facing,355.) * 1.26;
  return col;
}
vec3 skyColor(vec3 dir, vec3 zenith, vec3 horizon) {
  float h = clamp(dir.y, 0.0, 1.0);
  return mix(horizon, zenith, pow(h, 0.35));
}`;

function buildSky(weather, drift) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: SKY.zenith.clone() }, uHorizon: { value: SKY.horizon.clone() }, uFogColor: { value: SKY.fog.clone() },
      uSunDir: { value: sunDirection() }, uMoonDir: { value: new THREE.Vector3(0.59, 0.44, -0.67).normalize() },
      uTime: { value: 0 }, uCloud: { value: 0 }, uNight: { value: 0 }, uTwilight:{ value:0 }, uLowSun:{ value:sunDirection() }, ...weather,
      uDrift: drift ?? { value: new THREE.Vector2() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith, uHorizon, uFogColor, uSunDir, uMoonDir;
      uniform float uTime, uCloud, uNight;
      uniform vec2 uDrift;
      varying vec3 vDir;
      ${NOISE_GLSL}
      ${SKY_GLSL}
      float stars(vec3 d) {
        vec2 p = d.xz / (1.0 + d.y) * 345.0;
        vec2 cell = floor(p);
        float seed = hash21(cell);
        vec2 shift = 0.23 + 0.54 * vec2(hash21(cell + 28.8), hash21(cell - 42.1));
        float distance = length(fract(p) - shift);
        float aa = max(length(fwidth(p)) * 0.58, 0.022);
        float point = 1.0 - smoothstep(0.030, 0.030 + aa, distance);
        return point * step(0.985, seed) * (0.33 + 0.67 * hash21(cell + 6.9)) * smoothstep(0.09, 0.39, d.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = skyColor(d, uZenith, uHorizon);
        float s = max(dot(d, uSunDir), 0.0);
        float sunset = max(dot(d,uLowSun),0.);
        float sunWidth = clamp(fwidth(sunset), .000004, .000055);
        float evening = uTwilight * (1. - smoothstep(.08,.87,uCloud));
        float clear = (1. - uNight) * (1. - uCloud) * smoothstep(.02,.48,d.y);
        col *= mix(vec3(1.),vec3(.58,.79,.92),clear * (1. - .85 * pow(s,4.)));
        float air = (1.-uNight)*(1.-uCloud)*(1.-uTwilight);
        col += vec3(.29,.195,.086)*air*pow(s,3.)*exp(-d.y*1.6);
        // A half-degree disk and a broad, subtle glow, using the same sun as the city shadows.
        float sunAA = clamp(fwidth(s), 0.000003, 0.00003);
        float disk = smoothstep(0.999989 - sunAA, 0.999989 + sunAA, s);
        col += vec3(1.0, 0.94, 0.83) * (disk * 2.0 + pow(s, 105.0) * 0.14 + pow(s, 13.0) * 0.092)
          * (1.0 - smoothstep(0.0, 0.95, uCloud)) * (1.0 - smoothstep(0.0, 0.53, uNight));
        if (d.y > 0.0) {
          col = lowSky(d,col,uCloud);
          float disc = smoothstep(.99998-sunWidth,.99998+sunWidth,sunset);
          col += vec3(3.7,2.3,1.17) * evening * disc * smoothstep(.003,.021,d.y);
          // Perspective compresses the broken cumulus layer toward the horizon. Shade the
          // optically thick centre and the sunward rim separately; don't brighten the whole cloud.
          vec2 uv = d.xz / (d.y + 0.16) * 1.32 + vec2(uTime * 0.004, uTime * 0.0015) + uDrift;
          vec2 windWarp = vec2(vnoise(uv + 21.1), vnoise(uv - 17.8)) - 0.5;
          float body = fbm(uv + windWarp * 0.48);
          float detail = vnoise(uv * 5.6 + vec2(8.1, 4.3));
          // Erode the broad cloud edge with progressively smaller sunlit billows.
          vec2 wisp = uv + .16 * windWarp;
          float billow = .58 * vnoise(wisp * 11. + detail) + .29 * vnoise(wisp * 24. + 13.9)
                       + .13 * vnoise(wisp * 53. + 17.2);
          float density = body * .88 + detail * .12 + (billow - .5) * .17;
          float cover = smoothstep(mix(0.525, 0.23, uCloud), mix(0.670, 0.47, uCloud), density);
          vec2 high = vec2(uv.x * 0.63 + uv.y * 0.22, uv.y * 1.15 - uv.x * 0.38) + vec2(19.8, 36.4);
          float cirrus = smoothstep(0.54, 0.75, fbm(high)) * smoothstep(0.034, 0.38, d.y);
          col = mix(col, vec3(0.88, 0.92, 0.95), cirrus * 0.24 * (1.0 - uNight) * (1.0 - uCloud));
          float core = smoothstep(0.52, 0.73, body);
          float rim = vnoise(uv * 2.05 + uSunDir.xz * 0.28) - vnoise(uv * 2.05 - uSunDir.xz * 0.28);
          // Estimate self-shadow along the sun direction on the billow layer.
          float thickness = smoothstep(.47, .76, density);
          float facing = billow - vnoise(wisp * 11. + detail + uSunDir.xz * .79);
          float litCloud = clamp(.82 - .39 * core + .39 * rim + .09 * s
            + .28 * facing - .18 * thickness + .17 * (billow - .5), 0., 1.);
          vec3 cloud = mix(vec3(0.43, 0.53, 0.65), vec3(0.98, 0.97, 0.95), litCloud);
          float below = smoothstep(0.013, 0.19, d.y);
          // Dense cloud bases are darker overhead; diffuse light leaks through toward the horizon.
          vec3 deck = mix(uHorizon * 1.05, uZenith * mix(0.72, 1.36, litCloud), pow(max(d.y, 0.0), 0.42));
          cloud = mix(cloud, deck, smoothstep(0.08, 0.88, uCloud));
          cloud = mix(cloud, mix(uZenith, uHorizon * 1.23, 0.28 + 0.55 * litCloud), uNight);
          // Long warm undersides, cool silhouettes and a silver lining
          // where the low sun grazes the edges of the cloud sheet.
          vec3 dusk = mix(vec3(.101,.112,.193),vec3(.85,.334,.146),
            smoothstep(.13,.92,litCloud) * (.37 + .63*sunset));
          dusk += vec3(1.1,.62,.31) * (1. - thickness) * pow(sunset,9.);
          cloud = mix(cloud, dusk, evening);
          col = mix(col, mix(uHorizon, cloud, 0.43 + 0.57 * below), cover * below);
          if (uNight > 0.38) {
            float openSky = (1.0 - cover * below) * (1.0 - 0.97 * uCloud);
            float lunar = max(dot(d, uMoonDir), 0.0);
            float moonAA = clamp(fwidth(lunar), 0.000003, 0.000027);
            float moon = smoothstep(0.999988 - moonAA, 0.999988 + moonAA, lunar);
            col += smoothstep(0.38, 1.0, uNight) * openSky
              * (vec3(0.65, 0.79, 1.0) * stars(d) * 0.70 + vec3(0.76, 0.83, 0.93) * (moon * 0.85 + pow(lunar, 250.0) * 0.033));
          }
        }
        col = mix(uFogColor, col, smoothstep(-0.02, 0.07, d.y));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  mesh.frustumCulled = false;
  mesh.name = 'daylight sky';
  // Its depth is 1. Draw after opaque world geometry so the GPU can reject covered pixels.
  mesh.renderOrder = 1000;
  return { mesh, material };
}

function shapeGeometry(poly) {
  const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p[0], -p[1])));
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

/** Two-metre samples around the water only. A border keeps filtered edges on their own tile. */
export function waterDepthAtlas(world, bodies, bounds, scenicHeightAt) {
  const dx = (bounds.maxX - bounds.minX) / Math.ceil((bounds.maxX - bounds.minX) / 2);
  const dz = (bounds.maxZ - bounds.minZ) / Math.ceil((bounds.maxZ - bounds.minZ) / 2);
  const tiles = new Map();
  let area = 0, widest = 1;
  for (const body of bodies) {
    if (body.kind === 'pool' || body.level == null || !body.poly || body.poly.length < 3) continue;
    const xs = body.poly.map(p => p[0]), zs = body.poly.map(p => p[1]);
    const i = Math.floor((Math.min(...xs) - bounds.minX) / dx) - 1;
    const j = Math.floor((Math.min(...zs) - bounds.minZ) / dz) - 1;
    const w = Math.ceil((Math.max(...xs) - bounds.minX) / dx) - i + 1;
    const h = Math.ceil((Math.max(...zs) - bounds.minZ) / dz) - j + 1;
    tiles.set(body, { x0: bounds.minX + i * dx, z0: bounds.minZ + j * dz, w, h });
    area += w * h;
    widest = Math.max(widest, w);
  }
  const width = Math.max(widest, Math.ceil(Math.sqrt(area)));
  let x = 0, y = 0, rowHeight = 0;
  for (const tile of tiles.values()) {
    if (x + tile.w > width) { y += rowHeight; rowHeight = 0; x = 0; }
    tile.x = x; tile.y = y;
    x += tile.w;
    rowHeight = Math.max(rowHeight, tile.h);
  }
  const height = Math.max(1, y + rowHeight);
  const grid = new Uint8Array(width * height);
  for (const [{ poly, level }, t] of tiles) {
    for (let j = 1; j < t.h - 1; j++) {
      const z = t.z0 + (j + 0.5) * dz;
      for (let i = 1; i < t.w - 1; i++) {
        const x = t.x0 + (i + 0.5) * dx;
        if (!pointInPolygon(x, z, poly)) continue;
        // Beyond the playable land the survey holds the water's own surface, not its bed.
        const ground = scenicHeightAt && !world.inBounds(x, z) ? Math.min(scenicHeightAt(x, z), level - 1.3) : world.heightAt(x, z);
        grid[(t.y + j) * width + t.x + i] = Math.round(255 * THREE.MathUtils.clamp((level - ground) / 2, 0, 1));
      }
    }
  }
  const texture = new THREE.DataTexture(grid, width, height, THREE.RedFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, tiles, width, height, dx, dz };
}

export function buildWater(world, tex, managedPools) {
  const { features, waterLevels } = world.course;
  const list = world.course.water?.length ? world.course.water
    : [...features.water.map((poly, i) => ({ poly, level: waterLevels[i], kind: 'pond' })), ...(features.pool ?? []).map((poly) => ({ poly, level: null, kind: 'pool' }))];
  const scenicHeightAt = tex.scenic?.heightAt;
  const depthBounds = scenicHeightAt ? tex.scenic.bounds : world.bounds;
  const atlas = waterDepthAtlas(world, list, depthBounds, scenicHeightAt);
  const impacts = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -10, 0));
  const wind = new THREE.Vector3(1, 0, 1.5);
  let nextImpact = 0;
  const material = new THREE.ShaderMaterial({
    defines: tex.canopyShadows ? { CANOPY_SHADOWS: 1 } : {},
    uniforms: {
      ...tex.canopyShadows?.uniforms,
      uWind: { value: wind }, uImpacts: { value: impacts },
      uTime: { value: 0 }, uSunDir: { value: sunDirection() }, uZenith: { value: SKY.zenith.clone() }, uHorizon: { value: SKY.horizon.clone() },
      uFogColor: { value: SKY.fog.clone() }, uFogDensity: { value: SKY.fogDensity },
      tDepth: { value: atlas.texture }, tShade: { value: tex.shade }, ...WATER_BLOCK,
      uDeep: { value: new THREE.Color(0x3e5750) }, uShallow: { value: new THREE.Color(0x77755a) },
      uWorld: { value: new THREE.Vector4(world.bounds.minX, world.bounds.minZ, world.bounds.maxX - world.bounds.minX, world.bounds.maxZ - world.bounds.minZ) },
      uCloud: { value: 0 }, uRain: { value: 0 }, uNight: { value: 0 }, uTwilight:{ value:0 }, uLowSun:{ value:sunDirection() }, ...tex.weatherUniforms,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec2 vDepthUV;
      void main() {
        vDepthUV = uv;
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        // Distant ground is too coarse to dip into a river bed and would cut the water in pieces.
        // Seen from the air, water far off is drawn as much higher as that ground may stand.
        float above = smoothstep(20.0, 120.0, cameraPosition.y - vWorld.y);
        float raised = above * clamp((distance(cameraPosition.xz, vWorld.xz) - 250.0) * 0.008, 0.0, 5.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld.x, vWorld.y + raised, vWorld.z, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uFogDensity, uCloud, uRain, uNight;
      uniform vec3 uSunDir, uZenith, uHorizon, uFogColor, uDeep, uShallow;
      uniform sampler2D tDepth, tShade;
      uniform vec4 uWorld, uImpacts[4];
      uniform vec3 uWind;
      varying vec2 vDepthUV;
      varying vec3 vWorld;
      ${NOISE_GLSL}
      ${SKY_GLSL}
      ${CANOPY_SHADOW_GLSL}
      ${ATMOSPHERE_GLSL}
      ${WATER_REFLECTION_GLSL}
      float wave(float phase) {
        return sin(phase) * (1.0 - smoothstep(0.72, 2.7, fwidth(phase)));
      }
      vec2 rainRing(vec2 p) {
        vec2 cell = floor(p);
        vec2 centre = 0.25 + 0.50 * vec2(hash21(cell + 13.0), hash21(cell - 6.0));
        vec2 d = fract(p) - centre;
        float age = fract(uTime * 1.53 + hash21(cell));
        float radius = length(d);
        float edge = radius - age * 0.57;
        float pulse = sin(edge * 73.0) * exp(-140.0 * edge * edge) * (1.0 - age);
        return d * (pulse / max(radius, 0.025));
      }
      void main() {
        vec2 p = vWorld.xz;
        // An outline can extend onto the landscape beyond the playable terrain.
        vec2 uv = clamp((p - uWorld.xy) / uWorld.zw, vec2(0.0), vec2(1.0));
        float depth = 2.0 * texture2D(tDepth, vDepthUV).r;
        float shelf = smoothstep(0.08, 1.35, depth);
        float sh = min(smoothstep(0.41, 0.96, texture2D(tShade, uv).r), canopyLight(vWorld));
        float dist = distance(cameraPosition, vWorld);
        // Wind drives longer ripples, with cross-ripples fading away before they can alias.
        vec2 along = uWind.xy, across = vec2(-along.y, along.x);
        vec2 wp = vec2(dot(p, along), dot(p, across));
        float breeze = smoothstep(0.0, 6.0, uWind.z);
        float tick = uTime * mix(0.42, 1.30, breeze);
        float bend = vnoise(wp * 0.19 + vec2(-0.11, 0.045) * tick);
        float chop = vnoise(wp * 0.53 + vec2(0.04, -0.15) * tick);
        float a = wave(dot(wp, vec2(1.94, 0.34)) - 1.45 * tick + 7.4 * bend + 3.2 * chop);
        float b = wave(dot(wp, vec2(1.63, 2.73)) - 2.25 * tick + 6.2 * chop);
        float fine = wave(dot(wp, vec2(7.35, 4.21)) - 3.27 * tick - 6.3 * bend);
        vec2 slope = along * (0.024*a + 0.014*b + 0.012*fine) + across * (0.005*a + 0.021*b + 0.008*fine);
        slope *= mix(0.24, 1.38, breeze) * mix(0.50, 1.0, shelf) * (0.66 + 0.56 * bend);
        if (uRain > 0.015 && dist < 55.0) {
          float closeRain = uRain * (1.0 - smoothstep(12.0, 55.0, dist));
          slope += (rainRing(p * 2.32) + rainRing(p * 2.32 + vec2(9.5, 1.5))) * (0.024 * closeRain);
        }
        float foam = 0.0;
        for (int i = 0; i < 4; i++) {
          float age = uTime - uImpacts[i].z;
          if (age < 0.0 || age > 1.65) continue;
          vec2 offset = p - uImpacts[i].xy;
          float radius = length(offset);
          if (radius > 4.0) continue;
          float delta = radius - age * 2.0;
          float fade = uImpacts[i].w * (1.0 - smoothstep(0.10, 1.65, age));
          float rings = exp(-7.0 * delta * delta) * sin(17.0 * delta);
          slope += offset / max(radius, 0.025) * (0.17 * fade * rings);
          foam += fade * exp(-24.0 * delta * delta) * (0.35 + 0.65 * rings * rings);
        }
        vec3 N = normalize(vec3(slope.x, 1.0, slope.y));
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = 0.034 + 0.86 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec3 R = reflect(-V, N);
        R.y = abs(R.y);
        vec3 sky = lowSky(R,skyColor(R, uZenith, uHorizon),uCloud);
        float reflectedCloud = smoothstep(0.57, 0.77, vnoise(R.xz / (R.y + 0.24) * 2.1 + uTime * 0.004));
        sky = mix(sky, vec3(0.83, 0.88, 0.93), reflectedCloud * 0.20 * (1.0 - uCloud) * (1.0 - uNight) * smoothstep(0.0, 0.22, R.y));
        sky = waterBlock(vWorld, R, sky, dist);
        vec3 bed = mix(uShallow * (0.88 + 0.24 * bend), uDeep, shelf) * (1.0 - 0.84 * uNight);
        vec3 col = mix(bed * (0.62 + 0.38 * sh), sky * (0.62 + 0.38 * sh), fres);
        col += vec3(1.0, 0.95, 0.82) * pow(max(dot(R, uSunDir), 0.0), 170.0) * 0.8 * sh * (1.0 - 0.94 * uCloud) * (1.0 - uNight);
        col += vec3(1.,.56,.22) * 2.2 * uTwilight * (1. - uCloud) * sh
          * pow(max(dot(R,uLowSun),0.),440.);
        col = mix(col, vec3(0.75, 0.82, 0.79) * (1.0 - 0.85 * uNight), min(0.74, foam));
        col = mix(col, uFogColor, aerialHaze(dist, cameraPosition.y, vWorld.y, uFogDensity));
        float opacity = mix(0.22, 0.96, smoothstep(0.03, 0.67, depth));
        gl_FragColor = vec4(col, max(opacity, fres * smoothstep(0.03, 0.32, depth)));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  const group = new THREE.Group();
  group.name = 'water';
  // Pools: pale blue water over a visible floor; ponds and lakes: the water shader.
  const poolMat = new THREE.MeshLambertMaterial({ color: 0x9fdcf0, transparent: true, opacity: 0.55, depthWrite: false });
  const floorMat = new THREE.MeshLambertMaterial({ color: 0x6ec3e0 });
  const deckMat = new THREE.MeshLambertMaterial({ color: 0xd8d4ca });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x8fd0e6, side: THREE.DoubleSide });
  const bankMat = stoneMaterial(tex.pavementGrain);
  for (const { water, widths } of world.course.stoneBanks ?? []) {
    const ring = features.water[water];
    if (ring && widths.length === ring.length) {
      group.add(buildStoneBank(world, ring, widths, bankMat));
    }
  }
  // One mesh per material, with a piece for each body of water (city-batches.js).
  // These are disjoint horizontal surfaces. Bake the height into each before
  // concatenating, preserving its own depth-atlas coordinates and winding.
  const batches = new Map();
  const add = (geometry, mat, level) => {
    let parts = batches.get(mat);
    if (!parts) batches.set(mat, parts = []);
    parts.push(level ? geometry.translate(0, level, 0) : geometry);
  };
  for (const w of list) {
    if (!w.poly || w.poly.length < 3 || managedPools.has(w)) continue;
    if (w.kind === 'pool') {
      const level = w.level ?? Math.max(...w.poly.map((p) => world.heightAt(p[0], p[1]))) + 0.05;
      const surface = shapeGeometry(w.poly);
      add(surface.clone(), floorMat, level - 1.2);
      add(surface, poolMat, level);
      if (w.coping === false) continue;
      // Coping around the edge so the basin reads from the side.
      const ring = new THREE.Shape(w.poly.map((p) => new THREE.Vector2(p[0], -p[1])));
      const cx = w.poly.reduce((a, p) => a + p[0], 0) / w.poly.length;
      const cz = w.poly.reduce((a, p) => a + p[1], 0) / w.poly.length;
      const outer = w.poly.map((p) => { const dx = p[0] - cx; const dz = p[1] - cz; const l = Math.hypot(dx, dz) || 1; return [p[0] + (dx / l) * 1.2, p[1] + (dz / l) * 1.2]; });
      const deck = new THREE.Shape(outer.map((p) => new THREE.Vector2(p[0], -p[1])));
      deck.holes.push(ring);
      add(new THREE.ShapeGeometry(deck).rotateX(-Math.PI / 2), deckMat, level + 0.12);
      const walls = [];
      for (let i = 0; i < w.poly.length; i++) {
        const p = w.poly[i];
        const q = w.poly[(i + 1) % w.poly.length];
        walls.push(p[0], level + 0.1, p[1], q[0], level + 0.1, q[1], q[0], level - 1.2, q[1], p[0], level + 0.1, p[1], q[0], level - 1.2, q[1], p[0], level - 1.2, p[1]);
      }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(walls, 3));
      wg.computeVertexNormals();
      add(wg, wallMat, 0);
      continue;
    }
    if (w.level == null) continue;
    const geometry = shapeGeometry(w.poly);
    const { position, uv } = geometry.attributes;
    const tile = atlas.tiles.get(w);
    for (let i = 0; i < position.count; i++) {
      uv.setXY(i, (tile.x + (position.getX(i) - tile.x0) / atlas.dx) / atlas.width,
        (tile.y + (position.getZ(i) - tile.z0) / atlas.dz) / atlas.height);
    }
    add(geometry, material, w.level);
  }
  for (const [mat, parts] of batches) {
    const names = mat === material ? ['position', 'uv'] : ['position', 'normal'];
    const mesh = new THREE.Mesh(mergeGeometries(parts, names), mat);
    mesh.matrixAutoUpdate = false;
    const pieces = [];
    for (const { index, attributes } of parts) addBatch(pieces, (pieces.at(-1)?.end ?? 0) + (index ?? attributes.position).count);
    batchCityMesh(mesh, pieces);
    if (mat === material) { // the shader lifts it by up to 5 m far below the camera
      const { boundingBox, boundingSphere } = mesh.geometry;
      for (const box of [boundingBox, ...pieces.map((p) => p.box)]) box.max.y += 5;
      boundingBox.getBoundingSphere(boundingSphere);
    }
    if (mat.transparent) mesh.renderOrder = 2;
    group.add(mesh);
  }
  function setWind([x, z]) {
    const speed = Math.hypot(x, z);
    if (speed > 0.02) wind.set(x / speed, z / speed, speed);
    else wind.z = 0;
  }
  function splash(x, z, speed) {
    impacts[nextImpact].set(x, z, material.uniforms.uTime.value, THREE.MathUtils.clamp(speed / 16, 0.35, 1));
    nextImpact = (nextImpact + 1) % impacts.length;
  }
  function dispose() {
    atlas.texture.dispose();
    for (const m of [material, poolMat, floorMat, deckMat, wallMat, bankMat]) m.dispose();
  }
  return { group, material, setWind, splash, dispose };
}

// ---------- trees ----------

function lumpy(x, y, z) {
  return Math.sin(x * 3.1 + 1.3) * Math.sin(y * 2.7 + 0.4) * Math.sin(z * 3.4 + 2.1) * 0.5
    + Math.sin(x * 6.3 + y * 5.1) * Math.sin(z * 5.7 - y * 4.2) * 0.25;
}

/**
 * A leafy crown in a unit sphere made of overlapping lobes: `round` (maple, ash: a broad dome of
 * clumps) or `oval` (oak, elm: taller than wide, clumps stacked up the stem). Undersides are darker.
 */
function distantBroadleaf(shape) {
  const lobes = 4;
  const oval = shape === 'oval';
  const spreading = shape === 'spreading';
  const domed = shape === 'domed';
  const r = treeRandom(lobes * 131 + (oval ? 7 : spreading ? 19 : domed ? 31 : 0));
  const blobs = [{ c: new THREE.Vector3(0, -0.02, 0), s: 0.66 }];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 * 2.618 + r() * 0.7;
    const t = (i + 0.5) / lobes;
    let c;
    if (oval || domed) {
      const y = -0.6 + 1.25 * t;
      const rad = (domed ? 0.56 : 0.45) * Math.sqrt(Math.max(0, 1 - y * y)) + 0.08;
      c = new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad);
    } else {
      const y = -0.35 + 0.8 * t;
      const rad = (spreading ? 0.71 : 0.62) * Math.sqrt(Math.max(0, 1 - y * y * 0.8));
      c = new THREE.Vector3(Math.cos(a) * rad, y + 0.05, Math.sin(a) * rad);
    }
    blobs.push({ c, s: (oval ? 0.36 : 0.4) + r() * 0.14 });
  }
  const parts = blobs.map((blob, n) => {
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const pos = geo.attributes.position;
    const shade = new Float32Array(pos.count);
    const normal = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3();
    const nrm = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).normalize();
      nrm.copy(v);
      v.multiplyScalar(blob.s * (1 + 0.18 * lumpy(v.x + n, v.y, v.z - n))).add(blob.c);
      v.x = Math.max(-1, Math.min(1, v.x));
      v.z = Math.max(-1, Math.min(1, v.z));
      if (v.y < -0.62) v.y = -0.62 + (v.y + 0.62) * 0.4;
      if (v.y > 1) v.y = 1;
      pos.setXYZ(i, v.x, v.y, v.z);
      nrm.lerp(v.clone().normalize(), 0.6).normalize();
      normal.set([nrm.x, nrm.y, nrm.z], i * 3);
      const outer = THREE.MathUtils.smoothstep(Math.hypot(v.x, v.z), 0.2, 0.9);
      // Dark, shaded underside; bright sunlit top; inner leaves darker than the outside.
      shade[i] = (0.38 + 0.8 * THREE.MathUtils.smoothstep(v.y, -0.6, 0.8)) * (0.7 + 0.3 * outer);
    }
    geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geo.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
    return geo;
  });
  const crown = mergeGeometries(parts, ['position', 'normal', 'aShade']);
  return spreading || domed ? normalizeCrownEnvelope(crown) : crown;
}

function coniferGeometry(tiers, segments) {
  const parts = [];
  for (let t = 0; t < tiers; t++) {
    const f = t / tiers;
    const cone = new THREE.ConeGeometry(1 - f * 0.55, 2 * (1 / tiers) * 1.55, segments, 1, true);
    cone.translate(0, -1 + (2 / tiers) * (t + 0.78), 0);
    const shade = new Float32Array(cone.attributes.position.count);
    for (let i = 0; i < shade.length; i++) shade[i] = 0.6 + 0.4 * f + (cone.attributes.position.getY(i) > -1 + (2 / tiers) * (t + 0.5) ? 0.2 : -0.12);
    cone.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
    parts.push(cone);
  }
  return mergeGeometries(parts, ['position', 'normal', 'aShade']);
}

function trunkGeometry() {
  // Alternate ribs at the root collar. They taper into a gently bowed
  // shaft over the first metre. All trees still share one indexed mesh.
  const profile = [[1.76, 0], [1.12, .117], [.915, .43], [.665, 1]];
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const angle = geo.attributes.uv.getX(i) * Math.PI * 2;
    const rib = Math.cos(4 * angle) * .26 + Math.sin(3 * angle) * .09;
    const radius = 1 + rib * Math.max(.09, 1 - y * 4.1);
    const bow = y * (1 - y);
    pos.setX(i, pos.getX(i) * radius + .19 * y - .57 * bow);
    pos.setZ(i, pos.getZ(i) * radius - .14 * y + .29 * bow);
  }
  geo.setAttribute('aShade', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(1), 1));
  return geo;
}

/** Concatenate indexed geometries that share the named attributes. */
export function mergeGeometries(list, names) {
  const out = new THREE.BufferGeometry();
  let vertexCount = 0;
  let indexCount = 0;
  for (const g of list) { vertexCount += g.attributes.position.count; indexCount += g.index ? g.index.count : g.attributes.position.count; }
  for (const name of names) {
    const size = list[0].attributes[name].itemSize;
    const arr = new Float32Array(vertexCount * size);
    let o = 0;
    for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  const index = new Uint32Array(indexCount);
  let o = 0;
  let base = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    if (g.index) for (let i = 0; i < g.index.count; i++) index[o++] = g.index.array[i] + base;
    else for (let i = 0; i < n; i++) index[o++] = i + base;
    base += n;
  }
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

function treeMaterial(leafTexture, lodRange, bareBark, paleBark, canopyShadows, weather) {
  // aFoliage selects trunks (-2), branches (-1), distant crowns (0), leaves (1) or needles (2).
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    defines: { ...(canopyShadows && { CANOPY_SHADOWS: 1 }), ...(weather?.uStreetNight && { STREET_LIGHTING: 1 }) },
    uniforms: {
      ...canopyShadows?.uniforms,
      uTime: { value: 0 }, uSunDir: { value: sunDirection() }, uSunColor: { value: new THREE.Color(0.7, 0.66, 0.56) },
      uAmbient: { value: new THREE.Color(0.4, 0.44, 0.48) }, uFogColor: { value: SKY.fog.clone() }, uFogDensity: { value: SKY.fogDensity },
      uSnow:{value:0}, tLeaves: { value: leafTexture }, uLodRange: { value: new THREE.Vector2(...lodRange) },
      uBark: { value: bareBark }, uPaleBark: { value: paleBark },
      ...weather,
    },
    vertexShader: /* glsl */ `
      attribute float aShade, aFoliage, aPaleBark;
      uniform float uTime;
      uniform vec2 uLodRange;
      varying vec3 vCol, vN, vWorld;
      varying vec2 vLeafUv;
      varying float vFoliage, vLod, vPaleBark;
      void main() {
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        float lift = aFoliage < -1.5 ? 0.0 : smoothstep(-0.9, 1.0, position.y);
        float phase = wp.x * 0.19 + wp.z * 0.23;
        wp.x += (sin(uTime * 1.1 + phase) * 0.09 + sin(uTime * 2.7 + phase * 3.0) * 0.03) * lift;
        wp.z += cos(uTime * 0.9 + phase) * 0.07 * lift;
        mat3 axes = mat3(instanceMatrix);
        vN = normalize(mat3(modelMatrix) * axes * (normal / vec3(dot(axes[0], axes[0]), dot(axes[1], axes[1]), dot(axes[2], axes[2]))));
        vCol = instanceColor * aShade;
        vWorld = wp.xyz;
        vLeafUv = uv;
        vFoliage = aFoliage;
        vPaleBark = aPaleBark;
        vLod = smoothstep(uLodRange.x, uLodRange.y, distance(cameraPosition.xz, (modelMatrix * instanceMatrix[3]).xz));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir, uSunColor, uAmbient, uFogColor;
      uniform vec3 uBark, uPaleBark;
      uniform float uFogDensity;
      uniform float uSnow;
      uniform sampler2D tLeaves;
      varying vec3 vCol, vN, vWorld;
      varying vec2 vLeafUv;
      varying float vFoliage, vLod, vPaleBark;
      ${NOISE_GLSL}
      ${CANOPY_SHADOW_GLSL}
      ${ATMOSPHERE_GLSL}
      #ifdef STREET_LIGHTING
      ${HEADLIGHT_GLSL}
      ${STREET_LIGHT_GLSL}
      #endif
      float pixelNoise(vec2 pixel) {
        vec3 p = fract(pixel.xyx * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      void main() {
        float dist = distance(cameraPosition, vWorld);
        // The chase camera may pass through a crown. Keep solid roadside
        // trunks visible when walking past them at normal sidewalk distance.
        bool trunk = vFoliage < -1.5;
        if (dist < (trunk ? 1.75 : 4.15) &&
            pixelNoise(gl_FragCoord.xy) > (trunk ? (dist-.71)/1.04 : (dist-2.4)/1.75)) discard;
        bool distantCrown = abs(vFoliage) < 0.5;
        if (vFoliage > -1.5) {
          if ((distantCrown && vLod <= 0.0) || (!distantCrown && vLod >= 1.0)) discard;
          if (vLod > 0.0 && vLod < 1.0) {
            float dither = pixelNoise(gl_FragCoord.xy);
            if (distantCrown ? dither >= vLod : dither < vLod) discard;
          }
        }

        vec3 pigment = vCol;
        if (vFoliage > 0.5) {
          // A small negative bias preserves individual sprays at the
          // second row of trees. Distant foliage still uses filtered mips.
          vec4 leaf = texture2D(tLeaves, vLeafUv, -.52);
          vec2 sampleLeaf = vFoliage > 1.5 ? leaf.ba : leaf.rg;
          vec2 branch = vWorld.xz + vWorld.y * vec2(.64, -.71);
          float cluster = vnoise(branch * 2.25);
          float hole = smoothstep(.49,.89,cluster) * smoothstep(.26,.51, length(vLeafUv-.5));
          if (sampleLeaf.x < mix(.46,.31,smoothstep(10.,100.,dist)) + .23 * hole) discard;
          // The brightness channel includes fine twigs and the blade's
          // midrib. A little transmission lights the backlit leaf tips.
          float sunward = max(0., dot(normalize(vWorld - cameraPosition), uSunDir));
          float scatter = sunward * sunward * smoothstep(.53, .96, sampleLeaf.y);
          // Light through the canopy is patchy, with little direct
          // illumination on the underside. Keep modulation in world space.
          float lit = smoothstep(.21,.82,cluster*.61 + sampleLeaf.y*.39);
          float edge = smoothstep(.48,.93,sampleLeaf.y);
          pigment *= (.42+.86*edge) * (.58+.83*lit) * (1.+1.16*scatter);
          pigment *= mix(vec3(.74,.84,1.19),vec3(1.26,1.05,.77),lit);
        } else if (vFoliage < -0.5) {
          float grain = vnoise(vWorld.xz * 21.0 + vWorld.y * 0.6);
          float patches = vnoise((vWorld.xz + vWorld.y * vec2(0.34, -0.47)) * 4.4);
          float grooves = vnoise(vec2(vLeafUv.x * 28.0, vWorld.y * 1.7));
          grooves = mix(0.5, grooves, 1.0 - smoothstep(12.0, 82.0, dist));
          pigment = mix(uBark, uPaleBark, vPaleBark * smoothstep(0.18, 0.65, patches));
          pigment *= mix(0.59, 1.22, grain * 0.50 + patches * 0.22 + grooves * 0.28);
          if (dist < 38. && vFoliage < -1.5) {
            vec2 surface = vec2(vLeafUv.x * 74., vWorld.y * 4.8);
            float furrow = vnoise(surface + vec2(grooves * 2.6, patches));
            float split = vnoise(surface * vec2(2.35,1.9) + furrow);
            float fissure = smoothstep(.56,.86,furrow * .65 + split * .35);
            vec3 relief = vec3(1.16 - .74 * fissure + .57 * (split - .5));
            float root = 1. - smoothstep(.035, .245, vLeafUv.y);
            float moss = smoothstep(.37, .82, patches + .13 * split) * root;
            relief *= mix(vec3(1.), vec3(.67, .97, .48), moss);
            relief *= 1. - .39 * root;
            pigment *= mix(relief, vec3(1.), smoothstep(13.,38.,dist));
          }
        } else {
          float leaf = vnoise(vWorld.xz * 1.7 + vWorld.y * 0.6);
          vec2 branch = vWorld.xz * vec2(3.67, 4.55) + vWorld.y * vec2(2.73, -3.21);
          float clusters = vnoise(branch + leaf);
          float breakup = smoothstep(.18,.88,.57*leaf+.43*clusters);
          pigment *= mix(vec3(.47,.57,.71),vec3(1.30,1.28,1.02),breakup);
          // Break the smooth low-poly outline on the skyline.
          float rim = abs(dot(normalize(cameraPosition-vWorld),normalize(vN)));
          if (rim < .37 && breakup < .51-rim) discard;
        }
        vec3 normal = normalize(vN);
        if(uSnow > 0. && vFoliage >= -.5) {
          float frost=smoothstep(-.63,.95,normal.y+.74*vnoise(vWorld.xz*.86));
          pigment=mix(pigment,vec3(.62,.69,.76),uSnow*(.32+.61*frost));
        }
        float wrap = clamp(dot(normal, uSunDir) * 0.5 + 0.5, 0.0, 1.0);
        float light = mix(0.64, 1.0, canopyLight(vWorld));
        float facing = smoothstep(-.82,.76,normal.y);
        float gap = vFoliage < -.5 ? 1. : .63 + .55*facing;
        vec3 col = pigment * (uAmbient*gap + uSunColor*(.066+1.52*wrap*wrap)*light);
        #ifdef STREET_LIGHTING
        if (dist < 175.0 && (uHeadlightCount > 0 || uStreetNight > 0.001)) {
          bool leafCard = vFoliage > 0.5;
          vec3 exposed = gl_FrontFacing ? normal : -normal;
          if (leafCard) exposed = normalize(vec3(exposed.x, abs(exposed.y) + 0.30, exposed.z));
          vec3 lamps = streetLightAt(vWorld, exposed) + headlightAt(vWorld, exposed);
          col += pigment * lamps * (leafCard ? 0.78 : 0.64) * (1.0 - smoothstep(120.0, 175.0, dist));
        }
        #endif
        col = mix(col, uFogColor, aerialHaze(dist, cameraPosition.y, vWorld.y, uFogDensity));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * Trees from world.trees, instanced. Records are made per 256 m tile the first time the camera
 * comes near it, and only nearby tiles are walked when the instances are refilled.
 */
export function buildTrees(world, quality, canopyShadows, weather = null, samplePhoto = null) {
  // Species trees (veg-trees.js). The crowns below remain as the fallback.
  try { return buildSpeciesTrees(world, quality, canopyShadows, weather, samplePhoto); } catch (error) { console.warn('Species trees unavailable:', error); }
  const t = world.trees;
  const count = t.length / 5;
  const sourceId = (i) => world.treeSourceIds?.[i] ?? i;
  const leaves = makeLeafTexture();
  const lowDetail = quality.terrainDetail < 1;
  // Alpha-tested leaf cards are more expensive than solid far crowns on a
  // screen-filling canopy, even when the triangle totals are similar.
  const nearDistance = lowDetail ? 68 : 128;
  const lodRange = [nearDistance - (lowDetail ? 16 : 20), nearDistance];
  const bark = new THREE.Color(0x605548);
  const sycamoreBark = new THREE.Color(0xc9c1ab);
  const foliageMaterial = treeMaterial(leaves, lodRange, bark, sycamoreBark, canopyShadows, weather);
  const solidMaterial = treeMaterial(leaves, lodRange, bark, sycamoreBark, canopyShadows, weather);
  solidMaterial.side = THREE.FrontSide;
  solidMaterial.uniforms = foliageMaterial.uniforms;
  const crownTypes = ['round', 'oval', 'conifer', 'spreading', 'domed'];
  const nearCrowns = crownTypes.map((shape, i) => {
    const crown = mergeGeometries(nearCrownParts(shape, lowDetail), ['position', 'normal', 'uv', 'aShade', 'aFoliage']);
    return i >= 3 ? normalizeCrownEnvelope(crown) : crown;
  });
  const farCrowns = crownTypes.map(shape => shape === 'conifer' ? coniferGeometry(2, 6) : distantBroadleaf(shape));
  const trunkGeo = trunkGeometry();
  trunkGeo.computeBoundingSphere();
  const crownBounds = nearCrowns.map((geo, i) => {
    geo.computeBoundingSphere();
    farCrowns[i].computeBoundingSphere();
    return geo.boundingSphere.clone().union(farCrowns[i].boundingSphere);
  });
  const trunkBounds = new THREE.Sphere();
  const crownLookup = residentialCrownLookup(world.course);
  const fitted = new Map();
  const kindOf = (i, kind) => {
    const crown = fitted.get(i);
    if (crown) return crown.major * 2 >= (crown.height - crown.base) * 0.86 ? 3 : 4;
    return kind > 0.5 ? 2 : (Math.imul(sourceId(i) + 1, 2654435761) >>> 0) % 100 < 38 ? 1 : 0;
  };
  const coordinateKey = (x, z) => `${x.toFixed(2)},${z.toFixed(2)}`;
  const sycamores = new Set((world.course?.features?.sycamore ?? []).map(([x, z]) => coordinateKey(x, z)));
  const TILE = 256;
  const b = world.bounds;
  const buckets = new Map();
  const per = crownTypes.map(() => 0);
  for (let i = 0; i < count; i++) {
    const key = `${Math.floor((t[i * 5] - b.minX) / TILE)},${Math.floor((t[i * 5 + 1] - b.minZ) / TILE)}`;
    if (!buckets.has(key)) {
      const [c, r] = key.split(',').map(Number);
      buckets.set(key, { x0: b.minX + c * TILE, z0: b.minZ + r * TILE, idx: [], recs: null });
    }
    buckets.get(key).idx.push(i);
    const fit = crownLookup?.(t[i * 5], t[i * 5 + 1], t[i * 5 + 2], t[i * 5 + 3], t[i * 5 + 4]);
    if (fit) fitted.set(i, fit);
    per[kindOf(i, t[i * 5 + 4])]++;
  }
  const records = (bucket) => {
    if (bucket.recs) return bucket.recs;
    const col = new THREE.Color();
    bucket.bounds = new THREE.Sphere();
    bucket.recs = bucket.idx.map((i) => {
      const [x, z, h, cr, kind] = t.subarray(i * 5, i * 5 + 5);
      const r = treeRandom(sourceId(i) * 7 + 3);
      const y = world.heightAt(x, z);
      const type = kindOf(i, kind);
      const conifer = type === 2;
      const oval = type === 1;
      const fit = fitted.get(i);
      const crownH = fit ? h - fit.base : conifer ? h * 0.9 : THREE.MathUtils.clamp(h * (oval ? 0.8 : 0.72), 2.2, h - 0.9);
      const radius = conifer ? Math.min(cr, h * 0.26) : cr * (oval ? 1.0 : 1.1);
      const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.283);
      const crownRotation = fit ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), fit.angle) : rotation;
      const variationX = 0.9 + r() * 0.2;
      const variationZ = 0.9 + r() * 0.2;
      const crown = new THREE.Matrix4().compose(
        new THREE.Vector3(x, y + h - crownH / 2, z), crownRotation,
        new THREE.Vector3(fit?.major ?? radius * variationX, crownH / 2, fit?.minor ?? radius * variationZ));
      const trunkR = 0.07 + h * 0.016;
      const trunk = new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.3, z), rotation, new THREE.Vector3(trunkR, h - crownH * 0.7 + 0.3, trunkR));
      if (fit?.colour) col.set(fit.colour);
      else col.copy(crownColour(samplePhoto, x, z, cr, conifer, r));
      const bounds = crownBounds[type].clone().applyMatrix4(crown);
      bounds.union(trunkBounds.copy(trunkGeo.boundingSphere).applyMatrix4(trunk));
      bounds.radius += 0.2; // The vertex shader sways the tops of the branches.
      bucket.bounds.union(bounds);
      return { x, z, type, crown, trunk, bounds, color: col.clone(), paleBark: Number(sycamores.has(coordinateKey(x, z))) };
    });
    return bucket.recs;
  };
  const group = new THREE.Group();
  group.name = 'trees';
  const make = (geo, n, surface) => {
    const capacity = Math.max(1, n);
    if (surface !== undefined) geo.setAttribute('aFoliage', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(surface), 1));
    geo.setAttribute('aPaleBark', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.InstancedMesh(geo, surface === undefined ? foliageMaterial : solidMaterial, capacity);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.count = 0;
    group.add(m);
    return m;
  };
  const meshes = {
    near: nearCrowns.map((geo, i) => make(geo, per[i])),
    far: farCrowns.map((geo, i) => make(geo, per[i], 0)),
    trunk: make(trunkGeo, count, -2),
  };
  meshes.trunk.castShadow = true;
  for (const mesh of meshes.near) {
    mesh.castShadow = true;
    mesh.userData.leafShadow = true;
  }
  const last = new THREE.Vector3(Infinity, Infinity, Infinity);
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const lastRotation = new THREE.Quaternion();
  const previousRotation = new THREE.Quaternion();
  const lastProjection = new THREE.Matrix4();
  const projectionView = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  const padded = new THREE.Sphere();
  const refillDistance = 12;
  const turnAngle = THREE.MathUtils.degToRad(5);
  const turnCos = Math.cos(turnAngle / 2);
  const turnMargin = 2 * Math.sin(turnAngle / 2);
  const movingCos = Math.cos(THREE.MathUtils.degToRad(0.5) / 2);
  let culled = false;
  let turningFrames = 0;
  let steadyFrames = 0;
  let sweeping = false;
  const range = quality.treeDistance + 250;
  const rangeSq = range ** 2;
  const nearEndSq = (lodRange[1] + refillDistance) ** 2;
  const farStartSq = (lodRange[0] - refillDistance) ** 2;
  let active = 0;
  let tilesBuilt = 0;

  function inView(bounds) {
    // Keep every view reachable before the next refill, including the outer branches of a crown.
    padded.copy(bounds);
    padded.radius += refillDistance + turnMargin * padded.center.distanceTo(position);
    return frustum.intersectsSphere(padded);
  }

  function addCrown(mesh, index, tree) {
    mesh.setMatrixAt(index, tree.crown);
    mesh.setColorAt(index, tree.color);
    mesh.geometry.attributes.aPaleBark.setX(index, tree.paleBark);
  }

  function refill(x, z, camera = null) {
    culled = !!camera;
    if (camera) frustum.setFromProjectionMatrix(projectionView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const n = { near: crownTypes.map(() => 0), far: crownTypes.map(() => 0), trunk: 0 };
    active = 0;
    for (const bucket of buckets.values()) {
      const d = Math.hypot(Math.max(bucket.x0 - x, 0, x - bucket.x0 - TILE), Math.max(bucket.z0 - z, 0, z - bucket.z0 - TILE));
      if (d > range) { if (bucket.recs && d > range + 600) { bucket.recs = null; tilesBuilt--; } continue; }
      if (!bucket.recs) tilesBuilt++;
      active++;
      const rows = records(bucket);
      if (camera && !inView(bucket.bounds)) continue;
      for (const tr of rows) {
        const distanceSq = (tr.x - x) ** 2 + (tr.z - z) ** 2;
        if (distanceSq > rangeSq || (camera && !inView(tr.bounds))) continue;
        // Include both silhouettes through the fade. The margin covers motion until the next refill.
        if (distanceSq <= nearEndSq) addCrown(meshes.near[tr.type], n.near[tr.type]++, tr);
        if (distanceSq >= farStartSq) addCrown(meshes.far[tr.type], n.far[tr.type]++, tr);
        if (distanceSq < 330 ** 2) {
          const i = n.trunk++;
          meshes.trunk.setMatrixAt(i, tr.trunk);
          meshes.trunk.geometry.attributes.aPaleBark.setX(i, tr.paleBark);
        }
      }
    }
    for (const set of ['near', 'far']) for (let k = 0; k < crownTypes.length; k++) {
      const mesh = meshes[set][k];
      mesh.count = n[set][k];
      uploadUsed(mesh.instanceMatrix, mesh.count);
      uploadUsed(mesh.instanceColor, mesh.count);
      uploadUsed(mesh.geometry.attributes.aPaleBark, mesh.count);
    }
    meshes.trunk.count = n.trunk;
    uploadUsed(meshes.trunk.instanceMatrix, n.trunk);
    uploadUsed(meshes.trunk.geometry.attributes.aPaleBark, n.trunk);
  }

  function uploadUsed(attribute, instances) {
    if (!instances) return;
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, instances * attribute.itemSize);
    attribute.needsUpdate = true;
  }

  function update(camera, time) {
    foliageMaterial.uniforms.uTime.value = time;
    let useFrustum = false;
    if (camera.isCamera) {
      camera.updateWorldMatrix(true, false);
      position.setFromMatrixPosition(camera.matrixWorld);
      rotation.setFromRotationMatrix(camera.matrixWorld);
      // During a continuous pan keep one surround batch resident. Rewriting GPU buffers on every
      // small turn costs more than drawing those trees until the camera settles.
      if (Math.abs(rotation.dot(previousRotation)) < movingCos) {
        steadyFrames = 0;
        if (++turningFrames >= 3) sweeping = true;
      } else {
        turningFrames = 0;
        if (++steadyFrames >= 6) sweeping = false;
      }
      previousRotation.copy(rotation);
      useFrustum = !sweeping;
      if (culled === useFrustum && last.distanceToSquared(position) < refillDistance ** 2
        && (!useFrustum || (Math.abs(rotation.dot(lastRotation)) >= turnCos && lastProjection.equals(camera.projectionMatrix)))) return;
      lastRotation.copy(rotation);
      lastProjection.copy(camera.projectionMatrix);
    } else {
      position.copy(camera.position);
      if (!culled && last.distanceToSquared(position) < refillDistance ** 2) return;
    }
    last.copy(position);
    refill(position.x, position.z, useFrustum ? camera : null);
  }
  const trees = { get length() { return count; } };
  return {
    group, update, refill, material: foliageMaterial, trees, setCloud: weatherSurfaceLight(foliageMaterial.uniforms),
    dispose() { leaves.dispose(); foliageMaterial.dispose(); solidMaterial.dispose(); },
    stats: () => ({ treeTiles: active, treeTilesBuilt: tilesBuilt }),
  };
}

// ---------- buildings ----------

const WALLS = [0xe9e3d5, 0xdcd6c9, 0xcbbca4, 0x9b6450, 0xe1e5e8, 0xd2c7b0, 0xb9c0c4, 0xc8a98a];

function buildBuildings(world, aerialImage) {
  const { bounds, buildings } = world.course;
  const canvas = document.createElement('canvas');
  canvas.width = 550; canvas.height = 560;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(aerialImage, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const roofColor = (x, z) => {
    const i = Math.min(canvas.width - 1, Math.max(0, Math.floor(((x - bounds.minX) / (bounds.maxX - bounds.minX)) * canvas.width)));
    const j = Math.min(canvas.height - 1, Math.max(0, Math.floor(((z - bounds.minZ) / (bounds.maxZ - bounds.minZ)) * canvas.height)));
    const k = (j * canvas.width + i) * 4;
    return new THREE.Color().setRGB(pixels[k] / 255, pixels[k + 1] / 255, pixels[k + 2] / 255, THREE.SRGBColorSpace);
  };
  const pos = [];
  const colr = [];
  const tri = (a, b, c, color) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) colr.push(color.r, color.g, color.b); };
  const quad = (a, b, c, d, color) => { tri(a, b, c, color); tri(a, c, d, color); };
  buildings.forEach((b, n) => {
    const poly = b.poly;
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
    const cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    const grounds = poly.map((p) => world.heightAt(p[0], p[1]));
    const base = Math.min(...grounds) - 0.4;
    const eave = Math.max(...grounds) + b.height;
    const ridge = eave + Math.max(0, b.ridge - b.height);
    // The clubhouse is brick-toned under a dark green metal roof; everything else takes its roof
    // colour from the aerial photo.
    const clubhouse = Math.hypot(cx - 128, cz - 189) < 12;
    const roof = clubhouse ? new THREE.Color(0x2f6a58) : roofColor(cx, cz).multiplyScalar(0.92);
    const wall = clubhouse ? new THREE.Color(0x8f5d49) : new THREE.Color(WALLS[(n * 7 + Math.floor(Math.abs(cx))) % WALLS.length]);
    let area = 0;
    for (let i = 0; i < poly.length; i++) { const p = poly[i]; const q = poly[(i + 1) % poly.length]; area += p[0] * q[1] - q[0] * p[1]; }
    const ring = area > 0 ? poly.slice().reverse() : poly; // counter-clockwise seen from above
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i];
      const q = ring[(i + 1) % ring.length];
      const shade = wall.clone().multiplyScalar(0.86 + 0.14 * Math.abs(Math.sin(Math.atan2(q[1] - p[1], q[0] - p[0]))));
      quad([p[0], base, p[1]], [q[0], base, q[1]], [q[0], eave, q[1]], [p[0], eave, p[1]], shade);
    }
    if (ring.length === 4 && b.roof === 'gable') {
      const len = (i) => Math.hypot(ring[(i + 1) % 4][0] - ring[i][0], ring[(i + 1) % 4][1] - ring[i][1]);
      const s = len(0) < len(1) ? 0 : 1; // edge s and s+2 are the short (gable) ends
      const c = [0, 1, 2, 3].map((i) => ring[(i + s) % 4]);
      const m1 = [(c[0][0] + c[1][0]) / 2, ridge, (c[0][1] + c[1][1]) / 2];
      const m2 = [(c[2][0] + c[3][0]) / 2, ridge, (c[2][1] + c[3][1]) / 2];
      const e = c.map((p) => [p[0], eave, p[1]]);
      quad(e[1], e[2], m2, m1, roof);
      quad(e[3], e[0], m1, m2, roof.clone().multiplyScalar(0.88));
      tri(e[0], e[1], m1, wall);
      tri(e[2], e[3], m2, wall);
    } else {
      // Any other outline: a slab at the eaves with a hip roof rising with distance from the walls.
      const contour = ring.map((p) => new THREE.Vector2(p[0], p[1]));
      for (const f of THREE.ShapeUtils.triangulateShape(contour, [])) {
        const [a, bb, cc] = f.map((i) => [ring[i][0], eave, ring[i][1]]);
        tri(a, cc, bb, roof);
      }
      const rise = Math.max(0.6, ridge - eave);
      const inside = (x, z) => {
        let hit = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, zi] = ring[i];
          const [xj, zj] = ring[j];
          if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
        }
        return hit;
      };
      const wallDist = (x, z) => {
        let best = 1e9;
        for (let i = 0; i < ring.length; i++) {
          const [ax, az] = ring[i];
          const [bx, bz] = ring[(i + 1) % ring.length];
          const dx = bx - ax;
          const dz = bz - az;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
          best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
        }
        return best;
      };
      const xs = ring.map((p) => p[0]);
      const zs = ring.map((p) => p[1]);
      const step = Math.max(0.75, Math.min(1.5, (Math.max(...xs) - Math.min(...xs)) / 24));
      const up = (x, z) => (inside(x, z) ? eave + Math.min(rise, wallDist(x, z) * 0.42) : eave);
      for (let x = Math.min(...xs); x < Math.max(...xs); x += step) {
        for (let z = Math.min(...zs); z < Math.max(...zs); z += step) {
          if (!inside(x + step / 2, z + step / 2)) continue;
          const a = [x, up(x, z), z];
          const bq = [x + step, up(x + step, z), z];
          const c = [x + step, up(x + step, z + step), z + step];
          const d = [x, up(x, z + step), z + step];
          quad(a, d, c, bq, roof);
        }
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = 'buildings';
  return mesh;
}

/**
 * Everything in the scene that is not the ground, roads or players.
 * @returns {{group: THREE.Group, update: (dt: number, camera: THREE.Camera, time: number) => void, setPins: (loop: number) => void}}
 */
export function buildScenery(world, tex, quality, { trees: withTrees = true, buildings = true } = {}) {
  const group = new THREE.Group();
  const sky = buildSky(tex.weatherUniforms, tex.weather?.drift);
  const park = buildAquaticPark(world);
  const water = buildWater(world, tex, park.managed);
  const trees = withTrees ? buildTrees(world, quality, tex.canopyShadows, tex.weatherUniforms, tex.samplePhoto) : null;
  const furniture = buildCourseFurniture(world, tex.weatherUniforms);
  const jet = world.course.outerEastAtlas ? buildFlyover(false, tex.weatherUniforms) : null;
  const boats = jet ? buildLakeBoats(world) : null;
  const wildlife = jet ? buildWildlife(world) : null;
  if (jet) group.add(jet, boats.group, wildlife.group);
  group.add(sky.mesh, water.group, furniture.group, buildParkSurfaces(world), park.group);
  if (trees) group.add(trees.group);
  if (buildings) group.add(buildBuildings(world, tex.aerial.image));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.1);
  const noon = sunDirection();
  sun.position.copy(noon).multiplyScalar(100);
  const fill = new THREE.HemisphereLight(0xd6e6ff, 0x6a7350, 1.5);
  const clearSky = fill.color.clone(), cloudySky = new THREE.Color(0xc6d0d9);
  const clearGround = fill.groundColor.clone(), cloudyGround = new THREE.Color(0x7b8080);
  const nightSky = new THREE.Color(0x829dc0), nightGround = new THREE.Color(0x545572);
  group.add(sun, fill);
  function update(dt, camera, time) {
    sky.material.uniforms.uTime.value = time;
    water.material.uniforms.uTime.value = time;
    park.update(time);
    if (jet) flyoverPose(jet,time);
    boats?.update(time);
    wildlife?.update(time, camera.position);
    sky.mesh.scale.setScalar(camera.far * 0.9);
    trees?.update(camera, time);
    furniture.update(time, camera.position);
  }
  function setWind(wind) { furniture.setWind(wind); water.setWind(wind); }
  const daylight = sun.color.clone(), amber = new THREE.Color(0xffb266);
  function setCloud(cloud, night = 0, twilight = 0) {
    sun.color.copy(daylight).lerp(amber, twilight * (1 - cloud));
    directSun(sun.position,noon,sky.material.uniforms.uLowSun.value,twilight).multiplyScalar(100);
    sun.intensity = (2.1 - 1.69 * cloud) * (1 - 0.985 * night);
    fill.intensity = (1.5 + 0.33 * cloud) * (1 - 0.80 * night);
    fill.color.copy(clearSky).lerp(cloudySky, cloud).lerp(nightSky, night);
    fill.groundColor.copy(clearGround).lerp(cloudyGround, cloud).lerp(nightGround, night);
    trees?.setCloud(cloud, night, twilight);
  }
  return { group, update, setPins: furniture.setPins, setWind, setCloud, splash: water.splash,
    disposeFurniture() { furniture.dispose(); jet?.material.dispose(); boats?.dispose(); wildlife?.dispose(); }, trees: trees?.trees ?? [], flags: furniture.flags, sky, water };
}
