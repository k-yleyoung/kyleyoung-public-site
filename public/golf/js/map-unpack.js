// Turns a map file as it was downloaded into the samples the world is built from. No DOM and nothing of the city:
// map-files.js uses it on the page, map-worker.js away from it.
import { unpackHeights, unpackTrees } from './phone-map.js';

export async function inflate(bytes) {
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/**
 * Heights ship as the difference from a plane through each sample's left, upper and upper-left
 * neighbours (zigzag-coded), which compresses far better than raw values. Undo that in place.
 */
function decodeHeightGrid(g, data) {
  for (let j = 0; j < g.h; j++) {
    for (let i = 0; i < g.w; i++) {
      const k = g.offset + j * g.w + i;
      const z = data[k];
      const residual = (z >>> 1) ^ -(z & 1);
      const left = i > 0 ? data[k - 1] : 0;
      const up = j > 0 ? data[k - g.w] : 0;
      const upLeft = i > 0 && j > 0 ? data[k - g.w - 1] : 0;
      data[k] = (residual + left + up - upLeft) & 0xffff;
    }
  }
}

/**
 * @param {ArrayBuffer} bytes the file, gzipped
 * @param {{as: 'bytes'|'heights'|'trees', phone?: boolean, grids?: object[], coded?: boolean}} how what is in it. Heights:
 *   its grids, one after the other, and whether they are stored as differences; `phone`: the small copy (phone-map.js)
 * @returns {Promise<Uint8Array|Uint16Array|Float32Array>}
 */
export async function unpackFile(bytes, { as, phone = false, grids = [], coded = false }) {
  const data = await inflate(bytes);
  if (as === 'bytes') return new Uint8Array(data);
  if (as === 'trees') return phone ? unpackTrees(data) : new Float32Array(data);
  if (phone) return unpackHeights(data, grids);
  const heights = new Uint16Array(data);
  if (coded) for (const grid of grids) if (grid.offset + grid.w * grid.h <= heights.length) decodeHeightGrid(grid, heights);
  return heights;
}

const startWorker = () => typeof Worker === 'undefined' || typeof document === 'undefined' ? null
  : new Worker(new URL('./map-worker.js', import.meta.url), { type: 'module', name: 'map' });
const PATIENCE = 6000; // ms; a worker that has not said it is there by then is not coming

/**
 * unpackFile in a worker, so that the page stays free for the city's modules: seventeen files, some a second's work for a
 * phone. Without a worker, or if it fails, the page unpacks what is left itself.
 * @returns {{unpack: typeof unpackFile, close: () => void}}
 */
export function mapUnpacker(start = startWorker) {
  let worker = null, timer, last = 0;
  const open = new Map();
  try { worker = start(); } catch { /* a strict page or an old browser */ }
  const close = () => { clearTimeout(timer); worker?.terminate(); worker = null; };
  const giveUp = () => {
    close();
    for (const { bytes, how, resolve } of open.values()) resolve(unpackFile(bytes, how));
    open.clear();
  };
  if (worker) {
    worker.onmessage = ({ data }) => {
      clearTimeout(timer);
      if (!data) return; // here
      const job = open.get(data.id);
      open.delete(data.id);
      if (data.out) job?.resolve(data.out); else job?.reject(new Error(data.error)); // the browser's own message may be empty
    };
    worker.onerror = worker.onmessageerror = giveUp;
    timer = setTimeout(giveUp, PATIENCE);
  }
  return {
    unpack(bytes, how) {
      if (!worker) return unpackFile(bytes, how);
      return new Promise((resolve, reject) => {
        const id = ++last;
        open.set(id, { bytes, how, resolve, reject });
        worker.postMessage({ id, bytes, how }); // a copy: the page can still do it itself
      });
    },
    close,
  };
}
