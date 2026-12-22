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
const SPEC = Object.fromEntries(FLEET.map((s) => [s.id, s]));

const _v = new THREE.Vector3(), _c = new THREE.Vector3();

export class Trail {
  constructor() {
    this.pts = new Float32Array(TRAIL * 3); // world, newest first
    this.age = new Float32Array(TRAIL);
    this.n = 0;
    this.clock = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array((TRAIL + 1) * 2 * 3);
    this.col = new Float32Array((TRAIL + 1) * 2 * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    const index = [];
    for (let i = 0; i < TRAIL; i++) { const a = i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, Trail.material ??= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.name = 'contrail';
  }
  /** Advance and rebuild the ribbon around the plane at P (world) drawn at `at` with scale k. */
  update(dt, p, at, k, light) {
    this.clock -= dt;
    for (let i = 0; i < this.n; i++) this.age[i] += dt;
    if (this.clock <= 0) {
      this.clock = TRAIL_EVERY;
      this.pts.copyWithin(3, 0, (TRAIL - 1) * 3);
      this.age.copyWithin(1, 0, TRAIL - 1);
      this.pts[0] = p.x; this.pts[1] = p.y; this.pts[2] = p.z;
      this.age[0] = 0;
      this.n = Math.min(TRAIL, this.n + 1);
    }
    const { pos, col } = this;
    const sx = Math.sin(p.heading), sz = -Math.cos(p.heading);
    // vertex pair 0 is just behind the engines; then the sampled points, oldest last
    let lx = 0, lz = 0;
    for (let i = 0; i <= TRAIL; i++) {
      let x, y, z, age;
      if (i === 0) { x = -sx * 60; y = -2; z = -sz * 60; age = 0; }
      else if (i <= this.n) { x = this.pts[(i - 1) * 3] - p.x; y = this.pts[(i - 1) * 3 + 1] - p.y; z = this.pts[(i - 1) * 3 + 2] - p.z; age = this.age[i - 1]; }
      else { x = lx; y = -2; z = lz; age = 1e3; }
      let tx = x - lx, tz = z - lz;
      if (i === 0) { tx = -sx; tz = -sz; }
      const tl = Math.hypot(tx, tz) || 1;
      const w = Math.min(260, 9 + age * 2.6);
      const nx = (-tz / tl) * w * 0.5, nz = (tx / tl) * w * 0.5;
      const o = i * 6;
      pos[o] = x + nx; pos[o + 1] = y; pos[o + 2] = z + nz;
      pos[o + 3] = x - nx; pos[o + 4] = y; pos[o + 5] = z - nz;
      const a = i === 0 ? 0 : Math.max(0, 0.62 * (1 - age / (TRAIL * TRAIL_EVERY))) * Math.min(1, age * 2 + 0.25);
      for (let s = 0; s < 2; s++) {
        const c = i * 8 + s * 4;
        col[c] = col[c + 1] = light; col[c + 2] = Math.min(1, light * 1.03); col[c + 3] = a;
      }
      lx = x; lz = z;
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
    this.mesh.position.copy(at);
    this.mesh.scale.setScalar(k);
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
  constructor(scene, sound = null) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'Air traffic';
    scene.add(this.group);
    this.slots = new Map();
    this.smoke = new FlightFx(scene, null);
    this.smoke.points.name = 'air traffic smoke';
    this.voices = new Voices(sound);
    this.flame = new THREE.ConeGeometry(0.5, 2.6, 7).rotateX(Math.PI / 2).translate(0, 0, 1.3);
    this.flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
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
    const light = 1 - 0.75 * (env.night ?? 0);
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
        s.trail.mesh.visible = d < 80000;
        s.trail.update(dt, p, _c, k, light);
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
      if (p.fire && !s.fire) {
        s.fire = new THREE.Mesh(this.flame, this.flameMat);
        s.fire.position.set(0, 1.2, p.span * 0.12);
        s.root.add(s.fire);
      }
      if (s.fire) s.fire.scale.setScalar((p.span / 12) * (0.8 + 0.4 * Math.sin(this.time * 31 + p.id)));
    }
    for (const [id, s] of this.slots) if (s.seen !== frame) this.drop(id, s);
    this.drawChutes(traffic.chutes);
    this.smoke.uniforms.uLight.value = light;
    this.smoke.uniforms.uViewport.value = env.viewport ?? 800;
    this.smoke.step(Math.min(dt, 0.1));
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
    if (s.fire) s.root.remove(s.fire); // its flame belongs to all of them
    disposeAircraft(s.root);
    if (s.shade) { this.group.remove(s.shade); s.shade.material.dispose(); }
    if (s.trail) { this.group.remove(s.trail.mesh); s.trail.mesh.geometry.dispose(); }
    this.slots.delete(id);
  }
  dispose() {
    for (const [id, s] of this.slots) this.drop(id, s);
    this.voices.dispose();
    this.smoke.dispose();
    this.scene.remove(this.group);
  }
}
