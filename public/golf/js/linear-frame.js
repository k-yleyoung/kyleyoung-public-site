// The frame for a display rung (display-quality.js), without new shader programs when the rung changes.
//
// Up to rung 1 a frame pipeline (city-lighting.js) draws the city into a render target, in linear colour. From rung 2,
// and in the driver's-eye view, the game used to drop the pipeline and draw straight to the canvas, which is sRGB:
// the output colour space is part of every program's key, so the first such frame made and linked the whole city's
// programs again, freezing a slow computer for seconds. Now those frames still draw into a render target of their
// own, in the pipeline's format and with the programs the city was prepared with, and one copy pass puts it on the
// canvas: the picture a direct frame made. Until that pass has linked, rung 2 keeps the pipeline. Without a pipeline (the low tier, or none on
// this device) frames go straight to the canvas as before, which is what its programs were made for.
import * as THREE from 'three';

const frames = new WeakMap();
const size = new THREE.Vector2();

/**
 * The pipelines' own scene target (gfx-webgl-post.js; city-lighting.js transferPass): 8-bit sRGB storage, their
 * multisampling and a depth texture. The graphics driver prepares a program per framebuffer format as well, so
 * the same format keeps even that work from a first frame.
 */
const samplesOf = (lighting) => (lighting?.device ? (lighting.settings?.taa ? 0 : 4) : (lighting?.settings?.samples ?? 4));

function linearFrame(renderer, lighting) {
  let f = frames.get(renderer);
  if (!f) {
    const target = new THREE.WebGLRenderTarget(1, 1, {
      samples: samplesOf(lighting), colorSpace: THREE.SRGBColorSpace, type: THREE.UnsignedByteType,
      depthTexture: new THREE.DepthTexture(1, 1),
    });
    // A basic material on the canvas: the renderer's output colour space (and tone mapping), as a direct frame had.
    const material = new THREE.MeshBasicMaterial({ map: target.texture, depthTest: false, depthWrite: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(quad);
    f = { target, material, scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), made: false };
    frames.set(renderer, f);
  }
  return f;
}

/** A target of one pixel in the format the city is drawn in, for the first pipelines (program-guard.js start). */
export function samplePixel(lighting) {
  return new THREE.WebGLRenderTarget(1, 1, {
    samples: samplesOf(lighting), colorSpace: THREE.SRGBColorSpace, type: THREE.UnsignedByteType, depthTexture: new THREE.DepthTexture(1, 1),
  });
}

/** True once the copy pass has linked; the first call hands its program to the driver. */
export function linearFrameReady(renderer, lighting) {
  const f = linearFrame(renderer, lighting);
  if (!f.made) {
    f.made = true;
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(null);
    renderer.compile(f.scene, f.camera);
    renderer.setRenderTarget(previous);
  }
  return renderer.properties.get(f.material).currentProgram?.isReady?.() !== false;
}

/** Run `draw` (which draws to the current render target) into the linear target, then copy that to the canvas. */
export function drawLinear(renderer, draw, lighting) {
  const f = linearFrame(renderer, lighting);
  renderer.getDrawingBufferSize(size);
  if (f.target.width !== size.x || f.target.height !== size.y) f.target.setSize(size.x, size.y);
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(f.target);
  try {
    draw();
  } finally {
    renderer.setRenderTarget(previous);
  }
  renderer.render(f.scene, f.camera);
}

/**
 * One frame: the pipeline below rung 2 (and until the copy pass is ready), the linear target from rung 2, or the
 * canvas without a pipeline. roam.js, river-air.js and lake-trip.js draw with this.
 */
export function drawFrame(renderer, lighting, scene, camera, weather, rung = 0) {
  if (lighting && ((rung ?? 0) < 2 || !linearFrameReady(renderer, lighting))) return lighting.render(scene, camera, weather);
  if (!lighting) return renderer.render(scene, camera);
  lighting.hide();
  drawLinear(renderer, () => renderer.render(scene, camera), lighting);
}

/** A view that draws the city itself (the driver's-eye view, cockpit-view.js) instead of the pipeline. */
export function drawOwn(renderer, lighting, draw) {
  lighting?.hide();
  if (lighting && linearFrameReady(renderer, lighting)) drawLinear(renderer, draw, lighting);
  else draw();
}
