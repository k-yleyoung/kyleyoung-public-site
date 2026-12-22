// The tan mill tower between the bins on Harvester Road (5019, 5314, 5353, May 2026), which the map leaves out. The bins round it are drawn by
// industrial-road.js; the elevator on Industrial Road has its own module, industrial-road-elevator.js.
import { windowOn } from './corridor-photo-fronts.js';
import { hall, pipe, plate } from './photo-halls.js';
import { strut } from './photo-yards.js';

/** Harvester Road mill tower (5353): tan ribbed steel, brown corner trim, a drive canopy to the north and the bin dryer on its west side. */
function millTower() {
  const tan = '#cdbb92', brown = '#6a5440', blue = '#7ba3c4', o = hall([955.4, 3308.9], [968.2, 3308.8], 9.1, { eave: 14.4, wall: tan, roofColour: '#8c7a66', trim: brown, fascia: brown, rake: brown, ov: .15, roof: { type: 'gable', along: 'b', top: 16.4 } }), { near, far, shell, faces: { n, w, e } } = o, dark = '#33363a';
  windowOn(near, w, 1.9, 10, 1.1, 1.05, dark, .2); plate(near, w, 4.5, 9.2, .95, 2.1, dark, 'DOOR'); near.box(w, 5, 12.1, .35, .25, .3, .3, '#4b4b49', 'METAL'); plate(near, w, 1.5, 1.3, 1.1, .95, '#4a4640', 'LOUVER');
  for (const g of [near, far]) g.box(w, 3.5, 5.1, 4.1, 3.7, 1.9, 1.9, '#8f9aa1', 'METAL', { bottom: true }); for (const u of [3.5, 5.5, 7.5]) near.box(w, u, 5.1, .1, 3.7, 1.95, .06, '#c3c9ca', 'METAL'); near.box(w, 1.9, 4.55, 5.7, .12, 2.3, 2.3, '#c9c7bd', 'METAL', { bottom: true }).box(w, 3.4, 8.8, 4.3, .08, 2, 2, '#8d9294', 'METAL', { bottom: true }); for (const y of [9.35, 9.9]) near.box(w, 3.4, y, 4.3, .05, 2, .05, '#a9afb0', 'METAL');
  near.face([w.p(5, 5.1, 1), w.p(6.6, 5.1, 1), w.p(5.9, 3.6, 1), w.p(5.7, 3.6, 1)], '#a7adb0', 'METAL', w.n).box(w, 3, 2.6, 4, .15, 1.2, .5, dark, 'METAL', { bottom: true });
  windowOn(near, n, 3, 10.1, .7, 1.1, dark, .2); plate(near, n, 11, 9.9, .95, 2.1, dark, 'DOOR'); windowOn(near, n, 7.4, 3.6, .7, 1.1, dark, .2); windowOn(near, n, 2.9, 1.3, .7, 1.05, dark, .2); plate(near, n, 10.6, 0, .95, 2.1, dark, 'DOOR');
  // Drive canopy across to the north bins, and the blue bridge from the upper door to the leg over them.
  shell.face([n.p(-.5, 5.7, 0), n.p(12.8, 5.7, 0), n.p(12.8, 5.2, 8.2), n.p(-.5, 5.2, 8.2)], '#93a1a8', 'METALROOF', [0, 1, 0]).face([n.p(-.5, 5.35, 0), n.p(12.8, 5.35, 0), n.p(12.8, 4.9, 8.2), n.p(-.5, 4.9, 8.2)], '#5b4436', 'PLAIN', [0, -1, 0]); for (const [u, k] of [[-.5, -1], [12.8, 1]]) shell.face([n.p(u, 5.35, 0), n.p(u, 5.7, 0), n.p(u, 5.2, 8.2), n.p(u, 4.9, 8.2)], '#54402f', 'PLAIN', n.t.map(v => v * k)); shell.quad(n, -.5, 4.9, 13.3, .3, 8.2, '#54402f'); for (const u of [.2, 12.2]) near.box(n, u, -.4, .22, 5.4, 8, .22, '#4c4f50', 'METAL', { back: true });
  const from = n.p(11.5, 10, .1), to = [972.4, 11.6, 3297]; strut(shell, from, to, .5, blue); for (const y of [.8, 1.3]) strut(near, [from[0], from[1] + y, from[2]], [to[0], to[1] + y, to[2]], .06, blue); pipe(near, e, 4.5, 14, '#8a7a5e');
  return { floorAt: [961, 3307.5], step: .1, groups: [shell, far, near].map(g => g.data()) };
}

/** Rows for the additions of landmark-business-fronts.js. */
export const GRAIN_YARDS = [
  { id: -2112512, kind: 'industrial', front: Math.PI, reach: 25, by: 947729457, at: [972.9, 3295.1], poly: [[955.4, 3308.9], [968.2, 3308.8], [968.27, 3317.9], [955.47, 3318]], height: 14.4, ridge: 16.4, roof: 'gable', model: 'mill-tower', build: millTower, ref: { street: 'Harvester Road', camera: [927.12, 3298], views: [5353, 5019, 5314], maxDistance: 75 } },
];
