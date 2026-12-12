// In-world props and markers for First Tee Favor. All positions come from the verified yard plan.
import * as THREE from 'three';

const GOLD = 0xf7cf78;

function box(parent, size, position, material) {
  const part = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  part.position.set(...position);
  parent.add(part);
}

function place(group, [x, z], world, lift = 0) {
  group.position.set(x, world.heightAt(x, z) + lift, z);
}

function checkInSign() {
  const sign = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: 0x4d4030 });
  for (const x of [-0.59, 0.59]) box(sign, [0.06, 1.32, 0.08], [x, 0.66, 0], frame);
  box(sign, [1.43, 0.66, 0.07], [0, 1.17, 0], frame);

  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 174;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#24433e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#f7cf78';
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, 356, 146);
  ctx.fillStyle = '#ffdf9b';
  ctx.textAlign = 'center';
  ctx.font = '700 43px system-ui, sans-serif';
  ctx.fillText('PARK & PUTT', 192, 82);
  ctx.fillStyle = '#ecebdc';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('VOLUNTEER CHECK-IN', 192, 125);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.39, 0.63), new THREE.MeshBasicMaterial({ map: texture }));
  face.position.set(0, 1.17, 0.037);
  sign.add(face);
  return sign;
}

function signKit() {
  const kit = new THREE.Group();
  const caseColor = new THREE.MeshStandardMaterial({ color: 0x328079, roughness: 0.85 });
  const lid = new THREE.MeshStandardMaterial({ color: 0x274740, roughness: 0.9 });
  const plank = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.7 });
  box(kit, [0.78, 0.38, 0.48], [0, 0.19, 0], caseColor);
  box(kit, [0.84, 0.065, 0.52], [0, 0.40, 0], lid);
  box(kit, [0.66, 0.12, 0.34], [0.04, 0.50, 0.02], plank);
  return kit;
}

function markedSpot([x, z], radius, world) {
  const geometry = new THREE.RingGeometry(radius - 0.13, radius, 48);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    positions.setY(i, world.heightAt(x + positions.getX(i), z + positions.getZ(i)) + 0.085);
  }
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: GOLD, side: THREE.DoubleSide }));
  mesh.position.set(x, 0, z);
  return mesh;
}

export class FirstTeeView {
  constructor(scene, world, plan) {
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'First Tee Favor';
    const sign = checkInSign();
    const [x, z] = plan.board;
    const [sx, sz] = world.course.spawn?.pos ?? [x, z + 4];
    this.signAngle = sign.rotation.y = Math.atan2(sx - x, sz - z);
    place(sign, [x + 0.8, z], world);
    this.kit = signKit();
    place(this.kit, plan.pickup, world);
    this.delivered = signKit();
    place(this.delivered, [x + 1.6, z], world);
    this.bay = markedSpot(plan.bay, plan.bayRadius, world);
    this.park = markedSpot(plan.parkStop, 3.1, world);
    this.marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.49), new THREE.MeshBasicMaterial({ color: GOLD }));
    this.kit.visible = this.delivered.visible = this.bay.visible = this.park.visible = this.marker.visible = false;
    this.group.add(sign, this.kit, this.delivered, this.bay, this.park, this.marker);
    scene.add(this.group);
  }

  update(favor, objective, time, { visible, driving, reducedMotion }) {
    this.group.visible = visible;
    if (!visible) return;
    this.kit.visible = favor.stage === 'pickup';
    this.delivered.visible = favor.unlocked && favor.stage !== 'turn-in';
    this.bay.visible = favor.stage === 'return';
    this.park.visible = favor.stage === 'pickup' && driving;
    this.marker.visible = !!objective;
    this.marker.rotation.y = reducedMotion ? 0 : time * 1.5;
    if (objective) place(this.marker, objective.pos, this.world, 2.55 + (reducedMotion ? 0 : Math.sin(time * 3) * 0.18));
  }
}
