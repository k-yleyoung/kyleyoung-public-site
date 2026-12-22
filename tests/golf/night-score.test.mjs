import assert from 'node:assert/strict';
import test from 'node:test';
import { createNightScore } from '../../public/golf/js/night-score.js';

class Param {
  value = 0;
  first = null;
  events = 0;
  record(v, t) {
    assert.ok(Number.isFinite(v) && Number.isFinite(t), 'finite automation');
    if (this.first === null) this.first = v;
    this.events++;
  }
  setValueAtTime(v, t) { this.record(v, t); }
  linearRampToValueAtTime(v, t) { this.record(v, t); }
  exponentialRampToValueAtTime(v, t) { assert.ok(v > 0, 'exponential target must be positive'); this.record(v, t); }
  setTargetAtTime(v, t, c) { assert.ok(c > 0); this.record(v, t); this.target = v; }
  cancelScheduledValues() {}
}

class Node {
  constructor(ctx) { this.ctx = ctx; }
  gain = new Param(); frequency = new Param(); detune = new Param(); Q = new Param(); delayTime = new Param();
  threshold = new Param(); ratio = new Param();
  connect(n) { assert.ok(n, 'connect target'); return n; }
  disconnect() { this.ctx.disconnects++; }
  start(t) { assert.ok(t >= this.ctx.currentTime - 1e-9, 'never start in the past'); this.ctx.started++; }
  stop(t) { assert.ok(Number.isFinite(t)); }
}

function fakeContext() {
  const ctx = {
    currentTime: 0, sampleRate: 8000, state: 'running', started: 0, disconnects: 0, oscs: [],
    createGain: () => new Node(ctx),
    createBiquadFilter: () => new Node(ctx),
    createDelay: () => new Node(ctx),
    createDynamicsCompressor: () => new Node(ctx),
    createBufferSource: () => new Node(ctx),
    createOscillator() { const o = new Node(ctx); ctx.oscs.push(o); return o; },
    createBuffer: (_c, length) => { const d = new Float32Array(length); return { getChannelData: () => d }; },
  };
  return ctx;
}

const kicks = (ctx, f0) => ctx.oscs.filter((o) => o.type === 'sine' && o.frequency.first === f0).length;

function run(score, ctx, from, to, mix = 1, track = 0, dt = 1 / 60) {
  for (let t = from; t <= to + 1e-9; t += dt) {
    ctx.currentTime += dt;
    score.update(t, mix, track);
  }
}

test('each venue locks a four-on-the-floor kick to its own tempo', () => {
  for (const [key, bpm, f0] of [['rail', 102, 118], ['glow', 122, 165], ['gilt', 112, 118]]) {
    const ctx = fakeContext();
    const score = createNightScore(ctx, new Node(ctx), key);
    run(score, ctx, 0, 6);
    const expected = Math.floor((6 + 0.18) * bpm / 60) + 1;
    assert.ok(Math.abs(kicks(ctx, f0) - expected) <= 1, `${key}: ${kicks(ctx, f0)} kicks vs ${expected}`);
    score.dispose();
  }
});

test('paused time, mute and suspended context schedule nothing new', () => {
  const ctx = fakeContext();
  const out = new Node(ctx);
  const score = createNightScore(ctx, out, 'glow');
  run(score, ctx, 0, 2);
  const before = ctx.started;
  for (let i = 0; i < 120; i++) { ctx.currentTime += 1 / 60; score.update(2, 1, 0); }
  run(score, ctx, 2, 4, 0);
  ctx.state = 'suspended';
  run(score, ctx, 4, 5, 1);
  assert.ok(ctx.started - before < 40, 'only lookahead-window notes from before the pause');
  ctx.state = 'running';
  run(score, ctx, 5, 6, 1, 2);
  assert.ok(ctx.started > before + 15, 'resumes after unpause');
  score.dispose();
});

test('time jumps neither stack nor burst notes, and tracks vary', () => {
  const ctx = fakeContext();
  const score = createNightScore(ctx, new Node(ctx), 'rail');
  run(score, ctx, 0, 3);
  const a = ctx.started;
  ctx.currentTime += 1 / 60; score.update(300, 1, 1);
  assert.ok(ctx.started - a < 60, 'forward jump schedules a bounded window');
  const b = ctx.oscs.length;
  ctx.currentTime += 1 / 60; score.update(1, 1, 1);
  ctx.currentTime += 1 / 60; score.update(1, 1, 1);
  assert.ok(ctx.oscs.length - b < 60, 'rewind does not double schedule');
  run(score, ctx, 1, 40, 1, 2);
  const t2 = ctx.oscs.length;
  assert.ok(t2 > b, 'track 2 keeps playing through the 16 bar build');
  score.dispose();
});

test('tip flourish plays crisply, is rate limited and dispose is idempotent', () => {
  for (const key of ['rail', 'glow', 'gilt']) {
    const ctx = fakeContext();
    const score = createNightScore(ctx, new Node(ctx), key);
    run(score, ctx, 0, 1);
    const n = ctx.oscs.length;
    assert.equal(score.tip(), true);
    assert.ok(ctx.oscs.length - n >= 4);
    assert.equal(score.tip(), false, 'rate limited');
    ctx.currentTime += 1;
    assert.equal(score.tip(), true);
    score.dispose();
    const d = ctx.disconnects;
    assert.ok(d > 0);
    score.dispose();
    score.update(2, 1, 0);
    assert.equal(score.tip(), false);
    assert.equal(ctx.disconnects, d);
  }
});

test('garbage input is tolerated', () => {
  const ctx = fakeContext();
  const score = createNightScore(ctx, new Node(ctx), 'unknown');
  ctx.currentTime += 0.1;
  score.update(NaN, NaN, 9);
  score.update(-4, 3, -1);
  score.dispose();
});
