// Breakage and gunfire effects inside an interior scene: glass shards and floor crumbs, bursting
// bottles with liquid splashes and stains, stock knocked off shelves, sparks from screens and
// light fixtures, plaster and wood debris, bullet holes and glass cracks, the muzzle-flash light
// and, when the gunfire effects (combat-fx.js) are not drawing indoors, a flash and tracer of our
// own. Everything is pooled in fixed instanced batches owned by the interior's group, so it is
// freed with the room; a frame only rewrites live instances.
import * as THREE from 'three';

const SHARDS = 240, ITEMS = 72, SPARKS = 96, PUFFS = 48, HOLES = 128, CRACKS = 24, STAINS = 24, TRACERS = 10;
const GRAVITY = 9.81;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const _n = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

function canvasTexture(size, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function holeTexture() {
  return canvasTexture(64, (g, s) => {
    const r = s / 2;
    let grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, 'rgba(10,8,7,1)');
    grad.addColorStop(0.16, 'rgba(18,15,13,0.98)');
    grad.addColorStop(0.24, 'rgba(70,62,55,0.75)');
    grad.addColorStop(0.5, 'rgba(120,110,100,0.25)');
    grad.addColorStop(1, 'rgba(120,110,100,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(40,34,30,0.55)';
    g.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + 0.3;
      g.beginPath(); g.moveTo(r + Math.cos(a) * 6, r + Math.sin(a) * 6); g.lineTo(r + Math.cos(a) * (13 + (i % 3) * 4), r + Math.sin(a) * (13 + (i % 3) * 4)); g.stroke();
    }
  });
}

function crackTexture() {
  return canvasTexture(256, (g, s) => {
    const r = s / 2;
    g.clearRect(0, 0, s, s);
    g.strokeStyle = 'rgba(235,245,250,0.9)';
    g.lineCap = 'round';
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + rnd() * 0.3;
      let x = r, y = r;
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 1; k <= 6; k++) {
        const b = a + (rnd() - 0.5) * 0.35;
        x += Math.cos(b) * (14 + rnd() * 10); y += Math.sin(b) * (14 + rnd() * 10);
        g.lineTo(x, y);
      }
      g.stroke();
    }
    for (const ring of [22, 44, 70, 98]) {
      g.lineWidth = 1.1;
      g.beginPath();
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * Math.PI * 2, rr = ring * (0.85 + rnd() * 0.3);
        if (i) g.lineTo(r + Math.cos(a) * rr, r + Math.sin(a) * rr); else g.moveTo(r + Math.cos(a) * rr, r + Math.sin(a) * rr);
      }
      g.stroke();
    }
    const grad = g.createRadialGradient(r, r, 0, r, r, 14);
    grad.addColorStop(0, 'rgba(250,252,255,0.95)');
    grad.addColorStop(1, 'rgba(250,252,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
  });
}

function softTexture() {
  return canvasTexture(64, (g, s) => {
    const r = s / 2, grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.4)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
  });
}

function stainTexture() {
  return canvasTexture(128, (g, s) => {
    const r = s / 2;
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2, rr = r * (0.55 + rnd() * 0.35);
      if (i) g.lineTo(r + Math.cos(a) * rr, r + Math.sin(a) * rr); else g.moveTo(r + Math.cos(a) * rr, r + Math.sin(a) * rr);
    }
    g.fill();
    for (let i = 0; i < 9; i++) {
      const a = rnd() * Math.PI * 2, d = r * (0.7 + rnd() * 0.25);
      g.beginPath(); g.arc(r + Math.cos(a) * d, r + Math.sin(a) * d, 2 + rnd() * 5, 0, Math.PI * 2); g.fill();
    }
  });
}

function batch(geometry, material, count, name) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.name = name;
  return mesh;
}

/** A pool of simple rigid bits (shards, items, sparks, puffs) with ballistic motion and a floor. */
class Bits {
  constructor(mesh, capacity) {
    this.mesh = mesh;
    this.cap = capacity;
    this.f = new Float32Array(capacity * 16); // x y z vx vy vz rx ry rz wx wy wz sx sy sz born
    this.g = new Float32Array(capacity * 6); // life drag bounce rest(0/1) floor kind
    this.n = 0;
    this.next = 0;
  }

