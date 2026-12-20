import assert from 'node:assert/strict';
import test from 'node:test';
import { DynamicDrawUsage } from 'three';
import { People } from '../../public/golf/js/people.js';
import { vegUniforms } from '../../public/golf/js/veg-uniforms.js';

const camera = { x: 198, y: 1.6, z: 1689 };
const civilian = id => ({ id, civilian: true, x: 198 + id, y: 0, z: 1690,
  heading: .3, anim: 'walk', look: [id % 6, 2, 1, id % 5] });
function draw(people, time, walkers, lens = camera, options) {
  people.begin(time, lens, options);
  for (const walker of walkers) people.add({ ...walker, t: time });
  people.end();
}

test('moving a stable crowd streams joints and bends without resending dyes or body shape', t => {
  const crowd = new People(32);
  t.after(() => crowd.dispose());
  const actors = Array.from({ length: 30 }, (_, i) => civilian(i + 1));
  draw(crowd, 2, actors);
  const { torso, forearm } = crowd.parts;
  const stable = [torso.instanceColor, torso.geometry.attributes.aBody, forearm.instanceColor,
    forearm.geometry.attributes.aCloth];
  for (const attr of stable) {
    assert.ok(attr.version > 0);
    // WebGPU refreshes DynamicDrawUsage even with an unchanged version.
    assert.notEqual(attr.usage, DynamicDrawUsage);
    attr.clearUpdateRanges();
  }
  const versions = stable.map(a => a.version);
  const elbows = forearm.geometry.attributes.aBody;
  const bends = elbows.version, matrices = torso.instanceMatrix.version;
  for (let i = 1; i <= 12; i++) {
    for (const p of actors) p.z -= .021;
    draw(crowd, 2 + i / 60, actors);
  }
  assert.deepEqual(stable.map(a => a.version), versions);
  assert.ok(stable.every(a => a.updateRanges.length === 0));
  assert.equal(torso.instanceMatrix.version, matrices + 12);
  assert.ok(elbows.version > bends);
  // A compacted crowd can bring completely different people back in the same slots.
  draw(crowd, 3, actors.slice(0, 5));
  draw(crowd, 4, []);
  draw(crowd, 5, actors.reverse());
  assert.ok(forearm.instanceColor.version > versions[2]);
  assert.deepEqual(forearm.instanceColor.updateRanges, [{ start: 0, count: 60 * 3 }]);
});

test('cached civilians match fresh appearance calculations across LOD, tint, season and look edits', t => {
  const warm = new People(8), fresh = new People(8);
  const season = vegUniforms().uVegSeason.value;
  const first = season.clone();
  t.after(() => { season.copy(first); warm.dispose(); fresh.dispose(); });
  const walkers = [civilian(1), civilian(4), civilian(5), civilian(7)];
  const check = (time, lens, options) => {
    // Keep gait, expression time and distance hysteresis in step. Only appearance is recomputed.
    fresh.dressCodes.clear();
    for (const pool of [warm, fresh]) draw(pool, time, walkers, lens, options);
    for (const [key, part] of Object.entries(warm.parts)) {
      const other = fresh.parts[key];
      assert.equal(part.count, other.count, key);
      if (!part.count) continue;
      const active = a => a.array.subarray(0, a.itemSize * part.count);
      for (const k of ['instanceColor', 'instanceMatrix'])
        assert.deepEqual(active(part[k]), active(other[k]), key + ' ' + k);
      for (const k of ['aBody', 'aCloth', 'aExpression'])
        assert.deepEqual(active(part.geometry.attributes[k]), active(other.geometry.attributes[k]), key + ' ' + k);
    }
  };
  season.set(1.25, 1, 1, 0);
  check(0, camera, { tier: 'high' });
  walkers[0].look[3] = 4;
  walkers[1].look[0] = 0;
  walkers[2].tint = 0x0684bf;
  walkers[3].uniform = true;
  check(.1, camera, { tier: 'high' });
  delete walkers[2].tint;
  walkers[3].uniform = false;
  check(.2, { ...camera, z: 1650 }, { tier: 'low' });
  season.set(3.25, 0, 0, 1);
  check(.3, camera, { tier: 'medium', rain: .4 });
  check(.4, camera, { tier: 'high', rain: .4 });
  draw(warm, 32, []);
  assert.equal(warm.dressCodes.size, 0);
});
