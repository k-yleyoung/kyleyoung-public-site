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
 * @returns {Promise<{ done: boolean, ms: number, programs: number }>}
 */
export async function warmPrograms(renderer, scene, camera, { offscreen = false, extra = [], timeoutMs = 20000 } = {}) {
  const t0 = performance.now();
  const previous = renderer.getRenderTarget();
  const target = offscreen ? new THREE.WebGLRenderTarget(1, 1) : null;
  const jobs = [];
  let error = null;
  try {
    renderer.setRenderTarget(target);
    jobs.push(renderer.compileAsync(scene, camera));
    for (const object of extra) if (object) jobs.push(renderer.compileAsync(object, camera, scene));
  } catch (cause) {
    error = cause; // a warm-up problem must never stop the game: the first frame compiles what is left
  } finally {
    renderer.setRenderTarget(previous);
    target?.dispose();
  }
  let timer;
  const done = await Promise.race([
    Promise.all(jobs).then(() => !error, () => false),
    new Promise(resolve => { timer = setTimeout(resolve, timeoutMs, false); }),
  ]);
  clearTimeout(timer);
  if (error) console.warn('Shader warm-up skipped.', error);
  return { done, ms: performance.now() - t0, programs: renderer.info.programs?.length ?? 0 };
}

/** Resolve with `promise`'s value, or with `fallback` once `ms` have passed (a promise as fallback would be adopted). */
export function within(promise, ms, fallback) {
  let timer;
  return Promise.race([promise, new Promise(resolve => { timer = setTimeout(resolve, ms, fallback); })])
    .finally(() => clearTimeout(timer));
}
