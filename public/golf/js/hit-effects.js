import * as THREE from 'three';

export const HIT_EFFECTS = Object.freeze({ off: 'Off', reduced: 'Reduced', full: 'Blood and gore' });
const STORAGE_KEY = 'golf.hitEffects';
const MAX_DROPS = 144;
const MAX_MARKS = 42;
const MAX_DT = 0.06;

const validPosition = (point) => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite);

export function hitEffectsPreference() {
  try {
    const value = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (Object.hasOwn(HIT_EFFECTS, value)) return value;
  } catch { /* storage can be unavailable */ }
  return 'reduced';
}

function stainTexture() {
  const side = 64;
  const pixels = new Uint8Array(side * side * 4);
  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      const x = (col + 0.5 - side / 2) / (side / 2);
      const z = (row + 0.5 - side / 2) / (side / 2);
      const angle = Math.atan2(z, x);
      const edge = 0.65 + 0.08 * Math.cos(angle * 5 + 0.6) + 0.07 * Math.sin(angle * 9);
      const core = Math.max(0, Math.min(1, (edge - Math.hypot(x, z * 1.22)) * 12));
      const spots = Math.max(0, 1 - Math.min(Math.hypot(x + 0.72, z - 0.41) * 15,
        Math.hypot(x - 0.57, z + 0.53) * 18, Math.hypot(x - 0.72, z - 0.16) * 17));
      const i = (row * side + col) * 4;
      pixels.set([255, 255, 255, Math.round(228 * Math.max(core, spots))], i);
    }
  }
  const texture = new THREE.DataTexture(pixels, side, side);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function instanceBatch(geometry, material, capacity) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

export class HitEffects {
  constructor(parent, heightAt, { level = hitEffectsPreference(), random = Math.random } = {}) {
    this.level = Object.hasOwn(HIT_EFFECTS, level) ? level : 'reduced';
    this.heightAt = heightAt;
    this.random = random;
    this.drops = [];
    this.marks = [];
    this.previousTime = null;
    this.transform = new THREE.Object3D();
    this.color = new THREE.Color();
    this.droplets = instanceBatch(new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.58 }), MAX_DROPS);
    this.stains = instanceBatch(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0xffffff, map: stainTexture(), transparent: true, opacity: 0.8,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), MAX_MARKS);
    parent.add(this.droplets, this.stains);
  }

  setLevel(level) {
    if (!Object.hasOwn(HIT_EFFECTS, level) || this.level === level) return;
    this.level = level;
    try { globalThis.localStorage?.setItem(STORAGE_KEY, level); } catch { /* storage can be unavailable */ }
    if (level !== 'full') this.marks.length = 0;
    if (level === 'off') this.drops.length = 0;
    this.stains.count = this.marks.length;
    this.droplets.count = this.drops.length;
  }

  burst(point, from, time, { intense = false } = {}) {
    if (this.level === 'off' || !validPosition(point) || !Number.isFinite(time)) return;
    const full = this.level === 'full';
    const count = full ? (intense ? 20 : 11) : 4;
    const random = this.random;
    const [x, y, z] = point;
    const heading = validPosition(from) ? Math.atan2(z - from[2], x - from[0]) : random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const angle = heading + (random() - 0.5) * (intense ? 2.9 : 1.9);
      const speed = 0.55 + random() * (intense ? 4.0 : 2.6);
      const radius = (full ? 0.019 : 0.025) + random() * (full ? 0.048 : 0.02);
      this.drops.push({ x, y, z, vx: speed * Math.cos(angle), vz: speed * Math.sin(angle),
        vy: 0.4 + random() * 3.1, radius, until: time + 0.35 + random() * 0.85, dark: random(),
        mark: full && i < (intense ? 6 : 3), heavy: intense && i === 0 });
    }
    if (this.drops.length > MAX_DROPS) this.drops.splice(0, this.drops.length - MAX_DROPS);
  }

  draw(time) {
    const dt = this.previousTime == null ? 0 : Math.max(0, Math.min(MAX_DT, time - this.previousTime));
    this.previousTime = time;
    let live = 0;
    for (const p of this.drops) {
      if (p.until <= time) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 9.8 * dt;
      const ground = this.heightAt(p.x, p.z);
      if (Number.isFinite(ground) && p.y <= ground + 0.01) {
        if (p.mark && this.level === 'full') {
          this.marks.push({ x: p.x, y: ground + 0.035, z: p.z, angle: this.random() * Math.PI * 2,
            size: p.heavy ? 0.61 : 0.13 + p.radius * 2.4, born: time, until: time + 26 });
        }
        continue;
      }
      this.transform.position.set(p.x, p.y, p.z);
      this.transform.rotation.set(0, 0, Math.atan2(p.vy, Math.hypot(p.vx, p.vz)));
      this.transform.scale.set(p.radius * 1.45, p.radius, p.radius);
      this.transform.updateMatrix();
      this.droplets.setMatrixAt(live, this.transform.matrix);
      this.color.setRGB(0.2 + 0.25 * p.dark, 0.009 + 0.012 * p.dark, 0.019);
      this.droplets.setColorAt(live, this.color);
      this.drops[live++] = p;
    }
    this.drops.length = live;
    this.droplets.count = live;
    this.droplets.instanceMatrix.needsUpdate = true;
    if (this.droplets.instanceColor) this.droplets.instanceColor.needsUpdate = true;

    if (this.marks.length > MAX_MARKS) this.marks.splice(0, this.marks.length - MAX_MARKS);
    live = 0;
    for (const mark of this.marks) {
      if (mark.until <= time) continue;
      const age = time - mark.born;
      const scale = mark.size * Math.min(1, 0.64 + age * 1.9) * Math.min(1, (mark.until - time) / 4);
      this.transform.position.set(mark.x, mark.y, mark.z);
      this.transform.rotation.set(-Math.PI / 2, 0, mark.angle);
      this.transform.scale.set(scale, scale, 1);
      this.transform.updateMatrix();
      this.stains.setMatrixAt(live, this.transform.matrix);
      this.color.setRGB(Math.max(0.09, 0.29 - age * 0.007), 0.011, 0.018);
      this.stains.setColorAt(live, this.color);
      this.marks[live++] = mark;
    }
    this.marks.length = live;
    this.stains.count = live;
    this.stains.instanceMatrix.needsUpdate = true;
    if (this.stains.instanceColor) this.stains.instanceColor.needsUpdate = true;
  }

  dispose() {
    for (const mesh of [this.stains, this.droplets]) {
      mesh.removeFromParent();
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
  }
}
