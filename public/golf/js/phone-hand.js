// The phone in the player's hand: a modelled handset with a lit screen, the arm poses that raise it
// (texting, at the ear on a call, a selfie at arm's length, framing a photo) and its placement in the
// third-person view. The pose is layered through people.js's per-person `ringPose` hook and blends in
// and out; the handset follows the actual right forearm, rebuilt from the drawn head joint.
import * as THREE from 'three';
import { UPPER_ARM } from './person-shapes.js';

// Rig constants from people.js (metres, standing, facing -Z).
const NECK_Y = 0.56;
const SHOULDER_Y = 0.49;
const SHOULDER_X = 0.212;

/** Target arm and head angles per use. armR: [swing forward, out to the side], elbow bend. */
export const PHONE_POSES = Object.freeze({
  text: { armR: [0.5, -0.36], elbowR: 2.02, armL: [0.16, 0.06], elbowL: 0.42, headRx: -0.42, headRy: -0.05, torsoRx: -0.03 },
  walkText: { armR: [0.46, -0.34], elbowR: 1.96, armL: null, elbowL: null, headRx: -0.3, headRy: -0.04, torsoRx: -0.02 },
  call: { armR: [0.34, 0.5], elbowR: 2.45, armL: [0.34, 0.36], elbowL: 1.5, headRx: -0.04, headRy: 0.08, headRoll: 0.11, torsoRx: 0, phone: true },
  selfie: { armR: [1.42, 0.32], elbowR: 0.22, armL: [0.1, -0.12], elbowL: 0.3, headRx: 0.06, headRy: 0.12, headRoll: -0.08, torsoRx: 0.02 },
  camera: { armR: [1.22, -0.42], elbowR: 1.0, armL: [1.2, 0.42], elbowL: 1.02, headRx: -0.02, headRy: 0, torsoRx: 0 },
});

const PHONE_W = 0.0716, PHONE_H = 0.1475, PHONE_D = 0.0079;

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** A modern handset: graphite back, brushed frame, a raised triple camera and an emissive screen. */
export function buildHandset(screenTexture) {
  const group = new THREE.Group();
  group.name = 'player phone';
  const frame = new THREE.MeshStandardMaterial({ color: 0x8e9399, metalness: 0.85, roughness: 0.32 });
  const back = new THREE.MeshStandardMaterial({ color: 0x23272c, metalness: 0.2, roughness: 0.45 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x050607, metalness: 0.1, roughness: 0.08 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, metalness: 0.6, roughness: 0.15 });
  const body = new THREE.ExtrudeGeometry(roundedRect(PHONE_W, PHONE_H, 0.0105), {
    depth: PHONE_D, bevelEnabled: true, bevelThickness: 0.0009, bevelSize: 0.0009, bevelSegments: 2, curveSegments: 6 });
  body.translate(0, 0, -PHONE_D / 2);
  const shell = new THREE.Mesh(body, [back, frame]);
  group.add(shell);
  // Front glass and the lit display (a touch inset from the edge, with the island cut-out drawn on the texture).
  const face = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(PHONE_W - 0.0012, PHONE_H - 0.0012, 0.0098), 6), glass);
  face.position.z = PHONE_D / 2 + 0.0010;
  group.add(face);
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false });
  const screenGeo = new THREE.ShapeGeometry(roundedRect(PHONE_W - 0.0052, PHONE_H - 0.0052, 0.0086), 6);
  // Map the shape's UVs onto the texture rectangle.
  const pos = screenGeo.attributes.position, uv = screenGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (PHONE_W - 0.0052) + 0.5, pos.getY(i) / (PHONE_H - 0.0052) + 0.5);
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.z = PHONE_D / 2 + 0.0013;
  group.add(screen);
  // Camera plateau and lenses on the back (-Z), top left seen from behind.
  const plateau = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(0.034, 0.034, 0.008), { depth: 0.0014, bevelEnabled: false }), back);
  plateau.position.set(0.0155, 0.051, -PHONE_D / 2 - 0.0014);
  group.add(plateau);
  const lensGeo = new THREE.CylinderGeometry(0.0062, 0.0066, 0.0022, 18);
  lensGeo.rotateX(Math.PI / 2);
  for (const [x, y] of [[0.0085, 0.0585], [0.0085, 0.0435], [0.0225, 0.051]]) {
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(x, y, -PHONE_D / 2 - 0.0025);
    group.add(lens);
  }
  group.userData.dispose = () => {
    for (const m of [frame, back, glass, lensMat, screenMat]) m.dispose();
    for (const g of [body, face.geometry, screenGeo, plateau.geometry, lensGeo]) g.dispose();
  };
  return { group, screen };
}

