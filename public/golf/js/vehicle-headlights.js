import * as THREE from 'three';
import { VEHICLES } from './vehicle.js';
import { vehicleHeadlightMounts } from './vehicles-view.js';

const LIMIT = 3;
const BUDGET = { low: 1, medium: 2, high: LIMIT };
const NEARBY_RANGE = 78;
const NEARBY_FADE = 48;
const LOW = { local: { range: 59, power: 5.6 }, nearby: { range: 48, power: 4.2 }, cart: { range: 31, power: 3.6 } };
const HIGH = { road: { range: 106, power: 6.8 }, cart: { range: 47, power: 4.5 } };
const finite = value => Number.isFinite(value) ? value : 0;
const vectors = () => Array.from({ length: LIMIT }, () => new THREE.Vector4());

// One projection per vehicle. The two lenses share an optical axis and upper cutoff,
// with independent hotspots and a broader wash across the shoulder of the road.
export const HEADLIGHT_GLSL = /* glsl */ `
  uniform int uHeadlightCount;
  uniform vec4 uHeadlightOrigin[${LIMIT}];
  uniform vec4 uHeadlightAim[${LIMIT}];
  uniform vec4 uHeadlightSide[${LIMIT}];
  uniform vec4 uHeadlightUp[${LIMIT}];

  vec3 headlightAt(vec3 point, vec3 normal, float retroreflectivity) {
    if (uHeadlightCount == 0) return vec3(0.0);
    float lightLevel = 0.0;
    for (int i = 0; i < ${LIMIT}; i++) {
      if (i >= uHeadlightCount) break;
      vec3 ray = point - uHeadlightOrigin[i].xyz;
      float range = uHeadlightAim[i].w;
      float along = dot(ray, uHeadlightAim[i].xyz);
      if (along < 0.45 || along >= range) continue;
      float distanceSq = dot(ray, ray);
      if (distanceSq >= range * range) continue;

      float side = dot(ray, uHeadlightSide[i].xyz);
      float halfSpacing = uHeadlightSide[i].w;
      float high = uHeadlightUp[i].w;
      float outerWidth = halfSpacing + 0.55 + along * mix(0.27, 0.195, high);
      if (abs(side) >= outerWidth) continue;
      float up = dot(ray, uHeadlightUp[i].xyz);
      // Low beams stay below eye level on the oncoming side and rise slightly toward the right shoulder.
      float shoulder = smoothstep(0.8, 3.5, side);
      float top = mix(0.035 + along * mix(-0.011, 0.008, shoulder), 0.30 + 0.155 * along, high);
      float feather = 0.08 + mix(0.009, 0.042, high) * along;
      float bottom = -0.16 - 0.29 * along;
      if (up >= top + feather || up <= bottom) continue;
      float heightMask = (1.0 - smoothstep(top - feather * 0.40, top + feather, up))
        * smoothstep(bottom, bottom * 0.55, up);
      float core = 0.19 + along * mix(0.115, 0.075, high);
      float left = 1.0 - smoothstep(core * 0.48, core * 1.9, abs(side + halfSpacing));
      float right = 1.0 - smoothstep(core * 0.48, core * 1.9, abs(side - halfSpacing));
      float spill = 1.0 - smoothstep(outerWidth * 0.55, outerWidth, abs(side));
      float optical = (left + right) * 0.385 + spill * 0.23;

      float invDistance = inversesqrt(distanceSq);
      float facing = max(0.0, -dot(ray, normal) * invDistance);
      // Asphalt scatters light back even at the shallow approach angle from a near-horizontal lamp.
      float diffuse = mix(facing, sqrt(facing), 0.68);
      if (retroreflectivity > 0.0) {
        // Glass beads send a narrow lobe back toward the lamp. A crossing observer sees the diffuse paint.
        float nearLamp = -dot(ray, normalize(cameraPosition - point)) * invDistance;
        diffuse += retroreflectivity * smoothstep(0.982, 0.9992, nearLamp);
      }
      float reach = range * 0.29;
      float fade = smoothstep(0.45, 3.6, along) * (1.0 - smoothstep(0.71 * range, range, along));
      float attenuation = reach * reach / (reach * reach + distanceSq);
      lightLevel += uHeadlightOrigin[i].w * optical * heightMask * diffuse * attenuation * fade;
    }
    return vec3(1.0, 0.91, 0.77) * min(lightLevel, 2.8);
  }

  vec3 headlightAt(vec3 point, vec3 normal) {
    return headlightAt(point, normal, 0.0);
  }
`;

