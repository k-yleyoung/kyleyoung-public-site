import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildWaterTowers } = await import('../../public/golf/js/water-towers.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { CITY_TOWER: T, cityTowerFoot } = await import('../../public/golf/js/city-water-tower.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const [CX, CZ] = T.center, grade = world.heightAt(CX, CZ);
const tower = buildWaterTowers(world).getObjectByName('city-water-tower');
const [steel, paint] = tower.children;
const points = mesh => { const p = mesh.geometry.attributes.position.array, out = []; for (let i = 0; i < p.length; i += 3) out.push([Math.hypot(p[i] - CX, p[i + 2] - CZ), p[i + 1] - grade, Math.atan2(p[i + 2] - CZ, p[i] - CX)]); return out; };

test('the city tower has the drum, neck and dome measured in the photos and the scan', () => {
  assert.equal(tower.children.length, 2);
  const pts = points(steel), widest = Math.max(...pts.map(p => p[0]));
  assert.ok(Math.abs(widest - 11.25) < .02, `drum radius ${widest}`);
  const drum = pts.filter(p => p[0] > 11.2).map(p => p[1]);
  assert.ok(Math.abs(Math.min(...drum) - 26.2) < .05 && Math.abs(Math.max(...drum) - 32.7) < .05);
  // The scan's returns inside the column's outline average 34.3 m: that is the dome.
  const within = T.dome.filter(([r]) => r < 8.7);
  assert.ok(Math.min(...within.map(d => d[1])) < 34.3 && Math.max(...within.map(d => d[1])) > 34.3);
  // Below the cone nothing stands wider than the fluted column.
  assert.ok(pts.filter(p => p[1] < 22.6).every(p => p[0] < 8.3));
  for (const m of [steel, paint]) assert.ok(m.geometry.attributes.position.array.every(Number.isFinite) && m.geometry.attributes.normal.array.every(Number.isFinite));
  assert.ok((steel.geometry.attributes.position.count + paint.geometry.attributes.position.count) / 3 < 12000, 'stays light');
});

test('48 flutes, smooth round the door, with walls that face outward', () => {
  const p = steel.geometry.attributes.position.array, n = steel.geometry.attributes.normal.array;
  let edges = 0;
  const ring = points(steel).filter(q => Math.abs(q[1] - 14) < 1e-3).map(q => [q[2], q[0]]).sort((a, b) => a[0] - b[0]);
  const crest = ring.filter((q, i) => i === 0 || q[0] - ring[i - 1][0] > 1e-3).map(q => q[1] > 8.12);
  crest.forEach((c, i) => { if (c && !crest[(i + 1) % crest.length]) edges++; });
  assert.equal(edges, 48);
  for (let i = 0; i < p.length; i += 9) {
    if (p[i + 1] - grade > 20 || Math.hypot(p[i] - CX, p[i + 2] - CZ) < 7.5) continue;
    assert.ok(n[i] * (p[i] - CX) + n[i + 2] * (p[i + 2] - CZ) > 0, 'column faces look outward');
  }
  const near = points(steel).filter(q => q[1] > .5 && q[1] < 3 && Math.abs(q[2] - T.door) < .15).map(q => q[0]);
  assert.ok(Math.max(...near) - Math.min(...near) < .02, 'flat wall at the door');
});

test('the painted lines read left to right where the photos show them', () => {
  const letters = tower.userData.letters, read = side => letters.filter(l => l.side === side).sort((a, b) => a.index - b.index).map(l => l.ch).join('');
  assert.deepEqual([read(0), read(1), read(3)], ['CHILLICOTHE', 'HOME OF THE HORNETS', 'Your Community Owned Utility']);
  assert.equal(letters.filter(l => l.side === 2).map(l => l.ch).join(''), 'CMU');
  const bearing = l => Math.atan2(l.position[2] - CZ, l.position[0] - CX), deg = r => r * 180 / Math.PI;
  const span = side => { const a = letters.filter(l => l.side === side).map(l => deg(bearing(l))); return [Math.max(...a), Math.min(...a)]; };
  // Measured on the unrolled photos: the name from -70 to -149, the tag line from 161 on.
  assert.ok(Math.abs(span(0)[0] + 73) < 4 && Math.abs(span(0)[1] + 147) < 4, String(span(0)));
  assert.ok(Math.abs(span(3)[0] - 160) < 4, String(span(3)));
  assert.ok(letters.every(l => l.position[1] - grade > T.shellBottom && l.position[1] - grade < T.shellTop));
});

test('the outline stays solid and the foot has its door, gate and wire fence', () => {
  const b = world.buildingAt(CX, CZ);
  assert.equal(b?.id, T.id);
  assert.equal(b.kind, 'industrial');
  assert.equal(b.poly.length, 19);
  assert.ok(b.style.source === 'seen' && b.fit.features.some(f => f.kind === 'board-fence'));
  assert.equal(cityTowerFoot(b), b);
  assert.equal(cityTowerFoot({ id: 5 }).id, 5);
  const ground = (x, z) => world.heightAt(x, z);
  for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer(), { triangles } = buildBuilding(buf, b, { ground, lod });
    assert.ok(triangles <= (lod === 'far' ? 60 : 1500), `${lod} ${triangles}`);
    let top = -Infinity; for (let i = 1; i < buf.pos.length; i += 3) top = Math.max(top, buf.pos[i]);
    // The plain 34 m wall of the mapped outline no longer stands inside the column.
    assert.ok(top - grade < 5 && buf.pos.length > 0, `${lod} ${top - grade}`);
  }
});

test('the service door stands under the CMU sign, and the gate opens on the drive in the aerial', () => {
  assert.ok(Math.abs(T.door - T.sign) < .02);
  const near = b => b.industrialSite.groups.filter(g => g.near).flatMap(g => g.faces.flatMap(f => f.points ?? f.pts ?? f[0] ?? []));
  const pts = near(world.buildingAt(CX, CZ)).filter(p => Array.isArray(p) && Math.abs(p[2] + 1093.4) < .1);
  const xs = pts.map(p => p[0]);
  // The wire arms on the corner post lean .28 m out.
  assert.ok(xs.length > 0 && Math.abs(Math.min(...xs) - (606.4 - .28)) < .05, String(Math.min(...xs)));
  const gap = [608.38, 608.42].every(x => pts.some(p => Math.abs(p[0] - x) < .08));
  assert.ok(gap, 'the two leaves meet in the middle of the drive');
});
