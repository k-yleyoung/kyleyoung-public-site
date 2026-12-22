// Homes are built as the player comes near. Every kind of material they use has to be in the scene from the start, so
// that its shader program is made behind the loading screen (program-warmup.js) and not in the frame that shows it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';

const pen = new Proxy({}, { get: (t, k) => t[k] ?? (() => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const THREE = await import('three');
const { GARAGE_SPECS } = await import('../../public/golf/js/home-sites.js');
const { HomeScenery } = await import('../../public/golf/js/home-garage-view.js');
const { resolveHomes } = await import('../../public/golf/js/home-listings.js');

/** What tells programs apart here (three.js WebGLPrograms.getParameters). */
const kindOf = (o, m) => [m.type, m.vertexColors ? o.geometry.attributes.color.itemSize : 0, !!o.isInstancedMesh, !!o.instanceColor, !!m.map,
  m.side, m.transparent, m.alphaTest > 0, m.toneMapped, m.fog, m.flatShading].join();
function kinds(root) {
  const found = new Set();
  root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) found.add(kindOf(o, m)); });
  return found;
}

const url = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(url.href, null, async p => new Response(await readFile(new URL(p))));
const { listings } = resolveHomes(world, { env: worldEnv(world) });
const lifeIn = (scene, owns, calls = []) => ({
  r: { scene, world }, homes: listings, owns, garageFloor: () => null, doorColour: () => 0x336699, ownerName: () => 'Guest',
  signSpot: (home) => { calls.push(home.id); return [0, 0, 0, 0]; }, doorPose: () => [0, 0, 0, 0], doorState: () => null,
});

test('a home for sale or owned brings no new kind of material into the scene', () => {
  const scene = new THREE.Scene();
  let owned = false;
  const life = lifeIn(scene, () => owned);
  const view = new HomeScenery(life);
  const ready = kinds(scene);
  assert.equal(scene.getObjectByName('home materials').visible, false);
  let seen = 0;
  for (owned of [false, true]) {
    for (const home of listings) view.update(...home.pos);
    for (const item of view.items.values()) for (const kind of kinds(item.group)) { seen++; assert.ok(ready.has(kind), `${item.group.name}: ${kind}`); }
    view.clear();
    assert.deepEqual(kinds(scene), ready, 'and what is ready stays when the last home is gone');
  }
  assert.ok(seen > 5, `${seen}`);
});

test('a home coming into range is built over some frames and shown when all of it is there; at the door it is there at once', () => {
  const far = new THREE.Scene(), near = new THREE.Scene(), life = lifeIn(far, () => false);
  const home = listings.find(h => h.market && GARAGE_SPECS[h.site?.spec]?.doors.length);
  life.homes = [home];
  const view = new HomeScenery(life), whole = new HomeScenery({ ...life, r: { scene: near, world } });
  const now = performance.now;
  let looks = 0; // a slow computer: every look at the clock is a millisecond later
  try {
    performance.now = () => looks++;
    let frames = 0;
    while (!far.getObjectByName('home ' + home.id) && frames < 500) {
      looks = 0;
      view.update(home.pos[0] + 200, home.pos[1]);
      assert.ok(looks <= 5, `${looks} looks at the clock in a frame`);
      frames++;
    }
    assert.ok(frames > 10 && frames < 100, `${frames} frames`);
    whole.update(...home.pos);
  } finally { performance.now = now; }
  const parts = root => { const list = []; root.getObjectByName('home ' + home.id)?.traverse(o => { if (o.isMesh) list.push([o.name, o.count ?? 0, [...(o.instanceMatrix?.array ?? [])], [...o.geometry.attributes.position.array]]); }); return list; };
  assert.ok(parts(near).length > 5);
  assert.deepEqual(parts(far), parts(near), 'the same home, its doors closed');
  // Gone again before it was done: nothing stays behind.
  view.clear();
  view.update(home.pos[0] + 200, home.pos[1]);
  view.update(home.pos[0] + 900, home.pos[1]);
  assert.equal(view.items.size, 0);
  assert.deepEqual(far.getObjectByName('homes').children.map(o => o.name), ['home materials']);
});
