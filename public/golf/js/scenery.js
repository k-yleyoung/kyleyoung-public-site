// Sky, water, trees, buildings, flags and tee markers.
import * as THREE from 'three';
import { buildAquaticPark } from './aquatic-park.js';
import { CANOPY_SHADOW_GLSL } from './canopy-shadows.js';
import { COUNTRY_CLUB } from './golf-courses.js';
import { buildParkSurfaces } from './park-surfaces.js';
import { ATMOSPHERE_GLSL, NOISE_GLSL, SKY, sunDirection } from './terrain.js';
import { buildStoneBank, stoneMaterial } from './pond-banks.js';
import { pointInPolygon } from './world.js';
import { CUP_RADIUS } from './physics.js';
import { residentialCrownLookup } from './residential-photo-trees.js';
import { crownColour, makeLeafTexture, nearCrownParts, normalizeCrownEnvelope, treeRandom } from './tree-foliage.js';

const SKY_GLSL = /* glsl */ `
vec3 skyColor(vec3 dir, vec3 zenith, vec3 horizon) {
  float h = clamp(dir.y, 0.0, 1.0);
  return mix(horizon, zenith, pow(h, 0.35));
}`;

function buildSky(weather) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: SKY.zenith.clone() }, uHorizon: { value: SKY.horizon.clone() }, uFog: { value: SKY.fog.clone() },
      uSunDir: { value: sunDirection() }, uTime: { value: 0 },
      uCloudCover: weather?.cover ?? { value: 0.065 }, uDrift: weather?.drift ?? { value: new THREE.Vector2() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith, uHorizon, uFog, uSunDir;
      uniform float uTime, uCloudCover;
      uniform vec2 uDrift;
      varying vec3 vDir;
      ${NOISE_GLSL}
      ${SKY_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = skyColor(d, uZenith, uHorizon);
        float s = max(dot(d, uSunDir), 0.0);
        float cloudBank = smoothstep(0.29, 0.96, uCloudCover);
        float directSun = 1.0 - 0.98 * cloudBank;
        col += vec3(1.0, 0.93, 0.82) * (pow(s, 1050.0) * 6.0 + pow(s, 29.0) * 0.14 + pow(s, 6.0) * 0.049) * directSun;
        if (d.y > 0.0) {
          vec2 plane = d.xz / (d.y + 0.135);
          vec2 wind = vec2(0.0014, 0.00055) * uTime + uDrift;
          vec2 streak = vec2(0.57 * plane.x + 0.18 * plane.y, 1.18 * plane.y - 0.56 * plane.x);
          vec2 high = streak * 0.77 + wind * 0.76 + vec2(19.8, 36.4);
          float cirrus = fbm(high + vec2(0.55, 0.74) * vnoise(high * 0.83));
          float wisps = smoothstep(0.535, 0.74, cirrus) * smoothstep(0.034, 0.38, d.y);
          col = mix(col, vec3(0.88, 0.92, 0.95), wisps * 0.29 * directSun);
          if (uCloudCover > 0.25) {
            vec2 lower = plane * 1.17 + wind + vec2(3.6, 11.1);
            float bank = fbm(lower * vec2(0.74, 0.55) + vnoise(high * 0.73) * 0.54);
            float fray = fbm(high * 2.4 + vec2(3.7, 14.3));
            float density = 0.72 * bank + 0.28 * fray;
            float broadLayer = smoothstep(0.11, 0.65, density);
            float tornEdge = smoothstep(0.57 - 0.42 * cloudBank, 0.74 - 0.39 * cloudBank, density);
            float layer = mix(tornEdge * 0.67, 0.94 + broadLayer * 0.054, cloudBank);
            layer *= smoothstep(0.004, mix(0.23, 0.12, cloudBank), d.y);
            float detail = fbm(high * 7.4 + 4.2) - 0.44;
            vec3 cloud = mix(vec3(0.475, 0.513, 0.55), vec3(0.72, 0.755, 0.79),
              smoothstep(0.26, 0.75, density + 0.16 * detail + 0.02 * s));
            col = mix(col, cloud, layer);
          }
        }
        vec3 horizon = mix(uFog, vec3(0.62, 0.666, 0.715), cloudBank);
        col = mix(horizon, col, smoothstep(-0.02, 0.082, d.y));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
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
        const ground = scenicHeightAt && !world.inBounds(x, z) ? scenicHeightAt(x, z) : world.heightAt(x, z);
        grid[(t.y + j) * width + t.x + i] = Math.round(255 * THREE.MathUtils.clamp((level - ground) / 2, 0, 1));
      }
    }
  }
  const texture = new THREE.DataTexture(grid, width, height, THREE.RedFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, tiles, width, height, dx, dz };
}

