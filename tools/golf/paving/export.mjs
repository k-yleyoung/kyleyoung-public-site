// Writes per-tile rasters of streetSurfaceAt (3 px/m) and the vector map for the paving tool.
import { load, city } from './load.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const world = await city();
const { photoTiles, photoTilePath } = await load('tile-layout.js');
const { buildingPavements, pavementStations } = await load('pavement.js');
const { pavementPolygon } = await load('world.js');
const { planStreets } = await load('streetkit.js');
const c = world.course, r2 = v => Math.round(v * 100) / 100;
const tiles = [...photoTiles(c)].map(t => ({ ...t, file: photoTilePath(t) })).filter(t => t.file);
const near = (t, pad = 60) => c.buildings.some(b => b.poly.some(([x, z]) => x > t.x0 - pad && x < t.x1 + pad && z > t.z0 - pad && z < t.z1 + pad));
let n = 0; const kept = [];
for (const t of tiles) {
  if (!near(t)) continue;
  const w = Math.round((t.x1 - t.x0) * 3), h = Math.round((t.z1 - t.z0) * 3), a = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) a[j * w + i] = world.streetSurfaceAt(t.x0 + (i + .5) / 3, t.z0 + (j + .5) / 3);
  const f = `s${n++}.bin`; writeFileSync(`${out}/${f}`, a); kept.push({ ...t, w, h, raster: f });
}
const items = []; for (const list of planStreets(world, () => 'k').values()) for (const it of list) {
  if (it.type === 'sidewalk') items.push(it.corners.map(p => p.map(r2)));
  else if (it.type === 'pavement') items.push(pavementPolygon(it.sections).map(p => p.map(r2)));
}
const kerbs = []; for (const list of planStreets(world, () => 'k').values()) for (const it of list) if (it.type === 'kerb') kerbs.push([it.a, it.b, it.half, it.sides ?? [-1, 1]]);
writeFileSync(`${out}/world.json`, JSON.stringify({ tiles: kept, bounds: world.bounds,
  buildings: c.buildings.map(b => ({ id: b.id, kind: b.kind, name: b.name, poly: b.poly, front: b.front, venue: b.venue, fit: !!b.fit?.streetReference, seen: b.style?.source === 'seen',
    drives: buildingPavements(b).filter(p => p[0] === 'driveway').length, walks: buildingPavements(b).filter(p => p[0] === 'entry-walk').length,
    doors: (b.fit?.features ?? []).filter(f => f.kind === 'garage-door' || f.kind === 'door').map(f => ({ kind: f.kind, face: f.face ?? 'front', u: f.u, w: f.w })), garage: b.style?.garage })),
  roads: c.roads.map(r => ({ id: r.id, kind: r.kind, name: r.name, width: r.width, pts: r.pts, surface: r.surface, sidewalk: r.sidewalk, a: r.a, b: r.b, bridge: r.bridge })),
  rows: c.features.surveyedPavement.map(({ poly, holes, material, colour, driveable, traction, source }) => ({ poly, holes, material, colour, driveable, traction, source })),
  posts: [...(c.surveyedStreetProps ?? []).filter(p => ['pole', 'steel-pole', 'light', 'hydrant', 'stop-fixture', 'mailbox', 'road-sign'].includes(p.type) && Number.isFinite(p.x)).map(p => [r2(p.x), r2(p.z)]), ...c.roads.flatMap(r => (r.utilityPoles ?? []).map(([x, z]) => [x, z]))],
  walks: items, kerbs, trees: Array.from(world.trees, r2), zones: c.zones, marks: c.parkingMarkings?.map(l => l.lines?.length) }));
console.log(kept.length, 'tiles of', tiles.length, items.length, 'walk slabs', kerbs.length, 'kerbs');
// Ground height on a 2 m grid, centimetres above the ground at (200, 1700): onphoto.py draws outlines into street photos with it.
const [X0, Z0, X1, Z1] = [-2752, -2924, 5696, 4756], w2 = (X1 - X0) / 2, h2 = (Z1 - Z0) / 2, high = new Int16Array(w2 * h2), y0 = world.heightAt(200, 1700);
for (let j = 0; j < h2; j++) for (let i = 0; i < w2; i++) high[j * w2 + i] = Math.max(-32000, Math.min(32000, Math.round((world.heightAt(X0 + 2 * i + 1, Z0 + 2 * j + 1) - y0) * 100)));
writeFileSync(`${out}/heights.bin`, high);
