// Crashes and hand-flown touchdowns for the flyable aircraft. Low over the town the cruise altitude is height above
// the ground (airshow-pilot.js), so a pilot can fly into a building or the ground: crashProbe finds what the plane met
// after a flight step, brushWith the trees, bridges and wingtips on the ground that hurt it without always ending the
// flight, and crashLoads turns the meeting into the shared damage API's blows (destruct-state.js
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

const PROBES = [['nose', 0, 0, 0], ['left wing', 0, 0, 0], ['right wing', 0, 0, 0], ['belly', 0, 0, 0.2], ['tail', 0, 0, 0]];
/** Where the parts that meet things are, as the aircraft lies in the air: [name, x, z, metres above the wheels]. */
function reach(f, spec) {
  const sh = Math.sin(f.heading), ch = Math.cos(f.heading), sp = Math.sin(f.pitch ?? 0), cp = Math.cos(f.pitch ?? 0), sb = Math.sin(f.bank ?? 0), cb = Math.cos(f.bank ?? 0);
  const L = spec.span * 0.42, W = spec.span * 0.48, wing = spec.height * (spec.prop ? 1.3 : 0.7), fin = spec.height * 1.85;
  const [nose, left, right, belly, tail] = PROBES;
  const set = (p, a, r, u) => { // a ahead, r to the right, u up, in the aircraft's own frame
    p[1] = f.x + a * sh * cp + r * (ch * cb + sh * sp * sb) + u * (ch * sb - sh * sp * cb);
    p[2] = f.z - a * ch * cp + r * (sh * cb - ch * sp * sb) + u * (sh * sb + ch * sp * cb);
    p[3] = a * sp - r * cp * sb + u * cp * cb;
  };
  set(nose, L, 0, 0.3); set(left, 0, -W, wing); set(right, 0, W, wing); set(tail, -L * 0.95, 0, fin);
  belly[1] = f.x; belly[2] = f.z;
  return PROBES;
}

/**
 * Low down, what the aircraft brushes: a bridge or a water tower ends the flight ({crash}); the top of a tree or a
 * wingtip on the ground takes a part's share ({part: 'left' | 'right' | 'nose', amount, at, tree}); deep in a crown or
 * down among the trunks is a crash too. Null when nothing is touched. `last`: the tree already met.
 */
export function brushWith(f, spec, world, groundAt, last = -1) {
  if (f.phase !== 'cruise' || f.altitude > 60) return null;
  const wheels = fieldLevel(f, groundAt) + f.altitude, probes = reach(f, spec), size = spec.span * 0.48;
  for (const [part, x, z, up] of probes) {
    const y = wheels + up;
    const over = world.bridgeCeilingAt?.(x, z, wheels + 0.2); // under a deck: a fin or a wing that stands higher than it does not go through
    if ((over != null && y > over) || world.bridgeSolidAt?.(x, y, z)) return { crash: { kind: 'bridge', point: [x, y, z], parts: [part] } };
    if (part.endsWith('wing') && f.altitude > 0.05 && y < world.terrainHeightAt(x, z) - 0.05) {
      const deep = Math.abs(f.bank);
      if (deep > 0.75) return { crash: { kind: 'ground', point: [x, y + 0.3, z], parts: [part] } };
      return { part: part.startsWith('left') ? 'left' : 'right', amount: 0.22 + deep * 0.5, at: [x, y, z], tree: -1 };
    }
  }
  for (const t of world.course?.waterTowers ?? []) {
    const d = Math.hypot(f.x - t.center[0], f.z - t.center[1]), h = wheels - t.datum;
    if (d < size + 9 && h < 50 && d < (h > 36 ? 7.5 + size * 0.6 : 2.6 + size * 0.6)) return { crash: { kind: 'tower', point: [t.center[0], wheels, t.center[1]], parts: ['wing'] } };
  }
  const trees = world.trees;
  if (!trees?.length || f.altitude > 34) return null;
  const s = Math.sin(f.heading), c = Math.cos(f.heading), L = (spec.size ?? spec.span) * 0.42, wing = spec.height * (spec.prop ? 1.3 : 0.7), tilt = Math.tan(clampBank(f.bank ?? 0));
  for (const n of world.treesNear(f.x, f.z, Math.max(L, size) + 5)) {
    if (n === last) continue;
    const dx = trees[n * 5] - f.x, dz = trees[n * 5 + 1] - f.z, tall = trees[n * 5 + 2], crown = trees[n * 5 + 3] * 0.7;
    const ahead = dx * s - dz * c, right = dx * c + dz * s, body = Math.abs(right) < crown + 0.7;
    if (Math.abs(right) > size * Math.cos(f.bank ?? 0) + crown || Math.abs(ahead) > (body ? L : 1.5) + crown) continue;
    const base = world.terrainHeightAt(trees[n * 5], trees[n * 5 + 1]), y = wheels + (body ? 0.3 : wing - right * tilt), deep = (base + tall - y) / tall;
    if (deep <= 0.03) continue;
    // a crown narrows toward its top; low down only the trunk is in the way
    const wide = deep < 0.75 ? crown * Math.min(1, 0.35 + deep * 1.3) : 0.35;
    if (Math.abs(right) > size + wide || (body && Math.abs(right) > wide + 0.7) || Math.abs(ahead) > (body ? L : 1.5) + wide) continue;
    const at = [trees[n * 5], Math.max(base + 1, y), trees[n * 5 + 1]];
    if (body && deep > 0.3) return { crash: { kind: 'tree', point: at, parts: ['nose'] } };
    if (body) return { part: 'nose', amount: 0.2 + deep, at, tree: n };
    return { part: right > 0 ? 'right' : 'left', amount: 0.16 + deep * 0.75 * (1.25 - Math.min(1, Math.abs(right) / size)), at, tree: n };
  }
  return null;
}
const clampBank = (b) => Math.max(-1.2, Math.min(1.2, b));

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
  reach(f, spec);
  const probes = PROBES;
  let hit = null;
  for (const [part, x, z, up] of probes) {
    const roof = roofAt(world, x, z, groundAt);
    if (part === 'tail' || !roof || wheels + up >= roof.top - 0.15) continue;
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
