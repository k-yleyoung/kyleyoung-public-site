// Where a house takes its electricity. The overhead line ends at a mast: a steel conduit strapped to a
// side wall near a corner, through the eave to a hooded weatherhead above the roof edge, with the meter
// under it. utility-lines.js plans one entry for each house it hangs a wire to and draws the wire,
// insulator and drip loop; houses.js draws the mast and meter with the house, so they fall with it.
import * as THREE from 'three';
import { meter } from './residential-carpentry.js';

const entries = new WeakMap();
/** The planned entry of a building: { x, z, nx, nz, eave, head, wire, meter }, or null. */
export const serviceEntry = b => entries.get(b) ?? null;
export const setServiceEntry = (b, entry) => { if (entry) entries.set(b, entry); else entries.delete(b); return entry; };

/** Triangles drawServiceEntry adds with a meter. */
export const SERVICE_TRIANGLES = 48;
const CORNER = 0.52; // m from the corner of the house: past the corner post and a downspout
const ABOVE_EAVE = 0.95; // top of the weatherhead over the eave
const CONDUIT = 0.027; // half width: two-inch rigid steel
const WIRE_BELOW_HEAD = 0.24;
// Houses whose first corner is no good once the house is built: a door there, or a porch or a cut-off corner
// where the outline has a wall. The number says which corner to take instead; -1 has its cable underground.
// Written by tools/golf/service-spots.mjs.
export const SPOT = {
  '-2112120': 1, 378: 4, 391: 1, 534: 3, 564: 2, 566: 2, 646: 1, 668: 2, 686: 2, 688: 1, 748: 4, 782: 1, 786: 1,
  797: 2, 916: 3, 11020: 3, 9994376: 1, 26080846: 1, 31310599: 4, 38482372: 1, 47609196: 1, 72847753: 1, 72981518: 1,
  73472262: 1, 76270700: 2, 78482685: 1, 78808611: 2, 79371094: 1, 79857045: 2, 84190640: 1, 88727897: 1,
  102817113: 2, 108858635: 1, 110867889: 1, 111525510: 1, 113721172: 1, 118331346: 2, 130029316: 1, 163182940: 3,
  194682955: 1, 202532801: 1, 202676834: 1, 211593031: 3, 212538497: 3, 222538185: 3, 224509153: 2, 225252113: 1,
  234407757: 1, 248725479: 3, 249691095: 1, 261920403: 1, 263478062: 2, 272275816: 3, 280839823: 1, 285911705: 1,
  290290457: 2, 296269138: 4, 316006745: 1, 316536733: 1, 327245178: 2, 339843053: 1, 341314635: 1, 354353844: 3,
  356262443: 1, 360257160: 3, 363289426: 1, 384764609: 1, 397882272: 1, 451611916: 1, 467894546: 3, 489155911: 1,
  530972611: 1, 536069483: -1, 539679655: 1, 542865930: 3, 548341649: 2, 561521166: 1, 569731066: 1, 570801968: 1,
  573069812: 3, 574434648: 2, 598024082: 1, 599796976: 1, 605856481: 1, 605954057: 4, 612510633: 1, 629272749: 1,
  635253068: 3, 641427888: 1, 644443268: 3, 669246840: 2, 677699076: 3, 678331922: 1, 685087861: 3, 694377302: 1,
  700484364: 1, 701247212: 1, 716099023: 3, 718746852: 3, 719881788: 1, 719915817: 2, 722192093: 1, 726162293: 2,
  730714171: 3, 734938259: 1, 749024315: 1, 761782064: 2, 771185998: 2, 771540968: 1, 776161148: 1, 777705875: 1,
  779172519: 5, 789568239: 3, 789695589: 2, 791765722: 4, 808980431: 1, 811546446: 1, 821104371: 2, 828052776: 1,
  837582595: 3, 845940126: 1, 848320704: 4, 865786372: 5, 867872134: 2, 873855854: 1, 887352604: 2, 893622560: 4,
  900434257: 1, 911364552: 1, 935871582: 1, 937257330: 1, 951870117: 2, 957329461: 1, 965570536: 4, 974402563: 1,
  978391776: 3, 1005223863: 6, 1020034072: 1, 1020151519: 1, 1028968999: 1, 1029654462: 1, 1048408426: 1,
  1058143931: 3, 1067175828: 1, 1500410174: 1, 1515344001: 2, 1556201830: 1, 1567171738: 1, 1577609246: 2,
  1582780554: 1, 1585202594: 1, 1589268636: 6, 1592385065: 5, 1601738505: 1, 1626259057: 4, 1640670749: 1,
  1659717554: 2, 1688049768: 3, 1704116274: 1, 1735081116: -1, 1759349680: 2, 2232426571: 5, 2439429491: 1,
  2446609125: 1,
};
const steel = new THREE.Color('#9b9f9d').toArray(), shade = steel.map(v => v * 0.72);

