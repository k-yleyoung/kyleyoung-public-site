// Garages for the homes you can own: where each one stands on its lot, its walls as collision
// outlines and its bays. Pure world queries (no DOM, no three.js), deterministic for the map.
//
// A garage is added to course.buildings as an open cover ('carport' kind, closed: true) whose
// `coverSolids` are its walls and doors, so people and cars collide with the walls through the shared
// footprint indexes (simpson-pavilions.js collisionBuildings) and drive in through an open door.
// It is added after the city view is built, so houses.js never draws it: home-garage-view.js does.
// A closed door is a solid; opening it collapses that outline into the jamb (setDoorSolid).
import { SURFACE } from './config.js';
import { pavementStations } from './pavement.js';

export const GARAGE_ID_BASE = 990_000_000;
export const WALL = 0.2;

/** Footprint w (along the doors) x d (deep), heights, doors (centre u, width, height). */
export const GARAGE_SPECS = Object.freeze({
  carport: { kind: 'carport', label: 'Carport', bays: 1, w: 3.9, d: 6.5, eave: 2.45, ridge: 2.8, doors: [], open: true },
  stall: { kind: 'stall', label: 'Reserved parking', bays: 1, w: 3.3, d: 6.0, eave: 0, ridge: 0, doors: [], open: true },
  single: { kind: 'single', label: 'Detached garage', bays: 1, w: 4.3, d: 7.0, eave: 2.65, ridge: 4.25,
    doors: [{ u: 0, w: 2.9, h: 2.2 }] },
  double: { kind: 'double', label: 'Two-car garage', bays: 2, w: 7.2, d: 7.3, eave: 2.75, ridge: 4.7,
    doors: [{ u: 0, w: 5.0, h: 2.2 }] },
  shop6: { kind: 'shop', label: 'Six-bay shop', bays: 6, w: 22.2, d: 9.2, eave: 3.9, ridge: 5.3,
    doors: [-7.3, 0, 7.3].map((u) => ({ u, w: 6.0, h: 2.75 })) },
  shop10: { kind: 'shop', label: 'Ten-bay machine shed', bays: 10, w: 36.4, d: 9.6, eave: 4.25, ridge: 5.85,
    doors: [-14.5, -7.25, 0, 7.25, 14.5].map((u) => ({ u, w: 6.2, h: 3.1 })) },
});

const TAU = Math.PI * 2;
const norm = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };

/** World point of garage-local (u along the doors, v inward from the door plane). */
export function siteToWorld(site, u, v) {
  return [site.dx + site.ax * u - site.nx * v, site.dz + site.az * u - site.nz * v];
}

/** Garage-local [u, v] of a world point. */
export function worldToSite(site, x, z) {
  const px = x - site.dx, pz = z - site.dz;
  return [px * site.ax + pz * site.az, -(px * site.nx + pz * site.nz)];
}

/** Bay i: centre and nose-in heading (vehicle.js: forward is (sin h, -cos h)). */
export function bayPose(site, i) {
  const spec = GARAGE_SPECS[site.spec];
  const pitch = site.w / spec.bays;
  const u = -site.w / 2 + pitch * (i + 0.5);
  const v = spec.open ? site.d / 2 : site.d / 2 + 0.1;
  const [x, z] = siteToWorld(site, u, v);
  return { x, z, heading: Math.atan2(-site.nx, site.nz), u, v };
}

/** Index of the bay a point stands in (inside the footprint), or -1. */
export function bayAt(site, x, z, slack = 0) {
  const [u, v] = worldToSite(site, x, z);
  if (v < -slack || v > site.d + slack || Math.abs(u) > site.w / 2 + slack) return -1;
  const spec = GARAGE_SPECS[site.spec];
  return Math.max(0, Math.min(spec.bays - 1, Math.floor((u + site.w / 2) / (site.w / spec.bays))));
}

export function insideSite(site, x, z, inset = 0) {
  const [u, v] = worldToSite(site, x, z);
  return v >= inset && v <= site.d - inset && Math.abs(u) <= site.w / 2 - inset;
}

function rect(site, u0, v0, u1, v1) {
  return [siteToWorld(site, u0, v0), siteToWorld(site, u1, v0), siteToWorld(site, u1, v1), siteToWorld(site, u0, v1)];
}

