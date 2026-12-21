// Some of the people out walking in the neighbourhoods have a dog on a lead: a lab, a beagle, a terrier,
// trotting at heel, stopping when they stop and bolting along when they run. The pairing is a hash
// of the walker's id, so every player sees the same dogs. One instanced mesh for the dogs (legs swing in
// the vertex shader) and one line batch for the leads: two draw calls, a handful of matrices a frame.
import * as THREE from 'three';
import { shadeOutdoorInstances } from './canopy-shadows.js';
import { inDowntown } from './street-rhythm.js';
import { streetSeed } from './street-gestures.js';

export const DOG_LIMIT = 6;
const REACH = 70; // m from the player
const TAU = Math.PI * 2;
const hyp = (x, z) => Math.sqrt(x * x + z * z); // Math.hypot is slow in hot loops
// coat colour, size (1 = a 60 cm-tall lab)
export const BREEDS = [
  [[0.78, 0.6, 0.34], 1], [[0.08, 0.07, 0.06], 1], [[0.42, 0.25, 0.12], 0.95], [[0.85, 0.82, 0.76], 0.62],
  [[0.55, 0.36, 0.18], 0.7], [[0.3, 0.27, 0.25], 0.8], [[0.7, 0.45, 0.2], 0.55],
];

/** Does this walker have a dog? A hash of the id: about one walker in six away from downtown, by day and evening. */
export function walksDog(ped, weather) {
  if (!ped || (ped.state !== 'walk' && ped.state !== 'stand' && ped.state !== 'flee')) return false;
  if ((weather?.rain ?? 0) > 0.3 || (weather?.night ?? 0) > 0.85) return false;
  if (inDowntown(ped.x, ped.z)) return false;
  return streetSeed((ped.id | 0) ^ 0x5eed) % 6 === 0;
}

