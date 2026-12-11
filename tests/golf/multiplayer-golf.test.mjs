import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../../public/golf/js/game.js';
import { cleanGolfPose } from '../../public/golf/js/clubs.js';
import { GOLF_MODE, GOLF_STAGE, matchGolfPosition } from '../../public/golf/js/golf-presence.js';
import { MatchSession } from '../../public/golf/js/net.js';
import { InviteFlow, RoamNet } from '../../public/golf/js/roam-net.js';
import { packPlayer, packVehicle } from '../../public/golf/js/roam-sync.js';

function worldPosition(id, stage, mode = GOLF_MODE) {
  const body = packPlayer({ x: 12.25, y: 228, z: 18.35, heading: 1.2, mode, anim: 'swing',
    protected: mode === GOLF_MODE, seat: stage, health: 100 });
  const cart = packVehicle({ id: `golf:${id}`, kind: 'cart', x: 27.48, y: 227, z: 19,
    heading: 0.17, pitch: 0, roll: 0, speed: 0, steer: 0.15, health: 100, colour: 0xb2b5b0 });
  return [...body, cart];
}

test('the world position keeps a golfer’s stance separate from their parked cart', () => {
  const encoded = worldPosition('p2', GOLF_STAGE.flight);
  assert.equal(encoded.length, 11);
  assert.equal(encoded[9], 1);
  const expected = [27.48, 19, 0.17, 0, GOLF_STAGE.flight, 1.2, 0.15, 12.25, 18.35];
  assert.deepEqual(matchGolfPosition(encoded, 'p2'), expected);
  assert.equal(matchGolfPosition(encoded, 'p1'), null);
  assert.equal(matchGolfPosition(worldPosition('p2', GOLF_STAGE.cart, 0), 'p2'), null);
  assert.deepEqual(matchGolfPosition(worldPosition('p2', -1), 'p2'), [...expected.slice(0, 4), GOLF_STAGE.address, ...expected.slice(5)]);
  assert.deepEqual(cleanGolfPose(13, -57), { club: 13, swing: -.57 });
  assert.equal(cleanGolfPose(14, 0), null);
  assert.equal(cleanGolfPose(0, 101), null);
});

test('a match hydrates the positions of its round partners and ignores unrelated guests', () => {
  const world = { me: 'p1', players: [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }],
    on() { return () => {}; },
    snapshot: { pos: { p1: worldPosition('p1', 1), p2: worldPosition('p2', 2), p3: worldPosition('p3', 2) } } };
  const session = new MatchSession(world, { id: 'group', members: ['p1', 'p2'], host: 'p1' });
  assert.deepEqual(Object.keys(session.snapshot.pos), ['p2']);
  assert.deepEqual(session.snapshot.pos.p2, matchGolfPosition(world.snapshot.pos.p2, 'p2'));
});

test('a group round can take three guests and starts with those who accepted', () => {
  const host = new InviteFlow({ me: 'p1', timeout: 30000 });
  const partner = new InviteFlow({ me: 'p2', timeout: 30000 });
  const invites = ['p2', 'p3', 'p4'].map(id => host.invite(id, 100, 'foursome', 3, 'green-hills'));
  assert.ok(invites.every(m => m.id === 'foursome' && m.holes === 3 && m.courseId === 'green-hills'));
  assert.equal(host.invite('p5', 100, 'foursome', 3, 'green-hills'), null);
  assert.equal(host.start(() => true), null);
  partner.receive(invites[0], 'p1', 120);
  assert.deepEqual(host.receive(partner.accept(200), 'p2', 225), { ready: true });
  assert.deepEqual(host.receive({ k: 'inv-re', id: 'foursome', to: 'p1', ok: true, courseId: 'green-hills' }, 'p4', 225), { ready: true });
  assert.deepEqual(host.start(() => true), { guests: ['p2', 'p4'], cancel: [{ k: 'inv-x', id: 'foursome', to: 'p3' }] });
  assert.equal(partner.match({ id: 'foursome', from: 'p1', host: 'p1', members: ['p1', 'p2', 'p4'],
    settings: { courseId: 'green-hills' } }), true);
});

