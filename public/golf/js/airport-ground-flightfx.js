// Effects around the flyable aircraft: prop wash blowing dust back off the grass and paving while the engine runs on
// the ground, dust off a field or spray off the river when it passes low, vapour off the wingtips in a hard pull, the cough of exhaust when the engine catches after the starter, tyre smoke at touchdown, and their
// sounds (starter whine over the compression strokes, the catch, the tyre chirp) through the game's master gain so
// mute and the browser's audio policy apply. One pooled point batch (no per-frame allocation); river-air.js drives it.
import * as THREE from 'three';
import { ENGINE_START } from './municipal-ramp.js';
import { AIR, axesOf } from './flight-model.js';

const MAX = 192;
const GROUND_PHASES = ['start', 'taxi', 'roll', 'rotate', 'brake', 'parked', 'ground']; // 'ground': hand-flown taxi (airport-ground-roll.js)
const VERTEX = /* glsl */ `
attribute vec4 aData; // size (m), alpha, shade (0 dust .. 1 smoke), warmth (exhaust)
uniform float uViewport;
varying vec3 vData;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aData.x * projectionMatrix[1][1] * uViewport * 0.5 / max(-mv.z, 0.1), 1.0, 256.0);
  vData = aData.yzw;
  gl_Position = projectionMatrix * mv;
  if (aData.y < 0.003) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAGMENT = /* glsl */ `
