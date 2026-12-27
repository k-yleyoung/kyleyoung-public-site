import { LIVE, isLive, onAir } from './radio-dial.js';
import { CUTS } from './town-tape.js';

/** A live station in the menus: its title is whatever is on the air right now. */
const live = (id) => ({
  name: LIVE[id].name,
  detail: LIVE[id].detail,
  badge: LIVE[id].badge,
  dial: LIVE[id].dial,
  get title() { return onAir(id).title; },
  get band() { return onAir(id).band; },
});

export const PROGRAMS = {
  ...Object.fromEntries(Object.keys(LIVE).map((id) => [id, live(id)])),
  county: {
    name: 'County Line',
    title: 'Westward on 36',
    detail: 'Electric keys, bass and a brushed backbeat.',
  },
  supper: {
    name: 'Town Tape · Side A',
    title: CUTS.supper.title,
    detail: 'A three-beat tune built around the carhop bell.',
  },
  pins: {
    name: 'Town Tape · Side B',
    title: CUTS.pins.title,
    detail: 'The ball return and pinsetter turn a backbeat into a shuffle.',
  },
};

export const trackUrl = (id) => new URL('./broadcast/' + id + '.mp3', import.meta.url).href;

const PIECE = 4, FIRST = 1.5; // seconds of music asked for at a time; the first piece is short, so it starts sooner
const LAP = 0.02; // seconds two pieces share: one fades out while the next fades in, over the same sound
const AHEAD = 5; // seconds kept ready
const VOLUME = 0.75; // with the desk's own level as loud as the recorded programs at 0.3

/** Plays a live station: a worker makes the music piece by piece, and each piece is laid exactly after the last. */
export class LiveRadio {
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
      this.worker.onerror = (event) => { event.preventDefault?.(); this.failed = true; this.stop(); };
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

export class CarRadio {
  constructor(sound) {
    this.sound = sound;
    this.station = 'off';
    this.wanted = false;
    this.blocked = false;
    this.live = new LiveRadio(sound);
    this.told = ''; // the station whose song was announced, until `newSong` on the clock
    this.newSong = 0;
    this.quiet = null;
    this.onHidden = () => {
      if (document.hidden) this.pause();
    };
    document.addEventListener('visibilitychange', this.onHidden);
    window.addEventListener('pagehide', () => this.pause());
  }
  pause() {
    this.wanted = false;
    this.live.stop();
    this.quiet ??= Date.now();
    if (this.audio && !this.audio.paused) this.audio.pause();
  }
  sync(station, audible) {
    if (!audible || station === 'off' || document.hidden || !this.sound?.enabled) {
      this.pause();
      return;
    }
    if (!Object.hasOwn(PROGRAMS, station)) return;
    if (isLive(station)) {
      if (this.audio && !this.audio.paused) this.audio.pause();
      this.wanted = false;
      this.station = station;
      if (this.quiet && Date.now() - this.quiet > 15000) this.told = ''; // back in a car: say again what is on
      this.quiet = null;
      this.live.play(station);
      this.blocked = this.live.failed;
      return;
    }
    this.live.stop();
    if (!this.audio) {
      this.audio = new Audio();
      this.sound?.attachMedia?.(this.audio); // audio.js: the game's sound switch mutes it at once
      this.audio.loop = true;
      this.audio.volume = 0.3;
      this.audio.addEventListener('error', () => {
        this.blocked = true;
      });
    }
    if (this.station !== station) {
      this.station = station;
      this.wanted = false;
      this.blocked = false;
      this.audio.src = trackUrl(station);
    }
    if (this.blocked || this.wanted) return;
    this.wanted = true;
    void this.audio
      .play()
      .then(() => {
        if (!this.wanted) this.audio.pause();
      })
      .catch((error) => {
        if (this.wanted && this.station === station && error.name !== 'AbortError') this.blocked = true;
      });
  }
  /** Station, song and band, once for every song: null when there is nothing new to say. */
  announce() {
    const { station } = this.live, wall = Date.now() / 1000;
    if (!station || (this.told === station && wall < this.newSong)) return null;
    const { title, band, start, length } = onAir(station, wall);
    this.told = station;
    this.newSong = start + length;
    return `${LIVE[station].name} · “${title}” by ${band}`;
  }
  /** After the player chose a station: play it, also when it could not be played before. */
  retry() {
    this.live.failed = false;
    if (this.blocked) this.audio?.load();
    this.wanted = false;
    this.blocked = false;
  }
}
