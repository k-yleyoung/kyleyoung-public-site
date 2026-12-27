import * as THREE from 'three';

const LENS_HEIGHTS = [5.98, 5.65, 5.32];
const LENS_COLOURS = [new THREE.Color(1.0, 0.026, 0.015), new THREE.Color(1.0, 0.49, 0.014),
  new THREE.Color(0.026, 0.92, 0.22)];
const PHASE_INDEX = new Map([['red', 0], ['amber', 1], ['green', 2]]);
const LENS_RADIUS = 0.11;
const FACE_OFFSET = 0.17;

/** How far a mast arm reaches to the driver's left; a mast on a median reaches to the right, below zero. */
export const armReach = ({ reach }) => (reach < 0 ? Math.min(-4, reach) : Math.max(4, reach));

export function signalHeads(item, ground) {
  const base = ground(item.x, item.z);
  const reach = armReach(item);
  const rx = Math.cos(item.heading), rz = Math.sin(item.heading);
  // Span-wire heads hang at surveyed points (`hang`); mast arms carry two heads by default, or a
  // photo-surveyed `headCount` (1-4) spread along the arm.
  if (Array.isArray(item.hang) && item.hang.length) return item.hang.map(([x, z]) => ({ x, z, base, rx, rz, fx: rz, fz: -rx }));
  const n = Math.max(1, Math.min(4, Math.round(item.headCount ?? 2)));
  const stations = n === 1 ? [0.9] : Array.from({ length: n }, (_, i) => 0.45 + 0.45 * i / (n - 1));
  return stations.map(t => ({
    x: item.x + rx * reach * t, z: item.z + rz * reach * t, base, rx, rz, fx: rz, fz: -rx,
  }));
}

export function signalLensCenter(head, phase, lift = 0) {
  return [head.x + head.fx * (FACE_OFFSET + lift), head.base + LENS_HEIGHTS[phase], head.z + head.fz * (FACE_OFFSET + lift)];
}

export function signalLensVertices(head, phase) {
  const [x, y, z] = signalLensCenter(head, phase);
  return Array.from({ length: 6 }, (_, i) => {
    const angle = Math.PI / 6 - i * Math.PI / 3;
    const u = LENS_RADIUS * Math.cos(angle);
    return [x + head.rx * u, y + LENS_RADIUS * Math.sin(angle), z + head.rz * u];
  });
}

export class TrafficSignals {
  constructor(world, streetItems, quality = {}) {
    const ground = (x, z) => world.heightAt(x, z);
    this.approaches = [];
    for (const items of streetItems.values()) for (const item of items) {
      if (item.type !== 'signal' || !Number.isInteger(item.segment) || (item.dir !== 1 && item.dir !== -1)) continue;
      const heads = signalHeads(item, ground);
      if (!heads.every(head => Number.isFinite(head.x + head.base + head.z + head.fx + head.fz))) continue;
      this.approaches.push({ x: item.x, z: item.z, segment: item.segment, dir: item.dir, heads, phase: -1 });
    }
    this.nearby = [];
    this.lastX = this.lastZ = Infinity;
    const detail = quality.terrainDetail ?? 1;
    this.range = detail < 0.8 ? 270 : detail < 1.5 ? 375 : 430;

    const geometry = new THREE.CircleGeometry(LENS_RADIUS, 6, Math.PI / 6);
    const tint = new Float32Array(geometry.attributes.position.count * 3).fill(0.64);
    tint.set([1, 1, 1]);
    geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    const material = new THREE.MeshBasicMaterial({ toneMapped: false, vertexColors: true,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    const capacity = Math.max(1, this.approaches.reduce((n, a) => n + a.heads.length, 0));
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
      .setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'active signal lenses';
    this.group = new THREE.Group();
    this.group.name = 'synchronized traffic signals';
    this.group.add(this.mesh);
    this.matrix = new THREE.Matrix4();
  }

  update(traffic, x, z) {
    if (!traffic?.signalLampAt || !Number.isFinite(x + z)) {
      this.mesh.count = 0;
      this.lastX = this.lastZ = Infinity;
      return;
    }
    const dx = x - this.lastX, dz = z - this.lastZ;
    let changed = dx * dx + dz * dz >= 144;
    if (changed) {
      this.lastX = x;
      this.lastZ = z;
      this.nearby = this.approaches.filter(item => !item.off && Math.hypot(item.x - x, item.z - z) <= this.range + 12);
    }
    for (const item of this.nearby) {
      const phase = PHASE_INDEX.get(traffic.signalLampAt(item.segment, item.dir)) ?? -1;
      if (item.phase !== phase) {
        item.phase = phase;
        changed = true;
      }
    }
    if (!changed) return;
    let n = 0;
    for (const item of this.nearby) {
      if (item.phase < 0) continue;
      for (const head of item.heads) {
        this.matrix.makeRotationY(Math.atan2(head.fx, head.fz));
        this.matrix.setPosition(...signalLensCenter(head, item.phase, 0.004));
        this.mesh.setMatrixAt(n, this.matrix);
        this.mesh.setColorAt(n++, LENS_COLOURS[item.phase]);
      }
    }
    this.mesh.count = n;
    if (n) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  // A signal pole knocked down (destruct-fixtures.js): its lit lenses go with it; show() puts them back.
  hide(x, z, radius = 1.5) {
    let n = 0;
    for (const item of this.approaches) if (!item.off && Math.hypot(item.x - x, item.z - z) <= radius) { item.off = true; n++; }
    if (n) this.lastX = this.lastZ = Infinity;
    return n;
  }

  show(x, z, radius = 1.5) {
    let n = 0;
    for (const item of this.approaches) if (item.off && (x == null || Math.hypot(item.x - x, item.z - z) <= radius)) { item.off = false; n++; }
    if (n) this.lastX = this.lastZ = Infinity;
    return n;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
    this.group.removeFromParent();
  }
}
