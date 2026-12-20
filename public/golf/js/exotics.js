// Local-only downloaded car models (personal testing; non-commercial / unclear licences).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const EXOTICS_BASE = globalThis.document?.querySelector?.('meta[name="golf-exotics"]')?.content || '/golf/exotics/'; // set the meta tag to a bucket address to host the models elsewhere

export const EXOTICS = ["mclaren", "bolide", "divo", "mustang", "mache", "rb22", "supra", "gt3rs", "f1", "f40", "huayra", "revuelto", "laferrari", "countach", "fordgt", "amg", "jesko", "attack", "m600lt", "mp45", "mp421", "gt3", "c8", "tesla"];
const FLIP = { mclaren: 1, bolide: 1, corvette: 1, divo: 1, mustang: 1, mache: 1, rb22: 1, supra: 1, gt3rs: 1, f1: 1, f40: 1, huayra: 1, revuelto: 1, countach: 1, fordgt: 1, jesko: 1, attack: 1, m600lt: 1, mp45: 1, mp421: 1, gt3: 1, c8: 1, tesla: 1 }; // models exported nose-to-+z
const LENGTH = { rb22: 5.4, mp45: 4.5, mp421: 4.6, alphard: 4.99, f40: 4.4, supra: 4.5, countach: 4.2 };

// Heavy downloads: snap vertices to a small grid and drop the triangles that collapse.
function thin(g, cell) {
  const P = g.getAttribute('position').array, U = g.getAttribute('uv').array, N = g.getAttribute('normal').array;
  const seen = new Map(), p = [], u = [], n = [];
  for (let t = 0; t < P.length / 9; t++) {
    const keys = [0, 1, 2].map(k => { const i = (t * 3 + k) * 3, key = Math.round(P[i] / cell) + ',' + Math.round(P[i + 1] / cell) + ',' + Math.round(P[i + 2] / cell); if (!seen.has(key)) seen.set(key, i); return key; });
    if (keys[0] === keys[1] || keys[1] === keys[2] || keys[0] === keys[2]) continue;
    for (let k = 0; k < 3; k++) { const v = t * 3 + k, r = seen.get(keys[k]); p.push(P[r], P[r + 1], P[r + 2]); n.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); u.push(U[v * 2], U[v * 2 + 1]); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  return out;
}

function shrink(tex) {
  const img = tex?.image;
  if (!img?.width || Math.max(img.width, img.height) <= 1024) return;
  const k = 1024 / Math.max(img.width, img.height);
  const c = document.createElement('canvas');
  c.width = Math.max(1, img.width * k | 0); c.height = Math.max(1, img.height * k | 0);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  tex.image = c; tex.needsUpdate = true;
}

// Glossy paint needs a sky, horizon and sunlit bounce to reflect cleanly.
let sky = null;
function skyReflection() {
  if (sky) return sky;
  const W = 256, H = 128;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const fade = g.createLinearGradient(0, 0, 0, H);
  for (const [at, colour] of [
    [0, '#2e5c9e'], [0.28, '#6694cc'], [0.46, '#dce8f4'],
    [0.50, '#ffffff'], [0.52, '#8b8880'], [0.68, '#464540'], [1, '#1e1e1c'],
  ]) fade.addColorStop(at, colour);
  g.fillStyle = fade; g.fillRect(0, 0, W, H);
  // Soft sunlit glow and cloud bands along the sky hemisphere for realistic clearcoat reflections.
  const sun = g.createRadialGradient(W * 0.68, H * 0.28, 2, W * 0.68, H * 0.28, W * 0.22);
  sun.addColorStop(0, 'rgba(255,250,235,0.95)');
  sun.addColorStop(0.22, 'rgba(255,238,200,0.45)');
  sun.addColorStop(1, 'rgba(255,238,200,0)');
  g.fillStyle = sun; g.fillRect(0, 0, W, H * 0.52);
  g.fillStyle = 'rgba(245,248,252,0.18)';
  for (const [cx, cy, rx, ry] of [[50, 26, 48, 7], [150, 34, 62, 8], [218, 22, 34, 6], [96, 42, 54, 5]]) {
    g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
  }
  sky = new THREE.CanvasTexture(c);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.colorSpace = THREE.SRGBColorSpace;
  return sky;
}

function bake(scene, name) {
  scene.updateMatrixWorld(true);
  const groups = new Map();
  scene.traverse(o => {
    if (!o.isMesh) return;
    if (/^(floor|back|carshadow)$/i.test(o.material?.name ?? '')) return; // studio backdrop and fake shadow
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const pos = g.getAttribute('position');
    if (!pos?.count) return;
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') g.deleteAttribute(key);
    }
    for (const [key, n] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const a = g.getAttribute(key);
      if (!a) {
        if (key === 'uv') g.setAttribute(key, new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
        continue;
      }
      if (!(a.array instanceof Float32Array) || a.isInterleavedBufferAttribute || a.itemSize !== n) {
        const out = new Float32Array(pos.count * n);
        for (let i = 0; i < pos.count; i++) for (let j = 0; j < n; j++) out[i * n + j] = a.getComponent(i, j);
        g.setAttribute(key, new THREE.BufferAttribute(out, n));
      }
    }
    g.applyMatrix4(o.matrixWorld);
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!groups.has(m)) groups.set(m, []);
    groups.get(m).push(g);
  });
  const all = new THREE.Box3();
  let tris = 0;
  for (const list of groups.values()) for (const g of list) { g.computeBoundingBox(); all.union(g.boundingBox); tris += g.getAttribute('position').count / 3; }
  const span = all.getSize(new THREE.Vector3()), unit = Math.max(span.x, span.z) / (LENGTH[name] ?? 4.6);
  const cell = 0; // full-detail geometry: no thinning
  const body = new THREE.Group();
  for (const [m, list] of groups) {
    for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.emissiveMap, m.aoMap]) shrink(t);
    if ('metalness' in m) {
      m.metalness = Math.min(m.metalness, .45);
      m.roughness = THREE.MathUtils.clamp(m.roughness, .14, .88);
      m.envMap = skyReflection();
      m.envMapIntensity = 1.15;
      if (!m.map && m.color.r + m.color.g + m.color.b < .06) m.color.setRGB(.022, .023, .026);
    }
    // The Roadster file marks every part see-through; draw it solid.
    if (name === 'tesla') { m.transparent = false; m.depthWrite = true; m.alphaTest = 0; m.opacity = 1; }
    let g = mergeGeometries(list);
    if (cell && g) g = thin(g, cell * unit);
    if (g?.getAttribute('position')?.count) body.add(new THREE.Mesh(g, m));
  }
  let box = new THREE.Box3().setFromObject(body);
  let size = box.getSize(new THREE.Vector3());
  const turn = new THREE.Group(); turn.add(body);
  turn.rotation.y = (size.x > size.z ? Math.PI / 2 : 0) + (FLIP[name] ? Math.PI : 0);
  const scaled = new THREE.Group(); scaled.add(turn);
  scaled.scale.setScalar((LENGTH[name] ?? 4.6) / Math.max(size.x, size.z));
  box = new THREE.Box3().setFromObject(scaled);
  const mid = box.getCenter(new THREE.Vector3());
  scaled.position.set(-mid.x, -box.min.y, -mid.z);
  const root = new THREE.Group(); root.add(scaled); root.matrixAutoUpdate = false; root.visible = false;
  return root;
}

