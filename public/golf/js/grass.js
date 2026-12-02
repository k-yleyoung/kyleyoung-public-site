// Short lawn blades inside walking distance. The terrain texture carries the grass beyond them.
import * as THREE from 'three';
import { SURFACE } from './config.js';

const STEP = 0.48, RADIUS = 20;

function lawnMask(cover, finish) {
  const { width, height } = cover.image;
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const pixels = image => {
    ctx.drawImage(image, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height).data;
  };
  const plants = pixels(cover.image), surface = pixels(finish.image);
  const density = new Uint8Array(width * height);
  for (let i = 0; i < density.length; i++) {
    const p = i * 4;
    if (surface[p] > 82 || surface[p + 2] < 100 || plants[p + 2] > 56) continue;
    const island = surface[p + 2] > 193;
    if (island || (plants[p] > 132 && plants[p + 1] < 124)) density[i] = island ? 2 : 1;
  }
  return { density, width, height };
}

function blades() {
  const points = [], tones = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, extent = 0.016 + 0.009 * (i % 4), height = 0.044 + 0.012 * (i % 5);
    const x = Math.cos(a) * extent, z = Math.sin(a) * extent;
    const acrossX = -Math.sin(a) * 0.0065, acrossZ = Math.cos(a) * 0.0065;
    points.push(x - acrossX, 0, z - acrossZ, x + acrossX, 0, z + acrossZ, x * 1.56, height, z * 1.56);
    tones.push(0.15, 0.24, 0.76 + (i % 3) * 0.12);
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

export function createLawnBlades(world, tex) {
  if (!tex.cover?.image || !tex.finish?.image || typeof document === 'undefined') return null;
  const mask = lawnMask(tex.cover, tex.finish);
  if (!mask) return null;
  const { minX, minZ, maxX, maxZ } = world.bounds;
  const material = new THREE.ShaderMaterial({
    uniforms: { shade: { value: tex.shade }, bounds: { value: new THREE.Vector4(minX, minZ, maxX - minX, maxZ - minZ) } },
    vertexShader: `
      uniform sampler2D shade;
      uniform vec4 bounds;
      attribute float tone;
      varying vec3 tint;
      void main() {
        vec3 root = instanceMatrix[3].xyz;
        float fade = 1.0 - smoothstep(4.5, 8.6, length(cameraPosition.xz - root.xz));
        vec4 p = instanceMatrix * vec4(position.x, position.y * fade, position.z, 1.0);
        float light = texture2D(shade, (root.xz - bounds.xy) / bounds.zw).r;
        tint = mix(vec3(0.066,0.081,0.030), vec3(0.192,0.228,0.077), tone) * (0.13 + 0.85 * light);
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
  const mesh = new THREE.InstancedMesh(blades(), material, (RADIUS * 2 + 1) ** 2);
  mesh.name = 'Nearby lawn blades';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
  let oldX, oldZ;
  function update(x, z, eyeHeight) {
    mesh.visible = eyeHeight < 18;
    if (!mesh.visible) return;
    const cx = 4 * Math.round(x / (4 * STEP)), cz = 4 * Math.round(z / (4 * STEP));
    if (cx === oldX && cz === oldZ) return;
    oldX = cx; oldZ = cz;
    let count = 0;
    for (let j = cz - RADIUS; j <= cz + RADIUS; j++) {
      for (let i = cx - RADIUS; i <= cx + RADIUS; i++) {
        const rotation = hash(i, j), jitter = hash(j, ~i);
        const px = (i + 0.09 + 0.82 * rotation) * STEP, pz = (j + 0.09 + 0.82 * jitter) * STEP;
        const mx = Math.floor((px - minX) * mask.width / (maxX - minX));
        const mz = Math.floor((pz - minZ) * mask.height / (maxZ - minZ));
        if (mx < 0 || mz < 0 || mx >= mask.width || mz >= mask.height) continue;
        const density = mask.density[mz * mask.width + mx];
        if (!density) continue;
        const surface = world.streetSurfaceAt(px, pz);
        if (surface !== SURFACE.ROUGH && !(density === 2 && surface === SURFACE.ROAD)) continue;
        matrix.makeRotationY(rotation * Math.PI * 2);
        matrix.scale(scale.setScalar(0.65 + 0.69 * jitter));
        matrix.setPosition(px, world.heightAt(px, pz) - 0.006, pz);
        mesh.setMatrixAt(count++, matrix);
      }
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { mesh, update, dispose() { mesh.dispose(); mesh.geometry.dispose(); material.dispose(); } };
}
