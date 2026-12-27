// Sounds of stealing a car, synthesised through the game's Sound (audio.js): door handles, breaking glass, the lock,
// doors, stripped wires and sparks, the starter and the engine catching, and car alarms (the street horn, placed).
// Every call is a no-op until the browser has unlocked audio.

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// Car doors and the starter (hand-audio.js), also used when the player simply gets in or out (audio.js board and
// leave). `g` is loudness.

/** Lay out part of a sound `seconds` later on the audio clock. */
const later = (s, seconds, make) => { if (s.after) s.after(seconds, make); else make(); };

export const doorOpen = (s, g) => s.handle?.('door-open', 0.34 * g);
export const doorClose = (s, g) => s.handle?.('door-shut', 0.38 * g);
/** The starter turning the engine over: a geared whine that drops on every compression. */
export const starter = (s, g, seconds = 0.8) => s.handle?.('crank', 0.26 * g, { seconds });

export class TheftSound {
  /** @param {object} roam the Roam game (roam.game.sound, roam.camera, roam.cam) */
  constructor(roam) {
    this.roam = roam;
    this._listener = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, groundY: 0, cabin: false };
    this._source = { kind: 'car', x: 0, y: 0, z: 0, heading: 0, speed: 0 };
  }

  get sound() { const s = this.roam.game?.sound; return s?.ctx && s.enabled !== false && s.noise && s.tone ? s : null; }

  /** Loudness for a source at (x, z): full beside the camera, gone by 45 m. */
  gainAt(x, z) {
    const c = this.roam.camera?.position;
    if (!c) return 1;
    return clamp01(1 - Math.hypot(x - c.x, z - c.z) / 45) ** 2;
  }

  later(ms, fn) { const s = this.sound; if (s) later(s, ms / 1000, fn); }

  /** A door handle pulled: a locked one clacks twice against the latch; an open one clicks. */
  handle(x, z, locked) {
    const s = this.sound; if (!s) return;
    const g = this.gainAt(x, z);
    const clack = () => { s.noise(0.045, { type: 'bandpass', freq: 1250, q: 2.2, gain: 0.32 * g }); s.tone(310, 0.04, { type: 'square', gain: 0.025 * g, slide: -80 }); };
    if (locked) { clack(); this.later(170, clack); }
    else { s.noise(0.05, { type: 'bandpass', freq: 1700, q: 1.6, gain: 0.3 * g }); this.later(60, () => s.noise(0.07, { type: 'lowpass', freq: 700, gain: 0.22 * g })); }
  }

  /** An elbow through toughened side glass: the blow, then the pane and its pieces (crash-audio.js). */
  smash(x, z) {
    const s = this.sound; if (!s) return;
    const g = this.gainAt(x, z);
    s.handle?.('punch', 0.4 * g);
    s.crash?.(0.85 * g, { car: false, material: 'glass' });
  }

  /** The lock knob pulled up from inside. */
  lockPop(x, z) {
    const s = this.sound; if (!s) return;
    const g = this.gainAt(x, z);
    s.noise(0.035, { type: 'bandpass', freq: 2100, q: 3, gain: 0.3 * g });
    s.tone(880, 0.03, { type: 'square', gain: 0.03 * g, slide: 300 });
  }

  doorOpen(x, z) {
    const s = this.sound;
    if (!s) return;
    s.theftAt = s.ctx.currentTime; // audio.js board() leaves this seat's sounds to us
    doorOpen(s, this.gainAt(x, z));
  }

  doorClose(x, z) {
    const s = this.sound;
    if (!s) return;
    s.theftAt = s.ctx.currentTime;
    doorClose(s, this.gainAt(x, z));
  }

  /** Prising the column cover off and stripping a wire. */
  strip(x, z) {
    const s = this.sound; if (!s) return;
    const g = this.gainAt(x, z);
    s.noise(0.09, { type: 'bandpass', freq: 2300, q: 4, gain: 0.16 * g, attack: 0.02 });
  }

  /** A spray gun's hiss in the body shop. */
  spray(x, z, seconds = 0.6) {
    const s = this.sound; if (!s) return;
    const g = this.gainAt(x, z);
    s.noise(seconds, { type: 'highpass', freq: 3400, q: 0.7, gain: 0.1 * g, attack: 0.06 });
  }

  /** Two bared wires touched together. */
  spark(x, z) {
    const s = this.sound; if (!s) return;
    const g = this.gainAt(x, z);
    s.noise(0.03, { type: 'highpass', freq: 5200, gain: 0.32 * g });
    this.later(28, () => s.noise(0.02, { type: 'highpass', freq: 7000, gain: 0.22 * g }));
  }

  /** The starter turning the engine over for `seconds`. */
  crank(x, z, seconds = 0.8) {
    const s = this.sound;
    if (s) starter(s, this.gainAt(x, z), seconds);
  }

  /** The engine catching and settling to idle. */
  catchEngine(x, z) {
    const s = this.sound; if (!s) return;
    s.theftAt = s.ctx.currentTime;
    const g = this.gainAt(x, z);
    s.tone(58, 0.55, { type: 'sawtooth', gain: 0.12 * g, slide: 70 });
    s.noise(0.5, { type: 'lowpass', freq: 380, gain: 0.5 * g, attack: 0.03 });
    this.later(380, () => s.tone(96, 0.7, { type: 'sawtooth', gain: 0.06 * g, slide: -22 }));
  }

  /** Keys found in the car: a jingle. */
  keys(x, z) {
    const s = this.sound; if (!s) return;
    const g = this.gainAt(x, z);
    for (let k = 0; k < 4; k++) this.later(k * 45, () => s.tone(3900 + 900 * Math.random(), 0.06, { type: 'triangle', gain: 0.05 * g }));
  }

  /** One alarm horn blast from a car (placed and panned like other street horns). */
  alarm(v) {
    const s = this.sound; if (!s?.horn) return;
    const r = this.roam;
    const c = r.camera?.position;
    if (!c) return;
    const l = this._listener;
    l.x = c.x; l.y = c.y; l.z = c.z; l.yaw = r.cam?.yaw ?? 0; l.groundY = r.player?.y ?? c.y;
    l.cabin = r.player?.mode === 'vehicle' && r.player?.vehicleId !== v.id;
    const src = this._source;
    src.kind = v.kind; src.x = v.x; src.y = v.y; src.z = v.z; src.heading = v.heading; src.speed = v.speed ?? 0;
    s.horn(src, l, false);
  }
}
