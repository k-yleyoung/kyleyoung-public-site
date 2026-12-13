// Train sounds: a five-chime air horn with Doppler, diesel rumble that follows the throttle, wheel clack over rail
// joints (39 ft rails), flange squeal in curves, and the crossing bells. One small Web Audio graph per train,
// one-shot clacks and bell strokes; everything is placed by distance and side from the listener.
const SPEED_OF_SOUND = 343;
const JOINT = 11.89; // 39 ft rail lengths
// A generic five-chime horn chord (D#, F#, G#, B, D#).
const CHORD = [311.1, 370.0, 415.3, 493.9, 622.3];
const TRAINS = 2;

function noiseBuffer(ctx, seconds = 2) {
  const n = Math.floor(ctx.sampleRate * seconds), buffer = ctx.createBuffer(1, n, ctx.sampleRate), d = buffer.getChannelData(0);
  let seed = 0x2545f491;
  for (let i = 0; i < n; i++) {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    d[i] = ((seed >>> 0) / 4294967296) * 2 - 1;
  }
  return buffer;
}

const level = (d, ref) => ref / Math.max(ref, d);

class Voice {
  constructor(ctx, out, noise) {
    this.ctx = ctx;
    const pan = this.pan = ctx.createStereoPanner();
    pan.connect(out);
    // Rumble: low noise and the engine's firing note.
    const rumble = this.rumble = ctx.createGain();
    rumble.gain.value = 0;
    rumble.connect(pan);
    const src = ctx.createBufferSource();
    src.buffer = noise; src.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass'; low.frequency.value = 170; low.Q.value = 0.7;
    src.connect(low).connect(rumble);
    this.engine = [];
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass'; engineFilter.frequency.value = 240;
    engineFilter.connect(rumble);
    for (const [f, type, g] of [[30, 'sawtooth', 0.32], [60, 'square', 0.12], [90.5, 'sawtooth', 0.08]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type; o.frequency.value = f; og.gain.value = g;
      o.connect(og).connect(engineFilter);
      o.start();
      this.engine.push(o);
    }
    // Rolling roar of the train going by.
    const roll = this.roll = ctx.createGain();
    roll.gain.value = 0;
    const rollSrc = ctx.createBufferSource();
    rollSrc.buffer = noise; rollSrc.loop = true; rollSrc.playbackRate.value = 0.83;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 420; band.Q.value = 0.6;
    rollSrc.connect(band).connect(roll).connect(pan);
    // Horn: five reeds through a horn-bell filter.
    const horn = this.horn = ctx.createGain();
    horn.gain.value = 0;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass'; tone.frequency.value = 2400; tone.Q.value = 1.2;
    tone.connect(horn).connect(pan);
    this.reeds = CHORD.map((f, i) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = (i - 2) * 3;
      og.gain.value = 0.12;
      o.connect(og).connect(tone);
      o.start();
      return o;
    });
    // Flange squeal: a narrow screech.
    const squeal = this.squeal = ctx.createGain();
    squeal.gain.value = 0;
    const sqSrc = ctx.createBufferSource();
    sqSrc.buffer = noise; sqSrc.loop = true; sqSrc.playbackRate.value = 1.13;
    const sq = ctx.createBiquadFilter();
    sq.type = 'bandpass'; sq.frequency.value = 3150; sq.Q.value = 24;
    sqSrc.connect(sq).connect(squeal).connect(pan);
    const ring = ctx.createOscillator(), ringGain = ctx.createGain();
    ring.frequency.value = 3150; ringGain.gain.value = 0.05;
    ring.connect(ringGain).connect(squeal);
    ring.start();
    this.ring = ring;
    for (const s of [src, rollSrc, sqSrc]) s.start(ctx.currentTime + Math.random() * 0.5);
    this.sources = [src, rollSrc, sqSrc, ring, ...this.engine, ...this.reeds];
    this.hornOn = false;
  }

  silence(now) {
    for (const g of [this.rumble, this.roll, this.horn, this.squeal]) g.gain.setTargetAtTime(0, now, 0.15);
    this.hornOn = false;
  }

  dispose() {
    for (const s of this.sources) { try { s.stop(); } catch { /* already stopped */ } }
    this.pan.disconnect();
  }
}

