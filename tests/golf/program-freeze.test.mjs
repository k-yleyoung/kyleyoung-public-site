// No visible frame makes or waits for a shader program it was not prepared with: stepping the display rungs
// (linear-frame.js), the driver's-eye view, and anything first drawn after the loading screen (program-guard.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { drawFrame, drawOwn, linearFrameReady } from '../../public/golf/js/linear-frame.js';
import { guardPrograms, programsSettled } from '../../public/golf/js/program-guard.js';

const JS = new URL('../../public/golf/js/', import.meta.url);

/**
 * A renderer with three's program rules that matter here: a program per material and output (the canvas is sRGB,
 * every render target linear), made on compile or on the first draw that needs it, linked later by the driver,
 * and waited for in getUniforms when a draw uses it before that (the freeze).
 */
function fakeRenderer() {
  const props = new WeakMap(), keyed = new Map();
  let target = null;
  const r = {
    made: [], waits: 0, drawn: [], revealed: false,
    info: { programs: [] },
    extensions: { has: () => true },
    properties: { get(m) { if (!props.has(m)) props.set(m, {}); return props.get(m); } },
    getRenderTarget: () => target,
    setRenderTarget(t) { target = t; },
    getDrawingBufferSize: (v) => v.set(640, 360),
    programFor(material) {
      const key = `${material.uuid} ${target === null ? 'srgb' : 'linear'} ${material.version}`;
      let program = keyed.get(key);
      if (!program) {
        program = { key, linked: false, isReady() { return this.linked; } };
        program.getUniforms = function () { if (!this.linked) { r.waits++; this.linked = true; } return {}; };
        keyed.set(key, program);
        r.info.programs.push(program);
        if (r.revealed) r.made.push(material.name || material.type);
      }
      r.properties.get(material).currentProgram = program;
      return program;
    },
    renderBufferDirect(camera, scene, geometry, material, object) {
      r.programFor(material).getUniforms();
      r.drawn.push(object.name);
    },
    meshes(scene, visit) { scene.traverse((o) => { if (o.isMesh) visit(o); }); },
    compile(scene) { r.meshes(scene, (o) => r.programFor(o.material)); },
    render(scene, camera) { r.meshes(scene, (o) => r.renderBufferDirect(camera, scene, o.geometry, o.material, o)); },
    /** The driver finishes linking everything handed to it so far. */
    link() { for (const p of r.info.programs) p.linked = true; },
  };
  return r;
}

function city() {
  const scene = new THREE.Scene();
  for (const [name, color] of [['road', 0x808080], ['lawn', 0x335533], ['brick', 0xaa3322]]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial({ color, name }));
    mesh.name = name;
    scene.add(mesh);
  }
  return scene;
}

/** The pipelines (city-lighting.js; the WebGPU one draws the city with the WebGL renderer too) draw into a target. */
function pipeline(r) {
  const target = new THREE.WebGLRenderTarget(1, 1);
  return {
    target, hidden: 0, frames: 0,
    render(scene, camera) { const t = r.getRenderTarget(); r.setRenderTarget(target); r.render(scene, camera); r.setRenderTarget(t); this.frames++; },
    hide() { this.hidden++; },
  };
}

/** The loading screen as city.js has it: the programs for the way the city is drawn, linked, then the guard. */
function reveal(r, scene, lighting) {
  r.setRenderTarget(lighting ? lighting.target : null);
  r.compile(scene);
  r.setRenderTarget(null);
  if (lighting) linearFrameReady(r, lighting);
  r.link();
  const guard = guardPrograms(r);
  r.revealed = true;
  return guard;
}

