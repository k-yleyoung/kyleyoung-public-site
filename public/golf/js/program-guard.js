// No frame waits for the graphics driver to link a shader program.
//
// Three.js makes a program the first time a material is drawn in a new state (another render target, a different
// number of lights, new defines) and then waits in that same frame until the driver has linked it
// (WebGLProgram.getUniforms): seconds on a slow or busy computer, while the page answers nothing. With the guard on
// the renderer, a draw whose program is still linking is left out of the frame instead; the driver links it on its
// own threads (KHR_parallel_shader_compile) and the object is drawn from the first frame after that. Without that
// extension every program is ready at once and nothing changes.
//
// Three picks and checks the program before it touches any drawing state for the object (setProgram, at the start
// of renderBufferDirect), so a draw left out there leaves the renderer as if the object had been culled.

// Linked is not ready to draw. The driver builds the pipeline itself (the machine code for one program, vertex layout,
// blending and target format) only at the first draw with it, one after another on the thread every WebGL call goes
// through: 5 to 400 ms each for shaders this computer has never seen, 8 s for a first visit's. A frame with all of them
// stands still at its next question to the driver. So first draws are rationed: a share per frame, then a fence, and
// no more of them until the driver has reached it. Behind the loading screen (load()) a frame draws nothing but its
// share; in play everything drawn before is drawn as always and only what is new waits its turn.

import * as THREE from 'three';
import { withoutLogs } from './program-warmup.js';

const LINKING = Object.freeze({ linking: true }); // thrown from getUniforms, caught in renderBufferDirect
const guards = new WeakMap();

/** Resolves after the next frame that drew everything (a door can hold its fade until then); at once without a guard. */
export function programsSettled(renderer) {
  return guards.get(renderer)?.settled() ?? Promise.resolve();
}

const SHARE_MS = 100;    // about how long the driver may be busy with one frame's share
const PAGE_MS = 50;      // the page's time for a share behind the loading screen (buffers and pictures go up in it), or as
                         // long as the rest of the frame took: a slow phone needs fewer frames that way
const MOST = 64;
const EARLY = 29;       // the camera layer of the draws before the first frame

/** Has this draw nothing to put on the screen? Then no program is worth waiting for. */
const empty = (object, geometry) => (object.isInstancedMesh && object.count === 0) || (geometry.isInstancedBufferGeometry && geometry.instanceCount === 0);

/** The vertex layout as far as a pipeline depends on it, as a short text; `ids` keeps the text per geometry. */
function layoutOf(geometry, object, ids) {
  let id = ids.get(geometry);
  if (id === undefined) {
    id = '';
    for (const name of Object.keys(geometry.attributes).sort()) {
      const a = geometry.attributes[name];
      id += `${name}${a.itemSize}${a.array?.constructor.name[0] ?? ''}${a.array?.BYTES_PER_ELEMENT ?? ''}${a.normalized ? 'n' : ''}${a.isInstancedBufferAttribute ? 'i' : ''},`;
    }
    ids.set(geometry, id);
  }
  return id + (object.isInstancedMesh ? (object.instanceColor ? 'IC' : 'I') : '') + (object.isLine ? 'L' : object.isPoints ? 'P' : '');
}

/**
 * @returns {{ endFrame(): number, settled(): Promise<void>, firstUse(): number, useInSlices(sliceMs?: number): Promise<void>,
 *   start(scene: object, objects: object[], target: () => object): void, load(camera: object): void, play(camera?: object): void, turn(): boolean, progress: number, skipped: number, dispose(): void }}
 */