/** Eave of the roof whose edge is nearest (x, z), and how far off that edge is: far off over an open porch, say. */
function eaveNear(b, x, z, plain) {
  let best = null;
  for (const p of (b.fit?.partsFromRoof ? null : b.fit?.parts) ?? b.roofParts ?? []) {
    if (p?.open || !Array.isArray(p?.c) || !Number.isFinite(p.eave) || !Number.isFinite(p.datum)) continue;
    const c = Math.cos(p.angle ?? 0), s = Math.sin(p.angle ?? 0), dx = x - p.c[0], dz = z - p.c[1];
    // The angle is a compass heading: w runs along (sin, -cos).
    const over = Math.max(Math.abs(dx * s - dz * c) - p.w / 2, Math.abs(dx * c + dz * s) - p.d / 2);
    const off = Math.abs(over);
    if (!best || off < best.off) best = { off, y: p.datum + p.eave };
  }
  return best ?? { off: 0, y: plain };
}

/** Tells whether a surveyed window or door is where a mast at (x, z) would run up the wall. */
function openings(b, front) {
  const list = (b.fit?.features ?? []).filter(f => ['window', 'door', 'garage-door'].includes(f?.kind));
  if (!list.length) return () => false;
  // The same faces and 0..1 positions as houses.js: 0 at the left of someone looking at the face.
  const c = Math.cos(front), s = Math.sin(front);
  const across = (x, z) => -x * c - z * s, out = (x, z) => x * s - z * c;
  const us = b.poly.map(p => across(p[0], p[1])), vs = b.poly.map(p => out(p[0], p[1]));
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
  return (x, z, nx, nz) => {
    const nu = across(nx, nz), nv = out(nx, nz), u = across(x, z), v = out(x, z);
    const face = Math.abs(nv) >= Math.abs(nu) ? (nv > 0 ? 'front' : 'back') : nu < 0 ? 'left' : 'right';
    const length = face === 'front' || face === 'back' ? u1 - u0 : v1 - v0;
    const at = face === 'front' ? u - u0 : face === 'back' ? u1 - u : face === 'left' ? v - v0 : v1 - v;
    return list.some(f => (f.face ?? 'front') === face
      && Math.abs((Number.isFinite(f.u) ? f.u : 0.5) * length - at) < (Number.isFinite(f.w) ? f.w : 1) / 2 + 0.2);
  };
}

const eaveOver = ({ x, z, eave }, ground) => Math.max(ground(x, z) + 2.2, eave);
const wireHeight = (spot, ground) => eaveOver(spot, ground) + ABOVE_EAVE - WIRE_BELOW_HEAD;

/**
 * The best place on house `b` for a wire from (px, pz), or null. Outside corners of the side and rear walls
 * that face the pole come first, then the front; a wire never crosses a neighbour.
 */
