import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PlayerSocial } from '../../public/golf/js/player-social.js';

class Session {
  constructor(socialSupported = true) {
    this.socialSupported = socialSupported;
    this.me = 'p1';
    this.players = [{ id: 'p2', socialId: 'guest-a', name: 'Jordan' }, { id: 'p1', socialId: 'me-a', name: 'Riley' }];
    this.listeners = new Map();
    this.sent = [];
  }
  on(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(listener);
    return () => this.listeners.get(type).delete(listener);
  }
  emit(type, val) { for (const handler of [...(this.listeners.get(type) ?? [])]) handler(val); }
  send(type, data) { this.sent.push({ t: type, ...data }); }
  confirm(ok = true, reason, ref = this.sent.at(-1)?.ref) {
    this.emit('social', { op: 'result', ref, ok, reason });
  }
  dm(overrides) {
    this.emit('social', { op: 'message', id: 'm1', channel: 'dm', from: 'guest-a', to: 'me-a', text: 'Hello', ...overrides });
  }
  state(crew = null, invite = null) { this.emit('social', { op: 'state', crew, invite }); }
}

function fixture(t, supported = true) {
  const session = new Session(supported), notices = [];
  let paints = 0;
  const model = new PlayerSocial(() => { paints++; }, text => notices.push(text));
  model.attach(session);
  t.after(() => model.detach());
  return { session, notices, paints: () => paints, model };
}

test('older rooms have no social activity, and an enabled room requests its authoritative state', async t => {
  const old = fixture(t, false);
  assert.equal(old.model.supported, false);
  assert.deepEqual(old.model.players(), []);
  assert.deepEqual(old.session.sent, []);
  assert.match((await old.model.dm('guest-a', 'hello')).error, /unavailable/);
  const { session, model } = fixture(t);
  assert.equal(model.supported, true);
  assert.equal(model.online, true);
  assert.deepEqual(session.sent, [{ t: 'social', op: 'sync' }]);
  assert.deepEqual(model.players(), [
    { id: 'me-a', seat: 'p1', name: 'Riley', connected: true, me: true },
    { id: 'guest-a', seat: 'p2', name: 'Jordan', connected: true, me: false },
  ]);
});

test('DM requests await confirmation and display once, only when the relay echoes the message', async t => {
  const { session, model, notices } = fixture(t);
  const sent = model.dm('guest-a', ' Meet at the course ');
  const request = session.sent.at(-1);
  assert.deepEqual(request, { t: 'social', op: 'dm', ref: request.ref, to: 'guest-a', text: 'Meet at the course' });
  assert.deepEqual(model.messages('guest-a'), []);
  session.confirm(true, undefined, 'unrelated-ref');
  assert.deepEqual(model.messages('guest-a'), []);
  session.confirm();
  assert.deepEqual(await sent, { ok: true });
  assert.deepEqual(model.messages('guest-a'), []);
  session.dm({ id: 'm-sent', from: 'me-a', to: 'guest-a', text: request.text });
  session.dm({ id: 'm-sent', from: 'me-a', to: 'guest-a', text: request.text });
  session.dm({ id: 'm-foreign', from: 'stranger', to: 'another', text: 'Other conversation' });
  session.dm({ id: 'm1' });
  session.dm({ id: 'm1' });
  assert.deepEqual(model.messages('guest-a'), [
    { id: 'm-sent', text: 'Meet at the course', mine: true, name: 'Riley' },
    { id: 'm1', text: 'Hello', mine: false, name: 'Jordan' },
  ]);
  assert.deepEqual(notices, ['New message from Jordan.']);
  assert.equal(model.unread, 1);
  model.open('guest-a');
  session.dm({ id: 'm2' });
  assert.equal(model.unread, 0);
  assert.equal(model.conversations()[0].unread, 0);
  model.open(null);
  session.dm({ id: 'm3' });
  assert.equal(model.unread, 1);
});

test('a connected player can receive messages only after their social controls are ready', async t => {
  const { session, model } = fixture(t);
  const guest = session.players.find(p => p.id === 'p2');
  guest.socialReady = false;
  session.emit('players');
  assert.equal(model.players().find(p => p.seat === 'p2').connected, false);
  const sent = session.sent.length;
  assert.match((await model.dm(guest.socialId, 'See you at the tee')).error, /online/);
  assert.equal(session.sent.length, sent);

  guest.socialReady = true;
  session.emit('players');
  assert.equal(model.players().find(p => p.seat === 'p2').connected, true);
  const message = model.dm(guest.socialId, 'See you at the tee');
  session.confirm();
  assert.deepEqual(await message, { ok: true });
});

