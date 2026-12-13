// Drawing the ambulance service: a white Type III ambulance (van cab and box body) with a red belt
// stripe, generic "AMBULANCE / EMERGENCY MEDICAL SERVICES" markings, red and white warning lights that
// flash in alternating banks with glow at night, rear doors that swing open, the wheeled stretcher (cot)
// with its legs that fold as it is loaded, the orange jump bag, and the sheet over someone who has died.
// Everything is built from a few boxes and cylinders with vertex colour; meshes are made once per unit
// (two at most) and only moved per frame.
import * as THREE from 'three';
import { Builder } from './fire-ruins.js';
import { EMS, SCENE } from './ems-core.js';

const C = (hex) => new THREE.Color(hex);
const WHITE = C(0xf2f3f0), RED = C(0xc4161c), DARK = C(0x22252a), GLASS = C(0x1b2633), GREY = C(0x7d838a), LIGHT_GREY = C(0xd3d7db),
  CHROME = C(0xb9bec4), BLACK = C(0x111214), TYRE = C(0x18191b), HUB = C(0x9aa0a6), AMBER = C(0xe08a1e), NAVY = C(0x1d2740),
  ORANGE = C(0xe0591b), LAMP = C(0x2b2b2b);

/** Lamps: [x, y, z, sx, sy, sz, colour 'r'|'w'|'a', bank 0|1, glow]. Local frame: facing -z, y up. */
const LAMPS = [
  // Front of the box (above the cab), the roof bar on the cab, the grille.
  [-1.04, 2.79, -0.64, 0.3, 0.15, 0.05, 'r', 0, 1], [1.04, 2.79, -0.64, 0.3, 0.15, 0.05, 'r', 1, 1], [0, 2.79, -0.64, 0.34, 0.15, 0.05, 'w', 0, 1],
  [-0.48, 2.14, -1.75, 0.38, 0.11, 0.26, 'r', 1, 1], [0, 2.14, -1.75, 0.3, 0.11, 0.26, 'w', 1, 0], [0.48, 2.14, -1.75, 0.38, 0.11, 0.26, 'r', 0, 1],
  [-0.36, 0.9, -3.08, 0.16, 0.08, 0.03, 'r', 0, 0], [0.36, 0.9, -3.08, 0.16, 0.08, 0.03, 'r', 1, 0],
  // Box corners on the sides, the mid-body flashers.
  [-1.17, 2.79, -0.42, 0.05, 0.15, 0.3, 'r', 1, 1], [1.17, 2.79, -0.42, 0.05, 0.15, 0.3, 'r', 0, 1],
  [-1.17, 2.79, 2.88, 0.05, 0.15, 0.3, 'r', 0, 1], [1.17, 2.79, 2.88, 0.05, 0.15, 0.3, 'r', 1, 1],
  [-1.17, 1.33, -0.25, 0.05, 0.12, 0.22, 'r', 0, 0], [1.17, 1.33, -0.25, 0.05, 0.12, 0.22, 'r', 1, 0],
  [-1.17, 1.33, 2.86, 0.05, 0.12, 0.22, 'r', 1, 0], [1.17, 1.33, 2.86, 0.05, 0.12, 0.22, 'r', 0, 0],
  // Rear: red corners and the amber in the middle.
  [-1.0, 2.79, 3.08, 0.3, 0.15, 0.05, 'r', 1, 1], [1.0, 2.79, 3.08, 0.3, 0.15, 0.05, 'r', 0, 1], [0, 2.79, 3.08, 0.34, 0.15, 0.05, 'a', 1, 1],
];
/** Steady lamps: headlights, tail lights, scene floods. [x, y, z, sx, sy, sz, kind]. */
const STEADY = [
  [-0.76, 0.98, -3.07, 0.34, 0.18, 0.04, 'head'], [0.76, 0.98, -3.07, 0.34, 0.18, 0.04, 'head'],
  [-1.0, 1.05, 3.08, 0.22, 0.32, 0.04, 'tail'], [1.0, 1.05, 3.08, 0.22, 0.32, 0.04, 'tail'],
  [-1.17, 2.6, 0.7, 0.04, 0.16, 0.55, 'flood'], [1.17, 2.6, 0.7, 0.04, 0.16, 0.55, 'flood'], [0, 2.6, 3.08, 0.7, 0.12, 0.04, 'flood'],
];
const LAMP_ON = { r: C(0xff1a12).multiplyScalar(3.2), w: C(0xffffff).multiplyScalar(3.0), a: C(0xffa21a).multiplyScalar(3.0) };
const LAMP_OFF = { r: C(0x4a0c0a), w: C(0x5a5d60), a: C(0x5a3a10) };

