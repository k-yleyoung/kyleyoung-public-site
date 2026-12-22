// Gunfire effects for free roam: muzzle flash and smoke, tracers, ejected casings, per-surface
// bullet impacts (dust, chips, sparks, splinters, glass, water) with bullet-hole decals, camera
// recoil and shake, crosshair bloom and the gun sounds (combat-audio.js). Blood belongs to
// hit-effects.js. Everything is pooled: one GPU-animated particle batch (the CPU only writes a
// particle when it is born), one decal batch and one casing batch, so a frame costs a uniform
// update plus a few casings in flight.
import * as THREE from 'three';
import { SURFACE } from './config.js';
import { armoryModel, heldPoint, heldArmoryModel, ARMORY_PARTS, partMatrix } from './armory-models.js';
import { CombatAudio } from './combat-audio.js';
import { WEAPONS } from './combat.js';
import { BlastView } from './combat-blast-view.js';
import { RELOAD_STEPS } from './combat-gun-motion.js';
import { CHARGE, listenerBlast } from './combat-blast.js';

/** Particle kinds (the shader switches on these). */
export const FX = Object.freeze({ PUFF: 0, SPARK: 1, CHIP: 2, STAR: 3, FLAME: 4, TRACER: 5, GLINT: 6, DROP: 7 });
const PARTICLES = 1536;
const DECALS = 160;
const CASINGS = 96;
const CASING_LIFE = 60; // spent brass lies where it fell for a minute
const MAGS = 12;
const MAG_LIFE = 45;
/** Rounds between tracers in a rifle-calibre belt or magazine (one in four, as loaded for spotting). */
const TRACER_EVERY = 2;
const TRACER_GUNS = new Set(['rifle', 'compact', 'smg', 'sniper', 'hunting', 'pistol', 'revolver']);
const NO_FLOOR = -1e5;

/**
 * Per weapon: flash size, smoke, casing, recoil (camera rad, gun-arm rad), bloom per shot (rad),
 * shake, hole size, the action cycled after the shot (`pump`/`bolt`: seconds until the casing
 * flies), `dump` (no ejection: the empties come out at the reload) and the tracer's look.
 */
export const GUN_FEEL = Object.freeze({
  pistol: { flash: 0.26, flame: 0.22, smoke: 0.5, casing: 'pistol', kick: 0.03, yaw: 0.008, arm: 0.2, bloom: 0.012, shake: 0.5, hole: 0.1 },
  shotgun: { flash: 0.44, flame: 0.46, smoke: 1, casing: 'shell', kick: 0.075, yaw: 0.014, arm: 0.26, bloom: 0, shake: 1, hole: 0.06, pump: 0.36 },
  rifle: { flash: 0.34, flame: 0.36, smoke: 0.55, casing: 'rifle', kick: 0.013, yaw: 0.006, arm: 0.075, bloom: 0.0055, shake: 0.42, hole: 0.09 },
  revolver: { flash: 0.34, flame: 0.32, smoke: 0.75, casing: 'magnum', kick: 0.052, yaw: 0.012, arm: 0.3, bloom: 0.018, shake: 0.75, hole: 0.11, dump: true, gap: true },
  smg: { flash: 0.22, flame: 0.2, smoke: 0.4, casing: 'pistol', kick: 0.011, yaw: 0.009, arm: 0.07, bloom: 0.0065, shake: 0.3, hole: 0.1, tracer: [340, 5] },
  compact: { flash: 0.46, flame: 0.5, smoke: 0.6, casing: 'rifle', kick: 0.015, yaw: 0.008, arm: 0.08, bloom: 0.007, shake: 0.5, hole: 0.09 },
  rimfire: { flash: 0.12, flame: 0.08, smoke: 0.25, casing: 'rim', kick: 0.006, yaw: 0.003, arm: 0.04, bloom: 0.003, shake: 0.12, hole: 0.06, tracer: [330, 4] },
  hunting: { flash: 0.4, flame: 0.42, smoke: 0.8, casing: 'long', kick: 0.06, yaw: 0.01, arm: 0.2, bloom: 0, shake: 0.9, hole: 0.1, bolt: 0.5, tracer: [800, 12] },
  sniper: { flash: 0.42, flame: 0.3, smoke: 0.9, casing: 'long', kick: 0.055, yaw: 0.008, arm: 0.18, bloom: 0, shake: 0.95, hole: 0.11, bolt: 0.55, brake: true, tracer: [820, 14] },
  doublebarrel: { flash: 0.48, flame: 0.5, smoke: 1.1, casing: 'shell', kick: 0.085, yaw: 0.016, arm: 0.3, bloom: 0.01, shake: 1.1, hole: 0.06, dump: true },
});
/** Tracer speed (m/s, slowed to be seen) and streak length (m) when GUN_FEEL gives none. */
const TRACER = { pistol: [330, 5], shotgun: [380, 5], rifle: [720, 9], revolver: [340, 5], compact: [700, 9], doublebarrel: [380, 5] };
const pelletsOf = (weapon) => (WEAPONS[weapon]?.pellets ?? 1) > 1;
const BLOOM_MAX = 0.035;

/** Casing shapes: radius, length (m), colour. */
// Drawn about 1.6 times life size so spent brass still reads from the third-person camera.
const CASING_KINDS = {
  pistol: { r: 0.0078, len: 0.03, color: 0xe0b050 },
  rifle: { r: 0.0072, len: 0.066, color: 0xd8a848 },
  shell: { r: 0.015, len: 0.095, color: 0xa3261e },
  magnum: { r: 0.0074, len: 0.042, color: 0xe2b656 },
  rim: { r: 0.0048, len: 0.018, color: 0xd9b25a },
  long: { r: 0.0084, len: 0.1, color: 0xd6a646 },
};

/** Impact looks per material: dust colour, chip colour, sparks, decal tint. */
const MATERIALS = {
  asphalt: { dust: [0.47, 0.46, 0.44], chip: [0.2, 0.2, 0.21], sparks: 0.35, hole: [0.58, 0.57, 0.55], puffs: 3 },
  concrete: { dust: [0.7, 0.68, 0.63], chip: [0.55, 0.53, 0.5], sparks: 0.3, hole: [1.15, 1.12, 1.05], puffs: 3 },
  brick: { dust: [0.66, 0.46, 0.36], chip: [0.52, 0.27, 0.19], sparks: 0.15, hole: [1.05, 0.75, 0.62], puffs: 3 },
  siding: { dust: [0.78, 0.77, 0.74], chip: [0.88, 0.87, 0.84], sparks: 0, hole: [0.85, 0.74, 0.58], puffs: 2, splinters: [0.74, 0.6, 0.42] },
  bark: { dust: [0.5, 0.4, 0.3], chip: [0.42, 0.3, 0.2], sparks: 0, hole: [0.95, 0.78, 0.55], puffs: 2, splinters: [0.82, 0.68, 0.48] },
  grass: { dust: [0.42, 0.34, 0.24], chip: [0.27, 0.2, 0.13], sparks: 0, hole: [0.32, 0.25, 0.18], puffs: 3, green: true },
  dirt: { dust: [0.5, 0.4, 0.28], chip: [0.32, 0.24, 0.16], sparks: 0, hole: [0.38, 0.29, 0.2], puffs: 3 },
  sand: { dust: [0.8, 0.72, 0.55], chip: [0.7, 0.62, 0.45], sparks: 0, hole: [0.75, 0.66, 0.5], puffs: 4 },
  water: { water: true },
  metal: { metal: true, dust: [0.35, 0.35, 0.36] },
  glass: { glass: true },
  flesh: { flesh: true },
  plaster: { dust: [0.84, 0.82, 0.78], chip: [0.86, 0.84, 0.8], sparks: 0, hole: [1.05, 1.02, 0.96], puffs: 3 },
};
// The dust, chip and splinter colours above are as seen (sRGB); the particle shader works in linear light.
for (const look of Object.values(MATERIALS)) {
  for (const key of ['dust', 'chip', 'splinters']) if (look[key]) look[key] = look[key].map((c) => Math.pow(c, 2.2));
}
export const IMPACT_MATERIALS = Object.freeze(Object.keys(MATERIALS));

const WOOD_KINDS = new Set(['house', 'garage', 'shed', 'carport', 'pavilion']);
const finite = (...v) => v.every(Number.isFinite);

/**
 * What a bullet struck in the world and which way the surface faces. Pure apart from the world
 * queries. `surface` is combat.js's hint ('ground' | 'building' | 'trunk').
 * @returns {{material: string, normal: number[], point: number[]}}
 */