test('a transient reconnect preserves history and a recycled seat stays isolated', async t => {
  const { session, model } = fixture(t);
  session.dm();
  const sending = model.dm('guest-a', 'Keep this draft');
  const { ref } = session.sent.at(-1);
  session.emit('reconnecting');
  assert.equal(model.online, false);
  assert.equal(model.supported, true);
  assert.match((await sending).error, /before delivery was confirmed/);
  const sentBefore = session.sent.length;
  assert.match((await model.dm('guest-a', 'offline')).error, /Reconnecting/);
  assert.equal(session.sent.length, sentBefore);
  session.emit('reconnected');
  assert.deepEqual(session.sent.at(-1), { t: 'social', op: 'sync' });
  assert.equal(model.messages('guest-a').length, 1);
  session.confirm(true, undefined, ref);
  assert.equal(model.messages('guest-a').length, 1);
  session.players[0] = { id: 'p2', socialId: 'guest-replacement', name: 'Morgan' };
  session.emit('players');
  assert.deepEqual(model.conversations(), [{ id: 'guest-a', name: 'Jordan', unread: 1, connected: false }]);
  assert.match((await model.dm('p2', 'wrong id')).error, /Choose another player/);
  assert.match((await model.dm('guest-a', 'retired seat')).error, /Choose another player/);
  session.dm({ id: 'm1', from: 'guest-replacement' });
  assert.equal(model.messages('guest-replacement')[0].name, 'Morgan');
  assert.equal(model.messages('guest-a')[0].name, 'Jordan');
  session.emit('new-seat');
  assert.deepEqual(model.conversations(), []);
  assert.equal(model.unread, 0);
  session.players[1] = { id: 'p1', socialId: 'me-replacement', name: 'Riley' };
  session.emit('reconnected');
  session.dm({ id: 'stale', to: 'me-a' });
  assert.deepEqual(model.conversations(), []);
  assert.deepEqual(session.sent.at(-1), { t: 'social', op: 'sync' });
});

test('crew membership, chat and invitation state follow relay confirmations and expiry', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000 });
  const { model, session, notices } = fixture(t);
  const inv = { id: 'invite-1', crewId: 'crew-x', name: 'Fairway crew', from: 'guest-a', expiresInMs: 400 };
  session.state(null, inv);
  assert.deepEqual(model.invitation, inv);
  assert.match(notices[0], /invitation from Jordan/);
  t.mock.timers.tick(300);
  session.state(null, inv);
  assert.equal(model.invitation.expiresInMs, 100);
  t.mock.timers.tick(101);
  assert.equal(model.invitation, null);
  assert.match((await model.replyCrew(true)).error, /no active crew invitation/);

  const next = { ...inv, id: 'invite-2', expiresInMs: 3000 };
  session.state(null, next);
  const joining = model.replyCrew(true);
  const reply = session.sent.at(-1);
  assert.deepEqual(reply, { t: 'social', op: 'crew-reply', ref: reply.ref, id: 'invite-2', accept: true });
  assert.equal(model.crew, null);
  session.confirm();
  assert.deepEqual(await joining, { ok: true });
  const crew = { id: 'crew-x', name: 'Fairway crew', leader: 'guest-a', members: ['me-a', 'guest-a'] };
  session.state(crew);
  assert.deepEqual(model.crew, crew);
  session.emit('social', { op: 'message', id: 'm1', channel: 'crew', crewId: 'old-id', from: 'guest-a', text: 'old crew' });
  session.emit('social', { op: 'message', id: 'm1', channel: 'crew', crewId: 'crew-x', from: 'guest-a', text: 'See you at the park' });
  assert.equal(model.messages('crew').length, 1);
  assert.equal(model.unread, 1);
  model.open('crew');
  assert.equal(model.unread, 0);
  const chat = model.crewChat('On my way');
  assert.equal(session.sent.at(-1).op, 'crew-chat');
  session.confirm(false, 'rate');
  assert.match((await chat).error, /Give it a moment/);
  const leaving = model.leaveCrew();
  session.confirm();
  assert.deepEqual(await leaving, { ok: true });
  assert.notEqual(model.crew, null);
  session.state();
  assert.equal(model.crew, null);
  assert.deepEqual(model.messages('crew'), []);
});

