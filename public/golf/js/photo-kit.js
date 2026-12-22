// Shared kit for the round-four photo modules (dec21b-*-photo-homes.js): style, window, door and roof helpers
// (the ones dec21-north-photo-scenes.js uses) and photoPass(), which turns a module's rows into a Street View pass.
// u runs from the viewer's left while facing each wall.
import { frontage, applyStreetFit } from './neighborhood-photo-fits.js';

export const { white, sash, door, lamp, drain, porch, bush, bed } = frontage;

export const siding = (wallColour, roofColour, trim = white, extra) => ({ wall: 'siding', wallColour, roofColour, trim, ...extra });
export const brick = (wallColour, roofColour, trim = white, extra) => ({ wall: 'brick', wallColour, roofColour, trim, ...extra });
export const steelRoof = (style, metalPanelWidth = .42) => ({ ...style, roofMaterial: 'metal', metalPanelWidth });
export const base = (height, colour = '#a09c93', material = 'concrete') => ({ foundation: { height, material, colour } });
export const lights = (face, us, w = .85, y = .9, h = 1.3, shutters = null) => us.map(u => sash(u, w, shutters, y, h, face));
export const grid = (window, panes) => ({ ...window, panes });
export const shut = (window, shutters) => ({ ...window, shutters });
// Overhead door: panels across and up from its size.
export const overhead = (u, w, h = 2.1, face = 'front', colour = '#f1f0eb', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.max(3, Math.round(h / .53))], ...options });
export const man = (u, face = 'front', colour = '#eeeeea', w = .9) => ({ kind: 'door', u, face, colour, w, h: 2.03, glazedPanel: null });
export const vent = (u, y, face = 'front', w = .45, h = .45, colour = white) => ({ kind: 'gable-vent', face, u, y, w, h, colour, gable: true });
export const gableLight = (u, w, y, h, face = 'front') => ({ ...sash(u, w, null, y, h, face), gable: true });
export const stack = (pos, datum, height, colour = '#8c4f3e', w = .6, d = .56, material = 'brick') =>
  ({ kind: 'chimney', pos, datum, height, w, d, material, colour, capColour: '#8f8b84' });
// A shrub against any wall (frontage.bush always lands on the front).
export const shrub = (u, w, h, face = 'front', colour = '#4a6630', out = .8) => ({ kind: 'shrub', u, w, h, colour, out, face });
export const wainscot = (face, u0, u1, y1, colour, material = 'brick') => ({ kind: 'cladding', face, u0, u1, y0: -.08, y1, colour, material });
export const fence = (path, height, colour, finish) => ({ kind: 'board-fence', path, height, colour, ...(finish ? { finish } : {}) });
// A roof section from world bounds on the north-south grid; w runs along z, d along x.
// run 'ns' puts the ridge along z, 'ew' along x.
export function box([x0, z0], [x1, z1], datum, eave, ridge, type = 'gable', run = 'ns', extra = {}) {
  return { c: [+((x0 + x1) / 2).toFixed(2), +((z0 + z1) / 2).toFixed(2)], angle: 0, w: +Math.abs(z1 - z0).toFixed(2),
    d: +Math.abs(x1 - x0).toFixed(2), datum, eave, ridge, type, ridgeDir: run === 'ns' ? 0 : +(Math.PI / 2).toFixed(4), ...extra };
}

// Roof sections refitted to the laser scan: sections(heading, datum, [x, z, w, d, eave, ridge, type, run], …).
// w runs along the heading, d across it; the ridge follows w, or d when run is 'd'.
export const sections = (angle, datum, ...rows) => rows.map(([x, z, w, d, eave, ridge, type = 'gable', run = 'w', extra]) => ({
  c: [x, z], w, d, angle, datum, eave, ridge, type, ridgeDir: +(run === 'd' ? angle + Math.PI / 2 : angle).toFixed(4),
  heading: 'compass', continuous: true, ...extra }));

// Roof sections in a building's own frame (u to the viewer's right facing
// the front, v toward the street, metres from the outline's box centre):
// frame(cx, cz, front, datum) returns (u0, u1, v0, v1, eave, ridge, type,
// along) where along 'u' runs the ridge across the front, 'v' toward it.
export function frame(cx, cz, F, datum) {
  const r = [-Math.cos(F), -Math.sin(F)], f = [Math.sin(F), -Math.cos(F)];
  return (u0, u1, v0, v1, eave, ridge, type = 'gable', along = 'u', extra = {}) => {
    const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
    return { c: [+(cx + u * r[0] + v * f[0]).toFixed(2), +(cz + u * r[1] + v * f[1]).toFixed(2)], angle: +F.toFixed(4),
      w: +(v1 - v0).toFixed(2), d: +(u1 - u0).toFixed(2), datum, eave, ridge, type,
      ridgeDir: +(along === 'v' ? F : F + Math.PI / 2).toFixed(4), ...extra };
  };
}
// A world point in a building's frame.
export const at = (cx, cz, F) => (u, v) => [+(cx - u * Math.cos(F) + v * Math.sin(F)).toFixed(2), +(cz - u * Math.sin(F) - v * Math.cos(F)).toFixed(2)];

