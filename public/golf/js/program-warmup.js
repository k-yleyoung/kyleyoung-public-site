// Compile the city's shader programs while the loading screen is still up.
//
// Three.js compiles a program the first time a material is drawn and then waits for the driver to finish linking
// it. The first city frame used to compile ~200 programs that way, one after another, freezing the game for seconds
// right after the loading screen went away (2.5 s on an idle M3, 30 s on a busy one; much longer on phones).
// compileAsync hands every program to the driver at once (KHR_parallel_shader_compile links them on worker threads)
// and polls until they are ready, so the page stays responsive and the first frame only uploads buffers.
import * as THREE from 'three';

/**
 * Compile the programs `scene` needs in the state the frame pipeline draws it with. The post pipelines
 * (city-lighting.js, gfx-webgl-post.js) draw the scene into a render target: linear output, no tone
 * mapping. Those are part of the program key, so pass `offscreen` when such a pipeline is active.
 * `extra` objects are compiled with the scene's lights and fog. Resolves after every program has
 * linked, or after `timeoutMs`; either way the first frame then finds them in the program cache. Never rejects.
 *
 * Readiness is asked once per program, not once per material as compileAsync does: each ask is a round trip to the
 * GPU process, and compileAsync made about 9,000 of them while the city's 160 programs linked, 800 now. With
 * `useWhileWaiting`, programs that have linked while others still link are put to their first use (three.js reads
 * their uniforms and attributes then, work the first frame would do), only in time the page would spend waiting.
 * @returns {Promise<{ done: boolean, ms: number, programs: number, used: number }>}
 */
export async function warmPrograms(renderer, scene, camera, { offscreen = false, extra = [], timeoutMs = 20000, useWhileWaiting = false, sliceMs = 4 } = {}) {
  const t0 = performance.now();
  const previous = renderer.getRenderTarget();
  const target = offscreen ? new THREE.WebGLRenderTarget(1, 1) : null;
  const materials = new Set();
  let error = null;
  try {
    renderer.setRenderTarget(target);
    for (const material of renderer.compile(scene, camera)) materials.add(material);
    for (const object of extra) if (object) for (const material of renderer.compile(object, camera, scene)) materials.add(material);
  } catch (cause) {
    error = cause; // a warm-up problem must never stop the game: the first frame compiles what is left
  } finally {
    renderer.setRenderTarget(previous);
    target?.dispose();
  }
  if (error) console.warn('Shader warm-up skipped.', error);
  const programs = new Set();
  for (const material of materials) {
    const program = renderer.properties.get(material).currentProgram;
    if (program && !USED.has(program)) programs.add(program);
  }
  const result = error ? { done: false, used: 0 } : await settle(renderer, programs, timeoutMs, useWhileWaiting ? sliceMs : 0);
  return { ...result, ms: performance.now() - t0, programs: renderer.info.programs?.length ?? 0 };
}

// Programs already put to first use here (a later pass skips them).
const USED = new WeakSet();

/**
 * Wait for `programs` to link (the set is emptied as they do). With `sliceMs`, put linked ones to first use for up to
 * that long per poll while some still link; once all have linked the rest are left to the first frame.
 * Resolves with { done: every program linked within `timeoutMs`, used: how many were put to use }.
 */
function settle(renderer, programs, timeoutMs, sliceMs) {
  const gl = renderer.getContext();
  const parallel = !!renderer.extensions.get('KHR_parallel_shader_compile');
  const until = performance.now() + timeoutMs;
  const linked = [];
  let used = 0;
  return new Promise(resolve => {
    const step = () => {
      try {
        for (const program of programs) {
          if (USED.has(program)) { programs.delete(program); continue; } // put to use by another pass
          // Without the parallel extension isReady waits for the link: ask one program per poll.
          const ready = program.isReady();
          if (ready) { programs.delete(program); linked.push(program); }
          if (!parallel) break;
        }
        const end = performance.now() + sliceMs;
        while (programs.size && linked.length && performance.now() < end) {
          const program = linked.pop();
          if (!USED.has(program)) { firstUse(renderer, gl, program); used++; }
        }
      } catch (cause) {
        console.warn('Shader warm-up stopped.', cause);
        return resolve({ done: false, used });
      }
      if (!programs.size) return resolve({ done: true, used });
      if (performance.now() > until) return resolve({ done: false, used });
      setTimeout(step, 10);
    };
    step();
  });
}

/**
 * Read a linked program's uniforms and attributes now, as three.js does on its first draw. That first use also
 * reads the program and shader logs (three's checkShaderErrors), three more round trips each; here the link status
 * alone is asked, and three's full report runs only for a program that failed.
 */
function firstUse(renderer, gl, program) {
  USED.add(program);
  const debug = renderer.debug;
  const check = debug.checkShaderErrors;
  if (check && gl.getProgramParameter(program.program, gl.LINK_STATUS) === false) {
    program.getUniforms(); // three logs the error with its diagnostics, as it would on the first draw
    return;
  }
  debug.checkShaderErrors = false;
  try {
    program.getUniforms();
    program.getAttributes();
  } finally {
    debug.checkShaderErrors = check;
  }
}

/** Resolve with `promise`'s value, or with `fallback` once `ms` have passed (a promise as fallback would be adopted). */
export function within(promise, ms, fallback) {
  let timer;
  return Promise.race([promise, new Promise(resolve => { timer = setTimeout(resolve, ms, fallback); })])
    .finally(() => clearTimeout(timer));
}
