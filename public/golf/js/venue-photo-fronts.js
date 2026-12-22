// The two walk-in venues on Washington Street that had generic fronts, drawn whole from their newest photos with the site
// kit of corridor-photo-fronts.js. Outlines, interiors, services and canopy posts stay where service-venues.js has them.
import { frame, group, windowOn, doorOn, fpost, glass } from './corridor-photo-fronts.js';

const UP = [0, 1, 0], DOWN = [0, -1, 0];
const letters = (font, draw) => ({ drawLettering(g, w, h, text = this.text) {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = this.ink; g.font = font(h); draw(g, w, h, text);
} });

// ---- Sonic (2064, 2066, 2068; May 2026): red-brown brick with a stepped parapet and dark coping, a pale stone tower
// under a sloped white metal cap at the patio end, posters in black frames; the patio and rear stalls are open roofs
// on grey posts inside a black fence. Red cherry balls ride the long white tube of the stall roof.
export function sonicDrive() {
  const A = [147.43, 3006.65], B = [127.84, 3006.88], f = frame(A, B), L = f.L, brick = '#8f4e3c', dark = '#2a2b2d', stone = '#c9bfa9', grey = '#6d7478';
  const body = [[127.84, 3006.88], [147.43, 3006.65], [147.5, 3016.5], [142.72, 3016.61], [142.69, 3013.37], [127.73, 3013.54]];
  const annex = [[121.61, 3012.5], [121.57, 3008.59], [127.84, 3008.53], [127.8, 3012.43]];
  const open = [[153.4, 3011.11], [153.35, 3006.51], [169.38, 3006.33], [169.43, 3010.76], [176.51, 3010.69], [176.57, 3016.25], [147.5, 3016.5], [147.49, 3011.17]];
  const shell = group(), near = group({ near: true }), far = group({ far: true });
  shell.walls(body, -.6, 4.8, brick, 'VARIEGATED_BRICK').slab(body, 4.55, '#b9b6af', 'MEMBRANE');
  shell.walls(annex, -.6, 3.2, brick, 'VARIEGATED_BRICK').slab(annex, 3.2, '#b9b6af', 'MEMBRANE');
  shell.box(f, 2.3, 4.7, 14.9, .65, .02, .35, brick, 'VARIEGATED_BRICK', { back: true });
  near.box(f, 2.3, 5.35, 14.9, .1, .08, .45, dark, 'PLAIN', { back: true }).box(f, 17.2, 4.8, L - 17.2, .1, .08, .35, dark, 'PLAIN', { back: true });
  // Tower: ashlar, black edge, white standing-seam cap leaning back.
  shell.box(f, -.05, -.6, 2.35, 6.05, .22, 2.4, stone, 'STONE', { back: true });
  const cap = [[-.12, .3], [2.4, .3], [2.4, -2.2], [-.12, -2.2]], lid = [[.2, -.55], [2.1, -.55], [2.1, -1.4], [.2, -1.4]];
  for (let i = 0; i < 4; i++) { const [a, b, c, d] = [cap[i], cap[(i + 1) % 4], lid[(i + 1) % 4], lid[i]]; shell.face([f.p(a[0], 5.45, a[1]), f.p(b[0], 5.45, b[1]), f.p(c[0], 6.6, c[1]), f.p(d[0], 6.6, d[1])], '#e4e6e5', 'METALROOF', UP); }
  shell.face(lid.map(([u, d]) => f.p(u, 6.6, d)), dark, 'PLAIN', UP);
  // Rooftop: black screen with the white half-round sign over it.
  shell.box(f, 2.6, 5.35, 5.6, .55, -1.6, .4, dark, 'PLAIN', { back: true });
  shell.box(f, 3.1, 5.9, 4.4, .5, -1.7, .5, '#eceeee', 'PLAIN', { back: true });
  // Entrance, windows and posters.
  near.quad(f, .1, 0, 2.05, 2.55, .24, dark).quad(f, .2, .75, .8, 1.7, .255, glass(.16), 'GLASS');
  near.box(f, 1.18, 0, .95, 2.3, .28, .05, '#8d9395', 'DOOR', { top: false }).quad(f, 1.28, .85, .75, 1.35, .29, glass(.2), 'GLASS');
  near.quad(f, .1, 2.6, 2.05, .42, .24, '#1f4f86').label(f, .2, 2.66, 1.85, .3, .26, 'SONIC DRIVE-IN', '#fffadf');
  for (const [u, w, c] of [[2.75, 1.25, '#28324a'], [4.25, 1.3, '#2d7fb3'], [8.5, 1.2, '#3b93b9'], [13.4, 1.2, '#3b93b9']]) {
    near.quad(f, u, 1.0, w, 1.2, .03, dark).quad(f, u + .07, 1.07, w - .14, 1.06, .045, glass(.14), 'GLASS').quad(f, u + .12, 1.12, w - .24, .7, .05, c);
    near.quad(f, u + w * .42, 1.2, w * .42, .5, .055, '#e0a23c');
  }
  far.quad(f, 2.75, 1, 2.8, 1.2, .04, '#2f4d63').quad(f, .1, 0, 2.05, 2.5, .24, dark);
  // Drive-up side: windows and a door toward the rear stalls.
  const s = frame([127.73, 3013.54], [142.69, 3013.37]); windowOn(near, s, 5, 1, 1.4, 1.2, dark, .16); doorOn(near, s, 11, .95, 2.1, '#8d9395');
  // Patio and rear stall roofs, grey posts and the fence round them.
  shell.slab(open, 3.25, '#dfe2e1', 'METALROOF').walls(open, 2.98, 3.25, '#d5d9d9', 'METAL'); near.slab(open, 2.98, '#d8dbda', 'PLAIN', DOWN);
  for (const [x, z] of [[153.7, 3006.9], [161.4, 3006.8], [169, 3006.7], [153.7, 3010.9], [161.4, 3010.8], [149, 3014.6], [156, 3014.5], [163, 3014.4], [170, 3014.3], [176.1, 3014.2]]) near.post(x, z, .13, -.6, 2.98, grey, 'METAL');
  const run = [[147.49, 3011.17], [153.4, 3011.11], [153.35, 3006.51], [169.38, 3006.33], [169.43, 3010.76], [176.51, 3010.69], [176.57, 3016.25], [147.5, 3016.5]];
  for (let i = 0; i < run.length - 1; i++) {
    const r = frame(run[i + 1], run[i]), n = Math.max(2, Math.round(r.L / .55));
    for (const y of [.08, 1.12]) near.box(r, 0, y, r.L, .045, .02, .04, '#222427', 'METAL', { back: true, sides: false });
    for (let k = 0; k <= n; k++) near.quad(r, Math.min(r.L - .04, (k * r.L) / n), -.3, .035, 1.5, .01, '#222427', 'METAL');
  }
  for (const [x, z] of [[156.5, 3008.8], [161.2, 3008.7], [166, 3008.6]]) { near.post(x, z, .95, .68, .75, '#b5342f').post(x, z, .1, -.2, .68, dark, 'METAL', false); near.post(x, z, 1.9, .38, .43, '#b5342f'); }
  // Pole sign by the drive (2068, 2069): black board, yellow bow tie, red name; the message screen below it.
  const pole = group({ at: [179.6, 3009.6] }), pf = frame([182.1, 3009.7], [177.1, 3009.5]);
  pole.post(179.6, 3009.6, .55, -.7, 4.7, dark, 'METAL', false).box(pf, 0, 4.6, 5, 2.05, .2, .4, '#1d1f21', 'PLAIN', { back: true, bottom: true });
  for (const q of [pf, frame(pf.b, pf.a)]) {
    for (const [a, b] of [[.15, 2.35], [4.85, 2.65]]) pole.face([q.p(a, 5.0, .22), q.p(b, 5.4, .22), q.p(b, 6.05, .22), q.p(a, 6.5, .22)], '#e3a92f', 'PLAIN', q.n);
    pole.quad(q, 2.3, 5.4, .4, .65, .22, '#e3a92f');
    pole.label(q, .55, 5.3, 3.9, .9, .24, 'SONIC', '#c4262e', letters(h => `italic 900 ${h}px Arial, sans-serif`, (g, w, h, t) => { const k = w / g.measureText(t).width; g.save(); g.translate(w / 2, h * .54); g.scale(k, 1); g.lineWidth = h * .08; g.strokeStyle = '#ffffff'; g.strokeText(t, 0, 0); g.fillText(t, 0, 0); g.restore(); }));
    pole.label(q, 1.0, 4.7, 3, .24, .24, "America's Drive-In", '#f3efe2');
    pole.box(q, .8, 2.35, 3.4, 1.5, .22, .2, '#16181a').quad(q, .95, 2.5, 1.5, 1.2, .24, '#2f6fc0').quad(q, 2.55, 2.5, 1.5, 1.2, .24, '#b9402f');
  }
  return { floorAt: [140, 3005.2], step: .08, groups: [shell, far, near, pole].map(g => g.data()) };
}

