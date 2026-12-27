// The one particle system (effect-particles.js), its atlas (effect-atlas.js) and the recipes (effect-recipes.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CAPACITY, EffectParticles, FX, PATH, landing } from '../../public/golf/js/effect-particles.js';
import { noiseVolume } from '../../public/golf/js/effect-atlas.js';
import { Burning, fuelBlast, groundBlast, smokeLook } from '../../public/golf/js/effect-recipes.js';

const js = name => readFileSync(new URL(`../../public/golf/js/${name}`, import.meta.url), 'utf8');
const camera = (x = 0, y = 2, z = 10) => { const c = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 7000); c.position.set(x, y, z); c.updateMatrixWorld(true); return c; };
const random = () => { let s = 7; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); };
const puff = (P, x, y, z, t = 0, life = 5) => P.emit(FX.PUFF, x, y, z, 0, 0, 0, t, life, 0.5, 1, 0, 1, 1, 1, 1, 1, 0.5);

test('sparks never push out smoke: each ring keeps its own', () => {
  const P = new EffectParticles(40);
  for (let i = 0; i < 40; i++) puff(P, 0, 1, 0);
  for (let i = 0; i < 500; i++) P.emit(FX.SPARK, 0, 1, 0, 1, 1, 1, 0, 1, 0.01, 0.01, 9.8, 0, 1, 1, 1, 1, 0.2);
  assert.equal(P.alive(0.5), 80);
  assert.equal(P.alive(2), 40, 'the smoke is still there when the sparks are out');
  P.dispose();
});

test('the living are listed far to near, the dead and those behind the eye not at all', () => {
  const P = new EffectParticles(64), eye = camera();
  puff(P, 0, 2, 5); puff(P, 0, 2, -40); puff(P, 0, 2, -5); puff(P, 0, 2, 60); puff(P, 0, 2, 0, -9, 5); puff(P, 0, 2, -200);
  P.update(0.1, eye);
  assert.equal(P.live, 4);
  assert.deepEqual([...P.order.array.slice(0, 4)], [5, 1, 2, 0]);
  assert.equal(P.mesh.geometry.instanceCount, 4);
  P.update(20, eye);
  assert.equal(P.mesh.visible, false, 'nothing alive, nothing drawn');
  P.dispose();
});

test('a particle born ahead of time waits for its birthday', () => {
  const P = new EffectParticles(8), eye = camera();
  puff(P, 0, 2, 0, 3, 1);
  P.update(1, eye);
  assert.equal(P.live, 0);
  P.update(3.5, eye);
  assert.equal(P.live, 1);
  P.dispose();
});

test('a frame allocates nothing and uploads only the rows that were written', () => {
  const P = new EffectParticles('high'), eye = camera(), rnd = random();
  P.update(0, eye);
  const { store, order, found, keys, heads } = P;
  for (let i = 0; i < 600; i++) puff(P, rnd() * 40 - 20, 2, -rnd() * 60, 0, 1e6);
  P.texture.clearUpdateRanges();
  const row = 32 * 24;
  P.update(1, eye);
  assert.deepEqual(P.texture.updateRanges.map(r => [r.start, r.count]), Array.from({ length: 19 }, (_, i) => [i * row, row]));
  const version = P.texture.version;
  global.gc?.();
  for (let i = 0; i < 50; i++) P.update(1 + i / 60, eye);
  assert.equal(P.texture.version, version, 'nothing was born: nothing is sent');
  assert.ok(P.store === store && P.order === order && P.found === found && P.keys === keys && P.heads === heads);
  P.dispose();
});

test('smoke rises and leans with the wind, dust and water fall back, a column levels off', () => {
  const P = new EffectParticles(8);
  P.surroundings({ windX: 4, windZ: 0 });
  const smoke = P.emit(FX.PUFF, 0, 0, 0, 0, 2, 0, 0, 20, 1, 3, -1, 1, 1, 1, 1, 1, 0.5, -1e5, 1, 0, 1, 1);
  const a = P.place(smoke, 2).clone(), b = P.place(smoke, 8).clone();
  assert.ok(b.y > a.y && a.y > 1 && b.x > a.x && b.x < 4 * 8);
  const clod = P.emit(FX.PUFF, 0, 0, 0, 0, 6, 0, 0, 20, 1, 3, 9.8, 0.4, 1, 1, 1, 1, 0.5, 0);
  assert.ok(P.place(clod, 0.4).y > 1);
  assert.equal(P.place(clod, 5).y, 0, 'on its floor');
  const spurt = P.emit(FX.PUFF, 0, 0, 0, 0, 6, 0, 0, 20, 1, 3, 9.8, 0.4, 1, 1, 1, 1, 0.5, 0, 1, 0, 1, 0, PATH.SPURT);
  for (const t of [0.2, 0.7, 1.1, 5]) assert.equal(P.place(spurt, t).y, P.place(clod, t).y, 'thrown water falls like anything thrown');
  const column = P.emit(FX.PUFF, 0, 0, 0, 0, 4, 0, 0, 200, 1, 3, 0, 0, 1, 1, 1, 1, 0.5, -1e5, 1, 0, 1, 1, PATH.COLUMN);
  assert.ok(P.place(column, 100).y - P.place(column, 80).y < P.place(column, 21).y - P.place(column, 1).y);
  P.dispose();
});

