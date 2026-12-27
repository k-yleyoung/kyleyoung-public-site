import * as THREE from 'three';
import { SURFACE } from './config.js';

export const TIRE_TRAIL_SECONDS = 32;
const SAMPLE_SPACING = 0.36;
const TRIANGLE_CORNERS = [0, 1, 2, 1, 3, 2];
const VERTICES_PER_SLOT = 12;
const clamp01 = (n) => Math.min(1, Math.max(0, n));

function skidStrength(v) {
  const speed = Math.abs(v.speed);
  if (v.wrecked) return 0;
  const launch = Math.max(.89 * (v.launchPull || 0) * clamp01(speed * 1.92), .82 * (v.wheelspin || 0) * clamp01(1 - speed / 12));
  if (speed < 4.8) return launch;
  return Math.max(launch, clamp01(Math.max((Math.abs(v.slip ?? 0) - 0.07) * 3.3, ((v.rearLock ?? 0) - 0.28) * 0.73)) *
    clamp01((speed - 4.8) / 4));
}

/** Where both rear tyres touched: left and right edge of each, and whether it was on pavement. */
const sample = () => ({ id: null, x: 0, z: 0, time: 0, strength: 0, along: 0, points: new Float32Array(12), paved: [false, false] });

/** Fading rubber and snow impressions follow both rear wheels in one bounded batch. */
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
    this.tread = new THREE.BufferAttribute(new Float32Array(vertices), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('aMark', this.marks);
    geometry.setAttribute('aTread', this.tread);
    geometry.setDrawRange(0, 0);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      uniforms: { uTime: { value: 0 }, uSnow: { value: 0 }, uThaw: { value: -1 } },
      vertexShader: /* glsl */ `
        attribute vec3 aMark;
        attribute float aTread;
        varying vec3 vMark;
        varying float vTread;
        void main() {
          vMark = aMark;
          vTread = aTread;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSnow, uThaw;
        varying vec3 vMark;
        varying float vTread;
        void main() {
          float fade = 1.0 - smoothstep(8.0, ${TIRE_TRAIL_SECONDS.toFixed(1)}, uTime - vMark.x);
          float edge = 1.0 - smoothstep(0.39, 1.0, abs(vMark.y));
          float alpha = vMark.z * fade * edge * 0.48;
          vec3 tint = vec3(0.055, 0.050, 0.044);
          if (vMark.z < 0.) {
            if (uSnow <= 0. || vMark.x < uThaw) discard;
            // Chevron tread, compacted centre and soft white ridges pushed to
            // either side. Smooth out the pattern as it falls below a pixel.
            float x = abs(vMark.y);
            float phase = vTread * 7. - x * .36;
            float detail = 1. - smoothstep(.18, .6, fwidth(phase));
            float groove = smoothstep(.15, .35, abs(fract(phase)-.5));
            float ridge = smoothstep(.57, .84, x) * (.74 + .16 * sin(19. * vTread) + .10 * sin(36. * vTread));
            tint = mix(vec3(.022, .032, .047), vec3(.38, .46, .53), ridge);
            alpha = -vMark.z * fade * uSnow * (1. - smoothstep(.86, 1., x))
              * (.67 + detail * (groove - .5) * .37);
          }
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(tint, alpha);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'Tire trails';
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    /** What sliding tyres raise (wheel-dust.js). */
    this.dust = null;
    this.prior = null;
    this.samples = [sample(), sample()]; // the last one and the next, taking turns
  }

  observe(v, time, snow = 0, wetness = 0) {
    const wheels = this.wheels[v.kind];
    const packed = snow > .035 && Math.hypot(v.speed, v.lat ?? 0) > .25;
    // Negative strength tags compacted snow without a second set of meshes.
    const strength = packed ? -(.73 + .27 * skidStrength(v)) : skidStrength(v);
    const slides = wheels?.length > 0 && Math.abs(strength) >= 0.06;
    if (slides && !packed) this.dust?.skid(v, wheels, time, strength, wetness, snow);
    if (!slides || wheels.length !== 2) { // a motorcycle smokes, but draws no pair of lines
      this.prior = null;
      return;
    }
    const prior = this.prior;
    const distance = prior?.id === v.id ? Math.hypot(v.x - prior.x, v.z - prior.z) : Infinity;
    const continuous = distance < 4.0 && time - prior.time < .24 && (prior.strength < 0) === packed;
    const spacing = packed ? Math.min(SAMPLE_SPACING, Math.hypot(v.speed, v.lat ?? 0) * .14) : SAMPLE_SPACING;
    if (continuous && distance < spacing) return;

    const c = Math.cos(v.heading);
    const s = Math.sin(v.heading);
    const next = this.samples[prior === this.samples[0] ? 1 : 0];
    for (let i = 0; i < 2; i++) {
      const wheel = wheels[i];
      const x = v.x + wheel.x * c - wheel.z * s;
      const z = v.z + wheel.x * s + wheel.z * c;
      const surface = this.world.streetSurfaceAt?.(x, z) ?? this.world.surfaceAt(x, z);
      next.paved[i] = surface === SURFACE.ROAD || surface === SURFACE.PATH;
      if (!next.paved[i]) continue;
      const width = packed ? Math.min(.177, wheel.w * .68) : Math.min(0.115, wheel.w * 0.41);
      for (let side = 0; side < 2; side++) {
        const o = i * 6 + side * 3, out = side ? width : -width;
        const px = x + out * c, pz = z + out * s;
        next.points[o] = px; next.points[o + 1] = this.world.heightAt(px, pz, v.y) + 0.082; next.points[o + 2] = pz;
      }
    }
    next.along = continuous && packed ? prior.along + distance : 0;
    next.id = v.id; next.x = v.x; next.z = v.z; next.time = time; next.strength = strength;
    if (continuous && ((next.paved[0] && prior.paved[0]) || (next.paved[1] && prior.paved[1]))) this.write(prior, next, time);
    this.prior = next;
  }

  write(prior, next, time) {
    const offset = this.next * VERTICES_PER_SLOT, { strength } = next;
    for (let wheel = 0; wheel < 2; wheel++) {
      const paved = prior.paved[wheel] && next.paved[wheel];
      for (let i = 0; i < 6; i++) {
        const index = offset + wheel * 6 + i;
        const corner = TRIANGLE_CORNERS[i], from = corner < 2 ? prior : next, o = wheel * 6 + (corner % 2) * 3;
        if (paved) {
          this.positions.setXYZ(index, from.points[o], from.points[o + 1], from.points[o + 2]);
          this.marks.setXYZ(index, time, corner % 2 ? 1 : -1, from.strength);
          if (strength < 0) this.tread.setX(index, from.along);
        } else {
          this.positions.setXYZ(index, 0, 0, 0);
          this.marks.setXYZ(index, time, 0, 0);
        }
      }
    }
    if (strength < 0) {
      this.tread.addUpdateRange(offset, VERTICES_PER_SLOT);
      this.tread.needsUpdate = true;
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

  update(time, snow = 0) {
    this.mesh.visible = time - this.lastMark < TIRE_TRAIL_SECONDS;
    const { uTime, uSnow, uThaw } = this.mesh.material.uniforms;
    uTime.value = time;
    uSnow.value = clamp01(snow);
    if (snow <= .035) uThaw.value = time;
    if (!this.mesh.visible && this.used) {
      this.used = 0;
      this.next = 0;
      this.mesh.geometry.setDrawRange(0, 0);
    }
  }
}
