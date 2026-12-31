import { nightFront } from './night-front.js';
import { buildClubExterior } from './golf-club-exterior.js';
import { buildSeasonsFront } from './seasons-front.js';
import { buildRollerFront } from './roller-front.js';
// Detailed buildings: houses and other kinds built from a footprint plus a style in the shared
// vocabulary (docs/superpowers/plans/open-world-style-contract.md). Everything is merged into a few
// big geometries that one procedural material draws: brick, siding, stone, glass and roofing are
// patterns in the shader, chosen per vertex by `aMat`; colours are vertex colours.
import * as THREE from 'three';
import { STREET_REFLECTION_GLSL } from './street-reflections.js';
import { PAVING_GLSL } from './surface-material.js';
import { PAVED_BASE_GLSL } from './paving-colours.js';
import { LINE_FRAGMENT_GLSL, LINE_VERTEX_GLSL } from './painted-lines.js';
import { MAT_FACADE_GLSL, matFacadeDefines, matFacadeUniforms } from './mat-facade.js';
import { CANOPY_SHADOW_GLSL } from './canopy-shadows.js';
import { patioChair } from './dale-yard.js';
import { daleRecess, daleTrim } from './dale-drive.js';
import { furnishPavilion } from './simpson-pavilions.js';
import { ATMOSPHERE_GLSL, NOISE_GLSL, SKY, sunDirection } from './terrain.js';
import { WALL_LIGHT_GLSL } from './photo-light.js';
import { HEADLIGHT_GLSL } from './headlight-shader.js';
import { STREET_LIGHT_GLSL } from './street-lights.js';
import { pawnFront } from './pawn-front.js';
import { storefrontFor } from './storefronts.js';
import { buildCherryExchange } from './cherry-exchange.js';
import { buildSchoolExterior } from './high-school-campus.js';
import { buildCherryFirstChristianExterior, isCherryFirstChristian } from './cherry-first-christian.js';
import { buildSupercenter, isSupercenter } from './retail-frontage.js';
import { washingtonSite } from './washington-district.js';
import { buildLocustVictorian } from './locust-victorian.js';
import { buildWashingtonFront } from './washington-fronts.js';
import { buildSpringhillLaundry } from './springhill-laundry-frontage.js';
import { buildBarnabasHome } from './barnabas-home.js';
import { COURTHOUSE_ID, COURTHOUSE_STONE, buildCourthouseFacade, buildCourthouseSilhouette } from './courthouse-landmark.js';
import { unsurveyed, localFinish, lotSeed, landingHeight, porchGuard, porchPier, stormDoor, meter } from './residential-carpentry.js';
import { finishYard } from './neighborhood-yards.js';
import { buildIndustrialSite, drawStreetGroups } from './industrial-road.js';
import { buildGreenSite } from './green-street.js';
import { workshopCourt, workshopWall } from './workshop-walls.js';
import { serviceFront } from './service-venue-fronts.js';
import { finish } from './stream-work.js';
import { LAP_CLASS_STEP, lapClass } from './siding-courses.js';
import { buildingWear } from './mat-condition.js';
import { BLENDED_BRICK_IDS } from './brick-blends.js';
import { SERVICE_TRIANGLES, drawServiceEntry, serviceEntry } from './service-drops.js';

// ---------- materials (aMat codes) ----------

export const MAT = Object.freeze({
  PLAIN: 0, BRICK: 1, SIDING: 2, STONE: 3, STUCCO: 4, METAL: 5, BLOCK: 6, WOOD: 7, SHINGLE: 8, GLASS: 9,
  GARAGE: 10, DOOR: 11, CONCRETE: 12, METALROOF: 13, MEMBRANE: 15, GARAGEWIN: 16, TILE: 17, FLAG: 18, LEAF: 19,
  VARIEGATED_BRICK: 20, DRIVE_SLAB: 21, ASPHALT: 22, GRAVEL: 23, WALK_SLAB: 24, PAVED: 25, PARKING_PAINT: 26, SECTIONAL_GARAGE: 27, BARK: 28, WEATHERED_CONCRETE: 29,
  STREET_LAMP: 30, GLOBE_LAMP: 31, LOUVER: 32, PORCH_LAMP: 33, FASCIA: 34, MULCH: 35, LATTICE: 36, ROLL_UP: 37, NEON: 38, BLENDED_BRICK: 39,
});
const WALL_MAT = { brick: MAT.BRICK, 'variegated-brick': MAT.BLENDED_BRICK, siding: MAT.SIDING, stone: MAT.STONE,
  stucco: MAT.STUCCO, 'weathered-concrete': MAT.WEATHERED_CONCRETE, metal: MAT.METAL, block: MAT.BLOCK, wood: MAT.WOOD };
const ROOF_MAT = { shingle: MAT.SHINGLE, tile: MAT.TILE, metal: MAT.METALROOF, membrane: MAT.MEMBRANE };
const DEFAULT_METAL_PANEL_WIDTH = 0.45;
// Nine-inch ribs of the steel sheet sold for houses, garages and sheds. The photographs give 21 to 24 cm
// between ribs on their walls and roofs. The shader's own wall sheet has 30 cm bays.
const AG_PANEL_RIB = 0.2286;
const WALL_SHEET_RIB = 0.3;
// Siding hangs this far proud of the foundation under it.
const SIDING_LIP = 0.02;
const GUTTER_OUT = 0.115;

/** Distance within which buildings get the detailed version. */
export const NEAR_DISTANCE = 220;

// ---------- small helpers ----------

export function seeded(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rng, list) => list[Math.floor(rng() * list.length) % list.length];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const isHex = (s) => typeof s === 'string' && /^#?[0-9a-f]{6}$/i.test(s);
const _c = new THREE.Color();
/** sRGB hex -> linear [r, g, b] (vertex colours are linear; the renderer outputs sRGB). */
function lin(hex, fallback = '#808080') {
  _c.set(isHex(hex) ? (hex[0] === '#' ? hex : `#${hex}`) : fallback);
  return [_c.r, _c.g, _c.b];
}
const scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

function polyArea(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) { const p = ring[i]; const q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
}

function roofSides({ u0, u1, v0, v1 }) {
  return [[0, u0, 1], [0, u1, -1], [1, v0, 1], [1, v1, -1]];
}

function clipRoofSide(ring, axis, edge, sign, outside) {
  const inside = [];
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j];
    const b = ring[i];
    const aInside = (a[axis] - edge) * sign >= 0;
    const bInside = (b[axis] - edge) * sign >= 0;
    if (aInside !== bInside) {
      const t = (edge - a[axis]) / (b[axis] - a[axis]);
      const crossing = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      inside.push(crossing);
      outside?.push(crossing);
    }
    if (bInside) inside.push(b);
    else outside?.push(b);
  }
  return inside;
}

function roofFootprintArea(ring, rect) {
  for (const [axis, edge, sign] of roofSides(rect)) ring = clipRoofSide(ring, axis, edge, sign);
  return Math.abs(polyArea(ring));
}

const insideRoofRect = ([u, v], r) => u >= r.u0 && u <= r.u1 && v >= r.v0 && v <= r.v1;

function roofOutlineTriangles(ring, holes) {
  const vectors = points => points.map(([u, v]) => new THREE.Vector2(u, v));
  const holeRings = holes.map(points => points[0]?.[0] === points.at(-1)?.[0] && points[0]?.[1] === points.at(-1)?.[1]
    ? points.slice(0, -1) : points).filter(points => points.length >= 3);
  const points = ring.concat(holeRings.flat());
  return THREE.ShapeUtils.triangulateShape(vectors(ring), holeRings.map(vectors))
    .map(indices => indices.map(index => points[index]));
}

// Subtract fitted rectangles from the triangulated footprint, keeping the uncovered wings.
function uncoveredRoof(outline, rects) {
  let pieces = outline;
  for (const rect of rects) {
    const sides = roofSides(rect);
    pieces = pieces.flatMap(piece => {
      if (piece.every(point => insideRoofRect(point, rect))) return [];
      if (sides.some(([axis, edge, sign]) => piece.every(p => (p[axis] - edge) * sign <= 0))) return [piece];
      const remainder = [];
      for (const [axis, edge, sign] of sides) {
        const outside = [];
        piece = clipRoofSide(piece, axis, edge, sign, outside);
        if (Math.abs(polyArea(outside)) > 0.002) remainder.push(outside);
      }
      return remainder;
    });
  }
  return pieces;
}

// Clip the exposed wall segments to the part of the outline that the roof fit omitted.
function omittedWalls(ring, rects) {
  return ring.flatMap((a, index) => {
    const b = ring[(index + 1) % ring.length];
    const du = b[0] - a[0], dv = b[1] - a[1];
    const length = Math.hypot(du, dv);
    if (length < 0.05) return [];
    const pointAt = t => [a[0] + du * t, a[1] + dv * t];
    const covered = rects.flatMap(rect => {
      let start = 0, end = 1;
      for (const [axis, edge, sign] of roofSides(rect)) {
        const origin = (a[axis] - edge) * sign + 0.06;
        const direction = (axis === 0 ? du : dv) * sign;
        if (Math.abs(direction) < 1e-7) {
          if (origin < 0) return [];
        } else if (direction > 0) start = Math.max(start, -origin / direction);
        else end = Math.min(end, -origin / direction);
      }
      return start < end ? [[start, end]] : [];
    }).sort(([a], [b]) => a - b);
    const segments = [];
    let end = 0;
    for (const [start, stop] of [...covered, [1, 1]]) {
      if ((start - end) * length > 0.05) segments.push([pointAt(end), pointAt(start)]);
      end = Math.max(end, stop);
    }
    return segments;
  });
}

/** Leaves out the loose strips a hand wide where a fitted roof misses the mapped outline: a shelf on the gable. */
function withoutSlivers(pieces) {
  const narrow = piece => {
    const longest = Math.max(...piece.map((p, i) => {
      const q = piece[(i + 1) % piece.length];
      return Math.hypot(q[0] - p[0], q[1] - p[1]);
    }));
    return Math.abs(polyArea(piece)) < 0.12 * longest;
  };
  const wide = pieces.filter(piece => !narrow(piece)).flat();
  return pieces.filter(piece => !narrow(piece)
    || piece.some(p => wide.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.01)));
}

function closeRoofGaps(W, ring, holes, rects, { base, eave, roofCol, roofMat, wallCol, wallMat, walls = true, compact = false }) {
  if (rects.some(rect => ring.every(point => insideRoofRect(point, rect)))) return;
  const room = compact ? FAR_HOUSE_TRIANGLE_BUDGET - W.triangles : Infinity;
  if (room < 1) return;
  const outline = roofOutlineTriangles(ring, holes);
  const gaps = uncoveredRoof(outline, rects);
  if (gaps.reduce((area, piece) => area + Math.abs(polyArea(piece)), 0) < 0.75) return;
  const edges = walls ? omittedWalls(ring, rects) : [];
  const faces = compact ? outline : withoutSlivers(gaps);
  if (faces.length + edges.length * 2 > room) return;
  const lowEave = Math.min(...rects.map(r => r.eY ?? eave));
  // The compact cap underlaps the fitted roofs. Keep it below their overhangs.
  const height = lowEave - (compact ? FAR_EAVE_OVERHANG * Math.max(0.22, ...rects.map(r => r.pitch ?? 0)) : 0) - 0.05;
  for (const piece of faces) W.face(piece.map(([u, v]) => [u, height, v]), roofCol, roofMat, piece);
  for (const [a, b] of edges) W.wall(a, b, base, height, wallCol, wallMat);
}

function inside(u, v, ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ui, vi] = ring[i];
    const [uj, vj] = ring[j];
    if ((vi > v) !== (vj > v) && u < ((uj - ui) * (v - vi)) / (vj - vi) + ui) hit = !hit;
  }
  return hit;
}

// ---------- palettes for buildings with no reference note ----------

const BRICKS = ['#8b4636', '#96513f', '#7b3d31', '#a3644b', '#8e5947', '#b27c5b', '#9d6f56', '#c29873', '#7f5444', '#a96b4f', '#6f4a3e', '#b9906c', '#7a5a48', '#a88466', '#c4a582', '#8c6c58', '#d1b48e', '#6a5040'];
const SIDINGS = ['#ebe7dc', '#dbd4c1', '#cbc3a9', '#bac1c6', '#a9b6bf', '#ded5b2', '#c4b69c', '#f2efe6', '#8f9b8d', '#d8cbab', '#9ca9b2', '#e3dcc4', '#b8a888', '#c9cfc2', '#e6d9a8'];
const ROOFS = ['#4b4b4d', '#5b5755', '#6c6661', '#3d3d3f', '#5f5149', '#717171', '#4f453d', '#686864', '#57504a'];
const DOORS = ['#7c2b27', '#2f3b31', '#3b3b3b', '#703b2d', '#f1eee5', '#20304b', '#6b5b4b', '#5b3b29', '#8a6a3c'];
const TRIMS = ['#f1efe7', '#e9e5db', '#eeeadf', '#f5f3ed', '#d9d3c5'];
const SHUTTERS = ['#2f3b31', '#2b3037', '#5b2b25', '#3b3b3b', '#20304b'];

const FORMS = ['ranch', 'raised-ranch', 'split-level', 'two-storey', 'one-and-half', 'bungalow', 'duplex', 'mobile', 'commercial', 'other'];
const MAX_HOUSE_AREA = 900;

/** What a building is drawn as, from its kind, size and style. */
export function treatmentOf(b, style) {
  const kind = b.kind || 'house';
  const area = Math.abs(polyArea(b.poly));
  if (kind === 'clubhouse') return 'clubhouse';
  if (kind === 'church') return 'church';
  if (kind === 'school') return 'school';
  if (kind === 'hospital') return area < 2200 && (b.height ?? 4) < 7.5 ? 'medical' : 'hospital';
  if (kind === 'industrial') return 'industrial';
  if (kind === 'civic') return 'civic';
  if (kind === 'carport' || kind === 'pavilion') return 'carport';
  if (kind === 'commercial') {
    const houseStyle = style?.form && style.form !== 'commercial' && style.form !== 'other';
    return houseStyle && area <= MAX_HOUSE_AREA ? 'residential' : 'commercial';
  }
  if (kind === 'garage') return 'garage';
  if (kind === 'shed') return 'shed';
  if (kind === 'apartments') return 'apartments';
  if (style?.form === 'commercial') return 'commercial';
  // A supplied house palette can also be previewed on a warehouse or
  // civic footprint. Keep the same area limit as commercial conversions
  // so we never repeat domestic trim around a full city block.
  if (area > MAX_HOUSE_AREA) return 'commercial';
  return 'residential';
}

/**
 * Complete a style: every field present, the note's own values kept. Missing styles are chosen
 * from the building id, so a building always looks the same.
 */
export function resolveStyle(b, given = b.style, { roofColourAt } = {}) {
  const rng = seeded((b.id ?? 0) + 17);
  const s = { ...b.likely?.style, ...(given && typeof given === 'object' ? given : null) }; // likely: neighbour-style.js
  const kind = b.kind || 'house';
  const area = Math.abs(polyArea(b.poly));
  const h = b.height ?? 4;
  const rise = Math.max(0, (b.ridge ?? h) - h);
  const treat = treatmentOf(b, given);
  // Neighbourhood: the older town grid lies south of the course (z grows southward); the streets
  // west and north of it are 1960s to 1980s ranch subdivisions.
  const cz = b.poly.reduce((a, p) => a + p[1], 0) / b.poly.length;
  const town = cz > 560;
  const out = {};
  const residential = treat === 'residential' || treat === 'apartments';
  // Form.
  let form = FORMS.includes(s.form) ? s.form : null;
  if (!form) {
    if (!residential) form = 'commercial';
    else if (treat === 'apartments') form = 'two-storey';
    else if (h >= 5.4) form = 'two-storey';
    else if (rise >= 3.4 && h < 4.6 && area < 260) form = 'one-and-half';
    else if (town) { const r = rng(); form = r < 0.3 && rise > 1.8 ? 'one-and-half' : r < 0.55 ? 'bungalow' : r < 0.62 && h > 4.6 ? 'two-storey' : 'ranch'; }
    else if (area < 55 && Math.abs(polyArea(b.poly)) > 0 && elongation(b.poly) > 3.2) form = 'mobile';
    else form = rng() < 0.08 ? 'raised-ranch' : 'ranch';
    // A photo-matched row that names no form keeps what was measured: no chance raised floor or steep upper storey.
    if (s.source === 'seen' && (form === 'raised-ranch' || (form === 'one-and-half' && rise < 3.4))) form = 'ranch';
  }
  out.form = form;
  out.storeys = [1, 1.5, 2].includes(s.storeys) ? s.storeys : form === 'two-storey' || form === 'raised-ranch' || form === 'split-level' ? 2 : form === 'one-and-half' ? 1.5 : 1;
  // Walls.
  const defaultWall = treat === 'industrial' ? 'metal' : treat === 'shed' ? pick(rng, ['wood', 'siding', 'metal']) : form === 'mobile' ? pick(rng, ['siding', 'metal']) :
    treat === 'commercial' ? pick(rng, ['brick', 'block', 'metal', 'stucco', 'brick']) : ['school', 'hospital', 'medical', 'church', 'civic', 'clubhouse'].includes(treat) ? 'brick' :
      rng() < (town ? 0.22 : 0.58) ? 'brick' : 'siding';
  out.wall = WALL_MAT[s.wall] != null ? s.wall : defaultWall;
  const wallPal = out.wall === 'brick' ? BRICKS : out.wall === 'stone' ? ['#9a8f80', '#b0a690', '#8c8478'] : out.wall === 'metal' ? ['#c8ccce', '#a9b2b5', '#d6d2c4', '#8c969a'] :
    out.wall === 'block' ? ['#c8c4ba', '#d4d0c6', '#b8b2a6'] : out.wall === 'stucco' ? ['#e6dfcf', '#efe9dc', '#d8ccb4'] : SIDINGS;
  out.wallColour = isHex(s.wallColour) ? s.wallColour : pick(rng, wallPal);
  if (s.wall2 === null || (given && !('wall2' in s) && false)) out.wall2 = null;
  else if (s.wall2 && typeof s.wall2 === 'object') {
    out.wall2 = { material: WALL_MAT[s.wall2.material] != null ? s.wall2.material : 'siding', colour: isHex(s.wall2.colour) ? s.wall2.colour : pick(rng, SIDINGS),
      where: ['lower', 'upper', 'gables', 'garage', 'accent'].includes(s.wall2.where) ? s.wall2.where : 'gables' };
  } else if (!given && residential && out.wall === 'brick' && rng() < 0.4) {
    out.wall2 = { material: 'siding', colour: pick(rng, SIDINGS), where: form === 'two-storey' ? pick(rng, ['upper', 'gables']) : 'gables' };
  } else if (!given && residential && out.wall === 'siding' && rng() < 0.2) {
    out.wall2 = { material: pick(rng, ['brick', 'stone']), colour: pick(rng, BRICKS), where: 'lower' };
  } else out.wall2 = null;
  out.trim = isHex(s.trim) ? s.trim : pick(rng, TRIMS);
  // Roof.
  const dataRoof = b.roof === 'flat' ? 'flat' : b.roof === 'gable' ? 'gable' : 'hip';
  let roof = ['gable', 'hip', 'flat', 'gambrel', 'mixed'].includes(s.roof) ? s.roof : null;
  if (!roof) {
    if (['commercial', 'school', 'hospital', 'civic'].includes(treat)) roof = dataRoof === 'flat' || area > 600 ? 'flat' : dataRoof;
    else if (treat === 'medical') roof = 'hip';
    else if (treat === 'church') roof = 'gable';
    else if (treat === 'clubhouse') roof = 'hip';
    else if (treat === 'industrial') roof = dataRoof === 'flat' ? 'flat' : 'gable';
    else if (form === 'mobile') roof = 'gable';
    else roof = dataRoof === 'flat' && rise < 0.3 && residential && area > 70 ? (rng() < 0.5 ? 'hip' : 'gable') : dataRoof;
  }
  out.roof = roof;
  const sampled = roofColourAt ? roofColourAt(b) : null;
  out.roofColour = isHex(s.roofColour) ? s.roofColour : roof === 'flat' ? pick(rng, ['#8a8a86', '#9a9890', '#6e6e6a']) : sampled ?? pick(rng, ROOFS);
  out.roofMaterial = ROOF_MAT[s.roofMaterial] != null ? s.roofMaterial : roof === 'flat' ? 'membrane' : treat === 'industrial' || form === 'mobile' ? 'metal' : 'shingle';
  if (Number.isFinite(s.metalPanelWidth) && s.metalPanelWidth > 0) out.metalPanelWidth = s.metalPanelWidth;
  out.ridge = ['along-street', 'toward-street', 'complex'].includes(s.ridge) ? s.ridge : null;
  out.frontGable = typeof s.frontGable === 'boolean' ? s.frontGable : residential && !given && rng() < 0.28;
  // Garage.
  const g = s.garage && typeof s.garage === 'object' ? s.garage : null;
  const houseSized = residential && area > 115 && form !== 'mobile';
  let gtype = g && ['attached', 'detached', 'carport', 'tuck-under', 'none', 'unseen'].includes(g.type) ? g.type : null;
  if (!gtype && town && residential) { const r = rng(); gtype = area > 150 && r < 0.3 ? 'attached' : r < 0.55 ? 'detached' : r < 0.7 ? 'carport' : 'none'; }
  if (!gtype) gtype = houseSized ? (form === 'raised-ranch' ? 'tuck-under' : rng() < 0.84 ? 'attached' : rng() < 0.5 ? 'carport' : 'none') : 'none';
  if (gtype === 'unseen') gtype = houseSized && g?.doors ? 'attached' : 'none';
  out.garage = {
    type: gtype,
    doors: clamp(Math.round(g?.doors ?? (gtype === 'none' ? 0 : rng() < 0.75 ? 2 : 1)), 0, 3),
    wide: typeof g?.wide === 'boolean' ? g.wide : rng() < 0.7,
    side: ['left', 'right', 'centre'].includes(g?.side) ? g.side : rng() < 0.5 ? 'left' : 'right',
    faces: ['street', 'side'].includes(g?.faces) ? g.faces : rng() < 0.85 ? 'street' : 'side',
    colour: isHex(g?.colour) ? g.colour : pick(rng, ['#edeae1', '#f1efe7', '#e3ddce', '#d7ceb9']),
    dir: Number.isFinite(g?.dir) ? g.dir : null,
  };
  if (out.garage.type !== 'none' && out.garage.doors === 0 && !g) out.garage.doors = 1;
  out.porch = ['none', 'stoop', 'portico', 'full', 'recessed'].includes(s.porch) ? s.porch :
    !residential ? 'none' : form === 'bungalow' ? 'full' : town ? (() => { const r = rng(); return r < 0.5 ? 'full' : r < 0.8 ? 'stoop' : r < 0.9 ? 'portico' : 'none'; })()
      : (() => { const r = rng(); return r < 0.5 ? 'stoop' : r < 0.66 ? 'full' : r < 0.78 ? 'portico' : 'recessed'; })();
  out.porchPosts = isHex(s.porchPosts) ? s.porchPosts : out.trim;
  out.chimney = ['none', 'brick', 'stone', 'siding'].includes(s.chimney) ? s.chimney : residential && form !== 'mobile' && rng() < 0.4 ? (out.wall === 'siding' && rng() < 0.4 ? 'siding' : 'brick') : 'none';
  out.chimneySide = ['left', 'right', 'centre'].includes(s.chimneySide) ? s.chimneySide : pick(rng, ['left', 'right', 'centre']);
  out.door = isHex(s.door) ? s.door : pick(rng, DOORS);
  out.shutters = isHex(s.shutters) ? s.shutters : s.shutters === null || given ? null : residential && rng() < 0.3 ? pick(rng, SHUTTERS) : null;
  out.windows = ['small', 'picture', 'bay', 'tall', 'mixed'].includes(s.windows) ? s.windows : treat === 'church' ? 'tall' : residential ? pick(rng, ['mixed', 'mixed', 'picture', 'small']) : 'picture';
  out.dormers = s.dormers && typeof s.dormers === 'object' ? { count: clamp(Math.round(s.dormers.count ?? 0), 0, 4), style: ['gable', 'shed', 'arched', 'hip'].includes(s.dormers.style) ? s.dormers.style : 'gable' }
    : { count: form === 'one-and-half' && s.source !== 'seen' ? 2 : 0, style: 'gable' };
  out.frontWindows = Number.isFinite(s.frontWindows) ? clamp(Math.round(s.frontWindows), 0, 10) : null;
  out.upperWindows = Number.isFinite(s.upperWindows) ? clamp(Math.round(s.upperWindows), 0, 10) : null;
  out.doorPos = ['left', 'centre', 'right'].includes(s.doorPos) ? s.doorPos : null;
  out.bay = ['none', 'left', 'centre', 'right'].includes(s.bay) ? s.bay : out.windows === 'bay' ? 'left' : 'none';
  out.columns = Number.isFinite(s.columns) ? clamp(Math.round(s.columns), 0, 8) : null;
  out.canopy = s.canopy !== false; // false: a photographed entrance without the canopy that public buildings get
  out.shrubs = ['none', 'few', 'row'].includes(s.shrubs) ? s.shrubs : residential ? pick(rng, ['none', 'few', 'few', 'row']) : 'none';
  out.details = Array.isArray(s.details) ? s.details.filter((d) => typeof d === 'string') : [];
  out.note = typeof s.note === 'string' ? s.note : '';
  out.source = s.source ?? (given ? 'seen' : 'rule');
  if (treat === 'residential' && !b.likely && unsurveyed(b) && given === b.style)
    localFinish(b, out, SHUTTERS, BRICKS);
  out.treatment = treat;
  return out;
}

function elongation(poly) {
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  const a = Math.max(...xs) - Math.min(...xs);
  const c = Math.max(...zs) - Math.min(...zs);
  return Math.max(a, c) / Math.max(0.5, Math.min(a, c));
}

// ---------- the frame: u to the right as seen from the street, v toward the street ----------

/** Dominant wall direction (radians, mod pi/2) weighted by edge length. */
function wallAngle(poly) {
  let cx = 0;
  let sx = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const dx = q[0] - p[0];
    const dz = q[1] - p[1];
    const l = Math.hypot(dx, dz);
    const a = Math.atan2(dz, dx) * 4;
    cx += Math.cos(a) * l;
    sx += Math.sin(a) * l;
  }
  return Math.atan2(sx, cx) / 4;
}

/** The front heading of a building: the data's `front`, else away from its door, snapped to the walls. */
export function frontOf(b) {
  let F = Number.isFinite(b.front) ? b.front : Array.isArray(b.door) && Number.isFinite(b.door[2]) ? b.door[2] + Math.PI : null;
  const a = wallAngle(b.poly);
  if (F == null) F = Math.atan2(Math.cos(a), -Math.sin(a)); // a wall normal
  const fx = Math.sin(F);
  const fz = -Math.cos(F);
  let best = null;
  for (let k = 0; k < 4; k++) {
    const t = a + (k * Math.PI) / 2;
    const dx = Math.cos(t);
    const dz = Math.sin(t);
    const d = dx * fx + dz * fz;
    if (!best || d > best.d) best = { d, dx, dz };
  }
  return Math.atan2(best.dx, -best.dz);
}

function makeFrame(b) {
  const F = frontOf(b);
  const xs = b.poly.map((p) => p[0]);
  const zs = b.poly.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const r = [-Math.cos(F), -Math.sin(F)];
  const f = [Math.sin(F), -Math.cos(F)];
  return {
    F, cx, cz, r, f,
    toLocal: (x, z) => [(x - cx) * r[0] + (z - cz) * r[1], (x - cx) * f[0] + (z - cz) * f[1]],
    toWorld: (u, v) => [cx + u * r[0] + v * f[0], cz + u * r[1] + v * f[1]],
  };
}

// ---------- geometry buffer ----------

const GEOMETRY_ATTRIBUTES = [
  ['pos', 'position', 3, Float32Array], ['nrm', 'normal', 3, Float32Array],
  ['col', 'color', 3, Float32Array], ['uv', 'uv', 2, Float32Array],
  ['mat', 'aMat', 1, Uint8Array], ['cell', 'aCell', 1, Uint8Array], ['eave', 'aEave', 1, Uint8Array],
];

const COPY_SLICE = 120000; // numbers copied between two pauses of geometrySteps, about half a millisecond

/** Growable vertex store shared by many buildings; becomes one BufferGeometry. */
export class GeoBuffer {
  constructor() {
    this.pos = []; this.nrm = []; this.col = []; this.uv = []; this.mat = []; this.cell = []; this.eave = []; this.idx = [];
    this.cellId = 0;
  }

  get triangles() { return this.idx.length / 3; }

  vertex(p, nx, ny, nz, color, mat, uv, eaveY = null) {
    this.pos.push(p[0], p[1], p[2]);
    this.nrm.push(nx, ny, nz);
    this.col.push(color[0], color[1], color[2]);
    this.uv.push(uv?.[0] ?? 0, uv?.[1] ?? 0);
    this.mat.push(mat);
    this.cell.push(this.cellId);
    // Sixteenths of a metre below a projecting eave. 255 also means open sky.
    this.eave.push(eaveY == null ? 255 : clamp(Math.round((eaveY - p[1]) * 16), 0, 255));
  }

  /** Append indexed world-space geometry with smooth vertex normals. */
  smoothSurface(positions, normals, indices, color, mat) {
    const base = this.pos.length / 3;
    for (let i = 0; i < positions.length; i++) {
      const [nx, ny, nz] = normals[i];
      this.vertex(positions[i], nx, ny, nz, color, mat);
    }
    for (const index of indices) this.idx.push(base + index);
  }

  /** Polygon in world space with per-vertex uvs; normal from the first three points. */
  face(pts, color, mat, uvs, eaveY = null) {
    let n = pts.length;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    // Newell's method: a robust normal for any planar polygon, degenerate corners included.
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % n];
      nx += (p[1] - q[1]) * (p[2] + q[2]);
      ny += (p[2] - q[2]) * (p[0] + q[0]);
      nz += (p[0] - q[0]) * (p[1] + q[1]);
    }
    const l = Math.hypot(nx, ny, nz);
    if (!(l > 1e-9) || n < 3) return;
    nx /= l; ny /= l; nz /= l;
    const base = this.pos.length / 3;
    // One colour, or one for each corner (a stain that fades out).
    const each = Array.isArray(color[0]);
    for (let i = 0; i < n; i++) this.vertex(pts[i], nx, ny, nz, each ? color[i] : color, mat, uvs?.[i], eaveY);
    for (let i = 1; i < n - 1; i++) this.idx.push(base, base + i, base + i + 1);
  }

  /** One geometry from several buffers (per-building buffers of a cell), without rebuilding them. */
  static merge(list) {
    const out = new GeoBuffer();
    let base = 0;
    for (const b of list) {
      for (const k of ['pos', 'nrm', 'col', 'uv', 'mat', 'cell', 'eave']) { const src = b[k]; const dst = out[k]; for (let i = 0; i < src.length; i++) dst.push(src[i]); }
      for (let i = 0; i < b.idx.length; i++) out.idx.push(b.idx[i] + base);
      base += b.pos.length / 3;
    }
    return out;
  }

  // Write straight into the final GPU arrays. The part buffers stay in local
  // index space for damage, fire and single-building updates; with `share`
  // they keep no numbers of their own but look into the final arrays.
  static geometryFromParts(parts, share = false) { return finish(GeoBuffer.geometrySteps(parts, share)); }

  /** The same, in slices for a block that streams in: pauses after each array of a large part. */
  static *geometrySteps(parts, share = false) {
    let vertices = 0, indexCount = 0;
    for (const part of parts) {
      vertices += part.pos.length / 3;
      indexCount += part.idx.length;
    }
    const g = new THREE.BufferGeometry();
    let copied = 0;
    for (const [key, name, size, Type] of GEOMETRY_ATTRIBUTES) {
      const values = new Type(vertices * size);
      let offset = 0;
      for (const part of parts) {
        const count = part[key].length;
        values.set(part[key], offset);
        if (share) part[key] = values.subarray(offset, offset + count);
        offset += count;
        if ((copied += count) > COPY_SLICE) { copied = 0; yield; }
      }
      g.setAttribute(name, new THREE.BufferAttribute(values, size));
    }
    const indices = vertices > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
    let base = 0, dst = 0;
    for (const part of parts) {
      if (base === 0) indices.set(part.idx);
      else for (let i = 0; i < part.idx.length; i++) indices[dst + i] = part.idx[i] + base;
      base += part.pos.length / 3;
      dst += part.idx.length;
      if (share && Array.isArray(part.idx)) part.idx = part.pos.length / 3 > 65535 ? Uint32Array.from(part.idx) : Uint16Array.from(part.idx);
      if ((copied += part.idx.length) > COPY_SLICE) { copied = 0; yield; }
    }
    g.setIndex(new THREE.BufferAttribute(indices, 1));
    g.computeBoundingSphere();
    return g;
  }

  toGeometry() { return GeoBuffer.geometryFromParts([this]); }
}

/** Writes local-frame geometry ([u, y, v]) into a GeoBuffer in world space. */
class Writer {
  constructor(buf, frame, metalPanelWidth) {
    this.buf = buf;
    this.fr = frame;
    this.metalUvScale = Number.isFinite(metalPanelWidth) && metalPanelWidth > 0
      ? DEFAULT_METAL_PANEL_WIDTH / clamp(metalPanelWidth, 0.15, 1.8) : 1;
    this.start = buf.idx.length;
    this.eaveY = null;
    // Metres added to u on lap siding, telling the shader how tall this building's courses are.
    this.lapU = 0;
    this.ribScale = 1;
    // Height the wall uvs count from, so a gable carries on the courses of the wall below it.
    this.wallDatum = null;
    // How much joinery is drawn: 0 all of it; 1 without the side edges of casings and corner posts, for
    // houses with many openings; 2 also without gutters, for the few that would pass the triangle limit.
    this.lean = 0;
    this.windows = 0;
    this.glazed = false;
    // Joinery held back until the rest of the building stands: only then is it known how much there is room for.
    this.waiting = null;
    // Metres the eaves gutters stand out from the fascia; 0 without gutters.
    this.gutter = 0;
    // What the window sills are made of: 'flat' trim, 'wood', 'rowlock' brick or 'stone'.
    this.sill = 'wood';
    this.box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  }

  /** Draws windows, casings' side edges and the like: now, or with the other joinery at the end. */
  joinery(draw) {
    if (this.waiting) this.waiting.push(draw, this.eaveY, this.wallDatum); else draw();
  }

  /** Draws the joinery held back, plainer from the moment `heavy` finds the building too large for all of it. */
  fitJoinery(heavy) {
    const waiting = this.waiting, { buf, box, eaveY, wallDatum } = this;
    this.waiting = null;
    if (!waiting?.length) return;
    const sizes = GEOMETRY_ATTRIBUTES.map(([key]) => buf[key].length), indices = buf.idx.length, bounds = [...box], windows = this.windows;
    if (this.lean === 0 && heavy()) this.lean = 1;
    for (let i = 0; i < waiting.length; i += 3) {
      this.eaveY = waiting[i + 1];
      this.wallDatum = waiting[i + 2];
      waiting[i]();
      if (this.lean > 0 || !heavy()) continue;
      GEOMETRY_ATTRIBUTES.forEach(([key], k) => { buf[key].length = sizes[k]; });
      buf.idx.length = indices;
      bounds.forEach((v, k) => { box[k] = v; });
      this.windows = windows;
      this.lean = 1;
      i = -3;
    }
    this.eaveY = eaveY;
    this.wallDatum = wallDatum;
  }

  w(p) {
    const [x, z] = this.fr.toWorld(p[0], p[2]);
    const b = this.box;
    if (x < b[0]) b[0] = x; if (p[1] < b[1]) b[1] = p[1]; if (z < b[2]) b[2] = z;
    if (x > b[3]) b[3] = x; if (p[1] > b[4]) b[4] = p[1]; if (z > b[5]) b[5] = z;
    return [x, p[1], z];
  }

  face(pts, color, mat, uvs) {
    uvs ??= this.planeUvs(pts, mat);
    let mapped = uvs;
    if (mat === MAT.SIDING) {
      if (this.lapU) mapped = pts.map((_, i) => [(uvs?.[i]?.[0] ?? 0) + this.lapU, uvs?.[i]?.[1] ?? 0]);
    } else if (uvs && (mat === MAT.METALROOF || mat === MAT.METAL)) {
      const k = mat === MAT.METAL ? this.ribScale : this.metalUvScale;
      if (k !== 1) mapped = uvs.map(([u, v]) => [u * k, v]);
    }
    this.buf.face(pts.map((p) => this.w(p)), color, mat, mapped, this.eaveY);
  }

  /** Metres across and up the plane of a wall or roof face given without uvs: hoods, bays, small gables. */
  planeUvs(pts, mat) {
    const roof = mat === MAT.SHINGLE || mat === MAT.METALROOF;
    if (!roof && ![MAT.SIDING, MAT.BRICK, MAT.BLOCK, MAT.STONE, MAT.METAL].includes(mat)) return undefined;
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      x += (p[1] - q[1]) * (p[2] + q[2]); y += (p[2] - q[2]) * (p[0] + q[0]); z += (p[0] - q[0]) * (p[1] + q[1]);
    }
    const flat = Math.hypot(x, z), all = Math.hypot(flat, y);
    if (flat < all * 0.03 || (!roof && Math.abs(y) > all * 0.1)) return undefined;
    // Up the slope: the horizontal direction in the plane is square to the fall.
    const tx = -z / flat, tz = x / flat, rise = flat / all, base = this.wallDatum ?? 0;
    return pts.map(p => [p[0] * tx + p[2] * tz, roof ? (p[1] - base) / rise : p[1] - base]);
  }

  /** A vertical wall on the line A-B with an optional different top height at B. */
  wall(A, B, y0, y1, color, mat, u0 = 0, vBase = 0, topB = y1) {
    if (Math.max(y1, topB) - y0 < 1e-3) return;
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    this.face([[A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], topB, B[1]], [A[0], y1, A[1]]], color, mat,
      [[u0, y0 - vBase], [u0 + L, y0 - vBase], [u0 + L, topB - vBase], [u0, y1 - vBase]]);
  }

  /** Axis-aligned box in the local frame; a `bottom` only when asked for. */
  box3(u0, u1, y0, y1, v0, v1, color, mat, { top = true, bottom = false, uvScale = 1 } = {}) {
    const P = (u, y, v) => [u, y, v];
    const side = (a, b, la) => this.face([P(a[0], y0, a[1]), P(b[0], y0, b[1]), P(b[0], y1, b[1]), P(a[0], y1, a[1])], color, mat,
      [[0, y0 * uvScale], [la * uvScale, y0 * uvScale], [la * uvScale, y1 * uvScale], [0, y1 * uvScale]]);
    side([u0, v1], [u1, v1], u1 - u0);
    side([u1, v1], [u1, v0], v1 - v0);
    side([u1, v0], [u0, v0], u1 - u0);
    side([u0, v0], [u0, v1], v1 - v0);
    if (top) this.face([P(u0, y1, v0), P(u0, y1, v1), P(u1, y1, v1), P(u1, y1, v0)], color, mat, [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]);
    if (bottom) this.face([P(u0, y0, v0), P(u1, y0, v0), P(u1, y0, v1), P(u0, y0, v1)], color, mat, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  }

  get triangles() { return (this.buf.idx.length - this.start) / 3; }
}

// ---------- footprint into rectangles (wings) ----------

/** Cover a local footprint with up to `max` axis-aligned rectangles, largest first. */
export function rectangles(ring, max = 4) {
  const us = ring.map((p) => p[0]);
  const vs = ring.map((p) => p[1]);
  const u0 = Math.min(...us);
  const v0 = Math.min(...vs);
  const du = Math.max(...us) - u0;
  const dv = Math.max(...vs) - v0;
  const cell = Math.max(0.25, Math.max(du, dv) / 140);
  const nu = Math.max(1, Math.ceil(du / cell));
  const nv = Math.max(1, Math.ceil(dv / cell));
  const grid = new Uint8Array(nu * nv);
  let filled = 0;
  let left = nu, right = 0, top = nv, bottom = 0;
  const crossings = [];
  // First column whose centre is on or to the right of the crossing.
  const columnAt = (u) => {
    let i = clamp(Math.ceil((u - u0) / cell - 0.5), 0, nu);
    // Compare actual centres to resolve rounding at the crossing.
    while (i > 0 && u0 + (i - 0.5) * cell >= u) i--;
    while (i < nu && u0 + (i + 0.5) * cell < u) i++;
    return i;
  };
  for (let j = 0; j < nv; j++) {
    const v = v0 + (j + 0.5) * cell;
    crossings.length = 0;
    // Every sample along this row shares the same polygon edge intersections.
    for (let edge = 0, prev = ring.length - 1; edge < ring.length; prev = edge++) {
      const vi = vs[edge], vj = vs[prev];
      if ((vi > v) === (vj > v)) continue;
      crossings.push(((us[prev] - us[edge]) * (v - vi)) / (vj - vi) + us[edge]);
    }
    if (!crossings.length) continue;
    if (crossings.length === 2) {
      const [a, b] = crossings;
      crossings[0] = Math.min(a, b);
      crossings[1] = Math.max(a, b);
    } else if (crossings.length > 2) {
      crossings.sort((a, b) => a - b);
    }
    const row = j * nu;
    // The even-odd rule fills spans between crossings, paired from the right.
    for (let i = -(crossings.length % 2); i + 1 < crossings.length; i += 2) {
      const start = i < 0 ? 0 : columnAt(crossings[i]);
      const end = columnAt(crossings[i + 1]);
      if (start >= end) continue;
      grid.fill(1, row + start, row + end);
      filled += end - start;
      left = Math.min(left, start);
      right = Math.max(right, end);
      top = Math.min(top, j);
      bottom = j + 1;
    }
  }
  const area = Math.abs(polyArea(ring));
  const rects = [];
  let covered = 0;
  const heights = new Int32Array(nu + 1);
  const starts = new Int32Array(nu);
  const bands = new Int32Array(nu);
  while (rects.length < max && filled > 0) {
    let best = null;
    // A solid raster already gives the largest rectangle, including any empty border.
    if (filled === (right - left) * (bottom - top)) {
      best = { a: filled, i0: left, i1: right, j0: top, j1: bottom };
    } else {
      // Largest rectangle of ones: histogram method row by row.
      heights.fill(0);
      for (let j = top; j < bottom; j++) {
        const row = j * nu;
        let depth = 0;
        for (let i = left; i <= right; i++) {
          const hgt = i < right && grid[row + i] ? heights[i] + 1 : 0;
          heights[i] = hgt;
          let start = i;
          while (depth && bands[depth - 1] >= hgt) {
            depth--;
            const s = starts[depth], sh = bands[depth];
            const a = sh * (i - s);
            if (!best || a > best.a) best = { a, i0: s, i1: i, j0: j - sh + 1, j1: j + 1 };
            start = s;
          }
          if (hgt > 0) {
            starts[depth] = start;
            bands[depth++] = hgt;
          }
        }
      }
    }
    if (!best || best.a === 0) break;
    const ra = best.a * cell * cell;
    if (rects.length && (ra < Math.min(10, area * 0.06) || ra < 3)) break;
    for (let j = best.j0; j < best.j1; j++) grid.fill(0, j * nu + best.i0, j * nu + best.i1);
    filled -= best.a;
    rects.push({ u0: u0 + best.i0 * cell, u1: u0 + best.i1 * cell, v0: v0 + best.j0 * cell, v1: v0 + best.j1 * cell });
    covered += ra;
    if (covered >= area * 0.94) break;
  }
  // Snap rectangle sides to nearby wall lines so roofs sit on the walls.
  const snap = (x, list) => {
    let bestX = x;
    let bd = cell * 0.75 + 0.15;
    for (const c of list) { const d = Math.abs(c - x); if (d < bd) { bd = d; bestX = c; } }
    return bestX;
  };
  for (const r of rects) {
    r.u0 = snap(r.u0, us); r.u1 = snap(r.u1, us); r.v0 = snap(r.v0, vs); r.v1 = snap(r.v1, vs);
    if (r.u1 - r.u0 < 0.5) r.u1 = r.u0 + 0.5;
    if (r.v1 - r.v0 < 0.5) r.v1 = r.v0 + 0.5;
  }
  return { rects, coverage: area > 0 ? covered / area : 0, area };
}

// ---------- roofs ----------

// Decorative timbers on a measured gable face, with each board set inside the rake.
function drawGableTimbers(face, end, left, right, peak, leftEave, rightEave, ridge, { colour, layout }) {
  const width = right - left;
  if (width < 3 || ridge - Math.max(leftEave, rightEave) < 0.6) return;

  const base = b => leftEave + (rightEave - leftEave) * (b - left) / width;
  const top = b => b <= peak
    ? leftEave + (ridge - leftEave) * (b - left) / (peak - left)
    : rightEave + (ridge - rightEave) * (right - b) / (right - peak);
  const point = (u, fraction) => {
    const b = u < 0 ? peak + (peak - left) * u : peak + (right - peak) * u;
    return [b, base(b) + 0.07 + (top(b) - base(b) - 0.16) * fraction];
  };
  const board = (from, to) => {
    const [b0, y0] = point(...from);
    const [b1, y1] = point(...to);
    const length = Math.hypot(b1 - b0, y1 - y0);
    if (length < 0.15) return;
    const dy = (b1 - b0) * 0.049 / length;
    const db = (y0 - y1) * 0.049 / length;
    const v = end + 0.018;
    face([[v, y0 - dy, b0 - db], [v, y1 - dy, b1 - db],
      [v, y1 + dy, b1 + db], [v, y0 + dy, b0 + db]], colour, MAT.PLAIN);
  };
  if (layout === 'vertical') {
    for (const at of [-0.68, -0.23, 0.23, 0.68]) board([at, 0], [at, 1]);
    return;
  }
  board([-0.91, 0], [0.91, 0]);
  board([0, 0], [0, 1]);
  for (const side of [-1, 1]) {
    board([side * 0.67, 0], [side * 0.67, 1]);
    board([0, 0], [side * 0.29, 1]);
    board([side * 0.31, 0], [side * 0.68, 0.72]);
  }
}

// A cross gable can interrupt a facing eave without changing the measured roof pitch.
function fitEaveOpening(points, frame, limits, axis) {
  if (!Array.isArray(points) || points.length !== 2 ||
      !points.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) return null;
  const [[u0, v0], [u1, v1]] = points.map(p => frame.toLocal(...p));
  const alongX = axis === 'u';
  const [[a0, a1], [b0, b1]] = alongX
    ? [[limits.u0, limits.u1], [limits.v0, limits.v1]]
    : [[limits.v0, limits.v1], [limits.u0, limits.u1]];
  const [da, db] = alongX ? [u0, u1] : [v0, v1];
  const [ca, cb] = alongX ? [v0, v1] : [u0, u1];
  const from = Math.min(da, db), to = Math.max(da, db);
  const across = (ca + cb) / 2;
  if (from <= a0 || to >= a1 || to - from < 0.75 || Math.abs(ca - cb) > 0.10) return null;
  const side = Math.abs(across - b0) < Math.abs(across - b1) ? 0 : 1;
  const edge = side ? b1 : b0;
  if (Math.abs(across - edge) > 0.22) return null;
  return { side, from, to, across };
}

/**
 * A roof over a local rectangle. `axis` is the ridge direction ('u' or 'v'). Returns a function
 * giving the roof height over a local point (for walls and dormers), or null outside.
 */
function roofOver(W, r, { type, axis, eY, pitch, o, col, mat, wallCol, wallMat, gableCol, gableMat, trim, fascia = true, openEnds = [false, false], detail = true, coverThickness = 0, fillEaves = true, gableEnd = null, closeHipSoffits = false }) {
  if (type === 'spire') {
    const u = (r.u0 + r.u1) / 2;
    const v = (r.v0 + r.v1) / 2;
    const du = (r.u1 - r.u0) / 2 + 0.14;
    const dv = (r.v1 - r.v0) / 2 + 0.14;
    const middle = eY + (r.spirePeak - eY) * 0.27;
    const ring = (y, size) => [[-1, -1], [-1, 1], [1, 1], [1, -1]]
      .map(([x, z]) => [u + x * du * size, y, v + z * dv * size]);
    const lower = ring(eY, 1);
    const upper = ring(middle, 0.58);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const width = Math.hypot(lower[i][0] - lower[j][0], lower[i][2] - lower[j][2]);
      // Keep the surveyed peak on the skyline, but omit the short
      // change in pitch at the base of a distant spire.
      if (!detail) {
        W.face([lower[i], lower[j], [u, r.spirePeak, v]], col, mat,
          [[0, 0], [width, 0], [width / 2, r.spirePeak - eY]]);
        continue;
      }
      W.face([lower[i], lower[j], upper[j], upper[i]], col, mat,
        [[0, 0], [width, 0], [width * 0.79, middle - eY], [width * 0.21, middle - eY]]);
      W.face([upper[i], upper[j], [u, r.spirePeak, v]], col, mat,
        [[width * 0.21, middle - eY], [width * 0.79, middle - eY], [width / 2, r.spirePeak - eY]]);
    }
    if (detail && fascia) W.box3(u - du, u + du, eY - 0.16, eY, v - dv, v + dv, trim, MAT.PLAIN, { top: false });
    if (r.crossFinial) {
      const { height, width } = r.crossFinial;
      const stem = 0.045;
      const arm = r.spirePeak + height * 0.65;
      const iron = lin('#46413b');
      W.box3(u - stem, u + stem, r.spirePeak - 0.04, r.spirePeak + height, v - stem, v + stem, iron, MAT.METAL);
      W.box3(u - width / 2, u - stem, arm - stem, arm + stem, v - stem, v + stem, iron, MAT.METAL);
      W.box3(u + stem, u + width / 2, arm - stem, arm + stem, v - stem, v + stem, iron, MAT.METAL);
    } else if (detail) {
      W.box3(u - 0.025, u + 0.025, r.spirePeak - 0.04, r.spirePeak + 0.42, v - 0.025, v + 0.025, col, MAT.METAL);
    }
    return { ridgeY: r.spirePeak, heightAt: (x, z) => {
      const radius = Math.max(Math.abs(x - u) / du, Math.abs(z - v) / dv);
      if (radius > 1) return null;
      if (!detail) return r.spirePeak - (r.spirePeak - eY) * radius;
      return radius >= 0.58 ? eY + (middle - eY) * (1 - radius) / 0.42
        : r.spirePeak - (r.spirePeak - middle) * radius / 0.58;
    } };
  }
  const map = axis === 'u' ? (a, y, b) => [a, y, b] : (a, y, b) => [b, y, a];
  const a0 = axis === 'u' ? r.u0 : r.v0;
  const a1 = axis === 'u' ? r.u1 : r.v1;
  const b0 = axis === 'u' ? r.v0 : r.u0;
  const b1 = axis === 'u' ? r.v1 : r.u1;
  const half = (b1 - b0) / 2;
  const measured = r.measuredRidge;
  const hipRidge = type === 'hip' ? r.measuredHip : null;
  const endRun0 = hipRidge ? hipRidge.start - a0 : half;
  const endRun1 = hipRidge ? a1 - hipRidge.end : half;
  const [e0, e1] = r.measuredEaves ?? [eY, eY];
  const bm = measured?.across ?? (b0 + b1) / 2;
  const yR = measured?.height ?? hipRidge?.height ?? eY + pitch * half;
  const gambrel = r.measuredGambrel;
  const slope0 = measured || hipRidge ? (yR - e0) / (bm - b0) : pitch;
  const slope1 = measured || hipRidge ? (yR - e1) / (b1 - bm) : pitch;
  const slopeK = Math.hypot(1, pitch);
  const F = (pts, c, m, uvs) => W.face(pts.map((p) => map(p[0], p[1], p[2])), c, m, uvs);
  const datum = W.wallDatum === null ? eY : r.localFloor ?? W.wallDatum;
  // Matching drops at the four eaves keep the hip corners joined when the pitches differ.
  const overhang = hipRidge ? o * half / Math.max(half, endRun0, endRun1) : o;
  const side0 = b0 - overhang;
  const side1 = b1 + overhang;
  const yE0 = e0 - slope0 * overhang;
  const yE1 = e1 - slope1 * overhang;
  const darker = scale(col, 0.97);
  const roofUv = (pts, edgeA, startB, slope) => pts.map((p) => [p[0] - edgeA, Math.abs(p[2] - startB) * Math.hypot(1, slope)]);
  // Close the spaces above the wall wherever the surveyed roof has a higher eave.
  const wallToEaves = () => {
    const edge = [[a0, e0, b0], [a1, e0, b0], [a1, e1, b1], [a0, e1, b1]];
    for (let i = 0; i < edge.length; i++) {
      const a = edge[i];
      const b = edge[(i + 1) % edge.length];
      if (Math.max(a[1], b[1]) - eY < 0.001) continue;
      if ((i === 1 && openEnds[1]) || (i === 3 && openEnds[0])) continue;
      const width = Math.hypot(b[0] - a[0], b[2] - a[2]);
      F([[a[0], eY, a[2]], [b[0], eY, b[2]], b, a], wallCol, wallMat,
        [[0, eY - datum], [width, eY - datum], [width, b[1] - datum], [0, a[1] - datum]]);
    }
  };
  if (type === 'shed') {
    const slope = (e1 - e0) / (b1 - b0);
    const face = [[a0 - o, e0 - slope * o, b0 - o], [a1 + o, e0 - slope * o, b0 - o],
      [a1 + o, e1 + slope * o, b1 + o], [a0 - o, e1 + slope * o, b1 + o]];
    F(face, col, mat, roofUv(face, a0 - o, b0 - o, slope));
    if (fillEaves) wallToEaves();
    if (detail && fascia) {
      face.forEach((a, i) => {
        const b = face[(i + 1) % face.length];
        F([a, b, [b[0], b[1] - 0.13, b[2]], [a[0], a[1] - 0.13, a[2]]], trim, MAT.PLAIN);
      });
    }
    return { ridgeY: Math.max(e0, e1), heightAt: (u, v) => {
      const [a, b] = axis === 'u' ? [u, v] : [v, u];
      return a >= a0 && a <= a1 && b >= b0 && b <= b1 ? e0 + slope * (b - b0) : null;
    } };
  }
  const heightAt = (a, b) => {
    if (a < a0 - 1e-6 || a > a1 + 1e-6 || b < b0 - 1e-6 || b > b1 + 1e-6) return null;
    if (measured) {
      const side = b <= bm ? e0 + slope0 * (b - b0) : e1 + slope1 * (b1 - b);
      if (type !== 'hip') return side;
      const run = Math.min(half, (a1 - a0) / 2) + o;
      const edge = b => yE0 + (yE1 - yE0) * (b - b0 + o) / (b1 - b0 + 2 * o);
      const end = edge(b) + (yR - edge(bm)) * (Math.min(a - a0, a1 - a) + o) / run;
      return Math.min(side, end);
    }
    const across = half - Math.abs(b - bm);
    if (type === 'flat') return eY;
    if (hipRidge) return eY + (yR - eY) * Math.max(0, Math.min(across / half, (a - a0) / endRun0, (a1 - a) / endRun1));
    if (type === 'hip') return eY + pitch * Math.max(0, Math.min(across, a - a0, a1 - a));
    if (type === 'gambrel') {
      const t = Math.abs(b - bm) / half;
      if (gambrel) {
        const distance = 1 - t;
        const { run, knee, rise } = gambrel;
        const fraction = distance <= run ? knee * distance / run
          : knee + (1 - knee) * (distance - run) / (1 - run);
        return eY + rise * fraction;
      }
      const Rt = Math.max(pitch * half, 0.55 * (b1 - b0));
      return t > 0.6 ? eY + 0.7 * Rt * (1 - t) / 0.4 : eY + 0.7 * Rt + 0.3 * Rt * (0.6 - t) / 0.6;
    }
    return eY + pitch * Math.max(0, across);
  };
  if (type === 'gambrel') {
    const run = gambrel?.run ?? 0.4;
    const knee = gambrel?.knee ?? 0.7;
    const rise = gambrel?.rise ?? Math.max(pitch * half, 0.55 * (b1 - b0));
    const oo = Math.min(o, 0.3);
    const lowK = knee * rise / (run * half);
    const yE2 = eY - lowK * oo;
    const kb0 = b0 + run * half;
    const kb1 = b1 - run * half;
    const ky = eY + knee * rise;
    const yTop = eY + rise;
    const ea0 = a0 - (openEnds[0] ? 0 : oo);
    const ea1 = a1 + (openEnds[1] ? 0 : oo);
    // Up the two slopes in metres, so their shingles keep one size.
    const lowRun = Math.hypot(kb0 - b0 + oo, ky - yE2);
    const fullRun = lowRun + Math.hypot(bm - kb0, yTop - ky);
    F([[ea0, yE2, b0 - oo], [ea1, yE2, b0 - oo], [ea1, ky, kb0], [ea0, ky, kb0]], col, mat, [[0, 0], [ea1 - ea0, 0], [ea1 - ea0, lowRun], [0, lowRun]]);
    F([[ea0, ky, kb0], [ea1, ky, kb0], [ea1, yTop, bm], [ea0, yTop, bm]], darker, mat, [[0, lowRun], [ea1 - ea0, lowRun], [ea1 - ea0, fullRun], [0, fullRun]]);
    F([[ea1, yE2, b1 + oo], [ea0, yE2, b1 + oo], [ea0, ky, kb1], [ea1, ky, kb1]], col, mat, [[0, 0], [ea1 - ea0, 0], [ea1 - ea0, lowRun], [0, lowRun]]);
    F([[ea1, ky, kb1], [ea0, ky, kb1], [ea0, yTop, bm], [ea1, yTop, bm]], darker, mat, [[0, lowRun], [ea1 - ea0, lowRun], [ea1 - ea0, fullRun], [0, fullRun]]);
    for (const [k, a] of [[0, a0], [1, a1]]) {
      if (openEnds[k]) continue;
      F([[a, eY, b0], [a, eY, b1], [a, ky, kb1], [a, yTop, bm], [a, ky, kb0]], gableCol, gableMat,
        [[b0, eY], [b1, eY], [kb1, ky], [bm, yTop], [kb0, ky]].map(([x, y]) => [x - b0, y - datum]));
    }
    return { heightAt: (u, v) => (axis === 'u' ? heightAt(u, v) : heightAt(v, u)), ridgeY: yTop };
  }
  if (type === 'hip' || type === 'gable') {
    const hip = type === 'hip';
    let ra0 = hip ? a0 + endRun0 : a0 - (openEnds[0] ? 0 : o);
    let ra1 = hip ? a1 - endRun1 : a1 + (openEnds[1] ? 0 : o);
    if (hip && ra0 > ra1) ra0 = ra1 = (a0 + a1) / 2;
    const endOverhang0 = hipRidge ? overhang * endRun0 / half : o;
    const endOverhang1 = hipRidge ? overhang * endRun1 / half : o;
    const ea0 = hip ? a0 - endOverhang0 : ra0;
    const ea1 = hip ? a1 + endOverhang1 : ra1;
    const yRidge = !measured && !hipRidge && hip && (a1 - a0) < (b1 - b0) ? eY + pitch * ((a1 - a0) / 2) : yR;
    // Long sides.
    const plane0 = [[ea0, yE0, side0], [ea1, yE0, side0], [ra1, yRidge, bm], [ra0, yRidge, bm]];
    const plane1 = [[ea1, yE1, side1], [ea0, yE1, side1], [ra0, yRidge, bm], [ra1, yRidge, bm]];
    const opening = hip || coverThickness > 0 ? null : r.eaveOpening;
    const trimRuns = [0, 1].map(side => opening?.side === side
      ? [[ea0, opening.from], [opening.to, ea1]] : [[ea0, ea1]]);
    for (const [side, plane, colour, edge, yEdge, slope] of [
      [0, plane0, col, side0, yE0, slope0], [1, plane1, darker, side1, yE1, slope1],
    ]) {
      if (opening?.side !== side) {
        F(plane, colour, mat, roofUv(plane, ea0, edge, slope));
        continue;
      }
      const runs = [[ea0, opening.from, edge], [opening.from, opening.to, opening.across], [opening.to, ea1, edge]];
      for (const [start, end, edgeB] of runs) {
        const y = yEdge + Math.abs(edgeB - edge) * slope;
        const slopePanel = [[start, y, edgeB], [end, y, edgeB], [end, yRidge, bm], [start, yRidge, bm]];
        if (side) slopePanel.reverse();
        F(slopePanel, colour, mat, roofUv(slopePanel, ea0, edge, slope));
      }
    }
    if (fillEaves && r.measuredEaves) wallToEaves();
    if (!hip && coverThickness > 0) {
      // Close the exposed edge of an open roof without infilling the gable opening.
      for (const plane of [plane0, plane1]) {
        const under = plane.map(([a, y, b]) => [a, y - coverThickness, b]);
        F([...under].reverse(), scale(col, 0.72), MAT.PLAIN);
        for (const [i, j] of [[0, 1], [1, 2], [3, 0]]) F([plane[j], plane[i], under[i], under[j]], trim, MAT.PLAIN);
      }
    }
    if (hip) {
      const endSlopeK0 = hipRidge ? Math.hypot(1, (yR - eY) / endRun0) : slopeK;
      const endSlopeK1 = hipRidge ? Math.hypot(1, (yR - eY) / endRun1) : slopeK;
      F([[ea0, yE1, side1], [ea0, yE0, side0], [ra0, yRidge, bm]], scale(col, 0.985), mat, [[side1, 0], [side0, 0], [bm, (ra0 - ea0) * endSlopeK0]]);
      F([[ea1, yE0, side0], [ea1, yE1, side1], [ra1, yRidge, bm]], scale(col, 0.985), mat, [[side0, 0], [side1, 0], [bm, (ea1 - ra1) * endSlopeK1]]);
    } else {
      for (const [k, a] of [[0, a0], [1, a1]]) {
        if (openEnds[k]) continue;
        // Wound like the wall it stands on, so both take the same shadow offset. A centimetre of overlap closes
        // the hairline between them.
        const lap = 0.01, tip = [[0, e0 - lap, b0], [0, e1 - lap, b1], [0, yR, bm]];
        if ((k === 0) === (axis === 'u')) tip.reverse();
        const end = () => F(tip.map(p => [a, p[1], p[2]]), gableCol, gableMat, tip.map(p => [p[2] - b0, p[1] - datum]));
        // Far wings hand their gable ends over: some stand inside another wing (farBuilding).
        if (gableEnd) {
          const [ou, , ov] = map(k === 0 ? -0.02 : 0.02, 0, 0);
          gableEnd([ou, ov], tip.map(([, y, b]) => map(a, y, b)), end);
        }
        else end();
        if (detail && axis === 'v' && k === 1 && r.gableTimber) {
          drawGableTimbers(F, a, b0, b1, bm, e0, e1, yR, r.gableTimber);
        }
        if (detail && fascia) {
          // Rake boards along the gable edges.
          const ao = k === 0 ? a - o : a + o;
          const t = 0.16;
          F([[ao, yE0, side0], [ao, yR, bm], [ao, yR - t * 1.3, bm], [ao, yE0 - t, side0]], trim, MAT.PLAIN);
          F([[ao, yR, bm], [ao, yE1, side1], [ao, yE1 - t, side1], [ao, yR - t * 1.3, bm]], trim, MAT.PLAIN);
          if (W.lean < 2) {
            // Boxed in underneath, so the shingles do not show from below.
            const under = scale(trim, 0.8), rise = yR - t * 1.3;
            F([[ao, yE0 - t, side0], [ao, rise, bm], [a, rise, bm], [a, yE0 - t, side0]], under, MAT.PLAIN);
            F([[ao, rise, bm], [ao, yE1 - t, side1], [a, yE1 - t, side1], [a, rise, bm]], under, MAT.PLAIN);
          }
        }
      }
    }
    if (detail && fascia) {
      const t = 0.18;
      // Close a measured hip soffit at the wall corners under the roof seams.
      const miter = hip && closeHipSoffits;
      const soffit = scale(trim, 0.8);
      const fasciaPanels = [], soffitPanels = [];
      for (const [side, edge, edgeY, wall, wallY] of [[0, side0, yE0, b0, e0], [1, side1, yE1, b1, e1]]) {
        for (const [start, end] of trimRuns[side]) {
          const facing = panel => side ? [panel[1], panel[0], panel[3], panel[2]] : panel;
          fasciaPanels.push(facing([[start, edgeY, edge], [end, edgeY, edge],
            [end, edgeY - t, edge], [start, edgeY - t, edge]]));
          soffitPanels.push(facing([[start, edgeY - t, edge], [end, edgeY - t, edge],
            [miter ? a1 : end, wallY - 0.04, wall], [miter ? a0 : start, wallY - 0.04, wall]]));
        }
      }
      const gutter = coverThickness > 0 ? 0 : W.gutter;
      for (const panel of fasciaPanels) F(panel, trim, gutter ? MAT.PLAIN : MAT.FASCIA, [[0, 1], [1, 1], [1, 0], [0, 0]]);
      if (gutter) {
        // Five-inch K-style gutter: the moulded front leans out to its lip, with a flat bottom and end caps.
        // Round a hip roof the runs meet at mitred corners.
        const foot = gutter * 0.72, shade = scale(trim, 0.68);
        const trough = (top0, top1, foot0, foot1, back0, back1) => {
          const lip = ([a, y, b]) => [a, y - 0.012, b], low = ([a, y, b]) => [a, y - 0.1, b];
          F([lip(top0), lip(top1), low(foot1), low(foot0)], trim, MAT.FASCIA, [[0, 1], [1, 1], [1, 0.3], [0, 0.3]]);
          F([low(foot0), low(foot1), low(back1), low(back0)], shade, MAT.PLAIN);
        };
        const run = (start, end, y, edge, out) => {
          const at = (a, d, e) => [a + e * d, y, edge + out * d];
          const m = hip ? 1 : 0;
          trough(at(start, gutter, -m), at(end, gutter, m), at(start, foot, -m), at(end, foot, m), at(start, 0, 0), at(end, 0, 0));
          if (hip) return;
          for (const [a, open] of [[start, openEnds[0] && start === ea0], [end, openEnds[1] && end === ea1]]) {
            if (!open) F([[a, y - 0.012, edge], [a, y - 0.012, edge + out * gutter], [a, y - 0.1, edge + out * foot], [a, y - 0.1, edge]], scale(trim, 0.86), MAT.PLAIN);
          }
        };
        for (const [start, end] of trimRuns[0]) run(start, end, yE0, side0, -1);
        for (const [start, end] of trimRuns[1]) run(start, end, yE1, side1, 1);
        if (hip) {
          for (const [a, out] of [[ea0, -1], [ea1, 1]]) {
            const at = (y, edge, side, d) => [a + out * d, y, edge + side * d];
            trough(at(yE0, side0, -1, gutter), at(yE1, side1, 1, gutter), at(yE0, side0, -1, foot), at(yE1, side1, 1, foot),
              at(yE0, side0, -1, 0), at(yE1, side1, 1, 0));
          }
        }
      }
      for (const panel of soffitPanels) F(panel, soffit, MAT.PLAIN);
      if (hip) {
        F([[ea0, yE1, side1], [ea0, yE0, side0], [ea0, yE0 - t, side0], [ea0, yE1 - t, side1]], trim, MAT.PLAIN);
        F([[ea1, yE0, side0], [ea1, yE1, side1], [ea1, yE1 - t, side1], [ea1, yE0 - t, side0]], trim, MAT.PLAIN);
      }
      if (miter) {
        F([[ea0, yE1 - t, side1], [ea0, yE0 - t, side0], [a0, e0 - 0.04, b0], [a0, e1 - 0.04, b1]], soffit, MAT.PLAIN);
        F([[ea1, yE0 - t, side0], [ea1, yE1 - t, side1], [a1, e1 - 0.04, b1], [a1, e0 - 0.04, b0]], soffit, MAT.PLAIN);
      }
    }
    return { heightAt: (u, v) => (axis === 'u' ? heightAt(u, v) : heightAt(v, u)), ridgeY: yRidge };
  }
  // Flat over a rectangle (used for far versions and small wings).
  F([[a0, eY + 0.05, b0], [a0, eY + 0.05, b1], [a1, eY + 0.05, b1], [a1, eY + 0.05, b0]], col, mat, [[a0, b0], [a0, b1], [a1, b1], [a1, b0]]);
  return { heightAt: (u, v) => (axis === 'u' ? heightAt(u, v) : heightAt(v, u)), ridgeY: eY };
}

function validCoverPlane(plane) {
  return Array.isArray(plane?.origin) && plane.origin.length === 2
    && Array.isArray(plane.gradient) && plane.gradient.length === 2
    && [...plane.origin, ...plane.gradient, plane.elevation].every(Number.isFinite);
}

function planeCover(W, outline, plane, { col, mat, trim, thickness }) {
  const [x0, z0] = plane.origin;
  const [dx, dz] = plane.gradient;
  const heightAt = (u, v) => {
    const [x, z] = W.fr.toWorld(u, v);
    return plane.elevation + (x - x0) * dx + (z - z0) * dz;
  };
  const top = outline.map(([u, v]) => [u, heightAt(u, v), v]);
  const underside = top.map(([u, y, v]) => [u, y - thickness, v]);
  const triangles = THREE.ShapeUtils.triangulateShape(outline.map(([u, v]) => new THREE.Vector2(u, v)), []);
  for (const tri of triangles) {
    const up = [...tri].reverse();
    W.face(up.map(i => top[i]), col, mat, up.map(i => outline[i]));
    if (thickness > 0) W.face(tri.map(i => underside[i]), trim, MAT.PLAIN);
  }
  if (thickness > 0) {
    for (let i = 0; i < top.length; ++i) {
      const next = (i + 1) % top.length;
      W.face([top[i], top[next], underside[next], underside[i]], trim, MAT.PLAIN);
    }
  }
  return { heightAt, ridgeY: Math.max(...top.map(vertex => vertex[1])), thickness };
}

function roofHeightAt(roofs, u, v) {
  let best = null;
  for (const roof of roofs) {
    const y = roof.heightAt(u, v);
    if (y != null && (best == null || y > best)) best = y;
  }
  return best;
}

function measuredChimney(W, f, roofs, detail, compact = false) {
  if (!Array.isArray(f.pos) || f.pos.length !== 2 || !f.pos.every(Number.isFinite)) return false;
  const [u, v] = W.fr.toLocal(...f.pos);
  const w = clamp(Number.isFinite(f.w) ? f.w : 0.9, 0.24, 2.8) / 2;
  const d = clamp(Number.isFinite(f.d) ? f.d : 0.7, 0.24, 2.8) / 2;
  const y = [[u-w, v-d], [u+w, v-d], [u+w, v+d], [u-w, v+d]].map(([x, z]) => roofHeightAt(roofs, x, z));
  const measuredRise = Number.isFinite(f.aboveRoof) ? clamp(f.aboveRoof, 0.5, 4) : null;
  if (measuredRise === null && (!Number.isFinite(f.datum) || !Number.isFinite(f.height))) return false;
  const centre = measuredRise === null ? null : roofHeightAt(roofs, u, v);
  const top = measuredRise === null ? f.datum + f.height : centre === null ? NaN : centre + measuredRise;
  if (!Number.isFinite(top)) return false;
  // A surveyed exterior stack can extend beyond the eave when it also has a measured footing.
  const supported = y.filter(Number.isFinite);
  const hasFooting = Number.isFinite(f.base);
  if (supported.length < (hasFooting ? 2 : y.length)) return false;
  // When measured at an intersecting roof, the higher slope can cover part of the stack.
  const exposed = supported.filter(height => top >= height + 0.16);
  if (exposed.length < (measuredRise === null ? supported.length : 2)) return false;
  const mat = WALL_MAT[f.material] ?? MAT.BRICK;
  const col = isHex(f.colour) ? lin(f.colour) : f.material === 'stone' ? lin('#9a8f80') : lin('#8a4a3a');
  const roofBottom = Math.min(...supported) - 0.12;
  const bottom = hasFooting ? Math.min(f.base, roofBottom) : roofBottom;
  if (compact) {
    // A three-sided shaft keeps the measured height and extents on a full distant roof mesh.
    const ring = [[u, v + d], [u + w, v - d], [u - w, v - d]];
    for (let i = 0; i < ring.length; i++) W.wall(ring[i], ring[(i + 1) % ring.length], bottom, top, col, mat);
    W.face(ring.map(([x, z]) => [x, top, z]), col, mat, ring);
    return true;
  }
  const cap = detail && isHex(f.capColour);
  W.box3(u-w, u+w, bottom, top-(cap ? 0.09 : 0), v-d, v+d, col, mat, { top: !cap });
  if (cap) {
    const lip = clamp(Number.isFinite(f.capOverhang) ? f.capOverhang : 0.04, 0.02, 0.17);
    W.box3(u-w-lip, u+w+lip, top-0.09, top, v-d-lip, v+d+lip, lin(f.capColour), MAT.CONCRETE);
  }
  return true;
}

// ---------- features ----------

function roundArchDoor(W, P, s, y, w, h, door, surround, border) {
  const radius = w / 2;
  const rise = Math.min(radius, h * 0.45);
  const spring = y + h - rise;
  const segments = 11;
  const point = (i, inset) => {
    const angle = i * Math.PI / segments;
    return [s + Math.cos(angle) * (radius + inset), spring + Math.sin(angle) * (rise + inset)];
  };
  const panel = [[s - radius, y], [s + radius, y],
    ...Array.from({ length: segments + 1 }, (_, i) => point(i, 0))];
  W.face(panel.map(([x, height]) => P(x, height, 0.045)), door, MAT.DOOR,
    panel.map(([x, height]) => [(x - s + radius) / w, (height - y) / h]));
  const stone = (points, tint) => W.face(points.map(([x, height]) => P(x, height, 0.07)),
    scale(surround, tint), MAT.STONE, points.map(([x, height]) => [x - s, height - y]));
  for (const [left, right] of [[-radius - border, -radius], [radius, radius + border]]) {
    stone([[s + left, y], [s + right, y], [s + right, spring], [s + left, spring]], 0.97);
  }
  for (let i = 0; i < segments; i++) {
    stone([point(i, 0), point(i, border), point(i + 1, border), point(i + 1, 0)],
      [0.91, 1.09, 1.0, 1.04][i % 4]);
  }
}

/** Whether the shader can paint a sash of this colour: it knows only how light one is, not its hue. */
const neutral = colour => {
  const most = Math.max(...colour), spread = most - Math.min(...colour);
  return spread < 0.2 && (spread < 0.5 * most || most < 0.05);
};

// Window glass carries its opening in the colour (the shader reads it back): red holds the lights across
// plus how pale the sash is, green the lights up plus a mark, blue the room seed plus the opening's size in
// steps of 10 cm. The mark says the size and paint are there, whether a screen covers the lower sash, or that
// the shader has to set the glass back in its casing itself.
const GLASS_MARK = 0.02, GLASS_SCREEN = 0.03, GLASS_RECESS = 0.04;
function sashTint([cols, rows, seed], w, h, frame, mark) {
  const size = v => clamp(Math.round((v - 0.3) * 10), 0, 31);
  const luma = clamp(0.3 * frame[0] + 0.59 * frame[1] + 0.11 * frame[2], 0, 1);
  // A strongly coloured frame keeps its rails in that paint and shows no pale sash.
  const plain = neutral(frame);
  return [cols + (plain ? 0.008 + 0.032 * Math.sqrt(luma) : 0), rows + mark,
    (Math.floor(clamp(seed, 0, 0.999) * 64) + (size(w) * 32 + size(h) + 0.5) / 1024) / 64];
}

/** The sill under a window: how far it stands out, runs past the casing and hangs down, in metres. */
const SILLS = {
  flat: { out: 0.068, over: 0.004, drop: 0 },
  wood: { out: 0.095, over: 0.03, drop: -0.022 },
  rowlock: { out: 0.075, over: 0.03, drop: 0.022 },
  stone: { out: 0.085, over: 0.06, drop: 0.04 },
};

/** Rain washes the dust off a sill at its two ends: tapering stains in the wall's own finish. */
function sillStreaks(W, P, left, right, y, wall) {
  const strength = wall.streaks;
  for (const [i, x] of [left + 0.02, right - 0.02].entries()) {
    const seed = Math.abs(Math.sin((wall.u + x) * 12.9898 + y * 4.1 + i) * 43758.5453) % 1;
    const length = Math.min(0.3 + 0.75 * seed, y - wall.datum - 0.03);
    if (seed < 0.35 || length < 0.15) continue;
    const half = 0.035 + 0.045 * seed;
    const dark = scale(wall.col, 1 - strength * (0.55 + 0.45 * seed));
    const eave = W.eaveY;
    W.eaveY = wall.eaveY ?? null;
    // Darkest at its head under the sill, gone at the sides and the tip.
    const pts = [[x, y], [x - half, y], [x, y - length], [x + half, y]];
    W.face(pts.map(([a, b]) => P(a, b, 0.007)), pts.map((_, k) => k ? wall.col : dark), wall.mat,
      pts.map(([a, b]) => [wall.u + a, b - wall.datum]));
    W.eaveY = eave;
  }
}

function windowAt(...window) {
  window[0].glazed = true;
  window[0].joinery(() => drawWindow(...window));
}

function drawWindow(W, A, n, s, y0, w, h, o) {
  // A: wall start (local 2D), dir: along wall, n: outward normal. s: centre distance along the wall.
  const { dir, frame, glassTint, shutters, arched, lowerSash, casingWidth } = o;
  // Every window has a casing standing proud of the wall with the glass set back inside it. Where the frame is
  // plain and square the casing is one plate and the shader draws the depth of its opening; others are built.
  const pale = neutral(frame);
  const shaded = !arched && !lowerSash && (pale || W.lean > 0) && !o.casing && Math.round(glassTint[0] * 10) < 10;
  const fittedCasing = o.fittedCasing ?? !(W.lean > 1 || shaded);
  // The front windows also show the edges of the casing and a full sill.
  const edges = shaded && o.front && W.lean === 0;
  W.windows++;
  // `casing` paints the surround, sill and head; `frame` stays on the sash rails and bars.
  const casing = o.casing ?? frame;
  const P = (along, y, out) => [A[0] + dir[0] * along + n[0] * out, y, A[1] + dir[1] * along + n[1] * out];
  const l = s - w / 2;
  const r = s + w / 2;
  const fw = Number.isFinite(casingWidth) ? clamp(casingWidth, 0.035, 0.16) : 0.07;
  const rimDepth = fittedCasing ? 0.055 : edges ? 0.045 : 0.03;
  const glassDepth = fittedCasing ? 0.021 : edges ? 0.057 : 0.042;
  const outline = (pad) => {
    const half = w / 2 + pad;
    const points = [[s - half, y0 - pad], [s + half, y0 - pad]];
    if (!arched) return points.concat([[s + half, y0 + h + pad], [s - half, y0 + h + pad]]);
    // Shallow segmental transoms have a measured rise above the spring line.
    // Draw concentric arcs so the casing keeps its width across the crown.
    if (o.archRise > 0) {
      const radius = (w * w / 4 + o.archRise ** 2) / (2 * o.archRise);
      const centre = y0 + h + o.archRise - radius;
      const sweep = Math.asin(Math.min(1, half / (radius + pad)));
      for (let i = 0; i <= 12; i++) {
        const angle = sweep * (1 - i / 6);
        points.push([s + (radius + pad) * Math.sin(angle), centre + (radius + pad) * Math.cos(angle)]);
      }
      return points;
    }
    const segments = arched === 'pointed' ? 8 : lowerSash ? 14 : 10;
    for (let i = 0; i <= segments; i++) {
      const angle = i * Math.PI / segments;
      const x = Math.cos(angle);
      const lift = arched === 'pointed' ? Math.sqrt(Math.max(0, 4 - (Math.abs(x) + 1) ** 2)) : Math.sin(angle);
      points.push([s + x * half, y0 + h + lift * half]);
    }
    return points;
  };
  const inner = outline(0);
  const outer = outline(fw);
  // Terminate the two jambs on the sill. Its top, nose and underside also
  // form the lower casing, avoiding a second frame buried in the ledge.
  if (fittedCasing || edges) outer[0][1] = outer[1][1] = y0 - (edges ? 0.012 : 0);
  const rim = outer.map(([a, y]) => P(a, y, rimDepth));
  const glass = inner.map(([a, y]) => P(a, y, glassDepth));
  if (fittedCasing) {
    const edge = scale(casing, 0.73);
    const back = outer.map(([a, y]) => P(a, y, 0.004));
    for (let i = 1; i < inner.length; i++) {
      const j = (i + 1) % inner.length;
      const start = P(...inner[i], rimDepth);
      const end = P(...inner[j], rimDepth);
      W.face([rim[i], rim[j], end, start], casing, MAT.PLAIN);
      W.face([start, end, glass[j], glass[i]], edge, MAT.PLAIN);
      // The top edge of the head casing faces the eave, where nobody sees it.
      // Large buildings keep the side edges on the street front alone.
      if ((!W.lean || o.front) && Math.min(outer[i][1], outer[j][1]) < y0 + h) W.face([back[i], back[j], rim[j], rim[i]], edge, MAT.PLAIN);
    }
  } else {
    W.face(rim, casing, MAT.PLAIN);
    if (edges) for (const i of [0, 1]) {
      const j = 3 - i, side = [P(...outer[i], 0.004), P(...outer[j], 0.004), rim[j], rim[i]];
      W.face(i ? side : side.reverse(), scale(casing, 0.73), MAT.PLAIN);
    }
  }

  // Fitted rectangular sashes use the assigned trim paint. The shader still
  // handles the unequal panes of picture windows and the curved heads.
  const cols = Math.round(glassTint[0] * 10);
  const rows = Math.round(glassTint[1] * 10);
  // A strongly coloured sash has its own bars: the shader knows only how pale one is.
  const solidSashes = (fittedCasing || (shaded && !pale)) && (!arched || o.archRise > 0) && cols < 10;
  const headHeight = Math.max(...inner.map(([, y]) => y)) - y0;
  const paneTint = solidSashes || lowerSash ? [0, 0, glassTint[2]] : glassTint;
  const hung = rows === 2 && !arched && !lowerSash;
  // A picture group's fixed pane and side sashes are laid out by the shader.
  W.face(glass, fittedCasing && !arched && cols < 10 ? sashTint(paneTint, w, h, frame, hung && glassTint[2] < 0.72 ? GLASS_SCREEN : GLASS_MARK)
    : !fittedCasing && shaded ? sashTint(paneTint, w, h, frame, GLASS_RECESS) : paneTint, MAT.GLASS,
    inner.map(([a, y]) => [(a - l) / w, (y - y0) / headHeight]));
  const rail = (a, b, bottom, top) => {
    const depth = glassDepth + 0.016;
    W.face([P(a, bottom, depth), P(b, bottom, depth), P(b, top, depth), P(a, top, depth)], frame, MAT.PLAIN);
  };
  if (lowerSash) {
    const split = y0 + h * 0.49;
    rail(l, r, split - 0.035, split + 0.035);
    rail(l, r, y0 + h - 0.025, y0 + h + 0.025);
    for (const fraction of [1 / 3, 2 / 3]) {
      const at = l + w * fraction;
      rail(at - 0.028, at + 0.028, y0, split - 0.035);
    }
  } else if (solidSashes) {
    if (o.archRise > 0) rail(l, r, y0 + h - .03, y0 + h + .03);
    const mullion = Math.min(0.026, w / Math.max(1, cols) / 8);
    const sash = Math.min(0.02, h / Math.max(1, rows) / 8);
    for (let i = 1; i < cols; i++) {
      const at = l + w * i / cols;
      rail(at - mullion, at + mullion, y0, y0 + h);
    }
    for (let i = 1; i < rows; i++) {
      const at = y0 + h * i / rows;
      rail(l, r, at - sash, at + sash);
    }
  }
  if (fittedCasing || edges) {
    const kind = SILLS[o.sill ?? W.sill] ? o.sill ?? W.sill : 'wood';
    const { out, over, drop } = SILLS[kind], sillBack = edges ? rimDepth : glassDepth;
    const left = l - fw - over, right = r + fw + over;
    const bottom = y0 - fw - drop;
    const paint = kind === 'stone' ? lin('#b6ad9d') : kind === 'rowlock' ? o.wall?.brick ?? lin('#8a5a48') : casing;
    const mat = kind === 'stone' ? MAT.CONCRETE : kind === 'rowlock' ? MAT.BRICK : MAT.PLAIN;
    // Bricks on edge: their bed joints stand upright, so the courses count along the wall.
    const uv = (a, up) => mat === MAT.PLAIN ? undefined : kind === 'rowlock' ? [0.02 + up, 5 + a] : [a, 5 + up];
    const quad = (pts, k) => W.face(pts.map(p => P(...p)), scale(paint, k), mat,
      mat === MAT.PLAIN ? undefined : pts.map(([a, y, d]) => uv(a, y - bottom + (k === 1 ? out - d : 0))));
    const lip = y0 - (kind === 'flat' ? 0.012 : 0.02);
    // It falls away from the glass, ends in a square nose and shows its underside from below.
    quad([[left, lip, out], [right, lip, out], [right, y0, sillBack], [left, y0, sillBack]], 1);
    quad([[left, bottom, out], [right, bottom, out], [right, lip, out], [left, lip, out]], .93);
    quad([[left, bottom, 0], [left, bottom, out], [left, lip, out], [left, y0, 0]], .76);
    quad([[right, bottom, out], [right, bottom, 0], [right, y0, 0], [right, lip, out]], .76);
    if (W.wallDatum === null || bottom > W.wallDatum + 0.9) {
      quad([[right, bottom, out], [left, bottom, out], [left, bottom, 0], [right, bottom, 0]], .62);
    }
    if (o.wall?.streaks > 0 && !W.lean) sillStreaks(W, P, left, right, bottom, o.wall);
  } else {
    const left = l - .09, right = r + .09;
    const sy = y0 - fw + .025, bottom = y0 - fw - .03;
    W.face([P(left, sy, .018), P(right, sy, .018), P(right, sy, .095), P(left, sy, .095)], casing, MAT.PLAIN);
    W.face([P(left, bottom, .095), P(right, bottom, .095), P(right, sy, .095), P(left, sy, .095)], scale(casing, .90), MAT.PLAIN);
  }
  // Keep the sill, drip cap and shutter fasteners in the facade batch.
  // A cast lintel bears on the masonry beyond the window opening. Painted
  // wood heads instead have a thinner projecting lip with a sloping top.
  if (o.head && !arched) {
    const masonry = o.head === 'lintel';
    const over = masonry ? .144 : o.head === 'cornice' ? .11 : .065;
    const depth = masonry ? .065 : o.head === 'cornice' ? .116 : .082;
    const base = y0 + h + fw - .017;
    const top = base + (masonry ? .104 : o.head === 'cornice' ? .069 : .033);
    const paint = masonry ? lin('#b6ad9d') : casing;
    const a = l - fw - over, b = r + fw + over;
    const A = P(a, base, depth), B = P(b, base, depth), C = P(b, top, depth), D = P(a, top, depth);
    const Y = P(a, top + .011, .003), Z = P(b, top + .011, .003);
    const L = P(a, base, .003), R = P(b, base, .003);
    W.face([A, B, C, D], paint, masonry ? MAT.CONCRETE : MAT.PLAIN,
      [[0, 0], [b - a, 0], [b - a, top - base], [0, top - base]]);
    W.face([D, C, Z, Y], paint, MAT.PLAIN);
    W.face([L, R, B, A], scale(paint, .53), MAT.PLAIN);
    W.face([L, A, D, Y], scale(paint, .78), MAT.PLAIN);
    W.face([B, R, Z, C], scale(paint, .78), MAT.PLAIN);
  }
  if (shutters) {
    const sw = Math.min(0.45, w * 0.42);
    for (const left of [l - fw - sw - 0.04, r + fw + 0.04]) {
      const right = left + sw;
      W.face([P(left, y0, 0.05), P(right, y0, 0.05), P(right, y0 + h, 0.05), P(left, y0 + h, 0.05)],
        shutters, MAT.LOUVER, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      if (fittedCasing) {
        // The outside edges of the shutters stand proud of the lap siding.
        const edge = left < l ? left : right;
        W.face([P(edge, y0, 0), P(edge, y0, .05), P(edge, y0 + h, .05), P(edge, y0 + h, 0)],
          scale(shutters, .62), MAT.PLAIN);
        if (o.head === 'cornice' && h > .86) {
          const hinge = left < l ? right : left;
          const tip = hinge + (left < l ? -1 : 1) * sw * .47;
          for (const y of [y0 + .113, y0 + h - .113]) {
            W.face([P(hinge, y - .021, .056), P(tip, y - .011, .056),
              P(tip, y + .011, .056), P(hinge, y + .021, .056)], lin('#35322e'), MAT.PLAIN);
          }
        }
      }
    }
  }
}

/**
 * A casing round an opening from `bottom` up to `top`: a jamb each side and a head, standing `proud` of the
 * wall and returning to `inner`, the depth of the door or pane inside it.
 */
function openingCasing(W, P, left, right, bottom, top, width, proud, inner, colour, material = MAT.PLAIN, head = width) {
  const edge = scale(colour, 0.74);
  const quad = (pts, c) => W.face(pts.map(p => P(...p)), c, material);
  if (W.lean > 1) {
    // A plain board behind the leaf.
    const d = inner - 0.006;
    quad([[left - width, bottom, d], [right + width, bottom, d], [right + width, top + head, d], [left - width, top + head, d]], colour);
    return;
  }
  quad([[left - width, bottom, proud], [left, bottom, proud], [left, top, proud], [left - width, top + head, proud]], colour);
  quad([[right, bottom, proud], [right + width, bottom, proud], [right + width, top + head, proud], [right, top, proud]], colour);
  quad([[left, top, proud], [right, top, proud], [right + width, top + head, proud], [left - width, top + head, proud]], colour);
  quad([[left, bottom, proud], [left, bottom, inner], [left, top, inner], [left, top, proud]], edge);
  quad([[right, bottom, inner], [right, bottom, proud], [right, top, proud], [right, top, inner]], edge);
  quad([[left, top, inner], [right, top, inner], [right, top, proud], [left, top, proud]], scale(colour, 0.6));
  W.joinery(() => {
    if (W.lean) return;
    quad([[left - width, bottom, 0], [left - width, bottom, proud], [left - width, top + head, proud], [left - width, top + head, 0]], edge);
    quad([[right + width, bottom, proud], [right + width, bottom, 0], [right + width, top + head, 0], [right + width, top + head, proud]], edge);
  });
}
// Doors hang behind the face of their casing. Whatever is fixed to a door moves back with it.
const DOOR_CASING = 0.066, DOOR_LEAF = 0.018, GARAGE_CASING = 0.052, GARAGE_LEAF = 0.012;
const setBack = (P, by) => (along, y, out) => P(along, y, out - by);

/** A narrow light beside a door, with its own casing down to the floor. */
function sidelight(W, P, a, c, bottom, top, trim, tint) {
  openingCasing(W, P, a, c, bottom, top, 0.05, DOOR_CASING - 0.004, DOOR_LEAF, trim);
  W.face([P(a, bottom, 0.03), P(c, bottom, 0.03), P(c, bottom + 0.3, 0.03), P(a, bottom + 0.3, 0.03)], scale(trim, 0.94), MAT.PLAIN);
  W.face([P(a, bottom + 0.3, 0.03), P(c, bottom + 0.3, 0.03), P(c, bottom + 0.3, DOOR_LEAF), P(a, bottom + 0.3, DOOR_LEAF)], trim, MAT.PLAIN);
  W.face([P(a, bottom + 0.3, DOOR_LEAF), P(c, bottom + 0.3, DOOR_LEAF), P(c, top, DOOR_LEAF), P(a, top, DOOR_LEAF)],
    tint, MAT.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
}

function garageLeaf(W, P, center, bottom, width, height, colour, fit = {}, defaultGlazing = false) {
  const half = width / 2;
  const points = [
    P(center - half, bottom, 0.04), P(center + half, bottom, 0.04),
    P(center + half, bottom + height, 0.04), P(center - half, bottom + height, 0.04),
  ];
  if (fit.panel === 'sectional-glazed') {
    const sections = width >= 3.5 ? 4 : 2;
    W.face(points, colour, MAT.SECTIONAL_GARAGE, [[0, 0], [sections, 0], [sections, 6], [0, 6]]);
    return;
  }

  // These UVs count panels across the door and courses down from the header.
  const [columns, rows] = Array.isArray(fit.panels) ? fit.panels : [];
  const across = clamp(Number.isInteger(columns) ? columns : Math.round(width / 0.62), 1, 16);
  const down = clamp(Number.isInteger(rows) ? rows : Math.round(height / 0.535), 1, 12);
  const paired = fit.windows === 'pair';
  const panes = Number.isInteger(fit.windows) && fit.windows >= 1 && fit.windows <= 8 ? fit.windows : 0;
  const glazedStrip = fit.windows !== 'fan' && !paired && !panes && (fit.windows || defaultGlazing);
  const u0 = fit.panel === 'flush' && !glazedStrip ? 0.31 : 0;
  const u1 = u0 || (Number.isInteger(columns) ? across * 0.62 : width);
  const v = Number.isInteger(rows) ? down * 0.535 : height;
  W.face(points, colour, glazedStrip ? MAT.GARAGEWIN : MAT.GARAGE, [[u0, 0], [u1, 0], [u1, v], [u0, v]]);
  if (fit.straps) {
    // Black strap iron with a tapered spear end and central pulls.
    const iron = lin('#242423');
    for (const sign of [-1, 1]) {
      const at = (x, y) => P(center + sign * x, bottom + y, .061);
      const edge = half - .062;
      for (const y of [.26, height - .26]) {
        W.face([at(edge, y - .039), at(edge, y + .039), at(edge - .29, y + .023),
          at(edge - .39, y), at(edge - .29, y - .023)], iron, MAT.PLAIN);
      }
      W.face([at(.067, .81), at(.1, .81), at(.1, 1.05), at(.067, 1.05)], iron, MAT.PLAIN);
    }
  }
  if (fit.windows === 'fan') {
    // A shallow elliptical fanlight with radial spokes cut from the garage's top course.
    const arc = t => P(center + width * .405 * Math.cos(t), bottom + height * (.80 + .13 * Math.sin(t)), .056);
    const hub = P(center, bottom + height * .80, .056);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 8 + .04, b = (i + 1) * Math.PI / 8 - .04;
      W.face([hub, arc(a), arc(b)], [0, 0, .23], MAT.GLASS, [[.5, 0], [.5 + .5 * Math.cos(a), Math.sin(a)], [.5 + .5 * Math.cos(b), Math.sin(b)]]);
    }
  }
  if (!paired && !panes) return;

  const surveyedPanels = Number.isInteger(rows);
  const paneHalf = paired ? Math.min(0.21, width / 10) : width * 0.30 / panes;
  const low = bottom + height * (surveyedPanels ? 1 - 0.76 / down : 0.60);
  const high = bottom + height * (surveyedPanels ? 1 - 0.24 / down : 0.75);
  const stride = surveyedPanels ? 1 : 0.82;
  const centers = paired ? [center - width * 0.29, center + width * 0.29]
    : Array.from({ length: panes }, (_, i) => center + width * stride * ((i + 0.5) / panes - 0.5));
  const grid = Array.isArray(fit.windowGrid) ? fit.windowGrid : [];
  const paneBars = [0, 1].map(i => Number.isInteger(grid[i]) ? clamp(grid[i], 1, 4) / 10 : 0);
  for (const x of centers) {
    W.face([P(x - paneHalf, low, 0.05), P(x + paneHalf, low, 0.05),
      P(x + paneHalf, high, 0.05), P(x - paneHalf, high, 0.05)],
      [...paneBars, 0.18], MAT.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
}

/** Spread `k` items over the free parts of [0, L] (blocked intervals removed), evenly. */
function spread(L, k, blocked, margin, width) {
  if (k <= 0) return [];
  const free = [];
  let at = margin;
  const bl = blocked.filter((b) => b[1] > 0 && b[0] < L).sort((a, b) => a[0] - b[0]);
  for (const [b0, b1] of bl) {
    if (b0 - at > width) free.push([at, b0]);
    at = Math.max(at, b1);
  }
  if (L - margin - at > width) free.push([at, L - margin]);
  const total = free.reduce((s, f) => s + (f[1] - f[0]), 0);
  if (total <= 0) return [];
  // Allocate by length, then cap by what fits.
  const out = [];
  let left = k;
  const alloc = free.map((f) => (f[1] - f[0]) / total * k);
  const counts = alloc.map(Math.floor);
  let rem = k - counts.reduce((a, b) => a + b, 0);
  const order = alloc.map((a, i) => [a - Math.floor(a), i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) { if (rem <= 0) break; counts[i]++; rem--; }
  free.forEach((f, i) => {
    const n = Math.min(counts[i], Math.floor((f[1] - f[0]) / (width + 0.35)));
    for (let j = 0; j < n; j++) out.push(f[0] + ((j + 0.5) * (f[1] - f[0])) / n);
    left -= n;
  });
  return out;
}

const FAR_EAVE_OVERHANG = 0.3;
const FAR_HOUSE_TRIANGLE_BUDGET = 60;

/** World-space reach of a fitted roof and its eaves beyond the building footprint. */
function surveyedRoofReach(parts, frame, outline, overhang) {
  const xs = outline.map(p => p[0]);
  const zs = outline.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const z0 = Math.min(...zs), z1 = Math.max(...zs);
  let reach = 0;
  for (const { u0, u1, v0, v1 } of parts) {
    for (const u of [u0 - overhang, u1 + overhang]) {
      for (const v of [v0 - overhang, v1 + overhang]) {
        const [x, z] = frame.toWorld(u, v);
        reach = Math.max(reach, x0 - x, x - x1, z0 - z, z - z1);
      }
    }
  }
  return reach;
}

/** The far version: boxes and roofs in the right colours, a few dozen triangles. */
function farBuilding(W, { ring, rects, parts, base, floor, eY, pitch, roofType, mainAxis, wallCol, wallMat, roofCol, roofMat, treat, preservePeak, wallBounds }) {
  const flat = roofType === 'flat' && !parts;
  if (flat && ring.length <= 16) {
    const top = eY + (treat === 'residential' ? 0.25 : 0.6);
    for (let i = 0; i < ring.length; i++) W.wall(ring[i], ring[(i + 1) % ring.length], base, top, wallCol, wallMat, 0, floor);
    const contour = ring.map((p) => new THREE.Vector2(p[0], p[1]));
    for (const t of THREE.ShapeUtils.triangulateShape(contour, [])) W.face(t.map((i) => [ring[i][0], eY, ring[i][1]]).reverse(), roofCol, roofMat, t.map((i) => [ring[i][0], ring[i][1]]).reverse());
    return { roofs: [], roofRects: [] };
  }
  const list = rects.slice(0, 3);
  if (parts?.length > 3) {
    if (preservePeak) {
      const tallest = parts.reduce((a, b) => (b.surveyedPeak ?? -Infinity) > (a.surveyedPeak ?? -Infinity) ? b : a);
      if (!list.includes(tallest)) list[2] = tallest;
    }
    // A small surveyed wing can reach farther than the three largest pieces. Spend the final
    // distant-mesh section on the piece that extends the silhouette most.
    const u0 = Math.min(...list.map(r => r.u0)), u1 = Math.max(...list.map(r => r.u1));
    const v0 = Math.min(...list.map(r => r.v0)), v1 = Math.max(...list.map(r => r.v1));
    const extension = r => Math.max(0, u0 - r.u0) + Math.max(0, r.u1 - u1)
      + Math.max(0, v0 - r.v0) + Math.max(0, r.v1 - v1);
    const wing = parts.filter(r => !list.includes(r)).reduce((best, r) => extension(r) > extension(best) ? r : best);
    list.push(wing);
  }
  // Wings meet and overlap, so many of their walls and gable ends stand inside a neighbouring wing or in the plane of its
  // wall: those are never seen. No roof dips between two points under it, so the top corners of each settle it.
  const faces = [], roofs = [], boxes = [];
  list.forEach((r, i) => {
    const top = r.eY ?? eY;
    // An annex wing stands outside the surveyed walls and keeps its own sides.
    const bounds = r.annex === true ? null : wallBounds;
    const u0 = Math.max(r.u0, bounds?.u0 ?? r.u0);
    const u1 = Math.min(r.u1, bounds?.u1 ?? r.u1);
    const v0 = Math.max(r.v0, bounds?.v0 ?? r.v0);
    const v1 = Math.min(r.v1, bounds?.v1 ?? r.v1);
    const axis = r.axis ?? (i === 0 ? mainAxis : (r.u1 - r.u0 >= r.v1 - r.v0 ? 'u' : 'v'));
    const ft = r.type ?? (flat ? 'flat' : roofType);
    if (u1 > u0 && v1 > v0) {
      const c = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      const defaultTop = top + (flat ? 0.5 : 0);
      const [e0, e1] = r.measuredEaves ?? [defaultTop, defaultTop];
      const across = axis === 'u' ? 1 : 0;
      const [start, end] = axis === 'u' ? [r.v0, r.v1] : [r.u0, r.u1];
      const eaveAt = point => {
        const at = point[across];
        if (at === start) return e0;
        if (at === end) return e1;
        return e0 + (e1 - e0) * ((at - start) / (end - start));
      };
      boxes[i] = [u0, v0, u1, v1];
      for (let k = 0; k < 4; k++) {
        const a = c[k], b = c[(k + 1) % 4], [ou, ov] = [[0, -0.02], [0.02, 0], [0, 0.02], [-0.02, 0]][k];
        const foot = r.base ?? base, y0 = eaveAt(a), y1 = eaveAt(b);
        faces.push({ i, foot, out: [ou, ov], tops: [[a[0], y0, a[1]], [b[0], y1, b[1]]],
          draw: () => W.wall(a, b, foot, y0, wallCol, wallMat, 0, floor, y1) });
      }
    }
    roofs.push(roofOver(W, r, { type: ft === 'gambrel' && !r.measuredGambrel ? 'gable' : ft, axis, eY: top, pitch: r.pitch ?? pitch, o: FAR_EAVE_OVERHANG, col: r.roofCol ?? roofCol, mat: roofMat,
      wallCol, wallMat, gableCol: wallCol, gableMat: wallMat, trim: wallCol, detail: false, fillEaves: false,
      gableEnd: (out, tops, draw) => faces.push({ i, foot: Math.min(...tops.map(p => p[1])), out, tops, draw }) }));
  });
  // Wing j hides a face when the space 2 cm before it is inside the wing. Of two faces in one plane the earlier stays.
  const inside = (j, tops, ou, ov, e) => {
    const [u0, v0, u1, v1] = boxes[j];
    return tops.every(([u, y, v]) => u + ou > u0 - e && u + ou < u1 + e && v + ov > v0 - e && v + ov < v1 + e
      && (roofs[j].heightAt(u + ou, v + ov) ?? -Infinity) >= y - 1e-6);
  };
  const hides = (j, { i, foot, out, tops }) => (list[j].base ?? base) <= foot
    && (inside(j, tops, ...out, 1e-6) || (j < i && inside(j, tops, 0, 0, 0.02)));
  for (const face of faces) if (!boxes.some((_, j) => j !== face.i && hides(j, face))) face.draw();
  return { roofs, roofRects: list };
}

// ---------- the builder ----------

const FORM_WALL = {
  ranch: [2.4, 3.2], 'raised-ranch': [2.4, 2.9], 'split-level': [2.4, 3.0], 'two-storey': [5.0, 6.4], 'one-and-half': [2.4, 3.3],
  bungalow: [2.4, 3.2], duplex: [2.4, 6.2], mobile: [2.1, 2.6], commercial: [3.0, 30], other: [2.4, 8],
};
const MAX_PORCH_STEPS = 5;
const PORCH_STEP_DEPTH = 0.3;
const FITTED_ENTRY_LANDING_DEPTH = 1.1;

// A wall-mounted lantern. The dark rails and warm panes share one material
// with the building so an entire street needs no extra lights or draw calls.
function lantern(W, P, s, y, post = false) {
  const metal = lin('#38332e');
  const outline = [[-.09, 0], [-.09, .17], [.09, .17], [.09, 0]];
  const ring = (h, k) => outline.map(([x, d]) => P(s + x * k, y + h, (d - (post ? .085 : 0)) * k));
  const lower = ring(-.12, .78), upper = ring(.11, 1);
  const cap = ring(.12, 1.16);
  const peak = P(s, y + .23, post ? 0 : .05);
  for (let i = 0; i < (post ? 4 : 3); i++) {
    const j = (i + 1) % 4;
    W.face([lower[i], lower[j], upper[j], upper[i]], metal, MAT.PORCH_LAMP,
      [[0, 0], [1, 0], [1, 1], [0, 1]]);
    W.face([upper[i], upper[j], cap[j], cap[i]], metal, MAT.PLAIN);
    W.face([cap[i], cap[j], peak], metal, MAT.PLAIN);
  }
  W.face(lower, metal, MAT.PLAIN);
}

function octagonalVent(W, P, s, y, width, height, rim) {
  const corners = [[-0.42, -1], [0.42, -1], [1, -0.42], [1, 0.42],
    [0.42, 1], [-0.42, 1], [-1, 0.42], [-1, -0.42]];
  for (const [ratio, depth, colour] of [[1, 0.047, rim], [0.76, 0.052, scale(rim, 0.58)]]) {
    const points = corners.map(([a, b]) => P(s + a * width * ratio, y + b * height * ratio, depth));
    W.face(points, colour, MAT.PLAIN);
  }
  for (const fraction of [-0.45, -0.15, 0.15, 0.45]) {
    const yy = y + height * fraction;
    const halfSlat = width * (0.74 - 0.4 * Math.abs(fraction));
    W.face([P(s - halfSlat, yy, 0.06), P(s + halfSlat, yy, 0.06),
      P(s + halfSlat, yy + height * 0.066, 0.06), P(s - halfSlat, yy + height * 0.066, 0.06)], rim, MAT.PLAIN);
  }
}

// A round louvred gable vent (`shape: 'round'`): a rim disc, a dark opening and level slats
// cut to the circle. `width` and `height` are half sizes, as for octagonalVent.
function roundVent(W, P, s, y, width, height, rim) {
  const SEG = 16;
  for (const [ratio, depth, colour] of [[1, 0.047, rim], [0.8, 0.052, scale(rim, 0.4)]]) {
    const points = Array.from({ length: SEG }, (_, i) => {
      const a = i * 2 * Math.PI / SEG;
      return P(s + Math.cos(a) * width * ratio, y + Math.sin(a) * height * ratio, depth);
    });
    W.face(points, colour, MAT.PLAIN);
  }
  for (const fraction of [-0.48, -0.16, 0.16, 0.48]) {
    const yy = y + height * 0.8 * fraction;
    const halfSlat = width * 0.8 * Math.sqrt(Math.max(0, 1 - (fraction + 0.05) ** 2)) - 0.01;
    W.face([P(s - halfSlat, yy, 0.058), P(s + halfSlat, yy, 0.058),
      P(s + halfSlat, yy + height * 0.09, 0.058), P(s - halfSlat, yy + height * 0.09, 0.058)], scale(rim, 0.82), MAT.PLAIN);
  }
}

function fittedPorchDepth(spec) {
  return clamp(Number.isFinite(spec.depth) ? spec.depth : 1.8, 0.6, Number.isFinite(spec.eaveDrop) ? 8 : 4);
}

/**
 * A metal window awning (`awning: { colour, stripe?, depth?, drop?, valance?, valanceColour? }`
 * on a fitted window): a sloped hood from just above the head, side cheeks and a front valance.
 * Returns how far it projects from the wall.
 */
function windowAwning(W, P, s, head, w, spec, trim) {
  const depth = clamp(Number.isFinite(spec.depth) ? spec.depth : 0.65, 0.25, 1.4);
  const drop = clamp(Number.isFinite(spec.drop) ? spec.drop : 0.5, 0.1, 1.2);
  const valance = clamp(Number.isFinite(spec.valance) ? spec.valance : 0.14, 0, 0.4);
  const colour = isHex(spec.colour) ? lin(spec.colour) : trim;
  const stripe = isHex(spec.stripe) ? lin(spec.stripe) : null;
  const a = s - w / 2 - 0.1, b = s + w / 2 + 0.1;
  const high = head + 0.14 + drop, low = head + 0.14;
  const strips = stripe ? clamp(Math.round((b - a) / 0.2), 3, 12) : 1;
  for (let i = 0; i < strips; i++) {
    const x0 = a + (b - a) * i / strips, x1 = a + (b - a) * (i + 1) / strips;
    W.face([P(x0, high, 0.02), P(x1, high, 0.02), P(x1, low, depth), P(x0, low, depth)],
      stripe && i % 2 ? stripe : colour, MAT.METAL, [[0, 0], [x1 - x0, 0], [x1 - x0, 1], [0, 1]]);
  }
  if (valance > 0) {
    W.face([P(a, low - valance, depth), P(b, low - valance, depth), P(b, low, depth), P(a, low, depth)].reverse(),
      isHex(spec.valanceColour) ? lin(spec.valanceColour) : colour, MAT.METAL);
  }
  for (const x of [a, b]) {
    W.face([P(x, high, 0.02), P(x, low, depth), P(x, low - valance, depth), P(x, high - drop * 0.75, 0.02)], scale(colour, 0.85), MAT.METAL);
  }
  return depth + 0.05;
}

/** A porch gable's own fill (`gableColour`, `gableMaterial`), as used with `roofTieIn` or `gableFill`. */
const porchGableCol = (spec, col) => isHex(spec.gableColour) ? lin(spec.gableColour) : col;
const porchGableMat = spec => WALL_MAT[spec.gableMaterial] ?? MAT.PLAIN;

// A rectangular louvred gable vent (`shape: 'rect'`): a rim, a dark opening and level slats.
// `width` and `height` are half sizes, as for octagonalVent.
function rectVent(W, P, s, y, width, height, rim) {
  const quad = (x0, x1, y0, y1, out, colour) => W.face([P(x0, y0, out), P(x1, y0, out), P(x1, y1, out), P(x0, y1, out)], colour, MAT.PLAIN);
  quad(s - width, s + width, y - height, y + height, 0.047, rim);
  const inner = Math.min(0.055, width * 0.25, height * 0.25);
  quad(s - width + inner, s + width - inner, y - height + inner, y + height - inner, 0.052, scale(rim, 0.38));
  const slats = clamp(Math.round((2 * height - 2 * inner) / 0.075), 2, 8);
  const pitch = (2 * height - 2 * inner) / slats;
  for (let i = 0; i < slats; i++) {
    const low = y - height + inner + pitch * (i + 0.3);
    quad(s - width + inner, s + width - inner, low, low + pitch * 0.45, 0.058, scale(rim, 0.82));
  }
}

/**
 * The pieces of the side A-B of a counter-clockwise rectangle that face open ground rather
 * than the footprint `ring` (a side against or inside the footprint is dropped).
 */
function outsideRuns(A, B, ring) {
  const du = B[0] - A[0], dv = B[1] - A[1];
  const L = Math.hypot(du, dv);
  if (L < 0.05) return [];
  const ts = [0, 1];
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    const eu = q[0] - p[0], ev = q[1] - p[1];
    const den = du * ev - dv * eu;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((p[0] - A[0]) * ev - (p[1] - A[1]) * eu) / den;
    const s = ((p[0] - A[0]) * dv - (p[1] - A[1]) * du) / den;
    if (t > 1e-4 && t < 1 - 1e-4 && s >= -1e-6 && s <= 1 + 1e-6) ts.push(t);
  }
  ts.sort((a, c) => a - c);
  const runs = [];
  for (let i = 0; i < ts.length - 1; i++) {
    const t0 = ts[i], t1 = ts[i + 1];
    if ((t1 - t0) * L < 0.05) continue;
    const tm = (t0 + t1) / 2;
    // Probe just outside the rectangle: against the footprint, the probe lands inside it.
    const probe = [A[0] + du * tm + dv / L * 0.12, A[1] + dv * tm - du / L * 0.12];
    if (inside(probe[0], probe[1], ring)) continue;
    const a = [A[0] + du * t0, A[1] + dv * t0], c = [A[0] + du * t1, A[1] + dv * t1];
    const last = runs[runs.length - 1];
    if (last && Math.hypot(last[1][0] - a[0], last[1][1] - a[1]) < 1e-6) last[1] = c;
    else runs.push([a, c]);
  }
  return runs;
}

/** A closed local ring moved `d` metres inward (outward when negative), with mitred corners. */
function offsetRing(ring, d) {
  const n = ring.length;
  const normal = (p, q) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; // inward for a counter-clockwise ring
  };
  return ring.map((p, i) => {
    const a = normal(ring[(i + n - 1) % n], p);
    const c = normal(p, ring[(i + 1) % n]);
    const k = d / Math.max(0.25, 1 + a[0] * c[0] + a[1] * c[1]);
    return [p[0] + (a[0] + c[0]) * k, p[1] + (a[1] + c[1]) * k];
  });
}

/**
 * A mansard over a flat-roofed outline (`fit.mansard`): soffit and fascia at the wall head,
 * a steep band from the eave line up and in by `run`, and a flat top over the inset outline.
 */
function mansardRoof(W, ring, { base, top, run, overhang, col, mat }, { trim, detail }) {
  // Shrink the run until the inset outline stays a simple ring with the same edge directions.
  let inner = null;
  for (let r = run; r >= 0.05 && !inner; r *= 0.6) {
    const candidate = offsetRing(ring, r);
    const sameWay = candidate.every((p, i) => {
      const j = (i + 1) % ring.length;
      return (candidate[j][0] - p[0]) * (ring[j][0] - ring[i][0]) + (candidate[j][1] - p[1]) * (ring[j][1] - ring[i][1]) > 0;
    });
    if (sameWay && polyArea(candidate) > 0.2 * polyArea(ring)) inner = candidate;
  }
  if (!inner) return null;
  const outer = overhang > 0 ? offsetRing(ring, -overhang) : ring;
  let along = 0;
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    const L = Math.hypot(ring[j][0] - ring[i][0], ring[j][1] - ring[i][1]);
    const slant = Math.hypot(top - base, run + overhang);
    W.face([[outer[i][0], base, outer[i][1]], [outer[j][0], base, outer[j][1]], [inner[j][0], top, inner[j][1]], [inner[i][0], top, inner[i][1]]],
      col, mat, [[along, 0], [along + L, 0], [along + L, slant], [along, slant]]);
    if (detail && overhang > 0) {
      W.face([[ring[i][0], base, ring[i][1]], [outer[i][0], base, outer[i][1]], [outer[j][0], base, outer[j][1]], [ring[j][0], base, ring[j][1]]],
        scale(trim, 0.8), MAT.PLAIN);
      W.wall(outer[i], outer[j], base - 0.16, base, trim, MAT.PLAIN);
    }
    along += L;
  }
  const contour = inner.map(p => new THREE.Vector2(p[0], p[1]));
  for (const t of THREE.ShapeUtils.triangulateShape(contour, [])) {
    W.face(t.map(i => [inner[i][0], top, inner[i][1]]).reverse(), scale(col, 0.92), MAT.MEMBRANE);
  }
  // Heights on the band rise linearly from the outer eave line to the inset top.
  const distanceTo = (u, v, loop) => Math.min(...loop.map((p, i) => {
    const q = loop[(i + 1) % loop.length];
    const du = q[0] - p[0], dv = q[1] - p[1];
    const t = clamp(((u - p[0]) * du + (v - p[1]) * dv) / Math.max(1e-9, du * du + dv * dv), 0, 1);
    return Math.hypot(u - p[0] - du * t, v - p[1] - dv * t);
  }));
  return {
    heightAt: (u, v) => inside(u, v, inner) ? top : inside(u, v, outer)
      ? base + (top - base) * clamp(1 - distanceTo(u, v, inner) / Math.max(0.05, run + overhang), 0, 1) : null,
    ridgeY: top, parapet: 0,
  };
}

// Near triangles of an ordinary house, and of any larger building. The few that would pass this get
// plainer windows (Writer.lean).
export const NEAR_HOUSE_TRIANGLES = 1500, NEAR_BUILDING_TRIANGLES = 2500;
// From here on the front windows of a house have the simpler casing and sill of the others.
const LEAN_TRIANGLES = 600;

/**
 * Build one building into `buf`.
 * @param {object} b building from course.json
 * @param {{ground: (x, z) => number, lod?: 'near'|'far', style?: object, roofColourAt?: Function}} opts
 * @returns {{triangles, bounds: [minX, minY, minZ, maxX, maxY, maxZ], style, signs, floor, allowance}}
 */
export function buildBuilding(buf, b, options = {}) {
  const from = GEOMETRY_ATTRIBUTES.map(([key]) => buf[key].length), indices = buf.idx.length;
  const service = options.lod === 'far' ? null : serviceEntry(b);
  let built = drawBuilding(buf, b, options, 0);
  const limit = ['residential', 'garage', 'shed'].includes(built.style?.treatment) ? NEAR_HOUSE_TRIANGLES : NEAR_BUILDING_TRIANGLES;
  // Rarely, what is drawn after the joinery takes the building over a limit: then all of it is drawn again.
  const over = r => r.triangles + (service ? SERVICE_TRIANGLES : 0) >= limit || r.lean === 0 && r.triangles - r.extra >= LEAN_TRIANGLES;
  while (built.lean < 2 && built.windows > 0 && over(built)) {
    GEOMETRY_ATTRIBUTES.forEach(([key], i) => { buf[key].length = from[i]; });
    buf.idx.length = indices;
    built = drawBuilding(buf, b, options, built.lean + 1);
  }
  if (service) {
    built.triangles += drawServiceEntry(buf, service, options.ground, MAT, limit - 1 - built.triangles);
    built.bounds[4] = Math.max(built.bounds[4], service.head);
  }
  return built;
}

function drawBuilding(buf, b, { ground, lod = 'near', style, roofColourAt, fit: fitGiven, yardWorld }, lean) {
  const cherryChurch = isCherryFirstChristian(b);
  if (b.nightclub || b.campusExterior || b.golfClub || cherryChurch || ['springhill-laundry', 'barnabas-home'].includes(b.frontage)) style = undefined;
  const S = style && style.treatment ? style : resolveStyle(b, style ?? b.style, { roofColourAt });
  if (b.nightclub || b.photoVenue === 'roller' || b.photoVenue === 'seasons') {
    const start = buf.pos.length, before = buf.triangles;
    const floor = ground(b.door[0], b.door[1]) + .025;
    const result = b.nightclub ? nightFront(buf, b, {ground, lod, mat:MAT}) ?? {} : b.photoVenue === 'roller'
      ? buildRollerFront(buf, b, { ground, lod, mat: MAT })
      : buildSeasonsFront(buf, b, { ground: floor, lod, mat: MAT });
    const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = start; i < buf.pos.length; i++) {
      const k = i % 3;
      bounds[k] = Math.min(bounds[k], buf.pos[i]);
      bounds[k + 3] = Math.max(bounds[k + 3], buf.pos[i]);
    }
    return { bounds, triangles: buf.triangles - before, signs: result.signs ?? [], style: S, floor,
      warnings: [], eave: b.height, ridge: bounds[4] - floor, allowance: 3 };
  }
  if (isSupercenter(b)) return buildSupercenter(buf, b, { ground, lod, style: S, mat: MAT });
  if (b.frontage === 'locust-victorian') return buildLocustVictorian(buf, b, { ground, lod, style: S, mat: MAT });
  const downtown = b.locustRow ?? b.washingtonSouth ?? b.walnutRow ?? b.civicBlock ?? b.cherryBlock ?? washingtonSite(b);
  if (downtown) return buildWashingtonFront(buf, b, downtown, { ground, lod, style: S, mat: MAT });
  if (b.frontage === 'springhill-laundry') return buildSpringhillLaundry(buf, b, { ground, lod, style: S, mat: MAT });
  const storefront = storefrontFor(b);
  const fr = makeFrame(b);
  const W = new Writer(buf, fr, S.metalPanelWidth);
  // Shops, schools and works have their joinery on the street side alone.
  W.lean = Math.max(lean, ['residential', 'garage', 'shed', 'church'].includes(S.treatment) ? 0 : 1);
  const detail = lod === 'near';
  const service = detail ? serviceEntry(b) : null;
  const fit = fitGiven ?? b.fit ?? null;
  const features = Array.isArray(fit?.features) ? fit.features.filter(f => f && typeof f === 'object') : [];
  const partialOpenings = fit?.openings === 'partial';
  const surveyedDoor = partialOpenings && features.some(f => f.kind === 'door');
  const surveyedGarage = partialOpenings && features.some(f => f.kind === 'garage-door');
  const warnings = [];
  let ring = b.poly.map((p) => fr.toLocal(p[0], p[1]));
  if (polyArea(ring) < 0) ring = ring.reverse();
  // Drop repeated points.
  ring = ring.filter((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
  const signs = [];
  let extra = 0; // triangles of the pieces photographed about the house, not of the house
  if (detail) W.waiting = [];
  // Joinery goes by the house itself, so that yard and porch pieces photographed there never cost it a window.
  const fitJoinery = () => W.fitJoinery(() => W.glazed && W.triangles - extra >= LEAN_TRIANGLES);
  const result = (more = {}) => {
    fitJoinery();
    return { triangles: W.triangles, windows: W.windows, lean: W.lean, extra, bounds: W.box, style: S, signs, warnings, ...more };
  };
  if (ring.length < 3) return result();
  const treat = S.treatment;
  const area = polyArea(ring);
  const footprint = ring;
  const raster = rectangles(footprint, detail ? 4 : 3);
  let { rects } = raster;
  if (!rects.length) return result();
  let main = rects[0];
  const us = ring.map((p) => p[0]);
  const vs = ring.map((p) => p[1]);
  const umin = Math.min(...us); const umax = Math.max(...us); const vmin = Math.min(...vs); const vmax = Math.max(...vs);

  // Ground and floor.
  const gs = b.poly.map((p) => ground(p[0], p[1]));
  gs.push(ground(...fr.toWorld((umin + umax) / 2, (vmin + vmax) / 2)));
  const gmin = Math.min(...gs);
  const gmax = Math.max(...gs);
  const form = S.form;
  const raised = form === 'raised-ranch' ? 1.1 : form === 'mobile' ? 0.55 : 0;
  // Floor: a little above the ground at the front door (the street side sets the floor on a sloping
  // lot), never below the lowest corner; the foundation runs down to the lowest ground.
  const gs2 = [...gs].sort((a, c) => a - c);
  const gmed = gs2[Math.floor(gs2.length / 2)];
  const gdoor = Array.isArray(b.door) && Number.isFinite(b.door[0]) ? ground(b.door[0], b.door[1]) : gmed;
  const gref = clamp(Math.max(gdoor, gmed - 0.4), gmin, gmax);
  const floorOffset = (['commercial', 'school', 'hospital', 'civic', 'industrial'].includes(treat) ? 0.1 : 0.22) + raised;
  const surveyedFoundation = fit?.foundation?.height;
  // `parkingBelow`: the photo shows a whole low storey under the house, with cars under its deck.
  const maximumFloor = gmax + (Number.isFinite(surveyedFoundation)
    ? Math.max(floorOffset, clamp(surveyedFoundation, 0, fit.foundation.parkingBelow ? 2.4 : 1.2)) : floorOffset);
  const floor = Number.isFinite(fit?.floor) ? clamp(fit.floor, gmin, maximumFloor) : gref + floorOffset;
  const base = gmin - 0.6;

  // One house, one siding: every lap-sided face carries its course class in u (siding-courses.js).
  let around = 0;
  for (let i = 0; i < ring.length; i++) around += Math.hypot(ring[(i + 1) % ring.length][0] - ring[i][0], ring[(i + 1) % ring.length][1] - ring[i][1]);
  if (around < LAP_CLASS_STEP - 72) W.lapU = LAP_CLASS_STEP * lapClass(b);
  if (['residential', 'garage', 'shed'].includes(treat)) {
    W.ribScale = WALL_SHEET_RIB / AG_PANEL_RIB;
    if (!Number.isFinite(S.metalPanelWidth)) W.metalUvScale = DEFAULT_METAL_PANEL_WIDTH / AG_PANEL_RIB;
  }

  if (cherryChurch) {
    return result({ floor, ...buildCherryFirstChristianExterior(W, b, fr, { base, floor, ground, detail, signs, colour: lin, mat: MAT }) });
  }
  if (b.frontage === 'barnabas-home') {
    return result({ floor, ...buildBarnabasHome(W, { base, floor, ground, detail, colour: lin, mat: MAT }) });
  }

  if (b.golfClub) {
    return result({ floor, ...buildClubExterior(W, b, { floor, base, detail, ground, colour:lin, mat:MAT }) });
  }
  if (b.campusExterior) {
    const geometry = buildSchoolExterior(W, b, { base, floor, ground, detail, signs, colour: lin, mat: MAT });
    return result({ floor, ...geometry });
  }

  if (fit?.streetDetails && (detail || fit.shopDetails)) { // shop-photo-details.js marks which of its walls also stand in the far picture
    const start = W.triangles;
    drawStreetGroups(W,fit.streetDetails,{floor,ground,detail,signs},MAT,lin);
    extra += W.triangles - start;
  }
  if (b.industrialSite) {
    const allowance = buildIndustrialSite(W, b, { floor, base, ground, detail, signs }, MAT, lin);
    return result({ floor, allowance });
  }

  if (b.greenSite && (b.greenSite === 'tower' || b.greenSite === 'container')) {
    buildGreenSite(W, b, {left:umin, right:umax, back:vmin, front:vmax, floor, base, ground, detail, signs}, MAT, lin);
    return result({floor, allowance:b.greenSite === 'tower' && detail ? 27 : .2});
  }

  if (b.frontage === 'telephone exchange') {
    const roofSurvey = b.roofParts?.[0];
    const measuredRoof = roofSurvey?.datum + roofSurvey?.eave;
    const roof = Number.isFinite(measuredRoof) ? measuredRoof : gmin + (b.height ?? 10);
    buildCherryExchange(W, { u0: umin, u1: umax, v0: vmin, v1: vmax, base, floor, roof, detail, signs }, MAT, lin);
    return result({ floor, allowance: 0.25 });
  }

  // Wall height and pitch.
  const [wlo, whi] = treat === 'residential' || treat === 'apartments' ? FORM_WALL[form] ?? FORM_WALL.ranch :
    treat === 'garage' || treat === 'shed' ? [2.2, 3.4] : treat === 'church' ? [3.6, 9] : treat === 'medical' || treat === 'clubhouse' ? [3.0, 4.6] : [3.2, 40];
  const dataWall = (b.height ?? 3) - (floor - gmin) + (raised ? raised : 0);
  const wallH = clamp(dataWall, wlo, whi);
  let eY = floor + wallH;
  const span = (axis, r) => (axis === 'u' ? r.v1 - r.v0 : r.u1 - r.u0);
  let mainAxis = S.ridge === 'along-street' ? 'u' : S.ridge === 'toward-street' ? 'v' : (main.u1 - main.u0 >= main.v1 - main.v0 ? 'u' : 'v');
  const rise = Math.max(0, (b.ridge ?? b.height) - (b.height ?? 0));
  const [plo, phi] = form === 'one-and-half' ? [0.75, 1.3] : treat === 'church' ? [0.85, 1.5] : treat === 'industrial' ? [0.12, 0.35] : form === 'mobile' ? [0.12, 0.3] : treat === 'clubhouse' || treat === 'medical' ? [0.32, 0.7] : [0.22, 0.75];
  let pitch = clamp(rise / Math.max(1, span(mainAxis, main) / 2), plo, phi);
  if (!(rise > 0.2) && S.source !== 'seen') pitch = clamp(0.36, plo, phi);
  const roofType = S.roof === 'mixed' ? 'hip' : S.roof;
  // `fit.eaveOverhang` (metres): steel halls whose photos show the roof cut close to the walls.
  const o = roofType === 'flat' ? 0 : Number.isFinite(b.fit?.eaveOverhang) ? clamp(b.fit.eaveOverhang, 0, 0.8) : treat === 'residential' ? 0.5 : 0.4;

  // Massing rectangles from lidar fusion (roofParts) or a photo fit (fit.parts) replace the guessed wings.
  // The fuel site's single rectangular roof fit omits its mapped entry wing.
  const fuelOutline = storefront?.kind === 'fuel' && roofType === 'flat' && b.roofParts?.length === 1;
  const useSimplifiedRoof = !detail && fit?.useSimplifiedRoof === true && b.roofParts?.length > 0;
  const fittedParts = fit?.partsFromRoof === true ? b.roofParts : fit?.parts;
  const partList = !useSimplifiedRoof && fittedParts?.length ? fittedParts : fuelOutline ? null : b.roofParts;
  // Measured eaves can cover an open porch beyond the enclosed wall and collision footprint.
  const hasRoofOutline = Array.isArray(fit?.roofOutline) && fit.roofOutline.length >= 3
    && fit.roofOutline.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
  const roofRing = hasRoofOutline ? fit.roofOutline.map(p => fr.toLocal(...p)) : ring;
  const roofU = hasRoofOutline ? roofRing.map(p => p[0]) : us;
  const roofV = hasRoofOutline ? roofRing.map(p => p[1]) : vs;
  const roofU0 = hasRoofOutline ? Math.min(...roofU) : umin;
  const roofU1 = hasRoofOutline ? Math.max(...roofU) : umax;
  const roofV0 = hasRoofOutline ? Math.min(...roofV) : vmin;
  const roofV1 = hasRoofOutline ? Math.max(...roofV) : vmax;
  let parts = null;
  const skewed = [];
  // Parts opted in with `turned: true`, each drawn in its own frame (see below).
  const turnedParts = [];
  const rasterRects = hasRoofOutline ? rectangles(roofRing, detail ? 4 : 3).rects : rects;
  if (partList) {
    const isPlanPoint = value => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
    parts = [];
    for (const p of partList) {
      if (!Array.isArray(p?.c) || !(p.w > 0.5) || !(p.d > 0.5)) { warnings.push('part without c, w or d'); continue; }
      const ang = Number.isFinite(p.angle) ? p.angle : 0;
      const hasRidgePoint = (p.type === 'gable' || (p.type === 'hip' && p.continuous === true)) &&
        isPlanPoint(p.ridgeAt);
      const hasHipRidge = p.type === 'hip' && Array.isArray(p.ridgeEnds) && p.ridgeEnds.length === 2 && p.ridgeEnds.every(isPlanPoint);
      // LiDAR headings run clockwise from north. Legacy fits can store a mathematical angle.
      const cornersFor = (ax) => {
        const bx = [-ax[1], ax[0]];
        return [[-1, -1], [1, -1], [1, 1], [-1, 1], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5]].map(([i, j]) => fr.toLocal(p.c[0] + ax[0] * i * p.w / 2 + bx[0] * j * p.d / 2, p.c[1] + ax[1] * i * p.w / 2 + bx[1] * j * p.d / 2));
      };
      const optA = cornersFor([Math.sin(ang), -Math.cos(ang)]);
      const optB = cornersFor([Math.cos(ang), Math.sin(ang)]);
      const score = (cs) => cs.filter((c) => inside(c[0], c[1], roofRing)).length;
      // `heading: 'compass'` states outright that `angle` is a LiDAR compass heading, so a
      // fitted part is never turned 90 degrees to suit the outline (older fits set `n: 1`).
      const hasLidarHeading = p.heading === 'compass'
        || (b.kind === 'house' && (Number.isFinite(p.n) || (!fittedParts && Number.isFinite(p.datum))));
      const useB = !hasRidgePoint && !hasHipRidge && !hasLidarHeading && p.continuous !== true && score(optB) > score(optA);
      const cs = (useB ? optB : optA).slice(0, 4);
      // How far the part is turned from the building's walls (0 to 45 degrees).
      const axw = useB ? [Math.cos(ang), Math.sin(ang)] : [Math.sin(ang), -Math.cos(ang)];
      const turn = Math.abs(((Math.atan2(axw[0] * fr.f[0] + axw[1] * fr.f[1], axw[0] * fr.r[0] + axw[1] * fr.r[1]) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2));
      const skew = Math.min(turn, Math.PI / 2 - turn);
      // `turned: true` keeps a part turned more than about 12 degrees from the walls: its roof is
      // drawn in its own frame and the walls under it stop at its eave. With no other part it is
      // treated like any turned part.
      const turned = skew > 0.21 && p.turned === true && p.annex !== true && treat !== 'carport';
      if (skew > 0.21 && !turned) {
        // Turned against the walls: keep its heights for the guessed wings, not its outline.
        skewed.push(p);
        continue;
      }
      // `annex: true` marks a photographed enclosed wing the measured outline misses (an
      // attached garage, say). It keeps its whole rectangle and is walled to grade.
      const annex = p.annex === true && treat !== 'carport';
      // `open: true | { postWidth?, colour?, between?, beam? }` marks an open portico inside the
      // outline: the outline walls under it are dropped, the main wall is closed behind it and
      // its roof stands on corner posts (outline walls only; with part walls it is simply unwalled).
      const openSpec = annex || treat === 'carport' ? null : p.open === true ? {}
        : p.open && typeof p.open === 'object' && !Array.isArray(p.open) ? p.open : null;
      // Rectangles turned against the walls are boxed in the building's frame and kept inside the outline's box.
      const r = annex ? {
        u0: Math.min(...cs.map((c) => c[0])), u1: Math.max(...cs.map((c) => c[0])),
        v0: Math.min(...cs.map((c) => c[1])), v1: Math.max(...cs.map((c) => c[1])),
      } : {
        u0: Math.max(roofU0, Math.min(...cs.map((c) => c[0]))), u1: Math.min(roofU1, Math.max(...cs.map((c) => c[0]))),
        v0: Math.max(roofV0, Math.min(...cs.map((c) => c[1]))), v1: Math.min(roofV1, Math.max(...cs.map((c) => c[1]))),
      };
      if (r.u1 - r.u0 < 0.8 || r.v1 - r.v0 < 0.8) { warnings.push('part lies outside the footprint'); continue; }
      let axis = r.u1 - r.u0 >= r.v1 - r.v0 ? 'u' : 'v';
      if (Number.isFinite(p.ridgeDir)) {
        const dx = Math.sin(p.ridgeDir);
        const dz = -Math.cos(p.ridgeDir);
        axis = Math.abs(dx * fr.r[0] + dz * fr.r[1]) >= Math.abs(dx * fr.f[0] + dz * fr.f[1]) ? 'u' : 'v';
      }
      // Measured roof fits can carry the same elevation datum as the DEM and point cloud.
      const datum = Number.isFinite(p.datum) ? p.datum : gmin;
      const partEave = datum + (Number.isFinite(p.eave) ? p.eave : wallH + (floor - datum));
      // An open cover's measured eave is set from grade. It has no interior floor.
      const measuredCover = treat === 'carport' && Number.isFinite(p.eave) && Number.isFinite(p.datum);
      // A measured secondary addition can stand on grade below the house's entry floor.
      let localFloor = null;
      if (treat === 'residential' && !raised && Number.isFinite(p.floor) && Number.isFinite(p.datum)
          && Number.isFinite(p.eave) && p.floor < floor && partEave >= p.floor + 2.0
          && partList.some(other => other?.w * other?.d > p.w * p.d)) {
        const grade = ground(...p.c);
        if (Math.abs(p.floor - grade) <= 0.75) localFloor = p.floor;
      }
      // `minEave` (metres over the floor, 0.8 to 2.0; normally 2.0) lets a lean-to or a porch shed
      // sit lower. A measured shed (`eaves`) that sets it keeps its low eave, and its walls stop there.
      // `gableColour`, `gableMaterial`: this part's gable ends where they differ from the walls.
      const partGables = isHex(p.gableColour) ? { gableCol: lin(p.gableColour), gableMat: WALL_MAT[p.gableMaterial] ?? null } : null;
      const minEave = Number.isFinite(p.minEave) ? clamp(p.minEave, 0.8, 2.0) : null;
      const eaveFloor = (localFloor ?? floor) + (minEave ?? 2.0);
      const shedEaves = p.type === 'shed' && Number.isFinite(p.datum) && Array.isArray(p.eaves)
        && p.eaves.length === 2 && p.eaves.every(Number.isFinite);
      const lowShed = minEave !== null && shedEaves && (p.continuous === true || turned);
      const peY = measuredCover ? partEave
        : lowShed ? Math.max(eaveFloor, datum + Math.min(...p.eaves)) : Math.max(eaveFloor, partEave);
      if (turned) {
        // The part's own frame: u along its width, v along its depth, turned like the building's.
        const ax = axw, bx = [-axw[1], axw[0]];
        const [cx, cz] = p.c;
        const frame = {
          toWorld: (u, v) => [cx + u * ax[0] + v * bx[0], cz + u * ax[1] + v * bx[1]],
          toLocal: (x, z) => [(x - cx) * ax[0] + (z - cz) * ax[1], (x - cx) * bx[0] + (z - cz) * bx[1]],
        };
        let tAxis = p.w >= p.d ? 'u' : 'v';
        if (Number.isFinite(p.ridgeDir)) {
          const dx = Math.sin(p.ridgeDir);
          const dz = -Math.cos(p.ridgeDir);
          tAxis = Math.abs(dx * ax[0] + dz * ax[1]) >= Math.abs(dx * bx[0] + dz * bx[1]) ? 'u' : 'v';
        }
        // Measured shed eaves run from the negative to the positive side as the building's
        // frame sees it, like those of any other part.
        const acrossDir = tAxis === 'u' ? bx : ax;
        const onF = acrossDir[0] * fr.f[0] + acrossDir[1] * fr.f[1];
        const onR = acrossDir[0] * fr.r[0] + acrossDir[1] * fr.r[1];
        const eaves = shedEaves ? p.eaves.map(h => Math.max(peY, datum + h)) : null;
        if (eaves && (Math.abs(onF) >= Math.abs(onR) ? onF : onR) < 0) eaves.reverse();
        const roofTypes = ['gable', 'hip', 'flat'];
        const tType = eaves ? 'shed' : roofTypes.includes(p.type) ? p.type : roofTypes.includes(roofType) ? roofType : 'gable';
        const tHalf = (tAxis === 'u' ? p.d : p.w) / 2;
        const tRidge = Number.isFinite(p.ridge) ? datum + p.ridge : peY + pitch * tHalf;
        turnedParts.push({ p, frame, axis: tAxis, type: tType, localFloor, fascia: p.fascia,
          rect: { u0: -p.w / 2, u1: p.w / 2, v0: -p.d / 2, v1: p.d / 2, measuredEaves: tType === 'shed' ? eaves : null },
          eY: tType === 'shed' ? Math.min(...eaves) : peY,
          pitch: tType === 'flat' || tType === 'shed' ? 0 : clamp((tRidge - peY) / Math.max(0.5, tHalf), 0.08, 1.6),
          roofCol: isHex(p.roofColour) ? lin(p.roofColour) : null, fasciaColour: isHex(p.fasciaColour) ? lin(p.fasciaColour) : null,
          ...partGables });
        continue;
      }
      const half = (axis === 'u' ? r.v1 - r.v0 : r.u1 - r.u0) / 2;
      // Eaves are ordered from the negative to positive across-ridge edge in the façade frame.
      const measuredEaves = p.continuous === true && Number.isFinite(p.datum) && Array.isArray(p.eaves)
        && p.eaves.length === 2 && p.eaves.every(Number.isFinite) ? p.eaves.map(h => Math.max(peY, datum + h)) : null;
      const isMeasuredShed = p.type === 'shed' && measuredEaves !== null;
      const type = isMeasuredShed || ['gable', 'hip', 'flat', 'gambrel', 'spire'].includes(p.type) ? p.type : roofType;
      const ridgeAbs = Number.isFinite(p.ridge) ? datum + p.ridge : peY + pitch * half;
      const ppitch = type === 'flat' ? 0 : clamp((ridgeAbs - peY) / Math.max(0.5, half), 0.08, 1.6);
      // An optional world-space point sets the across-ridge coordinate of a measured peak.
      const ridgeAcross = hasRidgePoint ? fr.toLocal(...p.ridgeAt)[axis === 'u' ? 1 : 0] : NaN;
      // Use the footprint to check the part. A measured gable can legitimately span several
      // footprint rectangles. Splitting it would give each piece a new and steeper roof slope.
      const cuts = [];
      let coveredArea = 0;
      for (const q2 of rasterRects) {
        const cut = { u0: Math.max(r.u0, q2.u0), u1: Math.min(r.u1, q2.u1), v0: Math.max(r.v0, q2.v0), v1: Math.min(r.v1, q2.v1) };
        const w = cut.u1 - cut.u0;
        const d = cut.v1 - cut.v0;
        if (w > 0 && d > 0) coveredArea += w * d;
        if (w >= 1 && d >= 1) cuts.push(cut);
      }
      const partColour = isHex(p.roofColour) ? lin(p.roofColour) : null;
      const fasciaColour = isHex(p.fasciaColour) ? lin(p.fasciaColour) : null;
      const timber = fit?.gableTimber;
      const gableTimber = type === 'gable' && isHex(timber?.colour)
        && Array.isArray(timber.centres)
        && timber.centres.some(centre => Array.isArray(centre) && centre[0] === p.c[0] && centre[1] === p.c[1])
        ? { colour: lin(timber.colour), layout: timber.layout } : null;
      const across0 = axis === 'u' ? r.v0 : r.u0;
      const across1 = axis === 'u' ? r.v1 : r.u1;
      const along = axis === 'u' ? 0 : 1;
      const join = isPlanPoint(p.openEnd) ? fr.toLocal(...p.openEnd)[along] : null;
      const openEnds = join === null ? undefined : (along === 0 ? [r.u0, r.u1] : [r.v0, r.v1])
        .map(end => Math.abs(join - end) < 0.26);
      const validRidge = ridgeAcross > across0 + 0.35 && ridgeAcross < across1 - 0.35
        && ridgeAbs > (measuredEaves ? Math.max(...measuredEaves) : peY);
      // These endpoint fits have level eaves and a ridge centered across the roof.
      let measuredHip = null;
      if (hasHipRidge && !hasRidgePoint && !measuredEaves && ridgeAbs > peY) {
        const alongIndex = axis === 'u' ? 0 : 1;
        const acrossIndex = 1 - alongIndex;
        const ends = p.ridgeEnds.map(point => fr.toLocal(...point));
        const start = Math.min(ends[0][alongIndex], ends[1][alongIndex]);
        const end = Math.max(ends[0][alongIndex], ends[1][alongIndex]);
        const along0 = axis === 'u' ? r.u0 : r.v0;
        const along1 = axis === 'u' ? r.u1 : r.v1;
        const mid = (across0 + across1) / 2;
        if (start > along0 + 0.35 && end < along1 - 0.35 && end - start >= 0.35
          && ends.every(point => Math.abs(point[acrossIndex] - mid) <= 0.35)) {
          measuredHip = { start, end, height: ridgeAbs };
        }
      }
      const rectArea = (r.u1 - r.u0) * (r.v1 - r.v0);
      // Surveyed eaves can cross narrow wall cutouts where the roof planes intersect.
      const surveyedHip = fit?.surveyedRoofOutline && type === 'hip' && Number.isFinite(p.datum)
        && Number.isFinite(p.ridge) && ridgeAbs > peY;
      // Each fraction of a measured gambrel shoulder is relative to the eave and ridge.
      const [run, knee] = Array.isArray(p.gambrelBreak) ? p.gambrelBreak : [];
      const measuredGambrel = type === 'gambrel' && Number.isFinite(p.datum) && Number.isFinite(p.ridge) && ridgeAbs > peY
        && Number.isFinite(run) && Number.isFinite(knee) && run > 0 && run < 1 && knee > run && knee < 1
        ? { run, knee, rise: ridgeAbs - peY } : null;
      const minimumCoverage = fit?.surveyedRoofOutline && (validRidge || surveyedHip) ? 0.70 : 1;
      const continuous = validRidge || measuredHip || surveyedHip || measuredGambrel || type === 'spire' || p.continuous === true;
      const overlapsFootprint = continuous && (
        coveredArea >= 0.96 * rectArea || roofFootprintArea(roofRing, r) >= minimumCoverage * rectArea - 1e-6
      );
      if (annex) {
        // Nothing of an annex is clipped to the footprint: it brings its own walls and roof.
        const annexType = type === 'spire' ? roofType : type;
        parts.push({ ...r, eY: peY, axis, type: annexType, pitch: annexType === 'flat' ? 0 : ppitch, roofCol: partColour,
          fasciaColour, measuredRidge: validRidge ? { across: ridgeAcross, height: ridgeAbs } : null, measuredEaves: null,
          surveyedPeak: validRidge ? ridgeAbs : undefined, localFloor, openEnds, fascia: p.fascia, annex: true });
        continue;
      }
      if (openSpec && type !== 'spire') {
        // A portico roof covers ground outside the walls, so it keeps its rectangle (inside the
        // outline's box) rather than being cut to the enclosed footprint.
        parts.push({ ...r, eY: peY, axis, type, pitch: type === 'flat' ? 0 : ppitch, roofCol: partColour, fasciaColour,
          measuredRidge: validRidge ? { across: ridgeAcross, height: ridgeAbs } : null, measuredEaves: null,
          surveyedPeak: validRidge ? ridgeAbs : undefined, localFloor, openEnds, fascia: p.fascia, open: openSpec });
        continue;
      }
      if (type === 'spire') {
        if (overlapsFootprint && ridgeAbs > peY) {
          const finial = p.crossFinial;
          const crossFinial = finial && Number.isFinite(finial.height) && Number.isFinite(finial.width)
            ? { height: clamp(finial.height, 0.2, 2), width: clamp(finial.width, 0.15, 1.5) } : null;
          parts.push({ ...r, eY: peY, axis, type, roofCol: partColour, spirePeak: ridgeAbs,
            surveyedPeak: ridgeAbs + (crossFinial?.height ?? 0), crossFinial });
        } else {
          warnings.push('spire lies outside the footprint or has no rise');
        }
        continue;
      }
      if (overlapsFootprint) {
        const measuredRidge = validRidge ? { across: ridgeAcross, height: ridgeAbs } : null;
        const hipRun = Math.min(r.u1 - r.u0, r.v1 - r.v0) / 2;
        const partPitch = surveyedHip ? (ridgeAbs - peY) / hipRun : ppitch;
        const surveyedPeak = validRidge || measuredHip || surveyedHip || measuredGambrel ? ridgeAbs : undefined;
        const wallBase = Number.isFinite(p.wallBase) && p.wallBase >= floor && p.wallBase < peY
          ? p.wallBase : null;
        parts.push({ ...r, eY: peY, axis, type,
          pitch: partPitch, roofCol: partColour, fasciaColour, measuredRidge, measuredHip, measuredEaves: isMeasuredShed || validRidge ? measuredEaves : null,
          measuredGambrel, surveyedPeak, localFloor, gableTimber, wallBase, openEnds, fascia: p.fascia,
          eaveOpening: detail && type === 'gable' ? fitEaveOpening(p.eaveOpening, fr, r, axis) : null,
          ...partGables,
          // `stepWalls: true`: a part that rises above its neighbours inside the outline (a set-back
          // upper room) gets walls from the roof below it up to its own eave.
          ...(p.stepWalls === true ? { stepWalls: true } : {}) });
        continue;
      }
      for (const cut of cuts) {
        const h2 = span(axis, cut) / 2;
        parts.push({ ...cut, eY: peY, axis, type: isMeasuredShed ? roofType : type, roofCol: partColour, fasciaColour, localFloor, gableTimber, ...partGables,
          pitch: type === 'flat' ? 0 : clamp(Math.min(ppitch, (ridgeAbs - peY) / Math.max(0.5, h2)), 0.08, 1.6),
          ...(p.stepWalls === true ? { stepWalls: true } : {}) });
      }
      if (!cuts.length) warnings.push('part lies outside the footprint');
    }
    // A turned part needs another part to stand beside; alone it only lends its heights.
    if (!parts.length && turnedParts.length) skewed.push(...turnedParts.splice(0).map(t => t.p));
    if (parts.length) {
      // Annex wings never become the main block.
      parts.sort((a, c) => (a.annex === true) - (c.annex === true)
        || (c.u1 - c.u0) * (c.v1 - c.v0) - (a.u1 - a.u0) * (a.v1 - a.v0));
      rects = parts;
      main = parts[0];
    } else {
      parts = null;
      // Only skewed parts: use the biggest one's eave and ridge on the footprint's own wings.
      const big = skewed.sort((a, c) => c.w * c.d - a.w * a.d)[0];
      if (big && Number.isFinite(big.eave)) {
        eY = Math.max(floor + 2.0, (Number.isFinite(big.datum) ? big.datum : gmin) + big.eave);
        if (Number.isFinite(big.ridge)) pitch = clamp((big.ridge - big.eave) / Math.max(1, span(mainAxis, main) / 2), 0.08, 1.6);
      }
    }
  }
  const mainEY = parts ? main.eY : null;
  if (parts) { eY = main.eY; mainAxis = main.axis; pitch = main.pitch || pitch; }
  const footprintHoles = b.kind === 'house' && !fittedParts?.length && !hasRoofOutline
    && (partList?.some(p => Number.isFinite(p.datum)) || !partList?.length)
    && !partList?.some(p => p.continuous === true)
    ? (b.courtyards ?? []).map(hole => hole.map(point => fr.toLocal(...point))) : null;
  // Annex wings stand beyond the outline: their foundations reach their own grade and the
  // building's allowance covers their eaves.
  const annexes = parts?.filter(r => r.annex === true) ?? [];
  const annexReach = annexes.length ? surveyedRoofReach(annexes, fr, b.poly, Math.max(o, FAR_EAVE_OVERHANG)) : 0;
  // A turned part's eaves can reach past the outline's box at its corners.
  const turnedReach = Math.max(0, ...turnedParts.map(t => surveyedRoofReach([t.rect], t.frame, b.poly, Math.max(o, FAR_EAVE_OVERHANG))));
  // Draws a turned part's roof in its own frame; its heights answer in the building's frame.
  const turnedRoof = (t, options) => {
    const own = W.fr;
    W.fr = t.frame;
    const roof = roofOver(W, t.rect, { type: t.type, axis: t.axis, eY: t.eY, pitch: t.pitch, ...options });
    W.fr = own;
    return { ...roof, heightAt: (u, v) => roof.heightAt(...t.frame.toLocal(...fr.toWorld(u, v))) };
  };
  for (const r of annexes) {
    r.base = Math.min(base, ...[[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]]
      .map(([u, v]) => ground(...fr.toWorld(u, v)) - 0.6));
  }
  // `fit.mansard: { height, run?, overhang?, colour?, material?, fasciaColour? }` on a flat-roofed
  // building: the walls stop `height` below the measured roof and a steep band slopes in by `run`
  // to the flat top. `fasciaColour` paints its soffit and fascia (the trim colour by default).
  const mansardFit = fit?.mansard;
  const mansard = treat !== 'carport' && mansardFit && typeof mansardFit === 'object' && Number.isFinite(mansardFit.height)
    && (parts ? parts.every(r => r.type === 'flat') : roofType === 'flat') ? {
      top: eY,
      height: clamp(mansardFit.height, 0.4, Math.max(0.4, eY - floor - 1.8)),
      run: clamp(Number.isFinite(mansardFit.run) ? mansardFit.run : 0.5, 0.1, 2),
      overhang: clamp(Number.isFinite(mansardFit.overhang) ? mansardFit.overhang : 0.2, 0, 0.8),
      col: lin(isHex(mansardFit.colour) ? mansardFit.colour : S.roofColour),
      mat: ROOF_MAT[mansardFit.material] ?? MAT.SHINGLE,
      fascia: isHex(mansardFit.fasciaColour) ? lin(mansardFit.fasciaColour) : null,
    } : null;
  if (mansard) mansard.base = mansard.top - mansard.height;

  // An explicitly mapped open cover uses its measured eaves as the outline. It has no
  // solid walls, foundation slab, gable panels or garage door.
  if (treat === 'carport') {
    const coverRects = parts ?? [{ ...main, eY, type: roofType, axis: mainAxis, pitch }];
    const col = lin(S.roofColour);
    const roofMaterial = ROOF_MAT[S.roofMaterial] ?? MAT.SHINGLE;
    const trim = lin(S.trim);
    const specifiedThickness = Number.isFinite(b.coverThickness) ? clamp(b.coverThickness, 0.05, 1.2) : null;
    const coverThickness = specifiedThickness ?? (detail ? 0.10 : 0);
    const mat = fit?.continuousCover === true || S.roofMaterial === 'metal' ? roofMaterial : MAT.PLAIN;
    const plane = validCoverPlane(b.coverPlane) ? b.coverPlane
      : specifiedThickness !== null && roofType === 'flat'
        ? { origin: [fr.cx, fr.cz], gradient: [0, 0], elevation: eY + 0.05 } : null;
    let covers;
    if (plane) {
      covers = [planeCover(W, ring, plane, { col, mat: roofMaterial, trim, thickness: coverThickness })];
    } else {
      covers = coverRects.map(r => ({
        thickness: r.type === 'gable' ? coverThickness : 0,
        ...roofOver(W, r, {
          type: r.type, axis: r.axis, eY: r.eY, pitch: r.pitch, o: 0, col, mat,
          wallCol: col, wallMat: MAT.PLAIN, gableCol: col, gableMat: MAT.PLAIN, trim,
          openEnds: [true, true], fascia: false, fillEaves: false, detail, coverThickness,
        }),
      }));
    }
    // A fuel canopy's columns and the dark strip along its top edge take their own colours.
    const postCol = isHex(b.coverPostColour) ? lin(b.coverPostColour) : trim;
    if (plane && isHex(b.coverCapColour)) planeCover(W, ring, { ...plane, elevation: plane.elevation + .1 }, { col, mat: roofMaterial, trim: lin(b.coverCapColour), thickness: .1 });
    if (detail) {
      if (b.pavilion) furnishPavilion(W, fr, b.pavilion, ground, MAT.PLAIN, lin('#b88d5a'), lin('#555e58'), lin('#395f49'), lin('#b4ad99'),
        (u, v) => Math.max(...covers.map(r => (r.heightAt(u, v) ?? -Infinity) - r.thickness)));
      // Modeled posts stay at the recorded cover perimeter, clear of the central bay.
      const halfPost = Number.isFinite(b.coverPostWidth) ? clamp(b.coverPostWidth, 0.07, 0.45) / 2 : 0.05;
      for (const point of b.coverPosts ?? []) {
        if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite)) continue;
        const [u, v] = fr.toLocal(...point);
        const top = Math.max(...covers.map(r => (r.heightAt(u, v) ?? -Infinity) - r.thickness)) - (b.pavilion?.look ? .06 : 0);
        const foot = ground(...point);
        if (top > foot + 0.1) W.box3(u - halfPost, u + halfPost, foot - 0.07, top, v - halfPost, v + halfPost, postCol, MAT.PLAIN, { top: false });
      }
    }
    return result({ floor, allowance: allowanceOf(S, detail), eave: eY - floor,
      ridge: Math.max(...covers.map(r => r.ridgeY)) - floor });
  }

  // A shallow awning can sit under the main eaves without adding an enclosed wall or a landing.
  let awningReach = 0;
  for (const f of features) {
    if (f.kind === 'site-wall') {
      if (!detail && f.nearOnly === true) continue;
      if (!Array.isArray(f.poly) || f.poly.length < 3 || f.poly.length > 12 ||
          f.poly.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))) {
        warnings.push('invalid surveyed site wall');
        continue;
      }
      const outline = f.poly.map(p => fr.toLocal(...p));
      const area = polyArea(outline);
      if (Math.abs(area) < 0.05) {
        warnings.push('invalid surveyed site wall outline');
        continue;
      }
      if (area < 0) outline.reverse();
      const grades = f.poly.map(p => ground(...p));
      const baseY = Math.min(...grades) - 0.08;
      const topY = Math.max(...grades) + clamp(Number.isFinite(f.height) ? f.height : 0.55, 0.25, 1.0);
      const col = lin(f.colour, '#a69b88');
      const mat = WALL_MAT[f.material] ?? MAT.STONE;
      for (let i = 0; i < outline.length; i++) {
        const [u, v] = outline[i];
        W.wall(outline[i], outline[(i + 1) % outline.length], baseY, topY, col, mat, 0, baseY);
        awningReach = Math.max(awningReach, umin - u, u - umax, vmin - v, v - vmax);
      }
      const contour = outline.map(p => new THREE.Vector2(...p));
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
        const ring = [a, c, b].map(i => outline[i]);
        W.face(ring.map(([u, v]) => [u, topY, v]), scale(col, 1.05), mat, ring);
      }
      continue;
    }
    if (f.kind !== 'awning') continue;
    if (!validCoverPlane(f.plane) || !Array.isArray(f.poly) || f.poly.length < 3 || f.poly.length > 12
        || !f.poly.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) {
      warnings.push('invalid surveyed awning');
      continue;
    }
    const outline = f.poly.map(p => fr.toLocal(...p));
    const area = polyArea(outline);
    if (Math.abs(area) < 0.05) {
      warnings.push('invalid surveyed awning outline');
      continue;
    }
    if (area < 0) outline.reverse();
    const mat = ROOF_MAT[f.roofMaterial] ?? ROOF_MAT[S.roofMaterial] ?? MAT.SHINGLE;
    const cover = planeCover(W, outline, f.plane, {
      col: lin(isHex(f.roofColour) ? f.roofColour : S.roofColour), mat,
      trim: lin(isHex(f.trim) ? f.trim : S.trim), thickness: detail ? 0.10 : 0,
    });
    // Carports have columns at the two exposed corners. Follow the surveyed
    // slope of the cover as well as the individual grade of each footing.
    if (detail && Array.isArray(f.supports)) {
      const paint = lin(f.trim, S.trim);
      for (const p of f.supports) {
        if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)) continue;
        const [u, v] = fr.toLocal(...p);
        if (!inside(u, v, outline)) continue;
        const top = cover.heightAt(u, v) - .07, bottom = ground(...p) - .06;
        if (top <= bottom) continue;
        W.box3(u - .058, u + .058, bottom, top, v - .058, v + .058, paint, MAT.PLAIN);
        W.box3(u - .091, u + .091, bottom, bottom + .22, v - .091, v + .091, scale(paint, .68), MAT.PLAIN);
      }
    }
    for (const [u, v] of outline) awningReach = Math.max(awningReach, umin - u, u - umax, vmin - v, v - vmax);
  }

  const wallMat = S.wall === 'brick' && BLENDED_BRICK_IDS.has(b.id) ? MAT.BLENDED_BRICK
    : S.wall === 'brick' && fit?.brickVariation === true ? MAT.VARIEGATED_BRICK : WALL_MAT[S.wall] ?? MAT.SIDING;
  if (!detail) {
    const wallBounds = hasRoofOutline ? { u0: umin, u1: umax, v0: vmin, v1: vmax } : null;
    const wallCol = lin(b.id === COURTHOUSE_ID ? COURTHOUSE_STONE : S.wallColour), roofCol = lin(S.roofColour);
    const roofMat = ROOF_MAT[S.roofMaterial] ?? MAT.SHINGLE;
    let farMansard = null;
    if (mansard && ring.length <= 24) {
      // mansardRoof writes nothing when the outline cannot take the band.
      farMansard = mansardRoof(W, ring, mansard, { trim: wallCol, detail: false });
      if (farMansard) {
        for (let i = 0; i < ring.length; i++) W.wall(ring[i], ring[(i + 1) % ring.length], base, mansard.base, wallCol, wallMat, 0, floor);
      }
    }
    const { roofs, roofRects } = farMansard ? { roofs: [farMansard], roofRects: [] }
      : farBuilding(W, { ring, rects, parts, base, floor, eY: mainEY ?? floor + wallH, pitch, roofType, mainAxis, wallCol, wallMat, roofCol, roofMat, treat, preservePeak: fit?.surveyedRoofOutline === true, wallBounds });
    for (const t of farMansard ? [] : turnedParts) {
      // A turned part at distance: its box and plain roof in its own frame.
      const { u0, u1, v0, v1, measuredEaves } = t.rect;
      const c = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      const across = t.axis === 'u' ? 1 : 0;
      const top = pt => measuredEaves ? (pt[across] < 0 ? measuredEaves[0] : measuredEaves[1]) : t.eY;
      const own = W.fr;
      W.fr = t.frame;
      for (let k = 0; k < 4; k++) W.wall(c[k], c[(k + 1) % 4], base, top(c[k]), wallCol, wallMat, 0, floor, top(c[(k + 1) % 4]));
      W.fr = own;
      roofs.push(turnedRoof(t, { o: FAR_EAVE_OVERHANG, col: t.roofCol ?? roofCol, mat: roofMat, wallCol, wallMat,
        gableCol: wallCol, gableMat: wallMat, trim: wallCol, detail: false, fillEaves: false }));
    }
    let farAllowance = Math.max(allowanceOf(S, false), awningReach, annexReach, turnedReach);
    if (fit?.surveyedRoofOutline === true && parts) {
      farAllowance = Math.max(farAllowance, surveyedRoofReach(parts, fr, b.poly, FAR_EAVE_OVERHANG));
    }
    for (const f of features) {
      if (f.kind === 'porch' && f.wallSpan?.length === 2 && ['gable', 'shed'].includes(f.roof)
          && f.wallSpan.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
          && [f.eave, f.datum, f.roofRise].every(Number.isFinite)) {
        // Keep the surveyed porch silhouette at distance with just its roof planes and front gable.
        const [a, b] = f.wallSpan.map(p => fr.toLocal(...p)).sort((p, q) => p[0] - q[0]);
        const u0 = a[0] - 0.2;
        const u1 = b[0] + 0.2;
        const uMid = (u0 + u1) / 2;
        const depth = fittedPorchDepth(f) + 0.2;
        farAllowance = Math.max(farAllowance, Math.hypot(0.2, depth + (f.roof === 'gable' ? 0.12 : 0)));
        const wall = (a[1] + b[1]) / 2;
        const front = wall + depth;
        // A surveyed porch can attach to a taller part than the building's primary roof.
        const porchWall = parts?.find(part => part.measuredEaves && uMid >= part.u0 && uMid <= part.u1
          && wall >= part.v0 && wall <= part.v1 + 0.1);
        const h = clamp(f.datum + f.eave, floor + 2, Math.max(floor + 2, porchWall?.eY ?? mainEY ?? eY));
        const roofCol = lin(isHex(f.roofColour) ? f.roofColour : S.roofColour);
        const roofMat = ROOF_MAT[S.roofMaterial] ?? MAT.SHINGLE;
        if (f.roof === 'gable') {
          const peak = h + clamp(f.roofRise, 0.4, 4) + 0.1;
          const overhang = front + 0.12;
          const crest = uMid + (Number.isFinite(f.ridgeOffset) ? clamp(f.ridgeOffset, -(u1-u0)*.3, (u1-u0)*.3) : 0);
          W.face([[u0, h, wall], [crest, peak, wall], [crest, peak, overhang], [u0, h, overhang]].reverse(), roofCol, roofMat);
          W.face([[crest, peak, wall], [u1, h, wall], [u1, h, overhang], [crest, peak, overhang]].reverse(), roofCol, roofMat);
          W.face([[u0, h, front], [u1, h, front], [crest, peak - 0.10, front]], lin(S.wallColour), wallMat);
        } else {
          const runIn = clamp(Number.isFinite(f.roofRunIn) ? f.roofRunIn : 0, 0, 2.8);
          const back = wall - runIn;
          const high = h + clamp(f.roofRise, 0.20, 2.0) * (1 + runIn / depth);
          W.face([[u0, high, back], [u1, high, back], [u1, h, front], [u0, h, front]].reverse(), roofCol, roofMat);
        }
      }
      if (f.kind === 'chimney' && f.pos != null) {
        const compact = treat === 'residential' && W.triangles + 10 > FAR_HOUSE_TRIANGLE_BUDGET;
        if (!measuredChimney(W, f, roofs, false, compact)) warnings.push('surveyed chimney is not over the roof');
      }
    }
    if (footprintHoles && roofRects.length) {
      closeRoofGaps(W, ring, footprintHoles, roofRects, { base, eave: eY, roofCol, roofMat, wallCol, wallMat, compact: true });
    }
    if (b.id === COURTHOUSE_ID && ring.length === 4) {
      buildCourthouseSilhouette(W, ring, mainEY ?? eY, wallCol, MAT);
    }
    const roofAllowance = hasRoofOutline ? Math.max(umin - roofU0, roofU1 - umax, vmin - roofV0, roofV1 - vmax) : 0;
    return result({ floor, allowance: Math.max(farAllowance, allowanceOf(S, false) + roofAllowance) });
  }

  // Colours and materials.
  const wallCol = lin(b.id === COURTHOUSE_ID ? COURTHOUSE_STONE : S.wallColour);
  const w2 = S.wall2;
  const w2Col = w2 ? lin(w2.colour) : wallCol;
  const w2Mat = w2 ? WALL_MAT[w2.material] ?? MAT.SIDING : wallMat;
  const trim = lin(S.trim, '#f1efe7');
  const roofCol = lin(S.roofColour);
  const roofMat = ROOF_MAT[S.roofMaterial] ?? MAT.SHINGLE;
  const foundation = lin(fit?.foundation?.colour, '#a19d94');
  const foundationMat = WALL_MAT[fit?.foundation?.material] ?? MAT.CONCRETE;
  // Metal skirting weathers at grade. Starting its UVs at the living
  // floor would put every rib in the rust and splash zone.
  // Elsewhere they count from the top of the foundation, where the siding hangs over it.
  W.wallDatum = form === 'mobile' ? floor : floor - raised;
  const overhangs = m => m === MAT.SIDING || m === MAT.WOOD || m === MAT.METAL;
  const lowerMat = w2?.where === 'lower' ? w2Mat : wallMat;
  // An open garage bay is cut straight through both, so there they stay flush.
  const footingInset = overhangs(lowerMat) && !features.some(f => f.kind === 'garage-door' && Number.isFinite(f.openDepth))
    ? SIDING_LIP : 0;
  const footingDatum = lowY => form === 'mobile' && foundationMat === MAT.METAL ? gmed : footingInset ? lowY : lowY + 0.2;
  const gableCol = w2?.where === 'gables' ? w2Col : wallCol;
  const gableMat = w2?.where === 'gables' ? w2Mat : wallMat;

  const frontEdges = () => ring.map((p, i) => [p, ring[(i + 1) % ring.length], i]).filter(([p, q]) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return l > 0.3 && (q[0] - p[0]) / l < -0.7; // edge normal (dv, -du)/l points +v when du < 0
  });
  const frontV = (u) => {
    let best = null;
    for (const [p, q] of frontEdges()) {
      const lo = Math.min(p[0], q[0]);
      const hi = Math.max(p[0], q[0]);
      if (u < lo - 1e-6 || u > hi + 1e-6) continue;
      const t = (u - p[0]) / (q[0] - p[0]);
      const v = p[1] + t * (q[1] - p[1]);
      if (best == null || v > best) best = v;
    }
    return best;
  };

  // Garage zone along u.
  const g = S.garage;
  const hasGarage = !surveyedGarage && (g.type === 'attached' || g.type === 'tuck-under') && g.doors > 0 && treat === 'residential';
  let gSide = g.side === 'left' ? -1 : g.side === 'right' ? 1 : 0;
  if (Number.isFinite(g.dir)) {
    const du = Math.sin(g.dir) * fr.r[0] + -Math.cos(g.dir) * fr.r[1];
    gSide = du >= 0 ? 1 : -1;
  }
  const gw = hasGarage ? clamp(g.wide ? 6.4 + Math.max(0, g.doors - 2) * 3.2 : g.doors * 3.1 + 0.4, 3.2, (main.u1 - main.u0) * 0.6) : 0;
  let gz = null;
  if (hasGarage) gz = gSide > 0 ? [main.u1 - gw, main.u1] : gSide < 0 ? [main.u0, main.u0 + gw] : [(main.u0 + main.u1) / 2 - gw / 2, (main.u0 + main.u1) / 2 + gw / 2];
  // Only an approach traced to the garage controls its opening and the wall around it.
  const drive = b.driveway;
  const endpoint = drive?.alignGarage === true && Array.isArray(drive.path) && drive.path.length >= 2 ? drive.path.at(-1) : null;
  const threshold = Array.isArray(endpoint) && endpoint.length === 2 && endpoint.every(Number.isFinite)
    ? fr.toLocal(...endpoint) : null;
  const frontage = threshold && g.faces !== 'side' ? frontV(threshold[0]) : null;
  const garageU = frontage !== null && Math.abs(frontage - threshold[1]) < 1.25 ? threshold[0] : null;
  if (gz && garageU !== null) {
    const start = clamp(garageU - gw / 2, umin, umax - gw);
    gz = [start, start + gw];
  }
  const inGarage = (u) => gz && u > gz[0] + 0.05 && u < gz[1] - 0.05 && g.type !== 'tuck-under';

  // Split level: the garage side (or right) half stands taller.
  let split = null;
  // Legacy photo fits can already define both levels without a survey datum.
  // An extra step wall would stick through the middle of the lower roof.
  if (form === 'split-level' && !parts?.some(part => Math.abs(part.eY - eY) > .35)
      && !fittedParts?.some(part => Number.isFinite(part.datum))) {
    const side = gSide || 1;
    const mid = (main.u0 + main.u1) / 2;
    split = { at: mid, side, lift: 1.35 };
  }
  const eaveAt = (u) => (split && (u - split.at) * split.side > 0 ? eY + split.lift : eY);

  // Entry door position (local).
  const freeU0 = gz && gSide < 0 ? clamp(gz[1], main.u0, main.u1) : main.u0;
  const freeU1 = gz && gSide > 0 ? clamp(gz[0], main.u0, main.u1) : main.u1;
  let doorU;
  if (S.doorPos) doorU = S.doorPos === 'left' ? freeU0 + (freeU1 - freeU0) * 0.22 : S.doorPos === 'right' ? freeU1 - (freeU1 - freeU0) * 0.22 : (freeU0 + freeU1) / 2;
  else if (Array.isArray(b.door)) {
    const [du, dv] = fr.toLocal(b.door[0], b.door[1]);
    doorU = dv > main.v1 - 0.5 ? du : (freeU0 + freeU1) / 2;
  } else doorU = (freeU0 + freeU1) / 2;
  doorU = clamp(doorU, freeU0 + 0.9, Math.max(freeU0 + 0.9, freeU1 - 0.9));
  if (inGarage(doorU)) doorU = gSide > 0 ? gz[0] - 1.2 : gz[1] + 1.2;
  if (b.entryWalk?.entry === true && Number.isFinite(b.door?.[0]) && Number.isFinite(b.door?.[1])) {
    const [u, v] = fr.toLocal(b.door[0], b.door[1]);
    const wall = frontV(u);
    if (wall != null && Math.abs(wall - v) <= 1.2 && !inGarage(u)) doorU = u;
  }
  const doors = [doorU];
  if (form === 'duplex' || treat === 'apartments') {
    const c = (main.u0 + main.u1) / 2;
    const m = 2 * c - doorU;
    if (Math.abs(m - doorU) > 2.5 && !inGarage(m)) doors.push(m);
    else doors.push(clamp(c + (main.u1 - main.u0) * 0.25 * (doorU < c ? 1 : -1), main.u0 + 1, main.u1 - 1));
  }

  // Full porch: set the front wall back under the main roof. A likely one (neighbour-style.js) stands in front of the wall
  // instead: without measured roof parts, the wall set back can rise through the slope above it.
  let porchLine = null;
  const coveredPorch = parts && S.porch === 'full' && treat === 'residential' && !hasGarage
    ? features.find(f => f.kind === 'porch' && f.roof === 'main' && (f.face == null || f.face === 'front')) : null;
  if (coveredPorch && main.u1 - main.u0 > 3 && main.v1 - main.v0 > fittedPorchDepth(coveredPorch) + 4) {
    porchLine = { u0: main.u0 + 0.2, u1: main.u1 - 0.2, v: main.v1, depth: fittedPorchDepth(coveredPorch) };
  } else if (detail && !parts && !b.likely && S.porch === 'full' && treat === 'residential' && !features.some(f => f.face === 'front' || (f.face == null && f.kind !== 'chimney'))) {
    const depth = 2.2;
    const p0 = clamp(gz && gSide < 0 ? gz[1] : main.u0 + 0.3, umin, umax);
    const p1 = clamp(gz && gSide > 0 ? gz[0] : main.u1 - 0.3, umin, umax);
    // Find the single front edge covering [p0, p1].
    const idx = ring.findIndex((p, i) => {
      const q = ring[(i + 1) % ring.length];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return l > 2 && (q[0] - p[0]) / l < -0.95 && Math.min(p[0], q[0]) <= p0 + 1e-6 && Math.max(p[0], q[0]) >= p1 - 1e-6 && Math.abs(p[1] - main.v1) < 0.6;
    });
    if (idx >= 0 && p1 - p0 > 3 && main.v1 - main.v0 > depth + 4) {
      const p = ring[idx];
      const q = ring[(idx + 1) % ring.length];
      const at = (u) => [u, p[1] + ((u - p[0]) / (q[0] - p[0])) * (q[1] - p[1])];
      // Edge runs from high u to low u (front edges go -u in a CCW ring).
      const A = at(p1);
      const B = at(p0);
      const ins = [];
      if (Math.abs(p[0] - p1) > 0.05) ins.push(A);
      ins.push([A[0], A[1] - depth], [B[0], B[1] - depth]);
      if (Math.abs(q[0] - p0) > 0.05) ins.push(B);
      else ins.push(B);
      ring = [...ring.slice(0, idx + 1), ...ins, ...ring.slice(idx + 1)];
      ring = ring.filter((pt, i) => { const nx = ring[(i + 1) % ring.length]; return Math.hypot(pt[0] - nx[0], pt[1] - nx[1]) > 0.05; });
      porchLine = { u0: p0, u1: p1, v: A[1], depth };
    }
  }

  // Wall segments: the outline, or each massing rectangle's sides when parts are given.
  const outlineWalls = fit?.outlineWalls === true;
  const cuts = [];
  if (gz && !outlineWalls) cuts.push(gz[0], gz[1]);
  if (split) cuts.push(split.at);
  const cutRing = (pts, closed = true) => {
    const out = [];
    const n = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      out.push(p);
      const ts = cuts.map((c) => (c - p[0]) / (q[0] - p[0])).filter((t) => t > 0.02 && t < 0.98 && Number.isFinite(t)).sort((a, b) => a - b);
      for (const t of ts) out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
    return out;
  };
  const segments = [];
  const openRuns = [];
  if (parts && !outlineWalls) {
    for (const r of parts) {
      if (r.open) continue;
      const corners = [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]];
      if (r === main && coveredPorch && porchLine) {
        const { u0, u1, v, depth } = porchLine;
        corners.splice(3, 0, [u1, v], [u1, v - depth], [u0, v - depth], [u0, v]);
      }
      const c = cutRing(corners);
      for (let i = 0; i < c.length; i++) {
        const A = c[i];
        const B = c[(i + 1) % c.length];
        const mu = (A[0] + B[0]) / 2;
        const mv = (A[1] + B[1]) / 2;
        // Hidden inside a part at least as tall: skip.
        const hidden = parts.some((o2) => o2 !== r && !o2.open && o2.eY >= r.eY - 0.05 && mu > o2.u0 + 0.05 && mu < o2.u1 - 0.05 && mv > o2.v0 + 0.05 && mv < o2.v1 - 0.05);
        if (!hidden) segments.push({ A, B, top: r.eY + (r.type === 'flat' ? (treat === 'residential' ? 0.25 : 0.7) : 0), part: r,
          ...(r.annex === true ? { base: r.base } : {}) });
      }
    }
    for (const t of turnedParts) {
      const { u0, u1, v0, v1 } = t.rect;
      const c = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(pt => fr.toLocal(...t.frame.toWorld(...pt)));
      for (let i = 0; i < 4; i++) {
        const A = c[i];
        const B = c[(i + 1) % 4];
        const mu = (A[0] + B[0]) / 2;
        const mv = (A[1] + B[1]) / 2;
        const hidden = parts.some((o2) => !o2.open && o2.eY >= t.eY - 0.05 && mu > o2.u0 + 0.05 && mu < o2.u1 - 0.05 && mv > o2.v0 + 0.05 && mv < o2.v1 - 0.05);
        if (!hidden) segments.push({ A, B, top: t.eY + (t.type === 'flat' ? (treat === 'residential' ? 0.25 : 0.7) : 0), part: t });
      }
    }
  } else {
    if (cuts.length) ring = cutRing(ring);
    const wallPart = (A, B) => {
      if (!parts) return null;
      // A surveyed wall follows the footprint. Sample just inside it to find its roof eave.
      const du = B[0] - A[0];
      const dv = B[1] - A[1];
      const inset = 0.18 / Math.hypot(du, dv);
      const u = (A[0] + B[0]) / 2 - dv * inset;
      const v = (A[1] + B[1]) / 2 + du * inset;
      const own = t => t.frame.toLocal(...fr.toWorld(u, v));
      const holds = (r, pu, pv) => pu >= r.u0 && pu <= r.u1 && pv >= r.v0 && pv <= r.v1;
      const found = parts.find(r => r.annex !== true && !r.open && holds(r, u, v))
        ?? turnedParts.find(t => holds(t.rect, ...own(t)));
      if (found || !['nearest', 'split'].includes(fit?.wallEaves)) return found ?? main;
      // `wallEaves: 'nearest'`: a wall outside every part (an irregular outline's corner, say)
      // takes the eave of the nearest part instead of the main one. `'split'` does that too.
      const gap = (r, pu, pv) => Math.hypot(Math.max(r.u0 - pu, 0, pu - r.u1), Math.max(r.v0 - pv, 0, pv - r.v1));
      let best = main;
      let bestGap = Infinity;
      for (const r of parts) {
        const g = r.annex === true || r.open ? Infinity : gap(r, u, v);
        if (g < bestGap) { best = r; bestGap = g; }
      }
      for (const t of turnedParts) {
        const g = gap(t.rect, ...own(t));
        if (g < bestGap) { best = t; bestGap = g; }
      }
      return best;
    };
    /** A wall cut where it crosses part edges (pieces of at least 0.3 m), each with its part. */
    const wallPieces = (A, B) => {
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const ts = [];
      const crossings = (rect, a, b) => {
        for (const [k, edges] of [[0, [rect.u0, rect.u1]], [1, [rect.v0, rect.v1]]]) {
          const [lo, hi] = k === 0 ? [rect.v0, rect.v1] : [rect.u0, rect.u1];
          for (const x of edges) {
            if ((a[k] - x) * (b[k] - x) >= 0) continue;
            const t = (x - a[k]) / (b[k] - a[k]);
            const y = a[1 - k] + t * (b[1 - k] - a[1 - k]);
            if (y >= lo - 0.05 && y <= hi + 0.05) ts.push(t);
          }
        }
      };
      for (const r of parts) if (r.annex !== true && !r.open) crossings(r, A, B);
      for (const t of turnedParts) {
        const to = pt => t.frame.toLocal(...fr.toWorld(...pt));
        crossings(t.rect, to(A), to(B));
      }
      const cutsAt = [0];
      for (const t of ts.sort((a, c) => a - c)) {
        if (t * L >= 0.3 && (1 - t) * L >= 0.3 && (t - cutsAt[cutsAt.length - 1]) * L >= 0.3) cutsAt.push(t);
      }
      cutsAt.push(1);
      const at = t => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
      const pieces = [];
      for (let k = 0; k + 1 < cutsAt.length; k++) {
        const P = at(cutsAt[k]);
        const Q = k + 2 === cutsAt.length ? B : at(cutsAt[k + 1]);
        const part = wallPart(P, Q);
        const last = pieces[pieces.length - 1];
        if (last && last.part === part) last.B = Q;
        else pieces.push({ A: k === 0 ? A : P, B: Q, part });
      }
      return pieces;
    };
    // Runs of outline sides standing under an open part, bulging out from the line that
    // joins their ends, become a portico: that line is walled instead.
    const runAt = new Map();
    const openParts = parts?.filter(r => r.open) ?? [];
    if (openParts.length) {
      const n = ring.length;
      const near = (pt, r) => pt[0] >= r.u0 - 0.15 && pt[0] <= r.u1 + 0.15 && pt[1] >= r.v0 - 0.15 && pt[1] <= r.v1 + 0.15;
      const under = i => openParts.find(r => near(ring[i], r) && near(ring[(i + 1) % n], r)) ?? null;
      const owner = Array.from({ length: n }, (_, i) => under(i));
      const first = owner.findIndex(o2 => !o2);
      for (let k = 1, run = null; first >= 0 && k <= n; k++) {
        const i = (first + k) % n;
        if (owner[i] && run?.part === owner[i]) run.idx.push(i);
        else {
          if (run && run.idx.length >= 2) openRuns.push(run);
          run = owner[i] ? { part: owner[i], idx: [i] } : null;
        }
        if (k === n && run && run.idx.length >= 2) openRuns.push(run);
      }
      for (let j = openRuns.length - 1; j >= 0; j--) {
        const run = openRuns[j];
        run.points = [ring[run.idx[0]], ...run.idx.map(i => ring[(i + 1) % n])];
        const A = run.points[0], B = run.points[run.points.length - 1];
        let area = 0;
        for (let i = 0; i < run.points.length; i++) {
          const p0 = run.points[i], p1 = run.points[(i + 1) % run.points.length];
          area += p0[0] * p1[1] - p1[0] * p0[1];
        }
        if (Math.hypot(B[0] - A[0], B[1] - A[1]) < 0.3 || area < 0.5) { openRuns.splice(j, 1); continue; }
        for (const i of run.idx) runAt.set(i, run);
      }
    }
    for (let i = 0; i < ring.length; i++) {
      const run = runAt.get(i);
      if (run && run.idx[0] !== i) continue;
      const A = run ? run.points[0] : ring[i];
      const B = run ? run.points[run.points.length - 1] : ring[(i + 1) % ring.length];
      if (fit?.wallEaves === 'split' && parts && !run) {
        // `wallEaves: 'split'`: a wall is cut where it passes under a part's edge, and each
        // piece stops at the eave of the part over it (or of the nearest part).
        for (const piece of wallPieces(A, B)) segments.push({ ...piece, top: piece.part?.eY ?? null });
        continue;
      }
      const part = wallPart(A, B);
      segments.push({ A, B, top: part?.eY ?? null, part });
    }
    // An annex's own sides, where they stand outside the footprint.
    for (const r of annexes) {
      const corners = [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]];
      for (let i = 0; i < 4; i++) {
        for (const [A, B] of outsideRuns(corners[i], corners[(i + 1) % 4], footprint)) {
          segments.push({ A, B, top: r.eY, part: r, base: r.base });
        }
      }
    }
  }

  // Most houses in the photographs have white or bronze aluminium gutters; trailers and wrecks do not.
  const guttered = treat === 'residential' && form !== 'mobile' && o > 0 && lean < 2 && fit?.gutters !== false
    && b.style?.gutters !== false && buildingWear(b) < 0.93 && lotSeed(b.id) % 7 !== 0;
  W.gutter = guttered ? GUTTER_OUT : 0;

  // Roofs over rectangles.
  const roofs = [];
  const roofDetail = detail;
  const mansardTop = mansard ? mansardRoof(W, ring, mansard, { trim: mansard.fascia ?? trim, detail: true }) : null;
  if (mansardTop) {
    roofs.push(mansardTop);
  } else if (parts) {
    if (footprintHoles) {
      closeRoofGaps(W, ring, footprintHoles, parts, { base, roofCol, roofMat, wallCol, wallMat, walls: !outlineWalls });
    }
    for (const r of parts) {
      roofs.push(roofOver(W, r, { type: r.type, axis: r.axis, eY: r.eY, pitch: r.pitch, o: r.type === 'flat' ? 0 : o,
        col: r.roofCol ?? roofCol, mat: roofMat, wallCol, wallMat, gableCol: r.gableCol ?? gableCol, gableMat: r.gableMat ?? gableMat, trim: r.fasciaColour ?? trim, detail: true,
        openEnds: r.openEnds, fascia: r.fascia !== false, closeHipSoffits: fit?.closeHipSoffits === true }));
      if (r.stepWalls === true) roofs[roofs.length - 1].part = r;
      if (Number.isFinite(r.wallBase)) {
        const corners = [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]];
        for (let i = 0; i < corners.length; i++) {
          W.wall(corners[i], corners[(i + 1) % corners.length], r.wallBase, r.eY, wallCol, wallMat, 0, floor);
        }
      }
      if (r.type === 'flat') roofs[roofs.length - 1].parapet = treat === 'residential' ? 0.25 : 0.7;
    }
    // Turned parts come after the others, so `roofs` still lines up with `parts`.
    for (const t of turnedParts) {
      roofs.push(turnedRoof(t, { o: t.type === 'flat' ? 0 : o, col: t.roofCol ?? roofCol, mat: roofMat, wallCol, wallMat,
        gableCol: t.gableCol ?? gableCol, gableMat: t.gableMat ?? gableMat, trim: t.fasciaColour ?? trim, detail: true, fascia: t.fascia !== false,
        closeHipSoffits: fit?.closeHipSoffits === true }));
      if (t.type === 'flat') roofs[roofs.length - 1].parapet = treat === 'residential' ? 0.25 : 0.7;
    }
  } else if (roofType === 'flat') {
    // Flat roof over the whole outline with a parapet.
    const parapet = treat === 'residential' ? 0.25 : 0.7;
    const contour = ring.map((p) => new THREE.Vector2(p[0], p[1]));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const t of tris) W.face(t.map((i) => [ring[i][0], eY, ring[i][1]]).reverse(), roofCol, roofMat, t.map((i) => [ring[i][0], ring[i][1]]).reverse());
    roofs.push({ heightAt: (u, v) => (inside(u, v, ring) ? eY : null), ridgeY: eY + parapet, parapet });
  } else {
    // Wings meet the main block: extend them into it so their roofs run into the main roof.
    rects.forEach((r, i) => {
      let axis = i === 0 ? mainAxis : (r.u1 - r.u0 >= r.v1 - r.v0 ? 'u' : 'v');
      const open = [false, false];
      const rr = { ...r };
      if (i > 0) {
        const eps = 0.6;
        const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 0.5;
        if (Math.abs(r.v0 - main.v1) < eps && ov(r.u0, r.u1, main.u0, main.u1)) { axis = 'v'; rr.v0 = main.v1 - (main.v1 - main.v0) / 2; open[0] = true; }
        else if (Math.abs(r.v1 - main.v0) < eps && ov(r.u0, r.u1, main.u0, main.u1)) { axis = 'v'; rr.v1 = main.v0 + (main.v1 - main.v0) / 2; open[1] = true; }
        else if (Math.abs(r.u0 - main.u1) < eps && ov(r.v0, r.v1, main.v0, main.v1)) { axis = 'u'; rr.u0 = main.u1 - (main.u1 - main.u0) / 2; open[0] = true; }
        else if (Math.abs(r.u1 - main.u0) < eps && ov(r.v0, r.v1, main.v0, main.v1)) { axis = 'u'; rr.u1 = main.u0 + (main.u1 - main.u0) / 2; open[1] = true; }
        // Keep the wing's ridge below the main ridge.
        if (span(axis, rr) > span(mainAxis, main) * 1.05) axis = axis === 'u' ? 'v' : 'u';
      }
      const type = S.roof === 'mixed' && i > 0 ? 'gable' : roofType;
      const parts = split && i === 0 ? [
        { r: { ...rr, u0: split.side > 0 ? rr.u0 : split.at, u1: split.side > 0 ? split.at : rr.u1 }, eY },
        { r: { ...rr, u0: split.side > 0 ? split.at : rr.u0, u1: split.side > 0 ? rr.u1 : split.at }, eY: eY + split.lift },
      ] : [{ r: rr, eY: i > 0 ? Math.min(eY, eaveAt((rr.u0 + rr.u1) / 2)) : eY }];
      for (const part of parts) {
        roofs.push(roofOver(W, part.r, { type, axis: split && i === 0 ? 'v' : axis, eY: part.eY, pitch, o, col: roofCol, mat: roofMat, wallCol, wallMat, gableCol, gableMat, trim, openEnds: open, detail: roofDetail }));
      }
    });
    // Anything the rectangles miss gets a cap at the eaves, so there are never holes.
    const { coverage } = ring === footprint ? raster : rectangles(ring, detail ? 4 : 3);
    if (coverage < 0.97) {
      const contour = ring.map((p) => new THREE.Vector2(p[0], p[1]));
      for (const t of THREE.ShapeUtils.triangulateShape(contour, [])) W.face(t.map((i) => [ring[i][0], eY - 0.03, ring[i][1]]).reverse(), scale(roofCol, 0.9), roofMat);
    }
  }
  const roofHeight = (u, v) => roofHeightAt(roofs, u, v);
  /**
   * The roof over a gable opening at `along` on a wall (`P` from PE): the higher of the roof just
   * inside the wall (`probe` metres) and 0.3 m in, so a cross gable whose own wall stands on the
   * main wall is found even where its rectangle starts a little inside the outline.
   */
  const gableRoofAt = (P, along, probe) => {
    const heights = [probe, 0.3].map(d => {
      const [u, , v] = P(along, 0, -d);
      return roofHeight(u, v);
    }).filter(h => h != null);
    return heights.length ? Math.max(...heights) : null;
  };
  const ridgeY = Math.max(...roofs.map((r) => r.ridgeY));

  for (const courtyard of b.courtyards ?? []) {
    const outline = courtyard.map(p => fr.toLocal(...p));
    // A courtyard is an interior boundary. Face its walls toward the open slab.
    if (!THREE.ShapeUtils.isClockWise(outline.map(p => new THREE.Vector2(...p)))) outline.reverse();
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i];
      const c = outline[(i + 1) % outline.length];
      W.wall(a, c, base, roofHeight(...a) ?? eY, wallCol, wallMat, 0, floor, roofHeight(...c) ?? eY);
    }
  }

  // Surveyed open garage doors use the same shell and collision footprint.
  // The visual recess is cut in just the tagged wall and ends inside the parcel.
  const FACES = ['front', 'back', 'left', 'right'];
  const fitFace = f => FACES.includes(f.face) ? f.face : 'front';
  const num = (v, d) => (Number.isFinite(v) ? v : d);
  // Shop and machine-shed doors (`wide: true`) may run to 24 m wide and 7 m tall.
  const fittedGarageWidth = f => clamp(num(f.w, 2.5), 1.8, f.wide === true ? 24 : 10);
  const fittedGarageHeight = f => clamp(num(f.h, 2.15), 1.8, f.wide === true ? 7 : 4.5);
  const garageRecesses = detail ? features.filter(f => f.kind === 'garage-door' && Number.isFinite(f.openDepth)
    && f.openDepth >= 0.5 && f.openDepth <= 8 && Array.isArray(f.wallAt) && f.wallAt.length === 2
    && f.wallAt.every(Number.isFinite)) : [];
  const renderedRecesses = new Set();
  const recessSill = (feature, step, partFloor) => {
    const grade = ground(...fr.toWorld(...step));
    return Number.isFinite(feature.sill) && Math.abs(feature.sill - grade) <= 0.5 ? feature.sill
      : clamp(grade + 0.05, (partFloor ?? floor - raised) - 1.5, partFloor ?? floor);
  };

  // Walls.
  let perim = 0;
  const flat = parts ? main.type === 'flat' : roofType === 'flat';
  const parapetTop = flat ? eY + (roofs[0].parapet ?? 0) : eY;
  const wallEdges = [];
  // How the outline turns where a wall ends at `p`: 1 at an outside corner, -1 at an inside one, 0 when
  // the next wall runs straight on or there is none.
  const cornerTurn = (seg, p) => {
    const len = Math.hypot(seg.B[0] - seg.A[0], seg.B[1] - seg.A[1]) || 1;
    const dx = (seg.B[0] - seg.A[0]) / len, dy = (seg.B[1] - seg.A[1]) / len;
    const mine = p === seg.A ? seg.B : seg.A;
    let turn = 0;
    for (const other of segments) {
      if (other === seg) continue;
      const far = Math.hypot(other.A[0] - p[0], other.A[1] - p[1]) < 0.04 ? other.B
        : Math.hypot(other.B[0] - p[0], other.B[1] - p[1]) < 0.04 ? other.A : null;
      if (!far || Math.hypot(far[0] - mine[0], far[1] - mine[1]) < 0.04) continue;
      // Outward is (dy, -dx): the neighbour runs away from it at an outside corner.
      const side = ((far[0] - p[0]) * dy - (far[1] - p[1]) * dx) / (Math.hypot(far[0] - p[0], far[1] - p[1]) || 1);
      if (Math.abs(side) <= 0.26) return 0;
      turn ||= side < 0 ? 1 : -1;
    }
    return turn;
  };
  for (const seg of segments) {
    const { A, B } = seg;
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (L < 0.02) continue;
    const dir = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
    const n = [dir[1], -dir[0]];
    const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    const uMid = mid[0];
    let top = seg.top != null ? seg.top : flat ? parapetTop : eaveAt(uMid - n[0] * 0.1);
    // Under a mansard every wall stops at the foot of the sloped band.
    if (mansardTop) top = mansard.base;
    const segFlat = !mansardTop && (seg.part ? seg.part.type === 'flat' : flat);
    if (porchLine && Math.abs(mid[1] - (porchLine.v - porchLine.depth)) < 0.05 && n[1] > 0.9) {
      top = (coveredPorch
        ? Math.min(roofHeight(A[0], A[1] + 0.05) ?? eY, roofHeight(B[0], B[1] + 0.05) ?? eY)
        : roofHeight(mid[0], mid[1] + 0.05) ?? eY) - 0.03;
    }
    const garagePart = !!inGarage(uMid);
    const isFront = n[1] > 0.7;
    // Bands: foundation, then the wall, split by wall2.
    const localFloor = seg.part?.localFloor;
    // The mobile home's skirting runs all the way to its raised floor.
    // A raised ranch has a lower storey instead. Give the foundation and
    // wall a single shared edge so those bands never fight for depth.
    const lowY = localFloor ?? (form === 'mobile' ? floor : floor - raised);
    if (garageRecesses.length) {
      const face = Math.abs(n[1]) >= Math.abs(n[0]) ? (n[1] > 0 ? 'front' : 'back') : (n[0] < 0 ? 'left' : 'right');
      const at = (s, inset = 0) => [A[0] + dir[0] * s - n[0] * inset, A[1] + dir[1] * s - n[1] * inset];
      const candidates = garageRecesses.flatMap(feature => {
        if (renderedRecesses.has(feature) || fitFace(feature) !== face) return [];
        const [u, v] = fr.toLocal(...feature.wallAt);
        const qx = u - A[0], qz = v - A[1];
        const s = qx * dir[0] + qz * dir[1];
        const half = fittedGarageWidth(feature) / 2;
        const a = s - half, b = s + half;
        const depth = feature.openDepth;
        if (a < 0.12 || b > L - 0.12 || Math.abs(qx * n[0] + qz * n[1]) > 0.32
          || ![a + 0.05, b - 0.05].every(end => inside(...at(end, depth), footprint))) return [];
        const sill = recessSill(feature, at(s, -0.8), localFloor);
        const head = sill + fittedGarageHeight(feature);
        if (head + 0.04 >= top) return [];
        // Keep the cavity below both roof sides, including in a low attached wing.
        // Some registered outer walls include a soffit beyond the LiDAR
        // roof plane. Use the wall head over just this surveyed strip,
        // and still require a roof above both jambs and the back corners.
        const edge = clamp(num(feature.soffitDepth, .1), .1, Math.min(depth, .75));
        const samples = [a + 0.045, b - 0.045].flatMap(end => [
          roofHeight(...at(end, .1)) ?? Math.min(top, roofHeight(...at(end, edge)) ?? -Infinity),
          roofHeight(...at(end, depth)),
        ]);
        if (samples.some(height => !Number.isFinite(height) || height < head + 0.065)) return [];
        return [{ feature, a, b, depth, sill, head }];
      }).sort((one, two) => one.a - two.a);
      const bays = [];
      for (const bay of candidates) {
        if (bays.length && bay.a < bays.at(-1).b + 0.16) continue;
        bays.push(bay);
      }
      if (bays.length) {
        const surface = (a, b, lower, upper, colour, material, inset = 0, datum = floor) =>
          W.wall(at(a, inset), at(b, inset), lower, upper, colour, material, perim + a, datum);
        const full = (a, b) => {
          if (b - a < 0.004) return;
          surface(a, b, base, lowY, foundation, foundationMat, 0, footingDatum(lowY));
          surface(a, b, lowY, top, wallCol, wallMat);
        };
        const point = (s, y, inset) => {
          const [u, v] = at(s, inset);
          return [u, y, v];
        };
        let cursor = 0;
        for (const { feature, a, b, depth, sill, head } of bays) {
          full(cursor, a);
          surface(a, b, base, sill, foundation, foundationMat, 0, footingDatum(lowY));
          surface(a, b, head, top, wallCol, wallMat);
          surface(a - 0.075, a, sill, head + 0.08, trim, MAT.PLAIN, -0.024);
          surface(b, b + 0.075, sill, head + 0.08, trim, MAT.PLAIN, -0.024);
          surface(a, b, head, head + 0.08, trim, MAT.PLAIN, -0.024);

          W.wall(at(a), at(a, depth), sill, head, scale(wallCol, 0.39), MAT.PLAIN);
          W.wall(at(b, depth), at(b), sill, head, scale(wallCol, 0.43), MAT.PLAIN);
          surface(a, b, sill, head, scale(wallCol, 0.17), MAT.PLAIN, depth);
          const slab = (s, t) => {
            if (!feature.shelving) return point(s, sill, t);
            const grade = ground(...fr.toWorld(...at(s, t)));
            return point(s, Math.max(sill, grade + .064), t);
          };
          const divisions = feature.shelving ? 4 : 1;
          for (let i = 0; i < divisions; i++) {
            const left = a + (b - a) * i / divisions, right = a + (b - a) * (i + 1) / divisions;
            for (let j = 0; j < divisions; j++) {
              const t0 = depth * j / divisions, t1 = depth * (j + 1) / divisions;
              W.face([slab(left, t0), slab(left, t1), slab(right, t1), slab(right, t0)],
                scale(foundation, 0.49), MAT.CONCRETE);
            }
          }
          W.face([point(b, head, 0), point(b, head, depth), point(a, head, depth), point(a, head, 0)],
            scale(wallCol, 0.27), MAT.PLAIN);
          if (feature.shelving && depth > 1.4 && b - a > 2.2) {
            // A few silhouettes in the back of a photographed open bay.
            // The garage remains a visual recess within the collision shell.
            const block = (x, y, z, width, height, d, paint) => {
              const [u, , v] = point(x, sill, z);
              const halfU = (Math.abs(dir[0]) * width + Math.abs(n[0]) * d) / 2;
              const halfV = (Math.abs(dir[1]) * width + Math.abs(n[1]) * d) / 2;
              W.box3(u - halfU, u + halfU, sill + y, sill + y + height,
                v - halfV, v + halfV, lin(paint), MAT.PLAIN);
            };
            for (const x of [a + .065, b - .065]) {
              block(x, head - sill - .105, depth / 2, .035, .062, depth, '#696760');
            }
            for (const x of [b - .17, b - 1.47]) block(x, 0, depth - .47, .038, 1.69, .038, '#343434');
            for (const y of [.14, .64, 1.14, 1.64]) block(b - .82, y, depth - .25, 1.36, .044, .45, '#55483c');
            block(b - .96, .18, depth - .26, .58, .34, .39, '#363f4b');
            block(b - .54, .68, depth - .22, .47, .37, .36, '#745941');
            block(b - 1.18, .68, depth - .22, .51, .23, .36, '#60513b');
            block(b - .89, 1.18, depth - .22, .66, .31, .32, '#644338');
            block(a + .42, 0, depth - .53, .43, .76, .47, '#293c32');
            block(a + .42, .76, depth - .53, .48, .065, .52, '#1e2523');
          }
          renderedRecesses.add(feature);
          cursor = b;
        }
        full(cursor, L);
        wallEdges.push({ A, B, L, dir, n, top, isFront, garagePart, perim, localFloor });
        perim += L;
        continue;
      }
    }
    {
      // The foundation stands back under the lip of the siding, closed at every corner.
      const out = cornerTurn(seg, A) * footingInset, back = cornerTurn(seg, B) * footingInset;
      W.wall([A[0] + dir[0] * out - n[0] * footingInset, A[1] + dir[1] * out - n[1] * footingInset],
        [B[0] - dir[0] * back - n[0] * footingInset, B[1] - dir[1] * back - n[1] * footingInset],
        seg.base ?? base, lowY, foundation, foundationMat, perim, footingDatum(lowY));
    }
    // Check the roof over this wall, so a raked gable never acquires a horizontal stripe.
    const roofAbove = segFlat ? null : roofHeight(mid[0] - n[0] * 0.08, mid[1] - n[1] * 0.08);
    W.eaveY = mansardTop ? top : roofAbove != null && Math.abs(roofAbove - top) < 0.35 ? top : null;
    if (form === 'raised-ranch' && detail) {
      // The raised ranch's lower level: brick (or wall2 lower) with small windows.
      W.wall(A, B, lowY, floor + 0.15, w2?.where === 'lower' ? w2Col : wallCol, w2?.where === 'lower' ? w2Mat : wallMat, perim, lowY);
      W.wall(A, B, floor + 0.15, top, w2?.where === 'upper' ? w2Col : wallCol, w2?.where === 'upper' ? w2Mat : wallMat, perim, lowY);
    } else if (w2 && (w2.where === 'lower' || w2.where === 'upper' || (w2.where === 'accent' && isFront) || (w2.where === 'garage' && garagePart))) {
      if (w2.where === 'garage' || (w2.where === 'accent' && isFront && form !== 'ranch')) W.wall(A, B, lowY, top, w2Col, w2Mat, perim, lowY);
      else if (w2.where === 'accent') {
        // Accent: siding panels on the front between window height, brick wainscot below.
        W.wall(A, B, lowY, lowY + 0.9, wallCol, wallMat, perim, lowY);
        W.wall(A, B, lowY + 0.9, top, w2Col, w2Mat, perim, lowY);
      } else {
        const splitY = form === 'two-storey' || (top - lowY) > 4.5 ? lowY + 2.9 : lowY + 0.95;
        W.wall(A, B, lowY, Math.min(splitY, top), w2.where === 'lower' ? w2Col : wallCol, w2.where === 'lower' ? w2Mat : wallMat, perim, lowY);
        W.wall(A, B, Math.min(splitY, top), top, w2.where === 'upper' ? w2Col : wallCol, w2.where === 'upper' ? w2Mat : wallMat, perim, lowY);
        if (detail) W.wall([A[0] + n[0] * 0.03, A[1] + n[1] * 0.03], [B[0] + n[0] * 0.03, B[1] + n[1] * 0.03], splitY - 0.06, splitY + 0.04, trim, MAT.PLAIN);
      }
    } else if (fit?.daleFront && n[1] > .99 && Math.abs(fr.toWorld(...mid)[1] + 465.02) < .02) {
      daleRecess(W, A, dir, L, lowY, top, wallCol, wallMat, perim);
    } else {
      W.wall(A, B, lowY, top, wallCol, wallMat, perim, lowY);
    }
    const eaveOver = W.eaveY;
    W.eaveY = null;
    if (segFlat && detail) {
      // Parapet: inner face and coping.
      const ia = [A[0] - n[0] * 0.3, A[1] - n[1] * 0.3];
      const ib = [B[0] - n[0] * 0.3, B[1] - n[1] * 0.3];
      W.wall(ib, ia, seg.part ? seg.part.eY : eY, top, scale(wallCol, 0.85), wallMat);
      W.face([[A[0], top, A[1]], [ia[0], top, ia[1]], [ib[0], top, ib[1]], [B[0], top, B[1]]], treat === 'residential' ? trim : lin('#b8b4aa'), MAT.CONCRETE);
    }
    wallEdges.push({ A, B, L, dir, n, top, isFront, garagePart, perim, localFloor: seg.part?.localFloor, eaveY: eaveOver });
    perim += L;
  }
  // Split-level step wall where the tall half meets the low half.
  if (split) {
    const v0 = main.v0;
    const v1 = main.v1;
    const A = [split.at, split.side > 0 ? v1 : v0];
    const B = [split.at, split.side > 0 ? v0 : v1];
    W.wall(A, B, eY - 0.2, eY + split.lift, wallCol, wallMat);
    W.wall(B, A, eY - 0.2, eY + split.lift, wallCol, wallMat);
  }
  // An open portico (`open` part): a floor slab on its own foundation, corner posts carrying a
  // beam round its open sides at the part's eave, and a ceiling under its roof.
  for (const run of openRuns) {
    const spec = run.part.open;
    const pts = run.points;
    const last = pts.length - 1;
    const postW = clamp(num(spec.postWidth, 0.2), 0.08, 0.6);
    const beamH = clamp(num(spec.beam, 0.3), 0.1, 1);
    const between = clamp(Math.round(num(spec.between, 0)), 0, 8);
    const col = isHex(spec.colour) ? lin(spec.colour) : trim;
    const topY = run.part.eY;
    const postTop = Math.max(floor + 1.8, topY - beamH);
    // Left of each side (the ring runs counter-clockwise) is inside the portico.
    const inward = (a, c) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [-(c[1] - a[1]) / L, (c[0] - a[0]) / L]; };
    W.face(pts.map(([u, v]) => [u, floor, v]), foundation, foundationMat, pts.map(([u, v]) => [u, v]));
    const post = (u, v) => W.box3(u - postW / 2, u + postW / 2, floor, postTop, v - postW / 2, v + postW / 2, col, MAT.PLAIN, { top: false });
    for (let i = 0; i < last; i++) {
      const a = pts[i], c = pts[i + 1];
      const nIn = inward(a, c);
      W.wall(a, c, base, floor, foundation, foundationMat, 0, floor);
      // The beam: outer and inner faces and its soffit.
      const ia = [a[0] + nIn[0] * postW, a[1] + nIn[1] * postW], ic = [c[0] + nIn[0] * postW, c[1] + nIn[1] * postW];
      W.wall(a, c, topY - beamH, topY, col, MAT.PLAIN);
      W.wall(ic, ia, topY - beamH, topY, scale(col, 0.9), MAT.PLAIN);
      W.face([[a[0], topY - beamH, a[1]], [ia[0], topY - beamH, ia[1]], [ic[0], topY - beamH, ic[1]], [c[0], topY - beamH, c[1]]],
        scale(col, 0.8), MAT.PLAIN);
      if (i > 0) {
        // A corner post, set in from both sides that meet there.
        const nPrev = inward(pts[i - 1], a);
        post(a[0] + (nPrev[0] + nIn[0]) * postW / 2, a[1] + (nPrev[1] + nIn[1]) * postW / 2);
      }
      if (i > 0 && i < last - 1) {
        for (let k = 1; k <= between; k++) {
          const t = k / (between + 1);
          post(a[0] + (c[0] - a[0]) * t + nIn[0] * postW / 2, a[1] + (c[1] - a[1]) * t + nIn[1] * postW / 2);
        }
      }
    }
    W.face(pts.map(([u, v]) => [u, topY - 0.02, v]), scale(col, 0.93), MAT.PLAIN);
  }
  // `stepWalls: true` on a raised part: its sides that stand on a lower roof get a wall from
  // that roof to the part's eave (and parapet). Fitted openings reach them only with `wallAt`.
  const stepEdges = [];
  for (const r of parts && !mansardTop ? parts : []) {
    if (r.stepWalls !== true) continue;
    const corners = [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]];
    const parapet = r.type === 'flat' ? (treat === 'residential' ? 0.25 : 0.7) : 0;
    const reach = (r.type === 'flat' ? 0 : o) + 0.3;
    const below = (u, v) => {
      let low = null;
      for (const roof of roofs) {
        if (roof.part === r) continue;
        const h = roof.heightAt(u, v);
        if (h != null && (low == null || h > low)) low = h;
      }
      return low;
    };
    for (let i = 0; i < 4; i++) {
      const A = corners[i], B = corners[(i + 1) % 4];
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const dir = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
      const n = [dir[1], -dir[0]];
      // A surveyed upper storey with its own base already has four
      // walls. Expose them to wallAt without drawing a second skin.
      if (Number.isFinite(r.wallBase)) {
        stepEdges.push({ A, B, L, dir, n, top: r.eY, isFront: false, garagePart: false, perim: 0, localFloor: r.wallBase, step: true });
        continue;
      }
      const heights = [0.1, 0.5, 0.9].map(t => below(A[0] + dir[0] * L * t + n[0] * reach, A[1] + dir[1] * L * t + n[1] * reach));
      if (heights.some(h => h == null)) continue;
      const bottom = Math.min(...heights) - 0.05;
      if (bottom > r.eY - 0.3) continue;
      const top = r.eY + parapet;
      W.wall(A, B, bottom, top, wallCol, wallMat, 0, floor);
      if (parapet && detail) {
        const ia = [A[0] - n[0] * 0.3, A[1] - n[1] * 0.3];
        const ib = [B[0] - n[0] * 0.3, B[1] - n[1] * 0.3];
        W.wall(ib, ia, r.eY, top, scale(wallCol, 0.85), wallMat);
        W.face([[A[0], top, A[1]], [ia[0], top, ia[1]], [ib[0], top, ib[1]], [B[0], top, B[1]]], treat === 'residential' ? trim : lin('#b8b4aa'), MAT.CONCRETE);
      }
      stepEdges.push({ A, B, L, dir, n, top: r.eY, isFront: false, garagePart: false, perim: 0, localFloor: bottom, step: true });
    }
  }

  const glassTint = (k) => [0.25 + 0.1 * (k % 3), 0.15, 0.3 + 0.2 * ((k * 7) % 5) / 5];

  // Faces relative to the street: which side a wall is on, and a point given as 0..1 from the viewer's left.
  const faceOf = (e) => (Math.abs(e.n[1]) >= Math.abs(e.n[0]) ? (e.n[1] > 0 ? 'front' : 'back') : (e.n[0] < 0 ? 'left' : 'right'));
  const bu0 = Math.min(...wallEdges.map((e) => Math.min(e.A[0], e.B[0])));
  const bu1 = Math.max(...wallEdges.map((e) => Math.max(e.A[0], e.B[0])));
  const bv0 = Math.min(...wallEdges.map((e) => Math.min(e.A[1], e.B[1])));
  const bv1 = Math.max(...wallEdges.map((e) => Math.max(e.A[1], e.B[1])));
  /** Face parameter (0 at the viewer's left) of a local point. */
  const faceT = (face, u, v) => (face === 'front' ? (u - bu0) / (bu1 - bu0) : face === 'back' ? (bu1 - u) / (bu1 - bu0) : face === 'left' ? (v - bv0) / (bv1 - bv0) : (bv1 - v) / (bv1 - bv0));
  /** Find the wall spanning t, using the surveyed anchor when the opening is on a recessed wall. */
  const faceSpot = (face, t, wallAt) => {
    const anchor = Array.isArray(wallAt) && wallAt.length === 2 && wallAt.every(Number.isFinite)
      ? fr.toLocal(...wallAt) : null;
    let best = null;
    for (const e of anchor && stepEdges.length ? [...wallEdges, ...stepEdges] : wallEdges) {
      if (faceOf(e) !== face || e.L < 0.3) continue;
      const ta = faceT(face, e.A[0], e.A[1]);
      const tb = faceT(face, e.B[0], e.B[1]);
      if (t < Math.min(ta, tb) - 1e-4 || t > Math.max(ta, tb) + 1e-4 || Math.abs(tb - ta) < 1e-6) continue;
      const s = ((t - ta) / (tb - ta)) * e.L;
      const out = face === 'front' ? e.A[1] : face === 'back' ? -e.A[1] : face === 'left' ? -e.A[0] : e.A[0];
      const distance = anchor ? Math.hypot(e.A[0] + e.dir[0] * s - anchor[0], e.A[1] + e.dir[1] * s - anchor[1]) : 0;
      if (!best || (anchor ? distance < best.distance : out > best.out + 1e-3)) {
        best = { e, s: clamp(s, 0, e.L), out, distance };
      }
    }
    return best && best.distance <= 1 ? best : null;
  };
  const faceLength = (face) => (face === 'front' || face === 'back' ? bu1 - bu0 : bv1 - bv0);
  const describeFaces = () => Object.fromEntries(FACES.map((face) => [face, {
    length: +faceLength(face).toFixed(2),
    walls: wallEdges.filter((e) => faceOf(e) === face && e.L > 0.3).map((e) => {
      const ta = faceT(face, e.A[0], e.A[1]);
      const tb = faceT(face, e.B[0], e.B[1]);
      return { length: +e.L.toFixed(2), u0: +Math.min(ta, tb).toFixed(3), u1: +Math.max(ta, tb).toFixed(3), top: +(e.top - floor).toFixed(2), garage: e.garagePart };
    }),
  }]));

  if (b.id === COURTHOUSE_ID && wallEdges.length === 4) {
    buildCourthouseFacade(W, {
      edges: wallEdges, floor, eave: eY,
      stone: lin(COURTHOUSE_STONE), shadow: lin('#9f9486'), sash: lin('#e6e6e2'), glass: lin('#77838a'),
      dial: lin('#d8cebd'), metal: lin('#3f403d'), mat: MAT, signs,
    });
    return result({ floor, allowance: allowanceOf(S, detail, fit), faces: describeFaces(),
      eave: +(eY - floor).toFixed(2), ridge: +(ridgeY - floor).toFixed(2) });
  }

  // ---------- detailed features ----------
  const rng = seeded((b.id ?? 0) * 31 + 7);
  const shutters = S.shutters ? lin(S.shutters) : null;
  const doorCol = lin(S.door);
  const garageCol = lin(g.colour);
  const postCol = lin(S.porchPosts ?? S.trim);
  const two = form === 'two-storey' || (treat === 'apartments') || (!['residential', 'garage', 'shed', 'medical', 'clubhouse', 'church'].includes(treat) && wallH > 6.2);
  const storeyH = 2.9;
  const levels = treat === 'residential' || treat === 'apartments' ? (two ? 2 : 1) : Math.max(1, Math.floor((wallH - 0.6) / (treat === 'hospital' || treat === 'school' ? 3.8 : 3.6)));
  const inferred = !fit && treat === 'residential' && unsurveyed(b) && (!style || !!yardWorld);
  const lot = lotSeed(b.id);
  const details = new Set(S.details);
  const planting = Array.isArray(fit?.planting) ? fit.planting.filter((f) => f && typeof f === 'object') : [];
  const openingKinds = new Set(['window', 'door', 'garage-door']);
  // Full opening surveys own their face. Partial surveys can retain the surrounding windows.
  const fittedOpenings = new Set(features.filter(f => partialOpenings ? f.kind === 'window' : openingKinds.has(f.kind)).map(fitFace));
  for (const face of Array.isArray(fit?.blankFaces) ? fit.blankFaces : []) {
    if (FACES.includes(face)) fittedOpenings.add(face);
  }
  const fittedPorches = features.filter(f => f.kind === 'porch' && f.roof !== 'main');
  const isEntryGable = f => f.roof === 'gable' && f.roofOnly === true;
  const isElevatedLanding = f => f.roof === 'none' && Number.isFinite(f.elevation) && f.elevation > 0;
  // `roofOnly` on any roof: a hood on the wall, with no deck, steps or landing under it.
  const isHood = f => f.roofOnly === true && f.roof !== 'none' && f.kind !== 'balcony';
  const fittedLandings = fittedPorches.filter(f => !isHood(f));
  const fittedPorchOn = face => fittedLandings.some(f => fitFace(f) === face);
  const porchRange = f => {
    const t0 = clamp(Number.isFinite(f.u0) ? f.u0 : 0.4, 0, 1);
    return [t0, clamp(Number.isFinite(f.u1) ? f.u1 : 0.6, t0, 1)];
  };
  const porchCovers = (face, t) => fittedLandings.some(f => {
    if (fitFace(f) !== face || isElevatedLanding(f)) return false;
    const [a, b] = porchRange(f);
    return a <= t && b >= t;
  });
  const fitDormers = features.some((f) => f.kind === 'dormer');
  const fitChimney = features.some((f) => f.kind === 'chimney');
  let k = 0;

  // Corner posts on siding houses. The two faces of an outside post meet beyond the corner and their
  // inner edges return to the wall, so the courses die into them. An inside corner has a slim channel.
  if (S.wall === 'siding' || S.wall === 'wood') {
    const post = 0.089, proud = 0.022, returned = scale(trim, 0.76);
    for (const e of wallEdges) {
      if (e.L < 0.3) continue;
      const P = (along, out) => [e.A[0] + e.dir[0] * along + e.n[0] * out, e.A[1] + e.dir[1] * along + e.n[1] * out];
      const continuesAt = p => wallEdges.some(other => other !== e && e.n[0] * other.n[0] + e.n[1] * other.n[1] > 0.998 &&
        [other.A, other.B].some(end => Math.hypot(end[0] - p[0], end[1] - p[1]) < 0.12));
      const low = e.localFloor ?? floor - raised;
      const bottomTrim = (w2?.where === 'lower' && !['siding', 'wood'].includes(w2.material)
        ? low + (raised ? raised + 0.15 : form === 'two-storey' ? 2.9 : 0.95) : low) - 0.006;
      const top = e.top - 0.04;
      const wide = Math.min(post, e.L * 0.3);
      for (const [end, start, inward] of [[e.A, 0, 1], [e.B, e.L, -1]]) {
        if (continuesAt(end)) continue;
        const turn = cornerTurn(e, end);
        const near = start - inward * (turn > 0 ? proud : 0);
        const far = start + inward * (turn < 0 ? 0.032 : wide);
        const out = turn < 0 ? 0.012 : proud;
        const [left, right] = inward > 0 ? [near, far] : [far, near];
        W.wall(P(left, out), P(right, out), bottomTrim, top, trim, MAT.PLAIN);
        if (turn < 0) continue;
        W.joinery(() => {
          if (W.lean > (treat === 'residential' || treat === 'garage' || treat === 'shed' || treat === 'church' ? 0 : 1)) return;
          if (inward > 0) W.wall(P(far, out), P(far, 0), bottomTrim, top, returned, MAT.PLAIN);
          else W.wall(P(far, 0), P(far, out), bottomTrim, top, returned, MAT.PLAIN);
        });
      }
    }
  }

  // Which wall holds a point on the front, and where along it.
  const onFront = (u) => {
    let best = null;
    for (const e of wallEdges) {
      if (!(e.n[1] > 0.7)) continue;
      const lo = Math.min(e.A[0], e.B[0]);
      const hi = Math.max(e.A[0], e.B[0]);
      if (u < lo - 1e-6 || u > hi + 1e-6) continue;
      const s = (u - e.A[0]) / e.dir[0];
      const v = e.A[1] + e.dir[1] * s;
      if (!best || v > best.v) best = { e, s, v };
    }
    return best;
  };
  const blockedOn = new Map();
  const block = (e, s0, s1) => { if (!blockedOn.has(e)) blockedOn.set(e, []); blockedOn.get(e).push([s0, s1]); };
  const fittedDoorWidth = f => clamp(num(f.w, f.double ? 1.7 : 0.95), 0.6, 4);
  if (partialOpenings) {
    for (const f of features) {
      if (f.kind !== 'door' && f.kind !== 'garage-door') continue;
      const spot = faceSpot(fitFace(f), clamp(num(f.u, 0.5), 0, 1), f.wallAt);
      if (!spot) continue;
      const width = f.kind === 'door' ? fittedDoorWidth(f) : fittedGarageWidth(f);
      const clear = width / 2 + (f.sidelights ? 0.8 : 0.4);
      block(spot.e, spot.s - clear, spot.s + clear);
    }
  }

  const residential = treat === 'residential';
  // What the wall is made of where an opening sits, for the stains under it and the sill itself.
  const wear = buildingWear(b);
  const plainWall = !w2 || w2.where === 'gables';
  const wallAt = (e, y) => {
    const datum = e.localFloor ?? (form === 'mobile' ? floor : floor - raised);
    return { u: e.perim, datum, col: wallCol, mat: wallMat, eaveY: e.eaveY, brick: S.wall === 'brick' ? wallCol : undefined,
      streaks: plainWall && residential && wear > 0.42 && wallMat !== MAT.METAL ? 0.10 + 0.30 * (wear - 0.42) : 0 };
  };
  const oldHouse = ['bungalow', 'one-and-half', 'two-storey'].includes(form);
  W.sill = S.wall === 'brick' ? (treat !== 'residential' || (oldHouse && b.id % 3 !== 0) ? 'stone' : 'rowlock')
    : ['stone', 'block', 'stucco'].includes(S.wall) ? 'stone'
      : treat === 'residential' && oldHouse && b.id % 3 !== 0 ? 'wood' : 'flat';

  // Garage doors.
  let yardGarage;
  const autoGarageFace = g.faces === 'side' && treat !== 'garage' ? (gSide < 0 ? 'left' : 'right') : 'front';
  if ((hasGarage || treat === 'garage') && !fittedOpenings.has(autoGarageFace)) {
    const nDoors = treat === 'garage' ? clamp(Math.round((umax - umin) / 3.3), 1, 3) : g.doors;
    const wide = treat === 'garage' ? nDoors >= 2 && rng() < 0.5 : g.wide;
    const widths = [];
    if (wide && nDoors > 0) { widths.push(4.9); for (let i = 2; i < nDoors; i++) widths.push(2.5); } else for (let i = 0; i < nDoors; i++) widths.push(2.5);
    if (garageU !== null && nDoors === 1 && Array.isArray(drive.widths)) {
      const apron = drive.widths.at(-1);
      if (Number.isFinite(apron) && apron >= 2.5) widths[0] = Math.min(widths[0], apron);
    }
    let total = widths.reduce((a, c) => a + c, 0) + (widths.length - 1) * 0.5;
    let e = null;
    let s0 = 0;
    const zone = treat === 'garage' ? [umin, umax] : gz;
    if (g.faces === 'side' && treat !== 'garage') {
      const sides = wallEdges.filter(w => w.n[0] * gSide > 0.7);
      let closest = 1.25;
      if (threshold) {
        for (const wall of sides) {
          const du = threshold[0] - wall.A[0];
          const dv = threshold[1] - wall.A[1];
          const along = du * wall.dir[0] + dv * wall.dir[1];
          const distance = Math.abs(du * wall.n[0] + dv * wall.n[1]);
          if (along < 0 || along > wall.L || distance >= closest) continue;
          e = wall;
          s0 = along - total / 2;
          closest = distance;
        }
      }
      if (!e) {
        e = sides.sort((a, c) => (c.A[0] - a.A[0]) * gSide)[0];
        if (e) s0 = e.L * (e.n[0] > 0 ? 0.62 : 0.38) - total / 2;
      }
    } else {
      const hit = (garageU !== null ? onFront(garageU) : null) ?? onFront((zone[0] + zone[1]) / 2);
      if (hit) { e = hit.e; s0 = hit.s - total / 2; }
    }
    if (e) {
      if (wide && nDoors === 1) {
        // A short corner or wing can leave less wall than a standard double door needs.
        const width = clamp(e.L - 0.6, 2.5, total);
        s0 += (total - width) / 2;
        widths[0] = total = width;
      }
      s0 = clamp(s0, 0.3, Math.max(0.3, e.L - total - 0.3));
      const gAt = ground(...((p) => fr.toWorld(p[0], p[1]))([e.A[0] + e.dir[0] * (s0 + total / 2) + e.n[0] * 0.8, e.A[1] + e.dir[1] * (s0 + total / 2) + e.n[1] * 0.8]));
      // Beside a bank a likely garage steps up with the ground, as far as its wall is tall enough for the door.
      const fy = clamp(gAt + 0.04, gmin - 0.2, Math.max(floor - (treat === 'garage' ? 0.05 : 0.12), b.likely && treat === 'residential' ? e.top - 2.35 : -Infinity));
      // Keep the head trim below the wall top on low garage fronts.
      const gh = Math.min(2.15, e.top - fy - 0.15);
      let at = s0;
      const P = (along, y, out) => [e.A[0] + e.dir[0] * along + e.n[0] * out, y, e.A[1] + e.dir[1] * along + e.n[1] * out];
      if (yardWorld && e.isFront && e.L >= total + .35) {
        const s = s0 + total/2;
        yardGarage = { P, s, u: P(s,0,0)[0], width: total+.24 };
      } else if (yardWorld && b.likely && g.faces === 'side' && treat !== 'garage') {
        yardGarage = { P, s: s0 + total/2, u: e.A[0], width: total+.24, side: true };
      }
      const gwMat = details.has('garage-windows') ? MAT.GARAGEWIN : MAT.GARAGE;
      for (const w of widths) {
        if (at + w > e.L - 0.1) break;
        openingCasing(W, P, at, at + w, fy, fy + gh, 0.12, GARAGE_CASING, GARAGE_LEAF, trim);
        W.face([P(at, fy, GARAGE_LEAF), P(at + w, fy, GARAGE_LEAF), P(at + w, fy + gh, GARAGE_LEAF), P(at, fy + gh, GARAGE_LEAF)], garageCol, gwMat, [[0, 0], [w, 0], [w, gh], [0, gh]]);
        block(e, at - 0.4, at + w + 0.4);
        at += w + 0.5;
      }
    }
  }

  // Entry doors.
  const doorW = details.has('double-door') ? 1.7 : treat === 'residential' || treat === 'garage' || treat === 'shed' ? 0.95 : 1.8;
  const doorSpots = [];
  let shopDoor = null;
  if ((storefront || b.venue) && Array.isArray(b.door)) {
    const [u, v] = fr.toLocal(b.door[0], b.door[1]);
    const edgeInset = doorW / 2 + 0.14;
    let nearest = 2;
    for (const e of wallEdges) {
      if (e.L < 2 * edgeInset) continue;
      const s = clamp((u - e.A[0]) * e.dir[0] + (v - e.A[1]) * e.dir[1], edgeInset, e.L - edgeInset);
      const d = Math.hypot(u - e.A[0] - e.dir[0] * s, v - e.A[1] - e.dir[1] * s);
      if (d >= nearest) continue;
      nearest = d;
      shopDoor = { e, s };
    }
  }
  if (!b.workshop && !surveyedDoor && treat !== 'garage' && !fittedOpenings.has('front')) {
    for (const du of doors) {
      const hit = shopDoor ?? onFront(du);
      if (!hit) continue;
      const { e, s } = hit;
      const baseY = raised ? floor - 0.6 : floor;
      const P = (along, y, out) => [e.A[0] + e.dir[0] * along + e.n[0] * out, y, e.A[1] + e.dir[1] * along + e.n[1] * out];
      const dy = inferred ? landingHeight(P, s, e, baseY, S.porch, ground, fr) : baseY;
      const l = s - doorW / 2;
      const r = s + doorW / 2;
      const dh = Math.min(residential ? 2.05 : 2.3, e.top - dy - 0.14);
      if (dh < 0.8) continue;
      if (S.porch === 'recessed') {
        const head = Math.min(dy + dh + 0.24, e.top - 0.035);
        W.face([P(l - 0.32, dy, 0.015), P(r + 0.32, dy, 0.015), P(r + 0.32, head, 0.015), P(l - 0.32, head, 0.015)], scale(wallCol, 0.60), MAT.PLAIN);
      }
      openingCasing(W, P, l, r, dy, dy + dh, 0.1, DOOR_CASING, DOOR_LEAF, trim);
      const D = setBack(P, 0.04 - DOOR_LEAF);
      if (residential || treat === 'shed') {
        const leaves = details.has('double-door') ? 2 : 1;
        W.face([D(l, dy, 0.04), D(r, dy, 0.04), D(r, dy + dh, 0.04), D(l, dy + dh, 0.04)], doorCol, MAT.DOOR, [[0, 0], [leaves, 0], [leaves, 1], [0, 1]]);
        if (residential && !fit && (S.source === 'rule' || (b.src && !b.style?.source && !b.door)) && dh > 1.85 && !details.has('sidelights')) {
          if (inferred && leaves === 1) stormDoor(W, D, s, dy, dh, lot, trim, MAT);
          const mount = s > e.L / 2 ? l - .32 : r + .32;
          const clear = !(blockedOn.get(e) ?? []).some(([a, b]) => mount > a - .14 && mount < b + .14);
          if (clear && mount > .20 && mount < e.L - .20) lantern(W, P, mount, dy + 1.65);
        }
        if (details.has('sidelights')) {
          sidelight(W, P, l - 0.5, l - 0.15, dy, dy + dh, trim, glassTint(k++));
          sidelight(W, P, r + 0.15, r + 0.5, dy, dy + dh, trim, glassTint(k++));
        }
      } else {
        // Glass double doors.
        W.face([D(l, dy, 0.04), D(r, dy, 0.04), D(r, dy + dh, 0.04), D(l, dy + dh, 0.04)], [0.2, 0.1, 0.5], MAT.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
      block(e, l - (details.has('sidelights') ? 0.9 : 0.6), r + (details.has('sidelights') ? 0.9 : 0.6));
      doorSpots.push({ e, s, dy, dh, P, u: du });
    }
  }

  // Bay window: a projecting box of glass with its own small roof.
  const bayWindow = (e, s, bw, y0 = floor + 0.45, y1 = floor + 2.25) => {
    const P = (along, y, out) => [e.A[0] + e.dir[0] * along + e.n[0] * out, y, e.A[1] + e.dir[1] * along + e.n[1] * out];
    const d = 0.6;
    const pts = [[s - bw / 2, 0], [s - bw / 2 + 0.4, d], [s + bw / 2 - 0.4, d], [s + bw / 2, 0]];
    for (let i = 0; i < 3; i++) {
      const [a0, o0] = pts[i];
      const [a1, o1] = pts[i + 1];
      W.face([P(a0, floor - 0.1, o0), P(a1, floor - 0.1, o1), P(a1, y0, o1), P(a0, y0, o0)], wallCol, wallMat, [[0, 0], [1, 0], [1, y0 - floor], [0, y0 - floor]]);
      W.face([P(a0, y0, o0), P(a1, y0, o1), P(a1, y1, o1), P(a0, y1, o0)], trim, MAT.PLAIN);
      const t0 = [a0 + (a1 - a0) * 0.06, o0 + (o1 - o0) * 0.06];
      const t1 = [a1 - (a1 - a0) * 0.06, o1 - (o1 - o0) * 0.06];
      W.face([P(t0[0], y0 + 0.1, t0[1] + 0.015), P(t1[0], y0 + 0.1, t1[1] + 0.015), P(t1[0], y1 - 0.1, t1[1] + 0.015), P(t0[0], y1 - 0.1, t0[1] + 0.015)], glassTint(k++), MAT.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    const bayRoof = details.has('copper-bay-roof') ? lin('#9c6a48') : roofCol;
    const bayMat = details.has('copper-bay-roof') ? MAT.METALROOF : roofMat;
    const ry = y1 + 0.45;
    W.face([P(pts[0][0] - 0.1, y1, 0.05), P(pts[1][0], y1, d + 0.12), P(pts[2][0], y1, d + 0.12), P(pts[3][0] + 0.1, y1, 0.05)], scale(trim, 0.85), MAT.PLAIN);
    W.face([P(pts[1][0], y1, d + 0.12), P(pts[2][0], y1, d + 0.12), P(pts[2][0], ry, 0), P(pts[1][0], ry, 0)], bayRoof, bayMat, [[0, 0], [1.6, 0], [1.6, 0.8], [0, 0.8]]);
    W.face([P(pts[0][0] - 0.1, y1, 0.05), P(pts[1][0], y1, d + 0.12), P(pts[1][0], ry, 0)], bayRoof, bayMat, [[0, 0], [0.6, 0], [0.6, 0.8]]);
    W.face([P(pts[2][0], y1, d + 0.12), P(pts[3][0] + 0.1, y1, 0.05), P(pts[2][0], ry, 0)], bayRoof, bayMat, [[0, 0], [0.6, 0], [0, 0.8]]);
  };
  let bayAt = null;
  if (residential && S.bay !== 'none' && !fittedOpenings.has('front')) {
    const u = S.bay === 'left' ? freeU0 + (freeU1 - freeU0) * 0.2 : S.bay === 'right' ? freeU1 - (freeU1 - freeU0) * 0.2 : (freeU0 + freeU1) / 2;
    const hit = onFront(u);
    if (hit && !(blockedOn.get(hit.e) ?? []).some(([a, c]) => hit.s > a - 1.4 && hit.s < c + 1.4)) {
      bayWindow(hit.e, hit.s, 2.4);
      block(hit.e, hit.s - 1.6, hit.s + 1.6);
      bayAt = hit;
    }
  }

  // Windows.
  const winSize = (front, kind = S.windows) => {
    if (kind === 'small') return [0.9, 1.1, 1.0];
    if (kind === 'tall') return [0.95, 1.75, 0.55];
    if (kind === 'picture' && front) return [1.6, 1.4, 0.75];
    return front ? [1.1, 1.35, 0.85] : [0.9, 1.15, 0.95];
  };
  const arched = details.has('arched-windows');
  if (treat === 'commercial' || treat === 'civic' || treat === 'school' || treat === 'hospital' || treat === 'industrial') {
    const ribbons = treat === 'school' || treat === 'hospital';
    for (const e of wallEdges) {
      if (e.L < 2.5 || fittedOpenings.has(faceOf(e))) continue;
      const P = (along, y, out) => [e.A[0] + e.dir[0] * along + e.n[0] * out, y, e.A[1] + e.dir[1] * along + e.n[1] * out];
      if (e.isFront && treat === 'commercial' && e.L > 4 && b.frontage !== 'historic bakery') {
        // Storefront glazing band, broken where the doors are.
        const s0 = e.L * 0.12;
        const s1 = e.L * 0.88;
        const pieces = [];
        let at = s0;
        for (const [b0, b1] of (blockedOn.get(e) ?? []).sort((a, c) => a[0] - c[0])) { if (b0 > at + 0.6) pieces.push([at, Math.min(b0, s1)]); at = Math.max(at, b1); }
        if (s1 > at + 0.6) pieces.push([at, s1]);
        for (const [a, c] of pieces) {
          W.face([P(a - 0.1, floor + 0.3, 0.025), P(c + 0.1, floor + 0.3, 0.025), P(c + 0.1, floor + 2.9, 0.025), P(a - 0.1, floor + 2.9, 0.025)], lin('#3a3a3c'), MAT.PLAIN);
          W.face([P(a, floor + 0.4, 0.04), P(c, floor + 0.4, 0.04), P(c, floor + 2.8, 0.04), P(a, floor + 2.8, 0.04)], [Math.min(0.9, Math.round((c - a) / 1.5) / 10), 0.1, 0.4], MAT.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
        }
        continue;
      }
      if (treat === 'industrial') {
        if (b.workshop) { workshopWall(W, P, b, e, floor, fr, trim, MAT, ground); continue; }
        if (e.isFront && e.L > 8) {
          const s = e.L * 0.3;
          W.face([P(s - 2, floor, 0.04), P(s + 2, floor, 0.04), P(s + 2, floor + Math.min(4.2, wallH - 0.6), 0.04), P(s - 2, floor + Math.min(4.2, wallH - 0.6), 0.04)], lin('#c8ccce'), MAT.GARAGE, [[0, 0], [4, 0], [4, 4], [0, 4]]);
        }
        continue;
      }
      for (let lv = 0; lv < levels; lv++) {
        const y0 = floor + lv * (treat === 'school' || treat === 'hospital' ? 3.8 : 3.6) + 0.9;
        if (y0 + 1.5 > (flat ? eY : e.top) - 0.3) break;
        if (ribbons) {
          const a = 1;
          const c = e.L - 1;
          const bl = lv === 0 ? (blockedOn.get(e) ?? []) : [];
          const pieces = [];
          let at = a;
          for (const [b0, b1] of bl.sort((x, y) => x[0] - y[0])) { if (b0 > at + 1) pieces.push([at, b0]); at = Math.max(at, b1); }
          if (c > at + 1) pieces.push([at, c]);
          for (const [p0, p1] of pieces) {
            W.face([P(p0, y0, 0.04), P(p1, y0, 0.04), P(p1, y0 + 1.6, 0.04), P(p0, y0 + 1.6, 0.04)], [Math.min(0.9, Math.round((p1 - p0) / 1.4) / 10), 0.1, 0.35], MAT.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
            W.face([P(p0 - 0.08, y0 - 0.12, 0.08), P(p1 + 0.08, y0 - 0.12, 0.08), P(p1 + 0.08, y0 - 0.02, 0.08), P(p0 - 0.08, y0 - 0.02, 0.08)], lin('#c8c4ba'), MAT.CONCRETE);
          }
        } else {
          const n = Math.max(0, Math.floor(e.L / 3.4));
          for (const s of spread(e.L, n, lv === 0 ? blockedOn.get(e) ?? [] : [], 0.8, 1.2)) {
            windowAt(W, e.A, e.n, s, y0, 1.2, 1.5, { dir: e.dir, frame: lin('#4a4a4a'), glassTint: glassTint(k++), front: e.isFront });
          }
        }
      }
    }
  } else if (treat !== 'garage') {
    const tall = treat === 'church';
    let serviceSide = inferred && !raised && !service && lot % 5 ? (lot & 32768 ? 'left' : 'right') : null;
    // Coordinate all windows on a house. Use ID rather than consuming
    // another random value and changing downstream building or garden fits.
    const masonry = S.wall === 'stone' || S.wall === 'brick';
    const historic = form === 'bungalow' || form === 'one-and-half' || two;
    const head = !residential || fit?.streetReference ? null : masonry ? 'lintel'
      : historic && b.id % 3 !== 0 ? 'cornice' : 'cap';
    for (const e of wallEdges) {
      if (e.L < 1.6 || e.garagePart || fittedOpenings.has(faceOf(e))) continue;
      const front = e.isFront;
      const back = e.n[1] < -0.7;
      const isMainFront = front && Math.abs(e.A[1] - main.v1) < 1.2;
      const [w, h, sill] = tall ? [1.0, Math.min(3.2, wallH - 1.6), 1.1] : winSize(front);
      // Ground floor.
      let n;
      if (front && S.frontWindows != null && isMainFront) {
        const frontLen = wallEdges.filter((x) => x.isFront && Math.abs(x.A[1] - main.v1) < 1.2 && !x.garagePart).reduce((a, x) => a + x.L, 0);
        n = Math.round((S.frontWindows - (bayAt ? 1 : 0)) * (e.L / Math.max(1, frontLen)));
      } else n = front ? Math.min(7, Math.floor(e.L / 3.0)) : back ? Math.min(5, Math.floor(e.L / 3.8)) : Math.min(2, Math.floor(e.L / 4.5));
      if (treat === 'shed') n = Math.min(n, 1);
      const bl = [...(blockedOn.get(e) ?? [])];
      // The chimney projects from the side wall through both storeys.
      // Reserve its physical span, including its trim, before laying out glass.
      const flue = inferred && S.chimney !== 'none' && S.chimneySide === faceOf(e) &&
        !flat && Math.abs(e.n[0]) > .91;
      if (flue) {
        const v = main.v0 + .65 * (main.v1-main.v0);
        const s = (v-e.A[1])/e.dir[1];
        if (s > -.6 && s < e.L+.6) bl.push([s-.74,s+.74]);
      }
      const shut = front && shutters;
      const mixedLead = residential && isMainFront && !two && !raised && !bayAt && S.windows === 'mixed';
      const trimRoom = shut ? 0.53 : 0.10;
      const posGround = spread(e.L, n, bl, 0.7, w + (shut ? 0.90 : 0));
      if (serviceSide && faceOf(e) === serviceSide && e.L > 3.75) {
        const P = (s,y,d) => [e.A[0]+e.dir[0]*s+e.n[0]*d,y,e.A[1]+e.dir[1]*s+e.n[1]*d];
        for (const s of [.68,e.L-.68,e.L*.39,e.L*.72]) {
          if (posGround.some(t=>Math.abs(t-s)<w*.5+.37) || bl.some(([a,b])=>s>a-.22 && s<b+.22)) continue;
          const [x,,z] = P(s,0,.12);
          const base = ground(...fr.toWorld(x,z));
          if (base+1.87>e.top) continue;
          meter(W,P,s,base,MAT);
          serviceSide=null;
          break;
        }
      }
      posGround.forEach((s, i) => {
        let pictureWidth = 0;
        if (mixedLead && i === Math.floor(posGround.length / 2)) {
          // Widen only the lead unit that fits. Retain the layout of its adjacent windows.
          let room = Math.min(s, e.L - s) - trimRoom - 0.16;
          for (const [a, c] of bl) room = Math.min(room, s > c ? s - c - trimRoom : a - s - trimRoom);
          const adjacentInset = w / 2 + 2 * trimRoom + 0.14;
          if (i > 0) room = Math.min(room, s - posGround[i - 1] - adjacentInset);
          if (i + 1 < posGround.length) room = Math.min(room, posGround[i + 1] - s - adjacentInset);
          pictureWidth = Math.min(1.8, room * 2);
        }
        const pic = pictureWidth >= 1.45;
        const [ww, hh, ss] = pic ? [pictureWidth, 1.4, 0.75] : [w, h, sill];
        const y0 = floor + ss;
        const useArch = arched && front && !pic && tall;
        const archRise = useArch ? ww / 2 + 0.09 : 0;
        // Keep the window and its trim below the eave of this particular wall segment.
        const height = Math.min(hh, e.top - y0 - archRise - 0.18);
        const glaze = rng();
        const picture = residential && front && !two && !raised && (pic || S.windows === 'picture');
        // Red = 1 selects the picture group: a large fixed center lite and narrower side sashes.
        const tint = picture ? [1, 0, glaze] : residential ? [0.1, 0.2, glaze] : [0.2, useArch ? 0.2 : 0.1, glaze];
        if (height >= 0.35) {
          windowAt(W, e.A, e.n, s, y0, ww, height, { dir: e.dir, frame: trim, glassTint: tint, shutters: shut ? shutters : null, arched: useArch,
            front, wall: wallAt(e, y0),
            casingWidth: front && head ? (head === 'cornice' ? .091 : head === 'cap' ? .056 : .062) : undefined,
            head: front && height + y0 < e.top - .213 && Math.min(s, e.L - s) > ww * .5 + .22 ? head : null });
        }
      });
      if (raised) {
        // Small windows in the lower level.
        for (const s of spread(e.L, front ? Math.max(1, n - 1) : Math.min(1, n), bl, 0.9, 1.1)) {
          windowAt(W, e.A, e.n, s, floor - raised + 0.35, 1.0, 0.6, { dir: e.dir, frame: trim, glassTint: [0.2, 0, rng()], front });
        }
      }
      if (two) {
        const nUp = front && S.upperWindows != null && isMainFront ? Math.round(S.upperWindows * (e.L / Math.max(1, wallEdges.filter((x) => x.isFront && Math.abs(x.A[1] - main.v1) < 1.2 && !x.garagePart).reduce((a, x) => a + x.L, 0)))) :
          front ? Math.min(8, Math.max(posGround.length, Math.floor(e.L / 3.2))) : back ? Math.min(5, Math.floor(e.L / 3.8)) : Math.min(2, Math.floor(e.L / 4.5));
        const upY = floor + storeyH + 0.8;
        if (upY + h < e.top - 0.15) {
          for (const s of spread(e.L, nUp, flue ? bl : [], 0.8, w + (shut ? 0.9 : 0))) {
            windowAt(W, e.A, e.n, s, upY, w, Math.min(h, e.top - upY - 0.25), { dir: e.dir, frame: trim, glassTint: [0.1, 0.2, rng()], shutters: shut ? shutters : null,
              front, wall: wallAt(e, upY) });
          }
        }
      }
    }
  }

  // Porches.
  const groundUnder = (P, s, depth) => {
    const [u, , v] = P(s, 0, depth);
    return ground(...fr.toWorld(u, v));
  };
  const slabLight = lin('#c4c0b6');
  const slabSide = lin('#a9a49a');
  const slab = (P, left, right, back, front, top, wood = null, paint = null, finish = MAT.CONCRETE) => {
    if (right - left < 0.1 || front - back < 0.05) return;
    const lower = (s, depth) => P(s, wood ? top - 0.19 : Math.min(top - 0.09, groundUnder(P, s, depth) - 0.12), depth);
    const a = P(left, top, back), b = P(left, top, front), c = P(right, top, front), d = P(right, top, back);
    const mat = wood ? MAT.WOOD : finish;
    const edge = wood ? scale(wood, 0.85) : paint ? scale(paint, 0.85) : slabSide;
    W.face([a, b, c, d], wood ?? paint ?? slabLight, mat, wood ? [[left, back], [left, front], [right, front], [right, back]] : undefined);
    W.face([lower(left, front), lower(right, front), c, b], edge, mat);
    W.face([lower(left, back), lower(left, front), b, a], edge, mat);
    W.face([lower(right, front), lower(right, back), d, c], edge, mat);
  };
  const steps = (P, s, w, landing, start, wood, stepRail = null, paint = null) => {
    let rises = 1;
    let toe = groundUnder(P, s, start);
    while (rises < MAX_PORCH_STEPS && landing - toe > rises * 0.215) {
      toe = groundUnder(P, s, start + rises * PORCH_STEP_DEPTH);
      rises++;
    }
    if (landing - toe < 0.08) return;
    // The porch gives the top landing. Each additional tread drops a riser toward the actual toe.
    const riser = (landing - toe) / rises;
    for (let i = 1; i < rises; i++) {
      const out = start + (i - 1) * PORCH_STEP_DEPTH;
      slab(P, s - w / 2, s + w / 2, out, out + PORCH_STEP_DEPTH, landing - i * riser, wood, paint);
    }
    if (stepRail && rises > 1) {
      const foot = start + (rises - 1) * PORCH_STEP_DEPTH;
      for (const side of [-1, 1]) {
        const x = s + side * (w / 2 - 0.035);
        const topY = landing + 0.79;
        const footY = toe + riser + 0.79;
        const board = offset => [P(x + offset, topY, start), P(x + offset, footY, foot),
          P(x + offset, footY - 0.10, foot), P(x + offset, topY - 0.10, start)];
        W.face(board(0.035), stepRail, MAT.PLAIN);
        W.face(board(-0.035).reverse(), stepRail, MAT.PLAIN);
        W.face([P(x - 0.035, topY, start), P(x + 0.035, topY, start),
          P(x + 0.035, footY, foot), P(x - 0.035, footY, foot)], stepRail, MAT.PLAIN);
        column(P(x, 0, start), landing, topY, 0.045, stepRail);
        column(P(x, 0, foot), toe, footY, 0.045, stepRail);
      }
    }
  };
  const column = (p, y0, y1, r, col, rounded = false) => {
    if (y1 - y0 < 0.25) return;
    const [cu, , cv] = p;
    if (rounded === 'tapered') {
      // A square Craftsman column, full width at the base and narrowing towards the beam.
      taperedPost(cu, cv, y0, y1, r, col);
    } else if (rounded) {
      const sides = 12;
      const point = (i, y, radius) => {
        const angle = i * Math.PI * 2 / sides;
        return [cu + radius * Math.cos(angle), y, cv + radius * Math.sin(angle)];
      };
      for (let i = 0; i < sides; i++) {
        W.face([point(i + 1, y0, r), point(i, y0, r), point(i, y1, r * 0.88), point(i + 1, y1, r * 0.88)], col, MAT.PLAIN);
      }
    } else {
      W.box3(cu - r, cu + r, y0, y1, cv - r, cv + r, col, MAT.PLAIN, { top: false });
    }
    // Slender railing posts terminate inside the rails and have no column base or capital.
    if (r <= 0.045) return;
    W.box3(cu - r * 1.28, cu + r * 1.28, y0, y0 + 0.14, cv - r * 1.28, cv + r * 1.28, scale(col, 0.93), MAT.PLAIN);
    W.box3(cu - r * 1.5, cu + r * 1.5, y1 - 0.12, y1, cv - r * 1.5, cv + r * 1.5, col, MAT.PLAIN, { top: false });
  };
  // `postShape: 'tapered'`: four sides from the full post width at y0 to 0.62 of it at y1.
  const taperedPost = (cu, cv, y0, y1, r, col) => {
    const k = r * Math.SQRT2;
    const point = (i, y, radius) => {
      const angle = Math.PI / 4 + i * Math.PI / 2;
      return [cu + radius * Math.cos(angle), y, cv + radius * Math.sin(angle)];
    };
    for (let i = 0; i < 4; i++) {
      W.face([point(i + 1, y0, k), point(i, y0, k), point(i, y1, k * 0.62), point(i + 1, y1, k * 0.62)], col, MAT.PLAIN);
    }
  };
  const kneeBraces = (P, s, out, top, col) => {
    for (const side of [-1, 1]) {
      const A = [s - side * 0.035, top - 0.52];
      const B = [s + side * 0.36, top - 0.05];
      const C = [s + side * 0.26, top - 0.05];
      const D = [s - side * 0.085, top - 0.45];
      const profile = [A, B, C, D];
      const a = profile.map(([x, y]) => P(x, y, out + 0.045));
      const b = profile.map(([x, y]) => P(x, y, out - 0.045));
      W.face(a, col, MAT.WOOD);
      W.face([...b].reverse(), col, MAT.WOOD);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        W.face([a[i], b[i], b[j], a[j]], scale(col, 0.91), MAT.WOOD);
      }
    }
  };
  const landings = new Map();
  const markLanding = (e, left, right) => {
    if (!landings.has(e)) landings.set(e, []);
    landings.get(e).push([left - 0.25, right + 0.25]);
  };
  let fullPorchBuilt = false;
  for (const d of doorSpots) {
    if (b.frontage === 'historic bakery') {
      const { P, s, dy, dh } = d;
      const width = 2.65, landing = .54;
      slab(P, s - width / 2, s + width / 2, .01, landing, dy);
      steps(P, s, width, dy, landing, null, lin('#3d3b34'));
      const corner = s + (d.s < d.e.L / 2 ? -1 : 1) * 1.22;
      const foot = groundUnder(P, corner, .66);
      const brick = lin('#91614f');
      const top = dy + dh + .32;
      const brickFace = [P(corner - .17, foot, .67), P(corner + .17, foot, .67),
        P(corner + .17, top, .67), P(corner - .17, top, .67)];
      W.face(brickFace, brick, MAT.BRICK, [[0, 0], [.34, 0], [.34, top - foot], [0, top - foot]]);
      for (const u of [corner - .17, corner + .17]) {
        const side = [P(u, foot, 0), P(u, foot, .67), P(u, top, .67), P(u, top, 0)];
        W.face(u < corner ? side.reverse() : side, brick, MAT.BRICK, [[0, 0], [.67, 0], [.67, top - foot], [0, top - foot]]);
      }
      W.face([P(s - width / 2, top, 0), P(s - width / 2, top, .68), P(s + width / 2, top, .68),
        P(s + width / 2, top, 0)], brick, MAT.BRICK);
      continue;
    }
    if (!residential && treat !== 'medical' && treat !== 'clubhouse' && treat !== 'church') {
      if (['commercial', 'civic', 'school', 'hospital'].includes(treat)) {
        // Entrance canopy.
        const { P, s, dy } = d;
        const cw = Math.min(6, d.e.L * 0.6);
        const cy = dy + 3.0;
        if (!b.serviceVenue && S.canopy !== false && cy < eY + 0.3) {
          W.face([P(s - cw / 2, cy, 0), P(s - cw / 2, cy, 2.2), P(s + cw / 2, cy, 2.2), P(s + cw / 2, cy, 0)], lin('#d8d6d0'), MAT.PLAIN);
          W.face([P(s - cw / 2, cy - 0.35, 2.2), P(s + cw / 2, cy - 0.35, 2.2), P(s + cw / 2, cy, 2.2), P(s - cw / 2, cy, 2.2)], treat === 'school' || treat === 'hospital' ? lin('#2f4f7a') : lin('#8a2a24'), MAT.PLAIN);
          W.face([P(s + cw / 2, cy - 0.35, 0), P(s - cw / 2, cy - 0.35, 0), P(s - cw / 2, cy - 0.35, 2.2), P(s + cw / 2, cy - 0.35, 2.2)], lin('#bdbab2'), MAT.PLAIN);
        }
        // Slab at the door.
        const g0 = ground(...fr.toWorld(...[P(s, 0, 1.2)].map((p) => [p[0], p[2]])[0]));
        W.face([P(s - cw / 2, dy, 0.02), P(s - cw / 2, dy, 2.2), P(s + cw / 2, dy, 2.2), P(s + cw / 2, dy, 0.02)], lin('#c4c0b6'), MAT.CONCRETE);
        if (dy - g0 > 0.1) W.face([P(s - cw / 2, g0 - 0.2, 2.2), P(s + cw / 2, g0 - 0.2, 2.2), P(s + cw / 2, dy, 2.2), P(s - cw / 2, dy, 2.2)], lin('#a9a49a'), MAT.CONCRETE);
      }
      continue;
    }
    const { P, s, dy } = d;
    const face = faceOf(d.e);
    const entry = P(s, 0, 0);
    if (porchCovers(face, faceT(face, entry[0], entry[2]))) continue;
    const porch = treat === 'church' || fittedPorchOn(face) ? 'stoop' : S.porch;
    if (porch === 'full' && porchLine) {
      // Floor, posts and a beam along the front line under the main roof.
      const depth = porchLine.depth;
      const PP = (u, y, v) => [u, y, v];
      const v1 = porchLine.v;
      const v0 = v1 - depth;
      const stepWidth = Number.isFinite(coveredPorch?.stepWidth)
        ? clamp(coveredPorch.stepWidth, 0.8, porchLine.u1 - porchLine.u0) : 1.6;
      steps(P, s, stepWidth, dy, depth);
      markLanding(d.e, 0, d.e.L);
      if (fullPorchBuilt) continue;
      fullPorchBuilt = true;
      slab(PP, porchLine.u0, porchLine.u1, v0, v1, dy);
      const n = S.columns ?? Math.max(2, Math.round((porchLine.u1 - porchLine.u0) / 2.6) + 1);
      const beamY = (roofHeight((porchLine.u0 + porchLine.u1) / 2, v1 - 0.05) ?? eY) - 0.05;
      const v = v1 - 0.2;
      const postBase = coveredPorch?.postBase;
      const pedestal = Array.isArray(postBase) && postBase.length === 2 && postBase.every(Number.isFinite);
      const stone = pedestal ? lin('#b6a78f') : null;
      const radius = details.has('wrought-iron') ? 0.04 : 0.1;
      for (let i = 0; i < n; i++) {
        const u = porchLine.u0 + 0.2 + ((porchLine.u1 - porchLine.u0 - 0.4) * i) / Math.max(1, n - 1);
        if (!fit && !b.door && doors.some(du => Math.abs(u-du) < .72)) continue;
        const baseY = pedestal ? dy + clamp(postBase[1], 0.2, 1.2) : dy;
        if (pedestal) {
          const half = clamp(postBase[0], 0.25, 0.75) / 2;
          W.box3(u - half, u + half, dy, baseY, v - half, v + half, stone, MAT.STONE);
          W.box3(u - half - 0.035, u + half + 0.035, baseY - 0.08, baseY, v - half - 0.035, v + half + 0.035, postCol, MAT.PLAIN);
        }
        column([u, 0, v], baseY, Math.min(beamY, eY), radius, details.has('wrought-iron') ? lin('#1c1c1c') : postCol);
      }
      W.box3(porchLine.u0, porchLine.u1, eY - 0.3, eY, v1 - 0.32, v1 - 0.08, trim, MAT.PLAIN, { top: false, bottom: true });
      if (details.has('picket-rail')) {
        const railY = dy + 0.85;
        const du = doors[0];
        for (const [a, c] of [[porchLine.u0 + 0.2, du - stepWidth / 2], [du + stepWidth / 2, porchLine.u1 - 0.2]]) {
          if (c - a < 0.5) continue;
          if (pedestal) {
            const railBottom = dy + 0.15;
            W.box3(a, c, railY - 0.065, railY, v - 0.046, v + 0.046, postCol, MAT.PLAIN);
            W.box3(a, c, railBottom, railBottom + 0.055, v - 0.035, v + 0.035, postCol, MAT.PLAIN);
            const gaps = Math.ceil((c - a) / 0.17);
            for (let i = 0; i <= gaps; i++) {
              const u = a + (c - a) * i / gaps;
              const radius = i === gaps || i === 0 ? 0.034 : 0.023;
              W.box3(u - radius, u + radius, railBottom + 0.055, railY - 0.065,
                v - radius, v + radius, postCol, MAT.PLAIN, { top: false });
            }
          } else {
            W.face([PP(c, dy, v), PP(a, dy, v), PP(a, railY, v), PP(c, railY, v)].reverse(), postCol, MAT.WOOD, [[0, 0], [c - a, 0], [c - a, 0.85], [0, 0.85]]);
          }
        }
      }
      continue;
    }
    if (porch === 'portico' || porch === 'stoop' || porch === 'full' || porch === 'recessed') {
      const broad = inferred && porch === 'full';
      const nominal = porch === 'portico' ? (treat === 'medical' || treat === 'clubhouse' ? 4.4 : 2.8) : broad ? 4.21 + ((lot >>> 13) % 9) * .345 : porch === 'full' ? 7 : 1.9;
      const pw = Math.min(nominal, d.e.L - 0.18);
      if (pw < 0.8) continue;
      const left = clamp(s - pw / 2, 0.09, d.e.L - pw - 0.09);
      const right = left + pw;
      const middle = (left + right) / 2;
      const pd = porch === 'portico' ? 2.0 : porch === 'full' ? 2.2 : 1.3;
      const riseAtEntry = dy - groundUnder(P, s, pd);
      const boarding = broad && (riseAtEntry > .38 || (lot & 64));
      const deck = boarding ? lin(lot & 128 ? '#836851' : '#786e66') : null;
      slab(P, left, right, -footingInset, pd, dy, deck);
      if (boarding) {
        // Close the open crawl space on every exposed side. The lower
        // edge follows terrain, even if the two ends differ considerably.
        for (const [[a,b],[c,d]] of [[[left,0],[left,pd]],[[left,pd],[right,pd]],[[right,pd],[right,0]]]) {
          const top=dy-.18, length=Math.hypot(c-a,d-b);
          const y0=Math.min(top-.015,groundUnder(P,a,b)-.08);
          const y1=Math.min(top-.015,groundUnder(P,c,d)-.08);
          W.face([P(a,y0,b),P(c,y1,d),P(c,top,d),P(a,top,b)],trim,MAT.LATTICE,
            [[0,top-y0],[length*2,top-y1],[length*2,0],[0,0]]);
        }
      }
      const treadW = Math.min(1.6, pw);
      const stepAt = clamp(s, left + treadW / 2, right - treadW / 2);
      steps(P, stepAt, treadW, dy, pd, deck, inferred && riseAtEntry > .52 ? postCol : null);
      markLanding(d.e, left, right);
      if (porch === 'portico' || porch === 'full') {
        const top = Math.min(dy + (two ? 3.0 : 2.7), d.e.top - 0.08);
        if (top - dy < 1.5) continue;
        const nCol = S.columns ?? (porch === 'full' ? Math.max(2, Math.round(pw / 2.4) + 1) : treat === 'medical' || treat === 'clubhouse' ? 4 : 2);
        const piers = inferred && !!(lot & 65536) && pw >= 2.7 && top-dy > 2.15;
        const masonry = piers ? lin(BRICKS[(lot >>> 11) % BRICKS.length]) : null;
        if (broad && pw >= 3.3 && (riseAtEntry > .43 || (lot & 2)))
          porchGuard(W,P,left,right,stepAt,treadW,pd,dy,lot,postCol,MAT);
        for (let i = 0; i < nCol; i++) {
          const along = nCol === 1 ? middle : left + 0.25 + ((pw - 0.5) * i) / (nCol - 1);
          if (!fit && !b.door && Math.abs(along-s)<.71) continue;
          const base = piers ? porchPier(W,P,along,pd-.25,dy,lot,masonry,MAT) : dy;
          column(P(along, 0, pd - 0.25), base, top, inferred ? (piers ? .089 : .073) : .11, postCol);
          if (inferred && !piers && (lot & 131072) && top - base > 2.23)
            kneeBraces(P,along,pd-.25,top-.07,postCol);
        }
        // Small roof: a gable facing the street for porticos, a shed roof for open porches.
        const rise = porch === 'portico' ? clamp(pw * 0.24, 0.50, 1.05) : 0.55;
        const L0 = left - 0.16;
        const L1 = right + 0.16;
        if (porch === 'portico') {
          const back = 0;
          const fwd = pd + 0.2;
          // Pediment and two slopes.
          W.face([P(L0, top, fwd), P(L1, top, fwd), P(middle, top + rise + 0.06, fwd)], postCol, MAT.PLAIN);
          W.face([P(L0, top - 0.13, fwd), P(L1, top - 0.13, fwd), P(L1, top, fwd), P(L0, top, fwd)], trim, MAT.PLAIN);
          const depth = fwd + 0.08 - back, slope = Math.hypot(middle - L0, rise + 0.08);
          W.face([P(L0, top, back), P(middle, top + rise + 0.08, back), P(middle, top + rise + 0.08, fwd + 0.08), P(L0, top, fwd + 0.08)],
            roofCol, roofMat, [[0, 0], [0, slope], [depth, slope], [depth, 0]]);
          W.face([P(middle, top + rise + 0.08, back), P(L1, top, back), P(L1, top, fwd + 0.08), P(middle, top + rise + 0.08, fwd + 0.08)],
            scale(roofCol, 0.96), roofMat, [[0, slope], [0, 0], [depth, 0], [depth, slope]]);
          W.face([P(L0, top, back), P(L1, top, back), P(L1, top, fwd), P(L0, top, fwd)], scale(postCol, 0.85), MAT.PLAIN);
        } else {
          W.face([P(L0, top + rise, 0), P(L1, top + rise, 0), P(L1, top, pd + 0.2), P(L0, top, pd + 0.2)], roofCol, roofMat,
            [[0, Math.hypot(pd + 0.2, rise)], [L1 - L0, Math.hypot(pd + 0.2, rise)], [L1 - L0, 0], [0, 0]]);
          W.face([P(L0, top - 0.2, pd + 0.2), P(L1, top - 0.2, pd + 0.2), P(L1, top, pd + 0.2), P(L0, top, pd + 0.2)].reverse(), trim, MAT.PLAIN);
        }
      } else if (porch === 'recessed' || details.has('awning')) {
        const head = Math.min(d.e.top - 0.06, dy + d.dh + 0.30);
        if (head >= dy + d.dh + 0.14) {
          W.face([P(left, head, 0), P(right, head, 0), P(right, head - 0.13, 0.9), P(left, head - 0.13, 0.9)].reverse(), details.has('awning') ? lin('#2a4a3a') : roofCol, MAT.PLAIN);
        }
      }
    }
  }

  // Chimney.
  if (S.chimney !== 'none' && !flat && !fitChimney) {
    const cm = S.chimney === 'stone' ? MAT.STONE : S.chimney === 'siding' ? MAT.SIDING : MAT.BRICK;
    const cc = S.chimney === 'brick' ? (S.wall === 'brick' ? wallCol : lin('#8a4a3a')) : S.chimney === 'stone' ? lin('#9a8f80') : wallCol;
    const top = ridgeY + 0.8;
    const vm = (main.v0 + main.v1) / 2 + (main.v1 - main.v0) * 0.15;
    if (S.chimneySide === 'centre') {
      const u = (main.u0 + main.u1) / 2 + (main.u1 - main.u0) * 0.12;
      W.box3(u - 0.45, u + 0.45, eY, top, vm - 0.35, vm + 0.35, cc, cm);
    } else {
      const left = S.chimneySide === 'left';
      const u = left ? main.u0 : main.u1;
      if (!(gz && ((left && gSide < 0) || (!left && gSide > 0)))) {
        W.box3(left ? u - 0.55 : u - 0.05, left ? u + 0.05 : u + 0.55, gmin - 0.3, top, vm - 0.6, vm + 0.6, cc, cm);
      } else {
        const ui = left ? u + 1.5 : u - 1.5;
        W.box3(ui - 0.45, ui + 0.45, eY, top, vm - 0.35, vm + 0.35, cc, cm);
      }
    }
  }

  // Dormers on the street-side slope.
  const dCount = S.dormers?.count ?? 0;
  // The dormer uses its own cross-section when its gable faces a side wall.
  const dormer = (u, dwid, style, sgn = 1, fit = {}, side = 0) => {
    const part = side ? parts?.find((r, i) => {
      const x = side * fit.frontV, z = -side * u;
      if (x < r.u0 || x > r.u1 || z < r.v0 || z > r.v1) return false;
      if (r.type === 'gable' && r.axis === 'v') {
        const ridge = r.measuredRidge?.across ?? (r.u0 + r.u1) / 2;
        return side * (x - ridge) > 0;
      }
      if (r.type !== 'hip' || !r.measuredHip) return false;
      // At the centre and both jambs, the measured hip must rise inward from this side.
      const { heightAt } = roofs[i];
      return [-dwid / 2, 0, dwid / 2].every(offset => {
        const front = heightAt(x, z + offset);
        const inside = heightAt(x - side * 0.15, z + offset);
        return front !== null && inside !== null && inside - front > 0.005;
      });
    }) : null;
    if (side && !part) return false;
    const [v0, v1] = side > 0 ? [part.u0, part.u1] : side < 0 ? [-part.u1, -part.u0] : [main.v0, main.v1];
    const vc = v0 + v1;
    const mv = (v) => (sgn > 0 ? v : vc - v);
    const local = (a, v) => side ? [side * v, -side * a] : [a, mv(v)];
    const D = (pts) => pts.map(([a, y, v]) => {
      const [x, z] = local(a, v);
      return [x, y, z];
    });
    const surface = side ? roofs[parts.indexOf(part)].heightAt : roofHeight;
    const yAt = (a, v) => surface(...local(a, v));
    const vf = Number.isFinite(fit.frontV) ? mv(fit.frontV) : v1 - clamp(num(fit.setback, 0.9), 0.2, 2.6);
    const yb = yAt(u, vf);
    if (yb == null) return false;
    let fh = clamp(num(fit.wallHeight, 1.35), 0.6, 2.8);
    let rise = Number.isFinite(fit.rise) ? clamp(fit.rise, 0.35, 2.4) : (dwid / 2 + 0.15) * 0.9;
    // A dormer stays under the ridge behind it. One drawn taller found no roof to end on, and
    // its own roof ran on over the whole house.
    let top = yb, vr = vf;
    for (let v = vf - 0.2; v > v0; v -= 0.2) {
      const y = yAt(u, v);
      if (y == null || y < top - 0.02) break;
      if (y > top) [top, vr] = [y, v];
    }
    const tall = fh + (style === 'shed' ? 0.25 : rise);
    if (fh > top - yb - 0.05 || (style === 'hip' && tall > top - yb + 0.15)) {
      const k = (top - yb) / tall;
      fh = Math.max(0.6, fh * k);
      rise = Math.max(0.35, rise * k);
    }
    const yt = yb + fh;
    let vb = vf;
    while (vb > vr && (yAt(u, vb) ?? 0) < yt) vb -= 0.2;
    const l = u - dwid / 2;
    const r = u + dwid / 2;
    const dw = isHex(fit.colour) ? lin(fit.colour) : w2?.where === 'gables' ? w2Col : S.wall === 'brick' ? lin('#e8e2d0') : wallCol;
    const dwm = WALL_MAT[fit.material] ?? (w2?.where === 'gables' ? w2Mat : S.wall === 'brick' ? MAT.SIDING : wallMat);
    const cap = isHex(fit.roofColour) ? lin(fit.roofColour) : roofCol;
    W.face(D([[l, yb, vf], [r, yb, vf], [r, yt, vf], [l, yt, vf]]), dw, dwm,
      fit.material ? [[0, 0], [dwid, 0], [dwid, fh], [0, fh]] : undefined);
    W.face(D([[l, yb, vf], [l, yt, vf], [l, yt, vb]]), dw, dwm);
    W.face(D([[r, yt, vf], [r, yb, vf], [r, yt, vb]]), dw, dwm);
    if (isHex(fit.quoinColour)) {
      const stone = lin(fit.quoinColour);
      for (let y = yb, i = 0; y < yt - 0.04; y += 0.23, i++) {
        const w = i % 2 ? 0.17 : 0.29;
        for (const [a, b] of [[l, l + w], [r - w, r]]) {
          const top = Math.min(y + 0.21, yt);
          W.face(D([[a, y, vf + 0.014], [b, y, vf + 0.014], [b, top, vf + 0.014], [a, top, vf + 0.014]]), stone, MAT.STONE);
        }
      }
    }
    const grouped = fit.layout === 'triple-vertical' && dwid >= 2.2;
    const ww = clamp(num(fit.windowWidth, grouped ? dwid * 0.16 : 0.75), 0.3, dwid - 0.5);
    const wh = Math.min(clamp(num(fit.windowHeight, style === 'arched' ? 0.65 : 0.85), 0.35, 1.6), fh - 0.28);
    const sill = Number.isFinite(fit.windowHeight) ? (fh - wh) / 2 : 0.2;
    for (const t of grouped ? [0.29, 0.5, 0.71] : [0.5]) {
      if (fit.vent === true) {
        const centre = l + dwid * t;
        const bottom = yb + sill;
        const grille = (half, lo, hi, depth, colour) => W.face(D([
          [centre - half, lo, vf + depth], [centre + half, lo, vf + depth],
          [centre + half, hi, vf + depth], [centre - half, hi, vf + depth],
        ]), colour, MAT.PLAIN);
        grille(ww / 2 + 0.035, bottom - 0.035, bottom + wh + 0.035, 0.026, trim);
        grille(ww / 2, bottom, bottom + wh, 0.033, lin('#3a3730'));
        for (const fraction of [0.24, 0.48, 0.72]) {
          const slat = bottom + wh * fraction;
          grille(ww / 2, slat, slat + 0.022, 0.043, scale(trim, 0.60));
        }
      } else {
        const paneSpec = side ? fit.panes : fit.windowPanes;
        const panes = Array.isArray(paneSpec) && paneSpec.length === 2 && paneSpec.every(Number.isInteger)
          ? paneSpec.map(n => clamp(n, 1, 8) / 10) : [0.2, 0.2];
        const shutterSpec = side ? fit.shutters : fit.windowShutters;
        const shutterColour = isHex(shutterSpec) ? lin(shutterSpec) : shutters && style === 'arched' ? shutters : null;
        windowAt(W, local(sgn > 0 ? l : r, vf), side ? [side, 0] : [0, sgn], dwid * t, yb + sill, ww, wh,
          { dir: side ? [0, -side] : [sgn, 0], frame: trim, glassTint: [...panes, rng()], shutters: shutterColour,
            arched: style === 'arched', front: sgn > 0, sill: 'flat', casingWidth: fit.casingWidth });
      }
    }
    const nose = vf + (side ? clamp(num(fit.overhang, 0.25), 0.15, 0.8) : 0.25);
    if (style === 'shed') {
      W.face(D([[l - 0.15, yt + 0.1, nose], [r + 0.15, yt + 0.1, nose], [r + 0.15, yt + 0.25, vb], [l - 0.15, yt + 0.25, vb]]), cap, roofMat);
    } else {
      const peak = yt + rise;
      let ridgeBack = vb;
      if (Number.isFinite(fit.ridgeDepth)) {
        ridgeBack = clamp(vf - fit.ridgeDepth, v0, vb);
      } else if (Number.isFinite(fit.rise)) {
        while (ridgeBack - 0.1 >= vc / 2 && (yAt(u, ridgeBack) ?? 0) < peak) ridgeBack -= 0.1;
      }
      if (style !== 'hip') W.face(D([[l, yt, vf], [r, yt, vf], [u, peak - 0.1, vf]]), dw, dwm,
        fit.material ? [[0, fh], [dwid, fh], [dwid / 2, fh + peak - yt - 0.1]] : undefined);
      const slope = Math.hypot(u - l + 0.15, peak - yt + 0.1);
      W.face(D([[l - 0.15, yt - 0.1, nose], [u, peak, nose], [u, peak, ridgeBack], [l - 0.15, yt - 0.1, vb]]), cap, roofMat,
        [[0, 0], [0, slope], [nose - ridgeBack, slope], [nose - vb, 0]]);
      W.face(D([[u, peak, nose], [r + 0.15, yt - 0.1, nose], [r + 0.15, yt - 0.1, vb], [u, peak, ridgeBack]]), scale(cap, 0.96), roofMat,
        [[0, slope], [0, 0], [nose - vb, 0], [nose - ridgeBack, slope]]);
      if (fit.fascia === true) {
        const depth = clamp(num(fit.fasciaDepth, 0.15), 0.035, 0.24);
        for (const [edge, edgeSide] of [[l - 0.15, -1], [r + 0.15, 1]]) {
          const fascia = [[edge, yt - 0.1 - depth, nose], [u, peak - depth, nose],
            [u, peak, nose], [edge, yt - 0.1, nose]];
          W.face(D(edgeSide * sgn > 0 ? fascia.reverse() : fascia), trim, MAT.PLAIN);
        }
      }
      if (style === 'hip') W.face(D([[l - 0.15, yt - 0.1, nose], [r + 0.15, yt - 0.1, nose], [u, peak, nose - 0.6]]), cap, roofMat);
      if (side && fit.fascia) {
        // Close the deep overhang and finish the base of the siding above the shingles.
        for (const edge of [l - 0.15, r + 0.15]) {
          W.face(D([[edge, yt - 0.12, nose], [u, peak - 0.09, nose],
            [u, peak - 0.09, vf], [edge, yt - 0.12, vf]]), scale(trim, 0.83), MAT.PLAIN);
        }
        W.face(D([[l - 0.045, yb + 0.016, vf + 0.038], [r + 0.045, yb + 0.016, vf + 0.038],
          [r + 0.045, yb + 0.075, vf + 0.038], [l - 0.045, yb + 0.075, vf + 0.038]]), trim, MAT.PLAIN);
      }
    }
    return true;
  };
  if (dCount > 0 && !flat && !fitDormers && !fittedOpenings.has('front') && (roofType === 'gable' || roofType === 'hip' || roofType === 'gambrel')) {
    const fu0 = gz ? (gSide < 0 ? gz[1] : main.u0) : main.u0;
    const fu1 = gz ? (gSide > 0 ? gz[0] : main.u1) : main.u1;
    const inset = roofType === 'hip' ? (main.v1 - main.v0) / 2 : 0.5;
    const a0 = fu0 + Math.min(inset, (fu1 - fu0) * 0.2);
    const a1 = fu1 - Math.min(inset, (fu1 - fu0) * 0.2);
    for (let i = 0; i < dCount; i++) dormer(a0 + ((a1 - a0) * (i + 0.5)) / dCount, 1.5, S.dormers.style);
  }

  // Cross gable on the front when the note says so and no wing already makes one.
  if (S.frontGable && !flat && residential && rects.length === 1 && mainAxis === 'u') {
    const gwid = clamp((main.u1 - main.u0) * 0.32, 3.2, 6.5);
    const cu = clamp(doorU + (bayAt ? 0 : (doorU < (main.u0 + main.u1) / 2 ? 1.6 : -1.6)), main.u0 + gwid / 2 + 0.3, main.u1 - gwid / 2 - 0.3);
    const r = { u0: cu - gwid / 2, u1: cu + gwid / 2, v0: (main.v0 + main.v1) / 2, v1: main.v1 };
    roofOver(W, r, { type: 'gable', axis: 'v', eY, pitch: Math.max(pitch, 0.5), o, col: roofCol, mat: roofMat, wallCol, wallMat, gableCol, gableMat, trim, openEnds: [true, false], detail: true });
  }

  const LEAVES = [lin('#3f5a2c'), lin('#4a6a32'), lin('#2f4a2a'), lin('#56703a')];
  // Offset successive rings by half a segment. Shared vertices give the crown
  // smooth normals without duplicating geometry for every face of a long hedge.
  const shrubAt = (su, sv, gy, hgt, rad, conical, col, fine = false, clipped = false) => {
    if (!(rad > 0 && hgt > 0)) return;
    col = col ?? (fine ? LEAVES[1] : LEAVES[Math.floor(rng() * LEAVES.length)]);
    // [height, radius, normal y component, light]. Shrink the shaded skirt at
    // grade, broaden the shoulders of clipped yews, taper the upright cedars.
    const profile = conical
      ? [[0, .68, -.48, .36], [.23, 1, .12, .87], [.69, .59, .47, 1.13]]
      : [[0, .52, -.70, .30], [.40, 1, -.08, .90], [.81, .77, .61, 1.23]];
    if (fine) profile.splice(2, 0, conical ? [.49, .79, .34, .98] : [.61, .97, .29, 1.08]);
    // A continuous hedge can share the silhouette of neighbouring bushes.
    // Keep the lit shoulder and shaded base, with six samples per ring.
    if (clipped) profile.splice(0, profile.length, [0, .68, -.65, .36], [.64, 1, .31, 1.09]);
    const sides = clipped ? 6 : fine ? 10 : inferred && S.shrubs !== 'row' ? 9 : 8;
    const first = buf.pos.length / 3;
    const [cx, cz] = fr.toWorld(su, sv);
    const rotation = cx * .78 + cz * 1.23;
    for (let layer = 0; layer < profile.length; layer++) {
      const [height, width, ny, light] = profile[layer];
      for (let j = 0; j < sides; j++) {
        const a = rotation + (j + (layer % 2) * .44) * Math.PI * 2 / sides;
        const tuft = Math.sin(a * 3.0 + rotation + layer * 1.7);
        const radius = rad * width * (.934 + .066 * tuft);
        const y = layer === 0 ? -.05 : hgt * (height + .061 * Math.cos(5 * a - layer));
        const p = W.w([su + Math.cos(a) * radius, gy + y, sv + Math.sin(a) * radius]);
        const nx = (p[0] - cx) / rad, nz = (p[2] - cz) / rad;
        const len = Math.hypot(nx, ny, nz);
        buf.vertex(p, nx / len, ny / len, nz / len, scale(col, light * (1 + .18 * tuft)), MAT.LEAF);
      }
    }
    const top = first + profile.length * sides;
    buf.vertex(W.w([su, gy + hgt, sv]), 0, 1, 0, scale(col, 1.4), MAT.LEAF);
    for (let j = 0; j < sides; j++) {
      let a = first + j, b = first + (j + 1) % sides;
      for (let layer = 1; layer < profile.length; layer++) {
        if (layer % 2) buf.idx.push(a, a + sides, b, b, a + sides, b + sides);
        else buf.idx.push(a, a + sides, b + sides, a, b + sides, b);
        a += sides;
        b += sides;
      }
      buf.idx.push(a, top, b);
    }
  };
  const flagpoleAt = (u, v, gy, h = 7.5) => {
    W.box3(u - 0.04, u + 0.04, gy - 0.2, gy + h, v - 0.04, v + 0.04, lin('#d8d8d8'), MAT.PLAIN);
    W.face([[u + 0.05, gy + h - 0.1, v], [u + 1.55, gy + h - 0.1, v], [u + 1.55, gy + h - 1.05, v], [u + 0.05, gy + h - 1.05, v]], [1, 1, 1], MAT.FLAG, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  };
  const lampAt = (u, v, gy) => {
    W.box3(u - 0.05, u + 0.05, gy, gy + 1.9, v - 0.05, v + 0.05, lin('#1c1c1c'), MAT.PLAIN);
    const point = (x, y, depth) => [u + 1.5 * x, gy + 2.07 + 1.5 * y, v + 1.5 * depth];
    lantern(W, point, 0, 0, true);
  };
  /** A porch along a wall from s0 to s1: floor, columns and a roof (shed, gable, flat or none). */
  const porchOn = (e, s0, s1, depth, roofKind, nCol, col, spec) => {
    const P = PE(e);
    const pw = s1 - s0;
    const sc = (s0 + s1) / 2;
    const balcony = spec.kind === 'balcony';
    const entryLevel = raised && !balcony ? floor - 0.6 : floor;
    const baseY = Number.isFinite(spec.floorOffset)
      ? clamp(entryLevel + spec.floorOffset, base, Math.max(base, e.top - 1)) : entryLevel;
    const elevated = balcony || isElevatedLanding(spec);
    const requestedElevation = balcony ? num(spec.y, 1.4) : spec.elevation;
    const elevation = elevated ? clamp(requestedElevation, 0, Math.max(0, e.top - baseY - 1)) : 0;
    const dy = baseY + elevation;
    if (!balcony && isEntryGable(spec)) {
      // A shallow gable is tied into the main roof at the eave above the entry.
      const y = e.top - 0.03;
      const apex = y + clamp(num(spec.roofRise, 1), 0.4, 2.4);
      const back = -0.85;
      const front = depth;
      // At a hipped corner the sloping roof edge passes below the cross
      // gable. Return the apron to the wall and close the underside.
      if (Number.isFinite(spec.apron)) {
        const bottom = y - clamp(spec.apron, .12, .72);
        for (const s of [s0, s1]) {
          W.face([P(s, bottom, 0), P(s, bottom, front), P(s, y, front), P(s, y, 0)], wallCol, wallMat,
            [[0, 0], [front, 0], [front, y - bottom], [0, y - bottom]]);
        }
        W.face([P(s0, bottom, front), P(s1, bottom, front), P(s1, y, front), P(s0, y, front)], wallCol, wallMat,
          [[0, bottom - y], [pw, bottom - y], [pw, 0], [0, 0]]);
        W.face([P(s0, bottom, front), P(s1, bottom, front), P(s1, bottom, 0), P(s0, bottom, 0)], trim, MAT.PLAIN);
      }
      const filled = spec.gableFill === true && !spec.gableSiding;
      W.face([P(s0, y, front), P(s1, y, front), P(sc, apex, front)],
        filled ? porchGableCol(spec, col) : spec.gableSiding ? wallCol : col,
        filled ? porchGableMat(spec) : spec.gableSiding ? wallMat : MAT.PLAIN, [[0, 0], [pw, 0], [pw / 2, apex - y]]);
      if (Number.isFinite(spec.vent)) {
        const r = clamp(spec.vent * .5, .10, Math.min(.46, (apex - y) * .25));
        octagonalVent(W, (x, y, out) => P(x, y, front + out), sc, y + .39 * (apex - y), r, r, trim);
      }
      const fascia = (a, ay, b, by) => W.face([
        P(a, ay, front + 0.055), P(b, by, front + 0.055),
        P(b, by + 0.085, front + 0.055), P(a, ay + 0.085, front + 0.055),
      ], trim, MAT.PLAIN);
      fascia(s0, y, sc, apex);
      fascia(sc, apex, s1, y);
      W.face([P(s0, y + 0.085, front + 0.06), P(sc, apex + 0.085, front + 0.06),
        P(sc, apex + 0.085, back), P(s0, y + 0.085, back)].reverse(), roofCol, roofMat);
      W.face([P(sc, apex + 0.085, front + 0.06), P(s1, y + 0.085, front + 0.06),
        P(s1, y + 0.085, back), P(sc, apex + 0.085, back)].reverse(), roofCol, roofMat);
      return;
    }
    let stepAt = Number.isFinite(spec.stepAt) ? s1 - clamp(spec.stepAt, 0.16, 0.84) * pw : sc;
    const stepSide = spec.stepSide;
    const defaultWood = balcony ? '#c7c3b8' : '#9d9385';
    const wood = isHex(spec.deckColour) ? lin(spec.deckColour) : elevated ? lin(defaultWood) : null;
    let stepWidth = clamp(num(spec.treadWidth, wood ? num(spec.stepWidth, 1.6) : 1.6), 0.2, pw);
    const paint = isHex(spec.concreteColour) ? lin(spec.concreteColour) : null;
    const stepRail = isHex(spec.stepRailColour) ? lin(spec.stepRailColour) : spec.stepRails === true ? wood : null;
    // `enclosed: true` on a gabled porch: an entry vestibule with solid walls and a door, no posts or rails.
    const vestibule = spec.enclosed === true && roofKind === 'gable' && !balcony ? {
      col: isHex(spec.wallColour) ? lin(spec.wallColour) : wallCol,
      mat: WALL_MAT[spec.wallMaterial] ?? wallMat,
    } : null;
    const railing = vestibule ? undefined : spec.railing;
    const fixedRail = Array.isArray(railing) && railing.length === 2 && railing.every(Number.isFinite);
    // Intervals are read from the viewer's left, the reverse of the outside wall edge.
    const rails = fixedRail ? [[s1 - clamp(railing[1], 0, 1) * pw, s1 - clamp(railing[0], 0, 1) * pw]]
      : railing === true && pw >= 3.2
        ? [[s0 + 0.25, stepAt - 0.88], [stepAt + 0.88, s1 - 0.25]].filter(([a, b]) => b - a > 0.14) : [];
    // Photo-fitted Dale trim includes the complete railing and newels.
    if (!spec.daleTrim) for (const [a, b] of rails) {
      const out = depth - 0.2;
      if (spec.solidRail === true) {
        const height = dy + 0.8;
        const back = out - 0.16;
        W.face([P(a, dy, out), P(b, dy, out), P(b, height, out), P(a, height, out)], col, MAT.STUCCO);
        W.face([P(b, dy, back), P(a, dy, back), P(a, height, back), P(b, height, back)], col, MAT.STUCCO);
        W.face([P(a, height, out), P(b, height, out), P(b, height, back), P(a, height, back)], col, MAT.PLAIN);
        W.face([P(a, dy, back), P(a, dy, out), P(a, height, out), P(a, height, back)], col, MAT.STUCCO);
        W.face([P(b, dy, out), P(b, dy, back), P(b, height, back), P(b, height, out)], col, MAT.STUCCO);
        continue;
      }
      const pa = P(a, 0, out);
      const pb = P(b, 0, out);
      const horizontal = spec.railPattern === 'horizontal';
      for (const y of horizontal ? [.14, .31, .48, .65, .82] : [.21, .82]) {
        W.wall([pa[0], pa[2]], [pb[0], pb[2]], dy + y - 0.033, dy + y + 0.033, col, MAT.PLAIN);
      }
      if (spec.railPattern === 'lattice') {
        // Use the same diagonal spacing as the skirting. A single inset
        // panel replaces dozens of narrow, shimmering strips at distance.
        const width = (b - a) * 2;
        W.face([P(a,dy+.21,out), P(b,dy+.21,out), P(b,dy+.82,out), P(a,dy+.82,out)],
          col, MAT.LATTICE, [[0,0],[width,0],[width,.61],[0,.61]]);
      }
      if (horizontal || spec.railPattern === 'open' || spec.railPattern === 'lattice') {
        const spans = Math.max(1, Math.ceil((b - a) / 1.65));
        for (let i = 0; i <= spans; i++) column(P(a + (b - a) * i / spans, 0, out), dy, dy + .86, .045, col);
        continue;
      }
      if (spec.railPattern === 'cross') {
        const count = Math.max(1, Math.round((b - a) / 1.45));
        const width = (b - a) / count;
        for (let panel = 0; panel < count; ++panel) {
          const left = a + panel * width + 0.035;
          const right = left + width - 0.07;
          for (const direction of [-1, 1]) {
            const low = dy + 0.25;
            const high = dy + 0.785;
            const [bottom, top] = direction > 0 ? [low, high] : [high, low];
            const boards = [P(left, bottom - 0.035, out + 0.01), P(right, top - 0.035, out + 0.01),
              P(right, top + 0.035, out + 0.01), P(left, bottom + 0.035, out + 0.01)];
            W.face(boards, col, MAT.PLAIN);
            W.face([...boards].reverse().map(([u, y, v]) => [u - 0.02 * e.n[0], y, v - 0.02 * e.n[1]]), col, MAT.PLAIN);
          }
          column(P(left - 0.035, 0, out), dy + 0.18, dy + 0.82, 0.035, col);
        }
        column(P(b, 0, out), dy + 0.18, dy + 0.82, 0.035, col);
        continue;
      }
      const gaps = Math.max(1, Math.ceil((b - a) / 0.145));
      const inset = isHex(spec.balusterColour) ? lin(spec.balusterColour) : railing === true ? col : null;
      for (let i = 0; i <= gaps; i++) {
        const p = P(a + (b - a) * i / gaps, 0, out);
        if (i === 0 || i === gaps) {
          column(p, dy + 0.18, dy + 0.82, 0.045, col);
        } else {
          const half = inset ? 0.014 : 0.045;
          W.box3(p[0] - half, p[0] + half, dy + 0.2, dy + 0.82, p[2] - half, p[2] + half, inset ?? col, MAT.PLAIN, { top: false });
        }
      }
    }
    if (fixedRail) {
      const [[a, b]] = rails;
      const [lo, hi] = a - s0 >= s1 - b ? [s0, a] : [b, s1];
      stepAt = (lo + hi) / 2;
      stepWidth = Math.min(stepWidth, hi - lo);
    }
    const hood = isHood(spec);
    if (!hood) slab(P, s0, s1, -footingInset, depth, dy, wood, paint, WALL_MAT[spec.stepMaterial]);
    // A short angled staff clips to the porch post. The cloth hangs in
    // folds along the staff and droops toward the lower outside corner.
    for (const flag of spec.postFlags ?? []) {
      const centre = s1 - clamp(flag.at, .02, .98) * pw;
      const side = flag.at < .5 ? 1 : -1;
      const pole = (t,off) => P(centre+side*.42*t+off,dy+1.55+t*.92,depth+.05+t*.74);
      W.face([pole(0,-.019),pole(1,-.019),pole(1,.019),pole(0,.019)],lin('#b5b1a5'),MAT.PLAIN);
      const cloth = (u,v) => P(centre+side*(.414-.29*v+.37*u),dy+2.44-.61*v-1.12*u,
        depth+.782-.5*v+.22*u+.074*Math.sin(u*9+v*2));
      for (let k=0;k<8;k++) {
        const a=k/8,b=(k+1)/8;
        W.face([cloth(a,0),cloth(b,0),cloth(b,1),cloth(a,1)],
          flag.dark ? lin('#28262a') : [1,1,1],flag.dark ? MAT.PLAIN : MAT.FLAG,[[a,1],[b,1],[b,0],[a,0]]);
      }
    }
    const chairsOn = (chairs, deck, inner) => {
      for (const chair of Array.isArray(chairs) ? chairs : []) {
        const s = deck.s1 - clamp(num(chair.at, 0.5), 0.18, 0.82) * (deck.s1 - deck.s0);
        const d = clamp(num(chair.out, (inner + deck.depth) / 2), inner + 0.40, deck.depth - 0.38);
        const angle = num(chair.angle, 0);
        const c = Math.cos(angle), sn = Math.sin(angle);
        const project = (x, y, z) => P(s + x * c + z * sn, deck.y + y, d - x * sn + z * c);
        patioChair(W, project, clamp(num(chair.width, 0.59), 0.42, 0.83), clamp(num(chair.height, 1.02), 0.77, 1.20),
          lin(chair.colour, '#a49379'), lin('#413e35'), MAT.PLAIN);
      }
    };
    if (spec.chairs && depth >= .85) chairsOn(spec.chairs, { s0, s1, y: dy, depth }, 0);
    const extension = spec.lowerDeck;
    let lowerDeck = null;
    if (!elevated && wood && Number.isFinite(extension?.depth) && extension.depth > depth + 0.55) {
      const left = clamp(num(extension.u0, 0.5), 0, 0.85);
      const right = clamp(num(extension.u1, 1), left + 0.15, 1);
      lowerDeck = {
        s0: s1 - right * pw, s1: s1 - left * pw,
        y: dy - clamp(num(extension.drop, 0.12), 0.08, 0.25),
        depth: Math.min(extension.depth, 10),
      };
      slab(P, lowerDeck.s0, lowerDeck.s1, depth, lowerDeck.depth, lowerDeck.y, wood);
      chairsOn(extension.chairs, lowerDeck, depth);
    }
    const lattice = spec.skirt === 'lattice';
    const skirt = elevated ? null : isHex(spec.skirtColour) ? lin(spec.skirtColour) : lattice ? col : null;
    if (skirt) {
      const top = dy - 0.12;
      const left = groundUnder(P, s0, depth) - 0.06;
      const right = groundUnder(P, s1, depth) - 0.06;
      W.face([P(s0, left, depth + 0.01), P(s1, right, depth + 0.01),
        P(s1, top, depth + 0.01), P(s0, top, depth + 0.01)], skirt, lattice ? MAT.LATTICE : MAT.WOOD,
        [[s0 * 2, top - left], [s1 * 2, top - right], [s1 * 2, 0], [s0 * 2, 0]]);
      if (lattice) {
        for (const s of [s0, s1]) {
          const base = groundUnder(P, s, .04) - .07;
          const toe = groundUnder(P, s, depth) - .07;
          W.face([P(s, toe, depth), P(s, base, .04), P(s, top, .04), P(s, top, depth)],
            skirt, MAT.LATTICE, [[0, top - toe], [depth * 2, top - base], [depth * 2, 0], [0, 0]]);
        }
      }
    }
    const ramp = spec.ramp;
    if (!elevated && Number.isFinite(ramp?.length) && ramp.length >= 1 && ['left', 'right', 'front'].includes(ramp.side)) {
      const left = ramp.side === 'left';
      const front = ramp.side === 'front';
      const start = left ? s1 : s0;
      const run = clamp(ramp.length, 1, 10);
      const width = clamp(num(ramp.width, 1.1), 0.75, 1.6);
      const half = Math.min(width, pw) / 2;
      const centre = clamp(s1 - clamp(num(ramp.at, 0.5), 0, 1) * pw, s0 + half, s1 - half);
      const near = front ? centre - half : 0.12;
      const far = front ? centre + half : Math.min(depth - 0.06, near + width);
      const R = front ? (along, y, across) => P(across, y, depth + along)
        : (along, y, across) => P(start + (left ? along : -along), y, across);
      const foot = Math.min(dy, groundUnder(R, run, (near + far) / 2) + 0.06);
      const deck = [R(0, dy, near), R(run, foot, near), R(run, foot, far), R(0, dy, far)];
      const boards = isHex(ramp.deckColour) ? lin(ramp.deckColour) : wood ?? lin('#8e806a');
      W.face(left ? deck : deck.reverse(), boards, MAT.WOOD, [[0, 0], [run, 0], [run, far - near], [0, far - near]]);
      for (const side of [near, far]) {
        const top = [R(0, dy, side), R(run, foot, side)];
        const board = [top[0], top[1], R(run, foot - 0.13, side), R(0, dy - 0.13, side)];
        W.face(left === (side === near) ? board : board.reverse(), boards, MAT.WOOD);
        const rail = [R(0, dy + 0.84, side), R(run, foot + 0.84, side),
          R(run, foot + 0.77, side), R(0, dy + 0.77, side)];
        W.face(left === (side === near) ? rail : rail.reverse(), col, MAT.PLAIN);
        const railTop = [R(0, dy + 0.84, side - 0.028), R(run, foot + 0.84, side - 0.028),
          R(run, foot + 0.84, side + 0.028), R(0, dy + 0.84, side + 0.028)];
        W.face(left ? railTop : railTop.reverse(), col, MAT.PLAIN);
        const spans = Math.ceil(run / 0.48);
        for (let i = 0; i <= spans; i++) {
          const t = i / spans;
          const y = dy + (foot - dy) * t;
          column(R(run * t, 0, side), y - 0.08, y + 0.84, i % 3 === 0 ? 0.037 : 0.019, col);
        }
      }
    } else if (!elevated && !hood && (stepSide === 'left' || stepSide === 'right')) {
      const left = stepSide === 'left';
      const start = left ? s1 : s0;
      const sign = left ? 1 : -1;
      const sideDepth = Math.min(1.25, depth - 0.18);
      const sideStep = (across, y, out) => P(start + sign * out, y, depth * 0.56 - sign * across);
      steps(sideStep, 0, sideDepth, dy, 0, wood, false, paint);
    } else if (!elevated && !hood && stepWidth > 0.2) {
      steps(P, stepAt, stepWidth, dy, depth, wood, stepRail, paint);
    }
    if (wood && !elevated && !hood && !skirt) {
      const decks = Math.max(2, Math.ceil(pw / 2.1));
      for (let i = 0; i < decks; i++) {
        const s = s0 + 0.14 + (pw - 0.28) * i / (decks - 1);
        const out = depth - 0.16;
        column(P(s, 0, out), groundUnder(P, s, out) - 0.05, dy + 0.9, 0.055, col);
      }
    }
    const archRise = Number.isFinite(spec.archRise) ? clamp(spec.archRise, 0.08, 0.55) : 0;
    if (roofKind === 'none' && !spec.braces && !archRise && !(nCol > 0)) return;
    const eave = Number.isFinite(spec.eave) && Number.isFinite(spec.datum) ? spec.datum + spec.eave : null;
    const fittedSupports = spec.roof === 'main' || spec.surveyedSupports === true;
    const support = fittedSupports ? P(sc, 0, depth - 0.25) : null;
    const mainRoof = support ? roofHeight(support[0], support[2]) : null;
    const beamHeight = spec.roof === 'main' && eave !== null && Number.isFinite(spec.beamHeight)
      ? clamp(spec.beamHeight, 0.15, 0.75) : 0;
    const top = roofKind === 'none' ? (beamHeight ? eave - beamHeight : Math.min(e.top, mainRoof ?? e.top) - 0.035)
      : eave !== null ? clamp(eave, dy + 2, Math.max(dy + 2, e.top))
      : Number.isFinite(spec.eaveDrop) ? Math.max(dy + 2.0, e.top - clamp(spec.eaveDrop, 0.1, 1.0))
      : Math.min(dy + (two ? 3.0 : 2.7), e.top - 0.05);
    const n = vestibule ? 0 : Number.isFinite(nCol) ? clamp(Math.round(nCol), 0, 8) : Math.max(2, Math.round(pw / 2.4) + 1);
    const postInset = spec.postBase?.toGrade === true ? 0.15 : 0.25;
    const out = roofKind === 'none' && !fittedSupports ? Math.min(0.46, depth - postInset) : depth - postInset;
    if (beamHeight) {
      const front = depth + 0.015;
      const back = depth - 0.30;
      W.face([P(s0, top, front), P(s1, top, front), P(s1, eave, front), P(s0, eave, front)],
        wallCol, wallMat, [[s0, 0], [s1, 0], [s1, beamHeight], [s0, beamHeight]]);
      W.face([P(s0, top, back), P(s1, top, back), P(s1, top, front), P(s0, top, front)], trim, MAT.PLAIN);
    }
    const supportCol = isHex(spec.postColour) ? lin(spec.postColour) : col;
    // Glazed porch panels sit behind the posts and stop before the door.
    if (Array.isArray(spec.screen) && spec.screen.length === 2 && spec.screen.every(Number.isFinite)) {
      const a = s1 - pw * clamp(spec.screen[1], 0, 1);
      const b = s1 - pw * clamp(spec.screen[0], 0, 1);
      if (b - a > .6 && top > dy + 1) {
        const count = Math.ceil((b - a) / .9);
        const panel = (x0, x1, low, high, d, paint, mat) => W.face([
          P(x0, low, d), P(x1, low, d), P(x1, high, d), P(x0, high, d),
        ], paint, mat, [[0, 0], [1, 0], [1, 1], [0, 1]]);
        panel(a, b, dy, top, out - .09, col, MAT.PLAIN);
        for (let i = 0; i < count; i++) {
          const left = a + (b - a) * i / count + .035;
          const right = a + (b - a) * (i + 1) / count - .035;
          panel(left, right, dy + .24, top - .08, out - .075, [0, 0, .21], MAT.GLASS);
        }
        panel(a, b, dy + .87, dy + .92, out - .055, col, MAT.PLAIN);
      }
    }
    for (let i = 0; i < n; i++) {
      const s = n === 1 ? s1 - clamp(num(spec.postAt, 0.5), 0.04, 0.96) * pw
        : s0 + 0.25 + ((pw - 0.5) * i) / (n - 1);
      const radius = spec.braces ? 0.061 : clamp(num(spec.postWidth, 0.22), 0.1, 0.5) / 2;
      const onLowerDeck = lowerDeck && s >= lowerDeck.s0 && s <= lowerDeck.s1;
      const postOut = onLowerDeck ? lowerDeck.depth - postInset : out;
      const position = P(s, 0, postOut);
      const plinth = spec.postBase;
      let bottom = onLowerDeck ? lowerDeck.y : dy;
      if (isHex(plinth?.colour)) {
        const half = clamp(num(plinth.width, 0.48), 0.24, 0.8) / 2;
        bottom += clamp(num(plinth.height, 0.55), 0.16, 0.95);
        const footing = plinth.toGrade === true ? groundUnder(P, s, out) - 0.08 : dy - 0.10;
        W.box3(position[0] - half, position[0] + half, footing, bottom,
          position[2] - half, position[2] + half, lin(plinth.colour), WALL_MAT[plinth.material] ?? MAT.BRICK);
      }
      if (spec.postTrim === false && spec.postShape === 'tapered') {
        taperedPost(position[0], position[2], bottom, top, radius, supportCol);
      } else if (spec.postTrim === false) {
        const [u, , v] = position;
        W.box3(u - radius, u + radius, bottom, top, v - radius, v + radius, supportCol, MAT.PLAIN);
      } else column(position, bottom, top, radius, supportCol, spec.postShape === 'tapered' ? 'tapered' : spec.postShape === 'round');
      const arm = spec.returnArm;
      if (roofKind === 'none' && isHex(arm?.colour)) {
        const half = clamp(num(arm.width, 0.12), 0.05, 0.24) / 2;
        const low = top - clamp(num(arm.height, 0.13), 0.05, 0.24);
        const side = arm.side === 'right' ? -1 : arm.side === 'left' ? 1 : 0;
        const wall = side < 0 ? s0 - 0.13 : s1 + 0.13;
        const left = side < 0 ? wall : s - half, right = side > 0 ? wall : s + half;
        const start = side ? postOut - half : 0.015, end = side ? postOut + half : postOut + radius + 0.065;
        const ring = y => [P(left, y, start), P(right, y, start), P(right, y, end), P(left, y, end)];
        const upper = ring(top), lower = ring(low), shade = lin(arm.colour);
        W.face(upper, shade, MAT.WOOD);
        W.face([...lower].reverse(), scale(shade, 0.8), MAT.WOOD);
        for (let k = 0; k < 4; k++) {
          const next = (k + 1) % 4;
          W.face([lower[k], lower[next], upper[next], upper[k]], shade, MAT.WOOD);
        }
      }
      if (spec.braces) kneeBraces(P, s, out, top, col);
    }
    // A fitted board under the porch eave can span the front or arch between its posts.
    if (archRise && pw > 1.1) {
      const lower = t => top - 0.045 - archRise * (2 * t - 1) ** 2;
      const betweenPosts = spec.archesBetweenPosts === true && n > 2;
      const count = betweenPosts ? n - 1 : 1;
      const inset = betweenPosts ? 0.25 : 0;
      const width = (pw - 2 * inset) / count;
      const front = out + (betweenPosts ? clamp(num(spec.postWidth, 0.22), 0.1, 0.5) / 2 : 0.06);
      const back = out - 0.04;
      for (let span = 0; span < count; span++) {
        const start = s0 + inset + span * width;
        for (let i = 0; i < 12; i++) {
          const t0 = i / 12, t1 = (i + 1) / 12;
          const a = start + width * t0, b = start + width * t1;
          const ya = lower(t0), yb = lower(t1);
          W.face([P(a, ya, front), P(b, yb, front), P(b, top, front), P(a, top, front)], col, MAT.PLAIN);
          W.face([P(b, yb, back), P(a, ya, back), P(a, top, back), P(b, top, back)], col, MAT.PLAIN);
          W.face([P(a, ya, back), P(b, yb, back), P(b, yb, front), P(a, ya, front)], scale(col, 0.87), MAT.PLAIN);
        }
      }
    }
    if (vestibule) {
      // Side walls and a front wall around the door, from the porch floor to the eave.
      const doorW = clamp(num(spec.doorWidth, 0.9), 0.6, Math.max(0.6, pw - 0.3));
      const doorH = clamp(num(spec.doorHeight, 2.03), 1.7, Math.max(1.7, top - dy - 0.12));
      const ds = clamp(stepAt, s0 + doorW / 2 + 0.08, s1 - doorW / 2 - 0.08);
      const panel = (pts, h0, h1, along) => W.face(pts, vestibule.col, vestibule.mat,
        [[0, h0 - floor], [along, h0 - floor], [along, h1 - floor], [0, h1 - floor]]);
      panel([P(s0, dy, 0), P(s0, dy, depth), P(s0, top, depth), P(s0, top, 0)], dy, top, depth);
      panel([P(s1, dy, depth), P(s1, dy, 0), P(s1, top, 0), P(s1, top, depth)], dy, top, depth);
      const left = ds - doorW / 2, right = ds + doorW / 2;
      // A glazed porch has sash windows on both returns as well as the
      // exposed wall. Leave the storm door and a full corner stile clear.
      if (spec.porchWindows === true && top - dy > 1.82) {
        const row = (start, dir, normal, width) => {
          if (width < .88) return;
          const count = Math.max(1, Math.floor((width - .2) / 1.04));
          const pitch = (width - .24) / count;
          for (let i = 0; i < count; i++) {
            windowAt(W, [start[0], start[2]], normal, .12 + (i + .5) * pitch, dy + .74,
              pitch - .17, Math.min(1.31, top - dy - .95),
              { dir, frame: col, glassTint: [.1, .2, .32], fittedCasing: true, casingWidth: .061 });
          }
        };
        const reverse = v => [-v[0], -v[1]];
        row(P(s0, dy, depth), e.dir, e.n, left - s0);
        row(P(right, dy, depth), e.dir, e.n, s1 - right);
        row(P(s0, dy, 0), e.n, reverse(e.dir), depth);
        row(P(s1, dy, depth), reverse(e.n), e.dir, depth);
      }
      panel([P(s0, dy, depth), P(left, dy, depth), P(left, top, depth), P(s0, top, depth)], dy, top, left - s0);
      panel([P(right, dy, depth), P(s1, dy, depth), P(s1, top, depth), P(right, top, depth)], dy, top, s1 - right);
      panel([P(left, dy + doorH, depth), P(right, dy + doorH, depth), P(right, top, depth), P(left, top, depth)], dy + doorH, top, doorW);
      W.face([P(left - 0.08, dy, depth + 0.015), P(right + 0.08, dy, depth + 0.015),
        P(right + 0.08, dy + doorH + 0.08, depth + 0.015), P(left - 0.08, dy + doorH + 0.08, depth + 0.015)], trim, MAT.PLAIN);
      const leaf = isHex(spec.doorColour) ? lin(spec.doorColour) : lin(S.door);
      W.face([P(left, dy, depth + 0.03), P(right, dy, depth + 0.03), P(right, dy + doorH, depth + 0.03), P(left, dy + doorH, depth + 0.03)],
        leaf, MAT.DOOR, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      if (spec.doorGlass === true) {
        // A storm door's glazed upper panel.
        W.face([P(left + 0.1, dy + doorH * 0.45, depth + 0.04), P(right - 0.1, dy + doorH * 0.45, depth + 0.04),
          P(right - 0.1, dy + doorH - 0.1, depth + 0.04), P(left + 0.1, dy + doorH - 0.1, depth + 0.04)], [0.1, 0.1, 0.4], MAT.GLASS,
          [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
    }
    if (roofKind === 'none') return;
    const awningCol = isHex(spec.roofColour) ? lin(spec.roofColour) : roofCol;
    const L0 = s0 - 0.2;
    const L1 = s1 + 0.2;
    const fwd = depth + 0.2;
    if (roofKind === 'gable') {
      const rise = Number.isFinite(spec.roofRise) ? clamp(spec.roofRise, 0.4, 4) : Math.max(0.8, pw * 0.32);
      if (Number.isFinite(spec.roofTieIn)) {
        const ridge = sc - clamp(num(spec.ridgeOffset, 0), -pw * 0.3, pw * 0.3);
        const back = -clamp(spec.roofTieIn, 0, 8);
        const peak = top + rise;
        if (spec.daleTrim) daleTrim(W, P, MAT, lin, { s0, s1, depth, floor: dy, top, ridge, peak, rails, trim });
        const inset = fwd - clamp(num(spec.gableInset, 0.25), 0.1, fwd);
        const gableCol = isHex(spec.gableColour) ? lin(spec.gableColour) : vestibule ? vestibule.col : col;
        const gableMat = WALL_MAT[spec.gableMaterial] ?? (vestibule ? vestibule.mat : MAT.PLAIN);
        W.face([P(L0, top, inset), P(L1, top, inset), P(ridge, peak, inset)], gableCol, gableMat,
          [[0, top - floor], [L1 - L0, top - floor], [ridge - L0, peak - floor]]);
        for (const [edge, side] of [[L0, -1], [L1, 1]]) {
          const width = Math.abs(edge - ridge);
          const roof = [P(edge, top, fwd), P(ridge, peak, fwd), P(ridge, peak, back), P(edge, top, 0)];
          const uv = [[0, 0], [width, 0], [width, fwd - back], [0, fwd]];
          const fascia = [P(edge, top, fwd), P(ridge, peak, fwd), P(ridge, peak - 0.18, fwd), P(edge, top - 0.18, fwd)];
          const soffit = [P(edge, top - 0.12, fwd), P(ridge, peak - 0.12, fwd),
            P(ridge, peak - 0.12, inset), P(edge, top - 0.12, inset)];
          W.face(side < 0 ? roof.reverse() : roof, awningCol, roofMat, side < 0 ? uv.reverse() : uv);
          W.face(side > 0 ? fascia.reverse() : fascia, trim, MAT.PLAIN);
          W.face(side > 0 ? soffit.reverse() : soffit, scale(col, 0.88), MAT.PLAIN);
        }
        W.face([P(L0, top - 0.12, 0), P(L1, top - 0.12, 0), P(L1, top - 0.12, fwd), P(L0, top - 0.12, fwd)],
          scale(col, 0.85), MAT.PLAIN);
        return;
      }
      const gable = [P(L0, top, fwd), P(L1, top, fwd), P(sc, top + rise, fwd)];
      if (Number.isFinite(spec.vent)) {
        const r = clamp(spec.vent / 2, .1, Math.min(.48, rise * .23));
        octagonalVent(W, (x, y, out) => P(x, y, fwd + out), sc, top + rise * .57, r, r, trim);
      }
      if (spec.gableSiding === true) {
        W.face(gable, wallCol, wallMat, [[0, 0], [L1 - L0, 0], [sc - L0, rise]]);
        for (const [a, peakA, b, peakB] of [[L0, top, sc, top + rise], [sc, top + rise, L1, top]]) {
          W.face([P(a, peakA - 0.08, fwd + 0.035), P(b, peakB - 0.08, fwd + 0.035),
            P(b, peakB + 0.035, fwd + 0.035), P(a, peakA + 0.035, fwd + 0.035)], trim, MAT.PLAIN);
        }
      } else if (spec.gableFill === true || vestibule) {
        // `gableFill: true` fills the gable with `gableColour` and `gableMaterial` as the
        // tied-in gable does; the beam below it keeps the porch colour. A vestibule's
        // gable defaults to its walls.
        W.face(gable, isHex(spec.gableColour) || !vestibule ? porchGableCol(spec, col) : vestibule.col,
          WALL_MAT[spec.gableMaterial] ?? (vestibule ? vestibule.mat : MAT.PLAIN),
          [[0, top - floor], [L1 - L0, top - floor], [sc - L0, top + rise - floor]]);
        W.face([P(L0, top + 0.25, fwd + 0.01), P(L0, top, fwd + 0.01), P(L1, top, fwd + 0.01), P(L1, top + 0.25, fwd + 0.01)].reverse(), col, MAT.PLAIN);
      } else {
        W.face(gable, col, MAT.PLAIN);
        W.face([P(L0, top + 0.25, fwd), P(L0, top, fwd), P(L1, top, fwd), P(L1, top + 0.25, fwd)].reverse(), col, MAT.PLAIN);
      }
      W.face([P(L0, top, fwd + 0.12), P(sc, top + rise + 0.1, fwd + 0.12), P(sc, top + rise + 0.1, 0), P(L0, top, 0)].reverse(), awningCol, roofMat, [[0, 0], [1.6, 0], [1.6, 2], [0, 2]]);
      W.face([P(sc, top + rise + 0.1, fwd + 0.12), P(L1, top, fwd + 0.12), P(L1, top, 0), P(sc, top + rise + 0.1, 0)].reverse(), scale(awningCol, 0.96), roofMat, [[0, 0], [1.6, 0], [1.6, 2], [0, 2]]);
      W.face([P(L0, top, 0), P(L1, top, 0), P(L1, top, fwd), P(L0, top, fwd)], scale(col, 0.85), MAT.PLAIN);
    } else if (roofKind === 'flat') {
      const flatCol = isHex(spec.roofColour) ? awningCol : scale(trim, 0.95);
      W.face([P(L0, top + 0.25, 0), P(L0, top + 0.25, fwd), P(L1, top + 0.25, fwd), P(L1, top + 0.25, 0)], flatCol, MAT.PLAIN);
      W.face([P(L0, top, fwd), P(L1, top, fwd), P(L1, top + 0.25, fwd), P(L0, top + 0.25, fwd)], trim, MAT.PLAIN);
      W.face([P(L0, top, 0), P(L1, top, 0), P(L1, top, fwd), P(L0, top, fwd)], scale(trim, 0.8), MAT.PLAIN);
    } else {
      const rise = Number.isFinite(spec.roofRise) ? clamp(spec.roofRise, 0.20, 2.0)
        : Math.min(0.6 + depth * 0.25, Math.max(0.2, e.top - top));
      const runIn = clamp(num(spec.roofRunIn, 0), 0, 2.8);
      const backHeight = top + rise * (1 + runIn / fwd);
      if (spec.hipped === true) {
        // `hipped: true`: the porch roof slopes down to the eave at both ends as well (a hip).
        const run = Math.min(fwd + runIn, (L1 - L0) / 2);
        const r0 = L0 + run, r1 = L1 - run;
        W.face([P(r0, backHeight, -runIn), P(r1, backHeight, -runIn), P(L1, top, fwd), P(L0, top, fwd)], awningCol, roofMat, [[run, 0], [pw - run, 0], [pw, 2], [0, 2]]);
        W.face([P(L0, top, -runIn), P(L0, top, fwd), P(r0, backHeight, -runIn)], scale(awningCol, 0.95), roofMat, [[0, 0], [2, 0], [0, 1.6]]);
        W.face([P(L1, top, fwd), P(L1, top, -runIn), P(r1, backHeight, -runIn)], scale(awningCol, 0.95), roofMat, [[0, 0], [2, 0], [0, 1.6]]);
        for (const [a, b] of [[P(L0, 0, 0), P(L0, 0, fwd)], [P(L0, 0, fwd), P(L1, 0, fwd)], [P(L1, 0, fwd), P(L1, 0, 0)]]) {
          W.wall([a[0], a[2]], [b[0], b[2]], top - 0.2, top, trim, MAT.PLAIN);
        }
        W.face([P(L0, top - 0.2, 0), P(L1, top - 0.2, 0), P(L1, top - 0.2, fwd), P(L0, top - 0.2, fwd)], scale(trim, .68), MAT.WOOD,
          [[0, 0], [pw, 0], [pw, depth], [0, depth]]);
        return;
      }
      W.face([P(L0, backHeight, -runIn), P(L1, backHeight, -runIn), P(L1, top, fwd), P(L0, top, fwd)], awningCol, roofMat, [[0, 0], [pw, 0], [pw, 2], [0, 2]]);
      W.face([P(L0, top - 0.2, fwd), P(L1, top - 0.2, fwd), P(L1, top, fwd), P(L0, top, fwd)].reverse(), trim, MAT.PLAIN);
      if (spec.soffit === true) {
        const low = top - .145;
        const rear = backHeight - .145;
        W.face([P(L0, rear, -runIn), P(L1, rear, -runIn), P(L1, low, fwd), P(L0, low, fwd)],
          scale(trim, .68), MAT.WOOD, [[0, 0], [pw, 0], [pw, depth], [0, depth]]);
        for (const s of [L0, L1]) {
          W.face([P(s, rear, -runIn), P(s, low, fwd), P(s, top, fwd), P(s, backHeight, -runIn)],
            trim, MAT.FASCIA, [[0, 0], [1, 0], [1, 1], [0, 1]]);
        }
      }
    }
  };

  const porchSpan = f => {
    const face = fitFace(f);
    const [t0, t1] = porchRange(f);
    const hit = faceSpot(face, (t0 + t1) / 2);
    if (!hit) return null;
    const { e, s } = hit;
    const len = (t1 - t0) * faceLength(face);
    const left = s - len / 2;
    const right = s + len / 2;
    let wall = { start: 0, end: e.L, edges: [{ edge: e, start: 0, end: e.L }] };
    if (f.roof === 'none' && (left < 0 || right > e.L)) {
      // Roof parts can split a straight façade into several wall spans. A low
      // landing can cross those seams, provided the wall stays continuous.
      const axisAt = (p, axis) => (p[0] - e.A[0]) * axis[0] + (p[1] - e.A[1]) * axis[1];
      const spans = wallEdges.filter(edge => faceOf(edge) === face
        && edge.n[0] * e.n[0] + edge.n[1] * e.n[1] > 0.999
        && Math.abs(axisAt(edge.A, e.n)) < 0.08 && Math.abs(axisAt(edge.B, e.n)) < 0.08)
        .map(edge => ({ edge, start: axisAt(edge.A, e.dir), end: axisAt(edge.B, e.dir) }))
        .sort((a, b) => a.start - b.start);
      const runs = [];
      for (const span of spans) {
        const tail = runs[runs.length - 1];
        if (tail && span.start <= tail.end + 0.08) {
          tail.end = Math.max(tail.end, span.end);
          tail.edges.push(span);
        } else {
          runs.push({ start: span.start, end: span.end, edges: [span] });
        }
      }
      wall = runs.find(run => run.edges.some(span => span.edge === e)) ?? wall;
    }
    return { e, left: clamp(left, wall.start, wall.end), right: clamp(right, wall.start, wall.end), len, edges: wall.edges };
  };
  for (const f of fittedLandings) {
    const span = porchSpan(f);
    if (!span) continue;
    for (const { edge, start, end } of span.edges) {
      const left = Math.max(start, span.left);
      const right = Math.min(end, span.right);
      if (right > left) markLanding(edge, left - start, right - start);
    }
  }

  // Shrubs along the front.
  if (residential && S.shrubs !== 'none' && !planting.length && !features.some(f => f.kind === 'yard-shrub')) {
    let count = 0;
    const cap = S.shrubs === 'row' ? 12 : 4;
    for (const e of wallEdges) {
      if (!e.isFront || e.garagePart || count >= cap) continue;
      const bl = [...(blockedOn.get(e) ?? []).map(([a, c]) => [a + 0.2, c - 0.2]), ...(landings.get(e) ?? [])];
      const n = S.shrubs === 'row' ? Math.floor(e.L / 1.35) : Math.min(2, Math.floor(e.L / 4));
      for (const s of spread(e.L, n, bl, 0.5, 0.6)) {
        if (count++ >= cap) break;
        const [su, sv] = [e.A[0] + e.dir[0] * s + e.n[0] * 0.75, e.A[1] + e.dir[1] * s + e.n[1] * 0.75];
        const gy = ground(...fr.toWorld(su, sv));
        const conical = S.shrubs === 'few' ? rng() < 0.4 : (count % 4 === 0);
        shrubAt(su, sv, gy, conical ? 1.3 + rng() * 0.6 : 0.8 + rng() * 0.3, 0.45 + rng() * 0.2, conical, null);
      }
    }
  }

  // Extras the notes mention.
  if (details.has('flagpole') && !planting.some((p) => p.kind === 'flagpole')) {
    const u = freeU0 + (freeU1 - freeU0) * 0.15;
    const v = (frontV(u) ?? main.v1) + 4.5;
    flagpoleAt(u, v, ground(...fr.toWorld(u, v)));
  }
  if (details.has('lamp-post') && !planting.some((p) => p.kind === 'lamp-post')) {
    const u = doorU + 2.5;
    const v = (frontV(doorU) ?? main.v1) + 3.5;
    lampAt(u, v, ground(...fr.toWorld(u, v)));
  }
  if (details.has('brick-planter')) {
    const e = doorSpots[0]?.e;
    if (e) {
      const s = doorSpots[0].s;
      const P = (along, y, out) => [e.A[0] + e.dir[0] * along + e.n[0] * out, y, e.A[1] + e.dir[1] * along + e.n[1] * out];
      const a = s + 1.2;
      const c = Math.min(e.L - 0.3, s + 4.5);
      if (c > a + 0.5) {
        W.face([P(a, gmin - 0.2, 0.9), P(c, gmin - 0.2, 0.9), P(c, floor + 0.2, 0.9), P(a, floor + 0.2, 0.9)], lin('#8a4a3a'), MAT.BRICK, [[0, 0], [c - a, 0], [c - a, 0.6], [0, 0.6]]);
        W.face([P(a, floor + 0.2, 0.9), P(c, floor + 0.2, 0.9), P(c, floor + 0.2, 0.05), P(a, floor + 0.2, 0.05)], lin('#3f5a2c'), MAT.LEAF);
      }
    }
  }
  if (details.has('cupola') && !flat) {
    const u = (main.u0 + main.u1) / 2;
    const v = (main.v0 + main.v1) / 2;
    const y = roofHeight(u, v) ?? ridgeY;
    W.box3(u - 0.6, u + 0.6, y - 0.3, y + 1.1, v - 0.6, v + 0.6, trim, MAT.PLAIN, { top: false });
    for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
      W.face([[u + p[0] * 0.75, y + 1.1, v + p[1] * 0.75], [u + q[0] * 0.75, y + 1.1, v + q[1] * 0.75], [u, y + 1.9, v]], roofCol, roofMat);
    }
  }
  if (details.has('solar') && !flat) {
    const u0 = main.u0 + (main.u1 - main.u0) * 0.25;
    const u1 = main.u0 + (main.u1 - main.u0) * 0.6;
    const v0 = main.v0 + 0.8;
    const v1 = (main.v0 + main.v1) / 2 - 0.6;
    const h0 = roofHeight((u0 + u1) / 2, v0);
    const h1 = roofHeight((u0 + u1) / 2, v1);
    if (h0 != null && h1 != null) W.face([[u0, h0 + 0.12, v0], [u1, h0 + 0.12, v0], [u1, h1 + 0.12, v1], [u0, h1 + 0.12, v1]].reverse(), [0.05, 0.4, 0.2], MAT.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }

  // ---------- explicit features from a photo fit ----------
  const placed = new Map();
  const occupy = (e, s0, s1, y0, y1, label) => {
    if (!placed.has(e)) placed.set(e, []);
    for (const o2 of placed.get(e)) {
      if (s0 < o2.s1 - 0.02 && s1 > o2.s0 + 0.02 && y0 < o2.y1 - 0.02 && y1 > o2.y0 + 0.02) { warnings.push(`${label} overlaps ${o2.label}`); break; }
    }
    placed.get(e).push({ s0, s1, y0, y1, label });
  };
  const PE = (e) => (along, y, out) => [e.A[0] + e.dir[0] * along + e.n[0] * out, y, e.A[1] + e.dir[1] * along + e.n[1] * out];
  // Use the same elbows and bent kick-outs as the surveyed houses. Only
  // attach to an unobstructed corner under an actual low roof edge.
  if (guttered && lean < 2 && !features.some(f => f.kind === 'downspout')) {
    let left = 2;
    const faces = lot & 4 ? ['front', 'back', 'left', 'right'] : ['back', 'front', 'right', 'left'];
    for (const [i, face] of faces.entries()) {
      const width = faceLength(face);
      if (!left || width < 4 || (porchLine && face === 'front')) continue;
      const u = (lot >>> (7 + i)) & 1 ? .21/width : 1-.21/width;
      const hit = faceSpot(face,u);
      if (!hit || hit.e.L < 2 || (blockedOn.get(hit.e) ?? []).some(([a,c])=>hit.s>a-.07 && hit.s<c+.07)) continue;
      if ((landings.get(hit.e) ?? []).some(([a,c])=>hit.s>a-.1 && hit.s<c+.1)) continue;
      if (features.some(f => f.kind !== 'downspout' && fitFace(f) === face && Number.isFinite(f.u)
        && Math.abs(f.u - u) * width < num(f.w, 1) / 2 + .2)) continue;
      const roofAt = d => { const [x,,z] = PE(hit.e)(hit.s,0,-d); return [roofHeight(x,z), ground(...fr.toWorld(x,z))]; };
      const [roof, grade] = roofAt(.04), [inner] = roofAt(.24);
      if (roof == null || inner == null || inner - roof < .02 || Math.abs(roof - hit.e.top) > .26 || roof - grade < 1.8) continue;
      features.push({kind:'downspout',face,u});
      left--;
    }
  }
  /** A hose bib low on a side wall, a dryer hood by it on some, and the plumbing vent through the back roof. */
  function plumbing() {
    const dark = lin('#3d3b38'), brass = lin('#9a7b45'), side = lot & 64 ? 'left' : 'right';
    const e = wallEdges.filter(x => !x.garagePart && x.L > 3 && faceOf(x) === side).sort((p, q) => q.L - p.L)[0];
    const free = (s, y0, y1, half) => !(blockedOn.get(e) ?? []).some(([p, q]) => s + half > p && s - half < q)
      && !(landings.get(e) ?? []).some(([p, q]) => s + half > p && s - half < q)
      && !(placed.get(e) ?? []).some(o => s + half > o.s0 && s - half < o.s1 && y1 > o.y0 && y0 < o.y1);
    if (e) {
      const P = PE(e), box = (s, y, half, high, out, colour, slope = 0) => {
        W.face([P(s - half, y, out + slope), P(s + half, y, out + slope), P(s + half, y + high, out), P(s - half, y + high, out)], colour, MAT.PLAIN);
        for (const k of [-half, half]) W.face([P(s + k, y, 0), P(s + k, y, out + slope), P(s + k, y + high, out), P(s + k, y + high, 0)], scale(colour, 0.75), MAT.PLAIN);
        W.face([P(s - half, y + high, 0), P(s - half, y + high, out), P(s + half, y + high, out), P(s + half, y + high, 0)], colour, MAT.PLAIN);
      };
      const at = [e.L * 0.31, e.L * 0.57, e.L * 0.8].filter(s => {
        const [x, , z] = P(s, 0, 0.1), y = ground(...fr.toWorld(x, z));
        return y + 0.7 < floor + 0.62 && free(s, y + 0.3, floor + 0.62, 0.2);
      });
      if (at.length) {
        const s = at[0], [x, , z] = P(s, 0, 0.1), y = Math.max(ground(...fr.toWorld(x, z)) + 0.36, floor - raised + 0.12);
        box(s, y, 0.014, 0.05, 0.075, brass, 0.02);
        W.face([P(s - 0.032, y + 0.066, 0.062), P(s + 0.032, y + 0.066, 0.062), P(s + 0.032, y + 0.072, 0.1), P(s - 0.032, y + 0.072, 0.1)], lin('#8d3a2b'), MAT.PLAIN);
      }
      if (at.length > 1 && lot & 128) box(at[1], floor - raised + 0.34, 0.085, 0.14, 0.03, scale(trim, 0.92), 0.05);
    }
    if (flat || !main) return;
    // Two-inch cast iron or PVC with a flashing cone, behind the ridge.
    const u = main.u0 + (main.u1 - main.u0) * (lot & 256 ? 0.36 : 0.63), v = main.v0 + (main.v1 - main.v0) * 0.3;
    const y = roofHeight(u, v), up = roofHeight(u, v - 0.3);
    if (y == null || up == null || Math.abs(y - up) > 0.5) return;
    const r = 0.036, col = lot & 512 ? lin('#d9d7d0') : dark, top = Math.min(y + 0.32, roofHeight(u, (main.v0 + main.v1) / 2) ?? y);
    if (top < y + 0.16) return;
    W.box3(u - r, u + r, y - 0.05, top, v - r, v + r, col, MAT.PLAIN);
  }

  // Where the roof meets a wall: its height there, its rise a metre inwards, and how far outside the roof's own
  // walls the mapped outline stands, up to a metre. Null when no roof is found that close.
  const roofLine = (e, s) => {
    const at = d => { const [u, , v] = PE(e)(s, 0, -d); return roofHeight(u, v); };
    for (let gap = 0; gap <= 1; gap += 0.1) {
      const low = at(gap + 0.02), high = at(gap + 0.22);
      if (low !== null && high !== null) return { y: low - (high - low) * 5 * gap, rise: (high - low) * 5, gap };
    }
    return null;
  };
  // How tall the head casing over an opening centred at s can be before it would come out through the eave: the
  // roof has already dropped a little where the casing's face stands.
  const headRoom = (e, s, top, width, proud) => {
    const roofs = [s - 0.5, s + 0.5].map(at => roofLine(e, at)).filter(r => r && r.rise > 0.05 && r.y > top - 0.5);
    return clamp(Math.min(e.top, ...roofs.map(r => r.y - r.rise * (r.gap + proud))) - top - 0.01, 0.015, width);
  };
  let patioReach = 0;
  features.forEach((f, i) => {
    if (f.kind === 'awning' || f.kind === 'clerestory' || f.kind === 'site-wall' || f.kind === 'board-fence' || f.kind === 'yard-playset'
      || f.kind === 'boat-trailer' || f.kind === 'travel-trailer' || f.kind === 'motorhome' || f.kind === 'yard-carport' || f.kind === 'yard-bin' || f.kind === 'street-yard' || f.kind === 'yard-grate' || f.kind === 'yard-floodlight' || f.kind === 'yard-ac' || f.kind === 'yard-cross'
      || f.kind === 'topiary-planter' || f.kind === 'yard-shrub' || f.kind === 'deck-chair' || f.kind === 'patio-table'
        || (f.kind === 'cladding' && f.fullHeight === true && f.face === 'front')) return;
    const face = fitFace(f);
    const label = `${f.kind ?? 'feature'} #${i} (${face})`;
    if (renderedRecesses.has(f)) return;
    if (garageRecesses.includes(f)) warnings.push(`${label} could not form a surveyed recess`);
    if (f.kind === 'window' || f.kind === 'door' || f.kind === 'garage-door') {
      const spot = faceSpot(face, clamp(num(f.u, 0.5), 0, 1), f.wallAt);
      if (!spot) { warnings.push(`${label} is off the face`); return; }
      const { e, s } = spot;
      const P = PE(e);
      if (f.kind === 'window') {
        const w = clamp(num(f.w, 1.0), 0.3, 8);
        let h = clamp(num(f.h, 1.3), 0.3, 4);
        let y = num(f.y, 0.9);
        if ((f.storey ?? 0) > 0 && y < storeyH - 0.3) y += f.storey * storeyH;
        // The head casing fits under the eave: a window drawn a little too high comes down to it.
        const eaves = [s - w / 2, s + w / 2].map(at => roofLine(e, at)).filter(r => r && r.rise > 0.05 && r.y > floor + y + h * 0.6);
        const over = f.gable === true || f.style === 'bay' || fit?.partsFromRoof ? 0
          : floor + y + h + 0.075 - Math.min(e.top, ...eaves.map(r => r.y - 0.02));
        const down = clamp(over, 0, Math.min(0.3, Math.max(0, y - 0.45)));
        const y0 = floor + y - down;
        if (over > down) h = Math.max(h * 0.6, h - (over - down));
        if (s - w / 2 < -0.05 || s + w / 2 > e.L + 0.05) warnings.push(`${label} runs off the end of its wall`);
        const openingTop = f.gable === true ? Math.min(...[s - w / 2, s + w / 2].map(at =>
          gableRoofAt(P, at, 0.08) ?? e.top)) - 0.08 : e.top;
        const segmentRise = f.style === 'arched' && Number.isFinite(f.archRise) ? clamp(f.archRise, .06, w / 2) : 0;
        const archRise = f.style === 'pointed-arch' ? (w / 2 + 0.07) * Math.sqrt(3) : segmentRise;
        if (y0 + h + archRise > openingTop + 0.05) warnings.push(`${label} is above ${f.gable === true ? 'its gable' : 'the eaves'}`);
        occupy(e, s - w / 2, s + w / 2, y0, y0 + h + archRise, label);
        if (f.style === 'bay') { bayWindow(e, s, Math.max(w, 1.6), y0, y0 + h); return; }
        if (f.style === 'round-louvre') {
          const radius = Math.min(w, h) / 2;
          const middle = y0 + radius;
          const ring = (r, out) => Array.from({ length: 20 }, (_, i) => {
            const angle = i * Math.PI / 10;
            return P(s + Math.cos(angle) * r, middle + Math.sin(angle) * r, out);
          });
          W.face(ring(radius, 0.045), trim, MAT.PLAIN);
          W.face(ring(radius * 0.86, 0.051), scale(trim, 0.77), MAT.PLAIN);
          for (let i = -3; i <= 3; i++) {
            const off = i * radius * 0.235;
            const half = Math.sqrt((radius * 0.84) ** 2 - off ** 2);
            const y = middle + off;
            W.face([P(s - half, y - 0.016, 0.057), P(s + half, y - 0.016, 0.057),
              P(s + half, y + 0.012, 0.057), P(s - half, y + 0.012, 0.057)], scale(trim, 0.46), MAT.PLAIN);
          }
          return;
        }
        const glaze = rng();
        const panes = Array.isArray(f.panes) && f.panes.length === 2 && f.panes.every(Number.isInteger) ? f.panes : null;
        const sashRows = f.style === 'double-hung' ? 0.2 : 0;
        const tint = panes ? [clamp(panes[0], 1, 8) / 10, clamp(panes[1], 1, 8) / 10, glaze] :
          f.style === 'picture-group' ? [1, 0, glaze] :
          f.layout === 'triple-vertical' ? [0.3, sashRows, glaze] : f.layout === 'double-vertical' ? [0.2, sashRows, glaze] :
          f.style === 'double-hung' ? [0.1, 0.2, glaze] : f.style === 'picture' ? [0, 0, glaze] : [0.2, 0.2, glaze];
        const arched = f.style === 'pointed-arch' ? 'pointed' : f.style === 'arched';
        // `casingColour` paints the surround and sill apart from the `frame` (sash) colour.
        windowAt(W, e.A, e.n, s, y0, w, h, { dir: e.dir, frame: f.frame && isHex(f.frame) ? lin(f.frame) : trim,
          ...(isHex(f.casingColour) ? { casing: lin(f.casingColour) } : {}),
          glassTint: tint, shutters: isHex(f.shutters) ? lin(f.shutters) : null, arched, casingWidth: f.casingWidth,
          front: face === 'front', wall: f.gable === true ? null : wallAt(e, y0),
          archRise: segmentRise, lowerSash: f.style === 'arched' && f.layout === 'arched-over-three' });
        if (isHex(f.boarded)) {
          const paint = lin(f.boarded);
          const sheet = (a,b,y1,y2,d,c) => W.face([P(s+a,y1,d),P(s+b,y1,d),
            P(s+b,y2,d),P(s+a,y2,d)],c,MAT.WOOD,[[0,0],[b-a,0],[b-a,y2-y1],[0,y2-y1]]);
          sheet(-w/2,w/2,y0,y0+h,.121,paint);
          for (const u of [-.47,.47]) sheet(u*w-.022,u*w+.022,y0,y0+h,.129,scale(paint,.84));
          if (w>1.5) sheet(-.019,.019,y0,y0+h,.129,scale(paint,.74));
        }
        if (f.awning && typeof f.awning === 'object') {
          const reach = windowAwning(W, P, s, y0 + h + archRise, w, f.awning, trim);
          if (y0 + h + archRise + 0.2 > e.top + 0.05) warnings.push(`${label} awning is above the eaves`);
          awningReach = Math.max(awningReach, reach);
        }
      } else if (f.kind === 'door') {
        const dbl = !!f.double;
        const w = fittedDoorWidth(f);
        const h = clamp(num(f.h, 2.05), 1.6, 3.2);
        const arched = f.style === 'round-arch';
        const casing = arched ? 0.17 : 0.1;
        const entryLevel = raised ? floor - 0.6 : floor;
        const baseY = Number.isFinite(f.floorOffset)
          ? clamp(entryLevel + f.floorOffset, base, Math.max(base, e.top - h - casing)) : entryLevel;
        const elevation = clamp(num(f.elevation, 0), 0, Math.max(0, e.top - baseY - h - casing - 0.01));
        const dy = baseY + elevation;
        const col = isHex(f.colour) ? lin(f.colour) : doorCol;
        const archBorder = arched ? casing : 0;
        const frameWidth = w / 2 + archBorder;
        const width = frameWidth + (!arched && f.sidelights ? 0.5 : 0);
        if (s - frameWidth < -0.05 || s + frameWidth > e.L + 0.05) warnings.push(`${label} runs off the end of its wall`);
        if (arched && dy + h + casing > e.top + 0.05) warnings.push(`${label} is above the eaves`);
        occupy(e, s - width, s + width, dy, dy + h + archBorder, label);
        if (arched) {
          roundArchDoor(W, P, s, dy, w, h, col, isHex(f.archColour) ? lin(f.archColour) : trim, casing);
        } else {
          openingCasing(W, P, s - w / 2, s + w / 2, dy, dy + h, 0.1, DOOR_CASING, DOOR_LEAF, trim, MAT.PLAIN, headRoom(e, s, dy + h, 0.1, DOOR_CASING));
          const D = setBack(P, 0.04 - DOOR_LEAF);
          const leaves = dbl ? 2 : 1;
          const panel = f.glazedPanel && typeof f.glazedPanel === 'object' ? f.glazedPanel : null;
          if (f.glass && !panel) W.face([D(s - w / 2, dy, 0.04), D(s + w / 2, dy, 0.04), D(s + w / 2, dy + h, 0.04), D(s - w / 2, dy + h, 0.04)], [leaves / 10, 0.1, 0.4], MAT.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
          else W.face([D(s - w / 2, dy, 0.04), D(s + w / 2, dy, 0.04), D(s + w / 2, dy + h, 0.04), D(s - w / 2, dy + h, 0.04)], col, MAT.DOOR, [[0, 0], [leaves, 0], [leaves, 1], [0, 1]]);
          if (panel) {
            const leaf = w / leaves;
            const half = leaf / 2 - clamp(num(panel.stile, 0.125), 0.075, leaf * 0.30);
            const bottom = dy + clamp(num(panel.sill, 0.19), 0.08, h * 0.45);
            const top = dy + h - clamp(num(panel.head, 0.10), 0.06, 0.22);
            const leafTrim = isHex(panel.frame) ? lin(panel.frame) : scale(col, 1.38);
            const plateColour = isHex(panel.hardware) ? lin(panel.hardware) : lin('#a38e6c');
            const latchColour = isHex(panel.hardware) ? scale(plateColour, 1.25) : lin('#c5ab7e');
            for (let i = 0; i < leaves; i++) {
              const centre = s + leaf * (i + 0.5 - leaves / 2);
              const face = (width, low, high, depth) => [
                D(centre - width, low, depth), D(centre + width, low, depth),
                D(centre + width, high, depth), D(centre - width, high, depth),
              ];
              W.face(face(half + 0.025, bottom - 0.023, top + 0.024, 0.05), leafTrim, MAT.PLAIN);
              W.face(face(half, bottom, top, 0.059), [0, 0, clamp(num(panel.tint, 0.54), 0, 1)], MAT.GLASS,
                [[0, 0], [1, 0], [1, 1], [0, 1]]);
              if (panel.scrolls) {
                const mid = dy+.85;
                W.face(face(half,mid-.042,mid+.042,.078),leafTrim,MAT.PLAIN);
                const curl = (side,t,r) => {
                  const angle = t*2.22*Math.PI;
                  return D(centre+side*(half*.51+Math.sin(angle)*r),mid-.25+Math.cos(angle)*r,.081);
                };
                for (const side of [-1,1]) for (let n=0;n<16;n++) {
                  const a=n/16, b=(n+1)/16, r=.213-a*.16, q=.213-b*.16;
                  W.face([curl(side,a,r),curl(side,b,q),curl(side,b,q+.018),curl(side,a,r+.018)],leafTrim,MAT.PLAIN);
                }
              }
              const sign = i === 0 ? 1 : -1;
              const plate = centre + sign * (leaf / 2 - 0.062);
              const latch = (n, y, out) => D(plate + sign * n, dy + y, out);
              W.face([latch(-0.018, 0.88, 0.052), latch(0.018, 0.88, 0.052),
                latch(0.018, 1.14, 0.052), latch(-0.018, 1.14, 0.052)], plateColour, MAT.PLAIN);
              W.face([latch(-0.058, 1.012, 0.088), latch(0.018, 1.012, 0.088),
                latch(0.018, 1.042, 0.088), latch(-0.058, 1.042, 0.088)], latchColour, MAT.PLAIN);
            }
          }
          if (!panel && !f.glass && !dbl && Number.isInteger(f.lites) && f.lites >= 1 && f.lites <= 4) {
            const half = w * 0.23;
            const interval = (h * 0.68) / f.lites;
            for (let i = 0; i < f.lites; i++) {
              const low = dy + h * 0.16 + (i + 0.14) * interval;
              const high = low + interval * 0.7;
              W.face([D(s - half, low, 0.05), D(s + half, low, 0.05), D(s + half, high, 0.05), D(s - half, high, 0.05)],
                [0, 0, 0.54], MAT.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
            }
          }
          if (f.sidelights) {
            for (const [a, c] of [[s - w / 2 - 0.5, s - w / 2 - 0.15], [s + w / 2 + 0.15, s + w / 2 + 0.5]]) {
              sidelight(W, P, a, c, dy, dy + h, trim, glassTint(k++));
            }
          }
        }
        if (f.gableHood === true) {
          const over = w / 2 + 0.48;
          const eave = dy + h + 0.08;
          const peak = eave + over * 0.9;
          const out = 0.36;
          for (const [edge, side] of [[s - over, -1], [s + over, 1]]) {
            const roof = [P(edge, eave, out), P(s, peak, out), P(s, peak, 0), P(edge, eave, 0)];
            const fascia = [P(edge, eave, out), P(s, peak, out), P(s, peak - 0.12, out), P(edge, eave - 0.12, out)];
            W.face(side < 0 ? roof.reverse() : roof, roofCol, roofMat);
            W.face(side > 0 ? fascia.reverse() : fascia, trim, MAT.PLAIN);
          }
        }
        // Steps down to the ground unless a porch feature covers this door.
        const covered = f.coveredByPorch === true || porchCovers(face, num(f.u, 0.5));
        const gd = groundUnder(P, s, FITTED_ENTRY_LANDING_DEPTH);
        if (!elevation && !covered && dy - gd > 0.12) {
          const d = FITTED_ENTRY_LANDING_DEPTH;
          slab(P, s - w / 2 - 0.4, s + w / 2 + 0.4, -footingInset, d, dy);
          steps(P, s, w + 0.6, dy, d);
        }
      } else {
        const w = fittedGarageWidth(f);
        const h = fittedGarageHeight(f);
        const gd = ground(...((p) => fr.toWorld(p[0], p[2]))(P(s, 0, 0.8)));
        const minFloor = e.localFloor ?? floor - raised;
        const maxFloor = e.localFloor ?? floor;
        const surveyedSill = Number.isFinite(f.sill) && Math.abs(f.sill - gd) <= 0.5;
        const fy = surveyedSill ? f.sill : clamp(gd + 0.05, minFloor - 1.5, maxFloor);
        if (s - w / 2 < -0.05 || s + w / 2 > e.L + 0.05) warnings.push(`${label} runs off the end of its wall`);
        if (fy + h > e.top + 0.05) warnings.push(`${label} is above the eaves`);
        occupy(e, s - w / 2, s + w / 2, fy, fy + h, label);
        openingCasing(W, P, s - w / 2, s + w / 2, fy, fy + h, 0.12, GARAGE_CASING, GARAGE_LEAF, trim, MAT.PLAIN, headRoom(e, s, fy + h, 0.12, GARAGE_CASING));
        garageLeaf(W, setBack(P, 0.04 - GARAGE_LEAF), s, fy, w, h, isHex(f.colour) ? lin(f.colour) : garageCol,
          f, details.has('garage-windows'));
      }
    } else if (f.kind === 'gable-vent') {
      const hit = faceSpot(face, clamp(num(f.u, 0.5), 0, 1), f.wallAt);
      if (!hit) { warnings.push(`${label} is off the face`); return; }
      const { e, s } = hit;
      const P = PE(e);
      const y = floor + num(f.y, 3.4);
      // `shape: 'rect'` draws a rectangular louvred vent, which may be a little wider;
      // `shape: 'round'` a circular (or, with unequal w and h, oval) louvred vent.
      const rect = f.shape === 'rect';
      const width = clamp(num(f.w, 0.62), 0.25, rect ? 1.4 : 1) / 2;
      const height = clamp(num(f.h, width * 2), 0.25, 1) / 2;
      if (y + height > (gableRoofAt(P, s, 0.09) ?? e.top) - 0.045) {
        warnings.push(`${label} is above the gable`); return;
      }
      const rim = isHex(f.colour) ? lin(f.colour) : trim;
      if (rect) {
        // Both upper corners must sit under the roof line.
        for (const side of [-1, 1]) {
          if (y + height > (gableRoofAt(P, s + side * width, 0.09) ?? e.top) - 0.03) { warnings.push(`${label} is above the gable`); return; }
        }
        rectVent(W, P, s, y, width, height, rim);
      } else if (f.shape === 'round') {
        roundVent(W, P, s, y, width, height, rim);
      } else {
        octagonalVent(W, P, s, y, width, height, rim);
      }
    } else if (f.kind === 'site-stairs') {
      const point = xy => Array.isArray(xy) && xy.length === 2 && xy.every(Number.isFinite);
      if (!point(f.foot) || !point(f.landing)) { warnings.push(`${label} has invalid endpoints`); return; }
      const [u, v] = fr.toLocal(...f.landing);
      const [u1, v1] = fr.toLocal(...f.foot);
      const run = Math.hypot(u1 - u, v1 - v);
      let bottom = num(f.bottom, ground(...f.foot));
      let top = num(f.top, ground(...f.landing));
      if (run < 0.75 || run > 12 || top <= bottom || top - bottom > 3) {
        warnings.push(`${label} has an invalid rise or run`); return;
      }
      const alongU = (u1 - u) / run;
      const alongV = (v1 - v) / run;
      const P = (cross, y, along) => [u + alongU * along + alongV * cross, y, v + alongV * along - alongU * cross];
      const half = clamp(num(f.width, 1.15), 0.75, 2.5) / 2;
      const count = clamp(Math.ceil((top - bottom) / 0.18), 2, 16);
      const rise = (top - bottom) / count;
      // A lawn can slope across a stair run. Keep the risers equal and lift
      // the inferred flight just enough to expose the uphill tread corners.
      if (f.handrail && f.top == null && f.bottom == null) {
        let lift = 0;
        for (let i = 0; i < count; i++) {
          const d = run * i / count;
          lift = Math.max(lift, Math.max(groundUnder(P, -half, d), groundUnder(P, half, d)) + .042 - (top - i * rise));
        }
        top += Math.min(.14, lift);
        bottom += Math.min(.14, lift);
      }
      // A timber platform can run back over the adjoining flat roof.
      // Build it in the stair frame so a low garage eave cannot clamp the
      // landing below the upper door. Leave the stair mouth clear.
      if (f.roofLanding) {
        const deck = f.roofLanding;
        const wood = isHex(deck.colour) ? lin(deck.colour) : lin('#957d62');
        const back = -clamp(num(deck.depth, 2), 1, 6);
        const inner = half + clamp(num(deck.overRoof, 1), .5, 5);
        slab(P,-half,inner,back,0,top,wood);
        const edge = (x0,z0,x1,z1) => {
          const length = Math.hypot(x1-x0,z1-z0);
          const bays = Math.ceil(length / 1.65);
          for (let i=0; i<=bays; i++) {
            const t = i/bays;
            column(P(x0+(x1-x0)*t,0,z0+(z1-z0)*t), top-.02, top+.96, .049, wood);
          }
          for (const h of [.18,.62,.93]) {
            const a = P(x0,top+h,z0), b = P(x1,top+h,z1);
            W.wall([a[0],a[2]], [b[0],b[2]], top+h-.031, top+h+.031, wood, MAT.PLAIN);
          }
        };
        edge(inner,back+.05,-half+.05,back+.05);
        edge(-half+.05,back+.05,-half+.05,0);
        edge(inner,-.05,half-.05,-.05);
        const anchor = P(-half,top,back);
        awningReach = Math.max(awningReach, umin-anchor[0], anchor[0]-umax, vmin-anchor[2], anchor[2]-vmax);
      }
      for (let i = 0; i < count; i++) {
        slab(P, -half, half, run * i / count, run * (i + 1) / count, top - i * rise);
      }
      awningReach = Math.max(awningReach, umin - u1 + half, u1 - umax + half, vmin - v1 + half, v1 - vmax + half);
      if (isHex(f.handrail)) {
        const col = lin(f.handrail);
        for (const side of [-half + .05, half - .05]) {
          for (const t of [.04, .5, .96]) {
            const [x, , z] = P(side, 0, t * run);
            const y = top + t * (bottom - top);
            W.box3(x - .022, x + .022, y, y + .89, z - .022, z + .022, col, MAT.PLAIN);
          }
          W.face([P(side, top + .84, 0), P(side, bottom + .84, run),
            P(side, bottom + .89, run), P(side, top + .89, 0)], col, MAT.PLAIN);
          W.face([P(side - .024, top + .89, 0), P(side - .024, bottom + .89, run),
            P(side + .024, bottom + .89, run), P(side + .024, top + .89, 0)], col, MAT.PLAIN);
        }
      }
    } else if (f.kind === 'service-meter') {
      const hit = faceSpot(face, clamp(num(f.u, .5), 0, 1), f.wallAt);
      if (!hit || hit.s < .18 || hit.s > hit.e.L - .18) {
        warnings.push(`${label} is off the face`); return;
      }
      const P = PE(hit.e);
      const [x,,z] = P(hit.s, 0, .12);
      const grade = ground(...fr.toWorld(x,z));
      if (grade + 1.87 > hit.e.top) {
        warnings.push(`${label} is above the eaves`); return;
      }
      occupy(hit.e, hit.s - .15, hit.s + .15, grade, grade + 1.66, label);
      meter(W, P, hit.s, grade, MAT);
    } else if (f.kind === 'lantern' || f.kind === 'wall-light') { // 'wall-light': the name the first photo fits used
      const hit = faceSpot(face, clamp(num(f.u, .5), 0, 1), f.wallAt);
      const y = floor + num(f.y, 1.65);
      if (!hit || hit.s < .11 || hit.s > hit.e.L - .11 || y + .23 > hit.e.top) {
        warnings.push(`${label} is off the face`); return;
      }
      occupy(hit.e, hit.s - .10, hit.s + .10, y - .12, y + .23, label);
      lantern(W, PE(hit.e), hit.s, y);
    } else if (f.kind === 'wall-floodlights') {
      const spot = faceSpot(face, clamp(num(f.u, 0.5), 0, 1), f.wallAt);
      if (!spot) { warnings.push(`${label} is off the face`); return; }
      const { e, s } = spot;
      const P = PE(e);
      const y = clamp(floor + num(f.y, 2.25), floor + 1.65, e.top - 0.15);
      const mount = lin('#7d7667'), metal = lin('#a5a49c'), lens = lin('#d4d7cc');
      W.face([P(s - 0.255, y - 0.04, 0.025), P(s + 0.255, y - 0.04, 0.025),
        P(s + 0.255, y + 0.07, 0.025), P(s - 0.255, y + 0.07, 0.025)], mount, MAT.PLAIN);
      const segments = 8;
      for (const [offset, drop] of [[-0.23, 0.024], [0, -0.045], [0.23, 0.016]]) {
        const ring = (r, out, rise) => Array.from({ length: segments }, (_, i) => {
          const t = i * Math.PI * 2 / segments;
          return P(s + offset + r * Math.cos(t), y + drop + rise + r * Math.sin(t), out);
        });
        const back = ring(0.039, 0.035, 0.04), front = ring(0.080, 0.144, 0), glass = ring(0.061, 0.149, 0);
        for (let i = 0; i < front.length; i++) {
          const j = (i + 1) % front.length;
          W.face([back[i], back[j], front[j], front[i]], mount, MAT.PLAIN);
          W.face([front[i], front[j], glass[j], glass[i]], metal, MAT.PLAIN);
        }
        W.face(glass, lens, MAT.PLAIN);
      }
    } else if (f.kind === 'downspout') {
      const hit = faceSpot(face, clamp(num(f.u, 0.5), 0, 1), f.wallAt);
      if (!hit) { warnings.push(`${label} is off the face`); return; }
      const { e, s } = hit;
      const P = PE(e);
      const line = roofLine(e, s);
      // Up to the outlet in the bottom of the gutter, or just behind a plain fascia.
      const slope = line ? -line.rise : 0;
      const gutter = guttered && slope < -0.05;
      const eave = Math.max(0, o - (line?.gap ?? 0));
      const reach = Math.max(0.08, gutter ? eave + 0.042 : eave - 0.03);
      const head = (line?.y ?? e.top) + slope * ((gutter ? eave : reach) + 0.02) - (gutter ? 0.098 : 0.14);
      const toe = groundUnder(P, s, 0.22);
      if (head < toe + 0.75) { warnings.push(`${label} has insufficient clearance`); return; }
      const colour = isHex(f.colour) ? lin(f.colour) : trim;
      const half = 0.037;
      // The straight run sits flush against the wall. Only the elbows need a back face.
      const profile = [[toe + 0.13, 0.24], [toe + 0.29, half], [head - 0.24, half], [head, reach]];
      const rings = profile.map(([y, out]) => [[-half, -half], [-half, half], [half, half], [half, -half]]
        .map(([across, depth]) => P(s + across, y, out + depth)));
      for (let i = 1; i < rings.length; i++) {
        for (let j = 0; j < 4; j++) {
          const k = (j + 1) % 4;
          if (i === 2 && j === 3) continue;
          W.face([rings[i - 1][j], rings[i - 1][k], rings[i][k], rings[i][j]], colour, MAT.PLAIN);
        }
      }
      W.face(rings[0], scale(colour, 0.67), MAT.PLAIN);
    } else if (f.kind === 'dormer') {
      if (flat) { warnings.push(`${label}: flat roof has no slope`); return; }
      const measured = Array.isArray(f.pos) && f.pos.length === 2 && f.pos.every(Number.isFinite) ? fr.toLocal(...f.pos) : null;
      const side = face === 'right' ? 1 : face === 'left' ? -1 : 0;
      if (side && !measured) { warnings.push(`${label}: side dormer needs a surveyed position`); return; }
      const t = clamp(num(f.u, 0.5), 0, 1);
      const u = side ? -side * measured[1] : measured ? measured[0] :
        face === 'front' ? bu0 + t * (bu1 - bu0) : bu1 - t * (bu1 - bu0);
      const options = measured ? { ...f, frontV: side ? side * measured[0] : measured[1] } : f;
      const ok = dormer(u, clamp(num(f.w, 1.5), 0.8, 6), ['gable', 'shed', 'arched', 'hip'].includes(f.style) ? f.style : 'gable',
        face === 'back' ? -1 : 1, options, side);
      if (!ok) warnings.push(`${label} is not over the roof`);
    } else if (f.kind === 'porch' || f.kind === 'balcony') {
      const balcony = f.kind === 'balcony';
      if (!balcony && f.roof === 'main') {
        if ((f !== coveredPorch && !hasRoofOutline) || fullPorchBuilt || !f.surveyedSupports) return;
        const span = porchSpan(f);
        if (span && span.right - span.left > 1) {
          const colour = isHex(f.colour) ? lin(f.colour) : postCol;
          porchOn(span.e, span.left, span.right, fittedPorchDepth(f), 'none', f.columns, colour, f);
        }
        return;
      }
      const span = porchSpan(f);
      if (!span) { warnings.push(`${label} is off the face`); return; }
      if (span.right - span.left < span.len - 0.3) warnings.push(`${label} is wider than its wall`);
      const roof = balcony ? 'none' : ['shed', 'gable', 'flat', 'none'].includes(f.roof) ? f.roof : 'shed';
      const colour = isHex(f.colour) ? lin(f.colour) : postCol;
      porchOn(span.e, span.left, span.right, fittedPorchDepth(f), roof, balcony ? 0 : f.columns, colour, f);
    } else if (f.kind === 'gazebo') {
      const at = f.c;
      if (!Array.isArray(at) || at.length !== 2 || !at.every(Number.isFinite)) {
        warnings.push(`${label} has no mapped centre`);
        return;
      }
      const [u, v] = fr.toLocal(...at);
      const radius = clamp(num(f.radius, 1.95), 1.2, 3);
      const deck = ground(...at) + 0.16;
      const eave = deck + clamp(num(f.eave, 2.15), 1.7, 3.2);
      const peak = eave + clamp(num(f.rise, 1.05), 0.4, 2);
      const wood = lin(f.deckColour, '#84765e');
      const posts = lin(f.colour, '#d9d4c3');
      const shingles = lin(f.roofColour, '#6d635b');
      const ring = r => Array.from({ length: 8 }, (_, i) => {
        const angle = Math.PI * (i + 0.5) / 4;
        return [u + r * Math.cos(angle), v + r * Math.sin(angle)];
      });
      const edge = ring(radius - 0.15);
      const roof = ring(radius);
      W.face(edge.map(([x, z]) => [x, deck, z]).reverse(), wood, MAT.WOOD, [...edge].reverse());
      for (let i = 0; i < 8; i++) {
        const next = (i + 1) % 8;
        const [x, z] = edge[i];
        const [ax, az] = roof[i];
        const [bx, bz] = roof[next];
        const foot = Math.min(deck - 0.04, ground(...fr.toWorld(x, z)) - 0.04);
        W.box3(x - 0.055, x + 0.055, foot, eave, z - 0.055, z + 0.055, posts, MAT.PLAIN, { top: false });
        W.wall(edge[next], edge[i], deck - 0.16, deck, wood, MAT.WOOD);
        W.wall(roof[next], roof[i], eave - 0.15, eave, posts, MAT.PLAIN);
        W.face([[bx, eave, bz], [ax, eave, az], [u, peak, v]], shingles, MAT.SHINGLE,
          [[0, 0], [radius * 0.765, 0], [radius * 0.3825, radius]]);
        patioReach = Math.max(patioReach, umin - ax, ax - umax, vmin - az, az - vmax);
      }
    } else if (f.kind === 'skylight') {
      const point = f.pos;
      if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite)) {
        warnings.push(`${label}: no roof position`);
        return;
      }
      const hw = clamp(num(f.w, 0.56), 0.3, 1.4) / 2;
      const hd = clamp(num(f.d, 0.60), 0.3, 1.8) / 2;
      const uv = [[0, 0], [0, 1], [1, 1], [1, 0]];
      // Rotation of the pane on the map. This keeps its sill level
      // even on steep, oblique roof planes.
      const rotation = num(f.rotation, 0);
      const ca = Math.cos(rotation), sa = Math.sin(rotation);
      const panel = (inset, lift) => [[-hw + inset, -hd + inset], [-hw + inset, hd - inset],
        [hw - inset, hd - inset], [hw - inset, -hd + inset]].map(([x, z]) => {
        const [u, v] = fr.toLocal(point[0] + x * ca - z * sa, point[1] + x * sa + z * ca);
        const y = roofHeight(u, v);
        return [u, Number.isFinite(y) ? y + lift : null, v];
      });
      const surround = panel(0, 0.075);
      if (surround.some(p => p[1] == null)) { warnings.push(`${label}: off its roof slope`); return; }
      W.face(surround, lin('#3f4241'), MAT.PLAIN, uv);
      W.face(panel(0.044, 0.086), lin('#aaa9a0'), MAT.PLAIN, uv);
      W.face(panel(0.075, 0.096), [0, 0, 0.37], MAT.GLASS, uv);
    } else if (f.kind === 'chimney') {
      if (f.pos != null) {
        if (!measuredChimney(W, f, roofs, true)) warnings.push(`${label} is not over the roof`);
        return;
      }
      const mat = WALL_MAT[f.material] ?? MAT.BRICK;
      const col = isHex(f.colour) ? lin(f.colour) : f.material === 'stone' ? lin('#9a8f80') : lin('#8a4a3a');
      const top = Number.isFinite(f.height) && Number.isFinite(f.datum) ? f.datum + f.height : ridgeY + 0.8;
      const at = f.at ?? 'ridge';
      const t = clamp(num(f.u, 0.5), 0, 1);
      if (at === 'ridge') {
        const u = bu0 + t * (bu1 - bu0);
        const v = mainAxis === 'u' ? (main.v0 + main.v1) / 2 : clamp(main.v0 + t * (main.v1 - main.v0), main.v0 + 0.5, main.v1 - 0.5);
        const y = roofHeight(u, v);
        if (y == null) { warnings.push(`${label} is not over the roof`); return; }
        W.box3(u - 0.45, u + 0.45, y - 1.2, Math.max(top, y + 0.9), v - 0.35, v + 0.35, col, mat);
      } else {
        const face2 = at === 'left-end' ? 'left' : at === 'right-end' ? 'right' : at === 'back' ? 'back' : 'front';
        const spot = faceSpot(face2, t);
        if (!spot) { warnings.push(`${label} is off the face`); return; }
        const { e, s } = spot;
        const c = [e.A[0] + e.dir[0] * s + e.n[0] * 0.3, e.A[1] + e.dir[1] * s + e.n[1] * 0.3];
        const along = clamp(num(f.w, 1.3), 0.24, 2.8) / 2;
        const across = clamp(num(f.d, 0.6), 0.24, 2.8) / 2;
        const hw = Math.abs(e.n[0]) > 0.7 ? [across, along] : [along, across];
        const cap = isHex(f.capColour);
        W.box3(c[0] - hw[0], c[0] + hw[0], gmin - 0.3, top - (cap ? 0.09 : 0), c[1] - hw[1], c[1] + hw[1], col, mat, { top: !cap });
        if (cap) W.box3(c[0] - hw[0] - 0.03, c[0] + hw[0] + 0.03, top - 0.09, top,
          c[1] - hw[1] - 0.03, c[1] + hw[1] + 0.03, lin(f.capColour), MAT.CONCRETE);
      }
    } else if (f.kind === 'patio') {
      if (!Array.isArray(f.poly) || f.poly.length < 3 || f.poly.length > 32 ||
          f.poly.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))) {
        warnings.push(`${label}: invalid outline`);
        return;
      }
      const outline = f.poly.map(p => fr.toLocal(...p));
      const contour = outline.map(p => new THREE.Vector2(...p));
      const xs = b.poly.map(([x]) => x);
      const zs = b.poly.map(([, z]) => z);
      const [xmin, zmin, xmax, zmax] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
      for (const [x, z] of f.poly) patioReach = Math.max(patioReach, xmin - x, x - xmax, zmin - z, z - zmax);
      const col = lin(f.colour, '#beb7a7');
      const grade = ([u, v]) => [u, ground(...fr.toWorld(u, v)) + 0.044, v];
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const draw = (a, b, c, depth) => {
        if (depth === 0) { W.face([a, c, b].map(grade), col, MAT.CONCRETE, [a, c, b]); return; }
        const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        draw(a, ab, ca, depth - 1);
        draw(ab, b, bc, depth - 1);
        draw(ca, bc, c, depth - 1);
        draw(ab, bc, ca, depth - 1);
      };
      const subdivisions = Number.isInteger(f.subdivisions) ? clamp(f.subdivisions, 1, 3) : 3;
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) draw(outline[a], outline[b], outline[c], subdivisions);
    } else if (f.kind === 'wall-trim') {
      const point = xy => Array.isArray(xy) && xy.length === 2 && xy.every(Number.isFinite) && xy[0] >= 0 && xy[0] <= 1;
      if (!point(f.from) || !point(f.to)) { warnings.push(`${label} has invalid endpoints`); return; }
      const a = faceSpot(face, f.from[0]);
      const b = faceSpot(face, f.to[0]);
      if (!a || !b || a.e !== b.e) { warnings.push(`${label} crosses a wall edge`); return; }
      const y0 = floor + f.from[1], y1 = floor + f.to[1];
      const dx = b.s - a.s, dy = y1 - y0;
      const length = Math.hypot(dx, dy);
      if (length < 0.1) { warnings.push(`${label} is too short`); return; }
      const half = clamp(num(f.w, 0.09), 0.04, 0.3) / 2;
      const sx = -dy * half / length, sy = dx * half / length;
      const P = PE(a.e);
      const col = isHex(f.colour) ? lin(f.colour) : trim;
      W.face([P(a.s - sx, y0 - sy, 0.065), P(b.s - sx, y1 - sy, 0.065),
        P(b.s + sx, y1 + sy, 0.065), P(a.s + sx, y0 + sy, 0.065)], col, MAT.WOOD,
      [[0, 0], [length, 0], [length, half * 2], [0, half * 2]]);
    } else if (f.kind === 'cladding') {
      const mat0 = WALL_MAT[f.material] ?? MAT.SIDING;
      const mat = f.vertical && (mat0 === MAT.SIDING || mat0 === MAT.WOOD) ? MAT.WOOD : mat0;
      const col = isHex(f.colour) ? lin(f.colour) : w2Col;
      const t0 = clamp(num(f.u0, 0), 0, 1);
      const t1 = clamp(num(f.u1, 1), t0, 1);
      let any = false;
      for (const e of wallEdges) {
        if (faceOf(e) !== face) continue;
        const ta = faceT(face, e.A[0], e.A[1]);
        const tb = faceT(face, e.B[0], e.B[1]);
        const lo = Math.max(t0, Math.min(ta, tb));
        const hi = Math.min(t1, Math.max(ta, tb));
        if (hi - lo < 1e-3 || Math.abs(tb - ta) < 1e-6) continue;
        const sa = ((lo - ta) / (tb - ta)) * e.L;
        const sb = ((hi - ta) / (tb - ta)) * e.L;
        const y0 = floor - raised + num(f.y0, 0);
        const y1 = Math.min(e.top, floor + num(f.y1, e.top - floor));
        if (y1 <= y0) continue;
        const P = PE(e);
        const l = Math.min(sa, sb), r = Math.max(sa, sb);
        const out = clamp(num(f.projection, .012), .012, .18);
        const a = P(l, y0, out), b1 = P(r, y0, out), c = P(r, y1, out), d = P(l, y1, out);
        W.face([a, b1, c, d], col, mat,
          [[e.perim + l, y0 - floor], [e.perim + r, y0 - floor], [e.perim + r, y1 - floor], [e.perim + l, y1 - floor]]);
        // Shallow pilasters and projecting brick courses need returns for
        // oblique views. Thin overlays retain the original single quad.
        if (out > .012) {
          const edge = [[0,y0-floor],[out,y0-floor],[out,y1-floor],[0,y1-floor]];
          W.face([P(l,y0,0),a,d,P(l,y1,0)],col,mat,edge);
          W.face([b1,P(r,y0,0),P(r,y1,0),c],col,mat,edge);
          W.face([d,c,P(r,y1,0),P(l,y1,0)],col,mat);
          W.face([P(l,y0,0),P(r,y0,0),b1,a],col,mat);
        }
        if (f.braces && Math.abs(sb - sa) > 0.45) kneeBraces(P, (sa + sb) / 2, 0.1, y1, col);
        any = true;
      }
      if (!any) warnings.push(`${label} covers no wall`);
    } else warnings.push(`${label}: unknown kind`);
  });
  if (detail && residential && form !== 'mobile' && !b.likely) W.joinery(() => { if (!W.lean) plumbing(); });
  fitJoinery();
  // Spend the near mesh budget on the measured architecture first. Dense
  // beds keep their footprint, bloom colours and spacing even on large lots.
  const compactPlanting = fit?.streetReference && planting.reduce((cost, p) => {
    if (p.kind === 'flower-bed') return cost + 8 * Math.max(4, Math.ceil(num(p.w, 3) / .68)) + 43 * num(p.clumps, 0);
    if (p.kind === 'shrub' || p.kind === 'cone') return cost + (p.detail ? 70 : 40);
    return cost + 16;
  }, W.triangles) > 1500;
  const planted = W.triangles;
  planting.forEach((p, i) => {
    const face = FACES.includes(p.face) ? p.face : 'front';
    const label = `${p.kind ?? 'planting'} #${i} (${face})`;
    const spot = faceSpot(face, clamp(num(p.u, 0.5), 0, 1));
    if (!spot) { warnings.push(`${label} is off the face`); return; }
    const { e, s } = spot;
    const out = num(p.out, p.kind === 'tree' ? 6 : p.kind === 'flagpole' ? 5 : 0.8);
    const u = e.A[0] + e.dir[0] * s + e.n[0] * out;
    const v = e.A[1] + e.dir[1] * s + e.n[1] * out;
    const gy = ground(...fr.toWorld(u, v));
    if (p.kind === 'shrub' || p.kind === 'cone') {
      const conical = p.kind === 'cone';
      shrubAt(u, v, gy, num(p.h, conical ? 1.6 : 0.9), num(p.w, conical ? 0.9 : 1.0) / 2,
        conical, isHex(p.colour) ? lin(p.colour) : null, p.detail, compactPlanting && !conical);
    } else if (p.kind === 'flower-bed') {
      // Follow both the fall away from the wall and the slope along it.
      // Rounded corners keep the edging clear of neighboring paths.
      const width = clamp(num(p.w, 3), .6, 14);
      const depth = clamp(num(p.depth, 1), .45, 2.4);
      const segments = Math.max(4, Math.ceil(width / .68));
      const edge = lin(p.edge, '#a78c72');
      const soil = lin(p.colour, '#573929');
      const point = (x, z, lift) => {
        const a = u + e.dir[0] * x + e.n[0] * z;
        const b = v + e.dir[1] * x + e.n[1] * z;
        return [a, ground(...fr.toWorld(a, b)) + lift, b];
      };
      const strip = (i) => {
        const x = width * (i / segments - .5);
        const d = depth * (i === 0 || i === segments ? .26 : .5);
        return [point(x, -depth * .5, .047), point(x, d - .09, .047),
          point(x, d - .09, .10), point(x, d, .10), point(x, d, -.07)];
      };
      let a = strip(0);
      for (let i = 1; i <= segments; i++) {
        const b = strip(i);
        W.face([a[0], b[0], b[1], a[1]], soil, MAT.MULCH);
        for (let j = 1; j <= 3; j++) {
          const l = (i - 1) * width / segments, r = i * width / segments;
          W.face([a[j], b[j], b[j + 1], a[j + 1]], edge, MAT.STONE,
            [[l, .01], [r, .01], [r, .16], [l, .16]]);
        }
        a = b;
      }
      // Small clumps with arching lance-shaped leaves and cupped flowers.
      const blooms = isHex(p.bloom) ? lin(p.bloom) : null;
      const count = clamp(Math.round(num(p.clumps, 0)), 0, 12);
      for (let k = 0; k < count; k++) {
        const [x, y, z] = point(width * ((k + .5) / count - .5), Math.sin(k * 8) * depth * .16, .035);
        const h = .20 + .05 * Math.sin(k * 1.7 + x);
        for (let j = 0; j < (compactPlanting ? 4 : 7); j++) {
          const angle = j * 2.4 + k * 1.2;
          const c = Math.cos(angle), sn = Math.sin(angle);
          const leaf = (r, side, lift) => [x + c * r + sn * side, y + lift, z + sn * r - c * side];
          const tip = leaf(.21, 0, h * (.74 + .32 * Math.sin(angle)));
          const mid = leaf(.105, 0, h * .85);
          if (compactPlanting) {
            W.face([[x, y, z], leaf(.10, .062, h * .75), tip, leaf(.10, -.062, h * .75)], LEAVES[j], MAT.LEAF);
          } else for (const d of [-.047, .047]) {
            W.face([[x, y, z], leaf(.1, d, h * .65), tip, mid], LEAVES[j % 4], MAT.LEAF);
          }
          if (blooms && j % 2) {
            const rose = leaf(.04, 0, h * 1.12);
            W.face([leaf(0, -.009, 0), leaf(0, .009, 0), leaf(.04, .006, h * 1.15),
              leaf(.04, -.006, h * 1.15)], LEAVES[0], MAT.PLAIN);
            if (!compactPlanting) W.face([leaf(.04, 0, h * .61), leaf(.066, 0, h * .48), leaf(.035, 0, h * 1.17)], LEAVES[1], MAT.PLAIN);
            W.face([rose, leaf(.03, .048, h * 1.48), leaf(.118, 0, h * 1.43)], blooms, MAT.PLAIN);
            W.face([rose, leaf(.118, 0, h * 1.43), leaf(.03, -.048, h * 1.45)], scale(blooms, .8), MAT.PLAIN);
          }
        }
      }
    } else if (p.kind === 'privacy-screen') {
      const length = clamp(num(p.w, 3), 0.5, 8);
      const height = clamp(num(p.h, 1.65), 0.8, 2.4);
      const col = isHex(p.colour) ? lin(p.colour) : lin('#eeeee3');
      const end = [u + e.n[0] * length, v + e.n[1] * length];
      const endY = ground(...fr.toWorld(...end));
      const corners = [[u, gy, v], [end[0], endY, end[1]], [end[0], endY + height, end[1]], [u, gy + height, v]];
      W.face(corners, col, MAT.PLAIN);
      W.face([...corners].reverse(), col, MAT.PLAIN);
      for (const [x, z, y] of [[u, v, gy], [(u + end[0]) / 2, (v + end[1]) / 2, (gy + endY) / 2],
        [end[0], end[1], endY]]) column([x, 0, z], y, y + height + 0.06, 0.052, col);
    } else if (p.kind === 'hedge') {
      const L = num(p.w, 3);
      const a = [u - e.dir[0] * L / 2, v - e.dir[1] * L / 2];
      const c = [u + e.dir[0] * L / 2, v + e.dir[1] * L / 2];
      const h = num(p.h, 1.0);
      const col = isHex(p.colour) ? lin(p.colour) : lin('#3f5a2c');
      const d = 0.4;
      const pts = [[a[0] + e.n[0] * d, a[1] + e.n[1] * d], [c[0] + e.n[0] * d, c[1] + e.n[1] * d], [c[0] - e.n[0] * d, c[1] - e.n[1] * d], [a[0] - e.n[0] * d, a[1] - e.n[1] * d]];
      for (let j = 0; j < 4; j++) W.wall(pts[j], pts[(j + 1) % 4], gy - 0.1, gy + h, col, MAT.LEAF);
      W.face(pts.map((q) => [q[0], gy + h, q[1]]), scale(col, 1.1), MAT.LEAF);
    } else if (p.kind === 'tree') {
      const h = num(p.h, 7);
      const rad = num(p.w, h * 0.7) / 2;
      W.box3(u - 0.15, u + 0.15, gy - 0.1, gy + h * 0.45, v - 0.15, v + 0.15, lin('#4b3f33'), MAT.PLAIN, { top: false });
      const cy = gy + h - rad;
      const pts6 = [[rad, 0, 0], [-rad, 0, 0], [0, rad, 0], [0, -rad, 0], [0, 0, rad], [0, 0, -rad]].map(([x, y, z]) => [u + x, cy + y, v + z]);
      const col = isHex(p.colour) ? lin(p.colour) : lin('#4a6a32');
      for (const [a, b2, c] of [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]]) W.face([pts6[a], pts6[b2], pts6[c]], col, MAT.LEAF);
    } else if (p.kind === 'flagpole') flagpoleAt(u, v, gy, num(p.h, 7.5));
    else if (p.kind === 'lamp-post') lampAt(u, v, gy);
    else warnings.push(`${label}: unknown kind`);
  });
  extra += W.triangles - planted;

  // Carport beside the house on the garage side.
  if (g.type === 'carport' && residential && g.side !== 'centre') {
    const side = gSide || 1;
    const u0 = side > 0 ? main.u1 : main.u0 - 3.4;
    const u1 = side > 0 ? main.u1 + 3.4 : main.u0;
    const v0 = main.v0 + (main.v1 - main.v0) * 0.2;
    const v1 = main.v1;
    const y = floor + 2.5;
    W.face([[u0, y, v0], [u0, y, v1], [u1, y, v1], [u1, y, v0]], roofCol, MAT.METALROOF, [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]);
    const ou = side > 0 ? u1 - 0.15 : u0 + 0.15;
    for (const v of [v0 + 0.2, v1 - 0.2]) W.box3(ou - 0.08, ou + 0.08, ground(...fr.toWorld(ou, v)) - 0.1, y, v - 0.08, v + 0.08, postCol, MAT.PLAIN, { top: false });
  }

  // Churches: a simple steeple when the note mentions one.
  if (treat === 'church' && !parts?.some(p => p.type === 'spire') && /steeple|spire|tower|belfry/i.test(S.note || '')) {
    const u = (main.u0 + main.u1) / 2;
    const v = main.v1 - 1.6;
    const top = ridgeY + 2.5;
    W.box3(u - 1.4, u + 1.4, floor, top, v - 1.4, v + 1.4, wallCol, wallMat, { top: false });
    W.box3(u - 1.0, u + 1.0, top, top + 2.2, v - 1.0, v + 1.0, trim, MAT.SIDING, { top: false });
    for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
      W.face([[u + p[0] * 1.1, top + 2.2, v + p[1] * 1.1], [u + q[0] * 1.1, top + 2.2, v + q[1] * 1.1], [u, top + 8, v]], roofCol, roofMat);
    }
  }

  // Rooftop units on big flat roofs.
  if (flat && !residential) {
    const n = clamp(Math.floor(area / 500), area > 200 ? 1 : 0, 4);
    for (let i = 0; i < n; i++) {
      const u = main.u0 + (main.u1 - main.u0) * (0.25 + 0.5 * rng());
      const v = main.v0 + (main.v1 - main.v0) * (0.25 + 0.5 * rng());
      W.box3(u - 1.1, u + 1.1, eY, eY + 1.2, v - 0.8, v + 0.8, lin('#b8bcbc'), MAT.METAL);
    }
  }

  if (b.frontage === 'resale canopy' && shopDoor) {
    const edge = shopDoor.e;
    const point = (s, y, out) => [edge.A[0] + edge.dir[0] * s + edge.n[0] * out, y, edge.A[1] + edge.dir[1] * s + edge.n[1] * out];
    const base = Math.min(floor + 3.05, edge.top - 0.36);
    const top = base + 0.66;
    const red = lin('#a74d45');
    const depth = 1.55;
    const trimDepth = depth + 0.015;
    const xs = b.poly.map(([x]) => x);
    const zs = b.poly.map(([, z]) => z);
    const [xmin, zmin, xmax, zmax] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    for (const [s, out] of [[0, 0], [edge.L, 0], [0, trimDepth], [edge.L, trimDepth]]) {
      const [u, , v] = point(s, base, out);
      const [x, z] = fr.toWorld(u, v);
      awningReach = Math.max(awningReach, xmin - x, x - xmax, zmin - z, z - zmax);
    }
    W.face([point(0, base, depth), point(edge.L, base, depth), point(edge.L, top, depth), point(0, top, depth)], red, MAT.METAL);
    W.face([point(0, top, 0), point(0, top, depth), point(edge.L, top, depth), point(edge.L, top, 0)], scale(red, 0.82), MAT.METAL);
    W.face([point(0, base, 0), point(edge.L, base, 0), point(edge.L, base, depth), point(0, base, depth)], lin('#cecbb1'), MAT.PLAIN);
    for (const s of [0, edge.L]) {
      W.face([point(s, base, 0), point(s, base, depth), point(s, top, depth), point(s, top, 0)], red, MAT.METAL);
    }
    for (let s = 0.32; s < edge.L - 0.1; s += 0.42) {
      W.face([point(s, base, trimDepth), point(s + 0.032, base, trimDepth), point(s + 0.032, top, trimDepth), point(s, top, trimDepth)], scale(red, 0.72), MAT.PLAIN);
    }
    for (let s = 0.45; s < edge.L; s += 5.6) {
      if (Math.abs(s - shopDoor.s) < 1.35) continue;
      const [u,,v] = point(s, floor, depth - 0.06);
      W.box3(u - 0.052, u + 0.052, floor, base, v - 0.052, v + 0.052, lin('#4d4740'), MAT.METAL);
    }
  }

  const paintedSign = b.frontage === 'historic bakery';
  const serviceSign = b.serviceVenue && fit?.noSign !== true
    && serviceFront(W, b.serviceVenue, doorSpots[0], wallEdges, signs, lin, MAT);
  const buffetEntry = b.venue === 'buffet restaurant' ? doorSpots[0] : null;
  if (buffetEntry) {
    const { e, s, dy, P } = buffetEntry;
    const half = Math.min(6, e.L * .6) * .47;
    const rim = dy + 3;
    const toWorld = (u, y, out) => {
      const [x, , z] = P(u, y, out);
      const [wx, wz] = fr.toWorld(x, z);
      return [wx, y, wz];
    };
    const center = toWorld(s, rim, 2.23), outside = toWorld(s, rim, 3.2);
    const an = toWorld(s - half, rim - .32, 2.23), bn = toWorld(s + half, rim - .32, 2.23);
    const side = (an[2] - bn[2]) * (outside[0] - center[0]) + (bn[0] - an[0]) * (outside[2] - center[2]);
    const [a, b] = side >= 0 ? [an, bn] : [bn, an];
    signs.push({ painted: true, text: 'MURRAY’S BUFFET & GRILL', corners: [a, b, [b[0], rim, b[2]], [a[0], rim, a[2]]] });
  }
  const signName = paintedSign ? 'HOME OF SLICED BREAD' : storefront?.name ?? (b.name || b.venueName);
  if (!b.workshop && !serviceSign && !buffetEntry && signName && fit?.noSign !== true && !residential && !['garage', 'shed'].includes(treat)) {
    const fe = shopDoor?.e ?? wallEdges.filter((e) => e.isFront).sort((a, c) => c.L - a.L)[0];
    if (fe) {
      const len = Math.min(Math.max(2.5, signName.length * 0.42), 14, fe.L * 0.8);
      const hgt = len > 8 ? 1.0 : 0.75;
      const s = doorSpots[0]?.e === fe ? doorSpots[0].s : fe.L / 2;
      const sc = clamp(s, len / 2 + 0.2, fe.L - len / 2 - 0.2);
      const y1 = flat ? Math.min(fe.top - 0.15, eY + 0.5) : eY - 0.25;
      const y0 = Math.max(floor + 2.95, y1 - hgt);
      if (y1 - y0 > 0.4) {
        const P = (along, out = 0.08) => fr.toWorld(fe.A[0] + fe.dir[0] * along + fe.n[0] * out,
          fe.A[1] + fe.dir[1] * along + fe.n[1] * out);
        let a = P(sc - len / 2), c = P(sc + len / 2);
        const outside = P(sc, 1), center = P(sc);
        // Order the texture corners from the viewpoint of someone facing the façade.
        if ((a[1] - c[1]) * (outside[0] - center[0]) + (c[0] - a[0]) * (outside[1] - center[1]) < 0) {
          [a, c] = [c, a];
        }
        signs.push({ text: signName, kind: treat, colour: storefront?.colour, painted: paintedSign,
          corners: [[a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]]] });
      }
    }
  }
  // Photographed lettering: `fit.signText` (a string, or an array of stacked lines) placed by
  // `fit.signAt: { face, u0, u1, y0, y1, wallAt?, out?, board?, ink? }` (heights above the floor).
  // It is painted on the wall unless `board` gives a panel colour, and is drawn with `noSign`.
  const signText = typeof fit?.signText === 'string' ? [fit.signText]
    : Array.isArray(fit?.signText) ? fit.signText.filter(t => typeof t === 'string' && t.trim()) : [];
  if (signText.length && fit.signAt && typeof fit.signAt === 'object') {
    const at = fit.signAt;
    const face = fitFace(at);
    const t0 = clamp(num(at.u0, 0.4), 0, 1);
    const t1 = clamp(num(at.u1, 0.6), t0 + 0.005, 1);
    const hit = faceSpot(face, (t0 + t1) / 2, at.wallAt);
    const y0 = floor + num(at.y0, 2.6);
    const y1 = Math.max(y0 + 0.12, floor + num(at.y1, num(at.y0, 2.6) + 0.6));
    if (!hit) warnings.push('fitted sign is off the face');
    else {
      const { e, s } = hit;
      const len = (t1 - t0) * faceLength(face);
      const out = clamp(num(at.out, 0.06), 0.02, 1.5);
      const P = (along, o = out) => fr.toWorld(e.A[0] + e.dir[0] * along + e.n[0] * o, e.A[1] + e.dir[1] * along + e.n[1] * o);
      let a = P(s - len / 2), c = P(s + len / 2);
      const outside = P(s, out + 1), center = P(s);
      if ((a[1] - c[1]) * (outside[0] - center[0]) + (c[0] - a[0]) * (outside[1] - center[1]) < 0) [a, c] = [c, a];
      const hex = v => isHex(v) ? (v[0] === '#' ? v : `#${v}`) : undefined;
      signs.push({ text: signText.join(' '), ...(signText.length > 1 ? { lines: signText, frame: false } : {}),
        kind: treat, painted: !hex(at.board), board: hex(at.board), ink: hex(at.ink),
        corners: [[a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]]] });
    }
  }
  if (b.workshop && detail) workshopCourt(W, b, ground, MAT);
  if (yardWorld && detail && residential && !fit) {
    const start = W.triangles;
    finishYard(buf, yardWorld, fr, b, S, doorSpots[0], yardGarage, MAT);
    extra += W.triangles - start;
  }
  const roofReach = hasRoofOutline && parts ? surveyedRoofReach(parts, fr, b.poly, o + W.gutter) : 0;
  const finished = result({ floor, allowance: Math.max(allowanceOf(S, detail, fit), patioReach, awningReach, roofReach, annexReach, turnedReach), faces: describeFaces(),
    eave: +(eY - floor).toFixed(2), ridge: +(ridgeY - floor).toFixed(2) });
  return detail && storefront?.kind === 'armory' ? pawnFront(buf,b,finished,MAT) : finished;
}

/** How far outside the footprint a building's parts may reach (metres): roof overhang, porches, yard items. */
export function allowanceOf(S, detail = true, fit) {
  let a = 1.0;
  if (!detail) return a;
  if (S.porch !== 'none') a = Math.max(a, 3.9);
  if (S.treatment !== 'residential') a = Math.max(a, 3.9);
  if (S.garage?.type === 'carport') a = Math.max(a, 3.7);
  if (S.garage?.type === 'attached' || S.garage?.type === 'tuck-under') a = Math.max(a, 1.8);
  if (S.details?.includes('flagpole')) a = Math.max(a, 6.4);
  if (S.details?.includes('lamp-post')) a = Math.max(a, 5.2);
  if (S.shrubs !== 'none') a = Math.max(a, 1.4);
  if (S.chimney !== 'none') a = Math.max(a, 1.2);
  for (const feature of Array.isArray(fit?.features) ? fit.features : []) {
    if (feature?.kind === 'balcony') a = Math.max(a, fittedPorchDepth(feature));
    if (feature?.kind === 'porch') {
      const depth = fittedPorchDepth(feature);
      a = Math.max(a, depth + MAX_PORCH_STEPS * PORCH_STEP_DEPTH);
      if (Number.isFinite(feature.ramp?.length)) {
        const run = clamp(feature.ramp.length, 1, 10);
        a = Math.max(a, feature.ramp.side === 'front' ? depth + run + 0.06 : run);
      }
    }
    if (feature?.kind === 'door') a = Math.max(a, FITTED_ENTRY_LANDING_DEPTH + MAX_PORCH_STEPS * PORCH_STEP_DEPTH);
  }
  for (const plant of Array.isArray(fit?.planting) ? fit.planting : []) {
    const kind = plant?.kind;
    if (kind === 'flower-bed') {
      const out = Number.isFinite(plant.out) ? Math.abs(plant.out) : .8;
      const half = Number.isFinite(plant.w) ? clamp(plant.w, .6, 14) / 2 : 1.5;
      const depth = Number.isFinite(plant.depth) ? clamp(plant.depth, .45, 2.4) : 1;
      a = Math.max(a, Math.hypot(half + .22, out + depth / 2));
    }
    if (kind === 'flagpole') a = Math.max(a, (Number.isFinite(plant.out) ? Math.abs(plant.out) : 5) + 1.55);
    if (kind === 'lamp-post') a = Math.max(a, (Number.isFinite(plant.out) ? Math.abs(plant.out) : 0.8) + 0.22);
    if (['tree', 'hedge', 'shrub', 'cone'].includes(kind)) {
      const out = Number.isFinite(plant.out) ? Math.abs(plant.out) : kind === 'tree' ? 6 : 0.8;
      const width = Number.isFinite(plant.w) ? Math.abs(plant.w) : kind === 'tree' ? 0.7 * (plant.h ?? 7) : kind === 'hedge' ? 3 : 1;
      a = Math.max(a, out + Math.hypot(width / 2, kind === 'hedge' ? 0.4 : 0));
    }
  }
  return a;
}

// ---------- material ----------

export function buildingMaterial(street = null, canopyShadows = null, weather = null, reflected = null) {
  const b = street?.bounds;
  return new THREE.ShaderMaterial({
    defines: { ...(reflected ? { STREET_REFLECTION: 1 } : {}), ...(street ? { STREET_PAVING: 1, ...(street.finish ? { STREET_FINISH: 1 } : {}) } : {}), ...(canopyShadows ? { CANOPY_SHADOWS: 1 } : {}), ...(canopyShadows && !street ? { MAT_WALLS: 1 } : {}), ...matFacadeDefines() },
    uniforms: {
      ...reflected?.uniforms, ...canopyShadows?.uniforms,
      uSunDir: { value: sunDirection() }, uFogColor: { value: SKY.fog.clone() }, uFogDensity: { value: SKY.fogDensity },
      ...(street ? {
        tGroundFinish: { value: street.finish ?? null }, tGroundShade: { value: street.shade }, tPavingGrain: { value: street.grain },
        uGroundBounds: { value: new THREE.Vector4(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ) },
      } : {}),
      uZenith: { value: SKY.zenith.clone() }, uHorizon: { value: SKY.horizon.clone() }, uHide: { value: 0 },
      uTwilight: { value: 0 }, uLowSun: { value: sunDirection() }, uSnow: { value: 0 }, uCloud: { value: 0 }, uNight: { value: 0 },
      ...weather,
      uHourSun: weather?.uHourSun ?? { value: new THREE.Vector3(1, 1, 1) },
      uHourSky: weather?.uHourSky ?? { value: new THREE.Vector3(1, 1, 1) },
      ...matFacadeUniforms(weather),
    },
    vertexShader: /* glsl */ `
      attribute float aMat, aCell, aEave;
      uniform float uHide;
      varying vec3 vCol, vN, vWorld;
      varying vec2 vUv;
      varying float vMat, vEaveDistance, vLine;
      void main() {
        vCol = color; vN = normal; vUv = uv; vMat = aMat; vEaveDistance = aEave / 16.0; vLine = 0.0;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        ${LINE_VERTEX_GLSL}
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
        int bits = int(uHide + 0.5);
        if (((bits >> int(aCell + 0.5)) & 1) == 1) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      #ifdef STREET_PAVING
      uniform sampler2D tGroundShade, tPavingGrain;
      uniform vec4 uGroundBounds;
      #ifdef STREET_FINISH
      uniform sampler2D tGroundFinish;
      #endif
      ${PAVING_GLSL}
      #endif
      uniform vec3 uSunDir, uFogColor, uZenith, uHorizon;
      uniform float uFogDensity, uCloud, uNight, uSnow, uTwilight;
      uniform vec3 uHourSun, uHourSky; // sun (or moon) and sky of the hour, relative to a clear noon (hour-light.js)
      varying vec3 vCol, vN, vWorld;
      varying vec2 vUv;
      varying float vMat, vEaveDistance, vLine;
      ${NOISE_GLSL}
      ${STREET_REFLECTION_GLSL}
      ${CANOPY_SHADOW_GLSL}
      ${ATMOSPHERE_GLSL}
      ${WALL_LIGHT_GLSL}
      ${HEADLIGHT_GLSL}
      ${STREET_LIGHT_GLSL}
      float aa(float x, float w, float fw) { return 1.0 - smoothstep(w - fw, w + max(fw, 0.0001), x); }
      // Box-filter a repeating strip across the pixel footprint, preserving its mean coverage.
      float courseJoint(float x, float width, float fw) {
        float span = max(fw, 0.002);
        vec2 ends = x + vec2(-0.5, 0.5) * span + width * 0.5;
        vec2 area = floor(ends) * width + min(fract(ends), vec2(width));
        return clamp((area.y - area.x) / span, 0.0, 1.0);
      }
      // 1 inside the mortar joint, 0 on the face.
      float joint(float f, float w, float fw) { return max(aa(f, w, fw), aa(1.0 - f, w, fw)); }
      // At leaf scale the world coordinates can be hundreds of thousands of
      // cells from the map origin. Wrap the integer hash inputs before the
      // multiplications in hash21 so adjacent rows don't quantize together.
      float leafNoise(vec2 p) {
        vec2 q = mod(floor(p), 251.0);
        vec2 f = smoothstep(vec2(0.0), vec2(1.0), fract(p));
        vec2 next = mod(q + 1.0, 251.0);
        return mix(mix(hash21(q), hash21(vec2(next.x, q.y)), f.x),
                   mix(hash21(vec2(q.x, next.y)), hash21(next), f.x), f.y);
      }
      // Trace the view through a flat opening into a room-sized box. Use
      // normalized window coordinates to keep the back wall, skirting and
      // picture frame fixed behind the sash as the viewer moves. The room is
      // only an optical backdrop and adds no geometry to a streaming cell.
      vec3 roomBehindWindow(vec2 uv, vec2 ray, float seed, float detail) {
        vec2 halfRoom = vec2(1.10 + .56 * seed, 1.06);
        vec2 origin = uv - vec2(.5, .43);
        vec2 farT = (halfRoom - sign(ray) * origin) / max(abs(ray), vec2(.001));
        float depth = 1.86 + .74 * seed;
        float t = min(min(farT.x, farT.y), depth);
        vec2 hit = origin + t * ray;
        float back = smoothstep(depth - .05, depth, t);
        vec3 plaster = mix(vec3(.054, .074, .083), vec3(.14, .104, .072), seed);
        float ceiling = smoothstep(.97, 1.055, hit.y);
        float floorBand = 1.0 - smoothstep(-1.03, -.98, hit.y);
        float rim = max(abs(hit.x) / halfRoom.x, abs(hit.y) / halfRoom.y);
        vec3 wall = plaster * (.78 + .22 * back) * (1.0 - .32 * smoothstep(.68, 1., rim));
        wall *= 1.0 + .43 * ceiling - .42 * floorBand;
        // A framed print and a shadowed console on the opposite wall.
        vec2 printD = abs(hit - vec2((seed - .5) * 1.7, .20)) - vec2(.29, .218);
        float edge = max(printD.x, printD.y);
        float ink = 1.0 - smoothstep(-.01, .02, edge);
        float mount = 1.0 - smoothstep(-.06, -.035, edge);
        vec3 printColour = mix(vec3(.024, .018, .012), vec3(.11, .159, .145), mount);
        float framed = smoothstep(.145, .23, seed) * (1.0 - smoothstep(.51, .65, seed));
        wall = mix(wall, printColour, ink * back * detail * framed);
        float consoleTop = 1.0 - smoothstep(-.39, -.36, hit.y);
        wall *= 1.0 - .48 * consoleTop * back;
        return wall;
      }
      ${MAT_FACADE_GLSL}
      ${PAVED_BASE_GLSL}
      ${LINE_FRAGMENT_GLSL}
      void main() {
        int m = int(vMat + 0.5);
        #ifdef MAT_OFF
        if (m == ${MAT.BLENDED_BRICK}) m = ${MAT.VARIEGATED_BRICK}; // phones: the flashed brick below
        #endif
        vec3 base = pavedBase(vCol, m);
        if (m == 8) base = mfShingleBase(base);
        vec2 uv = vUv;
        float dist = distance(cameraPosition, vWorld);
        vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        float eaveShade = 1.0 - smoothstep(0.03, 0.78, vEaveDistance);
        base *= 1.0 - eaveShade * (0.16 + 0.22 * max(dot(N, uSunDir), 0.0));
        // The projection of the overhang lengthens on a wall at grazing
        // incidence. Only walls carry a measured distance to the eave.
        float wallSun = max(dot(N, uSunDir), 0.);
        float shadeReach = min(1.47, .37 * max(.0, uSunDir.y) / max(wallSun, .20));
        float underRoof = 1.0 - smoothstep(shadeReach - .10, shadeReach + .12, vEaveDistance);
        base *= 1.0 - .27 * wallSun * underRoof * (1.0 - uCloud);
        vec3 col = base;
        vec3 emission = vec3(0.0);
        vec3 V = normalize(cameraPosition - vWorld);
        float spec = 0.0;
        bool lit = true;
        if (matFacade(m, col, base, uv, N, dist, wallSun)) {
        } else if (m == 1 || m == 20) { // brick
          // Use world-aligned brick courses across the walls and gable panels of variegated brick.
          vec2 masonry = m == 20 ? vec2(abs(N.x) > abs(N.z) ? vWorld.z : vWorld.x, vWorld.y) : uv;
          vec2 b = vec2(masonry.x / 0.2135, masonry.y / 0.0677);
          // Measure before staggering. A change of row is half a brick, not half a pixel.
          vec2 fw = fwidth(b);
          b.x += mod(floor(b.y), 2.0) * 0.5;
          vec2 id = floor(b);
          float fade = 1.0 - smoothstep(0.40, 1.05, max(fw.x, fw.y));
          float bed = courseJoint(b.y, 0.12, fw.y);
          float head = mix(courseJoint(b.x, 0.05, fw.x), 0.05, smoothstep(0.4, 1.0, fw.y));
          float mortar = bed + (1.0 - bed) * head;
          float v = hash21(id + 3.1);
          vec3 brick = base * (0.86 + 0.26 * v) * (0.94 + 0.12 * vnoise(uv * 9.0));
          vec3 mor = mix(vec3(0.40, 0.37, 0.33), base, 0.28);
          vec3 average = base * 0.99 + mor * 0.025;
          if (m == 20) {
            // Some masonry has both pale flashed faces and darker fired bricks.
            brick *= mix(0.70, 1.39, smoothstep(0.22, 0.94, v));
            mor = mix(vec3(0.52, 0.48, 0.44), base, 0.30);
            float weathered = vnoise(masonry * vec2(5.8, 11.5)) * 0.68
              + vnoise(masonry * vec2(1.1, 2.3)) * 0.32;
            average = mix(base * (0.65 + 0.59 * weathered), mor, 0.14);
          }
          // The projecting lower arris catches light above the recessed
          // joint. Average out the fine grain before it aliases at distance.
          float upperLip = courseJoint(b.y - .093, .053, fw.y);
          float lowerLip = courseJoint(b.y + .108, .092, fw.y);
          float relief = (.23 * upperLip - .39 * lowerLip) * fade;
          float close = 1.0 - smoothstep(.12, .55, max(fw.y, fw.x * 2.8));
          float pores = leafNoise(masonry * vec2(57., 85.)) - .5;
          brick *= 1.0 + relief + close * pores * .44;
          col = mix(mix(average, brick, fade), mor * (.81 + .13 * wallSun), mortar);
        } else if (m == 2) { // lap siding
          float course = mfLapCourse(uv.x);
          float y = uv.y / course;
          float fw = fwidth(y);
          float jointShadow = courseJoint(y - 0.045, 0.14, fw);
          float fade = 1.0 - smoothstep(0.45, 1.0, fw);
          float face = 0.97 + 0.06 * vnoise(vec2(uv.x * 1.1, floor(y)));
          float lip = courseJoint(y + 0.058, 0.055, fw);
          float streak = vnoise(uv * vec2(1.4, .32)) - 0.5;
          float panel = floor(course > .14 ? y : y * .5);
          float offset = fract(panel * .382) + .16 * hash21(vec2(panel, 18.31));
          float jointAt = uv.x / 3.66 + offset;
          float butt = courseJoint(jointAt, .0008, fwidth(uv.x) / 3.66);
          float grain = leafNoise(uv * vec2(2.4, 64.)) - .5;
          float wood = .098 * grain * (1.0 - smoothstep(.045, .26, fw));
          float overlap = courseJoint(y - .113, .18, fw);
          col = base * mix(1.0, face, fade) * (1.076 - .43 * jointShadow - .13 * overlap
            + .17 * lip + .11 * streak + wood - .24 * butt * fade);
        } else if (m == ${MAT.FASCIA}) {
          float fw = max(fwidth(uv.y), .001);
          float lip = aa(abs(uv.y - .77), .065, fw);
          float channel = aa(abs(uv.y - .62), .08, fw);
          col = base * (.76 + .30 * smoothstep(.02, .6, uv.y) + .20 * lip - .32 * channel);
        } else if (m == ${MAT.LOUVER}) {
          // A pair of louvered panels, edged with smooth stiles and a wider meeting rail.
          vec2 edge = min(uv, 1.0 - uv);
          vec2 fw = max(fwidth(uv), vec2(.0001));
          float x = smoothstep(.105 - fw.x, .14 + fw.x, edge.x);
          float y = smoothstep(.04 - fw.y, .06 + fw.y, min(edge.y, abs(uv.y - .5) + .017));
          float gap = courseJoint(uv.y * 32.0, .29, fw.y * 32.0);
          float lip = courseJoint(uv.y * 32.0 + .23, .13, fw.y * 32.0);
          col = base * mix(1.08, .88 - .57 * gap + .31 * lip, x * y);
        } else if (m == ${MAT.LATTICE}) {
          vec2 diagonal = vec2(.5 * uv.x + uv.y, .5 * uv.x - uv.y) / .16;
          vec2 fw = fwidth(diagonal);
          float front = courseJoint(diagonal.x, .29, fw.x);
          float back = courseJoint(diagonal.y, .29, fw.y);
          col = base * mix(.045 + .67 * back, .94, front);
        } else if (m == ${MAT.PORCH_LAMP}) {
          vec2 edge = min(uv, 1.0 - uv);
          float pane = smoothstep(.08, .16, min(edge.x, edge.y));
          col = mix(base, vec3(.51, .44, .30), pane);
          emission = pane * vec3(1.7, .85, .30) * uNight;
        } else if (m == 3) { // stone
          float rowH = 0.28;
          float row = floor(uv.y / rowH);
          float len = 0.32 + 0.3 * hash21(vec2(row, 1.7));
          float x = uv.x / len + hash21(vec2(row, 9.2)) * 3.0;
          vec2 id = vec2(floor(x), row);
          vec2 f = vec2(fract(x), fract(uv.y / rowH));
          vec2 fw = vec2(fwidth(x), fwidth(uv.y / rowH));
          float fade = 1.0 - smoothstep(0.1, 0.32, max(fw.x, fw.y));
          float mortar = max(joint(f.x, 0.05, fw.x), joint(f.y, 0.07, fw.y));
          vec3 stone = base * (0.78 + 0.4 * hash21(id + 5.3)) * (0.9 + 0.2 * vnoise(uv * 6.0));
          col = mix(mix(stone, base * 0.62, mortar), base, 1.0 - fade);
        } else if (m == 4) { // stucco
          col = base * (0.93 + 0.1 * fbm(uv * 3.0) + 0.04 * vnoise(uv * 25.0));
        } else if (m == ${MAT.WEATHERED_CONCRETE}) {
          float wallAxis = abs(N.x) > abs(N.z) ? vWorld.z : vWorld.x;
          float height = uv.y;
          float streaks = fbm(vec2(wallAxis * 5.3, height * 0.43));
          float staining = smoothstep(0.40, 0.71, streaks);
          float runoff = smoothstep(0.1, 2.3, height) * smoothstep(0.18, 0.67, vnoise(vec2(wallAxis * 1.2, height * 0.17)));
          float drySpots = fbm(vec2(wallAxis, height) * 0.8);
          float pores = vnoise(vec2(wallAxis, height) * 41.0)
            * (1.0 - smoothstep(0.011, 0.045, length(fwidth(uv))));
          col = base * (0.92 + 0.23 * drySpots + 0.15 * pores - 0.33 * staining * (0.48 + runoff));
          col *= mix(vec3(1.0), vec3(0.89, 0.89, 0.84), 0.4 * staining + 0.11 * (1.0 - smoothstep(0.15, 0.77, height)));
        } else if (m == 5) { // metal ribs
          float x = uv.x / 0.3;
          float fw = fwidth(x);
          float rib = 1.0 - smoothstep(0.0, 0.12 + fw, abs(fract(x) - 0.5) - 0.32);
          col = base * mix(1.0, 0.8 + 0.25 * rib, 1.0 - smoothstep(0.2, 0.5, fw));
          spec = 0.25;
        } else if (m == 6) { // concrete block
          vec2 b = vec2(uv.x / 0.406, uv.y / 0.203);
          b.x += mod(floor(b.y), 2.0) * 0.5;
          vec2 f = fract(b); vec2 fw = fwidth(b);
          float fade = 1.0 - smoothstep(0.1, 0.32, max(fw.x, fw.y));
          float mortar = max(joint(f.x, 0.025, fw.x), joint(f.y, 0.05, fw.y));
          col = base * (0.95 + 0.1 * vnoise(uv * 14.0)) * mix(1.0, 1.0 - 0.18 * mortar, fade);
        } else if (m == 7) { // board and batten
          float x = uv.x / 0.4064;
          float fw = fwidth(x);
          float edge = abs(fract(x) - 0.5);
          float batten = 1.0 - smoothstep(0.074, 0.084 + fw, edge);
          float shadow = smoothstep(0.074, 0.09, edge) * (1.0 - smoothstep(0.10, 0.13 + fw, edge));
          col = base * mix(1.0, 1.0 + 0.07 * batten - 0.13 * shadow, 1.0 - smoothstep(0.2, 0.5, fw))
            * (0.97 + 0.06 * vnoise(vec2(uv.x * 4.0, uv.y * 0.6)));
        } else if (m == 8 || m == 13 || m == 17) { // shingles, metal roofing, clay tile
          if (m == 8) {
            vec2 shingle = uv / vec2(0.3048, 0.143);
            vec2 fw = fwidth(shingle);
            float row = floor(shingle.y);
            shingle.x += mod(row, 2.0) * 0.5 + 0.04 * hash21(vec2(row, 2.0));
            float fade = 1.0 - smoothstep(0.40, 1.1, max(fw.x, fw.y));
            float tab = hash21(floor(shingle));
            float lap = courseJoint(shingle.y, 0.14, fw.y);
            float gap = mix(courseJoint(shingle.x, 0.04, fw.x), 0.04, smoothstep(0.4, 1.0, fw.y));
            float flecks = leafNoise(uv * 51.0) - .5;
            float grit = (.95 + .10 * vnoise(uv * 1.3))
              * (1.0 + .66 * flecks * (1.0 - smoothstep(.072, .27, fw.y)));
            float lip = courseJoint(shingle.y + .10, .065, fw.y);
            float runoff = smoothstep(.53, .87, vnoise(uv * vec2(1.43, .215)));
            vec3 stained = base * mix(vec3(1.), vec3(.73, .775, .72), runoff);
            col = stained * grit * (1.04 + (tab - .5) * .39 * fade - .48 * lap - .24 * gap + .21 * lip);
          } else if (m == 13) {
            float x = uv.x / ${DEFAULT_METAL_PANEL_WIDTH};
            float fw = fwidth(x);
            float fade = 1.0 - smoothstep(.24, .63, fw);
            float seam = courseJoint(x, .052, fw);
            float lip = courseJoint(x + .049, .034, fw);
            float pan = .95 + .1 * hash21(vec2(floor(x), 2.1));
            col = base * mix(1.0, pan - .39 * seam + .34 * lip, fade);
            spec = .23 + .35 * lip * fade;
          } else {
            float y = uv.y / 0.33;
            float x = uv.x / 0.24;
            float fw = max(fwidth(x), fwidth(y));
            float fade = 1.0 - smoothstep(0.1, 0.3, fw);
            float barrel = 0.75 + 0.35 * sin(fract(x) * 3.14159);
            float lap = 0.75 + 0.25 * smoothstep(0.0, 0.3, fract(y));
            col = base * mix(0.95, barrel * lap * (0.9 + 0.2 * hash21(floor(vec2(x, y)))), fade);
          }
        } else if (m == 9) { // glass: sky reflection over a dark room, muntins from colour
          vec3 R = reflect(-V, N);
          // Panes mirror the bright band low in the sky, and float glass takes some colour out of it.
          vec3 sky = mix(uHorizon, uZenith, clamp(R.y * 1.1, 0.0, 1.0));
          sky = mix(vec3(dot(sky, vec3(.30, .59, .11))), sky, .66);
          // Break the reflected horizon with a distant tree line. Project the
          // reflection ray so adjacent panes see the same moving canopy.
          vec2 reach = R.xz * 18.0 + vWorld.xz;
          // Sample the reflected canopy in elevation, too. Horizontal
          // projection alone stretches the foliage into vertical streaks.
          vec2 treePlane = vec2(dot(reach, vec2(N.z, -N.x)), vWorld.y + R.y * 18.);
          // Two turned layers of leaves, so the clumps do not line up with the pane as squares.
          vec2 turned = mat2(.79, .61, -.61, .79) * treePlane;
          float clumps = leafNoise(turned * 1.7);
          float leaves = clumps * .55 + leafNoise(turned.yx * 4.3 + turned * .9) * .45;
          float crown = vnoise(reach * .23) * .32 + clumps * .085
            + (leaves - .5) * .10 - .133;
          float openSky = smoothstep(crown - .035, crown + .026, R.y);
          vec3 leaf = mix(vec3(.040, .056, .042), vec3(.150, .184, .112), leaves * leaves * (3.0 - 2.0 * leaves));
          float meadow = 1.0 - smoothstep(-.22, -.09, R.y);
          vec3 reflection = mix(mix(leaf, sky, openSky), vec3(.14, .155, .107), meadow);
          #ifdef STREET_REFLECTION
          // Up close a 50 cm block-map texel spans much of a pane. Ease
          // into the fine canopy instead of magnifying stair-stepped hits.
          float blockWeight = smoothstep(5.5, 12.0, dist);
          if (blockWeight > 0.0 && dist < 36.0)
            reflection = mix(reflection, reflectedStreet(vWorld, R, reflection, sky, dist), blockWeight);
          #endif
          reflection += clamp(1.6 * (uHourSun.r - uHourSun.b), 0., 1.) * (1.-uCloud) * vec3(1.,.45,.15)
            * (.33*openSky + pow(max(0., dot(R,uSunDir)),24.));
          float glint = pow(max(dot(R, uSunDir), 0.0), 96.0) * (1.0 - 0.85 * uCloud);
          reflection += uHourSun * vec3(1.0, 0.94, 0.82) * 1.15 * glint;
          float nv = clamp(dot(N, V), 0.0, 1.0);
          float grazing = (1.0 - nv) * (1.0 - nv);
          float fres = .26 + .64 * grazing * grazing;
          // The glazing colour supplies a constant room seed for the entire window.
          float seed = fract(vCol.b * 13.71);
          vec2 border = min(uv, 1.0 - uv);
          float detail = 1.0 - smoothstep(21., 52., dist);
          // houses.js sashTint: panes that carry their size get a sash of real width and a screen.
          vec2 coded = vCol.rg * 10.0;
          vec2 lights = floor(coded + 0.5);
          float mark = coded.g - lights.g;
          float stile = 0.0, sashShade = 1.0, screen = 0.0;
          vec3 sashColour = vec3(0.77, 0.76, 0.72);
          float reveals = 0.0;
          vec2 opening = vec2(0.0);
          if (mark > 0.17 && mark < 0.45 && dist < 70.0) {
            float code = floor(fract(vCol.b * 64.0) * 1024.0);
            vec2 size = 0.3 + 0.1 * vec2(floor(code / 32.0), mod(code, 32.0));
            bool recess = mark > 0.35;
            opening = size;
            if (recess) {
              // The pane lies 38 mm behind this face: follow the line of sight to it, or to the side of the
              // opening it meets first.
              vec2 fringe = fwidth(uv) + 1e-4;
              uv += .038 * vec2(dot(V.xz, vec2(N.z, -N.x)), -V.y) / max(nv, .12) / size;
              vec2 past = max(-uv, uv - 1.0);
              reveals = smoothstep(-.5, .5, max(past.x / fringe.x, past.y / fringe.y));
              sashShade = past.x > past.y ? .70 : .52;
              uv = clamp(uv, 0.0, 1.0);
              border = min(uv, 1.0 - uv);
            }
            vec2 away = border * size;
            float inset = min(away.x, away.y);
            float px = max(fwidth(uv.x) * size.x, fwidth(uv.y) * size.y);
            float paint = coded.r - lights.r;
            if (paint < .04) sashColour = vec3(.10, .085, .075);
            // 36 mm stiles in the shade of the casing, with a dark bead where the glass sits.
            if (paint > 0.04) {
              float tone = clamp((paint - 0.08) / 0.32, 0.0, 1.0);
              sashColour = mix(vec3(0.055, 0.050, 0.046), vec3(0.77, 0.76, 0.72), tone * tone);
              stile = aa(inset, .036, px);
              if (reveals < .5) sashShade = mix(.62, 1.0, smoothstep(.0, .022 + px, inset)) * (1.0 - .45 * aa(abs(inset - .034), .004, px));
            }
            // An insect screen over the lower sash dulls the reflection and greys the room.
            if (recess ? vCol.b < .72 && lights.g == 2.0 : mark > 0.25) screen = (1.0 - smoothstep(.478, .478 + fwidth(uv.y), uv.y)) * (1.0 - smoothstep(30., 70., dist));
          }
          vec3 inside = vec3(0.06, 0.075, 0.085);
          float blind = 0.0;
          float slats = 0.0;
          float fabric = 0.0;
          float drape = 0.0;
          if (dist < 110.0) {
            vec2 ray = vec2(dot(V.xz, vec2(N.z, -N.x)), -V.y) / max(nv, .17);
            vec2 inset = uv + .055 * ray;
            inside = roomBehindWindow(uv, ray, seed, detail);
            blind = smoothstep(0.0, max(fwidth(inset.y), 0.009), inset.y - (0.42 + seed * 0.32)) * step(0.38, seed);
            slats = courseJoint(inset.y * 26.0, .3, fwidth(inset.y) * 26.0);
            inside = mix(inside, vec3(.34, .32, .265) * (1.0 - .42 * slats), blind);
            // Inset fabric folds and the room beyond shift behind the fixed
            // sash at different speeds as the player passes the house.
            float fold = inset.x * 16.0 + .24 * sin(inset.y * 4.6);
            fabric = .72 + .26 * cos(fold * 6.283185) * (1.0 - smoothstep(.16, .64, fwidth(fold)));
            float width = .07 + .19 * seed + .06 * cos(4.8 * inset.y);
            drape = (1.0 - smoothstep(width, width + .025, min(inset.x, 1.0 - inset.x))) * step(.48, seed);
            inside = mix(inside, vec3(.43, .375, .287) * fabric, drape);
          }
          // Daylight through a recessed sash. The outside block and sky
          // read more strongly in upper panes, with darker rooms behind
          // them. Keep night emission independent of this daylight tint.
          float daylight = detail * (1.0 - uNight);
          float upper = smoothstep(-.115, .14, R.y);
          float reflectance = fres + (1.0 - fres) * daylight * (.19 * upper + .065 * seed);
          float reveal = min(border.x, border.y);
          inside *= (.54 + .46 * smoothstep(.0, .119, reveal))
            * (1.0 - daylight * (.47 - .19 * seed));
          float bevel = smoothstep(.0, .035, reveal);
          // Dust collects on the sill. Leave the rest of the pane clear.
          float dust = detail > 0.001 && uv.y < .12
            ? vnoise(uv * vec2(16., 3.7)) * .067 * (1.0 - smoothstep(.0, .12, uv.y)) : 0.0;
          reflectance *= 1.0 - .62 * screen;
          col = (mix(inside, reflection * vec3(.87, .94, .99), reflectance) + detail * dust)
            * (.41 + .59 * bevel);
          col = mix(col, vec3(.105, .112, .115), .40 * screen);
          float cols = lights.r;
          float rows = lights.g;
          vec2 g = vec2(uv.x * max(cols, 1.0), uv.y * max(rows, 1.0));
          vec2 fw = fwidth(g) + 1e-4;
          float bar = 0.0;
          if (cols == 10.0) {
            // Picture unit with a wide fixed center pane and two operable side sashes.
            float jamb = min(abs(uv.x - 0.23), abs(uv.x - 0.77));
            float mullion = 1.0 - smoothstep(0.015, 0.023 + fwidth(uv.x), jamb);
            float sash = 1.0 - smoothstep(0.017, 0.028 + fwidth(uv.y), abs(uv.y - 0.47));
            bar = max(mullion, sash * step(0.27, abs(uv.x - 0.5)));
          } else {
            // Between two sashes the rails are wide; many small lights are divided by 22 mm muntins.
            vec2 wide = opening.x > 0.0
              ? (cols * rows > 4.0 ? vec2(.011) : vec2(.026, .019)) * vec2(max(cols, 1.0), max(rows, 1.0)) / opening
              : vec2(.03 * cols, .025 * rows);
            if (cols > 1.0) bar = max(bar, joint(fract(g.x), wide.x, fw.x));
            if (rows > 1.0) bar = max(bar, joint(fract(g.y), wide.y, fw.y));
          }
          col = mix(col, sashColour, bar * (1.0 - smoothstep(30.0, 90.0, dist)));
          stile = max(stile, reveals);
          col = mix(col, sashColour * sashShade, stile * (1.0 - smoothstep(30.0, 70.0, dist)));
          bar = max(bar, stile);
          float roomLit = smoothstep(0.50, 0.56, seed);
          vec3 roomGlow = mix(vec3(0.62, 0.34, 0.13), vec3(0.38, 0.42, 0.40), smoothstep(0.76, 0.99, seed))
            * (0.78 + 0.42 * smoothstep(0.05, 0.85, uv.y));
          emission = roomGlow * (uNight * uNight * roomLit * (1.0 - 0.77 * fres) * (1.0 - 0.94 * bar))
            * (0.75 + 0.25 * smoothstep(0.0, 0.09, min(border.x, border.y))) * (1.0 - 0.20 * blind * slats - .45 * drape * fabric);
          spec = 0.6;
          lit = false;
        } else if (m == ${MAT.ROLL_UP}) {
          // Ribbed steel shutter. Shallow flutes merge at distance.
          float y = uv.y / .088;
          float detail = 1. - smoothstep(.14,.69,fwidth(y));
          float fold = .085*sin(y*6.283) - .26*courseJoint(y,.055,fwidth(y));
          float wear = smoothstep(.31,.74,vnoise(vec2(uv.x*4.,uv.y*.54)));
          float dirt = (1. - smoothstep(.0,.55,uv.y))*(.14+.19*wear);
          col = base*(.965 + .055*wear + detail*fold - dirt);
        } else if (m == ${MAT.SECTIONAL_GARAGE}) {
          vec2 p = fract(uv);
          vec2 fw = fwidth(uv) + 0.0001;
          float seam = joint(p.y, 0.018, fw.y);
          float border = max(abs(p.x - 0.5) / 0.40, abs(p.y - 0.5) / 0.34);
          float inner = 1.0 - smoothstep(0.84, 0.96, border);
          float bevel = max(0.0, 1.0 - smoothstep(0.95, 1.04, border) - inner);
          col = base * (1.0 - 0.17 * seam - 0.045 * inner
            + bevel * (0.07 + 0.14 * sign(p.y - 0.5)));
          if (uv.y >= 4.0 && uv.y < 5.0) {
            float lite = (1.0 - joint(p.x, 0.080, fw.x))
              * (1.0 - smoothstep(0.16 - fw.y, 0.16 + fw.y, abs(p.y - 0.48)));
            float divider = joint(fract((p.x - 0.08) / 0.21), 0.048, fw.x * 4.76);
            vec3 reflection = mix(vec3(0.045, 0.061, 0.061), vec3(0.24, 0.33, 0.36), smoothstep(0.34, 0.68, p.y));
            col = mix(col, reflection, lite * (1.0 - divider));
          }
        } else if (m == 10 || m == 16) { // garage door panels
          float y = uv.y / 0.535;
          float fy = fract(y);
          float fw = fwidth(y);
          float groove = courseJoint(y, 0.041, fw);
          float px = uv.x / 0.62;
          float pfw = fwidth(px);
          vec2 edge = abs(vec2(fract(px), fy) - .5);
          float ledge = max(edge.x * 2.45, edge.y * 2.92);
          float bevel = aa(abs(ledge - .89), .055, max(pfw, fw) * 2.9);
          float recess = aa(abs(ledge - 1.0), .055, max(pfw, fw) * 2.9);
          float relief = bevel * (.08 + .26 * sign(fy - .5)) - .28 * recess;
          float seal = aa(uv.y, .027, fw * .535);
          col = base * (1.0 - .50 * groove - .46 * seal + relief * (1.0 - smoothstep(.06, .33, max(pfw, fw))));
          if (m == 16 && y > 3.0) col = mix(col, vec3(0.08, 0.09, 0.1), (1.0 - joint(fract(px), 0.12, pfw)) * (1.0 - joint(fy, 0.18, fw)));
        } else if (m == 11) { // entry door: raised panels per leaf
          vec2 p = vec2(fract(uv.x), uv.y);
          vec2 fw = fwidth(vec2(uv.x, uv.y)) + 1e-4;
          vec2 centre = vec2(p.x < .5 ? .31 : .69, p.y < .45 ? .255 : p.y < .78 ? .615 : .875);
          vec2 halfSize = vec2(.15, p.y < .45 ? .159 : p.y < .78 ? .127 : .057);
          vec2 d = (abs(p - centre) - halfSize) * vec2(1.0, 2.0);
          float edge = max(d.x, d.y);
          float aaWidth = max(fw.x, 2.0 * fw.y);
          float recess = aa(abs(edge), .011, aaWidth);
          float moulding = aa(abs(edge + .024), .013, aaWidth);
          float grain = vnoise(p * vec2(38.0, 3.0));
          col = base * (.95 + .1 * grain - .48 * recess + moulding * (.1 + .24 * sign(p.y - centre.y)));
          vec2 latch = (p - vec2(.917, .47)) * vec2(1.0, 2.0);
          float rose = aa(length(latch), .041, aaWidth);
          float lever = aa(length(latch - vec2(clamp(latch.x, -.106, .012), 0)), .014, aaWidth);
          col = mix(col, vec3(.28, .20, .105), rose);
          col = mix(col, vec3(.73, .58, .33), lever);
        } else if (m == 12 || (m >= 21 && m <= 26)) {
          #ifdef STREET_PAVING
          vec2 groundUV = (vWorld.xz - uGroundBounds.xy) / uGroundBounds.zw;
          float sun = clamp((texture2D(tGroundShade, clamp(groundUV, 0.0, 1.0)).r - 0.41) / 0.59, 0.0, 1.0);
          if (any(lessThan(groundUV, vec2(0))) || any(greaterThan(groundUV, vec2(1)))) sun = 1.0;
          vec3 detail = pavingDetail(tPavingGrain, vWorld.xz);
          float weather = vnoise(vWorld.xz * 0.34);
          float grain = m == 23 ? 0.76 * detail.b : m == 22 ? 0.57 * detail.r : 0.38 * detail.g;
          col = base * (1.0 + grain + 0.13 * (weather - 0.5));
          #ifdef STREET_FINISH
          if (m == 25) {
            vec2 finish = texture2D(tGroundFinish, groundUV).rg;
            col = lotSurface(mix(0.52, finish.g, smoothstep(0.38, 0.65, finish.r)), detail, weather, vWorld.xz);
          }
          #endif
          if (m == 26) {
            float wear = smoothstep(0.18, 0.46, -detail.r + 0.24 * (weather - 0.5));
            col = base * (0.84 + 0.25 * detail.r - 0.45 * wear);
            if (vLine > 0.0) {
              vec3 ground = lineGround(vUv.y / 1000.0) * (0.92 + 0.16 * weather);
              #ifdef STREET_FINISH
              if (vUv.y < 2000.0) {
                vec2 finish = texture2D(tGroundFinish, groundUV).rg;
                ground = lotSurface(mix(0.52, finish.g, smoothstep(0.38, 0.65, finish.r)), detail, weather, vWorld.xz);
              }
              #endif
              col = mix(ground, col, paintedShare(vUv.x, vLine));
            }
          }
          if (m == 21 || m == 24) {
            float spacing = m == 24 ? 1.5 : 3.6;
            float along = uv.y / spacing;
            float seam = courseJoint(along, 0.022 / spacing, fwidth(along));
            col *= 0.97 + 0.06 * hash21(vec2(floor(along), 24.0)) - 0.43 * seam;
          }
          if (m == 21 || m == 22 || m == 23 || m == 25) {
            float verge = smoothstep(0.77, 1.0, abs(uv.x));
            col *= mix(vec3(1.0), vec3(0.77, 0.73, 0.65), verge * (0.25 + 0.55 * weather));
          }
          // Near the camera the WebGPU cascades cast these building shadows instead.
          col *= mix(vec3(0.54, 0.60, 0.68), vec3(1.0), max(sun, cascadeNear(vWorld)));
          #else
          col = base * (0.93 + 0.12 * vnoise(uv * 5.0 + vWorld.xz * 0.7));
          if (m == 21 || m == 24 || m == 23) {
            float wear = vnoise(vWorld.xz * .66);
            float grit = vnoise(vWorld.xz * 49.) - .5;
            float near = 1.0 - smoothstep(.008,.057,length(fwidth(vWorld)));
            col *= .89 + .21*wear + grit * near * (m == 23 ? 1.2 : .45);
            if (m != 23) {
              float along = uv.y / (m == 24 ? 1.45 : 3.6);
              col *= .957 + .086*hash21(vec2(floor(along),2.4)) - .52*courseJoint(along,.009,fwidth(along));
            }
            col *= 1. - smoothstep(.91,1.,abs(uv.x))*(.21+.09*wear);
          }
          if (m == 26 && vLine > 0.0) col = mix(lineGround(vUv.y / 1000.0), col, paintedShare(vUv.x, vLine));
          #endif
        } else if (m == 15) { // flat roof membrane
          col = base * (0.88 + 0.18 * fbm(vWorld.xz * 0.4)) * (0.95 + 0.08 * vnoise(vWorld.xz * 6.0));
        } else if (m == 18) { // flag
          float stripe = step(0.5, fract(uv.y * 6.5));
          col = mix(vec3(0.7, 0.08, 0.12), vec3(0.95), stripe);
          vec2 field = vec2(uv.x / .4, (1.0 - uv.y) * 13.0 / 7.0);
          vec2 stars = field * vec2(6., 10.);
          float odd = mod(floor(stars.y), 2.);
          vec2 q = vec2(fract(stars.x + odd * .5) - .5, fract(stars.y) - .5);
          float size = max(fwidth(stars.x), fwidth(stars.y));
          float white = (1.0 - smoothstep(.16, .23 + size, length(q))) * (1.0 - smoothstep(.18, .8, size));
          if (field.x < 1. && field.y < 1.) {
            if (stars.y >= 9. || (odd > .5 && abs(stars.x - 3.) > 2.5)) white = 0.;
            col = mix(vec3(.026, .048, .155), vec3(.94), white);
          }
          col *= .9 + .1 * cos(uv.x * 18. + uv.y * 2.);
        } else if (m == ${MAT.MULCH}) {
          // Two crossing layers of chipped hardwood, filtered at street scale.
          vec2 chips = vWorld.xz * 14.0;
          float detail = 1.0 - smoothstep(.24, 1.0, length(fwidth(chips)));
          float flakes = vnoise(chips * vec2(.93, 3.4)) + vnoise(vec2(chips.x + chips.y, 2.9 * (chips.x - chips.y)));
          col = base * (.74 + .48 * vnoise(vWorld.xz * 2.7) + .64 * detail * (flakes - 1.0));
        } else if (m == ${MAT.BARK}) {
          // Long fissures taper and bend with the grain of the standing wood.
          float warp = fbm(uv * vec2(2.1, 0.54)) * 1.32;
          vec2 channels = uv * vec2(19.4, 1.57) + vec2(warp, 0.0);
          float scaleFade = 1.0 - smoothstep(0.32, 1.1, length(fwidth(channels)));
          float split = 1.0 - smoothstep(0.12, 0.39, vnoise(channels));
          float looseBark = fbm(uv * vec2(7.8, 2.8));
          float grit = vnoise(uv * vec2(38.0, 19.0)) - 0.5;
          float flakes = smoothstep(0.39, 0.69, vnoise(uv * vec2(5.5, 2.1)));
          col = base * (0.71 + 0.43 * looseBark + 0.21 * flakes + scaleFade * (0.22 * grit - 0.58 * split));
          float lichen = smoothstep(0.48, 0.73, vnoise(uv * vec2(3.5, 1.9)));
          col = mix(col, vec3(0.19, 0.20, 0.127), lichen * (1.0 - smoothstep(0.05, 1.1, uv.y)) * 0.26);
        } else if (m == 19) { // foliage
          // Project onto each side of the crown so foliage keeps its scale as a shrub turns.
          vec3 weights = abs(N);
          weights /= max(dot(weights, vec3(1.0)), 0.001);
          vec3 patches = vec3(leafNoise(vWorld.zy * 9.0), leafNoise(vWorld.xz * 9.0), leafNoise(vWorld.xy * 9.0));
          float tuft = smoothstep(.22, .77, dot(weights, patches));
          // Resolve leaf clusters close to the player, then fade as the
          // projected width of a pixel approaches the size of a leaf.
          float close = 1.0 - smoothstep(.012, .045, length(fwidth(vWorld)));
          // A single oblique projection smears into stripes where a side
          // happens to align with it. Blend all three projections instead.
          vec3 micro = vWorld * vec3(33., 47., 39.);
          vec3 flecks = vec3(leafNoise(micro.zy), leafNoise(micro.xz), leafNoise(micro.xy));
          float leaves = smoothstep(.32, .69, dot(weights, flecks)) - .5;
          col = base * mix(vec3(.43, .48, .40), vec3(1.76, 1.55, 1.24), tuft) * (1.0 + close * leaves * .91);
        } else if (m == ${MAT.NEON}) {
          col = base;
          emission = base * (.55 + uNight * 1.35);
        } else if (m == ${MAT.STREET_LAMP} || m == ${MAT.GLOBE_LAMP}) {
          col = base * (0.97 + 0.05 * vnoise(vWorld.xz * 3.0 + vWorld.y));
          emission = uNight * (m == ${MAT.GLOBE_LAMP} ? vec3(1.25, 0.70, 0.29) : vec3(1.10, 1.05, 0.91));
        } else {
          col = base * (0.97 + 0.05 * vnoise(vWorld.xz * 3.0 + vWorld.y));
        }
        if (uSnow > 0. && N.y > .25) {
          float dust = vnoise(vWorld.xz * 1.7);
          col = mix(col, vec3(.76,.83,.91)*(.94+.08*dust), smoothstep(.25,.81,N.y)*(.57+.35*dust)*uSnow);
        }
        N = matFacadeSurface(col, N, V, dist);
        // Lighting chosen so a sunlit wall shows its given colour.
        float amber = uTwilight * (1. - .88 * uCloud);
        float ndl = dot(N, uSunDir);
        float sky = 0.5 + 0.5 * N.y;
        float diffuse = max(uCloud, diffuseWeather());
        float skyOpen = canopyLight(vWorld);
        float direct = mix(0.14, 1.0, canopySun(vWorld)) * (1.0 - 0.78 * diffuse);
        vec3 ambientLight = mix(vec3(0.47, 0.5, 0.56), vec3(0.63, 0.69, 0.75), diffuse);
        ambientLight *= mix(uHourSky, vec3(uHourSky.g), 0.7 * diffuse);
        vec3 light = ambientLight * (0.75 + 0.35 * sky) * mix(0.84, 1.0, skyOpen)
          + vec3(1.0, 0.96, 0.88) * uHourSun * 0.62 * max(ndl, 0.0) * direct;
        direct *= uHourSun.g;
        // Blue skylight above a shaded facade, warm diffuse bounce from
        // the pavement below the cornice. Recesses receive less open sky.
        float clearLight = (1.-uNight)*(1.-diffuse)*(1.-amber);
        float openWall = smoothstep(.05,1.24,vEaveDistance);
        vec3 bounce = mix(vec3(.024,.026,.038),vec3(.098,.078,.05),openWall);
        light += clearLight * (.58+.42*skyOpen) * (1.-abs(N.y)) * bounce;
        light += clearLight * direct * max(ndl,0.) * vec3(.22,.19,.13);
        // Shrubs and logs drawn with this material are no walls.
        if (m != 19 && m != ${MAT.BARK}) light *= photoWall(N, ndl, canopySun(vWorld), clearLight);
        vec3 lamps = streetLightAt(vWorld, N) + headlightAt(vWorld, N);
        if (lit) col *= light + lamps;
        else col *= (0.75 + 0.35 * max(ndl, 0.0) * direct) * mix(0.86, 1.0, skyOpen) * (1.0 - 0.85 * uNight) + 0.54 * lamps;
        if (spec > 0.0) {
          vec3 H = normalize(uSunDir + V);
          col += vec3(1.0, 0.96, 0.9) * spec * pow(max(dot(N, H), 0.0), 60.0) * direct * (1.0 - 0.82 * diffuse);
        }
        col = matFacadeSheen(col, N, V, direct, diffuse, skyOpen, dist);
        vec3 f = aerialHaze(dist, cameraPosition.y, vWorld.y, uFogDensity);
        gl_FragColor = vec4(mix(col + emission, uFogColor, f), 1.0);
        #include <colorspace_fragment>
      }`,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
}

/** Canvas atlas of sign boards; returns a mesh drawing them all. */
export function buildSigns(signs, makeCanvas) { return finish(signSteps(signs, makeCanvas)); }

const SIGN_GAP = 8; // pixels between neighbours, so that a distant sign doesn't pick up the one beside it

/**
 * Places the signs of a block side by side on shelves, on a sheet of at most 1024 by 2048, and returns its size. Mural
 * illustrations stay legible at sidewalk distance without a draw call of their own.
 */
function packSigns(rows) {
  for (let scale = 1; ; scale *= .9) {
    let widest = 1, area = 0;
    for (const row of rows) {
      row.height = Math.max(1, Math.floor((row.s.mural ? 512 : 64) * scale));
      row.used = Math.min(1024, row.height * row.aspect);
      widest = Math.max(widest, Math.ceil(row.used));
      area += (row.used + SIGN_GAP) * row.height;
    }
    const W = Math.max(widest, Math.min(1024, Math.ceil(Math.sqrt(area))));
    const shelves = [];
    let H = 0;
    for (const row of [...rows].sort((a, b) => b.height - a.height || b.used - a.used)) {
      let shelf = shelves.find(o => o.height === row.height && o.x + row.used <= W);
      if (!shelf) {
        shelves.push(shelf = { x: 0, y: H, height: row.height });
        H += row.height;
      }
      row.x = shelf.x;
      row.y = shelf.y;
      shelf.x += Math.ceil(row.used) + SIGN_GAP;
    }
    // No wider than the longest shelf turned out.
    if (H <= 2048 || scale < .1) return [Math.max(...shelves.map(shelf => shelf.x)) - SIGN_GAP, H];
  }
}

/** The same, in slices for a block that streams in: pauses every few signs. */
export function* signSteps(signs, makeCanvas) {
  if (!signs.length || !makeCanvas) return null;
  // All blades carrying the same street name have the same aspect and
  // lettering. Share their ink, retaining every front and back quad, even
  // on busy downtown tiles where 32 sign faces used to be the hard limit.
  const rows = [];
  const shared = new Map();
  const faces = signs.map(s => {
    const key = s.kind === 'street-name' || s.kind === 'stop' ? s.kind + ':' + s.text : null;
    if (key && shared.has(key)) return shared.get(key);
    const [a, b, , d] = s.corners;
    const aspect = Math.hypot(b[0] - a[0], b[2] - a[2]) / (d[1] - a[1]);
    const row = { s, index: rows.length, aspect };
    rows.push(row);
    if (key) shared.set(key, row);
    return row;
  });
  const [W, H] = packSigns(rows);
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const pos = [];
  const uv = [];
  const idx = [];
  for (const { s, x, y, height: rowH, used, index } of rows) {
    if (index % 4 === 3) yield;
    const [bg, fg] = s.board ? [s.board, s.ink ?? '#22262c'] : s.kind === 'route-guide' ? ['#1f624d', '#f8f5e8'] : s.colour ? ['#1b2526', s.colour] : s.kind === 'school' ? ['#1d3a6e', '#ffffff'] : s.kind === 'hospital' || s.kind === 'medical' ? ['#f4f4f0', '#1d4f8a'] : s.kind === 'church' ? ['#f0ece0', '#3a2a20'] : ['#f4f1e8', '#22262c'];
    if (!s.painted) {
      ctx.fillStyle = bg;
      ctx.fillRect(Math.max(0, x - SIGN_GAP / 2), y, used + SIGN_GAP, rowH);
    }
    ctx.fillStyle = s.painted ? (s.ink ?? '#f7edda') : fg;
    ctx.font = `bold ${rowH * 0.62}px Helvetica, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const middle = x + used / 2;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, used, rowH); ctx.clip();
    if (s.lettering === 'marquee' || s.lettering === 'market') {
      const marquee = s.lettering === 'marquee';
      ctx.font = marquee ? `300 ${rowH*.84}px "Arial Narrow", Helvetica, sans-serif` :
        `italic bold ${rowH*.87}px Georgia, serif`;
      const baseline = y + rowH * .55;
      ctx.fillStyle = marquee ? '#293946' : '#942623';
      ctx.fillText(s.text, middle + rowH*.023, baseline + rowH*.047, used*.96);
      ctx.fillStyle = s.ink ?? '#fff';
      ctx.fillText(s.text, middle, baseline, used*.96);
      ctx.restore();
      continue;
    }
    if (s.drawLettering) {
      ctx.translate(x, y);
      s.drawLettering(ctx, used, rowH);
      ctx.restore();
      continue;
    }
    let size = rowH * (s.kind === 'street-name' || s.kind === 'stop' ? .91 : .62);
    ctx.font = `bold ${size}px Helvetica, Arial, sans-serif`;
    const labels = s.lines ?? [s.text];
    if (labels.length > 1) {
      if (s.frame !== false) {
        ctx.strokeStyle = fg;
        ctx.lineWidth = 1.45;
        ctx.strokeRect(x + 3, y + 3, used - 6, rowH - 6);
      }
      size = rowH * 0.285;
      ctx.font = `bold ${size}px Helvetica, Arial, sans-serif`;
    }
    const tw = Math.max(...labels.map(label => ctx.measureText(label).width));
    if (tw > used * 0.88) { size *= (used * 0.88) / tw; ctx.font = `bold ${size}px Helvetica, Arial, sans-serif`; }
    for (const [line, label] of labels.entries()) {
      const baseline = y + (line + 1) * rowH / (labels.length + 1) + 2;
      if (s.halo) {
        ctx.strokeStyle = s.halo;
        ctx.lineWidth = 3.3;
        ctx.strokeText(label, middle, baseline);
      }
      ctx.fillText(label, middle, baseline);
    }
    ctx.restore();
  }
  signs.forEach((s, i) => {
    const { x, y, height: rowH, used } = faces[i];
    const base = pos.length / 3;
    for (const c of s.corners) pos.push(...c);
    const u0 = x / W, u1 = (x + used) / W;
    const v0 = 1 - (y + rowH) / H;
    const v1 = 1 - y / H;
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide, alphaTest: 0.24, fog: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  mat.color.setScalar(0.92);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'signs';
  return mesh;
}
