import { CUTS } from './town-tape.js';

export const PROGRAMS = {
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

export class CarRadio {
  constructor(sound) {
    this.sound = sound;
    this.station = 'off';
    this.wanted = false;
    this.blocked = false;
    this.onHidden = () => {
      if (document.hidden) this.pause();
    };
    document.addEventListener('visibilitychange', this.onHidden);
    window.addEventListener('pagehide', () => this.pause());
  }
  pause() {
    this.wanted = false;
    if (this.audio && !this.audio.paused) this.audio.pause();
  }
  sync(station, audible) {
    if (!audible || station === 'off' || document.hidden || !this.sound?.enabled) {
      this.pause();
      return;
    }
    if (!Object.hasOwn(PROGRAMS, station)) return;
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
  retry() {
    if (this.blocked) this.audio?.load();
    this.wanted = false;
    this.blocked = false;
  }
}