export class Exotics {
  constructor(parent) {
    this.parent = parent;
    this.cars = new Map();
    this.loader = new GLTFLoader();
    this.direction = new THREE.Vector3();
    this.failed = new Set();
    this.busy = false;
    this.last = null;
    this.begin();
  }

  // A vehicle in the simulation's 360 m window can be behind a wall, on
  // another deck or several blocks away. Choose one subject per frame.
  // Never retain a queue of cars that the player has already passed.
  begin(eye, orientation, focus) {
    for (const car of this.cars.values()) car.visible = false;
    this.eye = eye;
    this.focus = typeof focus === 'string' && focus.startsWith('exotic:') ? focus : null;
    this.subject = null;
    this.score = Infinity;
    this.direction.set(0, 0, -1);
    if (orientation) this.direction.applyQuaternion(orientation);
  }

  place(name, matrix, cockpit = false) {
    const selected = this.focus === 'exotic:' + name;
    const car = this.cars.get(name);
    if (selected) {
      this.subject = name;
    } else if (this.eye) {
      const p = matrix.elements;
      const dx = p[12] - this.eye.x, dy = p[13] - this.eye.y, dz = p[14] - this.eye.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      // Leave the ordinary instanced coupe in distant views. At street
      // level consider cars on this deck and in the forward view only.
      if (d2 > 90 * 90) return false;
      if (!this.focus && d2 <= 26 * 26 && dy < .6 && dy > -4.4) {
        const dir = this.direction;
        const ahead = dx * dir.x + (dy + .7) * dir.y + dz * dir.z;
        if (ahead > 0 && ahead * ahead > .45 * d2) {
          const score = d2 / ahead;
          if (score < this.score) { this.score = score; this.subject = name; }
        }
      }
    }
    if (!car) return false;
    if (!cockpit) {
      car.matrix.copy(matrix);
      car.matrixWorldNeedsUpdate = true;
      car.visible = true;
    }
    return true;
  }

  end(time) {
    const name = this.subject;
    if (name !== this.last || time < this.since) {
      this.last = name;
      this.since = time;
    }
    // Brief glimpses while rotating the camera or cycling the lift should
    // not start a large download. A car already being driven takes priority.
    if (!name || this.busy || this.cars.has(name) || this.failed.has(name) ||
        time - this.since < .16) return;
    this.busy = true;
    const fail = error => {
      this.failed.add(name);
      this.busy = false;
      console.error('car failed', name, error);
    };
    this.loader.load(EXOTICS_BASE + name + '.glb', g => {
      try {
        const car = bake(g.scene, name);
        this.cars.set(name, car);
        this.parent.add(car);
        this.busy = false;
      } catch (error) { fail(error); }
    }, undefined, fail);
  }
}
