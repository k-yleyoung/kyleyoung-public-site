import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { GeoBuffer } from '../../public/golf/js/houses.js';
import { signalHeads } from '../../public/golf/js/traffic-signals.js';
import { planStreets, buildStreetItems } from '../../public/golf/js/streetkit.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const items = planStreets(world, () => 'city').get('city');
const signals = items.filter(i => i.type === 'signal');

test('Washington Street signal poles leave the mapped pedestrian ramps open', () => {
  const ramps = items.filter(i => i.type === 'crosswalk-ramp');
  assert.ok(ramps.length>=12);
  for (const { edge:[x,z], sidewalk:[sx,sz], half } of ramps) {
    const dx = sx-x, dz = sz-z;
    for (const mast of signals) {
      const u = Math.max(0,Math.min(1, ((mast.x-x)*dx+(mast.z-z)*dz)/(dx*dx+dz*dz)));
      assert.ok(Math.hypot(mast.x-x-u*dx,mast.z-z-u*dz) > half+.3,
        'keep the base clear of the full approach at '+x+','+z);
    }
  }
  const se = signals.find(s=>s.junction===726 && s.x>150 && s.z>1645);
  const [head] = signalHeads(se,()=>0);
  assert.ok(Math.abs(head.z-1645.6)<.03);
});

test('drivers see the cross street on the mast above their lane at each downtown signal', () => {
  const streets = new Map([[726,'WEBSTER ST'],[773,'JACKSON ST'],[780,'CALHOUN ST'],[781,'POLK ST']]);
  for (const [junction,street] of streets) {
    const arms = signals.filter(s => s.junction===junction);
    assert.ok(arms.length>=3);
    for (const arm of arms) {
      const buffer = new GeoBuffer();
      const [sign] = buildStreetItems(buffer,world,[arm]);
      const approach = world.course.roads[arm.segment].name;
      assert.equal(sign.text, approach==='North Washington Street' ? street : 'N WASHINGTON ST');
      const [a,b] = sign.corners;
      assert.ok((a[2]-b[2])*Math.sin(arm.heading)-(b[0]-a[0])*Math.cos(arm.heading) > 1.5);
      assert.ok(buffer.triangles < 300);
      assert.ok(buffer.nrm.every(Number.isFinite));
    }
  }
});
