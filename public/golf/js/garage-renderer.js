import { galleryRenderer } from './gallery-renderer.js';

// A still per selected model or angle. Reuse a single device and keep the snapshot in
// the 2D canvas so idle menus need no render loop or persistent GPU resources.
let studio;
let idle;
function retire(renderer) {
  if (studio !== renderer) return;
  studio = null;
  renderer.dispose();
  renderer.forceContextLoss?.();
}

let opening;
async function getStudio() {
  if (studio) return studio;
  opening ??= galleryRenderer().then(renderer => {
    studio = renderer;
    renderer.onDeviceLost = () => retire(renderer);
    return renderer;
  }).finally(() => { opening = null; });
  return opening;
}

export function renderModel(canvas, scene, camera) {
  let closed = false;
  getStudio().then(renderer => {
    clearTimeout(idle);
    idle = setTimeout(() => retire(renderer), 30000);
    if (closed) return;
    renderer.setSize(canvas.width, canvas.height, false);
    renderer.render(scene, camera);
    canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
    canvas.dataset.renderer = renderer.domElement.dataset.renderer;
  }).catch(error => {
    if (closed) return;
    canvas.hidden = true;
    console.warn('Could not show the model.', error);
  });
  return () => { closed = true; };
}

export { renderModel as renderGarage };
