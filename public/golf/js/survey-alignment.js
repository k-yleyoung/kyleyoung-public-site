import { fitCedarPond } from './cedar-pond.js';
import { fitLandWater } from './land-water.js';
import { bankStreets } from './street-bridges.js';
import { freightIds, freightTrailers } from './edgerton-freight.js';
// A geographically registered outline drives rendering, surface codes and collision.
// Restrict the overlay to the assembled atlas. The original and partial game maps
// still load independently for golf, rooms and earlier survey comparisons.
import { edgertonCornerShell, edgertonPhotoIds } from './edgerton-photo-homes.js';
import { martinHerrimanPhotoIds } from './martin-herriman-photo-homes.js';
import { herrimanTrailer, herrimanEastGarage, herrimanEastShed, herrimanBungalowIds } from './herriman-bungalows.js';
import { herrimanCenter, herrimanCottages, herrimanPhotoIds } from './herriman-photo-homes.js';
import { hillPhotoIds } from './hill-photo-homes.js';
import { ryanCover, ryanCottage, ryanShed, ryanPhotoIds } from './ryan-photo-fronts.js';
import { thompsonShop } from './thompson-bend.js';
import { thirdWestPhotoIds } from './third-west-photo-homes.js';
import { brunswickGarage, brunswickSideGarage, brunswickPhotoIds } from './brunswick-photo-homes.js';
import { clayCarport, turnerMobile } from './third-street-fronts.js';
import { collierGarage } from './paul-photo-homes.js';
import { thirdStreetGarage } from './east-side-fronts.js';
import { cityFootprints } from './city-footprints.js';
import { SURFACE, groundCopy } from './config.js';
import { eachInside, rowCrossings } from './polygon-rows.js';
import { boxOf } from './box-grid.js';

function building(row, source) {
  const [key, kind, front, height, ridge, roof, tint, measured, poly, box] = row;
  const id = Math.abs(key);
  const style = { ...source?.style, roof };
  if (tint) style.roofColour = tint;
  const b = { ...source, id, poly, kind, front, height, ridge, roof, style,
    src: 'usa_structures', name: source?.name ?? '',
    alignment: measured ? 'lidar' : 'orthophoto',
    storeys: height > 5.25 && kind === 'house' ? 2 : 1 };
  // A previously fitted ridge is in a different coordinate frame. Use the
  // new fitted box for rectangular roofs and the outline solver for wings.
  delete b.roofParts;
  if (box) {
    const [x, z, w, d, angle, datum] = box;
    b.roofParts = [{ c: [x, z], w, d, angle, eave: height, ridge, type: roof,
      ridgeDir: roof === 'flat' ? null : angle, ...(datum == null ? {} : { datum }) }];
  }
  if (kind === 'industrial') {
    const storage = [823004331,823001474,823002658,823004367].includes(id);
    b.workshop = { model: storage ? 'storage' : 'shop', baySide: null };
    Object.assign(style,{ form:'commercial', wall:'metal', roofMaterial:'metal',
      wallColour:['#c4c7bd','#cfc8b7','#b7b8b8'][id % 3],
      trim:['#445854','#574842','#3f5262'][id % 3] });
  }
  return b;
}

function rasterize(poly, grid, visit) {
  const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
  const { cell, x0, z0, w, h } = grid;
  const left = Math.max(0, Math.floor((Math.min(...xs) - x0) / cell));
  const top = Math.max(0, Math.floor((Math.min(...zs) - z0) / cell));
  const right = Math.min(w, Math.ceil((Math.max(...xs) - x0) / cell));
  const bottom = Math.min(h, Math.ceil((Math.max(...zs) - z0) / cell));
  const crossings = [];
  for (let j = top; j < bottom; ++j) {
    eachInside(rowCrossings(poly, z0 + (j + .5) * cell, crossings), x0, cell, left, right, i => visit(j * w + i));
  }
}

// In the 2026 views, three separate gables and two strips of grass
// replace a single garage in the older roof overlay. Only split that
// exact generated footprint, and never cover a newer neighbouring lot.
function separateHerriman(b, buildings, byId) {
  if (b.id !== 823000990 || b.alignment !== 'orthophoto' || b.poly.length !== 4) return null;
  const ring = [[590.89,1970.35],[590.78,1979.37],[576.99,1979.2],[577.1,1970.18]];
  if (!b.poly.every(([x,z],i) => x === ring[i][0] && z === ring[i][1])) return null;
  const center = herrimanCenter(b);
  if (!center) return null;
  const row = [{ ...center, alignment:'street-reference' }, ...herrimanCottages()];
  for (const item of row) {
    const [[l,n],,[r,s]] = item.poly;
    if (byId.has(item.id) || buildings.some(({poly}) =>
      !poly.every(([x]) => x < l) && !poly.every(([x]) => x > r) &&
      !poly.every(([,z]) => z < n) && !poly.every(([,z]) => z > s))) return null;
  }
  return row;
}

