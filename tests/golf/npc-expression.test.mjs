import test from 'node:test';
import assert from 'node:assert/strict';
import { expression } from '../../public/golf/js/npc-face.js';
import { People } from '../../public/golf/js/people.js';
import { hairCardGeometry, HAIR } from '../../public/golf/js/npc-hair.js';

test('greetings reach the cheeks and lids, while phone reading and distress redirect attention', () => {
  const act = traits => expression({}, 71, 1.2, false, 0, traits);
  const rest = act({ anim:'idle' });
  const greet = act({ anim:'idle', greeting:1 });
  const read = act({ anim:'idle', reading:1 });
  assert.ok(greet.smile > .65 && greet.brow > rest.brow && greet.shut > rest.shut);
  assert.ok(read.dy < -.001 && read.brow < 0 && read.smile === 0);
  assert.equal(act({ anim:'watch-traffic', greeting:1 }).smile, 0);
  const afraid = act({ anim:'cower', greeting:1 });
  assert.ok(afraid.smile < 0 && afraid.brow < 0 && afraid.shut >= .5);
  assert.ok(act({ anim:'down' }).shut >= .95);
  assert.ok(act({ anim:'chat', listening:1 }).brow > .5);
});

test('expression weights follow the acting joints, reset between instances and stop in reduced motion', t => {
  const people = new People(4);
  t.after(() => people.dispose());
  const draw = (time, still = false, far = false) => {
    people.begin(time, { x:0, y:1.6, z:far ? 80 : -4 }, { reducedMotion:still });
    for (const [id, greeting] of [[2,1],[17,0],[21,0]]) {
      people.add({ x:id*.05, y:0, z:0, heading:0, anim:'idle', t:time, civilian:true, id, greeting, look:[1,1,1,2] });
    }
    people.end();
    const weights = [];
    for (const [key, p] of Object.entries(people.parts)) {
      if (!key.startsWith('portrait-skin-') || !p.count) continue;
      const attr = p.geometry.attributes.aExpression;
      assert.deepEqual(attr.updateRanges, [{start:0, count:4*p.count}]);
      const brow = people.parts[key.replace('skin','brows')];
      assert.deepEqual(brow.geometry.attributes.aExpression.array, attr.array);
      for (let i=0; i<p.count; i++) weights.push([...attr.array.slice(i*4,i*4+4)]);
    }
    return weights;
  };
  const weights = draw(1.3);
  assert.equal(weights.length,3);
  assert.equal(weights.filter(a => a[0] > .5).length, 1);
  assert.deepEqual(draw(2,true), draw(8,true));
  assert.deepEqual(draw(2,false,true), []);
  assert.equal(people.parts.torso.geometry.attributes.aExpression.version, 0);
});

test('jaw motion and teeth share an opening, listeners never mouth their partner’s words', t => {
  const people = new People(2);
  t.after(() => people.dispose());
  const p = people.parts;
  let sawSpeech = false, sawPause = false;
  for (let step=0; step<130; step++) {
    const sec = step * .08;
    people.begin(sec, { x:0,y:1.5,z:2 });
    for (const id of [22,23]) people.add({ civilian:true, id, x:id-22, y:0, z:0, heading:0,
      t:sec+id*.37, anim:'chat', chatRemaining:12-sec, look:[2,0,1,0] });
    people.end();
    const mouths = p['portrait-speech'];
    let open = 0;
    for (let v=0; v<4; v++) {
      const part = p['portrait-skin-'+v];
      for (let i=0; i<part.count; i++) if (part.geometry.attributes.aExpression.getY(i) > 0) open++;
    }
    assert.equal(mouths.count, open);
    assert.ok(open <= 1);
    if (open) sawSpeech = true;
    else sawPause = true;
  }
  assert.ok(sawSpeech && sawPause);
});

test('the receding cut hugs the sides and leaves the forehead free of isolated cards', () => {
  const hair = hairCardGeometry(HAIR.BALDING);
  const a = hair.getAttribute('position');
  assert.ok(a.count > 300);
  for (let i=0; i<a.count; i++) assert.ok(a.getZ(i) > -.065, 'no loose fringe in front of the eyes');
  hair.dispose();
});
