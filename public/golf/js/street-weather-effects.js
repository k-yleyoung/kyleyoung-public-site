import * as THREE from 'three';
import { SURFACE } from './config.js';
import { STREET_LIGHT_GLSL } from './street-lights.js';
import { VEHICLES } from './vehicle.js';
import { HEADLIGHT_GLSL } from './headlight-shader.js';
import { StreetSplashes, splashShader } from './street-splash.js';

const BUDGETS = {
  low: { drops: 620, puffs: 48, sources: 2, range: 34, rate: 18 },
  medium: { drops: 1150, puffs: 96, sources: 3, range: 44, rate: 23 },
  high: { drops: 1920, puffs: 176, sources: 4, range: 54, rate: 28 },
};
const DISPLAY_DENSITY = [1, 0.83, 0.62, 0.45];
const FIELD_WIDTH = 40;
const FIELD_HEIGHT = 20;
const MAX_CARS_TO_CHECK = 64;
const SPRAY_ATTRIBUTES = [['aOrigin', 3], ['aVelocity', 3], ['aPuff', 4]];
const RAIN_COLOR = new THREE.Color('#d1e1e8');
const SPRAY_COLOR = new THREE.Color('#c2d3d9');
const clamp = THREE.MathUtils.clamp;
const unit = value => Number.isFinite(value) ? clamp(value, 0, 1) : 0;

const PARTICLE_LIGHT_GLSL = /* glsl */ `
varying vec3 vExposure;
#ifdef WEATHER_LIGHTING
uniform float uNight;
${STREET_LIGHT_GLSL}
${HEADLIGHT_GLSL}
vec3 particleLight(vec3 point) {
  vec3 exposure = vec3(mix(1.0, 0.18, uNight));
  if (uHeadlightCount > 0 || uStreetNight > 0.001) {
    vec3 eye = cameraPosition - point;
    vec3 viewer = eye * inversesqrt(max(0.001, dot(eye, eye)));
    vec3 lamps = streetLightAt(point, vec3(0.0, 1.0, 0.0)) + headlightAt(point, viewer);
    exposure += lamps * mix(0.16, 0.88, uNight);
  }
  return exposure;
}
#else
vec3 particleLight(vec3 point) { return vec3(1.0); }
#endif
`;

