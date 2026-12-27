// Buildings that no photo shows take their finishes from the photo-matched ones around them (neighbour-style.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const data = new URL('../../public/golf/data2/', import.meta.url);
const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer, MAT, resolveStyle } = await import('../../public/golf/js/houses.js');
const { likelyStyles, unseen } = await import('../../public/golf/js/neighbour-style.js');
const load = () => loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const w = await load(), list = w.course.buildings;
const guessed = list.filter(b => b.likely), seen = list.filter(b => b.style?.source === 'seen');
const ground = (x, z) => w.heightAt(x, z);
const share = (rows, test) => rows.filter(test).length / rows.length;
// Photos leave fewer unseen homes with each round. For the checks that count over many homes, a third of the photographed ones
// are put back to what the map knows of them, so the sample stays large; the homes unseen today are all in it.
const mapped = ({ id, kind, poly, front, height, ridge, roof, storeys, driveway, driveways, style }) =>
  ({ id, kind, poly, front, height, ridge, roof, storeys, driveway, driveways, style: { roofColour: style.roofColour } });
function manyUnseen() {
  const buildings = list.map(({ likely, ...b }) => (b.kind === 'house' && b.style?.source === 'seen' && Math.abs(b.id) % 3 === 0 ? mapped(b) : b));
  likelyStyles({ buildings });
  const homes = buildings.filter(b => b.kind === 'house' && b.likely), ids = new Set(homes.map(b => b.id));
  assert.ok(guessed.every(b => b.kind !== 'house' || ids.has(b.id)) && homes.length > 1200, `${homes.length} homes`);
  return homes;
}

