import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PANIC, newCrowd, newPerson, joinCrowd, crowdShot, crowdHit, crowdStep, crowdActive, fieldStep, fieldNext, exitRouteClear, coverSpot, seedOf,
} from '../../public/golf/js/interior-panic.js';

// A 12 x 10 m shop: the exit on the south wall (z = +5), a counter on the north side and a shelf
// in the middle; a partition with a gap on the west side.
const layout = {
  size: [12, 10],
  doors: [{ x: 0, z: 5, heading: 0, width: 1.2, exit: true }],
  props: [
    { kind: 'counter', x: 0, z: -3.2, w: 3, d: 0.7, h: 0.95, rot: 0 },
    { kind: 'shelf', x: 2.5, z: 0.5, w: 2.4, d: 0.6, h: 1.8, rot: 0 },
  ],
};
const inBox = (x, z, r, p) => Math.abs(x - p.x) < p.w / 2 + r && Math.abs(z - p.z) < p.d / 2 + r;
const blocked = (x, z, r = 0) => Math.abs(x) > 6 - r || Math.abs(z) > 5 - r && !(Math.abs(x) < 0.6 && z > 0)
  || layout.props.some((p) => inBox(x, z, r, p)) || (Math.abs(x + 3) < 0.1 + r && z < 2);
const seeded = (seed = 3) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

function shop() {
  const clerk = newPerson({ id: 1, role: 'staff', x: 0, z: -4.1, heading: Math.PI, counter: true, till: true });
  const shopper = newPerson({ id: 2, x: 4.5, z: 2.5, heading: 0 });
  const browser = newPerson({ id: 3, x: -1.5, z: 1.5, heading: 0 });
  const kid = newPerson({ id: 4, role: 'child', x: 1.5, z: 3.2 });
  const crowd = newCrowd(layout, [clerk, shopper, browser, kid]);
  return { crowd, clerk, shopper, browser, kid };
}

function run(crowd, seconds, player, extra = {}) {
  const rng = extra.rng ?? seeded();
  const events = [];
  for (let t = 0; t < seconds; t += 0.05) {
    crowdStep(crowd, { dt: 0.05, rng, layout, blocked, player, sees: () => true, ...extra });
    events.push(...crowd.events);
    crowd.events.length = 0;
  }
  return events;
}

test('a drawn gun makes people wary; pointing it gets hands up and the clerk at the till hands over', () => {
  const { crowd, clerk, shopper } = shop();
  const player = { x: 0, z: -2.1, armed: false, aimYaw: null, atTill: false };
  run(crowd, 2, player);
  assert.equal(crowd.alarm, 0);
  assert.ok(crowd.people.every((p) => p.state === 'calm'), 'a holstered gun is no threat');
  player.armed = true;
  run(crowd, 1.5, player);
  assert.ok(crowd.alarm >= 1);
  assert.equal(shopper.state, 'alert');
  // Aim at the clerk (straight north) while standing at the till.
  player.aimYaw = 0;
  player.atTill = true;
  const events = run(crowd, 2.5, player);
  assert.ok(['surrender', 'handover'].includes(clerk.state));
  assert.equal(crowd.alarm, 2);
  const handover = events.filter((e) => e.type === 'handover');
  assert.equal(handover.length, 1, 'one handover per robbery');
  assert.equal(handover[0].id, 1);
});

test('gunfire: screams, patrons run for the exit or hide, staff duck, the room settles afterwards', () => {
  const { crowd, clerk, shopper, browser, kid } = shop();
  const player = { x: -4.5, z: -1, armed: true, aimYaw: Math.PI, atTill: false };
  run(crowd, 0.5, player);
  crowdShot(crowd, player, seeded(9));
  const events = run(crowd, 1.2, player);
  assert.ok(events.some((e) => e.type === 'scream'), 'someone screams');
  assert.equal(clerk.state, 'duck', 'behind the counter');
  assert.ok(['flee', 'hide', 'cower', 'gone'].includes(shopper.state));
  assert.ok(['flee', 'hide', 'cower', 'gone'].includes(browser.state));
  assert.ok(['flee', 'hide', 'gone'].includes(kid.state), 'a child runs or hides, never stands there');
  // Holster and wait: the room settles; those who left stay gone.
  player.armed = false;
  player.aimYaw = null;
  const later = run(crowd, PANIC.calmAfter + PANIC.settle + 12, player);
  assert.ok(later.some((e) => e.type === 'fled'), 'someone made it out');
  assert.equal(crowdActive(crowd), false);
  assert.equal(crowd.alarm, 0);
  assert.ok(later.some((e) => e.type === 'calm'));
  assert.equal(clerk.state, 'calm', 'the clerk gets back up');
  for (const p of crowd.people) assert.ok(['calm', 'gone'].includes(p.state));
});

