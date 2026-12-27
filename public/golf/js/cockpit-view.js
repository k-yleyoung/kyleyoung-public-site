import * as THREE from 'three';
import { sunDirection } from './terrain.js';

const { clamp, degToRad, radToDeg } = THREE.MathUtils;
const MIRROR_RATES = { low: 5, medium: 8, high: 11 };
const DRIVER_IMAGE_MAX_AGE = 0.65;
const DAY_FILL = new THREE.Color(0xe4efff);
const NIGHT_FILL = new THREE.Color(0x98afdb);
const DAY_GROUND = new THREE.Color(0x6f6554);
const NIGHT_GROUND = new THREE.Color(0x374250);

export function cockpitFov(aspect, speed, reducedMotion) {
  const motionFov = reducedMotion ? 0 : Math.min(3, Math.abs(speed) * 0.095);
  const minHorizontal = radToDeg(2 * Math.atan(Math.tan(degToRad(23)) / Math.max(aspect, 0.35)));
  return clamp(Math.max(68, minHorizontal) + motionFov, 68, 79);
}

/** The road keeps its normal depth range. A foreground camera draws the near dashboard. */
export class CockpitView {
  constructor(build, dims, tier) {
    this.build = build;
    this.dims = dims;
    this.scene = new THREE.Scene();
    this.scene.name = 'Driver cabin';
    this.sun = new THREE.DirectionalLight(0xfff0dc, 1.55);
    this.sun.position.copy(sunDirection()).multiplyScalar(100);
    this.fill = new THREE.HemisphereLight(DAY_FILL, DAY_GROUND, 2);
    this.scene.add(this.sun, this.fill);
    this.foreground = new THREE.PerspectiveCamera(68, 1, 0.065, 36);

    this.assets = new Map();
    this.cabin = null;
    this.vehicle = null;
    this.position = new THREE.Vector3();
    this.eye = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.angle = new THREE.Euler(0, 0, 0, 'YXZ');
    this.body = new THREE.Quaternion();
    this.head = new THREE.Quaternion();

    const width = tier === 'high' ? 240 : 176;
    const height = tier === 'high' ? 84 : 62;
    this.mirrorSize = [width, height];
    this.mirrorCamera = new THREE.PerspectiveCamera(28, width / height, 0.29, 155);
    this.mirrorTarget = null;
    this.driverMirrorTarget = null;
    this.driverImageAt = -Infinity;
    this.driverMirrorVisible = false;
    this.mirrorCabin = null;
    this.canMirror = false;
    this.mirrorAt = -Infinity;
    this.mirrorVisible = false;
    this.mirrorRate = MIRROR_RATES[tier] ?? MIRROR_RATES.medium;
    this.setDisplayRung(0);
  }

  setDisplayRung(rung) {
    this.mirrorInterval = (1 + rung * 0.28) / this.mirrorRate;
  }

  setCloud(cloud, night = 0) {
    const darkness = THREE.MathUtils.smoothstep(Number.isFinite(night) ? night : 0, .05, .96);
    this.sun.intensity = (1.55 - cloud * 1.09) * (1 - darkness * .985);
    this.fill.intensity = (2 - cloud * .18) * (1 - darkness * .70);
    this.fill.color.copy(DAY_FILL).lerp(NIGHT_FILL, darkness);
    this.fill.groundColor.copy(DAY_GROUND).lerp(NIGHT_GROUND, darkness);
  }

  seat(vehicle, mount, pitch, roll, solidAt) {
    this.position.set(vehicle.x, vehicle.y, vehicle.z);
    this.body.setFromEuler(this.angle.set(pitch, -vehicle.heading, -roll));
    this.eye.fromArray(mount).applyQuaternion(this.body).add(this.position);
    if (solidAt(this.eye.x, this.eye.y, this.eye.z)) return false;

    let cabin = this.assets.get(vehicle.kind);
    if (!cabin) {
      cabin = this.build(vehicle.kind, this.dims);
      if (!cabin) return false;
      this.assets.set(vehicle.kind, cabin);
    }
    if (this.vehicle !== vehicle || this.cabin !== cabin) {
      this.clearReflections();
      this.vehicle = vehicle;
      this.mirrorAt = -Infinity;
    }
    if (cabin !== this.cabin) {
      if (this.cabin) this.scene.remove(this.cabin.group);
      this.scene.add(cabin.group);
      this.cabin = cabin;
    }
    this.height = mount[1];
    this.pitch = pitch;
    this.roll = roll;
    return true;
  }

  point(camera, yaw, pitch, reducedMotion) {
    const v = this.vehicle;
    const bank = reducedMotion ? 0 : clamp(this.roll * 0.33, -0.13, 0.13);
    const nod = reducedMotion ? 0 : clamp(this.pitch * 0.66, -0.22, 0.22);
    this.head.setFromEuler(this.angle.set(nod, -v.heading, -bank));
    this.aim.set(Math.sin(yaw), -Math.tan(0.075 + pitch), -Math.cos(yaw))
      .applyQuaternion(this.head).add(this.eye);
    camera.position.copy(this.eye);
    camera.up.set(0, 1, 0).applyQuaternion(this.head);
    camera.lookAt(this.aim);
    this.mirrorVisible = Math.abs(yaw) < 0.57 && pitch < 0.16;
    const mount = this.cabin?.driverMirrorMount;
    const glance = yaw < (this.driverMirrorVisible ? -0.18 : -0.25);
    this.driverMirrorVisible = false;
    if (mount && glance) {
      camera.updateMatrixWorld();
      this.aim.fromArray(mount).applyQuaternion(this.body).add(this.position).project(camera);
      this.driverMirrorVisible = Math.abs(this.aim.x) < 0.95 && Math.abs(this.aim.y) < 0.95 && Math.abs(this.aim.z) < 1;
    }
  }

