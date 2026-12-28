// Hand the city's shader programs to the graphics driver while the loading screen is still up.
//
// Three.js compiles a program the first time a material is drawn and then waits for the driver to finish linking
// it. The first city frame used to compile ~200 programs that way, one after another, freezing the game for seconds
// right after the loading screen went away. Handed over all at once, the driver links them on its own threads
// (KHR_parallel_shader_compile), and nobody waits: program-guard.js draws with a program once it has linked.
// Before the city shows only what stands near the starting point is handed over; the driver needs seconds for a
// first visit's programs, and every one less brings the city sooner. The rest follows during play (warmRest).
import * as THREE from 'three';

/** What renderer.compile walks: just these objects, wherever they are in the scene. */
class Selection extends THREE.Object3D {
  constructor(objects) { super(); this.objects = objects; }
  traverse(visit) { for (const object of this.objects) visit(object); }
  traverseVisible(visit) { this.traverse(visit); }
}

/**
 * Hand over the programs `objects` (the whole scene without) need in the state the frame pipeline draws them with. The
 * post pipelines (city-lighting.js, gfx-webgl-post.js) draw the scene into a render target: linear output, no tone
 * mapping. Those are part of the program key, so pass `offscreen` when such a pipeline is active.
 * `extra` objects are compiled with the scene's lights and fog. Never throws, and waits for nothing.
 * @returns {{ done: boolean, ms: number, programs: number }}
 */
export function warmPrograms(renderer, scene, camera, { offscreen = false, objects = null, extra = [] } = {}) {
  const t0 = performance.now();
  const previous = renderer.getRenderTarget();
  const target = offscreen ? new THREE.WebGLRenderTarget(1, 1) : null;
  let done = true;
  try {
    renderer.setRenderTarget(target);
    if (objects) renderer.compile(new Selection(objects), camera, scene);
    else renderer.compile(scene, camera);
    for (const object of extra) if (object) renderer.compile(object, camera, scene);
  } catch (error) {
    done = false; // a warm-up problem must never stop the game: the first frame compiles what is left
    console.warn('Shader warm-up skipped.', error);
  } finally {
    renderer.setRenderTarget(previous);
    target?.dispose();
  }
  return { done, ms: performance.now() - t0, programs: renderer.info.programs?.length ?? 0 };
}

const centre = new THREE.Vector3();
const AHEAD = Math.cos(1); // a wide screen shows about 50 degrees to each side

/**
 * One compile per material and instanced shader variant, within a single lighting setup.
 * People share a material across many separate parts. Three r187 also keys the shader on
 * instance colour, normals, tangents and vertex alpha. Keep less common shapes and whole
 * subtrees intact. These representatives are for compilation only, never for drawing.
 */
export function instancePrograms(objects) {
  const seen = new Map();
  return objects.filter((object) => {
    const { material, geometry } = object;
    if (!object.isInstancedMesh || object.children.length || Array.isArray(material) || object.morphTexture) return true;
    const { attributes, morphAttributes } = geometry;
    if (!attributes.position || morphAttributes.position || morphAttributes.normal || morphAttributes.color) return true;
    const variant = (object.instanceColor ? 1 : 0) | (attributes.normal ? 2 : 0) | (attributes.tangent ? 4 : 0)
      | (material.vertexColors && attributes.color?.itemSize === 4 ? 8 : 0);
    const bit = 1 << variant, mask = seen.get(material) ?? 0;
    if (mask & bit) return false;
    seen.set(material, mask | bit);
    return true;
  });
}

/**
 * What the first view from (x, z) may draw: what is visible, has something to draw and stands within `radius`, or with
 * `yaw` (the way the view faces) also further off in that direction. Things without a known size count as near. In
 * `soon` (groups) empty instances count too, even when hidden until the first frame fills them.
 */
export function nearby(scene, { x, z, radius, yaw = null }, soon = []) {
  const near = [];
  const inRange = (object) => {
    const { geometry, material } = object;
    if (!material || !geometry) return false;
    const sphere = object.frustumCulled && (object.isInstancedMesh ? object.boundingSphere : geometry.boundingSphere);
    if (sphere) {
      centre.copy(sphere.center).applyMatrix4(object.matrixWorld);
      const dx = centre.x - x, dz = centre.z - z, away = Math.hypot(dx, dz) - sphere.radius * object.matrixWorld.getMaxScaleOnAxis();
      const ahead = yaw !== null && dx * Math.sin(yaw) - dz * Math.cos(yaw) > Math.hypot(dx, dz) * AHEAD;
      if (away > radius && !ahead) return false;
    }
    return true;
  };
  scene.traverseVisible((object) => {
    if (object.isInstancedMesh && object.count === 0) return;
    if (inRange(object)) near.push(object);
  });
  // People.make hides each empty batch. Ignore only the batch's own visibility,
  // keeping the scene, its parents and the same distance test in force.
  if (soon.length && scene.visible) {
    const filling = new Set();
    for (const group of soon) group?.traverse((object) => {
      if (!object.isInstancedMesh || object.count !== 0 || !inRange(object)) return;
      let parent = object.parent;
      while (parent && parent !== scene && parent.visible) parent = parent.parent;
      if (parent === scene) filling.add(object);
    });
    near.push(...instancePrograms([...filling]));
  }
  return near;
}

const REST_MS = 60;       // between looks at the driver
const REST_AT_ONCE = 2;   // programs the driver links at a time during play: its threads share the processor with the game

/**
 * During play: the programs of everything in `scene` and `extra` that has none yet, a few at a time and between
 * frames, each put to its first use there as well. Resolves when all are done.
 */
export function warmRest(renderer, scene, camera, { offscreen = false, extra = [] } = {}) {
  const todo = [], materials = new Set(), { programs } = renderer.info;
  const collect = (object) => {
    for (const material of [].concat(object.material ?? [])) {
      if (materials.has(material) || renderer.properties.get(material).currentProgram) continue;
      materials.add(material);
      if (todo.at(-1) !== object) todo.push(object);
    }
  };
  scene.traverse(collect);
  for (const root of extra) root?.traverse(collect);
  todo.reverse();
  const linking = new Set();
  return new Promise((resolve) => {
    const step = () => {
      for (const program of linking) {
        if (!program.isReady()) continue;
        program.getUniforms();
        linking.delete(program);
      }
      if (todo.length && linking.size < REST_AT_ONCE) {
        const before = programs.length;
        warmPrograms(renderer, scene, camera, { offscreen, objects: [todo.pop()] });
        for (let i = before; i < programs.length; i++) linking.add(programs[i]);
      }
      if (todo.length || linking.size) setTimeout(step, linking.size < REST_AT_ONCE ? 10 : REST_MS);
      else resolve();
    };
    step();
  });
}

/**
 * `use` a linked program for the first time. Three then also reads the program and shader logs (checkShaderErrors),
 * three more round trips that waited up to 2.5 s for a busy driver; here the link status alone is asked, and three's
 * full report runs only for a program that failed.
 */
export function withoutLogs(renderer, program, use) {
  const { debug } = renderer, check = debug?.checkShaderErrors;
  if (!check || !program.program) return use();
  const gl = renderer.getContext();
  if (gl.getProgramParameter(program.program, gl.LINK_STATUS) === false) return use(); // three logs its diagnostics
  debug.checkShaderErrors = false;
  try {
    return use();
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
