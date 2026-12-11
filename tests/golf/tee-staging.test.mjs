import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { cartCanPullForward, cartStep, isBlocked } from '../../public/golf/js/cartmodel.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { COUNTRY_CLUB, GREEN_HILLS_COURSE, golfWorld } from '../../public/golf/js/golf-courses.js';
import { holeList } from '../../public/golf/js/rules.js';
import { loadWorld } from '../../public/golf/js/world.js';

const { Game } = await import('../../public/golf/js/game.js');
const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async url => new Response(await readFile(new URL(url)));
const atlas = await loadWorld(root.href, null, disk, GREEN_HILLS);

test('every tee set parks a foursome in shot reach with room to drive out on the surveyed ground', () => {
  for (const courseId of [COUNTRY_CLUB, GREEN_HILLS_COURSE]) {
    const world = golfWorld(atlas, courseId);
    const sets = world.course.teeSets ?? [{ id: undefined }];
    for (const { id } of sets) {
      const players = new Map(Array.from({ length: 4 }, (_, i) => [i, { cart: { x: 0, z: 0 } }]));
      for (const hole of holeList(world.course, 18, id)) {
        for (const [i, p] of players) Game.prototype.placeAtTee.call({ world, hole, players }, p, i);
        const settled = [];
        for (const [i, { cart }] of players) {
          const label = `${courseId} ${id ?? 'both loops'} hole ${hole.n}, cart ${i + 1}`;
          const { x, z, heading } = cart, [tx, tz] = hole.tee;
          assert.ok(Math.hypot(x - tx, z - tz) <= 30.001, `out of shot reach at ${label}`);
          assert.ok(world.inProperty(x, z) && !isBlocked(world, x, z), `protected ground at ${label}`);
          assert.ok(settled.every(other => Math.hypot(other.x - x, other.z - z) > 3.4), `overlapping ${label}`);
          assert.ok(cartCanPullForward(world, x, z, heading), `blocked departure at ${label}`);
          const drive = { ...cart };
          for (let step = 0; step < 72; step++) cartStep(drive, { throttle: 1 }, world, 1 / 60);
          assert.ok(Math.hypot(drive.x - x, drive.z - z) > 1, `cart cannot pull out at ${label}`);
          assert.ok(!isBlocked(world, drive.x, drive.z), `departure crosses protected ground at ${label}`);
          settled.push(cart);
        }
      }
    }
  }
});
