// Road vehicles at real-world size, described by a few curves each and drawn from one smooth surface (car-shape.js):
// rounded noses and tails, cut wheel arches with liners, shut lines and hinged doors, tagged glass panes and generic
// fascias. Each body follows the proportions, lamps and grille of the real car it is named after (car-models.js), drawn
// from our own curves and without badges. Parts are laid on in car-parts.js; the paint shader draws their fine detail.
// Model space is metres with x right, y up and the nose towards -z, ground at y = 0.
// Each body is built at a level of detail: 'near' (whose doors open on a cabin), 'mid' or 'far'.
import { ROOF_PANE, LIVERY_WHITE } from './fleet-detail.js';
import { CAR_MODELS, carModel } from './vehicle-variants.js';
import { Cab, Lid, Shell, Skin, mirrorTag, smooth, spline } from './car-shape.js';
import {
  AMBER, BEDLINER, BLACK, CABIN, CHROME, CLAD, DECK, DIAMOND, FINE, GLASS, GRILLE, HEAD, LAMP, LINER, MESH, PAINT, PLAIN, REFLECTOR, REVERSE, SATIN,
  SEAM, SEAT, STEEL, STOP, TAIL, UNDER, along, arch, block, blocks, byHeight, clamp, flare, flipX, grille, handle, lamp, lerp, licence,
  mirrors, panel, panelDetail, plate, roofRails, shutLine, tailpipe, wipers,
} from './car-parts.js';
import * as THREE from 'three';

export { PAINT };
const POLICE_RED = [0.42, 0.02, 0.03], POLICE_BLUE = [0.02, 0.07, 0.42];
// Accessories (finish 9): recovery boards, shown only on the trail trim, and the sprint trim's stripes and second blade.
const SPRINT_GRAPHIC = [.67, .77, .13], SPRINT_AERO = [.049, .054, .062];
const CLUBSPORT_STRIPE = [.73, .56, .29]; // finish 8
const TRAIL_METAL = [0.063, 0.074, 0.082], TRAIL_BOARD = [0.62, 0.29, 0.071];

/** Doors a caller can open: index into `doorOpen`. The driver sits on the left. */
export const CAR_DOOR = Object.freeze({ FRONT_LEFT: 0, FRONT_RIGHT: 1, REAR_LEFT: 2, REAR_RIGHT: 3 });
/** Glass panes: bit index into the broken-glass mask. */
export const CAR_PANE = Object.freeze({ WINDSCREEN: 0, REAR: 1, FRONT_LEFT: 2, FRONT_RIGHT: 3, REAR_LEFT: 4, REAR_RIGHT: 5, QUARTER_LEFT: 6, QUARTER_RIGHT: 7 });
const PANE_OF = { front: CAR_PANE.FRONT_RIGHT + 1, rear: CAR_PANE.REAR_RIGHT + 1, quarter: CAR_PANE.QUARTER_RIGHT + 1 };

/** Smooth profile through sorted [z, y] points, level beyond both ends. */
export const curve = spline;

// ---------- the body ----------

const paintOf = (shade) => (shade === PAINT ? FINE.PAINT : shade === LIVERY_WHITE ? FINE.WHITE : 0);
const LOD_ROWS = { near: [0, 1, 2, 3, 4, 5, 6, 7], mid: [0, 1, 3, 5, 7], far: [0, 3, 5, 7] };
const ARCH_STEPS = { near: 8, mid: 6 };
const SHOULDER = { near: [1.5, 2], mid: [2], far: [2] };
const SIDE_ROWS = [0, .07, .16, .36, .58, .73, .82, 1];

/** Plan coordinates round a superellipse corner, spaced by how far the skin has turned. */
function corner(e, angles) {
  // A tight corner needs a column where the flank starts too, or its turn smears along the side.
  return (e < .45 ? [...angles, 90] : angles).map((a) => (a <= 0 ? 0 : Math.atan(Math.tan(a * Math.PI / 180) ** (1 / (2 - e))) / (Math.PI / 2)));
}
const TURNS = { near: [0, 13, 27, 42, 57, 72], mid: [0, 24, 48, 70], far: [0, 45] };

/**
 * The skin's columns, nose to tail: {q, yb the arch edge under it or null, seam: 0 on a shut line, 1 away from it}.
 * `fixed` are depths that need a column (door edges, hood and deck corners).
 */
function columns(B, shell, arches, fixed, seams) {
  const { near, far } = B, lod = near ? 'near' : far ? 'far' : 'mid', list = [];
  // Far off two columns make the opening: a straight top between them and sides that just clear the tyre.
  if (far) arches = arches.map(([za, R, ya]) => [za, R * 1.05, ya]);
  const archY = (z) => {
    for (const [za, R, ya] of arches) if (Math.abs(z - za) < R - 1e-4) return ya + Math.sqrt(R * R - (z - za) ** 2);
    return null;
  };
  const put = (z, rank, seam = 1, h = shell.foot(z) * .7 + shell.low(z) * .3) => { const y = archY(z), q = shell.qz(z, y ?? h); list.push({ q, yb: y, seam, rank, z }); };
  // Round the corners the skin leans, so whether a column stands over an arch depends on where it is at that height.
  const over = (q) => { let y = archY(shell.refZ(q)); for (let k = 0; k < 3 && y !== null; k++) y = archY(shell.at(q, shell.v(q, y), [0, 0, 0])[2]); return y; };
  for (const q of corner(shell.eF, TURNS[lod])) list.push({ q, yb: over(q), seam: 1, rank: q ? 1 : 9, z: shell.refZ(q) });
  for (const q of corner(shell.eR, TURNS[lod])) list.push({ q: 3 - q, yb: over(3 - q), seam: 1, rank: q ? 1 : 9, z: shell.refZ(3 - q) });
  // A wheel opening has upright ends: a full column and, right beside it, the first one over the arch.
  const n = ARCH_STEPS[lod];
  for (const [za, R, ya] of arches) {
    for (const d of [-R, R]) put(za + d, 9.2, 1, ya);
    if (far) for (const k of [-.6, .6]) put(za + k * R, 9.1);
    else for (let k = 0; k <= n; k++) put(za - (R - .003) * Math.cos(Math.PI * k / n), 9.1);
  }
  for (const z of fixed) put(z, 7);
  if (near) for (const z of seams) { put(z, 10, 0); put(z - .014, 9.5); put(z + .014, 9.5); }
  else if (!far) for (const z of seams) put(z, 10);
  list.sort((a, b) => a.q - b.q);
  // Drop the less important of two columns that nearly coincide, then fill long gaps.
  const gap = near ? .035 : far ? .12 : .06, out = [];
  for (const c of list) {
    const p = out.at(-1);
    if (p && Math.abs(c.z - p.z) < gap && Math.abs(c.q - p.q) < .12 && !(c.rank >= 9 && p.rank >= 9)) {
      if (c.rank > p.rank) out[out.length - 1] = c;
    } else out.push(c);
  }
  for (let i = out.length - 1; i > 0; i--) if (out[i].rank >= 9 && out[i - 1].rank < 9 && out[i].z - out[i - 1].z < gap && out[i].q - out[i - 1].q < .12) out.splice(i - 1, 1);
  const longest = near ? .32 : far ? 1.6 : .65, full = [];
  out.forEach((c, i) => {
    if (i) {
      const p = out[i - 1], count = p.q >= .9 && c.q <= 2.1 ? Math.ceil((c.z - p.z) / longest) - 1 : 0;
      for (let k = 1; k <= count; k++) { const z = lerp(p.z, c.z, k / (count + 1)); full.push({ q: shell.qz(z, .5 * (shell.low(z) + shell.foot(z))), yb: archY(z), seam: 1, rank: 0, z }); }
    }
    full.push(c);
  });
  return full;
}

/** Heights of the skin's rows under one column: the body's section lines, squeezed together over a wheel arch. */
function rowHeights(S, shell, col, rows) {
  const z = shell.refZ(col.q), low = shell.low(z), foot = shell.foot(z), side = S.rows ?? SIDE_ROWS;
  const wf = S.front && col.q < 1 ? 1 - smooth(.45, .95, col.q) : 0, wr = S.rear && col.q > 2 ? 1 - smooth(.45, .95, 3 - col.q) : 0;
  const n = rows.length, out = [];
  rows.forEach((r, j) => {
    let y = low + (foot - low) * side[r];
    if (wf && r > 0 && r < 7) y = lerp(y, S.front.rows[r - 1], wf);
    if (wr && r > 0 && r < 7) y = lerp(y, S.rear.rows[r - 1], wr);
    y = Math.min(y, foot - (n - 1 - j) * .002);
    if (col.yb !== null) y = Math.max(y, col.yb + j * Math.min(.02, (foot - col.yb) / (n + 1)));
    out.push(Math.max(y, out.length ? out.at(-1) + .001 : -9));
  });
  return out;
}

const between = (n, m) => {
  const s = [n[0] + m[0], n[1] + m[1], n[2] + m[2]], l = Math.hypot(s[0], s[1], s[2]) || 1;
  return [s[0] / l, s[1] / l, s[2] / l];
};
/** Normal along the shoulder's top edge. Where the hood or deck begins there, both share one, so light runs on over the edge. */
function rimNormal(B, q) {
  const { S, shell } = B, n = shell.normal(q, 2), z = shell.refZ(q), lid = z < S.hood.end ? B.hood : S.deck && z > S.deck.start ? B.deck : null;
  return lid ? between(n, lid.normal(q, 0)) : n;
}

/** The painted lower body between columns, both sides. `look(q, z, row, col)` gives {shade, finish, tag}. */
function skinShell(B, shell, cols, look) {
  const { skin, S } = B, lod = B.near ? 'near' : B.far ? 'far' : 'mid', rows = LOD_ROWS[lod], over = SHOULDER[lod];
  const P = cols.map((c) => {
    const e = c.seam ? PLAIN : [0, 1, 1];
    const V = (v) => ({ p: shell.at(c.q, v, [0, 0, 0]), n: v === 2 ? rimNormal(B, c.q) : shell.normal(c.q, v), e });
    const col = rowHeights(S, shell, c, rows).map((y) => V(shell.v(c.q, y)));
    for (const v of over) col.push(V(v));
    return col;
  });
  // Its vertices with their plan coordinate and height, for parts to be laid on.
  B.net = { P, Q: cols.map((c) => c.q), way: (q) => shell.way(q), A: cols.map((c) => shell.way(c.q)), C: P.map((col) => col.map((v) => v.p[1])) };
  skin.grid(P, (i, j) => look((cols[i].q + cols[i + 1].q) / 2, (cols[i].z + cols[i + 1].z) / 2, j < rows.length - 1 ? rows[j] + (B.far ? 1 : 0) : 7, i)); // a coarse row takes the shade from its middle
  return P;
}

/** Everything the parts need to know about a body's side: door edges, their hinge tags and which door is at a depth. */
function doorsOf(B) {
  const { S, shell } = B, D = S.doors ?? [], out = [];
  for (let d = 0; d < D.length - 1; d++) {
    const z0 = D[d], z1 = D[d + 1], right = d === 0 ? 2 : 4;
    out.push({ z0, z1, tag: S.sliding && d === 1 ? [8, .14, z1 - z0 - .05, 0] : [right, shell.half(z0) + .005, z0, 0] });
  }
  return out;
}

/** Hood, belt ledge, deck and cowl: everything between the shoulder line and the glass. */
function topSkin(B, cols) {
  const { S, shell, cab, skin, near, far } = B, body = S.body ?? PAINT, paint = { shade: body, finish: paintOf(body) };
  const fs = near ? [0, .1, .34, .66, 1] : far ? [0, 1] : [0, .4, 1];
  const lidGrid = (lid, list, look) => {
    const P = list.map((c) => fs.map((f) => ({ p: lid.at(c.q, f, [0, 0, 0]), n: f ? lid.normal(c.q, f) : rimNormal(B, c.q), e: PLAIN })));
    B.nets.set(lid, { P, way: (q) => shell.way(q), A: list.map((c) => shell.way(c.q)), C: P.map(() => fs) });
    skin.grid(P, look);
  };
  const qh = shell.qz(S.hood.end, shell.edge(S.hood.end)), qd = S.deck ? shell.qz(S.deck.start, shell.edge(S.deck.start)) : 3;
  const hoodCols = cols.filter((c) => c.q < qh - .002), deckCols = S.deck ? cols.filter((c) => c.q > qd + .002) : [];
  const E = { q: qh, z: S.hood.end }, D = { q: qd, z: S.deck?.start };
  lidGrid(B.hood, [...hoodCols, E], paint);
  if (S.deck) lidGrid(B.deck, [D, ...deckCols], paint);
  // The ledge under the side glass, with its weather strip.
  const ledge = [E, ...cols.filter((c) => c.q > qh + .002 && c.q < qd - .002), D], strip = S.beltTrim ?? BLACK, tagAt = B.tagAt;
  const P = ledge.map((c) => {
    const e = shell.at(c.q, 2, [0, 0, 0]), n = shell.normal(c.q, 2), s = Math.min(c.q, 3), k = s > 2 ? Math.sin((3 - s) * Math.PI / 2) : 1, w = (S.cab.ledge ?? .03) + .02;
    const inX = s >= 2 ? k : 1, inZ = s >= 2 ? Math.cos((3 - s) * Math.PI / 2) : 0;
    return [{ p: e, n, e: PLAIN }, { p: [Math.max(0, e[0] - w * inX), e[1] + .006, e[2] - w * inZ], n: [n[0] * .3, 1, n[2] * .3], e: PLAIN }];
  });
  skin.grid(P, (i) => {
    const z = (P[i][0].p[2] + P[i + 1][0].p[2]) / 2;
    const shade = S.blind !== undefined && z > S.blind ? body : strip;
    return { shade, finish: paintOf(shade), tag: tagAt(z, 0) };
  });
  // Cowl: the black panel the wipers stand on, from the hood's trailing edge down under the glass.
  const m = near ? 5 : far ? 1 : 3, C = [];
  for (let i = 0; i <= m; i++) {
    const f = i / m, h = B.hood.at(qh, f, [0, 0, 0]), L = cab.loops[0], x = Math.min(h[0], L.half(L.zA) * .985);
    const s = Math.asin(clamp(x / L.half(L.zA), 0, 1) ** (1 / L.eF)) / (Math.PI / 2), g = cab.at(s, .06, [0, 0, 0]);
    C.push([{ p: [h[0], h[1] - .004, h[2]], n: [0, .95, .3] }, { p: [g[0], g[1], g[2] + .01], n: [0, .95, .3] }]);
  }
  skin.grid(C, { shade: BLACK });
}

/**
 * The greenhouse. Stations run from the windscreen's centre round to the back glass; each is a line from the belt to
 * the roof edge given by its coordinate at both ends, and a cell between two of them is glass, seal, post or panel.
 */
function greenhouse(B) {
  const { S, cab, skin, near, far } = B, G = S.glass, body = S.body ?? PAINT, roof = S.roof ?? body;
  const lines = [], kinds = [];
  const to = (sb, st, kind) => { if (lines.length) kinds.push(kind); lines.push([sb, st]); };
  const z = (zb, zt, kind) => to(cab.sz(0, zb), cab.sz(1, zt), kind);
  const seal = far ? 0 : .02;
  // Away from up close the glass takes in its seals, so the posts stay as slim.
  const glassTo = G.screen + (near ? 0 : .035);
  for (const f of near ? [0, .3, .56, .78, 1] : far ? [0, 1] : [0, .5, 1]) to(f * glassTo, f * glassTo, { is: 'screen' });
  if (near) to(G.screen + .03, G.screen + .03, { is: 'seal' });
  let door = 0;
  for (const p of G.panes) {
    const own = p.door ?? 0;
    // A post between two doors parts in the middle; so does the frame ahead of the first one.
    if (door && own && own !== door && !far) z((p.a[0] + lines.end[0]) / 2, (p.a[1] + lines.end[1]) / 2, { is: 'post', door });
    if (near && p.pane) { z(p.a[0] - seal, p.a[1] - seal, { is: door ? 'post' : 'pillar', door: door ? own : 0 }); z(p.a[0], p.a[1], { is: 'seal', door: own }); }
    else { const d = door ? 0 : .025; z(p.a[0] - d, p.a[1] - d, { is: door ? 'post' : 'pillar', door: door ? own : 0 }); }
    const n = far ? 1 : Math.max(1, Math.round((p.b[0] - p.a[0]) / (near ? .45 : .8)));
    for (let k = 1; k <= n; k++) z(lerp(p.a[0], p.b[0], k / n), lerp(p.a[1], p.b[1], k / n), { is: 'pane', pane: PANE_OF[p.pane], door: own });
    if (near && p.pane) z(p.b[0] + seal, p.b[1] + seal, { is: 'seal', door: own });
    lines.end = [p.b[0] + (near ? seal : 0), p.b[1] + (near ? seal : 0)];
    door = own;
  }
  const back = G.back ?? 3;
  const from = lines.at(-1), turn = back < 3 ? (near ? [.35, .7] : far ? [] : [.5]).map((f) => [lerp(from[0], back, f), lerp(from[1], back, f)]) : far ? [] : [[1.6, 1.6], [1.98, 1.98]].filter(([a]) => a > from[0] + .05);
  for (const [a, b] of turn) to(a, b, { is: 'pillar' });
  if (back < 3) {
    if (near) to(back - .02, back - .02, { is: 'pillar' });
    to(back, back, { is: near ? 'seal' : 'pillar' });
    for (const f of near ? [.35, .7, 1] : [1]) to(lerp(back, 3, f), lerp(back, 3, f), { is: 'back' });
  } else for (const q of [...corner(cab.loops[0].eR, near ? [66, 45, 24] : far ? [45] : [55, 30]).map((a) => 3 - a), 3]) to(q, q, { is: 'pillar' });
  const ts = near ? [0, .05, .5, .94, 1, 1.5, 2] : [0, 1, 2];
  B.roofLid = new Lid((s, out) => cab.at(s, 2, out), { z: (s, zE) => zE, y: spline(S.cab.crest), curl: 2 });
  const rail = (s) => between(cab.normal(s, 2), B.roofLid.normal(s, 0)); // the glass and the roof skin meet in one normal
  const P = lines.map(([sb, st]) => ts.map((t) => { const s = lerp(sb, st, Math.min(t, 1)); return { p: cab.at(s, t, [0, 0, 0]), n: t === 2 ? rail(s) : cab.normal(s, far && t === 1 ? .5 : t), e: PLAIN }; }));
  const post = S.post ?? BLACK, painted = { shade: S.pillar ?? body, finish: paintOf(S.pillar ?? body) }, top = { shade: roof, finish: paintOf(roof) }, dark = { shade: BLACK };
  skin.grid(P, (i, j) => {
    const k = kinds[i], t = (ts[j] + ts[j + 1]) / 2, tag = !far && k.door && t < 1 ? B.doors[k.door - 1]?.tag ?? null : null;
    if (t > 1) return top;
    if (k.is === 'pillar') return painted;
    if (k.is === 'post') return { shade: post, finish: paintOf(post), tag };
    if (k.is === 'seal' || (k.pane !== undefined || k.is !== 'pane') && (t < .05 || t > .94)) return { ...dark, tag };
    if (k.is === 'pane' && !k.pane) return { ...painted, tag };
    const pane = k.is === 'screen' ? CAR_PANE.WINDSCREEN + 1 : k.is === 'back' ? CAR_PANE.REAR + 1 : k.pane;
    return { shade: GLASS, tag: far ? null : [tag?.[0] ?? 0, tag?.[1] ?? 0, tag?.[2] ?? 0, pane] };
  });
  // The roof skin shares the greenhouse's stations, so their edges meet.
  const fs = near ? [0, .28, .62, 1] : far ? [0, 1] : [0, .45, 1];
  skin.grid(lines.map(([, s]) => fs.map((f) => ({ p: B.roofLid.at(s, f, [0, 0, 0]), n: f ? B.roofLid.normal(s, f) : rail(s), e: PLAIN }))), top);
  if (S.sunroof && !far) {
    const [z0, z1] = S.sunroof, L = cab.loops[2];
    skin.patch(B.roofLid, (u, v) => { const zz = lerp(z0, z1, u), s = cab.sz(2, zz); return [s, lerp(1 - .43 / L.half(zz), 1, v)]; }, 2, 1, { shade: ROOF_PANE }, { lift: near ? .003 : .006 });
  }
}

