// The game's on-screen design: weapon wheel order and stats, and the theme.
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { CATEGORIES, WEAPONS } from '../../public/golf/js/combat.js';
import { CATEGORY_LABELS, sectorPath, weaponStats } from '../../public/golf/js/combat-arms-view.js';
import { CATEGORY_ICONS } from '../../public/golf/js/gta-icons.js';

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
