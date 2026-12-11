import * as THREE from 'three';
import { sunDirection } from './terrain.js';

const STRIDE = 9;
const LIFT = 0.022;
const sun = sunDirection();
const sunRun = Math.hypot(sun.x, sun.z);
const castX = -sun.x / sunRun, castZ = -sun.z / sunRun;
const slope = sun.y / sunRun;

function projection(ground, x, z, top) {
  // Intersect down the light ray with the local turf, including slopes across the green.
  let low = 0, high = 3.6;
  for (let i = 0; i < 11; i++) {
    const run = (low + high) / 2;
    if (top - run * slope > ground(x + castX * run, z + castZ * run)) low = run;
    else high = run;
  }
  return (low + high) / 2;
}

function stamp(ground, x, z, {
  length, width, edge, alpha, skew = 0, along = 2, across = 2, cloth = false,
}) {
  // Subdivide the patch so the mask remains level with undulating greens and rough.
  const halfSpan = width + edge * 1.45;
  const pad = edge * 1.45 * Math.hypot(1, skew);
  const side = across + 1;
  const grid = new Float32Array((along + 1) * side * STRIDE);
  const bounds = new THREE.Box3();
  const point = new THREE.Vector3();
  for (let i = 0; i <= along; i++) for (let j = 0; j <= across; j++) {
    const s = cloth ? THREE.MathUtils.lerp(-0.96, 0.86, i / along) : -pad + (length + 2 * pad) * i / along;
    const t = halfSpan * (2 * j / across - 1);
    const px = x + castX * (s + t * skew) - castZ * t;
    const pz = z + castZ * (s + t * skew) + castX * t;
    const py = ground(px, pz) + LIFT;
    bounds.expandByPoint(point.set(px, py, pz));
    grid.set([px, py, pz, s, t, cloth ? -1 : length, width, edge, alpha], (i * side + j) * STRIDE);
  }
  const vertices = new Float32Array(along * across * 6 * STRIDE);
  let at = 0;
  for (let i = 0; i < along; i++) for (let j = 0; j < across; j++) {
    const a = i * side + j, b = a + side;
    for (const v of [a, a + 1, b, a + 1, b + 1, b]) {
      vertices.set(grid.subarray(v * STRIDE, (v + 1) * STRIDE), at);
      at += STRIDE;
    }
  }
  return { bounds, vertices };
}

function pinStamps(ground, { x, y, z }, height) {
  const pole = stamp(ground, x, z, {
    length: projection(ground, x, z, y + height), width: 0.012, edge: 0.036,
    alpha: 0.49, along: 6, across: 1,
  });
  const panel = projection(ground, x, z, y + height - 0.22);
  const cloth = stamp(ground, x + castX * panel, z + castZ * panel, {
    length: 0, width: 0.61, edge: 0.06, alpha: 0.34, along: 4, across: 3, cloth: true,
  });
  return { x, y, z, radius: 96, stamps: [pole, cloth] };
}

function markerStamps(ground, { x, y, z }) {
  const marker = stamp(ground, x, z, {
    length: projection(ground, x, z, y + 0.075), width: 0.050, edge: 0.083, alpha: 0.43,
  });
  return { x, z, radius: 56, stamps: [marker] };
}

function boardStamps(ground, { x, y, z, yaw }) {
  // Tee board model: 1.14 m wide sign with its face centered 0.87 m above two posts.
  const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
  const side = rightZ * castX - rightX * castZ;
  const along = rightX * castX + rightZ * castZ;
  const boardWidth = Math.max(0.12, Math.abs(side));
  const skew = along * (side < 0 ? -1 : 1) / boardWidth;
  const bottom = projection(ground, x, z, y + 0.52);
  const top = projection(ground, x, z, y + 1.23);
  const panel = stamp(ground, x + castX * bottom, z + castZ * bottom, {
    length: top - bottom, width: 0.57 * boardWidth, edge: 0.057, alpha: 0.35, skew, along: 3, across: 3,
  });
  const posts = [-0.382, 0.382].map(offset => {
    const px = x + rightX * offset, pz = z + rightZ * offset;
    return stamp(ground, px, pz, {
      length: projection(ground, px, pz, y + 0.77), width: 0.049, edge: 0.058,
      alpha: 0.40, along: 3, across: 1,
    });
  });
  return { x, z, radius: 86, stamps: [panel, ...posts] };
}

