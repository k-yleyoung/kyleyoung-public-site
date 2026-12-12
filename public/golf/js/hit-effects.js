import * as THREE from 'three';

export const HIT_EFFECTS = Object.freeze({ off: 'Off', reduced: 'Reduced', full: 'Blood and gore' });
const STORAGE_KEY = 'golf.hitEffects';
const MAX_DROPS = 192;
const MAX_MARKS = 112;

const validPosition = (point) => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite);

export function hitEffectsPreference() {
  try {
    const value = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (Object.hasOwn(HIT_EFFECTS, value)) return value;
  } catch { /* storage can be unavailable */ }
  return 'reduced';
}

function stainTexture() {
  const side = 128;
  const beads = Array.from({ length: 32 }, (_, i) => {
    const angle = i * 2.39996;
    const dist = .72 + .22 * Math.sin(i * 7.1);
    return [dist * Math.cos(angle), dist * Math.sin(angle), .018 + .047 * Math.cos(i * 2.1) ** 4];
  });
  const pixels = new Uint8Array(side * side * 4);
  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      const x = (col + 0.5 - side / 2) / (side / 2);
      const z = (row + 0.5 - side / 2) / (side / 2);
      const angle = Math.atan2(z, x);
      const edge = .61 + .076 * Math.cos(angle * 5 + .6) + .086 * Math.sin(angle * 9)
        + .047 * Math.sin(angle * 21) + .029 * Math.cos(angle * 56 + .5);
      const distance = Math.hypot(x, z * 1.22);
      const core = Math.max(0, Math.min(1, (edge - distance) * 40));
      let spots = 0;
      for (const [cx, cz, r] of beads) {
        const coverage = (r * r - (x - cx) ** 2 - (z - cz) ** 2) * 970;
        spots = Math.max(spots, Math.min(1, coverage));
      }
      const gloss = 186 + 58 * Math.exp(-((distance - edge + .07) ** 2) * 115);
      pixels.set([gloss, gloss, gloss, Math.round(249 * Math.max(core, spots))], (row * side + col) * 4);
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
    this.settling = [];
    this.direction = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
    this.euler = new THREE.Euler();
    this.transform = new THREE.Object3D();
    this.color = new THREE.Color();
    this.droplets = instanceBatch(new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.26 }), MAX_DROPS);
    this.stains = instanceBatch(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .47, map: stainTexture(), transparent: true, opacity: .94,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), MAX_MARKS);
    parent.add(this.droplets, this.stains);
  }

  setLevel(level) {
    if (!Object.hasOwn(HIT_EFFECTS, level) || this.level === level) return;
    this.level = level;
    try { globalThis.localStorage?.setItem(STORAGE_KEY, level); } catch { /* storage can be unavailable */ }
    this.marks.length = this.settling.length = this.drops.length = 0;
    this.stains.count = this.droplets.count = 0;
  }

  burst(point, from, time, { intense = false, body = null, light = false } = {}) {
    if (this.level === 'off' || !validPosition(point) || !Number.isFinite(time)) return;
    const full = this.level === 'full';
    const count = full ? (intense ? 38 : light ? 6 : 18) : 4;
    const random = this.random;
    const [x, y, z] = point;
    const heading = validPosition(from) ? Math.atan2(z - from[2], x - from[0]) : random() * Math.PI * 2;
    if (full && intense) {
      // Delay until after the slide. A reference only lives for the first second.
      this.settling.push({ x, y, z, heading, body, at: time + .82 });
      if (this.settling.length > 12) this.settling.shift();
    }
    for (let i = 0; i < count; i++) {
      const angle = heading + (random() - .5) * (i % 3 ? 1.46 : 4.2);
      const size = random() ** 2;
      const speed = (.44 + random() * (intense ? 5.1 : 3.3)) * (1 - size * .42) * (light ? .54 : 1);
      const radius = full ? (.009 + size * .028) * (light ? .72 : 1) : .022 + .016 * size;
      this.drops.push({ x, y, z, vx: speed * Math.cos(angle), vz: speed * Math.sin(angle),
        vy: -.8 + random() * (intense ? 4.5 : 3), radius, born: time, drag: 2.7 - 2 * size,
        dark: random(), until: time + (full ? 1.55 : .16 + .1 * random()), mark: full && (size > .15 || i % 5 === 0) });
    }
    if (this.drops.length > MAX_DROPS) this.drops.splice(0, this.drops.length - MAX_DROPS);
  }

  stain(x, y, z, angle, size, born, pool = false) {
    if (!Number.isFinite(y)) return;
    const sample = Math.max(.08, size * .26);
    const dx = this.heightAt(x + sample, z, y);
    const dz = this.heightAt(x, z + sample, y);
    if (!Number.isFinite(dx) || !Number.isFinite(dz)) return;
    const normal = new THREE.Vector3(y - dx, sample, y - dz).normalize();
    if (normal.y < .75) return;
    const rotation = new THREE.Quaternion().setFromUnitVectors(this.up, normal);
    rotation.multiply(this.transform.quaternion.setFromEuler(this.euler.set(-Math.PI / 2, 0, -angle)));
    if (this.marks.length >= MAX_MARKS) {
      const firstDrop = this.marks.findIndex(m => !m.pool);
      this.marks.splice(Math.max(0, firstDrop), 1);
    }
    this.marks.push({ x, y: y + .026, z, rotation, pool, size, born, until: born + (pool ? 39 : 22) });
  }

  draw(time) {
    if (!Number.isFinite(time)) return;
    let live = 0;
    for (const p of this.settling) {
      if (time < p.at) { this.settling[live++] = p; continue; }
      if (time > p.at + 1.5 || (p.body && p.body.state !== 'down')) continue;
      const x = (p.body?.x ?? p.x) + .17 * Math.cos(p.heading);
      const z = (p.body?.z ?? p.z) + .17 * Math.sin(p.heading);
      this.stain(x, this.heightAt(x, z, p.y), z, p.heading, .89 + .33 * this.random(), p.at, true);
    }
    this.settling.length = live;
    live = 0;
    for (const p of this.drops) {
      const age = time - p.born;
      if (p.until <= time || age < 0) continue;
      // Solve linear drag and gravity analytically. Bisection finds the contact
      // point even for a fast droplet that crossed grade between two frames.
      const terminal = 9.81 / p.drag;
      const position = t => {
        const interval = -Math.expm1(-p.drag * t) / p.drag;
        return this.transform.position.set(p.x + p.vx * interval,
          p.y + (p.vy + terminal) * interval - terminal * t, p.z + p.vz * interval);
      };
      const pos = position(age);
      let floor = this.heightAt(pos.x, pos.z, p.y);
      if (Number.isFinite(floor) && pos.y <= floor + .012) {
        if (p.mark && this.level === 'full') {
          let lo = 0, hi = age;
          for (let i = 0; i < 6; i++) {
            const mid = (lo + hi) / 2;
            position(mid);
            floor = this.heightAt(pos.x, pos.z, p.y);
            if (Number.isFinite(floor) && pos.y <= floor + .012) hi = mid;
            else lo = mid;
          }
          position(hi);
          this.stain(pos.x, this.heightAt(pos.x, pos.z, p.y), pos.z,
            Math.atan2(p.vz, p.vx), .047 + 5.6 * p.radius, p.born + hi);
        }
        continue;
      }
      const speed = Math.exp(-p.drag * age);
      const direction = this.direction.set(p.vx * speed, (p.vy + terminal) * speed - terminal, p.vz * speed);
      const r = p.radius * Math.min(1, (p.until - time) * 12);
      this.transform.scale.set(.74 * r, r * (1 + direction.length() * .3), .74 * r);
      this.transform.quaternion.setFromUnitVectors(this.up, direction.normalize());
      this.transform.updateMatrix();
      this.droplets.setMatrixAt(live, this.transform.matrix);
      this.color.setRGB(.23 + .26 * p.dark, .006 + .009 * p.dark, .011);
      this.droplets.setColorAt(live, this.color);
      this.drops[live++] = p;
    }
    this.drops.length = this.droplets.count = live;
    if (live) {
      this.droplets.instanceMatrix.needsUpdate = true;
      this.droplets.instanceColor.needsUpdate = true;
    }
    live = 0;
    for (const mark of this.marks) {
      if (mark.until <= time) continue;
      const age = Math.max(0, time - mark.born);
      const growth = mark.pool ? 1 - .84 * Math.exp(-age * .92) : Math.min(1, .52 + age * 8);
      const scale = mark.size * growth * Math.min(1, (mark.until - time) / 4);
      this.transform.position.set(mark.x, mark.y, mark.z);
      this.transform.quaternion.copy(mark.rotation);
      this.transform.scale.set(scale, scale * (mark.pool ? .87 : .6), 1);
      this.transform.updateMatrix();
      this.stains.setMatrixAt(live, this.transform.matrix);
      this.color.setRGB(.083 + .25 * Math.exp(-age * .14), .006, .011);
      this.stains.setColorAt(live, this.color);
      this.marks[live++] = mark;
    }
    this.marks.length = this.stains.count = live;
    if (live) {
      this.stains.instanceMatrix.needsUpdate = true;
      this.stains.instanceColor.needsUpdate = true;
    }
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
