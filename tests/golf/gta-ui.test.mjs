// The game's on-screen design: weapon wheel order and stats, and the theme.
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { CATEGORIES, WEAPONS } from '../../public/golf/js/combat.js';
import { CATEGORY_LABELS, sectorPath, weaponStats } from '../../public/golf/js/combat-arms-view.js';
import { CATEGORY_ICONS } from '../../public/golf/js/gta-icons.js';
import { MAP_PX, Radar } from '../../public/golf/js/roam-map.js';
import { RoamHud, setText, steady } from '../../public/golf/js/hud-roam.js';
import { WheelState } from '../../public/golf/js/combat-wheel.js';
import { CombatArms } from '../../public/golf/js/combat-arms.js';
import { newLoadout } from '../../public/golf/js/roam-combat.js';
import { PhoneView } from '../../public/golf/js/phone-view.js';
import { PhoneSystem } from '../../public/golf/js/phone-system.js';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const has = (path) => existsSync(new URL(path, root));

test('weapon wheel runs in GTA V order clockwise from the top with icons for all eight slots', () => {
  assert.deepEqual([...CATEGORIES], ['handgun', 'smg', 'rifle', 'sniper', 'melee', 'shotgun', 'special', 'thrown']);
  for (const cat of CATEGORIES) {
    assert.ok(CATEGORY_LABELS[cat], `${cat} label`);
    assert.ok(CATEGORY_ICONS[cat]?.length, `${cat} silhouette`);
  }
  const paths = CATEGORIES.map((_, i) => sectorPath(i));
  assert.equal(new Set(paths).size, 8, 'eight distinct wedges');
  assert.ok(paths[0].startsWith('M') && paths[0].includes('A252 252') && paths[0].endsWith('Z'), 'closed ring wedge');
});

test('wheel stat bars are normalised per weapon and empty for kit items', () => {
  const rifle = weaponStats('rifle');
  assert.ok(rifle && Object.values(rifle).every((v) => v > 0 && v <= 1));
  assert.ok(weaponStats('sniper').range > weaponStats('pistol').range);
  assert.equal(weaponStats('molotov'), null);
  for (const id of Object.keys(WEAPONS)) {
    if (WEAPONS[id].melee) continue;
    assert.ok(weaponStats(id), `${id} stats`);
  }
});

