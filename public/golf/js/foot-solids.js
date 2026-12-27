// The things that stand about, solid under a walker: parked vehicles with their real bonnets, roofs and beds, aircraft
// on the ground, a broken-down motorcycle and the tee sign. roam.js stepFoot walks in the env this returns. Pure.
import { carSurfaces, carVariant, hasCarBody } from './car-body.js';
import { distToBox } from './roam-core.js';
import { VEHICLES, vehicleTrim } from './vehicle.js';

const NEAR = 8;
/** As avatar.js: something stops blocking, and carries the feet, from this far below its top. */
const EASE = 0.15;

/** Where a vehicle can be stood on, in its own space: boxes {z0, z1, half, y0, y1, stand}; null for one that cannot. */
export function vehicleSurfaces(v) {
  if (v.kind === 'heli' || !hasCarBody(v.kind)) return null;
  const id = v.trimId ?? v.id;
  return carSurfaces(carVariant(v.kind, id, v.kind === 'truck' && v.length > 11 ? 'semi' : v.variant, !!vehicleTrim(v.kind, id))); // as vehicles-view.js draws it
}

/** Highest point of `boxes` within r of (across, along), metres over the vehicle's feet, or null. */
function topOf(boxes, across, along, r, stand) {
  let top = null;
  for (const b of boxes) {
    if (stand && !b.stand) continue;
    const dz = Math.max(b.z0 - along, 0, along - b.z1), dx = Math.max(0, Math.abs(across - (b.x ?? 0)) - b.half);
    if (dz * dz + dx * dx > r * r || (r > 0 && dz * dz + dx * dx === r * r)) continue;
    // A sloping pane is as high as its highest part under the body.
    const reach = r > 0 ? Math.sqrt(r * r - dx * dx) : 0, at = (z) => b.y0 + (b.y1 - b.y0) * Math.max(0, Math.min(1, (z - b.z0) / (b.z1 - b.z0)));
    top = Math.max(top ?? -Infinity, at(b.y1 > b.y0 ? along + reach : along - reach));
  }
  return top;
}

/** @returns avatar.js Env for the walker `a`: the world, and whatever stands near it */
export function footEnv(roam, a) {
  const base = roam.env, boxes = [], bodies = [];
  // Moving cars have their own contact rules. Parked vehicles are solid on foot.
  for (const v of roam.vehicles.values()) {
    if (Math.abs(v.x - a.x) > NEAR || Math.abs(v.z - a.z) > NEAR || Math.abs(v.speed) > 0.6 || (v.kind === 'heli' && !v.landed)) continue;
    if (v.y - a.y > 2) continue;
    const s = VEHICLES[v.kind], surfaces = Math.abs(v.roll ?? 0) < 0.35 && Math.abs(v.pitch ?? 0) < 0.35 ? vehicleSurfaces(v) : null;
    if (surfaces) bodies.push({ x: v.x, y: v.y, z: v.z, fx: Math.sin(v.heading), fz: -Math.cos(v.heading), tilt: Math.tan(v.pitch ?? 0), surfaces });
    else boxes.push({ x: v.x, z: v.z, heading: v.heading, length: s.length, width: s.width, top: v.y + s.height });
  }
  const bike = roam.roadside?.footObstacle(a);
  if (bike) boxes.push(bike);
  roam.flight?.footObstacles?.(a, boxes); // river-air.js: aircraft on the ground are solid on foot
  if (roam.teePlan) {
    const [x, z] = roam.teePlan.board;
    if (Math.abs(a.x - x) < 4 && Math.abs(a.z - z) < 4) {
      const top = roam.world.heightAt(x, z) + 1.75;
      boxes.push({ x, z, heading: 0, length: .76, width: .76, top },
        { x: x + .8, z, heading: -roam.teeView.signAngle, length: .08, width: 1.43, top: top - .25 });
    }
  }
  return boxes.length || bodies.length ? withSolids(base, boxes, bodies) : base;
}

/** `base` with solid `boxes` ({x, z, heading, length, width, top}, never climbed) and vehicle `bodies` in it. */
export function withSolids(base, boxes, bodies) {
  const bodyTop = (x, z, r, stand) => {
    let top = null;
    for (const b of bodies) {
      const dx = x - b.x, dz = z - b.z, along = -(dx * b.fx + dz * b.fz), t = topOf(b.surfaces, dx * -b.fz + dz * b.fx, along, r, stand);
      if (t != null) top = Math.max(top ?? -Infinity, b.y + t - along * b.tilt);
    }
    return top;
  };
  const tall = (top, y) => top != null && !(top <= y + EASE);
  return { ...base,
    blocked: (x, z, r, y) => base.blocked(x, z, r, y) || boxes.some((v) => !(y >= v.top - EASE) && distToBox(v, x, z) < r) || tall(bodyTop(x, z, r), y),
    floorAt(x, z, y) {
      const floor = base.floorAt(x, z, y);
      if (!Number.isFinite(y)) return floor;
      const top = bodyTop(x, z, 0, true);
      return top != null && top > floor && top <= y + EASE ? top : floor;
    },
    topAt(x, z, r, y) {
      if (boxes.some((v) => distToBox(v, x, z) < r)) return Infinity;
      const under = base.topAt?.(x, z, r, y) ?? null, top = bodyTop(x, z, r);
      return top == null ? under : Math.max(top, under ?? -Infinity);
    } };
}