for (const path of ['webgl', 'webgpu', 'low']) {
  test(`${path}: display rungs 0-1-2-3-2-1-0 make no program and wait for none after the reveal`, () => {
    const r = fakeRenderer(), scene = city(), camera = new THREE.PerspectiveCamera();
    const lighting = path === 'low' ? null : pipeline(r);
    if (lighting && path === 'webgpu') lighting.device = {};
    const guard = reveal(r, scene, lighting);
    for (const rung of [0, 1, 2, 3, 2, 1, 0]) {
      r.drawn.length = 0;
      drawFrame(r, lighting, scene, camera, {}, rung);
      assert.equal(guard.endFrame(), 0, `rung ${rung}: nothing left out`);
      assert.deepEqual(r.drawn.filter((n) => n !== ''), ['road', 'lawn', 'brick'], `rung ${rung}: the whole city is drawn`);
    }
    assert.deepEqual(r.made, []);
    assert.equal(r.waits, 0);
    if (lighting) assert.equal(lighting.frames, 4, 'the pipeline draws rungs 0 and 1');
  });
}

test('rung 2 keeps the pipeline until the copy pass to the canvas has linked', () => {
  const r = fakeRenderer(), scene = city(), camera = new THREE.PerspectiveCamera(), lighting = pipeline(r);
  r.compile(scene);
  r.setRenderTarget(lighting.target);
  r.compile(scene);
  r.setRenderTarget(null);
  r.link();
  guardPrograms(r);
  r.revealed = true;
  drawFrame(r, lighting, scene, camera, {}, 2);
  drawFrame(r, lighting, scene, camera, {}, 2);
  assert.equal(lighting.frames, 2);
  assert.equal(lighting.hidden, 0);
  r.link();
  drawFrame(r, lighting, scene, camera, {}, 2);
  assert.equal(lighting.frames, 2);
  assert.equal(lighting.hidden, 1);
  assert.equal(r.made.length, 1, 'only the copy pass');
  assert.equal(r.waits, 0);
});

test('the driver\'s-eye view draws the city with the programs it was prepared with', () => {
  for (const withPipeline of [true, false]) {
    const r = fakeRenderer(), scene = city(), camera = new THREE.PerspectiveCamera();
    const lighting = withPipeline ? pipeline(r) : null;
    const guard = reveal(r, scene, lighting);
    // cockpit-view.js render: the city, then the cabin over it, into whatever target is current
    const cabin = new THREE.Scene();
    const dash = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ name: 'dash' }));
    dash.name = 'dash';
    cabin.add(dash);
    const cockpit = () => { r.render(scene, camera); r.render(cabin, camera); };
    drawOwn(r, lighting, cockpit);
    assert.deepEqual(r.made, ['dash'], `${withPipeline ? 'pipeline' : 'low'}: only the cabin is new`);
    assert.equal(guard.endFrame(), 1, 'the cabin waits for its link outside the frame');
    assert.equal(r.waits, 0);
    r.link();
    r.drawn.length = 0;
    drawOwn(r, lighting, cockpit);
    assert.ok(r.drawn.includes('dash'));
  }
});

test('the linear target has the pipeline\'s own format, so the driver has nothing new to prepare for it either', () => {
  // A half-float target cost an 8.8 s frame at rung 2 and a 3.9 s gap leaving the driver's-eye view (WebGL post).
  for (const [settings, device, samples] of [[{ samples: 4 }, undefined, 4], [{ samples: 0 }, undefined, 0], [{ taa: true }, {}, 0], [{}, {}, 4]]) {
    const r = fakeRenderer(), lighting = Object.assign(pipeline(r), { settings, device });
    reveal(r, city(), lighting);
    let target = null;
    drawOwn(r, lighting, () => { target = r.getRenderTarget(); });
    assert.equal(target.samples, samples);
    assert.equal(target.texture.colorSpace, THREE.SRGBColorSpace);
    assert.equal(target.texture.type, THREE.UnsignedByteType);
    assert.ok(target.depthTexture?.isDepthTexture);
  }
});

test('a draw whose program is still linking is left out of the frame, then drawn once it has linked', () => {
  const r = fakeRenderer(), scene = city(), camera = new THREE.PerspectiveCamera();
  const guard = reveal(r, scene, null);
  const car = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial({ name: 'car' }));
  car.name = 'car';
  scene.add(car);
  r.render(scene, camera);
  assert.deepEqual(r.drawn, ['road', 'lawn', 'brick']);
  assert.equal(guard.endFrame(), 1);
  // a new state of a program the city had (three: another define, light count or target) is left out the same way
  scene.children[0].material.version++;
  r.drawn.length = 0;
  r.render(scene, camera);
  assert.deepEqual(r.drawn, ['lawn', 'brick']);
  assert.equal(guard.endFrame(), 2);
  r.link();
  r.drawn.length = 0;
  r.render(scene, camera);
  assert.deepEqual(r.drawn, ['road', 'lawn', 'brick', 'car']);
  assert.equal(guard.endFrame(), 0);
  assert.equal(r.waits, 0, 'no frame waited for a link');
  assert.equal(r.made.length, 2);
});

