// Ordinary homes from inside (dwelling-plan.js, dwelling-view.js): furnished, crossable, with windows, never by a page's canvas.
import assert from 'node:assert/strict';
import test from 'node:test';
import { interiorEnv, layoutFor } from '../../public/golf/js/interiors.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';
import { homeWindows } from '../../public/golf/js/dwelling-plan.js';
import { homePlace, isHome } from '../../public/golf/js/dwelling-view.js';
import { furnishHome } from '../../public/golf/js/home-life.js';
import { finishFor } from '../../public/golf/js/home-style.js';
import { placeMaterials } from '../../public/golf/js/place-view.js';

const box = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]];
const house = (id, w, d, form = 'ranch', kind = 'house') => ({ id, kind, poly: box(w, d), height: 4, style: { form }, door: [w * (0.25 + (id % 5) * 0.12), d + 0.8, 0] });
const some = []; // made-up homes of every size and form: no real one is described here
for (let i = 0; i < 120; i++) some.push(house(7000 + i, 6.5 + (i * 7 % 27) * 0.45, 6 + (i * 11 % 17) * 0.5, ['ranch', 'bungalow', 'two-storey', 'split-level', 'cottage', undefined][i % 6], i % 8 ? 'house' : 'apartments'));


test('homes have the things people live with, the same on every visit', () => {
  let extras = 0, facing = 0, pairs = 0;
  for (const b of some) {
    const l = layoutFor(b, b.id);
    assert.ok(isHome(l), `${b.id} is drawn as a home`);
    assert.deepEqual(layoutFor(b, b.id).props, l.props, `${b.id} is furnished alike each time`);
    extras += l.props.filter((p) => p.extra).length;
    for (const room of l.rooms.filter((r) => r.name === 'living room')) {
      const own = l.props.filter((p) => Math.abs(p.x - room.x) < room.w / 2 && Math.abs(p.z - room.z) < room.d / 2), sofa = own.find((p) => p.kind === 'sofa'), tv = own.find((p) => p.kind === 'tv');
      if (!sofa || !tv) continue;
      pairs++;
      if (Math.cos(sofa.rot - tv.rot) < -0.99) facing++;
    }
  }
  assert.ok(extras / some.length > 7, `${(extras / some.length).toFixed(1)} more things a home`);
  assert.ok(facing / pairs > 0.8, `${facing} of ${pairs} sofas look at their television`);
});

test('a furnished home can be crossed: every room is reached from the front door', () => {
  for (const b of some) {
    const l = layoutFor(b, b.id), env = interiorEnv(l), step = 0.2, seen = new Set(['0,0']), todo = [[0, 0]], at = (i, j) => [l.entry[0] + i * step, l.entry[1] + j * step];
    while (todo.length) { const [i, j] = todo.pop(); for (const [u, v] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { const k = u + ',' + v; if (!seen.has(k) && Math.abs(u) < 150 && Math.abs(v) < 150 && !env.blocked(...at(u, v), 0.3)) { seen.add(k); todo.push([u, v]); } } }
    const spots = [...seen].map((k) => at(...k.split(',').map(Number)));
    for (const r of l.rooms) assert.ok(spots.some(([x, z]) => Math.abs(x - r.x) < r.w / 2 - 0.3 && Math.abs(z - r.z) < r.d / 2 - 0.3), `${b.id}: the ${r.name} is reached`);
  }
});

test('windows are in outside walls, clear of the door, of each other and of tall furniture', () => {
  let living = 0, lit = 0;
  for (const b of some) {
    // Back into the frame it is drawn in, with the front wall at -z.
    const l = layoutFor(b, b.id), Q = Math.round((l.entry[2] - Math.PI) / (Math.PI / 2)) * Math.PI / 2, c = Math.round(Math.cos(Q)), s = Math.round(Math.sin(Q));
    const back = (r) => ({ ...r, x: r.x * c + r.z * s, z: -r.x * s + r.z * c, w: s ? r.d : r.w, d: s ? r.w : r.d }), rooms = l.rooms.map(back), props = l.props.map(back);
    const doors = l.doors.map((d) => ({ ...d, x: d.x * c + d.z * s, z: -d.x * s + d.z * c })), exit = doors.find((d) => d.exit), [A, B] = s ? [l.size[1], l.size[0]] : l.size, panes = homeWindows(rooms, doors, props, A, B);
    assert.ok(Math.abs(exit.z + B / 2) < 0.01, 'the front door is in the front wall');
    for (const p of panes) {
      const flat = Math.abs(p.fz) > 0.5;
      assert.ok(Math.abs(Math.abs(flat ? p.z : p.x) - (flat ? B : A) / 2) < 0.06, `${b.id}: a window onto the street, not into the next room`);
      assert.ok((p.x * p.fx + p.z * p.fz) < 0, 'it faces into the house');
      if (flat && p.z < 0) assert.ok(Math.abs(p.x - exit.x) > p.w / 2 + 0.6, `${b.id}: clear of the front door`);
      for (const q of panes) if (q !== p && q.fx === p.fx && q.fz === p.fz) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > (p.w + q.w) / 2, 'windows side by side');
      for (const q of props) if (q.h > p.sill + 0.05 && q.h > 1) assert.ok(Math.abs(q.x - p.x) > (q.w + (flat ? p.w : 0)) / 2 || Math.abs(q.z - p.z) > (q.d + (flat ? 0 : p.w)) / 2 + 0.3, `${b.id}: a ${q.kind} is not in front of it`);
    }
    for (const [at, r] of rooms.entries()) if (/living|flat/.test(r.name)) { living++; if (panes.some((p) => p.at === at)) lit++; }
  }
  assert.ok(living > 20 && lit === living, `${lit} of ${living} living rooms have a window`);
});

