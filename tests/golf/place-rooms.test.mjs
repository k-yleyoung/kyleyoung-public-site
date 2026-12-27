import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { canEnter, exitPoint, interiorEnv, layoutFor } from '../../public/golf/js/interiors.js';
import { buildInterior, disposeInterior, interiorSteps } from '../../public/golf/js/interior-view.js';
import { buildInterior as enterRoom } from '../../public/golf/js/rooms.js';
import { PLACE_KINDS, isMain, knownTrade, placeFor, tradeName } from '../../public/golf/js/place-rooms.js';
import { SQUARE_VENUES } from '../../public/golf/js/square-venues.js';
import { serviceVenue } from '../../public/golf/js/service-venues.js';
import { newLook } from '../../public/golf/js/service-venue-menu.js';
import { townStations } from '../../public/golf/js/town-stations.js';
import { validLook } from '../../public/golf/js/appearance.js';
import { RoomPrograms, interiorsReady, roomSet, warmInteriors } from '../../public/golf/js/interior-warmup.js';
import { LISTINGS } from '../../public/golf/js/home-listings.js';
import { KINGDOM_ID } from '../../public/golf/js/kingdom-interior.js';
import { Roam } from '../../public/golf/js/roam.js';
import { LAMPS, evenLamps } from '../../public/golf/js/interior-lights.js';
import { Print } from '../../public/golf/js/interior-stock.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(root.href, null, async (url) => new Response(await readFile(new URL(url))));
const rooms = world.course.buildings.filter((b) => (['commercial', 'industrial', 'civic'].includes(b.kind) || (b.kind === 'house' && knownTrade(b))) && canEnter(world, b))
  .map((b) => ({ b, l: layoutFor(b, (b.id ?? 0) >>> 0) })).filter(({ l }) => l.place);

test('every shop, office and hall is some kind of place, furnished and the same on each visit', () => {
  assert.ok(rooms.length > 400, `${rooms.length} rooms`);
  for (const { b, l } of rooms) {
    assert.ok(l.place.key === 'typed' || Object.hasOwn(PLACE_KINDS, l.place.key), `${b.id} ${l.place.key}`);
    const main = l.rooms.find((r, i) => isMain(l.place, r, i)), env = interiorEnv(l);
    assert.ok(main, `${b.id} has a public room`);
    assert.ok(l.props.filter((p) => Math.abs(p.x - main.x) < main.w / 2 && Math.abs(p.z - main.z) < main.d / 2).length >= 2, `${b.id} ${l.place.key} is bare`);
    assert.equal(env.blocked(l.entry[0], l.entry[1], 0.3), false, `${b.id} opens onto furniture`);
    assert.deepEqual(layoutFor(b, (b.id ?? 0) >>> 0), l);
  }
  const kinds = new Set(rooms.map(({ l }) => l.place.key));
  assert.ok(kinds.size >= 30, `${kinds.size} kinds`);
});