test('every unseen house, outbuilding, works, shop and public building gets a finish, and nothing else does', () => {
  assert.ok(guessed.length > 0);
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

test('homes and public buildings styled by rule before the photos keep what was measured and lose the guesses', () => {
  const ruled = guessed.filter(b => b.style?.source === 'rule' || b.style?.source === 'aerial');
  assert.ok(ruled.length > 0);
  for (const b of ruled) {
    assert.ok(b.style.wall === undefined && b.style.wallColour === undefined && b.style.shutters === undefined || b.kind !== 'house', String(b.id));
    const drawn = resolveStyle(b);
    assert.equal(drawn.wallColour, b.likely.style.wallColour, String(b.id));
    if (b.style.roofColour) assert.equal(drawn.roofColour, b.style.roofColour);
    if (b.style.storeys) assert.equal(drawn.storeys, b.style.storeys);
  }
  // The rule made half of them brick; about one matched home in seven is.
  const homes = ruled.filter(b => b.kind === 'house');
  assert.ok(share(homes, b => b.likely.style.wall === 'brick') < .45);
  // Buildings of one campus share their walls.
  const school = guessed.filter(b => b.kind === 'school' && b.poly[0][0] > 60 && b.poly[0][0] < 140 && b.poly[0][1] < -1500);
  assert.ok(new Set(school.map(b => resolveStyle(b).wallColour)).size <= 1);
});

test('every load gives the same finishes, in whatever order they are asked for', async () => {
  const again = (await load()).course.buildings.filter(b => b.likely);
  assert.equal(again.length, guessed.length);
  const second = new Map(again.reverse().map(b => [b.id, b.likely.style]));
  for (const b of guessed) assert.deepEqual(second.get(b.id), b.likely.style, String(b.id));
});

test('noting who is unseen costs loading next to nothing', () => {
  // Against a fixed piece of arithmetic timed in turn with it, so a slow or busy machine slows both: about 13 ms on a
  // quiet MacBook, where the yardstick takes about 20 ms, a ratio of 0.6; other processors differ, hence the room.
  const yardstick = () => { let h = 1; for (let i = 0; i < 1.2e7; i++) h = Math.imul(h ^ i, 0x9e3779b1) ^ h >>> 15; return h; };
  const timed = f => { const t = performance.now(); f(); return performance.now() - t; };
  const load = [], yard = [];
  for (let n = 0; n < 12; n++) {
    const course = { buildings: list.map(({ likely, ...b }) => b) };
    load.push(timed(() => likelyStyles(course))); yard.push(timed(yardstick));
  }
  const ratio = Math.min(...load) / Math.min(...yard);
  assert.ok(ratio < 1.6, `${ratio.toFixed(2)} yardsticks; ${load.map(t => t.toFixed(1)).join(' ')} against ${yard.map(t => t.toFixed(1)).join(' ')} ms`);
});

// Every trait's share among the unseen homes against the matched ones. The unseen homes lie more in the west and south, where
// porches are fewer and doors whiter, so each district's matched share counts by its number of unseen homes.
function compareShares(homes, photographed) {
  const mid = b => b.poly.reduce(([x, z], p) => [x + p[0] / b.poly.length, z + p[1] / b.poly.length], [0, 0]);
  const district = b => { const [x, z] = mid(b); return z < -200 ? 0 : x < -600 ? 1 : z < 1200 ? 2 : z > 3000 ? 3 : z > 2300 ? 4 : x > 1200 ? 5 : 6; };
  const pale = c => { const n = parseInt(c.slice(1), 16), v = [n >> 16, n >> 8 & 255, n & 255]; return Math.max(...v) + Math.min(...v) > 438 && Math.max(...v) - Math.min(...v) < 26; };
  const wide = b => { const [x, z] = mid(b), c = Math.cos(b.front), s = Math.sin(b.front), u = b.poly.map(p => (p[0] - x) * c + (p[1] - z) * s); return Math.max(...u) - Math.min(...u); };
  const front = f => (f.face ?? 'front') === 'front', shows = (b, test) => b.fit.features.some(test);
  const matched = photographed.filter(b => b.kind === 'house' && b.style.wall && b.style.wallColour);
  const surveyed = matched.filter(b => b.fit?.features?.some(f => f.kind === 'window' || f.kind === 'door'));
  const drawn = homes.map(b => [district(b), resolveStyle(b)]), sided = wall => ['siding', 'wood', 'board'].includes(wall);
  const compare = (name, from, unseen, photo, within) => {
    let want = 0, all = 0;
    for (let d = 0; d < 7; d++) {
      const known = from.filter(b => district(b) === d).map(photo).filter(v => v !== null), here = drawn.filter(r => r[0] === d && unseen(r[1]) !== null).length;
      if (known.length) { want += here * known.filter(Boolean).length / known.length; all += here; }
    }
    const rows = drawn.map(r => unseen(r[1])).filter(v => v !== null), got = rows.filter(Boolean).length / rows.length;
    assert.ok(Math.abs(got - want / all) < within, `${name}: ${(got * 100).toFixed(1)} % drawn, ${(want / all * 100).toFixed(1)} % in photos`);
  };
  compare('brick', matched, s => s.wall === 'brick', b => /brick/.test(b.style.wall), .05);
  compare('pale walls', matched, s => pale(s.wallColour), b => pale(b.style.wallColour), .08);
  compare('white siding', surveyed, s => sided(s.wall) ? pale(s.wallColour) : null, b => sided(b.style.wall) ? pale(b.style.wallColour) : null, .05);
  // Wider than walls: the few hundred homes left take their roof from their own colour in the aerial, not only from the street.
  compare('metal roofs', matched, s => s.roofMaterial === 'metal', b => b.style.roofMaterial === 'metal', .07);
  compare('chimneys', surveyed, s => s.chimney !== 'none', b => shows(b, f => f.kind === 'chimney'), .06);
  compare('shutters', surveyed, s => Boolean(s.shutters), b => shows(b, f => f.kind === 'window' && front(f) && f.shutters), .06);
  compare('attached garages', surveyed, s => s.garage.type === 'attached', b => shows(b, f => f.kind === 'garage-door'), .08);
  compare('covered porches', surveyed, s => s.porch !== 'stoop' && s.porch !== 'none', b => shows(b, f => f.kind === 'porch' && front(f) && f.roof !== 'none'), .1);
  compare('full porches', surveyed, s => s.porch === 'full', b => shows(b, f => f.kind === 'porch' && front(f) && f.roof !== 'none' && ((f.u1 ?? .6) - (f.u0 ?? .4)) * wide(b) >= 4), .06);
  compare('white doors', surveyed, s => pale(s.door), b => { const d = b.fit.features.find(f => f.kind === 'door' && front(f) && f.colour); return d ? pale(d.colour) : null; }, .08);
  compare('dormers', surveyed, s => s.dormers.count > 0, b => shows(b, f => f.kind === 'dormer' && front(f)), .035);
  assert.ok(drawn.some(r => r[1].dormers.count), 'no dormers');
  assert.ok(share(drawn, r => ['carport', 'detached'].includes(r[1].garage.type)) < .02);
}

test('unseen homes match the photographed ones of their district, trait by trait', () => {
  compareShares(guessed.filter(b => b.kind === 'house'), seen);
});

test('the shares follow whatever homes are matched: any 30 percent of them left out', () => {
  let r = 20261221;
  const random = () => (r = Math.imul(r, 1103515245) + 12345 & 0x7fffffff) / 0x7fffffff;
  for (let trial = 0; trial < 6; trial++) {
    const buildings = list.filter(b => b.style?.source !== 'seen' || random() >= .3).map(({ likely, ...b }) => b);
    likelyStyles({ buildings });
    const kept = buildings.filter(b => b.style?.source === 'seen');
    assert.ok(kept.length < seen.length * .76, String(kept.length));
    compareShares(buildings.filter(b => b.likely && b.kind === 'house'), kept);
  }
});

test('a garage in the side wall opens onto a drive', () => {
  const homes = guessed.filter(b => b.kind === 'house' && !b.style?.source && !b.door && b.likely.style.garage.faces === 'side');
  assert.ok(homes.length > 0);
  let paved = 0;
  for (const b of homes) {
    const mesh = new GeoBuffer();
    buildBuilding(mesh, b, { ground, lod: 'near', yardWorld: w });
    if (mesh.mat.includes(MAT.DRIVE_SLAB)) paved++;
  }
  assert.ok(paved / homes.length > .4, `${paved} of ${homes.length}`);
});

test('a neighbourhood keeps its own character', () => {
  const west = b => b.poly[0][0] < -600 && b.poly[0][1] > 1200, centre = b => b.poly[0][0] > 0 && b.poly[0][0] < 1200 && b.poly[0][1] > 1300 && b.poly[0][1] < 2400;
  const homes = manyUnseen();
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
  assert.ok(pairs > 100 && same / pairs < .05, `${same} of ${pairs}`);
});

test('garage doors stand on the ground, not in it', () => {
  const doors = new Set([MAT.GARAGE, MAT.GARAGEWIN, MAT.SECTIONAL_GARAGE]);
  let all = 0, buried = 0;
  for (const b of manyUnseen()) {
    if (b.likely.style.garage.type !== 'attached') continue;
    const mesh = new GeoBuffer();
    buildBuilding(mesh, b, { ground, lod: 'near', yardWorld: w });
    let foot = Infinity, soil = -Infinity;
    mesh.mat.forEach((m, i) => {
      if (!doors.has(m)) return;
      foot = Math.min(foot, mesh.pos[i * 3 + 1]);
      soil = Math.max(soil, ground(mesh.pos[i * 3], mesh.pos[i * 3 + 2]));
    });
    if (foot === Infinity) continue;
    all++;
    if (soil - foot > .6) buried++;
  }
  assert.ok(all > 300 && buried / all < .02, `${buried} of ${all}`);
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
