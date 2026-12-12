import test from 'node:test';
import assert from 'node:assert/strict';
import { SidewalkFlow } from '../../public/golf/js/sidewalk-life.js';
import { FILE_HOLD, PAIR_LANE, pairFormation, pairLeads } from '../../public/golf/js/civilian-pairs.js';

// A straight sidewalk heading +x; lateral offset is +z on the walker's right.
const W = { len: 200, crossing: false };
const walker = (id, x, z, extra = {}) => ({
  id, x, y: 0, z, state: 'walk', _w: 0, _dir: 1, _s: x, _pace: 1.3, _cruise: 1.3,
  _latT: 0, _friend: 0, _file: 0, heading: Math.PI / 2, speed: 1.3, ...extra,
});
function scene({ narrow = false, others = [], players = [] } = {}) {
  const p = walker(1, 10, PAIR_LANE, { _friend: 2 });
  const q = walker(2, 10, -PAIR_LANE, { _friend: 1 });
  const crowd = {
    peds: [p, q, ...others],
    _ctx: { players },
    _at: (w, s) => ({ x: s, z: 0, nx: 0, nz: 1 }),
    _blocked: () => false,
    _onStreet: (x, z) => narrow && Math.abs(z) > .3,
  };
  return { p, q, crowd, flow: new SidewalkFlow() };
}
const step = ({ p, q, crowd, flow }, h = .1) => [flow.plan(crowd, p, W, h, .2), flow.plan(crowd, q, W, h, .2)];

test('companions on an open sidewalk walk shoulder to shoulder at matched pace', () => {
  const s = scene();
  const [a, b] = step(s);
  assert.equal(s.p._latT, PAIR_LANE);
  assert.equal(s.q._latT, -PAIR_LANE);
  assert.equal(s.p._file, 0);
  assert.ok(Math.abs(a - b) < 1e-9);
});

test('an oncoming walker splits the pair into single file, follower drops back', () => {
  const oncoming = walker(3, 13.5, 0, { heading: -Math.PI / 2 });
  const s = scene({ others: [oncoming] });
  const [lead, follow] = step(s);
  assert.ok(s.p._file > 0 && s.q._file > 0);
  assert.ok(follow < lead - .3, `follower ${follow} eases behind leader ${lead}`);
  assert.equal(s.p._friend, 2);
});

test('a narrow sidewalk forces single file; the follower lines up behind', () => {
  const s = scene({ narrow: true });
  s.q.x = s.q._s = 8.8; // already a step behind
  step(s);
  assert.ok(s.q._file > 0);
  assert.ok(Math.abs(s.q._latT - PAIR_LANE) < 1e-9, 'follower tracks the leader line');
});

test('pairs yield to the player on foot and rejoin side by side after', () => {
  const player = { x: 13, y: 0, z: 0, onFoot: true };
  const s = scene({ players: [player] });
  step(s);
  assert.ok(s.p._file > 0);
  // Single file holds a slightly longer gap without the pair parting.
  s.q.x = s.q._s = 6.6;
  player.onFoot = false;
  step(s);
  assert.equal(s.q._friend, 1);
  s.q.x = s.q._s = 9.4;
  for (let i = 0; i < Math.ceil(FILE_HOLD / .1) + 2; i++) step(s);
  assert.equal(s.p._file, 0);
  assert.equal(s.p._latT, PAIR_LANE);
  assert.equal(s.q._latT, -PAIR_LANE);
  assert.ok(step(s)[1] > step(s)[0] - 1e-9, 'the trailing partner catches up');
});

test('a same-pace walker ahead does not break the pair up', () => {
  const s = scene({ others: [walker(3, 13.5, 0)] });
  step(s);
  assert.equal(s.p._file, 0);
});

test('side-by-side companions too far apart still part ways', () => {
  const s = scene();
  s.q.x = s.q._s = 6.6;
  step(s);
  assert.equal(s.p._friend, 0);
});

test('formation is deterministic and roles agree between partners', () => {
  const p = { id: 4, _pace: 1.2 }, q = { id: 9, _pace: 1.4 };
  assert.equal(pairLeads(p, q, 0), true);
  assert.equal(pairLeads(q, p, 0), false);
  assert.equal(pairLeads(p, q, 1), false);
  const a = pairFormation({ ...p }, q, -.2, .4, true, .1, .2);
  const b = pairFormation({ ...p }, q, -.2, .4, true, .1, .2);
  assert.deepEqual(a, b);
});
