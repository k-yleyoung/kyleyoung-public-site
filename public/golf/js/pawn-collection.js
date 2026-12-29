// The pawn desk offers local collectible editions. All finishes are cosmetic.
// Keep purchases, ownership and multiplayer equipment slots exactly as they were.
import * as THREE from 'three';
import { armoryModel } from './armory-models.js';
import { readProgress, writeProgress } from './progress-session.js';
const KEY = 'cta.pawn-paint.v1';
export const EDITIONS = [
  ['Original', '#cfdbdb', [1, 1, 1]],
  ['Grand River', '#6ad9fa', [0.28, 2.65, 4.1]],
  ['Copperhead', '#ff9944', [3.68, 1.31, 0.36]],
  ['Black cherry', '#fc6681', [3.24, 0.31, 0.91]],
  ['Northern lights', '#91f7b6', [0.54, 3.24, 1.72]],
  ['Blue hour', '#b097ff', [1.86, 0.67, 4]],
];
/** Every gun the pawn counter sells has the six finishes. */
const names = ['pistol', 'shotgun', 'rifle', 'revolver', 'rimfire', 'doublebarrel', 'hunting', 'sniper']; // every gun sold at the counter (combat-shop.js)
export function edition(id) {
  return EDITIONS[Number.isInteger(id) && id >= 0 && id < EDITIONS.length ? id : 0];
}
export class Collection {
  constructor(storage) {
    this.selected = {};
    try {
      this.storage = storage ?? globalThis.localStorage;
      const raw = JSON.parse(readProgress(this.storage, KEY) ?? 'null');
      for (const key of names) this.selected[key] = EDITIONS.indexOf(edition(raw?.[key]));
    } catch {
      /* Available in memory if storage is off. */
    }
  }
  choose(key, index) {
    if (!names.includes(key) || EDITIONS.indexOf(edition(index)) !== index) return false;
    try {
      const next = { ...this.selected, [key]: index };
      if (!writeProgress(this.storage, KEY, JSON.stringify(next))) return false;
    } catch {
      return false;
    }
    this.selected[key] = index;
    return true;
  }
  name(key, label) {
    const index = this.selected[key];
    return index ? label + ' · ' + edition(index)[0] : label;
  }
}

// Small painter's projection of the actual prop mesh. A shop needs no second
// WebGL device or render loop even with several independent previews.
export function paintCard(canvas, key, index) {
  if (!names.includes(key)) return;
  const ctx = canvas.getContext('2d');
  const model = armoryModel(key);
  model.rotateY(-0.38);
  model.rotateX(0.22);
  model.rotateZ(0.12);
  model.computeBoundingBox();
  const { position, color, normal } = model.attributes;
  const tint = edition(index)[2],
    mid = model.boundingBox.getCenter(new THREE.Vector3()),
    size = model.boundingBox.getSize(new THREE.Vector3());
  const scale = Math.min(228 / size.x, 85 / size.y);
  const light = new THREE.Vector3(-0.57, 0.81, 1).normalize();
  const faces = [];
  for (let i = 0; i < position.count; i += 3) {
    const n = new THREE.Vector3().fromBufferAttribute(normal, i);
    if (n.z < 0) continue;
    const c = new THREE.Color().fromBufferAttribute(color, i).multiply(new THREE.Color(...tint));
    const lit = c.multiplyScalar(0.82 + Math.max(0, n.dot(light)) * 0.88);
    const p = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(position, i + j).sub(mid));
    faces.push({ p, paint: '#' + lit.getHexString(), z: p[0].z + p[1].z + p[2].z });
  }
  model.dispose();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.lineWidth = 0.79;
  ctx.lineJoin = 'round';
  for (const { p, paint } of faces.sort((a, b) => a.z - b.z)) {
    ctx.fillStyle = ctx.strokeStyle = paint;
    ctx.beginPath();
    for (const v of p) ctx.lineTo(v.x * scale, -v.y * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
