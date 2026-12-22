// Police sounds: up to three sirens at once, each with the real patterns (a slow wail on the way,
// a fast yelp closing in, hi-lo on a roadblock), Doppler shift, stereo position and distance, muffled
// inside a car; the helicopter's blade slap; radio squelch; tyres bursting on a spike strip. Web Audio
// nodes are created once on first use and then only retuned.

const VOICES = 3;
const RANGE = 420;
const C = 343;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class PoliceAudio {
  constructor(roam) {
    this.roam = roam;
    this.ready = false;
    this.voices = [];
    this.rotor = null;
    this.prev = new Map();
  }

  _build(sound) {
    const ctx = sound.ctx;
    this.ctx = ctx;
    this.bus = ctx.createGain();
    this.bus.gain.value = 1;
    this.cabin = ctx.createBiquadFilter();
    this.cabin.type = 'lowpass';
    this.cabin.frequency.value = 18000;
    this.bus.connect(this.cabin).connect(sound.alert ?? sound.master ?? ctx.destination);
    for (let k = 0; k < VOICES; k++) {
      const a = ctx.createOscillator();
      const b = ctx.createOscillator();
      a.type = 'sawtooth';
      b.type = 'square';
      const shape = ctx.createBiquadFilter();
      shape.type = 'bandpass';
      shape.Q.value = 0.9;
      shape.frequency.value = 1100;
      const mixB = ctx.createGain();
      mixB.gain.value = 0.35;
      const level = ctx.createGain();
      level.gain.value = 0;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      a.connect(shape);
      b.connect(mixB).connect(shape);
      shape.connect(level);
      if (pan) level.connect(pan).connect(this.bus);
      else level.connect(this.bus);
      a.start();
      b.start();
      this.voices.push({ a, b, shape, level, pan, id: null });
    }
    // Rotor: filtered noise chopped at the blade-pass rate.
    const len = Math.ceil(ctx.sampleRate * 1.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let seed = 1234567;
    for (let i = 0; i < len; i++) { seed = (seed * 1103515245 + 12345) >>> 0; d[i] = (seed / 4294967296) * 2 - 1; }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const chop = ctx.createGain();
    chop.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 10.5;
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth).connect(chop.gain);
    const level = ctx.createGain();
    level.gain.value = 0;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.connect(lp).connect(chop).connect(level);
    if (pan) level.connect(pan).connect(this.bus);
    else level.connect(this.bus);
    src.start();
    lfo.start();
    this.rotor = { level, pan, lp };
    this.ready = true;
  }

  /** Siren pitch for a pattern at time t. */
  static pitch(mode, t) {
    if (mode === 'yelp') {
      const p = (t % 0.33) / 0.33;
      return 720 + 820 * p;
    }
    if (mode === 'hilo') return Math.floor(t / 0.55) % 2 ? 770 : 960;
    const p = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 4.4);
    return 640 + 780 * p;
  }

  update(chase) {
    const r = this.roam;
    const sound = r.game?.sound;
    if (!sound?.ctx || !sound.enabled || sound.ctx.state !== 'running') {
      if (this.ready) for (const v of this.voices) v.level.gain.value = 0;
      return;
    }
    if (!this.ready) this._build(sound);
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const cam = r.camera?.position;
    if (!cam) return;
    const yaw = r.cam?.yaw ?? 0;
    const me = r.myVehicle?.();
    const inCar = !!me && me.kind !== 'cart';
    const indoors = r.player?.mode === 'interior';
    this.cabin.frequency.setTargetAtTime(inCar ? 1700 : indoors ? 900 : 18000, now, 0.15);
    this.bus.gain.setTargetAtTime(indoors ? 0.45 : 1, now, 0.15);
    const lvx = me ? Math.sin(me.heading) * me.speed : 0, lvz = me ? -Math.cos(me.heading) * me.speed : 0;
    // The nearest sirens.
    const list = this._list ??= [];
    list.length = 0;
    const golf = r.player.mode === 'golf';
    for (const u of golf ? [] : r.systems?.police?.units ?? []) {
      const v = u.vehicle;
      if (!u.siren || !v || v.wrecked) continue;
      const d = Math.hypot(v.x - cam.x, v.z - cam.z);
      if (d < RANGE) list.push([d, u]);
    }
    list.sort((a, b) => a[0] - b[0]);
    const t = r.time;
    for (let k = 0; k < VOICES; k++) {
      const voice = this.voices[k];
      const item = list[k];
      if (!item) { voice.level.gain.setTargetAtTime(0, now, 0.12); voice.id = null; continue; }
      const [d, u] = item;
      const v = u.vehicle;
      const mode = u.parked ? 'hilo' : d < 70 && u.state === 'chase' ? 'yelp' : 'wail';
      const phase = t + (u.id.length * 0.37 + k * 1.3);
      // Doppler from the closing speed along the line between the car and the listener.
      const dx = v.x - cam.x, dz = v.z - cam.z;
      const n = Math.max(1, Math.hypot(dx, dz));
      const svx = Math.sin(v.heading) * v.speed, svz = -Math.cos(v.heading) * v.speed;
      const closing = ((lvx - svx) * dx + (lvz - svz) * dz) / n; // positive: approaching
      const doppler = clamp(C / (C - clamp(closing, -60, 60)), 0.8, 1.25);
      const f = PoliceAudio.pitch(mode, phase) * doppler;
      voice.a.frequency.setTargetAtTime(f, now, 0.012);
      voice.b.frequency.setTargetAtTime(f * 0.5, now, 0.012);
      voice.shape.frequency.setTargetAtTime(f * 1.15, now, 0.05);
      const fall = clamp(1 - d / RANGE, 0, 1);
      const gain = 0.16 * fall * fall * (k ? 0.6 : 1);
      voice.level.gain.setTargetAtTime(gain, now, 0.05);
      if (voice.pan) {
        const rx = Math.cos(yaw), rz = Math.sin(yaw);
        voice.pan.pan.setTargetAtTime(clamp((dx * rx + dz * rz) / n, -0.9, 0.9), now, 0.05);
      }
      voice.id = u.id;
    }
    // Helicopter.
    const h = chase.nearestHeli ? chase.nearestHeli(cam.x, cam.z) : chase.heli;
    if (h && this.rotor) {
      const d = Math.hypot(h.x - cam.x, h.y - cam.y, h.z - cam.z);
      const fall = clamp(1 - d / 600, 0, 1);
      this.rotor.level.gain.setTargetAtTime(0.5 * fall * fall, now, 0.2);
      if (this.rotor.pan) {
        const rx = Math.cos(yaw), rz = Math.sin(yaw);
        this.rotor.pan.pan.setTargetAtTime(clamp(((h.x - cam.x) * rx + (h.z - cam.z) * rz) / Math.max(1, d), -0.8, 0.8), now, 0.1);
      }
    } else this.rotor?.level.gain.setTargetAtTime(0, now, 0.4);
  }

  /** Radio squelch before a line of chatter. */
  radio() {
    const s = this.roam.game?.sound;
    if (!s?.noise || !s?.tone || this.roam.player?.mode === 'golf') return;
    s.duck?.(0.25);
    s.noise(0.07, { type: 'highpass', freq: 2400, gain: 0.08, bus: s.alert });
    s.tone(1250, 0.045, { type: 'square', gain: 0.025, bus: s.alert });
  }

  /** A tyre going on a spike strip. */
  pop() {
    const s = this.roam.game?.sound;
    if (!s?.noise) return;
    s.noise(0.12, { type: 'lowpass', freq: 900, gain: 0.7 });
    s.noise(0.5, { type: 'bandpass', freq: 2600, q: 0.5, gain: 0.12, attack: 0.05 });
  }
}
