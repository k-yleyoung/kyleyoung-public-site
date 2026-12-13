// What a grenade blast looks like beyond the particles (combat-fx.js explosion): a boiling
// fireball that cools into soot, the shock front's pale shell, the dust skirt the wave drives
// out along the ground, clods of earth thrown out on arcs that trail dust, a scorch mark that
// stays, and the shattered panes of the windows the wave broke. Pooled meshes, created once;
// a frame with nothing going on writes nothing.
import * as THREE from 'three';

const BALLS = 3;
const SCORCHES = 16;
const PANES = 48;
const CLODS = 40;
const SCORCH_LIFE = 240;

const finite = (...v) => v.every(Number.isFinite);

const BALL_VERTEX = /* glsl */ `
uniform float uAge;
uniform float uSeed;
varying vec3 vN;
varying vec3 vView;
varying vec3 vPos;
varying float vNoise;
float wave(vec3 p) { return sin(p.x * 1.7 + uSeed) * sin(p.y * 2.3 + uSeed * 1.3) * sin(p.z * 1.9 + uSeed * 0.7); }
float fbm(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * wave(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
void main() {
  // Lumpy cauliflower billows that roll upward, the top swelling as it rises.
  float f = fbm(position * 3.1 + vec3(0.0, -uAge * 6.0, uAge * 2.0));
  vNoise = f;
  vec3 p = position * (1.0 + 0.5 * f);
  p.y += max(0.0, position.y) * 0.35 * min(uAge * 2.0, 1.0);
  vPos = position * 2.2 + vec3(uSeed, uSeed * 0.37, 0.0);
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const BALL_FRAGMENT = /* glsl */ `
uniform float uHeat;
uniform float uAlpha;
uniform float uLight;
uniform float uAge;
varying vec3 vN;
varying vec3 vView;
varying vec3 vPos;
varying float vNoise;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  float facing = abs(dot(normalize(vN), normalize(vView)));
  vec3 q = vPos + vec3(0.0, -uAge * 3.0, 0.0);
  float n = 0.55 * noise(q) + 0.3 * noise(q * 2.3) + 0.15 * noise(q * 5.1);
  // Ragged billowing edge instead of a smooth sphere.
  float body = facing + (n - 0.5) * 0.9 + vNoise * 0.25;
  if (body < 0.16) discard;
  // Temperature: hottest in the core seen face-on, broken up by the turbulence, cooling with age.
  float t = uHeat * (0.25 + 0.85 * facing) + (n - 0.5) * 0.8 * min(uHeat, 1.0);
  vec3 soot = mix(vec3(0.07, 0.06, 0.055), vec3(0.24, 0.21, 0.18), n * (0.4 + 0.6 * facing)) * uLight;
  vec3 col = mix(soot, vec3(0.5, 0.07, 0.01), smoothstep(0.12, 0.32, t));
  col = mix(col, vec3(1.0, 0.34, 0.04), smoothstep(0.3, 0.58, t));
  col = mix(col, vec3(1.0, 0.68, 0.22), smoothstep(0.55, 0.88, t));
  col = mix(col, vec3(1.0, 0.95, 0.82), smoothstep(0.9, 1.35, t));
  float emiss = smoothstep(0.18, 0.6, t);
  col *= 1.0 + 2.2 * emiss;
  float a = uAlpha * smoothstep(0.16, 0.42, body);
  if (a < 0.004) discard;
  gl_FragColor = vec4(linearToOutputTexel(vec4(col, 1.0)).rgb * a, a * (1.0 - 0.3 * emiss));
}
`;

const RING_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const SKIRT_FRAGMENT = /* glsl */ `
uniform float uAge;
uniform float uSeed;
uniform vec3 uColor;
uniform float uLight;
varying vec2 vUv;
void main() {
  float r = length(vUv);
  float ang = atan(vUv.y, vUv.x);
  float lumpy = 0.75 + 0.25 * sin(ang * 7.0 + uSeed * 6.0) * sin(ang * 13.0 - uSeed * 3.0);
  float edge = smoothstep(0.45, 0.92, r) * (1.0 - smoothstep(0.92, 1.0, r));
  float inner = (1.0 - smoothstep(0.0, 0.9, r)) * 0.35;
  float a = (edge + inner) * lumpy * (1.0 - smoothstep(0.25, 1.0, uAge)) * 0.85;
  if (a < 0.004) discard;
  vec3 col = uColor * uLight * (0.85 + 0.3 * lumpy);
  gl_FragColor = vec4(linearToOutputTexel(vec4(col, 1.0)).rgb * a, a);
}
`;

const SHELL_FRAGMENT = /* glsl */ `
uniform float uAge;
varying vec3 vN;
varying vec3 vView;
void main() {
  float rim = 1.0 - abs(dot(normalize(vN), normalize(vView)));
  // A faint heat-haze rim: the wave front is felt more than seen.
  float a = pow(rim, 5.0) * (1.0 - uAge) * 0.16;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vec3(0.95, 0.93, 0.88) * a, a * 0.35);
}
`;

const SHELL_VERTEX = /* glsl */ `
varying vec3 vN;
varying vec3 vView;
void main() {
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

function premultiplied(extra = {}) {
  return {
    transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, ...extra,
  };
}

/** A scorch: a black core, a brown burn fading out in streaks thrown outward, flecks round it. */
function scorchTexture(size = 128) {
  const data = new Uint8Array(size * size * 4);
  let s = 0x9e3779b9;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const rays = Array.from({ length: 48 }, () => 0.45 + rnd() * 0.55);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size * 2 - 1, v = (y + 0.5) / size * 2 - 1;
      const r = Math.hypot(u, v);
      const a = (Math.atan2(v, u) / (Math.PI * 2) + 1) % 1;
      const k = a * rays.length, i = Math.floor(k), f = k - i;
      const reach = rays[i % rays.length] * (1 - f) + rays[(i + 1) % rays.length] * f;
      const core = 1 - Math.min(1, Math.max(0, (r - 0.08) / 0.3));
      const streak = Math.max(0, 1 - r / reach) ** 0.8;
      const fleck = r > 0.3 && r < 1 && rnd() < 0.05 * (1 - r) ? 0.6 : 0;
      const alpha = Math.min(1, core + streak * 0.85 + fleck);
      const o = (y * size + x) * 4;
      const dark = Math.min(1, core * 1.2);
      data[o] = Math.round(26 + (1 - dark) * 34);
      data[o + 1] = Math.round(22 + (1 - dark) * 24);
      data[o + 2] = Math.round(19 + (1 - dark) * 14);
      data[o + 3] = Math.round(255 * alpha * (r < 1 ? 1 : 0));
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** A broken pane: dark room behind, jagged shards still in the frame, a few cracks. */
function paneTexture(size = 128) {
  const data = new Uint8Array(size * size * 4);
  let s = 0x2545f491;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  // Shards: a jagged depth in from each edge that varies along it.
  const teeth = (n) => Array.from({ length: n }, () => 0.02 + rnd() ** 2 * 0.3);
  const edges = [teeth(14), teeth(14), teeth(10), teeth(10)];
  const at = (arr, t) => { const k = t * (arr.length - 1), i = Math.floor(k), f = k - i; return arr[i] * (1 - f) + arr[Math.min(arr.length - 1, i + 1)] * f; };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size, v = (y + 0.5) / size;
      const shard = u < at(edges[0], v) || 1 - u < at(edges[1], v) || v < at(edges[2], u) || 1 - v < at(edges[3], u);
      const o = (y * size + x) * 4;
      if (shard) {
        const g = 150 + rnd() * 60;
        data[o] = g * 0.82; data[o + 1] = g * 0.9; data[o + 2] = g; data[o + 3] = 120;
      } else {
        const dark = 10 + rnd() * 8;
        data[o] = dark; data[o + 1] = dark; data[o + 2] = dark * 1.1; data[o + 3] = 238;
      }
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _n = new THREE.Vector3();
const _e = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

export class BlastView {
  /**
   * @param {THREE.Object3D} parent the combat group
   * @param {{floorAt?: (x: number, z: number, y?: number) => number|null, particles?: object, random?: () => number}} opts
   *   particles: combat-fx.js CombatParticles, for the dust the clods trail
   */
  constructor(parent, { floorAt = null, particles = null, random = Math.random } = {}) {
    this.floorAt = floorAt ?? (() => 0);
    this.particles = particles;
    this.random = random;
    this.root = new THREE.Group();
    this.root.name = 'Grenade blasts';
    parent.add(this.root);
    this.balls = [];
    const ballGeo = new THREE.IcosahedronGeometry(1, 4);
    for (let i = 0; i < BALLS; i++) {
      const material = new THREE.ShaderMaterial({ vertexShader: BALL_VERTEX, fragmentShader: BALL_FRAGMENT,
        uniforms: { uAge: { value: 0 }, uSeed: { value: i * 2.1 }, uHeat: { value: 0 }, uAlpha: { value: 0 }, uLight: { value: 1 } }, ...premultiplied() });
      const mesh = new THREE.Mesh(ballGeo, material);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      mesh.name = 'fireball';
      const shell = new THREE.Mesh(ballGeo, new THREE.ShaderMaterial({ vertexShader: SHELL_VERTEX, fragmentShader: SHELL_FRAGMENT,
        uniforms: { uAge: { value: 0 } }, ...premultiplied() }));
      shell.visible = false;
      shell.frustumCulled = false;
      shell.renderOrder = 4;
      const skirt = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: RING_VERTEX, fragmentShader: SKIRT_FRAGMENT,
        uniforms: { uAge: { value: 0 }, uSeed: { value: i * 1.7 }, uColor: { value: new THREE.Color(0.42, 0.36, 0.28) }, uLight: { value: 1 } }, ...premultiplied({ side: THREE.DoubleSide }) }));
      skirt.visible = false;
      skirt.frustumCulled = false;
      skirt.renderOrder = 3;
      this.root.add(mesh, shell, skirt);
      this.balls.push({ mesh, shell, skirt, at: -Infinity, x: 0, y: 0, z: 0, floor: 0, scale: 1 });
    }
    this.scorch = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: scorchTexture(), transparent: true,
      depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), SCORCHES);
    this.scorch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scorch.count = 0;
    this.scorch.frustumCulled = false;
    this.scorch.receiveShadow = true;
    this.scorch.name = 'Blast scorch';
    this.scorches = [];
    this.panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: paneTexture(), transparent: true,
      depthWrite: false, roughness: 0.4, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }), PANES);
    this.panes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.panes.count = 0;
    this.panes.frustumCulled = false;
    this.panes.name = 'Blown-out panes';
    this.paneList = [];
    this.broken = new Set();
    this.clodMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x4a3c2c, roughness: 1 }), CLODS);
    this.clodMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.clodMesh.count = 0;
    this.clodMesh.frustumCulled = false;
    this.clodMesh.castShadow = true;
    this.clodMesh.name = 'Blast clods';
    this.clods = [];
    this.root.add(this.scorch, this.panes, this.clodMesh);
    this.queue = [];
    this.last = null;
  }

  /** A blast at `point` at `time`: fireball, shell, skirt, clods and a scorch on the floor below. */
  blast(point, time, { indoor = false, ground = 'dirt' } = {}) {
    if (!Array.isArray(point) || !finite(...point, time)) return;
    const [x, y0, z] = point;
    const floor = this.floorAt(x, z, y0 + 0.5);
    const fy = Number.isFinite(floor) ? floor : y0;
    const b = this.balls.reduce((a, c) => (c.at < a.at ? c : a));
    Object.assign(b, { at: time, x, y: Math.max(y0, fy + 0.15), z, floor: fy, scale: indoor ? 0.7 : 1 });
    b.mesh.material.uniforms.uSeed.value = this.random() * 20;
    b.skirt.material.uniforms.uSeed.value = this.random() * 20;
    const soil = ground === 'asphalt' || ground === 'concrete' ? [0.46, 0.44, 0.41] : [0.42, 0.35, 0.26];
    b.skirt.material.uniforms.uColor.value.setRGB(...soil.map((c) => c ** 2.2 * 1.4));
    if (!indoor) this.addScorch(x, fy, z, ground === 'asphalt' ? 2.6 : 3.2, time);
    const rnd = this.random;
    for (let i = 0; i < 16; i++) {
      if (this.clods.length >= CLODS) this.clods.shift();
      const a = rnd() * Math.PI * 2, up = 0.35 + rnd() * 0.6, s = 6 + rnd() * 13;
      this.clods.push({ x, y: fy + 0.2, z, vx: Math.cos(a) * s * (1 - up * 0.5), vy: s * up + 2, vz: Math.sin(a) * s * (1 - up * 0.5),
        r: 0.035 + rnd() * 0.06, rx: rnd() * 6, ry: rnd() * 6, wx: (rnd() - 0.5) * 20, wz: (rnd() - 0.5) * 20, born: time, rest: false, trail: 0 });
    }
  }

  addScorch(x, y, z, size, time) {
    if (this.scorches.length >= SCORCHES) this.scorches.shift();
    this.scorches.push({ x, y: y + 0.012, z, size: size * (0.85 + this.random() * 0.3), spin: this.random() * Math.PI * 2, born: time });
    this.scorchDirty = true;
  }

  /** A window the wave broke: its centre, outward normal (nx, nz) and size. Returns false if already gone. */
  breakPane(w) {
    const key = w.key ?? `${w.x.toFixed(1)},${w.y.toFixed(1)},${w.z.toFixed(1)}`;
    if (this.broken.has(key) || !finite(w.x, w.y, w.z, w.nx, w.nz)) return false;
    this.broken.add(key);
    if (this.paneList.length >= PANES) this.paneList.shift();
    this.paneList.push({ x: w.x + w.nx * 0.035, y: w.y, z: w.z + w.nz * 0.035, nx: w.nx, nz: w.nz, w: Math.min(6, w.w ?? 1), h: Math.min(4, w.h ?? 1.2) });
    this.paneDirty = true;
    return true;
  }

  /** Every rendered frame. `light` dims the soot and dust at night (0..1, 1 = day). */
  frame(time, light = 1) {
    if (!Number.isFinite(time)) return;
    const dt = this.last == null ? 0 : Math.max(0, Math.min(0.1, time - this.last));
    this.last = time;
    for (const b of this.balls) this.stepBall(b, time, light);
    if (this.clods.length) this.stepClods(dt, time);
    if (this.scorchDirty || this.scorches.some((s) => time - s.born > SCORCH_LIFE - 20)) this.writeScorch(time);
    if (this.paneDirty) this.writePanes();
  }

  stepBall(b, time, light) {
    const age = time - b.at;
    const live = age >= 0 && age < 2.4;
    b.mesh.visible = live;
    b.shell.visible = age >= 0 && age < 0.12;
    b.skirt.visible = age >= 0 && age < 1.6;
    if (!live) return;
    // The fireball: 0.15 s to full size, burning out by 0.5 s, then a soot ball rising and thinning.
    const grow = 1 - Math.exp(-age / 0.045);
    const radius = (0.35 + 1.75 * grow + Math.max(0, age - 0.35) * 0.9) * b.scale;
    const u = b.mesh.material.uniforms;
    u.uAge.value = age;
    // White-hot for a few frames, orange flame by 0.12 s, dark soot by 0.45 s.
    u.uHeat.value = 1.45 * Math.exp(-age / 0.16);
    u.uAlpha.value = age < 0.6 ? 1 : Math.max(0, 1 - (age - 0.6) / 1.8);
    u.uLight.value = light;
    b.mesh.position.set(b.x, b.y + 0.4 * radius + Math.max(0, age - 0.3) * 1.6, b.z);
    b.mesh.scale.set(radius, radius * 0.86, radius);
    if (b.shell.visible) {
      const k = age / 0.12;
      b.shell.position.set(b.x, b.y + 0.3, b.z);
      b.shell.scale.setScalar(0.8 + 9 * k);
      b.shell.material.uniforms.uAge.value = k;
    }
    if (b.skirt.visible) {
      const k = age / 1.6;
      const r = (1.5 + 6.5 * (1 - (1 - Math.min(1, age / 0.9)) ** 2)) * b.scale;
      b.skirt.position.set(b.x, b.floor + 0.25 + 0.4 * k, b.z);
      b.skirt.rotation.set(-Math.PI / 2, 0, 0);
      b.skirt.scale.set(r, r, 1);
      b.skirt.material.uniforms.uAge.value = k;
      b.skirt.material.uniforms.uLight.value = light;
    }
  }

  stepClods(dt, time) {
    const P = this.particles, rnd = this.random;
    let live = 0;
    for (const c of this.clods) {
      if (time - c.born > 12) continue;
      if (!c.rest && dt > 0) {
        c.vy -= 9.81 * dt;
        c.vx *= 1 - 0.15 * dt; c.vz *= 1 - 0.15 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        c.rx += c.wx * dt; c.ry += c.wz * dt;
        c.trail += dt;
        if (P && c.trail > 0.035 && time - c.born < 1.4) {
          c.trail = 0;
          const g = 0.36 + rnd() * 0.08;
          P.emit(0, c.x, c.y, c.z, c.vx * 0.05, 0.25, c.vz * 0.05, time, 0.8 + rnd() * 0.6, 0.06, 0.35 + rnd() * 0.25, -0.1, 1.2,
            g ** 2.2, (g * 0.9) ** 2.2, (g * 0.78) ** 2.2, 0.45, rnd());
        }
        const floor = this.floorAt(c.x, c.z, c.y + 0.5);
        if (Number.isFinite(floor) && c.y <= floor + c.r) {
          c.y = floor + c.r;
          if (Math.abs(c.vy) > 2) {
            c.vy = -c.vy * 0.22; c.vx *= 0.35; c.vz *= 0.35;
            if (P) {
              const g = 0.42;
              P.emit(0, c.x, c.y, c.z, 0, 0.4, 0, time, 0.9, 0.08, 0.45, -0.05, 1.5, g ** 2.2, (g * 0.88) ** 2.2, (g * 0.75) ** 2.2, 0.5, rnd(), floor);
            }
          } else { c.rest = true; c.vx = c.vy = c.vz = 0; }
        }
      }
      this.clods[live++] = c;
    }
    this.clods.length = live;
    const mesh = this.clodMesh;
    for (let i = 0; i < live; i++) {
      const c = this.clods[i];
      _q.setFromEuler(_e.set(c.rx, c.ry, 0));
      mesh.setMatrixAt(i, _m.compose(_v.set(c.x, c.y, c.z), _q, _s.set(c.r, c.r * 0.8, c.r)));
    }
    mesh.count = live;
    if (live) mesh.instanceMatrix.needsUpdate = true;
  }

  writeScorch(time) {
    this.scorchDirty = false;
    const list = this.scorches.filter((s) => time - s.born < SCORCH_LIFE);
    this.scorches = list;
    const mesh = this.scorch;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const fade = Math.min(1, (SCORCH_LIFE - (time - s.born)) / 20);
      _q.setFromUnitVectors(Z, UP).multiply(new THREE.Quaternion().setFromAxisAngle(Z, s.spin));
      mesh.setMatrixAt(i, _m.compose(_v.set(s.x, s.y, s.z), _q, _s.set(s.size * fade, s.size * fade, 1)));
    }
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
  }

  writePanes() {
    this.paneDirty = false;
    const mesh = this.panes;
    for (let i = 0; i < this.paneList.length; i++) {
      const p = this.paneList[i];
      _q.setFromUnitVectors(Z, _n.set(p.nx, 0, p.nz).normalize());
      mesh.setMatrixAt(i, _m.compose(_v.set(p.x, p.y, p.z), _q, _s.set(p.w, p.h, 1)));
    }
    mesh.count = this.paneList.length;
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Forget every scorch, pane and clod (a new session or a reset). */
  clear() {
    this.scorches.length = 0;
    this.paneList.length = 0;
    this.broken.clear();
    this.clods.length = 0;
    this.scorch.count = this.panes.count = this.clodMesh.count = 0;
    for (const b of this.balls) b.at = -Infinity;
  }

  dispose() {
    const seen = new Set();
    this.root.traverse((o) => {
      if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
      if (o.material) { o.material.map?.dispose(); o.material.dispose(); }
    });
    this.root.removeFromParent();
  }
}
