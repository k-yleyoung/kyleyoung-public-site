// The small stuff of destruction, drawn by DestructionView (destruct-view.js): grit and small rubble, wood splinters,
// insulation tufts and roof shingles (one pool of boxes), window glass with glints, sparks, flashes (power line arcs,
// transformer pops, glints) and bullet holes. Every pool is a fixed set of instance slots reused in turn, so nothing
// is allocated per frame; there are no scene lights (no shader recompiles) and no physics bodies, only ballistics
// against the ground.
import * as THREE from 'three';

const GRIT_MAX = 720;
const GLASS_MAX = 280;
const SPARK_MAX = 360;
const FLASH_MAX = 96;
const HOLE_MAX = 480;
const GRAVITY = 9.8;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Per kind: size range [x, y, z] (m), drag, gravity share, bounce, life (s).
const GRIT = {
  grit: { size: [[0.03, 0.14], [0.025, 0.1], [0.03, 0.12]], drag: 0.05, grav: 1, rest: 0.25, life: [16, 26] },
  chip: { size: [[0.012, 0.035], [0.01, 0.03], [0.004, 0.012]], drag: 0.2, grav: 1, rest: 0.2, life: [8, 14] },
  splinter: { size: [[0.018, 0.035], [0.016, 0.03], [0.22, 0.8]], drag: 0.1, grav: 1, rest: 0.3, life: [16, 26] },
  tuft: { size: [[0.07, 0.2], [0.05, 0.12], [0.07, 0.18]], drag: 2.4, grav: 0.22, rest: 0, life: [14, 22] },
  shingle: { size: [[0.3, 0.36], [0.012, 0.018], [0.22, 0.26]], drag: 0.35, grav: 1, rest: 0.15, life: [18, 28] },
};

/** A soft star (alpha in every channel, so it works as a map or an alphaMap) for flashes and glints. */
function starTexture() {
  const N = 64, data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N * 2 - 1, v = (j + 0.5) / N * 2 - 1, r = Math.hypot(u, v);
      const core = Math.exp(-r * r * 9), rays = Math.exp(-Math.abs(u) * 26) * Math.max(0, 1 - Math.abs(v)) + Math.exp(-Math.abs(v) * 26) * Math.max(0, 1 - Math.abs(u));
      const k = (j * N + i) * 4, a = clamp(core + 0.55 * rays * Math.max(0, 1 - r), 0, 1);
      data[k] = data[k + 1] = data[k + 2] = data[k + 3] = Math.round(255 * a);
    }
  }
  const tex = new THREE.DataTexture(data, N, N);
  tex.needsUpdate = true;
  return tex;
}

function instanced(geometry, material, count, name, shadow = false) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = shadow;
  mesh.name = name;
  return mesh;
}

function slots(n, extra) {
  return Array.from({ length: n }, () => ({ live: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0, ...extra() }));
}

