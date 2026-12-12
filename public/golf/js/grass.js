// Near lawn blades and Green Hills' native clumps share one instanced draw.
import * as THREE from 'three';
import { SURFACE } from './config.js';
import { STREET_LIGHT_GLSL } from './street-lights.js';
import { HEADLIGHT_GLSL } from './headlight-shader.js';

const STEP = 0.48, RADIUS = 20;
const MASK_MARGIN = 16;

function lawnMask(cover, finish, { minX, minZ, maxX, maxZ }) {
  const { width, height } = cover.image;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const column = x => Math.floor((x - minX) * width / (maxX - minX));
  const row = z => Math.floor((z - minZ) * height / (maxZ - minZ));
  let area = null;

  function prepare(x0, z0, x1, z1) {
    const left = Math.max(0, column(x0)), top = Math.max(0, row(z0));
    const right = Math.min(width, column(x1) + 1), bottom = Math.min(height, row(z1) + 1);
    if (right <= left || bottom <= top) return;
    if (area && left >= area.x && top >= area.z && right <= area.right && bottom <= area.bottom) return;

    // Read a padded window around the nearby clusters. Keep the surface atlas at its original
    // alignment even if its finish image is a different resolution.
    const x = Math.max(0, left - MASK_MARGIN), z = Math.max(0, top - MASK_MARGIN);
    const endX = Math.min(width, right + MASK_MARGIN), endZ = Math.min(height, bottom + MASK_MARGIN);
    const w = endX - x, h = endZ - z;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const pixels = image => {
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(image, -x, -z, width, height);
      return ctx.getImageData(0, 0, w, h).data;
    };
    const plants = pixels(cover.image), surface = pixels(finish.image);
    const density = new Uint8Array(w * h);
    for (let i = 0; i < density.length; i++) {
      const p = i * 4;
      if (surface[p] > 82 || surface[p + 2] < 100 || plants[p + 2] > 56) continue;
      const island = surface[p + 2] > 193;
      if (island || (plants[p] > 132 && plants[p + 1] < 124)) density[i] = island ? 2 : 1;
    }
    area = { x, z, right: endX, bottom: endZ, width: w, density };
  }

  function densityAt(x, z) {
    const c = column(x), r = row(z);
    if (!area || c < area.x || r < area.z || c >= area.right || r >= area.bottom) return 0;
    return area.density[(r - area.z) * area.width + c - area.x];
  }

  return { prepare, densityAt };
}

function blades() {
  const points = [], tones = [];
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
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('tone', new THREE.Float32BufferAttribute(tones, 1));
  return geometry;
}

function hash(x, z) {
  let n = Math.imul(x, 0x1f1f1f1f) ^ Math.imul(z, 0x5bd1e995);
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

function tuftPatch(x, z) {
  const size = 6.8;
  const sx = x / size, sz = z / size;
  const ix = Math.floor(sx), iz = Math.floor(sz), fx = sx - ix, fz = sz - iz;
  const smooth = t => t * t * (3 - 2 * t);
  const u = smooth(fx), v = smooth(fz);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(ix, iz), hash(ix + 1, iz), u),
    THREE.MathUtils.lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), u), v);
}

