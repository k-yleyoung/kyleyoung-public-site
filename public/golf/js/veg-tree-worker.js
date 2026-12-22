// Paints the leaf atlas and the far view of every species away from the thread that builds the city (veg-trees.js).
import { impostorPixels, leafAtlasData } from './veg-tree-paint.js';

onmessage = ({ data: kinds }) => {
  postMessage(null); // here, and painting
  const far = impostorPixels(kinds).data, leaves = leafAtlasData();
  postMessage({ far, leaves }, [far.buffer, leaves.buffer]);
};