function quad(layers = 1) {
  const geometry = new THREE.InstancedBufferGeometry();
  const vertices = [], indices = [];
  for (let layer = 0; layer < layers; layer++) {
    const i = layer * 4;
    vertices.push(-1, -1, layer, 1, -1, layer, -1, 1, layer, 1, 1, layer);
    indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.instanceCount = 0;
  return geometry;
}

function batch(geometry, name, renderOrder, shader, lighting) {
  const material = new THREE.ShaderMaterial({
    ...shader, transparent: true, depthWrite: false,
    defines: lighting?.uStreetNight ? { WEATHER_LIGHTING: 1 } : {},
    uniforms: { ...shader.uniforms, ...lighting },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.renderOrder = renderOrder;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

function rainBatch(capacity, random, lighting) {
  const geometry = quad();
  const seeds = Float32Array.from({ length: capacity * 4 }, random);
  geometry.setAttribute('aDrop', new THREE.InstancedBufferAttribute(seeds, 4));
  return batch(geometry, 'Street rain', 31, {
    uniforms: {
      uFallPhase: { value: 0 }, uDrift: { value: new THREE.Vector2() }, uWind: { value: new THREE.Vector2() },
      uIntensity: { value: 0 }, uLength: { value: 1 }, uColor: { value: RAIN_COLOR.clone() },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aDrop;
      uniform vec2 uDrift, uWind;
      uniform float uFallPhase, uLength, uIntensity;
      varying vec2 vCorner;
      varying float vOpacity;
      ${PARTICLE_LIGHT_GLSL}
      void main() {
        const vec3 field = vec3(${FIELD_WIDTH.toFixed(1)}, ${FIELD_HEIGHT.toFixed(1)}, ${FIELD_WIDTH.toFixed(1)});
        float fall = floor(10.0 + 8.0 * aDrop.w);
        vec3 drift = vec3(uDrift.x, -uFallPhase * fall, uDrift.y);
        // Repeat a world-space cell around the eye, with a fade where the cell wraps.
        vec3 local = mod(aDrop.xyz * field + drift - cameraPosition + 0.5 * field, field) - 0.5 * field;
        vec3 center = (viewMatrix * vec4(cameraPosition + local, 1.0)).xyz;
        vec3 flow = normalize((viewMatrix * vec4(uWind.x, -fall, uWind.y, 0.0)).xyz);
        vec2 across = vec2(flow.y, -flow.x) / max(length(flow.xy), 0.0001);
        float distanceToEye = length(local);
        float fade = smoothstep(2.8, 5.5, distanceToEye) * (1.0 - smoothstep(13.5, 19.7, distanceToEye));
        fade *= 1.0 - smoothstep(8.6, 9.95, abs(local.y));
        vec3 vertex = center + vec3(across, 0.0) * position.x * mix(0.010, 0.021, aDrop.z)
          + flow * position.y * mix(0.13, 0.31, aDrop.w) * uLength;
        vCorner = position.xy;
        vOpacity = uIntensity * fade * mix(0.65, 1.0, aDrop.w) * smoothstep(0.08, 0.40, length(flow.xy));
        vExposure = fade > 0.0 ? particleLight(cameraPosition + local) : vec3(0.0);
        gl_Position = projectionMatrix * vec4(vertex, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec2 vCorner;
      varying float vOpacity;
      varying vec3 vExposure;
      void main() {
        float taper = smoothstep(-1.0, -0.12, vCorner.y) * (1.0 - smoothstep(0.21, 1.0, vCorner.y));
        float edge = 1.0 - smoothstep(0.14, 1.0, abs(vCorner.x));
        float alpha = taper * edge * vOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor * vExposure, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }, lighting);
}

function sprayBatch(capacity, range, lighting) {
  const geometry = quad();
  for (const [name, size] of SPRAY_ATTRIBUTES) {
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size)
      .setUsage(THREE.DynamicDrawUsage));
  }
  return batch(geometry, 'Tire spray', 30, {
    uniforms: {
      uTime: { value: 0 }, uRange: { value: range }, uColor: { value: SPRAY_COLOR.clone() },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOrigin, aVelocity;
      attribute vec4 aPuff;
      uniform float uTime, uRange;
      varying vec2 vCorner;
      varying float vOpacity, vVariation;
      ${PARTICLE_LIGHT_GLSL}
      void main() {
        vCorner = position.xy;
        float age = uTime - aPuff.x;
        float life = aPuff.y;
        float phase = age / max(0.01, life);
        vVariation = aPuff.z * 91.0;
        vOpacity = 0.0;
        if (age < 0.0 || age >= life) {
          vExposure = vec3(0.0);
          gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
          return;
        }
        vec3 p = aOrigin + aVelocity * age;
        p.y = aOrigin.y + max(-0.04, aVelocity.y * age - 3.9 * age * age);
        vec4 center = viewMatrix * vec4(p, 1.0);
        float distanceToEye = length(p - cameraPosition);
        float distanceFade = smoothstep(0.8, 2.6, distanceToEye) * (1.0 - smoothstep(uRange * 0.65, uRange, distanceToEye));
        vec2 travel = (viewMatrix * vec4(aVelocity.x, 0.0, aVelocity.z, 0.0)).xy;
        float travelSize = length(travel);
        vec2 along = travelSize > 0.05 ? travel / travelSize : vec2(0.0, -1.0);
        vec2 across = vec2(along.y, -along.x);
        float width = aPuff.z * 0.9 + age * 0.4;
        float span = aPuff.z * 1.65 + age * 1.35;
        center.xy += across * width * position.x + along * span * position.y;
        vOpacity = distanceFade * aPuff.w * smoothstep(0.0, 0.065, age) * (1.0 - smoothstep(0.1, 1.0, phase));
        vExposure = distanceFade > 0.0 ? particleLight(p) : vec3(0.0);
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec2 vCorner;
      varying float vOpacity, vVariation;
      varying vec3 vExposure;
      void main() {
        float billow = dot(vCorner, vCorner) + 0.1 * sin(6.5 * vCorner.x + vVariation) * cos(7.0 * vCorner.y);
        float body = 1.0 - smoothstep(0.1, 1.0, billow);
        float alpha = vOpacity * body * body;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor * vExposure, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }, lighting);
}

/** A depth-tested rain field and a pooled wake from the nearest moving vehicles. */
export class StreetWeatherEffects {
  constructor(scene, tier, world = null, lighting = null) {
    this.scene = scene;
    this.world = world;
    this.budget = BUDGETS[tier] ?? BUDGETS.medium;
    let seed = 0x563b4d91;
    this.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    this.rain = rainBatch(this.budget.drops, this.random, lighting);
    this.spray = sprayBatch(this.budget.puffs, this.budget.range, lighting);
    const impacts = batch(quad(4), 'Pavement rain impacts', 29,
      splashShader(PARTICLE_LIGHT_GLSL, this.rain.material.uniforms), lighting);
    this.splashes = new StreetSplashes(impacts, world, tier);
    this.rain.add(impacts);
    this.sources = [];
    this.distances = new Float64Array(this.budget.sources);
    this.previousTime = null;
    this.sprayCredit = 0;
    this.clearSpray();
    scene.add(this.spray, this.rain);
  }

  clearSpray() {
    this.nextPuff = 0;
    this.puffCount = 0;
    this.sprayUntil = -Infinity;
    this.spray.visible = false;
    this.spray.geometry.instanceCount = 0;
  }

  /** Intensities are 0–1, wind is m/s, and time is local simulation seconds. */
  update({ camera, time, rain = 0, wetness = 0, snow = 0, windX = 0, windZ = 0, cars = [], vehicle = null,
    graphicsRung = 0, sheltered = false, reducedMotion = false }) {
    const eye = camera?.position;
    const elapsed = this.previousTime === null ? 0 : time - this.previousTime;
    this.previousTime = Number.isFinite(time) ? time : null;
    if (sheltered || !eye || !Number.isFinite(time)) {
      this.rain.visible = false;
      this.rain.geometry.instanceCount = 0;
      this.splashes.clear();
      this.clearSpray();
      this.sprayCredit = 0;
      return;
    }
    if (elapsed < 0 || elapsed > 0.3) {
      this.splashes.clear();
      this.clearSpray();
      this.sprayCredit = 0;
    }
    const dt = clamp(elapsed, 0, 0.085);
    const density = DISPLAY_DENSITY[clamp(Math.trunc(graphicsRung) || 0, 0, DISPLAY_DENSITY.length - 1)];
    const windEast = Number.isFinite(windX) ? clamp(windX, -18, 18) : 0;
    const windSouth = Number.isFinite(windZ) ? clamp(windZ, -18, 18) : 0;
    this.updateRain(unit(rain), dt, windEast, windSouth, density, reducedMotion);
    const dampness = unit(wetness);
    if (reducedMotion || !this.rain.visible || snow > 0.15) this.splashes.clear();
    else this.splashes.update(camera, time, dt, unit(rain), dampness, density);
    if (reducedMotion || dampness <= 0.12) {
      this.sprayCredit = 0;
      this.clearSpray();
      return;
    }
    this.updateSpray(time, dt, eye, cars, vehicle, dampness, windEast, windSouth, density);
  }

  updateRain(rain, dt, windX, windZ, density, reducedMotion) {
    const active = rain > 0.015;
    const count = active ? Math.round(this.budget.drops * (0.25 + 0.75 * rain) * density * (reducedMotion ? 0.18 : 1)) : 0;
    this.rain.geometry.instanceCount = count;
    this.rain.visible = count > 0;
    if (!count) return;
    const u = this.rain.material.uniforms;
    const drift = u.uDrift.value;
    const motion = reducedMotion ? 0.58 : 1;
    u.uWind.value.set(windX * 0.72, windZ * 0.72);
    drift.x = (drift.x + u.uWind.value.x * dt * motion) % FIELD_WIDTH;
    drift.y = (drift.y + u.uWind.value.y * dt * motion) % FIELD_WIDTH;
    // The integer fall speeds wrap by whole multiples of the field height.
    u.uFallPhase.value = (u.uFallPhase.value + dt * motion) % FIELD_HEIGHT;
    u.uIntensity.value = 0.36 * Math.sqrt(rain) * (reducedMotion ? 0.65 : 1);
    u.uLength.value = reducedMotion ? 0.7 : 1;
    if (this.scene.fog?.color) u.uColor.value.copy(RAIN_COLOR).lerp(this.scene.fog.color, 0.21);
  }

  selectCar(car, eye, limit, local) {
    if (!car || car.kind === 'heli' || car.wrecked || !Number.isFinite(car.speed) || Math.abs(car.speed) < 3 ||
        !Number.isFinite(car.heading) || !Number.isFinite(car.x) || !Number.isFinite(car.z)) return;
    const dx = car.x - eye.x, dz = car.z - eye.z;
    const dy = Number.isFinite(car.y) ? car.y - eye.y : 0;
    const distance = dx * dx + dy * dy + dz * dz;
    if (distance >= this.budget.range ** 2) return;
    const score = local ? -1 : distance;
    let i = Math.min(limit, this.sources.length);
    if (i === limit && score >= this.distances[i - 1]) return;
    i = Math.min(i, limit - 1);
    while (i > 0 && score < this.distances[i - 1]) {
      this.distances[i] = this.distances[i - 1];
      this.sources[i] = this.sources[i - 1];
      i--;
    }
    this.distances[i] = score;
    this.sources[i] = car;
  }

  updateSpray(time, dt, eye, cars, vehicle, wetness, windX, windZ, density) {
    const rate = this.budget.rate * density;
    this.sprayCredit = Math.min(2 / rate, this.sprayCredit + dt);
    const pulses = Math.floor(this.sprayCredit * rate);
    if (pulses > 0) {
      this.sprayCredit -= pulses / rate;
      this.sources.length = 0;
      const limit = Math.max(1, Math.round(this.budget.sources * density));
      this.selectCar(vehicle, eye, limit, true);
      for (let i = 0; i < Math.min(cars?.length ?? 0, MAX_CARS_TO_CHECK); i++) {
        if (cars[i] !== vehicle) this.selectCar(cars[i], eye, limit, false);
      }
      const first = this.nextPuff;
      for (let pulse = 0; pulse < pulses; pulse++) {
        const age = this.sprayCredit + (pulses - pulse - 1) / rate;
        for (const car of this.sources) this.emitSpray(car, time, age, wetness, windX, windZ);
      }
      if (this.nextPuff !== first) {
        const geometry = this.spray.geometry;
        for (const [name] of SPRAY_ATTRIBUTES) geometry.getAttribute(name).needsUpdate = true;
        geometry.instanceCount = this.puffCount;
      }
    }
    if (time >= this.sprayUntil) {
      if (this.puffCount) this.clearSpray();
      return;
    }
    const u = this.spray.material.uniforms;
    u.uTime.value = time;
    if (this.scene.fog?.color) u.uColor.value.copy(SPRAY_COLOR).lerp(this.scene.fog.color, 0.27);
    this.spray.visible = this.puffCount > 0;
  }

  emitSpray(car, time, age, wetness, windX, windZ) {
    const spec = VEHICLES[car.kind] ?? VEHICLES.car;
    const speed = Math.abs(car.speed);
    const drive = Math.sign(car.speed);
    const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
    const axle = -drive * (spec.wheelbase * 0.5 + 0.12);
    const track = (car.width ?? spec.width) * 0.41;
    const alpha = clamp((speed - 2) / 13, 0.07, 1) * unit((wetness - 0.12) / 0.65) * 0.28;
    const geometry = this.spray.geometry;
    const origin = geometry.getAttribute('aOrigin'), velocity = geometry.getAttribute('aVelocity'), puff = geometry.getAttribute('aPuff');
    const random = this.random;
    for (let side = -1; side <= 1; side += 2) {
      const trailAge = age + random() * 0.023;
      const trail = axle - car.speed * trailAge;
      const x = car.x + sin * trail + cos * side * track;
      const z = car.z - cos * trail + sin * side * track;
      const surface = this.world?.streetSurfaceAt?.(x, z) ?? this.world?.surfaceAt?.(x, z);
      if (surface !== undefined && surface !== SURFACE.ROAD && surface !== SURFACE.PATH) continue;
      const ground = this.world?.heightAt?.(x, z, car.y) ?? car.y;
      if (!Number.isFinite(ground)) continue;
      const drift = side * (0.38 + random() * 0.76) - (car.lat ?? 0) * 0.14;
      const wake = -drive * (0.76 + speed * 0.105 + random() * 0.6);
      const i = this.nextPuff;
      origin.setXYZ(i, x, ground + 0.07, z);
      velocity.setXYZ(i, sin * wake + cos * drift + windX * 0.19, 0.7 + speed * 0.044 + random() * 0.52,
        -cos * wake + sin * drift + windZ * 0.19);
      const born = time - trailAge;
      const life = 0.36 + random() * 0.44;
      puff.setXYZW(i, born, life, 0.115 + random() * 0.11, alpha * (0.7 + random() * 0.3));
      this.nextPuff = (i + 1) % this.budget.puffs;
      this.puffCount = Math.min(this.puffCount + 1, this.budget.puffs);
      this.sprayUntil = Math.max(this.sprayUntil, born + life);
    }
  }

  dispose() {
    for (const mesh of [this.splashes.mesh, this.rain, this.spray]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
