import assert from 'node:assert/strict';
import test from 'node:test';
import { People } from '../../public/golf/js/people.js';
import { FABRIC, OUTER, SHIRT_CUT, ZONE, physique, wardrobe } from '../../public/golf/js/npc-wardrobe.js';
import { streetSeed } from '../../public/golf/js/street-gestures.js';
import { SEASON_PHASE } from '../../public/golf/js/veg-season.js';
import { setVegCalendar } from '../../public/golf/js/veg-uniforms.js';

test('shirt cuts follow profession and collar, clear under coats and survive wardrobe scratch reuse', () => {
  const seen = new Set(), scratch = {};
  for (const chill of [0, .48, 1]) for (const zone of Object.values(ZONE)) for (let i = 1; i <= 250; i++) {
    const seed = streetSeed(i), body = physique(seed, i % 6 === 0);
    const p = wardrobe(seed, zone, chill, body, scratch);
    assert.deepEqual(p, wardrobe(seed, zone, chill, body));
    seen.add(p.shirtCut);
    if (p.outer !== OUTER.NONE) assert.equal(p.shirtCut, SHIRT_CUT.PLAIN);
    else if (p.skirt === 2) assert.equal(p.shirtCut, SHIRT_CUT.PLAIN);
    else if (p.group === 'scrubs') assert.equal(p.shirtCut, SHIRT_CUT.SCRUB);
    else if (p.topFabric === FABRIC.OXFORD || p.topFabric === FABRIC.FLANNEL)
      assert.equal(p.shirtCut, SHIRT_CUT.BUTTON);
    else if (p.shirtCut !== SHIRT_CUT.PLAIN) {
      assert.equal(p.shirtCut, SHIRT_CUT.SPORT);
      assert.ok(p.crew && p.topFabric === FABRIC.JERSEY);
    }
  }
  assert.deepEqual(seen, new Set(Object.values(SHIRT_CUT)));
});

const actor = (id, x, z) => ({ id, x, y: 0, z, civilian: true, pack: false, t: 1, anim: 'walk', look: [1, 2, 0, 0] });
const slot = (attribute, i) => attribute.array.slice(attribute.itemSize * i, attribute.itemSize * (i + 1));

test('every shirt cut shares one draw with the real torso transform, dye, movement and body', () => {
  setVegCalendar(SEASON_PHASE.summer);
  const crowd = new People(3);
  try {
    // At Hedrick, a scrub top, sports jersey and flannel coexist in a single crowd.
    const walkers = [actor(4, 374, -871), actor(1, 375, -871), actor(52, 376, -871)];
    const cuts = [SHIRT_CUT.SCRUB, SHIRT_CUT.SPORT, SHIRT_CUT.BUTTON];
    const draw = (z) => {
      crowd.begin(1, { x: 375, y: 1.5, z }, { tier: 'low' });
      for (const w of walkers) crowd.add(w);
      crowd.end();
    };
    draw(-874);
    const { torso } = crowd.parts, batches = crowd.shirts.batches;
    // The cuts are one mesh: aInner.x names a vertex's cut (+1), aCloth.w the cut an instance wears,
    // and the shared shader folds the rest away.
    assert.equal(batches.length, 1);
    const [mesh] = batches, attr = mesh.geometry.attributes;
    assert.ok(mesh.isInstancedMesh && mesh.visible && !mesh.castShadow);
    assert.equal(mesh.count, 3);
    assert.equal(mesh.material, torso.material);
    assert.ok(attr.aTextile.array.every(t => t === 9), 'uses the torso joint and fabric shader');
    assert.ok(attr.position.count / 3 < 420);
    for (const a of [attr.position, attr.normal, attr.color]) assert.ok(a.array.every(Number.isFinite));
    const v = attr.normal.array;
    for (let j = 0; j < v.length; j += 3) assert.ok(Math.abs(Math.hypot(v[j], v[j+1], v[j+2]) - 1) < 1e-5);
    const codes = new Set();
    for (let j = 0; j < attr.aInner.count; j++) codes.add(attr.aInner.getX(j));
    assert.deepEqual([...codes].sort(), cuts.map(c => c + 1).sort());
    for (const [i, cut] of cuts.entries()) {
      assert.deepEqual(slot(mesh.instanceMatrix, i), slot(torso.instanceMatrix, i));
      for (const key of ['aBody', 'aCloth']) {
        const worn = [...slot(torso.geometry.attributes[key], i)];
        if (key === 'aCloth') {
          if (worn[0] > 31.5) worn.splice(0, 3, worn[0] - 32, 0, 0); // a tucked shirt has no swinging hem
          worn[3] = cut + 1;
        }
        assert.deepEqual([...slot(attr[key], i)], worn);
      }
      if (cut === SHIRT_CUT.SPORT) assert.notDeepEqual(slot(mesh.instanceColor, i), slot(torso.instanceColor, i));
      else assert.deepEqual(slot(mesh.instanceColor, i), slot(torso.instanceColor, i));
    }
    const versions = () => batches.map(m => [m.instanceMatrix.version, m.instanceColor.version,
      m.geometry.attributes.aBody.version, m.geometry.attributes.aCloth.version]);
    const before = versions();
    draw(-882);
    assert.ok(batches.every(m => !m.visible && m.count === 0));
    assert.deepEqual(versions(), before, 'unused shirt batches upload nothing');
    assert.equal(torso.count, 3);
    draw(-874);
    assert.ok(mesh.visible && mesh.count === 3);
  } finally { crowd.dispose(); }
});

test('daypack straps, police chest gear and player styles take priority, tucked shirts never copy a belt tint as motion', () => {
  const crowd = new People(5);
  try {
    crowd.begin(2, { x: 198, y: 1.6, z: 1687 });
    const oxford = actor(7, 198, 1690);
    for (const extra of [{ pack: true }, { uniform: true }, { outfit: -1 }, { civilian: false, outfit: 1 }, {}]) {
      crowd.add({ ...oxford, ...extra });
    }
    crowd.end();
    const [shirts] = crowd.shirts.batches;
    assert.equal(shirts.count, 1);
    assert.deepEqual([...slot(shirts.geometry.attributes.aCloth, 0)], [FABRIC.OXFORD, 0, 0, SHIRT_CUT.BUTTON + 1]);
    assert.equal(crowd.parts.daypack.count, 1);
    assert.equal(crowd.parts.jacket.count, 1);
    assert.equal(crowd.parts['uniform-chest'].count, 1);
  } finally { crowd.dispose(); }
});
