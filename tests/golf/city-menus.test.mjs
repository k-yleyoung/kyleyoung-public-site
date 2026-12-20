import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { Roam } from '../../public/golf/js/roam.js';
import { Sound } from '../../public/golf/js/audio.js';
import { Game, migrateMute } from '../../public/golf/js/game.js';
import { CarRadio } from '../../public/golf/js/town-radio.js';
import { PhoneSystem } from '../../public/golf/js/phone-system.js';
import { SURFACE } from '../../public/golf/js/config.js';

const source = name => readFileSync(new URL('../../public/golf/js/' + name, import.meta.url), 'utf8');

function storage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { data, getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, String(v)), removeItem: k => data.delete(k) };
}

function pausable() {
  const shown = [], opened = [];
  const roam = Object.assign(Object.create(Roam.prototype), {
    paused: false, player: { mode: 'foot', heading: 1 }, tier: 'medium', sky: 'auto', comfort: {}, device: 'pad',
    game: { settings: { sound: false } },
    town: { atlas: { active: false, open: () => opened.push('map') }, radioCar: () => false, objective: () => null, close() {} },
    input: { unlock() {}, touch: false, surface: { focus() {} } },
    neighbor: { cancel() {}, favorites: () => null },
    hud: { showPause: options => shown.push(options), close: () => shown.push('closed') },
    focusXZ: () => [0, 0], myVehicle: () => null, circuitObjective: () => null, firstTeeObjective: () => null,
  });
  return { roam, shown, opened };
}

test('Esc, P, Start, the touch Pause button and losing the pointer open the City menu, not the map', () => {
  const { roam, shown, opened } = pausable();
  roam.setPaused(true); // hud 'pause', the pointer-lock handler and the intent's pause all come here
  assert.equal(roam.paused, true);
  assert.deepEqual(opened, []);
  assert.equal(shown.length, 1);
  assert.equal(shown[0].sound, false);
  assert.equal(shown[0].heading, 1);
  roam.setPaused(false);
  assert.deepEqual(shown.slice(1), ['closed']);
  const roamSource = source('roam.js');
  assert.doesNotMatch(roamSource, /fullMenu|atlas\.open\(\); if \(atlas\.active\) return/);
  assert.doesNotMatch(source('city-atlas.js'), /r\.local\.spot/);
  assert.doesNotMatch(source('local-menu.js'), /Teleport|KeyY|startGolf|setInterval|Show airport/);
});

test('the City menu Settings tab has one Sound switch, wired to the game and remembered as golf.sound', () => {
  const hud = source('hud-roam.js');
  assert.match(hud, /text: 'Sound' \}\),\s*h\('input', \{ type: 'checkbox', checked: sound, onchange: e => this\.emit\('sound', e\.target\.checked\)/);
  assert.doesNotMatch(hud, /local-mute|isMuted|Mute all sound|Night mode|cta\.night/);
  assert.match(source('roam.js'), /hud\.on\('sound', on => this\.game\.setSound\(on\)\)/);
  globalThis.localStorage = storage();
  const switched = [];
  const game = { settings: { sound: true }, sound: { setEnabled: on => switched.push(on) } };
  Game.prototype.setSound.call(game, false);
  assert.equal(game.settings.sound, false);
  assert.deepEqual(switched, [false]);
  assert.equal(localStorage.getItem('golf.sound'), 'false');
  delete globalThis.localStorage;
});

test('an old cta.mute=1 becomes golf.sound=false once and the old key is gone', () => {
  globalThis.localStorage = storage({ 'cta.mute': '1' });
  migrateMute();
  assert.equal(localStorage.getItem('golf.sound'), 'false');
  assert.equal(localStorage.getItem('cta.mute'), null);
  localStorage.setItem('golf.sound', 'true');
  migrateMute();
  assert.equal(localStorage.getItem('golf.sound'), 'true');
  globalThis.localStorage = storage({ 'cta.mute': '0' });
  migrateMute();
  assert.equal(localStorage.getItem('golf.sound'), null);
  assert.equal(localStorage.getItem('cta.mute'), null);
  delete globalThis.localStorage;
});