/** Collision outlines: walls (fixed) and one solid per door (open/close with setDoorSolid). */
export function siteSolids(site) {
  const spec = GARAGE_SPECS[site.spec];
  const { w, d } = site;
  const solid = (poly, part) => ({ id: site.id, kind: 'garage', part, homeGarage: site.home, poly, material: spec.kind === 'shop' ? 'metal' : 'wood' });
  if (spec.kind === 'stall') return { walls: [], doors: [] };
  if (spec.kind === 'carport') {
    const s = 0.09;
    const posts = [];
    for (const u of [-w / 2 + 0.12, w / 2 - 0.12]) for (const v of [0.15, d / 2, d - 0.15]) posts.push(solid(rect(site, u - s, v - s, u + s, v + s), 'post'));
    return { walls: posts, doors: [] };
  }
  const walls = [
    solid(rect(site, -w / 2, d - WALL, w / 2, d), 'back'),
    solid(rect(site, -w / 2, 0, -w / 2 + WALL, d), 'left'),
    solid(rect(site, w / 2 - WALL, 0, w / 2, d), 'right'),
  ];
  // Front wall between and beside the door openings.
  const cuts = spec.doors.map((o) => [o.u - o.w / 2, o.u + o.w / 2]).sort((a, b) => a[0] - b[0]);
  let at = -w / 2 + WALL;
  for (const [a, b] of cuts) {
    if (a - at > 0.05) walls.push(solid(rect(site, at, 0, a, WALL), 'front'));
    at = b;
  }
  if (w / 2 - WALL - at > 0.05) walls.push(solid(rect(site, at, 0, w / 2 - WALL, WALL), 'front'));
  const doors = spec.doors.map((o, i) => {
    const closed = rect(site, o.u - o.w / 2, 0.02, o.u + o.w / 2, WALL - 0.02);
    const j = o.u - o.w / 2 - 0.04;
    // Open: a sliver inside the left jamb, which the wall already covers.
    const open = rect(site, j - 0.02, 0.05, j, 0.07);
    const s = solid(closed.map((p) => p.slice()), 'door');
    s.door = i;
    s.closedPoly = closed;
    s.openPoly = open;
    return s;
  });
  return { walls, doors };
}

/** Open or close a door outline in place: the shared indexes keep the object and re-read its poly. */
export function setDoorSolid(solid, open) {
  const src = open ? solid.openPoly : solid.closedPoly;
  for (let i = 0; i < 4; i++) { solid.poly[i][0] = src[i][0]; solid.poly[i][1] = src[i][1]; }
  solid.open = open;
}

function houseFrame(b) {
  const xs = b.poly.map((p) => p[0]), zs = b.poly.map((p) => p[1]);
  let cx = 0, cz = 0;
  for (const [x, z] of b.poly) { cx += x; cz += z; }
  cx /= b.poly.length; cz /= b.poly.length;
  const door = Array.isArray(b.door) && b.door.every(Number.isFinite) ? b.door : null;
  let [fx, fz] = door ? norm(door[0] - cx, door[1] - cz) : [0, 1];
  if (!door) {
    // No door: the longest edge's outward normal.
    let best = 0;
    for (let i = 0; i < b.poly.length; i++) {
      const [ax, az] = b.poly[i], [bx, bz] = b.poly[(i + 1) % b.poly.length];
      const l = Math.hypot(bx - ax, bz - az);
      if (l > best) { best = l; [fx, fz] = norm(bz - az, ax - bx); if ((ax + bx) / 2 * fx + (az + bz) / 2 * fz < cx * fx + cz * fz) { fx = -fx; fz = -fz; } }
    }
  }
  const sx = -fz, sz = fx;
  let hw = 0, hd = 0;
  for (const [x, z] of b.poly) {
    hw = Math.max(hw, Math.abs((x - cx) * sx + (z - cz) * sz));
    hd = Math.max(hd, Math.abs((x - cx) * fx + (z - cz) * fz));
  }
  return { cx, cz, fx, fz, sx, sz, hw, hd, span: Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) };
}