test('a home is three draws with the materials every shop uses, and lighter than a shop', () => {
  for (const b of some.slice(0, 40)) {
    const g = buildInterior(layoutFor(b, b.id)), own = new Set(Object.values(placeMaterials(null)).map((m) => m.type)), meshes = [];
    g.traverse((o) => { if (o.isMesh) meshes.push(o); });
    assert.equal(meshes.length, 3, 'walls and furniture, the ceiling, the soft shade under things');
    let triangles = 0;
    for (const o of meshes) {
      assert.ok(own.has(o.material.type), `${o.material.type} is one of the rooms’ own: no program of its own`);
      for (const [name, a] of Object.entries(o.geometry.attributes)) assert.ok(a.array.every(Number.isFinite), `${b.id} ${o.name} ${name}`);
      triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    }
    assert.ok(triangles < (b.kind === 'house' ? 24000 : 60000), `${b.id}: ${triangles} triangles`);
    assert.ok(g.userData.baked, 'its evening is in its colours');
    disposeInterior(g);
  }
});

test('a big block has flats of an ordinary size along a passage', () => {
  for (const [w, d] of [[30, 20], [24, 16], [40, 26]]) {
    const l = layoutFor(house(7300 + w, w, d, undefined, 'apartments'), 7300 + w), flats = l.rooms.filter((r) => r.name === 'flat');
    assert.ok(flats.length >= 4 && flats.every((r) => r.w * r.d < 110), `${w} x ${d}: ${flats.map((r) => Math.round(r.w * r.d)).join(', ')} m²`);
    for (const r of flats) assert.ok(l.props.some((p) => p.kind === 'bed' && Math.abs(p.x - r.x) < r.w / 2 && Math.abs(p.z - r.z) < r.d / 2), 'somebody can sleep in each');
  }
});

test('an owned home keeps its main pieces, takes its owner’s colours and leaves the rest to their style', () => {
  for (const b of some.filter((q) => q.kind === 'house').slice(0, 30)) {
    const plain = layoutFor(b, b.id), mine = layoutFor(b, b.id);
    furnishHome(mine);
    assert.ok(!mine.props.some((p) => p.extra), 'home-decor.js brings the small things here');
    for (const kind of ['sofa', 'kitchen-counter', 'fridge', 'vanity', 'toilet']) if (plain.props.some((p) => p.kind === kind)) assert.ok(mine.props.some((p) => p.kind === kind), `${b.id} keeps its ${kind}`);
    mine.home = 'test'; mine.homeFinish = finishFor('house', undefined);
    const { finish, own } = homePlace(mine);
    assert.ok(own);
    assert.deepEqual(finish.living, mine.homeFinish.floors.living);
    assert.equal(finish.seat, mine.homeFinish.seating ?? finish.seat);
    if (mine.homeFinish.walls) assert.equal(finish.wall, mine.homeFinish.walls[0]);
    disposeInterior(buildInterior(mine));
  }
});
