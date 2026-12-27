// The real town's fences and low walls, tried from both sides: whoever gets over ends in free space, never in a
// building, and nothing but the things with a drawn height can be climbed at all.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';

globalThis.document ??= { createElement: () => ({ getContext: () => null, style: {} }) };
const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { AVATAR, avatarStep, newAvatar, worldEnv } = await import('../../public/golf/js/avatar.js');
const { collisionBuildings } = await import('../../public/golf/js/simpson-pavilions.js');
const world = await loadCityWorld(new URL('../../public/golf/data2/', import.meta.url).href, null, async (p) => new Response(await readFile(new URL(p))));
const env = worldEnv(world), solids = collisionBuildings(world.course.buildings), own = new Set(world.course.buildings);
const inside = (x, z, poly) => { let hit = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > z) !== (poly[j][1] > z) && x < (poly[j][0] - poly[i][0]) * (z - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) hit = !hit; return hit; };

test('only drawn fixtures have a top; no building does', () => {
  const tops = solids.filter((s) => s.top !== undefined);
  assert.ok(tops.length > 300, `${tops.length} things can be got over`);
  assert.ok(tops.every((s) => s.top > .2 && s.top < 4 && !own.has(s)), 'none of them is a building itself');
  assert.ok(world.course.buildings.every((b) => b.top === undefined));
});

test('every fence and low wall in town, from both sides', () => {
  let over = 0, tried = 0, on = 0, shut = 0;
  const bad = [];
  for (const s of solids) {
    if (!(s.top >= .45 && s.top < 3)) continue;
    // The middle of the longest side, straight at it.
    let best = null;
    s.poly.forEach(([x, z], i) => { const [u, v] = s.poly[(i + 1) % s.poly.length], l = Math.hypot(u - x, v - z); if (!best || l > best.l) best = { l, x: (x + u) / 2, z: (z + v) / 2, ux: -(v - z) / l, uz: (u - x) / l }; });
    for (const side of [1, -1]) {
      const ux = best.ux * side, uz = best.uz * side;
      let from = null;
      for (let d = .4; d < 1.4 && !from; d += .1) { const x = best.x - ux * d, z = best.z - uz * d; if (!env.blocked(x, z, AVATAR.radius, env.floorAt(x, z)) && !world.waterAt(x, z)) from = [x, z]; }
      if (!from) continue;
      tried++;
      const a = newAvatar(from, Math.atan2(ux, -uz), env);
      let climbed = false;
      for (let i = 0; i < 150; i++) { avatarStep(a, { move: i < 60 ? [ux, uz] : [0, 0], run: false, assist: true, jump: i === 3 }, env, 1 / 60); climbed ||= !!a.climb; }
      if (!climbed) { shut++; continue; }
      over++;
      if (a.y > env.floorAt(a.x, a.z) + .3) on++;
      const home = world.course.buildings.find((b) => !b.pavilion && b.kind !== 'carport' && Math.abs(b.poly[0][0] - a.x) < 300 && inside(a.x, a.z, b.poly));
      if (home || a.stuck || env.blocked(a.x, a.z, AVATAR.radius - .01, a.y) || !world.inBounds(a.x, a.z) || !a.onGround) bad.push([s.id, s.top, home?.id, a.stuck, a.onGround, a.x.toFixed(1), a.z.toFixed(1)]);
    }
  }
  console.log(`${tried} tries: ${over} over (${on} standing on it), ${shut} not`);
  assert.deepEqual(bad.slice(0, 8), [], `${bad.length} of ${over} end somewhere wrong`);
  assert.ok(over > .6 * tried, `${over} of ${tried}`);
});
