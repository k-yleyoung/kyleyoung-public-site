// What the car theft shows besides the people: cubes of broken side glass that spray, bounce and lie glittering on
// the road, sparks from bared ignition wires, paint mist round a car in the body shop, and the on-screen progress cue
// while hotwiring or respraying. Pooled: one instanced mesh each for glass, sparks and mist, no allocation per frame.
import * as THREE from 'three';

const GLASS_CAP = 96;
const SPARK_CAP = 40;
const MIST_CAP = 48;
const GRAVITY = 9.8;

class Pool {
  constructor(cap) {
    this.cap = cap;
    this.n = 0;
    this.p = new Float32Array(cap * 3);
    this.v = new Float32Array(cap * 3);
    this.r = new Float32Array(cap * 3);
    this.w = new Float32Array(cap * 3);
    this.life = new Float32Array(cap);
    this.max = new Float32Array(cap);
    this.floor = new Float32Array(cap);
    this.size = new Float32Array(cap);
    this.vectors = [this.p, this.v, this.r, this.w];
    this.next = 0;
  }

  spawn() {
    const i = this.n < this.cap ? this.n++ : (this.next = (this.next + 1) % this.cap);
    return i;
  }

  kill(i) {
    const j = --this.n;
    if (i === j) return;
    for (const a of this.vectors) { a[i * 3] = a[j * 3]; a[i * 3 + 1] = a[j * 3 + 1]; a[i * 3 + 2] = a[j * 3 + 2]; }
    this.life[i] = this.life[j]; this.max[i] = this.max[j]; this.floor[i] = this.floor[j]; this.size[i] = this.size[j];
  }
}

function chipGeometry(w, h) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, -h / 2, 0, w / 2, -h / 3, 0, 0, h / 2, 0, w / 2, -h / 3, 0, w * .1, h / 2, 0.003, 0, h / 2, 0], 3));
  g.computeVertexNormals();
  return g;
}

export class TheftView {
  /** @param {object} roam the Roam game (roam.scene, roam.hud, roam.world) */
  constructor(roam) {
    this.roam = roam;
    this.glassPool = new Pool(GLASS_CAP);
    this.sparkPool = new Pool(SPARK_CAP);
    this.mistPool = new Pool(MIST_CAP);
    this.glassMesh = null;
    this.sparkMesh = null;
    this.mistMesh = null;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._s = new THREE.Vector3();
    this._t = new THREE.Vector3();
    this.cueEl = null;
    this.cueShown = false;
    this.rng = Math.random;
  }

