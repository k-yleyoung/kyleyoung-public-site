// Birds and bats around the player: sparrows, grackles and robins pecking on lawns that burst away when you
// walk or drive at them, a cardinal or a pair of crows now and then, pigeons on the courthouse square, a
// flock crossing high overhead, and bats hawking for insects over the street at dusk. One instanced mesh
// (one draw call) for all of them; wing beats are a per-instance angle applied in the vertex shader.
// Everything lives within ~150 m of the player and is recycled, never created per frame.
import * as THREE from 'three';
import { SURFACE } from './config.js';
import { shadeOutdoorInstances } from './canopy-shadows.js';
import { inDowntown } from './street-rhythm.js';

export const BIRD_LIMIT = 44;
const TAU = Math.PI * 2;
const hyp = (x, z) => Math.sqrt(x * x + z * z); // Math.hypot is slow in hot loops
const COURTHOUSE = [198, 1690];
const KEEP = 150; // m from the focus before a bird is recycled
const SPAWN_NEAR = 34, SPAWN_FAR = 85;
const FLOCKS = 3; // ground flocks kept round the player by day

/** Species: colour, length scale, flush distances (on foot, running, vehicle), flock sizes, wing beat (Hz). */
export const SPECIES = {
  sparrow: { colour: [0.42, 0.31, 0.21], size: 0.85, flush: [5, 8, 13], flock: [4, 8], beat: 15 },
  grackle: { colour: [0.06, 0.06, 0.08], size: 1.15, flush: [6, 9, 15], flock: [4, 9], beat: 11 },
  robin: { colour: [0.36, 0.27, 0.22], size: 1.2, flush: [6, 9, 14], flock: [1, 3], beat: 11 },
  cardinal: { colour: [0.72, 0.07, 0.05], size: 1, flush: [7, 10, 15], flock: [1, 2], beat: 13 },
  crow: { colour: [0.035, 0.035, 0.04], size: 2.2, flush: [12, 16, 24], flock: [1, 3], beat: 4.5 },
  pigeon: { colour: [0.46, 0.48, 0.53], size: 1.6, flush: [3.5, 6, 10], flock: [5, 11], beat: 8 },
  bat: { colour: [0.07, 0.055, 0.05], size: 1.25, flush: [0, 0, 0], flock: [1, 1], beat: 13 },
};
const GRASS = new Set([SURFACE.ROUGH, SURFACE.FAIRWAY, SURFACE.FRINGE, SURFACE.TEE]);

const smooth = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);