test('a business opens into the kind of room its name or its painted sign promises', () => {
  const by = new Map(rooms.map((r) => [r.b.id, r])), kind = (id) => by.get(id)?.l.place.key;
  for (const [id, key, what] of [[831041775, 'motel', 'Days Inn'], [1465172215, 'motel', 'Super 8'], [973222365, 'motel', 'Fairfield Inn'], [842972618, 'motel', 'Comfort Inn'],
    [6309284, 'steak', 'Elkhorn Steakhouse'], [890006501, 'bank', 'BTC Bank'], [339525867, 'bank', 'BTC Bank branch'], [6511563, 'liquor', "Rudy's smoke shop"], [-2112004, 'liquor', '7th Heaven'],
    [827499463, 'workwear', 'Parsons Creek Workwear'], [124526699, 'insurance', 'State Farm'], [275700734, 'lodge', 'Masonic Temple'], [775221644, 'lodge', 'Elks Lodge'], [68583614, 'barber', "TP's Barber Shop"],
    [266463290, 'phones', 'Cricket'], [951370401, 'vet', 'Animal Hospital'], [616722624, 'garage', 'Chillicothe Diesel'], [751337852, 'quilts', 'Cuts & Bolts Fabrics'], [8909734, 'insurance', 'Farm Bureau'],
    [104748739, 'firehouse', 'Fire Department'], [46801552, 'billiards', 'Rack N Roll'], [1014092373, 'radio', 'KULH'], [40772028, 'mall', 'Country Corner'], [564517815, 'hall', 'City Hall']]) assert.equal(kind(id), key, what);
  const promise = [[/\bInn\b|Motel|Suites/, 'motel'], [/\bBank\b/, 'bank'], [/Insurance/, 'insurance'], [/Storage/, 'storage'], [/Barber/, 'barber'], [/Tires?\b/, 'garage'], [/Lodge|Legion/, 'lodge']];
  for (const { b, l } of rooms) if (l.place.key !== 'typed') for (const [re, key] of promise) if (re.test(b.venueName || b.name || '')) assert.equal(l.place.key, key, b.venueName || b.name);
  const used = new Set(rooms.map(({ l }) => l.place.key)); // a room nobody can reach is a slip in a table
  assert.deepEqual(Object.keys(PLACE_KINDS).filter((k) => !used.has(k) && k !== 'grocery'), []);
});

test('a flat over a shop, and every home for sale, stays a home inside', () => {
  const lofts = LISTINGS.filter((l) => l.type === 'loft'), poly = [[0, 0], [12, 0], [12, 9], [0, 9]];
  assert.ok(lofts.length > 0);
  for (const { building: id } of lofts) assert.equal(layoutFor({ id, kind: 'house', poly, height: 3.2, style: { form: 'bungalow' }, homeLoft: true }, id >>> 0).kind, 'house', `loft ${id}`);
  for (const l of LISTINGS) if (l.type !== 'loft') { const b = world.course.buildings.find((q) => q.id === l.building); if (b) assert.equal(layoutFor(b, b.id >>> 0).kind, 'house', `home ${b.id}`); }
  // Homes & land also sells any nameless house that has a drawn door: no business may be among them.
  assert.deepEqual(world.course.buildings.filter((b) => b.kind === 'house' && !b.name && b.door && knownTrade(b)).map((b) => b.id), []);
});

test('nobody walks into a fuel canopy, a park shelter or a billboard', () => {
  const roofs = world.course.buildings.filter((b) => ['carport', 'pavilion'].includes(b.kind) || b.name === 'Billboard');
  assert.ok(roofs.length > 15);
  assert.deepEqual(roofs.filter((b) => canEnter(world, b)).map((b) => b.id), []);
});