test('programs made before the guard are watched too, and the guard costs nothing once a program has linked', () => {
  const r = fakeRenderer(), scene = city(), camera = new THREE.PerspectiveCamera();
  r.compile(scene); // handed to the driver, not linked yet
  const guard = guardPrograms(r);
  r.render(scene, camera);
  assert.deepEqual(r.drawn, []);
  assert.equal(guard.endFrame(), 3);
  r.link();
  r.render(scene, camera);
  const own = r.info.programs[0].getUniforms;
  assert.equal(own.guarded, undefined, 'three\'s own getUniforms is back');
  guard.dispose();
  assert.equal(Object.hasOwn(r.info.programs, 'push'), false);
});

test('other errors in a draw still surface, and getUniforms outside a draw behaves as three\'s', () => {
  const r = fakeRenderer();
  guardPrograms(r);
  const material = new THREE.MeshBasicMaterial();
  const program = r.programFor(material);
  program.getUniforms();
  assert.equal(r.waits, 1, 'outside a draw it waits, as before');
  const broken = new Error('broken');
  const inner = r.programFor;
  r.programFor = () => { throw broken; };
  assert.throws(() => r.renderBufferDirect({}, {}, {}, material, { name: 'x' }), broken);
  r.programFor = inner;
});

test('firstUse() uses the linked programs no frame has drawn with, behind the loading screen', () => {
  const r = fakeRenderer(), scene = city(), camera = new THREE.PerspectiveCamera();
  const lighting = pipeline(r);
  const guard = reveal(r, scene, lighting); // the canvas copy pass and the city for the pipeline, linked
  lighting.render(scene, camera); // the first frame uses the city's programs
  const late = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial({ name: 'late' }));
  r.programFor(late.material); // handed to the driver, still linking
  const used = [];
  for (const p of r.info.programs) { const own = p.getUniforms; p.getUniforms = function () { used.push(this.key); return own.call(this); }; p.getUniforms.guarded = own.guarded; }
  assert.equal(guard.firstUse(), 1, 'the copy pass only: the city was used by the frame, the late one is not linked');
  assert.equal(used.length, 1);
  assert.match(used[0], / srgb /);
  assert.equal(r.waits, 0);
});

test('programs made during play (the shop rooms) get their first use in slices between frames', async () => {
  const r = fakeRenderer(), guard = guardPrograms(r);
  const rooms = Array.from({ length: 12 }, (_, i) => new THREE.MeshLambertMaterial({ name: `room${i}` }));
  for (const m of rooms) r.programFor(m);
  r.link();
  const used = new Set();
  for (const p of r.info.programs) { const own = p.getUniforms; p.getUniforms = function () { used.add(this.key); return own.call(this); }; p.getUniforms.guarded = own.guarded; }
  await guard.useInSlices(0); // one program per task
  assert.equal(used.size, 12);
  assert.equal(r.waits, 0);
});

test('a door can wait for the frame that draws the whole room (programsSettled)', async () => {
  await programsSettled(fakeRenderer()); // no guard: at once
  const r = fakeRenderer(), scene = city(), camera = new THREE.PerspectiveCamera();
  r.compile(scene);
  const guard = guardPrograms(r);
  let open = false;
  programsSettled(r).then(() => { open = true; });
  r.render(scene, camera);
  guard.endFrame();
  await null;
  assert.equal(open, false);
  r.link();
  r.render(scene, camera);
  guard.endFrame();
  await null;
  assert.equal(open, true);
});

