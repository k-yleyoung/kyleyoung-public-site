import * as THREE from 'three';
import { buildInterior, disposeInterior, loadRooms } from './rooms.js';

export const EXHIBITS = [
  {
    title: 'Gallery overview',
    text: 'Explore the museum’s railroad, baking and Main Street exhibits in an original model of its galleries.',
  },
  {
    title: 'The bread slicer',
    prop: 'bread-slicer-exhibit',
    text: 'On July 7, 1928, Frank Bench’s Chillicothe bakery sold machine-sliced bread. The museum preserves the second slicing machine built by Otto Rohwedder.',
  },
  {
    title: 'Railroad exhibit',
    prop: 'display-case',
    text: 'The museum’s railroad exhibit includes a working train whistle. This miniature train represents the collection in the game.',
  },
  {
    title: 'Main Street soda fountain',
    prop: 'soda-fountain',
    text: 'The museum recreates the shops and trades of an earlier Chillicothe. Its Main Street displays include a soda fountain, a grocery and a barber shop.',
  },
  {
    title: 'Palace of Fashion',
    prop: 'museum-storefront',
    text: 'This Main Street shop display presents period clothes behind a row of wood-framed windows.',
  },
  {
    title: 'Grandma’s House',
    prop: 'parlor-organ',
    text: 'Walnut furniture, an organ and a china cabinet fill the museum’s turn-of-the-century rooms.',
  },
];

const pictures = new WeakMap();
const SAVED_PICTURES = 4;

async function paintExhibit(renderer, layout, exhibit, canvas) {
  const ctx = canvas.getContext('2d');
  await loadRooms();
  const model = buildInterior(layout);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x293533);
  scene.add(model, new THREE.HemisphereLight(0xfff3d8, 0xbbc9b8, 2.1));
  const sun = new THREE.DirectionalLight(0xfff1d8, 2);
  sun.position.set(-1, 3.8, 1.4);
  scene.add(sun);
  const prop = layout.props.find((p) => p.kind === exhibit.prop);
  const height = prop
    ? Math.max(1.12, Math.max(prop.d, prop.w) * 0.5)
    : Math.max(layout.size[1] * 0.57, layout.size[0] * 0.34);
  const width = (height * canvas.width) / canvas.height;
  const cam = new THREE.OrthographicCamera(-width, width, height, -height, 0.01, 150);
  if (prop) {
    const heading = prop.rot + 0.32;
    cam.position.set(prop.x + Math.sin(heading) * 3.8, 2.7, prop.z - Math.cos(heading) * 3.8);
    cam.lookAt(prop.x, prop.h * 0.45, prop.z);
  } else {
    cam.position.set(7, 31, 16);
    cam.lookAt(0, 0, 0);
  }
  const previous = renderer.getRenderTarget();
  const target = new THREE.WebGLRenderTarget(canvas.width, canvas.height);
  target.texture.colorSpace = THREE.SRGBColorSpace;
  try {
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene, cam);
    } finally {
      renderer.setRenderTarget(previous);
    }
    const pixels = new Uint8Array(canvas.width * canvas.height * 4);
    await renderer.readRenderTargetPixelsAsync(target, 0, 0, canvas.width, canvas.height, pixels);
    const frame = ctx.createImageData(canvas.width, canvas.height);
    const stride = canvas.width * 4;
    for (let y = 0; y < canvas.height; y++) {
      const start = (canvas.height - 1 - y) * stride;
      frame.data.set(pixels.subarray(start, start + stride), y * stride);
    }
    ctx.putImageData(frame, 0, 0);
  } finally {
    target.dispose();
    disposeInterior(model);
  }
}

// Draw one offscreen image on the game's renderer. The guide opens before pixel readback and
// recently viewed pages reuse their canvas.
export function exhibitPicture(renderer, layout, exhibit) {
  let cache = pictures.get(layout);
  if (!cache) pictures.set(layout, (cache = new Map()));
  const saved = cache.get(exhibit);
  if (saved) {
    cache.delete(exhibit);
    cache.set(exhibit, saved);
    return saved;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 290;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', exhibit.title + ' in the modeled museum gallery');
  cache.set(exhibit, canvas);
  if (cache.size > SAVED_PICTURES) cache.delete(cache.keys().next().value);
  requestAnimationFrame(() => {
    if (!canvas.isConnected) {
      if (cache.get(exhibit) === canvas) cache.delete(exhibit);
      return;
    }
    paintExhibit(renderer, layout, exhibit, canvas).catch(() => {
      if (cache.get(exhibit) === canvas) cache.delete(exhibit);
      canvas.setAttribute('aria-label', 'The preview could not be rendered');
    });
  });
  return canvas;
}