test('people flee along the exit field around obstacles and leave through the door', () => {
  const crowd = newCrowd(layout, [newPerson({ id: 5, x: -5, z: -4 })]);
  while (!fieldStep(crowd, blocked, 50));
  const f = crowd.field;
  assert.ok(f.ready);
  const way = fieldNext(f, -5, -4);
  assert.ok(way && way[2] > 0);
  // Straight toward the door would hit the partition at x = -3; the field leads around it.
  const p = crowd.people[0];
  p.state = 'flee';
  const events = run(crowd, 12, null);
  assert.equal(p.state, 'gone');
  assert.deepEqual(events.filter((e) => e.type === 'fled').map((e) => e.id), [5]);
});

test('shots and blows: adults stagger, run or go down; children and the protected are never hurt', () => {
  const { crowd, shopper, kid } = shop();
  const rng = seeded(4);
  assert.equal(crowdHit(crowd, shopper, { damage: 24, dir: [1, 0, 0] }, rng), false);
  assert.equal(shopper.health, 36);
  assert.ok(shopper.stunUntil > crowd.time, 'a stagger first');
  assert.ok(['flee', 'hide'].includes(shopper.state));
  assert.equal(crowdHit(crowd, shopper, { damage: 48, dir: [1, 0, 0] }, rng), true);
  assert.equal(shopper.state, 'down');
  assert.ok(shopper.fall.vx > 0);
  assert.equal(crowdHit(crowd, shopper, { damage: 100 }, rng), false, 'already down');
  assert.equal(crowdHit(crowd, kid, { damage: 100, kill: true }, rng), false);
  assert.equal(kid.health, 60);
  assert.notEqual(kid.state, 'down');
  const skater = newPerson({ id: 'rink-skater-0', x: 0, z: 0, fixed: true, protect: true });
  joinCrowd(crowd, skater);
  assert.equal(crowdHit(crowd, skater, { damage: 100, kill: true }, rng), false);
  assert.equal(skater.health, 60);
  // The downed stay down when the room settles.
  run(crowd, 40, null);
  assert.equal(shopper.state, 'down');
});

test('seated and rooted people react where they are; performers run to their own exit', () => {
  const seated = newPerson({ id: 6, x: -5, z: 2, seated: true });
  const dancer = newPerson({ id: 7, role: 'performer', x: 0, z: -2, escape: [4, -4.5] });
  const crowd = newCrowd(layout, [seated, dancer]);
  const player = { x: 0, z: 3, armed: true, aimYaw: Math.PI, atTill: false };
  crowdShot(crowd, player, seeded(2));
  const events = run(crowd, 4, player);
  assert.equal(seated.state, 'cower');
  assert.equal(seated.x, -5);
  assert.equal(dancer.state, 'gone');
  assert.ok(events.some((e) => e.type === 'fled' && e.id === 7));
});

test('an exit route past the shooter is not taken; cover is found on the far side of furniture', () => {
  const { crowd, shopper } = shop();
  assert.equal(exitRouteClear(crowd, shopper, { x: 0.3, z: 4.6 }), false, 'the shooter stands in the doorway');
  assert.equal(exitRouteClear(crowd, shopper, { x: -5, z: -4 }), true);
  const spot = coverSpot(layout, { x: 2.5, z: -0.6 }, { x: 2.5, z: -3 }, blocked);
  assert.ok(spot && spot[1] > 0.8, 'behind the shelf, away from the shooter');
  assert.equal(seedOf('rink-skater-1'), seedOf('rink-skater-1'));
  assert.ok(Number.isInteger(seedOf('club-3')) && Number.isInteger(seedOf(8201)));
});

test('reactions are deterministic for a given random sequence', () => {
  const states = () => {
    const { crowd } = shop();
    const player = { x: -4.5, z: -1, armed: true, aimYaw: Math.PI, atTill: false };
    crowdShot(crowd, player, seeded(11));
    run(crowd, 3, player, { rng: seeded(12) });
    return crowd.people.map((p) => [p.state, p.x.toFixed(3), p.z.toFixed(3)]);
  };
  assert.deepEqual(states(), states());
});