export class TrainAudio {
  constructor(sound) {
    this.sound = sound;
    this.voices = null;
    this.bellAt = new Map();
    this.clackBudget = 0;
    this.last = new Map(); // truck route s last frame, for joint crossings
  }

  _init() {
    const ctx = this.sound?.ctx;
    if (!ctx || !this.sound.master) return false;
    if (this.voices) return true;
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0.9;
    this.out.connect(this.sound.master);
    this.noise = noiseBuffer(ctx);
    this.click = noiseBuffer(ctx, 0.08);
    this.voices = Array.from({ length: TRAINS }, () => new Voice(ctx, this.out, this.noise));
    return true;
  }

  /**
   * @param {{x:number, y:number, z:number, yaw:number, inCab?:object|null}} ear listener position and facing
   * @param {Array<{key:string, body:object, horn:boolean, bell:boolean, throttle:number}>} trains
   * @param {Array<{x:number, y:number, z:number}>} bells crossing bells ringing now
   */
  update(dt, ear, trains, bells) {
    if (!this._init()) return;
    const ctx = this.ctx, now = ctx.currentTime;
    if (!this.sound.enabled) { for (const v of this.voices) v.silence(now); return; }
    const sx = Math.sin(ear.yaw), sz = -Math.cos(ear.yaw); // facing
    const rx = Math.cos(ear.yaw), rz = Math.sin(ear.yaw);
    const panAt = (x, z) => {
      const dx = x - ear.x, dz = z - ear.z, l = Math.hypot(dx, dz) || 1;
      return Math.max(-0.85, Math.min(0.85, (dx * rx + dz * rz) / l * 0.85));
    };
    this.clackBudget = Math.min(8, this.clackBudget + dt * 40);
    for (let k = 0; k < TRAINS; k++) {
      const v = this.voices[k], t = trains[k];
      if (!t) { v.silence(now); continue; }
      const b = t.body, speed = Math.abs(b.speed), cab = ear.inCab === b;
      // Engines: the lead and any other within earshot; the nearest decides.
      let best = Infinity, bx = b.x[0], bz = b.z[0];
      for (let i = 0; i < b.count; i++) {
        if (b.consist.cars[i].type !== 'loco') continue;
        const d = Math.hypot(b.x[i] - ear.x, b.y[i] + 3 - ear.y, b.z[i] - ear.z);
        if (d < best) { best = d; bx = b.x[i]; bz = b.z[i]; }
      }
      // The nearest car, for the roar and the squeal.
      let near = Infinity, nx = bx, nz = bz, curve = 0;
      for (let i = 0; i < b.count; i++) {
        const d = Math.hypot(b.x[i] - ear.x, b.z[i] - ear.z) - b.consist.cars[i].length / 2;
        if (d < near) { near = Math.max(0, d); nx = b.x[i]; nz = b.z[i]; }
        if (d < 120) curve = Math.max(curve, Math.abs(b.curv[i]));
      }
      const notch = Math.max(0, Math.min(1, t.throttle ?? 0.5));
      const engineGain = cab ? 0.32 + 0.25 * notch : level(best, 14) * (0.55 + 0.6 * notch);
      v.rumble.gain.setTargetAtTime(Math.min(0.9, engineGain), now, 0.25);
      const rpm = 0.75 + 0.6 * notch;
      v.engine[0].frequency.setTargetAtTime(30 * rpm, now, 0.6);
      v.engine[1].frequency.setTargetAtTime(60 * rpm, now, 0.6);
      v.engine[2].frequency.setTargetAtTime(90.5 * rpm, now, 0.6);
      const roll = Math.min(1, speed / 16);
      v.roll.gain.setTargetAtTime(Math.min(0.7, level(near, 10) * roll * (cab ? 0.25 : 0.9)), now, 0.2);
      const squeal = speed > 2.5 && curve > 1 / 260 ? Math.min(1, (curve - 1 / 260) * 400) * Math.min(1, speed / 9) : 0;
      v.squeal.gain.setTargetAtTime(level(near, 12) * squeal * 0.22, now, 0.35);
      v.pan.pan.setTargetAtTime(cab ? 0 : panAt(nx, nz), now, 0.1);
      // Horn on the lead engine, with Doppler from its speed toward the listener.
      const lx = b.x[0], lz = b.z[0], dl = Math.hypot(lx - ear.x, lz - ear.z) || 1;
      const hx = Math.sin(b.heading[0]), hz = -Math.cos(b.heading[0]);
      const toward = ((ear.x - lx) * hx + (ear.z - lz) * hz) / dl * b.speed;
      const shift = cab ? 1 : SPEED_OF_SOUND / Math.max(200, SPEED_OF_SOUND - toward);
      for (let i = 0; i < v.reeds.length; i++) v.reeds[i].frequency.setTargetAtTime(CHORD[i] * shift, now, 0.05);
      const hornGain = t.horn ? (cab ? 0.42 : Math.min(0.85, level(dl, 25) * 0.95)) : 0;
      v.horn.gain.setTargetAtTime(hornGain, now, t.horn ? 0.04 : 0.09);
      // Wheel clack: each truck near the listener crossing a joint.
      if (speed > 0.4 && near < 140) this._clacks(b, ear, panAt, cab, k);
      // The engine bell when moving off.
      if (t.bell && (cab || best < 250)) this._bell(`loco:${t.key}`, bx, b.y[0] + 4, bz, ear, panAt, 0.55, 1630);
    }
    for (const bell of bells) this._bell(bell.key, bell.x, bell.y, bell.z, ear, panAt, 0.42, 1180);
  }