uniform vec3 uDust, uSmoke, uExhaust;
uniform float uLight;
varying vec3 vData;
void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(d, d);
  if (r2 > 1.0) discard;
  float soft = (1.0 - r2) * (1.0 - r2);
  vec3 colour = mix(mix(uDust, uSmoke, vData.y), uExhaust, vData.z) * uLight;
  gl_FragColor = vec4(colour, vData.x * soft);
}`;

const rand = (a, b) => a + Math.random() * (b - a);

export class FlightFx {
  constructor(scene, sound = null) {
    this.scene = scene;
    this.sound = sound?.ctx && sound.master ? sound : null;
    this.p = new Float32Array(MAX * 3); // position
    this.d = new Float32Array(MAX * 4); // size, alpha, shade, warmth
    this.v = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX); // remaining 0..1 (0 = free)
    this.span = new Float32Array(MAX); // seconds
    this.grow = new Float32Array(MAX * 2); // size from, to
    this.fade = new Float32Array(MAX); // starting alpha
    this.next = 0;
    this.carry = 0;
    this.last = null; // previous {phase, startT}
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aData', new THREE.BufferAttribute(this.d, 4).setUsage(THREE.DynamicDrawUsage));
    this.uniforms = {
      uViewport: { value: 800 },
      uLight: { value: 1 },
      uDust: { value: new THREE.Color(0.62, 0.58, 0.5) },
      uSmoke: { value: new THREE.Color(0.86, 0.86, 0.84) },
      uExhaust: { value: new THREE.Color(0.34, 0.36, 0.41) },
    };
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms, transparent: true, depthWrite: false });
    this.points = new THREE.Points(geometry, material);
    this.points.name = 'flight ground effects';
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
    scene.add(this.points);
    this.noise = null;
  }

  /** One particle: position, velocity, life (s), size from/to (m), alpha, shade (0 dust, 1 white smoke), warmth (exhaust). */
  spawn(x, y, z, vx, vy, vz, life, s0, s1, alpha, shade, warmth = 0) {
    const i = this.next;
    this.next = (i + 1) % MAX;
    const { p, v } = this;
    p[i * 3] = x;
    p[i * 3 + 1] = y;
    p[i * 3 + 2] = z;
    v[i * 3] = vx;
    v[i * 3 + 1] = vy;
    v[i * 3 + 2] = vz;
    this.life[i] = 1;
    this.span[i] = life;
    this.grow[i * 2] = s0;
    this.grow[i * 2 + 1] = s1;
    this.fade[i] = alpha;
    this.d[i * 4 + 2] = shade;
    this.d[i * 4 + 3] = warmth;
  }

  /**
   * Advance one rendered frame. f: flight state; spec: aircraft; env: {groundAt(x, z), paved(x, z), night, viewport}.
   * Emits on events (engine catch, touchdown) and continuously (prop wash on the ground).
   */
  update(dt, f, spec, env) {
    if (!(dt > 0) || !f?.spec) return;
    dt = Math.min(dt, 0.1);
    const s = Math.sin(f.heading), c = Math.cos(f.heading); // forward (s, -c), right (c, s)
    const ground = env.groundAt(f.x, f.z);
    const last = this.last ?? { phase: f.phase, startT: f.startT ?? 0, engine: f.engine };
    // Engine start: the starter cranks, then the catch coughs out a puff of exhaust from the stack under the cowl.
    if (f.phase === 'start') {
      const t = f.startT ?? 0, S = ENGINE_START;
      if (last.startT < S.crank && t >= S.crank) this.starter(S.catch - S.crank);
      if (last.startT < S.catch && t >= S.catch) {
        this.catchSound();
        const nose = spec.span * 0.3;
        // out of the stack under the cowl, then the prop blast rolls it back along both sides of the fuselage
        for (let k = 0; k < 26; k++) {
          const side = rand(-2.6, 2.6), back = rand(1.5, 5.5);
          this.spawn(f.x + s * nose + c * 0.35, ground + rand(0.35, 0.7), f.z - c * nose + s * 0.35, -s * back + c * side, rand(0.2, 0.9), c * back + s * side,
            rand(1.8, 3.0), 0.35, rand(2.4, 3.6), 0.55, 0.45, 0.85);
        }
      }
      if (t > S.catch && t < S.idle && Math.random() < dt * 6) {
        const nose = spec.span * 0.3;
        this.spawn(f.x + s * nose + c * 0.35, ground + 0.45, f.z - c * nose + s * 0.35, -s * 3 + c * rand(-1.5, 1.5), 0.4, c * 3 + s * rand(-1.5, 1.5), 1.6, 0.3, 2.0, 0.4, 0.45, 0.85);
      }
    }
    // Touchdown: tyre smoke off both main wheels and the chirp, harder for a faster or steeper arrival.
    if ((f.phase === 'brake' && last.phase !== 'brake' && last.phase !== 'parked') || (f.touchdownAt != null && f.touchdownAt !== last.touchdownAt)) {
      const k = Math.min(1, 0.45 + (f.speed ?? 30) / 90);
      this.chirp(k);
      const mains = env.mains ?? [[Math.max(1.3, spec.span * 0.11), spec.prop ? 0.4 : spec.span * 0.05]];
      for (const [track, back] of mains) for (const side of [-1, 1]) this.tyreSmoke(f, spec, ground, track * side, back, k, Math.max(5, Math.round(12 / mains.length)), 1);
    }
    // A hop comes back down lighter: a chirp and a wisp.
    if (f.bounceAt !== undefined && f.bounceAt !== last.bounceAt && f.speed > 12) {
      this.chirp(0.35);
      for (const [track, back] of env.mains ?? []) for (const side of [-1, 1]) this.tyreSmoke(f, spec, ground, track * side, back, 0.55, 3, 0.8);
    }
    // Prop wash (jet blast for the jets) on the ground with the engine running: dust thrown back along the fuselage.
    const onGround = f.altitude < 0.4 && GROUND_PHASES.includes(f.phase);
    const running = (f.engine ?? 1) > 0.4;
    const power = f.power ?? 0;
    if (onGround && running && power > 0.12) {
      const paved = env.paved?.(f.x, f.z) ?? true;
      const strength = Math.min(1, (power - 0.12) / 0.6);
      this.carry += dt * (paved ? 10 + 26 * strength : 16 + 40 * strength);
      const from = spec.prop ? spec.span * 0.3 - 0.8 : -spec.span * 0.3;
      const wash = (spec.prop ? 7 : 11) + 13 * strength;
      while (this.carry >= 1) {
        this.carry -= 1;
        const along = from - rand(0.5, 3.5), side = rand(-1.6, 1.6) * (spec.prop ? 1 : 1.6);
        const back = Math.max(1, wash - 0.7 * (f.speed ?? 0)) * rand(0.6, 1);
        this.spawn(f.x + s * along + c * side, ground + rand(0.05, 0.35), f.z - c * along + s * side,
          -s * back + c * side * 0.6, rand(0.25, 1.0) * (0.5 + strength), c * back + s * side * 0.6,
          rand(0.9, 1.7), 0.5, rand(2.2, 3.8), (paved ? 0.15 : 0.22) * (0.5 + 0.5 * strength), paved ? 0.22 : 0.08);
      }
    } else if (f.phase === 'cruise' && f.air) this.aloft(dt, f, spec, env, ground);
    else this.carry = 0;
    if (f.hurt) this.trouble(dt, f, spec, ground);
    const last2 = this.last ?? (this.last = {});
    last2.phase = f.phase; last2.startT = f.startT ?? 0; last2.engine = f.engine; last2.touchdownAt = f.touchdownAt; last2.bounceAt = f.bounceAt;
    this.uniforms.uLight.value = 1 - 0.72 * (env.night ?? 0);
    this.uniforms.uViewport.value = env.viewport ?? 800;
    this.step(dt);
  }

  /** What a knocked engine trails, and the sparks and dirt of a slide on the belly. */
  trouble(dt, f, spec, ground) {
    const h = f.hurt, s = Math.sin(f.heading), c = Math.cos(f.heading), y = ground + f.altitude + spec.height * 0.95;
    if (h.engine < 0.72 && (h.engine > 0 || f.speed > 8)) {
      this.oil = (this.oil ?? 0) + dt * (h.engine > 0 ? 24 : 9);
      const from = spec.prop ? spec.span * 0.24 : -spec.span * 0.34;
      while (this.oil >= 1) {
        this.oil -= 1;
        const back = from - rand(0, f.speed * dt);
        this.spawn(f.x + s * back + rand(-0.2, 0.2), y + Math.sin(f.pitch) * back, f.z - c * back + rand(-0.2, 0.2), s * f.speed * 0.25, rand(0, 0.7) + f.climb * 0.2, -c * f.speed * 0.25,
          rand(1.1, 2), 0.35, rand(2.2, 3.8), h.engine > 0 ? 0.52 : 0.28, 0.4, h.engine > 0 ? 0.95 : 0.7);
      }
    }
    if (h.gear < 0.5 && f.phase === 'ground' && f.speed > 2) {
      this.scrape = (this.scrape ?? 0) + dt * Math.min(60, 14 + f.speed * 1.2);
      while (this.scrape >= 1) {
        this.scrape -= 1;
        const along = rand(-spec.span * 0.3, spec.span * 0.2), side = rand(-0.9, 0.9);
        this.spawn(f.x + s * along + c * side, ground + 0.1, f.z - c * along + s * side, s * f.speed * 0.4 + c * side, rand(0.6, 2.2), -c * f.speed * 0.4 + s * side, rand(0.7, 1.5), 0.4, rand(1.8, 3.6), 0.36, 0.15);
      }
    }
  }
  /** Leaves, twigs and dirt thrown up where something was hit, or a splash. */
  burst(x, y, z, vx = 0, vz = 0, k = 1) {
    for (let n = 0; n < 16 * k; n++) this.spawn(x + rand(-1, 1), y + rand(-0.8, 0.8), z + rand(-1, 1), vx * rand(0.1, 0.5) + rand(-3, 3), rand(-1, 3), vz * rand(0.1, 0.5) + rand(-3, 3), rand(0.7, 1.5), 0.3, rand(0.8, 2.2), 0.55, 0.05);
  }

  /** In the air: what the aircraft stirs up below it and pulls out of the air. */
  aloft(dt, f, spec, env, ground) {
    const s = Math.sin(f.heading), c = Math.cos(f.heading), t = AIR[spec.id] ?? AIR.sky, wide = spec.span * 0.4;
    const low = 1 - f.altitude / (6 + spec.span * 0.35);
    if (low > 0 && f.speed > 20) {
      const wet = !!env.water?.(f.x, f.z), paved = !wet && (env.paved?.(f.x, f.z) ?? false), k = low * Math.min(1, f.speed / 60);
      this.carry += dt * k * (wet ? 74 : paved ? 9 : 44);
      while (this.carry >= 1) {
        this.carry -= 1;
        const along = -spec.span * rand(0.3, 1.1), side = rand(-wide, wide), out = Math.sign(side) * rand(0.6, 2.6), go = f.speed * rand(0.05, 0.2);
        this.spawn(f.x + s * along + c * side, ground + rand(0, 0.3), f.z - c * along + s * side, s * go + c * out, wet ? rand(1.6, 4.4) * k : rand(0.4, 1.5), -c * go + s * out,
          wet ? rand(0.7, 1.3) : rand(1.0, 2.1), wet ? 0.35 : 0.7, wet ? rand(1.8, 3.4) : rand(2.6, 4.8), (wet ? 0.42 : 0.2) * (0.5 + 0.5 * k), wet ? 0.97 : 0.08);
      }
    } else this.carry = 0;
    // the pull squeezes the damp out of the air at the tips
    const load = Math.abs(f.load ?? 1), pull = (load - Math.max(2.6, t.pull * 0.6)) / (t.pull * 0.4);
    if (pull > 0 && f.speed > spec.speed * 0.55) {
      this.wisp = (this.wisp ?? 0) + dt * 46 * Math.min(1, 0.35 + pull);
      const [R, U] = axesOf(f.air.q), y = ground + f.altitude + spec.height;
      while (this.wisp >= 1) {
        this.wisp -= 1;
        const back = rand(0, dt);
        for (const e of [-1, 1]) {
          const w = spec.span * 0.47 * e;
          this.spawn(f.x + R[0] * w - f.air.v[0] * back, y + R[1] * w + U[1] * 0.2 - f.air.v[1] * back, f.z + R[2] * w - f.air.v[2] * back,
            f.air.v[0] * 0.04, 0, f.air.v[2] * 0.04, rand(0.3, 0.55), 0.22, 0.95, 0.34 * Math.min(1, 0.3 + pull), 1);
        }
      }
    }
  }

  /** Rubber smoke from one main wheel, `x` to the right of and `aft` behind the aircraft's origin: it spins up and trails. */
  tyreSmoke(f, spec, ground, x, aft, k, count, fresh) {
    const s = Math.sin(f.heading), c = Math.cos(f.heading), px = f.x + c * x - s * aft, pz = f.z + s * x + c * aft, big = spec.prop && spec.id === 'sky' ? 0.62 : 1;
    for (let n = 0; n < count; n++) {
      const drag = f.speed * rand(0.12, 0.38), side = rand(-0.5, 0.5) + Math.sign(x) * 0.3;
      this.spawn(px - s * rand(0, 1.4), ground + rand(0.05, 0.3), pz + c * rand(0, 1.4), s * drag + c * side, rand(0.25, 1.0) * fresh, -c * drag + s * side,
        rand(1.1, 2.3), 0.28 * big, rand(1.9, 3.8) * k * big, 0.5 * k, 0.9);
    }
  }

  step(dt) {
    const { p, v, d } = this;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) { d[i * 4 + 1] = 0; continue; }
      const l = (this.life[i] = Math.max(0, this.life[i] - dt / this.span[i]));
      const drag = Math.exp(-dt * 1.8);
      v[i * 3] *= drag;
      v[i * 3 + 1] = v[i * 3 + 1] * drag + dt * 0.35; // warm air and dust drift up a little
      v[i * 3 + 2] *= drag;
      p[i * 3] += v[i * 3] * dt;
      p[i * 3 + 1] += v[i * 3 + 1] * dt;
      p[i * 3 + 2] += v[i * 3 + 2] * dt;
      const age = 1 - l;
      d[i * 4] = this.grow[i * 2] + (this.grow[i * 2 + 1] - this.grow[i * 2]) * Math.sqrt(age);
      d[i * 4 + 1] = this.fade[i] * Math.min(1, age * 8) * l;
    }
    const geo = this.points.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aData.needsUpdate = true;
  }

  // ---- sounds

  noiseBuffer() {
    const c = this.sound.ctx;
    if (!this.noise) {
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noise;
  }
  out() {
    const c = this.sound.ctx, g = c.createGain();
    g.gain.value = 0;
    g.connect(this.sound.world ?? this.sound.master);
    return g;
  }
  burst(at, length, type, freq, q, level, gainNode = null) {
    const c = this.sound.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuffer();
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = gainNode ?? this.out();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0005, at + length);
    src.connect(filter).connect(g);
    src.start(at, Math.random() * 0.5);
    src.stop(at + length + 0.05);
    src.onended = () => g.disconnect();
  }
  /** Starter motor: a geared whine that sags on every compression stroke (about 5 a second). */
  starter(seconds) {
    if (!this.sound?.enabled) return;
    const c = this.sound.ctx, now = c.currentTime;
    const motor = c.createOscillator(), body = c.createOscillator(), cut = c.createBiquadFilter(), g = this.out();
    motor.type = 'sawtooth';
    motor.frequency.value = 118;
    body.type = 'triangle';
    body.frequency.value = 59;
    cut.type = 'lowpass';
    cut.frequency.value = 950;
    motor.connect(cut);
    body.connect(cut);
    cut.connect(g);
    for (let t = 0; t < seconds; t += 0.21) {
      g.gain.setValueAtTime(0.055, now + t);
      g.gain.linearRampToValueAtTime(0.025, now + t + 0.15);
      motor.frequency.setValueAtTime(124, now + t);
      motor.frequency.linearRampToValueAtTime(96, now + t + 0.15);
    }
    g.gain.setValueAtTime(0.025, now + seconds);
    g.gain.linearRampToValueAtTime(0, now + seconds + 0.12);
    motor.start(now);
    body.start(now);
    motor.stop(now + seconds + 0.15);
    body.stop(now + seconds + 0.15);
    motor.onended = () => g.disconnect();
  }
  /** The engine catches: a muffled bang and a few stumbling pops before it runs. */
  catchSound() {
    if (!this.sound?.enabled) return;
    const now = this.sound.ctx.currentTime;
    this.burst(now, 0.42, 'lowpass', 420, 0.7, 0.32);
    for (const [t, k] of [[0.19, 0.18], [0.33, 0.14], [0.52, 0.1], [0.66, 0.08]]) this.burst(now + t, 0.12, 'lowpass', 650, 0.8, k);
  }
  /** Tyre chirp: two quick squeals as each main wheel spins up. */
  chirp(k = 1) {
    if (!this.sound?.enabled) return;
    const c = this.sound.ctx, now = c.currentTime;
    for (const t of [0, 0.075]) {
      this.burst(now + t, 0.11, 'bandpass', 2300 + Math.random() * 300, 3.2, 0.3 * k);
      const o = c.createOscillator(), g = this.out();
      o.frequency.setValueAtTime(1500, now + t);
      o.frequency.exponentialRampToValueAtTime(640, now + t + 0.12);
      g.gain.setValueAtTime(0.05 * k, now + t);
      g.gain.exponentialRampToValueAtTime(0.0005, now + t + 0.13);
      o.connect(g);
      o.start(now + t);
      o.stop(now + t + 0.15);
      o.onended = () => g.disconnect();
    }
  }

  stats() {
    let live = 0;
    for (let i = 0; i < MAX; i++) if (this.life[i] > 0) live++;
    return { live, max: MAX };
  }
  dispose() {
    this.points.removeFromParent();
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