export function impactSurface(world, point, dir, surface) {
  let [x, y, z] = point;
  const d = dir;
  if (surface === 'trunk' && world.treesNear) {
    let best = null, bd = Infinity;
    for (const n of world.treesNear(x, z, 2)) {
      const dist = Math.hypot(world.trees[n * 5] - x, world.trees[n * 5 + 1] - z);
      if (dist < bd) { bd = dist; best = n; }
    }
    if (best != null) {
      const nx = x - world.trees[best * 5], nz = z - world.trees[best * 5 + 1], l = Math.hypot(nx, nz) || 1;
      return { material: 'bark', normal: [nx / l, 0, nz / l], point };
    }
    return { material: 'bark', normal: [-d[0], 0, -d[2]], point };
  }
  const b = surface !== 'ground' && world.buildingAt ? world.buildingAt(x, z) : null;
  if (b && Array.isArray(b.poly)) {
    const roof = world.roofHeightAt ? world.roofHeightAt(x, z) : Infinity;
    const wood = WOOD_KINDS.has(b.kind);
    if (y > roof - 0.3) return { material: wood ? 'asphalt' : 'concrete', normal: [0, 1, 0], point };
    // Nearest footprint edge, its outward normal turned to face the shooter.
    let best = Infinity, normal = [-d[0], 0, -d[2]];
    const poly = b.poly;
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
      const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
      if (!(l2 > 1e-9)) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2));
      const dist = Math.hypot(ax + ex * t - x, az + ez * t - z);
      if (dist < best) {
        best = dist;
        const l = Math.sqrt(l2);
        normal = [ez / l, 0, -ex / l];
      }
    }
    if (normal[0] * d[0] + normal[2] * d[2] > 0) normal = [-normal[0], 0, -normal[2]];
    return { material: wood ? 'siding' : 'brick', normal, point };
  }
  const water = world.waterAt ? world.waterAt(x, z) : null;
  if (water && water.level > y - 0.02) {
    // The march found the bed under the water: the splash is where the ray met the surface.
    const back = d[1] < -1e-3 ? (water.level - y) / -d[1] : 0;
    return { material: 'water', normal: [0, 1, 0], point: [x - d[0] * back, water.level, z - d[2] * back] };
  }
  const code = world.streetSurfaceAt ? world.streetSurfaceAt(x, z) : world.surfaceAt?.(x, z);
  const n = world.normalAt ? world.normalAt(x, z, 0.3) : [0, 1, 0];
  const material = code === SURFACE.ROAD ? 'asphalt' : code === SURFACE.PATH || code === SURFACE.BUILDING ? 'concrete'
    : code === SURFACE.SAND ? 'sand' : code === SURFACE.WATER ? 'water' : code === SURFACE.OB ? 'dirt' : 'grass';
  return { material, normal: n, point };
}

// ---------- GPU particles ----------

const VERTEX = /* glsl */ `
attribute vec4 aStart, aVel, aSize, aColor, aMisc;
uniform float uNow;
varying vec2 vUv;
varying vec4 vColor;
varying vec3 vInfo;
vec3 travel(float age) {
  float k = aSize.w, g = aSize.z;
  float s = k > 0.001 ? (1.0 - exp(-k * age)) / k : age;
  vec3 p = aStart.xyz + aVel.xyz * s;
  p.y -= k > 0.001 ? g * (age - s) / k : 0.5 * g * age * age;
  p.y = max(p.y, aMisc.z);
  return p;
}
vec4 streak(vec3 A, vec3 B, float width) {
  vec4 a = modelViewMatrix * vec4(A, 1.0);
  vec4 b = modelViewMatrix * vec4(B, 1.0);
  vec2 d = b.xy / max(0.05, -b.z) - a.xy / max(0.05, -a.z);
  float l = length(d);
  vec2 dir = l > 1e-6 ? d / l : vec2(0.0, 1.0);
  vec2 n = vec2(-dir.y, dir.x);
  vec4 p = mix(a, b, position.y * 0.5 + 0.5);
  p.xy += n * position.x * width + dir * position.y * width;
  return p;
}
void main() {
  float age = uNow - aStart.w;
  float life = max(aVel.w, 1e-4);
  float t = age / life;
  float kind = aMisc.x;
  vInfo = vec3(kind, aMisc.y, t);
  vUv = position.xy;
  vColor = aColor;
  if (age < 0.0 || t >= 1.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  float grow = 1.0 - (1.0 - t) * (1.0 - t);
  float size = mix(aSize.x, aSize.y, grow);
  vec4 mv;
  if (kind > 4.5 && kind < 5.5) {
    float speed = max(length(aVel.xyz), 1e-3);
    vec3 d = aVel.xyz / speed;
    float head = min(speed * age, aSize.z);
    float tail = clamp(speed * age - aMisc.w, 0.0, aSize.z);
    mv = streak(aStart.xyz + d * tail, aStart.xyz + d * head, aSize.x);
  } else if (kind > 3.5 && kind < 4.5) {
    mv = streak(aStart.xyz, aStart.xyz + aVel.xyz * aMisc.w * (0.75 + 0.5 * grow), size);
  } else if (kind > 0.5 && kind < 1.5) {
    vec3 p = travel(age);
    vec3 q = travel(max(0.0, age - aMisc.w));
    mv = streak(q, p, size);
  } else {
    vec3 p = travel(age);
    mv = modelViewMatrix * vec4(p, 1.0);
    float spin = aMisc.y * 6.2831 + age * (aMisc.y - 0.5) * (kind > 1.5 ? 14.0 : 1.6);
    vec2 c = vec2(cos(spin), sin(spin));
    vec2 o = position.xy * vec2(kind > 1.5 && kind < 2.5 ? aMisc.w : 1.0, 1.0);
    mv.xy += vec2(o.x * c.x - o.y * c.y, o.x * c.y + o.y * c.x) * size;
  }
  gl_Position = projectionMatrix * mv;
}
`;

const FRAGMENT = /* glsl */ `
uniform float uLight;
varying vec2 vUv;
varying vec4 vColor;
varying vec3 vInfo;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main() {
  float kind = vInfo.x, seed = vInfo.y, t = vInfo.z;
  float r = length(vUv);
  vec3 col = vColor.rgb;
  float a = vColor.a;
  float add = 0.0;
  if (kind < 0.5) {
    vec2 q = vUv * 1.7 + seed * 23.0;
    float n = noise(q) * 0.6 + noise(q * 2.3 + 4.0) * 0.4;
    float shape = 1.0 - smoothstep(0.3, 1.0, r + (n - 0.5) * 0.55);
    a *= shape * smoothstep(0.0, 0.07, t) * pow(1.0 - t, 1.6);
    col *= uLight * (0.86 + 0.28 * n);
  } else if (kind < 1.5) {
    float across = 1.0 - abs(vUv.x);
    float hot = (1.0 - t);
    a = across * across * smoothstep(1.0, 0.6, abs(vUv.y)) * hot;
    col = mix(vec3(1.0, 0.93, 0.7), vec3(1.0, 0.42, 0.08), t) * (1.6 + 1.6 * hot);
    add = 1.0;
  } else if (kind < 2.5) {
    vec2 p = abs(vUv);
    float edge = max(p.x + p.y * 0.55, p.y + p.x * 0.35) + 0.25 * hash(floor(vUv * 3.0) + seed);
    a *= step(edge, 0.95) * (1.0 - smoothstep(0.82, 1.0, t));
    col *= uLight * (0.72 + 0.5 * hash(vec2(seed, 3.1)));
  } else if (kind < 3.5) {
    float ang = atan(vUv.y, vUv.x);
    float petals = pow(0.5 + 0.5 * cos(ang * 5.0 + seed * 6.28), 4.0) * 0.6 + pow(0.5 + 0.5 * cos(ang * 9.0 - seed * 9.0), 6.0) * 0.4;
    float star = 1.0 - smoothstep(0.12, 0.25 + 0.75 * petals, r);
    float core = exp(-r * r * 14.0);
    float fade = 1.0 - t;
    a = (star * 0.9 + core) * fade;
    col = mix(vec3(1.0, 0.55, 0.16), vec3(1.0, 0.92, 0.72), core) * (1.4 + 2.2 * core);
    add = 1.0;
  } else if (kind < 4.5) {
    float along = vUv.y * 0.5 + 0.5;
    float width = (1.0 - along * 0.85) * (0.35 + 0.65 * sin(min(1.0, along * 2.6) * 1.5708));
    float flick = 0.75 + 0.25 * noise(vec2(along * 7.0, seed * 31.0));
    float flame = (1.0 - smoothstep(width * 0.45, width, abs(vUv.x))) * smoothstep(1.0, 0.55, along) * flick;
    a = flame * (1.0 - t);
    col = mix(vec3(1.0, 0.88, 0.6), vec3(1.0, 0.4, 0.08), along) * 2.6;
    add = 1.0;
  } else if (kind < 5.5) {
    float along = vUv.y * 0.5 + 0.5;
    a = exp(-vUv.x * vUv.x * 5.0) * along * along * vColor.a;
    col = vec3(1.0, 0.86, 0.6) * 2.2;
    add = 1.0;
  } else if (kind < 6.5) {
    vec2 p = abs(vUv);
    float shard = step(p.x * 1.7 + p.y, 1.0);
    float twinkle = pow(0.5 + 0.5 * sin(t * 40.0 + seed * 50.0), 8.0);
    a *= shard * (1.0 - smoothstep(0.8, 1.0, t));
    col = col * uLight * (0.7 + 2.2 * twinkle);
    add = 0.35;
  } else {
    a *= (1.0 - smoothstep(0.55, 1.0, r)) * (1.0 - smoothstep(0.75, 1.0, t));
    col *= uLight;
  }
  if (a < 0.003) discard;
  vec3 outc = linearToOutputTexel(vec4(col, 1.0)).rgb;
  gl_FragColor = vec4(outc * a, a * (1.0 - add));
}
`;