test('the Sound switch also silences the car radio and the tape deck players', () => {
  const listeners = { addEventListener() {} };
  globalThis.document = { hidden: false, ...listeners };
  globalThis.window = listeners;
  globalThis.Audio = class { paused = true; muted = false; addEventListener() {} play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } };
  try {
    const sound = new Sound();
    const radio = new CarRadio(sound);
    radio.sync('county', true);
    assert.equal(radio.audio.muted, false);
    const tape = sound.attachMedia(new Audio());
    sound.setEnabled(false);
    assert.equal(radio.audio.muted, true);
    assert.equal(tape.muted, true);
    const late = sound.attachMedia(new Audio()); // a deck opened while the sound is off starts muted
    assert.equal(late.muted, true);
    sound.detachMedia(tape);
    sound.setEnabled(true);
    assert.equal(radio.audio.muted, false);
    assert.equal(late.muted, false);
    assert.equal(tape.muted, true);
    assert.match(source('town-tape-view.js'), /sound\.attachMedia\(audio\)/);
  } finally {
    delete globalThis.document; delete globalThis.window; delete globalThis.Audio;
  }
});

test('footsteps play again and the game keeps its own sky choice', () => {
  const steps = [];
  const roam = Object.assign(Object.create(Roam.prototype), {
    avatar: { onGround: true, swimming: false, x: 0, z: 0, vx: 1.4, vz: 0 },
    game: { sound: { footfall: (...args) => steps.push(args) } },
    world: { streetSurfaceAt: () => SURFACE.ROAD, surfaceAt: () => SURFACE.ROAD },
  });
  roam.playFootfall(0, true);
  roam.playFootfall(1, true, true);
  assert.deepEqual(steps.map(s => s[0]), [SURFACE.ROAD, SURFACE.BUILDING]);
  assert.doesNotMatch(source('roam.js'), /cta\.footsteps|cta\.night/);
});

test('the map books Grand River Cab to the chosen place, with the fare, or says why it cannot', () => {
  const booked = [];
  const phone = Object.assign(Object.create(PhoneSystem.prototype), {
    r: { player: { x: 0, z: 0 } }, reason: '',
    taxiReason() { return this.reason; },
    cab: { book: dest => { booked.push(dest); return { ok: true, eta: 50, message: 'A cab is 1 minute away.' }; } },
  });
  const ok = phone.bookCab({ name: 'Simpson Park', pos: [300, 400] });
  assert.equal(ok.ok, true);
  assert.match(ok.message, /^A cab is 1 minute away\. About \$\d+(\.\d\d)? to Simpson Park on the meter/);
  assert.deepEqual(booked, [{ name: 'Simpson Park', pos: [300, 400] }]);
  phone.reason = 'Grand River Cab. Park and step out, and we’ll come get you.';
  assert.deepEqual(phone.bookCab({ name: 'x', pos: [1, 1] }), { ok: false, reason: true, message: phone.reason });
  assert.equal(booked.length, 1);
  const atlas = source('city-atlas.js');
  assert.match(atlas, /t\.r\.phone\.bookCab\(\{ name: point \? 'your pin' : sel\.name, pos: sel\.pos \}\)/);
  assert.match(atlas, /'Call a cab here'/);
});

test('the .city-shortcuts bar and Brett\'s menu modules are gone', () => {
  const css = readFileSync(new URL('../../public/golf/golf.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /city-shortcuts|city-destinations/);
  for (const gone of ['local-mute.js', 'local-hoops.js', 'local-fairways.js', 'local-planes.js', 'local-airport.js', 'local-gps.js'])
    assert.throws(() => source(gone), /ENOENT/);
});

test('the Controls guide lists Brett\'s keyboard keys for his gun, inventory, smoke and fire', async () => {
  const { KEYS } = await import('../../public/golf/js/local-crime.js');
  const guide = source('hud-roam.js').match(/const CITY_CONTROLS = \[([\s\S]*?)\n\];/)[1];
  const shown = { KeyU: "'U / ", KeyI: "'I'", Semicolon: '; (semicolon)', Backquote: '` (backtick)', Period: '. (period)' };
  assert.deepEqual(Object.values(KEYS).sort(), Object.keys(shown).sort());
  for (const code of Object.values(KEYS)) assert.ok(guide.includes(shown[code]), code);
  for (const text of ['Draw or holster your gun / next gun', 'Inventory / smoke', 'Light a fire']) assert.ok(guide.includes(text), text);
});