/** Door skins seen from inside, their edges, and the cabin behind them, for when a door opens. */
function openDoors(B, cols) {
  const { S, shell, skin, m } = B;
  for (const { z0, z1, tag } of B.doors) {
    const list = cols.filter((c) => c.z >= z0 - 1e-3 && c.z <= z1 + 1e-3), vs = [.07, .35, .7, 1, 2];
    if (list.length < 2) continue;
    const ring = (c, v, inset) => { const p = shell.at(c.q, Math.max(v, c.yb !== null ? shell.v(c.q, c.yb) + .01 : 0), [0, 0, 0]); p[0] -= inset; return p; };
    skin.grid(list.map((c) => vs.map((v) => ({ p: ring(c, v, .085), n: [-1, 0, 0] }))), { shade: CABIN, tag });
    for (const [v, ny] of [[.07, -1], [2, 1]]) skin.grid(list.map((c) => [0, .085].map((k) => ({ p: ring(c, v, k), n: [0, ny, 0] }))), { shade: ny > 0 ? BLACK : CABIN, tag });
    for (const [c, nz] of [[list[0], -1], [list.at(-1), 1]]) skin.grid(vs.map((v) => [0, .085].map((k) => ({ p: ring(c, v, k), n: [0, 0, nz] }))), { shade: CABIN, tag });
  }
  m.tag = null;
  const { floor, front, rear, half, size: k = 1 } = S.seats, dash = S.cab.base.zA - .1, R = B.cab.loops[2];
  m.box(half * 2, .04, (rear ?? front) - dash + .75, 0, floor, (dash + (rear ?? front) + .45) / 2, CABIN);
  m.box(half * 2, .3, .42, 0, floor + .5, dash + .1, CABIN);
  m.box(R.half(0) * 1.9, .02, R.zB - R.zA, 0, R.y((R.zA + R.zB) / 2) - .05, (R.zA + R.zB) / 2, [.17, .165, .155]);
  const zs = Math.min(front, S.cab.base.z1 - .62); // clear of the back wall in a single cab
  for (const x of [-.4, .4]) {
    m.box(.5, .13 * k, .5, x, floor + .22 * k, zs + .1, SEAT);
    m.box(.48, .62 * k, .13, x, floor + .58 * k, zs + .38, SEAT, -.2);
    m.box(.26, .19 * k, .1, x, floor + .98 * k, zs + .46, SEAT, -.15);
  }
  if (rear) {
    const zb = Math.min(rear + .4, S.cab.base.z1 - .18); // a pickup's bench stands close to the back wall
    m.box(half * 2 - .2, .13, .5, 0, floor + .24, zb - .3, SEAT);
    m.box(half * 2 - .2, .58, .13, 0, floor + .58, zb, SEAT, -.24);
  }
  m.box(.2, .22, .7, 0, floor + .2, front + .05, CABIN);
  m.geometry(new THREE.TorusGeometry(.18, .016, 5, 14), BLACK, new THREE.Matrix4().compose(new THREE.Vector3(-.4, floor + .66 * k, dash + .42), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.42, 0, 0)), new THREE.Vector3(1, 1, 1)));
}

/** An open two-seater: the windscreen's frame, a cabin seen from above at any distance, and the roof folded behind it. */
function openTop(B) {
  const { S, cab, skin, m, near, far } = B, { floor, front, half, size: k = 1 } = S.seats, L = cab.loops[0], w = S.glass.screen, seg = near ? 6 : 3;
  const at = (s, t) => cab.at(s, t, [0, 0, 0]);
  for (const sd of [1, -1]) m.beam(at(sd * w, 0), at(sd * w, 1), .034, .024, BLACK, seg);
  const parts = near ? 6 : 2;
  for (let i = 0; i < parts; i++) m.beam(at(lerp(-w, w, i / parts), 1), at(lerp(-w, w, (i + 1) / parts), 1), .022, .022, BLACK, seg);
  // Trim from the belt down to the floor, all the way round, and the floor.
  const ss = near ? [.8, 1, 1.5, 2, 2.3, 2.6, 3] : [.8, 1, 2, 2.5, 3];
  skin.grid(ss.map((s) => [0, 1].map((d) => { const p = at(s, 0), n = cab.normal(s, 0); return { p: [p[0] - .02 * d, d ? floor : p[1] + .004, p[2]], n: [-n[0], 0, -n[2]], e: PLAIN }; })), { shade: CABIN });
  const x = L.half(L.zA) - .02, dash = L.zA;
  m.quad([-x, floor, dash - .2], [x, floor, dash - .2], [x, floor, L.z1], [-x, floor, L.z1], CABIN, [0, 1, 0]);
  const top = at(w, 0)[1];
  m.extrude([[dash - .28, top + .02], [dash - .02, top + .03], [dash + .04, top - .05], [dash - .02, top - .2], [dash - .28, top - .2]], -half, half, BLACK);
  for (const sx of [-.39, .39]) {
    m.box(.48, .14 * k, .5, sx, floor + .16 * k, front + .06, SEAT);
    m.box(.46, .62 * k, .13, sx, floor + .5 * k, front + .33, SEAT, -.22);
    if (!far) m.box(.24, .18 * k, .09, sx, floor + .9 * k, front + .42, SEAT, -.18);
    // A hoop behind each seat.
    if (near) {
      const y = top - .05, z = L.z1 - .02, P = [[sx - .17, y, z], [sx - .13, y + .23, z], [sx + .13, y + .23, z], [sx + .17, y, z]];
      for (let i = 1; i < 4; i++) m.beam(P[i - 1], P[i], .022, .022, BLACK, 6);
    } else m.box(.32, .2, .05, sx, top + .05, L.z1 - .02, BLACK);
  }
  if (near) {
    m.box(.2, .2, .75, 0, floor + .12, front, CABIN);
    m.geometry(new THREE.TorusGeometry(.175, .015, 5, 14), BLACK, new THREE.Matrix4().compose(new THREE.Vector3(-.39, floor + .5, dash + .2), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.35, 0, 0)), new THREE.Vector3(1, 1, 1)));
  }
  // The folded roof under its cover.
  const zz = S.deck.start, y = B.deck.at(B.shell.qz(zz, B.shell.edge(zz)), 1, [0, 0, 0])[1];
  m.extrude([[zz - .1, y - .1], [zz - .08, y + .012], [zz + .04, y + .03], [zz + .2, y + .012], [zz + .24, y - .06]], -half * .86, half * .86, BLACK);
}

/** Twin stripes over hood and deck, shown only on the roadster's sport trim (finish 8). */
function stripes(B) {
  const { skin, shell, far, near } = B, n = near ? 6 : far ? 2 : 4, look = { shade: CLUBSPORT_STRIPE };
  for (const [lid, z0, z1] of [[B.hood, -1.93, -.66], [B.deck, .86, 1.93]]) {
    // Surface coordinates of a point x metres off the middle.
    const at = (u, x) => { const z = lerp(z0, z1, u), q = shell.qz(z, shell.edge(z)); return [q, 1 - x / Math.max(.13, lid.edge(q, [0, 0, 0])[0])]; };
    if (far) skin.patch(lid, (u, v) => at(u, lerp(.026, .124, v)), n, 1, look, { lift: .016 });
    else for (let k = 0; k < n; k++) skin.lay(B.nets.get(lid), [at(k / n, .026), at((k + 1) / n, .026), at((k + 1) / n, .124), at(k / n, .124)], look, { lift: near ? .003 : .006 });
  }
}

/** Shut lines that never open: hood, trunk, bumper covers, fuel door and door bottoms. */
function shutLines(B) {
  const { S, shell, near } = B, L = S.lines ?? {};
  const dz = (z, h) => (shell.qz(z + .01, h) - shell.qz(z - .01, h)) / .02;
  const vertical = (z0, z1, y0, y1, opt = {}) => shutLine(B, B.net, (u) => { const h = lerp(y0, y1, u); return [shell.qz(lerp(z0, z1, u), h), h]; }, 5, (u) => [dz(lerp(z0, z1, u), lerp(y0, y1, u)), 0], opt);
  const along2 = (z0, z1, y0, y1, n, opt = {}) => shutLine(B, B.net, (u) => { const h = lerp(y0, y1, u); return [shell.qz(lerp(z0, z1, u), h), h]; }, n, [0, 1], opt);
  const over = (lid, q0, q1, f, n) => shutLine(B, B.nets.get(lid), (u) => [lerp(q0, q1, u), f], n, (u) => [0, 1 / Math.max(.2, lid.edge(lerp(q0, q1, u), [0, 0, 0])[0])]);
  const qh = shell.qz(S.hood.end, shell.edge(S.hood.end));
  over(B.hood, L.hood ?? 0, qh, S.hood.cut ?? .1, 12);
  if (S.deck) over(B.deck, shell.qz(S.deck.start, shell.edge(S.deck.start)) + .03, 2.6, .1, 6);
  if (!near) for (const z of S.doors) {
    const shade = S.bodyAt?.(z, 3) ?? PAINT;
    vertical(z, z, Math.max(shell.low(z) + .05, archAt(S, z) + .02), shell.foot(z), { shade, finish: paintOf(shade) });
  }
  for (const [z0, z1, y0, y1] of L.side ?? []) along2(z0, z1, y0, y1, 4);
  for (const [z0, z1, y0, y1] of L.cuts ?? []) vertical(z0, z1, y0, y1);
  for (const [x0, x1, y0, y1] of L.back ?? []) {
    const flat = Math.abs(y1 - y0) < Math.abs(x1 - x0);
    shutLine(B, B.net, (u) => { const h = lerp(y0, y1, u); return [shell.qx(lerp(x0, x1, u), h, true), h]; }, 5,
      flat ? [0, 1] : (u) => { const h = lerp(y0, y1, u), x = lerp(x0, x1, u); return [(shell.qx(x + .01, h, true) - shell.qx(x - .01, h, true)) / .02, 0]; });
  }
  if (!near) return;
  for (const door of B.doors) {
    let { z0, z1 } = door;
    for (const [za, R] of S.arches) { // the door stops at a wheel arch it reaches into
      if (z1 > za - R && z0 < za - R) z1 = za - R;
      else if (z0 < za + R && z1 > za + R) z0 = za + R;
    }
    shutLine(B, B.net, (u) => { const z = lerp(z0, z1, u), low = shell.low(z), h = low + (shell.foot(z) - low) * .07; return [shell.qz(z, h), h]; }, 3, [0, -1], { one: 1, shade: S.rocker ?? PAINT, finish: S.rocker ? 0 : FINE.PAINT });
  }
  if (L.fuel) {
    const [z, h] = L.fuel, r = .085;
    shutLine(B, B.net, (u) => { const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), g = (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** -.2; const yy = h + r * s * g * .8; return [shell.qz(z + r * c * g, yy), yy]; }, 12,
      (u) => { const a = u * Math.PI * 2; return [Math.cos(a) * dz(z, h), Math.sin(a)]; }, { both: false });
  }
}
const archAt = (S, z) => {
  for (const [za, R, ya] of S.arches) if (Math.abs(z - za) < R) return ya + Math.sqrt(R * R - (z - za) ** 2);
  return -1;
};

/** Lamps, grilles, plates and side parts from a model's `face`. */
function dress(B) {
  const { S, shell, near, far } = B, F = S.face;
  for (const h of far ? F.head.slice(0, 1) : F.head) lamp(B, h.at, HEAD, FINE.HEAD, h.style);
  for (const g of far ? F.grilles.filter((k) => !k.both).slice(0, 2) : F.grilles) grille(B, g.at, g.style, { both: g.both, shade: g.shade });
  if (!far) {
    for (const p of F.plates ?? []) plate(B, p.at, p.shade, p);
    licence(B, false, F.licence[0]);
  }
  if (!S.bed) tailLamps(B);
  if (F.stop) stopLamp(B, F.stop);
  F.outline?.(B);
  sideParts(B, F);
  if (far) return;
  if (F.licence[1]) licence(B, true, F.licence[1], { out: F.licence[2] ?? .012 });
  if (near) for (const x of F.pipes ?? []) tailpipe(B, x, F.pipeY ?? .28);
  F.extra?.(B);
}

/** Tail lamps, and the white reversing lamp set into or beside each: always two triangles a side, as the lamp code expects. */
function tailLamps(B) {
  const F = B.S.face;
  for (const t of B.far ? F.tail.slice(0, 1) : F.tail) lamp(B, t.at, TAIL, FINE.TAIL, t.style, { rear: true });
  if (!F.reverse) return;
  const [[x0, y0], [x1], , [, y1]] = F.reverse, P = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => {
    const q = B.shell.qx(x, y, true), p = B.byY.at(q, y, [0, 0, 0]), n = B.byY.normal(q, y);
    return { p: along(p, n, B.far ? .024 : .009), n };
  });
  const d = panelDetail(x1 - x0, y1 - y0, LAMP.BULB);
  [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], k) => { P[k].e = d(u, v); });
  const look = { shade: REVERSE, finish: FINE.REVERSE };
  B.skin.grid([[P[0], P[3]], [P[1], P[2]]], look);
}

/** Centre stop lamp: on the back glass or roof edge ({s, t}) or the tail ({y}). One lens, both sides of the centre. */
function stopLamp(B, { t, y, w = .15, h = .022 }) {
  const { skin, cab, shell, far } = B, lift = far ? .02 : .006;
  const surface = t !== undefined ? cab : B.byY;
  const p = t !== undefined ? cab.at(3, t, [0, 0, 0]) : shell.at(3, shell.v(3, y), [0, 0, 0]);
  // Placed square to the car: a small lens needs no curve.
  const n = surface.normal(t !== undefined ? 2.98 : 2.98, t !== undefined ? t : y), up = Math.hypot(n[1], n[2]) || 1, uy = n[2] / up, uz = -n[1] / up, f = [0, n[1] / up, n[2] / up];
  const v = (a, b) => ({ p: [a * w, p[1] + f[1] * lift + b * h * uy, p[2] + f[2] * lift + b * h * uz], n: f, e: panelDetail(w * 2, h * 2, LAMP.GUIDE)((a + 1) / 2, (b + 1) / 2) });
  skin.quad(v(-1, -1), v(1, -1), v(1, 1), v(-1, 1), STOP, FINE.STOP);
}

/** Mirrors, handles, wipers, markers and mouldings. */
function sideParts(B, F) {
  const { S, near, far, shell, doors } = B;
  if (far) return;
  const M = F.mirror;
  if (M) mirrors(B, M.at, M.size, M.shade ?? PAINT, doors[0]?.tag, M);
  for (const [z, y, shade, len] of F.markers ?? []) plate(B, z < 0 ? [[z, y], [z + (len ?? .1), y], [z + (len ?? .1), y + .032], [z, y + .032]] : [[z - (len ?? .1), y], [z, y], [z, y + .032], [z - (len ?? .1), y + .032]], shade, { rear: z > 0, n: 1 });
  for (const [z0, z1, y0, y1, shade] of F.strips ?? []) {
    for (let k = 0; k < 3; k++) plate(B, [[lerp(z0, z1, k / 3), y0], [lerp(z0, z1, (k + 1) / 3), y0], [lerp(z0, z1, (k + 1) / 3), y1], [lerp(z0, z1, k / 3), y1]], shade, { rear: true, lift: .007 });
  }
  if (!near) return;
  (F.handles ?? []).forEach(([z, y], d) => handle(B, z, y, F.pull ?? .19, F.handle ?? PAINT, paintOf(F.handle ?? PAINT), doors[Math.min(d, doors.length - 1)].tag));
  wipers(B, F.wiper ?? .56, F.blade ?? .56);
  if (F.fin) {
    const p = B.roofLid.at(B.cab.sz(2, F.fin), 1, [0, 0, 0]), y = p[1] - .006, z = F.fin;
    B.m.extrude([[z - .1, y], [z + .07, y - .004], [z + .065, y + .05], [z + .035, y + .058]], -.02, .02, BLACK);
  }
}

/** The body, resolved once per model: curves as functions, arches, plan. */
function shapeOf(S) {
  if (S.shape) return S.shape;
  const front = S.z0 ?? -S.L / 2, rear = S.z1 ?? S.L / 2;
  S.arches = S.axles.slice(0, S.archCount ?? S.axles.length).map((za) => [za, S.arch.r, S.arch.y]);
  const swell = S.arches.map(([z, r, y]) => ({ z, y, r, out: S.arch.out ?? .01, k: S.arch.k ?? .09 }));
  const shell = new Shell({ ...S.plan, z0: front, z1: rear, half: S.half, low: S.low, edge: S.edge, side: S.side, nose: S.nose, tail: S.tail, rx: S.round[0], ry: S.round[1], swell });
  const edgeAt = (q, out) => shell.at(q, 2, out), crownH = spline(S.hood.crown);
  const sweepH = (z) => S.hood.sweep * smooth(S.hood.end - .8, S.hood.end, z);
  const hood = new Lid(edgeAt, { z: (q, zE) => zE - sweepH(zE), y: (z) => shell.edge(z) + crownH(z), curl: S.hood.curl ?? 2.4, dome: S.hood.dome });
  let deck = null;
  if (S.deck) {
    const crownD = spline(S.deck.crown), k = S.deck.centre - S.deck.start;
    deck = new Lid(edgeAt, { z: (q, zE) => zE + k * (1 - smooth(S.deck.start, rear, zE)), y: (z) => shell.edge(z) + crownD(z), curl: 2.2 });
  }
  const C = S.cab, base = C.base, ledge = C.ledge ?? .03, e = [0, 0, 0];
  const xAt = (z) => { const y = shell.edge(z); return shell.at(shell.qz(z, y), 2, e)[0] - ledge; };
  const ya = shell.edge(base.zA), yb = shell.edge(base.zB), y0 = shell.edge(base.z0) + crownH(base.z0) - .014;
  const y1 = deck ? shell.edge(base.z1) + spline(S.deck.crown)(base.z1) - .014 : shell.edge(rear);
  const baseY = (z) => (z < base.zA ? lerp(y0, ya + .004, smooth(base.z0, base.zA, z)) : z > base.zB ? lerp(yb + .004, y1, smooth(base.zB, base.z1, z)) : shell.edge(z) + .004);
  // Half widths along the belt, sampled once: the glass follows the body's own plan.
  const halves = [];
  for (let k = 0; k <= 8; k++) { const z = lerp(base.zA, base.zB, k / 8); halves.push([z, xAt(z)]); }
  const cab = new Cab({ base: { ...base, half: halves, y: baseY }, top: C.top, roof: C.roof, bow: C.bow });
  return (S.shape = { shell, hood, deck, cab });
}

/** The underside. It follows every column round the corners: a gap there lets a line of sun through the car's shadow. */
function floorPan(B, shell, cols) {
  const list = cols.filter((c, i) => c.q < .9 || c.q > 2.1 || i === 0 || i % (B.near ? 4 : 3) === 0);
  B.skin.grid(list.map((c) => { const p = shell.at(c.q, 0, [0, 0, 0]); return [{ p, n: [0, -1, 0] }, { p: [0, p[1], p[2]], n: [0, -1, 0] }]; }), { shade: UNDER });
}

/** The front or whole body: skin, top panels, greenhouse and their parts, a piece at a time. */
function* buildBody(B) {
  const { S, shell, far } = B, body = S.body ?? PAINT, arches = S.arches.filter(([z]) => z < shell.z1);
  const fixed = [S.hood.end, ...(S.deck ? [S.deck.start] : []), ...(S.stations ?? [])];
  const cols = columns(B, shell, arches, fixed, far ? [] : S.doors ?? []);
  B.doors = doorsOf(B);
  B.tagAt = (z, row) => (far || row < 0 ? null : B.doors.find((d) => z > d.z0 && z < d.z1)?.tag ?? null);
  const F = S.front, T = S.rear;
  skinShell(B, shell, cols, (q, z, row, i) => {
    let shade = S.bodyAt?.(z, row) ?? body;
    if (row < (S.rockerRows ?? 1)) shade = S.rocker ?? shade;
    // The bumpers' own colours stop at the wheel openings, where the rows bunch up over the arch.
    const open = cols[i].yb !== null || cols[i + 1].yb !== null;
    if (F && !open && q < (F.to ?? .8)) shade = F.shade[row] ?? shade;
    if (T && !open && q > 3 - (T.to ?? .8)) shade = T.shade[row] ?? shade;
    return { shade, finish: paintOf(shade), tag: row > 0 ? B.tagAt(z, row) : null };
  });
  yield;
  topSkin(B, cols);
  yield;
  (S.open ? openTop : greenhouse)(B);
  yield;
  const n = ARCH_STEPS[B.near ? 'near' : 'mid'];
  for (const [za, R, ya] of arches) {
    arch(B, za, R, ya, shell.low(za), n);
    if (S.flare) flare(B, za, R, ya, shell.low(za), n, S.flare);
  }
  // Floor pan.
  if (far) return;
  yield;
  floorPan(B, shell, cols);
  shutLines(B);
  yield;
  if (S.open) return;
  if (B.near) openDoors(B, cols);
  else { // something dark to see behind a door that stands open
    const { floor, front, rear, half } = S.seats, z0 = S.cab.base.zA, z1 = Math.min((rear ?? front) + .4, S.cab.base.z1 - .1);
    B.m.box(half * 1.7, .42, z1 - z0, 0, floor + .22, (z0 + z1) / 2, CABIN);
  }
}

/**
 * Build a model into a Mesher at a level of detail. Returns the model's layout at real size:
 * {L, W, H, wheels [[x, z, r, w, front]], seats, hood, smoke, wheelStyle, hitch, glows}.
 */
