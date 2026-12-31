// What the air traffic (airport-air-traffic.js) looks and sounds like: the fleet models (airshow-fleet.js), whose shapes
// every copy shares, with their gear, flaps and controls moving as they fly; cruise traffic drawn on a 3 km shell around the camera at the same angle and angular size
// (the camera's far plane is 7 km; an airliner at 10.5 km is scaled down about the camera, which is exact for the eye)
// with a contrail ribbon that spreads and fades, smoke and fire from damaged aircraft, parachutes, and up to three
// pooled engine voices whose level, muffling and pitch follow distance and the Doppler shift. No allocation per frame
// once a plane's model exists; planes too small to see are hidden.
import * as THREE from 'three';
import { FLEET, aircraft, disposeAircraft, prepare } from './airshow-fleet.js';
import { project, shadow } from './municipal-ramp.js';
import { FlightFx } from './airport-ground-flightfx.js';
import { KINDS } from './airport-air-traffic.js';

/** Fleet model and scale for each traffic kind (generic liveries; the small ones are scaled-down fleet types). */
export const LOOK = Object.freeze({
  airliner: ['twin', 0.92], heavy: ['jumbo', 1], bizjet: ['twin', 0.42], turboprop: ['cargo', 0.45], single: ['sky', 1],
  bomber: ['wing', 1], fighter: ['falcon', 1], debris: [null, 1],
});
export const SHELL = 3000; // m: cruise traffic beyond this is drawn on the shell
const TRAIL = 40; // contrail points
const TRAIL_EVERY = 2.5; // s between them (about 100 s and 23 km of trail)
const TRAIL_LIFE = (TRAIL - 1) * TRAIL_EVERY; // keep one sample to interpolate the fully faded end
const TRAIL_NARROW = 14, TRAIL_SPREAD = 1.15; // half-width in m, then m/s
const SPEC = Object.fromEntries(FLEET.map((s) => [s.id, s]));

const _v = new THREE.Vector3(), _c = new THREE.Vector3();

// Two fresh engine wakes merge, spread and break up. Distance along the path stays with the
// vapour left in the air. Use elevation for haze, since distance on the shell is artificial.
const TRAIL_VERT = /* glsl */ `
  attribute vec4 aLook; // side, half-width, metres along the path, fraction of lifetime
  varying vec4 vLook;
  varying float vAir;
  varying float vDepthRestore;
  void main() {
    // Interpolate metres across the widening strip to avoid a crease along each diagonal.
    vLook = vec4(aLook.x * aLook.y, aLook.yzw);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec3 ray = world.xyz - cameraPosition;
    float up = abs(ray.y) / max(0.001, length(ray));
    vAir = exp(-0.22 * exp(-max(0.0, cameraPosition.y - 200.0) / 2500.0) / max(0.02, up));
    gl_Position = projectionMatrix * viewMatrix * world;
    // Keep the whole wake rasterizable at the exact far boundary. Preserve XY and W,
    // and carry the removed depth through triangles that cross the boundary.
    vDepthRestore = 0.0;
    if (projectionMatrix[2][3] < 0.0 && gl_Position.w > 0.0) {
      bool reversed = projectionMatrix[3][2] > 0.0;
      float z = gl_Position.z;
      gl_Position.z = reversed ? max(z, 0.0) : min(z, gl_Position.w);
      // WebGL maps [-1,1] to [0,1]. Three's reversed depth already uses [0,1].
      vDepthRestore = (z - gl_Position.z) * (reversed ? 1.0 : 0.5);
    }
  }`;
