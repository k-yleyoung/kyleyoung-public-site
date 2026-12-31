import { galleryRenderer } from './gallery-renderer.js';

// A still per selected model or angle. Reuse a single device and keep the snapshot in
// the 2D canvas so idle menus need no render loop or persistent GPU resources.
// Models with GLSL of their own (aircraft-skin.js) need the WebGL renderer: `shaders`.
const studios = new Map(), waiting = new Map(), timers = new Map();
function retire(renderer) {
  const kind = [...studios].find(([, r]) => r === renderer)?.[0];
  if (kind === undefined) return;
  studios.delete(kind);
  renderer.dispose();
  renderer.forceContextLoss?.();
}

async function getStudio(shaders) {
  if (studios.has(shaders)) return studios.get(shaders);
  if (!waiting.has(shaders)) waiting.set(shaders, galleryRenderer(shaders ? { useGPU: false } : undefined).then(renderer => {
    studios.set(shaders, renderer);
    renderer.onDeviceLost = () => retire(renderer);
    return renderer;
  }).finally(() => { waiting.delete(shaders); }));
  return waiting.get(shaders);
}

export function renderModel(canvas, scene, camera, { shaders = false } = {}) {
  let closed = false;
  getStudio(shaders).then(async renderer => {
    // A cached device can be lost before this callback runs. Retry the current preview once.
    if (studios.get(shaders) !== renderer) {
      if (closed) return;
      renderer = await getStudio(shaders);
      if (studios.get(shaders) !== renderer) throw new Error('Preview device lost again.');
    }
    clearTimeout(timers.get(shaders));
    timers.set(shaders, setTimeout(() => retire(renderer), 30000));
    if (closed) return;
    renderer.setSize(canvas.width, canvas.height, false);
    renderer.render(scene, camera);
    canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
    canvas.dataset.renderer = renderer.domElement.dataset.renderer;
    canvas.hidden = false; // Angle changes reuse the canvas even after a failed preview.
  }).catch(error => {
    if (closed) return;
    canvas.hidden = true;
    console.warn('Could not show the model.', error);
  });
  return () => { closed = true; };
}

export { renderModel as renderGarage };