test('settled() waits for a frame that drew everything', async () => {
  const r = fakeRenderer(), scene = city(), camera = new THREE.PerspectiveCamera();
  r.compile(scene);
  const guard = guardPrograms(r);
  let settled = false;
  guard.settled().then(() => { settled = true; });
  r.render(scene, camera);
  guard.endFrame();
  await null;
  assert.equal(settled, false);
  r.link();
  r.render(scene, camera);
  guard.endFrame();
  await null;
  assert.equal(settled, true);
});

test('no frame switches to the canvas by itself when the display rung changes', () => {
  for (const file of readdirSync(JS).filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(new URL(file, JS), 'utf8');
    assert.doesNotMatch(src, /graphicsRung\s*\?\?\s*0\)\s*<\s*2\)/, `${file} drops the pipeline at rung 2 by itself`);
  }
  for (const file of ['roam.js', 'river-air.js', 'lake-trip.js']) {
    assert.match(readFileSync(new URL(file, JS), 'utf8'), /drawFrame\(/, `${file} draws its frame with drawFrame`);
  }
  assert.match(readFileSync(new URL('roam.js', JS), 'utf8'), /drawOwn\(r, this\.lighting, \(\) => this\.cockpit\.render\(/);
  assert.match(readFileSync(new URL('city.js', JS), 'utf8'), /guardPrograms\(renderer\)/);
});

/** fakeRenderer with a driver that is done with a share only when `answer()` is called, as a fence tells. */
function slowDriver() {
  const r = fakeRenderer();
  let open = [];
  r.getContext = () => ({
    SYNC_GPU_COMMANDS_COMPLETE: 1, SYNC_STATUS: 2, SIGNALED: 3, UNSIGNALED: 4, flush() {}, deleteSync() {},
    fenceSync() { const f = { done: false }; open.push(f); return f; },
    getSyncParameter: (f) => f.done ? 3 : 4,
  });
  r.answer = () => { for (const f of open) f.done = true; open = []; };
  return r;
}
const things = (scene, n, name) => { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial()); m.name = `${name}${i}`; scene.add(m); } };

test('behind the loading screen each frame draws a share of what is new, never while the driver is at the last one, then one whole frame', async () => {
  const r = slowDriver(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), map = new THREE.OrthographicCamera();
  things(scene, 40, 'house');
  r.compile(scene); r.link();
  const guard = guardPrograms(r), sets = [];
  guard.load(camera);
  let whole = false, frames = 0;
  guard.settled().then(() => { whole = true; });
  while (!whole && frames++ < 40) {
    assert.ok(guard.turn());
    r.drawn.length = 0;
    r.render(scene, camera);
    sets.push([...r.drawn]);
    r.drawn.length = 0;
    r.render(scene, map);
    assert.equal(r.drawn.length, 40, 'a picture made once by another camera is always whole');
    guard.endFrame();
    await null; await null;
    if (whole) break;
    if (guard.progress < 1 && sets.at(-1).length) assert.equal(guard.turn(), false, 'the driver is still at it');
    r.answer();
  }
  assert.ok(sets.length > 3, `${sets.length} frames`);
  assert.equal(sets[0].length, 2);
  assert.equal(sets.at(-1).length, 40, 'the last frame is whole');
  assert.equal(new Set(sets.slice(0, -1).flat()).size, 40);
  assert.equal(sets.slice(0, -1).flat().length, 40, 'nothing is drawn twice before that');
  assert.equal(guard.made, 40);
});