  spawn(x, y, z, vx, vy, vz, sx, sy, sz, born, life, color, { spin = 8, drag = 0.4, bounce = 0.3, floor = 0, kind = 0 } = {}) {
    const i = this.n < this.cap ? this.n++ : (this.next = (this.next + 1) % this.cap);
    const f = this.f, o = i * 16, g = this.g, q = i * 6;
    f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = vx; f[o + 4] = vy; f[o + 5] = vz;
    f[o + 6] = Math.random() * 6; f[o + 7] = Math.random() * 6; f[o + 8] = Math.random() * 6;
    f[o + 9] = (Math.random() - 0.5) * spin; f[o + 10] = (Math.random() - 0.5) * spin; f[o + 11] = (Math.random() - 0.5) * spin;
    f[o + 12] = sx; f[o + 13] = sy; f[o + 14] = sz; f[o + 15] = born;
    g[q] = life; g[q + 1] = drag; g[q + 2] = bounce; g[q + 3] = 0; g[q + 4] = floor; g[q + 5] = kind;
    this.mesh.setColorAt(i, color);
    this.mesh.instanceColor.needsUpdate = true;
    return i;
  }

  step(dt, time, floorAt, { shrink = 0, face = null, stretch = false } = {}) {
    const { f, g, mesh } = this;
    let any = false;
    for (let i = 0; i < this.n; i++) {
      const o = i * 16, q = i * 6;
      const age = time - f[o + 15], life = g[q];
      if (age > life || age < 0) { mesh.setMatrixAt(i, HIDE); continue; }
      any = true;
      if (!g[q + 3] && dt > 0) {
        const drag = Math.exp(-g[q + 1] * dt);
        f[o + 3] *= drag; f[o + 5] *= drag;
        // Puffs drift up and slow down; everything else falls.
        f[o + 4] = g[q + 5] === 2 ? f[o + 4] * drag + 0.25 * dt : f[o + 4] * drag - GRAVITY * dt;
        f[o] += f[o + 3] * dt; f[o + 1] += f[o + 4] * dt; f[o + 2] += f[o + 5] * dt;
        f[o + 6] += f[o + 9] * dt; f[o + 7] += f[o + 10] * dt; f[o + 8] += f[o + 11] * dt;
        const floor = g[q + 4] + (floorAt ? floorAt(f[o], f[o + 2]) : 0) + f[o + 13] * 0.5;
        if (f[o + 1] < floor && g[q + 5] !== 2) {
          f[o + 1] = floor;
          if (f[o + 4] < -0.9 && g[q + 2] > 0) {
            f[o + 4] *= -g[q + 2]; f[o + 3] *= 0.55; f[o + 5] *= 0.55;
            f[o + 9] *= 0.5; f[o + 10] *= 0.5; f[o + 11] *= 0.5;
          } else {
            // Settle flat on the floor.
            f[o + 3] = f[o + 4] = f[o + 5] = 0; g[q + 3] = 1;
            f[o + 6] = Math.round(f[o + 6] / (Math.PI / 2)) * (Math.PI / 2);
            f[o + 8] = Math.round(f[o + 8] / (Math.PI / 2)) * (Math.PI / 2);
          }
        }
      }
      const fade = shrink > 0 ? Math.max(0, Math.min(1, (life - age) / shrink)) : 1;
      let sx = f[o + 12] * fade, sy = f[o + 13] * fade, sz = f[o + 14] * fade;
      if (face) {
        _q.copy(face);
        if (g[q + 5] === 2) { const grow = 1 + age * 2.2; sx *= grow; sy *= grow; }
      } else if (stretch) {
        _v.set(f[o + 3], f[o + 4], f[o + 5]);
        const speed = _v.length();
        if (speed > 1e-3) _q.setFromUnitVectors(_up, _v.multiplyScalar(1 / speed)); else _q.identity();
        sy *= 1 + Math.min(6, speed * 0.6);
      } else _q.setFromEuler(_e.set(f[o + 6], f[o + 7], f[o + 8]));
      _m.compose(_v.set(f[o], f[o + 1], f[o + 2]), _q, _s.set(sx, sy, sz));
      mesh.setMatrixAt(i, _m);
    }
    mesh.count = this.n;
    if (this.n) mesh.instanceMatrix.needsUpdate = true;
    return any;
  }
}

/** Oriented flat marks (holes, cracks, stains) in a ring buffer. */
class Marks {
  constructor(mesh, capacity) {
    this.mesh = mesh;
    this.cap = capacity;
    this.n = 0;
    this.next = 0;
  }

