// How armed opponents fight (combat-tactics.js) and the police using it (police-chase.js, npc-officers.js): a warning
// before the first round, turns, reloads, cover, and danger that rises with the stars.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS, damageAt } from '../../public/golf/js/combat.js';
import { FIRE, FireControl, HIDE, SQUAD, behindCar, carInLine, dulled, lobAngle, onScreen, pickCover } from '../../public/golf/js/combat-tactics.js';
import { GRENADE, launch, stepGrenade } from '../../public/golf/js/combat-grenades.js';
import { CHASE, PoliceChase } from '../../public/golf/js/police-chase.js';
import { CREW, PoliceCrews } from '../../public/golf/js/npc-officers.js';

const seeded = (seed = 7) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const control = (rng = seeded()) => new FireControl({ rng, burst: CHASE.burst, gap: CHASE.burstGap, pause: CHASE.pauseAfter });
/** Step `f` for `seconds`; `each(answer, id, t)` hears every answer. */
function run(f, ids, seconds, { stars = 3, gun = 'pistol', from = 0, each = () => {}, ...how } = {}) {
  let t = from;
  for (; t < from + seconds; t += 1 / 30) {
    f.begin(t, stars);
    for (const id of ids) {
      const say = f.ask(id, gun, { line: true, seen: true, ...how });
      each(say, id, t);
      if (say === 'fire') f.fired(id);
    }
  }
  return t;
}

test('the first of a fight shouts and nobody fires before the wait for these stars is over', () => {
  for (let stars = 1; stars <= 5; stars++) {
    let warned = null, first = null;
    run(control(), ['a', 'b', 'c'], 12, { stars, each: (say, id, t) => { if (say === 'warn') warned ??= t; if (say === 'fire') first ??= t; } });
    assert.ok(warned !== null && first !== null && warned < first, `${stars} stars: a shout first`);
    assert.ok(first >= SQUAD[stars].wait, `${stars} stars: first round after ${first.toFixed(2)} s`);
  }
  assert.ok(SQUAD.slice(1).every((p, i, all) => !i || (p.wait < all[i - 1].wait && p.guns >= all[i - 1].guns && p.settle < all[i - 1].settle && p.wild < all[i - 1].wild)), 'each star is harder than the one before');
});

test('someone out of view always shouts first, and gives time to turn round', () => {
  const f = control(), at = {};
  let t = run(f, ['front'], 6);
  const from = t;
  f.map.delete('back');
  for (; t < from + 8; t += 1 / 30) {
    f.begin(t, 5);
    const say = f.ask('back', 'rifle', { line: true, seen: false });
    if (say === 'warn') at.warn ??= t;
    if (say === 'fire') { at.fire ??= t; f.fired('back'); }
  }
  assert.ok(at.warn && at.fire - at.warn >= FIRE.shout, `${(at.fire - at.warn).toFixed(2)} s between the shout and the round`);
  assert.ok(f.error('back', { seen: false }) > f.error('back', { seen: true }));
});

test('they take turns: never more bursts at once than the stars allow, and all get theirs', () => {
  for (const stars of [1, 3, 5]) {
    const f = control(), shots = {};
    let most = 0;
    run(f, ['a', 'b', 'c', 'd', 'e', 'f'], 40, { stars, each: (say, id) => { most = Math.max(most, f.firing()); if (say === 'fire') shots[id] = (shots[id] ?? 0) + 1; } });
    assert.ok(most <= SQUAD[stars].guns, `${stars} stars: ${most} at once`);
    assert.equal(Object.keys(shots).length, 6, `${stars} stars: nobody stands idle`);
  }
});

test('a magazine runs out: they reload for as long as the weapon takes, and fire nothing meanwhile', () => {
  const f = control();
  let rounds = 0, began = null, ended = null;
  run(f, ['a'], 60, { stars: 5, each: (say, id, t) => {
    if (say === 'fire' && began === null) rounds++;
    if (say === 'reload') { began ??= t; if (ended === null) assert.ok(f.reload('a') >= 0 && f.reload('a') <= 1); } else if (began !== null) ended ??= t;
  } });
  assert.equal(rounds, WEAPONS.pistol.clip);
  assert.ok(ended - began >= WEAPONS.pistol.reload * FIRE.reload - 0.05);
});

