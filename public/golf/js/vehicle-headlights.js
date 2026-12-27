import * as THREE from 'three';
import { isPedalled } from './bike-designs.js';
import { VEHICLES } from './vehicle.js';
import { brokenLampMask } from './vehicle-impact.js';
import { vehicleHeadlightMounts } from './vehicles-view.js';
import { MAX_VEHICLE_HEADLIGHTS as LIMIT } from './headlight-shader.js';

export { HEADLIGHT_GLSL } from './headlight-shader.js';
const BUDGET = { low: 1, medium: 2, high: LIMIT };
const NEARBY_RANGE = 78;
const NEARBY_FADE = 48;
const LOW = { local: { range: 66, power: 6.4 }, nearby: { range: 52, power: 4.6 }, cart: { range: 33, power: 4.0 } };
const HIGH = { road: { range: 120, power: 8.2 }, cart: { range: 50, power: 5.0 } };
const finite = value => Number.isFinite(value) ? value : 0;
const vectors = () => Array.from({ length: LIMIT }, () => new THREE.Vector4());

/** Reusable world uniforms. A low preset evaluates one pair, medium two and high three. */
export class VehicleHeadlights {
  constructor(dims = VEHICLES) {
    this.dims = dims;
    this.uniforms = {
      uHeadlightCount: { value: 0 },
      uHeadlightOrigin: { value: vectors() },
      uHeadlightAim: { value: vectors() },
      uHeadlightSide: { value: vectors() },
      uHeadlightUp: { value: vectors() },
    };
    this.mounts = new Map();
    const mount = ([left, right]) => ({
      center: new THREE.Vector3((left[0] + right[0]) / 2, (left[1] + right[1]) / 2, (left[2] + right[2]) / 2),
      halfSpacing: (right[0] - left[0]) / 2,
    });
    for (const kind of Object.keys(dims)) {
      const pair = vehicleHeadlightMounts(kind, dims);
      if (pair) this.mounts.set(kind, mount(pair));
    }
    // A truck longer than 11 m (traffic's semis) is drawn as the 19.6 m tractor and trailer.
    const semi = dims.truck && vehicleHeadlightMounts('truck', { ...dims, truck: { ...dims.truck, length: 19.6 } });
    this.semi = semi ? mount(semi) : null;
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
    return v && !v.wrecked && !v.burnt && this.mounts.has(v.kind)
      && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)
      && this.#lost(v) !== 3;
  }

  #lost(v) {
    return brokenLampMask(v, v.maxHealth ?? this.dims[v.kind]?.health) & 3;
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
    const { center, halfSpacing } = (v.kind === 'truck' && v.length > 11 && this.semi) || this.mounts.get(v.kind);
    const { uHeadlightOrigin, uHeadlightAim, uHeadlightSide, uHeadlightUp } = this.uniforms;
    const cart = v.kind === 'cart' || isPedalled(v.kind);
    const profile = high ? (cart ? HIGH.cart : HIGH.road) : cart ? LOW.cart : local ? LOW.local : LOW.nearby;
    this.euler.set(finite(v.pitch), -finite(v.heading), -finite(v.roll));
    const q = this.rotation.setFromEuler(this.euler);
    // A lone surviving lens uses the same projection. Collapse both hot
    // spots onto that mount and halve their combined output, including spill.
    const lost = this.#lost(v);
    const p = this.vector.copy(center);
    if (lost) {
      p.x += lost === 1 ? halfSpacing : -halfSpacing;
      strength *= .5;
    }
    p.applyQuaternion(q);
    uHeadlightOrigin.value[index].set(v.x + p.x, v.y + p.y, v.z + p.z, strength * profile.power);
    p.set(0, 0, -1).applyQuaternion(q);
    uHeadlightAim.value[index].set(p.x, p.y, p.z, profile.range);
    p.set(1, 0, 0).applyQuaternion(q);
    uHeadlightSide.value[index].set(p.x, p.y, p.z, lost ? 0 : halfSpacing);
    p.set(0, 1, 0).applyQuaternion(q);
    uHeadlightUp.value[index].set(p.x, p.y, p.z, Number(high));
  }
}