export function buildCarBody(m, name, lod = 'near') {
  const steps = carBodySteps(m, name, lod);
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}

/** The same a step at a time, so a body can be built over several frames without holding up any of them. */
export function* carBodySteps(m, name, lod = 'near') {
  const S = MODELS[name], shape = shapeOf(S);
  const skin = new Skin(m, lod);
  // `nets`: the hood's and deck's vertices, here and not on the lids: those stay, and would keep the whole builder with them.
  const B = { S, m, skin, ...shape, nets: new Map(), byY: byHeight(shape.shell), near: lod === 'near', far: lod === 'far' };
  yield* buildBody(B);
  yield;
  dress(B);
  yield;
  S.bed?.build(B, S.bed);
  m.tag = null;
  // Far off a grille stands a centimetre proud of the bumper so the two never flicker; the whole still ends at the car's length.
  // A semi is left alone: the same fit would pull its lamps back from its nose.
  if (B.far && S.L < 12) {
    let front = 0, back = 0;
    for (let i = 2; i < m.p.length; i += 3) { front = Math.min(front, m.p[i]); back = Math.max(back, m.p[i]); }
    const [f, b] = [front, back].map((z) => (Math.abs(Math.abs(z) - S.L / 2) < .02 ? S.L / 2 / Math.abs(z) : 1));
    for (let i = 2; i < m.p.length; i += 3) m.p[i] *= m.p[i] < 0 ? f : b;
  }
  const tyre = (i) => S.tyres?.[i] ?? [S.tyre.r, S.tyre.w];
  const track = (i) => S.tracks?.[i] ?? S.W / 2 - tyre(i)[1] / 2 - .03;
  const zh = S.hood.end - .35;
  return {
    L: S.L, W: S.W, H: S.H,
    wheels: S.axles.flatMap((z, i) => [-1, 1].map((s) => [s * track(i), z, tyre(i)[0], tyre(i)[1], i === 0 ? 1 : 0])),
    hitch: S.hitch ?? null,
    wheelStyle: S.wheelStyle,
    seats: [[-.38, S.seats.cushion, S.seats.front], [.38, S.seats.cushion, S.seats.front], ...(S.seats.rear ? [[-.38, S.seats.cushion - .02, S.seats.rear], [.38, S.seats.cushion - .02, S.seats.rear]] : [])],
    hood: [-.16, shape.hood.y(zh) + .02, zh],
    smoke: [0, shape.hood.y(shape.shell.z0 + .5) - .05, shape.shell.z0 + .5],
    glows: S.glows ?? [],
  };
}

// ---------- models ----------
//
// Fields, in metres: axles, arch {r, y, out, k}; plan {zA, zB, nF, nR} where the corners start and how square they are;
// half width; low and edge: lower and upper edge of the flank along z; side: how far the flank stands in, by relative
// height; nose and tail: how far the ends stand in, by height; round: shoulder radii across and up; hood and deck:
// where they meet the glass and how they crown over the edge line; cab: greenhouse loops; glass: panes, each a leaning
// line [z at the belt, z at the roof] at both ends; doors: shut line depths; face: lamps, grilles and parts.
// Corners of a part are [half width or depth, height]: bottom inner, bottom outer, top outer, top inner.

const FLANK = [[0, .06], [.06, .022], [.14, .004], [.36, .024], [.58, .014], [.73, 0], [.76, 0], [.82, .013], [1, .036]];
const FLANK_OLD = [[0, .045], [.1, .014], [.4, .001], [.62, 0], [.8, .008], [1, .034]];

// Honda Civic sedan (2025): a long level hood, the windscreen set well back, one straight line from lamp to lamp, a
// slim slot between flat lamps over a wide mesh mouth, and wide tail lamps with a bent light line.
const COMPACT = {
  name: 'compact', kind: 'car', L: 4.63, W: 1.8, H: 1.435,
  axles: [-1.39, 1.31], arch: { r: .35, y: .33, out: .012 }, tyre: { r: .318, w: .225 }, wheelStyle: 'split',
  plan: { zA: -1.3, zB: 1.3, nF: 3.1, nR: 3.2 }, half: .888,
  low: [[-2.31, .2], [-1.8, .172], [-1, .165], [1, .17], [1.8, .2], [2.31, .27]],
  edge: [[-2.31, .72], [-2.05, .785], [-1.6, .85], [-1.2, .887], [-.8, .912], [.2, .942], [1, .966], [1.5, .984], [2, .986], [2.31, .968]],
  side: FLANK,
  nose: [[.18, .13], [.25, .045], [.36, .008], [.46, 0], [.56, .014], [.65, .04], [.72, .08]],
  tail: [[.24, .16], [.33, .06], [.46, .01], [.58, 0], [.7, .012], [.84, .045], [.95, .06]],
  round: [[[-2.31, .06], [-1.6, .08], [-.9, .06], [-.6, .035], [1, .035], [1.5, .06], [2.31, .05]], [[-2.31, .05], [-1.6, .06], [-.7, .035], [1, .035], [1.6, .05], [2.31, .045]]],
  hood: { end: -.76, sweep: .2, crown: [[-2.31, 0], [-2.1, .022], [-1.7, .034], [-1, .04]], dome: (x) => .014 * smooth(.62, .46, x) },
  deck: { start: 1.3, centre: 1.6, crown: [[1.2, .03], [1.7, .035], [2.1, .026], [2.31, 0]] },
  cab: {
    ledge: .028,
    base: { z0: -.97, zA: -.48, zB: 1.12, z1: 1.72, nF: 2.7, nR: 2.7 },
    top: { z0: -.27, zA: -.04, zB: .78, z1: 1.1, nF: 2.8, nR: 2.8, half: [[0, .605], [.78, .58]], y: [[-.27, 1.345], [.15, 1.384], [.7, 1.362], [1.1, 1.286]] },
    roof: { z0: -.18, zA: .05, zB: .72, z1: 1.0, nF: 2.8, nR: 2.8, half: [[0, .54], [.72, .515]], y: [[-.18, 1.38], [.2, 1.412], [.65, 1.394], [1.0, 1.332]] },
    crest: [[-.18, 1.38], [.08, 1.422], [.32, 1.435], [.65, 1.42], [1.0, 1.332]],
  },
  glass: {
    screen: .82, back: 2.24,
    panes: [{ pane: 'front', door: 1, a: [-.56, -.1], b: [.16, .19] }, { pane: 'rear', door: 2, a: [.23, .255], b: [.86, .78] }, { pane: 'quarter', a: [.91, .83], b: [1.16, .93] }],
  },
  doors: [-.79, .2, 1],
  front: { rows: [.235, .32, .42, .52, .59, .645], shade: { 0: BLACK }, to: .95 },
  rear: { rows: [.33, .42, .55, .68, .8, .88], shade: { 0: BLACK, 1: BLACK }, to: .95 },
  sunroof: [.02, .5],
  seats: { front: .06, rear: .86, cushion: .44, floor: .28, half: .71 },
  lines: {
    side: [[-1.93, -1.72, .655, .66], [1.66, 2.02, .66, .7]],
    back: [[.48, .5, .985, .66], [0, .5, .66, .66]], fuel: [1.42, .84],
  },
  face: {
    head: [{ at: [[.47, .605], [-1.9, .66], [-1.84, .745], [.47, .69]], style: LAMP.PROJECTOR }],
    grilles: [{ at: [[0, .628], [.45, .628], [.45, .672], [0, .676]], style: GRILLE.MESH },
      { at: [[0, .255], [.6, .255], [.5, .52], [0, .53]], style: GRILLE.MESH },
      { at: [[.7, .27], [.84, .3], [.84, .47], [.74, .45]], style: GRILLE.HOLE, both: true }],
    licence: [.36, .74],
    tail: [{ at: [[.44, .8], [1.97, .805], [1.95, .925], [.36, .91]], style: LAMP.GUIDE }],
    reverse: [[.45, .757], [.6, .757], [.6, .79], [.45, .79]],
    stop: { t: .93 },
    pipes: [-.5],
    plates: [{ at: [[.68, .4], [.8, .4], [.8, .425], [.68, .425]], shade: REFLECTOR, rear: true }],
    mirror: { at: [.83, .985, -.6], size: [.17, .115, .11] }, handles: [[.02, .83], [.8, .85]], wiper: .55, blade: .56, fin: .82,
    markers: [[-2.02, .56, AMBER], [2.12, .56, REFLECTOR]],
  },
};

/** Whether a corner of a part is given by its depth rather than its half width. */
const isDepth = (S, a) => a < 0 || a > (S.deep ?? 1.3);
const isPlain = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = isPlain(v) && isPlain(a?.[k]) ? merge(a[k], v) : v;
  return out;
}
const mapper = (pairs) => {
  if (!pairs) return (v) => v;
  return (v) => {
    let i = 1;
    while (i < pairs.length - 1 && v > pairs[i][0]) i++;
    const [a, A] = pairs[i - 1], [b, C] = pairs[i];
    return A + (v - a) / (b - a) * (C - A);
  };
};
/**
 * A model on another's bones: depths and heights carried over through [from, to] points, widths scaled, then fields
 * replaced one by one (their values are the new model's own).
 */
function derive(S, { z, y, x = 1, ...over }) {
  const Z = mapper(z), Y = mapper(y), X = (v) => v * x;
  const zy = (l) => l.map(([a, b]) => [Z(a), Y(b)]), zv = (l) => l.map(([a, b]) => [Z(a), b]), yv = (l) => (typeof l === 'number' ? l : l.map(([a, b]) => [Y(a), b]));
  const corners = (l) => l.map(([a, b]) => [isDepth(S, a) ? Z(a) : X(a), Y(b)]);
  const loop = (l) => ({ ...l, z0: Z(l.z0), zA: Z(l.zA), zB: Z(l.zB), z1: Z(l.z1), ...(l.half ? { half: l.half.map(([a, b]) => [Z(a), X(b)]), y: zy(l.y) } : {}) });
  const F = S.face, G = S.glass, C = S.cab, L = S.lines ?? {};
  const out = {
    ...S, shape: null, axles: S.axles.map(Z), plan: { ...S.plan, zA: Z(S.plan.zA), zB: Z(S.plan.zB) }, half: X(S.half), low: zy(S.low), edge: zy(S.edge),
    nose: yv(S.nose), tail: yv(S.tail), round: S.round.map(zv), hood: { ...S.hood, end: Z(S.hood.end), crown: zv(S.hood.crown) },
    deck: S.deck && { start: Z(S.deck.start), centre: Z(S.deck.centre), crown: zv(S.deck.crown) },
    cab: { ...C, base: loop(C.base), top: loop(C.top), roof: loop(C.roof), crest: zy(C.crest) },
    glass: { ...G, panes: G.panes.map((p) => ({ ...p, a: p.a.map(Z), b: p.b.map(Z) })) }, doors: S.doors.map(Z),
    front: S.front && { ...S.front, rows: S.front.rows.map(Y) }, rear: S.rear && { ...S.rear, rows: S.rear.rows.map(Y) }, sunroof: S.sunroof?.map(Z),
    seats: { ...S.seats, front: Z(S.seats.front), rear: S.seats.rear && Z(S.seats.rear), cushion: Y(S.seats.cushion), floor: Y(S.seats.floor), half: X(S.seats.half) },
    lines: { ...L, side: L.side?.map(([a, b, c, d]) => [Z(a), Z(b), Y(c), Y(d)]), cuts: L.cuts?.map(([a, b, c, d]) => [Z(a), Z(b), Y(c), Y(d)]), back: L.back?.map(([a, b, c, d]) => [X(a), X(b), Y(c), Y(d)]), fuel: L.fuel && [Z(L.fuel[0]), Y(L.fuel[1])] },
    face: {
      ...F, head: F.head.map((h) => ({ ...h, at: corners(h.at) })), tail: F.tail.map((h) => ({ ...h, at: corners(h.at) })), grilles: F.grilles.map((h) => ({ ...h, at: corners(h.at) })),
      plates: F.plates?.map((h) => ({ ...h, at: corners(h.at) })), licence: F.licence.map((v, i) => (v && i < 2 ? Y(v) : v)), reverse: F.reverse && corners(F.reverse),
      mirror: { ...F.mirror, at: [X(F.mirror.at[0]), Y(F.mirror.at[1]), Z(F.mirror.at[2])] }, handles: F.handles && zy(F.handles), fin: F.fin && Z(F.fin),
      markers: F.markers?.map(([a, b, ...r]) => [Z(a), Y(b), ...r]), strips: F.strips?.map(([a, b, c, d, e]) => [Z(a), Z(b), Y(c), Y(d), e]),
    },
  };
  return merge(out, over);
}

// Toyota Camry SE (2025): lamps like brackets joined by a thin slot high on the nose, a deep black mouth below.
const MIDSIZE = derive(COMPACT, {
  z: [[-2.315, -2.45], [-1.39, -1.46], [-.5, -.54], [1.31, 1.38], [2.315, 2.45]], y: [[0, 0], [.97, .965], [1.435, 1.445]], x: 1.85 / 1.8,
  name: 'midsize', L: 4.9, W: 1.85, H: 1.445, half: .913,
  arch: { r: .367, y: .345 }, tyre: { r: .335, w: .235 }, wheelStyle: 'sport', beltTrim: BLACK,
  side: [[0, .055], [.06, .02], [.14, .006], [.34, .016], [.56, .01], [.7, 0], [.8, .01], [1, .034]],
  nose: [[.18, .1], [.25, .03], [.38, 0], [.5, .002], [.59, .02], [.66, .03], [.74, .075]],
  face: {
    head: [{ at: [[.54, .625], [-2.02, .655], [-1.93, .755], [.5, .7]], style: LAMP.GUIDE }],
    grilles: [{ at: [[0, .665], [.52, .65], [.5, .695], [0, .706]], style: GRILLE.HOLE },
      { at: [[0, .25], [.56, .25], [.7, .57], [0, .6]], style: GRILLE.SLATS },
      { at: [[.76, .28], [.89, .32], [.885, .54], [.83, .55]], style: GRILLE.HOLE, both: true }],
    licence: [.36, .7],
    tail: [{ at: [[.5, .82], [2.12, .79], [2.06, .92], [.4, .915]], style: LAMP.GUIDE }],
    reverse: [[.52, .775], [.68, .77], [.67, .805], [.52, .81]],
    pipes: [-.56, .56],
  },
});

// Toyota Corolla Hatchback (2024): the compact's cabin on a short tail, a wide mouth low on the nose, a steep hatch.
const HATCHBACK = derive(COMPACT, {
  z: [[-2.315, -2.185], [-1.39, -1.31], [-.5, -.5], [1.31, 1.33], [2.315, 2.185]], x: 1.79 / 1.8,
  name: 'hatchback', L: 4.37, W: 1.79, H: 1.46, wheelStyle: 'blade',
  arch: { r: .35, y: .33 }, tyre: { r: .318, w: .215 }, deck: null, plan: { zB: 1.45, nR: 3 },
  edge: [[-2.185, .7], [-1.95, .77], [-1.5, .84], [-1.1, .885], [-.76, .915], [.2, .955], [1, 1.0], [1.6, 1.035], [2.185, 1.04]],
  tail: [[.24, .1], [.33, .03], [.46, 0], [.6, .004], [.74, .03], [.88, .035], [1.04, .055]],
  cab: {
    base: { z0: -.97, zA: -.48, zB: 1.58, z1: 2.08, nR: 3 },
    top: { zB: 1.12, z1: 1.6, nR: 3, half: [[0, .6], [1.1, .55]], y: [[-.2, 1.37], [.15, 1.405], [.8, 1.4], [1.6, 1.325]] },
    roof: { zB: 1.12, z1: 1.62, nR: 3, half: [[0, .535], [1.1, .49]], y: [[-.11, 1.405], [.2, 1.435], [.8, 1.43], [1.62, 1.372]] },
    crest: [[-.11, 1.405], [.12, 1.446], [.35, 1.46], [.9, 1.45], [1.62, 1.372]],
  },
  glass: { back: 2.32, panes: [{ pane: 'front', door: 1, a: [-.56, 0], b: [.14, .17] }, { pane: 'rear', door: 2, a: [.21, .235], b: [.86, .8] }, { pane: 'quarter', a: [.92, .855], b: [1.32, 1.08] }] },
  doors: [-.79, .18, 1], sunroof: null,
  rear: { rows: [.33, .43, .56, .7, .84, .95], shade: { 0: BLACK, 1: BLACK }, to: .9 },
  lines: { side: [[-1.82, -1.62, .66, .665], [1.68, 1.95, .68, .7]], back: [[.6, .62, 1.03, .62], [0, .6, .62, .62]], fuel: [1.42, .88] },
  face: {
    head: [{ at: [[.46, .61], [-1.8, .67], [-1.72, .75], [.5, .685]], style: LAMP.GUIDE }],
    grilles: [{ at: [[0, .64], [.46, .63], [.48, .665], [0, .672]], style: GRILLE.HOLE }, { at: [[0, .25], [.66, .25], [.5, .555], [0, .565]], style: GRILLE.MESH },
      { at: [[.74, .28], [.84, .31], [.84, .46], [.72, .42]], style: GRILLE.HOLE, both: true }],
    licence: [.34, .76], tail: [{ at: [[.44, .86], [1.86, .87], [1.78, .99], [.36, .97]], style: LAMP.GUIDE }],
    reverse: [[.47, .815], [.6, .815], [.6, .85], [.46, .85]], stop: { t: 1.14 }, fin: 1.3,
    markers: [[-1.92, .57, AMBER], [1.98, .57, REFLECTOR]], extra: rearWiper,
  },
});

// Tesla Model 3 (2024): no grille at all, thin lamps on a low rounded nose, cabin well forward under a glass roof.
const EVSEDAN = derive(COMPACT, {
  z: [[-2.315, -2.36], [-1.39, -1.42], [-.5, -.62], [.2, .16], [1.31, 1.46], [2.315, 2.36]], y: [[0, 0], [1.435, 1.44]], x: 1.85 / 1.8,
  name: 'evsedan', L: 4.72, W: 1.85, H: 1.44, wheelStyle: 'blade', half: .913,
  arch: { r: .37, y: .345 }, tyre: { r: .333, w: .235 }, plan: { nF: 2.35, nR: 2.5 },
  edge: [[-2.36, .655], [-2.1, .735], [-1.7, .815], [-1.3, .868], [-.9, .905], [.2, .935], [1, .965], [1.6, 1.0], [2.05, 1.012], [2.36, .985]],
  nose: [[.18, .12], [.25, .045], [.36, .006], [.46, 0], [.56, .022], [.64, .055], [.72, .1]],
  cab: {
    crest: [[-.26, 1.391], [0, 1.43], [.24, 1.44], [.56, 1.428], [.94, 1.345]],
  },
  sunroof: [-.12, .72], beltTrim: BLACK,
  lines: { hood: .42, fuel: null },
  face: {
    head: [{ at: [[.5, .59], [-2.0, .65], [-1.86, .735], [.53, .662]], style: LAMP.PROJECTOR }],
    grilles: [{ at: [[0, .225], [.62, .225], [.56, .3], [0, .315]], style: GRILLE.HOLE }],
    licence: [.4, .72], tail: [{ at: [[.42, .8], [2.02, .815], [1.96, .93], [.36, .905]], style: LAMP.GUIDE }],
    reverse: [[.46, .752], [.6, .752], [.6, .788], [.45, .788]], pipes: null, fin: null,
  },
});