test('rounds close by keep someone in cover down, and spoil the aim of someone in the open', () => {
  const f = control();
  let t = run(f, ['a', 'b'], 8);
  const steady = f.error('b');
  f.pin('a');
  f.pin('b');
  f.begin(t += 1 / 30, 3);
  assert.equal(f.ask('a', 'pistol', { line: true, seen: true, cover: true }), 'hide');
  assert.ok(f.error('b') > steady);
  run(f, ['a'], FIRE.pinned + 0.2, { from: t, cover: true, each: (say, id, now) => { if (now > t + FIRE.pinned) assert.notEqual(say, 'hide'); } });
});

test('rolling, crouching and cover all make the player harder to hit', () => {
  const f = control();
  run(f, ['a'], 4);
  const plain = f.error('a');
  for (const o of [{ dodging: true }, { low: true }, { hidden: true }]) assert.ok(f.error('a', o) > plain * 1.2);
});

/** Seconds a player with 100 health lasts in the open, from the rules and the weapons' own numbers. */
function lasts(stars, crew, { speed = 0, h = 1.8, runs = 120 } = {}) {
  const rng = seeded(stars * 31 + 5), out = [];
  for (let n = 0; n < runs; n++) {
    const f = control(rng), far = crew.map(() => 10 + rng() * 12);
    let hp = 100, t = 0;
    for (; t < 60 && hp > 0; t += 1 / 30) {
      f.begin(t, stars);
      crew.forEach((gun, i) => {
        if (f.ask(`o${i}`, gun, { line: true, seen: true }) !== 'fire') return;
        const d = far[i], w = WEAPONS[gun], sway = Math.min(0.2, (CHASE.aimBase[gun] + d * 0.0008 + speed * 0.0032) * f.error(`o${i}`, { low: h < 1.5 }));
        const a0 = sway * Math.sqrt(rng()), p0 = rng() * 6.283;
        for (let k = 0; k < w.pellets; k++) {
          const a = w.spread * Math.sqrt(rng()), p = rng() * 6.283, x = d * (a0 * Math.cos(p0) + a * Math.cos(p)), up = d * (a0 * Math.sin(p0) + a * Math.sin(p)) + 0.75 * h;
          if (Math.abs(x) > 0.33 || up < 0 || up > h) continue;
          const part = up > h * 0.84 ? 'head' : up < h * 0.47 ? 'legs' : 'torso';
          hp -= dulled(damageAt(w, d) * ({ head: 3, legs: 0.7 }[part] ?? 1), gun, part);
        }
        f.fired(`o${i}`);
      });
    }
    out.push(t);
  }
  out.sort((a, b) => a - b);
  return { unlucky: out[Math.floor(runs * 0.1)], usual: out[runs >> 1] };
}

test('in the open: time to act at three stars, seconds at five', () => {
  const P = 'pistol', S = 'shotgun', R = 'rifle';
  const by = [null, lasts(1, [P, P]), lasts(2, [P, P, P]), lasts(3, [P, P, P, S]), lasts(4, [P, S, P, S, P, R]), lasts(5, [R, R, R, R, P, S, P, S])];
  for (let k = 2; k <= 5; k++) assert.ok(by[k].usual < by[k - 1].usual, `${k} stars: ${by[k].usual.toFixed(1)} s, before ${by[k - 1].usual.toFixed(1)} s`);
  assert.ok(by[3].unlucky > 5, `three stars, bad luck: ${by[3].unlucky.toFixed(1)} s`);
  assert.ok(by[5].unlucky > 1.5 && by[5].usual < 5, `five stars: ${by[5].unlucky.toFixed(1)} to ${by[5].usual.toFixed(1)} s`);
  assert.ok(lasts(5, [R, R, R, R, P, S, P, S], { h: 1.25 }).usual > by[5].usual, 'crouching helps');
  assert.ok(lasts(3, [P, P, P, S], { speed: 5.5 }).usual > by[3].usual, 'running helps');
});

