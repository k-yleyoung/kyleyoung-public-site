import './three-register.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { packIndoorShot, readIndoorShot, packIndoorBlow, readIndoorBlow, packIndoorPresence } from '../../public/golf/js/interior-wire.js';
import { acceptIndoorShot, acceptIndoorBlow, partAt, PVP } from '../../public/golf/js/interior-pvp.js';
import { clearLine } from '../../public/golf/js/interior-combat.js';
import { WEAPONS, damageAt } from '../../public/golf/js/combat.js';
import { InteriorFray, interiorRemote } from '../../public/golf/js/interior-fray.js';
import { InteriorGuests, guestOf } from '../../public/golf/js/interior-guests.js';

// A 10 x 8 m room with a partition at x = 0 from the south wall to z = 1 (open to the north of it).
const room = {
  size: [10, 8], height: 3, wallHeight: 3, floor: 0,
  walls: [[-5, -4, 5, -4], [5, -4, 5, 4], [5, 4, -5, 4], [-5, 4, -5, -4], [0, -4, 0, 1]],
  doors: [{ x: -3, z: 4, heading: 0, width: 1.2, exit: true }],
  props: [],
};
const clear = (a, b) => clearLine(room, a, b);
const opts = (extra = {}) => ({ weapons: WEAPONS, damageAt, clear, since: 1, ...extra });
const me = { id: 'p2', x: 3, y: 0, z: 2 };

/** A shot from (-3, 2) east at me, through the wire and back. */
function shotAtMe({ weapon = 'pistol', damage = 24, point = [2.75, 1.3, 2], origin = [-3, 1.4, 2], at = [-3.1, 0, 2, Math.PI / 2], shots = 1, id = 'p2' } = {}) {
  const msg = packIndoorShot({ building: 857, at, weapon, origin, ends: [point], victims: [{ id, damage, point, shots }] });
  return readIndoorShot(JSON.parse(JSON.stringify(msg)), WEAPONS);
}

test('a player hit travels with the shot and the blow, and junk is refused', () => {
  const shot = shotAtMe();
  assert.deepEqual(shot.victims, [{ id: 'p2', damage: 24, point: [2.75, 1.3, 2], shots: 1 }]);
  const msg = packIndoorShot({ building: 857, weapon: 'pistol', origin: [0, 1.4, 0], ends: [[0, 1.4, -3]],
    victims: [{ id: 'p2', damage: 24, point: [0, 1.4, -3] }, { id: 'bad id!', damage: 5, point: [0, 1, 0] }, { id: 'p3', damage: 0, point: [0, 1, 0] }] });
  assert.deepEqual(msg.v, [['p2', 24, 0, 1.4, -3, 1]], 'only well-formed hits are sent');
  assert.equal(packIndoorShot({ building: 857, weapon: 'pistol', origin: [0, 1.4, 0], ends: [[0, 1.4, -3]] }).v, undefined, 'no field when nobody was hit');
  const good = packIndoorShot({ building: 857, weapon: 'pistol', origin: [0, 1.4, 0], ends: [[0, 1.4, -3]], victims: [{ id: 'p2', damage: 24, point: [0, 1.4, -3] }] });
  for (const v of [[['p2', 24, 0, 1.4]], [['p2', -1, 0, 1, 0, 1]], [['p2', 24, 0, 1, 0, 9]], [['p2', 24, 0, 1, 0, 1.5]], [['<p>', 24, 0, 1, 0, 1]],
    [['p2', 24, 0, NaN, 0, 1]], [['p2', 24, 0, 1, 0, 1], ['p2', 24, 0, 1, 0, 1]], Array.from({ length: 4 }, (_, i) => ['p' + i, 5, 0, 1, 0, 1]), 'p2']) {
    assert.equal(readIndoorShot({ ...good, v }, WEAPONS), null, JSON.stringify(v));
  }
  // A blow: one swing, damage held to three times the weapon's.
  const blow = packIndoorBlow({ building: 857, at: [2, 0, 2, Math.PI / 2], weapon: 'bat', victims: [{ id: 'p2', damage: 27, point: [3, 1.45, 2] }] });
  assert.deepEqual(readIndoorBlow(blow, WEAPONS).victims, [{ id: 'p2', damage: 27, point: [3, 1.45, 2], shots: 1 }]);
  assert.equal(readIndoorBlow({ ...blow, v: [['p2', 200, 3, 1.45, 2, 1]] }, WEAPONS), null);
  assert.equal(readIndoorBlow({ ...blow, v: [['p2', 27, 3, 1.45, 2, 2]] }, WEAPONS), null);
});

