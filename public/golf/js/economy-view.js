// Distinct counter fixtures for CTA's two playable shops. They fit existing solid furniture.
import * as THREE from 'three';

export function buildCheckoutView(store, { counter, x, z }) {
  const group = new THREE.Group();
  group.name = `checkout-${store.kind}`;
  const display = new THREE.Group();
  display.position.set(counter.x, counter.h, counter.z);
  display.rotation.y = -counter.rot;
  group.add(display);
  const box = (w, h, d, px, py, pz, color, glass = false) => {
    const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.12, roughness: 0.65, transparent: glass, opacity: glass ? 0.24 : 1, depthWrite: !glass });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(px, py, pz);
    display.add(mesh);
    return mesh;
  };

  if (store.kind === 'fuel') {
    box(0.48, 0.10, 0.35, 0.33, 0.05, 0, 0x282f30);
    box(0.40, 0.055, 0.23, 0.33, 0.125, -0.057, 0x434e4e);
    box(0.32, 0.21, 0.07, 0.33, 0.235, 0.11, 0x202b2b);
    const screen = box(0.25, 0.12, 0.01, 0.33, 0.25, 0.067, 0x79e0b6);
    screen.material.emissive.set(0x24a569);
    screen.material.emissiveIntensity = 0.45;
    box(0.11, 0.066, 0.16, -0.08, 0.035, -0.10, 0x34373a);
    for (const [i, colour] of [0xaf4344, 0xdba65f, 0x487d87].entries()) {
      box(0.14, 0.11, 0.20, -0.72 + i * 0.16, 0.055, 0, colour);
    }
  } else {
    box(1.7, 0.06, 0.48, 0, 0.03, 0, 0x262e30);
    box(1.7, 0.34, 0.025, 0, 0.21, 0.21, 0x8c9a8b, true);
    box(1.7, 0.34, 0.025, 0, 0.21, -0.21, 0x8c9a8b, true);
    box(1.7, 0.026, 0.43, 0, 0.38, 0, 0x8c9a8b, true);
    for (const s of [-1, 1]) box(0.035, 0.34, 0.44, s * 0.83, 0.21, 0, 0x334147);
    for (const [i, width] of [0.42, 0.31, 0.60].entries()) {
      box(width, 0.09, 0.23, -0.56 + i * 0.49, 0.11, 0, 0x454c42);
      box(0.09, 0.006, 0.04, -0.56 + i * 0.49, 0.158, -0.04, 0xd8c19c);
    }
  }

  const mat = new THREE.MeshBasicMaterial({ color: store.colour, transparent: true, opacity: 0.58, depthWrite: false });
  const guide = new THREE.Mesh(new THREE.RingGeometry(0.43, 0.48, 24), mat);
  guide.rotation.x = -Math.PI / 2;
  guide.position.set(x, 0.016, z);
  group.add(guide);
  return group;
}