test('no opponent ends it with one round', () => {
  for (const gun of ['pistol', 'rifle']) assert.ok(dulled(WEAPONS[gun].damage * 3, gun, 'head') < 50, gun);
  assert.ok(dulled(WEAPONS.shotgun.damage * WEAPONS.shotgun.pellets, 'shotgun') < 60);
});

test('on the screen or not', () => {
  assert.equal(onScreen(0, 0.7, 0, -10), true);
  assert.equal(onScreen(0, 0.7, 0, 10), false);
  assert.equal(onScreen(Math.PI, 0.7, 0.5, 10), true);
  assert.equal(onScreen(0, 0.7, 0, -FIRE.far - 5), false, 'too far to notice');
});

const CAR = { x: 0, z: 0, heading: 0, length: 4.6, width: 1.8 };
test('cover is the far side of a car, never the near one, never past the player', () => {
  for (const [x, z] of [[-12, 0], [12, 3], [0, -14], [2, 14], [-9, -9]]) {
    const threat = { x, z }, p = behindCar(CAR, threat, { x: -x, z: -z });
    assert.ok(Math.hypot(p.x - x, p.z - z) > Math.hypot(x, z), `threat at ${x}, ${z}`);
    assert.ok(Math.abs(p.x) > CAR.width / 2 + 0.3 || Math.abs(p.z) > CAR.length / 2 + 0.3, 'outside the bodywork');
  }
  const threat = { x: -15, z: 0 }, me = { x: 14, z: 0 };
  const far = { ...CAR, x: 5 }, near = { ...CAR, x: -11 }, beyond = { ...CAR, x: -30 };
  assert.equal(pickCover(me, threat, [near, beyond, far]).car, far);
  assert.equal(pickCover(me, threat, [near]), null, 'too close to the player');
  assert.equal(pickCover(me, threat, [beyond]), null, 'would have to run past the player');
  assert.equal(pickCover(me, threat, [far], [{ x: 6.5, z: 0 }]), null, 'taken');
  assert.equal(pickCover(me, threat, [far], [], { blocked: () => true }), null);
});

test('a parked car in the line of fire counts at its height, but not the one leaned over nor the one beside the target', () => {
  const car = { ...CAR, z: -8, heading: Math.PI / 2, y: 0, height: 1.45 }, me = [0, 1.3, 0];
  assert.equal(carInLine([car], [0, 1.4, -16], me), car);
  assert.equal(carInLine([car], [0, 3.4, -16], me), null, 'from higher up, over the roof');
  assert.equal(carInLine([car], [6, 1.4, -16], [6, 1.3, 0]), null, 'past its end');
  assert.equal(carInLine([car], [0, 1.4, -9.6], me), null, 'leaning over it');
  assert.equal(carInLine([{ ...car, z: -1.8 }], [0, 1.4, -16], me), null, 'the player stands beside it');
});

test('a gas canister thrown at that angle lands where it was meant to', () => {
  const flat = { heightAt: () => 0, surfaceAt: () => 'grass', inBounds: () => true, buildings: [], course: {} };
  for (const d of [12, 18, 25]) {
    const a = lobAngle(d - 1.5, GRENADE.speed), flatShare = Math.cos(a - GRENADE.lob);
    const g = launch('gas', [0, 1.75, 0], [0, Math.sin(a - GRENADE.lob), -flatShare]);
    let landed = null;
    for (let t = 0; t < 4 && landed === null; t += 1 / 60) { stepGrenade(g, flat, 1 / 60, () => 0.5); if (g.bounced) landed = -g.z; }
    assert.ok(landed !== null && Math.abs(landed - d) < 5, `${d} m: first touches at ${landed?.toFixed(1)}`);
  }
  assert.equal(lobAngle(80, GRENADE.speed), null);
});

