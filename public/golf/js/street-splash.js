import * as THREE from 'three';
import { SURFACE } from './config.js';
import { NOISE_GLSL } from './terrain.js';

// Hero drops complete the last metre of travel. The large repeating rain field has
// no terrain information. These drops have a fixed world-space landing site and
// use the same wind, tint and local lighting as the rest of the shower.
const LIMIT = { low: 24, medium: 56, high: 96 };
const APPROACH = 0.065;
const LIFE = 0.54;
const PERIOD = LIFE + APPROACH;
const PROBE = 0.20;

// Four quads per hit in one draw. The first is parallel to the road. The others
// follow three water beads, one of which also carries the incoming streak.
export function splashShader(light, rain) {
  return {
    uniforms: {
      uStrikeTime: { value: 0 }, uDamp: { value: 0 }, uFallWind: rain.uWind, uTint: rain.uColor,
    },
    vertexShader: /* glsl */ `
      attribute vec4 aStrike, aLanding;
      uniform float uStrikeTime, uDamp;
      uniform vec2 uFallWind;
      varying vec2 vCorner;
      varying float vLayer, vOpacity, vPhase, vPool;
      ${NOISE_GLSL}
      ${light}
      void main() {
        vec3 hit = aStrike.xyz;
        float age = uStrikeTime - aStrike.w;
        float layer = position.z;
        float seed = aLanding.z;
        float dist = distance(hit, cameraPosition);
        vLayer = layer;
        vCorner = position.xy;
        vPhase = max(age, 0.0) / aLanding.w;
        vPool = 0.0;
        vOpacity = 0.0;
        vExposure = vec3(0.0);
        gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
        if (dist > 13.0 || vPhase >= 1.0 || (age < 0.0 && layer != 1.0)) return;
        float fade = smoothstep(0.65, 1.65, dist) * (1.0 - smoothstep(8.0, 13.0, dist));
        vec4 eye;
        if (layer == 0.0) {
          // Match the two basin frequencies in mat-road, without sampling the
          // pavement or rerunning its expensive material at every fragment.
          float basin = 0.68 * vnoise(hit.xz * vec2(0.23, 0.29) + 3.1) + 0.32 * vnoise(hit.xz * 0.93 + 8.0);
          float fill = 0.20 * basin + 0.62 * smoothstep(0.55, 0.85, basin);
          vPool = smoothstep(0.84, 1.13, fill + 0.50 * uDamp);
          vPool *= 1.0 - smoothstep(0.035, 0.12, length(aLanding.xy));
          float radius = (0.090 + 0.084 * vPool) * (0.78 + 0.22 * seed);
          vec2 offset = vec2(position.x, -position.y) * radius;
          hit.xz += offset;
          hit.y += dot(offset, aLanding.xy);
          eye = viewMatrix * vec4(hit, 1.0);
          vOpacity = mix(0.15, 0.44, vPool) * (1.0 - smoothstep(0.04, 1.0, vPhase));
        } else if (age < 0.0) {
          vec3 velocity = vec3(uFallWind.x, -10.0 - 7.0 * seed, uFallWind.y);
          // Shorten as the head touches down so the streak never goes through the road.
          float span = min(0.021, -age * 2.0);
          hit += velocity * (age + (position.y - 1.0) * 0.5 * span);
          eye = viewMatrix * vec4(hit, 1.0);
          vec2 along = (viewMatrix * vec4(velocity, 0.0)).xy;
          eye.xy += vec2(along.y, -along.x) * position.x * 0.013 / max(length(along), 0.001);
          vOpacity = 0.32 * smoothstep(-0.065, -0.025, age);
        } else {
          float energy = fract(4.61 * seed + 0.377 * layer);
          float rise = (0.61 + 0.67 * energy) * (0.72 + 0.28 * uDamp);
          float lift = age * (rise - 4.905 * age);
          if (lift <= 0.0) return;
          float angle = 6.28318 * seed + layer * 2.0944;
          vec2 offset = age * (vec2(cos(angle), sin(angle)) * (0.28 + 0.28 * energy)
            + uFallWind * (0.016 + 0.038 * age));
          hit.xz += offset;
          hit.y += lift + dot(offset, aLanding.xy);
          eye = viewMatrix * vec4(hit, 1.0);
          eye.xy += position.xy * vec2(0.012, 0.017 + 0.012 * abs(rise - 9.81 * age));
          vOpacity = (0.52 + 0.20 * energy) * smoothstep(0.0, 0.016, lift);
        }
        vOpacity *= fade * uDamp;
        vExposure = particleLight(aStrike.xyz);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vCorner;
      varying float vLayer, vOpacity, vPhase, vPool;
      varying vec3 vExposure;
      uniform vec3 uTint;
      void main() {
        float alpha = vOpacity;
        vec3 tint = uTint * vExposure;
        if (vLayer < 0.5) {
          // An illuminated crest followed by a softer, darker trough. Filter
          // the ring at grazing angles so a receding street doesn't sparkle.
          float r = length(vCorner);
          float radius = 0.07 + 0.82 * vPhase * (1.42 - 0.42 * vPhase);
          float d = r - radius;
          float width = max(0.068, fwidth(r) * 0.65);
          float crest = 1.0 - smoothstep(0.0, width, abs(d));
          float trough = 1.0 - smoothstep(0.0, width, abs(d + 0.15));
          float weight = max(crest, 0.65 * vPool * trough);
          tint *= mix(0.16, 1.0, crest);
          alpha *= weight * (0.068 / width) * (1.0 - smoothstep(0.90, 1.0, r));
        } else {
          alpha *= 1.0 - smoothstep(0.04, 1.0, dot(vCorner, vCorner));
        }
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(tint, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  };
}

export class StreetSplashes {
  constructor(mesh, world, tier) {
    this.mesh = mesh;
    this.world = world;
    this.limit = LIMIT[tier] ?? LIMIT.medium;
    this.direction = new THREE.Vector3();
    // Separate stream so changing droplet quality never changes a car's wake.
    this.seed = 0x629347b5;
    for (const key of ['aStrike', 'aLanding']) {
      mesh.geometry.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(4 * this.limit), 4)
        .setUsage(THREE.DynamicDrawUsage));
    }
    this.clear();
  }

  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 0x100000000;
  }

  clear() {
    this.mesh.visible = false;
    this.mesh.geometry.instanceCount = this.next = this.credit = 0;
    this.until = -Infinity;
  }

  update(camera, time, dt, intensity, wetness, density) {
    if (!this.world?.heightAt || intensity <= 0.015 || wetness <= 0.12) {
      this.clear();
      return;
    }
    // Spend an attempt even if it falls on a lawn. No unbounded search in parks.
    const rate = this.limit * intensity * density / PERIOD;
    this.credit += dt * rate;
    const attempts = Math.floor(this.credit);
    this.credit -= attempts;
    const mesh = this.mesh;
    const first = this.next;
    if (attempts) {
      const dir = this.direction.set(0, 0, -1);
      if (camera.quaternion) dir.applyQuaternion(camera.quaternion);
      const bearing = Math.atan2(dir.x, -dir.z);
      const spread = Math.abs(dir.y) > 0.85 ? Math.PI * 2 : 2.62;
      const eye = camera.position;
      for (let j = 0; j < attempts; j++) {
        const az = bearing + (this.random() - 0.5) * spread;
        const r = 1.6 + this.random() * 10.4;
        this.strike(eye.x + r * Math.sin(az), eye.z - r * Math.cos(az), eye.y,
          time + APPROACH - (this.credit + j) / rate);
      }
    }
    if (first !== this.next) {
      mesh.geometry.attributes.aStrike.needsUpdate = true;
      mesh.geometry.attributes.aLanding.needsUpdate = true;
    }
    if (time >= this.until) {
      mesh.geometry.instanceCount = this.next = 0;
      mesh.visible = false;
      return;
    }
    mesh.material.uniforms.uStrikeTime.value = time;
    mesh.material.uniforms.uDamp.value = wetness;
    mesh.visible = true;
  }

  strike(x, z, eyeY, born) {
    const world = this.world;
    const surface = world.streetSurfaceAt?.(x, z) ?? world.surfaceAt?.(x, z);
    if (surface !== SURFACE.ROAD && surface !== SURFACE.PATH) return;
    const y = world.heightAt(x, z); // Sky-facing bridge deck even above a lower road.
    if (!Number.isFinite(y) || y > eyeY || eyeY - y > 13 || world.buildingAt?.(x, z, true)) return;
    const l = world.heightAt(x - PROBE, z), r = world.heightAt(x + PROBE, z);
    const a = world.heightAt(x, z - PROBE), b = world.heightAt(x, z + PROBE);
    const dx = (r - l) / (2 * PROBE), dz = (b - a) / (2 * PROBE);
    // Reject deck edges, steps and cuts where a single plane would overhang.
    if (!(dx * dx + dz * dz < 0.24 ** 2) ||
        Math.max(Math.abs(l + r - 2 * y), Math.abs(a + b - 2 * y)) > 0.036) return;
    const geometry = this.mesh.geometry;
    const seed = this.random();
    const life = LIFE * (0.76 + 0.24 * this.random());
    // Road ribbons sit 7 cm above terrain, walking slabs about 4 cm.
    geometry.attributes.aStrike.setXYZW(this.next, x, y + (surface === SURFACE.ROAD ? 0.083 : 0.055), z, born);
    geometry.attributes.aLanding.setXYZW(this.next, dx, dz, seed, life);
    this.next = (this.next + 1) % this.limit;
    geometry.instanceCount = Math.min(geometry.instanceCount + 1, this.limit);
    this.until = Math.max(this.until, born + life);
  }
}
