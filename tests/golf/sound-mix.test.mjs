import assert from 'node:assert/strict';
import test from 'node:test';
import { ballGame, clockAt, condenserOn, highwayLevel, townIndex } from '../../public/golf/js/ambient-audio.js';
import { MIX, admit, createDesk, limiterTrim, occlusion } from '../../public/golf/js/audio-mix.js';
import { Sound } from '../../public/golf/js/audio.js';
import { TheftSound } from '../../public/golf/js/car-theft-audio.js';
import { CombatAudio } from '../../public/golf/js/combat-audio.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { VOICES, engineOrders, engineRpm, firingRate, voiceOf } from '../../public/golf/js/engine-voice.js';
import { IndoorAudio, roomKind, talkLevel } from '../../public/golf/js/indoor-audio.js';
import { pavingIndex } from '../../public/golf/js/paving.js';
import { StreetAudio, passingCar } from '../../public/golf/js/street-audio.js';
import { hornReach, hornTone } from '../../public/golf/js/train-audio.js';
import { contact, joltStrength, rollLoudness } from '../../public/golf/js/vehicle-audio.js';

class Param {
  value = 0;
  events = [];
  #log(kind, v, at) { assert.ok(Number.isFinite(v) && Number.isFinite(at), kind); this.events.push([kind, v, at]); }
  setTargetAtTime(v, at) { this.#log('target', v, at); this.target = v; }
  setValueAtTime(v, at) { this.#log('set', v, at); }
  linearRampToValueAtTime(v, at) { this.#log('line', v, at); }
  exponentialRampToValueAtTime(v, at) { this.#log('curve', v, at); }
  cancelScheduledValues() {}
}

class Node {
  constructor(kind) { this.kind = kind; }
  gain = new Param(); frequency = new Param(); Q = new Param(); pan = new Param(); playbackRate = new Param(); detune = new Param();
  threshold = new Param(); knee = new Param(); ratio = new Param(); attack = new Param(); release = new Param();
  to = [];
  connect(n) { this.to.push(n); return n; }
  disconnect() {}
  setPeriodicWave() {}
  start(at = 0) { this.started = at; }
  stop(at = 0) { this.stopped = at; }
}

function context({ state = 'running' } = {}) {
  const made = [], listeners = new Map();
  const make = (kind) => () => { const n = new Node(kind); made.push(n); return n; };
  return {
    currentTime: 0, sampleRate: 8000, state, made, destination: new Node('out'),
    createGain: make('gain'), createBiquadFilter: make('filter'), createStereoPanner: make('pan'), createDynamicsCompressor: make('limiter'),
    createOscillator: make('osc'), createBufferSource: make('source'), createPeriodicWave: () => ({}),
    createBuffer: (channels, length, rate) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { length, duration: length / rate, getChannelData: (i) => data[i] };
    },
    addEventListener(type, fn) { listeners.set(type, [...(listeners.get(type) ?? []), fn]); },
    removeEventListener(type, fn) { listeners.set(type, (listeners.get(type) ?? []).filter((f) => f !== fn)); },
    become(next) { this.state = next; for (const fn of listeners.get('statechange') ?? []) fn(); },
    count(kind) { return made.filter((n) => n.kind === kind).length; },
  };
}

const ready = () => { const sound = new Sound(), ctx = context(); sound.adopt(ctx); return { sound, ctx }; };
/** Every node a signal from `node` passes through. */
const path = (node, seen = new Set()) => { for (const n of node.to) if (n instanceof Node && !seen.has(n)) { seen.add(n); path(n, seen); } return seen; };

test('walls: a car dulls the street, a room dulls it more, and a deep or windowless room most of all', () => {
  const open = occlusion(null), car = occlusion({ cabin: true }), door = occlusion({ indoors: true, depth: 0 }), back = occlusion({ indoors: true, depth: 20 });
  const hall = occlusion({ indoors: true, depth: 20, thick: 1 });
  assert.deepEqual(open, { gain: 1, cutoff: MIX.open });
  for (const [a, b] of [[open, car], [car, door], [door, back], [back, hall]]) assert.ok(a.gain > b.gain && a.cutoff > b.cutoff);
  assert.ok(hall.gain > 0.05, 'the town never quite disappears');
});

test('the limiter undoes its own make-up gain and everything passes through it', () => {
  // (1 / full-range gain) ^ 0.6 with a hard knee: 9 dB over at 20:1 is 8.55 dB down, so 5.13 dB of make-up.
  assert.ok(Math.abs(20 * Math.log10(limiterTrim({ threshold: -9, ratio: 20 })) + 5.13) < 0.01);
  const { sound, ctx } = ready();
  const limiter = ctx.made.find((n) => n.kind === 'limiter');
  assert.equal(limiter.threshold.value, MIX.limit.threshold);
  for (const bus of [sound.world, sound.own, sound.alert, sound.master]) assert.ok(path(bus).has(limiter) && path(bus).has(ctx.destination));
  assert.ok(path(sound.world).has(sound.desk.wall), 'the street goes through the wall');
  for (const bus of [sound.own, sound.alert]) assert.ok(!path(bus).has(sound.desk.wall), 'the player and the phone do not');
  // Old browsers without a compressor still get sound.
  const bare = context(); delete bare.createDynamicsCompressor;
  assert.ok(path(createDesk(bare).world).has(bare.destination));
});

test('an alert dips the engine and the street, then lets them back, and is not dipped itself', () => {
  const { sound } = ready();
  sound.duck(0.5);
  const [down, up] = sound.desk.bed.gain.events;
  assert.ok(down[1] === MIX.duck && down[2] === 0 && up[1] === 1 && up[2] === 0.5);
  assert.ok(path(sound.world).has(sound.desk.bed) && path(sound.own).has(sound.desk.bed) && !path(sound.alert).has(sound.desk.bed));
});

test('a shot makes room for itself: engine and street dip for an instant, the shot and the alerts do not', () => {
  const { sound, ctx } = ready(), ear = sound.desk.ear;
  for (const bus of [sound.world, sound.own]) assert.ok(path(bus).has(ear));
  assert.ok(!path(sound.alert).has(ear));
  ctx.createConvolver = ctx.createGain;
  const guns = new CombatAudio(sound), dips = () => ear.gain.events.filter(([, v]) => v < 1);
  guns.shot('shotgun', 0);
  assert.ok(!path(guns.bus).has(ear), 'the shot is not dipped by itself');
  const [[, low, at], [, back, later]] = ear.gain.events;
  assert.ok(low === MIX.flinch.depth && at === 0 && back === 1 && later > 0 && later < 0.2);
  // A quieter shot a moment later must not bring the engine back early; one after the dip counts again.
  guns.shot('rimfire', 40);
  assert.equal(dips().length, 1);
  ctx.currentTime = 2;
  guns.shot('pistol', 0);
  assert.ok(dips().length === 2 && dips()[1][1] > low && dips()[1][1] < 0.6);
  // A blast down the block dips it when its sound arrives, and less; a small gun or a shot streets away not at all.
  ctx.currentTime = 4;
  guns.boom(40);
  assert.ok(dips().length === 3 && Math.abs(dips()[2][2] - 4 - 40 / 343) < 1e-9 && dips()[2][1] > 0.75);
  ctx.currentTime = 6;
  guns.shot('rimfire', 0);
  assert.equal(dips().length, 3);
  ctx.currentTime = 8;
  guns.shot('rifle', 60);
  assert.equal(dips().length, 3);
});

test('a gunshot stays at the top long enough to be heard as one, and never goes over it', () => {
  const { sound, ctx } = ready();
  ctx.createConvolver = ctx.createGain;
  ctx.sampleRate = 48000;
  const guns = new CombatAudio(sound);
  guns.ready();
  const strength = (name) => {
    const d = guns.buffer(name).getChannelData(0);
    let sum = 0, peak = 0;
    for (let i = 0; i < d.length; i++) { peak = Math.max(peak, Math.abs(d[i])); if (i < 4800) sum += d[i] * d[i]; }
    return [Math.sqrt(sum / 4800), peak];
  };
  for (const name of ['pistol', 'shotgun', 'rifle', 'rimfire']) assert.ok(strength(name)[1] <= 1.0001, name);
  const [shotgun, pistol, rimfire] = ['shotgun', 'pistol', 'rimfire'].map((n) => strength(n)[0]);
  assert.ok(shotgun > 0.4 && pistol > 0.2, `${shotgun} ${pistol}`);
  assert.ok(shotgun > pistol && pistol > rimfire * 1.5, `${shotgun} ${pistol} ${rimfire}`);
});

test('one-shots are capped, the quiet ones giving way first, and places are given back', () => {
  const ends = [];
  let loud = 0, quiet = 0;
  for (let i = 0; i < 100; i++) { if (admit(ends, 0, 1, 0.05)) quiet++; }
  for (let i = 0; i < 100; i++) { if (admit(ends, 0, 1, 0.5)) loud++; }
  assert.equal(quiet, MIX.shots * 0.6);
  assert.equal(quiet + loud, MIX.shots);
  assert.ok(admit(ends, 1.1, 2, 0.05) && ends.length === 1, 'finished ones free their places');
  const { sound, ctx } = ready();
  for (let i = 0; i < 200; i++) sound.noise(0.3, { gain: 0.4 });
  assert.equal(ctx.count('source'), MIX.shots);
  assert.ok(new Set(ctx.made.filter((n) => n.kind === 'source').map((n) => n.buffer)).size <= 4, 'bursts share stored noise');
});

test('sequences are laid out on the audio clock, not on page timers', (t) => {
  t.mock.method(globalThis, 'setTimeout', () => assert.fail('no timers'));
  const { sound, ctx } = ready();
  ctx.currentTime = 5;
  sound.play('cheer');
  assert.deepEqual(ctx.made.filter((n) => n.started !== undefined && n.started >= 5).map((n) => n.started), [5], 'one prepared sound, at once'); // its notes: hand-audio.test.mjs
  const before = ctx.made.length;
  sound.after(1, () => sound.after(0.5, () => sound.tone(400, 0.1)));
  assert.equal(ctx.made.slice(before).find((n) => n.kind === 'osc').started, 6.5);
  assert.equal(sound.delay, 0);
});

function page() {
  const handlers = new Map();
  const target = {
    addEventListener: (type, fn) => handlers.set(type, [...(handlers.get(type) ?? []), fn]),
    removeEventListener: (type, fn) => handlers.set(type, (handlers.get(type) ?? []).filter((f) => f !== fn)),
  };
  return { ...target, fire: (type) => { for (const fn of handlers.get(type) ?? []) fn(); }, waiting: (type) => (handlers.get(type) ?? []).length };
}

function withPage(run) {
  const win = page(), doc = Object.assign(page(), { hidden: false }), ctx = context({ state: 'suspended' });
  let allowed = false;
  ctx.resume = () => { if (allowed) ctx.become('running'); return Promise.resolve(); };
  ctx.suspend = () => { ctx.become('suspended'); return Promise.resolve(); };
  const keep = {};
  const globals = { addEventListener: win.addEventListener, removeEventListener: win.removeEventListener, document: doc, AudioContext: function () { return ctx; } };
  for (const [k, v] of Object.entries(globals)) { keep[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); }
  try { run({ win, doc, ctx, allow: (on) => { allowed = on; } }); } finally {
    for (const [k, d] of Object.entries(keep)) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
  }
}

test('on a phone the first tap starts the sound when the finger lifts', () => withPage(({ win, ctx, allow }) => {
  const sound = new Sound();
  sound.unlock(); // pointerdown: a touch is not yet permission to play
  assert.equal(ctx.state, 'suspended');
  sound.unlock();
  assert.equal(win.waiting('pointerup'), 1, 'it waits once, however often it is asked');
  allow(true);
  win.fire('pointerup');
  assert.equal(ctx.state, 'running');
  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) assert.equal(win.waiting(type), 0, type);
}));

test('a hidden tab stops the audio clock; coming back, or a tap after a phone call, starts it again', (t) => withPage(({ win, doc, ctx, allow }) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  allow(true);
  const sound = new Sound();
  sound.unlock();
  assert.equal(ctx.state, 'running');
  doc.hidden = true;
  doc.fire('visibilitychange');
  assert.equal(sound.master.gain.target, 0);
  t.mock.timers.tick(200);
  assert.equal(ctx.state, 'suspended');
  doc.hidden = false;
  doc.fire('visibilitychange');
  assert.equal(ctx.state, 'running');
  assert.equal(sound.master.gain.target, MIX.master);
  // The system takes the speaker for a call: nothing but a gesture may start it again.
  allow(false);
  ctx.become('interrupted');
  assert.equal(win.waiting('touchend'), 1);
  allow(true);
  win.fire('touchend');
  assert.equal(ctx.state, 'running');
  // With sound switched off, coming back to the tab must not turn it on.
  sound.setEnabled(false);
  doc.hidden = true; doc.fire('visibilitychange'); t.mock.timers.tick(200);
  doc.hidden = false; doc.fire('visibilitychange');
  assert.equal(sound.master.gain.target, 0);
}));

test('engines fire at the rate their cylinders and revs give, each class with its own character', () => {
  assert.ok(Math.abs(firingRate(VOICES.car, 3000) - 100) < 1e-9, 'a four at 3000 rpm: 100 a second');
  assert.ok(Math.abs(firingRate(VOICES.pickup, 3000) - 200) < 1e-9, 'an eight: 200');
  assert.equal(engineRpm(VOICES.truck, 0), VOICES.truck.idle);
  const share = (voice) => {
    const { fire, lump } = engineOrders(voice), power = (w) => w.real.reduce((s, v, i) => s + v * v + w.imag[i] ** 2, 0);
    const total = power(fire) + power(lump);
    assert.ok(Math.abs(Math.sqrt(total / 2) - 0.3) < 1e-3, 'every engine wave has the same power');
    return power(lump) / total;
  };
  const lumps = Object.fromEntries(Object.entries(VOICES).map(([k, v]) => [k, share(v)]));
  assert.ok(lumps.pickup > 0.08 && lumps.police > 0.08, 'a cross-plane eight burbles');
  assert.ok(lumps.rally > 0.3, 'an unequal boxer throbs');
  assert.ok(lumps.exotic < 0.01 && lumps.coupe < 0.01, 'a flat-plane eight and a straight six are even');
  assert.equal(voiceOf({ id: 'exotic:gt3rs', kind: 'coupe' }), VOICES.exotic);
  assert.equal(voiceOf({ id: 'park:7', kind: 'coupe' }), VOICES.coupe);
  assert.equal(voiceOf({ kind: 'suv', trackYaw: 0 }), VOICES.truck);
  const top = Object.values(VOICES).map((v) => Math.round(firingRate(v, v.red)));
  assert.equal(new Set(top).size, top.length, 'no two classes share a red line note');
});

test('tyres: louder with speed and by surface, and kerbs thump where hills do not', () => {
  const road = contact(SURFACE.ROAD), gravel = contact(SURFACE.ROAD, 'gravel'), concrete = contact(SURFACE.ROAD, 'concrete'), grass = contact(SURFACE.ROUGH);
  const doubling = 20 * Math.log10(rollLoudness(road, 17) / rollLoudness(road, 8.5));
  assert.ok(doubling > 8 && doubling < 12, `${doubling.toFixed(1)} dB for twice the speed`);
  const flatOut = rollLoudness(road, 45) / rollLoudness(road, 18);
  assert.ok(flatOut > 1.4 && flatOut < 2, 'past 40 mph they climb slowly enough for the engine to be heard over them');
  assert.equal(rollLoudness(gravel, 0), 0);
  assert.ok(rollLoudness(gravel, 8) > 1.5 * rollLoudness(road, 8) && gravel.grit > 3 * road.grit && rollLoudness(grass, 8) > rollLoudness(road, 8));
  assert.ok(concrete.joints && !road.joints && grass.scrub === 0);
  assert.equal(joltStrength(0.006, 25), 0, 'a fast crest');
  assert.ok(joltStrength(0.044, 6) > 0.5, 'a kerb');
  assert.ok(joltStrength(0.044, 1) < joltStrength(0.044, 6));
});

test('the ground under wheels and shoes follows the surveyed paving', () => {
  const paving = pavingIndex({ roads: [
    { surface: 'gravel', width: 6, pts: [[0, 0], [100, 0]] }, { surface: 'concrete', width: 8, pts: [[0, 40], [0, 200]] }, { surface: 'asphalt', width: 8, pts: [[200, 0], [300, 0]] },
  ] });
  assert.equal(paving.at(50, 2), 'gravel');
  assert.equal(paving.at(3, 150), 'concrete');
  assert.equal(paving.at(250, 0), null);
  assert.equal(paving.at(50, 9), null);
});

test('passing cars: tyres take over from the engine at speed, and every kind keeps its own engine', () => {
  const slow = passingCar('car', 3), fast = passingCar('car', 20);
  assert.ok(slow.engine > slow.tires && fast.tires > fast.engine);
  assert.ok(passingCar('truck', 14).tires > passingCar('car', 14).tires);
  assert.ok(passingCar('truck', 14).pitch < passingCar('pickup', 14).pitch);
  assert.ok(Number.isFinite(passingCar('unknown', NaN).pitch));
});

test('a held horn is one long note, not a string of beeps', () => {
  const ctx = context(), street = new StreetAudio(ctx, ctx.destination), car = { kind: 'car' };
  street.horn(car, null, false);
  const notes = ctx.count('osc');
  for (let i = 0; i < 4; i++) { ctx.currentTime += 0.29; street.horn(car, null, false); }
  assert.equal(ctx.count('osc'), notes, 'the same voice is held');
  assert.ok(ctx.made.find((n) => n.kind === 'osc').stopped > 1.5);
  ctx.currentTime += 2;
  street.horn(car, null, false);
  assert.equal(ctx.count('osc'), 2 * notes, 'and a new press starts a new one');
});

test('a bicycle rings a bell, a motorcycle has a horn', () => {
  const ctx = context(), street = new StreetAudio(ctx, ctx.destination), tones = () => ctx.made.filter((n) => n.kind === 'osc');
  street.horn({ kind: 'bicycle' }, null, false);
  assert.ok(tones().length === 3 && tones().every((n) => n.type === 'sine' && n.stopped < 1), 'it rings out by itself');
  street.horn({ kind: 'cruiser' }, null, false);
  assert.ok(tones().slice(3).length === 2 && tones().slice(3).every((n) => n.type === 'sawtooth'));
});

test('the train horn carries across town, softer and duller with distance', () => {
  let last = Infinity;
  for (const d of [10, 25, 100, 400, 1000, 2500]) { assert.ok(hornReach(d) <= last); last = hornReach(d); }
  assert.ok(hornReach(1000) > 0.04 && hornReach(1000) < 0.1);
  assert.ok(hornTone(1000) < 0.5 * hornTone(50));
});

test('the town by the clock: the courthouse strikes the hour by day, a game is on in the evening, coolers cycle', () => {
  const hour = (h) => ((h - 12 + 24) % 24) * 40 + 1;
  assert.deepEqual([7, 9, 12, 13, 18, 21].map((h) => clockAt(hour(h)).strokes), [7, 9, 12, 1, 6, 9]);
  for (const h of [22, 0, 3, 6]) assert.equal(clockAt(hour(h)).strokes, 0, `${h}:00`);
  assert.ok(ballGame({ time: hour(19) }) && !ballGame({ time: hour(14) }) && !ballGame({ time: hour(23) }));
  assert.ok(!ballGame({ time: hour(19), rain: 0.4 }) && !ballGame({ time: hour(19), snow: 0.5 }) && !ballGame(null));
  assert.ok(highwayLevel(5) <= 1 && highwayLevel(5) - highwayLevel(40) < 0.02, 'no louder than the roadside');
  assert.ok(highwayLevel(40) / highwayLevel(80) < 1.7 && highwayLevel(3000) > 0 && highwayLevel(Infinity) === 0);
  let on = 0;
  for (let t = 0; t < 2000; t++) if (condenserOn(12, 34, t, 0.6)) on++;
  assert.ok(on > 1000 && on < 1400, `${on / 20}% of the time`);
  assert.ok(!condenserOn(12, 34, 10, 0));
});

test('the town index finds the highway, the running cooler and the flag', () => {
  const index = townIndex({
    roads: [{ kind: 'trunk', pts: [[-500, 300], [500, 300]] }, { kind: 'residential', pts: [[0, 10], [9, 10]] }],
    buildings: [{ kind: 'house', door: [0, 0], poly: [[-5, 0], [5, 0], [5, 12], [-5, 12]] }, { id: 204437145, kind: 'civic', door: [100, 90], style: { planting: [{ kind: 'flagpole', out: 4 }] }, poly: [[90, 90], [110, 90], [110, 110], [90, 110]] }], zones: [],
  });
  assert.equal(index.highwayAt(0, 0), 300);
  assert.equal(index.unitNear(0, 16, () => true)[1], 12, 'behind the house, away from the door');
  assert.equal(index.unitNear(0, 16, () => false), null);
  assert.deepEqual(index.poleNear(100, 80), [100, 86], 'the flag stands out from the door');
  assert.equal(index.poles.length, 1, 'and only where one is drawn');
  assert.deepEqual(index.courthouse, [100, 100]);
});

test('rooms sound like what they are, and talk stops when someone is frightened', () => {
  const kinds = [[{ venue: 'diner' }, 'commercial', 'diner'], [{ venue: 'supercenter' }, 'commercial', 'market'], [{ venue: 'youth library' }, 'civic', 'quiet'], [{ venue: 'bowling alley' }, 'commercial', 'lanes'],
    [{}, 'house', 'home'], [{}, 'shed', 'shed'], [{}, 'industrial', 'works'], [{}, 'civic', 'office'], [{}, 'commercial', 'shop']];
  for (const [building, kind, want] of kinds) assert.equal(roomKind({ kind }, building), want);
  assert.equal(roomKind({ kind: 'commercial', nightclub: true }, {}), 'hall', 'clubs have their own music');
  assert.ok(talkLevel('diner', 8) > talkLevel('diner', 2) && talkLevel('diner', 0) === 0 && talkLevel('diner', 1) > 0 && talkLevel('shop', 1) === 0 && talkLevel('shop', 2) > 0 && talkLevel('home', 5) === 0);
  assert.equal(talkLevel('diner', 8, true), 0);
  const ctx = context(), asked = [];
  const rooms = new IndoorAudio(ctx, ctx.destination, (name) => { asked.push(name); return ctx.createBuffer(1, 800, 8000); }, { rng: () => 0.5 });
  rooms.enter({ kind: 'commercial' }, { venue: 'diner' });
  for (let t = 0; t < 30; t += 0.1) { ctx.currentTime = t; rooms.update({ people: 8 }); }
  assert.ok(asked.includes('murmur') && asked.includes('dishes') && rooms.voices.length <= 3);
  rooms.update(null);
  assert.equal(rooms.bus.gain.target, 0);
});

test('indoors the town is behind the wall, and going in or out sounds the door once', () => {
  const { sound, ctx } = ready();
  const world = { course: { buildings: [], zones: [] }, surfaceAt: () => SURFACE.ROUGH }, weather = { time: 60, night: 0 };
  const scene = { mode: 'interior', x: 0, z: 0, yaw: 0, weather, world, layout: { kind: 'commercial' }, building: { id: 5 }, depth: 10, people: 3 };
  const street = { x: 0, y: 1.5, z: 0, yaw: 0, groundY: 0, weather, world };
  sound.street(street, [], [], 3);
  const shots = () => sound.shots.length;
  sound.street(null); sound.around(scene);
  const door = shots();
  assert.ok(door > 0 && sound.desk.wall.frequency.target < 1000 && sound.ambience.bus.gain.target === 1);
  sound.street(null); sound.around(null); // paused
  assert.equal(sound.ambience.bus.gain.target, 0);
  sound.street(null); sound.around(scene);
  assert.equal(shots(), door, 'no second door after a pause');
  sound.street(street, [], [], 3);
  assert.ok(shots() > door && sound.desk.wall.frequency.target === MIX.open);
  ctx.currentTime = 9;
});

test('getting in starts the engine unless it is running or has just been hot-wired', () => {
  const { sound, ctx } = ready();
  const car = { kind: 'car', speed: 0, lat: 0 };
  sound.board(car, true);
  assert.ok(!sound.roadSound?.ignition, 'a car pulled from traffic is already running');
  sound.board(car);
  const { ignition } = sound.roadSound;
  assert.equal(ignition.vehicle, car);
  sound.drive(car, 0, SURFACE.ROAD);
  assert.equal(sound.roadSound.engine.level.gain.target, 0, 'silent while the starter turns');
  ctx.currentTime = ignition.at + 0.3;
  sound.drive(car, 0, SURFACE.ROAD);
  assert.ok(sound.roadSound.engine.level.gain.target > 0.05);
  const caught = sound.roadSound.pulse.frequency.target;
  ctx.currentTime += 1.5;
  sound.drive(car, 0, SURFACE.ROAD);
  assert.ok(sound.roadSound.pulse.frequency.target < caught - 8, 'it flares, then settles to idle');
  const theft = new TheftSound({ game: { sound }, camera: { position: { x: 0, y: 0, z: 0 } } }), other = { ...car };
  theft.catchEngine(0, 0);
  sound.board(other);
  assert.ok(sound.roadSound.ignition?.vehicle !== other, 'the theft has started it');
  sound.leave(car);
  assert.equal(sound.roadSound.vehicle, null);
});

test('every kind of vehicle can be driven, left and entered again without a bad number', () => {
  const { sound, ctx } = ready();
  for (const kind of ['car', 'suv', 'pickup', 'truck', 'police', 'coupe', 'roadster', 'rally', 'cart', 'heli', 'boat', 'plane', 'jet', 'cruiser', 'dirtbike', 'sportbike', 'standard', 'mountainbike', 'bicycle']) {
    const v = { id: kind, kind, speed: 12, lat: 1, rotor: 1, x: 0, z: 0 };
    for (let i = 0; i < 4; i++) { ctx.currentTime += 0.1; sound.drive(v, i / 3, SURFACE.ROAD, i === 3, i === 1, 0.5); }
    sound.leave(v); // Param throws on NaN: leaving a helicopter once did
    assert.equal(sound.roadSound.vehicle, null, kind);
    ctx.currentTime += 2;
  }
  for (const prop of [true, false]) {
    const craft = sound.air({ prop });
    craft.update({ engine: 1, power: 0.8, speed: 30, altitude: 20, view: 0 });
    craft.stop();
  }
});

test('a new surface under foot is worked out one step at a time', () => {
  const { sound, ctx } = ready();
  sound.footfall(SURFACE.ROAD, 3, 0);
  const { buffer } = ctx.made.find((n) => n.kind === 'source'), pcm = buffer.getChannelData(0), quarter = pcm.length / 4;
  const filled = () => [0, 1, 2, 3].filter((k) => pcm.subarray(k * quarter, (k + 1) * quarter).some((v) => v !== 0)).length;
  assert.equal(filled(), 1);
  for (let i = 0; i < 40; i++) sound.footfall(SURFACE.ROAD, 3, i % 2);
  assert.equal(filled(), 4);
});

test('the indicator relay ticks with the lamps and only then', () => {
  const { sound } = ready();
  sound.drive({ kind: 'car', speed: 0, lat: 0 }, 0, SURFACE.ROAD);
  const heard = [];
  sound.noise = () => heard.push(1); sound.tone = () => {};
  for (const [side, lit] of [[0, true], [0, false], [0, true]]) sound.signals(side, lit);
  assert.equal(heard.length, 0);
  for (const lit of [true, true, false, false, true]) sound.signals(1, lit);
  assert.equal(heard.length, 3);
});