// A dock trailer can sit inside the bounding box of a stepped warehouse.
// A rectangle intersects an outline if it sits inside the polygon or a
// boundary edge crosses the rectangle. Check each edge's separating axes.
function overlapsLot(poly, west, north, east, south, contains) {
  const [left, top, right, bottom] = boxOf(poly);
  if (right < west || left > east || bottom < north || top > south) return false;
  if (contains(west,north,poly)) return true;
  const w = east-west, d = south-north;
  return poly.some(([x,z],i) => {
    const [u,v] = poly[(i+1)%poly.length];
    if (Math.max(x,u)<west || Math.min(x,u)>east || Math.max(z,v)<north || Math.min(z,v)>south) return false;
    const dx = u-x, dz = v-z;
    const cross = dx*(north+south-2*z)-dz*(west+east-2*x);
    return Math.abs(cross) <= Math.abs(dx)*d+Math.abs(dz)*w;
  });
}

export function alignSurvey(course, land, contains, heights) {
  if (!course.outerEastAtlas || !course.outerSouthAtlas || !course.outerWestAtlas
    || course.origin?.e !== 452450 || course.origin.n !== 4406715 || course.origin.zone !== 15) return;
  extendSouthMitchell(course, land, contains, heights);
  fitCedarPond(course, land, contains, heights);
  fitLandWater(course, land, contains, heights);
  bankStreets(course, heights); // street-bridges.js (roads agent): the ramps of the West Polk bridge
  const byId = new Map(course.buildings.map((b,i) => [b.id,i]));
  const next = [], old = [];
  for (const row of cityFootprints) {
    const id = row[0], index = byId.get(Math.abs(id));
    const b = course.buildings[index];
    if (id < 0) {
      // A footprint the map corrections removed as demolished stays removed
      // when the survey is resolved again (map-corrections.js vacatedLots).
      if (b || course.vacatedLots?.some(lot => lot.id === -id)) continue;
      const original = building(row);
      const cottages = separateHerriman(original, course.buildings, byId);
      if (cottages) old.push(original);
      for (const extra of cottages ?? [original]) {
        byId.set(extra.id,course.buildings.length);
        course.buildings.push(extra);
        if (extra.kind !== 'carport') next.push(extra);
      }
    } else if (b && !b.alignment && !b.door && !b.fit && !b.venue && !b.frontage && !b.workshop) {
      old.push(b);
      const rebuilt = building(row, b);
      course.buildings[index] = rebuilt;
      next.push(rebuilt);
    }
  }
  // The mobile homes' open decks and the covered corner porch were
  // included in the older footprints. Only enclosed space blocks travel.
  for (const id of [640794988, 1042226868, 550319375]) {
    const i = byId.get(id);
    if (i == null) continue;
    const current = course.buildings[i];
    const revised = herrimanTrailer(current) ?? edgertonCornerShell(current);
    if (!revised) continue;
    old.push(current);
    course.buildings[i] = revised;
    next.push(revised);
  }
  // Register photo-only buildings with the land and collision masks.
  // Require the same neighbouring outline and defer to newer footprints.
  for (const [anchor, ax, az, create] of [
    ...freightTrailers,
    [189, 125.4, -563.3, thompsonShop],
    [713129613, 765.42, 1959.57, herrimanEastGarage],
    [1042226868, 790.1, 2002.8, herrimanEastShed],
    [1053647822, 1265.8, 2152, thirdStreetGarage],
    [619297124, 1289.1, 1918.5, collierGarage],
    [313343327, 1168.6, 2038, turnerMobile],
    [149361849, 1185.6, 2013, clayCarport],
    [293071901, 609.53, 2193.22, ryanShed],
    [293071901, 589.54, 2159.28, ryanCover],
    [254087560, 631.3, 2197.5, ryanCottage],
    [141086217, 736.6, 2224.9, brunswickGarage],
    [1073780494, 759.3, 2247.8, brunswickSideGarage],
  ]) {
    const parent = course.buildings[byId.get(anchor)];
    if (!parent?.poly?.some(([x, z]) => Math.hypot(x - ax, z - az) < 1)) continue;
    const extra = create();
    if (byId.has(extra.id)) continue;
    const [[west, north], , [east, south]] = extra.poly;
    const occupied = course.buildings.some(({poly}) => overlapsLot(poly,west,north,east,south,contains));
    if (!occupied) {
      course.buildings.push(extra);
      if (extra.kind !== 'carport') next.push(extra);
    }
  }
  // A point vacated by one footprint can belong to another, so repaint last.
  for (const b of old) rasterize(b.poly, course.surface, i => {
    if (land[i] === SURFACE.BUILDING) land[i] = SURFACE.ROUGH;
  });
  for (const b of next) rasterize(b.poly, course.surface, i => {
    if (land[i] === SURFACE.ROUGH || land[i] === SURFACE.PATH) land[i] = SURFACE.BUILDING;
  });
}

