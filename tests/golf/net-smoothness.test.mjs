// How other players move on screen, over a simulated connection (net-sim.mjs): 60, 100 and 150 ms of latency, jitter, and the
// stalls that a lost packet causes in 2 % of the messages each way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Interp, Glide } from '../../public/golf/js/roam-sync.js';
import { PATHS, measure, simulate } from './net-sim.mjs';

const make = () => new Interp({ cadence: 100, angles: [3], linear: [6, 7] });

// With the interpolation before this one, the same runs gave errors of 0.45 to 2.1 m, up to 18 m, a delay of 320 to 335 ms
// and accelerations that jumped by 130,000 to 290,000 m/s³ (a car snapping to a new place shows as a huge one).
const LIMITS = { // error: root mean square and worst, metres; jerk m/s³
  'car at speed': { rms: 0.65, worst: 3, jerk: 3000 },
  'car turning': { rms: 0.3, worst: 1.5, jerk: 1500 },
  'car stopping': { rms: 0.25, worst: 2, jerk: 1500 },
  'on foot': { rms: 0.13, worst: 1.2, jerk: 900 },
};
for (const [name, path] of Object.entries(PATHS)) {
  test(`smooth over a bad connection: ${name}`, () => {
    const m = measure(make, path), limit = LIMITS[name];
    assert.ok(m.rmsM < limit.rms, `error ${m.rmsM}`);
    assert.ok(m.maxM < limit.worst, `worst ${m.maxM}`);
    assert.ok(m.jerk < limit.jerk, `jerk ${m.jerk}`);
    assert.ok(m.lagMs < 250, `${m.lagMs} ms behind`);
  });

  test(`and with a relay that does not pass the sender's time on: ${name}`, () => {
    const m = measure(make, path, { tick: 0, stamped: false, repeatsStill: true });
    assert.ok(m.rmsM < 2.2 * LIMITS[name].rms, `error ${m.rmsM}`);
    assert.ok(m.jerk < 2 * LIMITS[name].jerk, `jerk ${m.jerk}`);
    assert.ok(m.lagMs < 270, `${m.lagMs} ms behind`);
  });
}

test('a good connection is drawn with less delay, and the truth is followed closely', () => {
  const m = simulate(make, PATHS['car turning'], { latency: 30, jitter: 2, loss: 0 });
  assert.ok(m.lagMs < 130, `${m.lagMs} ms`);
  assert.ok(m.rmsM < 0.1, `${m.rmsM}`);
});

test('a player who stops stands still, exactly there', () => {
  const t = make();
  for (let i = 0; i <= 20; i++) t.push(1000 + i * 100, [Math.min(i, 15) * 0.5, 0, 0, 0], i * 100);
  let last;
  for (let now = 3000; now < 5000; now += 16) last = [...t.sample(now)];
  assert.deepEqual(last.map((v) => Math.round(v * 1000) / 1000), [7.5, 0, 0, 0]);
});

test('a respawn is shown at once, not flown to', () => {
  const t = make();
  for (let i = 0; i < 10; i++) { t.push(1000 + i * 100, [i, 0, 0, 0], i * 100); t.sample(1000 + i * 100); }
  t.push(2000, [900, 0, 400, 1], 1000);
  assert.deepEqual([...t.sample(2005)].slice(0, 3), [900, 0, 400]);
});

test('turning past south goes the short way, and drawn time never runs backwards', () => {
  const t = make();
  let seen = null;
  for (let now = 0, i = 0; now < 3000; now += 10) {
    if (now >= i * 100 + (i % 7 === 3 ? 80 : 5)) { t.push(now, [i, 0, 0, ((Math.PI - 0.5 + i * 0.05 + Math.PI) % (2 * Math.PI)) - Math.PI], i * 100); i++; }
    const v = t.sample(now);
    if (!v) continue;
    if (seen) {
      const turn = Math.atan2(Math.sin(v[3] - seen[3]), Math.cos(v[3] - seen[3]));
      assert.ok(Math.abs(turn) < 0.05, `turned ${turn}`);
      assert.ok(v[0] >= seen[0] - 0.02, 'backwards');
    }
    seen = [...v];
  }
});