test('the theme is loaded, styles every new screen and ships no other game\'s fonts or pictures', () => {
  const html = read('public/golf/index.html');
  assert.match(html, /<body class="gta-ui">/);
  assert.match(html, /\/js\/gta-ui\.css/, 'in js/, which every release step already copies');
  const css = read('public/golf/js/gta-ui.css');
  for (const selector of ['.gta-pause', '.gta-tabs', '.gta-station', '.gta-radio', '.gta-map', '.ph-device', '.pz-outcome']) assert.ok(css.includes(selector), selector);
  assert.doesNotMatch(css, /@font-face|url\(/, 'only fonts the device already has');
  assert.ok(!has('public/golf/fonts'), 'no font files');
});

/** A canvas that only counts: every drawing call by name, and what was copied from where. */
function counter() {
  const calls = {}, copied = [];
  const canvas = (width, height) => {
    const c = { width, height };
    const g = new Proxy({ canvas: c, measureText: (t) => ({ width: t.length * 6 }) }, {
      get: (o, k) => o[k] ?? ((...a) => { calls[k] = (calls[k] ?? 0) + 1; if (k === 'drawImage') copied.push(a[0]); }),
      set: (o, k, v) => { o[k] = v; return true; },
    });
    c.getContext = () => g;
    return c;
  };
  return { calls, copied, canvas };
}
const radar = () => {
  const n = counter(), base = { width: Math.ceil(4000 * MAP_PX), height: Math.ceil(4000 * MAP_PX), looks: 0, draw() { this.looks += 1; } }; // map-sheet.js
  const r = new Radar(base, { minX: 0, minZ: 0, maxX: 4000, maxZ: 4000 }, { makeCanvas: n.canvas, makePath: () => ({ moveTo() {}, lineTo() {} }) });
  const screen = n.canvas(1, 1), marks = [{ kind: 'golf', pos: [2050, 2000] }, { kind: 'place', pos: [2600, 2100], colour: '#fff', mark: 'A' }];
  const tick = (x, z, yaw = 0, radius = 150) => r.draw(screen, marks, [{ text: 'Simpson Park', pos: [2040, 2040] }], x, z, yaw, yaw, radius, null, null, undefined, [232, 148]);
  return { r, base, tick, ...n };
};

test('the radar copies still parts drawn once: ten seconds on foot read the big map a few times, not a hundred', () => {
  const { r, base, tick, calls } = radar();
  tick(2000, 2000);
  const sprites = r.drawn.sprites, words = calls.strokeText;
  for (let i = 1; i <= 100; i++) tick(2000 + i * .7, 2000, i * .05); // 7 m a second, ten times a second, turning
  assert.ok(base.looks >= 1 && base.looks <= 2, 'the ground tile covers the walk');
  assert.ok(r.drawn.sprites - sprites <= 4, 'frame, arrow, names and markers are kept');
  assert.ok(calls.strokeText - words <= 1, 'a name is lettered once');
});

test('the ground tile always covers the radar, at the edge of the city and at any speed', () => {
  const { r, tick } = radar();
  for (let i = 0; i < 400; i++) {
    const x = 4000 * Math.abs(Math.sin(i * .031)), z = 4000 * Math.abs(Math.cos(i * .017)), radius = 170 + 250 * Math.abs(Math.sin(i * .3));
    tick(x, z, i * .4, radius);
    const k = 74 / radius, need = Math.hypot(232, 148) / 2 / k;
    assert.ok(Math.max(Math.abs(x - r.tile.x), Math.abs(z - r.tile.z)) + need <= r.tile.half + 1e-6, `covered at ${i}`);
    assert.ok(r.tile.scale === MAP_PX || r.tile.scale >= k * .95, `sharp enough at ${i}`);
    assert.ok(r.tile.side <= 1100, 'a small picture');
  }
});

test('the HUD writes to the page only when a value is new', () => {
  let writes = 0;
  const node = () => ({ hidden: false, textContent: '', style: new Proxy({ setProperty: () => { writes += 1; } }, { set: (o, k, v) => { writes += 1; o[k] = v; return true; } }),
    dataset: {}, setAttribute: () => { writes += 1; }, getAttribute: () => null, replaceChildren: () => { writes += 1; }, classList: { toggle: () => { writes += 1; } } });
  const hud = Object.create(RoamHud.prototype);
  for (const k of ['health', 'healthFill', 'heat', 'heatMeter', 'heatStatus', 'heatTimer', 'arrestMeter', 'arrestFill', 'fade', 'speed', 'weapon', 'equipmentButton', 'weaponName', 'weaponAmmo', 'weaponIcon', 'clipFill']) hud[k] = node();
  hud.pips = [node(), node(), node(), node(), node()];
  const frame = () => {
    hud.setHealth(80);
    hud.setHeat(3, true, 'pursuit', .2, 0);
    hud.setFade(0);
    hud.setSpeed('30 mph');
    hud.setWeapon({ show: true, selectable: true, label: 'Pistol', clip: 5, clipMax: 12, reserve: 40, reload: 0, reloading: false, holstered: true, restricted: false });
  };
  // The ammo needs elements: stand in for them.
  globalThis.document = { createElement: node };
  try { frame(); } finally { delete globalThis.document; }
  assert.ok(writes > 5, 'the first frame fills the page in');
  writes = 0;
  for (let i = 0; i < 60; i++) frame();
  assert.equal(writes, 0);
  hud.setHeat(4, true, 'pursuit', .2, 0);
  assert.ok(writes > 0, 'a fourth star is drawn');
});

test('nothing on screen makes the browser filter or blur the running city', () => {
  const css = read('public/golf/js/gta-ui.css');
  assert.doesNotMatch(css, /backdrop-filter: (?!none)/);
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/loading-art/.test(selector)) continue; // a still picture, before the city is drawn
    assert.doesNotMatch(body, /(?<![-\w])filter:/, selector.trim());
  }
  assert.doesNotMatch(read('public/golf/js/combat-arms-view.js'), /filter:drop-shadow/);
  assert.match(css, /@keyframes gta-seen \{ to \{ opacity/, 'wanted stars fade, which needs no painting');
});

test('text is 12 px or more and follows the browser\'s text size; touch controls are 44 px', () => {
  const css = read('public/golf/js/gta-ui.css');
  for (const [, value] of css.matchAll(/(?<![\w-])font(?:-size)?:\s*([^;}]+)/g)) {
    assert.doesNotMatch(value, /\dpx/, value);
    for (const [, size] of value.matchAll(/(?<![\w.])(\d*\.?\d+)rem/g)) assert.ok(Number(size) >= .75, value);
  }
  assert.match(css, /\.touch :is\(\.btn, [^{]*\) \{ min-height: 44px; \}/);
  assert.doesNotMatch(css, /outline: none/, 'the focus ring is never switched off');
});

test('the phone\'s round button is its Home button and goes away with the phone', () => {
  const css = read('public/golf/js/gta-ui.css'), view = read('public/golf/js/phone-view.js');
  assert.doesNotMatch(css, /ph-holder::(before|after)/, 'nothing is drawn on the holder, which stays on screen');
  assert.match(view, /class: 'ph-device'[^\n]*this\.screen, this\.homebar\)/);
});

