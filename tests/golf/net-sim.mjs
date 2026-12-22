// A simulated connection between two players for tests of remote motion: a true path, a sender sampling it from its frame loop, a
// relay with a tick, two network legs with latency, jitter and the stalls TCP turns loss into, and a receiver drawing at
// 60 frames a second. Deterministic for a seed. Times in ms, distances in metres.

function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** In-order delivery over one leg: base latency, jitter with a tail, and `loss` of the messages held up by a retransmission. */
function leg({ latency, jitter, loss, rng }) {
  let free = 0;
  return (t) => {
    let trip = latency - jitter * Math.log(1 - 0.98 * rng()) * 0.7;
    if (rng() < loss) trip += 200 + latency * 2 * rng();
    free = Math.max(free, t + trip); // nothing overtakes a message that is being sent again
    return free;
  };
}

/** Truth every 5 ms: each path returns [x, y, z, heading, speed]. */
const drivePath = (parts) => {
  const rows = [];
  let x = 0, z = 0, h = 0, v = parts[0].from ?? 0;
  for (const { s, to, turn = 0 } of parts) {
    const n = Math.round(s * 200), v0 = v;
    for (let i = 0; i < n; i++) {
      // Speed and steering ease in and out, as the vehicle model's do.
      const f = i / n, ease = f * f * (3 - 2 * f), sway = Math.min(1, f * 8, (1 - f) * 8);
      v = v0 + (to - v0) * ease;
      h += (turn * sway) / 200;
      x += (Math.sin(h) * v) / 200;
      z -= (Math.cos(h) * v) / 200;
      rows.push([x, 220, z, h, v]);
    }
  }
  return (t) => rows[Math.max(0, Math.min(rows.length - 1, Math.floor(t / 5)))];
};

export const PATHS = {
  'car at speed': { s: 12, at: drivePath([{ s: 6, to: 31, from: 30 }, { s: 6, to: 29 }]) },
  'car turning': { s: 14, at: drivePath([{ s: 2, to: 9, from: 12 }, { s: 2, to: 8, turn: 0.8 }, { s: 2, to: 13 }, { s: 1.8, to: 9, turn: -0.9 }, { s: 3, to: 20, turn: 0.15 }, { s: 3.2, to: 16, turn: -0.3 }]) },
  'car stopping': { s: 14, at: drivePath([{ s: 3, to: 20, from: 18 }, { s: 2.6, to: 0 }, { s: 2, to: 0 }, { s: 3.4, to: 14 }, { s: 1.6, to: 0 }, { s: 1.4, to: 0 }]) },
  'on foot': { s: 12, at: drivePath([{ s: 0.3, to: 0, from: 0 }, { s: 0.2, to: 5.5 }, { s: 2, to: 5.5 }, { s: 0.3, to: 5.5, turn: 5 }, { s: 2, to: 5.5 }, { s: 0.15, to: 0 }, { s: 1.5, to: 0 },
    { s: 0.2, to: 2 }, { s: 2, to: 2, turn: 0.6 }, { s: 0.2, to: 5.5 }, { s: 1.6, to: 5.5, turn: -1 }, { s: 0.15, to: 0 }, { s: 1.4, to: 0 }]) },
};

/**
 * Drive `make()`, an object with push(arrival, value, sent) and sample(now), along a path over a connection.
 * Returns the rendered frames and the measures: `lagMs` the shift at which the drawn path fits the true one best, the error left
 * at that shift, and how much rougher than the truth the motion is (acceleration change from frame to frame, m/s³ at 60 Hz).
 */