const STALLS = [[178.49, 2996.85], [178.56, 3002.21], [123.31, 3003.06], [123.22, 2997.69]];
export function sonicStalls(b) {
  const f = frame(STALLS[0], STALLS[3]), L = f.L, white = '#e6e9ea', red = '#b0262c', grey = '#6d7478';
  const shell = group(), near = group({ near: true }), far = group({ far: true });
  shell.slab(STALLS, 3.32, white, 'METALROOF'); near.slab(STALLS, 3.1, '#d8dbda', 'PLAIN', DOWN); shell.walls(STALLS, 3.1, 3.32, '#cfd4d5', 'METAL');
  // The long rounded tube along the street edge, open at neither end.
  const r = .24, y = 3.3, n = 8, ring = k => [y + r * Math.sin((k * 2 * Math.PI) / n), .1 + r * Math.cos((k * 2 * Math.PI) / n)];
  for (let i = 0; i < 6; i++) for (let k = 0; k < n; k++) {
    const [a, c] = ring(k), [d, e] = ring(k + 1), u = (i * L) / 6, v = ((i + 1) * L) / 6, m = [(a + d) / 2 - y, (c + e) / 2 - .1];
    near.face([f.p(u, a, c), f.p(v, a, c), f.p(v, d, e), f.p(u, d, e)], k === 1 || k === 0 ? '#f0f2f2' : '#cdd3d6', 'METAL', [f.n[0] * m[1], m[0], f.n[2] * m[1]]);
  }
  far.box(f, 0, y - r, L, 2 * r, .3, .5, white, 'METAL', { back: true });
  for (let i = 0; i < 13; i++) {
    const u = 2 + i * 4.27, c = [y, .1]; if (u > L - .3) break;
    far.quad(f, u - .3, y - .3, .6, .6, .32, red);
    // Faceted cherry: three rings of six.
    const at = (j, k) => { const t = -Math.PI / 2 + (j * Math.PI) / 4, a = (k * Math.PI) / 3; return f.p(u + .36 * Math.cos(t) * Math.cos(a), c[0] + .36 * Math.sin(t), c[1] + .36 * Math.cos(t) * Math.sin(a)); };
    const mid = f.p(u, c[0], c[1]);
    for (let j = 0; j < 4; j++) for (let k = 0; k < 6; k++) {
      const q = [at(j, k), at(j, k + 1), at(j + 1, k + 1), at(j + 1, k)].filter((p, m, all) => !all.slice(0, m).some(o => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < .01));
      const g = q.reduce((s, p) => s.map((x, m) => x + p[m] / q.length), [0, 0, 0]); near.face(q, k % 2 ? red : '#9c1f26', 'PLAIN', g.map((x, m) => x - mid[m]));
    }
  }
  // Grey posts with a lit menu board and its yellow edge at each stall.
  for (const [x, z] of b.coverPosts ?? []) {
    shell.post(x, z, .16, -.6, 3.1, grey, 'METAL', false);
    const m = frame([x + .52, z - .16], [x - .52, z - .16]);
    for (const q of [m, frame([x - .52, z + .16], [x + .52, z + .16])]) near.box(q, 0, .95, q.L, 1.15, 0, .1, '#23262a').quad(q, .1, 1.1, .84, .85, .012, '#56708a').quad(q, .16, 1.5, .34, .36, .02, '#c9b15b').quad(q, .56, 1.5, .32, .36, .02, '#b9493c').quad(q, -.14, .95, .13, 1.15, .01, '#e2b42f');
  }
  return { floorAt: [150, 2999], step: 0, groups: [shell, far, near].map(g => g.data()) };
}