// Toyota Avalon (2000), the town's older family car: a tall upright cabin with a thick rear pillar, soap-bar sides, a
// chrome-barred grille, big fluted lamps, wide tail lamps, rubbing strips and hubcaps.
const SEDAN2000 = derive(COMPACT, {
  z: [[-2.315, -2.425], [-1.39, -1.42], [1.31, 1.34], [2.315, 2.425]], x: 1.83 / 1.8,
  name: 'sedan2000', L: 4.85, W: 1.83, H: 1.46, half: .9,
  arch: { r: .372, y: .34, out: .006, k: .06 }, tyre: { r: .33, w: .215 }, wheelStyle: 'hubcap',
  plan: { zA: -1.4, zB: 1.4, nF: 2.9, nR: 3.3 }, side: FLANK_OLD,
  low: [[-2.42, .24], [-1.9, .2], [-1, .19], [1, .195], [1.9, .24], [2.42, .3]],
  edge: [[-2.42, .7], [-2.2, .755], [-1.7, .81], [-1.2, .85], [-.8, .885], [.4, .915], [1.2, .94], [1.8, .95], [2.42, .935]],
  nose: [[.2, .1], [.3, .03], [.4, .002], [.5, 0], [.56, .02], [.64, .03], [.72, .055]],
  tail: [[.24, .1], [.34, .03], [.46, 0], [.58, .004], [.64, .025], [.8, .035], [.93, .05]],
  hood: { end: -.86, sweep: .2, crown: [[-2.42, 0], [-2.2, .03], [-1.7, .045], [-1, .05]], dome: null },
  deck: { start: 1.24, centre: 1.42, crown: [[1.2, .03], [1.6, .04], [2.2, .028], [2.42, 0]] },
  cab: {
    ledge: .035,
    base: { z0: -1.04, zA: -.6, zB: 1.02, z1: 1.5, nF: 2.7, nR: 3 },
    top: { z0: -.34, zA: -.1, zB: .7, z1: .98, nF: 2.8, nR: 3, half: [[-.1, .625], [.7, .615]], y: [[-.34, 1.368], [0, 1.395], [.6, 1.39], [.98, 1.35]] },
    roof: { z0: -.24, zA: 0, zB: .64, z1: .88, nF: 2.8, nR: 3, half: [[0, .555], [.7, .545]], y: [[-.24, 1.402], [0, 1.425], [.6, 1.42], [.88, 1.39]] },
    crest: [[-.24, 1.402], [0, 1.446], [.3, 1.46], [.6, 1.45], [.88, 1.39]],
  },
  glass: { screen: .82, back: 2.4, panes: [{ pane: 'front', door: 1, a: [-.68, -.14], b: [.1, .11] }, { pane: 'rear', door: 2, a: [.18, .19], b: [.72, .69] }] },
  doors: [-.9, .14, .9],
  sunroof: null,
  front: { rows: [.3, .38, .46, .54, .6, .66], shade: {}, to: .95 }, rear: { rows: [.34, .42, .52, .62, .74, .86], shade: {}, to: .9 },
  seats: { front: -.02, rear: .8, cushion: .46, floor: .3, half: .7 },
  lines: { hood: .36, side: [[-2.1, -1.8, .58, .58], [1.74, 2.1, .6, .6]], back: [[.56, .58, .94, .66], [0, .56, .66, .66]], fuel: [1.32, .8] },
  face: {
    head: [{ at: [[.5, .575], [-2.12, .59], [-2.08, .715], [.49, .69]], style: LAMP.BULB }],
    grilles: [{ at: [[0, .575], [.42, .575], [.41, .675], [0, .69]], style: GRILLE.BARS }, { at: [[0, .3], [.52, .3], [.5, .375], [0, .375]], style: GRILLE.SLATS }],
    licence: [.45, .8],
    tail: [{ at: [[.52, .7], [2.16, .7], [2.12, .86], [.5, .87]], style: LAMP.BULB }],
    reverse: [[.4, .72], [.5, .72], [.49, .8], [.39, .8]],
    stop: { t: .1 },
    plates: [{ at: [[.7, .36], [.82, .36], [.82, .385], [.7, .385]], shade: REFLECTOR, rear: true }],
    pipes: [-.58], pipeY: .28, fin: null,
    strips: [[-1.0, .94, .52, .555, BLACK]],
    mirror: { at: [.83, .955, -.72], size: [.155, .115, .1], shade: BLACK }, handles: [[-.06, .8], [.7, .815]], handle: BLACK,
    markers: [[-2.28, .47, AMBER, .14], [2.3, .47, REFLECTOR, .14]],
  },
});

// Dodge Charger Pursuit (2024): long hood, blunt nose with one dark band from lamp to lamp, the belt kicking up over
// the rear wheels, and a single loop of red light across the whole tail.
const POLICE = derive(MIDSIZE, {
  name: 'police', kind: 'police', H: 1.56, wheelStyle: 'steel', sunroof: null, beltTrim: BLACK, plan: { zA: -1.6, zB: 1.7, nF: 3, nR: 3.6 },
  edge: [[-2.45, .775], [-2.2, .845], [-1.7, .905], [-1.2, .935], [-.78, .95], [0, .945], [.6, .955], [1.1, 1.0], [1.6, 1.045], [2.1, 1.05], [2.45, 1.03]],
  side: [[0, .05], [.06, .02], [.14, .006], [.34, .028], [.56, .022], [.7, .004], [.82, .002], [1, .03]],
  nose: [[.18, .09], [.25, .03], [.4, 0], [.54, .004], [.62, .02], [.76, .03], [.86, .07]],
  tail: [[.24, .12], [.34, .04], [.5, 0], [.66, .004], [.76, .03], [.94, .03], [1.03, .05]],
  hood: { end: -.72, sweep: .18, crown: [[-2.45, 0], [-2.25, .024], [-1.8, .034], [-1, .036]], dome: (x) => .02 * smooth(.44, .3, x) },
  cab: { base: { z0: -.93, zA: -.44 } }, glass: { panes: [{ pane: 'front', door: 1, a: [-.54, -.005], b: [.16, .19] }, { pane: 'rear', door: 2, a: [.23, .255], b: [.96, .72] }] },
  doors: [-.76, .2, 1.05],
  front: { rows: [.24, .33, .46, .6, .66, .765] }, rear: { rows: [.34, .44, .58, .74, .84, .94] },
  roof: LIVERY_WHITE, bodyAt: (z, row) => (z > -.76 && z < 1.05 && row >= 1 ? LIVERY_WHITE : PAINT),
  lines: { hood: .44, back: [[.7, .7, 1.04, .7], [0, .7, .7, .7]], fuel: [1.5, .92] },
  face: {
    head: [{ at: [[.56, .655], [-2.14, .668], [-2.06, .785], [.56, .77]], style: LAMP.PROJECTOR }],
    grilles: [{ at: [[0, .65], [.56, .65], [.56, .768], [0, .768]], style: GRILLE.MESH }, { at: [[0, .26], [.62, .26], [.7, .47], [0, .5]], style: GRILLE.MESH }],
    licence: [.56, .58], tail: [{ at: [[0, .8], [2.24, .8], [2.2, .945], [0, .945]], style: LAMP.GUIDE }],
    reverse: [[.6, .6], [.76, .6], [.76, .645], [.6, .645]],
    mirror: { at: [.85, 1.01, -.56] }, handles: [[.02, .85], [.86, .885]],
    fin: null, handle: BLACK, pipes: [-.56, .56], outline: policeKit,
  },
});

// Ford Explorer (2024): a high hood over a wide mesh grille with slim lamps beside it, an upright tailgate, dark pillars
// but the thick painted one behind the rear doors, cladding round the arches and sills.
const MIDSUV = {
  name: 'midsuv', kind: 'suv', L: 4.95, W: 1.97, H: 1.76, deep: 1.3,
  axles: [-1.5, 1.37], arch: { r: .412, y: .4, out: .012, k: .07 }, tyre: { r: .378, w: .255 }, wheelStyle: 'trail',
  plan: { zA: -1.4, zB: 1.55, nF: 2.9, nR: 3.8 }, half: .962,
  low: [[-2.47, .36], [-2, .27], [-1.1, .24], [1, .24], [2, .3], [2.47, .4]],
  edge: [[-2.47, .97], [-2.2, 1.035], [-1.7, 1.08], [-1.1, 1.11], [0, 1.135], [1.2, 1.17], [2, 1.2], [2.47, 1.2]],
  side: [[0, .05], [.06, .02], [.16, .008], [.36, .02], [.6, .008], [.73, 0], [.84, .008], [1, .032]],
  nose: [[.3, .15], [.4, .05], [.52, .008], [.66, 0], [.8, .012], [.92, .036], [1, .07]],
  tail: [[.36, .1], [.46, .025], [.6, 0], [.74, .01], [.8, .022], [1.05, .034], [1.2, .05]],
  round: [[[-2.47, .07], [-1.6, .09], [-1.05, .05], [-.8, .035], [2.47, .035]], [[-2.47, .06], [-1.6, .07], [-1.05, .04], [-.8, .03], [2.47, .03]]],
  hood: { end: -1.02, sweep: .2, crown: [[-2.47, 0], [-2.25, .026], [-1.7, .036], [-1.1, .04]], dome: (x) => .016 * smooth(.66, .52, x) },
  cab: {
    ledge: .03,
    base: { z0: -1.24, zA: -.76, zB: 1.9, z1: 2.4, nF: 2.8, nR: 3.2 },
    top: { z0: -.42, zA: -.18, zB: 1.82, z1: 2.2, nF: 2.9, nR: 3.2, half: [[-.2, .715], [1.8, .69]], y: [[-.42, 1.622], [0, 1.652], [1.2, 1.642], [2.2, 1.58]] },
    roof: { z0: -.32, zA: -.08, zB: 1.74, z1: 2.13, nF: 2.9, nR: 3.2, half: [[-.2, .64], [1.8, .615]], y: [[-.32, 1.662], [0, 1.692], [1.2, 1.688], [2.13, 1.64]] },
    crest: [[-.32, 1.662], [0, 1.716], [.6, 1.733], [1.4, 1.722], [2.13, 1.64]],
  },
  glass: { screen: .83, back: 2.36, panes: [{ pane: 'front', door: 1, a: [-.84, -.25], b: [.12, .14] }, { pane: 'rear', door: 2, a: [.2, .21], b: [.98, .94] }, { pane: 'quarter', a: [1.08, 1.03], b: [1.9, 1.68] }] },
  doors: [-1.05, .16, 1.09],
  front: { rows: [.43, .55, .67, .78, .86, .93], shade: { 0: CLAD, 1: CLAD }, to: .95 }, rear: { rows: [.46, .58, .72, .84, .98, 1.1], shade: { 0: CLAD, 1: CLAD }, to: .95 },
  rocker: CLAD, rockerRows: 1, flare: { out: .008, width: .05, shade: CLAD },
  sunroof: [-.02, .75],
  seats: { front: .02, rear: .88, cushion: .68, floor: .5, half: .76 },
  lines: { hood: .4, side: [[-2.02, -1.9, .86, .86], [1.8, 2.1, .84, .84]], back: [[.64, .66, 1.2, .7], [0, .64, .7, .7]], fuel: [1.82, 1.0] },
  face: {
    head: [{ at: [[.52, .85], [-2.04, .885], [-1.98, .985], [.54, .935]], style: LAMP.GUIDE }],
    grilles: [{ at: [[0, .66], [.5, .69], [.52, .93], [0, .95]], style: GRILLE.EGG }, { at: [[0, .43], [.6, .43], [.55, .58], [0, .58]], style: GRILLE.MESH },
      { at: [[.7, .46], [.88, .5], [.88, .72], [.78, .7]], style: GRILLE.HOLE, both: true }],
    licence: [.6, .95],
    tail: [{ at: [[.5, 1.04], [2.05, 1.03], [2.02, 1.155], [.47, 1.15]], style: LAMP.GUIDE }],
    reverse: [[.5, .99], [.66, .99], [.66, 1.025], [.5, 1.025]],
    stop: { t: 1.12, w: .16, h: .014 },
    pipes: [-.6, .6], pipeY: .38,
    plates: [{ at: [[.7, .6], [.84, .6], [.84, .625], [.7, .625]], shade: REFLECTOR, rear: true }],
    mirror: { at: [.93, 1.2, -.86], size: [.19, .15, .12] }, handles: [[-.05, 1.0], [.9, 1.03]], wiper: .6, blade: .62, fin: 1.7,
    markers: [[-2.1, .74, AMBER], [2.2, .74, REFLECTOR]],
    extra: (B) => {
      roofRails(B, { s0: 1.08, s1: 1.94, h: .028 }, B.S.rail ?? BLACK);
      rearWiper(B);
    },
    outline: (B) => { if (B.S.kit) trailKit(B, Math.min(B.roofLid.at(B.cab.sz(2, .6), 1, [0, 0, 0])[1], B.far ? B.S.H - .059 : 9)); },
  },
  kit: true,
};
/** The back glass's own wiper. */
function rearWiper(B) {
  if (!B.near) return;
  const at = (s, t) => along(B.cab.at(s, t, [0, 0, 0]), B.cab.normal(s, t), .02);
  B.m.beam(at(3, .06), at(2.8, .16), .009, .007, BLACK, 3);
  B.m.beam(at(2.97, .1), at(2.6, .2), .006, .006, BLACK, 3);
}

// Toyota RAV4 (2024): square-cut, the grille widest at its foot, thin angular lamps, blocky cladding.
const CROSSOVER = derive(MIDSUV, {
  z: [[-2.475, -2.3], [-1.5, -1.39], [1.37, 1.3], [2.475, 2.3]], y: [[0, 0], [.4, .385], [1.2, 1.115], [1.76, 1.69]], x: 1.86 / 1.97,
  name: 'crossover', L: 4.6, W: 1.86, H: 1.69, kit: false,
  arch: { r: .395, y: .385 }, tyre: { r: .362, w: .235 }, wheelStyle: 'blade',
  cab: { top: { zB: 1.62, z1: 1.94 }, roof: { zB: 1.54, z1: 1.86 } },
  glass: { panes: [{ pane: 'front', door: 1, a: [-.78, -.22], b: [.12, .14] }, { pane: 'rear', door: 2, a: [.2, .21], b: [.93, .88] }, { pane: 'quarter', a: [1.02, .95], b: [1.62, 1.36] }] },
  doors: [-.97, .16, 1.03],
  face: {
    head: [{ at: [[.46, .775], [-1.88, .82], [-1.76, .905], [.44, .86]], style: LAMP.PROJECTOR }],
    grilles: [{ at: [[0, .655], [.54, .655], [.4, .855], [0, .865]], style: GRILLE.MESH }, { at: [[0, .42], [.46, .42], [.6, .6], [0, .6]], style: GRILLE.SLATS },
      { at: [[.7, .5], [.84, .52], [.84, .68], [.74, .66]], style: GRILLE.HOLE, both: true }],
    tail: [{ at: [[.44, .955], [1.78, .95], [1.72, 1.075], [.4, 1.05]], style: LAMP.GUIDE }],
    reverse: [[.46, .905], [.6, .905], [.6, .94], [.45, .94]], licence: [.55, .86], fin: 1.4,
  },
});

// Honda HR-V (2025), on the car footprint: rounded and plain, one large mesh grille, a falling roof, thin wide tail lamps.
const SMALLCROSS = derive(CROSSOVER, {
  z: [[-2.3, -2.175], [-1.39, -1.3], [1.3, 1.31], [2.3, 2.175]], y: [[0, 0], [.385, .36], [1.115, 1.03], [1.69, 1.6]], x: 1.8 / 1.86,
  name: 'smallcross', kind: 'car', L: 4.35, W: 1.8, H: 1.6, sunroof: null,
  arch: { r: .366, y: .36 }, tyre: { r: .334, w: .215 }, wheelStyle: 'split',
  cab: { top: { zB: 1.5, z1: 1.76 }, roof: { zB: 1.42, z1: 1.68 } },
  glass: { panes: [{ pane: 'front', door: 1, a: [-.72, -.2], b: [.12, .14] }, { pane: 'rear', door: 2, a: [.2, .21], b: [.88, .8] }, { pane: 'quarter', a: [.97, .88], b: [1.32, 1.08] }] },
  doors: [-.9, .16, .98],
  face: {
    head: [{ at: [[.5, .705], [-1.72, .76], [-1.62, .84], [.48, .8]], style: LAMP.PROJECTOR }],
    tail: [{ at: [[.42, .885], [1.68, .885], [1.6, .985], [.38, .975]], style: LAMP.GUIDE }],
    grilles: [{ at: [[0, .56], [.42, .56], [.48, .8], [0, .815]], style: GRILLE.MESH }, { at: [[0, .37], [.56, .37], [.5, .47], [0, .47]], style: GRILLE.SLATS },
      { at: [[.66, .42], [.8, .44], [.8, .56], [.68, .56]], style: GRILLE.HOLE, both: true }],
  },
});

// Chrysler Pacifica (2024): a wedge nose, narrow grille between long lamps, sliding doors, one thin red line across the tail.
const MINIVAN = derive(MIDSUV, {
  z: [[-2.475, -2.585], [-1.5, -1.6], [1.37, 1.43], [2.475, 2.585]], y: [[0, 0], [.4, .36], [1.2, 1.1], [1.76, 1.78]], x: 1.99 / 1.97,
  name: 'minivan', L: 5.17, W: 1.99, H: 1.78, kit: false, rail: SATIN,
  arch: { r: .392, y: .36, out: .008 }, tyre: { r: .36, w: .235 }, wheelStyle: 'touring', rocker: null, flare: null, sunroof: null, sliding: true,
  low: [[-2.58, .28], [-2.1, .21], [-1.2, .18], [1.1, .18], [2.1, .23], [2.58, .32]],
  edge: [[-2.58, .84], [-2.35, .92], [-1.95, 1.0], [-1.5, 1.06], [-1, 1.075], [1.2, 1.09], [2.58, 1.1]],
  round: [[[-2.58, .07], [-1.9, .09], [-1.5, .05], [-1.2, .03], [2.58, .03]], [[-2.58, .06], [-1.9, .07], [-1.5, .04], [-1.2, .03], [2.58, .03]]],
  hood: { end: -1.5, sweep: .2, crown: [[-2.58, 0], [-2.3, .03], [-1.9, .04], [-1.6, .04]], dome: null },
  cab: {
    base: { z0: -1.74, zA: -1.2, zB: 2.05, z1: 2.52 },
    top: { z0: -.74, zA: -.48, zB: 1.98, z1: 2.36, half: [[-.5, .735], [2, .73]], y: [[-.74, 1.63], [-.3, 1.665], [1.4, 1.67], [2.36, 1.63]] },
    roof: { z0: -.63, zA: -.38, zB: 1.9, z1: 2.28, half: [[-.5, .655], [2, .65]], y: [[-.63, 1.672], [-.2, 1.708], [1.4, 1.715], [2.28, 1.68]] },
    crest: [[-.63, 1.672], [-.2, 1.735], [.5, 1.75], [1.6, 1.748], [2.28, 1.68]],
  },
  glass: { panes: [{ pane: 'front', door: 1, a: [-1.28, -.52], b: [-.37, -.35] }, { pane: 'rear', door: 2, a: [-.27, -.26], b: [.68, .66] }, { pane: 'quarter', a: [.78, .76], b: [2.08, 1.92] }] },
  doors: [-1.44, -.32, .74],
  front: { rows: [.3, .4, .52, .64, .73, .8], shade: { 0: BLACK } }, rear: { rows: [.34, .46, .6, .74, .88, 1.0], shade: { 0: BLACK } },
  seats: { front: -.32, rear: .62, cushion: .64, floor: .42, half: .76 },
  lines: { hood: .4, side: [[1.8, 2.2, .7, .7]], back: [[.7, .72, 1.1, .56], [0, .7, .56, .56]], fuel: [2.0, .86] },
  face: {
    head: [{ at: [[.55, .7], [-2.16, .74], [-2.08, .89], [.56, .8]], style: LAMP.PROJECTOR }],
    grilles: [{ at: [[0, .61], [.42, .62], [.46, .79], [0, .8]], style: GRILLE.SLATS }, { at: [[0, .29], [.62, .29], [.56, .46], [0, .46]], style: GRILLE.MESH }],
    licence: [.5, .8],
    tail: [{ at: [[0, .985], [2.26, .965], [2.2, 1.075], [0, 1.06]], style: LAMP.GUIDE }],
    reverse: [[.7, .915], [.86, .915], [.86, .955], [.7, .955]],
    plates: [{ at: [[.7, .46], [.84, .46], [.84, .485], [.7, .485]], shade: REFLECTOR, rear: true }], pipes: [-.62], pipeY: .29,
    mirror: { at: [.95, 1.15, -1.28], size: [.18, .15, .12] }, handles: [[-.5, .93], [-.1, .935]], fin: 1.9,
    strips: [[.78, 2.2, 1.0, 1.016, SEAM]],
    markers: [[-2.26, .52, AMBER], [2.32, .56, REFLECTOR]],
  },
});

