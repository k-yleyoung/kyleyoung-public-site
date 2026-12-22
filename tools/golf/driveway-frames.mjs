// Step 1 of the driveway table in public/golf/js/neighbour-style.js: writes what driveways.py needs to know about each
// house (its frame, outline, road distance and, where photos show it, its garage) and where the aerial tiles lie.
//   nice -n 15 node --import ./tests/golf/three-register.mjs tools/golf/driveway-frames.mjs /tmp/drive-frames.json
//   nice -n 15 python3 tools/golf/driveways.py /tmp/drive-frames.json --write
import { readFile, writeFile } from 'node:fs/promises';

const js = new URL('../../public/golf/js/', import.meta.url), data = new URL('../../public/golf/data2/', import.meta.url);
const load = name => import(new URL(name, js));
const [{ loadCityWorld }, { frontOf }, { SURFACE }, { photoTiles, photoTilePath }] =
  await Promise.all(['world.js', 'houses.js', 'config.js', 'tile-layout.js'].map(load));
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));

const tiles = [...photoTiles(world.course)].map(t => ({ ...t, file: photoTilePath(t) }));
const area = p => Math.abs(p.reduce((a, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * z; }, 0) / 2);
/** The garage of a photo-matched house: 'front', 'left' or 'right' with its place along the front, or 'none'. */
function garageOf(b) {
  if (b.style?.source !== 'seen') return null;
  const features = b.fit?.features ?? [];
  if (!features.some(f => ['window', 'door', 'garage-door'].includes(f.kind))) return b.style.garage?.type === 'none' ? { face: 'none' } : null;
  const doors = features.filter(f => f.kind === 'garage-door');
  if (!doors.length) return { face: 'none' };
  const onFront = doors.filter(f => (f.face ?? 'front') === 'front');
  if (!onFront.length) return { face: doors[0].face };
  return { face: 'front', u: onFront.reduce((a, f) => a + (f.u ?? .5), 0) / onFront.length, w: onFront.reduce((a, f) => a + (f.w ?? 2.6), 0) };
}
const houses = world.course.buildings.filter(b => b.kind === 'house').map(b => {
  const F = frontOf(b), r = [-Math.cos(F), -Math.sin(F)], f = [Math.sin(F), -Math.cos(F)]; // to the viewer's right, and to the street
  const poly = b.poly.map(([x, z]) => [x * r[0] + z * r[1], x * f[0] + z * f[1]]), us = poly.map(p => p[0]), vs = poly.map(p => p[1]);
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), road = [];
  for (let u = u0 - 8; u <= u1 + 8; u += .5) {
    let d = null;
    for (let k = .5; k < 45 && d === null; k += .5) {
      if (world.surfaceAt(u * r[0] + (v1 + k) * f[0], u * r[1] + (v1 + k) * f[1]) === SURFACE.ROAD) d = k;
    }
    if (d !== null) road.push(d);
  }
  road.sort((a, b) => a - b);
  return { id: b.id, r, f, u0, u1, v0, v1, poly, road: road.length ? road[road.length >> 1] : null, seen: b.style?.source === 'seen', garage: garageOf(b) };
});
const sheds = world.course.buildings.filter(b => ['garage', 'carport', 'shed'].includes(b.kind) && area(b.poly) > 14)
  .map(b => b.poly.reduce(([x, z], [a, c]) => [x + a / b.poly.length, z + c / b.poly.length], [0, 0]));
await writeFile(process.argv[2], JSON.stringify({ tiles, houses, sheds }));
console.log(`${houses.length} houses, ${tiles.length} aerial tiles`);
