// MUTCD road signs for the photo-fitted streetscape: standard shapes, colours and sizes (the
// conventional-road column of the 2009 MUTCD sign tables), aluminium backs, and galvanised
// U-channel, square-tube or timber posts, with street-name blades on top where the photos show
// them. Each face is a coloured polygon in the street mesh with its legend and symbols painted
// into the shared sign atlas (drawLettering), so the whole legend costs one quad.
//
// Item: { type: 'road-sign', sign: <kind>, x, z, heading (the way the face points), post:
//   'u-channel'|'square'|'wood'|'pole'|'signal', mph?, text?: [lines], route?, plaque?, arrow?:
//   'left'|'right', tracks?, flashers?, also?: [{ sign, ... } below the main sign], blades? }
import { MAT } from './houses.js';

const IN = 0.0254;
const INK = {
  red: '#c8102e', white: '#f8f8f4', black: '#161616', yellow: '#f7c600', fyg: '#c6dc1e', green: '#006b45',
  aluminium: '#a9afb1',
};

// w/h in inches. Diamonds give the side length; the panel is the rotated square.
export const ROAD_SIGNS = {
  'yield': { w: 36, h: 31.2, shape: 'triangle', face: 'white', code: 'R1-2' },
  'speed-limit': { w: 24, h: 30, shape: 'rect', face: 'white', code: 'R2-1' },
  'one-way': { w: 36, h: 12, shape: 'rect', face: 'black', code: 'R6-1' },
  'do-not-enter': { w: 30, h: 30, shape: 'rect', face: 'white', code: 'R5-1' },
  'wrong-way': { w: 36, h: 24, shape: 'rect', face: 'red', code: 'R5-1a' },
  'no-parking': { w: 12, h: 18, shape: 'rect', face: 'white', code: 'R7-1' },
  'regulatory': { w: 24, h: 30, shape: 'rect', face: 'white' },
  'children-at-play': { w: 30, h: 30, shape: 'diamond', face: 'yellow' },
  'pedestrian-crossing': { w: 30, h: 30, shape: 'diamond', face: 'fyg', code: 'W11-2' },
  'school-zone': { w: 36, h: 36, shape: 'pentagon', face: 'fyg', code: 'S1-1' },
  'school-speed': { w: 24, h: 48, shape: 'rect', face: 'white', code: 'S5-1' },
  'railroad-advance': { w: 36, h: 36, shape: 'circle', face: 'yellow', code: 'W10-1' },
  'dead-end': { w: 30, h: 30, shape: 'diamond', face: 'yellow', code: 'W14-1' },
  'no-outlet': { w: 30, h: 30, shape: 'diamond', face: 'yellow', code: 'W14-2' },
  'stop-ahead': { w: 30, h: 30, shape: 'diamond', face: 'yellow', code: 'W3-1' },
  'warning': { w: 30, h: 30, shape: 'diamond', face: 'yellow' },
  'route-us': { w: 24, h: 24, shape: 'rect', face: 'black', code: 'M1-4' },
  'route-mo': { w: 24, h: 24, shape: 'rect', face: 'white', code: 'M1-5' },
  'plaque': { w: 24, h: 12, shape: 'rect', face: 'white', code: 'M3/M4' },
  'arrow-plaque': { w: 21, h: 15, shape: 'rect', face: 'white', code: 'M6-1' },
  'playground': { w: 24, h: 18, shape: 'rect', face: 'yellow', code: 'W15-1P' },
  'tracks': { w: 27, h: 13.5, shape: 'rect', face: 'white', code: 'R15-2P' },
  'guide': { w: 36, h: 18, shape: 'rect', face: 'green' },
  'crossbuck': { w: 48, h: 9, shape: 'crossbuck', face: 'white', code: 'R15-1' },
};

const DEFAULT_TEXT = {
  'children-at-play': ['CHILDREN', 'AT PLAY'], 'dead-end': ['DEAD', 'END'], 'no-outlet': ['NO', 'OUTLET'],
  'no-parking': ['NO', 'PARKING', 'ANY', 'TIME'], 'wrong-way': ['WRONG', 'WAY'],
};

