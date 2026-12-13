import * as THREE from 'three';

const COOL = [0.76, 0.86, 1.0];
const WARM = [1.0, 0.54, 0.24];
const LED_REACH = 2.0;
const LED_HEIGHT = 7.65;
const GLOBE_HEIGHT = 3.50;
const BUCKET = 128;

const palette = /* glsl */ `
const vec3 STREET_LED_COLOR = vec3(${COOL.map(v => v.toFixed(2)).join(', ')});
const vec3 STREET_GLOBE_COLOR = vec3(${WARM.map(v => v.toFixed(2)).join(', ')});
`;

// R/G are cool and warm irradiance; B/A carry the corresponding premultiplied head height.
export const STREET_LIGHT_GLSL = /* glsl */ `
uniform sampler2D tStreetLights;
uniform vec4 uStreetLightBounds;
uniform vec2 uStreetLightHeights;
uniform float uStreetNight;
${palette}
vec3 streetLightAt(vec3 point, vec3 normal) {
  if (uStreetNight <= 0.001) return vec3(0.0);
  vec2 uv = (point.xz - uStreetLightBounds.xy) / uStreetLightBounds.zw;
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return vec3(0.0);
  vec4 field = texture2D(tStreetLights, uv);
  if (max(field.r, field.g) <= 0.002) return vec3(0.0);
  vec2 drop = uStreetLightHeights.x + uStreetLightHeights.y * field.ba / max(field.rg, vec2(0.00392)) - point.y;
  vec2 below = smoothstep(vec2(-0.35), vec2(1.28), drop);
  vec2 reach = 1.0 - smoothstep(vec2(11.0, 5.0), vec2(18.0, 9.2), drop);
  vec2 light = field.rg * below * reach;
  float incidence = mix(0.27, 1.0, clamp(normal.y, 0.0, 1.0));
  return (STREET_LED_COLOR * light.r + STREET_GLOBE_COLOR * light.g) * (1.35 * uStreetNight * incidence);
}
`;

// The housing geometry and the lighting both use this exact world-space source.
export function streetLampHead(light, ground) {
  const base = ground(light.x, light.z);
  const warm = light.style === 'globe';
  const fx = Math.sin(light.heading), fz = -Math.cos(light.heading);
  const reach = warm ? 0 : LED_REACH;
  return {
    x: light.x + fx * reach, y: base + (warm ? GLOBE_HEIGHT : LED_HEIGHT), z: light.z + fz * reach,
    fx, fz, base, warm,
  };
}

function lightPools(heads) {
  return heads.map(head => {
    const shift = head.warm ? 0 : 3.8;
    return {
      ...head, x: head.x + head.fx * shift, z: head.z + head.fz * shift,
      along: head.warm ? 10.0 : 20.0, across: head.warm ? 10.0 : 12.8, intensity: head.warm ? 0.69 : 0.95,
    };
  });
}

function stampPool(values, width, height, x0, z0, cell, low, heightSpan, pool, clip = null) {
  const { x, y, z, fx, fz, along, across, intensity, warm } = pool;
  const channel = warm ? 1 : 0;
  const elevation = (y - low) / heightSpan;
  // clip [left, right, top, bottom] (cells) limits the stamp when a patch is redrawn (StreetLights.hide).
  const left = Math.max(clip ? clip[0] : 0, Math.floor((x - along - x0) / cell));
  const right = Math.min(clip ? clip[1] : width, Math.ceil((x + along - x0) / cell));
  const top = Math.max(clip ? clip[2] : 0, Math.floor((z - along - z0) / cell));
  const bottom = Math.min(clip ? clip[3] : height, Math.ceil((z + along - z0) / cell));

  for (let j = top; j < bottom; j++) {
    const dz = z0 + (j + 0.5) * cell - z;
    for (let i = left; i < right; i++) {
      const dx = x0 + (i + 0.5) * cell - x;
      const longitudinal = (fz * dx - fx * dz) / along;
      const transverse = (fx * dx + fz * dz) / across;
      const falloff = 1 - longitudinal * longitudinal - transverse * transverse;
      if (falloff <= 0) continue;
      const source = Math.round(255 * intensity * falloff ** 1.6);
      if (!source) continue;
      const at = (j * width + i) * 4 + channel;
      const sum = values[at] + source;
      values[at] = Math.min(255, sum);
      values[at + 2] = Math.round((values[at + 2] + source * elevation) * values[at] / sum);
    }
  }
}