function roadsNear(course, x, z, r) {
  return (course.roads ?? []).filter((road) => road.pts?.some(([px, pz]) => Math.abs(px - x) < r && Math.abs(pz - z) < r)
    || road.pts?.some((p, i) => i > 0 && segDist(x, z, road.pts[i - 1], p) < r));
}

function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

function roadClearance(roads, x, z) {
  let best = Infinity;
  for (const road of roads) {
    const half = (road.width ?? 7) / 2;
    for (let i = 1; i < road.pts.length; i++) best = Math.min(best, segDist(x, z, road.pts[i - 1], road.pts[i]) - half);
  }
  return best;
}

const surfaceOf = (world, x, z) => world.streetSurfaceAt?.(x, z) ?? world.surfaceAt(x, z);

/**
 * Is the garage rectangle (grown by `margin`) buildable: in bounds, off roads, water and building
 * cells, clear of footprints, yard solids, trees and other garages, and fairly level?
 */
function buildable(world, env, roads, site, margin, others) {
  const { w, d } = site;
  let lo = Infinity, hi = -Infinity;
  const step = 0.7;
  for (let u = -w / 2 - margin; u <= w / 2 + margin + 1e-6; u += step) {
    for (let v = -margin; v <= d + margin + 1e-6; v += step) {
      const [x, z] = siteToWorld(site, u, v);
      if (!world.inBounds(x, z) || env.blocked(x, z, 0.12)) return null;
      const s = surfaceOf(world, x, z);
      if (s === SURFACE.ROAD || s === SURFACE.WATER || s === SURFACE.BUILDING || s === SURFACE.OB) return null;
      if (world.waterAt(x, z)) return null;
      const y = world.heightAt(x, z);
      lo = Math.min(lo, y); hi = Math.max(hi, y);
      if (hi - lo > 1.0) return null;
      for (const o of others) if (insideSite(o, x, z, -1.2)) return null;
    }
  }
  for (const [u, v] of [[-w / 2, 0], [w / 2, 0], [-w / 2, d], [w / 2, d], [0, d / 2]]) {
    const [x, z] = siteToWorld(site, u, v);
    if (roadClearance(roads, x, z) < 2.6) return null;
  }
  return { lo, hi };
}

/** A straight drive from the door out to a road or paved surface; returns its length or null. */
function driveOut(world, env, site, spec, maxLength) {
  const half = Math.max(1.4, Math.min(3.2, Math.max(...spec.doors.map((o) => o.w), 2.6) / 2));
  const doorU = spec.doors.length ? spec.doors.map((o) => o.u) : [0];
  for (let v = -0.6; v >= -maxLength; v -= 0.7) {
    let paved = 0, blocked = false;
    for (const u0 of doorU) {
      for (const du of [-half, 0, half]) {
        const [x, z] = siteToWorld(site, u0 + du, v);
        if (!world.inBounds(x, z) || env.blocked(x, z, 0.25)) { blocked = true; break; }
        const s = surfaceOf(world, x, z);
        if (s === SURFACE.WATER || s === SURFACE.BUILDING || world.waterAt(x, z)) { blocked = true; break; }
        if (s === SURFACE.ROAD || s === SURFACE.PATH) paved++;
      }
      if (blocked) break;
    }
    if (blocked) return null;
    if (paved >= Math.max(2, doorU.length * 2) && v < -2.5) return -v;
  }
  return null;
}

// n: unit normal out of the door; a = (-nz, nx) runs along the door wall; d: the door-plane centre.
function candidate(spec, cx, cz, nx, nz, score, why) {
  return { cx, cz, nx, nz, ax: -nz, az: nx, dx: cx + nx * spec.d / 2, dz: cz + nz * spec.d / 2, w: spec.w, d: spec.d, score, why };
}

/**
 * Where a garage of `specName` stands for house `b`, or null. `others` are sites already placed.
 * Prefers the end of the mapped driveway, then the yard beside or behind the house with a straight
 * drive out to the street.
 */