export class DestructionEffects {
  constructor(dv, { low = false } = {}) {
    this.dv = dv;
    this.world = dv.world;
    this.rng = Math.random;
    this.group = new THREE.Group();
    this.group.name = 'destruction effects';
    dv.group.add(this.group);
    this.m4 = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.v = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this.z = new THREE.Vector3(0, 0, 1);
    this.dirV = new THREE.Vector3();
    this.at = [0, 0, 0];

    this.gritMax = low ? 360 : GRIT_MAX;
    this.gritMesh = instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.95 }), this.gritMax, 'destruction grit', !low);
    this.grits = slots(this.gritMax, () => ({ kind: 'grit', sx: 0, sy: 0, sz: 0, axis: new THREE.Vector3(1, 0, 0), ang: 0, spin: 0, gx: Infinity, gz: Infinity, gy: 0, settled: false, slide: 0, sdx: 0, sdy: 0, sdz: 0 }));
    this.gritNext = 0;
    this.gritTop = 0;

    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.4, 0, 0.5, -0.5, 0, 0.1, 0.6, 0], 3));
    tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    this.glassMax = low ? 140 : GLASS_MAX;
    this.glassMesh = instanced(tri, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0.35, transparent: true,
      opacity: 0.62, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }), this.glassMax, 'destruction glass');
    this.shards = slots(this.glassMax, () => ({ size: 0, axis: new THREE.Vector3(1, 0, 0), ang: 0, spin: 0, phase: 0, gy: 0, gx: Infinity, gz: Infinity, settled: false }));
    this.shardNext = 0;
    this.shardTop = 0;

    const additive = (opacity = 1) => new THREE.MeshBasicMaterial({ map: this.star ?? (this.star = starTexture()), transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true });
    this.sparkMax = low ? 180 : SPARK_MAX;
    this.sparkMesh = instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false }), this.sparkMax, 'destruction sparks');
    this.sparks = slots(this.sparkMax, () => ({ bounced: 0 }));
    this.sparkNext = 0;
    this.sparkTop = 0;

    this.flashMesh = instanced(new THREE.PlaneGeometry(1, 1), additive(), FLASH_MAX, 'destruction flashes');
    this.flashes = slots(48, () => ({ size: 0, r: 1, g: 1, b: 1 }));
    this.flashNext = 0;

    this.holeMesh = instanced(new THREE.CircleGeometry(1, 10), new THREE.MeshStandardMaterial({ roughness: 1, polygonOffset: true,
      polygonOffsetFactor: -3, polygonOffsetUnits: -4 }), HOLE_MAX, 'bullet holes');
    this.holes = [];
    this.holesDirty = false;

    this.arcs = [];
    this.soundAt = new Map();
    for (const m of [this.gritMesh, this.glassMesh, this.sparkMesh, this.flashMesh, this.holeMesh]) this.group.add(m);
  }

  rand(a, b) { return a + (b - a) * this.rng(); }

  ground(p) {
    if (Math.abs(p.x - p.gx) + Math.abs(p.z - p.gz) > 0.35) {
      p.gx = p.x; p.gz = p.z;
      p.gy = this.world.heightAt(p.x, p.z);
    }
    return p.gy;
  }

  // ---------- spawning ----------

  /**
   * Small pieces flung from (x, y, z): n of a kind ('grit' | 'chip' | 'splinter' | 'tuft' | 'shingle'), coloured from
   * `colors` ([[r, g, b], ...]), thrown along `dir` [x, z] at about `speed` m/s with `up` m/s of lift and `spread`
   * (0 = straight, 1 = any way). `box` [w, h, d] scatters the start points round (x, y, z).
   */
  burst(x, y, z, { n = 10, kind = 'grit', colors = [[0.7, 0.66, 0.6]], dir = null, speed = 3, up = 2, spread = 0.6, box = null, scale = 1, slide = 0, downslope = null } = {}) {
    const spec = GRIT[kind] ?? GRIT.grit;
    const dl = dir ? Math.hypot(dir[0], dir[1]) || 1 : 1;
    for (let k = 0; k < n; k++) {
      const p = this.grits[this.gritNext];
      this.gritTop = Math.max(this.gritTop, this.gritNext + 1);
      const slot = this.gritNext;
      this.gritNext = (this.gritNext + 1) % this.gritMax;
      const a = this.rng() * Math.PI * 2, sp = speed * this.rand(0.4, 1.2);
      const dx = dir ? dir[0] / dl : 0, dz = dir ? dir[1] / dl : 0;
      const w = dir ? spread : 1;
      p.live = true; p.kind = kind; p.settled = false; p.age = 0; p.life = this.rand(spec.life[0], spec.life[1]);
      p.x = x + (box ? (this.rng() - 0.5) * box[0] : 0); p.y = y + (box ? (this.rng() - 0.5) * box[1] : 0); p.z = z + (box ? (this.rng() - 0.5) * box[2] : 0);
      p.vx = (dx * (1 - w) + Math.cos(a) * w) * sp; p.vz = (dz * (1 - w) + Math.sin(a) * w) * sp; p.vy = up * this.rand(0.3, 1.2);
      p.sx = this.rand(...spec.size[0]) * scale; p.sy = this.rand(...spec.size[1]) * scale; p.sz = this.rand(...spec.size[2]) * scale;
      p.axis.set(this.rng() - 0.5, this.rng() - 0.5, this.rng() - 0.5).normalize();
      p.ang = this.rng() * 6.28; p.spin = (kind === 'tuft' ? 1.5 : kind === 'shingle' ? 4 : 12) * this.rand(0.3, 1);
      p.gx = Infinity;
      p.slide = slide > 0 ? slide * this.rand(0.5, 1) : 0;
      if (downslope) { p.sdx = downslope[0]; p.sdy = downslope[1]; p.sdz = downslope[2]; }
      if (p.slide > 0) { p.vx = 0; p.vy = 0; p.vz = 0; p.spin = 0.4; p.axis.set(0, 1, 0); }
      const c = colors[(this.rng() * colors.length) | 0];
      const t = this.rand(0.85, 1.1);
      this.gritMesh.setColorAt(slot, this.v.set(clamp(c[0] * t, 0, 1), clamp(c[1] * t, 0, 1), clamp(c[2] * t, 0, 1)));
    }
    this.gritMesh.instanceColor.needsUpdate = true;
  }

  /** Window glass breaking out of a pane box [x0, y0, z0, x1, y1, z1]: shards thrown along dir [x, z]. */
  glassBox(box, { dir = null, n = 14, speed = 3 } = {}) {
    for (let k = 0; k < n; k++) {
      const x = this.rand(box[0], box[3]), y = this.rand(box[1], box[4]), z = this.rand(box[2], box[5]);
      this.shard(x, y, z, dir, speed);
    }
  }

  shard(x, y, z, dir, speed) {
    const p = this.shards[this.shardNext];
    const slot = this.shardNext;
    this.shardTop = Math.max(this.shardTop, slot + 1);
    this.shardNext = (this.shardNext + 1) % this.glassMax;
    const l = dir ? Math.hypot(dir[0], dir[1]) || 1 : 1;
    // Most of a pane goes the way it was struck; some falls straight down the wall, a little bounces back.
    const fate = this.rng(), along = fate < 0.6 ? 1 : fate < 0.85 ? 0.1 : -0.4;
    const a = this.rng() * Math.PI * 2, sp = speed * this.rand(0.3, 1);
    p.live = true; p.settled = false; p.age = 0; p.life = this.rand(12, 20);
    p.x = x; p.y = y; p.z = z;
    p.vx = (dir ? dir[0] / l * along : 0) * sp + Math.cos(a) * 0.6; p.vz = (dir ? dir[1] / l * along : 0) * sp + Math.sin(a) * 0.6;
    p.vy = this.rand(-0.5, 1.2);
    p.size = this.rand(0.04, 0.2);
    p.axis.set(this.rng() - 0.5, this.rng() - 0.5, this.rng() - 0.5).normalize();
    p.ang = this.rng() * 6.28; p.spin = this.rand(5, 16); p.phase = this.rng() * 6.28; p.gx = Infinity;
    const tint = this.rand(0.85, 1);
    this.glassMesh.setColorAt(slot, this.v.set(0.78 * tint, 0.9 * tint, 0.92 * tint));
    this.glassMesh.instanceColor.needsUpdate = true;
  }

  /** Hot sparks from (x, y, z). */
  spark(x, y, z, { n = 12, speed = 5, up = 2 } = {}) {
    for (let k = 0; k < n; k++) {
      const p = this.sparks[this.sparkNext];
      this.sparkTop = Math.max(this.sparkTop, this.sparkNext + 1);
      this.sparkNext = (this.sparkNext + 1) % this.sparkMax;
      const a = this.rng() * Math.PI * 2, e = this.rng() * 1.2 - 0.2, sp = speed * this.rand(0.3, 1.2);
      p.live = true; p.age = 0; p.life = this.rand(0.35, 1.3); p.bounced = 0;
      p.x = x; p.y = y; p.z = z;
      p.vx = Math.cos(a) * Math.cos(e) * sp; p.vz = Math.sin(a) * Math.cos(e) * sp; p.vy = Math.sin(e) * sp + up * this.rng();
    }
  }

  /** A brief light: size (m), life (s), colour. */
  flash(x, y, z, size = 1, life = 0.1, color = [0.75, 0.85, 1]) {
    const p = this.flashes[this.flashNext];
    this.flashNext = (this.flashNext + 1) % this.flashes.length;
    Object.assign(p, { live: true, x, y, z, size, age: 0, life, r: color[0], g: color[1], b: color[2] });
  }

  /**
   * A downed live wire: arcs at `source.point(out)` (writes [x, y, z], returns false once gone) in bursts of flash,
   * sparks and crackle for `seconds`, further apart as it goes on.
   */
  arc(source, seconds = 8) {
    this.arcs.push({ source, start: this.dv.time, until: this.dv.time + seconds, next: this.dv.time + 0.05 });
    if (this.arcs.length > 8) this.arcs.shift();
  }

  /** A pole-top transformer blowing: a blue-white flash, a shower of sparks, dark smoke and a bang. */
  transformerPop(x, y, z) {
    this.flash(x, y, z, 6, 0.16, [0.7, 0.82, 1]);
    this.flash(x, y, z, 3, 0.45, [1, 0.62, 0.3]);
    this.spark(x, y, z, { n: 60, speed: 7, up: 2 });
    this.dv.dust(x, y, z, 1.1, 0.9, [0.16, 0.15, 0.15]);
    this.play([x, y, z], 'pop', 1);
  }

  /** A bullet hole (and the chipped ring round it) on a wall at (x, y, z) facing (nx, nz). */
  hole(id, x, y, z, nx, nz, { size = 0.02, ring = [0.75, 0.7, 0.62], crater = 2.6 } = {}) {
    const l = Math.hypot(nx, nz) || 1;
    this.holes.push({ id, x, y, z, nx: nx / l, nz: nz / l, size, ring, crater });
    while (this.holes.length * 2 > HOLE_MAX) this.holes.shift();
    this.holesDirty = true;
  }

  /** Remove the holes of a building (all, or those `test(hole)` picks), e.g. where a wall broke or fell; no id: every hole. */
  clearHoles(id, test = null) {
    const before = this.holes.length;
    if (id == null) { this.holes = []; this.holesDirty = before > 0; return; }
    this.holes = this.holes.filter(h => h.id !== id || (test && !test(h)));
    if (this.holes.length !== before) this.holesDirty = true;
  }

  // ---------- sound ----------

  play(point, kind, strength = 1) {
    const s = this.dv.roam?.game?.sound, cam = this.dv.roam?.camera?.position;
    if (!s?.noise || !s?.tone || !cam || !point) return;
    const d = Math.hypot(point[0] - cam.x, point[1] - cam.y, point[2] - cam.z);
    const g = strength * clamp(1 - d / (kind === 'pop' ? 260 : 90), 0, 1);
    const now = this.dv.time;
    if (g < 0.04 || now - (this.soundAt.get(kind) ?? -1) < (kind === 'chip' ? 0.05 : 0.09)) return;
    this.soundAt.set(kind, now);
    try {
      if (kind === 'glass') {
        s.noise(0.32, { type: 'highpass', freq: 3800, gain: 0.55 * g });
        s.tone(this.rand(3200, 5200), 0.07, { type: 'sine', gain: 0.06 * g });
        s.tone(this.rand(2400, 4200), 0.11, { type: 'triangle', gain: 0.04 * g });
      } else if (kind === 'arc') {
        s.noise(0.14, { type: 'bandpass', freq: 3200, q: 1.5, gain: 0.5 * g });
        s.tone(120, 0.16, { type: 'sawtooth', gain: 0.08 * g, slide: -20 });
      } else if (kind === 'pop') {
        s.noise(0.7, { type: 'lowpass', freq: 900, gain: 1 * g });
        s.tone(75, 0.3, { type: 'square', gain: 0.14 * g, slide: -40 });
      } else if (kind === 'crack') {
        s.noise(0.1, { type: 'bandpass', freq: 1700, q: 0.8, gain: 0.45 * g });
      } else if (kind === 'chip') {
        s.noise(0.05, { type: 'bandpass', freq: 2600, q: 1, gain: 0.22 * g });
      }
    } catch { /* sound is optional */ }
  }

  // ---------- per frame ----------

  update(dt) {
    if (!(dt > 0)) return;
    this.stepGrit(dt);
    this.stepGlass(dt);
    this.stepArcs();
    this.stepSparks(dt);
    this.stepFlashes(dt);
    if (this.holesDirty) this.drawHoles();
  }

  stepGrit(dt) {
    const mesh = this.gritMesh;
    let any = false;
    for (let i = 0; i < this.gritTop; i++) {
      const p = this.grits[i];
      if (!p.live) continue;
      any = true;
      p.age += dt;
      if (p.age >= p.life) { p.live = false; mesh.setMatrixAt(i, this.zero); continue; }
      const spec = GRIT[p.kind];
      if (p.slide > 0) {
        // A shingle working loose: slides down the roof, then goes over the eave.
        const a = GRAVITY * 0.45 * dt;
        p.vx += p.sdx * a; p.vy += p.sdy * a; p.vz += p.sdz * a;
        const step = Math.hypot(p.vx, p.vy, p.vz) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.slide -= step;
        if (p.slide <= 0) { p.spin = this.rand(2, 6); p.axis.set(this.rng() - 0.5, this.rng() - 0.5, this.rng() - 0.5).normalize(); }
      } else if (!p.settled) {
        const drag = Math.exp(-spec.drag * dt);
        p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag - GRAVITY * spec.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.ang += p.spin * dt;
        const g = this.ground(p) + p.sy * 0.5;
        if (p.y < g) {
          p.y = g;
          p.vy = -p.vy * spec.rest;
          p.vx *= 0.55; p.vz *= 0.55; p.spin *= 0.5;
          if (Math.abs(p.vy) < 0.5 && Math.hypot(p.vx, p.vz) < 0.35) { p.settled = true; p.spin = 0; }
        }
      } else if (p.age < p.life - 1.2) continue; // at rest: its matrix stands until it fades
      const fade = Math.min(1, (p.life - p.age) / 1.2);
      this.q.setFromAxisAngle(p.axis, p.ang);
      this.m4.compose(this.v.set(p.x, p.y, p.z), this.q, this.s.set(p.sx * fade, p.sy * fade, p.sz * fade));
      mesh.setMatrixAt(i, this.m4);
    }
    mesh.count = this.gritTop;
    if (any) mesh.instanceMatrix.needsUpdate = true;
    else this.gritTop = 0;
  }

  stepGlass(dt) {
    const mesh = this.glassMesh;
    const cam = this.dv.roam?.camera;
    let any = false, glints = 0;
    for (let i = 0; i < this.shardTop; i++) {
      const p = this.shards[i];
      if (!p.live) continue;
      any = true;
      p.age += dt;
      if (p.age >= p.life) { p.live = false; mesh.setMatrixAt(i, this.zero); continue; }
      if (!p.settled) {
        const drag = Math.exp(-0.25 * dt);
        p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag - GRAVITY * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.ang += p.spin * dt;
        const g = this.ground(p) + 0.006;
        if (p.y < g) {
          p.y = g; p.vy = -p.vy * 0.15; p.vx *= 0.4; p.vz *= 0.4; p.spin *= 0.3;
          if (Math.abs(p.vy) < 0.4) { p.settled = true; p.axis.set(1, 0, 0); p.ang = -Math.PI / 2 + this.rand(-0.15, 0.15); }
        }
      }
      // Glints: a shard catching the light as it turns, or as the camera moves past one lying on the ground.
      if (cam && glints < 40 && Math.abs(p.x - cam.position.x) + Math.abs(p.z - cam.position.z) < 45) {
        const k = p.settled ? Math.sin((cam.position.x * 0.8 + cam.position.z * 1.1) * 0.9 + p.phase * 7) : Math.sin(p.ang * 1.7 + p.phase);
        const glint = Math.max(0, k) ** (p.settled ? 70 : 24);
        if (glint > 0.2) { this.glint(p.x, p.y, p.z, p.size * 2.2 * glint, glints); glints++; }
      }
      const fade = Math.min(1, (p.life - p.age) / 1);
      this.q.setFromAxisAngle(p.axis, p.ang);
      this.m4.compose(this.v.set(p.x, p.y, p.z), this.q, this.s.set(p.size * fade, p.size * fade, p.size * fade));
      mesh.setMatrixAt(i, this.m4);
    }
    this.glintCount = glints;
    mesh.count = this.shardTop;
    if (any) mesh.instanceMatrix.needsUpdate = true;
    else this.shardTop = 0;
  }

  glint(x, y, z, size, n) {
    this.glints ??= Array.from({ length: 40 }, () => ({ x: 0, y: 0, z: 0, size: 0 }));
    const g = this.glints[n];
    g.x = x; g.y = y; g.z = z; g.size = size;
  }

  stepArcs() {
    const now = this.dv.time;
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i];
      if (now > a.until || !a.source.point(this.at)) { this.arcs.splice(i, 1); continue; }
      if (now < a.next) continue;
      const age = (now - a.start) / Math.max(0.1, a.until - a.start);
      const [x, y, z] = this.at;
      this.flash(x, y + 0.1, z, this.rand(0.7, 1.7) * (1 - 0.5 * age), this.rand(0.05, 0.14), [0.62, 0.75, 1]);
      this.spark(x, y + 0.1, z, { n: Math.round(this.rand(5, 16) * (1 - 0.5 * age)), speed: 4.5, up: 1.5 });
      this.play(this.at, 'arc', 0.9);
      a.next = now + this.rand(0.08, 0.7) * (1 + 2.5 * age);
    }
  }

  stepSparks(dt) {
    const mesh = this.sparkMesh;
    let any = false;
    for (let i = 0; i < this.sparkTop; i++) {
      const p = this.sparks[i];
      if (!p.live) continue;
      any = true;
      p.age += dt;
      if (p.age >= p.life) { p.live = false; mesh.setMatrixAt(i, this.zero); continue; }
      p.vy -= GRAVITY * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const g = this.world.heightAt(p.x, p.z);
      if (p.y < g) {
        p.y = g; p.vy = -p.vy * 0.35; p.vx *= 0.6; p.vz *= 0.6;
        if (++p.bounced > 2) p.life = Math.min(p.life, p.age + 0.1);
      }
      const speed = Math.hypot(p.vx, p.vy, p.vz);
      this.dirV.set(p.vx, p.vy, p.vz).multiplyScalar(1 / Math.max(1e-3, speed));
      this.q.setFromUnitVectors(this.z, this.dirV);
      const t = p.age / p.life, len = clamp(speed * 0.04, 0.06, 0.45);
      this.m4.compose(this.v.set(p.x, p.y, p.z), this.q, this.s.set(0.03, 0.03, len));
      mesh.setMatrixAt(i, this.m4);
      // Yellow-hot to orange to a dull red as it cools.
      mesh.setColorAt(i, this.v.set(1.25 * (1 - 0.35 * t), 0.85 - 0.65 * t, 0.32 * (1 - t)));
    }
    mesh.count = this.sparkTop;
    if (any) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
    else this.sparkTop = 0;
  }

  stepFlashes(dt) {
    const mesh = this.flashMesh;
    const cam = this.dv.roam?.camera;
    let n = 0;
    if (cam) this.q.copy(cam.quaternion);
    for (let i = 0; i < this.flashes.length; i++) {
      const p = this.flashes[i];
      if (!p.live) continue;
      p.age += dt;
      if (p.age >= p.life) { p.live = false; continue; }
      const k = 1 - p.age / p.life, flicker = 0.75 + 0.25 * this.rng();
      // Drawn a little toward the camera so what it lights round it does not cut it off.
      this.v.set(p.x, p.y, p.z);
      if (cam) {
        this.dirV.subVectors(cam.position, this.v);
        const l = this.dirV.length();
        if (l > 1e-3) this.v.addScaledVector(this.dirV, Math.min(0.6, p.size * 0.45, l * 0.5) / l);
      }
      this.m4.compose(this.v, this.q, this.s.set(p.size * (0.7 + 0.3 * k), p.size * (0.7 + 0.3 * k), 1));
      mesh.setMatrixAt(n, this.m4);
      mesh.setColorAt(n++, this.v.set(p.r * k * flicker * 2, p.g * k * flicker * 2, p.b * k * flicker * 2));
    }
    for (let i = 0; i < (this.glintCount ?? 0) && n < FLASH_MAX; i++) {
      const g = this.glints[i];
      this.m4.compose(this.v.set(g.x, g.y + 0.02, g.z), this.q, this.s.set(g.size, g.size, 1));
      mesh.setMatrixAt(n, this.m4);
      mesh.setColorAt(n++, this.v.set(1.4, 1.4, 1.3));
    }
    mesh.count = n;
    if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
  }

  drawHoles() {
    this.holesDirty = false;
    const mesh = this.holeMesh;
    let n = 0;
    for (const h of this.holes) {
      this.q.setFromUnitVectors(this.z, this.dirV.set(h.nx, 0, h.nz));
      // The chipped ring of exposed material, then the dark hole a little proud of it.
      const r = h.size * h.crater;
      this.m4.compose(this.v.set(h.x + h.nx * 0.012, h.y, h.z + h.nz * 0.012), this.q, this.s.set(r, r, 1));
      mesh.setMatrixAt(n, this.m4);
      mesh.setColorAt(n++, this.v.set(h.ring[0], h.ring[1], h.ring[2]));
      this.m4.compose(this.v.set(h.x + h.nx * 0.016, h.y, h.z + h.nz * 0.016), this.q, this.s.set(h.size, h.size, 1));
      mesh.setMatrixAt(n, this.m4);
      mesh.setColorAt(n++, this.v.set(0.035, 0.03, 0.028));
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }

  stats() {
    let grit = 0, glass = 0, sparks = 0;
    for (let i = 0; i < this.gritTop; i++) if (this.grits[i].live) grit++;
    for (let i = 0; i < this.shardTop; i++) if (this.shards[i].live) glass++;
    for (let i = 0; i < this.sparkTop; i++) if (this.sparks[i].live) sparks++;
    return { grit, glass, sparks, arcs: this.arcs.length, holes: this.holes.length };
  }

  dispose() {
    for (const m of [this.gritMesh, this.glassMesh, this.sparkMesh, this.flashMesh, this.holeMesh]) { m.geometry.dispose(); m.material.dispose(); }
    this.star?.dispose();
    this.group.removeFromParent();
  }
}