  #meshes() {
    if (this.glassMesh) return;
    const scene = this.roam.scene;
    const glass = new THREE.MeshBasicMaterial({ color: 0xc9dfe4, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });
    this.glassMesh = new THREE.InstancedMesh(chipGeometry(0.024, 0.02), glass, GLASS_CAP);
    const spark = new THREE.MeshBasicMaterial({ color: 0xffd486, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.sparkMesh = new THREE.InstancedMesh(chipGeometry(0.014, 0.05), spark, SPARK_CAP);
    const mist = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false });
    this.mistMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mist, MIST_CAP);
    for (const [mesh, name] of [[this.glassMesh, 'theft-glass'], [this.sparkMesh, 'theft-sparks'], [this.mistMesh, 'theft-mist']]) {
      mesh.name = name;
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene?.add(mesh);
    }
  }

  /**
   * A side window bursting: most of it falls into the car, a share sprays out over the sill and road.
   * @param {[number, number, number]} at window centre
   * @param {[number, number]} out unit vector away from the car
   * @param {[number, number]} along unit vector along the car (forward)
   * @param {number} floor ground height
   */
  glass(at, out, along, floor) {
    this.#meshes();
    const P = this.glassPool;
    const rng = this.rng;
    for (let k = 0; k < 70; k++) {
      const i = P.spawn();
      const u = (rng() - .5) * .8, h = (rng() - .5) * .34;
      const inward = rng() < .45;
      const push = inward ? -(0.3 + rng() * 1.2) : 0.35 + rng() * 2.1;
      P.p[i * 3] = at[0] + along[0] * u + out[0] * .03;
      P.p[i * 3 + 1] = at[1] + h;
      P.p[i * 3 + 2] = at[2] + along[1] * u + out[1] * .03;
      const side = (rng() - .5) * 1.4;
      P.v[i * 3] = out[0] * push + along[0] * side;
      P.v[i * 3 + 1] = 0.2 + rng() * 1.6;
      P.v[i * 3 + 2] = out[1] * push + along[1] * side;
      for (let a = 0; a < 3; a++) { P.r[i * 3 + a] = rng() * 6.3; P.w[i * 3 + a] = (rng() - .5) * 30; }
      P.life[i] = 0;
      P.max[i] = inward ? 0.5 : 5 + rng() * 4;
      P.floor[i] = inward ? at[1] - 0.3 : floor + 0.006;
      P.size[i] = 0.6 + rng() * 0.9;
    }
  }

  /** A few sparks from the ignition wires at `at`, thrown out toward `out`. */
  sparks(at, out, count = 7) {
    this.#meshes();
    const P = this.sparkPool;
    const rng = this.rng;
    for (let k = 0; k < count; k++) {
      const i = P.spawn();
      P.p[i * 3] = at[0]; P.p[i * 3 + 1] = at[1]; P.p[i * 3 + 2] = at[2];
      const sp = 1.2 + rng() * 2.6;
      P.v[i * 3] = out[0] * sp + (rng() - .5) * 1.6;
      P.v[i * 3 + 1] = 0.4 + rng() * 1.8;
      P.v[i * 3 + 2] = out[1] * sp + (rng() - .5) * 1.6;
      for (let a = 0; a < 3; a++) { P.r[i * 3 + a] = rng() * 6.3; P.w[i * 3 + a] = 0; }
      P.life[i] = 0;
      P.max[i] = 0.18 + rng() * 0.28;
      P.floor[i] = at[1] - 0.8;
      P.size[i] = 0.7 + rng() * 0.8;
    }
  }

  /** A puff of paint mist from a spray gun at `at`, drifting off along `out`, in `colour` (0xRRGGBB). */
  mist(at, out, colour, count = 3) {
    this.#meshes();
    this.mistMesh.material.color.setHex(colour);
    const P = this.mistPool;
    const rng = this.rng;
    for (let k = 0; k < count; k++) {
      const i = P.spawn();
      P.p[i * 3] = at[0] + (rng() - .5) * .5; P.p[i * 3 + 1] = at[1] + (rng() - .5) * .4; P.p[i * 3 + 2] = at[2] + (rng() - .5) * .5;
      const sp = 0.3 + rng() * 0.6;
      P.v[i * 3] = out[0] * sp + (rng() - .5) * .3;
      P.v[i * 3 + 1] = 0.1 + rng() * 0.25;
      P.v[i * 3 + 2] = out[1] * sp + (rng() - .5) * .3;
      for (let a = 0; a < 3; a++) { P.r[i * 3 + a] = rng() * 6.3; P.w[i * 3 + a] = (rng() - .5) * .6; }
      P.life[i] = 0;
      P.max[i] = 1.2 + rng() * 1.1;
      P.floor[i] = 0;
      P.size[i] = 0.16 + rng() * 0.16;
    }
  }

  /** Advance the particles and write the instances. */
  step(dt) {
    if (!this.glassMesh) return;
    this.#advance(this.glassPool, this.glassMesh, dt, false);
    this.#advance(this.sparkPool, this.sparkMesh, dt, true);
    this.#drift(this.mistPool, this.mistMesh, dt);
  }

  /** Mist: no weight, slowing, swelling, then thinning away. */
  #drift(P, mesh, dt) {
    if (!P.n && !mesh.count) return;
    const m = this._m, q = this._q, e = this._e, s = this._s, t = this._t;
    const drag = Math.exp(-1.6 * dt);
    for (let i = 0; i < P.n;) {
      P.life[i] += dt;
      if (P.life[i] >= P.max[i]) { P.kill(i); continue; }
      const b = i * 3;
      for (let a = 0; a < 3; a++) { P.p[b + a] += P.v[b + a] * dt; P.v[b + a] *= drag; P.r[b + a] += P.w[b + a] * dt; }
      const u = P.life[i] / P.max[i];
      const k = P.size[i] * (1 + 2.2 * u) * Math.min(1, (1 - u) * 3);
      e.set(P.r[b], P.r[b + 1], P.r[b + 2]);
      q.setFromEuler(e);
      s.set(k, k * 0.8, k);
      t.set(P.p[b], P.p[b + 1], P.p[b + 2]);
      m.compose(t, q, s);
      mesh.setMatrixAt(i, m);
      i++;
    }
    mesh.count = P.n;
    mesh.instanceMatrix.needsUpdate = true;
  }

  #advance(P, mesh, dt, spark) {
    const m = this._m, q = this._q, e = this._e, s = this._s, t = this._t;
    for (let i = 0; i < P.n;) {
      P.life[i] += dt;
      if (P.life[i] >= P.max[i]) { P.kill(i); continue; }
      const b = i * 3;
      const resting = P.p[b + 1] <= P.floor[i] + 1e-4 && Math.abs(P.v[b + 1]) < 1e-3;
      if (!resting) {
        P.v[b + 1] -= GRAVITY * dt;
        P.p[b] += P.v[b] * dt; P.p[b + 1] += P.v[b + 1] * dt; P.p[b + 2] += P.v[b + 2] * dt;
        P.r[b] += P.w[b] * dt; P.r[b + 1] += P.w[b + 1] * dt; P.r[b + 2] += P.w[b + 2] * dt;
        if (P.p[b + 1] < P.floor[i]) {
          P.p[b + 1] = P.floor[i];
          if (spark) { P.life[i] = P.max[i]; } else if (P.v[b + 1] < -1.1) {
            P.v[b + 1] *= -0.28; P.v[b] *= 0.45; P.v[b + 2] *= 0.45; P.w[b] *= .5; P.w[b + 2] *= .5;
          } else {
            P.v[b] = P.v[b + 1] = P.v[b + 2] = 0;
            P.r[b] = Math.PI / 2; P.w[b] = P.w[b + 1] = P.w[b + 2] = 0; // lies flat, glinting
          }
        }
      }
      const fade = spark ? 1 - P.life[i] / P.max[i] : Math.min(1, (P.max[i] - P.life[i]) / 0.6);
      const k = P.size[i] * Math.max(0.05, fade);
      e.set(P.r[b], P.r[b + 1], P.r[b + 2]);
      q.setFromEuler(e);
      s.set(k, k, k);
      t.set(P.p[b], P.p[b + 1], P.p[b + 2]);
      m.compose(t, q, s);
      mesh.setMatrixAt(i, m);
      i++;
    }
    mesh.count = P.n;
    if (P.n) mesh.instanceMatrix.needsUpdate = true;
  }

  /** The hotwiring cue: a label and a bar, or hidden with `progress` null. */
  cue(label, progress) {
    if (progress == null) {
      if (this.cueShown && this.cueEl) { this.cueEl.hidden = true; this.cueShown = false; }
      return;
    }
    const el = this.#cue();
    if (!el) return;
    if (!this.cueShown) { el.hidden = false; this.cueShown = true; }
    if (this._label !== label) { this._label = label; this.labelEl.textContent = label; }
    const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);
    if (this._pct !== pct) { this._pct = pct; this.fillEl.style.transform = `scaleX(${pct / 100})`; el.setAttribute('aria-valuenow', String(pct)); }
  }

  #cue() {
    if (this.cueEl) return this.cueEl;
    const doc = globalThis.document;
    if (!doc?.createElement) return null;
    if (!doc.getElementById('car-theft-style')) {
      const style = doc.createElement('style');
      style.id = 'car-theft-style';
      style.textContent = `
.ct-cue { position: absolute; left: 50%; bottom: 23%; transform: translateX(-50%); min-width: 210px; padding: 8px 12px 10px;
  border-radius: 10px; background: rgba(12, 16, 20, .72); color: #f1efe8; font: 600 13px/1.2 system-ui, sans-serif;
  letter-spacing: .02em; text-align: center; pointer-events: none; box-shadow: 0 2px 14px rgba(0,0,0,.35); z-index: 5; }
.ct-cue[hidden] { display: none; }
.ct-cue .ct-label { display: block; margin-bottom: 7px; }
.ct-cue .ct-track { display: block; height: 6px; border-radius: 3px; background: rgba(255,255,255,.16); overflow: hidden; }
.ct-cue .ct-fill { display: block; height: 100%; width: 100%; transform-origin: 0 50%; transform: scaleX(0);
  background: linear-gradient(90deg, #f6b048, #ffe08a); }`;
      doc.head?.appendChild(style);
    }
    const el = doc.createElement('div');
    el.className = 'ct-cue';
    el.hidden = true;
    el.setAttribute('role', 'progressbar');
    el.setAttribute('aria-valuemin', '0');
    el.setAttribute('aria-valuemax', '100');
    this.labelEl = doc.createElement('span');
    this.labelEl.className = 'ct-label';
    const track = doc.createElement('span');
    track.className = 'ct-track';
    this.fillEl = doc.createElement('span');
    this.fillEl.className = 'ct-fill';
    track.appendChild(this.fillEl);
    el.append(this.labelEl, track);
    (this.roam.hud?.root ?? doc.body)?.appendChild(el);
    this.cueEl = el;
    return el;
  }
}