const refreshedLots = new Set([...freightIds, ...edgertonPhotoIds, ...martinHerrimanPhotoIds, ...herrimanBungalowIds,
  ...hillPhotoIds, ...herrimanPhotoIds, ...ryanPhotoIds, ...brunswickPhotoIds, ...thirdWestPhotoIds,
  577088407, 410061787, // Cooper Street, photo 4573: clear the old wall across the twin gravel tracks.
  729, 960, // Stale building cells west of the fitted garage walls block the Oak and Edgewood approaches.
  366739833, 203597851, 810003043, 810003045, 810003056, 810003057]);

// The old surface grid can retain entire demolished buildings or thin
// strips of a realigned footprint across a photographed drive. Reconcile
// their surroundings with the final outlines, including neighbouring lots.
// Filter to the updated blocks. Never erase roads, paving or water.
export function reconcileSurveyLots(course, grid, land, contains, owned = false) {
  if (!grid || !land || !course.buildings) return land;
  const blocks = course.buildings.filter(b => refreshedLots.has(b.id) && b.fit?.streetReference);
  const bounds = ({poly}) => {
    let l = Infinity, n = Infinity, r = -Infinity, s = -Infinity;
    for (const [x,z] of poly) {
      l = Math.min(l,x); n = Math.min(n,z); r = Math.max(r,x); s = Math.max(s,z);
    }
    return [l,n,r,s];
  };
  const redrawn = new Map((course.redrawnLots ?? []).map(lot => [lot.id, lot.from]));
  const moved = [...redrawn.values()].filter(Boolean).map(poly => ({ poly }));
  const regions = [...(course.vacatedLots ?? []), ...moved, ...blocks].map(bounds).filter(([l,n,r,s]) =>
    r+2 > grid.x0 && s+2 > grid.z0 && l-2 < grid.x0+grid.w*grid.cell && n-2 < grid.z0+grid.h*grid.cell);
  if (!regions.length && !redrawn.size) return land;
  // The buildings by the 64 m squares they reach into: a region asks its own few, not the whole town.
  const cells = new Map(), size = 64, key = (i,j) => i*100003+j;
  for (const b of course.buildings) {
    const row = { poly:b.poly, box:bounds(b) }, [l,n,r,s] = row.box;
    for (let i=Math.floor(l/size); i<=Math.floor(r/size); i++) for (let j=Math.floor(n/size); j<=Math.floor(s/size); j++) {
      const list = cells.get(key(i,j));
      if (list) list.push(row); else cells.set(key(i,j),[row]);
    }
  }
  let result = land;
  for (const [l,n,r,s] of regions) {
    const x0=l-2, x1=r+2, z0=n-2, z1=s+2;
    const near = new Set();
    for (let i=Math.floor(x0/size); i<=Math.floor(x1/size); i++) for (let j=Math.floor(z0/size); j<=Math.floor(z1/size); j++)
      for (const row of cells.get(key(i,j)) ?? []) near.add(row);
    const neighbours = [...near].filter(({box}) => box[0]<=x1 && box[2]>=x0 && box[1]<=z1 && box[3]>=z0);
    rasterize([[x0,z0],[x1,z0],[x1,z1],[x0,z1]], grid, i => {
      if (result[i] !== SURFACE.BUILDING) return;
      const x = grid.x0 + (i % grid.w + .5) * grid.cell;
      const z = grid.z0 + (Math.floor(i / grid.w) + .5) * grid.cell;
      if (neighbours.some(b => contains(x,z,b.poly))) return;
      if (!owned && result === land) result = groundCopy(land);
      result[i] = SURFACE.ROUGH;
    });
  }
  // Enclosed buildings the photo passes moved or added; open covers stay walkable.
  for (const b of course.buildings) {
    if (!redrawn.has(b.id) || b.kind === 'carport' || b.kind === 'pavilion') continue;
    rasterize(b.poly, grid, i => {
      if (result[i] !== SURFACE.ROUGH && result[i] !== SURFACE.PATH) return;
      if (!owned && result === land) result = groundCopy(land);
      result[i] = SURFACE.BUILDING;
    });
  }
  return result;
}