test('sparks and shards land, hop once and lie still; drops are gone', () => {
  // The landing time agrees with stepping the same fall.
  for (const [y, vy, k] of [[1, 2, 0], [0.4, -3, 0.6], [2, 6, 2.4], [0.02, 0.5, 0.25], [6, 0, 1.5]]) {
    let h = y, v = vy, t = 0;
    while (h > 0) { v -= (9.8 + k * v) * 1e-4; h += v * 1e-4; t += 1e-4; }
    assert.ok(Math.abs(landing(y, vy, 9.8, k, 0) - t) < 0.01, `${y} m at ${vy} m/s, drag ${k}: ${landing(y, vy, 9.8, k, 0)} for ${t}`);
  }
  const P = new EffectParticles(16);
  const chip = P.emit(FX.CHIP, 0, 1, 0, 3, 2, 0, 0, 5, 0.02, 0.02, 9.8, 0.3, 1, 1, 1, 1, 0.5, 0);
  const lands = landing(1, 2, 9.8, 0.3, 0), at = t => P.place(chip, t).clone();
  assert.ok(Math.abs(at(lands - 1e-3).y) < 0.01 && Math.abs(at(lands + 1e-3).x - at(lands - 1e-3).x) < 0.02, 'no jump where it lands');
  let top = 0;
  for (let t = lands; t < 3; t += 0.01) { const p = at(t); assert.ok(p.y >= 0); top = Math.max(top, p.y); }
  assert.ok(top > 0.05 && top < 0.4, `hops ${top} m`);
  assert.deepEqual(at(3).toArray(), at(4.9).toArray(), 'and lies still');
  P.emit(FX.DROP, 0, 1, 0, 0, 0, 0, 0, 9, 0.01, 0.01, 9.8, 0, 1, 1, 1, 1, 0.5, 0);
  assert.equal(P.alive(0.3, FX.DROP), 1);
  assert.equal(P.alive(0.6, FX.DROP), 0);
  // A flash, a tracer and a flame never fall.
  P.emit(FX.STAR, 0, 1, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0.5, 0);
  P.update(0.5, camera());
  assert.ok(P.store.every(Number.isFinite) && P.live === 2);
  P.dispose();
});

test('explosions fit the store on every tier, and all of it is written at once', () => {
  for (const tier of ['low', 'medium', 'high']) {
    const P = new EffectParticles(tier), rnd = random(), [soft, sharp] = CAPACITY[tier];
    fuelBlast(P, rnd, 0, 1, 0, 0, 0, { dust: [0.3, 0.3, 0.3] });
    groundBlast(P, rnd, 0, 0.1, 0, 0, 0, { dust: [0.3, 0.3, 0.3], chip: [0.1, 0.1, 0.1] });
    assert.ok(P.nextSoft < soft / 2.5, `${tier}: ${P.nextSoft} puffs of ${soft}`);
    assert.ok(P.nextSharp - P.sharpStart < sharp / 2, `${tier}: ${P.nextSharp - P.sharpStart} sharp of ${sharp}`);
    assert.ok(P.store.every(Number.isFinite));
    P.dispose();
  }
});

test('a fire that asks for more than its share gets fewer, larger puffs', () => {
  const P = new EffectParticles('low'), B = new Burning(() => P, random());
  let born = 0;
  for (let f = 0; f < 600; f++) {
    const was = P.next;
    for (let i = 0; i < 40; i++) B.spawnFlame(0, 0, 0, 0.5, 1, f / 60);
    B.balance(1 / 60);
    if (f >= 540) born += P.next - was;
  }
  assert.ok(B.keep.flame < 0.5);
  assert.ok(born * B.life.flame < P.softEnd * 0.45, `${born} flames a second`);
  assert.ok(smokeLook(3).r < smokeLook(2).r && smokeLook(-1).r > 0.7);
  P.dispose();
});

test('every loop in the effect shaders ends at a constant', () => {
  // Chrome guards a loop whose end is only known at run time, which slows the whole program even when it never runs.
  for (const name of ['effect-atlas.js', 'effect-particles.js', 'headlight-shader.js', 'fire-fx.js', 'street-weather-effects.js']) {
    const code = js(name);
    for (const [, end] of code.matchAll(/for \((?:int|uint|float) \w+ = [^;]+; \w+ <=? ([^;]+);/g)) {
      const known = /^\d+(\.\d*)?$/.test(end) || /^\$\{[A-Z_]+\}$/.test(end) || new RegExp(`const int ${end} = \\d+;`).test(code);
      assert.ok(known, `${name}: a loop runs to ${end}`);
    }
    assert.doesNotMatch(code.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''), /\bwhile \([^)]*\bu[A-Z]\w*/, name);
  }
});

test('the noise the atlas is made from tiles and has all four fields', () => {
  const n = 16, data = noiseVolume(n);
  for (let c = 0; c < 4; c++) {
    let lo = 255, hi = 0, seam = 0, inner = 0;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const at = (i, j, k) => data[((k % n) * n * n + (j % n) * n + i % n) * 4 + c], v = at(x, y, z);
      lo = Math.min(lo, v); hi = Math.max(hi, v);
      const step = Math.abs(at(x + 1, y, z) - v);
      if (x === n - 1) seam = Math.max(seam, step); else inner = Math.max(inner, step);
    }
    assert.ok(hi - lo > 100, `field ${c}`);
    assert.ok(seam <= inner * 1.3, `field ${c} has no seam`);
  }
});

test('no fire lights the smoke until one is set', () => {
  const P = new EffectParticles(8);
  assert.deepEqual(P.uniforms.uFires.value.map(f => f.toArray()), Array(4).fill([0, 0, 0, 0]));
  P.dispose();
});
