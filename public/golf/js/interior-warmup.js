// Compiles the programs a room draws with while the loading screen is still up. Walking through a door
// used to compile some twenty-five of them (the room, and the glass, sparks, spills and marks of an
// indoor gunfight, which are made afresh for each visit) and hold a frame for a fifth of a second.
// Nothing here is ever drawn: the materials are only kept, because three.js drops a program when the
// last material using it goes, and a room frees its own on the way out.
import * as THREE from 'three';
import { HitEffects } from './hit-effects.js';
import { InteriorFx } from './interior-fx.js';
import { placeMaterials } from './place-view.js';

/** The room materials outside place-view.js: the photographed, golf, club and older rooms. */
function roomMaterials(map) {
  const colours = { vertexColors: true }, list = [];
  for (const side of [THREE.FrontSide, THREE.DoubleSide]) list.push(new THREE.MeshLambertMaterial({ ...colours, side }), new THREE.MeshBasicMaterial({ ...colours, side }), new THREE.MeshBasicMaterial({ map, side }), new THREE.MeshLambertMaterial({ map, side }));
  list.push(new THREE.MeshBasicMaterial({ color: 0xb4afa5 }), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), new THREE.MeshLambertMaterial({ color: 0xffffff }),
    new THREE.MeshStandardMaterial({ ...colours, roughness: 0.8 }), new THREE.MeshStandardMaterial({ map, roughness: 0.8 }), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  return list;
}

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.Scene} scene the interior scene, with its lights and people
 * @param {THREE.Camera} camera
 * @returns {{group: THREE.Group, ready: Promise<boolean>}|null} kept by the caller for as long as the game runs
 */
export function warmInteriors(renderer, scene, camera) {
  if (typeof renderer?.compileAsync !== 'function' || typeof document === 'undefined') return null;
  const group = new THREE.Group(), map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true;
  const plain = new THREE.BufferGeometry(), four = new THREE.BufferGeometry();
  for (const [g, n] of [[plain, 3], [four, 4]]) {
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(3 * n), n));
  }
  const { lit, over, shade } = placeMaterials(map);
  for (const m of [lit, over, ...roomMaterials(map)]) group.add(new THREE.Mesh(plain, m));
  group.add(new THREE.Mesh(four, shade));
  // The effects of an indoor gunfight, with the lamp they bring: a room's programs count its lights.
  new InteriorFx(group, {});
  new HitEffects(group, () => 0, {});
  scene.add(group);
  let ready = Promise.resolve(false);
  const target = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(null); // rooms are drawn straight to the canvas
    ready = renderer.compileAsync(scene, camera).then(() => true, () => false);
  } catch (cause) {
    console.warn('Room warm-up skipped.', cause); // the first door compiles them, as before
  } finally {
    renderer.setRenderTarget(target);
    scene.remove(group);
  }
  return { group, ready };
}