// Remove only false trunks enclosed by a new wall. Keep the source slots for
// remaining crown and foliage lookups, including the independent photo fits.
export function clearRoofReturns(world, vegetation) {
  if (!world.course.outerEastAtlas) return vegetation;
  const { trees, treeSourceIds } = vegetation;
  let offset = 0;
  for (let i = 0; i < trees.length; i += 5) {
    const b = world.buildingAt(trees[i],trees[i+1]);
    if (b?.alignment && trees[i+2] <= b.ridge + 1.55) continue;
    if (offset !== i) {
      trees.copyWithin(offset,i,i+5);
      if (treeSourceIds) treeSourceIds[offset/5] = treeSourceIds[i/5];
    }
    offset += 5;
  }
  if (offset === trees.length) return vegetation;
  return { trees: trees.subarray(0,offset), treeSourceIds: treeSourceIds?.subarray(0,offset/5) };
}

// The old clipped endpoint stops at the downtown tile boundary. Continue the
// same road to the last photographed row, keeping the US 36 junction index.
// Points and drive flares are traced in outer-south imagery. The pale track
// south of the culvert has a different finish from the asphalt to its north.
function extendSouthMitchell(course, land, contains, heights) {
  const end = course.bounds.maxZ;
  if (end !== 4756 || course.outerSouthAtlas.seam !== 4304) return;
  const index = course.roads.findIndex(r => r.id === 18570730 && r.b === -1
    && r.pts.at(-1)[0] === 1355.8 && r.pts.at(-1)[1] === 4304);
  if (index < 0) return;
  const road = course.roads[index];
  const tail = [[1353.9,4318],[1353.3,4345],[1352.5,4404],[1352.8,4454],
    [1353.1,4474],[1353.6,4504],[1354.5,4554],[1355.7,4604],[1357.4,4654],
    [1358.8,4704],[1360.1,end]];
  course.roads[index] = { ...road, pts: road.pts.concat(tail),
    surfaceChanges: [{ at: road.pts.length + 4, surface: 'gravel' }] };
  const line = [road.pts.at(-1), ...tail];
  // The 2 m DEM blends the narrow carriageway into the drainage ditches.
  // Interpolate each row at its centre and grade just the shoulder and lane
  // on the new side of the seam. Both wheels and terrain use this heightfield.
  if (heights) {
    const g = course.height.outer;
    let segment = 1;
    for (let z = line[0][1] + g.cell; z <= end; z += g.cell) {
      while (line[segment][1] < z) segment++;
      const [u,v] = line[segment-1], [a,b] = line[segment];
      const mid = (u + (a-u)*(z-v)/(b-v) - g.x0) / g.cell;
      const lo = Math.floor(mid);
      const row = g.offset + ((z-g.z0)/g.cell) * g.w;
      const level = heights[row+lo] * (1-(mid-lo)) + heights[row+lo+1] * (mid-lo);
      for (let col = lo-3; col <= lo+4; col++) {
        const distance = Math.abs(col-mid) * g.cell;
        const mix = Math.min(1, Math.max(0,(6.3-distance)/1.5));
        const drop = Math.max(0,distance-1) * .014 / course.height.scale;
        heights[row+col] = Math.round(heights[row+col]*(1-mix) + (level-drop)*mix);
      }
    }
  }
  const edge = side => line.map(([x,z]) => [x + side * road.width / 2,z]);
  rasterize([...edge(-1), ...edge(1).reverse()], course.surface, i => {
    if (land[i] === SURFACE.ROUGH || land[i] === SURFACE.PATH) land[i] = SURFACE.ROAD;
  });
  const driveways = [
    [[1357.7,4309],[1360.6,4316],[1366,4320],[1394,4320],[1394,4327],[1365,4326],[1359,4329],[1357,4333]],
    [[1356,4388],[1360,4394],[1367,4396],[1393,4396],[1393,4404],[1363,4402],[1359,4404],[1356,4407]],
    [[1351.5,4561],[1347,4569],[1340,4571],[1317,4571],[1317,4587],[1341,4578],[1347,4577],[1352,4581]],
    [[1353.4,4640],[1348,4647],[1342,4648],[1337,4647],[1316,4635],[1316,4649],[1339,4652],[1349,4654],[1354,4659]],
    [[1354,4662],[1342,4671],[1316,4683],[1316,4689],[1343,4676],[1355,4671]],
  ].map(poly => ({ poly, material: 'gravel', driveable: true, colour: '#c4bcad' }));
  course.features = { ...course.features,
    surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...driveways] };
}
