// Damaged building geometry (destruct-mesh.js): the breach is cut out of the house's own mesh with framing in its
// jambs, fallen roof bays leave the sky showing, and a collapse leaves a low ruin instead of the house.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { buildDamaged, describeGeometry, intactBuilding, forgetBuilding } from '../../public/golf/js/destruct-mesh.js';
import { DestructionState } from '../../public/golf/js/destruct-state.js';
import { edgeFrames } from '../../public/golf/js/destruct-collide.js';
import { paintedWorld, building, rect } from './vehicle-helpers.mjs';
import { seeded } from './drive-helpers.mjs';

function house(id) {
  const b = { ...building(rect(-8, -18, 8, -8), 6, id), kind: 'house', roof: 'gable', ridge: 7.5, style: { wall: 'siding' } };
  const world = paintedWorld({ buildings: [b] });
  const opts = { ground: (x, z) => world.heightAt(x, z), lod: 'near' };
  const describe = (bb) => {
    const { buf, result } = intactBuilding(bb, bb.poly.map(p => [...p]), opts, 'near');
    return describeGeometry(buf, result, bb, edgeFrames(bb.poly));
  };
  const st = new DestructionState(world, { rng: seeded(9), describe });
  return { b, world, opts, st };
}

/** Wall-material vertices on the south face (z = -8) whose x and height fall in a box. */
function wallVertsIn(buf, x0, x1, y0, y1) {
  let n = 0;
  for (let v = 0; v < buf.pos.length / 3; v++) {
    const x = buf.pos[v * 3], y = buf.pos[v * 3 + 1], z = buf.pos[v * 3 + 2];
    if (Math.abs(z + 8) > 0.02 || x <= x0 || x >= x1 || y <= y0 || y >= y1) continue;
    if (buf.mat[v] === MAT.SIDING || buf.mat[v] === MAT.PLAIN) n++;
  }
  return n;
}

test('a breach removes the siding in the hole and adds framing round it', () => {
  const { b, opts, st, world } = house('m1');
  const rec = st.record('m1');
  const g = rec.floor;
  const ground = (x, z) => world.heightAt(x, z);
  const before = new GeoBuffer();
  buildDamaged(before, b, opts, rec, ground);
  st.damageBuilding('m1', [0.4, g + 0.8, -8], 2e5, 'vehicle', { normal: [0, 1] });
  const hole = st.buildingDamage('m1').holes[0];
  assert.ok(hole);
  const after = new GeoBuffer();
  buildDamaged(after, b, opts, rec, ground);
  const [hx0, hx1] = [Math.min(hole.a[0], hole.b[0]), Math.max(hole.a[0], hole.b[0])];
  const inner = [hx0 + 0.3, hx1 - 0.3, hole.y0 + 0.3, hole.y1 - 0.3];
  assert.ok(wallVertsIn(before, ...inner) + before.triangles > 0);
  assert.equal(wallVertsIn(after, ...inner), 0, 'no siding left in the hole');
  assert.ok(after.triangles > before.triangles, 'jambs, studs and broken edges were added');
  const wood = after.mat.filter(m => m === MAT.WOOD).length;
  assert.ok(wood > before.mat.filter(m => m === MAT.WOOD).length, 'framing shows in the breach');
  forgetBuilding('m1');
});

test('a collapse leaves a ruin far lower than the house', () => {
  const { b, opts, st, world } = house('m2');
  const rec = st.record('m2');
  st.collapseBuilding('m2', { kind: 'impact' });
  for (let t = 0; t < 15; t += 0.1) st.update(0.1);
  assert.equal(st.buildingDamage('m2').collapsed.style, 'rubble');
  const buf = new GeoBuffer();
  buildDamaged(buf, b, opts, rec, (x, z) => world.heightAt(x, z));
  let top = -Infinity;
  for (let v = 1; v < buf.pos.length; v += 3) top = Math.max(top, buf.pos[v]);
  assert.ok(buf.triangles > 50, 'there is a ruin to see');
  assert.ok(top < rec.floor + 3, `ruin top ${top - rec.floor} m above the floor`);
  forgetBuilding('m2');
});