  clearReflections() {
    this.cabin?.setMirror?.(null);
    this.cabin?.setDriverMirror?.(null);
    this.mirrorCabin = null;
    this.driverMirrorVisible = false;
    this.driverImageAt = -Infinity;
  }

  clear() {
    if (!this.cabin) return;
    this.clearReflections();
    this.scene.remove(this.cabin.group);
    this.cabin = null;
    this.vehicle = null;
  }

  /** Refresh the mirror being looked at, within one shared world-render budget. */
  updateMirror(renderer, world, time, live) {
    if (!live) return;
    const driver = this.driverMirrorVisible && typeof this.cabin.setDriverMirror === 'function';
    if (!driver && Number.isFinite(this.driverImageAt) && time - this.driverImageAt > DRIVER_IMAGE_MAX_AGE) {
      this.cabin.setDriverMirror(null);
      this.driverImageAt = -Infinity;
    }
    const center = this.mirrorVisible && this.cabin.setMirror && this.cabin.hasMirror !== false;
    if (time < this.mirrorAt || (!driver && !center)) return;
    const { kind, heading } = this.vehicle;
    let target = driver ? this.driverMirrorTarget : this.mirrorTarget;
    if (!target) {
      const [width, height] = this.mirrorSize;
      // The tall, narrower glass fits within the same pixel ceiling as the centre mirror.
      target = new THREE.WebGLRenderTarget(driver ? Math.round(width * 0.76) : width, height, { generateMipmaps: false, stencilBuffer: false });
      target.texture.name = driver ? 'Driver-side mirror' : 'Rear-view mirror';
      if (driver) this.driverMirrorTarget = target;
      else this.mirrorTarget = target;
    }
    if (driver) {
      if (!Number.isFinite(this.driverImageAt) && this.cabin.setDriverMirror(target.texture) === false) return;
    } else if (this.mirrorCabin !== this.cabin) {
      this.mirrorCabin = this.cabin;
      this.canMirror = this.cabin.setMirror(target.texture) !== false;
    }
    if (!driver && !this.canMirror) return;
    this.mirrorAt = time + this.mirrorInterval;
    const mirror = this.mirrorCamera;
    const fov = driver ? 32 : 28;
    const aspect = target.width / target.height;
    if (mirror.aspect !== aspect || mirror.fov !== fov) {
      mirror.fov = fov;
      mirror.aspect = aspect;
      mirror.updateProjectionMatrix();
    }
    mirror.up.set(0, 1, 0);
    if (driver) {
      const [x, y, z] = this.cabin.driverMirrorMount;
      mirror.position.set(x - 0.06, y, z + 0.08).applyQuaternion(this.body).add(this.position);
      mirror.up.applyQuaternion(this.body);
      this.aim.set(-0.24, -0.075, 1).applyQuaternion(this.body).add(mirror.position);
    } else {
      const distance = this.dims[kind].length * 0.5 + 0.20;
      mirror.position.set(0, this.height, distance).applyQuaternion(this.body).add(this.position);
      this.aim.copy(mirror.position);
      this.aim.x -= Math.sin(heading) * 12;
      this.aim.y -= 0.55;
      this.aim.z += Math.cos(heading) * 12;
    }
    mirror.lookAt(this.aim);
    const previousTarget = renderer.getRenderTarget();
    const autoClear = renderer.autoClear;
    try {
      renderer.setRenderTarget(target);
      renderer.autoClear = true;
      renderer.render(world, mirror);
      if (driver) this.driverImageAt = time;
    } finally {
      renderer.setRenderTarget(previousTarget);
      renderer.autoClear = autoClear;
    }
  }

  render(renderer, world, camera, telemetry) {
    const { cabin, foreground } = this;
    if (!cabin) {
      renderer.render(world, camera);
      return;
    }
    cabin.group.position.copy(this.position);
    cabin.group.quaternion.copy(this.body);
    telemetry.horizon = world.fog?.color; // what the drops on the windshield gather
    cabin.update(this.vehicle, telemetry);
    foreground.position.copy(camera.position);
    foreground.quaternion.copy(camera.quaternion);
    if (foreground.aspect !== camera.aspect || foreground.fov !== camera.fov) {
      foreground.aspect = camera.aspect;
      foreground.fov = camera.fov;
      foreground.updateProjectionMatrix();
    }

    const autoClear = renderer.autoClear;
    const autoReset = renderer.info.autoReset;
    try {
      renderer.info.autoReset = false;
      if (autoReset) renderer.info.reset();
      this.updateMirror(renderer, world, telemetry.time, telemetry.live);
      renderer.render(world, camera);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(this.scene, foreground);
    } finally {
      renderer.autoClear = autoClear;
      renderer.info.autoReset = autoReset;
    }
  }

  dispose() {
    this.clear();
    for (const cabin of this.assets.values()) cabin.dispose();
    this.assets.clear();
    this.mirrorTarget?.dispose();
    this.driverMirrorTarget?.dispose();
    this.mirrorTarget = null;
    this.driverMirrorTarget = null;
  }
}