// Several sashes under one casing: two or three equal lights, or a wide middle light.
export const pair = (u, w, y = .9, h = 1.3, face = 'front') => ({ ...sash(u, w, null, y, h, face), layout: 'double-vertical' });
export const three = (u, w, y = .9, h = 1.3, face = 'front') => ({ ...sash(u, w, null, y, h, face), layout: 'triple-vertical' });
export const triple = (u, w, y = .9, h = 1.35, face = 'front') => ({ kind: 'window', u, w, face, y, h, style: 'picture-group' });
export const glass = (face, u, w, y, h, frame = '#e9e8e2', panes = [1, 1]) => ({ kind: 'window', face, u, w, y, h, style: 'picture', panes, frame });
export const boards = (face, u0, u1, y0, y1, colour, material = 'siding', options) => ({ kind: 'cladding', face, u0, u1, y0, y1, colour, material, ...options });
export const dormer = (u, w, style = 'gable', options) => ({ kind: 'dormer', face: 'front', u, w, style, ...options });

const centre = poly => poly.reduce(([x, z], [a, c]) => [x + a / poly.length, z + c / poly.length], [0, 0]);
const sameSite = (b, at) => b.poly?.length > 2 && Math.hypot(...centre(b.poly).map((v, i) => v - at[i])) < 1.5;
const LIGHT_REACH = 75;

/**
 * A pass from photo rows.
 * homes: [id, { street, camera, views, style, fit, add, kind, from, storeys, roofType, parts, keepFeatures, ... }]:
 *   a full fit, camera within 39 m (applyStreetFit's guard). Everything drawn on the walls comes from the row.
 * light: [id, { street, camera, views, kind, from, storeys, roofType, parts, style }]: seen from up to 75 m or partly
 *   hidden. The measured outline and roof and the generated openings stay; style sets only what the photo shows.
 *   With an `add` list (and `fit`) the photo shows the openings too: they replace the generated ones, as in a full row.
 * gone: [id, { views, seen, at }]: the photos show a lawn or lot there. at: the outline centre.
 * again: true on a row: the first survey had styled this building by eye; the row's clearer picture replaces that.
 */
export function photoPass({ name, homes = [], light = [], gone = [] }) {
  const table = rows => new Map(rows);
  const full = table(homes), far = table(light), out = table(gone);
  if (new Set([...full.keys(), ...far.keys(), ...out.keys()]).size !== homes.length + light.length + gone.length) {
    throw new Error(name + ': an id is listed twice');
  }
  const roof = (b, { parts, roofType }) => parts ?? (roofType && b.roofParts?.length ? b.roofParts.map(p => ({ ...p, type: roofType })) : null);

  // A light row that lists its openings.
  function withOpenings(b, { street, camera, views, style, add, fit: walls, outline, planting, entryWalk, driveway }, measured, facts) {
    const { workshop, ...seen } = applyStreetFit(b, { keep: () => false, style, add, outline, planting, entryWalk, driveway,
      fit: { ...walls, ...(measured ? { parts: measured } : {}) }, streetReference: { street, camera, views, maxDistance: LIGHT_REACH } }, LIGHT_REACH);
    return { ...seen, ...facts, style: { ...seen.style, photoReference: { street, camera, views } } };
  }

  function fit(b) {
    if (!b || b.fit?.streetReference || b.style?.source === 'seen') return b;
    const row = full.get(b.id) ?? far.get(b.id);
    if (!row || (row.from && b.kind !== row.from)) return b;
    const { street, camera, views, kind, from, roofType, parts, storeys, extra, keepFeatures, maxDistance, again: redone, ...survey } = row;
    const facts = { ...(kind ? { kind } : {}), ...(storeys ? { storeys } : {}), ...extra };
    const measured = roof(b, row);
    if (far.has(b.id)) {
      if (!b.poly?.some(([x, z]) => Math.hypot(x - camera[0], z - camera[1]) < LIGHT_REACH)) return b;
      if (row.add) return withOpenings(b, row, measured, facts);
      return { ...b, ...(row.outline ? { poly: row.outline } : {}), ...(measured ? { roofParts: measured } : {}), ...facts,
        style: { ...b.style, ...row.style, source: 'seen', photoReference: { street, camera, views } } };
    }
    const fitted = applyStreetFit(b, { keep: keepFeatures ?? (() => false), ...survey,
      streetReference: { street, camera, views, ...(maxDistance ? { maxDistance } : {}) },
      ...(measured ? { fit: { ...survey.fit, parts: measured } } : {}) });
    if (fitted === b) return b;
    // Photographed walls and doors replace the roll-up fronts guessed for a workshop.
    const { workshop, ...seen } = fitted;
    return { ...seen, ...facts };
  }

  const again = new Set([...full, ...far].filter(([, row]) => row.again).map(([id]) => id));

  return {
    name, fit, homeIds: [...full.keys()], lightIds: [...far.keys()], goneIds: [...out.keys()],
    finish(course) {
      if (!Array.isArray(course.buildings)) return;
      // street-view-blocks.js leaves buildings with a surveyed style alone, so these are refitted here.
      if (again.size) course.buildings.forEach((b, i) => {
        if (!again.has(b?.id) || b.fit?.streetReference || b.style?.photoReference) return;
        const bare = { ...b, style: { ...b.style, source: undefined } }, fitted = fit(bare);
        if (fitted !== bare) course.buildings[i] = fitted;
      });
      if (!out.size) return;
      const removed = course.buildings.filter(b => out.has(b?.id) && sameSite(b, out.get(b.id).at));
      if (!removed.length) return;
      const drop = new Set(removed);
      course.buildings.splice(0, Infinity, ...course.buildings.filter(b => !drop.has(b)));
      course.vacatedLots = [...(course.vacatedLots ?? []), ...removed.map(({ id, poly }) => ({ id, poly }))];
    },
  };
}