/** Bird mesh: a body along -Z and two wings along X (aWing marks wing vertices); about 22 cm long. */
export function birdGeometry() {
  const p = [], wing = [], idx = [];
  const v = (x, y, z, w = 0) => { p.push(x, y, z); wing.push(w); return p.length / 3 - 1; };
  // Body: a slim double cone with a tail fan.
  const nose = v(0, 0.01, -0.12), tail = v(0, 0.015, 0.09);
  const top = v(0, 0.045, -0.02), bottom = v(0, -0.02, -0.02), left = v(-0.03, 0.012, -0.02), right = v(0.03, 0.012, -0.02);
  for (const [a, b] of [[top, right], [right, bottom], [bottom, left], [left, top]]) idx.push(nose, a, b, tail, b, a);
  const fanL = v(-0.035, 0.02, 0.14), fanR = v(0.035, 0.02, 0.14);
  idx.push(tail, fanL, fanR, tail, fanR, fanL);
  // Wings: root on the back, tip out to the side and swept back a little.
  for (const s of [-1, 1]) {
    const a = v(s * 0.02, 0.03, -0.045, 1), b = v(s * 0.02, 0.03, 0.03, 1), tip = v(s * 0.17, 0.03, 0.035, 1), mid = v(s * 0.1, 0.03, -0.035, 1);
    idx.push(a, mid, b, mid, tip, b, a, b, mid, mid, b, tip);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(p.length).fill(1), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Where on the ground birds may come down: lawn and park grass (and the sidewalks downtown, for pigeons). */
export function perch(world, x, z, pigeons = false) {
  const s = world?.surfaceAt?.(x, z);
  if (GRASS.has(s)) return true;
  return pigeons && (s === SURFACE.PATH) && !world?.waterAt?.(x, z);
}

/**
 * How many birds of which kind belong in the air for the weather: by day birds, at dusk and after dark
 * bats (summer only), none in heavy rain.
 */
export function birdHours(w) {
  const night = Number.isFinite(w?.night) ? w.night : 0, rain = Number.isFinite(w?.rain) ? w.rain : 0;
  const summer = 1 - smooth(w?.snow ?? 0, 0.02, 0.2);
  return {
    day: (1 - smooth(night, 0.35, 0.7)) * (1 - smooth(rain, 0.3, 0.7)),
    bats: summer * (1 - smooth(rain, 0.1, 0.35)) * (w?.morning ? 0 : smooth(night, 0.15, 0.45)),
  };
}

export class TownBirds {
  /**
   * @param {THREE.Scene} scene
   * @param {object} world surfaceAt, heightAt, waterAt
   * @param {{rng?: () => number, shadows?: object, weather?: object, limit?: number}} [options]
   */
  constructor(scene, world, { rng = Math.random, shadows = null, weather = null, limit = BIRD_LIMIT } = {}) {
    this.world = world;
    this.rng = rng;
    this.limit = limit;
    this.birds = Array.from({ length: limit }, (_, i) => ({ i, mode: 'off', flock: null, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heading: 0, pitch: 0, phase: rng() * TAU, timer: 0, hop: 0, beat: 12, size: 1 }));
    this.flocks = [];
    this.time = 0;
    this.skyWait = 12 + rng() * 20;
    this.spawnWait = 0;
    this.scare = 0;
    this.flushes = 0;
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = 'attribute float aWing;\nattribute float aFlap;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        if (aWing > 0.5) {
          float a = sign(position.x) * aFlap;
          transformed.xy = vec2(position.x * cos(a) - (position.y - 0.03) * sin(a), position.x * sin(a) + (position.y - 0.03) * cos(a) + 0.03);
        }`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        if (aWing > 0.5) { float a = sign(position.x) * aFlap; objectNormal.xy = vec2(objectNormal.x * cos(a) - objectNormal.y * sin(a), objectNormal.x * sin(a) + objectNormal.y * cos(a)); }`);
    };
    material.customProgramCacheKey = () => 'town-birds';
    shadeOutdoorInstances(material, shadows, weather);
    const geometry = birdGeometry();
    this.flap = new THREE.InstancedBufferAttribute(new Float32Array(limit), 1);
    this.flap.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aFlap', this.flap);
    this.mesh = new THREE.InstancedMesh(geometry, material, limit);
    this.mesh.name = 'town-birds';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(limit * 3).fill(1), 3);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    scene?.add(this.mesh);
    this._m = new THREE.Matrix4();
    this._live = [];
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
  }

  free(n) {
    const out = [];
    for (const b of this.birds) if (b.mode === 'off' && out.length < n) out.push(b);
    return out.length === n ? out : null;
  }

  #spawnGround(focus, kind, eye) {
    const { rng, world } = this, sp = SPECIES[kind];
    const n = sp.flock[0] + Math.floor(rng() * (sp.flock[1] - sp.flock[0] + 1));
    const crew = this.free(n);
    if (!crew) return false;
    for (let attempt = 0; attempt < 6; attempt++) {
      // Out of the camera's view or far enough that a 20 cm bird is a few pixels.
      const a = rng() * TAU, d = SPAWN_NEAR + (SPAWN_FAR - SPAWN_NEAR) * rng();
      const cx = focus.x + Math.sin(a) * d, cz = focus.z - Math.cos(a) * d;
      const ahead = eye ? Math.sin(a) * Math.sin(eye.yaw) - Math.cos(a) * Math.cos(eye.yaw) : -1;
      if (ahead > 0.6 && d < 55) continue;
      if (!perch(world, cx, cz, kind === 'pigeon')) continue;
      const flock = { kind, x: cx, z: cz, birds: crew, state: 'ground', heard: false };
      for (const b of crew) {
        let x = cx, z = cz;
        for (let k = 0; k < 4; k++) {
          const tx = cx + (rng() - 0.5) * 4, tz = cz + (rng() - 0.5) * 4;
          if (perch(world, tx, tz, kind === 'pigeon')) { x = tx; z = tz; break; }
        }
        Object.assign(b, { mode: 'ground', flock, kind, x, z, y: world.heightAt(x, z), gy: undefined, vx: 0, vy: 0, vz: 0, heading: rng() * TAU, pitch: 0,
          timer: rng() * 2, hop: 0, beat: sp.beat * (0.9 + rng() * 0.2), size: sp.size * (0.9 + rng() * 0.2), colour: sp.colour });
      }
      this.flocks.push(flock);
      return true;
    }
    for (const b of crew) b.mode = 'off';
    return false;
  }

  #spawnSky(focus, downtown) {
    const { rng } = this;
    const kind = downtown ? 'pigeon' : rng() < 0.6 ? 'grackle' : rng() < 0.5 ? 'sparrow' : 'crow';
    const n = kind === 'crow' ? 2 + Math.floor(rng() * 3) : 6 + Math.floor(rng() * 8);
    const crew = this.free(n);
    if (!crew) return false;
    const sp = SPECIES[kind];
    let flock;
    if (downtown) {
      // Pigeons wheeling round the courthouse.
      flock = { kind, state: 'circle', cx: COURTHOUSE[0], cz: COURTHOUSE[1], r: 28 + rng() * 18, angle: rng() * TAU, spin: (rng() < 0.5 ? -1 : 1) * (0.22 + rng() * 0.1),
        y: this.world.heightAt(COURTHOUSE[0], COURTHOUSE[1]) + 16 + rng() * 8, until: this.time + 40 + rng() * 40, birds: crew };
    } else {
      const a = rng() * TAU, side = (rng() - 0.5) * 120, speed = kind === 'crow' ? 9 : 12 + rng() * 4;
      const dx = Math.sin(a), dz = -Math.cos(a);
      flock = { kind, state: 'cross', x: focus.x - dx * 150 - dz * side, z: focus.z - dz * 150 + dx * side, vx: dx * speed, vz: dz * speed,
        y: this.world.heightAt(focus.x, focus.z) + 24 + rng() * 22, until: this.time + 300 / speed, birds: crew };
    }
    crew.forEach((b, k) => Object.assign(b, { mode: 'sky', flock, kind, ox: (rng() - 0.5) * 9, oy: (rng() - 0.5) * 3, oz: (k - n / 2) * 1.6 + (rng() - 0.5) * 2,
      beat: sp.beat * (0.9 + rng() * 0.2), size: sp.size * (0.9 + rng() * 0.2), colour: sp.colour, timer: rng() * 3, x: 0, y: 0, z: 0 }));
    this.flocks.push(flock);
    return true;
  }

  #spawnBats(focus, count) {
    const crew = this.free(count);
    if (!crew) return;
    for (const b of crew) {
      const a = this.rng() * TAU, d = 12 + this.rng() * 22;
      const x = focus.x + Math.sin(a) * d, z = focus.z - Math.cos(a) * d;
      Object.assign(b, { mode: 'bat', flock: null, kind: 'bat', x, z, y: this.world.heightAt(x, z) + 4 + this.rng() * 5, vx: 0, vy: 0, vz: 0,
        ax: x, az: z, timer: 0, beat: 12 + this.rng() * 3, size: SPECIES.bat.size, colour: SPECIES.bat.colour, heading: 0, pitch: 0 });
    }
  }

  /** Send a ground flock up and away from (fx, fz). */
  flush(flock, fx, fz, sound) {
    if (flock.state !== 'ground') return;
    flock.state = 'flushed';
    this.flushes++;
    const away = Math.atan2(flock.x - fx, -(flock.z - fz));
    for (const b of flock.birds) {
      const h = away + (this.rng() - 0.5) * 1.6, speed = 6 + this.rng() * 4;
      Object.assign(b, { mode: 'flee', vx: Math.sin(h) * speed, vz: -Math.cos(h) * speed, vy: 3 + this.rng() * 2.5, heading: h,
        timer: 2.5 + this.rng() * 2, ceiling: b.y + 7 + this.rng() * 8 });
    }
    sound?.('flutter', flock.x, flock.z, flock.birds.length > 3 ? 1 : 0.6);
  }

  /**
   * @param {number} dt seconds
   * @param {{focus: {x: number, z: number}, eye?: {x: number, z: number, yaw: number}, movers?: Array<{x: number, z: number, speed: number, vehicle?: boolean}>,
   *   weather?: object, alarm?: boolean, cue?: (name: string, x: number, z: number, gain: number) => void}} frame
   */
  update(dt, { focus, eye = null, movers = [], weather = null, alarm = false, cue = null }) {
    if (!focus || !(dt >= 0)) return;
    dt = Math.min(dt, 0.1);
    this.time += dt;
    const { rng, world } = this;
    const hours = birdHours(weather);
    const downtown = inDowntown(focus.x, focus.z);
    if (alarm) this.scare = 30;
    else this.scare = Math.max(0, this.scare - dt);

    // Flocks: flush, retire, keep a few round the player.
    for (let f = this.flocks.length - 1; f >= 0; f--) {
      const flock = this.flocks[f];
      const live = this._live;
      live.length = 0;
      for (const b of flock.birds) if (b.flock === flock && b.mode !== 'off') live.push(b);
      if (!live.length) { this.flocks.splice(f, 1); continue; }
      if (flock.state === 'ground') {
        if (hyp(flock.x - focus.x, flock.z - focus.z) > KEEP || hours.day < 0.05) {
          for (const b of live) b.mode = 'off';
          this.flocks.splice(f, 1);
          continue;
        }
        const reach = SPECIES[flock.kind].flush;
        let threat = alarm && hyp(flock.x - focus.x, flock.z - focus.z) < 120 ? focus : null;
        for (const m of movers) {
          if (threat) break;
          const r = m.vehicle ? (m.speed > 1 ? reach[2] : 0) : m.speed > 3.2 ? reach[1] : m.speed > 0.3 ? reach[0] : reach[0] * 0.5;
          if (r > 0 && Math.abs(m.x - flock.x) < r + 3 && Math.abs(m.z - flock.z) < r + 3) {
            for (const b of live) if (hyp(m.x - b.x, m.z - b.z) < r) { threat = m; break; }
          }
        }
        if (threat) this.flush(flock, threat.x, threat.z, cue);
      } else if ((flock.state === 'cross' || flock.state === 'circle') && this.time > flock.until) {
        for (const b of live) b.mode = 'off';
        this.flocks.splice(f, 1);
      }
    }
    this.spawnWait -= dt;
    if (this.spawnWait <= 0) {
      this.spawnWait = 1.5;
      const grounded = this.flocks.filter((f) => f.state === 'ground').length;
      if (hours.day > 0.4 && this.scare <= 0 && grounded < FLOCKS) {
        const r = rng();
        const kind = downtown ? (r < 0.6 ? 'pigeon' : 'sparrow') : r < 0.34 ? 'sparrow' : r < 0.6 ? 'grackle' : r < 0.82 ? 'robin' : r < 0.92 ? 'cardinal' : 'crow';
        this.#spawnGround(focus, kind, eye);
      }
      const bats = this.birds.filter((b) => b.mode === 'bat').length;
      const wantBats = Math.round(hours.bats * 5);
      if (bats < wantBats && !downtown) this.#spawnBats(focus, Math.min(2, wantBats - bats));
      else if (bats > wantBats) for (const b of this.birds) if (b.mode === 'bat' && hyp(b.x - focus.x, b.z - focus.z) > 25) { b.mode = 'off'; break; }
    }
    this.skyWait -= dt;
    if (this.skyWait <= 0) {
      this.skyWait = (downtown ? 45 : 25) + rng() * 40;
      if (hours.day > 0.5 && !this.flocks.some((f) => f.state === 'cross' || f.state === 'circle')) this.#spawnSky(focus, downtown && rng() < 0.7);
    }

    // Birds.
    for (const b of this.birds) {
      if (b.mode === 'off') continue;
      b.timer -= dt;
      if (b.mode === 'ground') {
        b.flapAmp = 0;
        // Peck, look round, hop a step.
        b.pitch += ((b.timer % 1.3 < 0.35 ? 0.65 : -0.05) - b.pitch) * Math.min(1, dt * 12);
        if (b.timer <= 0) {
          b.timer = 0.6 + rng() * 2.2;
          if (rng() < 0.45) {
            const h = b.heading + (rng() - 0.5) * 2.4, step = 0.15 + rng() * 0.3, tx = b.x + Math.sin(h) * step, tz = b.z - Math.cos(h) * step;
            if (perch(world, tx, tz, b.kind === 'pigeon')) { b.heading = h; b.x = tx; b.z = tz; b.hop = 0.18; b.gy = world.heightAt(tx, tz); }
          } else b.heading += (rng() - 0.5) * 1.5;
        }
        b.hop = Math.max(0, b.hop - dt);
        b.y = (b.gy ??= world.heightAt(b.x, b.z)) + (b.hop > 0 ? 0.07 * Math.sin(Math.PI * b.hop / 0.18) : 0);
      } else if (b.mode === 'flee') {
        b.flapAmp = 1;
        b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
        if (b.y > b.ceiling) b.vy *= 0.9; else b.vy = Math.min(b.vy + dt * 0.5, 5);
        b.pitch = -0.25;
        if (b.timer <= 0 && hyp(b.x - focus.x, b.z - focus.z) > KEEP - 10) b.mode = 'off';
        if (b.timer <= -12) b.mode = 'off';
      } else if (b.mode === 'sky') {
        const f = b.flock;
        if (f.state === 'circle') {
          f.angle += f.spin * dt / b.flock.birds.length;
          const a = f.angle + b.oz * 0.04;
          b.x = f.cx + Math.sin(a) * (f.r + b.ox);
          b.z = f.cz - Math.cos(a) * (f.r + b.ox);
          b.y = f.y + b.oy + 1.5 * Math.sin(this.time * 0.5 + b.oz);
          b.heading = a + Math.sign(f.spin) * Math.PI / 2;
        } else {
          if (b === f.birds[0]) { f.x += f.vx * dt; f.z += f.vz * dt; }
          const h = Math.atan2(f.vx, -f.vz), c = Math.cos(h), s = Math.sin(h);
          b.x = f.x + c * b.ox - s * b.oz + 0.6 * Math.sin(this.time * 0.9 + b.oz);
          b.z = f.z + s * b.ox + c * b.oz;
          b.y = f.y + b.oy + Math.sin(this.time * 0.7 + b.ox) * 0.8;
          b.heading = h;
        }
        b.pitch = 0;
        // Flap, then glide.
        b.flapAmp = (this.time * 0.4 + b.ox) % 2 < 1.3 ? 1 : 0.15;
      } else if (b.mode === 'bat') {
        b.flapAmp = 1;
        if (b.timer <= 0) {
          // Erratic hawking: a new heading every fraction of a second, pulled back toward the player's block.
          b.timer = 0.15 + rng() * 0.45;
          const home = Math.atan2(focus.x - b.x, -(focus.z - b.z)), far = hyp(focus.x - b.x, focus.z - b.z);
          const h = far > 30 ? home + (rng() - 0.5) : b.heading + (rng() - 0.5) * 2.6, speed = 5 + rng() * 3.5;
          b.vx = Math.sin(h) * speed; b.vz = -Math.cos(h) * speed; b.vy = (rng() - 0.5) * 2;
        }
        b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
        const ground = world.heightAt(b.x, b.z);
        if (b.y < ground + 3) b.vy = Math.abs(b.vy) + 0.5; else if (b.y > ground + 11) b.vy = -Math.abs(b.vy) - 0.5;
        b.heading += wrap(Math.atan2(b.vx, -b.vz) - b.heading) * Math.min(1, dt * 10);
        b.pitch = -0.1;
        if (hyp(b.x - focus.x, b.z - focus.z) > 60) b.mode = 'off';
      }
      if (b.mode === 'flee' || b.mode === 'sky') b.heading = b.mode === 'flee' ? Math.atan2(b.vx, -b.vz) : b.heading;
    }
    this.#draw(dt);
  }

  #draw(dt) {
    const { mesh, _m: m, _q: q, _e: e, _p: p, _s: s } = this;
    const flap = this.flap.array, colour = mesh.instanceColor.array;
    let n = 0;
    for (const b of this.birds) {
      if (b.mode === 'off') continue;
      b.phase += TAU * b.beat * (b.flapAmp > 0.5 ? 1 : 0.25) * dt;
      const amp = b.kind === 'bat' ? 0.85 : 0.75;
      flap[n] = b.flapAmp ? amp * b.flapAmp * Math.sin(b.phase) + 0.15 * b.flapAmp : -0.12;
      e.set(-b.pitch, -b.heading, 0);
      q.setFromEuler(e);
      p.set(b.x, b.y, b.z);
      const wide = b.kind === 'bat' ? 1.35 : 1;
      s.set(b.size * wide, b.size, b.size * (b.kind === 'bat' ? 0.65 : 1));
      m.compose(p, q, s);
      mesh.setMatrixAt(n, m);
      colour[n * 3] = b.colour[0]; colour[n * 3 + 1] = b.colour[1]; colour[n * 3 + 2] = b.colour[2];
      n++;
    }
    mesh.count = n;
    mesh.visible = n > 0;
    if (n) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      this.flap.needsUpdate = true;
    }
  }

  /** Counts for tests and the debug readout. */
  stats() {
    const out = { ground: 0, flee: 0, sky: 0, bat: 0, flocks: this.flocks.length, flushes: this.flushes };
    for (const b of this.birds) if (b.mode !== 'off') out[b.mode]++;
    return out;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