export function planServiceEntry(b, px, pz, { front = 0, ground, buildingAt, wireClear }) {
  const ring = b.poly, n = ring.length;
  let area = 0;
  for (let i = 0; i < n; i++) { const p = ring[i], q = ring[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
  const turn = Math.sign(area) || 1, fx = Math.sin(front), fz = -Math.cos(front);
  const taken = openings(b, front);
  const spots = [], low = Math.min(...ring.map(p => ground(p[0], p[1])));
  for (let i = 0; i < n; i++) {
    const A = ring[i], B = ring[(i + 1) % n], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (L < 1.6) continue;
    const dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L, nx = dz * turn, nz = -dx * turn;
    const O = ring[(i + n - 1) % n], C = ring[(i + 2) % n];
    const convex = [((A[0] - O[0]) * dz - (A[1] - O[1]) * dx) * turn > 0, (dx * (C[1] - B[1]) - dz * (C[0] - B[0])) * turn > 0];
    for (const [k, s] of [[0, CORNER], [1, L - CORNER]]) {
      const x = A[0] + dx * s, z = A[1] + dz * s, d = Math.hypot(px - x, pz - z);
      if ((px - x) * nx + (pz - z) * nz < d * 0.12 || d < 3) continue;
      const eave = eaveNear(b, x, z, low + (b.height ?? 3));
      if (eave.off > 1.2) continue;
      spots.push({ x, z, nx, nz, eave: eave.y, cost: d + 9 * Math.max(0, eave.off - 0.3) + (taken(x, z, nx, nz) ? 14 : 0) + (nx * fx + nz * fz > 0.7 ? 7 : 0) + (convex[k] ? 0 : 6) });
    }
  }
  spots.sort((a, c) => a.cost - c.cost);
  // The corners a wire can reach in order of preference: over open ground first, then across the house itself.
  const nth = SPOT[b.id] ?? 0, clear = [], across = [];
  if (nth < 0) return null;
  for (const spot of spots.slice(0, 10)) {
    const { x, z, nx, nz } = spot;
    const beside = buildingAt?.(x + nx * 0.7, z + nz * 0.7);
    if (beside) continue;
    let crossed = 0, blocked = false;
    for (const t of [0.15, 0.3, 0.45, 0.6, 0.75, 0.88]) {
      const hit = buildingAt?.(px + (x + nx * 0.2 - px) * t, pz + (z + nz * 0.2 - pz) * t);
      if (hit === b) crossed++;
      else if (hit) { blocked = true; break; }
    }
    if (blocked || wireClear && !wireClear(x, z, nx, nz, wireHeight(spot, ground))) continue;
    (crossed ? across : clear).push(spot);
    if (clear.length > nth) break;
  }
  const over = [...clear, ...across][nth];
  if (!over) return null;
  const { x, z, nx, nz } = over;
  const eave = eaveOver(over, ground), head = eave + ABOVE_EAVE;
  return { x, z, nx, nz, eave, head, wire: wireHeight(over, ground),
    meter: !(b.fit?.features ?? []).some(f => f?.kind === 'service-meter') };
}

/** Mast, weatherhead and meter in world space; with `room` for fewer triangles, what of it matters most. */
export function drawServiceEntry(buf, entry, ground, mat, room = SERVICE_TRIANGLES) {
  const { x, z, nx, nz, head } = entry, before = buf.idx.length;
  const P = (along, y, out) => [x - nz * along + nx * out, y, z + nx * along + nz * out];
  const face = (pts, colour) => buf.face(pts.map(p => P(...p)), colour, mat.PLAIN);
  const grade = ground(x + nx * 0.12, z + nz * 0.12), foot = grade + 1.62, top = head - 0.06;
  const r = CONDUIT, back = 0.03, front = back + 2 * r;
  face([[-r, foot, front], [r, foot, front], [r, top, front], [-r, top, front]], steel);
  face([[r, foot, front], [r, foot, back], [r, top, back], [r, top, front]], shade);
  face([[-r, foot, back], [-r, foot, front], [-r, top, front], [-r, top, back]], shade);
  if (room >= 18) face([[r, top - 1, back], [-r, top - 1, back], [-r, top, back], [r, top, back]], shade);
  // The cast hood leans out over the openings its conductors leave by.
  const w = 0.046, lip = front + 0.075, low = head - 0.085;
  face([[-w, low, lip], [w, low, lip], [w, head, front - 0.02], [-w, head, front - 0.02]], steel);
  if (room >= 18) face([[-w, low, back], [-w, low, lip], [-w, head, front - 0.02], [-w, head, back]], shade);
  if (room >= 18) face([[w, low, lip], [w, low, back], [w, head, back], [w, head, front - 0.02]], shade);
  face([[-w, head, front - 0.02], [w, head, front - 0.02], [w, head, back], [-w, head, back]], steel);
  if (entry.meter && room >= SERVICE_TRIANGLES) meter({ face: (pts, colour, m) => buf.face(pts, colour, m) }, P, 0, grade, mat);
  return (buf.idx.length - before) / 3;
}
