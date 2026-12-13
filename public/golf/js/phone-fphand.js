// The first-person hand that holds the phone up to the camera: a modelled right hand (palm and wrist behind
// the phone, four fingers curled round its left edge, the thumb over its right edge) lit like the street.
// It is drawn once per change of skin tone or light on a small offscreen WebGL canvas, then split into two
// layers on either side of the DOM phone: everything behind it, and only what is in front of the phone's
// glass (found with the phone as a depth-only occluder). The layers ride the phone's holder, so the hand
// sways and tilts with it. Units are CSS pixels of the holder (300 x 640, y up from its bottom edge).
import * as THREE from 'three';

/** The canvas box in holder pixels (left, top, width, height), shared by both layers. */
export const HAND_BOX = Object.freeze({ left: -150, top: 150, width: 640, height: 780 });
const PHONE = { w: 300, h: 640, d: 10 };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();

/** A capsule from a to b (holder px; z toward the viewer), radius r. */
function bone(group, mat, a, b, r) {
  _a.set(...a); _b.set(...b);
  const len = Math.max(0.01, _a.distanceTo(_b));
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat);
  m.position.copy(_a).add(_b).multiplyScalar(0.5);
  _q.setFromUnitVectors(_up, _b.clone().sub(_a).normalize());
  m.quaternion.copy(_q);
  group.add(m);
  return m;
}

/** A finger as a chain of capsules through the joints, tapering to the tip, with a nail on the last bone. */
function finger(group, skin, nail, joints, r0, r1) {
  const n = joints.length - 1;
  for (let i = 0; i < n; i++) {
    const r = r0 + (r1 - r0) * (i / Math.max(1, n - 1));
    bone(group, skin, joints[i], joints[i + 1], r);
    if (i > 0) { const k = new THREE.Mesh(new THREE.SphereGeometry(r * 1.04, 12, 8), skin); k.position.set(...joints[i]); group.add(k); }
  }
  // The nail: a flattened disc near the tip, on the side facing the viewer.
  const tip = joints[n], prev = joints[n - 1];
  const dir = new THREE.Vector3(tip[0] - prev[0], tip[1] - prev[1], tip[2] - prev[2]).normalize();
  const nm = new THREE.Mesh(new THREE.SphereGeometry(r1 * 0.78, 12, 8), nail);
  nm.scale.set(1, 1.25, 0.32);
  nm.position.set(tip[0] - dir.x * r1 * 0.55, tip[1] - dir.y * r1 * 0.55, tip[2] - dir.z * r1 * 0.55 + r1 * 0.72);
  nm.quaternion.setFromUnitVectors(_up, dir);
  group.add(nm);
}

/** The hand and forearm in holder pixels: the phone's screen spans x 0..300, y 0..640, front glass at z = 0. */
export function buildHand(skinHex, sleeveHex = 0x2b3442) {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.62, metalness: 0 });
  const shade = new THREE.Color(skinHex).multiplyScalar(0.9);
  const nail = new THREE.MeshStandardMaterial({ color: shade.clone().lerp(new THREE.Color(0xf3d6cc), 0.55), roughness: 0.3 });
  const sleeve = new THREE.MeshStandardMaterial({ color: sleeveHex, roughness: 0.9 });
  const z0 = -PHONE.d; // the phone's back
  // Palm: a flattened, rounded block behind the lower right of the phone.
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), skin);
  palm.scale.set(130, 165, 42);
  palm.position.set(176, 228, z0 - 44);
  palm.rotation.z = -0.32;
  group.add(palm);
  // The heel of the hand and the pad under the little finger.
  const heel = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), skin);
  heel.scale.set(95, 80, 44); heel.position.set(250, 90, z0 - 40);
  group.add(heel);
  // Wrist and forearm going down and right, out of the frame, into a sleeve.
  bone(group, skin, [262, 70, z0 - 52], [360, -130, z0 - 70], 66);
  bone(group, sleeve, [372, -150, z0 - 72], [470, -380, z0 - 90], 86);
  // Fingers: from the knuckles behind the phone, round its left edge, tips resting on the glass.
  // [knuckle height, base radius, tip radius, how far the tip reaches onto the glass]: the fingers lie
  // side by side (touching), the middle one longest, the little finger shorter and lower.
  const rows = [[436, 20.5, 17.5, 4], [392, 21.5, 18.5, 9], [348, 20.5, 17.5, 6], [306, 17.5, 15, -1]];
  rows.forEach(([y, r0, r1, reach], i) => {
    const sag = i * 5;
    finger(group, skin, nail, [
      [104 - i * 6, y - 46 - sag, z0 - 62],
      [12, y - 8 - sag, z0 - 42],
      [-14 - r0 * 0.3, y - 2 - sag, z0 + 2],
      [reach, y + 3 - sag, 9 + r1 * 0.55],
    ], r0, r1);
  });
  // Thumb: from the base of the palm, round the right edge, its tip resting low on the glass by the dock.
  finger(group, skin, nail, [
    [300, 96, z0 - 30],
    [336, 160, z0 - 6],
    [322, 216, 12],
    [280, 246, 16],
  ], 29, 22);
  return group;
}