test('the pause menu shows the player\'s own name', () => {
  const hud = read('public/golf/js/hud-roam.js');
  assert.doesNotMatch(hud, /text: 'Kyle'|text: 'K'/);
  assert.match(hud, /const player = String\(name \|\| 'Guest'\)/);
  assert.match(read('public/golf/js/roam.js'), /name: this\.player\.name, online: this\.net\?\.online/);
});

test('the weapon wheel opens on Q with empty hands, and the hint and the Controls page name the same key', () => {
  const shown = [];
  const arms = Object.assign(Object.create(CombatArms.prototype), { wheel: new WheelState(), openedBy: null, sources: [], qHold: 0, lbHold: 0, scope: { on: 0 },
    view: { showWheel: (w, open, by) => shown.push([open, by]) }, roam: { player: { mode: 'foot' }, loadout: newLoadout(), hud: {} } });
  const q = new Set(['KeyQ']);
  for (let i = 0; i < 20; i++) arms.wheelFrame({}, { keys: q, dt: 1 / 60 });
  assert.equal(arms.wheel.open, true, 'held, with only fists');
  assert.deepEqual(shown[0], [true, 'key']);
  arms.wheelFrame({}, { keys: new Set(), dt: 1 / 60 });
  assert.equal(arms.wheel.open, false, 'let go');
  assert.match(read('public/golf/js/combat-arms-view.js'), /by === 'key' \? \[\['Q', 'Release to select'\]/);
  const guide = read('public/golf/js/hud-roam.js').match(/const CITY_CONTROLS = \[([\s\S]*?)\n\];/)[1];
  assert.match(guide, /\['Weapon wheel[^']*', 'Hold Q,[^']*', 'Hold LB,[^']*', 'Tap Gear/);
});

test('changing numbers keep their text node, and far distances move in steps of ten', () => {
  const node = { nodeType: 3, data: '25', nextSibling: null };
  const el = { firstChild: node, get textContent() { return node.data; }, set textContent(v) { throw new Error('a new text node for ' + v); } };
  setText(el, '26');
  assert.equal(node.data, '26');
  assert.deepEqual(['617 m', '999 m', '100 m', '99 m', '1.2 km', '45 s', 'Now', ''].map(steady), ['620 m', '990 m', '100 m', '99 m', '1.2 km', '45 s', 'Now', '']);
});

test('a phone drawn small sets its small print larger, never under 12 px at 720 px high', () => {
  const window0 = { innerHeight: globalThis.innerHeight, innerWidth: globalThis.innerWidth, document: globalThis.document };
  try {
    for (const [innerWidth, innerHeight, touch] of [[1280, 720, false], [1920, 1080, false], [844, 390, true], [390, 844, true]]) {
      Object.assign(globalThis, { innerWidth, innerHeight, document: { body: { classList: { contains: () => touch, toggle() {} }, style: { setProperty() {} } } } });
      const vars = {}, view = { el: { style: { setProperty: (k, v) => { vars[k] = +v; } }, classList: { toggle() {} } }, holder: { style: {} }, makeRoom: PhoneView.prototype.makeRoom, place() {} };
      PhoneView.prototype.fit.call(view);
      assert.ok(12 * vars['--ph-grow'] * view.scale >= 12, `${innerWidth}x${innerHeight}: ${12 * vars['--ph-grow'] * view.scale}`);
    }
  } finally { Object.assign(globalThis, window0); }
});

test('Appearance, Light still gives the phone pale pages, and Automatic does not', () => {
  for (const [appearance, lit] of [['light', true], ['auto', false], ['dark', false]]) {
    const on = new Set(), page = { matches: () => false, querySelector: () => null, classList: { add: (c) => on.add(c), contains: (c) => on.has(c), toggle: (c, v) => (v ? on.add(c) : on.delete(c)) } };
    PhoneSystem.prototype.render.call({ stack: [{ id: 'settings', build: () => page }], view: { show() {} }, prefs: { appearance }, dark: PhoneSystem.prototype.dark, r: {} });
    assert.equal(on.has('ph-lit'), lit, appearance);
    assert.equal(on.has('ph-dark'), appearance === 'dark', appearance);
  }
});

test("the city's banner stands clear of the open phone, or waits when a touch screen has no room", () => {
  const before = { innerHeight: globalThis.innerHeight, innerWidth: globalThis.innerWidth, document: globalThis.document, getComputedStyle: globalThis.getComputedStyle };
  const fit = (innerWidth, innerHeight, { touch = false, held = false, safe = {} } = {}) => {
    const out = { above: null }, holder = { style: {} };
    Object.assign(globalThis, { innerWidth, innerHeight, getComputedStyle: () => ({ getPropertyValue: (k) => (safe[k.slice(-1)] ?? 0) + 'px' }),
      document: { body: { classList: { contains: () => touch, toggle: (c, v) => { if (c === 'ph-above') out.above = v; } }, style: { setProperty: (k, v) => { out.beside = parseFloat(v); } } } } });
    const view = { firstPerson: held, el: { style: { setProperty() {} }, classList: { toggle() {} } }, holder, makeRoom: PhoneView.prototype.makeRoom, place() {} };
    PhoneView.prototype.fit.call(view);
    return { ...out, scale: view.scale, right: parseFloat(holder.style.right) || 26 };
  };
  try {
    for (const [w, tall] of [[1000, 700], [1280, 720], [1280, 760], [1440, 900], [1920, 1080]]) for (const held of [false, true]) {
      const { beside, scale, right } = fit(w, tall, { held });
      const lean = held ? Math.sin(4 * Math.PI / 180) * 640 * scale : 0; // held in the hand the phone leans four degrees
      const phoneLeft = w - right - 300 * scale - lean;
      // golf.css: left = max(384, min(50vw - 320, 100vw - 640 - open)), width = min(640, 100vw - 384 - open)
      const left = Math.max(384, Math.min(w / 2 - 320, w - 640 - beside)), end = left + Math.min(640, w - 384 - beside);
      assert.ok(end <= phoneLeft - 8, `${w}x${tall}${held ? ' held' : ''}: banner to ${end}, phone from ${phoneLeft}`);
      assert.ok(end - left >= 100, `${w}x${tall}${held ? ' held' : ''}: ${end - left} px wide`);
    }
    const above = (w, tall, safe) => fit(w, tall, { touch: true, safe }).above;
    assert.equal(above(390, 664), true, 'a phone upright in the browser');
    assert.equal(above(820, 1180, { t: 24, b: 20 }), true, 'a tablet upright');
    assert.equal(above(390, 844, { t: 47, b: 34 }), false, 'full screen under a camera island: no room');
    assert.equal(above(844, 390, { l: 47, r: 47, b: 21 }), false, 'sideways the phone fills the height');
  } finally { Object.assign(globalThis, before); }
  assert.match(read('public/golf/golf.css'), /body\.ph-out:not\(\.touch\) \{ --ph-open: var\(--ph-beside\); \}/);
});
