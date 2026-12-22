// The wind that every tree, hedge, lawn and field shares: gentle, and never the same twice.
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { VEG_SEASON_GLSL } from '../../public/golf/js/veg-uniforms.js';

// Run the shader's own gust formula in JavaScript.
const body = VEG_SEASON_GLSL.match(/float vegGust\(vec2 world\) \{([\s\S]*?)\n\}/)[1]
  .replace(/\bfloat /g, 'let ').replace(/dot\(world, uVegWind\.xy\)/g, '(x * wx + z * wz)')
  .replace(/dot\(world, vec2\(-uVegWind\.y, uVegWind\.x\)\)/g, '(-x * wz + z * wx)').replace(/uVegTime/g, 'time').replace(/\bsin\(/g, 'Math.sin(');
const gust = new Function('x', 'z', 'time', 'wx = .97', 'wz = .24', body);
const series = (x, z, seconds = 600, step = .25) => Array.from({ length: seconds / step }, (_, i) => gust(x, z, i * step));

test('gusts stay between still air and a full gust', () => {
  for (const [x, z] of [[0, 0], [370, 1495], [-900, 2400]]) {
    const s = series(x, z), low = Math.min(...s), high = Math.max(...s);
    assert.ok(low >= 0 && high <= 1.05, `${low} ${high}`);
    assert.ok(high - low > .6, 'there are lulls and gusts');
    for (let i = 1; i < s.length; i++) assert.ok(Math.abs(s[i] - s[i - 1]) < .16, 'no jerks');
  }
});

test('no gust pattern comes round again within minutes', () => {
  const s = series(370, 1495), mean = s.reduce((a, v) => a + v, 0) / s.length, d = s.map(v => v - mean);
  const window = 4 * 60; // a minute's pattern
  const power = (o) => { let p = 0; for (let i = 0; i < window; i++) p += d[o + i] ** 2; return p; };
  let worst = 0;
  for (const start of [0, 500, 1000]) for (let lag = 4 * 15; start + lag + window < s.length; lag++) {
    let c = 0;
    for (let i = 0; i < window; i++) c += d[start + i] * d[start + lag + i];
    worst = Math.max(worst, c / Math.sqrt(power(start) * power(start + lag)));
  }
  assert.ok(worst < .9, 'a minute of wind repeats at ' + worst.toFixed(3));
});

test('neighbouring trees move together, distant ones do not', () => {
  const apart = (dx) => { const a = series(0, 0), b = series(dx, 0); return a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length; };
  assert.ok(apart(6) < .09, String(apart(6)));
  assert.ok(apart(70) > .12, String(apart(70)));
});
