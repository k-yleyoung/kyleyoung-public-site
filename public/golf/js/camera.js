// Camera rigs. FlyCamera is a free camera for looking around the course.
import * as THREE from 'three';

export class FlyCamera {
  constructor(camera, dom, world) {
    this.camera = camera;
    this.world = world;
    this.yaw = 0;
    this.pitch = -0.25;
    this.speed = 30;
    this.keys = new Set();
    let drag = null;
    dom.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; dom.setPointerCapture(e.pointerId); });
    dom.addEventListener('pointerup', () => { drag = null; });
    dom.addEventListener('pointermove', (e) => {
      if (!drag) return;
      this.yaw -= (e.clientX - drag.x) * 0.004;
      this.pitch = THREE.MathUtils.clamp(this.pitch - (e.clientY - drag.y) * 0.004, -1.5, 1.2);
      drag = { x: e.clientX, y: e.clientY };
    });
    dom.addEventListener('wheel', (e) => { this.speed = THREE.MathUtils.clamp(this.speed * (e.deltaY > 0 ? 0.85 : 1.18), 2, 400); });
    addEventListener('keydown', (e) => this.keys.add(e.code));
    addEventListener('keyup', (e) => this.keys.delete(e.code));
  }

  /** Place the camera at a point looking along a compass-style heading (radians, 0 = north). */
  place(x, y, z, yaw, pitch) {
    this.camera.position.set(x, y, z);
    this.yaw = yaw;
    this.pitch = pitch;
  }

  update(dt) {
    const k = this.keys;
    const f = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
    const r = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    const u = (k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0);
    const boost = k.has('ShiftLeft') ? 4 : 1;
    const dir = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const p = this.camera.position;
    p.addScaledVector(dir, f * this.speed * boost * dt).addScaledVector(right, r * this.speed * boost * dt);
    p.y += u * this.speed * boost * dt;
    p.y = Math.max(p.y, this.world.heightAt(p.x, p.z) + 0.6);
    this.camera.lookAt(p.clone().add(dir));
  }
}

/** A smoothed camera the game steers by giving it where to be and what to look at. */
export class GameCamera {
  constructor(camera, world) {
    this.camera = camera;
    this.world = world;
    this.pos = camera.position.clone();
    this.look = new THREE.Vector3();
    this.wantPos = this.pos.clone();
    this.wantLook = this.look.clone();
    this.stiffness = 5;
    this.fresh = true;
  }

  /** @param stiffness how quickly the camera closes on its target (per second) */
  aim(pos, look, stiffness = 5) {
    this.wantPos.copy(pos);
    this.wantLook.copy(look);
    this.stiffness = stiffness;
  }

  /** Jump straight to the target on the next update (use on mode changes). */
  cut() { this.fresh = true; }

  update(dt) {
    const k = this.fresh ? 1 : 1 - Math.exp(-this.stiffness * dt);
    this.fresh = false;
    this.pos.lerp(this.wantPos, k);
    this.look.lerp(this.wantLook, Math.min(1, k * 1.4));
    const ground = this.world.heightAt(this.pos.x, this.pos.z) + 0.7;
    if (this.pos.y < ground) this.pos.y = ground;
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);
  }
}