/** The display picture on the modelled handset (a small canvas, redrawn only when the phone's page changes). */
export class ScreenPicture {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 192;
    this.canvas.height = 396;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.kind = null;
  }

  /** kind: 'home' | 'light' | 'dark' | 'call' | 'camera'; tiles: icon colours for the home grid. */
  draw(kind, { tiles = [], time = '', dim = false } = {}) {
    if (kind === this.kind && time === this.time && dim === this.dim) return;
    this.kind = kind; this.time = time; this.dim = dim;
    const c = this.canvas.getContext('2d');
    const W = this.canvas.width, H = this.canvas.height;
    let g;
    if (kind === 'home' || kind === 'call') {
      g = c.createLinearGradient(0, 0, 0, H);
      if (kind === 'call') { g.addColorStop(0, '#3a4a5c'); g.addColorStop(1, '#0b0e13'); }
      else { g.addColorStop(0, '#172b4d'); g.addColorStop(0.36, '#3f4f86'); g.addColorStop(0.66, '#c27b6a'); g.addColorStop(0.8, '#e6a86c'); g.addColorStop(1, '#23394a'); }
    } else g = kind === 'dark' || kind === 'camera' ? '#0d0e10' : '#f2f2f7';
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.fillStyle = kind === 'light' ? '#111' : '#fff';
    c.font = '600 15px -apple-system, Helvetica, Arial, sans-serif';
    c.fillText(time, 16, 22);
    c.fillStyle = '#000';
    c.beginPath(); c.roundRect?.(W / 2 - 30, 8, 60, 17, 9); c.fill();
    if (kind === 'home') {
      for (let i = 0; i < 12; i++) {
        const x = 14 + (i % 4) * 44, y = 92 + Math.floor(i / 4) * 54;
        c.fillStyle = tiles[i] ?? '#888';
        c.beginPath(); c.roundRect?.(x, y, 34, 34, 9); c.fill();
      }
      c.fillStyle = '#ffffff40';
      c.beginPath(); c.roundRect?.(8, H - 66, W - 16, 52, 18); c.fill();
      for (let i = 0; i < 4; i++) { c.fillStyle = tiles[i] ?? '#888'; c.beginPath(); c.roundRect?.(20 + i * 42, H - 57, 32, 32, 9); c.fill(); }
      c.fillStyle = '#ffffff30';
      c.beginPath(); c.roundRect?.(10, 36, W - 20, 44, 12); c.fill();
    } else if (kind === 'call') {
      c.fillStyle = '#9aa1ad'; c.beginPath(); c.arc(W / 2, 110, 34, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ff3b30'; c.beginPath(); c.arc(W / 2, H - 60, 22, 0, Math.PI * 2); c.fill();
    } else if (kind === 'camera') {
      c.fillStyle = '#5b6b78'; c.fillRect(0, 70, W, H - 170);
      c.fillStyle = '#fff'; c.beginPath(); c.arc(W / 2, H - 48, 20, 0, Math.PI * 2); c.fill();
    } else {
      c.fillStyle = kind === 'light' ? '#fff' : '#1c1c1e';
      for (let i = 0; i < 6; i++) { c.beginPath(); c.roundRect?.(10, 70 + i * 48, W - 20, 40, 8); c.fill(); }
      c.fillStyle = kind === 'light' ? '#0a7cff' : '#e8742b';
      c.fillRect(10, 40, 70, 10);
    }
    if (dim) { c.fillStyle = '#0006'; c.fillRect(0, 0, W, H); }
    this.texture.needsUpdate = true;
  }
}

const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _t = new THREE.Matrix4();
const _e = new THREE.Euler();
const _p = new THREE.Vector3(), _eye = new THREE.Vector3(), _up = new THREE.Vector3(), _q = new THREE.Quaternion();
const _torso = new THREE.Matrix4(), _upper = new THREE.Matrix4(), _lower = new THREE.Matrix4();

function joint(out, parent, x, y, z, rx, ry, rz) {
  _e.set(rx, ry, rz, 'XYZ');
  _t.makeRotationFromEuler(_e);
  _t.setPosition(x, y, z);
  return out.multiplyMatrices(parent, _t);
}

const blend = (from, to, w) => from + (to - from) * w;

export class PhoneHand {
  constructor() {
    this.picture = new ScreenPicture();
    const { group } = buildHandset(this.picture.texture);
    this.mesh = group;
    this.mesh.visible = false;
    this.mesh.matrixAutoUpdate = false;
    this.weight = 0;
    this.want = 0;
    this.use = 'text';
    this.pose = null;
    this.walking = 0;
    this.scene = null;
    this.hold = (p) => this.apply(p);
  }