const TRAIL_FRAG = /* glsl */ `
  uniform vec3 uLight;
  varying vec4 vLook;
  varying float vAir;
  varying float vDepthRestore;
  float trailHash(vec2 p) {
    p = fract(p * vec2(0.1031, 0.1030));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x);
  }
  float trailNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(trailHash(i), trailHash(i + vec2(1.0, 0.0)), f.x),
               mix(trailHash(i + vec2(0.0, 1.0)), trailHash(i + vec2(1.0)), f.x), f.y);
  }
  void main() {
    // Reciprocal W cancels the varying's interpolation denominator, giving a screen-linear
    // depth correction. Only the fragments beyond far should tie the clear depth.
    gl_FragDepth = clamp(gl_FragCoord.z + vDepthRestore * gl_FragCoord.w, 0.0, 1.0);
    float across = vLook.x, wide = vLook.y;
    float age = max(0.0, (wide - ${TRAIL_NARROW.toFixed(1)}) / ${TRAIL_SPREAD.toFixed(2)});
    float tuft = trailNoise(vec2(vLook.z / 210.0, across / 95.0 + 7.0)) * 0.62
               + trailNoise(vec2(vLook.z / 74.0, across / 48.0)) * 0.38;
    float old = smoothstep(5.0, 45.0, age), core = 2.4 + age * 0.72;
    across *= 1.0 + (tuft - 0.5) * 0.9 * old;
    vec2 d = (vec2(across) + vec2(-7.0, 7.0)) / core;
    vec2 wakes = exp(-d * d);
    float a = min(1.0, wakes.x + wakes.y) * pow(min(1.0, 9.0 / core), 0.42);
    a *= 1.0 - smoothstep(0.6, 1.0, abs(vLook.x) / wide);
    a *= mix(1.0, 0.45 + 1.1 * tuft, old) * smoothstep(vLook.w * 1.15 - 0.42, vLook.w * 1.15 + 0.06, tuft);
    a *= smoothstep(0.0, 120.0, vLook.z); // soften the first sample until it ages out
    a *= smoothstep(0.0, 0.5, age) * (1.0 - smoothstep(0.88, 1.0, vLook.w));
    gl_FragColor = vec4(uLight, clamp(a * 0.9 * vAir, 0.0, 1.0));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Trail {
  constructor() {
    this.pts = new Float32Array(TRAIL * 3); // position of the wake in the world, newest first
    this.age = new Float32Array(TRAIL);
    this.way = new Float32Array(TRAIL);
    this.n = 0;
    this.clock = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array((TRAIL + 1) * 2 * 3);
    this.look = new Float32Array((TRAIL + 1) * 2 * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aLook', new THREE.BufferAttribute(this.look, 4).setUsage(THREE.DynamicDrawUsage));
    const index = [];
    for (let i = 0; i < TRAIL; i++) { const a = i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    g.setIndex(index);
    // latePrograms takes this mesh before any updates. Offer a real quad with zero opacity
    // so even a warmup that skips empty draws sees the live layout. The first update replaces it.
    this.pair(0, 0, -0.5, -1, 1, 0, 0, 0, 0, TRAIL_LIFE);
    this.pair(1, 0, 0.5, -1, 1, 0, 0, 0, 0, TRAIL_LIFE);
    g.setDrawRange(0, 6);
    this.mesh = new THREE.Mesh(g, Trail.material ??= new THREE.ShaderMaterial({
      name: 'contrail', vertexShader: TRAIL_VERT, fragmentShader: TRAIL_FRAG,
      uniforms: { uLight: { value: new THREE.Vector3(1, 1, 1) } },
      transparent: true, depthTest: true, depthFunc: THREE.LessEqualDepth, depthWrite: false,
      fog: false, side: THREE.DoubleSide, forceSinglePass: true,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.name = 'contrail';
  }
  pair(i, x, y, z, nx, ny, nz, along, age, life) {
    const { pos, look } = this, w = TRAIL_NARROW + age * TRAIL_SPREAD, o = i * 6, l = i * 8;
    pos[o] = x + nx * w; pos[o + 1] = y + ny * w; pos[o + 2] = z + nz * w;
    pos[o + 3] = x - nx * w; pos[o + 4] = y - ny * w; pos[o + 5] = z - nz * w;
    look[l] = 1; look[l + 4] = -1;
    look[l + 1] = look[l + 5] = w;
    look[l + 2] = look[l + 6] = along;
    look[l + 3] = look[l + 7] = age / life;
  }
  /** Rebuild about p in world metres, then apply the plane's camera-centred shell transform. */
  update(dt, p, at, k, cam) {
    const { mesh, pts, age, way } = this, g = mesh.geometry;
    mesh.position.copy(at);
    mesh.scale.setScalar(k);
    const life = Math.min(p.persist ?? TRAIL_LIFE, TRAIL_LIFE);
    if (!(life > 0)) { this.n = 0; g.setDrawRange(0, 0); return; }
    if (this.n && age[0] + dt >= life) this.n = 0; // never bridge a gap to an expired sample

    // Sample the same point as the live head. Sampling the plane itself folds the
    // first segment forwards for the first 60 m after each sample.
    const hx = -60 * Math.sin(p.heading), hz = 60 * Math.cos(p.heading);
    const headX = p.x + hx, headY = p.y - 2, headZ = p.z + hz;
    const along = this.n ? way[0] + Math.hypot(headX - pts[0], headY - pts[1], headZ - pts[2]) : 0;
    let lx = hx, ly = -2, lz = hz, lastAge = 0, lastWay = along;
    let px = 0, py = 0, pz = 0, segments = 0;
    for (let i = 0; i < this.n; i++) {
      const t = age[i] + dt;
      age[i] = t;
      const tx = pts[3 * i] - p.x - lx, ty = pts[3 * i + 1] - p.y - ly, tz = pts[3 * i + 2] - p.z - lz;
      const length2 = tx * tx + ty * ty + tz * tz;
      if (length2 > 0.0001) { // skip coincident samples, including float rounding on a paused frame
        // Perpendicular to the path (including climbs) and the ray through this segment.
        const vx = p.x + lx - cam.x, vy = p.y + ly - cam.y, vz = p.z + lz - cam.z;
        let nx = ty * vz - tz * vy, ny = tz * vx - tx * vz, nz = tx * vy - ty * vx;
        let n2 = nx * nx + ny * ny + nz * nz;
        if (n2 < 1e-6 * length2) { // looking exactly along the trail
          if (Math.abs(ty) > Math.abs(tx)) { nx = 0; ny = tz; nz = -ty; }
          else { nx = -tz; ny = 0; nz = tx; }
          n2 = nx * nx + ny * ny + nz * nz;
        }
        const inv = (nx * px + ny * py + nz * pz < 0 ? -1 : 1) / Math.sqrt(n2);
        px = nx * inv; py = ny * inv; pz = nz * inv;
        if (!segments) this.pair(0, lx, ly, lz, px, py, pz, along, 0, life);
        // Clip the last segment where opacity reaches zero, even between sample times.
        const f = t > life ? (life - lastAge) / (t - lastAge) : 1;
        lx += tx * f; ly += ty * f; lz += tz * f;
        lastWay += (way[i] - lastWay) * f;
        lastAge = Math.min(t, life);
        this.pair(++segments, lx, ly, lz, px, py, pz, lastWay, lastAge, life);
      }
      if (t >= life) { this.n = i + 1; break; }
    }
    g.setDrawRange(0, segments * 6);
    if (segments) {
      g.attributes.position.needsUpdate = true;
      g.attributes.aLook.needsUpdate = true;
    }

    this.clock -= dt;
    if (!this.n || this.clock <= 0) {
      this.clock = TRAIL_EVERY;
      const keep = Math.min(TRAIL - 1, this.n);
      pts.copyWithin(3, 0, keep * 3);
      age.copyWithin(1, 0, keep);
      way.copyWithin(1, 0, keep);
      pts[0] = headX; pts[1] = headY; pts[2] = headZ;
      age[0] = 0;
      way[0] = along;
      this.n = keep + 1;
    }
  }
}

/** Engine sound: three pooled voices given to the loudest aircraft each frame. */
class Voices {
  constructor(sound) {
    this.sound = sound?.ctx && sound.master ? sound : null;
    this.voices = [];
    this.pick = [null, null, null];
    this.score = [0, 0, 0];
  }
  make() {
    const c = this.sound.ctx;
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), data = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); data[i] = b * 4; } // brown-ish rumble
    for (let k = 0; k < 3; k++) {
      const src = c.createBufferSource(), cut = c.createBiquadFilter(), gain = c.createGain(), osc = c.createOscillator(), og = c.createGain();
      src.buffer = buf; src.loop = true;
      cut.type = 'lowpass'; cut.frequency.value = 600; cut.Q.value = 0.5;
      gain.gain.value = 0; og.gain.value = 0;
      osc.type = 'sawtooth'; osc.frequency.value = 90;
      src.connect(cut); osc.connect(og); og.connect(cut); cut.connect(gain); gain.connect(this.sound.world ?? this.sound.master);
      src.start(0, Math.random() * 1.5); osc.start();
      this.voices.push({ src, cut, gain, osc, og, id: null });
    }
  }
  update(planes, cam, camVel) {
    if (!this.sound) return;
    if (!this.sound.enabled || globalThis.document?.hidden) { for (const v of this.voices) v.gain.gain.setTargetAtTime(0, this.sound.ctx.currentTime, 0.2); return; }
    if (!this.voices.length) this.make();
    const now = this.sound.ctx.currentTime;
    this.pick[0] = this.pick[1] = this.pick[2] = null;
    this.score[0] = this.score[1] = this.score[2] = 0;
    for (const p of planes) {
      if (p.power <= 0.02 && !p.stricken) continue;
      const d = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z);
      const s = KINDS[p.kind].loud / Math.max(60, d);
      for (let k = 0; k < 3; k++) if (s > this.score[k]) { for (let j = 2; j > k; j--) { this.score[j] = this.score[j - 1]; this.pick[j] = this.pick[j - 1]; } this.score[k] = s; this.pick[k] = p; break; }
    }
    for (let k = 0; k < 3; k++) {
      const v = this.voices[k], p = this.pick[k];
      if (!p) { v.gain.gain.setTargetAtTime(0, now, 0.45); continue; }
      const kind = KINDS[p.kind];
      const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z, d = Math.max(1, Math.hypot(dx, dy, dz));
      const vx = Math.sin(p.heading) * p.speed - camVel.x, vz = -Math.cos(p.heading) * p.speed - camVel.z, vy = (p.vy ?? 0) - camVel.y;
      const closing = -(dx * vx + dy * vy + dz * vz) / d; // + approaching
      const doppler = Math.min(1.8, Math.max(0.55, 343 / (343 - Math.min(300, closing))));
      const reach = kind.cruiseLevel ? 2600 : 260;
      const level = (p.stricken ? 0.7 : 0.25 + 0.75 * Math.min(1, p.power ?? 0.7)) * kind.loud * 0.3 * Math.min(1, (reach / d) ** 1.5);
      const base = kind.prop ? 72 : 150;
      v.src.playbackRate.setTargetAtTime(doppler * (kind.prop ? 0.8 : 1), now, 0.12);
      v.osc.frequency.setTargetAtTime(base * doppler * (0.7 + 0.5 * (p.power ?? 0.7)), now, 0.12);
      v.og.gain.setTargetAtTime(kind.prop ? 0.05 : 0.018, now, 0.2);
      v.cut.frequency.setTargetAtTime(180 + 5200 / (1 + d / 350), now, 0.15);
      v.gain.gain.setTargetAtTime(Math.min(0.5, level), now, v.id === p.id ? 0.12 : 0.3);
      v.id = p.id;
    }
  }
  dispose() {
    if (!this.sound) return;
    const now = this.sound.ctx.currentTime;
    for (const v of this.voices) {
      v.gain.gain.setTargetAtTime(0, now, 0.05);
      v.src.stop(now + 0.3); v.osc.stop(now + 0.3);
      v.src.onended = () => v.gain.disconnect();
    }
    this.voices = [];
  }
}

export class AirTrafficView {
  constructor(scene, sound = null, town = null) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'Air traffic';
    scene.add(this.group);
    this.slots = new Map();
    this.town = town;
    this.smoke = new FlightFx(scene, null, town);
    this.voices = new Voices(sound);
    this.chuteGeo = new THREE.SphereGeometry(3.2, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    this.chuteMat = new THREE.MeshLambertMaterial({ color: 0xd9692e, side: THREE.DoubleSide });
    this.bodyGeo = new THREE.CapsuleGeometry(0.24, 1.1, 3, 6);
    this.bodyMat = new THREE.MeshLambertMaterial({ color: 0x4a5a3a });
    this.chutes = [];
    this.camPrev = new THREE.Vector3();
    this.camVel = new THREE.Vector3();
    this.time = 0;
  }
  /** The drawn side of one plane, or null while its shape is still being made. */
  slot(p) {
    let s = this.slots.get(p.id);
    if (s) return s;
    const id = LOOK[p.kind]?.[0] ?? p.model, spec = SPEC[id] ?? SPEC.sky, shell = !!KINDS[p.kind].cruiseLevel;
    if (!prepare(spec.id)) return null;
    const model = aircraft(spec, false), down = p.gear || p.onGround ? 1 : 0;
    model.root.name = `traffic ${p.kind} ${p.callsign}`;
    model.rig.gear = model.rig.want.gear = down;
    model.rig.dirty = true;
    if (shell) { // drawn on the shell, so the haze over 3 km would be wrong for it, and it is far above any shadow
      model.state.uAir.value.y = 0;
      model.caster.visible = false;
    }
    s = { model, root: model.root, shell, trail: null, smokeT: 0, fire: null, bank: p.bank ?? 0, shade: null };
    this.group.add(s.root);
    if (shell && p.contrail) { s.trail = new Trail(); this.group.add(s.trail.mesh); }
    this.slots.set(p.id, s);
    return s;
  }
  /** Draw the traffic as the camera sees it. env: {night, viewport, groundAt(x, z)}. */
  update(dt, traffic, camera, env = {}) {
    this.time += dt;
    const cam = camera.position;
    if (dt > 0) this.camVel.copy(cam).sub(this.camPrev).divideScalar(Math.max(dt, 1e-3));
    if (this.camVel.lengthSq() > 9e4) this.camVel.set(0, 0, 0); // a teleport, not a velocity
    this.camPrev.copy(cam);
    let trailLight;
    const live = traffic.planes;
    const frame = (this.frame = (this.frame ?? 0) + 1);
    for (const p of live) {
      const kind = KINDS[p.kind];
      const s = this.slot(p);
      if (!s) continue;
      s.seen = frame;
      const scale = LOOK[p.kind]?.[1] ?? 1;
      _v.set(p.x, p.y, p.z);
      const d = _v.distanceTo(cam);
      let k = 1;
      if (kind.cruiseLevel && d > SHELL) { k = SHELL / d; _c.copy(_v).sub(cam).multiplyScalar(k).add(cam); }
      else _c.copy(_v);
      // hidden when it would be under a couple of pixels, or beyond the far plane
      const visible = kind.cruiseLevel ? d < 60000 : d < 6800 && (p.span * scale) / d > 0.0012;
      s.root.visible = visible;
      if (s.trail) {
        s.trail.update(dt, p, _c, k, cam);
        s.trail.mesh.visible = d < 80000 && s.trail.mesh.geometry.drawRange.count > 0;
        trailLight = s.trail.mesh.material.uniforms.uLight.value;
      }
      if (!visible) continue;
      s.root.position.copy(_c);
      s.root.scale.setScalar(k * scale);
      s.root.rotation.set(p.pitch, -p.heading, -p.bank, 'YXZ');
      // gear, flaps and ailerons as the plane flies; props blur when running, the lamps flash
      const { rig } = s.model, run = (p.power ?? 0) > 0.05 && !p.engineOut, down = p.gear || p.onGround ? 1 : 0;
      if (d < 1500 * scale && dt > 0) {
        rig.want.gear = down;
        rig.want.flap = down && !p.onGround ? 1 : p.onGround && p.speed > 20 ? 0.5 : 0;
        rig.want.roll = Math.max(-1, Math.min(1, ((p.bank - s.bank) / dt) * 3));
        rig.want.pitch = Math.max(-0.6, Math.min(0.6, p.pitch * 2.5));
        rig.step(dt);
        if (p.onGround) rig.advance((p.speed * dt) / scale);
      } else if (rig.gear !== down) { rig.gear = rig.want.gear = down; rig.dirty = true; }
      s.bank = p.bank;
      s.model.state.uAir.value.w = p.onGround ? 1 : 0.2;
      s.model.update(this.time * (run ? 60 : 2) + p.id, run ? Math.max(0.36, p.power) : p.speed > 20 ? 0.05 : 0, env.night ?? 0, false, this.time + p.id * 0.37);
      this.ground(s, p, d, env);
      // smoke and fire from a damaged airframe
      if (p.smoke > 0 && k === 1 && d < 4500) {
        s.smokeT -= dt;
        while (s.smokeT <= 0) {
          s.smokeT += p.fire ? 0.06 : 0.14;
          const sx = Math.sin(p.heading), sz = -Math.cos(p.heading);
          const back = p.span * 0.2 * scale;
          this.smoke.spawn(p.x - sx * back + (Math.random() - 0.5) * 2, p.y + 1 + Math.random(), p.z - sz * back + (Math.random() - 0.5) * 2,
            -sx * 4 + (Math.random() - 0.5) * 2, 1.2, -sz * 4 + (Math.random() - 0.5) * 2, p.fire ? 7 : 5, 2 + scale * 2, (p.fire ? 16 : 10) * scale + 4, 0.55 * p.smoke + 0.15, 0, p.fire ? 1 : 0.6);
        }
      }
      if (p.fire && k === 1 && d < 2500) for (s.lick = Math.min(3, (s.lick ?? 0) + dt * 30); s.lick >= 1; s.lick -= 1) {
        const sx = Math.sin(p.heading), sz = -Math.cos(p.heading), back = p.span * (0.05 + 0.2 * Math.random()) * scale, size = p.span / 12 * scale;
        this.smoke.flame(p.x - sx * back, p.y + 1.2 * scale, p.z - sz * back, sx * p.speed * 0.8, (p.vy ?? 0) * 0.8 + 0.6, sz * p.speed * 0.8, size);
      }
    }
    // All wakes share one material, including a trail created on this very frame.
    if (trailLight) {
      const sun = this.town?.combatFx?.outdoors?.uniforms?.uSunLight?.value;
      const top = sun ? Math.max(sun.x, sun.y, sun.z) : 0;
      trailLight.set(1, 1, 1);
      if (top > 0.05) trailLight.lerp(_v.copy(sun).divideScalar(top), 0.7);
      trailLight.multiplyScalar(1 - 0.93 * (env.night ?? 0));
    }
    for (const [id, s] of this.slots) if (s.seen !== frame) this.drop(id, s);
    this.drawChutes(traffic.chutes);
    this.voices.update(live, cam, this.camVel);
  }
  /** A soft shadow under traffic near the ground, close enough to see. */
  ground(s, p, d, env) {
    const level = env.groundAt?.(p.x, p.z), show = !s.shell && Number.isFinite(level) && d < 700 && p.y - level < 40;
    if (show && !s.shade) this.group.add((s.shade = shadow(s.model)));
    if (s.shade) s.shade.visible = show;
    if (show) project(s.shade, s.model, level + 0.03);
  }
  drawChutes(list) {
    while (this.chutes.length < list.length) {
      const g = new THREE.Group();
      const canopy = new THREE.Mesh(this.chuteGeo, this.chuteMat);
      canopy.position.y = 6;
      const body = new THREE.Mesh(this.bodyGeo, this.bodyMat);
      body.position.y = 0.8;
      g.add(canopy, body);
      g.name = 'parachute';
      this.group.add(g);
      this.chutes.push(g);
    }
    for (let i = 0; i < this.chutes.length; i++) {
      const g = this.chutes[i], c = list[i];
      g.visible = !!c;
      if (!c) continue;
      g.position.set(c.x, c.y, c.z);
      const canopy = g.children[0];
      const open = c.landed ? Math.max(0.05, 1 - c.landed * 0.8) : c.open;
      canopy.scale.set(open, open * (c.landed ? 0.3 : 1), open);
      canopy.position.set(c.landed ? 4 : 0, c.landed ? 0.2 : 6, 0);
      g.children[1].rotation.z = c.landed ? 0 : Math.sin(this.time * 1.3 + i) * 0.15;
    }
  }
  drop(id, s) {
    this.group.remove(s.root);
    disposeAircraft(s.root);
    if (s.shade) { this.group.remove(s.shade); s.shade.material.dispose(); }
    if (s.trail) { this.group.remove(s.trail.mesh); s.trail.mesh.geometry.dispose(); }
    this.slots.delete(id);
  }
  dispose() {
    for (const [id, s] of this.slots) this.drop(id, s);
    this.voices.dispose();
    this.smoke.dispose();
    this.town = null;
    this.scene.remove(this.group);
  }
}