export function simulate(make, path, { latency = 60, jitter = 10, loss = 0.02, seed = 1, tick = 50, stamped = true, repeatsStill = false } = {}) {
  const rng = random(seed);
  const up = leg({ latency: latency / 2, jitter, loss, rng }), down = leg({ latency: latency / 2, jitter, loss, rng });
  const cm = (v) => Math.round(v * 100) / 100, mrad = (v) => Math.round(Math.atan2(Math.sin(v), Math.cos(v)) * 1000) / 1000;
  const total = path.s * 1000, offset = 123456; // the sender's clock
  // Sender: a position 10 times a second, on whichever frame comes next.
  const atRelay = [];
  let sentAt = -Infinity;
  for (let t = 0; t < total; t += 16.67 * (0.85 + 0.3 * rng())) {
    if (t - sentAt < 99.5) continue;
    sentAt = t;
    const [x, y, z, h, v] = path.at(t);
    atRelay.push({ at: up(t), sent: Math.floor(t), value: [cm(x), cm(y), cm(z), mrad(h), 0, 0, cm(v), 0] });
  }
  // Relay: the newest on every tick (0: each at once), and one repeat when a player has stopped.
  const arrivals = [];
  if (!tick) for (const m of atRelay) arrivals.push({ ...m, at: down(m.at) });
  else {
    let i = 0, last = null, still = false, stillAt = 0;
    for (let t = 7; t < total + 2000; t += tick) {
      let m = null;
      while (i < atRelay.length && atRelay[i].at <= t) m = atRelay[i++];
      if (!m) continue;
      const same = last && m.value.every((v, j) => v === last.value[j]);
      if (same && !repeatsStill && still && t - stillAt < 1000) { last = m; continue; }
      if (same) stillAt = t;
      still = !!same;
      last = m;
      arrivals.push({ ...m, at: down(t) });
    }
  }
  const track = make(), frames = [];
  let k = 0;
  for (let t = 0; t < total; t += 16.67) {
    while (k < arrivals.length && arrivals[k].at <= t) { const m = arrivals[k++]; track.push(m.at, m.value, stamped ? m.sent + offset : undefined); }
    const v = track.sample(t);
    if (v && t > 1500) frames.push([t, v[0], v[2], v[3]]);
  }
  // The shift that fits best, then what is left.
  const errorAt = (lag) => frames.map(([t, x, z]) => { const p = path.at(t - lag); return Math.hypot(x - p[0], z - p[2]); });
  const rms = (list) => Math.sqrt(list.reduce((s, v) => s + v * v, 0) / list.length);
  let lagMs = 0, best = Infinity;
  for (let lag = 0; lag <= 700; lag += 5) { const e = rms(errorAt(lag)); if (e < best) { best = e; lagMs = lag; } }
  const errors = errorAt(lagMs).sort((a, b) => a - b);
  const third = (rows) => rows.slice(3).map((_, i) => {
    const d = (n) => (rows[i + 3][n] - 3 * rows[i + 2][n] + 3 * rows[i + 1][n] - rows[i][n]) / 0.01667 ** 3;
    return Math.hypot(d(1), d(2));
  });
  const truth = frames.map(([t]) => { // between the 5 ms rows, or the steps would count as roughness
    const a = path.at(t - lagMs), b = path.at(t - lagMs + 5), f = ((t - lagMs) % 5) / 5;
    return [t, a[0] + (b[0] - a[0]) * f, a[2] + (b[2] - a[2]) * f];
  });
  const jerks = third(frames).sort((a, b) => a - b);
  return { frames, lagMs, rmsM: best, p99M: errors[Math.floor(errors.length * 0.99)], maxM: errors.at(-1),
    jerk: rms(jerks), jerkP99: jerks[Math.floor(jerks.length * 0.99)], trueJerk: rms(third(truth)) };
}

/** Mean of each measure over latencies of 60, 100 and 150 ms and a few seeds. */
export function measure(make, path, opts = {}) {
  const runs = [60, 100, 150].flatMap((latency) => [1, 2, 3, 4].map((seed) => simulate(make, path, { latency, seed, ...opts })));
  const mean = (k) => runs.reduce((s, r) => s + r[k], 0) / runs.length;
  return { lagMs: Math.round(mean('lagMs')), rmsM: mean('rmsM'), p99M: mean('p99M'), maxM: Math.max(...runs.map((r) => r.maxM)), jerk: mean('jerk'), jerkP99: mean('jerkP99'), trueJerk: mean('trueJerk') };
}