function cylinder(B, x, y, z, radius, width, colour, segments = 14) {
  // A wheel: axis along x.
  const half = width / 2;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2, a1 = ((i + 1) / segments) * Math.PI * 2;
    const y0 = Math.cos(a0) * radius, z0 = Math.sin(a0) * radius, y1 = Math.cos(a1) * radius, z1 = Math.sin(a1) * radius;
    const ny = Math.cos((a0 + a1) / 2), nz = Math.sin((a0 + a1) / 2);
    const quad = [[x - half, y + y0, z + z0], [x + half, y + y0, z + z0], [x + half, y + y1, z + z1], [x - half, y + y1, z + z1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { B.pos.push(...quad[k]); B.nrm.push(0, ny, nz); B.col.push(colour.r, colour.g, colour.b); }
    for (const side of [-1, 1]) {
      const cx = x + side * half;
      const tri = side > 0 ? [[cx, y, z], [cx, y + y0, z + z0], [cx, y + y1, z + z1]] : [[cx, y, z], [cx, y + y1, z + z1], [cx, y + y0, z + z0]];
      for (const p of tri) { B.pos.push(...p); B.nrm.push(side, 0, 0); B.col.push(HUB.r * 0.6, HUB.g * 0.6, HUB.b * 0.6); }
    }
  }
}

/** The ambulance body, facing -z, ground at y = 0, 6.1 m long. */
export function ambulanceGeometry() {
  const B = new Builder();
  // Cab: hood, grille, bumper, cab, glass, mirrors.
  B.box(0, 0.98, -2.55, 1.96, 0.52, 1.0, WHITE, { pitch: 0.1 });
  B.box(0, 0.86, -3.06, 1.2, 0.36, 0.04, DARK);
  for (let k = 0; k < 4; k++) B.box(0, 0.74 + k * 0.08, -3.075, 1.12, 0.02, 0.02, GREY);
  B.box(0, 0.56, -3.0, 2.02, 0.24, 0.2, DARK);
  B.box(0, 1.33, -1.45, 2.0, 1.42, 1.75, WHITE);
  B.box(0, 1.64, -2.22, 1.86, 0.76, 0.05, GLASS, { pitch: -0.5 });
  for (const s of [-1, 1]) {
    B.box(s * 1.005, 1.66, -1.5, 0.03, 0.56, 1.05, GLASS);
    B.box(s * 1.006, 1.08, -1.4, 0.02, 0.2, 1.75, RED);
    B.box(s * 1.18, 1.56, -1.98, 0.06, 0.32, 0.2, BLACK);
    B.box(s * 1.08, 1.5, -1.98, 0.16, 0.04, 0.04, BLACK);
    B.box(s * 1.006, 1.08, -2.55, 0.02, 0.2, 1.0, RED, { pitch: 0.1 });
  }
  B.box(0, 2.05, -1.35, 1.92, 0.06, 1.5, WHITE);
  // Roof bar housing.
  B.box(0, 2.1, -1.75, 1.42, 0.06, 0.32, LAMP);
  // Box body, its trim and stripes.
  B.box(0, 1.79, 1.25, 2.3, 2.22, 3.6, WHITE);
  B.box(0, 2.91, 1.25, 2.26, 0.04, 3.56, LIGHT_GREY);
  for (const s of [-1, 1]) {
    B.box(s * 1.158, 1.33, 1.25, 0.02, 0.28, 3.6, RED);
    B.box(s * 1.158, 2.5, 1.25, 0.02, 0.06, 3.6, RED);
    B.box(s * 1.158, 0.92, 1.25, 0.02, 0.04, 3.6, ORANGE);
    // Compartment doors with handles.
    for (const z of [0.55, 1.45]) {
      B.box(s * 1.162, 1.75, z, 0.01, 1.35, 0.8, LIGHT_GREY);
      B.box(s * 1.168, 1.85, z + 0.25, 0.02, 0.05, 0.16, CHROME);
    }
  }
  // Side entry door with a window, right side.
  B.box(1.162, 1.68, -0.15, 0.012, 1.9, 0.8, LIGHT_GREY);
  B.box(1.168, 2.2, -0.15, 0.012, 0.42, 0.52, GLASS);
  B.box(1.172, 1.6, 0.15, 0.02, 0.05, 0.16, CHROME);
  // Front face of the box above the cab, and its stripe.
  B.box(0, 2.48, -0.63, 2.2, 0.5, 0.02, WHITE);
  // Rear frame round the doors, step and bumper.
  B.box(0, 2.79, 3.065, 2.3, 0.22, 0.02, WHITE);
  for (const s of [-1, 1]) B.box(s * 1.12, 1.75, 3.065, 0.06, 1.9, 0.02, LIGHT_GREY);
  B.box(0, 0.62, 3.2, 2.2, 0.12, 0.38, GREY);
  B.box(0, 0.46, 3.22, 2.1, 0.12, 0.3, DARK);
  // Chassis, fuel tank, wheel wells.
  B.box(0, 0.5, 0.25, 1.5, 0.24, 5.4, BLACK);
  B.box(-0.7, 0.55, -0.2, 0.25, 0.35, 0.9, DARK);
  for (const s of [-1, 1]) {
    B.box(s * 0.95, 0.75, -2.15, 0.18, 0.3, 1.05, DARK);
    B.box(s * 1.1, 0.88, 1.9, 0.12, 0.38, 1.15, DARK);
  }
  // Wheels: singles in front, duals at the back.
  for (const s of [-1, 1]) {
    cylinder(B, s * 0.86, 0.4, -2.15, 0.4, 0.24, TYRE);
    cylinder(B, s * 0.84, 0.4, 1.9, 0.4, 0.22, TYRE);
    cylinder(B, s * 1.06, 0.4, 1.9, 0.4, 0.2, TYRE);
  }
  return B.geometry();
}

/** One rear door, hinged at its outer edge (x = 0), extending toward the centre line along -x * side. */
function doorGeometry(side) {
  const B = new Builder();
  const w = 1.06, cx = -side * w / 2;
  B.box(cx, 1.72, 0, w, 1.85, 0.05, WHITE);
  B.box(cx, 1.33, 0.03, w, 0.28, 0.02, RED);
  B.box(cx, 2.1, 0.03, w * 0.62, 0.5, 0.02, GLASS);
  B.box(-side * (w - 0.14), 1.6, 0.04, 0.05, 0.18, 0.04, CHROME);
  // Red and white chevrons below the window.
  for (let k = 0; k < 3; k++) B.box(cx + (k - 1) * 0.3, 0.98, 0.03, 0.12, 0.42, 0.02, k % 2 ? WHITE : RED, { roll: side * 0.6 });
  return B.geometry();
}

/** The cot: mattress and frame (top at y = 0.06 above the group), and its undercarriage of height 1. */
function cotGeometry() {
  const top = new Builder();
  top.box(0, 0, 0, 0.56, 0.1, 1.95, NAVY);
  top.box(0, 0.06, 0.55, 0.5, 0.025, 0.7, WHITE); // folded sheet at the foot
  top.box(0, 0.08, -0.82, 0.42, 0.08, 0.28, WHITE); // pillow at the head (-z here is the head end, +heading)
  for (const s of [-1, 1]) {
    top.box(s * 0.3, -0.04, 0, 0.035, 0.035, 2.02, CHROME);
    top.box(s * 0.31, 0.1, 0.2, 0.025, 0.2, 0.8, CHROME); // side rail up
  }
  top.box(0, -0.06, -1.02, 0.6, 0.03, 0.04, CHROME);
  top.box(0, -0.06, 1.02, 0.6, 0.03, 0.04, CHROME);
  const legs = new Builder();
  for (const s of [-1, 1]) {
    legs.box(s * 0.24, -0.5, 0, 0.03, 1.1, 0.03, CHROME, { pitch: 0.6 });
    legs.box(s * 0.24, -0.5, 0, 0.03, 1.1, 0.03, CHROME, { pitch: -0.6 });
  }
  legs.box(0, -1, -0.5, 0.52, 0.04, 0.05, GREY);
  legs.box(0, -1, 0.5, 0.52, 0.04, 0.05, GREY);
  const wheels = new Builder();
  for (const sx of [-0.25, 0.25]) for (const sz of [-0.5, 0.5]) cylinder(wheels, sx, 0.06, sz, 0.06, 0.04, BLACK, 8);
  return { top: top.geometry(), legs: legs.geometry(), wheels: wheels.geometry() };
}

function bagGeometry() {
  const B = new Builder();
  B.box(0, 0, 0, 0.55, 0.28, 0.3, ORANGE);
  B.box(0, 0.15, 0, 0.3, 0.04, 0.04, BLACK);
  B.box(0, 0.02, 0.152, 0.4, 0.06, 0.01, C(0xd9dde0));
  return B.geometry();
}

/** A sheet draped over a body lying along +z (head toward -z), 0.86 x 2.1 m, stained over the wound. */
function sheetGeometry(stain = 'torso') {
  const NX = 12, NZ = 26, W = 0.86, L = 2.1;
  const pos = [], col = [], idx = [];
  // Height of the body under the sheet along its length (0 the head end, 1 the feet).
  const profile = [[0, 0.02], [0.03, 0.17], [0.1, 0.2], [0.15, 0.12], [0.22, 0.24], [0.36, 0.25], [0.5, 0.21], [0.6, 0.17], [0.75, 0.15], [0.9, 0.13], [0.97, 0.16], [1, 0.02]];
  const heightAt = (v) => {
    for (let i = 1; i < profile.length; i++) if (v <= profile[i][0]) {
      const [a, ha] = profile[i - 1], [b, hb] = profile[i];
      const k = (v - a) / (b - a);
      return ha + (hb - ha) * (k * k * (3 - 2 * k));
    }
    return 0.02;
  };
  const stainAt = stain === 'head' ? 0.1 : stain === 'legs' ? 0.68 : 0.33;
  const cloth = C(0xf4f4f0), blood = C(0x6a0b0b), tmp = new THREE.Color();
  for (let j = 0; j <= NZ; j++) {
    const v = j / NZ;
    const body = heightAt(v);
    for (let i = 0; i <= NX; i++) {
      const u = (i / NX) * 2 - 1;
      const fall = Math.abs(u) < 0.42 ? 1 : Math.max(0, 1 - (Math.abs(u) - 0.42) / 0.58);
      const y = 0.012 + body * (fall * fall * (3 - 2 * fall)) + 0.008 * Math.sin(u * 9 + v * 13);
      pos.push(u * W / 2 * (1 + 0.06 * (1 - fall)), y, (v - 0.5) * L);
      const d = Math.hypot(u * 0.55, (v - stainAt) * 1.6);
      const k = stain ? Math.max(0, Math.min(1, (0.22 - d + 0.03 * Math.sin(u * 23 + v * 31)) / 0.08)) : 0;
      tmp.copy(cloth).lerp(blood, k * 0.92);
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Set a bold font no larger than `size` px that fits `text` in `width` px. */
function fitFont(g, text, width, size, weight = 900, family = 'Arial Black, Helvetica, sans-serif') {
  g.font = `${weight} ${size}px ${family}`;
  const w = g.measureText(text).width;
  if (w > width) g.font = `${weight} ${Math.floor(size * width / w)}px ${family}`;
}

function markingTexture(mirror) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = mirror ? 160 : 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  if (mirror) {
    g.translate(c.width, 0);
    g.scale(-1, 1);
    g.fillStyle = '#c4161c';
    fitFont(g, 'AMBULANCE', c.width - 60, 118);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('AMBULANCE', c.width / 2, c.height / 2 + 4);
  } else {
    g.fillStyle = '#c4161c';
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    fitFont(g, 'AMBULANCE', c.width - 250, 120);
    g.fillText('AMBULANCE', 230, 132);
    g.fillStyle = '#1d2740';
    fitFont(g, 'EMERGENCY MEDICAL SERVICES', c.width - 256, 46, 700, 'Helvetica, Arial, sans-serif');
    g.fillText('EMERGENCY MEDICAL SERVICES', 236, 196);
    // A plain blue medical cross in a ring (generic, not a registered emblem).
    g.strokeStyle = '#1f4fa3'; g.lineWidth = 12;
    g.beginPath(); g.arc(110, 128, 88, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#1f4fa3';
    g.fillRect(90, 66, 40, 124); g.fillRect(48, 108, 124, 40);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  // A tight hot core with a short falloff: a lamp's bloom, not a ball of light.
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.12, 'rgba(255,255,255,0.6)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Flash pattern: banks alternate twice a second, each flash a quick double. */
export function lampOn(time, bank, phase = 0) {
  const t = (time + phase) % 1;
  const local = bank ? (t + 0.5) % 1 : t;
  return local < 0.1 || (local > 0.16 && local < 0.26);
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3();

export class EmsView {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'ems';
    scene.add(this.group);
    this.bodyGeo = ambulanceGeometry();
    this.bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.08 });
    this.doorGeo = [doorGeometry(-1), doorGeometry(1)];
    this.lampGeo = new THREE.BoxGeometry(1, 1, 1);
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.sideMat = new THREE.MeshStandardMaterial({ map: markingTexture(false), transparent: true, alphaTest: 0.25, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
    this.frontMat = new THREE.MeshStandardMaterial({ map: markingTexture(true), transparent: true, alphaTest: 0.25, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
    this.sideGeo = new THREE.PlaneGeometry(3.3, 0.83);
    this.frontGeo = new THREE.PlaneGeometry(1.9, 0.3);
    this.glowTex = glowTexture();
    this.poolGeo = new THREE.PlaneGeometry(1, 1);
    this.poolGeo.rotateX(-Math.PI / 2);
    const cot = cotGeometry();
    this.cotGeo = cot;
    this.bagGeo = bagGeometry();
    this.sheetGeos = { torso: sheetGeometry('torso'), head: sheetGeometry('head'), legs: sheetGeometry('legs'), none: sheetGeometry(null) };
    this.sheetMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide });
    this.units = new Map();
    this.sheets = new Map();
  }

  _unit(id) {
    let u = this.units.get(id);
    if (u) return u;
    const root = new THREE.Group();
    root.name = 'ambulance:' + id;
    const body = new THREE.Mesh(this.bodyGeo, this.bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(this.sideGeo, this.sideMat);
      side.position.set(s * 1.17, 1.86, 1.2);
      side.rotation.y = s * Math.PI / 2;
      root.add(side);
    }
    const front = new THREE.Mesh(this.frontGeo, this.frontMat);
    front.position.set(0, 2.47, -0.645);
    front.rotation.y = Math.PI;
    root.add(front);
    const doors = this.doorGeo.map((g, i) => {
      const side = i ? 1 : -1;
      const pivot = new THREE.Group();
      pivot.position.set(side * 1.1, 0, 3.07);
      const m = new THREE.Mesh(g, this.bodyMat);
      m.castShadow = true;
      pivot.add(m);
      root.add(pivot);
      return pivot;
    });
    const lamps = new THREE.InstancedMesh(this.lampGeo, this.lampMat, LAMPS.length + STEADY.length);
    lamps.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((LAMPS.length + STEADY.length) * 3), 3);
    const m4 = new THREE.Matrix4();
    [...LAMPS, ...STEADY].forEach((l, i) => lamps.setMatrixAt(i, m4.makeScale(l[3], l[4], l[5]).setPosition(l[0], l[1], l[2])));
    lamps.instanceMatrix.needsUpdate = true;
    root.add(lamps);
    const glows = LAMPS.filter((l) => l[8]).map((l) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0xff2010, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      s.position.set(l[0] * 1.02, l[1], l[2] + Math.sign(l[2]) * 0.03);
      s.userData.lamp = l;
      root.add(s);
      return s;
    });
    const pool = new THREE.Mesh(this.poolGeo, new THREE.MeshBasicMaterial({ map: this.glowTex, color: 0xff2010, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    pool.scale.set(9, 1, 12);
    pool.position.set(0, 0.05, 0.4);
    root.add(pool);
    // The cot and bag live in world space (they leave the ambulance).
    const cot = new THREE.Group();
    const top = new THREE.Mesh(this.cotGeo.top, this.bodyMat);
    top.castShadow = true;
    const legs = new THREE.Mesh(this.cotGeo.legs, this.bodyMat);
    const wheels = new THREE.Mesh(this.cotGeo.wheels, this.bodyMat);
    cot.add(top, legs, wheels);
    const bag = new THREE.Mesh(this.bagGeo, this.bodyMat);
    bag.castShadow = true;
    this.group.add(root, cot, bag);
    u = { root, doors, lamps, glows, pool, cot, cotTop: top, cotLegs: legs, cotWheels: wheels, bag, seen: 0 };
    this.units.set(id, u);
    return u;
  }

  /**
   * Draw this frame's ambulances.
   * @param {Array<{id, v: {x, y, z, heading, pitch?, roll?}, lights: boolean, braking: boolean, scene: object|null, phase: number}>} list
   * @param {{time: number, night: number, camera: THREE.Camera}} ctx
   */
  update(list, { time, night }) {
    const stamp = (this._stamp = (this._stamp ?? 0) + 1);
    for (const a of list) {
      const u = this._unit(a.id);
      u.seen = stamp;
      const v = a.v;
      u.root.visible = true;
      u.root.position.set(v.x, v.y, v.z);
      _e.set(v.pitch ?? 0, -v.heading, -(v.roll ?? 0), 'YXZ');
      u.root.quaternion.setFromEuler(_e);
      const sc = a.scene;
      const open = sc ? sc.doors : 0;
      const swing = 1.75 * (open * open * (3 - 2 * open));
      u.doors[0].rotation.y = -swing; // the left door swings out round to the left side
      u.doors[1].rotation.y = swing;
      // Lamps.
      const col = u.lamps.instanceColor.array;
      let i = 0;
      for (const l of LAMPS) {
        const on = a.lights && lampOn(time, l[7], a.phase);
        const c = on ? LAMP_ON[l[6]] : LAMP_OFF[l[6]];
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
        i++;
      }
      for (const l of STEADY) {
        let k = 0.18, r = 1, g = 1, b = 1;
        if (l[6] === 'head') { k = night > 0.3 || a.lights ? 2.4 : 0.6; b = 0.92; }
        else if (l[6] === 'tail') { k = a.braking ? 2.6 : night > 0.3 ? 1.1 : 0.35; g = 0.05; b = 0.04; }
        else { k = sc && a.lights && night > 0.3 ? 2.6 : 0.2; }
        col[i * 3] = r * k; col[i * 3 + 1] = g * k; col[i * 3 + 2] = b * k;
        i++;
      }
      u.lamps.instanceColor.needsUpdate = true;
      // Glow: a halo at night, only a small hot spot in daylight.
      const glowSize = 0.3 + night * 0.8;
      for (const s of u.glows) {
        const l = s.userData.lamp;
        const on = a.lights && lampOn(time, l[7], a.phase);
        s.visible = on;
        if (!on) continue;
        s.material.color.copy(l[6] === 'w' ? LAMP_ON.w : l[6] === 'a' ? LAMP_ON.a : LAMP_ON.r).multiplyScalar((l[6] === 'a' ? 0.05 : 0.1) + 0.28 * night);
        s.scale.set(glowSize, glowSize, 1);
      }
      const flash = a.lights && night > 0.25 ? (lampOn(time, 0, a.phase) || lampOn(time, 1, a.phase) ? 1 : 0.35) : 0;
      u.pool.visible = flash > 0;
      if (flash) u.pool.material.opacity = 0.32 * flash * Math.min(1, night * 1.5);
      // The cot and bag.
      const cot = sc?.cot;
      u.cot.visible = !!cot?.shown;
      if (cot?.shown) {
        const ground = a.groundAt?.(cot.x, cot.z) ?? v.y;
        const inside = cot.inside > 0;
        const y = inside ? v.y + cot.y + (ground - v.y) * (1 - cot.inside) : ground + cot.y;
        u.cot.position.set(cot.x, y, cot.z);
        u.cot.rotation.set(0, -cot.heading, 0); // the pillow (local -z) at the head end, along the cot's heading
        const legH = Math.max(0.02, cot.y - 0.12) * (1 - Math.min(1, cot.inside * 1.6));
        u.cotLegs.scale.set(1, legH, 1);
        u.cotLegs.position.y = -0.07;
        u.cotWheels.visible = cot.inside < 0.4;
        u.cotWheels.position.y = -cot.y;
      }
      const bag = sc?.bag;
      u.bag.visible = !!bag?.shown;
      if (bag?.shown) {
        const ground = a.groundAt?.(bag.x, bag.z) ?? v.y;
        u.bag.position.set(bag.x, ground + bag.y, bag.z);
        u.bag.rotation.set(0, -(sc.crew[0].heading) + Math.PI / 2, 0);
      }
    }
    for (const [id, u] of this.units) {
      if (u.seen === stamp) continue;
      this.group.remove(u.root, u.cot, u.bag);
      for (const s of u.glows) s.material.dispose();
      u.pool.material.dispose();
      u.lamps.dispose(); // its own instance buffers (the geometry and material are shared)
      this.units.delete(id);
    }
  }

  /** Sheets over the dead: [{id, x, y, z, heading, k (0..1 drawn), part}] */
  sheetsUpdate(list) {
    const stamp = (this._sheetStamp = (this._sheetStamp ?? 0) + 1);
    for (const s of list) {
      let m = this.sheets.get(s.id);
      if (!m) {
        m = new THREE.Mesh(this.sheetGeos[s.part] ?? this.sheetGeos.torso, this.sheetMat);
        m.castShadow = true;
        m.receiveShadow = true;
        this.group.add(m);
        this.sheets.set(s.id, m);
      }
      m.userData.seen = stamp;
      // Drawn from the feet up to the head as it is pulled over.
      const k = Math.max(0.02, s.k);
      m.position.set(s.x, s.y, s.z);
      m.rotation.set(0, -s.heading + Math.PI, 0);
      m.scale.set(1, 1, k);
      m.position.x += Math.sin(s.heading) * (1 - k) * 1.05;
      m.position.z -= Math.cos(s.heading) * (1 - k) * 1.05;
    }
    for (const [id, m] of this.sheets) if (m.userData.seen !== stamp) { this.group.remove(m); this.sheets.delete(id); }
  }

  dispose() {
    this.group.removeFromParent();
    this.bodyGeo.dispose(); this.bodyMat.dispose(); this.lampGeo.dispose(); this.lampMat.dispose();
    for (const g of this.doorGeo) g.dispose();
    this.sideMat.map?.dispose(); this.sideMat.dispose(); this.frontMat.map?.dispose(); this.frontMat.dispose();
    this.sideGeo.dispose(); this.frontGeo.dispose(); this.glowTex.dispose(); this.poolGeo.dispose(); this.bagGeo.dispose();
    for (const g of Object.values(this.cotGeo)) g.dispose();
    for (const g of Object.values(this.sheetGeos)) g.dispose();
    this.sheetMat.dispose();
  }
}

export { EMS };
