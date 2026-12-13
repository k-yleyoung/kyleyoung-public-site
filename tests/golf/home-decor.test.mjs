import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { layoutFor, interiorEnv } from '../../public/golf/js/interiors.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';
import { LISTINGS } from '../../public/golf/js/home-listings.js';
import { furnishHome } from '../../public/golf/js/home-life.js';
import { decorateHome } from '../../public/golf/js/home-decor.js';
import {
  STYLES, DEFAULT_STYLE, WALL_PAINTS, FLOORINGS, GARAGE_FLOORS, DECOR_PRICES, readDecor, decorCost, finishFor, styleOf,
} from '../../public/golf/js/home-style.js';
import { HOME_TYPES } from '../../public/golf/js/home-listings.js';
import { HomeStore } from '../../public/golf/js/home-store.js';

const url = new URL('../../public/golf/data2/', import.meta.url);
const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };

test('every home type has a fitting furniture style, and saved decor is validated', () => {
  for (const type of Object.keys(HOME_TYPES)) assert.ok(STYLES[DEFAULT_STYLE[type]], type);
  assert.equal(styleOf('victorian', null), 'traditional');
  assert.equal(styleOf('trailer', { style: 'modern' }), 'modern');
  assert.deepEqual(readDecor({ style: 'nope', wall: 99, floor: -1, garageFloor: 1.5 }), { style: null, wall: null, floor: null, garageFloor: null });
  assert.deepEqual(readDecor({ style: 'rustic', wall: 2, floor: 0, garageFloor: 3 }), { style: 'rustic', wall: 2, floor: 0, garageFloor: 3 });
});

test('decor costs only what changes, and finishes carry paint, floors and the style', () => {
  assert.equal(decorCost(null, { wall: 1 }).total, DECOR_PRICES.wall);
  assert.equal(decorCost({ wall: 1 }, { wall: 1 }).total, 0);
  assert.equal(decorCost({ wall: 1 }, { wall: 2, floor: 3, style: 'modern', garageFloor: 2 }).total,
    DECOR_PRICES.wall + DECOR_PRICES.floor + STYLES.modern.price + DECOR_PRICES.garageFloor);
  const f = finishFor('bungalow', { wall: 3, floor: 4 });
  assert.deepEqual(f.walls, [WALL_PAINTS[3].value]);
  assert.deepEqual(f.floors.living, FLOORINGS[4].living);
  assert.equal(f.kitchen[0], STYLES.craftsman.cabinet);
  const plain = finishFor('upscale', null);
  assert.equal(plain.walls, null, 'the house keeps its own walls until painted');
  assert.equal(plain.seating, STYLES.modern.fabric);
  assert.ok(GARAGE_FLOORS.length >= 4 && GARAGE_FLOORS[0].finish === 0);
});

test('the home store keeps decor and businesses beside older saves', () => {
  const storage = memory();
  storage.setItem('cta.homes.v1', JSON.stringify({ version: 1, owned: ['home:871'], spawn: null, stash: {}, door: {}, slept: 0, migrated: true }));
  const store = new HomeStore(storage);
  assert.deepEqual(store.decor('home:871'), { style: null, wall: null, floor: null, garageFloor: null });
  assert.equal(store.setDecor('home:871', { style: 'modern', wall: 4 }), true);
  assert.equal(store.setDecor('home:285', { wall: 1 }), false, 'only owned homes');
  assert.equal(new HomeStore(storage).decor('home:871').style, 'modern');
  assert.equal(store.addBusiness('biz:6309284', 5), true);
  assert.equal(store.addBusiness('biz:6309284', 6), false);
  assert.equal(store.updateBusiness('biz:6309284', () => ({ cash: 40, carry: 0.5 })), true);
  const again = new HomeStore(storage);
  assert.deepEqual(again.business('biz:6309284'), { cash: 40, carry: 0.5, bought: 5 });
  assert.equal(again.owns('home:871'), true);
});

test('owned homes look lived-in: decor, lamps and furniture that does not block the way', async () => {
  const world = await loadCityWorld(url.href, null, async (p) => new Response(await readFile(new URL(p))));
  let checked = 0;
  for (const entry of LISTINGS) {
    if (entry.type === 'loft') continue;
    const b = world.course.buildings.find((x) => x.id === entry.building);
    const layout = furnishHome(layoutFor(b, b.id >>> 0));
    layout.homeFinish = finishFor(entry.type, { wall: 2, floor: 1 });
    const group = buildInterior(layout);
    const before = layout.props.length;
    const env = interiorEnv(layout);
    const tight = new Set(layout.homeSpots.filter((s) => env.blocked(s.x, s.z, 0.2)).map((s) => s.id)); // a narrow trailer bedroom
    const decor = decorateHome({ layout, group }, { styleId: styleOf(entry.type, null), seed: b.id });
    assert.ok(decor.lights >= 1 && decor.lights <= 3, 'one to three lamps light the rooms: ' + decor.lights);
    const mesh = decor.group.getObjectByName('home-decor');
    assert.ok(mesh.geometry.attributes.position.count > 2000, 'real clutter, not a token prop: ' + entry.building + ' ' + mesh.geometry.attributes.position.count);
    // New furniture never covers the safehouse spots or the way in, and every spot is still reachable.
    for (const s of layout.homeSpots) if (!tight.has(s.id)) assert.equal(env.blocked(s.x, s.z, 0.2), false, entry.building + ' ' + s.id);
    const [ex, ez] = layout.entry;
    assert.equal(env.blocked(ex, ez, 0.25), false, 'entry clear ' + entry.building);
    assert.ok(layout.props.length >= before);
    decor.setNight(1);
    assert.equal(decor.group.getObjectByName('home-lamps').visible, true);
    decor.setNight(0);
    assert.equal(decor.group.getObjectByName('home-lamps').visible, false);
    disposeInterior(group);
    checked++;
  }
  assert.ok(checked >= 20, 'checked ' + checked);
});

test('every living room gets a lamp, even when the sofa has a chair and the TV beside it', async () => {
  const world = await loadCityWorld(url.href, null, async (p) => new Response(await readFile(new URL(p))));
  for (const entry of LISTINGS) {
    if (entry.type === 'loft') continue;
    const b = world.course.buildings.find((x) => x.id === entry.building);
    const layout = furnishHome(layoutFor(b, b.id >>> 0));
    const living = layout.rooms.filter((r) => r.name === 'living room');
    if (!living.length) continue;
    const decor = decorateHome({ layout, group: buildInterior(layout) }, { styleId: 'midcentury', seed: b.id });
    const lit = decor.group.children.filter((c) => c.isPointLight).some((l) => living.some((r) => Math.abs(l.position.x - r.x) <= r.w / 2 && Math.abs(l.position.z - r.z) <= r.d / 2));
    assert.ok(lit, 'a lamp lights the living room of ' + entry.building);
  }
});