  add(point, normal, size, color, spin = Math.random() * Math.PI * 2, offset = 0.004) {
    const i = this.n < this.cap ? this.n++ : (this.next = (this.next + 1) % this.cap);
    _n.set(normal[0], normal[1], normal[2]).normalize();
    _q.setFromUnitVectors(_z, _n).multiply(_q2.setFromAxisAngle(_z, spin));
    _m.compose(_v.set(point[0] + _n.x * offset, point[1] + _n.y * offset, point[2] + _n.z * offset), _q, _s.set(size, size, 1));
    this.mesh.setMatrixAt(i, _m);
    this.mesh.setColorAt(i, _c.setRGB(color[0], color[1], color[2]));
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}

const GLASS = [0.82, 0.92, 0.95], BOTTLE_GREEN = [0.2, 0.42, 0.22], BOTTLE_BROWN = [0.42, 0.24, 0.1], SCREEN = [0.12, 0.14, 0.17];
const ITEM_COLOURS = [0xd9483b, 0xf0c24a, 0x3f74c8, 0x4c9a55, 0xeeeae0, 0xe5862f, 0x7b4fa3, 0x2f2f33, 0xc9d2d8, 0xb5473a];
const LIQUIDS = [[0.62, 0.36, 0.08], [0.55, 0.1, 0.12], [0.85, 0.72, 0.3], [0.25, 0.7, 0.82]];

export class InteriorFx {
  /**
   * @param {THREE.Group} group the interior's group (freed with it)
   * @param {{floorAt: (x: number, z: number) => number, height: number}} opts
   */
  constructor(group, { floorAt = () => 0, height = 3 } = {}) {
    this.group = group;
    this.floorAt = floorAt;
    this.height = height;
    this.root = new THREE.Group();
    this.root.name = 'Interior breakage';
    group.add(this.root);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.3, 0.5, 0, -0.4, 0.05, 0, 0.55], 3));
    tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.78,
      side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }); // flat, as the cracks are: two passes are two programs
    this.shards = new Bits(batch(tri, glass, SHARDS, 'Glass shards'), SHARDS);
    this.items = new Bits(batch(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), ITEMS, 'Fallen stock'), ITEMS);
    this.debris = new Bits(batch(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), SHARDS / 2, 'Debris chips'), SHARDS / 2);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.sparks = new Bits(batch(new THREE.BoxGeometry(0.012, 1, 0.012), sparkMat, SPARKS, 'Sparks'), SPARKS);
    const soft = softTexture();
    const puffMat = new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, opacity: 0.55 });
    this.puffs = new Bits(batch(new THREE.PlaneGeometry(1, 1), puffMat, PUFFS, 'Dust and splash'), PUFFS);
    this.holes = new Marks(batch(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: holeTexture(), transparent: true,
      depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), HOLES, 'Bullet holes'), HOLES);
    this.cracks = new Marks(batch(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: crackTexture(), transparent: true,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide, forceSinglePass: true }), CRACKS, 'Glass cracks'), CRACKS);
    this.stains = new Marks(batch(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: stainTexture(), transparent: true,
      depthWrite: false, roughness: 0.12, metalness: 0.1, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), STAINS, 'Spills'), STAINS);
    this.textures = [soft, this.holes.mesh.material.map, this.cracks.mesh.material.map, this.stains.mesh.material.map];
    for (const b of [this.shards, this.items, this.debris, this.sparks, this.puffs]) this.root.add(b.mesh);
    for (const b of [this.holes, this.cracks, this.stains]) this.root.add(b.mesh);
    // Tracers.
    const tracerGeo = new THREE.BufferGeometry();
    tracerGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRACERS * 6), 3).setUsage(THREE.DynamicDrawUsage));
    tracerGeo.setDrawRange(0, 0);
    this.tracerLines = new THREE.LineSegments(tracerGeo, new THREE.LineBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.85, toneMapped: false }));
    this.tracerLines.frustumCulled = false;
    this.tracers = [];
    this.root.add(this.tracerLines);
    // The muzzle flash: a hot core sprite and a warm point light that lights the room for a frame or two.
    this.flashMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft, color: 0xffd08a,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.flashMesh.visible = false;
    this.root.add(this.flashMesh);
    // One point light serves the flash and, between flashes, an arcing fixture's cold flicker
    // (a single extra light keeps the room's shaders cheap; it idles at zero, never removed).
    this.light = new THREE.PointLight(0xffb764, 0, 14, 2);
    this.light.name = 'Muzzle flash light';
    this.root.add(this.light);
    this.flashPos = new THREE.Vector3();
    this.arcPos = new THREE.Vector3();
    this.flashAt = -Infinity;
    this.flashPeak = 0;
    this.arcUntil = -Infinity;
    this.time = 0;
    this.active = 0;
  }

  // ---------- events ----------

  muzzle(origin, dir, weapon, time, { sprite = true } = {}) {
    this.flashAt = time;
    this.flashPeak = weapon === 'shotgun' ? 46 : weapon === 'rifle' ? 34 : 26;
    this.flashPos.set(origin[0] + dir[0] * 0.25, origin[1] + 0.05, origin[2] + dir[2] * 0.25);
    this.flashMesh.visible = sprite;
    this.flashMesh.position.set(origin[0] + dir[0] * 0.08, origin[1] + dir[1] * 0.08, origin[2] + dir[2] * 0.08);
    this.flashMesh.scale.setScalar(weapon === 'shotgun' ? 0.42 : 0.3);
    this.active = Math.max(this.active, time + 0.12);
  }

  tracer(a, b, time) {
    if (this.tracers.length >= TRACERS) this.tracers.shift();
    this.tracers.push({ a: [...a], b: [...b], until: time + 0.06 });
    this.active = Math.max(this.active, time + 0.1);
  }

  /** A bullet striking a surface: hole, dust, chips, sparks or splinters by material. */
  impact(point, normal, dir, material, time, { hole = true } = {}) {
    const [nx, ny, nz] = normal;
    const r = Math.random;
    const out = (s) => [nx * s + (r() - 0.5) * s * 0.9, ny * s + (r() - 0.2) * s * 0.8, nz * s + (r() - 0.5) * s * 0.9];
    const metal = material === 'metal' || material === 'electronics';
    const wood = material === 'wood' || material === 'goods';
    const plaster = material === 'plaster' || material === 'ceiling' || material === 'ceramic';
    if (hole && material !== 'glass' && material !== 'water' && material !== 'fabric') {
      const tint = metal ? [0.75, 0.78, 0.82] : wood ? [0.95, 0.8, 0.62] : material === 'floor' ? [0.8, 0.78, 0.74] : [1, 1, 1];
      this.holes.add(point, normal, metal ? 0.05 : 0.075 + r() * 0.02, tint);
    }
    const chips = plaster ? 7 : wood ? 6 : metal ? 2 : material === 'fabric' ? 0 : 4;
    const chipColour = plaster ? [0.86, 0.84, 0.8] : wood ? [0.55, 0.38, 0.22] : material === 'floor' ? [0.5, 0.45, 0.4] : [0.6, 0.6, 0.62];
    for (let i = 0; i < chips; i++) {
      const [vx, vy, vz] = out(1.4 + r() * 2.4);
      const s = 0.008 + r() * 0.016;
      this.debris.spawn(point[0], point[1], point[2], vx, vy, vz, s, s * (wood ? 3 : 1), s, time, 6 + r() * 6,
        _c.setRGB(...chipColour), { spin: 30, drag: 0.6, bounce: 0.25 });
    }
    const puffs = material === 'fabric' ? 2 : plaster || material === 'floor' ? 2 : 1;
    const puffColour = material === 'fabric' ? [0.92, 0.9, 0.86] : wood ? [0.62, 0.5, 0.38] : [0.82, 0.8, 0.76];
    for (let i = 0; i < puffs; i++) {
      const [vx, vy, vz] = out(0.4 + r() * 0.5);
      const s = 0.12 + r() * 0.1;
      this.puffs.spawn(point[0] + nx * 0.05, point[1] + ny * 0.05, point[2] + nz * 0.05, vx, vy, vz, s, s, s, time, 0.7 + r() * 0.5,
        _c.setRGB(...puffColour), { drag: 3, bounce: 0, kind: 2 });
    }
    if (metal) this.burstSparks(point, normal, time, material === 'electronics' ? 14 : 7);
    this.active = Math.max(this.active, time + 8);
  }

  burstSparks(point, normal, time, count = 10, { rain = false } = {}) {
    const r = Math.random;
    for (let i = 0; i < count; i++) {
      const s = rain ? 0.6 + r() * 2 : 2 + r() * 5;
      const vx = (normal[0] + (r() - 0.5) * 1.6) * s, vy = (normal[1] + (rain ? -0.3 : 0.4) + (r() - 0.5) * 1.4) * s;
      const vz = (normal[2] + (r() - 0.5) * 1.6) * s;
      this.sparks.spawn(point[0], point[1], point[2], vx, vy, vz, 1, 0.035 + r() * 0.04, 1, time, 0.25 + r() * (rain ? 0.9 : 0.35),
        _c.setRGB(1, 0.62 + r() * 0.3, 0.25 + r() * 0.2), { drag: 1.2, bounce: 0.35, kind: 3 });
    }
    this.active = Math.max(this.active, time + 1.4);
  }

  /** Glass breaking: a display case, cooler door, window or screen. */
  shatter(point, normal, dir, time, { kind = 'case', size = 1 } = {}) {
    const r = Math.random;
    const colour = kind === 'screen' ? SCREEN : GLASS;
    const n = Math.round((kind === 'screen' ? 16 : kind === 'pane' ? 46 : 36) * size);
    for (let i = 0; i < n; i++) {
      const s = 1.2 + r() * 3.2;
      const vx = (dir[0] * 0.8 + normal[0] * 0.2 + (r() - 0.5) * 1.1) * s;
      const vy = (0.3 + (r() - 0.3) * 1.2) * s * 0.6;
      const vz = (dir[2] * 0.8 + normal[2] * 0.2 + (r() - 0.5) * 1.1) * s;
      const sz = 0.015 + r() * r() * 0.07;
      const ox = (r() - 0.5) * 0.3, oy = (r() - 0.5) * 0.25, oz = (r() - 0.5) * 0.3;
      this.shards.spawn(point[0] + ox, point[1] + oy, point[2] + oz, vx, vy, vz, sz, sz, sz, time, 40 + r() * 20,
        _c.setRGB(...colour), { spin: 24, drag: 0.3, bounce: 0.22 });
    }
    // Glints of powdered glass.
    for (let i = 0; i < 3; i++) {
      const s = 0.1 + r() * 0.12;
      this.puffs.spawn(point[0], point[1], point[2], dir[0] * 0.6, 0.2, dir[2] * 0.6, s, s, s, time, 0.35, _c.setRGB(0.9, 0.95, 1), { drag: 3, kind: 2 });
    }
    this.cracks.add(point, normal, kind === 'screen' ? 0.35 : 0.55 + r() * 0.25, [1, 1, 1]);
    if (kind === 'screen') {
      this.burstSparks(point, normal, time, 18);
      this.flicker(point, time, 0.35);
    }
    this.active = Math.max(this.active, time + 8);
  }

  /** Bottles and glasses bursting on a bar or shelf: glass, a splash and a spill on the floor. */
  bottles(point, normal, dir, time, count = 2) {
    const r = Math.random;
    for (let b = 0; b < count; b++) {
      const c = r() < 0.45 ? BOTTLE_GREEN : r() < 0.6 ? BOTTLE_BROWN : GLASS;
      const liquid = LIQUIDS[Math.floor(r() * LIQUIDS.length)];
      const ox = (r() - 0.5) * 0.35, oz = (r() - 0.5) * 0.35, oy = (r() - 0.5) * 0.2;
      const p = [point[0] + ox, point[1] + oy, point[2] + oz];
      for (let i = 0; i < 12; i++) {
        const s = 0.8 + r() * 2.6, sz = 0.012 + r() * 0.035;
        this.shards.spawn(p[0], p[1], p[2], (dir[0] * 0.6 + (r() - 0.5)) * s, (0.4 + r() * 0.8) * s * 0.5, (dir[2] * 0.6 + (r() - 0.5)) * s,
          sz, sz, sz, time, 40, _c.setRGB(...c), { spin: 20, drag: 0.3, bounce: 0.2 });
      }
      for (let i = 0; i < 4; i++) {
        const s = 0.07 + r() * 0.08;
        this.puffs.spawn(p[0], p[1], p[2], (dir[0] * 0.8 + (r() - 0.5)) * 1.3, 0.5 + r() * 0.9, (dir[2] * 0.8 + (r() - 0.5)) * 1.3,
          s, s, s, time, 0.55, _c.setRGB(...liquid), { drag: 1.5, kind: 2 });
      }
      const fx = p[0] + dir[0] * 0.3, fz = p[2] + dir[2] * 0.3;
      this.stains.add([fx, this.floorAt(fx, fz), fz], [0, 1, 0], 0.35 + r() * 0.35, liquid.map((v) => v * 0.8), r() * 6, 0.006);
    }
    this.active = Math.max(this.active, time + 8);
  }

  /** Stock knocked off a shelf: boxes, cans or books tumble to the floor and stay there. */
  spill(point, dir, time, { count = 4, books = false } = {}) {
    const r = Math.random;
    for (let i = 0; i < count; i++) {
      const w = books ? 0.16 + r() * 0.06 : 0.07 + r() * 0.12, h = books ? 0.035 + r() * 0.03 : 0.08 + r() * 0.14, d = books ? 0.22 : 0.06 + r() * 0.1;
      const s = 0.6 + r() * 1.6;
      this.items.spawn(point[0] + (r() - 0.5) * 0.3, point[1] + (r() - 0.5) * 0.25, point[2] + (r() - 0.5) * 0.3,
        (dir[0] * 0.7 + (r() - 0.5) * 0.8) * s, 0.4 + r() * 1.2, (dir[2] * 0.7 + (r() - 0.5) * 0.8) * s,
        w, h, d, time, 600, _c.setHex(ITEM_COLOURS[Math.floor(r() * ITEM_COLOURS.length)]), { spin: 9, drag: 0.2, bounce: 0.28 });
    }
    this.active = Math.max(this.active, time + 6);
  }

  /** A light fixture or wiring struck overhead: sparks rain down and the light stutters. */
  fixture(point, time) {
    this.burstSparks(point, [0, -1, 0], time, 22, { rain: true });
    this.flicker(point, time, 0.6);
  }

  flicker(point, time, seconds) {
    this.arcPos.set(point[0], point[1] - 0.1, point[2]);
    this.arcUntil = time + seconds;
    this.active = Math.max(this.active, time + seconds + 0.1);
  }

  // ---------- per frame ----------

  /** @returns {number} 0..1 how much the room lights should dip for an arcing fixture */
  update(time, dt, camera) {
    this.time = time;
    // Lights: the flash decays in ~60 ms; an arcing fixture stutters.
    const flashAge = time - this.flashAt, light = this.light;
    if (flashAge >= 0 && flashAge < 0.09) {
      light.position.copy(this.flashPos);
      light.color.setHex(0xffb764);
      light.distance = 14;
      light.intensity = this.flashPeak * Math.exp(-flashAge * 45);
    } else if (time < this.arcUntil) {
      light.position.copy(this.arcPos);
      light.color.setHex(0xbfe0ff);
      light.distance = 7;
      light.intensity = Math.sin(time * 91) * Math.sin(time * 37) > 0.1 ? 9 : 0.4;
    } else light.intensity = 0;
    this.flashMesh.visible = this.flashMesh.visible && flashAge < 0.045;
    if (this.flashMesh.visible && camera) this.flashMesh.quaternion.copy(camera.quaternion);
    if (time > this.active && !this.shards.n && !this.items.n) return 0;
    const floorAt = this.floorAt;
    this.shards.step(dt, time, floorAt);
    this.items.step(dt, time, floorAt);
    this.debris.step(dt, time, floorAt, { shrink: 2 });
    this.sparks.step(dt, time, floorAt, { stretch: true });
    this.puffs.step(dt, time, floorAt, { face: camera?.quaternion ?? null, shrink: 0.5 });
    // Tracers.
    let live = 0;
    for (const t of this.tracers) if (t.until > time) this.tracers[live++] = t;
    this.tracers.length = live;
    const pos = this.tracerLines.geometry.attributes.position;
    for (let i = 0; i < live; i++) {
      const { a, b } = this.tracers[i];
      pos.setXYZ(i * 2, a[0], a[1], a[2]);
      pos.setXYZ(i * 2 + 1, b[0], b[1], b[2]);
    }
    this.tracerLines.geometry.setDrawRange(0, live * 2);
    pos.needsUpdate = live > 0;
    return time < this.arcUntil ? (Math.sin(time * 53) > 0 ? 0.55 : 0.05) : 0;
  }

  dispose() {
    for (const t of this.textures) t.dispose();
    this.root.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
      if (o.material) for (const m of [].concat(o.material)) m.dispose();
    });
    this.root.removeFromParent();
  }
}
