import { sections } from './photo-kit.js';

// Nineteen homes north of the square whose mapped outline takes in the open front porch.
//
// Their photo fits were measured against the enclosed rooms: every front opening names the wall it stands on
// (`wallAt`), up to 2.9 m behind the outline's edge. Drawn on the whole outline, the front wall stood out at the
// porch steps as a blank slab and the doors and windows fell away. This cuts the outline back to the measured
// wall; the porch stays, drawn open in front of it. On five of them the front heading pointed at a side wall;
// the surveyed door gives the street side.
const HOMES = new Map([198549072, 148480647, 83606714, 73497937, 28126706, 779884660, 1013821918, 922737534,
  466345755, 287077671, 349993376, 870790218, 301024547, 1033728684, 844189854, 437392258, 650334777, 524410793, 858714675].map(id => [id, {}]));
// Photos 2625 and 2626: one storey under a steep hip, with a lower gabled wing behind the porch.
HOMES.set(524410793, { parts: sections(-1.5698, 240.58, [460.03, 1363.36, 13.9, 10.1, 3.4, 7.8, 'hip'], [451.73, 1363.26, 7.9, 8.7, 3.3, 6.2]) });
// Photo 5527: grey-green standing-seam metal.
HOMES.set(28126706, { style: { roofColour: '#8b9c98', roofMaterial: 'metal' } });

const round = v => +v.toFixed(2);

export function encloseHome(b) {
  if (!HOMES.has(b?.id) || !b.door || !(b.poly?.length > 2)) return b;
  const walls = (b.fit?.features ?? []).filter(f => f.wallAt && (f.kind === 'door' || f.kind === 'window') && !f.face).map(f => f.wallAt);
  if (walls.length < 2) return b;
  const front = (b.door[2] + Math.PI) % (2 * Math.PI), out = ([x, z]) => x * Math.sin(front) - z * Math.cos(front);
  const wall = Math.max(...walls.map(out)), own = HOMES.get(b.id), turned = { ...b, front: +front.toFixed(3),
    style: { ...b.style, ...own.style }, fit: { ...b.fit, ...(own.parts ? { parts: own.parts } : {}) } };
  if (Math.max(...b.poly.map(out)) - wall < .8) return turned; // mapped without the porch: only the heading was off
  const poly = [];
  b.poly.forEach((p, i) => {
    const q = b.poly[(i + 1) % b.poly.length], a = out(p) - wall, c = out(q) - wall;
    if (a <= 0) poly.push(p);
    if (a * c < 0) poly.push([round(p[0] + (q[0] - p[0]) * a / (a - c)), round(p[1] + (q[1] - p[1]) * a / (a - c))]);
  });
  return { ...turned, poly };
}

export const enclosedWallsPass = {
  name: 'Homes mapped with their open front porch',
  fit(b) { return b; },
  finish(course) {
    course.buildings.forEach((b, i) => { course.buildings[i] = encloseHome(b); });
  },
};
export const enclosedHomeIds = [...HOMES.keys()];
