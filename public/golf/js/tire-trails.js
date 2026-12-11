import * as THREE from 'three';
import { SURFACE } from './config.js';

export const TIRE_TRAIL_SECONDS = 32;
const SAMPLE_SPACING = 0.36;
const TRIANGLE_CORNERS = [0, 1, 2, 1, 3, 2];
const VERTICES_PER_SLOT = 12;
const clamp01 = (n) => Math.min(1, Math.max(0, n));

function skidStrength(v) {
  const speed = Math.abs(v.speed);
  if (speed < 4.8 || v.wrecked) return 0;
  return clamp01(Math.max((Math.abs(v.slip) - 0.07) * 3.3, (v.rearLock - 0.28) * 0.73)) *
    clamp01((speed - 4.8) / 4);
}

/** Fading rubber follows the two actual rear wheels in a single bounded batch. */
export class TireTrails {
  constructor(world, vehicleKinds, capacity = 160) {
    this.world = world;
    this.capacity = capacity;
    this.next = 0;
    this.used = 0;
    this.lastMark = -Infinity;
    this.wheels = {};
    for (const [kind, model] of Object.entries(vehicleKinds)) {
      if (kind === 'cart' || kind === 'heli') continue;
      this.wheels[kind] = model.wheels.filter(wheel => !wheel.front).sort((a, b) => b.z - a.z).slice(0, 2);
    }

    const geometry = new THREE.BufferGeometry();
    const vertices = VERTICES_PER_SLOT * capacity;
    this.positions = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.marks = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('aMark', this.marks);
    geometry.setDrawRange(0, 0);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec3 aMark;
        varying vec3 vMark;
        void main() {
          vMark = aMark;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vMark;
        void main() {
          float fade = 1.0 - smoothstep(8.0, ${TIRE_TRAIL_SECONDS.toFixed(1)}, uTime - vMark.x);
          float edge = 1.0 - smoothstep(0.39, 1.0, abs(vMark.y));
          float alpha = vMark.z * fade * edge * 0.48;
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(0.055, 0.050, 0.044, alpha);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'Tire trails';
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
  }

  observe(v, time) {
    const wheels = this.wheels[v.kind];
    const strength = wheels?.length === 2 ? skidStrength(v) : 0;
    if (strength < 0.06) {
      this.prior = null;
      return;
    }
    const prior = this.prior;
    const distance = prior?.id === v.id ? Math.hypot(v.x - prior.x, v.z - prior.z) : Infinity;
    const continuous = distance < 4.0 && time - prior.time < 0.24;
    if (continuous && distance < SAMPLE_SPACING) return;

    const c = Math.cos(v.heading);
    const s = Math.sin(v.heading);
    const points = wheels.map((wheel) => {
      const x = v.x + wheel.x * c - wheel.z * s;
      const z = v.z + wheel.x * s + wheel.z * c;
      const surface = this.world.streetSurfaceAt?.(x, z) ?? this.world.surfaceAt(x, z);
      if (surface !== SURFACE.ROAD && surface !== SURFACE.PATH) return null;
      const width = Math.min(0.115, wheel.w * 0.41);
      return [-1, 1].map(side => {
        const px = x + side * c * width;
        const pz = z + side * s * width;
        return [px, this.world.heightAt(px, pz, v.y) + 0.082, pz];
      });
    });
    if (continuous && points.some((point, i) => point && prior.points[i])) this.write(prior, points, time, strength);
    this.prior = { id: v.id, x: v.x, z: v.z, time, strength, points };
  }

  write(prior, points, time, strength) {
    const offset = this.next * VERTICES_PER_SLOT;
    for (let wheel = 0; wheel < 2; wheel++) {
      const previous = prior.points[wheel];
      const point = points[wheel];
      const positions = previous && point ? [...previous, ...point] : null;
      for (let i = 0; i < 6; i++) {
        const index = offset + wheel * 6 + i;
        const corner = TRIANGLE_CORNERS[i];
        if (positions) {
          this.positions.setXYZ(index, ...positions[corner]);
          this.marks.setXYZ(index, time, corner % 2 ? 1 : -1, corner < 2 ? prior.strength : strength);
        } else {
          this.positions.setXYZ(index, 0, 0, 0);
          this.marks.setXYZ(index, time, 0, 0);
        }
      }
    }
    for (const attribute of [this.positions, this.marks]) {
      attribute.addUpdateRange(offset * 3, VERTICES_PER_SLOT * 3);
      attribute.needsUpdate = true;
    }
    this.next = (this.next + 1) % this.capacity;
    this.used = Math.min(this.capacity, this.used + 1);
    this.mesh.geometry.setDrawRange(0, this.used * VERTICES_PER_SLOT);
    this.lastMark = time;
  }

  update(time) {
    this.mesh.visible = time - this.lastMark < TIRE_TRAIL_SECONDS;
    this.mesh.material.uniforms.uTime.value = time;
    if (!this.mesh.visible && this.used) {
      this.used = 0;
      this.next = 0;
      this.mesh.geometry.setDrawRange(0, 0);
    }
  }
}
