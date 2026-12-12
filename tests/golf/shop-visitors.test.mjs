import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { Group } from 'three';
import { layoutFor, interiorEnv } from '../../public/golf/js/interiors.js';
import { disposeInterior } from '../../public/golf/js/interior-view.js';
import { SHOP_VISITORS, shopVisitors } from '../../public/golf/js/shop-visitors.js';
import { SUPERCENTER } from '../../public/golf/js/retail-frontage.js';
import { People } from '../../public/golf/js/people.js';
import { loadWorld } from '../../public/golf/js/world.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadWorld(
  data.href,
  null,
  async (url) => new Response(await readFile(new URL(url))),
  GREEN_HILLS,
  DOWNTOWN,
);

function setup(id) {
  const b = world.course.buildings.find((q) => q.id === id);
  const layout = layoutFor(b, b.id),
    env = interiorEnv(layout),
    group = new Group();
  return { group, env, layout, view: shopVisitors({ layout, env, group }) };
}

test('the shop visitors stay clear of furniture, the entry and one another for a full browsing cycle', () => {
  for (const [id, n] of [
    [SUPERCENTER, 13],
    [727, 5],
  ]) {
    const { view, layout, env, group } = setup(id);
    try {
      const [x, z] = layout.entry,
        pos = { x, z },
        names = new Set(),
        actions = new Set();
      for (let k = 0; k < 500; k++) {
        const states = [];
        view.draw(
          {
            add(s) {
              states.push(s);
            },
          },
          pos,
          null,
          0.05,
        );
        assert.equal(states.length, n);
        for (const [i, a] of states.entries()) {
          names.add(a.id);
          actions.add(a.anim);
          assert.ok(a.civilian && !a.weapon && !a.guard);
          assert.ok(!env.blocked(a.x, a.z, 0.35));
          assert.ok(Math.hypot(a.x - x, a.z - z) > 1);
          for (const b of states.slice(i + 1)) assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > 0.61, [a.id, b.id]);
        }
      }
      assert.equal(names.size, n);
      for (const action of ['chat', 'browse', 'walk', 'carry-browse']) assert.ok(actions.has(action), action);
    } finally {
      disposeInterior(group);
    }
  }
  assert.equal(shopVisitors({ layout: {}, group: new Group() }), null);
});

test('clerks acknowledge an approach, step aside, and retain the entry player and contact slots', () => {
  const { view, group, layout } = setup(SUPERCENTER);
  const a = new People(SHOP_VISITORS + 4);
  try {
    const camera = { x: -11, y: 1.56, z: -9 };
    const floor = { x: camera.x, z: camera.z };
    const frame = (pos, still = false) => {
      let clerk;
      view.draw(
        {
          add(s) {
            if (s.id === 8201) clerk = { ...s };
          },
        },
        pos,
        null,
        0.05,
        still,
      );
      return clerk;
    };
    const base = frame(floor);
    for (let i = 0; i < 7; i++) frame(floor);
    assert.ok(frame(floor).greeting > 0.7);
    let moved;
    for (let i = 0; i < 26; i++) moved = frame(base);
    assert.ok(Math.hypot(base.x - moved.x, base.z - moved.z) > 0.72);
    const [x, z] = layout.entry;
    a.begin(5, camera, { reducedMotion: true });
    a.add({ x, z });
    a.add({ x, z });
    view.draw(a, { x, z }, null, 0.05, true);
    a.end();
    assert.equal(a.count, 15);
    assert.equal(group.getObjectByName('Staff badges').count, 4);
    assert.equal(group.getObjectByName('Shop visitor contact shade').count, 13);
    assert.equal(a.parts['portrait-speech'].count, 0);
  } finally {
    a.dispose();
    disposeInterior(group);
  }
});

test('a grocery browser makes room across the aisle and waits when paused', () => {
  const { view, env, group } = setup(SUPERCENTER);
  const player = { x: -6.16, z: -3.1 };
  const draw = (dt) => {
    let shopper;
    view.draw(
      {
        add(s) {
          if (s.id === 8205) shopper = { ...s };
        },
      },
      player,
      null,
      dt,
    );
    return shopper;
  };
  try {
    const first = draw(0.04);
    assert.deepEqual(first, draw(0));
    let crossings = 0;
    for (let i = 0; i < 650; i++) {
      const s = draw(0.04);
      assert.equal(env.blocked(s.x, s.z, 0.35), false);
      if (i > 33 && Math.abs(s.z - player.z) < 0.15) {
        crossings++;
        assert.ok(Math.abs(s.x - player.x) > 0.6);
      }
    }
    assert.ok(crossings > 0);
  } finally {
    disposeInterior(group);
  }
});
