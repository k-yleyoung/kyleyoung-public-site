// Corn and soybean rows in the fields outside town, in one instanced draw: a stretch of row
// is two crossed cards whose stalks, leaves and pods are cut out in the fragment shader. The
// rows bend in the weather wind and grow, ripen and turn to stubble with the season
// (veg-uniforms.js). grass.js draws them with the other ground plants.
import * as THREE from 'three';
import { SURFACE } from './config.js';
import { VEG_SEASON_GLSL } from './veg-uniforms.js';
import { atlasCell, makeLeafDetailTexture } from './veg-tree-models.js';
import { hasLandFields, landFields, rowSpans } from './land-fields.js';

const CROP_RANGE = 72, CROP_SEGMENT = 4, CROP_ROW = 0.76;
// Near the player each stretch also has leaves across the row: three short pairs of cards.
const ACROSS_RANGE = 30, ACROSS = [-1.36, 0, 1.36], ACROSS_WIDTH = 0.96;

const CROP_VERTEX = /* glsl */ `
  uniform sampler2D shade;
  uniform vec4 bounds;
  uniform float uCloud;
  uniform vec3 uHourLand;
  attribute vec4 aCrop; // kind (0 corn, 1 soy), seed, length fraction, row side
  varying vec2 vUv;
  varying vec3 vLight;
  varying float vKind, vSeed, vFade, vSide, vAlong;
  varying vec3 vWorld;
  ${VEG_SEASON_GLSL}
  void main() {
    vec3 root = instanceMatrix[3].xyz;
    float phase = uVegSeason.x;
    // Late in June corn is head high and beans reach the knee; both are full grown by August.
    float growth = smoothstep(0.45, 1.65, phase) * (1.0 - smoothstep(2.35, 2.6, phase));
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
    vLight = (0.13 + 0.85 * light) * uHourLand;
    vUv = uv;
    vAlong = uv.x * ${CROP_SEGMENT.toFixed(1)} * aCrop.z;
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
  varying float vKind, vSeed, vFade, vSide, vAlong;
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
    float along = vAlong;
    float y = vUv.y;
    if (vKind < 0.5) {
      // Corn: a stalk every 0.2 m, each to its own height, with long leaves arching over its
      // neighbours, and from July a tassel on top.
      float slot = along / 0.2 + vSeed * 7.0;
      float r = 0.0, shade = 1.0;
      bool keep = false;
      for (int n = -1; n <= 1; n++) {
        float id = floor(slot) + float(n);
        float x = (fract(slot) - 0.5 - float(n)) * 0.2;
        float own = fract(sin(id * 12.9898 + vSeed * 78.2) * 43758.5);
        float top = 0.80 + 0.20 * own;
        if (abs(x) < 0.011 + 0.006 * (1.0 - y) && y < top - 0.05) { keep = true; r = own; shade = 0.86; }
        for (int k = 0; k < 6; k++) {
          float hk = top * (0.20 + 0.135 * float(k)) + 0.03 * own;
          float side = mod(float(k) + floor(own * 2.0), 2.0) < 1.0 ? 1.0 : -1.0;
          float dx = x * side, reach = 0.24 + 0.08 * own;
          float curve = hk + 0.75 * dx - 2.3 * dx * dx;
          float width = 0.021 * sqrt(max(0.0, 1.0 - dx / reach));
          if (dx > 0.0 && dx < reach && abs(y - curve) < width) { keep = true; r = own; shade = 0.80 + 1.3 * dx; }
        }
        if (phase > 1.4 && y > top - 0.09 && y < top && abs(x) < 0.03 * (top - y) * 8.0 && fract(x * 90.0) < 0.5) { keep = true; r = own; shade = 2.0; }
      }
      if (harvested > 0.5) keep = abs(fract(slot) - 0.5) < 0.1 && y < 0.95;
      if (!keep) discard;
      vec3 green = mix(vec3(0.105, 0.200, 0.055), vec3(0.165, 0.270, 0.075), r);
      vec3 dry = mix(vec3(0.45, 0.38, 0.22), vec3(0.55, 0.47, 0.3), r);
      col = shade > 1.9 ? vec3(0.50, 0.42, 0.22) : mix(green, dry, max(ripe, harvested)) * shade;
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

/**
 * `common`: the vegetation and weather uniforms; `hash(i, j)`: 0..1; `fields`: the outlines
 * (land-fields.js), of which the corn and the soybeans stand in rows.
 */
export function createFieldCrops(world, common, { hash, fields = hasLandFields(world.course) ? landFields() : [] }) {
  const planted = fields.filter(f => f.kind === 'corn' || f.kind === 'soybeans');
  // Row crops share the season and wind, and use the soybean leaf cell of the tree atlas.
  const cropCapacity = 8600;
  const cropGeo = cropGeometry();
  const aCrop = new THREE.InstancedBufferAttribute(new Float32Array(cropCapacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  cropGeo.setAttribute('aCrop', aCrop);
  const [su, sv] = atlasCell('broad', true);
  const cropMaterial = new THREE.ShaderMaterial({
    uniforms: { ...common, uHourLand: common?.uHourLand ?? { value: new THREE.Vector3(1, 1, 1) },
      tLeafAtlas: { value: makeLeafDetailTexture() }, uSoyCell: { value: new THREE.Vector4(su, sv, 0, 0) } },
    vertexShader: CROP_VERTEX, fragmentShader: CROP_FRAGMENT, side: THREE.DoubleSide,
  });
  const crops = new THREE.InstancedMesh(cropGeo, cropMaterial, cropCapacity);
  crops.name = 'Crop rows';
  crops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  crops.frustumCulled = false;
  crops.count = 0;
  crops.visible = false;
  const matrix = new THREE.Matrix4(), narrow = new THREE.Vector3(ACROSS_WIDTH / CROP_SEGMENT, 1, 1);
  let cropX = Infinity, cropZ = Infinity;

  // Rows within CROP_RANGE, set by field: each row of a field is cut to the stretches inside
  // its outline, so the crop ends on the field's own edge and waterways stay open.
  function update(x, z) {
    if (!planted.length) return;
    const growing = common.uVegSeason.value.x;
    const inSeason = growing > 0.35 && growing < 3.9;
    if (!inSeason) { crops.count = 0; crops.visible = false; return; }
    if ((x - cropX) ** 2 + (z - cropZ) ** 2 < 100) return;
    cropX = x; cropZ = z;
    let count = 0;
    for (const field of planted) {
      if (x < field.minX - CROP_RANGE || x > field.maxX + CROP_RANGE || z < field.minZ - CROP_RANGE || z > field.maxZ + CROP_RANGE) continue;
      const { eastWest } = field, soy = field.kind === 'soybeans' ? 1 : 0;
      const [here, beside] = eastWest ? [x, z] : [z, x]; // along the rows, across them
      const last = Math.floor((Math.min(beside + CROP_RANGE, eastWest ? field.maxZ : field.maxX)) / CROP_ROW);
      for (let r = Math.ceil(Math.max(beside - CROP_RANGE, eastWest ? field.minZ : field.minX) / CROP_ROW); r <= last; r++) {
        const across = r * CROP_ROW, half = Math.sqrt(Math.max(0, CROP_RANGE * CROP_RANGE - (across - beside) ** 2));
        const ends = rowSpans(field.poly, eastWest, across);
        for (let e = 0; e + 1 < ends.length; e += 2) {
          const from = Math.ceil((Math.max(ends[e], here - half) - 1) / CROP_SEGMENT);
          const to = Math.floor((Math.min(ends[e + 1], here + half) + 1) / CROP_SEGMENT) - 1;
          for (let k = from; k <= to && count < cropCapacity; k++) {
            const along = (k + 0.5) * CROP_SEGMENT;
            const px = eastWest ? along : across, pz = eastWest ? across : along;
            if (world.inBounds && !world.inBounds(px, pz)) continue;
            const ground = world.streetSurfaceAt(px, pz);
            if (ground !== SURFACE.ROUGH && ground !== SURFACE.OB) continue;
            matrix.makeRotationY(eastWest ? 0 : Math.PI / 2);
            matrix.setPosition(px, world.heightAt(px, pz) - 0.05, pz);
            crops.setMatrixAt(count, matrix);
            const seed = hash(Math.round(px * 3), Math.round(pz * 3));
            aCrop.setXYZW(count, soy, seed, 1, r & 1);
            count++;
            if ((px - x) ** 2 + (pz - z) ** 2 > ACROSS_RANGE * ACROSS_RANGE) continue;
            for (const step of ACROSS) {
              if (count >= cropCapacity) break;
              const cx = eastWest ? px + step : px, cz = eastWest ? pz : pz + step;
              matrix.makeRotationY(eastWest ? Math.PI / 2 : 0).scale(narrow);
              matrix.setPosition(cx, world.heightAt(cx, cz) - 0.05, cz);
              crops.setMatrixAt(count, matrix);
              aCrop.setXYZW(count, soy, (seed + 0.37 * step + 1) % 1, ACROSS_WIDTH / CROP_SEGMENT, r & 1);
              count++;
            }
          }
        }
      }
    }
    crops.count = count;
    crops.visible = count > 0;
    crops.instanceMatrix.needsUpdate = true;
    aCrop.needsUpdate = true;
  }

  return {
    mesh: crops, update,
    /** Set the rows anew at the next update: the season has changed. */
    reset() { cropX = Infinity; },
    dispose() { crops.dispose(); cropGeo.dispose(); cropMaterial.dispose(); },
  };
}
