import * as THREE from 'three';

// Two batches for a whole pile-up, including fragments still settling from earlier contacts.
const LIMIT = 96;
function batch(geometry, material) {
  const mesh = new THREE.InstancedMesh(geometry, material, LIMIT);
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // There from the start: a mesh that gets its colours with the first crash needs another shader program then.
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 3), 3).setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

export class CrashEffects {
  constructor(group, heightAt, random = Math.random) {
    this.chips = batch(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .53, metalness: .34 }));
    this.sparks = batch(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.heightAt = heightAt;
    this.random = random;
    this.parts = [];
    this.temp = new THREE.Object3D();
    this.up = new THREE.Vector3(0, 1, 0);
    this.dir = new THREE.Vector3();
    this.color = new THREE.Color();
    group.add(this.chips, this.sparks);
  }

  hit(v, h, time, wetness) {
    const { x, z, nx, nz, material, absorbed, scrape } = h;
    if (![x, z, nx, nz, absorbed, scrape, v.y, time].every(Number.isFinite)) return;
    const r = this.random;
    const wood = material === 'bark' || material === 'timber';
    const tint = wood ? 0x8e6744 : material === 'masonry' ? 0x96928c : 0x728188;
    const sign = Math.sign((v.speed * Math.sin(v.heading) + v.lat * Math.cos(v.heading)) * nz -
      (-v.speed * Math.cos(v.heading) + v.lat * Math.sin(v.heading)) * nx) || 1;
    const hot = !wood && (absorbed > 5.5 || scrape > 5.5);
    const count = Math.min(48, Math.floor(1.8 * absorbed + 1.0 * scrape));
    for (let i = 0; i < count; i++) {
      const spark = hot && r() < .68 * (1 - .6 * wetness);
      const tangent = (2 * r() - 1) * 3 + sign * Math.min(8, scrape) * (spark ? .83 : .36);
      const normal = .45 + r() * Math.min(7, absorbed * .35);
      this.parts.push({
        spark, size: .013 + r() * .034, spin: 10 + r() * 24,
        x: x + nx * .08, y: v.y + .28 + r() * .38, z: z + nz * .08,
        vx: nx * normal + nz * tangent, vy: r() * (spark ? 3.6 : 4.3), vz: nz * normal - nx * tangent,
        tint: r() < .35 ? 0x302e2d : tint, start: time, last: time,
        life: spark ? .14 + r() * .33 : 1.25 + r() * 2.4, bounces: 0,
      });
    }
    if (this.parts.length > LIMIT) this.parts.splice(0, this.parts.length - LIMIT);
  }

  draw(time) {
    const { chips, sparks, temp: o, color } = this;
    chips.count = sparks.count = 0;
    let live = 0;
    for (const p of this.parts) {
      const age = time - p.start;
      const left = 1 - age / p.life;
      if (left <= 0 || age < 0) continue;
      const dt = Math.min(.08, time - p.last);
      p.last = time;
      if (p.bounces < 3) {
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.y += dt * (p.vy - 4.905 * dt);
        p.vy -= 9.81 * dt;
        const floor = this.heightAt(p.x, p.z, p.y);
        if (Number.isFinite(floor) && p.y < floor + .022 && p.vy < 0) {
          p.y = floor + .022;
          p.vy *= -.34;
          p.vx *= .61;
          p.vz *= .61;
          p.bounces++;
        }
      }
      o.position.set(p.x, p.y, p.z);
      const mesh = p.spark ? sparks : chips;
      if (p.spark) {
        this.dir.set(p.vx, p.vy, p.vz);
        o.scale.set(.012 * left, (.06 + .027 * this.dir.length()) * left, .012 * left);
        o.quaternion.setFromUnitVectors(this.up, this.dir.normalize());
        color.setRGB(1, .14 + .76 * left, .06 + .54 * left ** 2);
      } else {
        const size = p.size * Math.min(1, left * 5);
        o.scale.set(size, .35 * size, size * 1.58);
        const angle = p.bounces === 3 ? 0 : age * p.spin;
        o.rotation.set(angle, p.spin, angle * .6);
        color.setHex(p.tint);
      }
      o.updateMatrix();
      mesh.setMatrixAt(mesh.count, o.matrix);
      mesh.setColorAt(mesh.count++, color);
      this.parts[live++] = p;
    }
    this.parts.length = live;
    for (const mesh of [chips, sparks]) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    for (const mesh of [this.sparks, this.chips]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
  }
}