function lightField(heads, quality) {
  const detail = quality.terrainDetail ?? 1;
  const preferred = detail < 0.8 ? 2.65 : detail < 1.5 ? 1.75 : 1.35;
  const limit = Math.max(16, Math.min(detail < 0.8 ? 1536 : detail < 1.5 ? 2048 : 3072, quality.maxTextureSize ?? 2048));
  const pools = lightPools(heads);
  let low = Infinity, high = -Infinity, minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const p of pools) {
    low = Math.min(low, p.y - 1);
    high = Math.max(high, p.y + 1);
    minX = Math.min(minX, p.x - p.along);
    minZ = Math.min(minZ, p.z - p.along);
    maxX = Math.max(maxX, p.x + p.along);
    maxZ = Math.max(maxZ, p.z + p.along);
  }
  let x0 = 0, z0 = 0, width = 1, height = 1, cell = preferred;
  if (pools.length) {
    cell = Math.max(preferred, Math.max(maxX - minX, maxZ - minZ) / (limit - 4));
    x0 = Math.floor(minX / cell) * cell - cell;
    z0 = Math.floor(minZ / cell) * cell - cell;
    width = Math.ceil((maxX - x0) / cell) + 1;
    height = Math.ceil((maxZ - z0) / cell) + 1;
  }
  const heightSpan = pools.length ? high - low : 1;
  const values = new Uint8Array(width * height * 4);
  for (const pool of pools) stampPool(values, width, height, x0, z0, cell, low, heightSpan, pool);
  const texture = new THREE.DataTexture(values, width, height, THREE.RGBAFormat);
  texture.name = 'streetlamp light field';
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return {
    tStreetLights: { value: texture },
    uStreetLightBounds: { value: new THREE.Vector4(x0, z0, width * cell, height * cell) },
    uStreetLightHeights: { value: new THREE.Vector2(pools.length ? low : 0, heightSpan) },
    uStreetNight: { value: 0 },
  };
}