test('the Green Hills tee selection survives invitation, reply and start with compatible clients', () => {
  const host = new InviteFlow({ me: 'p1' });
  const guest = new InviteFlow({ me: 'p2' });
  const invite = host.invite('p2', 10, 'blue-tees', 9, 'green-hills', 'blue');
  const olderInvite = host.invite('p3', 12, 'unused', 9, 'green-hills', 'white');
  assert.equal(invite.teeId, 'blue');
  assert.equal(olderInvite.teeId, 'blue', 'a group keeps its chosen tees');
  assert.deepEqual(guest.receive(invite, 'p1', 15), { show: 'prompt' });
  assert.deepEqual(host.receive(guest.accept(18), 'p2', 21), { ready: true });
  assert.equal(host.receive({ k: 'inv-re', id: invite.id, to: 'p1', ok: true, courseId: 'green-hills' }, 'p3', 23).incompatible, true);
  assert.deepEqual(host.start(() => true)?.guests, ['p2']);
  const match = { id: invite.id, from: 'p1', host: 'p1', members: ['p1', 'p2'] };
  assert.equal(guest.match({ ...match, settings: { courseId: 'green-hills', teeId: 'gold' } }), false);
  assert.equal(guest.match({ ...match, settings: { courseId: 'green-hills', teeId: 'blue' } }), true);
  assert.equal(guest.state.teeId, 'blue');
  assert.equal(host.state.teeId, 'blue');
});

test('a response from across the city starts a direct match using the selected tees', () => {
  const frames = [];
  const room = {
    me: 'p1', players: ['p1', 'p2', 'p3'].map(id => ({ id })), snapshot: {},
    on() { return () => {}; },
    send(t, msg) { frames.push({ t, ...msg }); },
    sendLive(t, msg) { this.send(t, msg); return true; },
  };
  const atlas = { golfCourses: [{ id: 'green-hills', defaultTee: 'blue', teeSets: [{ id: 'blue' }] }] };
  let started;
  const net = Object.assign(Object.create(RoamNet.prototype), {
    session: room, listeners: new Set(), now: () => 100, count() {},
    roam: { world: { course: atlas }, player: { x: -490, z: 800, mode: 'vehicle', health: 100 } },
    remote: new Map([
      ['p2', { name: 'Guest 2', connected: true, drawn: { x: 965, z: 1095 }, state: { mode: 1, health: 100 } }],
      ['p3', { name: 'Guest 3', connected: true, state: { mode: GOLF_MODE, health: 100 } }],
    ]),
    invites: new InviteFlow({ me: room.me }),
    startMatch(session, settings) { started = settings; session.leave(); return true; },
  });
  assert.equal(net.invite('p3', 3), false);
  assert.equal(net.invite('p2', 3, 'blue', 'green-hills', { quick: true }), true);
  const offer = frames[0];
  assert.equal(offer.quick, true);
  assert.equal(started, undefined);
  net.onEv({ k: 'inv-re', to: 'p1', from: 'p2', id: offer.id, ok: true, courseId: 'green-hills', teeId: 'blue' });
  assert.equal(started.courseId, 'green-hills');
  assert.equal(started.teeId, 'blue');
  assert.equal(started.holes, 3);
  assert.deepEqual(frames.find(m => m.k === offer.id + ':invite').v.members, ['p1', 'p2']);
});

