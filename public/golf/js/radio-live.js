// Plays the live stations (radio-dial.js) wherever a radio stands: in the car and the phone (town-radio.js) and on the
// shelf of a diner or a garage (indoor-audio.js). The music is made in a worker; this file only lays the pieces down.
const PIECE = 4, FIRST = 1.5; // seconds of music asked for at a time; the first piece is short, so it starts sooner
const LAP = 0.02; // seconds two pieces share: one fades out while the next fades in, over the same sound
const AHEAD = 5; // seconds kept ready
const VOLUME = 0.75; // with the desk's own level as loud as the recorded programs at 0.3

const AGAIN = 30000; // ms before a worker that failed is asked for once more

/** Plays a live station: a worker makes the music piece by piece, and each piece is laid exactly after the last. */
export class LiveRadio {
  /** @param {{ctx: AudioContext|null, own: AudioNode, noise?: Function}} sound where it plays: `own` is the way out */
  constructor(sound, makeWorker = () => new Worker(new URL('./radio-worker.js', import.meta.url), { type: 'module', name: 'radio' })) {
    this.sound = sound;
    this.makeWorker = makeWorker;
    this.station = null;
    this.playing = [];
    this.serial = 0;
    this.failed = false;
  }

  /** Once per frame while the radio can be heard. */
  play(station) {
    const { ctx } = this.sound;
    if (this.failed || !ctx || ctx.state !== 'running') return;
    clearTimeout(this.resting);
    this.resting = 0;
    const now = ctx.currentTime, wall = Date.now() / 1000;
    // A sleeping tab or a phone call stops the context but not the station.
    if (this.station !== station || Math.abs(wall - now - this.shift) > 0.4) this.#tune(station, now, wall);
    if (this.failed || this.asked || this.end - (now + this.shift) > AHEAD) return;
    // Fallen behind (a tab that got no time): go on with what is on the air now.
    if (this.end < now + this.shift - 0.1) this.#tune(station, now, wall);
    const count = Math.round((this.opening ? FIRST : PIECE) * this.rate);
    this.opening = false;
    this.asked = true;
    this.worker.postMessage({ id: this.serial, station, rate: this.rate, from: this.next, count, lap: Math.round(LAP * this.rate) });
    this.next += count;
    this.end = this.next / this.rate;
  }

  #tune(station, now, wall) {
    this.stop();
    clearTimeout(this.resting);
    this.resting = 0;
    if (!this.worker) {
      try { this.worker = this.makeWorker(); } catch { this.failed = true; return; }
      this.worker.onmessage = ({ data }) => this.#lay(data);
      this.worker.onerror = (event) => {
        event.preventDefault?.();
        this.failed = true;
        this.stop();
        this.worker = null;
        setTimeout(() => { this.failed = false; }, AGAIN).unref?.(); // it may only have been a lost request (unref: Node)
      };
    }
    const small = globalThis.navigator?.deviceMemory <= 4 || globalThis.matchMedia?.('(pointer: coarse)')?.matches;
    this.rate = small ? 24000 : 32000;
    this.station = station;
    this.shift = wall - now;
    this.next = Math.round((wall + 0.12) * this.rate); // about when the first piece will be there
    this.end = this.next / this.rate;
    this.opening = true;
    this.asked = false;
    this.out = this.sound.ctx.createGain();
    this.out.gain.setValueAtTime(0, now);
    this.out.gain.linearRampToValueAtTime(VOLUME, now + 0.25);
    this.out.connect(this.sound.own);
  }

  #lay({ id, from, left, right }) {
    if (id !== this.serial || !this.out) return; // meant for a station that has been left
    this.asked = false;
    const { ctx } = this.sound, lap = Math.round(LAP * this.rate), n = left.length;
    for (let i = 0; i < lap; i++) {
      const g = (i + 0.5) / lap;
      left[i] *= g; right[i] *= g;
      left[n - 1 - i] *= g; right[n - 1 - i] *= g;
    }
    const buffer = ctx.createBuffer(2, n, this.rate);
    buffer.copyToChannel(left, 0);
    buffer.copyToChannel(right, 1);
    const at = from / this.rate - this.shift, late = Math.max(0, ctx.currentTime + 0.01 - at);
    if (late >= buffer.duration) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.out);
    source.onended = () => { this.playing = this.playing.filter((s) => s !== source); source.disconnect(); };
    source.start(at + late, late);
    this.playing.push(source);
  }

  /** Quiet at once; the worker goes home half a minute later if nobody tunes in again. */
  stop() {
    if (!this.station) return;
    this.serial++;
    this.station = null;
    const { out, playing } = this, { ctx } = this.sound;
    this.out = null;
    this.playing = [];
    if (out && ctx) {
      const now = ctx.currentTime;
      out.gain.cancelScheduledValues?.(now);
      out.gain.setTargetAtTime(0, now, 0.02);
      for (const source of playing) source.stop(now + 0.15);
      setTimeout(() => out.disconnect(), 250);
    }
    this.resting = setTimeout(() => { this.worker?.terminate(); this.worker = null; }, 30000);
  }

  /** The hiss between two stations. */
  hiss() {
    this.sound.noise?.(0.22, { freq: 2600, q: 0.5, gain: 0.05, attack: 0.02 });
    this.sound.noise?.(0.12, { freq: 900, q: 2.5, gain: 0.05, attack: 0.01, when: 0.1 });
  }
}
