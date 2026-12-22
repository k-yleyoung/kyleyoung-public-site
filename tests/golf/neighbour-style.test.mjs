// Buildings that no photo shows take their finishes from the photo-matched ones around them (neighbour-style.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const data = new URL('../../public/golf/data2/', import.meta.url);
const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer, resolveStyle } = await import('../../public/golf/js/houses.js');
const { likelyStyles, unseen } = await import('../../public/golf/js/neighbour-style.js');
const load = () => loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const w = await load(), list = w.course.buildings;
const guessed = list.filter(b => b.likely), seen = list.filter(b => b.style?.source === 'seen');
const ground = (x, z) => w.heightAt(x, z);
const share = (rows, test) => rows.filter(test).length / rows.length;

test('every unseen house, outbuilding, works and shop gets a finish, and nothing else does', () => {
  assert.ok(guessed.length > 1500, String(guessed.length));
  for (const b of list) assert.equal(Boolean(b.likely), unseen(b), String(b.id));
  for (const b of seen) assert.equal(b.likely, undefined, String(b.id));
  assert.ok(guessed.every(b => b.likely.style?.wall && /^#[0-9a-f]{6}$/.test(b.likely.style.wallColour)));
});

test('measured values always win over a likely one', () => {
  for (const b of guessed) {
    const drawn = resolveStyle(b);
    for (const key of ['roofColour', 'wall', 'wallColour', 'trim', 'roofMaterial', 'form']) {
      if (b.style?.[key] != null) assert.equal(drawn[key], b.style[key], `${b.id} ${key}`);
    }
  }
  const b = guessed.find(b => b.kind === 'house'), given = { ...b.style, wall: 'stone', wallColour: '#123456', shutters: null, porch: 'full', source: 'seen' };
  const drawn = resolveStyle({ ...b, style: given });
  assert.deepEqual([drawn.wall, drawn.wallColour, drawn.shutters, drawn.porch, drawn.source], ['stone', '#123456', null, 'full', 'seen']);
});

test('every load gives the same finishes, in whatever order they are asked for', async () => {
  const again = (await load()).course.buildings.filter(b => b.likely);
  assert.equal(again.length, guessed.length);
  const second = new Map(again.reverse().map(b => [b.id, b.likely.style]));
  for (const b of guessed) assert.deepEqual(second.get(b.id), b.likely.style, String(b.id));
});

test('noting who is unseen costs loading next to nothing', () => {
  const copies = Array.from({ length: 8 }, () => ({ buildings: list.map(({ likely, ...b }) => b) }));
  const times = copies.map(course => { const t = performance.now(); likelyStyles(course); return performance.now() - t; });
  assert.ok(Math.min(...times) < 15, times.map(t => t.toFixed(1)).join(' ')); // about 1.5 ms; room for a busy machine
});

test('unseen homes match the photographed ones in town-wide shares', () => {
  const homes = guessed.filter(b => b.kind === 'house').map(b => resolveStyle(b));
  const matched = seen.filter(b => b.kind === 'house' && b.style.wall && b.style.wallColour);
  const features = b => b.fit?.features ?? [];
  const surveyed = matched.filter(b => features(b).some(f => f.kind === 'window' || f.kind === 'door'));
  const light = c => { const n = parseInt(c.slice(1), 16), v = [n >> 16, n >> 8 & 255, n & 255]; return Math.max(...v) + Math.min(...v) > 438 && Math.max(...v) - Math.min(...v) < 26; };
  const near = (name, a, b, within) => assert.ok(Math.abs(a - b) < within, `${name}: ${(a * 100).toFixed(1)} % drawn, ${(b * 100).toFixed(1)} % in photos`);
  near('brick', share(homes, s => s.wall === 'brick'), share(matched, b => /brick/.test(b.style.wall)), .05);
  near('pale walls', share(homes, s => light(s.wallColour)), share(matched, b => light(b.style.wallColour)), .08);
  near('metal roofs', share(homes, s => s.roofMaterial === 'metal'), share(matched, b => b.style.roofMaterial === 'metal'), .05);
  near('chimneys', share(homes, s => s.chimney !== 'none'), share(surveyed, b => features(b).some(f => f.kind === 'chimney')), .06);
  near('shutters', share(homes, s => s.shutters), share(surveyed, b => features(b).some(f => f.kind === 'window' && (f.face ?? 'front') === 'front' && f.shutters)), .06);
  near('attached garages', share(homes, s => s.garage.type === 'attached'), share(surveyed, b => features(b).some(f => f.kind === 'garage-door')), .08);
  near('covered porches', share(homes, s => s.porch !== 'stoop' && s.porch !== 'none'),
    share(surveyed, b => features(b).some(f => f.kind === 'porch' && (f.face ?? 'front') === 'front' && f.roof !== 'none')), .1);
  assert.ok(share(homes, s => s.garage.type === 'carport' || s.garage.type === 'detached') < .02);
});

test('a neighbourhood keeps its own character', () => {
  const west = b => b.poly[0][0] < -600 && b.poly[0][1] > 1200, centre = b => b.poly[0][0] > 0 && b.poly[0][0] < 1200 && b.poly[0][1] > 1300 && b.poly[0][1] < 2400;
  const homes = guessed.filter(b => b.kind === 'house');
  const part = place => homes.filter(place).map(b => resolveStyle(b));
  const garage = s => s.garage.type === 'attached', porch = s => ['full', 'portico'].includes(s.porch);
  assert.ok(share(part(west), garage) > share(part(centre), garage) + .2);
  assert.ok(share(part(centre), porch) > share(part(west), porch) + .2);
  // Next-door copies: the same wall paint on two unseen homes within 30 m stays unusual.
  const at = b => b.poly[0];
  let pairs = 0, same = 0;
  for (let i = 0; i < homes.length; i++) for (let j = i + 1; j < homes.length; j++) {
    if (Math.hypot(at(homes[i])[0] - at(homes[j])[0], at(homes[i])[1] - at(homes[j])[1]) > 30) continue;
    pairs++;
    if (resolveStyle(homes[i]).wallColour === resolveStyle(homes[j]).wallColour) same++;
  }
  assert.ok(pairs > 300 && same / pairs < .05, `${same} of ${pairs}`);
});

test('near and far meshes build inside the budgets, with no warning the plain outline did not already give', () => {
  // Four works and one 16-sided house are over the budget from their measured outline and doors alone; a finish adds nothing.
  for (const b of guessed) {
    const { likely, ...plain } = b, big = b.kind === 'commercial' || b.kind === 'industrial';
    for (const [lod, limit] of [['near', big ? 2500 : 1500], ['far', big ? 120 : 60]]) {
      const mesh = new GeoBuffer(), built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.ok(mesh.pos.every(Number.isFinite), String(b.id));
      if (built.triangles <= limit && !built.warnings.length) continue;
      const before = buildBuilding(new GeoBuffer(), plain, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, before.warnings, `${b.id} ${lod}`);
      assert.ok(built.triangles <= Math.max(limit, before.triangles), `${b.id} ${lod} ${built.triangles}, was ${before.triangles}`);
    }
  }
});
