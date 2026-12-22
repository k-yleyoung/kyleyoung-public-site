// Stand-ins for what first comes into view during play with a kind of material nothing else in the city has. They are
// compiled with the city behind the loading screen (city.js warmFor, program-warmup.js) and never drawn or disposed of,
// so three.js keeps their shader programs. Without them the frame that first shows the real thing waits for its program.
import * as THREE from 'three';
import { buildSigns } from './houses.js';
import { Trail } from './airport-air-view.js';
import { PoliceView } from './police-view.js';
import { StreetWeatherEffects } from './street-weather-effects.js';
import { weatherParticles } from './seasonal-weather.js';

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
  add('downed wires', new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', shape.attributes.position), new THREE.MeshBasicMaterial()));
  // The real ones for the rest: rain and its splashes (roam.js makes them when it first rains), and
  // the police cars' light bars, door markings, flares and searchlight (police-chase.js, once the game is on).
  new StreetWeatherEffects(group, tier, world, lighting);
  for (const funnel of [false, true]) weatherParticles({ tier: 'low', scene: group, view: { textures: { weatherUniforms: lighting } }, world, cam: { yaw: 0 }, focusXZ: () => [0, 0] }, funnel); // the sky menu's snow and tornado
  new PoliceView({ scene: group });
  return group;
}
