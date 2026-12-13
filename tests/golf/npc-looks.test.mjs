// Townspeople's bodies and clothes (npc-wardrobe.js) and idle habits (npc-habits.js): adult builds
// only, clothes for the part of town and the season, and smoking only for smokers.
import assert from 'node:assert/strict';
import test from 'node:test';
import { FABRIC, OUTER, ZONE, chillFor, dressZone, physique, wardrobe } from '../../public/golf/js/npc-wardrobe.js';
import { HABIT, idleHabit } from '../../public/golf/js/npc-habits.js';

const SEEDS = Array.from({ length: 1500 }, (_, i) => (Math.imul(i + 1, 0x9e3779b1) >>> 0) || 1);
const share = (list, test) => list.filter(test).length / list.length;

test('every townsperson is an adult build, with all body types and taller men on average', () => {
  const bodies = SEEDS.map((s, i) => physique(s, i % 5 === 0, {}));
  // The gore system treats a torso scaled under 0.85 as a child; no townsperson comes near.
  assert.ok(bodies.every((b) => b.k >= .875 && b.k <= 1.09));
  for (const type of ['slim', 'average', 'heavy', 'muscular']) assert.ok(share(bodies, (b) => b.type === type) > .05, type);
  const mean = (list) => list.reduce((n, b) => n + b.k, 0) / list.length;
  assert.ok(mean(bodies.filter((b) => !b.female)) > mean(bodies.filter((b) => b.female)) + .05);
  assert.ok(bodies.filter((b) => b.older).every((b) => b.stoop > 0));
  assert.deepEqual(physique(SEEDS[7], false, {}), physique(SEEDS[7], false, {}));
});

test('clothes follow the part of town: scrubs by the hospital, business casual on the square', () => {
  const dress = (zone) => SEEDS.map((s) => wardrobe(s, zone, 0, physique(s, false, {}), {}));
  const hospital = dress(ZONE.HOSPITAL), square = dress(ZONE.SQUARE), town = dress(ZONE.TOWN);
  assert.ok(share(hospital, (w) => w.topFabric === FABRIC.SCRUBS) > .4);
  assert.ok(share(square, (w) => w.group === 'business') > .2);
  assert.equal(share(town, (w) => w.group === 'business' || w.group === 'scrubs'), 0);
  assert.ok(share(town, (w) => w.bottomFabric === FABRIC.DENIM) > .3, 'jeans are common');
  assert.equal(dressZone(198.4, 1690.2), ZONE.SQUARE);
  assert.equal(dressZone(374.7, -871.3), ZONE.HOSPITAL);
  assert.equal(dressZone(-3000, 0), ZONE.TOWN);
});

test('layers follow the season: tees and shorts in summer, coats and long sleeves in winter', () => {
  const summer = chillFor(1.25), winter = chillFor(3.25, 1);
  assert.ok(summer < .05 && winter > .95);
  const dress = (chill) => SEEDS.map((s) => wardrobe(s, ZONE.TOWN, chill, physique(s, false, {}), {}));
  const hot = dress(summer), cold = dress(winter);
  assert.ok(share(hot, (w) => w.outer !== OUTER.NONE) < .15);
  assert.ok(share(cold, (w) => w.outer !== OUTER.NONE) > .8);
  assert.ok(share(hot, (w) => w.shorts) > .1);
  assert.equal(share(cold, (w) => w.shorts), 0);
  assert.ok(share(cold, (w) => w.longSleeves) > share(hot, (w) => w.longSleeves));
});

test('caps never sit on long hair; tees are crew necks and oxfords keep their collar', () => {
  for (const s of SEEDS) {
    const body = physique(s, false, {});
    const w = wardrobe(s, ZONE.TOWN, .4, body, {});
    if (w.cap >= 0) assert.ok(body.cut <= 1, 'cap over a short cut');
    if (w.topFabric === FABRIC.FLANNEL) assert.equal(w.crew, false);
    const b = wardrobe(s, ZONE.SQUARE, .4, body, {});
    if (b.topFabric === FABRIC.OXFORD) assert.equal(b.crew, false);
    if (b.topFabric === FABRIC.SCRUBS) assert.equal(b.crew, true);
  }
});

test('only smokers raise a cigarette; others fidget without one', () => {
  const pose = () => ({ armL: [0, 0], armR: [0, 0], elbowL: 0, elbowR: 0, headRx: 0, headRy: 0, torsoRx: 0 });
  let smoked = 0, drag = false;
  for (let t = 0; t < 30; t += .25) {
    const p = pose();
    const flags = idleHabit(p, 12345, t, true, false);
    if (flags & HABIT.CIGARETTE) smoked++;
    if (p.elbowR > 2) drag = true;
    assert.equal(idleHabit(pose(), 12345, t, false, false) & HABIT.CIGARETTE, 0);
  }
  assert.ok(smoked > 0 && drag, 'the hand comes up to the mouth');
});
