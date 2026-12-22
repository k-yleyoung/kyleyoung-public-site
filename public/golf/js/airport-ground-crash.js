// Crashes and hand-flown touchdowns for the flyable aircraft. Low over the town the cruise altitude is height above
// the ground (airshow-pilot.js), so a pilot can fly into a building or the ground: crashProbe finds what the plane met
// after a flight step and crashLoads turns the meeting into the shared damage API's blows (destruct-state.js
// impactAt/explodeAt). The explosion event lights what it reaches through the fire system (fire-system.js listens to
// 'explosion'), and river-air.js puts the pilot on the ground beside the wreck. Pure apart from the API calls.
import { destruction, explodeAt, impactAt } from './destruct-state.js';
import { BUILDINGS, airportIdOf, rectangle } from './airport-buildings-data.js';
import { fieldLevel, onRunway } from './municipal-ramp.js';

/** Take-off masses (kg) of the fleet; anything else scales with its span. */
const MASS = { sky: 1040, twin: 64000, jumbo: 330000, falcon: 15000, cargo: 60000, wing: 150000, dart: 60000 };
export const planeMass = (spec) => MASS[spec?.id] ?? Math.max(800, 9 * (spec?.span ?? 11) ** 2.9);
/**
 * The fuel on board going up, in the damage API's TNT-equivalent joules: about 5 MJ (a 15 m blast reach) for a light
 * single with 100 kg of avgas, a few hundred MJ for a widebody. Fuel is taken as a tenth of the mass.
 */
export const fuelBlast = (spec) => 5.2e6 * Math.pow((planeMass(spec) * 0.1) / 100, 0.6);

const inside = (x, z, poly) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[j];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
  }
  return hit;
};
// The airport's own buildings are drawn by airport-buildings-*.js, not listed in course.buildings: footprints and ridges.
// On the map they are the damage API's registered records (course.destructibles), whose outlines follow the damage.
const AIRPORT = BUILDINGS.filter((b) => b.ridge || b.eave).map((b) => ({ airport: b.id, poly: rectangle(b), ridge: b.ridge ?? b.eave }));

/** Roof top (m) of whatever building stands at (x, z), with its record (course building or airport building), or null. */
export function roofAt(world, x, z, groundAt) {
  const b = world.buildingAt?.(x, z, true);
  if (b) return { building: b, top: world.roofHeightAt(x, z) };
  if (x < 4700) return null;
  const records = world.course?.destructibles ?? AIRPORT;
  for (const a of records) {
    if (!a.poly?.length || !inside(x, z, a.poly)) continue;
    const record = a.id != null ? destruction()?.buildings?.get(a.id) : null;
    if (record?.collapsed?.style === 'rubble') continue; // a heap now (its outline is empty too)
    const top = (groundAt?.(x, z) ?? world.heightAt(x, z)) + (a.ridge ?? a.height);
    return { airport: a.airport ?? airportIdOf(a.id), record: a.id != null ? a : null, top };
  }
  return null;
}

/**
 * What the plane met after a flight step, or null: `{kind: 'building', point, building?, airport?, parts}` when the
 * nose or a wingtip is inside a building below its roof; `{kind: 'touchdown', runway}` when the wheels reach runway
 * 14/32 without breaking up (sink under 6.5 m/s, wings near level, lined up within 25 degrees); `{kind: 'ground', point}` otherwise
 * when the wheels reach the ground. Only free flight is probed: the assisted climb-out and final stay on the runway.
 */
export function crashProbe(f, spec, world, groundAt) {
  if (f.phase !== 'cruise') return null;
  const wheels = fieldLevel(f, groundAt) + f.altitude;
  const s = Math.sin(f.heading), c = Math.cos(f.heading);
  const L = spec.span * 0.42, W = spec.span * 0.48, wing = spec.height * (spec.prop ? 1.3 : 0.7);
  const probes = [
    ['nose', f.x + s * L, f.z - c * L, 0.3],
    ['left wing', f.x - c * W, f.z - s * W, wing],
    ['right wing', f.x + c * W, f.z + s * W, wing],
    ['belly', f.x, f.z, 0.2],
  ];
  let hit = null;
  for (const [part, x, z, up] of probes) {
    const roof = roofAt(world, x, z, groundAt);
    if (!roof || wheels + up >= roof.top - 0.15) continue;
    if (!hit) {
      // back along the flight path to the wall the part went through
      let wx = x, wz = z;
      for (let k = 0; k < 48; k++) {
        const bx = wx - s * 0.25, bz = wz + c * 0.25, there = roofAt(world, bx, bz, groundAt);
        if (!there || there.top <= wheels + up) break;
        wx = bx;
        wz = bz;
      }
      const ground = groundAt?.(wx, wz) ?? world.heightAt(wx, wz);
      hit = { kind: 'building', building: roof.building ?? roof.record ?? null, airport: roof.airport ?? null,
        point: [wx, Math.max(ground + 1, Math.min(roof.top - 0.8, wheels + up + 0.6)), wz], parts: [] };
    }
    hit.parts.push(part);
  }
  if (hit) return hit;
  if (f.altitude > 0.01) return null;
  const runway = onRunway(f.x, f.z, f.heading);
  if (runway && runway.aligned && f.climb > -6.5 && Math.abs(f.bank) < 0.35) return { kind: 'touchdown', runway };
  return { kind: 'ground', point: [f.x, (groundAt?.(f.x, f.z) ?? world.heightAt(f.x, f.z)) + 0.6, f.z], parts: ['gear'] };
}

/**
 * The blows a crash deals: the airframe's kinetic energy into the wall it met (impactAt, kind 'impact'), then the fuel
 * (explodeAt, source 'aircraft'), which the fire system answers by lighting what the blast reaches. Returns the
 * results of both calls (null where no damage session is bound).
 */
export function crashLoads(f, spec, hit) {
  const dir = [Math.sin(f.heading), -Math.cos(f.heading)];
  const mass = planeMass(spec), speed = Math.hypot(f.speed, f.climb ?? 0);
  const energy = 0.5 * mass * speed * speed;
  const out = { energy, blast: fuelBlast(spec), impact: null, explosion: null };
  if (hit.kind === 'building' && hit.building) {
    out.impact = impactAt(hit.point, energy, { kind: 'impact', dir, normal: [-dir[0], -dir[1]], radius: Math.max(2.4, spec.span * 0.2), width: Math.min(spec.span, 18) });
  }
  const radius = Math.min(60, Math.max(8, Math.cbrt(out.blast / 4.2e6) * 14));
  out.explosion = explodeAt(hit.point, out.blast, { radius, source: 'aircraft' });
  return out;
}

/** Where the pilot ends up: a few metres back along the flight path from the impact, on open ground. */
export function thrownClear(f, hit, world) {
  const s = Math.sin(f.heading), c = Math.cos(f.heading);
  const [x0, , z0] = hit.point;
  for (let d = 5; d <= 30; d += 2.5) {
    const x = x0 - s * d, z = z0 + c * d;
    if (!world.buildingAt?.(x, z, true) && world.inBounds?.(x, z) !== false) return [x, z];
  }
  return [x0 - s * 30, z0 + c * 30];
}
