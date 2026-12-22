// The tan mill tower between the bins on Harvester Road (5019, 5314, 5353, May 2026), which the map leaves out; it stands where the 2020 laser
// scan has it. The bins round it are drawn by
// industrial-road.js; the elevator on Industrial Road has its own module, industrial-road-elevator.js.
import { windowOn } from './corridor-photo-fronts.js';
import { hall, pipe, plate } from './photo-halls.js';
import { strut } from './photo-yards.js';

/** Harvester Road mill tower (5353): tan ribbed steel, brown corner trim, a drive canopy to the north and the bin dryer on its west side. */
function millTower() {
  const tan = '#cdbb92', brown = '#6a5440', blue = '#7ba3c4', o = hall([960, 3309.6], [973, 3309.5], 10.4, { eave: 15.3, wall: tan, roofColour: '#8c7a66', trim: brown, fascia: brown, rake: brown, ov: .15, roof: { type: 'gable', along: 'b', top: 16.2 } }), { near, far, shell, faces: { n, w, e } } = o, dark = '#33363a';
  windowOn(near, w, 1.9, 10, 1.1, 1.05, dark, .2); plate(near, w, 4.5, 9.2, .95, 2.1, dark, 'DOOR'); near.box(w, 5, 12.1, .35, .25, .3, .3, '#4b4b49', 'METAL'); plate(near, w, 1.5, 1.3, 1.1, .95, '#4a4640', 'LOUVER');
  for (const g of [near, far]) g.box(w, 3.5, 5.1, 4.1, 3.7, 1.9, 1.9, '#8f9aa1', 'METAL', { bottom: true }); for (const u of [3.5, 5.5, 7.5]) near.box(w, u, 5.1, .1, 3.7, 1.95, .06, '#c3c9ca', 'METAL'); near.box(w, 1.9, 4.55, 5.7, .12, 2.3, 2.3, '#c9c7bd', 'METAL', { bottom: true }).box(w, 3.4, 8.8, 4.3, .08, 2, 2, '#8d9294', 'METAL', { bottom: true }); for (const y of [9.35, 9.9]) near.box(w, 3.4, y, 4.3, .05, 2, .05, '#a9afb0', 'METAL');
  near.face([w.p(5, 5.1, 1), w.p(6.6, 5.1, 1), w.p(5.9, 3.6, 1), w.p(5.7, 3.6, 1)], '#a7adb0', 'METAL', w.n).box(w, 3, 2.6, 4, .15, 1.2, .5, dark, 'METAL', { bottom: true });
  windowOn(near, n, 3, 10.1, .7, 1.1, dark, .2); plate(near, n, 11, 9.9, .95, 2.1, dark, 'DOOR'); windowOn(near, n, 7.4, 3.6, .7, 1.1, dark, .2); windowOn(near, n, 2.9, 1.3, .7, 1.05, dark, .2); plate(near, n, 10.6, 0, .95, 2.1, dark, 'DOOR');
  // Drive canopy across to the north bins, and the blue bridge from the upper door to the leg over them.
  shell.face([n.p(-.5, 7.6, 0), n.p(13.2, 7.6, 0), n.p(13.2, 6.8, 7.7), n.p(-.5, 6.8, 7.7)], '#93a1a8', 'METALROOF', [0, 1, 0]).face([n.p(-.5, 7.25, 0), n.p(13.2, 7.25, 0), n.p(13.2, 6.5, 7.7), n.p(-.5, 6.5, 7.7)], '#5b4436', 'PLAIN', [0, -1, 0]); for (const [u, k] of [[-.5, -1], [13.2, 1]]) shell.face([n.p(u, 7.25, 0), n.p(u, 7.6, 0), n.p(u, 6.8, 7.7), n.p(u, 6.5, 7.7)], '#54402f', 'PLAIN', n.t.map(v => v * k)); shell.quad(n, -.5, 6.5, 13.7, .3, 7.7, '#54402f'); for (const u of [.2, 12.6]) near.box(n, u, -.4, .22, 7, 7.5, .22, '#4c4f50', 'METAL', { back: true });
  const from = n.p(11.5, 10, .1), to = [972.4, 12, 3299]; strut(shell, from, to, .5, blue); for (const y of [.8, 1.3]) strut(near, [from[0], from[1] + y, from[2]], [to[0], to[1] + y, to[2]], .06, blue); pipe(near, e, 4.5, 14, '#8a7a5e');
  return { floorAt: [966, 3308], step: .1, groups: [shell, far, near].map(g => g.data()) };
}

/** Rows for the additions of landmark-business-fronts.js. */
export const GRAIN_YARDS = [
  { id: -2112512, kind: 'industrial', front: Math.PI, reach: 25, by: 947729457, at: [977.77, 3295.51], poly: [[960, 3309.6], [973, 3309.5], [973.08, 3319.9], [960.08, 3320]], height: 15.3, ridge: 16.2, roof: 'gable', model: 'mill-tower', build: millTower, ref: { street: 'Harvester Road', camera: [927.12, 3298], views: [5353, 5019, 5314], maxDistance: 75 } },
];