function shadowMaterial(weather, wind, flagWidth) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCloud: weather.uCloud ?? { value: 0 }, uNight: weather.uNight ?? { value: 0 },
      uClothDirection: wind.uClothDirection, uClothFill: wind.uClothFill,
      uCast: { value: new THREE.Vector2(castX, castZ) },
      uFlagSize: { value: new THREE.Vector2(flagWidth, 0.20 / slope) },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aShadowOffset;
      attribute vec4 aShadow;
      varying vec2 vOffset;
      varying vec4 vShadow;
      void main() {
        vOffset = aShadowOffset;
        vShadow = aShadow;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uCloud, uNight, uClothFill;
      uniform vec2 uClothDirection, uCast, uFlagSize;
      varying vec2 vOffset;
      varying vec4 vShadow;

      float boxDistance(vec2 point, vec2 halfSize) {
        vec2 q = abs(point) - halfSize;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
      }

      void main() {
        float edge = vShadow.z;
        float distanceToShadow;
        if (vShadow.x < 0.0) {
          // Project the same wind-driven flag width and droop onto the light's ground plane.
          vec2 travel = vec2(dot(uClothDirection, uCast), dot(uClothDirection, vec2(-uCast.y, uCast.x)));
          travel *= uFlagSize.x * mix(0.49, 1.0, uClothFill);
          travel.x -= mix(0.19, 0.024, uClothFill);
          const float edgeOn = 0.07;
          float across = abs(travel.y);
          float visibleSide = smoothstep(0.0, edgeOn, across);
          vec2 point = vOffset - 0.5 * travel;
          float shear = travel.x * travel.y / max(travel.y * travel.y, edgeOn * edgeOn);
          point.x -= point.y * shear;
          distanceToShadow = boxDistance(point, vec2(uFlagSize.y + 0.5 * abs(travel.x) * (1.0 - visibleSide), 0.5 * across));
        } else {
          float mid = 0.5 * vShadow.x;
          distanceToShadow = boxDistance(vOffset - vec2(mid, 0.0), vec2(mid, vShadow.y));
        }
        float softness = mix(edge, edge * 1.45, uCloud);
        float shade = 1.0 - smoothstep(-0.22 * softness, softness, distanceToShadow);
        float sunlight = (1.0 - smoothstep(0.05, 0.95, uNight)) * mix(1.0, 0.18, smoothstep(0.03, 0.96, uCloud));
        gl_FragColor = vec4(0.012, 0.017, 0.011, shade * vShadow.w * sunlight);
        #include <colorspace_fragment>
      }
    `,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  });
}

export function buildCourseShadows(world, { markers, boards, flagHeight, flagWidth, weather, wind }) {
  const ground = (world.terrainHeightAt ?? world.heightAt).bind(world);
  const fixtures = [...markers.map(marker => markerStamps(ground, marker)), ...boards.map(board => boardStamps(ground, board))];
  const pins = [];
  const geometry = new THREE.BufferGeometry();
  geometry.boundingSphere = new THREE.Sphere();
  geometry.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geometry, shadowMaterial(weather, wind, flagWidth));
  mesh.name = 'golf course furniture shadows';
  mesh.visible = false;
  mesh.renderOrder = 1;

  let buffer;
  let shown = [], next = [];
  let viewX = Infinity, viewZ = Infinity;
  const bounds = new THREE.Box3();
  function refresh() {
    next.length = 0;
    for (const family of [pins, fixtures]) for (const prop of family) {
      if (Number.isFinite(viewX) && (prop.x - viewX) ** 2 + (prop.z - viewZ) ** 2 > prop.radius ** 2) continue;
      next.push(prop);
    }
    if (shown.length !== next.length || next.some((prop, i) => prop !== shown[i])) {
      bounds.makeEmpty();
      let at = 0;
      for (const prop of next) for (const patch of prop.stamps) {
        buffer.array.set(patch.vertices, at);
        at += patch.vertices.length;
        bounds.union(patch.bounds);
      }
      if (at) {
        buffer.clearUpdateRanges();
        buffer.addUpdateRange(0, at);
        buffer.needsUpdate = true;
        bounds.getBoundingSphere(geometry.boundingSphere);
      }
      geometry.setDrawRange(0, at / STRIDE);
      [shown, next] = [next, shown];
    }
  }
  function update(camera) {
    if (camera && (camera.x - viewX) ** 2 + (camera.z - viewZ) ** 2 >= 8 ** 2) {
      viewX = camera.x;
      viewZ = camera.z;
      refresh();
    }
    mesh.visible = geometry.drawRange.count > 0 && mesh.material.uniforms.uNight.value < 0.95;
  }
  function setPins(flags) {
    for (const [i, { position }] of flags.entries()) {
      const pin = pins[i];
      if (pin?.x !== position.x || pin?.z !== position.z || pin?.y !== position.y) pins[i] = pinStamps(ground, position, flagHeight);
    }
    if (!buffer) {
      const size = [...pins, ...fixtures].reduce((sum, prop) => sum + prop.stamps.reduce((n, patch) => n + patch.vertices.length, 0), 0);
      buffer = new THREE.InterleavedBuffer(new Float32Array(Math.max(STRIDE, size)), STRIDE).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(buffer, 3, 0));
      geometry.setAttribute('aShadowOffset', new THREE.InterleavedBufferAttribute(buffer, 2, 3));
      geometry.setAttribute('aShadow', new THREE.InterleavedBufferAttribute(buffer, 4, 5));
    }
    refresh();
    update();
  }
  return { mesh, setPins, update };
}