// Chevrolet Tahoe (2024): the long full-size SUV: slab nose, tall barred grille between bracket lamps, upright tail lamps.
const FULLSIZE = derive(MIDSUV, {
  z: [[-2.475, -2.675], [-1.5, -1.58], [-1.02, -1.17], [0, -.1], [1.37, 1.49], [2.475, 2.675]], y: [[0, 0], [.4, .42], [1.11, 1.23], [1.2, 1.3], [1.76, 1.93]], x: 2.05 / 1.97,
  name: 'fullsize', L: 5.35, W: 2.05, H: 1.93, kit: false, rail: CHROME, wheelStyle: 'trail', half: 1.0,
  arch: { r: .435, y: .42 }, tyre: { r: .395, w: .265 }, plan: { zA: -1.9, zB: 1.95, nF: 3.4, nR: 5 }, flare: null, rocker: BLACK,
  edge: [[-2.675, 1.12], [-2.45, 1.185], [-2, 1.215], [-1.2, 1.24], [0, 1.262], [1.3, 1.29], [2.2, 1.305], [2.675, 1.3]],
  nose: [[.34, .1], [.46, .03], [.58, 0], [.76, .004], [.94, .012], [1.08, .03], [1.18, .07]],
  cab: {
    base: { zB: 2.3, z1: 2.6, nR: 5 }, top: { zB: 2.24, z1: 2.47, nR: 5, half: [[-.4, .76], [2.2, .745]] }, roof: { zB: 2.14, z1: 2.4, nR: 5, half: [[-.4, .685], [2.2, .67]] },
  },
  glass: { back: 2.44, panes: [{ pane: 'front', door: 1, a: [-1.0, -.38], b: [.0, .02] }, { pane: 'rear', door: 2, a: [.08, .09], b: [.92, .9] }, { pane: 'quarter', a: [1.02, 1.0], b: [2.18, 2.08] }] },
  doors: [-1.2, .04, 1.03],
  front: { rows: [.45, .57, .7, .82, .96, 1.08], shade: { 0: BLACK, 1: PAINT } }, rear: { rows: [.48, .6, .74, .88, 1.04, 1.18], shade: { 0: BLACK, 1: PAINT } },
  lines: { back: [[.72, .74, 1.29, .76], [0, .72, .76, .76]] },
  face: {
    head: [{ at: [[.6, .88], [-2.42, .9], [-2.36, 1.1], [.6, 1.08]], style: LAMP.STACK }],
    grilles: [{ at: [[0, .74], [.58, .74], [.58, 1.09], [0, 1.09]], style: GRILLE.BARS }, { at: [[0, .47], [.62, .47], [.58, .6], [0, .6]], style: GRILLE.MESH },
      { at: [[.76, .56], [.9, .58], [.9, .7], [.78, .7]], style: GRILLE.HOLE, both: true }],
    licence: [.66, 1.0], tail: [{ at: [[.79, .92], [2.48, .92], [2.44, 1.26], [.79, 1.26]], style: LAMP.STACK }],
    reverse: [[.8, .84], [.93, .84], [.93, .89], [.8, .89]], handle: CHROME, fin: 1.95,
  },
});

// Jeep Wrangler Rubicon, four doors (2024): a flat tub with bolt-on fenders, seven slots between round lamps, a short
// upright windscreen, black hard top, and the spare on the tailgate.
const slot = (k) => ({ at: [[k * .098 - (k ? .033 : 0), .85], [k * .098 + .033, .85], [k * .098 + .033, 1.12], [k * .098 - (k ? .033 : 0), 1.12]], style: GRILLE.HOLE, both: k > 0 });
const OFFROAD = {
  name: 'offroad', kind: 'suv', L: 4.88, W: 1.9, H: 1.85, z1: 2.18,
  axles: [-1.52, 1.49], arch: { r: .49, y: .46, out: 0, k: .02 }, tyre: { r: .415, w: .275 }, wheelStyle: 'offroad',
  plan: { zA: -2.2, zB: 2.1, nF: 6, nR: 9 }, half: .8,
  low: [[-2.44, .5], [-2.1, .47], [-1, .45], [1, .45], [2.18, .52]],
  edge: [[-2.44, 1.17], [-2.2, 1.195], [-1.2, 1.235], [0, 1.25], [2.18, 1.26]],
  side: [[0, .02], [.06, .004], [.3, 0], [.8, 0], [1, .012]],
  nose: [[.48, .04], [.54, 0], [.7, 0], [.745, .17], [1.0, .175], [1.2, .2]], tail: [[.5, 0], [.7, 0], [.74, .05], [1.26, .05]],
  round: [[[-2.44, .05], [-1.2, .05], [2.18, .035]], [[-2.44, .045], [-1.2, .04], [2.18, .03]]],
  hood: { end: -1.16, sweep: .04, crown: [[-2.44, 0], [-2.2, .028], [-1.2, .045]], dome: (x) => .02 * smooth(.42, .3, x) },
  cab: {
    ledge: .03, bow: .006,
    base: { z0: -1.23, zA: -1.03, zB: 2.02, z1: 2.1, nF: 5, nR: 9 },
    top: { z0: -.98, zA: -.82, zB: 1.98, z1: 2.06, nF: 5, nR: 9, half: [[-.9, .7], [2, .7]], y: [[-.98, 1.755], [2.06, 1.765]] },
    roof: { z0: -.92, zA: -.78, zB: 1.93, z1: 2.02, nF: 5, nR: 8, half: [[-.9, .655], [2, .655]], y: [[-.92, 1.805], [2.02, 1.812]] },
    crest: [[-.92, 1.805], [-.6, 1.842], [1.4, 1.85], [2.02, 1.812]],
  },
  glass: { screen: .82, back: 2.3, panes: [{ pane: 'front', door: 1, a: [-.96, -.78], b: [-.13, -.12] }, { pane: 'rear', door: 2, a: [-.03, -.02], b: [.84, .84] }, { pane: 'quarter', a: [.98, .98], b: [1.9, 1.88] }] },
  doors: [-1.04, -.08, .92], roof: BLACK, pillar: BLACK,
  front: { rows: [.52, .62, .705, .75, .9, 1.06], shade: { 0: BLACK, 1: BLACK, 2: BLACK, 3: BLACK }, to: .97 }, rear: { rows: [.54, .63, .71, .76, .92, 1.1], shade: { 0: BLACK, 1: BLACK, 2: BLACK, 3: BLACK }, to: .97 },
  rocker: BLACK, flare: { out: .125, width: .07, shade: BLACK },
  seats: { front: -.1, rear: .8, cushion: .8, floor: .6, half: .68 },
  lines: { hood: .16, back: [[.62, .62, .8, 1.25]], fuel: [1.86, 1.08] },
  face: {
    head: [{ at: [[.42, .9], [.64, .9], [.64, 1.12], [.42, 1.12]], style: LAMP.ROUND }],
    grilles: [0, 1, 2, 3].map(slot), licence: [.62, .62],
    tail: [{ at: [[.65, .96], [.78, .96], [.78, 1.2], [.65, 1.2]], style: LAMP.STACK }], reverse: [[.65, .87], [.78, .87], [.78, .93], [.65, .93]],
    stop: { t: .92 }, mirror: { at: [.8, 1.33, -.92], size: [.2, .19, .1], shade: BLACK, arm: .06 }, handles: [[-.24, 1.14], [.76, 1.15]], handle: BLACK, wiper: .58, blade: .5,
    markers: [[-2.02, .98, AMBER, .1]],
    outline: (B) => { // the spare, with its cover plate
      const z = B.shell.z1 + .14, seg = B.near ? 22 : B.far ? 8 : 12, turn = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, .98, z);
      B.m.geometry(new THREE.CylinderGeometry(.385, .4, .23, seg, 1, B.far), [.03, .031, .033], turn);
      if (B.far) B.m.geometry(new THREE.CircleGeometry(.385, seg), [.03, .031, .033], new THREE.Matrix4().makeTranslation(0, .98, z + .115));
      else B.m.geometry(new THREE.CircleGeometry(.23, seg), SATIN, new THREE.Matrix4().makeTranslation(0, .98, z + .118));
    },
    extra: (B) => {
      steps(B, BLACK, .47);
      if (!B.near) return;
      for (const d of B.S.doors.slice(0, 2)) for (const y of [.86, 1.12]) for (const sd of [1, -1]) B.m.box(.03, .035, .11, sd * .81, y, d - .01, PAINT); // door hinges
      for (const sd of [1, -1]) {
        B.m.box(.03, .05, .1, sd * .775, 1.2, -1.75, BLACK); // hood latches
        B.m.box(.05, .07, .08, sd * .46, .62, B.shell.z0 - .02, [.42, .03, .03]);
      }
    },
  },
};

/** Recovery boards on two crossbars (finish 9: drawn only on the trail trim). Exactly 64 triangles. */
function trailKit(B, y) {
  const { m } = B;
  for (const z of [0.05, 1.3]) m.box(1.24, 0.025, 0.07, 0, y + 0.028, z, TRAIL_METAL);
  for (const sd of [1, -1]) {
    m.box(0.36, 0.02, 1.4, sd * 0.31, y + 0.047, 0.675, TRAIL_BOARD);
    for (let k = 0; k < 4; k++) {
      const z = 0.08 + k * 0.33, x0 = sd * 0.31 - 0.15, x1 = sd * 0.31 + 0.15, yy = y + 0.058;
      m.quad([x0, yy, z], [x0, yy, z + 0.06], [x1, yy, z + 0.06], [x1, yy, z], TRAIL_METAL, [0, 1, 0]);
    }
  }
}

/** Light bar, push bar and spotlight for the patrol car. */
function policeKit(B) {
  const { m, S, near, far, shell } = B, z = .28, y = B.roofLid.at(B.cab.sz(2, z), .75, [0, 0, 0])[1];
  m.box(1.16, .035, .28, 0, y + .03, z, BLACK);
  for (const [x, c] of [[-.3, POLICE_RED], [.3, POLICE_BLUE]]) m.box(.54, .055, .24, x, y + .072, z, c);
  S.glows = [[-.3, y + .072, z, .54, .055, .24, 'red'], [.3, y + .072, z, .54, .055, .24, 'blue']];
  if (far) return;
  for (const sd of [1, -1]) m.box(.05, .04, .1, sd * .5, y + .005, z, BLACK);
  const zf = shell.z0 - .025;
  for (const sd of [1, -1]) m.box(.05, .42, .05, sd * .28, .5, zf, BLACK);
  for (const yy of [.38, .66]) m.box(.7, .05, .05, 0, yy, zf - .008, BLACK);
  if (!near) return;
  // Pillar spotlight on the driver's side, and two roof antennas.
  const p = B.cab.at(.96, .16, [0, 0, 0]), x = -p[0] - .05;
  m.beam([-p[0] + .02, p[1], p[2]], [x, p[1] + .01, p[2]], .012, .012, BLACK, 4);
  m.beam([x, p[1] + .01, p[2] - .06], [x, p[1] + .01, p[2] + .06], .055, .045, CHROME, 8);
  for (const zz of [.62, .8]) {
    const r = B.roofLid.at(B.cab.sz(2, zz), .8, [0, 0, 0]);
    m.beam(r, along(r, [0, .1, .02]), .006, .003, BLACK, 3);
  }
}

// ---------- pickups and work trucks ----------

/** A short closed skin of its own: bumpers and tubs. */
function band(B, shell, cols, vs, shade, finish = paintOf(shade)) {
  B.skin.grid(cols.map((q) => vs.map((v) => ({ p: shell.at(q, v, [0, 0, 0]), n: shell.normal(q, v), e: PLAIN }))), { shade, finish });
}
/** Truck bumper across the tail: a rounded bar with a tread pad, plate pocket and hitch receiver. */
function rearBumper(B, z, [y0, y1], half, shade) {
  const { near, far, m, skin } = B;
  const bar = new Shell({ z0: z - .1, z1: z + .16, zA: z - .02, zB: z + .02, nF: 6, nR: 3.4, half, low: y0, edge: y1, side: [[0, .03], [.2, 0], [1, 0]], nose: 0, tail: [[y0, .05], [y0 + .06, .004], [y1, 0]], rx: .02, ry: .02 });
  const qs = near ? [1.2, 2, ...corner(bar.eR, [70, 45, 20, 8]).map((q) => 3 - q), 3] : far ? [1.5, 2.6, 3] : [1.5, 2.3, 2.7, 3];
  band(B, bar, qs, near ? [0, .25, .7, 1, 2] : [0, 1, 2], shade);
  skin.grid(qs.map((q) => { const p = bar.at(q, 2, [0, 0, 0]); return [{ p, n: [0, 1, 0], e: PLAIN }, { p: [Math.max(0, p[0] - .02), p[1], z - .1], n: [0, 1, 0], e: PLAIN }]; }), { shade: BLACK });
  if (near) m.box(.07, .07, .2, 0, y0 + .01, z + .04, BLACK);
}
/** Open pickup bed: one more body side behind the cab, with rail caps, liner, wheel tubs, tailgate and lamps. */
function pickupBed(B, bed) {
  const { S, near, far, skin } = B, body = S.body ?? PAINT, lod = near ? 'near' : far ? 'far' : 'mid';
  const arches = S.arches.filter(([z]) => z > bed.z0);
  const shell = new Shell({ ...S.plan, z0: bed.z0, z1: bed.z1, zA: bed.z0 + .012, zB: bed.z1 - .14, nF: 14, nR: 5, half: S.half, low: S.low, edge: bed.rail, side: S.side, nose: 0,
    tail: [[.4, .02], [.8, 0], [bed.rail, .012]], rx: .03, ry: .03, swell: arches.map(([z, r, y]) => ({ z, y, r, out: S.arch.out ?? .01, k: S.arch.k ?? .09 })) });
  const D = { ...B, shell, byY: byHeight(shell), S: { ...S, front: null, rear: bed.rear ?? null } };
  const cols = columns(D, shell, arches, [bed.z0 + .012], []).filter((c) => c.q >= .999); // the front end faces the cab
  skinShell(D, shell, cols, (q, z, row) => {
    const shade = row < (S.rockerRows ?? 1) && q < 2.5 ? S.rocker ?? body : body;
    return { shade, finish: paintOf(shade) };
  });
  for (const [za, R, ya] of arches) {
    arch(D, za, R, ya, shell.low(za), ARCH_STEPS[lod]);
    if (S.flare) flare(D, za, R, ya, shell.low(za), ARCH_STEPS[lod], S.flare);
  }
  if (!far) floorPan(D, shell, cols);
  // Dark between cab and bed.
  blocks(B, [0, S.half - .035], [S.low[1][1] + .03, bed.rail - .03], [bed.z0 - .035, bed.z0 + .03], UNDER, [UNDER, null, far ? null : UNDER, null, null, null]);
  // Rail caps, then the liner: sides, floor, bulkhead and the back of the tailgate.
  const w = bed.wall, floor = bed.floor, hw = shell.half(0) - .06, xi = hw - w + .02, z0 = bed.z0 + .05, z1 = bed.z1 - .055, y = bed.rail;
  const cap = { shade: bed.cap ?? BLACK, finish: paintOf(bed.cap ?? BLACK) }, rail = cols.filter((c) => c.q < 2.98);
  skin.grid(rail.map((c) => { const p = shell.at(c.q, 2, [0, 0, 0]); return [{ p, n: [0, 1, 0], e: PLAIN }, { p: [Math.min(p[0], xi), y + .004, clamp(p[2], z0, z1)], n: [0, 1, 0], e: PLAIN }]; }), cap);
  const wall = (a, b, n) => panel(B, (u, v) => [lerp(a[0], b[0], u), lerp(floor, y, v), lerp(a[1], b[1], u)], n, BEDLINER, {});
  for (const sd of [1, -1]) wall([sd * xi, z0], [sd * xi, z1], [-sd, 0, 0]);
  wall([-xi, z0], [xi, z0], [0, 0, 1]);
  wall([-xi, z1], [xi, z1], [0, 0, -1]);
  panel(B, (u, v) => [lerp(-xi, xi, u), floor, lerp(z0, z1, v)], [0, 1, 0], bed.lining ?? BEDLINER, {});
  if (near) {
    for (const [za, R] of arches) for (const sd of [1, -1]) block(B, sd > 0 ? [xi - .22, xi] : [-xi, -xi + .22], [floor, floor + .24], [za - R * .95, za + R * .95], BEDLINER, [BEDLINER, BEDLINER, BEDLINER, null, BEDLINER, BEDLINER]);
    for (let k = -3; k <= 3; k++) panel(B, (u, v) => [k * .2 + (u - .5) * .07, floor + .008, lerp(z0, z1, v)], [0, 1, 0], [.05, .051, .055], {});
  }
  // Tailgate seams, handle, lamps down the corners.
  const g = bed.gate ?? .7;
  if (!far) {
    for (const [a, b, c, d] of [[g, g, floor - .12, y - .01], [0, g, floor - .12, floor - .12]]) shutLine(D, D.net, (u) => { const h = lerp(c, d, u); return [shell.qx(lerp(a, b, u), h, true), h]; }, 3,
      a === b ? (u) => { const h = lerp(c, d, u); return [(shell.qx(a + .01, h, true) - shell.qx(a - .01, h, true)) / .02, 0]; } : [0, 1]);
    plate(D, [[0, y - .16], [.13, y - .16], [.13, y - .1], [0, y - .1]], BLACK, { rear: true, both: false });
    if (near) panel(B, (u, v) => { const p = shell.at(3, .5, [0, 0, 0]); return [lerp(-.1, .1, u), lerp(y - .15, y - .11, v), p[2] + .018]; }, [0, 0, 1], bed.pull ?? BLACK, { finish: paintOf(bed.pull ?? BLACK) });
    if (bed.stamp) for (const [y0, y1] of bed.stamp) shutLine(D, D.net, (u) => { const h = lerp(y0, y1, 0); return [shell.qx(.56 * (1 - u), h, true), h]; }, 3, [0, 1.6]);
  }
  tailLamps(D);
  rearBumper(B, bed.z1, bed.bumper, S.half - .02, bed.bumperShade);
  if (!far) licence({ ...D, shell }, true, bed.bumper[1] + .11, { out: .014 });
}

// Ford F-150 Lariat (2024): a tall, flat hood, a big barred grille held between bracket lamps, chrome bumpers.
const TRUCK_FLANK = [[0, .05], [.05, .02], [.13, .006], [.34, .016], [.56, .006], [.72, 0], [.84, .004], [1, .014]];
const CREWCAB = {
  name: 'crewcab', kind: 'pickup', L: 5.89, W: 2.03, H: 1.96, deep: 1.8,
  axles: [-1.99, 1.69], arch: { r: .475, y: .44, out: .022, k: .07 }, tyre: { r: .419, w: .275 }, wheelStyle: 'trail',
  z1: 1.12, plan: { zA: -2.2, zB: 1.04, nF: 4.2, nR: 14 }, half: .992,
  low: [[-2.94, .5], [-2.5, .44], [-1.4, .4], [2.8, .42]],
  edge: [[-2.94, 1.185], [-2.8, 1.235], [-2.4, 1.275], [-1.8, 1.3], [-1.1, 1.325], [0, 1.345], [1.12, 1.355]],
  side: TRUCK_FLANK,
  nose: [[.42, .1], [.5, .03], [.56, 0], [.74, .004], [.79, .035], [.86, .045], [1.05, .05], [1.2, .075]], tail: 0,
  round: [[[-2.94, .05], [-2.4, .07], [-1.2, .05], [-.9, .03], [1.12, .03]], [[-2.94, .05], [-2.4, .06], [-1.2, .045], [-.9, .03], [1.12, .03]]],
  hood: { end: -1.12, sweep: .16, cut: .09, crown: [[-2.94, 0], [-2.75, .022], [-2.3, .03], [-1.1, .035]], dome: (x, z) => .028 * smooth(.6, .5, x) * smooth(-2.9, -2.4, z) },
  cab: {
    ledge: .03, bow: .014,
    base: { z0: -1.3, zA: -.95, zB: 1.02, z1: 1.09, nF: 3, nR: 10 },
    top: { z0: -.5, zA: -.3, zB: .98, z1: 1.05, nF: 3, nR: 9, half: [[-.3, .725], [1, .72]], y: [[-.5, 1.845], [-.1, 1.872], [1.05, 1.86]] },
    roof: { z0: -.4, zA: -.2, zB: .9, z1: .985, nF: 3, nR: 7, half: [[-.3, .65], [1, .645]], y: [[-.4, 1.892], [0, 1.922], [.985, 1.905]] },
    crest: [[-.4, 1.892], [-.15, 1.94], [.3, 1.955], [.985, 1.905]],
  },
  glass: { screen: .84, back: 2.5, panes: [{ pane: 'front', door: 1, a: [-1.02, -.4], b: [-.03, -.01] }, { pane: 'rear', door: 2, a: [.07, .08], b: [.9, .87] }] },
  doors: [-1.12, .02, 1.0],
  front: { rows: [.54, .64, .75, .8, .93, 1.07], shade: { 0: BLACK, 1: CHROME, 2: CHROME, 3: BLACK }, to: .93 },
  seats: { front: -.08, rear: .78, cushion: .82, floor: .62, half: .8 },
  lines: { hood: .3, cuts: [[-2.44, -2.44, .8, .98]] },
  bed: { build: pickupBed, z0: 1.145, z1: 2.8, rail: 1.4, floor: .98, wall: .13, cap: BLACK, bumper: [.5, .72], bumperShade: CHROME, pull: CHROME, stamp: [[1.24, 1.24], [1.03, 1.03]] },
  face: {
    head: [{ at: [[.67, .97], [-2.66, .985], [-2.6, 1.16], [.66, 1.15]], style: LAMP.STACK, n: 4 }],
    grilles: [{ at: [[0, .82], [.635, .82], [.645, 1.155], [0, 1.155]], style: GRILLE.BARS, n: 6 }, { at: [[0, .53], [.5, .53], [.52, .6], [0, .6]], style: GRILLE.MESH, n: 4 },
      { at: [[.68, .58], [.82, .58], [.82, .68], [.68, .68]], style: GRILLE.HOLE, both: true, n: 2 }],
    licence: [.68, null],
    tail: [{ at: [[.79, .98], [2.7, .98], [2.7, 1.33], [.79, 1.33]], style: LAMP.STACK, n: 3 }],
    reverse: [[.82, .92], [.93, .92], [.93, .97], [.82, .97]],
    stop: { t: 1.06, w: .16, h: .016 },
    mirror: { at: [.98, 1.42, -.9], size: [.18, .22, .12], shade: CHROME, arm: .06 }, handles: [[-.13, 1.22], [.82, 1.235]], handle: CHROME, pull: .2, wiper: .64, blade: .62,
    markers: [[-2.72, .84, AMBER, .12]],
    extra: (B) => {
      steps(B, SATIN, .45);
      clearance(B);
    },
  },
};
/** Running boards under the doors. */
function steps(B, shade, y) {
  const { S } = B, x = S.half - .02;
  blocks(B, [x - .08, x + .07], [y - .035, y], [S.doors[0] + .1, S.doors.at(-1) + .02], shade, [shade, null, BLACK, shade, shade, shade]);
}
/** Five amber lamps over the windscreen, required on wide trucks. */
function clearance(B) {
  for (let k = -2; k <= 2; k++) {
    const p = B.roofLid.at(.35, 1, [0, 0, 0]);
    B.m.box(.075, .022, .04, k * .17, p[1] - .002 * k * k + .004, p[2] + .05, AMBER);
  }
}