  _clacks(b, ear, panAt, cab, voice) {
    const now = this.ctx.currentTime;
    for (let i = 0; i < b.count; i++) {
      for (let k = 0; k < 2; k++) {
        const j = i * 2 + k, x = b.tx[j], z = b.tz[j];
        const d = Math.hypot(x - ear.x, b.ty[j] - ear.y, z - ear.z);
        if (d > 90) continue;
        const key = voice * 100000 + j, s = b.ts[j], before = this.last.get(key);
        this.last.set(key, s);
        if (before == null || Math.abs(s - before) > 6) continue;
        const ja = Math.floor(before / JOINT), jb = Math.floor(s / JOINT);
        if (ja === jb || this.clackBudget < 1) continue;
        this.clackBudget -= 1;
        // Both axles of the truck hit the joint one after the other.
        const spacing = 1.9 / Math.max(1, Math.abs(b.speed));
        const gain = Math.min(0.5, (cab ? 0.25 : 1) * level(d, 6) * (0.25 + 0.6 * Math.min(1, Math.abs(b.speed) / 15)));
        this._click(now, gain, panAt(x, z));
        if (spacing < 0.6) this._click(now + spacing, gain * 0.9, panAt(x, z));
      }
    }
    if (this.last.size > 600) this.last.clear();
  }

  _click(at, gain, pan) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.click;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 780 + Math.random() * 220; f.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.07);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    src.connect(f).connect(g).connect(p).connect(this.out);
    src.start(at);
    src.stop(at + 0.09);
  }

  _bell(key, x, y, z, ear, panAt, every, pitch) {
    const now = this.ctx.currentTime;
    const next = this.bellAt.get(key) ?? 0;
    if (now < next) return;
    this.bellAt.set(key, now + every);
    if (this.bellAt.size > 64) this.bellAt.clear();
    const d = Math.hypot(x - ear.x, y - ear.y, z - ear.z);
    if (d > 500) return;
    const gain = Math.min(0.35, level(d, 12) * 0.35);
    const ctx = this.ctx, p = ctx.createStereoPanner();
    p.pan.value = panAt(x, z);
    p.connect(this.out);
    for (const [ratio, g0, decay] of [[1, 1, 0.5], [2.02, 0.45, 0.28], [2.99, 0.25, 0.18], [4.1, 0.12, 0.1]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = pitch * ratio;
      g.gain.setValueAtTime(gain * g0, now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + decay);
      o.connect(g).connect(p);
      o.start(now);
      o.stop(now + decay + 0.02);
    }
  }

  dispose() {
    for (const v of this.voices ?? []) v.dispose();
    this.out?.disconnect();
    this.voices = null;
  }
}