export function guardPrograms(renderer) {
  const draw = renderer.renderBufferDirect;
  const programs = renderer.info.programs; // three's own list: every program it makes is pushed here
  const push = programs.push;
  const waiting = [];
  const linking = new Set(); // found still linking in this frame
  const wanted = new Set();  // left out of a frame before their first use
  let drawing = false, rationed = false; // in a draw; in one that the ration is for
  const guard = { skipped: 0, progress: 0, early: 0, made: 0, frames: 0 };

  const watch = (program) => {
    const getUniforms = program.getUniforms;
    if (getUniforms.guarded) return;
    const guarded = function () {
      if (drawing) {
        // With a ration even a linked program's first use is a question the driver may answer late: turn() asks it.
        if (rationed) { wanted.add(this); throw LINKING; }
        if (!linking.has(this) && !this.isReady()) linking.add(this); // each asking is a trip to the driver: once a frame
        if (linking.has(this)) throw LINKING;
      }
      this.getUniforms = getUniforms; // linked: three's own call from now on
      return withoutLogs(renderer, this, () => getUniforms.call(this));
    };
    guarded.guarded = true;
    program.getUniforms = guarded;
  };
  for (const program of programs) watch(program);
  programs.push = function (...added) {
    for (const program of added) watch(program);
    return push.apply(this, added);
  };

  // The ration. `seen`: what has been drawn once, per object (a material, or a Set of materials with their targets).
  const gl = renderer.getContext?.();
  const seen = new WeakMap(), pipelines = guard.pipelines = new Set(), layouts = new WeakMap(), formats = new WeakMap();
  let mode = '', eye = null, share = 2, fresh = 0, drawnNow = 0, omitted = 0, fence = null, fenceAt = 0, askedAt = 0, weighed = false, frameAt = 0, frameMs = 0, drawMs = 0;

  const format = () => {
    const target = renderer.getRenderTarget();
    if (!target) return 'canvas';
    let id = formats.get(target);
    if (id === undefined) formats.set(target, id = `${target.texture?.type} ${target.texture?.format} ${target.texture?.colorSpace} ${target.samples} ${target.depthTexture ? 't' : target.depthBuffer}`);
    return id;
  };
  const keyOf = (geometry, material, object, program) =>
    `${program.id ?? program.key} ${format()} ${layoutOf(geometry, object, layouts)} ${material.blending}${material.transparent}${material.premultipliedAlpha}${material.colorWrite}${material.alphaToCoverage}`;
  const known = (object, material, group) => {
    const s = seen.get(object);
    return s !== undefined && (s === material || (s instanceof Set && s.has(group ? `${material.id} ${group.start}` : material.id)));
  };
  const note = (object, material, group) => {
    const s = seen.get(object);
    if (s === undefined && !group) return void seen.set(object, material);
    const set = s instanceof Set ? s : new Set(s ? [s.id] : []);
    set.add(group ? `${material.id} ${group.start}` : material.id);
    seen.set(object, set);
  };
  const spent = () => fence !== null || fresh >= share || (mode === 'load' && drawMs > Math.max(PAGE_MS, frameMs));
  /** May this first draw go ahead? In play also when it needs no new pipeline. */
  const allowed = (geometry, material, object) => {
    if (!spent()) return true;
    const program = mode === 'play' && renderer.properties.get(material).currentProgram;
    return !!program && pipelines.has(keyOf(geometry, material, object, program));
  };
  const drawn = (geometry, material, object, group) => {
    note(object, material, group);
    drawnNow++;
    const program = renderer.properties.get(material).currentProgram;
    if (!program) return;
    const key = keyOf(geometry, material, object, program);
    if (pipelines.has(key)) return;
    pipelines.add(key);
    fresh++;
    guard.made++;
  };

  renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    if (drawing) return draw.call(this, camera, scene, geometry, material, object, group);
    if (empty(object, geometry)) return;
    // Only what the game's own camera sees is rationed: a picture made once (the sky's table, a map, a mirror) must be
    // whole. stream-work.js's draw of nothing makes no pipeline, so it says nothing about the object.
    let first = false;
    if (mode && camera === eye && geometry.drawRange?.count !== 0) {
      first = !known(object, material, group);
      if (!first && mode === 'load') return void omitted++;
      if (first && mode !== 'whole' && !allowed(geometry, material, object)) return void guard.skipped++;
    }
    drawing = true;
    rationed = !!mode && camera === eye;
    const from = first ? performance.now() : 0;
    try {
      draw.call(this, camera, scene, geometry, material, object, group);
      if (first) drawn(geometry, material, object, group);
    } catch (error) {
      if (error !== LINKING) throw error;
      if (geometry.drawRange?.count !== 0) guard.skipped++;
    } finally {
      drawing = rationed = false;
      if (first) drawMs += performance.now() - from;
    }
  };

  /** Has the driver reached the last share's fence? Never waits for it. The next share follows from how long it took. */
  const reached = () => {
    if (!fence) return true;
    const now = performance.now();
    if (gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.UNSIGNALED) { askedAt = now; return false; }
    gl.deleteSync(fence);
    fence = null;
    if (!weighed) return true;
    // It took between these two: the page may have been busy itself since it last asked.
    const least = askedAt - fenceAt, most = now - fenceAt;
    share = most < SHARE_MS / 2 ? Math.min(MOST, share * 2) : least > SHARE_MS * 1.5 ? Math.max(1, share >> 1) : share;
    return true;
  };
  /** Behind the loading screen: each frame of `camera` draws only a share of what was never drawn, until all of it was. */
  guard.load = (camera) => { mode = 'load'; eye = camera; early.length = 0; };
  /** From now on frames are whole; only what `camera` sees for the first time waits its turn (without one, nothing does). */
  guard.play = (camera = null) => { mode = camera ? 'play' : ''; eye = camera; };
  // The driver has nothing to do while the page builds the game, so the first pipelines are made then: objects of the
  // first view are drawn into a target of one pixel in the frames' own format, a share at a time between the page's tasks.
  const early = [];
  let lens = null, timer = 0;
  const earlyShare = (scene, target) => {
    if (!reached()) return;
    const previous = renderer.getRenderTarget(), batch = [];
    linking.clear();
    renderer.setRenderTarget(target);
    try {
      for (let i = 0; i < early.length && batch.length < share; i++) {
        const object = early[i], { geometry, material } = object, program = renderer.properties.get(material).currentProgram;
        const key = program && keyOf(geometry, material, object, program);
        if (key && !pipelines.has(key)) {
          if (!linking.has(program) && !program.isReady()) linking.add(program);
          if (linking.has(program)) continue;
          pipelines.add(key);
          guard.early++;
          batch.push([object, object.frustumCulled, object.layers.mask]);
        }
        early.splice(i--, 1);
      }
      if (!batch.length) return;
      for (const [object] of batch) { object.frustumCulled = false; object.layers.enable(EARLY); }
      renderer.render(scene, lens);
      mark();
    } finally {
      for (const [object, culled, mask] of batch) { object.frustumCulled = culled; object.layers.mask = mask; }
      renderer.setRenderTarget(previous);
    }
  };
  /** Start on the pipelines of `objects` (compiled, in `scene`) until load(). `target()`: where frames draw, or undefined while that is not known. */
  guard.start = (scene, objects, target) => {
    if (!lens) { lens = new THREE.OrthographicCamera(); lens.layers.set(EARLY); }
    scene.traverse((o) => { if (o.isLight) o.layers.enable(EARLY); }); // the lights are part of every program's key
    for (const o of objects) if (!Array.isArray(o.material) && !empty(o, o.geometry) && o.onBeforeRender === THREE.Object3D.prototype.onBeforeRender) early.push(o);
    if (!fence) mark(false); // what was handed over just now comes first: a question before that would wait for all of it
    const step = () => {
      timer = 0;
      const to = target();
      if (!mode && to !== undefined) {
        try { earlyShare(scene, to); } catch (error) { console.warn('Early pipelines skipped.', error); early.length = 0; }
      }
      if (!mode && early.length) timer = setTimeout(step, 4);
    };
    timer ||= setTimeout(step, 0);
  };
  /** A fence behind everything the driver has been given so far. */
  const mark = (share = true) => {
    if (!gl?.fenceSync) return;
    fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    fenceAt = askedAt = performance.now();
    weighed = share;
    gl.flush();
  };
  /**
   * Before each frame: may one be drawn? Behind the loading screen not while the driver is at the last share. When it is
   * idle, the programs the last frame lacked take their first use now if they have linked, for a few ms.
   */
  guard.turn = () => {
    const free = reached();
    if (mode === 'load' && !free) return false;
    if (free && mode) {
      const end = performance.now() + (mode === 'load' ? 12 : 3);
      const list = mode === 'load' ? new Set([...wanted, ...programs]) : wanted; // all that was handed over will be needed
      for (const program of list) {
        if (program.getUniforms.guarded) {
          if (!program.isReady()) continue;
          program.getUniforms();
        }
        wanted.delete(program);
        if (performance.now() > end) break;
      }
    }
    frameAt = performance.now();
    guard.frames++;
    fresh = drawnNow = omitted = drawMs = 0;
    linking.clear();
    return true;
  };

  /**
   * Call after each frame: returns how many draws it left out; settled() resolves after a frame that left none.
   * `more`: something for the first view is still on its way, so the loading frames go on.
   */
  guard.endFrame = (more = false) => {
    const skipped = guard.skipped;
    guard.skipped = 0;
    frameMs = performance.now() - frameAt - drawMs;
    linking.clear();
    if (mode && (fresh || (mode === 'load' && drawnNow)) && !fence) mark();
    if (mode === 'load') {
      guard.progress = Math.max(guard.progress, (omitted + drawnNow) / Math.max(1, omitted + drawnNow + skipped));
      if (skipped || more || !(omitted + drawnNow)) return skipped;
      mode = 'whole';
      if (omitted) return 0; // everything has been drawn once: the next frame is a whole one
    }
    if (!skipped) while (waiting.length) waiting.shift()();
    return skipped;
  };
  /** Resolves after the next frame that drew everything it was asked to. */
  guard.settled = () => new Promise((resolve) => waiting.push(resolve));
  /**
   * The first use, outside any frame, of every linked program no frame has drawn with yet. Three reads a program's
   * uniforms back from the driver then, and that can still wait for the driver after the link is reported done
   * (seconds on a busy computer). Returns how many programs it used.
   */
  guard.firstUse = () => {
    let used = 0;
    for (const program of programs) if (program.getUniforms.guarded && program.isReady()) { program.getUniforms(); used++; }
    return used;
  };
  /** firstUse in tasks of at most `sliceMs` between frames; resolves when done. Waits up to a minute for links. */
  guard.useInSlices = (sliceMs = 4) => new Promise((done) => {
    const until = performance.now() + 60000;
    const step = () => {
      const t0 = performance.now();
      let left = false;
      for (const program of programs) {
        if (!program.getUniforms.guarded) continue;
        if (program.isReady()) program.getUniforms();
        else left = true;
        if (performance.now() - t0 > sliceMs) return void setTimeout(step, 0);
      }
      if (left && t0 < until) setTimeout(step, 100);
      else done();
    };
    setTimeout(step, 0);
  });
  guard.dispose = () => {
    renderer.renderBufferDirect = draw;
    clearTimeout(timer);
    early.length = 0;
    delete programs.push;
    wanted.clear();
    guards.delete(renderer);
  };
  guards.set(renderer, guard);
  return guard;
}
