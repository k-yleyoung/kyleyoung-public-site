// Ambulance sounds on the game's audio graph (audio.js Sound: ctx + master): the electronic siren with its
// patterns (a long wail on the open road, a fast yelp through junctions and closing on the scene), an air
// horn blast at red lights, Doppler shift, stereo position and distance, muffled when you hear it from inside
// a car. Nodes are made once on first use, then only retuned; nothing is downloaded.

const VOICES = 2;
const RANGE = 460;
const C = 343;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Siren pitch (Hz) for a pattern at time t. Ambulance tones sit a little higher than police ones. */
export function sirenPitch(mode, t) {
  if (mode === 'yelp') return 760 + 900 * ((t % 0.3) / 0.3);
  if (mode === 'hilo') return Math.floor(t / 0.6) % 2 ? 690 : 920;
  const p = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 4.9);
  return 660 + 860 * p;
}

export class EmsAudio {
  constructor(roam) {
    this.roam = roam;
    this.ready = false;
    this.voices = [];
    this.prev = new Map();
  }

  _build(sound) {
    const ctx = sound.ctx;
    this.ctx = ctx;
    this.bus = ctx.createGain();
    this.cabin = ctx.createBiquadFilter();
    this.cabin.type = 'lowpass';
    this.cabin.frequency.value = 18000;
    this.bus.connect(this.cabin).connect(sound.alert ?? sound.master ?? ctx.destination);
    for (let k = 0; k < VOICES; k++) {
      const a = ctx.createOscillator();
      const b = ctx.createOscillator();
      a.type = 'square';
      b.type = 'sawtooth';
      const shape = ctx.createBiquadFilter();
      shape.type = 'bandpass';
      shape.Q.value = 0.8;
      shape.frequency.value = 1200;
      const mixB = ctx.createGain();
      mixB.gain.value = 0.4;
      const level = ctx.createGain();
      level.gain.value = 0;
      // The horn: two detuned low saws, gated.
      const h1 = ctx.createOscillator(), h2 = ctx.createOscillator();
      h1.type = h2.type = 'sawtooth';
      h1.frequency.value = 233; h2.frequency.value = 277;
      const hornLp = ctx.createBiquadFilter();
      hornLp.type = 'lowpass';
      hornLp.frequency.value = 1400;
      const horn = ctx.createGain();
      horn.gain.value = 0;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      a.connect(shape);
      b.connect(mixB).connect(shape);
      shape.connect(level);
      h1.connect(hornLp); h2.connect(hornLp);
      hornLp.connect(horn);
      if (pan) { level.connect(pan); horn.connect(pan); pan.connect(this.bus); } else { level.connect(this.bus); horn.connect(this.bus); }
      a.start(); b.start(); h1.start(); h2.start();
      this.voices.push({ a, b, shape, level, horn, pan, id: null, hornUntil: 0 });
    }
    this.ready = true;
  }

  /**
   * @param {Array<{id, v: {x, z, heading, speed}, siren: boolean, mode: 'wail'|'yelp'|'hilo', horn: boolean}>} units
   * @param {number} time game seconds (patterns)
   */
  update(units, time) {
    const r = this.roam;
    const sound = r.game?.sound;
    if (!sound?.ctx || !sound.enabled || sound.ctx.state !== 'running') {
      if (this.ready) for (const v of this.voices) { v.level.gain.value = 0; v.horn.gain.value = 0; }
      return;
    }
    if (!this.ready) this._build(sound);
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const cam = r.camera?.position;
    if (!cam) return;
    const yaw = r.cam?.yaw ?? 0;
    const me = r.myVehicle?.();
    const indoors = r.player?.mode === 'interior';
    this.cabin.frequency.setTargetAtTime(me && me.kind !== 'cart' ? 1700 : indoors ? 900 : 18000, now, 0.15);
    this.bus.gain.setTargetAtTime(indoors ? 0.45 : 1, now, 0.15);
    // The nearest sirens get the voices.
    const list = this._list ??= [];
    list.length = 0;
    for (const u of units) {
      if (!u.siren && !u.horn) continue;
      const d = Math.hypot(u.v.x - cam.x, u.v.z - cam.z);
      if (d < RANGE) list.push(u);
    }
    list.sort((p, q) => Math.hypot(p.v.x - cam.x, p.v.z - cam.z) - Math.hypot(q.v.x - cam.x, q.v.z - cam.z));
    for (let k = 0; k < VOICES; k++) {
      const voice = this.voices[k];
      const u = list[k];
      if (!u) {
        voice.level.gain.setTargetAtTime(0, now, 0.08);
        voice.horn.gain.setTargetAtTime(0, now, 0.05);
        voice.id = null;
        continue;
      }
      const v = u.v;
      const dx = v.x - cam.x, dz = v.z - cam.z;
      const d = Math.max(1, Math.hypot(dx, dz));
      // Doppler from the closing speed along the line to the listener.
      const ux = dx / d, uz = dz / d;
      const vx = Math.sin(v.heading) * (v.speed || 0), vz = -Math.cos(v.heading) * (v.speed || 0);
      const closing = -(vx * ux + vz * uz);
      const doppler = C / Math.max(200, C - clamp(closing, -60, 60));
      const f = sirenPitch(u.mode, time + (k ? 0.73 : 0)) * doppler;
      voice.a.frequency.setTargetAtTime(f, now, 0.012);
      voice.b.frequency.setTargetAtTime(f * 1.005, now, 0.012);
      voice.shape.frequency.setTargetAtTime(f * 1.3, now, 0.02);
      const fall = 1 / (1 + (d / 26) ** 1.35);
      voice.level.gain.setTargetAtTime(u.siren ? 0.2 * fall : 0, now, 0.05);
      // Horn: half-second blasts while it is asked for.
      const blast = u.horn && (time % 0.8) < 0.5;
      voice.horn.gain.setTargetAtTime(blast ? 0.16 * fall : 0, now, 0.02);
      if (voice.pan) {
        const rx = Math.cos(yaw), rz = Math.sin(yaw);
        voice.pan.pan.setTargetAtTime(clamp((dx * rx + dz * rz) / d, -1, 1) * 0.8, now, 0.05);
      }
      voice.id = u.id;
    }
  }

  stop() {
    if (!this.ready) return;
    for (const v of this.voices) { v.level.gain.value = 0; v.horn.gain.value = 0; }
  }
}