// Ford F-150 Raptor (2024): the same truck on long legs, wide black flares, a coarse black grille with amber lamps in it.
const LIFT = .1, LIFTED_Y = [[0, LIFT], [1, 1 + LIFT]];
const LIFTED = derive(CREWCAB, {
  y: LIFTED_Y, name: 'lifted', H: CREWCAB.H + LIFT,
  arch: { r: .505, y: .53, out: .03 }, tyre: { r: .445, w: .315 }, wheelStyle: 'offroad', tracks: [.9, .9],
  front: { shade: { 0: BLACK, 1: BLACK, 2: BLACK, 3: BLACK } }, flare: { out: .035, width: .075, shade: BLACK }, half: .96,
  bed: { rail: 1.5, floor: 1.08, bumper: [.6, .8], bumperShade: BLACK, pull: BLACK, stamp: [[1.34, 1.34], [1.13, 1.13]] },
  face: {
    grilles: [{ at: [[0, .92], [.635, .92], [.645, 1.255], [0, 1.255]], style: GRILLE.EGG }, { at: [[0, .62], [.5, .62], [.52, .7], [0, .7]], style: GRILLE.MESH }],
    mirror: { shade: BLACK, at: [.95, 1.52, -.9] }, handle: BLACK,
    extra: (B) => {
      steps(B, BLACK, .56);
      // Recovery hooks and a light bar under the grille.
      for (const sd of [1, -1]) B.m.box(.045, .06, .1, sd * .4, .62, B.shell.z0 - .005, [.45, .04, .03]);
    },
  },
});

// Toyota Tacoma TRD Off-Road (2024): smaller all round, a trapezium grille, muscular arches with black trim.
const PICKUP_MID = derive(CREWCAB, {
  z: [[-2.945, -2.695], [-1.99, -1.72], [-1.12, -1.0], [.02, -.02], [1.12, 1.02], [1.69, 1.52], [2.945, 2.695]], y: [[0, 0], [.44, .41], [1.36, 1.29], [1.96, 1.88]], x: 1.91 / 2.03,
  name: 'pickup_mid', L: 5.39, W: 1.91, H: 1.88, z1: 1.02, half: .925, wheelStyle: 'trail',
  arch: { r: .45, y: .405, out: .03 }, tyre: { r: .39, w: .255 }, plan: { nF: 3.4 }, flare: { out: .014, width: .06, shade: BLACK },
  nose: [[.4, .1], [.48, .03], [.56, 0], [.72, .01], [.82, .04], [1.0, .05], [1.16, .09]],
  hood: { dome: (x) => .024 * smooth(.42, .32, x) },
  front: { rows: [.5, .6, .7, .76, .9, 1.04], shade: { 0: BLACK, 1: BLACK, 2: PAINT, 3: PAINT } },
  bed: { z0: 1.045, z1: 2.55, rail: 1.345, floor: .93, bumper: [.47, .67], bumperShade: BLACK, pull: BLACK, stamp: [[1.17, 1.17]] },
  face: {
    head: [{ at: [[.6, .93], [-2.4, .95], [-2.3, 1.1], [.56, 1.09]], style: LAMP.STACK }],
    grilles: [{ at: [[0, .72], [.6, .72], [.5, 1.09], [0, 1.1]], style: GRILLE.MESH }, { at: [[0, .5], [.52, .5], [.56, .64], [0, .64]], style: GRILLE.SLATS },
      { at: [[.68, .58], [.8, .6], [.8, .74], [.7, .74]], style: GRILLE.HOLE, both: true }],
    licence: [.58, null], tail: [{ at: [[.74, .93], [2.45, .93], [2.45, 1.27], [.74, 1.27]], style: LAMP.STACK }], reverse: [[.77, .86], [.88, .86], [.88, .91], [.77, .91]],
    mirror: { at: [.91, 1.35, -.8], size: [.18, .18, .11], shade: BLACK, arm: .05 }, handle: BLACK, extra: null,
  },
});

// Chevrolet Silverado 1500 LT (2024), extended cab: a broad nose with thin lamps set high over the main ones and a
// heavy bright bar through the grille.
const EXTCAB = derive(CREWCAB, {
  z: [[-2.945, -2.875], [-1.99, -1.97], [-1.12, -1.1], [1.69, 1.675], [2.945, 2.875]], y: [[0, 0], [.44, .41], [1.36, 1.3], [1.96, 1.88]], x: 2 / 2.03,
  name: 'extcab', L: 5.75, W: 2, H: 1.88, z1: .56, half: .978,
  arch: { r: .452, y: .41, out: .014 }, tyre: { r: .4, w: .255 }, wheelStyle: 'touring',
  plan: { zB: .5, nF: 3.2 }, side: [[0, .04], [.08, .012], [.4, .002], [.62, 0], [.82, .008], [1, .022]],
  cab: {
    base: { zB: .46, z1: .53 }, top: { zB: .4, z1: .48, half: [[-.3, .7], [.5, .695]], y: [[-.5, 1.768], [-.1, 1.792], [.48, 1.785]] },
    roof: { zB: .34, z1: .42, half: [[-.3, .625], [.5, .62]], y: [[-.4, 1.812], [0, 1.84], [.42, 1.828]] }, crest: [[-.4, 1.812], [-.15, 1.862], [.2, 1.872], [.42, 1.828]],
  },
  glass: { panes: [{ pane: 'front', door: 1, a: [-1, -.4], b: [-.05, -.03] }, { pane: 'rear', door: 2, a: [.04, .05], b: [.38, .35] }] },
  doors: [-1.1, 0, .47],
  hood: { crown: [[-2.875, 0], [-2.65, .035], [-2.2, .045], [-1.1, .04]], dome: null },
  front: { rows: [.5, .6, .7, .76, .9, 1.03] },
  seats: { front: -.12, rear: .3, cushion: .76, floor: .58, half: .78 },
  bed: { z0: .59, z1: 2.73, rail: 1.32, floor: .93, bumper: [.46, .67], pull: BLACK, stamp: null, cap: PAINT },
  lines: { cuts: [] },
  face: {
    head: [{ at: [[.64, .86], [-2.62, .87], [-2.58, .99], [.64, .99]], style: LAMP.PROJECTOR }, { at: [[.62, 1.03], [-2.58, 1.045], [-2.5, 1.09], [.62, 1.085]], style: LAMP.GUIDE }],
    grilles: [{ at: [[0, .8], [.61, .8], [.6, 1.085], [0, 1.085]], style: GRILLE.BARS }, { at: [[0, .5], [.5, .5], [.5, .57], [0, .57]], style: GRILLE.SLATS }],
    licence: [.62, null], tail: [{ at: [[.8, .86], [2.62, .86], [2.62, 1.26], [.8, 1.26]], style: LAMP.BULB }], reverse: [[.82, .8], [.94, .8], [.94, .85], [.82, .85]],
    mirror: { at: [.965, 1.36, -.88], size: [.18, .19, .11], shade: BLACK }, handles: [[-.16, 1.17], [.38, 1.175]], handle: BLACK, extra: null,
  },
});

// Work trucks share a regular cab. Ram 2500 Tradesman with a utility body: plain black grille, twin-bulb lamps.
const SERVICE = derive(CREWCAB, {
  z: [[-2.945, -2.925], [-1.99, -1.95], [-1.12, -1.08], [1.69, 1.65], [2.945, 2.925]], y: [[0, 0], [.44, .42], [1.36, 1.35], [1.96, 1.98]], x: 2 / 2.03,
  name: 'service', L: 5.85, W: 2, H: 1.98, z1: .46, half: .978,
  arch: { r: .455, y: .42 }, tyre: { r: .4, w: .245 }, wheelStyle: 'steel', plan: { zB: .4 },
  cab: {
    base: { zB: .36, z1: .43 }, top: { zB: .32, z1: .39, half: [[-.3, .715], [.5, .71]], y: [[-.5, 1.86], [-.1, 1.888], [.39, 1.88]] },
    roof: { zB: .26, z1: .33, half: [[-.3, .64], [.5, .635]], y: [[-.4, 1.908], [0, 1.938], [.33, 1.925]] }, crest: [[-.4, 1.908], [-.15, 1.958], [.1, 1.966], [.33, 1.925]],
  },
  glass: { panes: [{ pane: 'front', door: 1, a: [-.98, -.38], b: [.2, .22] }] }, doors: [-1.08, .3],
  seats: { front: -.05, rear: null, cushion: .84, floor: .64, half: .8 }, front: { shade: { 0: BLACK, 1: SATIN, 2: SATIN, 3: BLACK } },
  lines: { cuts: [] },
  bed: { build: serviceBed, z0: .5, z1: 2.76, rail: 1.42, floor: .95, sill: .52, top: 1.42, bumper: [.46, .64], bumperShade: BLACK },
  face: {
    head: [{ at: [[.62, .92], [-2.66, .93], [-2.58, 1.12], [.62, 1.11]], style: LAMP.BULB }], grilles: [{ at: [[0, .8], [.6, .8], [.58, 1.13], [0, 1.15]], style: GRILLE.SLATS }, { at: [[0, .53], [.5, .53], [.52, .6], [0, .6]], style: GRILLE.MESH }],
    mirror: { shade: BLACK, size: [.2, .26, .12], at: [.965, 1.43, -.86] }, handles: [[.12, 1.21]], handle: BLACK, extra: clearance,
    tail: [{ at: [[.76, .66], [.9, .66], [.9, .94], [.76, .94]], style: LAMP.BULB }], reverse: [[.76, .57], [.9, .57], [.9, .63], [.76, .63]],
  },
});
// Ford F-450 chassis cab with a steel flatbed: tall bracket lamps and a two-bar grille.
const FLATBED = { ...SERVICE, shape: null, name: 'flatbed', bed: { build: flatBed, z0: .5, z1: 2.76, floor: 1, sill: .56, bumper: [.5, .66], bumperShade: STEEL },
  face: { ...SERVICE.face, head: [{ at: [[.64, .88], [-2.68, .9], [-2.62, 1.15], [.64, 1.14]], style: LAMP.STACK }], grilles: [{ at: [[0, .8], [.62, .8], [.62, 1.14], [0, 1.14]], style: GRILLE.EGG }, SERVICE.face.grilles[1]],
    tail: [{ at: [[.66, .74], [.88, .74], [.88, .87], [.66, .87]], style: LAMP.BULB }], reverse: [[.54, .74], [.64, .74], [.64, .87], [.54, .87]] } };

/** Lamps on a flat steel face at depth z: tail pair, reversing pair. */
function boxLamps(B, z) {
  const F = B.S.face, k = B.far ? .012 : .008;
  for (const [corners, shade, finish, style] of [[F.tail[0].at, TAIL, FINE.TAIL, F.tail[0].style], [F.reverse, REVERSE, FINE.REVERSE, LAMP.BULB]]) {
    const [[x0, y0], [x1], [, y1]] = corners;
    panel(B, (u, v) => [lerp(x0, x1, u), lerp(y0, y1, v), z + k], [0, 0, 1], shade, { finish, both: true, detail: panelDetail(x1 - x0, y1 - y0, style) });
  }
}
/** A dark thin rectangle on a box side (both sides) or back. */
const mark = (B, x, z0, z1, y0, y1, shade, look = {}) => panel(B, (u, v) => [x, lerp(y0, y1, v), lerp(z0, z1, u)], [1, 0, 0], shade, { ...look, both: true });
const markBack = (B, z, x0, x1, y0, y1, shade, look = {}) => panel(B, (u, v) => [lerp(x0, x1, u), lerp(y0, y1, v), z], [0, 0, 1], shade, look);

/** Utility body: locking boxes down both sides, cut round the rear wheel, over an open bed. */
function serviceBed(B, bed) {
  const { S, near, far, m } = B, body = S.body ?? PAINT, hw = S.half, xi = hw - .44, { top, sill, floor, z0, z1 } = bed;
  const [za, R, ya] = S.arches.find(([z]) => z > z0), yw = ya + R + .02;
  if (!far) for (const sd of [1, -1]) m.box(.08, .2, z1 - z0, sd * .46, sill - .08, (z0 + z1) / 2, UNDER);
  blocks(B, [xi, hw], [sill, top], [z0, za - R], body);
  blocks(B, [xi, hw], [yw, top], [za - R, za + R], body, [body, body, body, LINER, null, null]);
  blocks(B, [xi, hw], [sill, top], [za + R, z1], body);
  block(B, [-xi, xi], [sill, floor], [z0, z1], BEDLINER, [null, null, BEDLINER, UNDER, body, body]);
  block(B, [-xi, xi], [floor, floor + .3], [z1 - .04, z1 + .002], body, [null, null, body, null, body, BEDLINER]);
  block(B, [-xi, xi], [floor, top - .1], [z0, z0 + .04], body, [null, null, body, null, BEDLINER, body]);
  if (!far) {
    // Doors with drip rails and folding handles.
    for (const [a, b, y0] of [[z0 + .03, za - R - .02, sill + .04], [za - R + .02, za + R - .02, yw + .03], [za + R + .02, z1 - .03, sill + .04]]) {
      const line = (p, q, r, s, across) => panel(B, (u, v) => [hw + .004, lerp(r, s, across ? v : u), lerp(p, q, across ? u : v)], [1, 0, 0], PAINT, { finish: FINE.PAINT, both: true, detail: (u, v) => [2 * v - 1, 1, 1] });
      for (const y of [y0, top - .06]) line(a, b, y - .014, y + .014, true);
      for (const z of [a, b]) line(z - .014, z + .014, y0, top - .06, false);
      if (near) mark(B, hw + .012, (a + b) / 2 - .06, (a + b) / 2 + .06, top - .2, top - .165, CHROME);
    }
    if (near) panel(B, (u, v) => [lerp(xi + .02, hw - .02, u), top + .003, lerp(z0 + .02, z1 - .02, v)], [0, 1, 0], DIAMOND, { both: true });
  }
  boxLamps(B, z1);
  rearBumper(B, z1, bed.bumper, hw - .02, bed.bumperShade);
}

/** Steel flatbed with stake pockets, a headache rack and a rear sill. */
function flatBed(B, bed) {
  const { S, near, far, m } = B, hw = S.half + .01, { floor, z0, z1, sill } = bed;
  if (!far) for (const sd of [1, -1]) m.box(.08, .2, z1 - z0, sd * .46, sill + .02, (z0 + z1) / 2, UNDER);
  block(B, [-hw, hw], [floor - .1, floor], [z0, z1 - .12], STEEL, [STEEL, STEEL, DECK, UNDER, null, STEEL]);
  block(B, [-hw, hw], [floor - .3, floor], [z1 - .12, z1], STEEL, [STEEL, STEEL, DECK, UNDER, STEEL, STEEL]);
  if (!far) {
    const y1 = floor + .85, z = z0 + .06;
    for (const sd of [1, -1]) {
      m.box(.06, y1 - floor, .06, sd * (hw - .06), (floor + y1) / 2, z, BLACK);
      if (near) for (let k = 0; k < 5; k++) m.box(.04, .06, .06, sd * (hw + .006), floor - .05, lerp(z0 + .35, z1 - .3, k / 4), BLACK);
    }
    m.box(2 * hw - .06, .06, .06, 0, y1, z, BLACK);
    if (near) for (let k = 0; k < 9; k++) m.box(.022, y1 - floor, .022, lerp(-hw + .2, hw - .2, k / 8), (floor + y1) / 2, z, BLACK);
    if (near) for (let k = 1; k < 9; k++) panel(B, (u, v) => [lerp(-hw, hw, k / 9) + (u - .5) * .012, floor + .003, lerp(z0 + .1, z1 - .14, v)], [0, 1, 0], SEAM, {});
    // Fenders over the rear wheels.
    for (const [za, R] of S.arches.slice(1)) for (const sd of [1, -1]) m.box(.3, .03, R * 1.7, sd * (hw - .17), floor - .13, za, BLACK);
  }
  boxLamps(B, z1);
  rearBumper(B, z1 - .02, bed.bumper, hw - .03, bed.bumperShade);
}

// Chevrolet Express (2024), the plain full-size van: a short hood, a steep windscreen, tall slab sides with a sliding door and barn doors at the back.
const VAN = {
  name: 'van', kind: 'pickup', L: 5.72, W: 2.02, H: 2.12, deep: 1.8,
  axles: [-1.86, 1.58], arch: { r: .415, y: .41, out: .01, k: .06 }, tyre: { r: .38, w: .245 }, wheelStyle: 'steel',
  plan: { zA: -1.95, zB: 2.62, nF: 3.1, nR: 6 }, half: .99,
  low: [[-2.86, .4], [-2.3, .34], [-1.5, .32], [2.2, .33], [2.86, .4]],
  edge: [[-2.86, .99], [-2.65, 1.07], [-2.3, 1.13], [-1.8, 1.175], [-1.3, 1.2], [2.86, 1.2]],
  side: [[0, .03], [.07, .01], [.3, .003], [.5, 0], [.62, .006], [1, .008]],
  nose: [[.38, .08], [.48, .015], [.58, 0], [.7, .008], [.76, .03], [.94, .045], [1.04, .08]], tail: [[.4, .04], [.52, 0], [.66, 0], [.7, .02], [1.2, .022]],
  round: [[[-2.86, .06], [-2, .07], [-1.6, .04], [-1.3, .012], [2.86, .012]], [[-2.86, .05], [-2, .06], [-1.6, .04], [-1.3, .012], [2.86, .012]]],
  hood: { end: -1.56, sweep: .17, crown: [[-2.86, 0], [-2.65, .03], [-2.2, .045], [-1.7, .045]] },
  cab: {
    ledge: .012, bow: .012,
    base: { z0: -1.78, zA: -1.34, zB: 2.6, z1: 2.826, nF: 2.8, nR: 5.6 },
    top: { z0: -1.06, zA: -.82, zB: 2.58, z1: 2.8, nF: 2.9, nR: 5.6, half: [[-.8, .87], [-.4, .9], [2.6, .9]], y: [[-1.06, 1.955], [-.5, 1.985], [2.8, 1.98]] },
    roof: { z0: -.94, zA: -.7, zB: 2.5, z1: 2.72, nF: 2.9, nR: 5, half: [[-.8, .78], [-.4, .8], [2.6, .8]], y: [[-.94, 2.01], [-.4, 2.066], [2.72, 2.062]] },
    crest: [[-.94, 2.01], [-.6, 2.09], [0, 2.12], [2.3, 2.118], [2.72, 2.062]],
  },
  blind: -.5,
  glass: { screen: .83, back: 3, panes: [{ pane: 'front', door: 1, a: [-1.42, -.88], b: [-.62, -.6] }, { pane: null, door: 2, a: [-.5, -.49], b: [.6, .59] }] },
  doors: [-1.52, -.55, .64], sliding: true,
  front: { rows: [.5, .6, .7, .76, .85, .94], shade: { 0: BLACK, 1: BLACK, 2: BLACK }, to: .93 }, rear: { rows: [.5, .58, .66, .72, .9, 1.06], shade: { 0: BLACK, 1: BLACK, 2: BLACK }, to: .95 },
  seats: { front: -.72, rear: null, cushion: .78, floor: .55, half: .8 },
  lines: { hood: .36, back: [[.015, .015, .74, 1.2], [.86, .86, .74, 1.2]], fuel: [2.05, .92] },
  face: {
    head: [{ at: [[.55, .8], [-2.44, .82], [-2.38, 1.0], [.55, .965]], style: LAMP.BULB }],
    grilles: [{ at: [[0, .78], [.5, .78], [.5, .955], [0, .955]], style: GRILLE.BARS }, { at: [[0, .47], [.6, .47], [.6, .56], [0, .56]], style: GRILLE.SLATS }],
    licence: [.63, .84],
    tail: [{ at: [[.895, .8], [2.62, .8], [2.62, 1.17], [.895, 1.17]], style: LAMP.STACK }],
    reverse: [[.74, .77], [.84, .77], [.84, .83], [.74, .83]],
    stop: { t: 1.05, w: .15, h: .016 },
    pipes: [-.62], pipeY: .36,
    mirror: { at: [.965, 1.38, -1.28], size: [.2, .28, .13], shade: BLACK, arm: .05 }, handles: [[-.72, 1.02], [-.38, 1.02]], handle: BLACK, wiper: .64, blade: .64,
    strips: [[-1.1, 1.1, .72, .77, BLACK]],
    markers: [[-2.56, .66, AMBER, .12], [2.58, .64, REFLECTOR, .12]],
    extra: vanDoors,
  },
};
/** Barn door windows, seams and hinges. */
function vanDoors(B) {
  const { cab, skin, near } = B, L = cab.loops[0], sx = (x) => 3 - Math.asin(clamp(x / L.half(L.zB), 0, 1) ** (1 / L.eR)) / (Math.PI / 2);
  skin.patch(cab, (u, v) => [lerp(sx(.8), sx(.07), u), lerp(.3, .86, v)], near ? 2 : 1, near ? 2 : 1, { shade: GLASS, tag: [0, 0, 0, CAR_PANE.REAR + 1] }, { lift: .006 });
  if (!near) return;
  for (const [x0, x1, t0, t1] of [[.03, .85, .25, .3], [.03, .85, .86, .91], [.8, .85, .3, .86], [.03, .075, .3, .86]]) skin.patch(cab, (u, v) => [lerp(sx(x1), sx(x0), u), lerp(t0, t1, v)], 1, 1, { shade: BLACK }, { lift: .007 });
  skin.patch(cab, (u, v) => [lerp(sx(.02), 3, u), lerp(0, 1, v)], 1, 2, { shade: SEAM }, { lift: .004 });
  // The hold behind the sliding doors: plywood floor, lined sides clear of the wheels, back and ceiling.
  const { m } = B, x = .67, y0 = .56, y1 = 1.98, z0 = -.4, z1 = 2.6, wall = [.2, .195, .185];
  m.quad([-.88, y0, z0], [.88, y0, z0], [.88, y0, z1], [-.88, y0, z1], [.16, .125, .085], [0, 1, 0]);
  m.quad([-.8, y1, z0], [.8, y1, z0], [.8, y1, z1], [-.8, y1, z1], wall, [0, -1, 0]);
  m.quad([-x, y0, z1], [x, y0, z1], [x, y1, z1], [-x, y1, z1], wall, [0, 0, -1]);
  for (const sd of [1, -1]) m.quad([sd * x, y0, .7], [sd * x, y0, z1], [sd * x, y1, z1], [sd * x, y1, .7], wall, [-sd, 0, 0]);
}