const flat = { heightAt: () => 0, surfaceAt: () => 'road', inBounds: () => true, buildingAt: () => null };
const unit = (id, x, z) => ({ id, state: 'hold', suspectId: 'me', vehicle: { x, y: 0, z, heading: 0, speed: 0, health: 100, kind: 'police' } });
/** Officers against a suspect who stands still, with parked cars about. */
function crewScene(parked, { units = [unit('u1', 0, 0)], z = -16, level = 3 } = {}) {
  const crews = new PoliceCrews(flat), now = { t: 0 }, s = { id: 'me', x: 0, z, level, speed: 0, inVehicle: false };
  crews.shootAt = () => true;
  crews.parked = parked;
  const play = (seconds) => { let out = []; for (let k = 0; k < seconds * 30; k++) out = crews.update(now.t += 1 / 30, units, [s]); return out; };
  return { crews, play, s };
}

test('under fire a partner fights from behind a parked car: down between bursts, up to fire, then round to another', () => {
  const cars = [{ x: 8, z: -9, heading: 0, length: 4.6, width: 1.8 }, { x: 4, z: -3, heading: 0, length: 4.6, width: 1.8 }];
  const { play, s } = crewScene(cars);
  const o = play(6).find((q) => q.seat === 1);
  assert.equal(o.hid, true);
  assert.equal(o.kneel, true);
  assert.equal(o.canShoot, true);
  const car = cars.find((c) => Math.hypot(c.x - o.x, c.z - o.z) < 3);
  assert.ok(car && Math.hypot(o.x - s.x, o.z - s.z) > Math.hypot(car.x - s.x, car.z - s.z), 'the car is between them');
  o.up = true;
  play(1 / 30);
  assert.equal(o.kneel, false, 'up to fire');
  const seen = new Set();
  for (let k = 0; k < 40; k++) { play(1); if (o.hid) seen.add(Math.round(o.x)); }
  assert.ok(seen.size > 1, 'does not stay in one place');
});

test('a flanker with no line comes round until there is one', () => {
  const { play, s } = crewScene([]);
  const o = play(6).find((q) => q.seat === 1), angle = () => Math.atan2(o.x - s.x, s.z - o.z), before = angle();
  for (let k = 0; k < 6 * 30; k++) { o.blind = 5; play(1 / 30); }
  assert.ok(Math.abs(Math.atan2(Math.sin(angle() - before), Math.cos(angle() - before))) > 0.6);
});

test('a badly hurt officer falls back to cover; without cars they still flank in the open', () => {
  const cars = [{ x: 9, z: -8, heading: 0, length: 4.6, width: 1.8 }, { x: 10, z: 6, heading: 0, length: 4.6, width: 1.8 }];
  const { crews, play, s } = crewScene(cars);
  const o = play(6).find((q) => q.seat === 1);
  o.health = CREW.shaken - 5;
  o.spotAt = 0;
  play(8);
  assert.equal(o.role, 'cover');
  assert.ok(Math.hypot(o.x - s.x, o.z - s.z) >= 15, `${Math.hypot(o.x - s.x, o.z - s.z).toFixed(1)} m away`);
  assert.equal(crewScene([]).play(5).find((q) => q.seat === 1).role, 'flank');
  assert.ok(crews);
});

test('one star and empty hands: officers keep the pistol holstered', () => {
  const crews = new PoliceCrews(flat), s = { id: 'me', x: 0, z: -12, level: 1, speed: 0, inVehicle: false, calm: true };
  let out = [];
  for (let t = 0; t < 4; t += 1 / 30) out = crews.update(t, [unit('u1', 0, 0)], [s]);
  assert.ok(out.length && out.every((o) => o.weapon === null));
  s.calm = false;
  for (let t = 4; t < 5; t += 1 / 30) out = crews.update(t, [unit('u1', 0, 0)], [s]);
  assert.ok(out.some((o) => o.weapon === 'pistol'));
});

