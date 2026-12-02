// The surveyed stone facing at the ninth green. Widths are measured normal to the water line.
import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';
import { treeRandom } from './tree-foliage.js';

const STONE = [0x8e8979, 0xa19c8e, 0x888677, 0xb3afa1, 0x969484, 0xa6a291]
  .map(color => new THREE.Color(color).toArray());
const BED = new THREE.Color(0x686553).toArray();
const UP = [0, 1, 0];

function stoneBankGeometry(world, ring, widths, detailed) {
  const n = ring.length;
  const area = ring.reduce((sum, a, i) => {
    const b = ring[(i + 1) % n];
    return sum + a[0] * b[1] - b[0] * a[1];
  }, 0);
  const side = Math.sign(area);
  const shore = ring.map(([x, z], i) => {
    const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n];
    const la = Math.hypot(x - a[0], z - a[1]), lb = Math.hypot(b[0] - x, b[1] - z);
    const tx = (x - a[0]) / la + (b[0] - x) / lb, tz = (z - a[1]) / la + (b[1] - z) / lb;
    const k = side / Math.hypot(tx, tz), nx = tz * k, nz = -tx * k;
    return { inner: [x - nx * 0.22, z - nz * 0.22], outer: [x + nx * widths[i], z + nz * widths[i]] };
  });
  const random = treeRandom(71993);
  const m = new Mesher();
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n, a = shore[i], b = shore[next];
    const edge = Math.hypot(ring[next][0] - ring[i][0], ring[next][1] - ring[i][1]);
    const cols = Math.max(1, Math.ceil(edge / (detailed ? 0.46 : 1.9)));
    const point = (u, v, lift) => {
      const x = THREE.MathUtils.lerp(THREE.MathUtils.lerp(a.inner[0], b.inner[0], u), THREE.MathUtils.lerp(a.outer[0], b.outer[0], u), v);
      const z = THREE.MathUtils.lerp(THREE.MathUtils.lerp(a.inner[1], b.inner[1], u), THREE.MathUtils.lerp(a.outer[1], b.outer[1], u), v);
      return [x, world.heightAt(x, z) + lift, z];
    };
    for (let j = 0; j < cols; j++) {
      const t = (j + 0.5) / cols, width = THREE.MathUtils.lerp(widths[i], widths[next], t) + 0.22;
      const rows = Math.max(1, Math.round(width / 0.32));
      const u0 = j / cols, u1 = (j + 1) / cols;
      if (!detailed) {
        const shade = STONE[Math.floor(random() * STONE.length)];
        m.quad(point(u0, 0, 0.05), point(u1, 0, 0.05), point(u1, 1, 0.05), point(u0, 1, 0.05), shade, UP);
        continue;
      }
      for (let row = 0; row < rows; row++) {
        const v0 = row / rows, v1 = (row + 1) / rows;
        m.quad(point(u0, v0, 0.018), point(u1, v0, 0.018), point(u1, v1, 0.018), point(u0, v1, 0.018), BED, UP);
        const u = t + (random() - 0.5) * 0.24 / cols;
        const v = (row + 0.5 + (random() - 0.5) * 0.22) / rows;
        const shade = STONE[Math.floor(random() * STONE.length)];
        const angle = random() * Math.PI, rise = 0.052 + random() * Math.min(0.095, width * 0.14);
        const rim = [], top = [];
        for (let k = 0; k < 5; k++) {
          const phi = angle + (k + 0.25 * random()) * Math.PI * 2 / 5;
          const su = Math.cos(phi) * (0.55 + 0.13 * random()) / cols;
          const sv = Math.sin(phi) * (0.53 + 0.15 * random()) / rows;
          rim.push(point(u + su, v + sv, 0.020));
          top.push(point(u + su * 0.58, v + sv * 0.57, rise + 0.017 * random()));
        }
        for (let k = 0; k < 5; k++) {
          const l = (k + 1) % 5;
          m.quad(rim[k], rim[l], top[l], top[k], shade, UP);
        }
        for (let k = 1; k < 4; k++) m.tri(top[0], top[k], top[k + 1], shade, UP);
      }
    }
  }
  return m.build();
}

/** Close stones share the aggregate scan already on the GPU for roads and parking lots. */
export function stoneMaterial(grain) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (!grain) return material;
  material.onBeforeCompile = shader => {
    shader.uniforms.bankGrain = { value: grain };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vStone;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStone = position.xz + position.y * vec2(0.47, 0.69);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D bankGrain; varying vec2 vStone;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float flecks = texture2D(bankGrain, vStone * 1.15).b;
        float mottling = texture2D(bankGrain, vStone * 0.14 + 0.43).g;
        diffuseColor.rgb *= 1.0 + 0.95 * (flecks - 0.5) + 0.50 * (mottling - 0.5);`);
  };
  return material;
}

export function buildStoneBank(world, ring, widths, material) {
  const near = stoneBankGeometry(world, ring, widths, true);
  const far = stoneBankGeometry(world, ring, widths, false);
  const center = near.boundingSphere.center.clone();
  const bank = new THREE.LOD();
  bank.name = 'ninth-pond-stone-bank';
  bank.position.copy(center);
  for (const [geometry, distance] of [[near, 0], [far, 105]]) {
    geometry.translate(-center.x, -center.y, -center.z);
    bank.addLevel(new THREE.Mesh(geometry, material), distance, 0.12);
  }
  return bank;
}
