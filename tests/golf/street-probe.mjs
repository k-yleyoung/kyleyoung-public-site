// Failure-only diagnostics. Keep the point and the source of each conflicting surface.
import { roadIndex } from '../../public/golf/js/streetkit.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { pavementPolygon, pointInPolygon } from '../../public/golf/js/world.js';

export function streetProbe(w, x, z) {
  const c = w.course, at = poly => pointInPolygon(x, z, poly);
  const hit = roadIndex(c.roads.filter(r => r.pts?.length > 1))(x, z, 20);
  const strips = [];
  for (const b of c.buildings) for (const [use, spec, min] of buildingPavements(b)) {
    if (!spec.path?.some(([a, d]) => Math.hypot(a - x, d - z) < 80)) continue;
    const sections = pavementStations(spec, min).map(p => [-.5, .5].map(t =>
      [p.x + t * p.nx * p.width, p.z + t * p.nz * p.width]));
    if (sections.length && at(pavementPolygon(sections))) strips.push([b.id, use, spec.source]);
  }
  const paving = (c.features?.surveyedPavement ?? []).filter(r => r.poly && at(r.poly) && !r.holes?.some(at));
  return JSON.stringify({ x, z, base: w.surfaceAt(x, z), final: w.streetSurfaceAt(x, z),
    building: w.buildingAt(x, z)?.id, strips, paving: paving.map(r => r.source ?? r.material),
    frontage: c.frontagePavement?.some(r => at(pavementPolygon(r.sections))),
    roadOverlay: c.surveyedRoadSurfaces?.some(s => at(pavementPolygon(s))),
    road: hit && [hit.road.id, hit.road.kind, hit.road.width, hit.d, hit.p],
    poles: c.roads.flatMap(r => r.utilityPoles ?? []).filter(([a, d]) => Math.hypot(a - x, d - z) < 8) });
}
