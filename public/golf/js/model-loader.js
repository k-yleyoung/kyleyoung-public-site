// The reader for .glb models (the exotic cars, the rocket, the capsule) comes with the first model asked for.
import { fetchAhead } from './steady-load.js';

const READER = 'three/addons/loaders/GLTFLoader.js';
let reader = null;

/** Loads like three's GLTFLoader; `onError` also hears of a reader that could not be fetched. */
export class ModelLoader {
  load(url, onLoad, onProgress, onError) {
    reader ??= fetchAhead(import.meta.resolve ? [import.meta.resolve(READER)] : []).then(() => import('three/addons/loaders/GLTFLoader.js')).then(({ GLTFLoader }) => new GLTFLoader());
    reader.then(gltf => gltf.load(url, onLoad, onProgress, onError), err => { reader = null; onError?.(err); });
  }
}
