import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRevue, REVUE_POLES, STAGE_TOP, ANKLE } from '../../public/golf/js/revue.js';

const BPM = { rail: 102, glow: 122, gilt: 112 };
const meshes = group => { const out = []; group.traverse(o => { if (o.isMesh) out.push(o); }); return out; };
const at = (revue, venue, time, tip = 0) => { revue.update(time, time * BPM[venue] / 60, tip); revue.group.updateMatrixWorld(true); };
const palm = (pf, i) => pf.elbow[i].localToWorld(new Vector3(0, -0.31, 0));
const ankle = (pf, i) => pf.foot[i].getWorldPosition(new Vector3());

for (const venue of ['rail', 'glow', 'gilt']) {
  test(`${venue}: three adult performers within draw-call and triangle budgets`, () => {
    const revue = createRevue({ nightclub: venue });
    const list = meshes(revue.group);
    const tris = list.reduce((n, m) => n + m.geometry.index.count / 3, 0);
    assert.equal(revue.performers.length, 3);
    assert.ok(revue.performers.every(p => p.age >= 25 && p.venue === venue));
    assert.ok(list.length < 120, `draw calls ${list.length}`);
    assert.ok(tris < 85000, `triangles ${tris}`);
    assert.equal(new Set(list.map(m => m.geometry)).size, list.length, 'every mesh owns its geometry');
  });

  test(`${venue}: poses stay finite, feet grounded on stage, no per-frame geometry allocation`, () => {
    const revue = createRevue({ nightclub: venue });
    const arrays = meshes(revue.group).map(m => m.geometry.attributes.position.array);
    let planted = 0, frames = 0;
    for (let t = 0; t < 40; t += 0.07) {
      at(revue, venue, t, (t % 9) / 9);
      for (const pf of revue.performers) for (let i = 0; i < 2; i++) {
        const a = ankle(pf, i);
        assert.ok(Number.isFinite(a.x + a.y + a.z));
        assert.ok(a.y > STAGE_TOP + ANKLE * pf.s - 0.012, `${pf.name} foot below stage at t=${t.toFixed(2)}: ${a.y}`);
        if (Math.abs(a.y - (STAGE_TOP + ANKLE * pf.s)) < 0.01) planted++;
        frames++;
      }
    }
    assert.ok(planted / frames > 0.4, `planted ratio ${planted / frames}`);
    meshes(revue.group).forEach((m, i) => assert.equal(m.geometry.attributes.position.array, arrays[i]));
  });

  test(`${venue}: lead keeps real hand contact on the main pole while walking and spinning`, () => {
    const revue = createRevue({ nightclub: venue });
    const lead = revue.performers[0], [px, pz] = REVUE_POLES[0];
    for (const beat of [1, 2.5, 5, 9.5, 10.5]) {
      const t = beat * 60 / BPM[venue];
      at(revue, venue, t);
      const h = palm(lead, 0);
      assert.ok(Math.hypot(h.x - px, h.z - pz) < 0.07, `beat ${beat}: palm ${Math.hypot(h.x - px, h.z - pz).toFixed(3)}m from pole`);
      assert.ok(h.y > STAGE_TOP + 0.9 && h.y < 4.65);
    }
  });
}

test('venues dress performers differently and the lead answers tips toward the audience', () => {
  const rail = createRevue({ nightclub: 'rail' }), glow = createRevue({ nightclub: 'glow' }), gilt = createRevue({ nightclub: 'gilt' });
  assert.notDeepEqual(rail.performers.map(p => p.name), glow.performers.map(p => p.name));
  assert.notDeepEqual(rail.performers.map(p => p.name), gilt.performers.map(p => p.name));
  const c = r => Array.from(r.performers[0].skirt.geometry.attributes.color.array.slice(0, 3));
  assert.notDeepEqual(c(rail), c(glow));
  const t = 6 * 60 / 102;
  at(rail, 'rail', t, 0); const calm = palm(rail.performers[0], 1);
  const r2 = createRevue({ nightclub: 'rail' }); at(r2, 'rail', t, 1); const tipped = palm(r2.performers[0], 1);
  assert.ok(calm.distanceTo(tipped) > 0.05, 'tip changes the lead gesture');
});

test('outer layer is peeled, tossed to the stage and re-dressed each phrase', () => {
  const revue = createRevue({ nightclub: 'glow' }), lead = revue.performers[0];
  const beatTime = b => b * 60 / 122;
  at(revue, 'glow', beatTime(10)); const worn = new Vector3().setFromMatrixPosition(lead.layer.matrixWorld);
  at(revue, 'glow', beatTime(28)); const floor = new Vector3().setFromMatrixPosition(lead.layer.matrixWorld);
  assert.ok(lead.layer.visible);
  assert.ok(floor.y < STAGE_TOP + 0.05 && worn.y > STAGE_TOP + 0.8, `worn ${worn.y} floor ${floor.y}`);
  assert.ok(Math.abs(floor.x) < 1.6 && floor.z > -4 && floor.z < -0.8, 'layer lands on the runway');
  at(revue, 'glow', beatTime(33)); assert.ok(lead.layer.visible);
});

test('skirt flutters during spins and all resources dispose cleanly', () => {
  const revue = createRevue({ nightclub: 'rail' }), lead = revue.performers[0];
  for (let b = 9; b < 10.5; b += 0.05) at(revue, 'rail', b * 60 / 102);
  assert.ok(lead.flare > 0.3, `flare ${lead.flare}`);
  let disposed = 0;
  revue.group.traverse(o => { if (o.isMesh) { o.geometry.addEventListener('dispose', () => disposed++); o.geometry.dispose(); o.material.dispose(); o.userData.ownedTexture?.dispose(); } });
  assert.equal(disposed, meshes(revue.group).length);
});

test('stage shadows track both ankles and fade during lifts', () => {
  const revue = createRevue({ nightclub: 'glow' });
  const {position, color} = revue.group.getObjectByName('Revue stage contacts').geometry.attributes;
  const stride = position.count / (revue.performers.length * 3);
  let off = 0, on = 0;
  for (let t = 0; t < 18; t += .13) {
    at(revue, 'glow', t);
    revue.performers.forEach((pf, index) => {
      for (let i = 0; i < 2; i++) {
        const n = (3 * index + 1 + i) * stride, p = ankle(pf, i);
        assert.ok(Math.hypot(position.getX(n) - p.x, position.getZ(n) - p.z) < .001);
        if (p.y < STAGE_TOP + .12) { assert.ok(color.getW(n) > .8); on++; }
        if (p.y > STAGE_TOP + .45) { assert.equal(color.getW(n), 0); off++; }
      }
    });
  }
  assert.ok(off && on);
});