/** Dog mesh facing -Z, ~0.95 m nose to tail at size 1; aLeg marks each leg (1-4) for the gait. */
export function dogGeometry() {
  const p = [], leg = [], idx = [];
  const box = (w, h, d, x, y, z, tag = 0) => {
    const base = p.length / 3;
    for (const [sx, sy, sz] of [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) {
      p.push(x + sx * w / 2, y + sy * h / 2, z + sz * d / 2);
      leg.push(tag);
    }
    for (const f of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]]) idx.push(base + f[0], base + f[1], base + f[2], base + f[0], base + f[2], base + f[3]);
  };
  box(0.24, 0.24, 0.6, 0, 0.5, 0); // body
  box(0.16, 0.18, 0.16, 0, 0.66, -0.36); // head
  box(0.1, 0.09, 0.14, 0, 0.62, -0.49); // muzzle
  box(0.05, 0.1, 0.05, -0.065, 0.78, -0.33); // ears
  box(0.05, 0.1, 0.05, 0.065, 0.78, -0.33);
  box(0.05, 0.05, 0.25, 0, 0.6, 0.38); // tail
  box(0.07, 0.42, 0.07, -0.08, 0.21, -0.22, 1); // legs: front left, front right, back left, back right
  box(0.07, 0.42, 0.07, 0.08, 0.21, -0.22, 2);
  box(0.07, 0.42, 0.07, -0.08, 0.21, 0.22, 3);
  box(0.07, 0.42, 0.07, 0.08, 0.21, 0.22, 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aLeg', new THREE.Float32BufferAttribute(leg, 1));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(p.length).fill(1), 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

export class DogWalkers {
  constructor(scene, world, { shadows = null, weather = null, limit = DOG_LIMIT } = {}) {
    this.world = world;
    this.limit = limit;
    this.dogs = new Map(); // ped id -> dog
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = 'attribute float aLeg;\nattribute vec2 aGait;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        if (aLeg > 0.5) {
          // Diagonal pairs swing together, pivoting at the shoulder or hip.
          float pair = (aLeg < 1.5 || aLeg > 3.5) ? 0.0 : 3.14159;
          float a = aGait.y * sin(aGait.x + pair);
          float pivot = 0.42;
          float zc = position.z < 0.0 ? -0.22 : 0.22;
          vec2 yz = vec2(position.y - pivot, position.z - zc);
          transformed.y = pivot + yz.x * cos(a) - yz.y * sin(a);
          transformed.z = zc + yz.x * sin(a) + yz.y * cos(a);
        }`);
    };
    material.customProgramCacheKey = () => 'dog-walkers';
    shadeOutdoorInstances(material, shadows, weather);
    const geometry = dogGeometry();
    this.gait = new THREE.InstancedBufferAttribute(new Float32Array(limit * 2), 2);
    this.gait.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aGait', this.gait);
    this.mesh = new THREE.InstancedMesh(geometry, material, limit);
    this.mesh.name = 'dog-walkers';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(limit * 3).fill(1), 3);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.count = 0;
    this.mesh.visible = false;
    // Leads: three segments each, sagging between the hand and the collar.
    this.leadPoints = new THREE.BufferAttribute(new Float32Array(limit * 6 * 3), 3);
    this.leadPoints.setUsage(THREE.DynamicDrawUsage);
    const leads = new THREE.BufferGeometry();
    leads.setAttribute('position', this.leadPoints);
    leads.setDrawRange(0, 0);
    this.leads = new THREE.LineSegments(leads, new THREE.LineBasicMaterial({ color: 0x2a1d14 }));
    this.leads.name = 'dog-leads';
    this.leads.frustumCulled = false;
    this.leads.visible = false;
    scene?.add(this.mesh, this.leads);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._seen = new Set();
  }

  /**
   * @param {number} dt
   * @param {{focus: {x, z}, peds: object[], weather: object, player?: {x, z}, cue?: Function}} frame
   * @returns {number} dogs drawn
   */
  update(dt, { focus, peds = [], weather = null, player = null, cue = null }) {
    dt = Math.min(Math.max(dt, 0), 0.1);
    const seen = this._seen;
    seen.clear();
    for (const q of peds) {
      if (seen.size >= this.limit) break;
      if (Math.abs(q.x - focus.x) > REACH || Math.abs(q.z - focus.z) > REACH || !walksDog(q, weather)) continue;
      seen.add(q.id);
      let dog = this.dogs.get(q.id);
      const right = q.heading + Math.PI / 2;
      // At the walker's right hand, a little ahead.
      const tx = q.x + Math.sin(right) * 0.62 + Math.sin(q.heading) * 0.35, tz = q.z - Math.cos(right) * 0.62 - Math.cos(q.heading) * 0.35;
      if (!dog) {
        const breed = BREEDS[streetSeed(q.id | 0) % BREEDS.length];
        dog = { x: tx, z: tz, heading: q.heading, phase: 0, speed: 0, colour: breed[0], size: breed[1] * (0.95 + (q.id % 5) * 0.02), barked: -99, t: 0 };
        this.dogs.set(q.id, dog);
      }
      dog.t += dt;
      const dx = tx - dog.x, dz = tz - dog.z, d = hyp(dx, dz);
      // Follow the lead: catch up quickly when it pulls tight, amble when it is slack.
      const want = d < 0.12 ? 0 : Math.min(9, d * (d > 0.7 ? 6 : 2.5));
      dog.speed += (want - dog.speed) * Math.min(1, dt * 8);
      if (d > 0.01) {
        const step = Math.min(d, dog.speed * dt);
        dog.x += dx / d * step;
        dog.z += dz / d * step;
      }
      if (d > 2.5) { dog.x = tx; dog.z = tz; }
      const face = dog.speed > 0.3 ? Math.atan2(dx, -dz) : q.heading + 0.4 * Math.sin(dog.t * 0.7);
      dog.heading += Math.atan2(Math.sin(face - dog.heading), Math.cos(face - dog.heading)) * Math.min(1, dt * 6);
      dog.phase += dt * TAU * Math.min(3.2, 0.9 + dog.speed * 1.1) / Math.max(0.6, dog.size);
      dog.ped = q;
      // A woof at the player walking right past.
      if (player && cue && hyp(player.x - dog.x, player.z - dog.z) < 3 && dog.t - dog.barked > 25) {
        dog.barked = dog.t;
        if ((q.id + Math.floor(dog.t)) % 3 === 0) cue(dog.size < 0.75 ? 'smallBark' : 'bigBark', dog.x, dog.z, 0.8);
      }
    }
    for (const id of this.dogs.keys()) if (!seen.has(id)) this.dogs.delete(id);
    return this.#draw();
  }

  #draw() {
    const { mesh, _m: m, _q: q, _e: e, _p: p, _s: s, world } = this;
    const gait = this.gait.array, colour = mesh.instanceColor.array, lead = this.leadPoints.array;
    let n = 0;
    for (const dog of this.dogs.values()) {
      const y = world.heightAt(dog.x, dog.z);
      const trot = Math.min(1, dog.speed / 1.2);
      e.set(0, -dog.heading, 0);
      m.compose(p.set(dog.x, y + 0.02 * trot * Math.abs(Math.sin(dog.phase)), dog.z), q.setFromEuler(e), s.setScalar(dog.size));
      mesh.setMatrixAt(n, m);
      gait[n * 2] = dog.phase;
      gait[n * 2 + 1] = 0.55 * trot;
      colour.set(dog.colour, n * 3);
      // Hand at the walker's right hip, collar at the back of the dog's head.
      const ped = dog.ped, r = ped.heading + Math.PI / 2;
      const hx = ped.x + Math.sin(r) * 0.25, hz = ped.z - Math.cos(r) * 0.25, hy = (Number.isFinite(ped.y) ? ped.y : world.heightAt(ped.x, ped.z)) + 0.82;
      const cx = dog.x + Math.sin(dog.heading) * 0.3 * dog.size, cz = dog.z - Math.cos(dog.heading) * 0.3 * dog.size, cy = y + 0.66 * dog.size;
      const span = hyp(cx - hx, cz - hz), sag = Math.max(0, 0.35 - span * 0.25);
      for (let k = 0; k < 6; k++) {
        const t = ((k + 1) >> 1) / 3, o = (n * 6 + k) * 3;
        lead[o] = hx + (cx - hx) * t;
        lead[o + 1] = hy + (cy - hy) * t - sag * 4 * t * (1 - t);
        lead[o + 2] = hz + (cz - hz) * t;
      }
      n++;
    }
    mesh.count = n;
    mesh.visible = this.leads.visible = n > 0;
    this.leads.geometry.setDrawRange(0, n * 6);
    if (n) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      this.gait.needsUpdate = true;
      this.leadPoints.needsUpdate = true;
    }
    return n;
  }

  dispose() {
    for (const o of [this.mesh, this.leads]) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); }
  }
}
