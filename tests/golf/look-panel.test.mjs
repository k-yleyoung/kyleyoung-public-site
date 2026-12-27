// The look panel (look-panel.js, F8 or ?look=1): a switch and a slider for every effect of the frame pipelines and a
// frame counter. Its settings ride on the weather as `look`; without one both pipelines draw exactly what they drew.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { webglPost } from '../../public/golf/js/gfx-webgl-post.js';
import { GFX_TIERS } from '../../public/golf/js/gfx-quality.js';
import { lookCut, postParameters } from '../../public/golf/js/gfx-post.js';
import { CameraFeel } from '../../public/golf/js/camera-feel.js';
import { FrameMeter, LOOK_CONTROLS, LookState, lookPath, openLookPanel, toggleLookPanel } from '../../public/golf/js/look-panel.js';

const source = name => readFileSync(new URL('../../public/golf/js/' + name, import.meta.url), 'utf8');
const night = { night: .6, twilight: .2, rain: .3, grain: 1, grainSeed: 7 };
const settings = { motionBlur: true, taa: true };
const focus = { distance: 2, strength: .3 };
const params = look => postParameters({ ...night, look }, settings, 24, null, focus);

test('without a look, and with every control at 1, the camera settings are exactly what they were', () => {
  const plain = postParameters(night, settings, 24, null, focus);
  assert.deepEqual(params(undefined), plain);
  assert.deepEqual(params(null), plain);
  assert.deepEqual(params({}), plain);
  assert.deepEqual(params(Object.fromEntries(LOOK_CONTROLS.map(c => [c.key, 1]))), plain);
  assert.equal(plain.shadowTint[3], 0, 'no contact shading is taken away');
});

test('each control of the camera scales its own setting and nothing else', () => {
  const plain = params();
  const only = (look, changed) => {
    const got = params(look);
    for (const [key, value] of Object.entries(plain)) if (!changed.includes(key)) assert.deepEqual(got[key], value, `${JSON.stringify(look)} leaves ${key}`);
    return got;
  };
  assert.equal(only({ bloom: 0 }, ['bloom']).bloom[0], 0);
  assert.deepEqual(only({ bloom: 2 }, ['bloom']).bloom.slice(1), plain.bloom.slice(1), 'threshold, knee and radius stay');
  assert.equal(only({ bloom: 2 }, ['bloom']).bloom[0], plain.bloom[0] * 2);
  assert.ok(plain.lens[1] > 0);
  assert.equal(only({ motionBlur: .5 }, ['lens']).lens[1], plain.lens[1] * .5);
  assert.equal(only({ focus: 0 }, ['lens']).lens[0], 0);
  assert.equal(only({ focus: 0 }, ['lens']).lens[2], plain.lens[2], 'the focus distance stays');
  assert.equal(only({ sharpen: 0 }, ['lens']).lens[3], 0);
  assert.equal(only({ grain: 2 }, ['tone']).tone[3], plain.tone[3] * 2);
  assert.deepEqual(only({ grain: 2 }, ['tone']).tone.slice(0, 3), plain.tone.slice(0, 3));
  assert.equal(only({ vignette: 0 }, ['grade']).grade[2], 0);
  assert.equal(only({ saturation: .5 }, ['grade']).grade[0], plain.grade[0] * .5);
  assert.equal(only({ contrast: 0 }, ['grade']).grade[1], 0);
  assert.equal(only({ contrast: 0 }, ['grade']).grade[3], plain.grade[3], 'the pivot stays');
});

test('exposure moves the fixed exposure and the meter together', () => {
  const plain = params(), up = params({ exposure: 1.2 });
  assert.ok(Math.abs(up.exposure - plain.exposure * 1.2) < 1e-12);
  assert.ok(Math.abs(up.exposureMin - plain.exposureMin * 1.2) < 1e-12);
  assert.ok(Math.abs(up.exposureMax - plain.exposureMax * 1.2) < 1e-12);
  // The meter aims at (key / average)^.42, so the key carries the same factor.
  assert.ok(Math.abs(Math.pow(up.key / plain.key, .42) - 1.2) < 1e-9);
});

test('temporal anti-aliasing switched off takes its sharpening with it', () => {
  assert.ok(params().lens[3] > 0);
  assert.equal(params({ taa: 0 }).lens[3], 0);
});