// Isuzu NPR box truck: a flat-faced tilt cab over the front axle, a huge windscreen, and a 6 m box as wide as the truck.
const BOX = {
  name: 'box', kind: 'truck', L: 8.5, W: 2.45, H: 3.35, z1: -2.36, deep: 3,
  axles: [-3.25, 1.85], archCount: 1, arch: { r: .45, y: .42, out: .015, k: .03 }, tyre: { r: .4, w: .245 }, tyres: [[.4, .245], [.4, .5]], tracks: [.86, .92], wheelStyle: 'steel',
  plan: { zA: -4.02, zB: -2.42, nF: 4.2, nR: 14 }, half: 1.015,
  low: [[-4.25, .44], [-4, .42], [-2.36, .52]], edge: [[-4.25, 1.2], [-4.1, 1.235], [-3.6, 1.25], [-2.36, 1.25]],
  side: [[0, .02], [.1, .004], [.6, 0], [1, .012]], nose: [[.42, .06], [.48, 0], [.66, 0], [.71, .025], [.95, .03], [1.22, .06]], tail: 0,
  round: [[[-4.25, .03], [-2.36, .02]], [[-4.25, .03], [-2.36, .02]]],
  hood: { end: -4.05, sweep: .03, crown: [[-4.25, 0], [-4.05, .02]] },
  cab: {
    ledge: .02, bow: .03,
    base: { z0: -4.17, zA: -3.98, zB: -2.44, z1: -2.38, nF: 3.6, nR: 12 },
    top: { z0: -3.95, zA: -3.76, zB: -2.46, z1: -2.4, nF: 3.6, nR: 12, half: [[-3.8, .89], [-2.4, .89]], y: [[-3.95, 2.1], [-2.4, 2.12]] },
    roof: { z0: -3.84, zA: -3.66, zB: -2.52, z1: -2.45, nF: 3.4, nR: 9, half: [[-3.8, .8], [-2.4, .8]], y: [[-3.84, 2.2], [-2.45, 2.21]] },
    crest: [[-3.84, 2.2], [-3.55, 2.25], [-2.8, 2.26], [-2.45, 2.21]],
  },
  glass: { screen: .85, back: 2.6, panes: [{ pane: 'front', door: 1, a: [-3.93, -3.72], b: [-3.02, -3.0] }] }, doors: [-4.0, -2.92],
  front: { rows: [.5, .58, .68, .73, .9, 1.06], shade: { 0: BLACK, 1: SATIN, 2: SATIN, 3: BLACK }, to: .96 },
  seats: { front: -3.2, rear: null, cushion: 1.2, floor: .98, half: .84 },
  lines: { hood: .1, cuts: [] },
  bed: { build: boxBody, z0: -2.2, z1: 4.25, floor: 1.02, top: 3.35, half: 1.225 },
  face: {
    head: [{ at: [[.62, .75], [.93, .755], [.92, .92], [.6, .9]], style: LAMP.BULB }],
    grilles: [{ at: [[0, .76], [.56, .76], [.54, .9], [0, .9]], style: GRILLE.SLATS }, { at: [[0, .5], [.42, .5], [.42, .56], [0, .56]], style: GRILLE.SLATS }],
    licence: [.62, null], tail: [{ at: [[.98, 1.1], [1.16, 1.1], [1.16, 1.32], [.98, 1.32]], style: LAMP.BULB }], reverse: [[1, 1.36], [1.14, 1.36], [1.14, 1.42], [1, 1.42]],
    mirror: { at: [1.0, 1.72, -3.96], size: [.18, .36, .13], shade: BLACK, arm: .12 }, handles: [[-3.06, 1.12]], handle: BLACK, wiper: .66, blade: .66,
    markers: [[-3.98, .84, AMBER, .1]],
  },
};
/** The box: rub rails, corner posts, marker lamps, a roll-up door and an underride bar. */
function boxBody(B, bed) {
  const { m, S, near, far } = B, { z0, z1, floor, top, half: h } = bed, body = LIVERY_WHITE;
  block(B, [-h, h], [floor, top], [z0, z1 - .012], body, [body, body, body, UNDER, body, body], { id: FINE.WHITE, shade: body });
  block(B, [-h + .12, h - .12], [.44, .56], [z1 - .12, z1 - .02], STEEL);
  boxLamps(B, z1 - .012);
  if (far) return;
  for (const sd of [1, -1]) {
    m.box(.1, .22, z1 - z0 + .2, sd * .46, floor - .13, (z0 + z1) / 2 - .1, UNDER);
    m.box(.08, floor - .56, .08, sd * (h - .3), (floor + .56) / 2, z1 - .07, STEEL);
  }
  const s = h + .004, e = z1 - .006;
  mark(B, s, z0 + .02, z1 - .02, floor + .01, floor + .09, STEEL);
  mark(B, s, z0 + .02, z1 - .02, floor + .62, floor + .67, SATIN);
  mark(B, s, z0, z0 + .07, floor + .09, top, SATIN);
  mark(B, s, z1 - .08, z1 - .012, floor + .09, top, SATIN);
  mark(B, s, z0, z1 - .012, top - .07, top, SATIN);
  for (const sd of [1, -1]) markBack(B, e, sd * h - (sd > 0 ? .1 : 0), sd * h + (sd > 0 ? 0 : .1), floor, floor + .06, STEEL);
  // Roll-up door: panel joints and a pull handle.
  const d0 = floor + .06, d1 = top - .14;
  if (near) for (let k = 0; k <= 7; k++) {
    const y = lerp(d0, d1, k / 7);
    panel(B, (u, v) => [lerp(-h + .1, h - .1, u), y + (v - .5) * .028, e], [0, 0, 1], body, { finish: FINE.WHITE, detail: (u, v) => [2 * v - 1, 1, 1] });
  }
  if (near) markBack(B, e + .004, -.12, .12, floor + .2, floor + .25, CHROME);
  if (near) for (const sd of [1, -1]) panel(B, (u, v) => [sd * (h - .05 - .4 * u), lerp(.2, floor - .02, v), S.axles[1] + S.tyres[1][0] + .12], [0, 0, 1], BLACK, {});
  for (const sd of [1, -1]) {
    m.box(.03, .05, .08, sd * (h + .012), top - .1, z0 + .15, AMBER);
    m.box(.03, .05, .08, sd * (h + .012), top - .1, z1 - .15, REFLECTOR);
  }
  if (near) for (let k = -1; k <= 1; k++) m.box(.08, .04, .02, k * .18, top - .06, z1 - .004, REFLECTOR);
}

// Freightliner Cascadia day cab: a smooth sloping hood with swept lamps, a tapering barred grille, painted bumper and
// fairings, hauling a 48 ft dry van.
const SEMI = {
  name: 'semi', kind: 'truck', L: 19.6, W: 2.6, H: 4.1, deep: 3,
  axles: [-8.35, -4.35, -3.05, 6.55, 7.8], archCount: 1, hitch: -3.9,
  arch: { r: .6, y: .52, out: .05, k: .12 }, tyre: { r: .51, w: .29 }, tyres: [[.51, .29], [.51, .56], [.51, .56], [.51, .56], [.51, .56]], tracks: [1.03, .96, .96, 1.02, 1.02], wheelStyle: 'steel',
  z1: -5.92, plan: { zA: -7.7, zB: -6.02, nF: 2.7, nR: 14 }, half: 1.17,
  low: [[-9.8, .5], [-9.2, .46], [-7.9, .5], [-7.5, .72], [-5.92, .78]],
  edge: [[-9.8, 1.52], [-9.5, 1.66], [-9, 1.78], [-8.2, 1.88], [-7.4, 1.95], [-6.9, 2.0], [-5.92, 2.02]],
  side: [[0, .04], [.08, .01], [.4, 0], [.7, .004], [1, .02]],
  nose: [[.46, .12], [.6, .02], [.72, 0], [.88, .01], [.95, .05], [1.3, .07], [1.6, .12]], tail: 0,
  round: [[[-9.8, .1], [-8.4, .2], [-7.4, .08], [-7, .03], [-5.92, .03]], [[-9.8, .1], [-8.4, .16], [-7.4, .06], [-7, .03], [-5.92, .03]]],
  hood: { end: -7.2, sweep: .2, crown: [[-9.8, 0], [-9.4, .06], [-8.6, .09], [-7.3, .08]], curl: 3 },
  cab: {
    ledge: .03, bow: .012,
    base: { z0: -7.42, zA: -7.02, zB: -6.02, z1: -5.95, nF: 3, nR: 12 },
    top: { z0: -6.92, zA: -6.6, zB: -6.02, z1: -5.95, nF: 3, nR: 12, half: [[-6.6, 1.05], [-5.95, 1.05]], y: [[-6.92, 2.78], [-6.4, 2.82], [-5.95, 2.82]] },
    roof: { z0: -6.74, zA: -6.42, zB: -6.1, z1: -6.02, nF: 3, nR: 9, half: [[-6.6, .94], [-5.95, .94]], y: [[-6.74, 2.9], [-6.4, 2.97], [-6.02, 2.96]] },
    crest: [[-6.74, 2.9], [-6.5, 2.99], [-6.2, 3.02], [-6.02, 2.96]],
  },
  glass: { screen: .84, back: 2.6, panes: [{ pane: 'front', door: 1, a: [-7.06, -6.68], b: [-6.18, -6.18] }] }, doors: [-7.1, -6.1],
  front: { rows: [.62, .76, .9, .97, 1.2, 1.4], shade: { 0: BLACK, 3: BLACK }, to: .8 },
  seats: { front: -6.45, rear: null, cushion: 1.75, floor: 1.4, half: .95 },
  lines: { hood: .3, cuts: [[-7.2, -7.2, 1.0, 1.9]] },
  bed: { build: semiRig, kingpin: -3.9, frameEnd: -2.55, trailer: { z0: -4.8, z1: 9.8, floor: 1.22, top: 4.1, half: 1.3 } },
  face: {
    head: [{ at: [[.7, 1.04], [-9.0, 1.16], [-8.86, 1.4], [.66, 1.26]], style: LAMP.PROJECTOR }],
    grilles: [{ at: [[0, .98], [.56, .98], [.42, 1.5], [0, 1.52]], style: GRILLE.BARS }, { at: [[0, .64], [.5, .64], [.46, .8], [0, .8]], style: GRILLE.SLATS }],
    licence: [.74, null], tail: [{ at: [[.96, 1.03], [1.24, 1.03], [1.24, 1.17], [.96, 1.17]], style: LAMP.BULB }], reverse: [[.8, 1.05], [.92, 1.05], [.92, 1.15], [.8, 1.15]],
    mirror: { at: [1.12, 2.3, -6.98], size: [.16, .46, .16], shade: CHROME, arm: .1 }, handles: [[-6.24, 1.72]], handle: CHROME, wiper: .7, blade: .68,
    extra: (B) => {
      const p = B.cab.at(0, 1.4, [0, 0, 0]);
      B.m.box(1.9, .05, .26, 0, p[1] + .02, p[2] - .16, BLACK);
      if (B.near) for (let k = -2; k <= 2; k++) B.m.box(.08, .03, .05, k * .34, 3.02 - .004 * k * k, -6.5, AMBER);
    },
  },
};

/**
 * A day-cab tractor's chassis behind the cab (frame, fifth wheel, tanks, stacks and fairing) and a 48 ft dry-van
 * trailer hung on the kingpin. Trailer vertices carry the hitch tag so the paint shader can swing it.
 */
function semiRig(B, bed) {
  const { m, S, near, far, skin } = B, body = S.body ?? PAINT, { kingpin, frameEnd, trailer: T } = bed, cab = S.z1;
  block(B, [-.52, .52], [.78, 1.02], [cab - .4, frameEnd], UNDER, [UNDER, UNDER, UNDER, far ? null : UNDER, UNDER, null]);
  block(B, [-.72, .72], [1.04, 1.16], [kingpin - .62, kingpin + .5], STEEL);
  if (!far) {
    // Drive-axle fenders, tanks, steps, stacks and the catwalk.
    for (const z of [S.axles[1], S.axles[2]]) for (const sd of [1, -1]) m.box(.62, .04, .9, sd * .98, 1.12, z, BLACK);
    for (const sd of [1, -1]) {
      m.beam([sd * .98, .72, cab - 1.12], [sd * .98, .72, cab + .05], .29, .29, CHROME, near ? 12 : 6);
      m.box(.3, .04, .5, sd * 1.04, .5, cab - .8, BLACK);
      m.beam([sd * 1.06, 1.25, cab + .14], [sd * 1.06, 3.95, cab + .14], .065, .065, SATIN, near ? 10 : 5);
    }
    m.box(1.7, .03, .45, 0, 1.06, cab + .3, DIAMOND);
  }
  // Roof fairing up to the trailer's height.
  const yr = 2.9, hi = T.top - .15, zf = cab - .72, ze = cab - .06, F = [], n = near ? 6 : far ? 1 : 3;
  for (let i = 0; i <= n; i++) {
    const u = i / n, y = lerp(yr, hi, Math.sin(u * Math.PI / 2)), z = lerp(zf, ze, u), k = Math.atan2(hi - yr, ze - zf) * (1 - u) + .12;
    const up = [0, Math.cos(k), -Math.sin(k)];
    F.push([{ p: [.92, y - .05, z + .03], n: [.8, up[1] * .6, up[2] * .6], e: PLAIN }, { p: [.8, y, z], n: up, e: PLAIN }, { p: [0, y + .03, z - .02], n: up, e: PLAIN }]);
  }
  skin.grid(F, { shade: body, finish: paintOf(body) });
  skin.grid(F.map(([a]) => [{ p: [a.p[0] + .02, yr - .05, a.p[2]], n: [1, 0, 0], e: PLAIN }, { p: a.p, n: [1, 0, 0], e: PLAIN }]), { shade: body, finish: paintOf(body) });
  markBack(B, ze + .02, -.92, .92, yr - .05, hi - .02, BLACK);

  // The trailer.
  const tag = [9, 0, kingpin, 0], h = T.half;
  skin.tag = tag;
  m.tag = tag;
  const W = LIVERY_WHITE;
  block(B, [-h, h], [T.floor, T.top], [T.z0, T.z1 - .012], W, [W, W, W, UNDER, W, W], { id: FINE.WHITE, shade: W });
  block(B, [-h + .02, h - .02], [.98, T.floor], [T.z1 - .16, T.z1 - .012], STEEL);
  block(B, [-h + .15, h - .15], [.46, .58], [T.z1 - .2, T.z1 - .08], STEEL);
  boxLamps(B, T.z1 - .012);
  if (!far) {
    m.tag = tag;
    m.box(1.8, .26, 2.9, 0, T.floor - .2, (S.axles[3] + S.axles[4]) / 2, UNDER);
    for (const sd of [1, -1]) {
      m.box(.1, T.floor - .22, .12, sd * .62, (T.floor + .22) / 2, T.z0 + 2.4, STEEL);
      m.box(.22, .04, .26, sd * .62, .2, T.z0 + 2.4, STEEL);
      m.box(.06, T.floor - .6, .06, sd * (h - .4), (T.floor + .58) / 2, T.z1 - .14, STEEL);
      m.box(.03, .05, .08, sd * (h + .012), T.top - .1, T.z0 + .15, AMBER);
    }
    const s = h + .004;
    mark(B, s, T.z0, T.z1 - .012, T.floor, T.floor + .1, STEEL);
    mark(B, s, T.z0, T.z1 - .012, T.top - .1, T.top, SATIN);
    for (const [z, c] of [[lerp(T.z0, T.z1, .5), AMBER], [T.z1 - .25, REFLECTOR]]) mark(B, s + .004, z - .05, z + .05, T.floor + .14, T.floor + .2, c);
    if (near) {
      // Side sheet joints every 1.2 m, conspicuity tape, and swing doors with lock rods.
      for (let k = 1; k < 12; k++) { const z = lerp(T.z0, T.z1, k / 12); panel(B, (u, v) => [h + .005, lerp(T.floor + .1, T.top - .1, u), z + (v - .5) * .028], [1, 0, 0], W, { finish: FINE.WHITE, both: true, detail: (u, v) => [2 * v - 1, 1, 1] }); }
      for (let k = 0; k < 18; k++) { const z = lerp(T.z0 + .4, T.z1 - .4, k / 17); mark(B, s + .003, z - .15, z + .15, T.floor + .025, T.floor + .075, k % 2 ? REFLECTOR : [.62, .66, .7]); }
      const e = T.z1 - .008;
      for (const [x0, x1, y0, y1] of [[-h + .04, h - .04, T.top - .1, T.top - .06], [-h + .04, h - .04, T.floor, T.floor + .04], [-h + .04, -h + .08, T.floor, T.top - .06], [h - .08, h - .04, T.floor, T.top - .06]]) markBack(B, e, x0, x1, y0, y1, STEEL);
      markBack(B, e, -.008, .008, T.floor + .04, T.top - .1, SEAM);
      for (const x of [-.85, -.3, .3, .85]) markBack(B, e + .012, x - .015, x + .015, T.floor + .05, T.top - .12, CHROME);
      for (const sd of [1, -1]) for (const z of [S.axles[3], S.axles[4]]) panel(B, (u, v) => [sd * (h - .05 - .55 * u), lerp(.22, T.floor - .1, v), z + S.tyres[3][0] + .12], [0, 0, 1], BLACK, {});
      const v = (a, b) => ({ p: [.45 + a * .1525, 1.09 + b * .076, e + .008], n: [0, 0, 1], e: [a, b, 1] });
      skin.quad(v(-1, -1), v(1, -1), v(1, 1), v(-1, 1), [.8, .82, .8], FINE.PLATE);
    }
  }
  skin.tag = null;
  m.tag = null;
}

// ---------- sports cars ----------

