// Stand-ins for what first comes into view during play with a kind of material nothing else in the city has. They are
// compiled with the city behind the loading screen (city.js warmFor, program-warmup.js) and never drawn or disposed of,
// so three.js keeps their shader programs. Without them the real thing is missing from its first frames, or they wait.
import * as THREE from 'three';
import { buildSigns } from './houses.js';
import { FlightFx } from './airport-ground-flightfx.js';
import { Trail } from './airport-air-view.js';
import { jumperModel } from './parachute.js';
import { PoliceView } from './police-view.js';
import { StreetWeatherEffects } from './street-weather-effects.js';

const { DoubleSide, AdditiveBlending } = THREE;
const PICTURE = {}; // stands for a texture of its own (standIn)
/**
 * The kinds that come with a fight, a crash, a fire, a break-in or an emergency, by who makes them only then. Most are
 * the city's as well, on a good day: those cost nothing here. [material, its options, { many: instanced, painted:
 * colours per corner, as: another object than a mesh }]. tests/golf/late-programs.test.mjs holds them against the real ones.
 */
const ONCE_IT_HAPPENS = [
  // combat-fx.js: magazines on the ground, grenades in the air; the gun and forearm out of a car window
  ['MeshStandardMaterial', {}, { many: true, painted: true }], ['MeshStandardMaterial', {}, { painted: true }], ['MeshStandardMaterial', {}],
  // local-crime.js: the muzzle's flash and the bullets' lines
  ['MeshBasicMaterial', {}], ['LineBasicMaterial', { transparent: true }, { as: 'Line' }],
  // local-fire.js, ems-view.js: flames, smoke and lamps
  ['SpriteMaterial', { map: PICTURE, transparent: true, blending: AdditiveBlending }, { as: 'Sprite' }],
  ['SpriteMaterial', { map: PICTURE, transparent: true }, { as: 'Sprite' }],
  ['SpriteMaterial', { map: PICTURE, transparent: true, blending: AdditiveBlending, toneMapped: false }, { as: 'Sprite' }],
  // fire-ruins.js, fire-response.js, fire-items.js, roadside-assist-view.js
  ['MeshLambertMaterial', {}, { painted: true }], ['MeshLambertMaterial', {}, { many: true, painted: true }], ['MeshLambertMaterial', {}],
  ['MeshLambertMaterial', { side: DoubleSide }], ['MeshLambertMaterial', { transparent: true }], ['MeshLambertMaterial', { transparent: true }, { many: true }],
  ['MeshBasicMaterial', { side: DoubleSide }],
  // ems-view.js, phone-taxi.js: the ambulance, its lettering, lamps and their light on the road, the sheet; the cab's sign
  ['MeshBasicMaterial', { toneMapped: false }], ['MeshStandardMaterial', { map: PICTURE, transparent: true, alphaTest: .25 }],
  ['MeshStandardMaterial', { side: DoubleSide }, { painted: true }], ['MeshBasicMaterial', { map: PICTURE, toneMapped: false }],
  ['MeshBasicMaterial', { map: PICTURE, transparent: true, blending: AdditiveBlending, toneMapped: false }],
  // car-theft-view.js: the window's glass, sparks and mist
  ['MeshBasicMaterial', { transparent: true, side: DoubleSide }, { many: true }], ['MeshBasicMaterial', { transparent: true }, { many: true }],
  ['MeshBasicMaterial', { transparent: true, side: DoubleSide, forceSinglePass: true, blending: AdditiveBlending, toneMapped: false }, { many: true }],
];

function standIn(shape, type, options, { many = false, painted = false, as = 'Mesh' } = {}) {
  const material = new THREE[type]({ ...options, ...(options.map && { map: new THREE.Texture() }), vertexColors: painted });
  if (as === 'Sprite') return new THREE.Sprite(material);
  const corners = as === 'Line' ? new THREE.BufferGeometry().setAttribute('position', shape.attributes.position) : shape;
  const geometry = painted ? shape.clone().setAttribute('color', shape.attributes.normal) : corners;
  return many ? new THREE.InstancedMesh(geometry, material, 1) : new THREE[as](geometry, material);
}

let group = null;

/** The stand-ins, to compile with the scene's lights and fog. `lighting`: the weather uniforms the view's textures carry. */
export function latePrograms(world, tier, lighting) {
  if (group) return group;
  group = new THREE.Group();
  const add = (name, mesh) => { mesh.name = name; group.add(mesh); };
  const shape = new THREE.BoxGeometry();
  // Street signs: gone with the last block of them when the player travels to where there are none, and then due again.
  add('street signs', buildSigns([{ kind: 'street-name', text: ' ', corners: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]] }],
    (width, height) => Object.assign(document.createElement('canvas'), { width, height })));
  add('contrail', new Trail().mesh); // airport-air-view.js, built once the game is on
  // The far wall of the glass lift shaft (local-tower.js) and the towers' columns (local-wtc.js), likewise.
  add('lift shaft', new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ transparent: true, side: THREE.BackSide })));
  add('tower columns', new THREE.InstancedMesh(shape, new THREE.MeshPhongMaterial(), 1));
  // Nothing but corners: the wires of a pole that was knocked over (destruct-fixtures.js).
  add('downed wires', new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', shape.attributes.position), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
  for (const [i, [type, options, more]] of ONCE_IT_HAPPENS.entries()) add('late ' + i, standIn(shape, type, options, more));
  // The real ones for the rest: rain, its splashes and the wheels' spray (roam.js makes them when it first rains), and
  // the police cars' light bars, door markings, flares and searchlight (police-chase.js, once the game is on).
  new StreetWeatherEffects(group, tier, world, lighting);
  new PoliceView({ scene: group });
  add('parachutist', jumperModel()); // a bail-out must not wait
  new FlightFx(group); // dust, spray and smoke around a flown aircraft (river-air.js makes them as the player boards)
  return group;
}
