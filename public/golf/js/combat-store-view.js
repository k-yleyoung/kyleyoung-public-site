// The supercenter's sporting goods counter (combat-shop.js sportingCounter): a glass case of
// ammunition and knives, the long guns on a slatwall behind the clerk's aisle and a plain
// department sign. Generic: no makers' names or marks.
import * as THREE from 'three';
import { armoryModel } from './armory-models.js';
import { M, Mesher } from './vehicles-view.js';

const hex = (h) => new THREE.Color(h).toArray();
const LAMINATE = hex(0x3a3f44), TRIM = hex(0xb9c0c4), KICK = hex(0x1f2326), DECK = hex(0xd9dcd8);
const SLAT = hex(0xe9e7e1), GROOVE = hex(0x9c9a94), BAR = hex(0x2c3134), FELT = hex(0x2f3b33);
const BOXES = [0x2f6d3a, 0xb8462f, 0x1f4f86, 0xd7a43a, 0x6c6f73].map(hex);
const RACK = ['shotgun', 'doublebarrel', 'rimfire', 'hunting', 'sniper', 'shotgun'];

/** The counter, case contents, gun wall and sign for a counter prop (layout frame). */
export function sportingGoodsView(prop) {
  const group = new THREE.Group();
  group.name = 'sporting-goods';
  group.position.set(prop.x, 0, prop.z);
  group.rotation.y = -prop.rot; // local -Z faces the customer, +Z the wall (like checkout displays)
  const L = prop.d, W = prop.w, h = prop.h, back = prop.back ?? W / 2 + 0.9;
  const m = new Mesher();

  // The case: a laminate base, a steel-trimmed glass box on top with two felt shelves.
  m.box(L - 0.04, 0.08, W - 0.06, 0, 0.04, 0.01, KICK);
  m.box(L, 0.5, W, 0, 0.33, 0, LAMINATE);
  m.box(L + 0.01, 0.02, W + 0.01, 0, 0.585, 0, TRIM);
  m.box(L - 0.04, 0.012, W - 0.05, 0, 0.6, 0, FELT);
  m.box(L - 0.04, 0.012, W * 0.5, 0, 0.77, W * 0.2, FELT);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(0.02, h - 0.58, 0.02, sx * (L / 2 - 0.01), (h + 0.58) / 2, sz * (W / 2 - 0.01), TRIM);
  for (const sz of [-1, 1]) m.box(L, 0.02, 0.02, 0, h, sz * (W / 2 - 0.01), TRIM);
  // Ammunition boxes in rows on the felt, knives laid out on the upper shelf.
  for (let i = 0; i < 9; i++) {
    const x = -L / 2 + 0.22 + i * 0.27;
    m.box(0.11, 0.07, 0.07, x, 0.642, -0.08, BOXES[i % BOXES.length]);
    m.box(0.11, 0.07, 0.07, x + 0.02, 0.642, 0.04, BOXES[(i + 2) % BOXES.length]);
  }
  for (let i = 0; i < 4; i++) m.geometry(armoryModel('knife'), null, M(-0.9 + i * 0.55, 0.785, W * 0.2, -Math.PI / 2, 0.2, 0));

  // The slatwall behind the clerk with a rest ledge and cradles, six long guns standing in it.
  const wz = back - 0.02;
  m.box(L + 0.6, 1.7, 0.03, 0, 1.6, wz, SLAT);
  for (let k = 0; k < 11; k++) m.box(L + 0.6, 0.012, 0.012, 0, 0.82 + k * 0.15, wz - 0.016, GROOVE);
  m.box(L + 0.4, 0.06, 0.16, 0, 0.88, wz - 0.09, BAR);
  m.box(L + 0.4, 0.03, 0.06, 0, 1.55, wz - 0.04, BAR);
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1));
  RACK.forEach((id, i) => {
    const g = armoryModel(id);
    g.computeBoundingBox();
    const x = (i - (RACK.length - 1) / 2) * 0.42;
    const placed = new THREE.Matrix4().makeTranslation(x, 0.91 - g.boundingBox.min.x, wz - 0.1).multiply(basis);
    m.geometry(g, null, placed);
    m.box(0.05, 0.04, 0.09, x, 1.55, wz - 0.07, BAR);
  });
  // A barrel of bats at the end of the counter.
  m.box(0.4, 0.55, 0.4, L / 2 + 0.35, 0.275, 0.05, hex(0x51585d));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    m.geometry(armoryModel('bat'), null, M(L / 2 + 0.35 + Math.cos(a) * 0.08, 0.1, 0.05 + Math.sin(a) * 0.08, 0, a, Math.PI / 2 - 0.12));
  }
  const solid = new THREE.Mesh(m.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 }));
  solid.name = 'sporting-goods-case';
  group.add(solid);

  // Glass: the front, the ends and the top of the case.
  const glass = new THREE.MeshStandardMaterial({ color: 0xd8ecef, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false });
  const pane = (w, hh, d, x, y, z) => { const p = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), glass); p.position.set(x, y, z); group.add(p); };
  pane(L - 0.03, h - 0.6, 0.008, 0, (h + 0.6) / 2, -W / 2 + 0.01);
  pane(L - 0.03, 0.008, W - 0.03, 0, h - 0.004, 0);
  for (const sx of [-1, 1]) pane(0.008, h - 0.6, W - 0.03, sx * (L / 2 - 0.01), (h + 0.6) / 2, 0);

  // The department sign over the gun wall.
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.46), new THREE.MeshBasicMaterial({ color: 0xffffff, map: signTexture(), toneMapped: false }));
  sign.position.set(0, 2.72, wz - 0.03);
  sign.rotation.y = Math.PI;
  sign.name = 'sporting-goods-sign';
  group.add(sign);
  return group;
}

function signTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 180;
  const x = c.getContext('2d');
  x.fillStyle = '#1f5d3a'; x.fillRect(0, 0, 1024, 180);
  x.fillStyle = '#f4f1e8'; x.fillRect(0, 150, 1024, 6);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'bold 84px Arial, sans-serif'; x.fillText('SPORTING GOODS', 512, 72);
  x.font = '30px Arial, sans-serif'; x.fillText('Hunting  ·  Fishing  ·  Camping  —  ID required for firearms', 512, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
