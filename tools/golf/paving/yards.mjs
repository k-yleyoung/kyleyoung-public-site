// Where each plain house's front door and garage face the street, and the clear way from each to the road.
import { register } from 'node:module';
import { writeFileSync } from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function load(url, context, next) { const r = await next(url, context); if (!url.endsWith('/neighborhood-yards.js')) return r; const text = String(r.source).replace('export function finishYard(', 'function layYard('); return { ...r, source: text + '\\nexport function finishYard(...a) { globalThis.__yard?.(...a); return layYard(...a); }' }; }`));
const { load, city } = await import('./load.mjs');
const world = await city(), { buildBuilding } = await load('houses.js'), { approach } = await load('neighborhood-yards.js');
const buf = { face() {}, tri() {}, quad() {}, box() {} }, out = []; let bad = 0; const sinks = new Proxy(buf, { get: (t, k) => k in t ? t[k] : () => {} });
const r2 = v => Math.round(v * 100) / 100;
globalThis.__yard = (b_, w, frame, b, style, door, garage) => {
  if (!door || b.fit || b.kind !== 'house' || style.form === 'mobile') return;
  const at = (g, s, d) => { const p = g.P(g.s + s, 0, d); return frame.toWorld(p[0], p[2]).map(r2); }, way = (g, width, limit) => { const ends = approach(w, frame, g, width, limit); return ends && { at: at(g, 0, 0), out: at(g, 0, 10), width: r2(width), end: r2((ends[0] + ends[1]) / 2) }; };
  const seed = Math.imul(b.id, 2654435761) >>> 0, o = { id: b.id, door: { at: at(door, 0, 0), out: at(door, 0, 10) } }; o.walk = way(door, .92 + seed % 3 * .095);
  if (garage) { o.garage = { at: at(garage, 0, 0), out: at(garage, 0, 10), width: garage.width, side: !!garage.side }; if (!garage.side) o.apron = way(garage, garage.width);
    else { const [u, , v] = garage.P(garage.s, 0, 2.9), back = v - garage.width / 2, lane = { s: 0, P: (along, y, d) => [u - along, y, back + d] }; o.lane = way(lane, 3, 38); if (o.lane) o.lane.pad = { at: at(garage, 0, .1), out: at(garage, 0, 3) }; } }
  out.push(o);
};
const houses = world.course.buildings.filter(b => b.kind === 'house'); const { MeshBuf } = {};
const { GeoBuffer: Buf } = await load('houses.js'); for (const b of houses) { try { buildBuilding(new Buf(), b, { ground: (x, z) => world.heightAt(x, z), lod: 'near', yardWorld: world }); } catch (e) { if (bad++ < 3) console.log(b.id, e.message); } }
writeFileSync(`${process.argv[2]}/yards.json`, JSON.stringify(out)); console.log(houses.length, 'houses', out.length, 'plain', out.filter(o => o.walk).length, 'walks', out.filter(o => o.apron).length, 'aprons', out.filter(o => o.lane).length, 'side lanes', out.filter(o => o.garage).length, 'garages', bad, 'failed');