  setUse(use) { if (PHONE_POSES[use]) this.use = use; }

  /** Ease the raise (about 0.3 s) and the lowering back to the pocket. */
  step(dt, out) {
    this.want = out ? 1 : 0;
    const rate = out ? 4.2 : 5.5;
    this.weight += (this.want - this.weight) * (1 - Math.exp(-rate * dt));
    if (!out && this.weight < 0.01) this.weight = 0;
    return this.weight;
  }

  /** people.js ringPose: blend the arms and head toward the phone pose. */
  apply(p) {
    this.pose = p;
    const w = this.weight;
    if (!(w > 0.001)) return;
    const walking = this.walking > 0.2 && this.use === 'text';
    const t = PHONE_POSES[walking ? 'walkText' : this.use];
    // Raise the hand in a slight arc: the forearm folds before the shoulder swings up.
    const lift = Math.min(1, w * 1.35), fold = Math.min(1, w * 1.8);
    p.armR[0] = blend(p.armR[0], t.armR[0], lift);
    p.armR[1] = blend(p.armR[1], t.armR[1], w);
    p.elbowR = blend(p.elbowR, t.elbowR, fold);
    if (t.armL) {
      p.armL[0] = blend(p.armL[0], t.armL[0], w);
      p.armL[1] = blend(p.armL[1], t.armL[1], w);
      p.elbowL = blend(p.elbowL, t.elbowL, w);
    }
    p.headRx = blend(p.headRx, t.headRx, w);
    p.headRy = blend(p.headRy, t.headRy, w);
    if (t.headRoll != null) p.headRoll = blend(p.headRoll ?? 0, t.headRoll, w);
    p.torsoRx += t.torsoRx * w;
    if (t.phone && w > 0.7) p.phone = true; // people.js draws its handset at the ear
  }

  /** Place the handset in the drawn right hand. Call right after the avatar was added to `people`. */
  place(people, scene, { x, y, z, look, camera, hidden }) {
    if (this.scene !== scene) {
      this.scene?.remove(this.mesh);
      scene.add(this.mesh);
      this.scene = scene;
    }
    const p = this.pose;
    this.pose = null;
    const usable = p && !hidden && this.weight > 0.55 && this.use !== 'call' && people.headJoint && camera
      && Math.hypot(camera.x - x, camera.y - y - 1.4, camera.z - z) < (people.closeRange ?? 0);
    this.mesh.visible = !!usable;
    if (!usable) return false;
    // Torso from the head joint: torso = head · R(head)^-1 · T(0, -NECK_Y, 0).
    _e.set(p.headRx, p.headRy, p.headRoll ?? 0, 'XYZ');
    _r.makeRotationFromEuler(_e).transpose();
    _m.makeTranslation(0, -NECK_Y, 0);
    _torso.copy(people.headJoint).multiply(_r).multiply(_m);
    const breadth = 1 + (Math.abs(look?.[2] | 0) % 3) * 0.03;
    joint(_upper, _torso, SHOULDER_X * breadth, SHOULDER_Y, 0, p.armR[0], 0, p.armR[1]);
    joint(_lower, _upper, 0, -UPPER_ARM, 0, p.elbowR, 0, 0);
    if (people.forearmJoint) _lower.copy(people.forearmJoint); // the drawn arm (people.js shoulder width)
    // In the palm, just past the knuckles, thumb side forward.
    const selfie = this.use === 'selfie';
    _p.set(-0.012, selfie ? -0.345 : -0.33, -0.03).applyMatrix4(_lower);
    // The forearm direction (elbow to wrist) is the handset's long axis; the screen looks at the eyes,
    // or away from them for a selfie (the front camera faces the player).
    _up.set(0, -1, 0).transformDirection(_lower);
    _eye.set(0, 0.18, -0.08).applyMatrix4(people.headJoint);
    _m.lookAt(_eye, _p, _up); // +Z of the handset (the screen) toward the eye
    _q.setFromRotationMatrix(_m);
    const s = Math.cbrt(Math.abs(people.headJoint.determinant())) || 1;
    this.mesh.matrix.compose(_p, _q, _eye.set(s, s, s));
    this.mesh.matrixWorldNeedsUpdate = true;
    return true;
  }

  hide() { this.mesh.visible = false; }

  dispose() {
    this.scene?.remove(this.mesh);
    this.mesh.userData.dispose?.();
    this.picture.texture.dispose();
  }
}