test('a shot on me is taken when it could have happened: in sight, in range, on my body, no more than the gun does', () => {
  const hit = acceptIndoorShot(shotAtMe(), me, opts());
  assert.ok(hit);
  assert.equal(hit.damage, 24);
  assert.equal(hit.part, 'torso');
  assert.equal(hit.weapon, 'pistol');
  assert.ok(Math.abs(hit.dir[0] - 1) < 0.01, 'from the west');
  // A head shot does more and says so.
  const head = acceptIndoorShot(shotAtMe({ point: [2.75, 1.62, 2], damage: 24 * 1.8 }), me, opts());
  assert.equal(head.part, 'head');
  assert.equal(partAt(0, 0.4), 'legs');
  // A few steps of lag are fine; across the room is not.
  assert.ok(acceptIndoorShot(shotAtMe({ point: [1.8, 1.3, 2] }), me, opts()));
  assert.equal(acceptIndoorShot(shotAtMe({ point: [-1, 1.3, 2] }), me, opts()), null);
  assert.equal(acceptIndoorShot(shotAtMe({ point: [2.75, 2.6, 2] }), me, opts()), null, 'over my head');
  // Through the partition: refused (the shooter south-west of it, me south-east).
  const behind = { id: 'p2', x: 3, y: 0, z: -2 };
  assert.equal(acceptIndoorShot(shotAtMe({ origin: [-3, 1.4, -2], at: [-3.1, 0, -2, 0], point: [2.75, 1.3, -2] }), behind, opts()), null);
  // More damage than the gun can do, more rounds than it fires, a shooter far from the muzzle.
  assert.equal(acceptIndoorShot(shotAtMe({ damage: 120 }), me, opts()), null);
  assert.equal(acceptIndoorShot(shotAtMe({ damage: 48, shots: 2 }), me, opts({ since: 0.1 })), null, 'a pistol cannot fire twice in 0.1 s');
  assert.ok(acceptIndoorShot(shotAtMe({ damage: 48, shots: 2 }), me, opts({ since: 0.4 })));
  assert.ok(acceptIndoorShot(shotAtMe({ weapon: 'smg', damage: 17 * 4, shots: 4 }), me, opts({ since: 0.3 })), 'an SMG burst');
  assert.equal(acceptIndoorShot(shotAtMe({ at: [-9, 0, 2, 0] }), me, opts()), null);
  // A shotgun's pellets add up.
  assert.ok(acceptIndoorShot(shotAtMe({ weapon: 'shotgun', damage: 70 }), me, opts()));
  // Somebody else's hit, a melee weapon, or no line test: nothing.
  assert.equal(acceptIndoorShot(shotAtMe({ id: 'p9' }), me, opts()), null);
  assert.equal(acceptIndoorShot({ ...shotAtMe(), weapon: 'bat' }, me, opts()), null);
  assert.equal(acceptIndoorShot(shotAtMe(), me, { weapons: WEAPONS }), null);
});

test('a punch or a swing on me is taken only in reach, in front, in sight and at the weapon\'s damage', () => {
  const blow = (at, damage = 27, weapon = 'bat') => readIndoorBlow(packIndoorBlow({ building: 857, at, weapon, victims: [{ id: 'p2', damage, point: [3, 1.45, 2] }] }), WEAPONS);
  const hit = acceptIndoorBlow(blow([1.6, 0, 2, Math.PI / 2]), me, { weapons: WEAPONS, clear });
  assert.ok(hit);
  assert.equal(hit.damage, 27);
  assert.equal(hit.part, 'torso');
  assert.equal(acceptIndoorBlow(blow([1.6, 0, 2, -Math.PI / 2]), me, { weapons: WEAPONS, clear }), null, 'facing away');
  assert.equal(acceptIndoorBlow(blow([-2, 0, 2, Math.PI / 2]), me, { weapons: WEAPONS, clear }), null, 'out of reach');
  assert.equal(acceptIndoorBlow(blow([1.6, 0, 2, Math.PI / 2], 60), me, { weapons: WEAPONS, clear }), null, 'too hard');
  assert.ok(acceptIndoorBlow(blow([1.8, 0, 2, Math.PI / 2], 10, 'fist'), me, { weapons: WEAPONS, clear }));
  // Across the partition: no.
  const behind = { id: 'p2', x: 0.5, y: 0, z: -2 };
  assert.equal(acceptIndoorBlow(blow([-0.6, 0, -2, Math.PI / 2]), behind, { weapons: WEAPONS, clear }), null);
  assert.ok(PVP.blowSlack > 0);
});

/** An InteriorFray reduced to what the hit checks touch. */
function victimFray({ mode = 'interior', school = false, protectedPlayer = false, health = 100 } = {}) {
  const taken = [], sent = [];
  const r = {
    time: 10, world: { safeZoneAt: () => (school ? { kind: 'school', name: 'High School' } : null) },
    player: { mode, x: 20, z: 0, health, protected: protectedPlayer },
    avatar: { x: 3, y: 0, z: 2, heading: 0 },
    net: { me: 'p2', online: true, sendLiveEv: (m) => { sent.push(m); return true; } },
    receiveIndoorHit(amount, from, hit) {
      taken.push({ amount, from, hit });
      this.player.health -= amount;
      if (this.player.health <= 0) this.player.mode = 'down';
      return true;
    },
  };
  const inside = { b: { id: 857, kind: school ? 'school' : 'commercial' }, layout: room };
  r.inside = inside;
  const fray = Object.create(InteriorFray.prototype);
  Object.assign(fray, { r, inside, layout: room, dead: false, gore: null });
  return { fray, r, taken, sent };
}

