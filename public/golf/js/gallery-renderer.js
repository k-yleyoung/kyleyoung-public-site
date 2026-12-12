// Rooms and garage models use standard Three materials. Keep the WebGPU bundle lazy
// and resolve it beside the pinned core, including on immutable /golf/r/... releases.
import { WebGLRenderer } from 'three';

export function preferGPU() {
  return !!globalThis.navigator?.gpu && new URLSearchParams(globalThis.location?.search).get('renderer') !== 'webgl';
}

export async function galleryRenderer({ powerPreference = 'low-power', useGPU = preferGPU() } = {}) {
  const options = { antialias: true, alpha: false, powerPreference };
  if (useGPU && import.meta.resolve) {
    let renderer;
    try {
      const url = new URL('./three.webgpu.js', import.meta.resolve('three'));
      const { WebGPURenderer } = await import(url.href);
      renderer = new WebGPURenderer(options);
      await renderer.init();
      renderer.domElement.dataset.renderer = renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl';
      return renderer;
    } catch (error) {
      renderer?.dispose();
      console.warn('WebGPU preview unavailable. Using WebGL.', error);
    }
  }
  // A canvas that has already acquired a WebGPU context cannot be reused for WebGL.
  const renderer = new WebGLRenderer(options);
  renderer.domElement.dataset.renderer = 'webgl';
  return renderer;
}