test('nothing is made for each frame or message, and nonsense is ignored', () => {
  const t = make();
  t.push(0, [0, 0, 0, 0], 0);
  const out = t.sample(0);
  t.push(100, [1, 0, 0, 0], 100);
  assert.equal(t.sample(120), out);
  for (const bad of [null, 'x', [NaN, 0, 0, 0], [1, 2, Infinity, 0]]) t.push(200, bad, 200);
  t.push(NaN, [5, 0, 0, 0], 200);
  t.push(200, [5, 0, 0, 0], NaN);
  t.push(200, [5, 0, 0, 0], 50); // older than the last
  assert.equal(t.length, 2);
  assert.equal(make().sample(5), null);
});

test('a player who reloads the page, with a new clock, is picked up again', () => {
  const t = make();
  for (let i = 0; i < 10; i++) { t.push(i * 100, [i, 0, 0, 0], 900_000 + i * 100); t.sample(i * 100); }
  for (let i = 0; i < 10; i++) { t.push(1000 + i * 100, [10 + i, 0, 0, 0], 50 + i * 100); t.sample(1000 + i * 100); }
  const x = t.sample(2000)[0];
  assert.ok(x > 17 && x < 21, String(x));
});

test('the host\'s corrections to cars and people are let out over a moment', () => {
  const glide = new Glide();
  let cars = [{ id: 1, x: 0, z: 0, heading: 0 }, { id: 2, x: 50, z: 0, heading: 0 }];
  const frame = (step, replace) => {
    glide.lift(cars);
    if (replace) { cars = replace; glide.replaced(cars); }
    for (const c of cars) c.x += step;
    glide.lay(cars, 1 / 60);
    glide.end();
    return cars[0].x;
  };
  for (let i = 0; i < 10; i++) frame(0.2);
  const before = cars[0].x;
  // The host has it 1.5 m further back, and the second car on the other side of town.
  const after = frame(0.2, [{ id: 1, x: before - 1.5, z: 0, heading: 0.1 }, { id: 2, x: 900, z: 0, heading: 0 }]);
  assert.ok(Math.abs(after - before) < 0.25, `moved ${after - before}`);
  assert.equal(cars[1].x, 900.2);
  let last = after;
  for (let i = 0; i < 120; i++) { const x = frame(0.2); assert.ok(x > last, 'never backwards'); last = x; }
  assert.ok(Math.abs(last - (before - 1.5 + 121 * 0.2)) < 0.01, 'ends exactly where the host has it');
  glide.lift(cars); cars = []; glide.replaced(cars); glide.lay(cars, 0.01); glide.end(); glide.end();
  assert.equal(glide.rows.size, 0);
});

test('where a player has said they are, ahead of what is drawn here (a crash is judged by it)', () => {
  const buffer = make(), row = (i) => [i * 2, 1, 0, 0, 0, 0, 20, 0];
  assert.deepEqual(buffer.ahead(), []);
  buffer.push(1000, row(0), 0);
  assert.deepEqual(buffer.ahead(), [row(0)]);
  for (let i = 1; i < 12; i++) { buffer.push(1000 + i * 100, row(i), i * 100); buffer.sample(1000 + i * 100); }
  const drawn = buffer.sample(2100)[0], ahead = buffer.ahead();
  assert.ok(drawn < 21.5, `drawn behind: ${drawn}`);
  assert.ok(ahead.length >= 2 && ahead[0][0] <= drawn + 0.01 + 2 && ahead[0][0] < ahead.at(-1)[0], JSON.stringify(ahead));
  assert.deepEqual(ahead.at(-1), row(11), 'the newest place, with its speed at 6');
  ahead[0][0] = 999;
  assert.ok(buffer.sample(2100)[0] < 30, 'copies');
});
