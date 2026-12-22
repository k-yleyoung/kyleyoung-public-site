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

const LINKING = Object.freeze({ linking: true }); // thrown from getUniforms, caught in renderBufferDirect
const guards = new WeakMap();

/** Resolves after the next frame that drew everything (a door can hold its fade until then); at once without a guard. */
export function programsSettled(renderer) {
  return guards.get(renderer)?.settled() ?? Promise.resolve();
}

/** @returns {{ endFrame(): number, settled(): Promise<void>, firstUse(): number, useInSlices(sliceMs?: number): Promise<void>, skipped: number, dispose(): void }} */
export function guardPrograms(renderer) {
  const draw = renderer.renderBufferDirect;
  const programs = renderer.info.programs; // three's own list: every program it makes is pushed here
  const push = programs.push;
  const waiting = [];
  let drawing = false;
  const guard = { skipped: 0 };

  const watch = (program) => {
    const getUniforms = program.getUniforms;
    if (getUniforms.guarded) return;
    const guarded = function () {
      if (drawing && !this.isReady()) throw LINKING;
      this.getUniforms = getUniforms; // linked: three's own call from now on
      return getUniforms.call(this);
    };
    guarded.guarded = true;
    program.getUniforms = guarded;
  };
  for (const program of programs) watch(program);
  programs.push = function (...added) {
    for (const program of added) watch(program);
    return push.apply(this, added);
  };

  renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    if (drawing) return draw.call(this, camera, scene, geometry, material, object, group);
    drawing = true;
    try {
      return draw.call(this, camera, scene, geometry, material, object, group);
    } catch (error) {
      if (error !== LINKING) throw error;
      guard.skipped++;
    } finally {
      drawing = false;
    }
  };

  /** Call after each frame: returns how many draws it left out; settled() resolves after a frame that left none. */
  guard.endFrame = () => {
    const skipped = guard.skipped;
    guard.skipped = 0;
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
  /** firstUse in tasks of at most `sliceMs` between frames, for programs made during play; resolves when done. */
  guard.useInSlices = (sliceMs = 4) => new Promise((done) => {
    const step = () => {
      const t0 = performance.now();
      for (const program of programs) {
        if (!program.getUniforms.guarded || !program.isReady()) continue;
        program.getUniforms();
        if (performance.now() - t0 > sliceMs) return void setTimeout(step, 0);
      }
      done();
    };
    setTimeout(step, 0);
  });
  guard.dispose = () => {
    renderer.renderBufferDirect = draw;
    delete programs.push;
    guards.delete(renderer);
  };
  guards.set(renderer, guard);
  return guard;
}