/** Panel size in metres (diamonds as their bounding square). */
export function signSize(kind) {
  const s = ROAD_SIGNS[kind] ?? ROAD_SIGNS.regulatory;
  if (s.shape === 'diamond') return [s.w * IN * Math.SQRT2, s.h * IN * Math.SQRT2];
  return [s.w * IN, s.h * IN];
}

// Outline in panel metres (u to the viewer's right, v up), counter-clockwise from the front.
function outline(shape, w, h) {
  const W = w / 2, H = h / 2;
  if (shape === 'diamond') return [[0, -H], [W, 0], [0, H], [-W, 0]];
  if (shape === 'triangle') return [[-W, H], [0, -H], [W, H]];
  if (shape === 'pentagon') return [[-W, -H], [W, -H], [W, 0], [0, H], [-W, 0]];
  if (shape === 'circle' || shape === 'octagon') {
    const n = shape === 'circle' ? 24 : 8, off = shape === 'octagon' ? Math.PI / 8 : 0;
    return Array.from({ length: n }, (_, i) => [W * Math.cos(off + i * 2 * Math.PI / n), H * Math.sin(off + i * 2 * Math.PI / n)]);
  }
  // Rectangles with the standard rounded corners.
  const r = Math.min(w, h) * 0.07, pts = [];
  for (const [cx, cy, a0] of [[W - r, -H + r, -Math.PI / 2], [W - r, H - r, 0], [-W + r, H - r, Math.PI / 2], [-W + r, -H + r, Math.PI]]) {
    for (let i = 0; i <= 3; i++) pts.push([cx + r * Math.cos(a0 + i * Math.PI / 6), cy + r * Math.sin(a0 + i * Math.PI / 6)]);
  }
  return pts;
}

// ---- legend painting (canvas, inside one atlas row) ----
const font = (ctx, px) => { ctx.font = `bold ${px}px Helvetica, Arial, sans-serif`; };
function path(ctx, pts, W, H, w, h, inset = 0) {
  const sx = W / w, sy = H / h;
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  ctx.beginPath();
  pts.forEach(([u, v], i) => {
    // Pull towards the centroid for borders (good enough for convex sign shapes).
    const k = inset ? 1 - inset : 1;
    const x = (cx + (u - cx) * k + w / 2) * sx, y = (h / 2 - (cy + (v - cy) * k)) * sy;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  });
  ctx.closePath();
}
function lines(ctx, list, W, H, { top = 0.5, gap, size, colour }) {
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  list.forEach((line, i) => {
    let px = size * H;
    font(ctx, px);
    const width = ctx.measureText(line).width;
    if (width > W * 0.8) { px *= W * 0.8 / width; font(ctx, px); }
    ctx.fillText(line, W / 2, (top + (i - (list.length - 1) / 2) * gap) * H);
  });
}
function figure(ctx, cx, cy, s, colour, child = false) {
  // A walking figure (W11-2 / S1-1 style) centred at (cx, cy), s = figure height in px.
  ctx.fillStyle = ctx.strokeStyle = colour;
  ctx.lineWidth = s * 0.11;
  ctx.lineCap = 'round';
  const head = s * (child ? 0.1 : 0.085);
  ctx.beginPath(); ctx.arc(cx + s * 0.04, cy - s * 0.4, head, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.02, cy - s * 0.27); ctx.lineTo(cx - s * 0.02, cy + s * 0.05); // body
  ctx.moveTo(cx - s * 0.02, cy + s * 0.05); ctx.lineTo(cx - s * 0.17, cy + s * 0.48); // back leg
  ctx.moveTo(cx - s * 0.02, cy + s * 0.05); ctx.lineTo(cx + s * 0.12, cy + s * 0.25); ctx.lineTo(cx + s * 0.1, cy + s * 0.48);
  ctx.moveTo(cx + s * 0.01, cy - s * 0.2); ctx.lineTo(cx + s * 0.19, cy - s * 0.02); // arms
  ctx.moveTo(cx + s * 0.01, cy - s * 0.2); ctx.lineTo(cx - s * 0.16, cy - s * 0.05);
  ctx.stroke();
}
function arrow(ctx, W, H, left, colour) {
  // R6-1 arrow: shaft with an arrowhead filling most of the panel.
  const m = (x) => left ? W - x : x;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(m(W * 0.05), H * 0.3); ctx.lineTo(m(W * 0.76), H * 0.3); ctx.lineTo(m(W * 0.76), H * 0.12);
  ctx.lineTo(m(W * 0.96), H * 0.5); ctx.lineTo(m(W * 0.76), H * 0.88); ctx.lineTo(m(W * 0.76), H * 0.7);
  ctx.lineTo(m(W * 0.05), H * 0.7); ctx.closePath(); ctx.fill();
}
function usShield(ctx, W, H) {
  // White US route shield on the black M1-4 square.
  ctx.fillStyle = INK.white;
  ctx.beginPath();
  ctx.moveTo(W * 0.1, H * 0.1); ctx.quadraticCurveTo(W * 0.3, H * 0.16, W * 0.5, H * 0.08);
  ctx.quadraticCurveTo(W * 0.7, H * 0.16, W * 0.9, H * 0.1);
  ctx.quadraticCurveTo(W * 0.94, H * 0.62, W * 0.5, H * 0.93);
  ctx.quadraticCurveTo(W * 0.06, H * 0.62, W * 0.1, H * 0.1);
  ctx.fill();
}