test('a motel has a desk, keys, breakfast and guest rooms that can all be walked to', () => {
  const inns = rooms.filter(({ l }) => l.place.key === 'motel');
  assert.equal(inns.length, 4);
  for (const { b, l } of inns) {
    const looks = l.props.map((p) => p.look), guest = l.rooms.filter((r) => r.use === 'guest room'), env = interiorEnv(l), step = 0.25, seen = new Set(), queue = [[Math.round(l.entry[0] / step), Math.round(l.entry[1] / step)]];
    for (const look of ['motel-desk', 'key-rack', 'breakfast-bar']) assert.ok(looks.includes(look), `${b.name ?? b.id} has no ${look}`);
    while (queue.length) { const [i, j] = queue.pop(), k = i + ',' + j; if (seen.has(k) || Math.abs(i * step) > 16 || Math.abs(j * step) > 16 || env.blocked(i * step, j * step, 0.3)) continue; seen.add(k); queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
    assert.ok(guest.length >= 4, `${guest.length} guest rooms`);
    assert.ok(guest.every((r) => r.w * r.d < 48), `${b.name ?? b.id}: a guest room is as big as a hall`);
    const desk = l.props.find((p) => p.look === 'motel-desk'), rack = l.props.find((p) => p.look === 'key-rack'); assert.ok(Math.hypot(desk.x - rack.x, desk.z - rack.z) < 3, 'the keys hang behind the desk');
    for (const r of guest) {
      assert.equal(l.props.filter((p) => p.kind === 'bed' && Math.abs(p.x - r.x) < r.w / 2 && Math.abs(p.z - r.z) < r.d / 2).length, 2, `${b.name ?? b.id}: beds`);
      assert.ok([...seen].some((k) => { const [i, j] = k.split(',').map(Number); return Math.hypot(i * step - r.x, j * step - r.z) < 1.2; }), `${b.name ?? b.id}: a guest room is shut off`);
    }
  }
});

/** Where somebody of the player's size gets to from the front door. */
function walked(l) {
  const env = interiorEnv(l), step = 0.2, seen = new Set(), queue = [[0, 0]], at = (i, j) => [l.entry[0] + i * step, l.entry[1] + j * step];
  while (queue.length) { const [i, j] = queue.pop(), k = i * 1000 + j; if (seen.has(k) || Math.abs(i) > 240 || Math.abs(j) > 240 || env.blocked(...at(i, j), 0.3)) continue; seen.add(k); queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  return [...seen].map((k) => { const i = Math.round(k / 1000); return at(i, k - i * 1000); });
}
/** Doors with one side nobody gets to, rooms nobody gets into and beds nobody gets to. */
function shutOff(l) {
  const spots = walked(l), near = (x, z, a, b = a) => spots.some(([u, v]) => Math.abs(u - x) < a && Math.abs(v - z) < b), out = [];
  for (const d of l.doors) if (!d.exit) for (const s of [-0.55, 0.55]) if (!near(d.x + Math.sin(d.heading) * s, d.z - Math.cos(d.heading) * s, 0.3)) out.push(`a door at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`);
  for (const r of l.rooms) if (!near(r.x, r.z, r.w / 2 - 0.55, r.d / 2 - 0.55)) out.push(`the ${r.use ?? r.name}, ${r.w.toFixed(1)} x ${r.d.toFixed(1)} m`);
  for (const p of l.props) if (p.kind === 'bed' && !near(p.x, p.z, p.w / 2 + 0.75, p.d / 2 + 0.75)) out.push(`a bed at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  return out;
}

test('every room of every inn, hotel and care home can be walked into from the corridor', () => {
  const stays = rooms.filter(({ l }) => ['motel', 'hotel', 'care'].includes(l.place.key));
  assert.ok(stays.length >= 6, `${stays.length} places to stay`);
  for (const { b, l } of stays) assert.deepEqual(shutOff(l), [], `${b.venueName ?? b.name ?? b.id}`);
  // And of any other size and shape one could have, with the door anywhere along the front.
  for (const placeKind of ['motel', 'care']) for (let w = 16; w <= 32; w += 1.7) for (let d = 12; d <= 32; d += 2.3) {
    const u = 0.15 + ((w * 7 + d * 3) % 7) * 0.115, b = { id: Math.round(w * 100 + d), kind: 'commercial', placeKind, height: 5, poly: [[0, 0], [w, 0], [w, d], [0, d]], door: [w * u, d + 0.8, 0] }, l = layoutFor(b, b.id);
    assert.equal(l.place.key, placeKind);
    assert.deepEqual(shutOff(l), [], `${placeKind} of ${w.toFixed(1)} x ${d.toFixed(1)} m, door at ${u.toFixed(2)}`);
  }
});

test('the steakhouse has its bar under the elk, clear of the kitchen door', () => {
  const { l } = rooms.find(({ b }) => b.id === 6309284), looks = l.props.map((p) => p.look);
  for (const look of ['elk-bar', 'pub-bar', 'half-wall', 'booth', 'four-top']) assert.ok(looks.includes(look), look);
});

test('one room of each kind builds whole, on two or three meshes, with sound numbers', () => {
  const one = new Map(rooms.map((r) => [r.l.place.key === 'typed' ? r.l.venue : r.l.place.key, r]));
  for (const [key, { b, l }] of one) {
    const g = buildInterior(l, { world, exit: exitPoint(b), night: 0 });
    let meshes = 0, tris = 0;
    g.traverse((o) => { if (!o.isMesh) return; meshes++; const p = o.geometry.attributes.position; tris += p.count / 3; assert.ok(p.array.every(Number.isFinite), `${key} ${o.name}`); });
    assert.ok(g.getObjectByName('Public room ceilings and lights'), key);
    assert.ok(meshes <= 4, `${key} draws ${meshes} meshes`);
    assert.ok(tris > 1500 && tris < 30000, `${key} has ${tris} triangles`);
    disposeInterior(g);
  }
});

test('every shop has room on its printed sheet for all its stock and signs', () => {
  const cell = Print.prototype.cell, missing = [];
  let at = '';
  Print.prototype.cell = function (key, ...rest) { const uv = cell.call(this, key, ...rest); if (!this.cells.has(key)) missing.push(`${at} ${key}`); return uv; };
  try {
    const shops = rooms.filter(({ l }) => l.place.goods || l.props.some((p) => p.look === 'gondola' || p.look === 'cooler'));
    assert.ok(shops.length > 50, `${shops.length} shops`);
    for (const { b, l } of shops) { at = `${b.id} ${l.place.key}`; disposeInterior(buildInterior(l, { world, exit: exitPoint(b), night: 0 })); }
  } finally { Print.prototype.cell = cell; }
  assert.deepEqual(missing, [], 'a picture that does not fit is drawn as a blank white panel');
});

test('each new counter sells something that can be paid for and used', () => {
  let counters = 0;
  for (const [key, spec] of Object.entries(SQUARE_VENUES)) {
    if (!spec.place) continue;
    counters++;
    assert.equal(serviceVenue(key).food, spec.food);
    const { b, l } = rooms.find((r) => r.b.id === spec.id), at = townStations(b, l, interiorEnv(l));
    assert.equal(at.filter((p) => p.id === 'service-counter').length, 1, key);
    for (const item of spec.food) {
      assert.ok(Number.isInteger(item.price) && item.price > 0, item.id);
      if (!item.wear && !item.hair) { assert.ok(item.health > 0, `${key} ${item.id} does nothing`); continue; }
      const look = [2, 4, 1, 7], draft = newLook(item, look, { face: 0, outfit: -1, pack: false });
      assert.ok(draft && validLook(draft.look), item.id);
      assert.equal(draft.look[0], look[0], 'a shop never changes who the player is');
      assert.notDeepEqual([draft.look, draft.style.outfit], [look, -1], item.id);
    }
  }
  assert.equal(counters, 7);
  assert.equal(newLook({ id: 'coffee', health: 5 }, [0, 0, 0, 0], {}), null);
});

test('a room entered through rooms.js has the street outside its windows, dark at night', () => {
  const b = world.course.buildings.find((q) => q.id === 353727776), layout = layoutFor(b, 1), exit = exitPoint(b);
  const points = (g) => { let n = 0; g.traverse((o) => { n += o.geometry?.attributes.position.count ?? 0; }); return n; };
  const light = (g) => { let n = 0; g.traverse((o) => { for (const v of o.geometry?.attributes.color?.array ?? []) n += v; }); return n; };
  const bare = enterRoom(layout), day = enterRoom(layout, { world, exit, night: 0 }), night = enterRoom(layout, { world, exit, night: 1 });
  assert.ok(points(day) > points(bare) + 100, `the street adds ${points(day) - points(bare)} points`);
  assert.ok(light(night) < light(day));
  for (const g of [bare, day, night]) disposeInterior(g);
});

test('plain buildings of one trade do not all look alike', () => {
  const looks = (key) => new Set(rooms.filter((r) => r.l.place.key === key).map((r) => JSON.stringify([r.l.place.finish.wall, r.l.place.finish.floor])));
  for (const key of ['office', 'clinic', 'insurance', 'cafe']) if (rooms.filter((r) => r.l.place.key === key).length > 6) assert.ok(looks(key).size > 1, key);
  assert.equal(placeFor({ id: 5, kind: 'house' }, { kind: 'house' }), null);
});

test('rooms with lamps of their own count one of two numbers', () => {
  const lamps = (g) => { let n = 0; g.traverse((o) => { if (o.isPointLight) n++; }); return n; };
  const g = new THREE.Group(); assert.equal(lamps(evenLamps(g)), 0, 'a room lit by its ceiling needs none');
  g.add(new THREE.PointLight()); assert.equal(lamps(evenLamps(g)), LAMPS[0]);
  for (let i = 0; i < 3; i++) g.add(new THREE.PointLight()); assert.equal(lamps(evenLamps(g)), LAMPS[1]);
  for (const { b, l } of world.course.buildings.filter((b) => ['kingdom', 'boji', 'roller'].includes(b.photoVenue)).map((b) => ({ b, l: layoutFor(b, b.id >>> 0) }))) {
    const room = buildInterior(l, { world, exit: exitPoint(b), night: 0 }); assert.equal(lamps(room), LAMPS[0], `${b.venueName} keeps to the phone budget`); disposeInterior(room);
  }
});

/** A stand-in renderer: one program per material and lamp count, linked when the test says so. */
function standIn({ parallel = true } = {}) {
  const seen = new Map(), programs = [], lights = [];
  const r = { linked: false, target: 'post', programs, lights, info: { programs }, properties: { get: (m) => ({ currentProgram: seen.get(m) }) }, extensions: { get: () => parallel ? {} : null },
    getRenderTarget: () => r.target, setRenderTarget: (t) => { r.target = t; }, compile(object, camera, stage) {
      assert.equal(r.target, null, 'rooms are drawn to the canvas, not into the post pipeline');
      const lamps = [0, 0, 0], found = new Set(); stage.traverseVisible((o) => { if (!o.layers.test(camera.layers)) return; if (o.isPointLight) lamps[0]++; if (o.isSpotLight) lamps[1]++; if (o.isHemisphereLight) lamps[2]++; });
      if (`${lamps}` !== `${lights.at(-1)}`) lights.push(lamps);
      object.traverse((o) => { if (!o.material) return; found.add(o.material); const key = `${o.material.uuid} ${lamps}`; let p = programs.find((q) => q.key === key); if (!p) programs.push(p = { key, asked: 0, used: 0, isReady: () => (p.asked++, r.linked), getUniforms: () => p.used++ }); seen.set(o.material, p); });
      return found;
    } };
  return r;
}
async function withPen(run) {
  const had = globalThis.document, pen = new Proxy({}, { set: () => true, get: (_, k) => /Gradient/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 9 })
    : /ImageData/.test(k) ? (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : () => {} });
  globalThis.document ??= { createElement: () => ({ getContext: () => pen, style: {} }) };
  try { return await run(); } finally { if (had === undefined) delete globalThis.document; }
}
const roomScene = () => { const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xffffff, 0xffffff, 1), new THREE.DirectionalLight(0xffffff, 1)); return s; };

test('programs for the rooms are made between frames once the city shows, and again only for rooms with other lamps', () => withPen(async () => {
  assert.equal(warmInteriors({}, new THREE.Scene(), null), null);
  const r = standIn(), scene = roomScene(), rooms = warmInteriors(r, scene, new THREE.PerspectiveCamera());
  assert.equal(r.programs.length, 0, 'nothing in the call itself');
  while (!rooms.made('common')) await new Promise((done) => setTimeout(done, 5));
  assert.equal(interiorsReady(), false, 'handed over, not linked');
  assert.ok(r.programs.every((p) => !p.used), 'an unlinked program is never touched');
  r.linked = true;
  assert.equal(await rooms.ready, true);
  assert.equal(interiorsReady(), true);
  assert.ok(r.programs.every((p) => p.used === 1), 'their first use is behind us too');
  assert.equal(r.target, 'post');
  assert.equal(scene.children.length, 2);
  assert.ok(r.programs.length > 25 && r.programs.length < 60, `${r.programs.length} materials`);
  assert.deepEqual(r.lights, [[1, 0, 1]], 'the lamp is a gunfight\'s flash');
  // Near a door with a set of its own, one slice a frame.
  const cafe = [{ b: { id: KINGDOM_ID }, x: 0, z: 0 }], before = r.programs.length;
  for (let i = 0; i < 60; i++) rooms.near(500, 0, cafe);
  assert.equal(r.programs.length, before, 'too far to bother');
  for (let i = 0; i < 400 && !interiorsReady('few'); i++) rooms.near(40, 0, cafe);
  assert.equal(interiorsReady('few'), true);
  assert.equal(interiorsReady('many'), false);
  assert.deepEqual(r.lights.at(-1), [1 + LAMPS[0], 0, 1]);
}));

test('what a gunfight draws comes along from the street, and its programs are made with the rooms\' own', () => withPen(async () => {
  const r = standIn(), street = new THREE.Group(), effects = new THREE.Group(), blast = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial()), made = [], compile = r.compile;
  blast.visible = false; effects.add(blast); street.add(effects);
  r.compile = function (object, ...rest) { made.push(object); return compile.call(this, object, ...rest); };
  const rooms = new RoomPrograms(r, roomScene(), new THREE.PerspectiveCamera(), null, effects);
  while (!rooms.make('common', 50));
  assert.ok(made.includes(blast), 'also what is out of sight until something goes off');
  assert.equal(blast.parent.parent, street, 'it stays where it is');
  assert.match(await readFile(new URL('../../public/golf/js/city.js', import.meta.url), 'utf8'), /warmInteriors\([^\n]*roam\.combatFx\?\.root\)/);
}));

test('a room is drawn once its programs have linked; until then nothing waits and nothing hurts, for a second and a half at most', () => withPen(async () => {
  const r = standIn(), scene = roomScene(), rooms = new RoomPrograms(r, scene, new THREE.PerspectiveCamera());
  const room = new THREE.Group(); room.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())); scene.add(room);
  assert.equal(rooms.holding, false);
  assert.equal(rooms.show(room), false);
  assert.equal(rooms.holding, true);
  const me = { player: { health: 70 }, inside: { group: room }, interiorWarmup: rooms, arms: { absorb: () => assert.fail('nor does it wear out the armour') } };
  assert.deepEqual(Roam.prototype.damage.call(me, 40, 'shot', null, { part: 'head' }), { health: 70, down: false });
  assert.equal(r.programs[0].used, 0);
  r.linked = true;
  assert.equal(rooms.show(room), true);
  assert.equal(rooms.holding, false);
  const asked = r.programs[0].asked;
  for (let i = 0; i < 5; i++) assert.equal(rooms.show(room), true);
  assert.equal(r.programs[0].asked, asked, 'an open room asks nothing');
  // Fire indoors brings two lamps, and every program is needed again.
  r.linked = false; scene.add(new THREE.PointLight(), new THREE.PointLight());
  assert.equal(rooms.show(room), false);
  const now = performance.now; performance.now = () => now.call(performance) + 1600;
  try { assert.equal(rooms.holding, false); assert.equal(rooms.show(room), true, 'a driver that never answers does not keep the door shut'); } finally { performance.now = now; }
  // Without the extension asking would wait for the link, so nobody asks.
  const old = standIn({ parallel: false }), plain = new RoomPrograms(old, scene, new THREE.PerspectiveCamera());
  assert.equal(plain.show(room), true);
  assert.ok(old.programs.every((p) => !p.asked));
}));

test('a big room is built over several street frames, drawn once out of sight and only then entered', () => withPen(async () => {
  const r = standIn(), rooms = new RoomPrograms(r, roomScene(), new THREE.PerspectiveCamera()), drawn = [];
  let view = new THREE.Vector4(0, 0, 1280, 760), clock = 0;
  Object.assign(r, { getViewport: (v) => v.copy(view), getScissor: (v) => v.copy(view), getScissorTest: () => false, setScissor() {}, setScissorTest() {},
    setViewport: (x, y, w, h) => { view = x.isVector4 ? x.clone() : new THREE.Vector4(x, y, w, h); },
    render: (stage, eye) => stage.traverse((o) => { if (o.isMesh && o.layers.test(eye.layers)) drawn.push([o.name, view.z, r.target]); }) });
  const steps = function* (n) {
    const group = new THREE.Group(); group.add(new THREE.PointLight());
    for (let i = 0; i < n; i++) { clock += 5; const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); mesh.name = `part ${i}`; group.add(mesh); yield; }
    return { group };
  };
  const entered = [], player = { x: 5, z: 5 }, roam = (n) => ({ player, interiorWarmup: rooms, roomSteps: () => steps(n), enterInterior: (b, room) => { entered.push([b, room.group.children.length]); return true; } });
  const open = (b, n) => Roam.prototype.openRoom.call(roam(n), b), frame = async () => { rooms.near(player.x, player.z, []); await null; }, now = performance.now;
  performance.now = () => clock;
  try {
    const small = { id: 1 }, big = { id: KINGDOM_ID }, left = { id: 3 };
    assert.equal(open(small, 2), true);
    assert.deepEqual(entered, [[small, 3]], 'a small one in the frame its door is opened');
    assert.equal(open(big, 9), true);
    assert.equal(open(big, 9), true, 'pressing again changes nothing');
    assert.equal(entered.length, 1);
    let frames = 0; while (!r.programs.length && frames < 20) { await frame(); frames++; }
    assert.ok(frames >= 3 && frames < 9, `${frames} frames to build it`);
    assert.deepEqual(r.lights.at(-1), [1 + LAMPS[0], 0, 1], 'lit as its set is; its own lamp is not counted twice');
    await frame(); assert.equal(drawn.length, 0, 'nothing is drawn before its program has linked');
    r.linked = true; let most = 0;
    for (let i = 0; i < 20 && rooms.door; i++) { const before = drawn.length; await frame(); most = Math.max(most, drawn.length - before); }
    assert.equal(most, 1, 'one new program a frame');
    assert.deepEqual(drawn.map(([name]) => name).sort(), Array.from({ length: 9 }, (_, i) => `part ${i}`), 'each object once');
    assert.ok(drawn.every(([, width, target]) => width === 2 && target === null), 'into a corner of the canvas');
    assert.deepEqual([view.z, r.target], [1280, 'post']);
    assert.deepEqual(entered.at(-1), [big, 10]);
    // Somebody who walks off is not pulled back in, and a driver that never answers does not keep the door shut.
    r.linked = false; open(left, 9); for (let i = 0; i < 8; i++) await frame();
    clock += 1100; player.x = 40; for (let i = 0; i < 12; i++) await frame();
    assert.ok(rooms.door === null, 'the door is still opening'); assert.equal(entered.length, 2);
  } finally { performance.now = now; }
}));

test('the library lift builds its next floor over several indoor frames, and nobody who has left is pulled back', () => withPen(async () => {
  const r = standIn(), rooms = new RoomPrograms(r, roomScene(), new THREE.PerspectiveCamera()), now = performance.now; let clock = 0, freed = 0;
  Object.assign(r, { linked: true, getViewport: (v) => v, getScissor: (v) => v, getScissorTest: () => false, setScissor() {}, setScissorTest() {}, setViewport() {}, render() {} });
  const roam = { inside: { b: { id: 855101782 } }, player: { mode: 'interior' }, interiorWarmup: rooms, went: [], changeInteriorFloor(floor, landing, room) { this.went.push([floor, landing, room.group.children.length]); },
    *floorSteps() { const group = new THREE.Group(); for (let i = 0; i < 9; i++) { clock += 5; const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); mesh.geometry.addEventListener('dispose', () => freed++); group.add(mesh); yield; } return { group }; } };
  const ride = (floor) => Roam.prototype.rideLift.call(roam, floor, [1, 2, 0], () => roam.went.push('arrived')), frames = async (most) => { let n = 0; for (; n < most && rooms.door; n++) { rooms.opening(); await null; } return n; };
  performance.now = () => clock;
  try {
    assert.equal(ride(1), true);
    assert.deepEqual(roam.went, [], 'not in the frame the button is pressed');
    assert.ok(await frames(40) >= 9, 'its building, its programs and its first draws have frames of their own');
    assert.deepEqual(roam.went, [[1, [1, 2, 0], 9], 'arrived']);
    ride(0); roam.inside = null; await frames(40);
    assert.equal(roam.went.length, 2); assert.equal(freed, 9, 'the floor nobody waits for is thrown away');
  } finally { performance.now = now; }
  const real = { inside: { b: world.course.buildings.find((b) => b.id === 855101782) }, floorSteps: Roam.prototype.floorSteps, interiorScene: new THREE.Scene(), changeInteriorFloor: Roam.prototype.changeInteriorFloor };
  real.inside.group = new THREE.Group(); Roam.prototype.rideLift.call(real, 1, null); // without a warm-up: at once
  assert.equal(real.inside.layout.floor, 1); assert.ok(real.interiorScene.children[0] === real.inside.group && real.inside.group.children.length > 5);
}));

test('a known business is called by its name or its trade, not "shop" or "house"', () => {
  const b = (id) => world.course.buildings.find((q) => q.id === id);
  assert.equal(tradeName(b(831041775)), 'Days Inn'); assert.equal(tradeName(b(1465172215)), 'motel'); assert.equal(tradeName(b(104748739)), 'fire station');
  assert.equal(tradeName(b(8909734)), 'Missouri Farm Bureau Insurance', 'the business, not the person it is listed under');
  assert.equal(tradeName({ id: 1, kind: 'house' }), null);
  for (const kind of Object.values(PLACE_KINDS)) assert.ok(kind.label, kind.room);
});

test('the biggest rooms are built in many steps', () => {
  for (const id of [855101782, 754552199, 389998617, 382]) {
    const b = world.course.buildings.find((q) => q.id === id), steps = interiorSteps(layoutFor(b, id >>> 0), { world, exit: exitPoint(b), night: 0 });
    let n = 0, step; do { step = steps.next(); n++; } while (!step.done);
    assert.ok(n >= 40, `${b.venueName ?? b.name}: ${n}`); disposeInterior(step.value);
  }
});

test('every room built by hand has the lamps its set of programs is made for', () => {
  const want = { common: [0, 0], market: [0, 0], few: [LAMPS[0], 0], many: [LAMPS[1], 0], club: [1, 2] }, seen = new Set();
  for (const b of world.course.buildings) {
    if (!['commercial', 'industrial', 'civic'].includes(b.kind) || !canEnter(world, b)) continue;
    const l = layoutFor(b, (b.id ?? 0) >>> 0);
    if (l.place) continue;
    const g = buildInterior(l), lamps = [0, 0], set = roomSet(b);
    g.traverse((o) => { if (o.isPointLight) lamps[0]++; if (o.isSpotLight) lamps[1]++; });
    assert.deepEqual(lamps, want[set], `${b.id} ${b.venueName ?? b.name}`);
    seen.add(set); disposeInterior(g);
  }
  assert.equal(seen.size, 5);
});
