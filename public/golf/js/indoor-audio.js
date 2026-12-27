// Inside a building: the hum of its fridges and ducts, the talk of whoever is there, and the odd sound that tells one
// kind of place from another. The town itself carries on outside and comes through the walls (audio.js around).
// Sounds come from the same idle-time bank as the town's (ambient-audio.js).
import { LiveRadio } from './radio-live.js';

const TICK = 0.1;
const VOICES = 3;

const DINING = /diner|pizz|coffee|caf|restaurant|taco|burger|buffet|drive-in|sandwich|bakery/i;
const READING = /library|museum|gallery|book|office|employment|real estate|welcome/i;
const MARKET = /supercenter|grocery|market|general store|convenience|shopping|resale|dispensary|parts|showroom/i;

// hum: fridges and ducts (0 to 1); tone: its pitch against a condenser's; talk: how freely people talk; thick: how much the
// walls keep out (0 glass front, 1 windowless); events: [sound, times a minute, loudness]; radio: what may play on the shelf
// (null: this one has none)
const ROOMS = {
  home: { hum: 0.3, tone: 0.98, talk: 0, thick: 0.25, events: [['clockTick', 30, 0.05]] },
  diner: { hum: 0.55, tone: 1, talk: 1, thick: 0.15, events: [['dishes', 16, 0.09]], radio: ['bluestem', 'polkabarn', 'bluestem', 'backlot'] },
  quiet: { hum: 0.32, tone: 0.9, talk: 0.3, thick: 0.3, events: [['paper', 5, 0.05], ['clockTick', 30, 0.03]] },
  market: { hum: 0.85, tone: 0.98, talk: 0.55, thick: 0.4, events: [['beep', 9, 0.025], ['paper', 5, 0.05]], radio: ['lowbeam', 'bluestem'] },
  shop: { hum: 0.4, tone: 0.95, talk: 0.55, thick: 0.15, events: [['paper', 3, 0.05], ['beep', 2, 0.02]], radio: [null, 'backlot', 'lowbeam', null, 'bluestem'] },
  office: { hum: 0.4, tone: 0.92, talk: 0.35, thick: 0.3, events: [['paper', 5, 0.05]] },
  works: { hum: 0.6, tone: 0.78, talk: 0.3, thick: 0.45, events: [], radio: ['gravel', 'bluestem', 'gravel'] },
  laundry: { hum: 1, tone: 0.55, talk: 0.4, thick: 0.15, events: [], radio: ['backlot'] },
  lanes: { hum: 0.5, tone: 0.9, talk: 1, thick: 0.9, events: [['pins', 9, 0.3]] },
  hall: { hum: 0.45, tone: 0.85, talk: 0.7, thick: 0.6, events: [] },
  shed: { hum: 0, tone: 1, talk: 0, thick: 0.1, events: [] },
};

/** Which of the rooms above a building's interior is. Night clubs and the rink have their own music (night-score.js). */
export function roomKind(layout, building) {
  const venue = `${building?.venue ?? ''} ${layout?.venue ?? ''}`, kind = layout?.kind ?? building?.kind;
  if (layout?.nightclub || layout?.rink || layout?.roller || /cinema|strip club|rink/i.test(venue)) return 'hall';
  if (/bowling/i.test(venue)) return 'lanes';
  if (/laundromat/i.test(venue)) return 'laundry';
  if (DINING.test(venue) || kind === 'clubhouse') return 'diner';
  if (READING.test(venue)) return 'quiet';
  if (MARKET.test(venue)) return 'market';
  if (/recreation|event hall|gym/i.test(venue)) return 'hall';
  if (kind === 'house' || kind === 'apartments') return 'home';
  if (kind === 'garage' || kind === 'shed' || kind === 'carport' || kind === 'pavilion') return 'shed';
  if (kind === 'industrial' || /garage/i.test(venue)) return 'works';
  if (kind === 'civic') return 'office';
  return 'shop';
}

/** The station on the shelf of a building, always the same one there, or null. */
export function shelfStation(room, building) {
  const list = ROOMS[room]?.radio;
  if (!list) return null;
  const spot = Math.abs(Math.round((building?.x ?? 0) * 7 + (building?.z ?? 0) * 13));
  return list[spot % list.length];
}

const KITCHENS = new Set(['diner', 'market', 'lanes']); // someone is always working out of sight

/** How loud the talk is: it takes two, grows with the company and stops dead when something frightens them. */
export function talkLevel(room, people, alarmed = false) {
  const company = people > 0 && KITCHENS.has(room) ? people + 1 : people;
  return alarmed || !(company > 1) ? 0 : ROOMS[room].talk * Math.min(1, 0.25 + company / 9);
}

/** How many in the room are up and about to talk. */
export function company(crowd) {
  let n = 0;
  for (const q of crowd?.people ?? []) if (q.state !== 'gone' && q.state !== 'down') n++;
  return n;
}

/** What audio.js around() needs to know about a player in a room, on the golf course or afloat. */
export function sceneOf(roam, afloat = false) {
  const { player: p, camera } = roam, inside = p.mode === 'interior' ? roam.inside : null;
  if (p.mode !== 'golf' && !inside && !afloat) return null;
  const m = camera.matrixWorld.elements, exit = inside?.layout.doors?.find((d) => d.exit), crowd = inside?.fray?.crowd, a = roam.avatar;
  return {
    mode: p.mode, x: p.mode === 'golf' ? m[12] : p.x, z: p.mode === 'golf' ? m[14] : p.z, yaw: Math.atan2(-m[8], m[10]), vx: 0, vz: 0,
    weather: roam.visibleWeather, world: roam.world, cars: roam.systems?.traffic?.cars,
    layout: inside?.layout, building: inside?.b, depth: exit ? Math.hypot(a.x - exit.x, a.z - exit.z) : 6,
    people: company(crowd), alarmed: crowd?.alarm > 0,
  };
}

