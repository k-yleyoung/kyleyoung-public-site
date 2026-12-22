// Compiles the programs a room draws with while the loading screen is still up. Walking through a door
// used to compile some twenty-five of them (the room, the shoppers' badges, and the glass, sparks, spills
// and marks of an indoor gunfight, all made afresh for each visit) and hold a frame for a fifth of a second.
// A program is made for the number of lamps in the scene, so there are four sets: rooms lit by the ceiling
// alone, rooms with a few or a lot of lamps of their own (interior-lights.js evens those out) and the clubs.
// Nothing here is ever drawn: the materials are only kept, because three.js drops a program when the
// last material using it goes, and a room frees its own on the way out.
import * as THREE from 'three';
import { HitEffects } from './hit-effects.js';
import { InteriorFx } from './interior-fx.js';
import { LAMPS } from './interior-lights.js';
import { specialMaterials } from './interior-view.js';
import { placeMaterials } from './place-view.js';

const { FrontSide, DoubleSide } = THREE;
const lambert = (o) => new THREE.MeshLambertMaterial(o), basic = (o) => new THREE.MeshBasicMaterial(o), phong = (o) => new THREE.MeshPhongMaterial(o), standard = (o) => new THREE.MeshStandardMaterial(o);
const vertexColors = true, clear = { transparent: true, depthWrite: false };

// Rows are [material, geometry, drawn as instances]. three.js keys a program on the normals and the alpha a
// geometry carries as well: 'bare' has no normals (the baked rooms), 'fade' has four-part colours.
/** In any room: shoppers' shadows and badges, markers, the lid over a cutaway, and the furniture's own materials. */
function sharedMaterials(map) {
  const list = [[basic({ color: 0xb4afa5 })], [basic({ map })], [basic({ map, ...clear })], [basic({ ...clear })], [basic({ ...clear }), 'full', true], [basic({ vertexColors, ...clear })], [basic({ vertexColors, ...clear }), 'fade', true], [lambert({ vertexColors }), 'full', true]];
  for (const side of [FrontSide, DoubleSide]) list.push([basic({ vertexColors, side })], [phong({ vertexColors, side })]);
  list.push([lambert({ vertexColors })], [phong({ vertexColors, side: DoubleSide, ...clear })]);
  return list;
}
/** Only in rooms lit by the ceiling alone. */
function plainMaterials(map) {
  const { lit, over, shade } = placeMaterials(map);
  return [[lit, 'bare'], [over, 'bare'], [shade, 'bareFade'], [basic({ map, side: DoubleSide })], [lambert({ map })], [lambert({ map, side: DoubleSide })], [lambert({ color: 0xffffff })],
    [basic({ map, alphaTest: 0.45 }), 'bare'], [standard({ vertexColors })], [standard({ ...clear })], // the supercenter's shelf labels and its sporting goods case
    ...specialMaterials().map((m) => [m])];
}
/** The clubs' own (nightclub-view.js, revue.js). */
const clubMaterials = (map) => [[standard({ vertexColors })], [standard({ vertexColors, side: DoubleSide })], [standard({ map })], [standard({}), 'full', true], [standard({ ...clear }), 'full', true], [basic({ vertexColors, side: DoubleSide, ...clear })]];

const bulbs = (n) => Array.from({ length: n }, () => new THREE.PointLight(0xffffff, 0, 1, 2));
/** Each set: the lamps besides the ones the room scene always has, and the materials only it needs. */
const SETS = [
  [() => [], plainMaterials],
  ...LAMPS.map((n) => [() => bulbs(n), () => []]),
  [() => [new THREE.SpotLight(0xffffff, 0), new THREE.SpotLight(0xffffff, 0), ...bulbs(1), new THREE.HemisphereLight(0xffffff, 0xffffff, 0)], clubMaterials],
];

function geometry(normals, colours) {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['uv', 2], ['color', colours], ...(normals ? [['normal', 3]] : [])]) g.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(size * 3), size));
  return g;
}

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.Scene} scene the interior scene, with its lights and people
 * @param {THREE.Camera} camera
 * @param {object} [people] the interior people, whose wounds have materials of their own
 * Runs one task later: city.js hands over the city's last programs right after it has made Roam, and the
 * loading screen waits for those. The rooms' go in behind them, before the screen lifts, and hold nothing up.
 * @returns {{group: THREE.Group, ready: Promise<boolean>, ms: number}|null} kept by the caller for as long as the game runs
 */
export function warmInteriors(renderer, scene, camera, people = null) {
  if (typeof renderer?.compileAsync !== 'function' || typeof document === 'undefined') return null;
  const kept = { group: new THREE.Group(), ready: null, ms: 0 };
  kept.ready = new Promise((done) => setTimeout(done, 0)).then(() => compileRooms(renderer, scene, camera, people, kept));
  return kept;
}

function compileRooms(renderer, scene, camera, people, kept) {
  const t0 = performance.now(), { group } = kept, map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true;
  const shapes = { full: geometry(true, 3), fade: geometry(true, 4), bare: geometry(false, 3), bareFade: geometry(false, 4) };
  const meshes = (rows) => rows.map(([m, shape = 'full', many = false]) => many ? new THREE.InstancedMesh(shapes[shape], m, 1) : new THREE.Mesh(shapes[shape], m));
  group.add(...meshes(sharedMaterials(map)));
  people?.enableDetail?.(); // otherwise made as the first room is drawn: a long frame, and four more programs in each set
  // The effects of an indoor gunfight, with the lamp they bring.
  new InteriorFx(group, {});
  new HitEffects(group, () => 0, { people });
  const target = renderer.getRenderTarget(), jobs = [];
  scene.add(group);
  try {
    renderer.setRenderTarget(null); // rooms are drawn straight to the canvas
    for (const [lamps, materials] of SETS) {
      const lights = lamps(), own = meshes(materials(map));
      group.add(...lights, ...own);
      jobs.push(renderer.compileAsync(scene, camera));
      group.remove(...lights, ...own);
      group.userData.kept = [...(group.userData.kept ?? []), ...own];
    }
  } catch (cause) {
    console.warn('Room warm-up skipped.', cause); // the first door compiles them, as before
  } finally {
    renderer.setRenderTarget(target);
    scene.remove(group);
  }
  kept.ms = performance.now() - t0;
  return Promise.all(jobs).then(() => jobs.length === SETS.length, () => false);
}
