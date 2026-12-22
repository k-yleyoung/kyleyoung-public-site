// Finds the far index of one mesh after another, away from the thread that draws (far-shape.js).
import { farIndex } from './mesh-collapse.js';

onmessage = ({ data: { mesh, options } }) => {
  const list = Uint32Array.from(farIndex(mesh, options));
  postMessage(list, [list.buffer]);
};