/** Reusable world uniforms. A low preset evaluates one pair, medium two and high three. */
export class VehicleHeadlights {
  constructor(dims = VEHICLES) {
    this.uniforms = {
      uHeadlightCount: { value: 0 },
      uHeadlightOrigin: { value: vectors() },
      uHeadlightAim: { value: vectors() },
      uHeadlightSide: { value: vectors() },
      uHeadlightUp: { value: vectors() },
    };
    this.mounts = new Map();
    for (const kind of Object.keys(dims)) {
      const pair = vehicleHeadlightMounts(kind, dims);
      if (!pair) continue;
      const [left, right] = pair;
      this.mounts.set(kind, {
        center: new THREE.Vector3((left[0] + right[0]) / 2, (left[1] + right[1]) / 2, (left[2] + right[2]) / 2),
        halfSpacing: (right[0] - left[0]) / 2,
      });
    }
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.rotation = new THREE.Quaternion();
    this.vector = new THREE.Vector3();
    this.candidates = new Array(LIMIT);
    this.distances = new Float64Array(LIMIT);
  }

  /**
   * `strength` is the automatic lamp intensity. A manual high beam turns on the local pair.
   * Vehicles use world-space x, y and z at their wheel contact height, matching the chassis.
   */
  update({ camera, vehicle, traffic = [], responders = [], strength = 0, highBeam = false, sheltered = false, tier = 'medium' } = {}) {
    const { uHeadlightCount } = this.uniforms;
    if (sheltered) {
      uHeadlightCount.value = 0;
      return;
    }
    const brightness = THREE.MathUtils.clamp(finite(strength), 0, 1);
    let count = 0;
    if ((highBeam === true || (brightness > 0 && vehicle?.lights !== false)) && this.#roadVehicle(vehicle)) {
      this.#use(count++, vehicle, highBeam === true ? 1 : brightness, highBeam === true, true);
    }
    const budget = Object.hasOwn(BUDGET, tier) ? BUDGET[tier] : BUDGET.medium;
    const remaining = Math.min(LIMIT - 1, budget - count);
    const eye = camera?.position ?? camera ?? vehicle;
    if (brightness > 0 && remaining > 0 && Number.isFinite(eye?.x) && Number.isFinite(eye?.z)) {
      this.candidates.fill(null);
      this.distances.fill(NEARBY_RANGE ** 2);
      for (const npc of traffic) if (npc !== vehicle) this.#consider(npc, eye, remaining);
      for (const responder of responders) {
        const npc = responder?.vehicle ?? responder;
        if (npc !== vehicle) this.#consider(npc, eye, remaining);
      }
      for (let i = 0; i < remaining && this.candidates[i]; i++) {
        const fade = 1 - THREE.MathUtils.smoothstep(Math.sqrt(this.distances[i]), NEARBY_FADE, NEARBY_RANGE);
        this.#use(count++, this.candidates[i], brightness * fade, false, false);
      }
    }
    uHeadlightCount.value = count;
  }

  #roadVehicle(v) {
    return v && !v.wrecked && this.mounts.has(v.kind)
      && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
  }

  #consider(v, eye, remaining) {
    if (!this.#roadVehicle(v) || v.lights === false || this.candidates.includes(v)) return;
    if (Number.isFinite(eye.y) && Math.abs(eye.y - v.y) > 13) return;
    const distanceSq = (v.x - eye.x) ** 2 + (v.z - eye.z) ** 2;
    for (let i = 0; i < remaining; i++) {
      if (distanceSq >= this.distances[i]) continue;
      for (let j = remaining - 1; j > i; j--) {
        this.candidates[j] = this.candidates[j - 1];
        this.distances[j] = this.distances[j - 1];
      }
      this.candidates[i] = v;
      this.distances[i] = distanceSq;
      break;
    }
  }

  #use(index, v, strength, high, local) {
    const { center, halfSpacing } = this.mounts.get(v.kind);
    const { uHeadlightOrigin, uHeadlightAim, uHeadlightSide, uHeadlightUp } = this.uniforms;
    const cart = v.kind === 'cart';
    const profile = high ? (cart ? HIGH.cart : HIGH.road) : cart ? LOW.cart : local ? LOW.local : LOW.nearby;
    this.euler.set(finite(v.pitch), -finite(v.heading), -finite(v.roll));
    const q = this.rotation.setFromEuler(this.euler);
    const p = this.vector.copy(center).applyQuaternion(q);
    uHeadlightOrigin.value[index].set(v.x + p.x, v.y + p.y, v.z + p.z, strength * profile.power);
    p.set(0, 0, -1).applyQuaternion(q);
    uHeadlightAim.value[index].set(p.x, p.y, p.z, profile.range);
    p.set(1, 0, 0).applyQuaternion(q);
    uHeadlightSide.value[index].set(p.x, p.y, p.z, halfSpacing);
    p.set(0, 1, 0).applyQuaternion(q);
    uHeadlightUp.value[index].set(p.x, p.y, p.z, Number(high));
  }
}
