import { LIVE, isLive, onAir } from './radio-dial.js';
import { LiveRadio } from './radio-live.js';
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