test('a direct invitation cannot take a second guest and a late match does not teleport its recipient', () => {
  const host = new InviteFlow({ me: 'p1', timeout: 1000 });
  const guest = new InviteFlow({ me: 'p2', timeout: 1000 });
  const offer = host.invite('p2', 10, 'round-id', 3, 'country-club', undefined, true);
  assert.equal(host.invite('p3', 15, 'other-id', 3), null);
  guest.receive(offer, 'p1', 20);
  assert.equal(guest.state.quick, true);
  assert.equal(guest.accept(1021), null);
  assert.equal(guest.accept(30).ok, true);
  const ev = { id: offer.id, from: 'p1', host: 'p1', members: ['p1', 'p2'], settings: { holes: 3 } };
  assert.equal(guest.match({ ...ev, settings: { holes: 18 } }, 200), false);
  assert.equal(guest.match({ ...ev, from: 'p3' }, 200), false);
  assert.equal(guest.match(ev, 1031), false);
  assert.equal(guest.match(ev, 1025), true);
});

test('a flight position can arrive before its launch and keeps the golfer planted during the shot', () => {
  const seen = [];
  const p = { id: 'p2', mode: 'cart', aim: 0, ballPos: [3, 8, 5],
    golfer: { setSwing() {}, place(pos) { this.at = [...pos]; }, setVisible(on) { this.visible = on; } } };
  const game = Object.assign(Object.create(Game.prototype), {
    session: { me: 'p1' }, players: new Map([[p.id, p]]),
    round: { holeIndex: 0, current: { [p.id]: { strokes: 0 } } },
    refreshPlayers() {},
    world: { inBounds: (x, z) => Number.isFinite(x + z) && Math.abs(x) < 100 && Math.abs(z) < 100, heightAt: () => 8 },
    fire(golfer, launch) { seen.push(launch); golfer.sim = {}; golfer.stance = [launch.pos[0], 8, launch.pos[2]]; },
  });
  game.onRemotePos({ from: p.id, p: [15, 20, 0, 0, GOLF_STAGE.flight, 1.2, 0, 3, 5] });
  assert.equal(p.mode, 'flight');
  assert.equal(p.golfer.visible, true);
  assert.deepEqual(p.golfer.at, [3, 8, 5]);
  const launch = { pos: [3, 8.02, 5], vel: [10, 3, 0], spin: [2, 0, 0] };
  game.onRemoteShot({ from: p.id, launch, aim: 1.2, club: 3, hole: 0, stroke: 0 });
  assert.deepEqual(seen, [launch]);
  p.ballPos = [45, 17, 20];
  game.session.me = p.id;
  assert.deepEqual(game.whereAmI(), [3, 5, 1.2]);
});

test('the scorer can catch up from a partner’s saved row when the landing event is missed', () => {
  const p = { id: 'p2', mode: 'flight', sim: {},
    ball: { clearTrail() {} }, golfer: { setVisible(on) { this.visible = on; } } };
  const game = Object.assign(Object.create(Game.prototype), {
    session: { me: 'p1' }, players: new Map([[p.id, p]]),
    round: { holeIndex: 1, list: [{}, {}, {}], cards: { p2: [4, null, null] },
      current: { p2: { strokes: 1, lie: [3, 5], holed: false, pickedUp: false } } },
    world: { inBounds: (x, z) => Math.hypot(x, z) < 100 },
    setBall(golfer, lie) { golfer.ballPos = [lie[0], 8, lie[1]]; },
    refreshPlayers() {},
    checkHoleDone() {},
  });
  const current = { strokes: 2, lie: [17, 35], holed: false, pickedUp: false };
  const v = { i: 1, card: [4, null, null], current };
  game.onRemoteRoundState({ from: 'p2', k: 'golfer:p1', v });
  assert.equal(p.mode, 'flight');
  game.onRemoteRoundState({ from: 'p2', k: 'golfer:p2', v });
  assert.equal(p.mode, 'cart');
  assert.equal(p.golfer.visible, false);
  assert.equal(p.sim, null);
  assert.deepEqual(p.ballPos, [17, 8, 35]);
  assert.deepEqual(game.round.current.p2, current);
  game.onRemoteRoundState({ from: 'p2', k: 'golfer:p2', v: { ...v, current: { ...current, strokes: 1 } } });
  assert.equal(game.round.current.p2.strokes, 2);
});
