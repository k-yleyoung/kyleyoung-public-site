// Local-only downloaded car models (personal testing; non-commercial / unclear licences).
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
const EXOTICS_BASE = document.querySelector('meta[name="golf-exotics"]')?.content || '/golf/exotics/'; // set the meta tag to a bucket address to host the models elsewhere

export const EXOTICS = ["mclaren", "bolide", "corvette", "divo", "mustang", "mache", "rb22", "alphard", "supra", "gt3rs", "f1", "f40", "huayra", "revuelto", "laferrari", "countach", "fordgt", "amg", "jesko", "attack", "m600lt", "mp45", "mp421", "gt3", "c8", "tesla"];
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
  if (!img?.width || Math.max(img.width, img.height) <= 512) return;
  const k = 512 / Math.max(img.width, img.height);
  const c = document.createElement('canvas');
  c.width = Math.max(1, img.width * k | 0); c.height = Math.max(1, img.height * k | 0);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  tex.image = c; tex.needsUpdate = true;
}

// Glossy paint needs something to reflect, or black cars render as a flat black shape.
let sky = null;
function skyReflection() {
  if (sky) return sky;
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const g = c.getContext('2d'), fade = g.createLinearGradient(0, 0, 0, 32);
  for (const [at, colour] of [[0, '#6f97c8'], [0.46, '#e8eef4'], [0.54, '#8a8a84'], [1, '#33332f']]) fade.addColorStop(at, colour);
  g.fillStyle = fade; g.fillRect(0, 0, 64, 32);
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
    const g = new THREE.BufferGeometry();
    const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    for (const [key, n] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const a = src.getAttribute(key), count = src.getAttribute('position').count;
      const out = new Float32Array(count * n);
      if (a) for (let i = 0; i < count; i++) for (let j = 0; j < n; j++) out[i * n + j] = a.getComponent(i, j);
      g.setAttribute(key, new THREE.BufferAttribute(out, n));
    }
    g.applyMatrix4(o.matrixWorld);
    if (!src.getAttribute('normal')) g.computeVertexNormals();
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
    if ('metalness' in m) { m.metalness = Math.min(m.metalness, .25); m.roughness = Math.max(m.roughness, .35); m.envMap = skyReflection(); m.envMapIntensity = .7;
      if (!m.map && m.color.r + m.color.g + m.color.b < .06) m.color.setRGB(.022, .023, .026); }
    // The Roadster file marks every part see-through; draw it solid.
    if (name === 'tesla') { m.transparent = false; m.depthWrite = true; m.alphaTest = 0; m.opacity = 1; }
    let g = mergeGeometries(list);
    if (cell) g = thin(g, cell * unit);
    if (g.getAttribute('position').count) body.add(new THREE.Mesh(g, m));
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
    this.cars = new Map();
    const loader = new GLTFLoader();
    // One at a time, so a big download does not freeze the game.
    const load = i => {
      const name = EXOTICS[i];
      if (!name) return;
      loader.load(EXOTICS_BASE + name + '.glb', g => {
        const car = bake(g.scene, name);
        this.cars.set(name, car); parent.add(car);
        load(i + 1);
      }, undefined, e => { console.error('car failed', name, e); load(i + 1); });
    };
    load(0);
  }
  hide() { for (const c of this.cars.values()) c.visible = false; }
  place(name, matrix) {
    const c = this.cars.get(name);
    if (!c) return false;
    c.matrix.copy(matrix); c.matrixWorldNeedsUpdate = true; c.visible = true;
    return true;
  }
}