function buildWater(world, tex, managedPools) {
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
      tDepth: { value: atlas.texture }, tShade: { value: tex.shade },
      uDeep: { value: new THREE.Color(0x3e5750) }, uShallow: { value: new THREE.Color(0x77755a) },
      uWorld: { value: new THREE.Vector4(world.bounds.minX, world.bounds.minZ, world.bounds.maxX - world.bounds.minX, world.bounds.maxZ - world.bounds.minZ) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec2 vDepthUV;
      void main() { vDepthUV = uv; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uFogDensity;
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
      float wave(float phase) {
        return sin(phase) * (1.0 - smoothstep(0.72, 2.7, fwidth(phase)));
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
        float cloudLight = diffuseWeather();
        vec3 sky = mix(skyColor(R, uZenith, uHorizon), vec3(0.58, 0.63, 0.68), cloudLight);
        float reflectedCloud = smoothstep(0.645, 0.82, vnoise(R.xz / (R.y + 0.24) * 2.1 + uTime * 0.004));
        sky = mix(sky, vec3(0.83, 0.88, 0.93), reflectedCloud * 0.20 * smoothstep(0.0, 0.22, R.y));
        vec3 bed = mix(uShallow * (0.88 + 0.24 * bend), uDeep, shelf);
        vec3 col = mix(bed * (0.62 + 0.38 * sh), sky * (0.62 + 0.38 * sh), fres);
        col += vec3(1.0, 0.95, 0.82) * pow(max(dot(R, uSunDir), 0.0), 170.0) * 0.8 * sh * (1.0 - cloudLight * 0.88);
        col = mix(col, vec3(0.75, 0.82, 0.79), min(0.74, foam));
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
  for (const w of list) {
    if (!w.poly || w.poly.length < 3 || managedPools.has(w)) continue;
    if (w.kind === 'pool') {
      const level = w.level ?? Math.max(...w.poly.map((p) => world.heightAt(p[0], p[1]))) + 0.05;
      const surface = new THREE.Mesh(shapeGeometry(w.poly), poolMat);
      surface.position.y = level;
      surface.renderOrder = 2;
      const bed = new THREE.Mesh(shapeGeometry(w.poly), floorMat);
      bed.position.y = level - 1.2;
      if (w.coping === false) {
        group.add(bed, surface);
        continue;
      }
      // Coping around the edge so the basin reads from the side.
      const ring = new THREE.Shape(w.poly.map((p) => new THREE.Vector2(p[0], -p[1])));
      const cx = w.poly.reduce((a, p) => a + p[0], 0) / w.poly.length;
      const cz = w.poly.reduce((a, p) => a + p[1], 0) / w.poly.length;
      const outer = w.poly.map((p) => { const dx = p[0] - cx; const dz = p[1] - cz; const l = Math.hypot(dx, dz) || 1; return [p[0] + (dx / l) * 1.2, p[1] + (dz / l) * 1.2]; });
      const deck = new THREE.Shape(outer.map((p) => new THREE.Vector2(p[0], -p[1])));
      deck.holes.push(ring);
      const deckMesh = new THREE.Mesh(new THREE.ShapeGeometry(deck).rotateX(-Math.PI / 2), deckMat);
      deckMesh.position.y = level + 0.12;
      const walls = [];
      for (let i = 0; i < w.poly.length; i++) {
        const p = w.poly[i];
        const q = w.poly[(i + 1) % w.poly.length];
        walls.push(p[0], level + 0.1, p[1], q[0], level + 0.1, q[1], q[0], level - 1.2, q[1], p[0], level + 0.1, p[1], q[0], level - 1.2, q[1], p[0], level - 1.2, p[1]);
      }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(walls, 3));
      wg.computeVertexNormals();
      const wall = new THREE.Mesh(wg, wallMat);
      group.add(bed, wall, surface, deckMesh);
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
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = w.level;
    mesh.renderOrder = 2;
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
  const profile = [[1.39, 0], [0.98, 0.18], [0.66, 1]];
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 7);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lean = pos.getY(i) ** 2;
    pos.setX(i, pos.getX(i) + lean * 0.40);
    pos.setZ(i, pos.getZ(i) - lean * 0.21);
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

function treeMaterial(leafTexture, lodRange, bareBark, paleBark, canopyShadows) {
  // aFoliage selects trunks (-2), branches (-1), distant crowns (0), leaves (1) or needles (2).
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    defines: canopyShadows ? { CANOPY_SHADOWS: 1 } : {},
    uniforms: {
      ...canopyShadows?.uniforms,
      uTime: { value: 0 }, uSunDir: { value: sunDirection() }, uSunColor: { value: new THREE.Color(0.7, 0.66, 0.56) },
      uAmbient: { value: new THREE.Color(0.4, 0.44, 0.48) }, uFogColor: { value: SKY.fog.clone() }, uFogDensity: { value: SKY.fogDensity },
      tLeaves: { value: leafTexture }, uLodRange: { value: new THREE.Vector2(...lodRange) },
      uBark: { value: bareBark }, uPaleBark: { value: paleBark },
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
      uniform sampler2D tLeaves;
      varying vec3 vCol, vN, vWorld;
      varying vec2 vLeafUv;
      varying float vFoliage, vLod, vPaleBark;
      ${NOISE_GLSL}
      ${CANOPY_SHADOW_GLSL}
      ${ATMOSPHERE_GLSL}
      float pixelNoise(vec2 pixel) {
        vec3 p = fract(pixel.xyx * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      void main() {
        float dist = distance(cameraPosition, vWorld);
        if (dist < 5.6 && pixelNoise(gl_FragCoord.xy) > (dist - 3.2) / 2.4) discard;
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
          vec4 leaf = texture2D(tLeaves, vLeafUv);
          vec2 sampleLeaf = vFoliage > 1.5 ? leaf.ba : leaf.rg;
          if (sampleLeaf.x < mix(0.41, 0.28, smoothstep(12.0, 100.0, dist))) discard;
          pigment *= mix(0.72, 1.21, sampleLeaf.y);
        } else if (vFoliage < -0.5) {
          float grain = vnoise(vWorld.xz * 21.0 + vWorld.y * 0.6);
          float patches = vnoise((vWorld.xz + vWorld.y * vec2(0.34, -0.47)) * 4.4);
          float grooves = vnoise(vec2(vLeafUv.x * 28.0, vWorld.y * 1.7));
          grooves = mix(0.5, grooves, 1.0 - smoothstep(12.0, 82.0, dist));
          pigment = mix(uBark, uPaleBark, vPaleBark * smoothstep(0.18, 0.65, patches));
          pigment *= mix(0.59, 1.22, grain * 0.50 + patches * 0.22 + grooves * 0.28);
        } else {
          float leaf = vnoise(vWorld.xz * 1.7 + vWorld.y * 0.6);
          pigment *= 0.82 + leaf * 0.24;
        }
        float wrap = clamp(dot(normalize(vN), uSunDir) * 0.5 + 0.5, 0.0, 1.0);
        float light = mix(0.43, 1.0, canopyLight(vWorld));
        vec3 col = pigment * mix(uAmbient + uSunColor * (0.12 + 1.21 * wrap * wrap) * light,
          vec3(0.77, 0.83, 0.88) * (0.88 + 0.12 * wrap), diffuseWeather());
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
export function buildTrees(world, quality, canopyShadows, samplePhoto = null) {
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
  const foliageMaterial = treeMaterial(leaves, lodRange, bark, sycamoreBark, canopyShadows);
  const solidMaterial = treeMaterial(leaves, lodRange, bark, sycamoreBark, canopyShadows);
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
    group, update, refill, material: foliageMaterial, trees,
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

// ---------- flags and tee markers ----------

function buildCourseFurniture(world) {
  const group = new THREE.Group();
  const courses = [{ id: COUNTRY_CLUB, holes: world.course.holes }, ...(world.course.golfCourses ?? [])];
  const pole = new THREE.CylinderGeometry(0.011, 0.012, 2.2, 8, 6).translate(0, 1.1, 0).toNonIndexed();
  const poleColors = [];
  const staff = [new THREE.Color(0x414039), new THREE.Color(0xebe9de)];
  for (let i = 0; i < pole.attributes.position.count; i += 3) {
    const y = [0, 1, 2].reduce((sum, j) => sum + pole.attributes.position.getY(i + j), 0) / 3;
    const band = staff[Math.max(0, Math.min(5, Math.floor(y / (2.2 / 6)))) % 2];
    for (let j = 0; j < 3; j++) poleColors.push(band.r, band.g, band.b);
  }
  pole.setAttribute('color', new THREE.Float32BufferAttribute(poleColors, 3));
  const poleMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const cloth = new THREE.PlaneGeometry(0.60, 0.40, 8, 4).translate(0.30, 1.98, 0);
  const cup = new THREE.CircleGeometry(CUP_RADIUS, 32).rotateX(-Math.PI / 2);
  const cupColors = [];
  for (let i = 0; i < cup.attributes.position.count; i++) {
    const edge = cup.attributes.position.getX(i) / CUP_RADIUS;
    const light = i === 0 ? 0.008 : 0.055 + 0.027 * edge;
    cupColors.push(light, light * 0.94, light * 0.80);
  }
  cup.setAttribute('color', new THREE.Float32BufferAttribute(cupColors, 3));
  const cupMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const flagMats = [false, true].map(whiteLoop => {
    const pixels = new Uint8Array(64 * 48 * 4);
    for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) {
      const red = (Math.floor(x / 16) + Math.floor(y / 16)) % 2 === 0 && (!whiteLoop || x < 32);
      pixels.set(red ? [190, 39, 50, 255] : [248, 244, 226, 255], (y * 64 + x) * 4);
    }
    const map = new THREE.DataTexture(pixels, 64, 48);
    map.colorSpace = THREE.SRGBColorSpace;
    map.generateMipmaps = true;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.needsUpdate = true;
    return new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
  });
  const flags = courses.flatMap((course) => course.holes.map((hole) => {
    const g = new THREE.Group();
    const flag = new THREE.Mesh(cloth.clone(), flagMats[0]);
    g.add(new THREE.Mesh(pole, poleMat), flag, new THREE.Mesh(cup, cupMat));
    g.children[2].position.y = 0.009;
    group.add(g);
    return { g, flag, hole, courseId: course.id };
  }));
  const markerGeo = new THREE.SphereGeometry(0.06, 12, 8);
  // The club's tee sets: Gold for the first loop, Black for the second.
  const markerMats = [0xd9a520, 0x1c1c1c, 0xeceddf].map((color) => new THREE.MeshLambertMaterial({ color }));
  const markers = [[], [], []];
  for (const course of courses) for (const hole of course.holes) {
    for (const tee of hole.tees) {
      const next = (tee.path ?? hole.path)[1];
      const dx = next[0] - tee.pos[0];
      const dz = next[1] - tee.pos[1];
      const l = Math.hypot(dx, dz) || 1;
      for (const side of [-1, 1]) {
        const x = tee.pos[0] + (-dz / l) * 1.9 * side;
        const z = tee.pos[1] + (dx / l) * 1.9 * side;
        const set = course.singleLoop ? 2 : tee.loop === 2 ? 1 : 0;
        markers[set].push([x, world.heightAt(x, z) + 0.055, z]);
      }
    }
  }
  // Tee markers: one instanced mesh per set.
  markers.forEach((list, k) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(markerGeo, markerMats[k], list.length);
    const m = new THREE.Matrix4();
    list.forEach((p, i) => im.setMatrixAt(i, m.makeTranslation(p[0], p[1], p[2])));
    im.computeBoundingSphere();
    group.add(im);
  });
  const up = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3();
  function setPins(loop, courseId = COUNTRY_CLUB) {
    for (const f of flags) {
      const index = f.courseId === courseId ? loop - 1 : 0;
      const p = f.hole.pins[index] ?? f.hole.pins[0];
      f.g.position.set(p[0], world.heightAt(p[0], p[1]), p[1]);
      f.flag.material = flagMats[index] ?? flagMats[0];
      f.g.children[2].quaternion.setFromUnitVectors(up, normal.fromArray(world.normalAt(...p)).normalize());
    }
  }
  let windSpeed = 1.5;
  function setWind([x, z]) {
    windSpeed = Math.hypot(x, z);
    if (windSpeed > 0.02) for (const f of flags) f.flag.rotation.y = Math.atan2(-z, x);
  }
  function update(time) {
    const fill = Math.min(1, windSpeed / 4.5);
    for (const f of flags) {
      const { position, uv } = f.flag.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        const u = uv.getX(i), v = uv.getY(i);
        const phase = 8 * u - time * (1.7 + fill * 4.5) + f.g.position.x * 0.23;
        position.setXYZ(i, 0.60 * u * (0.48 + 0.52 * fill),
          1.78 + 0.40 * v - u * u * (0.27 - 0.23 * fill) + 0.015 * u * Math.cos(phase),
          u * (0.018 + 0.057 * fill) * Math.sin(phase + v * 0.5));
      }
      position.needsUpdate = true;
    }
  }
  function dispose() {
    for (const material of flagMats) { material.map.dispose(); material.dispose(); }
    for (const material of [poleMat, cupMat, ...markerMats]) material.dispose();
    cloth.dispose();
  }
  setPins(1);
  return { group, setPins, setWind, update, flags, dispose };
}

/**
 * Everything in the scene that is not the ground, roads or players.
 * @returns {{group: THREE.Group, update: (dt: number, camera: THREE.Camera, time: number) => void, setPins: (loop: number) => void}}
 */
export function buildScenery(world, tex, quality, { trees: withTrees = true, buildings = true } = {}) {
  const group = new THREE.Group();
  const sky = buildSky(tex.weather);
  const park = buildAquaticPark(world);
  const water = buildWater(world, tex, park.managed);
  const trees = withTrees ? buildTrees(world, quality, tex.canopyShadows, tex.samplePhoto) : null;
  const furniture = buildCourseFurniture(world);
  group.add(sky.mesh, water.group, furniture.group, buildParkSurfaces(world), park.group);
  if (trees) group.add(trees.group);
  if (buildings) group.add(buildBuildings(world, tex.aerial.image));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.1);
  sun.position.copy(sunDirection()).multiplyScalar(100);
  const skyFill = new THREE.HemisphereLight(0xd6e6ff, 0x6a7350, 1.5);
  group.add(sun, skyFill);
  function update(dt, camera, time) {
    tex.weather?.update(camera.position.x, camera.position.z);
    const cloud = THREE.MathUtils.smoothstep(tex.weather?.cover.value ?? 0, .22, .98);
    sun.intensity = THREE.MathUtils.lerp(2.1, .52, cloud);
    skyFill.intensity = THREE.MathUtils.lerp(1.5, 2.05, cloud);
    sky.material.uniforms.uTime.value = time;
    water.material.uniforms.uTime.value = time;
    park.update(time);
    sky.mesh.scale.setScalar(camera.far * 0.9);
    trees?.update(camera, time);
    furniture.update(time);
  }
  function setWind(wind) { furniture.setWind(wind); water.setWind(wind); }
  return { group, update, setPins: furniture.setPins, setWind, splash: water.splash, disposeFurniture: furniture.dispose, trees: trees?.trees ?? [], flags: furniture.flags, sky, water };
}