/** The police controller with one officer and the player, in an empty field. */
function siege({ stars = 3, officer = {}, player = {}, blocked = () => false, vehicles = [], avatar = {}, yaw = 0 } = {}) {
  const o = { id: 'officer:u1:0', x: 0, y: 0, z: -15, health: 100, gun: 'pistol', canShoot: true, visible: true, down: false, blind: 0, ...officer };
  const hurt = [], shots = [], notes = [];
  const world = { ...flat, buildings: [], course: {} };
  const roam = {
    time: 0, playerId: 'me', world, player: { mode: 'foot', x: 0, y: 0, z: 0, health: 100, ...player }, cam: { yaw }, camera: { fov: 60, aspect: 1.6, position: { x: 0, z: 0 } },
    avatar: { vx: 0, vz: 0, crouch: 0, ...avatar }, vehicles: new Map(vehicles.map((v) => [v.id, v])),
    footEnv: { blocked, topAt: () => 1.5 }, systems: { police: { units: [] }, peds: { peds: [] }, traffic: { cars: [] } },
    policeCrews: { officers: [o], crews: new Map() }, arms: { grenades: [], ids: 1 },
    combatFx: { shot: (e) => shots.push(e), audio: { effect: (n) => notes.push(n) } }, hud: { showNotice: (t) => notes.push(t) },
    addThreat() {}, damage: (n) => hurt.push(n), myVehicle: () => null, solidAlong: null,
  };
  const chase = Object.create(PoliceChase.prototype);
  Object.assign(chase, { roam, time: 0, stars, weaponsFree: false, rng: seeded(3), fire: control(seeded(3)), npcFire: control(seeded(3)), camp: { x: 0, z: 0, t: 0, gasAt: -Infinity }, clear: () => true, parkedAt: 0 });
  const play = (seconds) => { for (let k = 0; k < seconds * 30; k++) { roam.time = chase.time += 1 / 30; chase._stepShooting(1 / 30, null); } };
  return { chase, roam, o, hurt, shots, notes, play };
}

test('police: a shout, then rounds that hurt less than the player\'s own', () => {
  const g = siege();
  g.play(1);
  assert.equal(g.shots.length, 0);
  g.play(25);
  assert.ok(g.notes.includes('Police! Drop the weapon!') && g.notes.includes('shout'));
  assert.ok(g.shots.length > 5 && g.hurt.length > 0, `${g.shots.length} rounds, ${g.hurt.length} hits`);
  assert.ok(Math.max(...g.hurt) < 40);
  const calm = siege({ stars: 2 });
  calm.play(20);
  assert.equal(calm.shots.length, 0, 'two stars and no shot fired at them: they hold fire');
});

test('police: a car or a low wall beside the player stops rounds; the head over the top can still be hit', () => {
  const wall = siege({ blocked: (x, z) => Math.abs(z + 1) < 0.3, avatar: { crouch: 1 } });
  wall.play(20);
  assert.equal(wall.shots.length, 0, 'crouched behind it: no line');
  const truck = siege({ vehicles: [{ id: 'v1', kind: 'truck', x: 0, y: 0, z: -7, heading: Math.PI / 2, speed: 0 }] });
  truck.play(25);
  assert.equal(truck.shots.length, 0, 'a parked truck in between: no line, no rounds wasted on it');
  assert.ok(truck.o.blind > 5, 'and they know it');
});

test('police: my rounds going past keep an officer down, one going wide does not', () => {
  const g = siege({ officer: { hid: true } });
  g.play(5);
  g.chase._onMyFire({ weapon: 'pistol', origin: [0.8, 1.4, 0], dir: [0, 0, -1] });
  assert.ok(g.chase.fire.get(g.o.id).pinned > g.chase.time);
  const wide = siege({ officer: { hid: true } });
  wide.play(5);
  wide.chase._onMyFire({ weapon: 'pistol', origin: [6, 1.4, 0], dir: [0, 0, -1] });
  assert.ok(!(wide.chase.fire.get(wide.o.id).pinned > wide.chase.time));
});