function glowBatch(capacity, night, range) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const lamps = new THREE.InstancedBufferAttribute(new Float32Array(4 * capacity), 4);
  geometry.setAttribute('aLamp', lamps.setUsage(THREE.DynamicDrawUsage));
  geometry.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    uniforms: { uStreetNight: night, uGlowRange: { value: range } },
    vertexShader: /* glsl */ `
      attribute vec4 aLamp;
      uniform float uGlowRange;
      varying vec2 vLocal;
      varying float vStrength, vWarm;
      void main() {
        vec4 view = viewMatrix * vec4(aLamp.xyz, 1.0);
        float distanceToHead = length(view.xyz);
        float size = mix(0.49, 0.42, aLamp.w) * (1.0 + distanceToHead * 0.010);
        vStrength = (1.0 - smoothstep(uGlowRange * 0.48, uGlowRange, distanceToHead))
          * smoothstep(0.0, 0.7, -view.z);
        vLocal = position.xy;
        vWarm = aLamp.w;
        view.xy += vLocal * size;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uStreetNight;
      varying vec2 vLocal;
      varying float vStrength, vWarm;
      ${palette}
      void main() {
        float r = dot(vLocal, vLocal);
        float falloff = exp(-4.1 * r) * (1.0 - smoothstep(0.66, 1.0, r));
        float alpha = (0.22 * falloff + 0.15 * exp(-23.0 * r)) * vStrength * uStreetNight;
        gl_FragColor = vec4(mix(STREET_LED_COLOR, STREET_GLOBE_COLOR, vWarm), alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'streetlamp halos';
  mesh.frustumCulled = false;
  return { mesh, lamps };
}

const key = (x, z) => x + ',' + z;

export class StreetLights {
  constructor(world, streetItems, quality = {}) {
    const ground = (x, z) => world.heightAt(x, z);
    this.index = new Map();
    const heads = [];
    for (const items of streetItems.values()) for (const item of items) {
      if (item.type !== 'light') continue;
      const head = streetLampHead(item, ground);
      if (!Number.isFinite(head.x + head.y + head.z + head.fx + head.fz)) continue;
      head.px = item.x;
      head.pz = item.z;
      const cell = key(Math.floor(head.x / BUCKET), Math.floor(head.z / BUCKET));
      let lamps = this.index.get(cell);
      if (!lamps) this.index.set(cell, lamps = []);
      lamps.push(head);
      heads.push(head);
    }
    this.uniforms = lightField(heads, quality);
    const detail = quality.terrainDetail ?? 1;
    this.range = detail < 0.8 ? 225 : detail < 1.5 ? 340 : 440;
    this.capacity = Math.min(heads.length, detail < 0.8 ? 40 : 80);
    this.lastX = this.lastZ = Infinity;
    this.group = new THREE.Group();
    this.group.name = 'streetlamp lights';
    this.group.visible = false;
    const batch = glowBatch(this.capacity, this.uniforms.uStreetNight, this.range);
    this.mesh = batch.mesh;
    this.lamps = batch.lamps;
    this.group.add(this.mesh);
  }

  update(x, z, night) {
    this.uniforms.uStreetNight.value = Number.isFinite(night) ? Math.max(0, Math.min(1, night)) : 0;
    this.group.visible = this.capacity > 0 && this.uniforms.uStreetNight.value > 0.001;
    if (!this.group.visible || !Number.isFinite(x + z)) return;
    const dx = x - this.lastX, dz = z - this.lastZ;
    if (dx * dx + dz * dz < 100) return;
    this.lastX = x;
    this.lastZ = z;
    const range = this.range + 11;
    const selected = [];
    for (let j = Math.floor((z - range) / BUCKET); j <= Math.floor((z + range) / BUCKET); j++) {
      for (let i = Math.floor((x - range) / BUCKET); i <= Math.floor((x + range) / BUCKET); i++) {
        const bucket = this.index.get(key(i, j));
        if (!bucket) continue;
        for (const head of bucket) {
          if (head.off) continue;
          const dx = x - head.x, dz = z - head.z;
          const distance2 = dx * dx + dz * dz;
          if (distance2 < range * range) selected.push({ head, distance2 });
        }
      }
    }
    if (selected.length > this.capacity) selected.sort((a, b) => a.distance2 - b.distance2);
    const count = Math.min(selected.length, this.capacity);
    for (let i = 0; i < count; i++) {
      const { x, y, z, warm } = selected[i].head;
      this.lamps.setXYZW(i, x, y - (warm ? 0 : 0.025), z, warm ? 1 : 0);
    }
    this.lamps.needsUpdate = count > 0;
    this.mesh.geometry.instanceCount = count;
  }

  // A lamp post knocked down (destruct-fixtures.js): its halo and the pool of light it casts go out with it.
  // Heads within `radius` of the post at (x, z); show() relights them (no position: every hidden head).
  hide(x, z, radius = 1.5) { return this.switchHeads(x, z, radius, true); }

  show(x, z, radius = 1.5) { return this.switchHeads(x, z, radius, false); }

  switchHeads(x, z, radius, off) {
    const changed = [];
    for (const bucket of this.index.values()) for (const head of bucket) {
      if (!!head.off === off || (x != null && Math.hypot(head.px - x, head.pz - z) > radius)) continue;
      head.off = off;
      changed.push(head);
    }
    if (!changed.length) return 0;
    this.restamp(changed);
    this.lastX = this.lastZ = Infinity;
    return changed.length;
  }

  // Redraw the light field under the changed heads from the lit heads around them.
  restamp(changed) {
    const { tStreetLights, uStreetLightBounds, uStreetLightHeights } = this.uniforms;
    const texture = tStreetLights.value;
    const { data: values, width, height } = texture.image;
    const x0 = uStreetLightBounds.value.x, z0 = uStreetLightBounds.value.y, cell = uStreetLightBounds.value.z / width;
    const low = uStreetLightHeights.value.x, span = uStreetLightHeights.value.y;
    const lit = [];
    for (const bucket of this.index.values()) for (const head of bucket) if (!head.off) lit.push(head);
    const pools = lightPools(lit);
    for (const pool of lightPools(changed)) {
      const clip = [Math.max(0, Math.floor((pool.x - pool.along - x0) / cell)), Math.min(width, Math.ceil((pool.x + pool.along - x0) / cell)),
        Math.max(0, Math.floor((pool.z - pool.along - z0) / cell)), Math.min(height, Math.ceil((pool.z + pool.along - z0) / cell))];
      if (clip[0] >= clip[1] || clip[2] >= clip[3]) continue;
      for (let j = clip[2]; j < clip[3]; j++) values.fill(0, (j * width + clip[0]) * 4, (j * width + clip[1]) * 4);
      for (const other of pools) {
        if (Math.abs(other.x - pool.x) > other.along + pool.along + cell || Math.abs(other.z - pool.z) > other.along + pool.along + cell) continue;
        stampPool(values, width, height, x0, z0, cell, low, span, other, clip);
      }
    }
    texture.needsUpdate = true;
  }

  dispose() {
    this.uniforms.tStreetLights.value.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.group.removeFromParent();
  }
}