test('how much of an effect to take away: nothing without a look, all of it at 0', () => {
  assert.equal(lookCut(undefined, 'ao'), 0);
  assert.equal(lookCut(null, 'ao'), 0);
  assert.equal(lookCut({}, 'ao'), 0);
  assert.equal(lookCut({ ao: 1 }, 'ao'), 0);
  assert.equal(lookCut({ ao: 0 }, 'ao'), 1);
  assert.ok(Math.abs(lookCut({ ao: .25 }, 'ao') - .75) < 1e-12);
  assert.equal(lookCut({ ao: 3 }, 'ao'), 0, 'these effects have no more than all of themselves');
  assert.equal(lookCut({ ao: -1 }, 'ao'), 1);
  assert.equal(lookCut({ ao: NaN }, 'ao'), 0);
  assert.equal(params({ ao: 0 }).shadowTint[3], 1, 'the WebGL final pass reads it beside the shadow tint');
  assert.ok(Math.abs(params({ ao: .25 }).shadowTint[3] - .75) < 1e-12);
  assert.deepEqual(params({ ao: 0 }).shadowTint.slice(0, 3), params().shadowTint.slice(0, 3));
});

test('the WebGPU lighting pass takes away contact shading, sun shadow, shafts and wet reflections by a share that is 0 by default', () => {
  const text = source('city-lighting.js');
  const air = text.match(/struct Air \{([\s\S]*?)\n\};/)[1];
  assert.match(air, /\n  tune: vec4f,/);
  // 15 vec4f (a mat4x4f is four, the ring six): the 240 bytes the buffer always had, so nothing grows.
  const floats = [...air.matchAll(/: (vec4f|mat4x4f|array<vec4f, (\d+)>)/g)].reduce((n, m) => n + (m[1] === 'vec4f' ? 4 : m[1] === 'mat4x4f' ? 16 : 4 * +m[2]), 0);
  assert.equal(floats, 60);
  assert.match(text, /airBuffer = buffer\(240\)/);
  assert.match(text, /airData = new Float32Array\(60\)/);
  assert.match(text, /if \(z < 75\. && air\.tune\.x < 1\.\)/, 'no taps for contact shading that is off');
  assert.match(text, /ao = ao \/ total \* \(1\. - air\.tune\.x\);/);
  assert.match(text, /if \(facing > 0\. && air\.tune\.y < 1\.\) \{ blocked = cascadeShade\(pos\.xy, size, z\) \* \(1\. - air\.tune\.y\);/);
  assert.match(text, /if \(air\.tune\.z < 1\.\) \{ light \+= scatteredLight\(pos\.xy, size, z\) \* \(1\. - air\.tune\.z\); \}/);
  assert.match(text, /if \(level > \.85 && air\.tune\.w < 1\.\) \{\n\s+light \+= wetReflection\([^\n]*\* \(1\. - air\.tune\.w\);/);
  for (const [slot, name] of [[56, 'ao'], [57, 'shadows'], [58, 'shafts'], [59, 'reflections']]) {
    assert.ok(text.includes(`airData[${slot}] = lookCut(tune, '${name}')`), name);
  }
  assert.match(text, /const taa = settings\.taa && tune\?\.taa !== 0;/);
  assert.match(text, /frameData\[20\] = fresh \|\| !taa \? 0 : 1;/, 'no history without temporal anti-aliasing');
  assert.match(text, /if \(airData\[56\] < 1\) \{\n\s+const compute = encoder\.beginComputePass\(\);/, 'contact shading that is off is not computed');
  assert.match(text, /if \(look\.bloom\[0\] > 0\) \{\n\s+for \(let level = 0; level < BLOOM_LEVELS; level\+\+\)/, 'bloom that is off is not blurred');
});

test('the WebGL final pass takes contact shading away by the same share, and shafts by theirs', () => {
  const text = source('gfx-webgl-post.js');
  assert.match(text, /scene \*= pow\(1\. - occlusion\(z\) \* \(1\. - uShadowTint\.w\) \* vec3\(1\., \.95, \.87\), vec3\(2\.2\)\);/);
  assert.match(text, /shaftStrength\(sunDirection, slope, aspect, weather\) \* \(1 - lookCut\(weather\?\.look, 'shafts'\)\)/);
});

/** The WebGL pipeline on a renderer that records every draw: the final pass's uniforms, and how many blur passes ran. */
function fixture(t, tier = 'high') {
  const world = new THREE.Scene(), view = new THREE.PerspectiveCamera(68, 1.5, .2, 825);
  const original = new THREE.WebGLRenderTarget(16, 16);
  const seen = { final: null, blurs: 0 };
  const renderer = {
    target: original, autoClear: true, info: { autoReset: true }, extensions: new Set(['EXT_color_buffer_float', 'EXT_color_buffer_half_float']),
    size: new THREE.Vector2(960, 640),
    getDrawingBufferSize(out) { return out.copy(this.size); },
    getPixelRatio() { return 1; },
    getRenderTarget() { return this.target; },
    setRenderTarget(target) { this.target = target; },
    compile() {},
    render(object) {
      const u = object.material?.uniforms;
      if (u?.uBright || u?.uRadius) seen.blurs++;
      if (u?.tScene) seen.final = { mat: object.material, u: Object.fromEntries(Object.entries(u).map(([key, { value }]) => [key, value?.toArray ? value.toArray() : value])) };
    },
  };
  const post = webglPost(renderer, GFX_TIERS[tier].webgl);
  assert.ok(post);
  t.after(() => { post.dispose(); original.dispose(); });
  return { draw(weather = {}) { seen.final = null; seen.blurs = 0; post.render(world, view, weather); return { ...seen.final, blurs: seen.blurs }; } };
}

for (const tier of ['medium', 'high']) {
  test(tier + ' WebGL: the look reaches the final pass, and a look of ones is the plain picture', t => {
    const { draw } = fixture(t, tier);
    const plain = draw({});
    assert.equal(plain.u.uShadowTint[3], 0);
    assert.ok(plain.blurs > 0 && plain.u.uBloom > 0);
    const same = draw({ look: { ao: 1, bloom: 1, exposure: 1 } });
    assert.deepEqual(same.u, plain.u);
    assert.equal(same.mat, plain.mat);
    const off = draw({ look: { ao: 0, bloom: 0, exposure: 1.25, vignette: 0 } });
    assert.equal(off.u.uShadowTint[3], 1);
    assert.equal(off.u.uBloom, 0);
    assert.equal(off.blurs, 0, 'bloom that is off is not blurred');
    assert.ok(Math.abs(off.u.uExposure - plain.u.uExposure * 1.25) < 1e-6);
    assert.equal(off.u.uGrade[2], 0);
    assert.equal(off.mat, plain.mat, 'no new program for any setting');
    assert.equal(draw({}).blurs, plain.blurs, 'and bloom comes back');
  });
}

test('every control names where it works, and the panel knows which pipeline is drawing', () => {
  const keys = LOOK_CONTROLS.map(c => c.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const key of ['shadows', 'ao', 'shafts', 'reflections', 'taa', 'sharpen', 'bloom', 'motionBlur', 'focus', 'grain', 'vignette', 'exposure', 'saturation', 'contrast']) {
    assert.ok(keys.includes(key), key);
  }
  for (const c of LOOK_CONTROLS) {
    assert.ok(c.label && c.max > (c.min ?? 0), c.key);
    assert.ok((c.min ?? 0) <= 1 && c.max >= 1, c.key + ' can be left as designed');
    assert.ok(c.paths.length && c.paths.every(p => p === 'webgpu' || p === 'webgl'), c.key);
  }
  const on = path => LOOK_CONTROLS.filter(c => c.paths.includes(path)).map(c => c.key);
  assert.ok(on('webgpu').length === keys.length, 'High with WebGPU has them all');
  assert.deepEqual(keys.filter(k => !on('webgl').includes(k)), ['shadows', 'reflections', 'taa', 'sharpen'], 'the WebGL pass has no sun shadow pass, wet mirror or temporal anti-aliasing');
  assert.equal(lookPath({ lighting: { device: {} } }), 'webgpu');
  assert.equal(lookPath({ lighting: {} }), 'webgl');
  assert.equal(lookPath({ lighting: null }), null, 'Low draws straight to the screen: nothing to switch');
});

test('the settings start as no look at all and come back to none', () => {
  const state = new LookState();
  assert.equal(state.look(), null);
  state.set('bloom', 1);
  assert.equal(state.look(), null, 'a slider put back on 1 is no change');
  state.set('bloom', 2.5);
  assert.deepEqual(state.look(), { bloom: 2.5 });
  state.set('grain', 99);
  assert.equal(state.look().grain, LOOK_CONTROLS.find(c => c.key === 'grain').max, 'clamped to the slider');
  state.set('exposure', 0);
  assert.equal(state.look().exposure, LOOK_CONTROLS.find(c => c.key === 'exposure').min);
  state.set('nonsense', 3);
  assert.equal('nonsense' in state.look(), false);
  state.reset();
  assert.equal(state.look(), null);
  assert.equal(state.value('bloom'), 1);
});

test('a switch turns an effect off and gives it back at the strength the slider had', () => {
  const state = new LookState();
  state.set('bloom', 1.5);
  state.turn('bloom', false);
  assert.equal(state.on('bloom'), false);
  assert.deepEqual(state.look(), { bloom: 0 });
  assert.equal(state.value('bloom'), 1.5, 'the slider keeps its place');
  state.turn('bloom', true);
  assert.deepEqual(state.look(), { bloom: 1.5 });
  state.turn('shadows', false);
  state.turn('shadows', true);
  assert.equal(state.look().shadows, undefined, 'off and on again at 1 is no change');
  state.turn('taa', false);
  assert.equal(state.look().taa, 0);
});

test('the frame counter reads frames a second, the average frame and the worst one of the last second', () => {
  const meter = new FrameMeter();
  assert.deepEqual(meter.read(), { fps: 0, ms: 0, worst: 0 });
  let frames = 0, now = 1000;
  meter.tick(now, frames);
  for (let i = 0; i < 120; i++) { now += 1000 / 60; meter.tick(now, ++frames); }
  let got = meter.read();
  assert.ok(Math.abs(got.fps - 60) < .5, 'fps ' + got.fps);
  assert.ok(Math.abs(got.ms - 16.67) < .1);
  assert.ok(Math.abs(got.worst - 16.67) < .1);
  // One 100 ms hitch, then 60 a second again.
  now += 100; meter.tick(now, ++frames);
  for (let i = 0; i < 30; i++) { now += 1000 / 60; meter.tick(now, ++frames); }
  got = meter.read();
  assert.ok(Math.abs(got.worst - 100) < .1, 'worst ' + got.worst);
  assert.ok(got.fps < 60 && got.fps > 50);
  for (let i = 0; i < 70; i++) { now += 1000 / 60; meter.tick(now, ++frames); }
  assert.ok(Math.abs(meter.read().worst - 16.67) < .1, 'the hitch is forgotten after a second');
});

test('the frame counter counts the game\'s frames, not the screen\'s', () => {
  const meter = new FrameMeter();
  let frames = 0, now = 0;
  meter.tick(now, frames);
  // The screen refreshes 120 times a second; the game draws every fourth refresh.
  for (let i = 1; i <= 240; i++) { now += 1000 / 120; if (i % 4 === 0) frames++; meter.tick(now, frames); }
  const got = meter.read();
  assert.ok(Math.abs(got.fps - 30) < .5, 'fps ' + got.fps);
  assert.ok(Math.abs(got.ms - 33.33) < .2);
  // Two frames between two looks count as two.
  const fast = new FrameMeter();
  now = 0; frames = 0; fast.tick(now, frames);
  for (let i = 0; i < 60; i++) { now += 1000 / 60; frames += 2; fast.tick(now, frames); }
  assert.ok(Math.abs(fast.read().fps - 120) < 1);
});

/** As little of a page as the panel uses. */
function page() {
  const make = tag => {
    const el = {
      tag, children: [], listeners: {}, attributes: {}, style: {}, parent: null, textContent: '', className: '', hidden: false,
      append(...kids) { for (const k of kids) { if (typeof k === 'string') el.children.push({ tag: '#text', textContent: k, children: [], attributes: {} }); else { k.parent = el; el.children.push(k); } } },
      setAttribute(name, value) { el.attributes[name] = String(value); },
      addEventListener(name, fn) { (el.listeners[name] ??= []).push(fn); },
      remove() { if (el.parent) el.parent.children.splice(el.parent.children.indexOf(el), 1); el.parent = null; },
      fire(name, event = {}) { for (const fn of el.listeners[name] ?? []) fn({ target: el, ...event }); },
      find(test) { const out = []; const walk = n => { if (test(n)) out.push(n); n.children.forEach(walk); }; walk(el); return out; },
    };
    return el;
  };
  const body = make('body');
  const queue = [];
  let exited = 0;
  return {
    body, queue,
    document: { body, createElement: make, pointerLockElement: null, onExit: null, exitPointerLock() { exited++; this.onExit?.(); this.pointerLockElement = null; }, get exited() { return exited; } },
    clock: { now: 0, raf(fn) { queue.push(fn); return queue.length; }, cancel() { queue.length = 0; } },
    step(ms) { this.clock.now += ms; const fns = queue.splice(0); for (const fn of fns) fn(this.clock.now); },
  };
}

/** As much of the game as the panel reads. */
function gameFor(path = 'webgpu') {
  const sky = [];
  return {
    r: {
      feel: { look: null, frames: 0 }, sky: 'auto', tier: path ? 'high' : 'low',
      lighting: path === 'webgpu' ? { device: {} } : path === 'webgl' ? {} : null,
      renderer: { info: { render: { calls: 412, triangles: 1234567 }, programs: { length: 198 } }, domElement: { width: 1920, height: 1080 } },
      hud: { emit(name, value) { if (name === 'sky') sky.push(value); } },
    },
    sky,
  };
}

test('the panel has a switch and a slider for every effect, and moving one changes the look at once', () => {
  const p = page(), { r } = gameFor('webgpu');
  const panel = openLookPanel(r, { document: p.document, clock: p.clock });
  assert.equal(p.body.children.length, 1);
  assert.equal(p.document.exited, 1, 'the mouse is freed for the sliders');
  const sliders = p.body.find(n => n.tag === 'input' && n.type === 'range');
  const switches = p.body.find(n => n.tag === 'input' && n.type === 'checkbox');
  assert.equal(sliders.length, LOOK_CONTROLS.filter(c => !c.switchOnly).length);
  assert.equal(switches.length, LOOK_CONTROLS.filter(c => !c.sliderOnly).length);
  assert.ok(sliders.every(s => !s.disabled) && switches.every(s => !s.disabled));
  assert.ok(sliders.every(s => s.value === '1'), 'every slider starts as designed');
  assert.equal(r.feel.look, null, 'opening the panel changes nothing');
  const bloom = sliders.find(s => s.attributes['data-key'] === 'bloom');
  bloom.value = '2'; bloom.fire('input');
  assert.deepEqual(r.feel.look, { bloom: 2 });
  const shadows = switches.find(s => s.attributes['data-key'] === 'shadows');
  shadows.checked = false; shadows.fire('change');
  assert.deepEqual(r.feel.look, { bloom: 2, shadows: 0 });
  const reset = p.body.find(n => n.tag === 'button' && n.textContent === 'Reset')[0];
  reset.fire('click');
  assert.equal(r.feel.look, null);
  assert.equal(bloom.value, '1');
  assert.equal(shadows.checked, true);
  panel.close();
});

test('controls the drawing pipeline does not have are shown but cannot be moved', () => {
  const p = page(), { r } = gameFor('webgl');
  const panel = openLookPanel(r, { document: p.document, clock: p.clock });
  const inputs = p.body.find(n => n.tag === 'input');
  const state = key => inputs.filter(n => n.attributes['data-key'] === key).map(n => !!n.disabled);
  assert.deepEqual(state('shadows'), [true, true]);
  assert.deepEqual(state('taa'), [true]);
  assert.deepEqual(state('bloom'), [false, false]);
  assert.deepEqual(state('ao'), [false, false]);
  panel.close();
  const low = page(), none = gameFor(null);
  openLookPanel(none.r, { document: low.document, clock: low.clock });
  assert.ok(low.body.find(n => n.tag === 'input').every(n => n.disabled), 'Low has no pass to switch');
  assert.ok(low.body.find(n => /Low/.test(n.textContent)).length > 0, 'and the panel says so');
});

test('the panel shows frames a second, draw calls and triangles while it is open, and stops when it is closed', () => {
  const p = page(), { r } = gameFor('webgpu');
  const panel = openLookPanel(r, { document: p.document, clock: p.clock });
  for (let i = 0; i < 90; i++) { r.feel.frames++; p.step(1000 / 60); }
  const text = p.body.find(n => n.attributes['data-role'] === 'fps')[0].textContent;
  assert.match(text, /^60 fps · 16\.7 ms · worst 16\.7 ms$/);
  const stats = p.body.find(n => n.attributes['data-role'] === 'stats')[0].textContent;
  assert.match(stats, /High, WebGPU/);
  assert.match(stats, /412 draw calls/);
  assert.match(stats, /1\.23 M triangles/);
  assert.match(stats, /198 programs/);
  assert.match(stats, /1920 × 1080/);
  assert.equal(p.queue.length, 1, 'one loop');
  panel.close();
  assert.equal(p.body.children.length, 0);
  p.step(16);
  assert.equal(p.queue.length, 0, 'no loop left running');
  assert.equal(panel.open, false);
});

test('with WebGPU the panel gives the size of the picture, not of the wider canvas that hands it over', () => {
  const p = page(), { r } = gameFor('webgpu');
  r.renderer.domElement.width = 3840;
  r.lighting.canvas = { width: 1920, height: 1080 };
  openLookPanel(r, { document: p.document, clock: p.clock });
  for (let i = 0; i < 90; i++) { r.feel.frames++; p.step(1000 / 60); }
  assert.match(p.body.find(n => n.attributes['data-role'] === 'stats')[0].textContent, / 1920 × 1080/);
});

test('opening the panel frees the mouse without the game taking that for Esc and pausing', () => {
  // roam.js pauses when a pointer lock it wanted is lost; behind the pause menu no effect could be seen.
  const p = page(), { r } = gameFor('webgpu');
  r.wantLock = true;
  p.document.pointerLockElement = {};
  let wanted = null;
  p.document.onExit = () => { wanted = r.wantLock; };
  const panel = openLookPanel(r, { document: p.document, clock: p.clock });
  assert.equal(wanted, false, 'the game no longer wants the lock when it goes');
  assert.equal(p.document.pointerLockElement, null);
  panel.close();
});

test('F8 opens the panel, gives it the mouse back after a click into the game, and closes it when it has the mouse', () => {
  const p = page(), { r } = gameFor('webgpu'), options = { document: p.document, clock: p.clock };
  const panel = toggleLookPanel(r, options);
  assert.equal(panel.open, true);
  // The player clicks into the game to look around: the mouse is captured again, the panel stays.
  p.document.pointerLockElement = {}; r.wantLock = true;
  assert.equal(toggleLookPanel(r, options), panel);
  assert.equal(panel.open, true, 'F8 with the mouse captured does not close the panel');
  assert.equal(p.document.pointerLockElement, null, 'it frees the mouse for it');
  assert.equal(r.wantLock, false);
  toggleLookPanel(r, options);
  assert.equal(panel.open, false, 'F8 with the mouse free closes it');
  const again = toggleLookPanel(r, options);
  assert.equal(again.open, true);
  assert.equal(again.state, panel.state, 'with the settings it had');
  again.close();
});

test('a slider moved with the arrow keys keeps the keyboard; one let go by the mouse hands the keys back to the game', () => {
  const p = page(), { r } = gameFor('webgpu');
  const panel = openLookPanel(r, { document: p.document, clock: p.clock });
  const bloom = p.body.find(n => n.type === 'range' && n.attributes['data-key'] === 'bloom')[0];
  let blurred = 0;
  bloom.blur = () => { blurred++; };
  bloom.value = '1.05'; bloom.fire('input', { type: 'input' }); bloom.fire('change', { type: 'change' });
  assert.equal(blurred, 0, 'the next arrow key still reaches the slider');
  bloom.fire('pointerup', { type: 'pointerup' });
  assert.equal(blurred, 1);
  const box = p.body.find(n => n.type === 'checkbox' && n.attributes['data-key'] === 'bloom')[0];
  box.blur = () => { blurred++; };
  box.fire('pointerup', { type: 'pointerup' });
  assert.equal(blurred, 2);
  panel.close();
});

test('the sky list is the game\'s own setting', () => {
  const p = page(), { r, sky } = gameFor('webgpu');
  const panel = openLookPanel(r, { document: p.document, clock: p.clock });
  const select = p.body.find(n => n.tag === 'select')[0];
  const options = select.children.map(o => o.value);
  assert.ok(options.includes('auto') && options.includes('dusk') && options.includes('night'));
  select.value = 'dusk'; select.fire('change');
  assert.deepEqual(sky, ['dusk']);
  panel.close();
});

test('settings outlive the panel being closed, and opening it again shows them', () => {
  const p = page(), { r } = gameFor('webgpu');
  const first = openLookPanel(r, { document: p.document, clock: p.clock });
  const grain = p.body.find(n => n.type === 'range' && n.attributes['data-key'] === 'grain')[0];
  grain.value = '3'; grain.fire('input');
  first.close();
  assert.deepEqual(r.feel.look, { grain: 3 }, 'closing the panel does not undo what was set');
  const again = openLookPanel(r, { document: p.document, clock: p.clock, state: first.state });
  assert.equal(p.body.find(n => n.type === 'range' && n.attributes['data-key'] === 'grain')[0].value, '3');
  again.close();
});

/** As much of roam.js as camera-feel.js reads. */
function roam(over = {}) {
  return {
    comfort: {}, reducedMotion: { matches: false }, aiming: false, search: '',
    player: { mode: 'foot', x: 0, z: 0 }, cam: { dist: 1.8 },
    camera: { position: { x: 0, y: 1.6, z: 0 }, rotateX() {}, rotateY() {}, rotateZ() {} },
    visibleWeather: {}, lighting: { setFocus() {} }, phone: { cameraMode: null }, arms: { scoped: () => 0 }, trains: { cab: null, list: [] },
    ...over,
  };
}

test('the game hands the panel\'s look to the pipelines with the weather, and nothing when there is none', () => {
  const r = roam(), feel = new CameraFeel(r);
  feel.frame(1 / 60);
  assert.equal(r.visibleWeather.look, null);
  feel.look = { bloom: 0 };
  feel.frame(1 / 60);
  assert.equal(r.visibleWeather.look, feel.look);
  feel.look = null;
  feel.frame(1 / 60);
  assert.equal(r.visibleWeather.look, null);
});

test('the panel\'s module is loaded only when F8 or the address asks for it', async () => {
  const keys = {}, loads = [], toggles = [];
  const r = roam({ keyTarget: { addEventListener(name, fn) { keys[name] = fn; } } });
  const feel = new CameraFeel(r);
  feel.loadPanel = async () => { loads.push(1); return { toggleLookPanel(game) { toggles.push(game); } }; };
  for (let i = 0; i < 5; i++) feel.frame(1 / 60);
  assert.equal(loads.length, 0, 'playing loads nothing');
  keys.keydown({ code: 'KeyW' });
  keys.keydown({ code: 'F8', repeat: true });
  assert.equal(loads.length, 0);
  let prevented = 0;
  keys.keydown({ code: 'F8', preventDefault() { prevented++; } });
  await feel.panelReady;
  assert.equal(loads.length, 1);
  assert.equal(prevented, 1);
  assert.deepEqual(toggles, [r]);
  keys.keydown({ code: 'F8', preventDefault() {} });
  await feel.panelReady;
  assert.equal(loads.length, 1, 'the module is fetched once');
  assert.equal(toggles.length, 2, 'F8 again closes it');

  const asked = roam({ search: '?q=high&look=1', keyTarget: { addEventListener() {} } });
  const second = new CameraFeel(asked);
  let opened = 0;
  second.loadPanel = async () => ({ toggleLookPanel() { opened++; } });
  second.frame(1 / 60); second.frame(1 / 60);
  await second.panelReady;
  assert.equal(opened, 1, '?look=1 opens it once the game draws');
});

test('the panel adds one line to the game\'s source: nothing new in roam.js, one import() in camera-feel.js', () => {
  assert.equal(source('roam.js').includes('look-panel'), false);
  assert.equal(source('camera-feel.js').match(/import\('\.\/look-panel\.js'\)/g)?.length, 1);
  assert.equal(/^import .*look-panel/m.test(source('camera-feel.js')), false, 'never at start-up');
  assert.equal(source('module-graph.js').includes('look-panel'), false, 'so it is not preloaded either');
});