// ---- CODES (1781, 1788, 1790; June 2026): black ribbed steel under a deep overhanging band, cedar round the entrance
// and the street-end C panel, a cedar canopy on braces, frosted windows, and the purple name over the parking side.
export function codesShop() {
  const [nw, sw, se, ne] = [[242.4, 3602.32], [242.31, 3613.5], [264.65, 3613.69], [264.74, 3602.51]], black = '#24272b', cedar = '#a65a35', purple = '#7a3f9d';
  const s = frame(sw, se), w = frame(nw, sw), n = frame(ne, nw), e = frame(se, ne), ring = [nw, sw, se, ne];
  const shell = group(), near = group({ near: true }), far = group({ far: true });
  shell.walls(ring, -.6, 3.05, black, 'METAL');
  const wide = [[nw[0] - .38, nw[1] - .3], [sw[0] - .38, sw[1] + .3], [se[0] + .1, se[1] + .3], [ne[0] + .1, ne[1] - .3]];
  shell.walls(wide, 2.98, 4.7, '#2a2d31', 'METAL').slab(wide, 4.7, '#c9cbc9', 'MEMBRANE'); near.slab(wide, 2.98, '#1b1d20', 'PLAIN', DOWN);
  for (const q of [s, w, n]) near.box(q, -.4, 4.66, q.L + .8, .1, .42, .1, '#c4c7c8', 'METAL');
  const brand = letters(h => `900 ${h * .74}px Arial, sans-serif`, (g, W, h) => {
    g.lineWidth = h * .035; g.strokeStyle = '#f2ecf7'; g.fillStyle = '#9a55bd';
    let k = W * .94 / g.measureText('CODES').width; g.save(); g.translate(W / 2, h * .38); g.scale(k, 1); g.strokeText('CODES', 0, 0); g.fillText('CODES', 0, 0); g.restore();
    g.font = `700 ${h * .2}px Arial, sans-serif`; g.fillStyle = '#f7f5f8'; k = W * .7 / g.measureText('CANNABIS DISPENSARY').width; g.save(); g.translate(W / 2, h * .87); g.scale(k, 1); g.fillText('CANNABIS DISPENSARY', 0, 0); g.restore();
  });
  // Parking side, then its mirror toward the north (1781 shows the same sign and cedar there).
  for (const [f, u0, dir] of [[s, 0, 1], [n, n.L, -1]]) {
    const at = (u, wd) => dir > 0 ? u0 + u : u0 - u - wd;
    shell.quad(f, at(3.9, 9), -.1, 9, 2.95, .04, cedar, 'WOOD');
    near.box(f, at(0, 12.9), 2.72, 12.9, .2, 1.45, 1.4, '#b87446', 'WOOD', { bottom: true });
    for (const u of [.1, 3.9, 12.6]) { const a = at(u, .14), q = [f.p(a, 1.75, .06), f.p(a, 1.95, .06), f.p(a, 2.72, 1.05), f.p(a, 2.72, .82)]; near.face(q, '#b87446', 'WOOD', f.t.map(x => -x)); near.face([...q].reverse().map(p => p.map((x, i) => x + f.t[i] * .14)), '#b87446', 'WOOD', f.t); near.face([q[1], q[2], q[2].map((x, i) => x + f.t[i] * .14), q[1].map((x, i) => x + f.t[i] * .14)], '#b87446', 'WOOD', f.n); }
    near.quad(f, at(.3, 3.5), .9, 3.5, 1.8, .03, '#3a3e43', 'METAL');
    for (const u of [4.25, 5.4, 6.45]) windowOn(near, f, at(u, .95), 1.0, .95, 1.25, '#7d4527', .32);
    near.box(f, at(1.1, 5.4), 3.1, 5.4, 1.5, .4, .1, '#17191c');
    near.label(f, at(1.25, 5.1), 3.16, 5.1, 1.38, .42, 'CODES DISPENSARY', '#9a55bd', brand);
    far.quad(f, at(4.25, 3.2), 1, 3.2, 1.2, .06, '#8ea0a5').quad(f, at(1.6, 4.4), 3.5, 4.4, .75, .34, '#7d469a');
  }
  doorOn(near, s, 8.45, 1.0, 2.25, '#1a1c1f'); near.quad(s, 8.57, .2, .76, 1.85, .06, glass(.1), 'GLASS').box(s, 9.6, .9, .35, .5, .08, .05, purple);
  shell.quad(e, .5, -.1, 2.4, 2.4, .03, '#1b1d20', 'ROLL_UP');
  // Street end: cedar with the white C, planters and a bench.
  shell.quad(w, 0, -.6, 1.7, 3.55, .02, '#0f1113'); shell.quad(w, 1.7, -.1, 3.6, 3.0, .04, cedar, 'WOOD'); shell.quad(w, 2.75, .05, 2.45, 2.75, .07, '#1c1a20');
  for (const [a, b, c, d] of [[2.72, .02, .06, 2.8], [5.17, .02, .06, 2.8]]) near.quad(w, a, b, c, d, .085, purple);
  for (const [u, sx] of [[2.95, 1], [5.0, -1]]) for (const [y, sy] of [[.35, 1], [2.55, -1]]) near.quad(w, sx > 0 ? u : u - .4, sy > 0 ? y : y - .08, .4, .08, .09, '#f0f0f0').quad(w, sx > 0 ? u : u - .08, sy > 0 ? y : y - .4, .08, .4, .09, '#f0f0f0');
  near.label(w, 3.3, .75, 1.35, 1.4, .09, 'C', '#f4f4f4', letters(h => `900 ${h * 1.2}px Arial, sans-serif`, (g, W, h, t) => g.fillText(t, W / 2, h * .54)));
  for (const u of [6.6, 8.7]) { near.box(w, u, -.3, 1.25, 1.55, 1.75, 1.05, '#8d5a38', 'WOOD', { back: true }).box(w, u + .12, 1.2, 1.0, .12, 1.63, .8, '#5b4a3a', 'MULCH'); for (let i = 0; i < 5; i++) near.face([w.p(u + .2 + i * .18, 1.3, 1.3), w.p(u + .45 + i * .15, 1.3, 1.1), w.p(u + .3 + i * .17, 1.85, 1.2)], i % 2 ? '#7f9a72' : '#a9b59c', 'LEAF', w.n); }
  near.box(w, 7.85, .3, .85, .08, 1.6, .45, '#6a472f', 'WOOD', { back: true });
  far.quad(w, 6.6, -.1, 3.3, 1.35, .9, '#8d5a38', 'WOOD');
  // Purple board on two black posts by the drive.
  const pole = group({ at: [235, 3607] }), pf = frame([236.25, 3607.1], [233.75, 3606.9]);
  for (const u of [.45, 1.85]) fpost(pole, pf, u + .1, 0, .2, -.7, 5.5, '#1a1c1f', 'METAL');
  pole.box(pf, 0, 4.0, 2.5, 1.5, .2, .4, '#5e2f7c', 'PLAIN', { back: true, bottom: true });
  const board = letters(h => `900 ${h * .6}px Arial, sans-serif`, (g, W, h) => { let k = W * .9 / g.measureText('CODES').width; g.save(); g.translate(W / 2, h * .4); g.scale(k, 1); g.fillText('CODES', 0, 0); g.restore(); g.font = `700 ${h * .16}px Arial, sans-serif`; k = W * .85 / g.measureText('CANNABIS DISPENSARY').width; g.save(); g.translate(W / 2, h * .82); g.scale(k, 1); g.fillText('CANNABIS DISPENSARY', 0, 0); g.restore(); });
  for (const q of [pf, frame(pf.b, pf.a)]) pole.label(q, .12, 4.08, 2.26, 1.32, .22, 'CODES', '#f7f4fa', board);
  return { floorAt: [253, 3614.3], step: .05, groups: [shell, far, near, pole].map(g => g.data()) };
}