/**
 * Paints the hand into two canvases (behind and in front of the phone). `paint()` redraws only when the skin
 * or the light changes; the WebGL context lives only while drawing.
 */
export class PhoneHand3D {
  constructor() {
    const mk = (cls) => {
      const c = document.createElement('canvas');
      c.className = 'ph-fp-canvas ' + cls;
      return c;
    };
    this.back = mk('ph-fp-c-back');
    this.front = mk('ph-fp-c-front');
    this.key = '';
    this.failed = false;
  }

  /** @param {string} skin '#rrggbb' @param {number} light 0 (night) .. 1 (day) */
  paint(skin, light = 1) {
    const level = Math.round(Math.max(0, Math.min(1, light)) * 4) / 4;
    const key = skin + '|' + level;
    if (key === this.key || this.failed) return !this.failed;
    this.key = key;
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const W = Math.round(HAND_BOX.width * dpr), H = Math.round(HAND_BOX.height * dpr);
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    } catch (err) {
      this.failed = true;
      console.warn('First-person hand: no WebGL.', err);
      return false;
    }
    try {
      renderer.setPixelRatio(1);
      renderer.setSize(W, H, false);
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      const scene = new THREE.Scene();
      // Holder px: x right, y up from the phone's bottom edge. The canvas box maps to the camera frustum.
      const left = HAND_BOX.left, right = HAND_BOX.left + HAND_BOX.width;
      const camTop = PHONE.h - HAND_BOX.top; // CSS top is measured down from the holder's top edge (y = 640)
      const camBottom = camTop - HAND_BOX.height;
      const cam = new THREE.OrthographicCamera(left, right, camTop, camBottom, 1, 2000);
      cam.position.set(0, 0, 800);
      cam.lookAt(0, 0, 0);
      const day = 0.35 + 0.65 * level;
      scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x40362c, 1.1 * day + 0.25));
      const key = new THREE.DirectionalLight(0xfff2e0, 2.1 * day);
      key.position.set(-300, 500, 700);
      scene.add(key);
      // The screen lights the fingertips and thumb from in front, more so at night.
      const glow = new THREE.PointLight(0xcfe0ff, 0.0, 0, 0);
      glow.intensity = 0.6 + (1 - level) * 1.4;
      glow.position.set(150, 340, 120);
      scene.add(glow);
      const rim = new THREE.DirectionalLight(0xbfd2ff, 0.5 * day);
      rim.position.set(600, -200, -300);
      scene.add(rim);
      const hand = buildHand(new THREE.Color(skin).getHex());
      scene.add(hand);
      // The phone, so the hand's own shadows and the occluder line up (drawn depth-only).
      const phone = new THREE.Mesh(new THREE.BoxGeometry(PHONE.w - 4, PHONE.h - 4, PHONE.d), new THREE.MeshBasicMaterial({ colorWrite: false }));
      phone.position.set(PHONE.w / 2, PHONE.h / 2, -PHONE.d / 2);
      phone.renderOrder = -1;
      const copy = (canvas) => {
        canvas.width = W; canvas.height = H;
        const g = canvas.getContext('2d');
        g.clearRect(0, 0, W, H);
        g.drawImage(renderer.domElement, 0, 0);
      };
      // Behind: the whole hand (the DOM phone covers what is behind it).
      renderer.render(scene, cam);
      copy(this.back);
      // In front: only what is nearer than the phone's glass.
      scene.add(phone);
      renderer.render(scene, cam);
      copy(this.front);
      scene.traverse((o) => { o.geometry?.dispose?.(); if (o.material) [].concat(o.material).forEach((m) => m.dispose?.()); });
    } catch (err) {
      this.failed = true;
      console.warn('First-person hand failed to draw.', err);
    } finally {
      renderer.dispose();
      renderer.forceContextLoss?.();
    }
    return !this.failed;
  }
}
