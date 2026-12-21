// Lightning bugs over the lawns on a summer evening: Photinus-style half-second flashes every five or six
// seconds, rising as they flash, drifting a metre or two above the grass. One instanced quad batch
// (one draw call, additive); the drift and the blinking are in the vertex shader, and JavaScript only
// moves a few anchors a frame when the player walks on, so the cost is a uniform per frame.
import * as THREE from 'three';
import { SURFACE } from './config.js';

export const FIREFLY_COUNT = 96;
const REACH = 36; // m: anchors further than this from the player are moved
const NEAR = 5;
const MOVES_PER_FRAME = 6;
const GRASS = new Set([SURFACE.ROUGH, SURFACE.FAIRWAY, SURFACE.FRINGE]);
const smooth = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 0 to 1: summer, dry, from dusk into the first hours of the night. */
export function fireflyHours(w) {
  const night = Number.isFinite(w?.night) ? w.night : 0, rain = Number.isFinite(w?.rain) ? w.rain : 0;
  if (w?.morning) return 0;
  const summer = 1 - smooth(w?.snow ?? 0, 0.02, 0.2);
  return summer * (1 - smooth(rain, 0.05, 0.3)) * smooth(night, 0.25, 0.55) * (1 - 0.35 * smooth(night, 0.85, 1));
}

const VERTEX = /* glsl */ `
attribute vec4 aAnchor;
uniform float uTime, uLevel;
varying float vGlow;
varying vec2 vCorner;
void main() {
  float seed = aAnchor.w;
  float t = uTime + seed * 37.0;
  float period = 4.8 + fract(seed * 13.1) * 2.2;
  float ph = fract(t / period);
  // A half-second flash with a slow fade; the fly rises through it (the "J").
  float flash = smoothstep(0.0, 0.025, ph) * (1.0 - smoothstep(0.05, 0.11, ph));
  // The level thins them out (fewer flies early and late) rather than dimming every one.
  vGlow = fract(seed * 3.31) < uLevel ? flash * (0.75 + 0.25 * fract(seed * 7.7)) : 0.0;
  vCorner = position.xy;
  if (vGlow < 0.004) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  vec3 drift = vec3(0.7 * sin(t * 0.37 + seed * 11.0) + 0.4 * sin(t * 0.13 + seed * 3.0),
                    0.25 * sin(t * 0.29 + seed * 5.0) + 2.6 * min(ph, 0.11),
                    0.7 * cos(t * 0.31 + seed * 7.0) + 0.4 * cos(t * 0.11 + seed * 2.0));
  vec4 centre = viewMatrix * vec4(aAnchor.xyz + drift, 1.0);
  // A real glow reads as a bright point at any distance: about four pixels across, never smaller.
  float size = max(0.05, 0.008 * max(0.0, -centre.z));
  gl_Position = projectionMatrix * (centre + vec4(position.xy * size, 0.0, 0.0));
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
varying float vGlow;
varying vec2 vCorner;
void main() {
  float r2 = dot(vCorner, vCorner);
  float a = exp(-r2 * 5.0) * vGlow;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor * (1.4 + 2.0 * exp(-r2 * 30.0)), a);
}`;

export class Fireflies {
  constructor(scene, world, { rng = Math.random, count = FIREFLY_COUNT } = {}) {
    this.world = world;
    this.rng = rng;
    this.count = count;
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 1, 3, 2]);
    this.anchors = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.anchors.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aAnchor', this.anchors);
    geometry.instanceCount = count;
    this.placed = new Uint8Array(count);
    for (let i = 0; i < count; i++) this.anchors.array[i * 4 + 3] = rng() * 10;
    this.material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uLevel: { value: 0 }, uColor: { value: new THREE.Color(0.78, 1, 0.28) } },
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'fireflies';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 32;
    this.mesh.visible = false;
    scene?.add(this.mesh);
    this.time = 0;
    this.cursor = 0;
  }

  /** Put anchor i on a lawn round the player, mostly ahead of the camera. Returns false if no lawn was found. */
  place(i, focus, eye) {
    const { rng, world } = this;
    for (let attempt = 0; attempt < 5; attempt++) {
      const ahead = eye && rng() < 0.7;
      const a = ahead ? eye.yaw + (rng() - 0.5) * 2.2 : rng() * Math.PI * 2;
      const d = NEAR + (REACH - 4 - NEAR) * Math.sqrt(rng());
      const x = focus.x + Math.sin(a) * d, z = focus.z - Math.cos(a) * d;
      if (!GRASS.has(world?.surfaceAt?.(x, z))) continue;
      const arr = this.anchors.array;
      arr[i * 4] = x;
      arr[i * 4 + 1] = world.heightAt(x, z) + 0.25 + 1.9 * rng() * rng();
      arr[i * 4 + 2] = z;
      arr[i * 4 + 3] = rng() * 10;
      this.placed[i] = 1;
      return true;
    }
    return false;
  }

  /**
   * @param {number} dt
   * @param {{focus: {x: number, z: number}, eye?: {yaw: number}, weather?: object, sheltered?: boolean}} frame
   */
  update(dt, { focus, eye = null, weather = null, sheltered = false }) {
    const level = sheltered || !focus ? 0 : fireflyHours(weather);
    this.time += Math.min(Math.max(dt, 0), 0.1);
    this.material.uniforms.uTime.value = this.time;
    this.material.uniforms.uLevel.value = level;
    this.mesh.visible = level > 0.01;
    if (!this.mesh.visible) return;
    const arr = this.anchors.array;
    let moved = 0;
    for (let k = 0; k < this.count && moved < MOVES_PER_FRAME; k++) {
      const i = this.cursor = (this.cursor + 1) % this.count;
      const far = !this.placed[i] || Math.abs(arr[i * 4] - focus.x) > REACH || Math.abs(arr[i * 4 + 2] - focus.z) > REACH;
      if (!far) continue;
      moved++;
      if (!this.place(i, focus, eye)) { arr[i * 4 + 1] = -1e4; this.placed[i] = 0; }
    }
    if (moved) this.anchors.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