test('the struck player\'s own client applies a checked hit, and a killing one leaves their body for the others', () => {
  let { fray, r, taken, sent } = victimFray();
  assert.equal(fray.shotAtMe(shotAtMe(), 1), true);
  assert.equal(taken.length, 1);
  assert.equal(taken[0].amount, 24);
  assert.deepEqual(taken[0].from, [-3, 1.4, 2]);
  assert.equal(sent.length, 0, 'still standing: nothing more to say');
  // A blow from just in front.
  const blow = readIndoorBlow(packIndoorBlow({ building: 857, at: [1.8, 0, 2, Math.PI / 2], weapon: 'fist', victims: [{ id: 'p2', damage: 10, point: [3, 1.45, 2] }] }), WEAPONS);
  assert.equal(fray.blowAtMe(blow), true);
  assert.equal(taken[1].amount, 10);
  // Killed: down, and one last presence lying where they fell.
  ({ fray, r, taken, sent } = victimFray({ health: 20 }));
  assert.equal(fray.shotAtMe(shotAtMe(), 1), true);
  assert.equal(r.player.mode, 'down');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].k, 'in-pos');
  assert.equal(sent[0].a, 'down');
  assert.deepEqual(sent[0].p.slice(0, 3), [3, 0, 2]);
  // Never a golfer in a round, never at a school, never a refused claim.
  for (const o of [{ protectedPlayer: true }, { school: true }, { mode: 'golf' }]) {
    ({ fray, taken } = victimFray(o));
    assert.equal(fray.shotAtMe(shotAtMe(), 1), false, JSON.stringify(o));
    assert.equal(taken.length, 0);
  }
  ({ fray, taken } = victimFray());
  assert.equal(fray.shotAtMe(shotAtMe({ damage: 300 }), 1), false);
  assert.equal(taken.length, 0);
});

test('a player killed inside lies there for the others, is no longer a target, and the kill is the attacker\'s heat', () => {
  const added = [];
  const ip = { count: 0, max: 18, add(s) { added.push({ ...s }); this.count++; } };
  const v = { id: 'p7', connected: true, state: { mode: 3, x: 10, z: 0 }, name: 'Vic', color: '#ffcc00' };
  const roam = { time: 10, world: { safeZoneAt: () => null }, player: { mode: 'interior', x: 20, z: 0 }, avatar: { x: 0, y: 0, z: 0 },
    net: { remote: new Map([['p7', v]]) }, inside: { b: { id: 857 }, layout: { floor: 0 }, fray: { remoteFire: () => true } } };
  const say = (msg) => interiorRemote(roam, { msg, remote: v });
  assert.equal(say(packIndoorPresence({ building: 857, at: [2, 0, -1, 0], anim: 'idle' })), true);
  const guests = new InteriorGuests(roam, { add() {} });
  guests.draw(ip, roam.inside, 0.016);
  assert.equal(added[0].anim, 'idle');
  const body = guestOf(v).body;
  assert.equal(body.id, 'player:p7');
  assert.equal(body.state, 'calm');
  // Their client says they went down; their position already says so (mode 5): still accepted and drawn lying.
  v.state.mode = 5;
  roam.time += 0.05;
  assert.equal(say(packIndoorPresence({ building: 857, at: [2, 0, -1, 0], anim: 'down' })), true);
  added.length = 0;
  guests.draw(ip, roam.inside, 0.016);
  assert.equal(added[0].anim, 'down');
  assert.equal(body.state, 'down');
  // Only a fall is accepted from someone no longer inside.
  assert.equal(say(packIndoorPresence({ building: 857, at: [4, 0, -1, 0], anim: 'walk' })), false);
  // The attacker who hit them in the last moments gets the kill marker and the kill's heat.
  const marks = [], heat = [];
  const fray = Object.create(InteriorFray.prototype);
  Object.assign(fray, { r: { time: roam.time, hud: { hitMarker: (k) => marks.push(k) }, reportHeat: (e) => heat.push(e) },
    inside: { b: { id: 857 } }, crowd: { time: 0, people: [{ state: 'calm' }] } });
  const g = guestOf(v);
  g.downSeen = false; g.hitByMeAt = roam.time - 1;
  fray.confirmDown(g);
  fray.confirmDown(g);
  assert.deepEqual(marks, [true]);
  assert.deepEqual(heat, ['kill']);
  // Someone else's kill: no marker, no heat.
  g.downSeen = false; g.hitByMeAt = -Infinity;
  fray.confirmDown(g);
  assert.deepEqual(heat, ['kill']);
  // The body stays a while after they respawned outside, then goes.
  v.state.mode = 0;
  roam.time += 6;
  added.length = 0;
  guests.draw(ip, roam.inside, 0.016);
  assert.equal(added.length, 1);
  roam.time += 5;
  added.length = 0;
  guests.draw(ip, roam.inside, 0.016);
  assert.equal(added.length, 0);
  guests.dispose();
});