export function garageSite(world, env, b, specName, others = [], hint = null) {
  const spec = GARAGE_SPECS[specName];
  if (!spec || !Array.isArray(b?.poly) || b.poly.length < 3) return null;
  const f = houseFrame(b);
  const roads = roadsNear(world.course, f.cx, f.cz, 90 + spec.w);
  const tries = [];
  for (const drive of b.driveways ?? (b.driveway ? [b.driveway] : [])) {
    const st = pavementStations(drive, 2.4);
    if (st.length < 2) continue;
    const end = st.at(-1), prev = st[Math.max(0, st.length - 4)];
    const [gx, gz] = norm(end.x - prev.x, end.z - prev.z);
    for (const ahead of [0.4, 1.5, 3, 4.5, 6]) {
      for (const side of [0, -1.2, 1.2, -2.4, 2.4]) {
        const ox = end.x + gx * (ahead + spec.d / 2) - gz * side, oz = end.z + gz * (ahead + spec.d / 2) + gx * side;
        tries.push(candidate(spec, ox, oz, -gx, -gz, ahead + Math.abs(side), 'driveway'));
      }
    }
  }
  // Beside the house, door facing the street (front), set back from the front wall.
  const lateral = f.hw + spec.w / 2 + 1.6;
  for (const side of [1, -1]) {
    for (let back = -f.hd + spec.d / 2 + 2; back <= f.hd + spec.d + 16; back += 2) {
      for (const extra of [0, 1.5, 3, 5]) {
        const ox = f.cx + f.sx * side * (lateral + extra) - f.fx * back;
        const oz = f.cz + f.sz * side * (lateral + extra) - f.fz * back;
        tries.push(candidate(spec, ox, oz, f.fx, f.fz, 6 + Math.abs(back) * 0.35 + extra, 'side'));
      }
    }
  }
  // Behind the house, door to the side street or alley either way.
  for (let back = f.hd + spec.d / 2 + 2.5; back <= f.hd + spec.d + 22; back += 2.5) {
    for (const off of [0, -4, 4, -8, 8]) {
      const ox = f.cx - f.fx * back + f.sx * off, oz = f.cz - f.fz * back + f.sz * off;
      for (const [nx, nz, pen] of [[-f.fx, -f.fz, 4], [f.sx, f.sz, 6], [-f.sx, -f.sz, 6]]) {
        tries.push(candidate(spec, ox, oz, nx, nz, 10 + back * 0.3 + Math.abs(off) * 0.2 + pen, 'back'));
      }
    }
  }
  // A remembered spot (home-listings.js) is tried first, so the usual case checks one rectangle.
  if (Array.isArray(hint) && hint.length >= 4 && hint.every(Number.isFinite)) {
    const [hx, hz] = norm(hint[2], hint[3]);
    tries.push(candidate(spec, hint[0], hint[1], hx, hz, -1, 'hint'));
  }
  tries.sort((a, b2) => a.score - b2.score);
  const maxDrive = spec.kind === 'shop' ? 70 : 42;
  for (const t of tries) {
    const site = { ...t, spec: specName };
    const level = buildable(world, env, roads, site, spec.open ? 0.3 : 0.6, others);
    if (!level) continue;
    // The house itself must not be within the garage or its apron.
    const drive = spec.kind === 'stall' ? 0 : driveOut(world, env, site, spec, maxDrive);
    if (drive == null) continue;
    return { ...site, floor: level.hi + 0.04, ground: level.lo, drive, house: b.id };
  }
  return null;
}

/** The open-cover building that carries a site's collision outlines. */
export function siteBuilding(site, index) {
  const spec = GARAGE_SPECS[site.spec];
  const id = GARAGE_ID_BASE + index;
  site.id = id;
  const { walls, doors } = siteSolids(site);
  site.walls = walls;
  site.doorSolids = doors;
  for (const s of [...walls, ...doors]) s.id = id;
  return {
    id, kind: 'carport', closed: true, door: null, homeGarage: site.home,
    poly: rect(site, -site.w / 2, 0, site.w / 2, site.d), height: spec.eave || 0.1, ridge: spec.ridge || 0.1,
    roofParts: spec.eave ? [{ datum: site.floor }] : undefined,
    coverSolids: [...walls, ...doors],
  };
}

export function headingTo(nx, nz) {
  const h = Math.atan2(-nx, nz);
  return h - TAU * Math.floor((h + Math.PI) / TAU);
}