test('a rapid string of shots startles everyone promptly instead of postponing their reaction', () => {
  const { crowd, shopper, browser } = shop();
  const shooter = { x: -5, z: -4.5, armed: true, aimYaw: Math.PI, atTill: false };
  // A shot every 0.3 s for 1.5 s from the far corner: nobody may still be standing about calmly.
  for (let k = 0; k < 5; k++) {
    crowdShot(crowd, shooter, () => 0.9); // slow reflexes: each startle takes longer than the gap between shots
    run(crowd, 0.3, shooter, { sees: () => false });
  }
  for (const p of [shopper, browser]) assert.notEqual(p.state, 'calm', `${p.id} reacted`);
});

test('after shots, a clerk ducking behind the till still empties it when the gun is on them across the counter', () => {
  const { crowd, clerk } = shop();
  const player = { x: 0, z: -2.1, armed: true, aimYaw: Math.PI / 2, atTill: false };
  crowdShot(crowd, player, seeded());
  run(crowd, 2, player);
  assert.ok(['duck', 'cower'].includes(clerk.state), clerk.state);
  player.aimYaw = 0;
  player.atTill = true;
  const events = run(crowd, 3, player);
  assert.equal(events.filter((e) => e.type === 'handover').length, 1);
});

test('performers wait backstage and walk back out once the room is calm, not while anyone is down or a gun is out', () => {
  const stage = () => {
    const dancer = newPerson({ id: 7, role: 'performer', x: 0, z: -2, escape: [4, -4.5] });
    const guest = newPerson({ id: 8, x: -4, z: 3 });
    return { dancer, guest, crowd: newCrowd(layout, [dancer, guest]) };
  };
  const armed = { x: 0, z: 3, armed: true, aimYaw: Math.PI, atTill: false };
  const away = { x: 0, z: 3, armed: false, aimYaw: null, atTill: false };
  let { dancer, guest, crowd } = stage();
  crowdShot(crowd, armed, seeded(2));
  run(crowd, 4, armed);
  assert.equal(dancer.state, 'gone');
  // Still a gun out after the shots: they stay backstage.
  run(crowd, 40, armed);
  assert.equal(dancer.state, 'gone');
  // Holstered and quiet: they come back out and walk to the pole.
  const events = run(crowd, 40, away);
  assert.ok(events.some((e) => e.type === 'return' && e.id === 7));
  assert.equal(dancer.state, 'calm');
  assert.equal(dancer.away, false);
  assert.ok(Math.hypot(dancer.x, dancer.z + 2) < 0.31, `${dancer.x}, ${dancer.z}`);
  // Someone down: the show is over.
  ({ dancer, guest, crowd } = stage());
  crowdShot(crowd, armed, seeded(2));
  crowdHit(crowd, guest, { damage: 999, kill: true });
  run(crowd, 4, armed);
  run(crowd, 60, away);
  assert.equal(guest.state, 'down');
  assert.equal(dancer.state, 'gone');
});

test('another player\'s gun counts too: people watch it, put their hands up to it and face it', () => {
  const { crowd, shopper, clerk } = shop();
  const me = { x: -4.5, z: 3.5, armed: false, aimYaw: null, atTill: false };
  // The other player stands south of the shopper and points a gun at them.
  const other = { id: 'remote:p2', x: 4.5, z: 4.6, armed: true, aimYaw: Math.atan2(0, -(2.5 - 4.6)) };
  run(crowd, 2, me, { threats: [me, other], seesFrom: () => true });
  assert.equal(shopper.state, 'surrender');
  assert.ok(Math.abs(Math.atan2(Math.sin(shopper.heading - Math.PI), Math.cos(shopper.heading - Math.PI))) < 0.3, `faces the gun: ${shopper.heading}`);
  assert.ok(crowd.alarm >= 2);
  // Nobody hands the till to someone who is not at it.
  assert.notEqual(clerk.state, 'handover');
  // Their shot: people run from where it came from.
  crowdShot(crowd, { x: other.x, z: other.z, remote: true }, seeded(4));
  assert.deepEqual(crowd.shooter, { x: 4.5, z: 4.6 });
  crowdShot(crowd, me, seeded(4));
  assert.equal(crowd.shooter, null);
});