test('police: gas only at five stars, only at someone who stays put, with a shout', () => {
  const g = siege({ stars: 5 });
  g.play(CHASE.gas.after - 1);
  assert.equal(g.roam.arms.grenades.length, 0);
  g.play(3);
  assert.equal(g.roam.arms.grenades.length, 1);
  assert.equal(g.roam.arms.grenades[0].kind, 'gas');
  assert.ok(g.notes.includes('Gas! Move!'));
  g.play(10);
  assert.equal(g.roam.arms.grenades.length, 1, 'not one after another');
  const four = siege({ stars: 4 });
  four.play(30);
  assert.equal(four.roam.arms.grenades.length, 0);
  const moving = siege({ stars: 5 });
  for (let k = 0; k < 20; k++) { moving.roam.player.x += CHASE.gas.still / 2; moving.play(1); }
  assert.equal(moving.roam.arms.grenades.length, 0);
});

test('police: no gas that could drift onto school grounds', () => {
  const g = siege({ stars: 5 });
  g.roam.world.safeZoneAt = (x) => (x > 9 ? { kind: 'school' } : null); // a campus 9 m from the player
  g.play(CHASE.gas.after + 20);
  assert.equal(g.roam.arms.grenades.length, 0);
});

test('anyone else with a gun follows the same rules', () => {
  const g = siege();
  const fired = [];
  for (let k = 0; k < 300; k++) { g.roam.time = g.chase.time += 1 / 30; if (g.chase.shootAtPlayer('ped-9', [0, 1.45, 14], 'pistol', { skill: 2, words: 'Get lost!' })) fired.push(g.chase.time); }
  assert.ok(g.notes.includes('Get lost!'));
  assert.ok(fired.length && fired[0] > SQUAD[2].wait + FIRE.shout - 0.1, `behind the player: first at ${fired[0]?.toFixed(2)} s`);
  assert.equal(HIDE.near < HIDE.far, true);
});

/** A chase with only what an arrest on foot needs: officers and cars where the test puts them. */
function footArrest(stars) {
  const said = [], officers = [], units = [], r = { time: 10, playerId: 'p1', busted: 0, arrest: { t: 0 }, player: { mode: 'foot', x: 0, y: 0, z: 0 }, systems: { police: { units } }, hud: { showNotice: (t) => said.push(t) }, bust() { this.busted ||= this.time; } };
  const c = Object.assign(Object.create(PoliceChase.prototype), { roam: r, footArrest: 0, tackle: 0, orderedAt: null });
  Object.defineProperty(c, 'crews', { value: { officers } });
  Object.defineProperty(c, 'stars', { value: stars });
  const run = (s, speed = 0) => { for (let k = 0; k < s * 60 && !r.busted; k++) { r.time += 1 / 60; c._stepOrder(null); c._stepFootArrest(1 / 60, null, speed); } };
  return { c, r, said, officers, units, run };
}

test('at one star the police say so first, and leave time to run or give up', () => {
  const g = footArrest(1), o = { id: 'a', x: 1, y: 0, z: 0, visible: true, down: false, state: 'engage', role: 'arrest', reach: 1.3 };
  g.officers.push(o);
  g.run(3.8);
  assert.deepEqual(g.said, ['Police! Stay where you are!']);
  assert.equal(g.r.busted, 0, 'an officer right beside them still waits');
  g.run(1);
  assert.ok(g.r.busted - g.c.orderedAt >= CHASE.order.after, 'standing still is giving up');
  // Told once while they stay near; again only after getting away.
  const h = footArrest(1);
  h.officers.push({ ...o, role: 'cover', x: 9 });
  h.run(20);
  assert.equal(h.said.length, 1);
  h.officers.length = 0; h.run(CHASE.order.again + 1);
  h.officers.push({ ...o, role: 'cover', x: 9 }); h.run(1);
  assert.equal(h.said.length, 2);
});

test('a car alone tells them too and takes longer than at three stars', () => {
  const g = footArrest(1);
  g.units.push({ suspectId: 'p1', vehicle: { x: 9, y: 0, z: 0 } });
  g.r.arrest.t = 0.1;
  g.run(0.1);
  assert.equal(g.said.length, 1);
  assert.ok(g.c.arrestTerms().need >= CHASE.order.after);
  const hard = footArrest(3);
  hard.units.push(...g.units); hard.r.arrest.t = 0.1; hard.run(1);
  assert.equal(hard.c.arrestTerms(), null);
  assert.equal(hard.said.length, 0);
});