// Ferrari Roma (2025): a long low hood over a body-coloured nose, thin lamps split by one line of light, round
// haunches, a small cabin set far back that runs down to a short tail with four slim lamps.
const ROMA = {
  name: 'roma', kind: 'coupe', L: 4.48, W: 1.88, H: 1.26,
  axles: [-1.33, 1.33], arch: { r: .358, y: .337, out: .022, k: .1 }, tyre: { r: .335, w: .255 }, wheelStyle: 'sport',
  plan: { zA: -1.05, zB: 1.0, nF: 2.15, nR: 2.3 }, half: .915,
  low: [[-2.24, .175], [-1.8, .14], [-1, .125], [1, .13], [1.8, .165], [2.24, .25]],
  edge: [[-2.24, .605], [-2.08, .662], [-1.75, .748], [-1.33, .795], [-.9, .784], [-.3, .775], [.4, .79], [.9, .838], [1.35, .874], [1.8, .862], [2.24, .8]],
  side: [[0, .085], [.06, .045], [.16, .014], [.36, .034], [.58, .026], [.73, .002], [.82, 0], [1, .05]],
  nose: [[.15, .1], [.2, .07], [.28, .05], [.38, .03], [.48, .008], [.54, 0], [.59, .03]],
  tail: [[.22, .18], [.3, .09], [.42, .03], [.54, .008], [.66, 0], [.74, .006], [.8, .03]],
  round: [[[-2.24, .08], [-1.7, .16], [-1.3, .17], [-.8, .09], [.5, .06], [1.0, .12], [1.4, .17], [2.24, .08]], [[-2.24, .035], [-1.7, .085], [-1.3, .1], [-.8, .055], [.5, .04], [1.0, .06], [1.4, .09], [2.24, .045]]],
  hood: { end: -.66, sweep: .22, cut: .05, crown: [[-2.24, 0], [-2.08, .012], [-1.7, .008], [-1.33, .01], [-.7, .04]], dome: (x) => .022 * smooth(.42, .26, x) },
  deck: { start: 1.36, centre: 1.62, crown: [[1.2, .02], [1.6, .012], [2.0, .012], [2.24, 0]] },
  cab: {
    ledge: .075,
    base: { z0: -.88, zA: -.44, zB: .98, z1: 1.72, nF: 2.5, nR: 2.4 },
    top: { z0: -.08, zA: .12, zB: .6, z1: 1.28, nF: 2.6, nR: 2.4, half: [[0, .575], [.6, .54]], y: [[-.08, 1.155], [.2, 1.192], [.6, 1.176], [1.28, 1.03]] },
    roof: { z0: 0, zA: .2, zB: .54, z1: 1.12, nF: 2.6, nR: 2.4, half: [[0, .5], [.6, .47]], y: [[0, 1.188], [.22, 1.22], [.6, 1.205], [1.12, 1.092]] },
    crest: [[0, 1.188], [.17, 1.243], [.33, 1.26], [.6, 1.245], [1.12, 1.092]],
  },
  glass: { screen: .82, back: 2.3, panes: [{ pane: 'front', door: 1, a: [-.44, .08], b: [.5, .47] }, { pane: 'quarter', a: [.57, .53], b: [1.04, .84] }] },
  doors: [-.68, .56],
  front: { rows: [.19, .25, .33, .41, .48, .54], shade: { 0: BLACK }, to: .9 }, rear: { rows: [.3, .38, .48, .58, .68, .75], shade: { 0: BLACK, 1: BLACK }, to: .92 },
  rocker: BLACK, sunroof: null,
  seats: { front: .12, rear: null, cushion: .37, floor: .19, half: .72, size: .84 },
  lines: { hood: .62, back: [[0, .5, .52, .52]], fuel: [1.36, .72] },
  face: {
    head: [{ at: [[.55, .5], [-1.84, .575], [-1.72, .65], [.54, .562]], style: LAMP.GUIDE }],
    grilles: [{ at: [[0, .225], [.7, .225], [.62, .425], [0, .44]], style: GRILLE.EGG }, { at: [[0, .165], [.66, .165], [.68, .2], [0, .2]], style: GRILLE.HOLE }],
    licence: [.33, .5],
    tail: [{ at: [[.4, .655], [.6, .652], [.6, .69], [.4, .694]], style: LAMP.GUIDE }, { at: [[.64, .651], [.83, .645], [.82, .682], [.64, .689]], style: LAMP.GUIDE }],
    reverse: [[.44, .6], [.58, .6], [.58, .625], [.44, .625]],
    stop: { t: .9 }, pipes: [-.62, -.5, .5, .62], pipeY: .29,
    mirror: { at: [.79, .845, -.36], size: [.17, .1, .1] }, handles: [[.36, .72]], handle: BLACK, pull: .15, wiper: .5, blade: .54,
    markers: [[-1.98, .47, AMBER, .09], [2.02, .56, REFLECTOR, .09]],
  },
};

// Aston Martin DB12 (2025), the dealer's special order: the same long-nosed layout with a tall wide grille of bright
// slats, round-cornered lamps, two-tone roof and a bracket of light round each end of the tail.
const DB12 = derive(ROMA, {
  name: 'db12', kind: 'vesper', wheelStyle: 'blade', roof: BLACK, pillar: BLACK,
  edge: [[-2.24, .63], [-2.08, .69], [-1.75, .765], [-1.33, .8], [-.9, .79], [-.3, .782], [.4, .8], [.9, .845], [1.35, .88], [1.8, .866], [2.24, .82]],
  nose: [[.15, .1], [.2, .05], [.28, .02], [.38, .004], [.48, 0], [.56, .006], [.62, .03]],
  hood: { dome: (x) => .02 * smooth(.3, .2, x) + .012 * smooth(.08, .03, x) },
  front: { rows: [.19, .26, .35, .44, .51, .57] },
  face: {
    head: [{ at: [[.6, .49], [-1.86, .53], [-1.76, .635], [.58, .59]], style: LAMP.PROJECTOR }],
    grilles: [{ at: [[0, .23], [.5, .23], [.54, .34], [0, .34]], style: GRILLE.BARS }, { at: [[0, .33], [.54, .33], [.38, .55], [0, .565]], style: GRILLE.BARS },
      { at: [[.66, .22], [.8, .25], [.79, .37], [.7, .35]], style: GRILLE.HOLE, both: true }],
    licence: [.26, .5],
    tail: [{ at: [[.5, .68], [1.98, .7], [1.96, .745], [.44, .735]], style: LAMP.GUIDE }, { at: [[.78, .6], [1.97, .6], [1.97, .635], [.78, .635]], style: LAMP.GUIDE }],
    markers: [[-1.98, .45, AMBER, .09], [2.02, .5, REFLECTOR, .09]], stop: { t: .88 },
  },
});

// Mazda MX-5 Miata (2024), roof down: a wide smile low on a rounded nose, thin lamps, full haunches over all four wheels,
// a tiny cabin between two hoops and round tail lamps.
const MIATA = {
  name: 'miata', kind: 'roadster', open: true, L: 4.02, W: 1.76, H: 1.3,
  axles: [-1.2, 1.2], arch: { r: .335, y: .318, out: .022, k: .1 }, tyre: { r: .312, w: .21 }, wheelStyle: 'split',
  plan: { zA: -.95, zB: .9, nF: 2.15, nR: 2.4 }, half: .856,
  low: [[-2.01, .2], [-1.6, .165], [-.9, .15], [.9, .155], [1.6, .185], [2.01, .27]],
  edge: [[-2.01, .57], [-1.86, .63], [-1.55, .712], [-1.2, .756], [-.8, .752], [0, .765], [.6, .8], [1.15, .852], [1.6, .836], [2.01, .77]],
  side: [[0, .075], [.06, .04], [.16, .012], [.36, .03], [.58, .022], [.73, .002], [.82, 0], [1, .045]],
  nose: [[.17, .1], [.22, .05], [.3, .015], [.38, 0], [.48, .012], [.56, .045]],
  tail: [[.25, .14], [.33, .06], [.45, .015], [.56, 0], [.66, .008], [.77, .04]],
  round: [[[-2.01, .07], [-1.55, .13], [-1.2, .15], [-.7, .08], [.4, .06], [1.15, .15], [2.01, .08]], [[-2.01, .045], [-1.55, .075], [-1.2, .09], [-.7, .05], [.4, .035], [1.15, .08], [2.01, .045]]],
  hood: { end: -.62, sweep: .2, cut: .06, crown: [[-2.01, 0], [-1.86, .014], [-1.5, .014], [-1.2, .016], [-.65, .042]], dome: (x) => .018 * smooth(.4, .24, x) },
  deck: { start: .58, centre: .66, crown: [[.5, .016], [1, .016], [1.6, .014], [2.01, 0]] },
  cab: {
    ledge: .07,
    base: { z0: -.82, zA: -.44, zB: .4, z1: .62, nF: 2.5, nR: 4 },
    top: { z0: -.2, zA: -.04, zB: .3, z1: .5, nF: 2.7, nR: 4, half: [[0, .6], [.5, .58]], y: [[-.2, 1.215], [.5, 1.2]] },
    roof: { z0: -.18, zA: -.02, zB: .28, z1: .48, nF: 2.7, nR: 4, half: [[0, .58], [.5, .56]], y: [[-.18, 1.22], [.48, 1.2]] },
    crest: [[-.18, 1.22], [.48, 1.2]],
  },
  glass: { screen: .86, panes: [] }, doors: [-.62, .42],
  front: { rows: [.21, .27, .34, .42, .48, .53], shade: { 0: BLACK }, to: .9 }, rear: { rows: [.32, .4, .48, .57, .66, .73], shade: { 0: BLACK }, to: .92 },
  rocker: BLACK, sunroof: null, seats: { front: .1, rear: null, cushion: .395, floor: .22, half: .66, size: .84 },
  lines: { hood: .6, back: [[0, .52, .52, .52]], fuel: [1.24, .72] },
  face: {
    head: [{ at: [[.5, .49], [-1.66, .56], [-1.54, .635], [.52, .56]], style: LAMP.PROJECTOR }],
    grilles: [{ at: [[0, .235], [.52, .245], [.4, .42], [0, .44]], style: GRILLE.MESH }, { at: [[.62, .26], [.74, .29], [.73, .38], [.64, .36]], style: GRILLE.HOLE, both: true }],
    licence: [.33, .47],
    tail: [{ at: [[.5, .575], [.74, .57], [.72, .69], [.49, .7]], style: LAMP.BULB }],
    reverse: [[.33, .6], [.46, .6], [.46, .645], [.33, .645]],
    stop: { y: .728, w: .13, h: .009 }, pipes: [.44, .56], pipeY: .27, outline: stripes,
    mirror: { at: [.74, .85, -.42], size: [.16, .1, .1] }, handles: [[.27, .69]], wiper: .5, blade: .5,
    markers: [[-1.76, .45, AMBER, .09], [1.82, .55, REFLECTOR, .09]],
  },
};

// Subaru WRX STI hatchback (2014), cut to the sprint car's short wheelbase: a scoop on the hood, bracket lamps beside a
// six-sided grille, box flares over all four wheels, four pipes and a blade over the hatch.
const STI = derive(HATCHBACK, {
  z: [[-2.185, -2.04], [-1.31, -1.235], [-.79, -.79], [.2, .16], [1.33, 1.235], [2.185, 2.04]], y: [[0, 0], [1.46, 1.49]],
  name: 'sti', kind: 'rally', L: 4.08, W: 1.8, H: 1.49, wheelStyle: 'split', half: .872,
  arch: { r: .365, y: .34, out: .03, k: .08 }, tyre: { r: .332, w: .24 }, plan: { nF: 2.9, nR: 3.1 },
  nose: [[.18, .08], [.25, .02], [.4, 0], [.56, .006], [.66, .02], [.74, .045]],
  hood: { crown: [[-2.04, 0], [-1.85, .026], [-1.5, .04], [-.9, .045]], dome: (x) => .012 * smooth(.6, .48, x) },
  front: { rows: [.24, .34, .46, .56, .64, .7], shade: { 0: BLACK }, to: .95 },
  face: {
    head: [{ at: [[.5, .56], [-1.74, .625], [-1.66, .74], [.5, .69]], style: LAMP.STACK }],
    grilles: [{ at: [[0, .56], [.42, .56], [.36, .7], [0, .71]], style: GRILLE.MESH }, { at: [[0, .25], [.56, .25], [.46, .47], [0, .48]], style: GRILLE.EGG },
      { at: [[.66, .27], [.8, .3], [.8, .44], [.66, .44]], style: GRILLE.HOLE, both: true }],
    licence: [.36, .8], tail: [{ at: [[.5, .84], [1.76, .85], [1.68, 1.0], [.46, .985]], style: LAMP.BULB }], reverse: [[.5, .79], [.64, .79], [.64, .825], [.5, .825]],
    pipes: [-.6, -.5, .5, .6], stop: { t: 1.0 }, outline: sprintKit,
  },
});
/** Hood scoop, hatch blade and wiper; the Type RA's stripes and tall blade show only on that trim (finish 9). */
function sprintKit(B) {
  const { m, S, near, far, shell } = B, end = B.roofLid.at(3, 1, [0, 0, 0]), [, y, z] = end;
  // The blade over the back glass, carrying the roof line on.
  const wing = (zz, yy, half, d, shade) => m.extrude([[zz, yy], [zz + d * .5, yy + .02], [zz + d, yy + .012], [zz + d * .96, yy - .012], [zz, yy - .012]], -half, half, shade);
  wing(z - .05, y - .012, .53, .24, PAINT);
  if (!far) {
    const h = (x, zz) => { const p = B.hood.at(shell.qz(zz, shell.edge(zz)), 1 - x / shell.half(zz), [0, 0, 0]); return p[1]; };
    // A scoop: painted lid and cheeks round a black mouth.
    const a = -1.3, b = -.82, w = .24, up = .062, y0 = h(0, a), y1 = h(0, b);
    m.quad([-w, y0 + up, a - .02], [w, y0 + up, a - .02], [w * 1.12, y1 + .012, b], [-w * 1.12, y1 + .012, b], PAINT, [0, 1, 0]);
    for (const sd of [1, -1]) m.quad([sd * w, y0 + up, a - .02], [sd * w * 1.1, y0 - .012, a + .02], [sd * w * 1.2, y1 - .02, b], [sd * w * 1.12, y1 + .012, b], PAINT, [sd, .3, 0]);
    m.quad([-w * 1.05, y0 - .012, a + .03], [w * 1.05, y0 - .012, a + .03], [w * .96, y0 + up - .008, a - .012], [-w * .96, y0 + up - .008, a - .012], BLACK, [0, 0, -1]);
  }
  // Type RA: a stripe down each flank and across the hatch, and a second blade on struts.
  const n = near ? 6 : far ? 1 : 3, flank = (u, yy) => { const zz = lerp(-.62, .6, u), p = B.byY.at(shell.qz(zz + (yy - .6) * .9, yy), yy, [0, 0, 0]); return [p[0] + (far ? .03 : .006), yy, p[2]]; };
  for (const sd of [1, -1]) {
    for (let k = 0; k < n; k++) {
      const at = [flank(k / n, .6), flank((k + 1) / n, .6), flank((k + 1) / n, .67), flank(k / n, .67)].map(([a, b, c]) => [sd * a, b, c]);
      m.quad(...at, SPRINT_GRAPHIC, [sd, 0, 0]);
    }
    m.box(.03, .075, .14, sd * .4, y + .035, z + .06, SPRINT_AERO);
  }
  m.box(1.16, .02, .2, 0, y + .08 - .012, z + .1, SPRINT_AERO);
  const back = shell.at(3, shell.v(3, .74), [0, 0, 0])[2] + .012;
  m.quad([-.4, .725, back], [.4, .725, back], [.4, .75, back], [-.4, .75, back], SPRINT_GRAPHIC, [0, 0, 1]);
}

const FLEET = [COMPACT, MIDSIZE, HATCHBACK, EVSEDAN, SMALLCROSS, SEDAN2000, POLICE, MIDSUV, CROSSOVER, MINIVAN, OFFROAD, FULLSIZE,
  CREWCAB, LIFTED, EXTCAB, PICKUP_MID, SERVICE, FLATBED, VAN, BOX, SEMI, ROMA, DB12, STI, MIATA];

// ---------- the fleet ----------

const MODELS = Object.fromEntries(FLEET.map((v) => [v.name, v]));

/** Variants per kind with their share of parked and traffic cars; the first is the default (base) model. */
// The road models and their shares come from the physics' table (vehicle-variants.js, with each model's real size),
// so the drawn and driven fleets cannot drift apart; this module owns the shapes.
export const CAR_VARIANTS = Object.freeze(Object.fromEntries(Object.entries(CAR_MODELS).map(([kind, list]) => [kind, list.map(([name, share]) => [name, share])])));

/**
 * Every kind this module draws: the road models above (which the physics drives at their own sizes,
 * vehicle-variants.js) and the box truck, drawn at the truck's own size. `CAR_EXTRAS` are drawn only when named:
 * a semi for a truck longer than 11 m (traffic.js) or one with `variant: 'semi'`, at its real 19.6 m.
 */
export const BODY_VARIANTS = Object.freeze({ ...CAR_VARIANTS, truck: [['box', 1]], coupe: [['roma', 1]], vesper: [['db12', 1]], rally: [['sti', 1]], roadster: [['miata', 1]] });
export const CAR_EXTRAS = Object.freeze({ truck: ['semi'] });
const VARIANT_TOTALS = Object.fromEntries(Object.entries(BODY_VARIANTS).map(([k, list]) => [k, list.reduce((a, [, w]) => a + w, 0)]));

/** True when `kind` is drawn by this module. */
export function hasCarBody(kind) {
  return Object.hasOwn(BODY_VARIANTS, kind);
}

function fnv(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const surfaces = new Map();
/**
 * What a walker meets of a model, in its own space (z ahead negative, y over the ground): boxes {z0, z1, half, y0, y1
 * at the two ends, stand, x}. The bonnet, windscreen, roof, back and boot, or a truck's bed, at the heights drawn here.
 */
export function carSurfaces(name) {
  let out = surfaces.get(name);
  if (out) return out;
  const S = MODELS[name], { shell } = shapeOf(S), { cab, bed, half } = S, crown = spline(S.hood.crown), roof = spline(cab.crest);
  const z0 = S.z0 ?? -S.L / 2, z1 = S.z1 ?? S.L / 2, hood = (z) => shell.edge(z) + crown(z), at = (a, b, y0, y1, more) => ({ z0: a, z1: b, half, y0, y1, stand: true, ...more });
  const r0 = cab.roof.z0, r1 = cab.roof.z1, top = cab.roof.half[0][1], back = Math.min(cab.base.z1, z1), rear = shell.edge(back);
  out = [at(z0, S.hood.end, hood(z0 + .2), hood(S.hood.end)), at(S.hood.end, r0, hood(S.hood.end), roof(r0), { half: top + .08, stand: false }),
    at(S.hood.end, back, shell.edge(S.hood.end), rear, { stand: false }), at(r0, r1, roof(r0), roof(r1), { half: top }), at(r1, back, roof(r1), rear, { half: top, stand: false })];
  if (back < z1) out.push(at(back, z1, rear, shell.edge(z1 - .1)));
  if (bed?.trailer) out.push(at(z1, bed.trailer.z0, 2, 2, { stand: false }), // the frame and hoses between cab and trailer
    at(bed.trailer.z0, bed.trailer.z1, bed.trailer.top, bed.trailer.top, { half: bed.trailer.half }));
  else if (bed?.half) out.push(at(bed.z0, bed.z1, bed.top, bed.top, { half: bed.half }));
  else if (bed) {
    const wide = half - .06, y = bed.rail, w = bed.wall ?? (y ? .44 : 0); // the utility body's locking boxes, drawn .44 wide
    out.push(at(bed.z0, bed.z1, bed.floor, bed.floor, { half: wide }));
    if (y) for (const [a, b, x, h] of [[bed.z0, bed.z0 + .08, 0, half], [bed.z1 - w, bed.z1, 0, half], [bed.z0, bed.z1, half - w / 2 - .03, w / 2 + .03], [bed.z0, bed.z1, w / 2 + .03 - half, w / 2 + .03]]) {
      out.push(at(a, b, y, y, { x, half: h, stand: w > .3 && x !== 0 }));
    }
  }
  surfaces.set(name, out);
  return out;
}

/**
 * Which model a vehicle is drawn as. Parked and traffic cars vary by id; trims, players and anything else use the
 * base model unless `variant` names one.
 */
export function carVariant(kind, id, variant = null, trimmed = false) {
  const list = BODY_VARIANTS[kind];
  if (!list) return null;
  if (variant && (list.some(([n]) => n === variant) || CAR_EXTRAS[kind]?.includes(variant))) return variant;
  if (CAR_MODELS[kind]) return carModel(kind, id, variant, trimmed);
  if (trimmed || typeof id !== 'string' || !/^(park|traffic):/.test(id)) return list[0][0];
  let r = ((fnv(id) % 10007) / 10007) * VARIANT_TOTALS[kind];
  for (const [n, w] of list) if ((r -= w) < 0) return n;
  return list[0][0];
}