export class IndoorAudio {
  /** @param {(name: string) => AudioBuffer|null} bank the town's sound bank */
  constructor(ctx, output, bank, { rng = Math.random } = {}) {
    this.ctx = ctx;
    this.bank = bank;
    this.rng = rng;
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(output);
    this.loops = new Map();
    this.voices = [];
    this.room = 'home';
    this.kind = null;
    this.nextMix = 0;
    this.due = new Map();
    this.on = false;
    this.station = null;
    this.shelf = null; // the radio, once a room has one
  }

  /** Note the room the player is in. Returns how much its walls keep out. */
  enter(layout, building) {
    if (layout !== this.layout) {
      this.layout = layout;
      this.kind = layout?.kind ?? null;
      this.room = roomKind(layout, building);
      this.due.clear();
      this.station = shelfStation(this.room, building);
    }
    return ROOMS[this.room].thick;
  }

  /** @param {{people?: number, alarmed?: boolean}|null} scene null outdoors and in menus */
  update(scene) {
    const { ctx } = this, now = ctx.currentTime;
    if (!scene) {
      if (!this.on) return;
      this.on = false;
      this.bus.gain.setTargetAtTime(0, now, 0.12);
      this.shelf?.stop();
      return;
    }
    if (!this.on) { this.on = true; this.bus.gain.setTargetAtTime(1, now, 0.25); this.nextMix = 0; }
    if (now < this.nextMix) return;
    this.nextMix = now + TICK;
    const room = ROOMS[this.room];
    this.#loop('condenser', 0.075 * room.hum, 520, room.tone);
    this.#loop('murmur', 0.11 * talkLevel(this.room, scene.people, scene.alarmed), 3200, 1);
    if (this.station) (this.shelf ??= this.#radio()).play(this.station); else this.shelf?.stop();
    if (scene.alarmed) return;
    const company = room.talk ? Math.min(1, (scene.people ?? 0) / 5) : 1; // an empty diner clinks no plates
    for (const [name, perMinute, gain] of room.events) {
      const rate = name === 'clockTick' ? perMinute : perMinute * company;
      let at = this.due.get(name);
      if (at === undefined) this.due.set(name, (at = now + 0.6 + this.rng() * 90 / perMinute));
      if (now < at || !(rate > 0)) continue;
      // A clock keeps time; everything else comes when it comes.
      this.due.set(name, name === 'clockTick' ? Math.max(at + 2, now) : now + 60 / rate * (0.35 + 1.3 * this.rng()));
      this.#play(name, gain);
    }
  }

  /** A small radio: one paper cone, no bass, not loud. */
  #radio() {
    const { ctx } = this, thin = ctx.createBiquadFilter(), dull = ctx.createBiquadFilter(), level = ctx.createGain();
    thin.type = 'highpass'; thin.frequency.value = 320;
    dull.type = 'lowpass'; dull.frequency.value = 3600;
    level.gain.value = 0.2;
    thin.connect(dull).connect(level).connect(this.bus);
    return new LiveRadio({ ctx, own: thin });
  }

  #loop(name, level, cutoff, rate) {
    let loop = this.loops.get(name);
    const { ctx } = this;
    if (!loop) {
      if (level < 0.002) return;
      const buffer = this.bank(name);
      if (!buffer) return;
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      filter.type = 'lowpass';
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(this.bus);
      source.start(ctx.currentTime, this.rng() * buffer.duration);
      this.loops.set(name, (loop = { source, filter, gain }));
    }
    loop.filter.frequency.setTargetAtTime(cutoff, ctx.currentTime, 0.2);
    loop.source.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.2);
    loop.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.5);
  }

  #play(name, gain) {
    const { ctx } = this, now = ctx.currentTime;
    const buffer = name === 'beep' ? this.#beep() : this.bank(name);
    if (!buffer) return;
    let voice = this.voices.find((v) => v.until <= now);
    if (!voice) {
      if (this.voices.length >= VOICES) return;
      const level = ctx.createGain(), stereo = ctx.createStereoPanner?.();
      if (stereo) level.connect(stereo).connect(this.bus); else level.connect(this.bus);
      this.voices.push((voice = { level, pan: stereo?.pan, until: 0 }));
    }
    const steady = name === 'clockTick', rate = steady ? 1 : 0.92 + 0.16 * this.rng();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    voice.level.gain.setValueAtTime(gain * (steady ? 1 : 0.5 + 0.5 * this.rng()), now);
    voice.pan?.setValueAtTime(steady ? 0.3 : this.rng() * 1.4 - 0.7, now);
    source.connect(voice.level);
    source.start(now);
    source.onended = () => source.disconnect();
    voice.until = now + buffer.duration / rate + 0.02;
  }

  /** The scanner at a till. */
  #beep() {
    if (this.scanner) return this.scanner;
    const { ctx } = this, rate = 16000, n = Math.round(rate * 0.11);
    const buffer = ctx.createBuffer(1, n, rate), out = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) { const w = Math.PI * 2 * 1960 * i / rate; out[i] = Math.min(1, i / 40, (n - i) / 60) * (Math.sin(w) + 0.25 * Math.sin(3 * w)); }
    return (this.scanner = buffer);
  }
}
