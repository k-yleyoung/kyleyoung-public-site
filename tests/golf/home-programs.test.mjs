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

test('a home for sale or owned brings no new kind of material into the scene', async () => {
  const url = new URL('../../public/golf/data2/', import.meta.url);
  const world = await loadCityWorld(url.href, null, async p => new Response(await readFile(new URL(p))));
  const { listings } = resolveHomes(world, { env: worldEnv(world) });
  const scene = new THREE.Scene();
  let owned = false;
  const life = {
    r: { scene, world }, homes: listings, owns: () => owned, garageFloor: () => null, doorColour: () => 0x336699, ownerName: () => 'Guest',
    signSpot: () => [0, 0, 0, 0], doorPose: () => [0, 0, 0, 0], doorState: () => null,
  };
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