function paint(kind, item) {
  const spec = ROAD_SIGNS[kind] ?? ROAD_SIGNS.regulatory;
  const [w, h] = signSize(kind);
  const pts = outline(spec.shape, w, h);
  return (ctx, W, H) => {
    if (typeof ctx.moveTo !== 'function') { ctx.fillText(kind); return; } // headless label check
    const face = INK[spec.face];
    path(ctx, pts, W, H, w, h);
    ctx.fillStyle = face;
    ctx.fill();
    const border = (colour, inset, width = 0.035) => {
      path(ctx, pts, W, H, w, h, inset);
      ctx.strokeStyle = colour; ctx.lineWidth = Math.min(W, H) * width; ctx.stroke();
    };
    const text = item.text ?? DEFAULT_TEXT[kind];
    if (spec.shape === 'diamond') {
      border(INK.black, 0.09);
      if (kind === 'pedestrian-crossing') figure(ctx, W / 2, H / 2, H * 0.5, INK.black);
      else if (kind === 'stop-ahead') {
        const r = H * 0.14;
        ctx.fillStyle = INK.red; ctx.beginPath();
        for (let i = 0; i < 8; i++) ctx.lineTo(W / 2 + r * Math.cos((i + .5) * Math.PI / 4), H * 0.62 + r * Math.sin((i + .5) * Math.PI / 4));
        ctx.fill();
        ctx.fillStyle = INK.black; ctx.fillRect(W * 0.47, H * 0.24, W * 0.06, H * 0.2);
        ctx.beginPath(); ctx.moveTo(W * 0.42, H * 0.27); ctx.lineTo(W / 2, H * 0.17); ctx.lineTo(W * 0.58, H * 0.27); ctx.fill();
      } else lines(ctx, text ?? [], W, H, { top: 0.5, gap: 0.15, size: text?.length > 2 ? 0.1 : 0.13, colour: INK.black });
      return;
    }
    switch (kind) {
      case 'yield':
        path(ctx, pts, W, H, w, h, 0.42); ctx.fillStyle = INK.white; ctx.fill();
        lines(ctx, ['YIELD'], W, H, { top: 0.3, gap: 0, size: 0.12, colour: INK.red });
        break;
      case 'speed-limit':
        border(INK.black, 0.06);
        lines(ctx, ['SPEED', 'LIMIT'], W, H, { top: 0.23, gap: 0.15, size: 0.13, colour: INK.black });
        lines(ctx, [String(item.mph ?? 25)], W, H, { top: 0.67, gap: 0, size: 0.42, colour: INK.black });
        break;
      case 'one-way':
        border(INK.white, 0.06, 0.05);
        arrow(ctx, W, H, item.arrow === 'left', INK.white);
        lines(ctx, ['ONE WAY'], W * (item.arrow === 'left' ? 1.08 : 0.92), H, { top: 0.5, gap: 0, size: 0.3, colour: INK.black });
        break;
      case 'do-not-enter':
        ctx.fillStyle = INK.red; ctx.beginPath(); ctx.arc(W / 2, H / 2, W * 0.46, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = INK.white; ctx.fillRect(W * 0.17, H * 0.43, W * 0.66, H * 0.14);
        lines(ctx, ['DO NOT'], W, H, { top: 0.29, gap: 0, size: 0.13, colour: INK.white });
        lines(ctx, ['ENTER'], W, H, { top: 0.72, gap: 0, size: 0.13, colour: INK.white });
        break;
      case 'wrong-way':
        border(INK.white, 0.06, 0.04);
        lines(ctx, text, W, H, { top: 0.5, gap: 0.33, size: 0.27, colour: INK.white });
        break;
      case 'no-parking': {
        border(INK.red, 0.08, 0.05);
        lines(ctx, text, W, H, { top: 0.5, gap: 0.8 / Math.max(2, text.length), size: 0.13, colour: INK.red });
        break;
      }
      case 'school-zone':
        border(INK.black, 0.08);
        figure(ctx, W * 0.4, H * 0.58, H * 0.5, INK.black, true);
        figure(ctx, W * 0.62, H * 0.62, H * 0.42, INK.black, true);
        break;
      case 'school-speed':
        border(INK.black, 0.04);
        ctx.fillStyle = INK.fyg; ctx.fillRect(W * 0.06, H * 0.04, W * 0.88, H * 0.17);
        lines(ctx, ['SCHOOL'], W, H, { top: 0.125, gap: 0, size: 0.09, colour: INK.black });
        lines(ctx, ['SPEED', 'LIMIT'], W, H, { top: 0.33, gap: 0.09, size: 0.075, colour: INK.black });
        lines(ctx, [String(item.mph ?? 20)], W, H, { top: 0.58, gap: 0, size: 0.24, colour: INK.black });
        lines(ctx, text ?? ['WHEN', 'FLASHING'], W, H, { top: 0.84, gap: 0.075, size: 0.065, colour: INK.black });
        break;
      case 'railroad-advance':
        border(INK.black, 0.07);
        ctx.strokeStyle = INK.black; ctx.lineWidth = W * 0.07;
        ctx.beginPath(); ctx.moveTo(W * 0.25, H * 0.2); ctx.lineTo(W * 0.75, H * 0.8); ctx.moveTo(W * 0.75, H * 0.2); ctx.lineTo(W * 0.25, H * 0.8); ctx.stroke();
        ctx.fillStyle = INK.black; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; font(ctx, H * 0.24);
        ctx.fillText('R', W * 0.23, H * 0.5); ctx.fillText('R', W * 0.77, H * 0.5);
        break;
      case 'route-us':
        usShield(ctx, W, H);
        lines(ctx, [String(item.route ?? '')], W, H, { top: 0.52, gap: 0, size: String(item.route ?? '').length > 2 ? 0.36 : 0.46, colour: INK.black });
        break;
      case 'route-mo':
        // Lettered supplemental routes are a plain bordered square; numbered routes carry MISSOURI
        // over the number (the state's keystone-style outline is simplified to the square here).
        border(INK.black, 0.06, 0.05);
        if (/^[A-Z]{1,2}$/.test(String(item.route ?? ''))) {
          lines(ctx, [String(item.route)], W, H, { top: 0.52, gap: 0, size: 0.62, colour: INK.black });
        } else {
          lines(ctx, ['MISSOURI'], W, H, { top: 0.2, gap: 0, size: 0.11, colour: INK.black });
          lines(ctx, [String(item.route ?? '')], W, H, { top: 0.6, gap: 0, size: 0.44, colour: INK.black });
        }
        break;
      case 'arrow-plaque':
        border(INK.black, 0.07, 0.05);
        ctx.save(); ctx.translate(W * 0.15, H * 0.2); ctx.scale(0.7, 0.6);
        arrow(ctx, W, H, item.arrow === 'left', INK.black);
        ctx.restore();
        break;
      case 'playground':
        border(INK.black, 0.07);
        figure(ctx, W * 0.42, H * 0.56, H * 0.62, INK.black, true);
        figure(ctx, W * 0.6, H * 0.6, H * 0.5, INK.black, true);
        break;
      case 'tracks':
        border(INK.black, 0.08);
        lines(ctx, [`${item.tracks ?? 2} TRACKS`], W, H, { top: 0.5, gap: 0, size: 0.45, colour: INK.black });
        break;
      case 'crossbuck':
        border(INK.black, 0.1, 0.07);
        lines(ctx, [item.text?.[0] ?? 'RAILROAD'], W, H, { top: 0.5, gap: 0, size: 0.62, colour: INK.black });
        break;
      case 'guide':
        border(INK.white, 0.06, 0.04);
        lines(ctx, text ?? [], W, H, { top: 0.5, gap: 0.3, size: 0.24, colour: INK.white });
        break;
      default: // plaques and generic regulatory panels
        border(INK.black, kind === 'plaque' ? 0.08 : 0.06);
        lines(ctx, text ?? [], W, H, { top: 0.5, gap: 0.8 / Math.max(2, (text ?? []).length + 0.5), size: kind === 'plaque' ? 0.45 : 0.14, colour: INK.black });
    }
  };
}

/** The panels on one post, top to bottom: plaques above route shields, supplements below. */
export function signPanels(item) {
  const main = { ...item, sign: item.sign };
  const above = [], below = [];
  if (item.plaque && /^route-/.test(item.sign)) above.push({ sign: 'plaque', text: [String(item.plaque).toUpperCase()] });
  else if (item.plaque && ROAD_SIGNS[item.plaque]) below.push({ sign: item.plaque });
  if (item.sign === 'crossbuck' && item.tracks > 1) below.push({ sign: 'tracks', tracks: item.tracks });
  for (const extra of item.also ?? []) {
    const sign = extra.sign ?? extra.kind;
    if (!ROAD_SIGNS[sign]) continue;
    below.push({ ...extra, sign, text: Array.isArray(extra.text) ? extra.text : extra.text ? [extra.text] : undefined });
  }
  return [...above, main, ...below];
}

/**
 * Build one road-sign assembly. `kit` carries streetkit's helpers: box, lin, zinc, C,
 * buildStreetNames. Returns nothing; faces go into buf and legends into signs.
 */
export function buildRoadSign(buf, signs, item, ground, kit) {
  const { box, lin, zinc, C, buildStreetNames } = kit;
  const { x, z, heading } = item;
  const y = ground(x, z);
  const fx = Math.sin(heading), fz = -Math.cos(heading);
  const mounted = item.post === 'pole' || item.post === 'signal';
  const offset = item.offset ?? (mounted ? 0.2 : 0.03);
  const ox = x + fx * offset, oz = z + fz * offset;
  const point = (u, v, d) => [ox + fz * u + fx * d, v, oz - fx * u + fz * d];

  if (item.sign === 'crossbuck') return buildCrossbuck(buf, signs, item, y, point, kit);

  const panels = signPanels(item);
  const gap = 0.05;
  const sizes = panels.map(p => signSize(p.sign));
  const stack = sizes.reduce((a, [, h]) => a + h, 0) + gap * (panels.length - 1);
  const bottom = item.base ?? (mounted ? 2.3 : 2.13); // 7 ft to the bottom of the lowest sign
  let top = y + bottom + stack;
  for (const [i, panel] of panels.entries()) {
    const [w, h] = sizes[i];
    const spec = ROAD_SIGNS[panel.sign] ?? ROAD_SIGNS.regulatory;
    const cy = top - h / 2;
    const pts = outline(spec.shape, w, h);
    buf.face(pts.map(([u, v]) => point(u, cy + v, 0.012)), lin(INK[spec.face]), MAT.PLAIN);
    buf.face(pts.map(([u, v]) => point(u, cy + v, 0.004)).reverse(), lin(INK.aluminium), MAT.METAL);
    signs.push({ kind: 'road-sign', text: panel.sign, painted: true, drawLettering: paint(panel.sign, panel),
      corners: [point(-w / 2, cy - h / 2, 0.016), point(w / 2, cy - h / 2, 0.016), point(w / 2, cy + h / 2, 0.016), point(-w / 2, cy + h / 2, 0.016)] });
    top -= h + gap;
  }
  if (mounted) return;
  const head = y + bottom + stack + (item.blades ? 0.12 : 0.04);
  const [pw, pd, colour, mat] = item.post === 'square' ? [0.051, 0.051, zinc, MAT.METAL]
    : item.post === 'wood' ? [0.1, 0.1, C.wood, MAT.WOOD] : [0.076, 0.036, zinc, MAT.METAL];
  box(buf, x, y - 0.6, z, pw, head - y + 0.6, pd, heading, colour, mat);
  if (item.blades?.length) buildStreetNames(buf, signs, { x, z, blades: item.blades }, head);
}

function buildCrossbuck(buf, signs, item, y, point, { box, lin, zinc, C }) {
  const { x, z, heading } = item;
  const flashers = item.flashers ?? /flash|gate/i.test(String(item.note ?? '') + String(item.text ?? ''));
  const centre = y + (flashers ? 3.75 : 2.9);
  const [w, h] = signSize('crossbuck');
  for (const [side, word] of [[1, 'RAILROAD'], [-1, 'CROSSING']]) {
    const a = side * Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
    const rot = ([u, v]) => [u * c - v * s, u * s + v * c];
    const pts = outline('rect', w, h).map(rot);
    const d = side > 0 ? 0.03 : 0.018;
    buf.face(pts.map(([u, v]) => point(u, centre + v, d)), lin(INK.white), MAT.PLAIN);
    buf.face(pts.map(([u, v]) => point(u, centre + v, d - 0.008)).reverse(), lin(INK.aluminium), MAT.METAL);
    // The legend quad follows the blade (atlas quads only need their four corners).
    const q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(rot);
    signs.push({ kind: 'road-sign', text: 'crossbuck', painted: true, drawLettering: paint('crossbuck', { text: [word] }),
      corners: q.map(([u, v]) => point(u, centre + v, d + 0.004)) });
  }
  let low = centre - 0.75;
  if (item.tracks > 1) {
    const [tw, th] = signSize('tracks');
    const cy = low - th / 2;
    const pts = outline('rect', tw, th);
    buf.face(pts.map(([u, v]) => point(u, cy + v, 0.03)), lin(INK.white), MAT.PLAIN);
    buf.face(pts.map(([u, v]) => point(u, cy + v, 0.022)).reverse(), lin(INK.aluminium), MAT.METAL);
    signs.push({ kind: 'road-sign', text: 'tracks', painted: true, drawLettering: paint('tracks', item),
      corners: [point(-tw / 2, cy - th / 2, .034), point(tw / 2, cy - th / 2, .034), point(tw / 2, cy + th / 2, .034), point(-tw / 2, cy + th / 2, .034)] });
    low -= th + 0.08;
  }
  box(buf, x, y - 0.6, z, 0.11, centre - y + 1.25, 0.11, heading, zinc, MAT.METAL);
  if (!flashers) return;
  // Active crossing (photos at W 3rd St): a crossarm with two flashing-light units on black
  // backgrounds, a bell on top and a gate mechanism with its arm raised.
  const lampY = y + 2.75;
  const fx = Math.sin(heading), fz = -Math.cos(heading);
  box(buf, x + fx * 0.1, lampY, z + fz * 0.1, 1.7, 0.08, 0.08, heading, zinc, MAT.METAL);
  for (const u of [-0.66, 0.66]) {
    const [px, , pz] = point(u, 0, 0.16);
    box(buf, px, lampY - 0.3, pz, 0.6, 0.6, 0.04, heading, C.black, MAT.PLAIN);
    const r = 0.15, lens = [];
    for (let i = 0; i < 12; i++) lens.push(point(u + r * Math.cos(i * Math.PI / 6), lampY + r * Math.sin(i * Math.PI / 6), 0.19));
    buf.face(lens, lin('#7a1010'), MAT.PLAIN);
  }
  box(buf, x, centre + 0.85, z, 0.22, 0.2, 0.22, heading, C.black, MAT.METAL);
  const rx = Math.cos(heading), rz = Math.sin(heading);
  const gx = x - rx * 0.55 - fx * 0.25, gz = z - rz * 0.55 - fz * 0.25;
  box(buf, gx, y - 0.1, gz, 0.4, 1.3, 0.4, heading, zinc, MAT.METAL);
  for (let i = 0; i < 6; i++) {
    box(buf, gx, y + 1.2 + i * 1.0, gz, 0.1, 1.0, 0.1, heading, i % 2 ? lin(INK.red) : lin(INK.white), MAT.PLAIN);
  }
}