/** One pooled batch of GPU-animated particles; the CPU writes each particle once, when it is born. */
export class CombatParticles {
  constructor(capacity = PARTICLES) {
    this.capacity = capacity;
    this.next = 0;
    this.until = -Infinity;
    this.dirtyFrom = Infinity;
    this.dirtyTo = -1;
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.attrs = ['aStart', 'aVel', 'aSize', 'aColor', 'aMisc'].map((name) => {
      const attr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, attr);
      return attr;
    });
    // Born "never": every slot starts dead.
    for (let i = 0; i < capacity; i++) this.attrs[0].array[i * 4 + 3] = -1e9;
    geometry.instanceCount = capacity;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: { uNow: { value: 0 }, uLight: { value: 1 } },
      transparent: true, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'Gunfire particles';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  /** Spawn one particle. `extra`: streak seconds (spark), length (flame, tracer) or aspect (chip). */
  emit(kind, x, y, z, vx, vy, vz, time, life, size0, size1, gravity, drag, r, g, b, a, seed, floor = NO_FLOOR, extra = 1) {
    if (!finite(x, y, z, vx, vy, vz, time, life)) return;
    const i = this.next;
    this.next = (i + 1) % this.capacity;
    const [s, v, z4, c, m] = this.attrs;
    const k = i * 4;
    s.array[k] = x; s.array[k + 1] = y; s.array[k + 2] = z; s.array[k + 3] = time;
    v.array[k] = vx; v.array[k + 1] = vy; v.array[k + 2] = vz; v.array[k + 3] = life;
    z4.array[k] = size0; z4.array[k + 1] = size1; z4.array[k + 2] = gravity; z4.array[k + 3] = drag;
    c.array[k] = r; c.array[k + 1] = g; c.array[k + 2] = b; c.array[k + 3] = a;
    m.array[k] = kind; m.array[k + 1] = seed; m.array[k + 2] = floor; m.array[k + 3] = extra;
    if (i < this.dirtyFrom) this.dirtyFrom = i;
    if (i > this.dirtyTo) this.dirtyTo = i;
    if (time + life > this.until) this.until = time + life;
  }

  update(time, light = 1) {
    this.material.uniforms.uNow.value = time;
    this.material.uniforms.uLight.value = light;
    if (this.dirtyTo >= this.dirtyFrom) {
      for (const attr of this.attrs) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(this.dirtyFrom * 4, (this.dirtyTo - this.dirtyFrom + 1) * 4);
        attr.needsUpdate = true;
      }
      this.dirtyFrom = Infinity;
      this.dirtyTo = -1;
    }
    this.mesh.visible = time < this.until;
  }

  clear() {
    for (let i = 0; i < this.capacity; i++) this.attrs[0].array[i * 4 + 3] = -1e9;
    this.dirtyFrom = 0;
    this.dirtyTo = this.capacity - 1;
    this.until = -Infinity;
  }

  /** Particles alive at `time` (tests and debugging). */
  alive(time) {
    let n = 0;
    const s = this.attrs[0].array, v = this.attrs[1].array;
    for (let i = 0; i < this.capacity; i++) if (time >= s[i * 4 + 3] && time < s[i * 4 + 3] + v[i * 4 + 3]) n++;
    return n;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

// ---------- bullet-hole decals ----------

function holeTexture() {
  const side = 64;
  const px = new Uint8Array(side * side * 4);
  const rays = Array.from({ length: 9 }, (_, i) => [i * 0.698 + Math.sin(i * 3.7) * 0.3, 0.55 + 0.35 * Math.abs(Math.sin(i * 5.3))]);
  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      const x = (col + 0.5) / side * 2 - 1, y = (row + 0.5) / side * 2 - 1;
      const r = Math.hypot(x, y), ang = Math.atan2(y, x);
      const edge = 0.62 + 0.09 * Math.sin(ang * 5 + 1) + 0.06 * Math.sin(ang * 11) + 0.04 * Math.cos(ang * 23);
      let crack = 0;
      for (const [ra, len] of rays) {
        const da = Math.abs(Math.atan2(Math.sin(ang - ra), Math.cos(ang - ra)));
        if (r < len && da < 0.07 * (1 - r / len)) crack = Math.max(crack, 1 - r / len);
      }
      const hole = 1 - Math.min(1, Math.max(0, (r - 0.24) * 22));
      const scorch = Math.max(0, 1 - r / 0.5);
      const ring = r < edge ? 1 : 0;
      const shade = hole > 0.5 ? 0.04 : 1 - 0.7 * scorch ** 1.3 - 0.4 * crack;
      const alpha = Math.max(hole, ring * (0.55 + 0.45 * (1 - r / edge)), crack * 0.9);
      const v = Math.round(255 * Math.max(0, Math.min(1, shade)));
      px.set([v, v, v, Math.round(255 * Math.min(1, alpha))], (row * side + col) * 4);
    }
  }
  const tex = new THREE.DataTexture(px, side, side);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// ---------- the effects ----------

const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _c = new THREE.Color();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const Z = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);