export function createLawnBlades(world, tex) {
  const lawn = tex.cover?.image && tex.finish?.image && typeof document !== 'undefined'
    ? lawnMask(tex.cover, tex.finish, world.bounds) : null;
  const survey = tex.golf?.survey ? tex.golf : null;
  if (!lawn && !survey) return null;
  const { minX, minZ, maxX, maxZ } = world.bounds;
  const center = new THREE.Vector2();
  const lawns = (world.course.mownLawns ?? []).map(l => l.bounds);
  const material = new THREE.ShaderMaterial({
    defines: tex.weatherUniforms?.uStreetNight ? { STREET_LIGHTING: 1 } : {},
    uniforms: { shade: { value: tex.shade }, bounds: { value: new THREE.Vector4(minX, minZ, maxX - minX, maxZ - minZ) },
      uGrassCenter: { value: center }, uNight: { value: 0 }, uCloud: { value: 0 }, ...tex.weatherUniforms },
    vertexShader: `
      uniform sampler2D shade;
      uniform vec4 bounds;
      uniform vec2 uGrassCenter;
      uniform float uNight, uCloud;
      attribute float tone;
      attribute float grassType;
      varying vec3 tint;
      #ifdef STREET_LIGHTING
      ${HEADLIGHT_GLSL}
      ${STREET_LIGHT_GLSL}
      #endif
      void main() {
        vec3 root = instanceMatrix[3].xyz;
        float dist = length(cameraPosition.xz - root.xz);
        float fade = 1.0 - smoothstep(mix(4.5, 7.1, grassType), mix(8.6, 13.7, grassType), dist);
        float edge = 1.0 - smoothstep(6.35, 8.16, length(uGrassCenter - root.xz));
        fade *= edge;
        vec4 p = instanceMatrix * vec4(position * fade, 1.0);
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
        vec3 lawn = mix(vec3(0.052,0.071,0.026), mix(vec3(0.138,0.205,0.070), vec3(0.224,0.224,0.083), sunBleached), tone);
        vec3 native = mix(vec3(0.084,0.102,0.032), mix(vec3(0.198,0.244,0.083), vec3(0.405,0.342,0.142), sunBleached), tone * tone);
        tint = mix(lawn, native, grassType) * illumination;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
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
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
  let oldX, oldZ;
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
  function update(x, z, eyeHeight) {
    mesh.visible = eyeHeight < 18;
    if (!mesh.visible) return;
    center.set(x, z);
    const cx = 4 * Math.round(x / (4 * STEP)), cz = 4 * Math.round(z / (4 * STEP));
    if (cx === oldX && cz === oldZ) return;
    oldX = cx; oldZ = cz;
    lawn?.prepare((cx - RADIUS) * STEP, (cz - RADIUS) * STEP, (cx + RADIUS + 1) * STEP, (cz + RADIUS + 1) * STEP);
    const nearby = lawns.filter(([l, t, r, b]) => x > l - 11 && x < r + 11 && z > t - 11 && z < b + 11);
    let count = 0;
    for (let j = cz - RADIUS; j <= cz + RADIUS; j++) {
      for (let i = cx - RADIUS; i <= cx + RADIUS; i++) {
        const rotation = hash(i, j), jitter = hash(j, ~i);
        const px = (i + 0.09 + 0.82 * rotation) * STEP, pz = (j + 0.09 + 0.82 * jitter) * STEP;
        let wild = 0;
        if (nativeRough(px, pz)) {
          const patch = tuftPatch(px, pz);
          if (jitter < 0.10 + 0.57 * patch * patch) wild = 0.71 + 0.29 * patch;
        }
        const density = wild ? 0 : lawn?.densityAt(px, pz) ?? 0;
        if (!wild && !density && !nearby.some(([l, t, r, b]) => px > l && px < r && pz > t && pz < b)) continue;
        const surface = world.streetSurfaceAt(px, pz);
        if (surface !== SURFACE.ROUGH && !(density === 2 && surface === SURFACE.ROAD)) continue;
        matrix.makeRotationY(rotation * Math.PI * 2);
        if (wild) scale.set(1.55 + 0.95 * rotation, 2.4 + 4.65 * rotation, 1.55 + 0.95 * rotation);
        else scale.setScalar(0.65 + 0.69 * jitter);
        matrix.scale(scale);
        matrix.setPosition(px, world.heightAt(px, pz) - 0.006, pz);
        grassType.setX(count, wild);
        mesh.setMatrixAt(count++, matrix);
      }
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    grassType.needsUpdate = true;
  }
  return { mesh, update, dispose() { mesh.dispose(); mesh.geometry.dispose(); material.dispose(); } };
}