test('in play everything known is drawn in every frame, and what is new joins a share at a time', () => {
  const r = slowDriver(), scene = city(), camera = new THREE.PerspectiveCamera();
  r.compile(scene); r.link();
  const guard = guardPrograms(r);
  guard.play(camera);
  for (let i = 0; i < 4; i++) { guard.turn(); r.render(scene, camera); guard.endFrame(); r.answer(); }
  things(scene, 30, 'car');
  r.compile(scene); r.link();
  let seen = 3;
  for (let i = 0; i < 12 && seen < 33; i++) {
    r.drawn.length = 0;
    assert.ok(guard.turn(), 'play never waits');
    r.render(scene, camera); guard.endFrame();
    assert.deepEqual(r.drawn.slice(0, 3), ['road', 'lawn', 'brick']);
    assert.ok(r.drawn.length >= seen);
    seen = r.drawn.length;
    r.answer();
  }
  assert.equal(seen, 33);
  // another car like one that was drawn needs no pipeline, so it doesn't wait even while the driver is busy
  things(scene, 1, 'truck'); r.compile(scene); r.link();
  const twin = scene.children[3].clone(); twin.name = 'twin'; scene.add(twin);
  for (let i = 0; i < 2; i++) { guard.turn(); r.render(scene, camera); guard.endFrame(); } // its first use, then the truck: the driver is busy now
  const twin2 = scene.children[3].clone(); twin2.name = 'twin2'; scene.add(twin2);
  things(scene, 1, 'bus'); r.compile(scene); r.link();
  r.drawn.length = 0; guard.turn(); r.render(scene, camera);
  assert.ok(r.drawn.includes('twin2') && !r.drawn.includes('bus'));
  assert.equal(guard.endFrame(), 1);
});

test('a draw of nothing (stream-work.js) goes through and does not count as drawn', () => {
  const r = slowDriver(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  things(scene, 1, 'block'); r.compile(scene); r.link();
  const guard = guardPrograms(r);
  guard.load(camera);
  scene.children[0].geometry.setDrawRange(0, 0);
  for (let i = 0; i < 2; i++) { guard.turn(); r.render(scene, camera); assert.equal(guard.endFrame(), 0); }
  assert.equal(r.drawn.length, 2);
  assert.equal(guard.made, 0);
  scene.children[0].geometry.setDrawRange(0, Infinity);
  guard.turn(); r.render(scene, camera); guard.endFrame();
  assert.equal(guard.made, 1);
});

test('effects with nothing to draw are waited for by nobody', () => {
  const r = slowDriver(), scene = city(), camera = new THREE.PerspectiveCamera();
  r.compile(scene); r.link();
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), 8);
  sparks.name = 'sparks'; sparks.count = 0;
  scene.add(sparks);
  const guard = guardPrograms(r);
  for (let i = 0; i < 2; i++) { r.render(scene, camera); assert.equal(guard.endFrame(), 0); }
  sparks.count = 3; // now there is something, and its program is made and left out until it has linked
  r.render(scene, camera);
  assert.equal(guard.endFrame(), 1);
});

test('the first pipelines are made while the page still builds the game, in the frames\' format, and not again', async () => {
  const r = slowDriver(), scene = city(), camera = new THREE.PerspectiveCamera(), pixel = new THREE.WebGLRenderTarget(1, 1), targets = [];
  const lamp = new THREE.PointLight(); scene.add(lamp);
  r.setRenderTarget(pixel); r.compile(scene); r.setRenderTarget(null); r.link();
  const draw = r.renderBufferDirect;
  r.renderBufferDirect = function (...args) { targets.push(r.getRenderTarget()); return draw.apply(this, args); };
  r.meshes = (s, visit) => s.traverse((o) => { if (o.isMesh && (r.lens ? o.layers.test(r.lens.layers) : true)) visit(o); });
  const render = r.render;
  r.render = (s, c) => { r.lens = c === camera ? null : c; if (r.lens) assert.ok(lamp.layers.test(c.layers), 'under the scene\'s lights'); render(s, c); r.lens = null; };
  const guard = guardPrograms(r);
  let known; // the pipeline is still starting: nothing is drawn into a format that may be the wrong one
  guard.start(scene, scene.children.filter((o) => o.isMesh), () => known);
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  await wait(20); r.answer(); await wait(20);
  assert.equal(guard.early, 0);
  known = pixel;
  for (let i = 0; i < 10 && guard.early < 3; i++) { await wait(10); r.answer(); }
  assert.equal(guard.early, 3);
  assert.ok(targets.every((t) => t === pixel));
  assert.ok(scene.children.every((o) => o.isLight || (o.frustumCulled && o.layers.mask === 1)), 'the objects are as they were');
  guard.load(camera);
  r.setRenderTarget(pixel);
  assert.equal(guard.turn(), true);
  r.render(scene, camera); guard.endFrame();
  assert.equal(guard.made, 0, 'no new pipeline is left for the frames');
});