export class CombatFx {
  /**
   * @param {THREE.Object3D} parent outdoor parent (the combat group)
   * @param {{world?: object, floorAt?: (x: number, z: number, y?: number) => number|null,
   *   sound?: () => object|null, random?: () => number}} opts
   */
  constructor(parent, { world = null, floorAt = null, sound = null, random = Math.random } = {}) {
    this.world = world;
    this.floorAt = floorAt ?? ((x, z) => world?.heightAt?.(x, z) ?? 0);
    this.random = random;
    this.root = new THREE.Group();
    this.root.name = 'Gunfire effects';
    this.home = parent;
    this.spaceKey = 'outdoors';
    this.indoorFloor = null;
    parent.add(this.root);
    this.particles = new CombatParticles();
    this.root.add(this.particles.mesh);
    this.decals = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ map: holeTexture(), transparent: true, depthWrite: false, roughness: 0.9,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), DECALS);
    this.decals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.decals.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DECALS * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
    this.decals.count = 0;
    this.decals.frustumCulled = false;
    this.decals.name = 'Bullet holes';
    this.decalNext = 0;
    this.casingMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.85, roughness: 0.32 }), CASINGS);
    this.casingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.casingMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CASINGS * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
    this.casingMesh.count = 0;
    this.casingMesh.frustumCulled = false;
    this.casingMesh.castShadow = false;
    this.casingMesh.name = 'Spent casings';
    this.casings = [];
    this.root.add(this.decals, this.casingMesh);
    this.rig = null; // the gun and forearm out of a car window (drive-bys), built on first use
    this.audio = new CombatAudio(sound);
    this.pending = [];
    this.scheduled = [];
    this.recoilOwed = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.shake = 0;
    this.shakeAt = -Infinity;
    this.gunKick = 0;
    this.bloom = 0;
    this.last = null;
    this.reload = { weapon: null, at: 0 };
    this.lastWeapon = null;
    this.listener = [0, 0, 0];
    this.quakes = []; // blast shocks on their way to the camera: {at, amp}
    this.lastShot = { weapon: null, time: -Infinity }; // the local gun's last round (slide and bolt motion)
    this.rounds = 0; // rifle-calibre rounds fired here, for a tracer every TRACER_EVERY
    this.heat = 0; // barrel heat: a string of shots leaves a smoke wisp curling off the muzzle
    this.wispAt = -Infinity;
    this.mags = []; // dropped magazines: {weapon, x, y, z, vx, vy, vz, q, w, born, rest}
    this.magPool = {};
    // Made with the rest, so that its shader programs are there before the first grenade (program-warmup.js).
    this.blasts = new BlastView(this.root, { floorAt: (x, z, y) => this.floor(x, z, y), particles: this.particles, random });
  }

  // ---------- events ----------

  /**
   * A shot. `hits` are combat.js fire() pellets (world impacts carry `surface`, targets `kind`
   * and `part`). Local shots wait for draw() to read the held gun's muzzle; remote shots use
   * `origin`. `end` is where the first pellet stopped (or the end of its reach).
   * @param {{weapon: string, origin: number[], dir: number[], end?: number[], hits?: object[], time: number,
   *   local?: boolean, aiming?: boolean, distance?: number, indoor?: object}} shot
   */
  shot(shot) {
    const feel = GUN_FEEL[shot.weapon];
    if (!feel || !Array.isArray(shot.origin) || !Array.isArray(shot.dir) || !finite(...shot.origin, ...shot.dir, shot.time)) return;
    this.pending.push(shot);
    if (this.pending.length > 12) this.pending.shift();
    if (shot.local) {
      // Aimed shots kick less than hip fire, as with a braced stance.
      const brace = shot.aiming ? 0.8 : 1.15;
      this.recoilPitch += feel.kick * brace * (0.85 + 0.3 * this.random());
      this.recoilYaw += feel.yaw * (this.random() * 2 - 1) * brace;
      this.shake = Math.min(1.5, this.shake * Math.exp(-(shot.time - this.shakeAt) * 22) + feel.shake);
      this.shakeAt = shot.time;
      this.gunKick = Math.min(0.42, this.gunKick + feel.arm);
      this.bloom = Math.min(BLOOM_MAX, this.bloom + feel.bloom);
      this.lastShot = { weapon: shot.weapon, time: shot.time };
      this.heat = Math.min(8, this.heat + (pelletsOf(shot.weapon) ? 1.6 : 1) * (0.6 + feel.smoke));
    }
  }

  /** Extra cone (radians) the current bloom adds to the drawn weapon's spread. */
  spread() { return this.bloom; }

  /** The empty click of a dry trigger. */
  dry() { this.audio.dry(); }

  // ---------- spaces ----------

  /**
   * Draw outdoors (parent: the combat group, world floors) or inside an interior (its scene and
   * its own floors). Switching clears every particle, hole and casing.
   */
  space(key, parent, floorAt = null) {
    if (key === this.spaceKey && this.root.parent === parent) return;
    this.spaceKey = key;
    this.indoorFloor = floorAt;
    parent.add(this.root);
    this.clear();
  }

  clear() {
    this.particles.clear();
    this.decals.count = 0;
    this.decalNext = 0;
    this.casings.length = 0;
    this.casingMesh.count = 0;
    this.pending.length = 0;
    this.scheduled.length = 0;
    this.mags.length = 0;
    for (const mesh of Object.values(this.magPool)) mesh.count = 0;
    this.blasts.clear();
    this.heat = 0;
  }

  floor(x, z, y) {
    const f = this.indoorFloor ? this.indoorFloor(x, z) : this.floorAt(x, z, y);
    return Number.isFinite(f) ? f : null;
  }

  // ---------- per frame ----------

  /**
   * Every rendered frame: resolve shots at the held gun, step casings and recoil, animate.
   * @param {number} time roam clock
   * @param {THREE.Camera} camera
   * @param {{cam?: object, held?: {mesh: THREE.InstancedMesh, index: number, weapon: string}|null,
   *   loadout?: object, night?: number, reducedMotion?: boolean, listener?: number[]}} [opts]
   */
  frame(time, camera, { cam = null, held = null, loadout = null, night = 0, reducedMotion = false, listener = null } = {}) {
    if (!Number.isFinite(time)) return;
    const dt = this.last == null ? 0 : Math.max(0, Math.min(0.1, time - this.last));
    this.last = time;
    if (listener) this.listener = listener;
    else if (camera) this.listener = [camera.position.x, camera.position.y, camera.position.z];
    for (const shot of this.pending) this.resolve(shot, held, time);
    this.pending.length = 0;
    this.runScheduled(time, held);
    this.stepCasings(dt, time);
    if (this.mags.length) this.stepMags(dt, time);
    this.stepRecoil(dt, cam, camera, time, reducedMotion);
    if (loadout) this.watchReload(loadout, time, held);
    this.wisp(dt, time, held);
    const light = 1 - 0.68 * Math.max(0, Math.min(1, night ?? 0));
    this.blasts.frame(time, light);
    this.particles.update(time, light);
  }

  /**
   * After a string of shots the hot barrel smokes: a thin wisp curls up off the muzzle for a
   * couple of seconds once the firing stops (the local gun only).
   */
  wisp(dt, time, held) {
    if (!(this.heat > 0)) return;
    this.heat = Math.max(0, this.heat - dt * (0.45 + 0.12 * this.heat));
    const w = this.lastShot.weapon;
    if (this.heat < 1.4 || time - this.lastShot.time < 0.22 || time - this.wispAt < 0.07) return;
    if (!held?.mesh || held.weapon !== w || held.index >= held.mesh.count) return;
    held.mesh.getMatrixAt(held.index, _m);
    const at = heldPoint(w, 'muzzle', _v).applyMatrix4(_m);
    if (!finite(at.x, at.y, at.z)) return;
    this.wispAt = time;
    const rnd = this.random, g = 0.74 + rnd() * 0.08, k = Math.min(1, (this.heat - 1.4) / 3);
    this.particles.emit(FX.PUFF, at.x, at.y + 0.01, at.z, (rnd() - 0.5) * 0.06, 0.18 + rnd() * 0.16, (rnd() - 0.5) * 0.06, time,
      1.4 + rnd() * 1.2, 0.012, 0.1 + 0.08 * rnd(), -0.12, 1.2, g, g, g + 0.02, 0.1 + 0.16 * k, rnd());
  }

  watchReload(l, time, held = null) {
    const w = l.weapon;
    if (w !== this.lastWeapon) {
      if (this.lastWeapon != null && w !== 'fist' && GUN_FEEL[w]) this.audio.draw(w);
      this.lastWeapon = w;
    }
    const reloading = l.reload > 0 && w !== 'fist';
    if (reloading && this.reload.weapon === w && !this.reload.dropped && l.reloadTotal > 0) {
      // The empty magazine falls clear of the well (combat-gun-motion.js RELOAD_STEPS).
      const steps = RELOAD_STEPS[w];
      if (steps?.gone != null && 1 - l.reload / l.reloadTotal >= steps.gone) {
        this.reload.dropped = true;
        if (held?.weapon === w) this.dropMag(w, held, time);
      }
    }
    if (reloading && this.reload.weapon !== w) {
      this.reload = { weapon: w, at: time, until: time + l.reload, dropped: false };
      this.audio.reload(w, l.reload, WEAPONS[w]?.perRound ?? 0);
      // A revolver's empties are punched out of the cylinder, a double's thrown by its extractors.
      if (GUN_FEEL[w]?.dump && held?.weapon === w) {
        const spent = Math.max(0, (WEAPONS[w]?.clip ?? 0) - (l.clip?.[w] ?? 0));
        held.mesh.getMatrixAt(held.index, _m);
        const at = heldPoint(w, 'port', new THREE.Vector3()).applyMatrix4(_m);
        _n.set(0, -1, 0).transformDirection(_m);
        if (finite(at.x, at.y, at.z)) for (let i = 0; i < spent; i++) this.eject(w, null, at, [_n.x, _n.y, _n.z], time + i * 0.01, true);
      }
    } else if (!reloading && this.reload.weapon) {
      // Switched away, or a round-at-a-time reload cut short by firing: silence what is left.
      if (this.reload.weapon !== w || time < this.reload.until - 0.08) this.audio.cancelReload();
      this.reload = { weapon: null, at: 0 };
    }
  }

  stepRecoil(dt, cam, camera, time, reducedMotion) {
    if (cam && Number.isFinite(cam.pitch)) {
      // The kick lands over a couple of frames, then about two thirds of it eases back.
      const kick = this.recoilPitch * Math.min(1, dt * 40);
      const turn = this.recoilYaw * Math.min(1, dt * 40);
      this.recoilPitch -= kick;
      this.recoilYaw -= turn;
      cam.pitch = Math.max(-0.9, Math.min(1.35, cam.pitch - kick));
      if (Number.isFinite(cam.yaw)) cam.yaw += turn;
      this.recoilOwed += kick * 0.68;
      const back = this.recoilOwed * (1 - Math.exp(-dt * 7.5));
      this.recoilOwed -= back;
      cam.pitch = Math.max(-0.9, Math.min(1.35, cam.pitch + back));
    }
    this.gunKick *= Math.exp(-dt * 13);
    if (this.gunKick < 1e-4) this.gunKick = 0;
    this.bloom *= Math.exp(-dt * 3.2);
    if (this.bloom < 1e-5) this.bloom = 0;
    const age = time - this.shakeAt;
    if (camera && !reducedMotion && age >= 0 && age < 0.3 && this.shake > 0) {
      const amp = this.shake * Math.exp(-age * 22);
      camera.rotateX(0.006 * amp * Math.sin(age * 95 + 1));
      camera.rotateZ(0.007 * amp * Math.sin(age * 70));
      camera.rotateY(0.003 * amp * Math.sin(age * 120 + 2));
    }
    // A blast's shock reaches the camera after its travel time and rolls it for most of a second.
    if (this.quakes.length) {
      let live = 0;
      for (const q of this.quakes) {
        const qa = time - q.at;
        if (qa > 1.4 || reducedMotion) continue;
        this.quakes[live++] = q;
        if (qa < 0 || !camera) continue;
        const amp = q.amp * Math.exp(-qa * 3.4) * Math.min(1, 0.35 + qa / 0.03);
        camera.rotateX(0.011 * amp * Math.sin(qa * 36 + q.seed));
        camera.rotateZ(0.013 * amp * Math.sin(qa * 25 + q.seed * 2));
        camera.rotateY(0.005 * amp * Math.sin(qa * 47 + q.seed * 3));
      }
      this.quakes.length = live;
    }
  }

  // ---------- one shot ----------

  muzzleOf(shot, held, out) {
    if (shot.local && held?.mesh && held.weapon === shot.weapon && held.index < held.mesh.count) {
      held.mesh.getMatrixAt(held.index, _m);
      heldPoint(shot.weapon, 'muzzle', out).applyMatrix4(_m);
      if (finite(out.x, out.y, out.z) && out.distanceTo(_v.set(...shot.origin)) < 1.6) return true;
    }
    out.set(shot.origin[0], shot.origin[1], shot.origin[2]);
    return false;
  }

  portOf(weapon, held, out) {
    if (held?.mesh && held.weapon === weapon && held.index < held.mesh.count) {
      held.mesh.getMatrixAt(held.index, _m);
      heldPoint(weapon, 'port', out).applyMatrix4(_m);
      return finite(out.x, out.y, out.z);
    }
    return false;
  }

  resolve(shot, held, time) {
    const feel = GUN_FEEL[shot.weapon];
    const [dx, dy, dz] = shot.dir;
    const muzzle = new THREE.Vector3();
    const atGun = this.muzzleOf(shot, held, muzzle);
    this.flash(muzzle, shot.dir, feel, time, shot.weapon);
    const listen = this.listener;
    const heard = Math.hypot(muzzle.x - listen[0], muzzle.y - listen[1], muzzle.z - listen[2]);
    this.audio.shot(shot.weapon, shot.local ? 0 : heard, { indoor: !!shot.indoor, aiming: !!shot.aiming });
    // Tracers: every TRACER_EVERY-th rifle-calibre round glows; the rest leave only a faint
    // streak in the air (a shotgun shows a few of its pellets).
    const end = shot.end;
    let glow = 0.16;
    if (TRACER_GUNS.has(shot.weapon)) {
      const n = shot.local ? ++this.rounds : Math.floor(this.random() * TRACER_EVERY) + 1;
      if (n % TRACER_EVERY === 0) glow = 1;
    }
    if (Array.isArray(end) && finite(...end)) this.tracer(muzzle, end, time, shot.weapon, glow);
    const hits = Array.isArray(shot.hits) ? shot.hits : [];
    let traced = 0;
    for (const h of hits) {
      if (!Array.isArray(h.point)) continue;
      if (pelletsOf(shot.weapon) && traced < 3 && this.random() < 0.5) { this.tracer(muzzle, h.point, time, shot.weapon, 0.55); traced++; }
    }
    // Impacts.
    let decals = 0;
    for (const h of hits) {
      if (!Array.isArray(h.point) || !finite(...h.point)) continue;
      const pellet = pelletsOf(shot.weapon);
      if (h.surface === 'fixture') {
        // Stopped by a post, sign or mailbox (combat-penetration.js): the fixture's own impact.
        this.impact(h.material ?? 'metal', h.point, [-dx, -dy, -dz], shot.dir, time, pellet ? 0.55 : 1, 0);
      } else if (h.kind === 'world' || h.kind == null) {
        const surf = shot.indoor ? { material: 'plaster', normal: h.normal ?? [-dx, -dy, -dz], point: h.point }
          : impactSurface(this.world, h.point, shot.dir, h.surface);
        this.impact(surf.material, surf.point, surf.normal, shot.dir, time, pellet ? 0.55 : 1, decals++ < 6 ? feel.hole : 0);
      } else if (h.kind === 'vehicle') {
        this.impact(h.part === 'glass' ? 'glass' : 'metal', h.point, [-dx, -dy, -dz], shot.dir, time, pellet ? 0.55 : 1, 0);
      } else {
        this.impactSound('flesh', h.point);
      }
    }
    // A remote shot passing close to the listener cracks past.
    if (!shot.local) {
      const o = shot.origin;
      const t = (listen[0] - o[0]) * dx + (listen[1] - o[1]) * dy + (listen[2] - o[2]) * dz;
      if (t > 8 && (!end || t < Math.hypot(end[0] - o[0], end[1] - o[1], end[2] - o[2]))) {
        const miss = Math.hypot(o[0] + dx * t - listen[0], o[1] + dy * t - listen[1], o[2] + dz * t - listen[2]);
        if (miss < 4) this.audio.whiz(shot.weapon, miss);
      }
    }
    // Casings: at once for self-loaders, on the pump or the bolt for a manual action, and not at
    // all for a revolver or a double-barrel (they come out at the reload).
    if (feel.pump || feel.bolt) {
      this.scheduled.push({ at: time + (feel.pump || feel.bolt), weapon: shot.weapon, local: shot.local, origin: muzzle.toArray(), dir: shot.dir, atGun,
        sound: feel.pump ? 'pump' : 'bolt' });
      if (this.scheduled.length > 8) this.scheduled.shift();
    } else if (!feel.dump) this.eject(shot.weapon, shot.local ? held : null, muzzle, shot.dir, time);
  }

  runScheduled(time, held) {
    let live = 0;
    for (const s of this.scheduled) {
      if (s.at > time) { this.scheduled[live++] = s; continue; }
      if (time - s.at > 0.5) continue;
      const at = _s.set(...s.origin);
      this.eject(s.weapon, s.local ? held : null, at, s.dir, time);
      const listen = this.listener;
      this.audio.pump(Math.hypot(at.x - listen[0], at.y - listen[1], at.z - listen[2]), s.sound);
    }
    this.scheduled.length = live;
  }

  flash(at, dir, feel, time, weapon) {
    const P = this.particles, rnd = this.random;
    const [dx, dy, dz] = dir;
    const seed = rnd();
    const x = at.x + dx * 0.02, y = at.y + dy * 0.02, z = at.z + dz * 0.02;
    // A front star, a side flame along the bore and a burst of incandescent sparks.
    P.emit(FX.STAR, x + dx * feel.flash * 0.25, y + dy * feel.flash * 0.25, z + dz * feel.flash * 0.25, 0, 0, 0, time, 0.05,
      feel.flash * (0.85 + 0.3 * seed), feel.flash * 1.15, 0, 0, 1, 1, 1, 1, seed);
    P.emit(FX.FLAME, x, y, z, dx, dy, dz, time, 0.045, feel.flame * 0.45, feel.flame * 0.55, 0, 0, 1, 1, 1, 1, rnd(), NO_FLOOR, feel.flame * (1 + 0.4 * rnd()));
    if (pelletsOf(weapon) || feel.gap) {
      for (let i = 0; i < 2; i++) {
        P.emit(FX.FLAME, x, y, z, dx + (rnd() - 0.5) * 0.3, dy + (rnd() - 0.5) * 0.3, dz + (rnd() - 0.5) * 0.3, time, 0.05,
          feel.flame * 0.3, feel.flame * 0.4, 0, 0, 1, 1, 1, 1, rnd(), NO_FLOOR, feel.flame * 0.8);
      }
    }
    if (feel.brake) {
      // A muzzle brake throws its flash and gas out to the sides.
      const h = Math.hypot(dx, dz) || 1;
      for (const side of [-1, 1]) {
        const sx = (-dz / h) * side, sz = (dx / h) * side;
        P.emit(FX.FLAME, x, y, z, sx, 0.05, sz, time, 0.05, feel.flame * 0.6, feel.flame * 0.8, 0, 0, 1, 1, 1, 1, rnd(), NO_FLOOR, feel.flame * 1.3);
        for (let i = 0; i < 2; i++) {
          const g = 0.66 + rnd() * 0.08;
          P.emit(FX.PUFF, x, y, z, sx * (2 + rnd() * 2), 0.2 + rnd() * 0.3, sz * (2 + rnd() * 2), time, 1 + rnd(), 0.06, 0.5, -0.15, 2.6, g, g, g, 0.3, rnd());
        }
      }
    }
    const sparks = pelletsOf(weapon) ? 10 : 5;
    for (let i = 0; i < sparks; i++) {
      const s = 7 + rnd() * 12;
      P.emit(FX.SPARK, x, y, z, (dx + (rnd() - 0.5) * 0.5) * s, (dy + (rnd() - 0.5) * 0.5) * s + 0.5, (dz + (rnd() - 0.5) * 0.5) * s,
        time, 0.07 + rnd() * 0.08, 0.0045, 0.004, 9.8, 2.6, 1, 0.86 + rnd() * 0.14, 0.45 + rnd() * 0.35, 1, rnd(), NO_FLOOR, 0.028);
    }
    // Smoke: a quick dense puff at the muzzle, then a slow drifting wisp.
    const smoke = feel.smoke;
    const puffs = pelletsOf(weapon) || feel.brake ? 4 : 3;
    for (let i = 0; i < puffs; i++) {
      const s = (0.6 + rnd() * 1.6) * (1 + i * 0.4);
      const g = 0.62 + rnd() * 0.1;
      P.emit(FX.PUFF, x + dx * 0.05 * i, y + dy * 0.05 * i, z + dz * 0.05 * i,
        dx * s + (rnd() - 0.5) * 0.3, dy * s + 0.12 + rnd() * 0.2, dz * s + (rnd() - 0.5) * 0.3,
        time, (0.7 + rnd() * 0.9) * (0.6 + 0.4 * smoke), 0.04 * (1 + smoke), (0.22 + 0.2 * rnd()) * (0.6 + 0.6 * smoke),
        -0.18, 2.4, g, g, g + 0.02, 0.2 + 0.16 * smoke, rnd());
    }
  }

  tracer(from, to, time, weapon, alpha = 1) {
    const dx = to[0] - from.x, dy = to[1] - from.y, dz = to[2] - from.z;
    const dist = Math.hypot(dx, dy, dz);
    if (!(dist > 1.2)) return;
    const [speed, streak] = GUN_FEEL[weapon]?.tracer ?? TRACER[weapon] ?? [400, 5];
    const len = Math.min(dist, streak);
    this.particles.emit(FX.TRACER, from.x, from.y, from.z, dx / dist * speed, dy / dist * speed, dz / dist * speed, time,
      (dist + len) / speed, alpha > 0.9 ? 0.02 : 0.012, 0.012, dist, 0, 1, 1, 1, 0.55 * alpha, this.random(), NO_FLOOR, len);
  }

  eject(weapon, held, muzzle, dir, time, spill = false) {
    const kind = CASING_KINDS[GUN_FEEL[weapon]?.casing];
    if (!kind) return;
    const port = new THREE.Vector3();
    const hx = Math.hypot(dir[0], dir[2]) || 1;
    const fx = dir[0] / hx, fz = dir[2] / hx;
    // Right of the bore: (-fz, fx) in plan for a shooter facing (fx, fz).
    const rx = -fz, rz = fx;
    if (!this.portOf(weapon, held, port)) port.set(muzzle.x - fx * 0.32 + rx * 0.03, muzzle.y + 0.02, muzzle.z - fz * 0.32 + rz * 0.03);
    const rnd = this.random;
    // A reload's empties fall out of the open cylinder or breech instead of flying clear.
    const side = spill ? (rnd() - 0.5) * 0.6 : 1.2 + rnd() * 1.1, up = spill ? rnd() * 0.4 : 1.3 + rnd() * 1.0, back = spill ? 0.3 + rnd() * 0.3 : 0.2 + rnd() * 0.5;
    if (this.casings.length >= CASINGS) this.casings.shift();
    const floor = this.floor(port.x, port.z, port.y);
    this.casings.push({ x: port.x, y: port.y, z: port.z, vx: rx * side - fx * back, vy: up, vz: rz * side - fz * back,
      rx: rnd() * 6, ry: rnd() * 6, rz: rnd() * 6, wx: (rnd() - 0.5) * 40, wy: (rnd() - 0.5) * 30, wz: (rnd() - 0.5) * 40,
      kind, born: time, rest: false, bounces: 0, floor: floor ?? port.y - 1.4, color: kind.color });
  }

  /** The empty magazine let go of at a reload: it falls from the well, tumbles and lies where it lands. */
  dropMag(weapon, held, time) {
    const part = ARMORY_PARTS[weapon]?.find((p) => p.name === 'mag');
    if (!part || !held?.mesh || held.index >= held.mesh.count) return;
    let pool = this.magPool[weapon];
    if (!pool) {
      const geometry = heldArmoryModel(part.key);
      geometry.computeBoundingBox();
      const centre = geometry.boundingBox.getCenter(new THREE.Vector3());
      geometry.translate(-centre.x, -centre.y, -centre.z);
      pool = this.magPool[weapon] = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }), MAGS);
      pool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      pool.count = 0;
      pool.frustumCulled = false;
      pool.castShadow = true;
      pool.name = `dropped-${weapon}-magazines`;
      pool.userData.centre = centre;
      this.root.add(pool);
    }
    // Where the magazine is as it clears the well: the gun's matrix, the part's travel, the geometry's centre.
    held.mesh.getMatrixAt(held.index, _m);
    _m.multiply(partMatrix(part, 0.5, _m2));
    _v.copy(pool.userData.centre).applyMatrix4(_m);
    _m.decompose(_x, _q, _s);
    if (!finite(_v.x, _v.y, _v.z)) return;
    const down = _y.set(0, -1, 0);
    if (this.mags.length >= MAGS * 2) this.mags.shift();
    const rnd = this.random;
    this.mags.push({ weapon, x: _v.x, y: _v.y, z: _v.z, vx: down.x + (rnd() - 0.5) * 0.4, vy: -0.6, vz: down.z + (rnd() - 0.5) * 0.4,
      q: _q.clone(), spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), w: 3 + rnd() * 5,
      born: time, rest: false, bounces: 0, r: 0.025 });
  }

  stepMags(dt, time) {
    const listen = this.listener;
    let live = 0;
    for (const g of this.mags) {
      if (time - g.born > MAG_LIFE) continue;
      this.mags[live++] = g;
      if (g.rest || !(dt > 0)) continue;
      g.vy -= 9.81 * dt;
      g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
      g.q.premultiply(_q2.setFromAxisAngle(g.spin, g.w * dt));
      const floor = this.floor(g.x, g.z, g.y + 0.3);
      if (floor != null && g.y <= floor + g.r) {
        g.y = floor + g.r;
        if (g.bounces === 0) this.audio.magDrop(Math.hypot(g.x - listen[0], g.y - listen[1], g.z - listen[2]));
        g.bounces++;
        g.vy = Math.abs(g.vy) * 0.25; g.vx *= 0.4; g.vz *= 0.4; g.w *= 0.4;
        if (g.vy < 0.3 || g.bounces > 2) {
          // Settle flat on its side.
          g.rest = true;
          _e.setFromQuaternion(g.q, 'YXZ');
          g.q.setFromEuler(_e.set(0, _e.y, Math.PI / 2, 'YXZ'));
        }
      }
    }
    this.mags.length = live;
    const n = {};
    for (const g of this.mags) {
      const pool = this.magPool[g.weapon];
      if (!pool) continue;
      const i = n[g.weapon] = n[g.weapon] ?? 0;
      if (i >= MAGS) continue;
      const k = Math.max(0.01, Math.min(1, (MAG_LIFE - (time - g.born)) / 1.5)); // shrinks away, like the casings
      pool.setMatrixAt(i, _m.compose(_v.set(g.x, g.y, g.z), g.q, _s.set(k, k, k)));
      n[g.weapon] = i + 1;
    }
    for (const [weapon, pool] of Object.entries(this.magPool)) {
      pool.count = n[weapon] ?? 0;
      if (pool.count) pool.instanceMatrix.needsUpdate = true;
    }
  }

  stepCasings(dt, time) {
    const list = this.casings;
    let live = 0;
    for (const c of list) {
      if (time - c.born > CASING_LIFE) continue;
      if (!c.rest && dt > 0) {
        c.vy -= 9.81 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        c.rx += c.wx * dt; c.ry += c.wy * dt; c.rz += c.wz * dt;
        const floor = this.floor(c.x, c.z, c.y + 0.3) ?? c.floor;
        c.floor = floor;
        const lie = floor + c.kind.r;
        if (c.y <= lie) {
          c.y = lie;
          const impact = -c.vy;
          if (impact > 0.6 && c.bounces < 4) {
            const listen = this.listener;
            this.audio.casing(c.kind === CASING_KINDS.shell, Math.hypot(c.x - listen[0], c.y - listen[1], c.z - listen[2]), Math.min(1, impact / 4));
          }
          c.vy = impact * 0.34;
          c.vx *= 0.4; c.vz *= 0.4;
          c.wx *= 0.5; c.wy *= 0.6; c.wz *= 0.5;
          c.bounces++;
          if (c.vy < 0.35 || c.bounces > 5) {
            c.rest = true;
            c.rx = Math.PI / 2;
            c.rz = 0;
          }
        }
      }
      list[live++] = c;
    }
    list.length = live;
    const mesh = this.casingMesh;
    for (let i = 0; i < live; i++) {
      const c = list[i];
      const fade = Math.min(1, (CASING_LIFE - (time - c.born)) * 2);
      _q.setFromEuler(_e.set(c.rx, c.ry, c.rz, 'YXZ'));
      _m.compose(_v.set(c.x, c.y, c.z), _q, _s.set(c.kind.r * fade, c.kind.len * fade, c.kind.r * fade));
      mesh.setMatrixAt(i, _m);
      mesh.setColorAt(i, _c.setHex(c.color));
    }
    mesh.count = live;
    if (live) {
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, live * 16);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.clearUpdateRanges();
      mesh.instanceColor.addUpdateRange(0, live * 3);
      mesh.instanceColor.needsUpdate = true;
    }
  }

  impactSound(material, point) {
    const listen = this.listener;
    const d = Math.hypot(point[0] - listen[0], point[1] - listen[1], point[2] - listen[2]);
    if (d < 45) this.audio.impact(material, d);
  }

  /**
   * One bullet impact: dust, chips, sparks, splinters, glass or a splash, plus a bullet hole.
   * `scale` shrinks it for shotgun pellets; `hole` is the decal size (0: none).
   */
  impact(material, point, normal, dir, time, scale = 1, hole = 0) {
    const look = MATERIALS[material] ?? MATERIALS.concrete;
    const P = this.particles, rnd = this.random;
    let [nx, ny, nz] = normal;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const [dx, dy, dz] = dir;
    // Debris leaves along the normal, leaning toward the ricochet direction.
    const dn = dx * nx + dy * ny + dz * nz;
    let ex = nx + 0.55 * (dx - 2 * dn * nx), ey = ny + 0.55 * (dy - 2 * dn * ny), ez = nz + 0.55 * (dz - 2 * dn * nz);
    const el = Math.hypot(ex, ey, ez) || 1;
    ex /= el; ey /= el; ez /= el;
    const [px, py, pz] = point;
    const floorY = this.floor(px, pz, py + 0.2) ?? py - 2;
    const x = px + nx * 0.03, y = py + ny * 0.03, z = pz + nz * 0.03;
    const jitter = (s) => (rnd() - 0.5) * s;
    this.impactSound(material, point);
    if (look.water) {
      for (let i = 0; i < Math.round(14 * scale); i++) {
        const s = 2.5 + rnd() * 3.5;
        P.emit(FX.DROP, x, y, z, jitter(1.6), s, jitter(1.6), time, 0.5 + rnd() * 0.4, 0.018, 0.012, 9.8, 0.4,
          0.82, 0.86, 0.88, 0.85, rnd(), floorY - 0.05);
      }
      P.emit(FX.PUFF, x, y + 0.1, z, 0, 1.2, 0, time, 0.7, 0.08 * scale, 0.42 * scale, 0.8, 2.5, 0.88, 0.9, 0.92, 0.45, rnd());
      return;
    }
    if (look.flesh) return;
    if (look.metal) {
      const n = Math.round((9 + rnd() * 6) * scale);
      for (let i = 0; i < n; i++) {
        const s = 3 + rnd() * 8;
        P.emit(FX.SPARK, x, y, z, (ex + jitter(1.4)) * s, (ey + jitter(1.4)) * s + 1, (ez + jitter(1.4)) * s, time,
          0.12 + rnd() * 0.3, 0.007, 0.004, 9.8, 1.2, 1, 1, 1, 1, rnd(), floorY + 0.01, 0.022);
      }
      P.emit(FX.PUFF, x, y, z, ex * 0.6, ey * 0.6 + 0.2, ez * 0.6, time, 0.45, 0.03, 0.2 * scale, -0.1, 3, 0.4, 0.4, 0.42, 0.4, rnd());
      return;
    }
    if (look.glass) {
      const n = Math.round((14 + rnd() * 8) * scale);
      for (let i = 0; i < n; i++) {
        const s = 1 + rnd() * 3;
        P.emit(FX.GLINT, x, y, z, dx * s * 0.8 + jitter(2.4), dy * s * 0.5 + 0.8 + rnd() * 1.5, dz * s * 0.8 + jitter(2.4), time,
          0.7 + rnd() * 0.7, 0.008 + rnd() * 0.012, 0.008, 9.8, 0.8, 0.72, 0.84, 0.86, 0.95, rnd(), floorY + 0.005);
      }
      P.emit(FX.PUFF, x, y, z, dx * 0.8, 0.2, dz * 0.8, time, 0.5, 0.04, 0.3 * scale, -0.05, 3, 0.85, 0.9, 0.92, 0.3, rnd());
      return;
    }
    const [dr, dg, db] = look.dust;
    const puffs = Math.max(1, Math.round(look.puffs * scale));
    const hard = !look.green && material !== 'dirt' && material !== 'sand';
    // Hard surfaces flash where the bullet strikes, readable at a distance.
    if (hard) P.emit(FX.STAR, x, y, z, 0, 0, 0, time, 0.035, 0.07 * (0.6 + 0.4 * scale), 0.11 * (0.6 + 0.4 * scale), 0, 0, 1, 1, 1, 1, rnd());
    // A fast jet of powdered material, then slower billowing puffs that drift and settle.
    P.emit(FX.PUFF, x, y, z, ex * 6, ey * 6, ez * 6, time, 0.35, 0.05 * scale, 0.38 * scale, 0, 6, dr, dg, db, 0.9, rnd());
    for (let i = 0; i < puffs; i++) {
      const s = 0.6 + rnd() * 1.9;
      const soil = look.green || material === 'dirt' || material === 'sand';
      P.emit(FX.PUFF, x, y, z, ex * s + jitter(0.7), ey * s + jitter(0.5) + (soil ? 0.6 : 0.15), ez * s + jitter(0.7), time,
        (1.1 + rnd() * 1.1) * (soil ? 0.8 : 1), (0.08 + 0.05 * rnd()) * scale, (0.55 + 0.4 * rnd()) * scale * (soil ? 1.25 : 1),
        soil ? 0.9 : -0.12, 3.2, dr * (0.92 + 0.16 * rnd()), dg * (0.92 + 0.16 * rnd()), db * (0.92 + 0.16 * rnd()),
        0.65 + 0.2 * rnd(), rnd(), floorY);
    }
    const [cr, cg, cb] = look.chip;
    const chips = Math.round((6 + rnd() * 6) * scale);
    for (let i = 0; i < chips; i++) {
      const s = 2 + rnd() * 4.5;
      const green = look.green && rnd() < 0.4;
      P.emit(FX.CHIP, x, y, z, (ex + jitter(1.2)) * s, (ey + jitter(1.2)) * s + (look.green ? 1.5 : 0.4), (ez + jitter(1.2)) * s, time,
        0.7 + rnd() * 0.8, 0.008 + rnd() * 0.014, 0.008, 9.8, 0.4,
        green ? 0.22 : cr, green ? 0.36 : cg, green ? 0.12 : cb, 1, rnd(), floorY + 0.004, 1 + rnd() * 0.6);
    }
    if (look.splinters) {
      const [sr, sg, sb] = look.splinters;
      for (let i = 0; i < Math.round(6 * scale); i++) {
        const s = 2.5 + rnd() * 4;
        P.emit(FX.CHIP, x, y, z, (ex + jitter(0.9)) * s, (ey + jitter(0.9)) * s + 0.6, (ez + jitter(0.9)) * s, time,
          0.8 + rnd() * 0.7, 0.006, 0.006, 9.8, 0.5, sr, sg, sb, 1, rnd(), floorY + 0.004, 3.5 + rnd() * 2.5);
      }
    }
    if (look.sparks && rnd() < look.sparks) {
      for (let i = 0; i < 2 + Math.floor(rnd() * 4); i++) {
        const s = 5 + rnd() * 8;
        P.emit(FX.SPARK, x, y, z, (ex + jitter(1.2)) * s, (ey + jitter(1.2)) * s + 0.8, (ez + jitter(1.2)) * s, time,
          0.12 + rnd() * 0.18, 0.006, 0.004, 9.8, 1.3, 1, 0.82 + rnd() * 0.18, 0.4 + rnd() * 0.4, 1, rnd(), floorY + 0.01, 0.026);
      }
    }
    if (hole > 0) this.hole(px, py, pz, nx, ny, nz, hole * (look.green || material === 'dirt' || material === 'sand' ? 1.5 : 1), look.hole);
  }

  hole(x, y, z, nx, ny, nz, size, tint) {
    const i = this.decalNext;
    this.decalNext = (i + 1) % DECALS;
    _n.set(nx, ny, nz);
    _q.setFromUnitVectors(Z, _n);
    _q2.setFromAxisAngle(Z, this.random() * Math.PI * 2);
    _q.multiply(_q2);
    const s = size * (0.8 + 0.4 * this.random());
    _m.compose(_v.set(x + nx * 0.012, y + ny * 0.012, z + nz * 0.012), _q, _s.set(s, s, 1));
    this.decals.setMatrixAt(i, _m);
    this.decals.setColorAt(i, _c.setRGB(tint[0], tint[1], tint[2]));
    this.decals.count = Math.max(this.decals.count, i + 1);
    this.decals.instanceMatrix.clearUpdateRanges();
    this.decals.instanceMatrix.needsUpdate = true;
    this.decals.instanceColor.clearUpdateRanges();
    this.decals.instanceColor.needsUpdate = true;
  }

  // ---------- explosions, gas, grenades in flight, blows ----------

  /**
   * A frag going off at `point`: the flash, the fireball and the shock front's shell, the dust
   * skirt and clods (combat-blast-view.js), flames, a ring of dust thrown out along the ground,
   * the first roil of dark smoke, flying earth and fragments and a scorch mark. The bang and the
   * shock through the camera reach the listener at the speed of sound. `column`: false when the
   * fire system's plume carries the smoke that lingers (combat-shockwave.js); this pool's own
   * column otherwise.
   */
  explosion(point, time, { indoor = false, column = true } = {}) {
    if (!Array.isArray(point) || !finite(...point)) return;
    const P = this.particles, rnd = this.random;
    const [x, y0, z] = point;
    const floorY = this.floor(x, z, y0 + 0.5) ?? y0;
    const y = Math.max(y0, floorY + 0.1);
    const ground = indoor ? 'concrete' : this.world ? impactSurface(this.world, [x, floorY, z], [0, -1, 0], 'ground').material : 'dirt';
    this.blasts.blast(point, time, { indoor, ground });
    P.emit(FX.STAR, x, y + 0.4, z, 0, 0, 0, time, 0.09, 2.6, 4.2, 0, 0, 1, 1, 1, 1, rnd());
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2, u = rnd();
      const s = 3 + rnd() * 5;
      P.emit(FX.FLAME, x, y + 0.3, z, Math.cos(a) * s * (1 - u), 1.5 + u * 5, Math.sin(a) * s * (1 - u), time, 0.12 + rnd() * 0.12,
        0.6, 1.3, 0, 4, 1, 1, 1, 1, rnd(), NO_FLOOR, 1.2 + rnd());
    }
    // The ground shock: dust thrown out low in a ring, then rolling slowly.
    const look = MATERIALS[ground]?.dust ? MATERIALS[ground] : MATERIALS.dirt;
    const [dr, dg, db] = look.dust;
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2 + rnd() * 0.2, s = 7 + rnd() * 7;
      P.emit(FX.PUFF, x, y + 0.2, z, Math.cos(a) * s, 0.4 + rnd() * 0.8, Math.sin(a) * s, time, 1.8 + rnd() * 1.6, 0.5, 2.6 + rnd() * 1.2, 0.2, 2.2,
        dr * 0.9, dg * 0.9, db * 0.9, 0.7, rnd(), floorY);
    }
    // The first roil of dark smoke out of the fireball; a lingering column unless the fire plume carries it.
    const roil = column ? 16 : 7;
    for (let i = 0; i < roil; i++) {
      const g = 0.08 + rnd() * 0.12;
      P.emit(FX.PUFF, x + (rnd() - 0.5) * 1.2, y + 0.5 + rnd(), z + (rnd() - 0.5) * 1.2, (rnd() - 0.5) * 1.6, 2.5 + rnd() * 3.5, (rnd() - 0.5) * 1.6,
        time + rnd() * 0.15, column ? 3.5 + rnd() * 3 : 2 + rnd() * 1.5, 0.9, 3.6 + rnd() * 2, -0.35, 0.7, g, g * 0.95, g * 0.9, 0.85, rnd());
    }
    // Earth, grit and fragments.
    const [cr, cg, cb] = (look.chip ?? MATERIALS.dirt.chip);
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2, u = 0.2 + rnd() * 0.8, s = 5 + rnd() * 12;
      P.emit(FX.CHIP, x, y + 0.2, z, Math.cos(a) * s * (1 - u * 0.6), s * u, Math.sin(a) * s * (1 - u * 0.6), time, 1 + rnd() * 1.4,
        0.014 + rnd() * 0.03, 0.012, 9.8, 0.25, cr, cg, cb, 1, rnd(), floorY + 0.004, 1 + rnd());
    }
    for (let i = 0; i < 30; i++) {
      const a = rnd() * Math.PI * 2, s = 14 + rnd() * 22;
      P.emit(FX.SPARK, x, y + 0.3, z, Math.cos(a) * s, 1 + rnd() * 8, Math.sin(a) * s, time, 0.12 + rnd() * 0.22, 0.012, 0.006, 9.8, 0.6,
        1, 1, 1, 1, rnd(), floorY + 0.01, 0.05);
    }
    if (indoor) this.hole(x, floorY + 0.004, z, 0, 1, 0, 2.6, [0.16, 0.14, 0.12]);
    const listen = this.listener;
    const d = Math.hypot(x - listen[0], y - listen[1], z - listen[2]);
    const heard = listenerBlast(d, CHARGE.frag);
    this.audio.boom(d, { ring: heard.ring });
    // The shock shakes the camera when it arrives: hard up close, a tremor a block away.
    if (heard.shake > 0.02) {
      this.quakes.push({ at: time + heard.delay, amp: heard.shake, seed: rnd() * 6 });
      if (this.quakes.length > 6) this.quakes.shift();
    }
  }

  /** Tear gas: pale puffs from a cloud's canister and across its spread, by its size and density. */
  gas(cloud, shape, time, dt) {
    if (!cloud || !(shape?.density > 0) || !(dt > 0)) return;
    const P = this.particles, rnd = this.random;
    cloud.emitDebt = (cloud.emitDebt ?? 0) + dt * (cloud.age < cloud.lasts ? 18 : 5) * shape.density;
    const floorY = this.floor(cloud.x, cloud.z, cloud.y + 0.5) ?? cloud.y;
    while (cloud.emitDebt >= 1) {
      cloud.emitDebt -= 1;
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * shape.size * 0.8;
      const fresh = rnd() < 0.35;
      const px = fresh ? cloud.x : cloud.x + Math.cos(a) * r, pz = fresh ? cloud.z : cloud.z + Math.sin(a) * r;
      const g = 0.78 + rnd() * 0.1;
      P.emit(FX.PUFF, px, floorY + 0.2 + rnd() * 0.6, pz, fresh ? Math.cos(a) * 1.6 : (rnd() - 0.5) * 0.4, 0.15 + rnd() * 0.35,
        fresh ? Math.sin(a) * 1.6 : (rnd() - 0.5) * 0.4, time, 4 + rnd() * 3, 0.6, 2.8 + rnd() * 1.8, -0.04, 0.5,
        g, g, g * 0.97, 0.5 * shape.density, rnd(), floorY);
    }
  }

  /** Grenades in flight or lying on the ground: {kind, x, y, z, spin, vx, vz}. Pooled meshes. */
  grenades(list) {
    const pool = this.thrownPool ??= {};
    const n = {};
    for (const g of list ?? []) {
      let mesh = pool[g.kind];
      if (!mesh) {
        mesh = pool[g.kind] = new THREE.InstancedMesh(armoryModel(g.kind), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }), 8);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        mesh.name = `thrown-${g.kind}`;
        this.root.add(mesh);
      }
      const i = n[g.kind] = (n[g.kind] ?? 0);
      if (i >= 8) continue;
      _e.set(g.spin ?? 0, Math.atan2(-(g.vz ?? 0), g.vx ?? 1), g.rest ? Math.PI / 2 : 0, 'YZX');
      _q.setFromEuler(_e);
      mesh.setMatrixAt(i, _m.compose(_v.set(g.x, g.y, g.z), _q, _s.set(1, 1, 1)));
      n[g.kind] = i + 1;
    }
    for (const [kind, mesh] of Object.entries(pool)) {
      mesh.count = n[kind] ?? 0;
      if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** A melee blow landing (flesh, or the surface it struck) and the swing's sound. */
  blow(weapon, point, hit, time) {
    const listen = this.listener;
    const d = Array.isArray(point) ? Math.hypot(point[0] - listen[0], point[1] - listen[1], point[2] - listen[2]) : 0;
    this.audio.effect('whoosh', 0, weapon === 'bat' ? 0.55 : 0.4);
    if (!hit) return;
    this.audio.effect(weapon === 'knife' ? 'impact-flesh' : weapon === 'crowbar' ? 'clang' : 'thud', d, weapon === 'knife' ? 0.45 : 0.6);
    const t = Number.isFinite(time) ? time : this.lastTime;
    const force = weapon === 'bat' || weapon === 'crowbar' ? 0.55 : weapon === 'knife' ? 0.3 : 0.38;
    this.shake = Math.min(1.5, this.shake * Math.exp(-(t - this.shakeAt) * 22) + force);
    this.shakeAt = t;
    if (Array.isArray(point) && (weapon === 'bat' || weapon === 'crowbar' || weapon === 'fist')) {
      const P = this.particles, rnd = this.random;
      for (let i = 0; i < (weapon === 'fist' ? 2 : 4); i++) {
        P.emit(FX.PUFF, point[0], point[1], point[2], (rnd() - 0.5) * 1.4, 0.4 + rnd() * 0.8, (rnd() - 0.5) * 1.4,
          t, 0.25 + rnd() * 0.2, 0.04, 0.18, -0.2, 3, 0.72, 0.7, 0.68, 0.28, rnd());
      }
    }
  }

  // ---------- drive-bys ----------

  /**
   * The shooter's forearm and gun out of a vehicle window, or hidden with null. `pose`: the
   * weapon, the hand (grip) and shoulder positions and the aim yaw/pitch, all in world space.
   * @param {{weapon: string, hand: number[], shoulder: number[], yaw: number, pitch: number}|null} pose
   */
  driveby(pose) {
    if (!pose) { if (this.rig) this.rig.group.visible = false; return; }
    const rig = this.rig ?? this.buildRig();
    const { weapon, hand, shoulder, yaw, pitch } = pose;
    rig.group.visible = true;
    for (const [id, mesh] of Object.entries(rig.guns)) mesh.visible = id === weapon;
    const gun = rig.guns[weapon];
    if (!gun) return;
    // The gun's +X along the aim, +Y up, kicked up by the recoil.
    const kick = this.gunKick * 0.6;
    _x.set(Math.sin(yaw) * Math.cos(pitch + kick), Math.sin(pitch + kick), -Math.cos(yaw) * Math.cos(pitch + kick)).normalize();
    _z.crossVectors(_x, UP).normalize();
    _y.crossVectors(_z, _x);
    _m.makeBasis(_x, _y, _z);
    gun.quaternion.setFromRotationMatrix(_m);
    gun.position.set(hand[0] - _x.x * kick * 0.1, hand[1], hand[2] - _x.z * kick * 0.1);
    // A gloved forearm from just short of the shoulder to the grip.
    _v.set(hand[0], hand[1] - 0.04, hand[2]);
    _n.set(shoulder[0], shoulder[1] - 0.05, shoulder[2]);
    const length = _v.distanceTo(_n);
    rig.arm.position.copy(_v).add(_n).multiplyScalar(0.5);
    rig.arm.quaternion.setFromUnitVectors(UP, _s.copy(_v).sub(_n).normalize());
    rig.arm.scale.set(1, Math.max(0.2, length), 1);
    rig.hand.position.copy(_v);
  }

  buildRig() {
    const group = new THREE.Group();
    group.name = 'Drive-by arm';
    const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 });
    const guns = {};
    for (const id of Object.keys(GUN_FEEL)) {
      guns[id] = new THREE.Mesh(armoryModel(id), metal);
      guns[id].castShadow = false;
      group.add(guns[id]);
    }
    const cloth = new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.9 });
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 1, 8, 1), cloth);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.7 }));
    group.add(arm, hand);
    this.root.add(group);
    this.rig = { group, guns, arm, hand, materials: [metal, cloth, hand.material] };
    return this.rig;
  }

  /** A vehicle's own window shattered by the first shot out of it. */
  shatter(point, dir, time) {
    if (!Array.isArray(point) || !finite(...point)) return;
    this.impact('glass', point, [dir[0], dir[1], dir[2]], dir, time, 1.6, 0);
    this.impact('glass', point, [-dir[0], 0.3, -dir[2]], [-dir[0] * 0.3, -0.2, -dir[2] * 0.3], time, 0.8, 0);
  }

  dispose() {
    if (this.rig) {
      for (const mesh of [...Object.values(this.rig.guns), this.rig.arm, this.rig.hand]) mesh.geometry.dispose();
      for (const m of this.rig.materials) m.dispose();
      this.rig.group.removeFromParent();
      this.rig = null;
    }
    this.particles.dispose();
    this.blasts.dispose();
    for (const mesh of [...Object.values(this.thrownPool ?? {}), ...Object.values(this.magPool)]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    for (const mesh of [this.decals, this.casingMesh]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    this.root.removeFromParent();
    this.audio.dispose();
  }
}

export { CASING_KINDS };