test('bound message histories and pending requests without replaying stale events', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 2_000 });
  const { model, session } = fixture(t);
  for (let i = 0; i < 85; i++) session.dm({ id: `message-${i}` });
  assert.equal(model.messages('guest-a').length, 60);
  assert.equal(model.messages('guest-a')[0].id, 'message-25');
  session.dm({ id: 'message-2', text: 'replayed' });
  assert.equal(model.messages('guest-a').at(-1).id, 'message-84');
  assert.equal(model.unread, 60);
  assert.equal(model.open('guest-a'), true);
  for (let i = 0; i < 70; i++) session.dm({ id: `other-${i}`, from: `guest-b-${i}` });
  assert.equal(model.conversations().length, 64);
  assert.equal(model.messages('guest-a').length, 60);
  assert.match((await model.dm('guest-a', '😀'.repeat(101))).error, /200 characters/);
  const queued = model.dm('guest-a', 'One outstanding message');
  t.mock.timers.tick(12_001);
  assert.match((await queued).error, /server did not confirm/);
  session.confirm();
  assert.equal(model.messages('guest-a').length, 60);
  const sending = model.dm('guest-a', 'End session');
  session.emit('closed');
  assert.match((await sending).error, /connection changed/);
  assert.deepEqual(model.conversations(), []);
  assert.equal(model.supported, false);
  assert.equal([...session.listeners.values()].reduce((count, listeners) => count + listeners.size, 0), 0);
});

test('live transports reject without using an ordinary offline queue', async t => {
  const { session, model } = fixture(t);
  const previous = session.sent.length;
  session.sendLive = () => false;
  assert.match((await model.dm('guest-a', 'Still a draft')).error, /Reconnecting/);
  assert.equal(session.sent.length, previous);
  assert.deepEqual(model.messages('guest-a'), []);
});

test('creating and inviting use trimmed names and public social IDs only', async t => {
  const { session, model } = fixture(t);
  assert.match((await model.createCrew('x'.repeat(25))).error, /24 characters/);
  const create = model.createCrew(' Weeknight golfers ');
  assert.equal(session.sent.at(-1).op, 'crew-create');
  assert.equal(session.sent.at(-1).name, 'Weeknight golfers');
  session.confirm();
  assert.deepEqual(await create, { ok: true });
  assert.equal(model.crew, null);
  session.state({ id: 'crew-x', name: 'Weeknight golfers', leader: 'me-a', members: ['me-a'] });
  assert.match((await model.inviteCrew('p2')).error, /online player/);
  const invite = model.inviteCrew('guest-a');
  assert.equal(session.sent.at(-1).op, 'crew-invite');
  assert.equal(session.sent.at(-1).to, 'guest-a');
  session.confirm(false, 'player-unavailable');
  assert.match((await invite).error, /no longer available/);
});

test('a blocked player’s messages and crew invitations never show, and they can be unblocked', async t => {
  const { session, model, notices } = fixture(t);
  session.dm();
  assert.equal(model.conversations().length, 1);
  notices.length = 0;
  assert.equal(model.setBlocked('me-a'), false, 'not yourself');
  assert.equal(model.setBlocked('guest-a'), true);
  assert.equal(model.conversations().length, 0, 'the conversation goes');
  session.dm({ id: 'm2' });
  assert.equal(model.conversations().length, 0);
  assert.match((await model.dm('guest-a', 'hello')).error, /Unblock/);
  session.state(null, { id: 'i1', crewId: 'c1', name: 'Crew', from: 'guest-a', expiresInMs: 30000 });
  assert.equal(model.invite, null);
  const reply = session.sent.at(-1);
  assert.deepEqual([reply.op, reply.id, reply.accept], ['crew-reply', 'i1', false]);
  assert.deepEqual(notices, []);
  assert.equal(model.players().find(p => p.id === 'guest-a').blocked, true);
  model.setBlocked('guest-a', false);
  session.dm({ id: 'm3' });
  assert.equal(model.conversations().length, 1);
});
