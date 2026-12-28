// Businesses, halls and huts that had no fit of their own, drawn whole from the newest street photo of each with the
// site kit of corridor-photo-fronts.js (industrialSite, district 'street-view'). Photo numbers are on every site.
// The measured outline, front, door and venue fields stay, so collision, jobs and ownership are untouched.
import { frame, group, windowOn, doorOn, overheadOn, fpost, site, glass, wallPoly } from './corridor-photo-fronts.js';
import { HORNETS_TOWER } from './hornets-tower.js';
import { CITY_TOWER, cityTowerFoot } from './city-water-tower.js';
import { fieldSchool, thirdStreetGym, classroomBlock, dickinsonSchool } from './school-photo-fronts.js';
import { firstBaptist, morningside, careStore, columbanDetails } from './church-care-fronts.js';
import { axiomFront, axiomEast, archedBrick, elkhorn } from './jackson-street-fronts.js';
import { courtRow, EAST_ROW, WEST_ROW } from './third-street-court.js';
import { ELEVATOR, LEG, elevator, mill, pumpHouse, grainLeg, office, steelStore } from './milbank-mills.js';
import { V_PLAN, TALL_PLAN, PRESS_PLAN, LOT_PLANS, vBillboard, century21, pressBillboard, powerBillboard, homesBillboard } from './washington-billboards.js';
import { hospitalLink, technicalSchool, airfieldOffice, freeMethodist, youthHall, whiteShed } from './county-photo-fronts.js';
import { SHOP_DETAILS, shopDetails, blueShed, washingtonStrip, BLACKWATER_HALL, blackwaterHall, YARD_BOXES, yardBox, STORAGE_SHED, storageShed, TRAILERS, boxTrailer } from './shop-photo-details.js';
import { sonicDrive, sonicStalls, codesShop } from './venue-photo-fronts.js';
import { PHOTO_HALLS, HALL_RETURNS } from './photo-halls.js';
import { PHOTO_YARDS } from './photo-yards.js';
import { SOUTHTOWN, BOOT_ANNEX, bootAnnex } from './southtown-center.js';
import { PHOTO_SHOPS, LOCUST_SHED, locustShed } from './photo-shops.js';
import { GRAIN_YARDS } from './grain-yards.js';
import { LIV_243_DRIVE, LIV_243_HOUSE, porticoHouse } from './liv-243-house.js';
import { withCourthouseLawn } from './courthouse-lawn.js';

const UP = [0, 1, 0];
/** Lettering stretched to fill its board, as the wide block capitals on the photographed boards are. */
const wide = (weight = '900', family = 'Arial, Helvetica, sans-serif') => ({ drawLettering(g, w, h, text = this.text) {
  g.font = `${weight} ${h * .98}px ${family}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = this.ink;
  const k = w / Math.max(1, g.measureText(text).width); g.save(); g.translate(w / 2, h * .54); g.scale(k, 1); g.fillText(text, 0, 0); g.restore();
} });
/** Ribbed steel half-cylinder over the outline's long axis, with flat end walls. */
function quonset(poly, rise, { wall = '#c9cccb', ribs = '#aeb3b3', end = '#bfc3c2', door = '#8e9494' } = {}) {
  const long = Math.hypot(poly[1][0] - poly[0][0], poly[1][1] - poly[0][1]) >= Math.hypot(poly[2][0] - poly[1][0], poly[2][1] - poly[1][1]);
  const [a, b, c, d] = long ? poly : [poly[1], poly[2], poly[3], poly[0]];
  const shell = group(), near = group({ near: true }), far = group({ far: true });
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const cross = (s, k, n) => { const t = (k * Math.PI) / n, [x, z] = mix(mix(a, b, s), mix(d, c, s), .5 - .5 * Math.cos(t)); return [x, rise * Math.sin(t) - (k % n ? 0 : .6), z]; };
  const mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
  const skin = (grp, bays, n) => {
    for (let i = 0; i < bays; i++) for (let k = 0; k < n; k++) {
      const q = [cross(i / bays, k, n), cross((i + 1) / bays, k, n), cross((i + 1) / bays, k + 1, n), cross(i / bays, k + 1, n)];
      const m = q.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4], [0, 0, 0]);
      grp.face(q, i % 2 ? ribs : wall, 'METALROOF', [m[0] - mid[0], Math.max(.2, m[1]), m[2] - mid[1]]);
    }
  };
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  skin(near, Math.min(24, Math.round(L / 1.2)), 8); skin(far, 1, 5);
  for (const s of [0, 1]) {
    const out = s ? [b[0] - a[0], 0, b[1] - a[1]] : [a[0] - b[0], 0, a[1] - b[1]];
    shell.face(Array.from({ length: 9 }, (_, k) => cross(s, k, 8)), end, 'METAL', out);
    const f = s ? frame(c, b) : frame(a, d), w = Math.min(3, f.L * .4);
    const g = f.n[0] * out[0] + f.n[2] * out[2] > 0 ? f : frame(f.b, f.a);
    near.quad(g, g.L / 2 - w / 2, 0, w, rise * .62, .05, door, 'METAL');
  }
  return { shell, far, near };
}

/** Walls and flat roof of an outline: whole from afar, the same box up close. */
function block(poly, y0, y1, wall, mat, roof, lip = .25) {
  const shell = group();
  shell.walls(poly, y0, y1 + lip, wall, mat); shell.slab(poly, y1, roof, 'MEMBRANE');
  return shell;
}

// Woody's on South Washington (0753, 1362; June 2026). White ribbed steel; the south front carries a long black board
// edged in green that steps up in the middle for the name, three black lozenges below it, a white fascia over a
// shallow walk canopy, dark show windows and a dark door. The Collision Center board hangs on the road side.
const WOODY = [[244.67, 2497.74], [229.93, 2492.77], [224.06, 2510.04], [219.07, 2508.36], [212.62, 2527.37], [232.36, 2534.02]];
function woodys() {
  const white = '#e9eae7', black = '#1b1f22', green = '#58b947', f = frame(WOODY[4], WOODY[5]), w = frame(WOODY[3], WOODY[4]), L = f.L;
  const shell = block(WOODY, -1, 3.6, white, 'METAL', '#d5d7d6', .2), near = group({ near: true }), far = group({ far: true });
  const board = [[.2, 7.9, 4.62, 1.2], [7.9, 5.6, 4.62, 2.05], [13.5, L - 13.7, 4.62, 1.2]];
  for (const [u, wd, y, h] of board) {
    shell.box(f, u, y, wd, h, .42, .3, black, 'PLAIN', { back: true, bottom: true });
    for (const [a, b, c, d] of [[u, y, wd, .07], [u, y + h - .07, wd, .07]]) near.quad(f, a, b, c, d, .43, green);
  }
  near.quad(f, .2, 4.62, .07, 1.2, .43, green); near.quad(f, L - .27, 4.62, .07, 1.2, .43, green);
  for (const u of [7.9, 13.43]) near.quad(f, u, 5.75, .07, .92, .43, green);
  near.label(f, 1.3, 4.84, 6.2, .76, .44, 'OUTDOOR', '#f4f5f3', wide()).label(f, 8.7, 5.74, 4.1, .74, .44, "WOODY'S", '#f4f5f3', wide())
    .label(f, 8.9, 4.84, 3.7, .74, .44, 'POWER', '#f4f5f3', wide()).label(f, 13.75, 4.84, L - 14.25, .7, .44, 'EQUIPMENT', '#f4f5f3', wide());
  shell.box(f, -.2, 3.4, L + .4, 1.22, .3, .3, white, 'METAL'); shell.box(f, -.2, 3.2, L + .4, .2, 1.6, 1.6, '#3c4043', 'PLAIN', { bottom: true });
  for (const [u, wd, text] of [[2.6, 5.4, 'COLLISION CENTER'], [8.9, 3.9, 'woodys1.com'], [13.9, L - 14.9, 'SALES · PARTS · SERVICE']]) {
    near.box(f, u, 3.78, wd, .56, .36, .06, black).label(f, u + .25, 3.84, wd - .5, .44, .37, text, '#eef0ee');
  }
  for (const [u, wd] of [[1.6, 3.6], [6.6, 3.6], [14, 2.9], [17.4, 2.7]]) windowOn(near, f, u, .75, wd, 1.95, '#2b2e30', .14);
  far.quad(f, 1.6, .75, L - 2.4, 1.9, .03, '#3b4145');
  doorOn(near, f, 11.5, 1.05, 2.2, '#2b2e30'); near.quad(f, 11.65, .3, .75, 1.75, .06, glass(.16), 'GLASS'); near.box(f, 11, 2.42, 2, .3, .14, .08, black);
  for (const u of [.1, 5.6, 10.8, 13.4, L - .25]) fpost(near, f, u + .1, 1.45, .12, -.6, 3.22, '#d8d9d6');
  // Road side (5949, Jun 2026): pale green-grey steel, the body-shop board standing on the eave with two makers' boards under it, two white
  // hoods, the plant box on the grass.
  const pale = '#b2c1bb', back = frame(WOODY[2], WOODY[3]);
  for (const g of [near, far]) g.quad(w, 0, -1, w.L, 4.6, .03, pale, 'METAL').quad(back, 0, -1, back.L, 4.6, .03, pale, 'METAL').box(w, w.L - 8.1, 3.75, 6.3, 1.25, .12, .16, black, 'PLAIN', { back: true });
  near.box(w, 0, 3.58, w.L, .12, .1, .1, '#2f3437');
  near.label(w, w.L - 6.3, 4.38, 3.9, .5, .13, 'COLLISION', '#eef1ee', wide()).label(w, w.L - 5.3, 3.9, 1.9, .34, .13, 'CENTER', '#eef1ee', wide());
  near.face(Array.from({ length: 10 }, (_, i) => w.p(w.L - 7.25 + .42 * Math.cos(i * Math.PI / 5), 4.38 + .42 * Math.sin(i * Math.PI / 5), .13)), '#4f9f63', 'PLAIN', w.n);
  for (const [u, v] of [[-.13, .12], [.13, .12], [0, -.1]]) near.quad(w, w.L - 7.25 + u - .11, 4.38 + v - .11, .22, .22, .14, black);
  near.box(w, 12.6, 2.75, 1.75, .75, .07, .06, '#23262b').label(w, 12.7, 3.0, 1.55, .36, .08, 'GRAVELY', '#e9ebe8', wide()); near.box(w, 14.5, 2.75, 1.75, .85, .07, .06, '#eceae4').label(w, 14.6, 3.02, 1.55, .48, .08, 'SCAG', '#8e2f2a', wide());
  near.box(w, 10.2, 1.3, .9, .95, .05, .05, '#9aa7a3', 'LOUVER');
  near.box(w, 2.1, 1.5, 1.9, 1.75, .9, .9, '#e9ecea', 'METAL', { bottom: true }).box(w, 6.9, -.4, 1.9, 3.85, 1.1, 1.1, '#e9ecea', 'METAL').box(w, 3.8, -.6, 4.1, 1.75, 3.2, 1.6, '#8d8778', 'METAL');
  for (const u of [6, 9.7]) near.box(w, u, 3.6, .95, 1.2, -3, 1, '#e3e5e3', 'METAL');
  const p2 = frame(WOODY[1], WOODY[2]); overheadOn(near, p2, 3, 3.6, 3.1, '#dfe0dd', '#8c9092'); overheadOn(near, p2, 9.4, 3.6, 3.1, '#dfe0dd', '#8c9092'); for (const g of [near, far]) g.quad(p2, 0, -1, p2.L, 4.6, .02, pale, 'METAL');
  // The pole sign's two dark boards at the south-west corner, and orange mowers lined up on the display strip.
  const pole = group({ at: [209.4, 2526.3] }), pf = frame([208.3, 2525.9], [210.4, 2526.6]);
  pole.post(209.4, 2526.3, .16, -.4, 6.7, '#3c4043', 'METAL');
  pole.box(pf, 0, 5.75, pf.L, .85, .12, .24, black, 'PLAIN', { back: true, bottom: true }); pole.box(pf, 0, 3.7, pf.L, 1.5, .12, .24, '#26292c', 'PLAIN', { back: true, bottom: true });
  for (const q of [pf, frame(pf.b, pf.a)]) pole.quad(q, .12, 3.8, pf.L - .24, .42, .13, '#d9a233');
  // The lot (5949): tan and dark mowers along the front, two red rows, an orange one by the far posts; black posts with green caps, two flags.
  const rows = group({ near: true });
  const mower = (u, d, c, turn = 0) => { const k = turn ? .75 : .55, m = turn ? .55 : .75;
    rows.box(f, u - k, 0, 2 * k, .3, d + m, 2 * m, '#1e1f21', 'PLAIN', { back: true, top: false }).box(f, u - k * .8, .3, 1.6 * k, .24, d + m * .9, 1.8 * m, c, 'PLAIN', { back: true }).quad(f, u - .24, .54, .48, .5, d - .2, '#26282a').face([f.p(u + .24, .54, d - .22), f.p(u - .24, .54, d - .22), f.p(u - .24, 1.04, d - .22), f.p(u + .24, 1.04, d - .22)], '#26282a', 'PLAIN', f.n.map(v => -v)); }; // seat back
  for (let i = 0; i < 7; i++) mower(1.2 + i * 1.5, 2.7, i % 3 === 1 ? '#3f4346' : '#a59b84');
  for (const d of [4.6, 6.3]) for (let i = 0; i < 9; i++) mower(3.4 + i * 1.32, d, i > 6 ? '#33363a' : '#c23a2b');
  for (let i = 0; i < 5; i++) mower(2.4 + i * 1.6, 8.6, '#c9602a', 1);
  const bollard = (u, d) => { const [x, , z] = f.p(u, 0, d); rows.post(x, z, .15, -.3, .86, '#25272a', 'PLAIN', false).post(x, z, .16, .86, .96, '#3f9a5c'); };
  for (let d = .6; d < 10; d += 1.05) bollard(-1.2, d); for (let u = 0; u < 15; u += 1.3) bollard(u, 10);
  for (const [u, d] of [[4.9, 3.6], [7.3, 9.5]]) {
    const [x, , z] = f.p(u, 0, d); rows.post(x, z, .06, -.1, 3.1, '#3c3f42', 'METAL');
    for (const [q, m] of [[frame([x - 1.45, z + .5], [x, z]), 0], [frame([x, z], [x - 1.45, z + .5]), 1]]) {
      const at = (a, b, o = 0) => q.p(m ? (1 - a) * q.L : a * q.L, 1.85 + b * .95 - (1 - a) * .55, .01 + o); // a: 0 the fly, 1 the pole; the cloth hangs
      const strip = (a0, a1, b0, b1, c, o) => rows.face([at(a0, b0, o), at(a1, b0, o), at(a1, b1, o), at(a0, b1, o)], c, 'FABRIC', q.n);
      strip(0, 1, 0, 1, '#eeece8'); for (let i = 0; i < 7; i++) strip(0, 1, i * 2 / 13, (i * 2 + 1) / 13, '#b23a40', .004); strip(.58, 1, 6 / 13, 1, '#34416f', .008);
    }
  }
  return { floorAt: [222.4, 2532], step: .05, groups: [shell, far, near, pole, rows].map(g => g.data()) };
}

// Hall behind Turning Point Church (3685, 3686; June 2026). Cream ribbed steel with dark brown panels between, a
// near-flat roof with a brown edge, and a drive-through canopy with a brown fascia on cream posts set in brick.
const HALL = [[694.21, -1845.96], [726.23, -1857.23], [736.74, -1828.5], [718.15, -1821.75], [704.65, -1817.42]];
const CANOPY = [[700.28, -1848.17], [698.19, -1853.88], [712.55, -1859.08], [714.75, -1853.06]];
function churchHall() {
  const cream = '#d3cdb9', brown = '#5e554d', shell = group(), near = group({ near: true });
  shell.walls(HALL, -1.6, 5.3, cream, 'METAL'); shell.slab(HALL, 5.3, '#a9a59c', 'METALROOF');
  const ring = [...HALL].reverse(), walls = ring.map((a, i) => frame(a, ring[(i + 1) % ring.length]));
  const inside = [718, -1838], out = walls.map(f => ((f.a[0] + f.b[0]) / 2 - inside[0]) * f.n[0] + ((f.a[1] + f.b[1]) / 2 - inside[1]) * f.n[2] > 0 ? f : frame(f.b, f.a));
  for (const f of out) {
    near.box(f, -.1, 5, f.L + .2, .45, .12, .12, brown, 'METAL');
    for (let u = 2.6; u < f.L - 1.4; u += 5.4) near.quad(f, u, -1.6, 1.1, 6.6, .05, brown, 'METAL');
  }
  shell.prism(CANOPY, 3.1, 4.25, brown, 'METAL', { bottom: true, topColour: '#a9a59c' });
  for (const [i, t] of [[0, .12], [0, .92], [1, .04], [1, .34], [1, .66], [1, .96], [2, .08], [2, .88]]) {
    const a = CANOPY[i], b = CANOPY[(i + 1) % 4], x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    const k = .3 / Math.hypot(706.4 - x, -1853.3 - z), q = [x + (706.4 - x) * k, z + (-1853.3 - z) * k];
    near.post(q[0], q[1], .34, -.6, 3.12, cream); near.post(q[0], q[1], .62, -1.6, -.55, '#8a5645', 'BRICK');
  }
  const north = out.find(f => Math.hypot(f.a[0] - 726.23, f.a[1] + 1857.23) < .1 && Math.hypot(f.b[0] - 694.21, f.b[1] + 1845.96) < .1);
  doorOn(near, north, 17.6, 1.9, 1.1, '#26282a'); near.box(north, 17.2, 1.35, 2.7, 1.25, .1, .06, '#e6e3d8');
  return { floorAt: [704, -1852], step: 1.25, groups: [shell, near].map(g => g.data()) };
}

/** In front of Turning Point Church (3684-3686, triangulated from two positions): a six-metre white cross hung with a
 *  wreath of thorns, and the brick pier with the church's white board leaning on it. */
export function churchYard() {
  const cross = group({ at: [646.4, -1830.1] }), white = '#eef0ee', thorn = group({ near: true, at: [646.4, -1830.1] });
  // The arms run along the lot's row, so the cross faces the street to the west-southwest.
  const g = frame([646.4 + .4, -1830.1 + .96], [646.4 - .4, -1830.1 - .96]), m = g.L / 2;
  cross.box(g, m - .3, -.3, .6, 6.15, .3, .6, white, 'PLAIN', { back: true }).box(g, m - 1.05, 4.2, 2.1, .52, .24, .48, white, 'PLAIN', { back: true, bottom: true });
  for (let i = 0; i < 14; i++) {
    const at = (k, r) => { const t = (k * Math.PI) / 7; return [m + r * Math.cos(t), 3.95 + r * Math.sin(t)]; };
    const [u, y] = at(i, .84), [v, z] = at(i + 1, .84), [v2, z2] = at(i + 1, .98), [u2, y2] = at(i, .98), d = .38 + .04 * (i % 2);
    for (const flip of [false, true]) { const q = [g.p(u, y, d), g.p(v, z, d), g.p(v2, z2, d), g.p(u2, y2, d)]; thorn.face(flip ? q.reverse() : q, '#4b3a30', 'BARK'); }
  }
  const sign = group({ near: true, at: [639.2, -1840] });
  sign.post(640.15, -1839.4, .56, -.3, 1.92, '#8a5340', 'BRICK').post(640.15, -1839.4, .68, 1.92, 2.04, '#a49784', 'STONE').post(638.35, -1840.5, .14, -.3, 1.0, '#6b4436', 'WOOD');
  for (const h of [frame([639.85, -1839.6], [638.25, -1840.55]), frame([638.25, -1840.55], [639.85, -1839.6])]) {
    sign.box(h, 0, .45, h.L, 1.1, .12, .12, '#e4e6dc'); sign.label(h, .15, 1.08, h.L - .3, .28, .13, 'TURNING POINT', '#8d3a33').label(h, .5, .72, h.L - .8, .28, .13, 'CHURCH', '#3a3f3a');
  }
  // Stacked-stone cross and day lilies at the north gable.
  const bed = group({ near: true, at: [660.5, -1846] }), b = frame([659.2, -1846.6], [661.6, -1845.8]);
  bed.box(b, 0, -.2, 2.4, .75, .2, .45, '#75706a', 'STONE', { back: true }).box(b, .9, .55, .5, .45, .15, .35, '#75706a', 'STONE', { back: true });
  for (let i = 0; i < 9; i++) { const u = -.7 + i * .28; bed.face([b.p(u - .2, 0, .5), b.p(u + .2, 0, .5), b.p(u, .5, .45)], i % 3 ? '#5d7534' : '#c98a2e', 'LEAF', b.n); }
  // Openwork brick parapet round the entrance canopy, whose outer posts stand on brick plinths (heights from the floor).
  const at = (r, f) => [+(.345 * r - .938 * f).toFixed(2), +(.938 * r + .345 * f).toFixed(2)], canopy = group();
  canopy.prism([at(-1469.4, -1246.9), at(-1461.2, -1246.9), at(-1461.2, -1243), at(-1469.4, -1243)], 3.12, 4.3, '#8a5340', 'BRICK', { topColour: '#77706a', topMat: 'MEMBRANE' });
  for (const r of [-1469.2, -1461.4]) canopy.prism([at(r - .5, -1243.35), at(r + .5, -1243.35), at(r + .5, -1242.45), at(r - .5, -1242.45)], -1, .75, '#8a5340', 'BRICK', { topColour: '#b5aa9a', topMat: 'STONE' });
  return [cross, thorn, sign, bed, canopy].map(q => q.data());
}

// Roadside shop on Birch Drive (0991): white walls under a pale blue ribbed mansard on all four sides, a garage door at
// the north end, two high strip windows, two dark doors and the office window by the south corner.
const BLUE_SHOP = [[3019.73, 3618.53], [3019.04, 3640.25], [3028.63, 3640.55], [3029.33, 3618.83]];
function blueMansard() {
  const [nw, sw, se, ne] = BLUE_SHOP, white = '#eceeed', blue = '#7fa8cf', f = frame(nw, sw), L = f.L, side = frame(sw, se);
  const shell = group(), near = group({ near: true }), far = group({ far: true });
  shell.walls(BLUE_SHOP, -.5, 2.65, white, 'STUCCO'); shell.slab(BLUE_SHOP, 4.05, '#b4b6b4', 'MEMBRANE');
  for (const q of [f, side, frame(se, ne), frame(ne, nw)]) {
    shell.face([q.p(-.45, 2.5, .45), q.p(q.L + .45, 2.5, .45), q.p(q.L, 4.2, -.1), q.p(0, 4.2, -.1)], blue, 'METALROOF', q.n);
    shell.face([q.p(q.L + .45, 2.5, .45), q.p(-.45, 2.5, .45), q.p(0, 2.5, 0), q.p(q.L, 2.5, 0)], '#d8dcdc', 'PLAIN', [0, -1, 0]);
    near.box(q, -.46, 2.44, q.L + .92, .12, .47, .05, '#e6ebee');
  }
  overheadOn(near, f, 1.1, 2.9, 2.35, white, '#d3d6d5');
  for (const u of [1.35, 3.2]) near.quad(f, u, 1.55, .5, .24, .07, '#33393d');
  for (const [u, w] of [[4.95, 2.2], [9.9, 1.7]]) windowOn(near, f, u, 1.85, w, .4, '#e3e5e4', .12);
  for (const u of [8.2, 14.9]) { doorOn(near, f, u, .95, 2.1, '#e9ebea'); near.quad(f, u + .13, .2, .69, 1.75, .07, glass(.14), 'GLASS'); }
  near.quad(f, 12.1, .05, .95, 2.0, .04, '#cfd8dd'); windowOn(near, f, 17.1, .95, 2.4, 1.2, '#e3e5e4', .14);
  far.quad(f, 17.1, .95, 2.4, 1.2, .03, '#454d52'); far.quad(f, 8.2, .1, .95, 2, .03, '#454d52');
  for (const u of [.8, 3.4, 6.4]) windowOn(near, side, u, .85, .7, 1.3, '#e3e5e4', .14);
  return { floorAt: [3019, 3629.4], step: .08, groups: [shell, far, near].map(g => g.data()) };
}

// Loading dock behind the gas office on Jackson Street (2789): one-storey red brick on a whitewashed base, its east side
// open under a white canopy on braced white posts, with a raised dock, doors and notice boards in the shade.
const DOCK = [[1128.14, 1731.81], [1111.7, 1731.55], [1111.85, 1722.01], [1128.28, 1722.26]];
function loadingDock() {
  const body = [[1123.9, 1731.74], [1111.7, 1731.55], [1111.85, 1722.01], [1124.05, 1722.2]], brick = '#8a4335', white = '#e9e9e4';
  const shell = block(body, .5, 4.1, brick, 'BRICK', '#b7b5ae', .12), near = group({ near: true }), far = group({ far: true });
  shell.walls(body, -.8, .5, '#e8e8e4', 'STUCCO');
  // The end wall's brick parapet steps up toward the dock (5918).
  const end = frame(body[1], body[0]);
  shell.box(end, 4.9, 4.05, 7.35, .55, .04, .3, brick, 'BRICK', { back: true });
  near.box(end, -.05, 4.1, 5, .12, .07, .36, '#4a4643', 'PLAIN', { back: true }).box(end, 4.86, 4.6, 7.43, .1, .08, .38, '#4a4643', 'PLAIN', { back: true });
  const e = frame(body[0], body[3]), o = frame(DOCK[0], DOCK[3]);
  shell.face([o.p(-.1, 3.05, .1), o.p(o.L + .1, 3.05, .1), e.p(e.L + .1, 3.55, 0), e.p(-.1, 3.55, 0)], '#d9dcda', 'METALROOF', UP);
  shell.face([o.p(o.L + .1, 2.93, .1), o.p(-.1, 2.93, .1), e.p(-.1, 3.43, 0), e.p(e.L + .1, 3.43, 0)], '#6f6459', 'WOOD', [0, -1, 0]);
  shell.box(o, -.1, 2.82, o.L + .2, .25, .12, .08, '#8b8f8c', 'WOOD', { back: true, bottom: true });
  shell.prism([DOCK[0], body[0], body[3], DOCK[3]].map(([x, z], i) => (i === 0 || i === 3) ? [x - 1.2, z] : [x, z]), -.8, .55, '#b9b4a6', 'CONCRETE', { topColour: '#a9a69c', topMat: 'CONCRETE' });
  for (const u of [.15, 3.1, 6.2, o.L - .35]) {
    fpost(near, o, u + .1, -.12, .16, -.8, 2.86, '#8d8a80');
    for (const s of [-1, 1]) if (u + s > 0 && u + s < o.L) near.face([o.p(u + .06, 2.05, -.1), o.p(u + .2, 2.05, -.1), o.p(u + .2 + s * .75, 2.85, -.1), o.p(u + .06 + s * .75, 2.85, -.1)], '#8d8a80', 'WOOD', o.n);
  }
  far.quad(o, 0, .1, .2, 2.8, -.1, '#8d8a80'); far.quad(o, o.L - .2, .1, .2, 2.8, -.1, '#8d8a80');
  doorOn(near, e, 1.1, 1.1, 2.6, '#6a4a42'); overheadOn(near, e, 5.6, 2.2, 2.75, '#d5d6d0', '#8d8b84');
  for (const u of [2.9, 4.2, 8.3]) near.quad(e, u, 1.5, .75, .55, .05, '#d9d8cf');
  return { floorAt: [1128.5, 1733.5], step: .1, groups: [shell, far, near].map(g => g.data()) };
}

/** Steel stair up the gas office's east wall to a railed, roofed landing before the upper door (2789). */
export function officeStair() {
  const g = group({ near: true, at: [1153.4, 1722] }), f = frame([1152.06, 1728.32], [1152.64, 1694.47]), steel = '#8d9294', dark = '#5c6164', y1 = 3.55, u0 = 1.7, u1 = 6.6, n = 12;
  for (let i = 0; i < n; i++) g.box(f, u0 + (i * (u1 - u0)) / n, -.1 + ((i + 1) * (y1 + .1)) / n - .06, (u1 - u0) / n + .04, .06, 1.0, .92, dark, 'METAL', { back: true, bottom: true });
  for (const d of [.1, 1.04]) for (const s of [0, 1]) {
    const q = [f.p(u0, -.3, d), f.p(u1, y1 - .22, d), f.p(u1, y1, d), f.p(u0, -.06, d)]; g.face(s ? q.reverse() : q, steel, 'METAL', f.n.map(x => s ? -x : x));
  }
  const rail = [f.p(u0, .92, 1.04), f.p(u1, y1 + .95, 1.04), f.p(u1, y1 + 1.02, 1.04), f.p(u0, .99, 1.04)];
  g.face(rail, steel, 'METAL', f.n); g.face([...rail].reverse(), steel, 'METAL', f.n.map(x => -x));
  g.box(f, u1, y1 - .14, 3.6, .14, 1.35, 1.33, steel, 'METAL', { bottom: true });
  g.box(f, u1 + 1, y1, 2.6, .95, 1.35, .05, '#a3a7a7', 'METAL', { back: true });
  for (const u of [u1 + .04, u1 + 1.1, u1 + 2.3, u1 + 3.5]) fpost(g, f, u, 1.3, .08, u > u1 + 3 ? -.6 : y1, y1 + 2.35, steel);
  g.face([f.p(u1 - .1, y1 + 2.4, 1.5), f.p(u1 + 3.7, y1 + 2.4, 1.5), f.p(u1 + 3.7, y1 + 2.75, .02), f.p(u1 - .1, y1 + 2.75, .02)], '#9aa0a2', 'METALROOF', UP);
  g.quad(f, u1 + .35, y1, .95, 2.05, .05, '#dfe1dd', 'DOOR').quad(f, u1 + .48, y1 + .85, .69, 1.05, .06, glass(.16), 'GLASS'); windowOn(g, f, u1 + 2, y1 + .75, .8, 1.2, '#dfe1dd', .16);
  return g.data();
}

/** Rounded ribbed-steel carport roof laid over a gable's outline: eaves at y0, crown at y1 (2087). */
export function roundCarport(a, b, width, y0, y1, colour = '#eef0f1') {
  const g = group({ at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }), f = frame(a, b), n = 10;
  const at = k => { const t = (k / n) * Math.PI; return [y0 + (y1 - y0) * Math.sin(t) ** .72, -(width / 2) * (1 - Math.cos(t))]; };
  for (let k = 0; k < n; k++) {
    const [y, d] = at(k), [h, e] = at(k + 1), up = [f.n[0] * (h > y ? 1 : -1) * .6, 1, f.n[2] * (h > y ? 1 : -1) * .6];
    g.face([f.p(-.1, y, d), f.p(f.L + .1, y, d), f.p(f.L + .1, h, e), f.p(-.1, h, e)], colour, 'METALROOF', up);
    g.face([f.p(f.L + .1, y - .05, d), f.p(-.1, y - .05, d), f.p(-.1, h - .05, e), f.p(f.L + .1, h - .05, e)], '#c9cccb', 'PLAIN', up.map(x => -x));
  }
  for (const d of [0, -width]) for (const s of [0, 1]) g.quad(s ? f : frame(f.b, f.a), -.1, y0 - .42, f.L + .2, .46, s ? d + .02 : -d + .02, colour, 'METAL');
  return g.data();
}

// Country Lane, a home bakery on Springhill Street (4685, June 2026): a round white board with a sun over the hills, and
// behind it a small white domed oven on a tan counter.
const OVEN = [[-633, 1168.95], [-631, 1168.95], [-631, 1169.85], [-633, 1169.85]];
function countryLane() {
  const near = group({ near: true }), shell = group(), f = frame([-629, 1171], [-627.45, 1171]), o = frame(OVEN[3], OVEN[2]), ink = '#2c2d2f';
  shell.prism(OVEN, -.3, 1.5, '#b79f80', 'WOOD', { topColour: '#c9b79c' });
  shell.box(o, .4, 1.5, 1.1, .38, -.05, .8, '#e6e5e0', 'STUCCO', { back: true });
  const arch = d => Array.from({ length: 9 }, (_, k) => o.p(.95 - .55 * Math.cos((k * Math.PI) / 8), 1.88 + .4 * Math.sin((k * Math.PI) / 8), d));
  const a = arch(-.05), b = arch(-.85); shell.face(a, '#e6e5e0', 'STUCCO', o.n).face(b, '#e6e5e0', 'STUCCO', o.n.map(x => -x));
  for (let k = 0; k < 8; k++) shell.face([a[k], b[k], b[k + 1], a[k + 1]], '#efeee9', 'STUCCO', [Math.cos(Math.PI - (k + .5) * Math.PI / 8) * o.t[0], Math.sin((k + .5) * Math.PI / 8), 0]);
  near.quad(o, .7, 1.6, .5, .42, -.03, '#2b2624').box(o, .88, 2.25, .16, .3, -.35, .16, '#9b9b98', 'METAL', { back: true });
  const disc = (g, d, r, c, n) => g.face(Array.from({ length: 20 }, (_, k) => f.p(.775 + r * Math.cos((k * Math.PI) / 10), .86 + r * Math.sin((k * Math.PI) / 10), d)), c, 'PLAIN', n);
  disc(shell, .02, .78, '#f3f3ef', f.n); disc(shell, -.03, .78, '#d8d7d0', f.n.map(x => -x));
  for (const u of [.35, 1.2]) near.box(f, u - .04, -.3, .08, .6, -.03, .08, '#7b6a55', 'WOOD', { back: true });
  near.label(f, .12, .2, 1.31, 1.35, .035, 'COUNTRY LANE', ink, { drawLettering(g, w, h) {
    g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = h * .022; g.lineCap = 'round';
    g.beginPath(); g.moveTo(w * .1, h * .4); g.quadraticCurveTo(w * .3, h * .2, w * .47, h * .33); g.quadraticCurveTo(w * .72, h * .18, w * .92, h * .44); g.stroke();
    for (let i = 0; i < 7; i++) { const a = Math.PI * (1.12 + i * .127); g.beginPath(); g.moveTo(w * (.48 + .1 * Math.cos(a)), h * (.27 + .1 * Math.sin(a))); g.lineTo(w * (.48 + .19 * Math.cos(a)), h * (.27 + .19 * Math.sin(a))); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${h * .21}px "Trebuchet MS", Arial, sans-serif`;
    g.fillText('COUNTRY', w * .5, h * .58, w * .86); g.fillText('LANE', w * .5, h * .8, w * .5);
  } });
  return { floorAt: [-630, 1170.3], step: 0, groups: [shell, near].map(g => g.data()) };
}

/** A small yard shed: door end from a to b (viewer's left to right), then `d` back. `knee` makes the barn roof of 4761. */
function yardShed(a, b, d, { eave, ridge, knee = null, wall, roof, trim, crossed = false }) {
  const f = frame(a, b), L = f.L, both = group(), near = group({ near: true }), back = f.n.map(x => -x), m = L / 2;
  const side = knee ? [[0, eave], [knee[0], knee[1]], [m, ridge], [L - knee[0], knee[1]], [L, eave]] : [[0, eave], [m, ridge], [L, eave]];
  const end = q => [[0, -.3], [L, -.3], ...[...side].reverse()].map(([u, y]) => f.p(u, y, q));
  both.face(end(0), wall, 'SIDING', f.n).face(end(-d), wall, 'SIDING', back);
  for (const [u, s] of [[0, -1], [L, 1]]) both.face([f.p(u, -.3, 0), f.p(u, -.3, -d), f.p(u, eave, -d), f.p(u, eave, 0)], wall, 'SIDING', f.t.map(x => x * s));
  for (let i = 1; i < side.length; i++) {
    const [[u, y], [v, h]] = [side[i - 1], side[i]], s = i <= side.length / 2 ? -1 : 1, n = [f.t[0] * s * Math.abs(h - y), Math.abs(v - u), f.t[2] * s * Math.abs(h - y)];
    const [p, q] = i === 1 ? [u - .1, v] : i === side.length - 1 ? [u, v + .1] : [u, v], lift = .05;
    both.face([f.p(p, y + lift, .12), f.p(q, h + lift, .12), f.p(q, h + lift, -d - .12), f.p(p, y + lift, -d - .12)], roof, 'SHINGLE', n);
  }
  const w = Math.min(L * .72, 2.1), u = m - w / 2, h = Math.min(eave + (knee ? .72 : 0), 1.95);
  near.quad(f, u, 0, w, h, .02, trim);
  for (const x of [u + .1, m + .04]) {
    const pw = w / 2 - .14; near.quad(f, x, .08, pw, h - .18, .03, wall, 'SIDING');
    if (!crossed) continue;
    near.quad(f, x, h * .43, pw, .07, .04, trim);
    for (const [p, q] of [[x, x + pw], [x + pw, x]]) near.face([f.p(p, .1, .04), f.p(p + (q > p ? .08 : -.08), .1, .04), f.p(q, h * .43, .04), f.p(q + (q > p ? -.08 : .08), h * .43, .04)], trim, 'PLAIN', f.n);
  }
  return { floorAt: [+(f.p(m, 0, .3)[0]).toFixed(2), +(f.p(m, 0, .3)[2]).toFixed(2)], step: .05, groups: [both, near].map(g => g.data()) };
}
const shedPlan = (a, b, d) => { const f = frame(a, b); return [a, b, ...[f.p(f.L, 0, -d), f.p(0, 0, -d)].map(([x, , z]) => [+x.toFixed(2), +z.toFixed(2)])]; };
const TOWER_FOOT = Array.from({ length: 12 }, (_, k) => [HORNETS_TOWER.center[0] + 4.75 * Math.cos(k * Math.PI / 6), HORNETS_TOWER.center[1] - 4.75 * Math.sin(k * Math.PI / 6)].map(v => +v.toFixed(2)));
const BROWN = [[209.7, 1466.1], [209.7, 1459.7], [199, 1459.7], [199, 1466.1]];
const BARN = [[-438.7, 1695], [-438.7, 1692], 2.6], LOW_SHED = [[-349.3, 2056.1], [-346.7, 2059.4], 2.5], END_SHED = [[-346.5, 2060.2], [-344.7, 2062.5], 2.4];

// Small structures the map lacks. `by` and `at` name the house whose yard they stand in.
const ADDED = [
  ...GRAIN_YARDS,
  // The gabled shed in the yard behind the Locust Street row (4856).
  { id: -2112514, poly: LOCUST_SHED, height: 3.4, ridge: 5.6, roof: 'gable', front: Math.PI / 2, by: 825423262, at: [271.8, 2024], model: 'locust-shed', build: locustShed,
    ref: { street: 'Ann Street', camera: [309.14, 2036.72], views: [4856] } },
  // The steel hall behind Blackwater and the two shipping boxes south of it (6233, 5302).
  { id: -2112517, poly: BLACKWATER_HALL, height: 4.95, ridge: 5.2, roof: 'gable', front: Math.PI / 2, by: 481137907, at: [276.7, 2364.4], reach: 25, model: 'steel-hall', build: blackwaterHall,
    ref: { street: '1st Street', camera: [235.97, 2404.76], views: [6233, 5302, 5818] } },
  ...YARD_BOXES.map((poly, i) => ({ id: -2112518 - i, poly, height: 2.6, ridge: 2.6, roof: 'flat', front: Math.PI / 2, by: 481137907, at: [276.7, 2364.4], reach: 25, model: 'shipping-box', build: () => yardBox(i),
    ref: { street: '1st Street', camera: [235.97, 2404.76], views: [6233] } })),
  // Closed carport in the storage yard on 2nd Street, with the yard's board (4536, 4531).
  // Two box trailers with roll-up doors behind the tyre shop (2185).
  ...TRAILERS.map((poly, i) => ({ id: -2112522 - i, poly, height: 3.95, ridge: 3.95, roof: 'flat', front: -Math.PI / 2, by: 386013159, at: [265, 1502.5], reach: 15, model: 'box-trailer', build: () => boxTrailer(i),
    ref: { street: 'Locust Street', camera: [242.3, 1487.5], views: [2185], maxDistance: 45 } })),
  // The boot shop's annex behind its hall (6612).
  { id: -2112521, poly: BOOT_ANNEX, height: 2.75, ridge: 4.65, roof: 'gable', front: Math.PI / 2, by: 827499463, at: [160, 3237], reach: 15, model: 'boot-annex', build: bootAnnex, ref: { street: 'South Washington Street', camera: [204.83, 3230.2], views: [6612], maxDistance: 60 } },
  { id: -2112520, poly: STORAGE_SHED, height: 1.75, ridge: 2.45, roof: 'gable', front: Math.PI / 2, by: 986051914, at: [1057.2, 2267.3], reach: 12, model: 'closed-carport', build: storageShed,
    ref: { street: '2nd Street', camera: [1021.28, 2234.72], views: [4536, 4539, 4531] } },
  // A whole house on the way out of town, named by its only mapped neighbour.
  { ...LIV_243_HOUSE, by: 1048582067, at: [1285, -106], paving: LIV_243_DRIVE, model: 'portico-house', build: porticoHouse,
    ref: { street: 'Liv 243', camera: [1305.02, -239.8], views: [3794, 3796, 3798], maxDistance: 75 } },
  { id: -2112011, poly: OVEN, height: 2.3, ridge: 2.3, roof: 'flat', front: Math.PI, by: 921, at: [-626.2, 1160.6], model: 'country-lane', build: countryLane,
    ref: { street: 'Springhill Street', camera: [-601.2, 1181.1], views: [4685] } },
  // Foot of the Hornets water tower (hornets-tower.js draws the steel): a concrete ring, and something solid to walk and drive into.
  { id: -2112016, name: 'Water tower', poly: TOWER_FOOT, height: 10, ridge: 10, roof: 'flat', front: 0, by: 832, at: [-366.7, 1031], model: 'tower-foot',
    build: () => ({ floorAt: HORNETS_TOWER.center, step: 0, groups: [group().prism(TOWER_FOOT, -.6, .12, '#bab6ac', 'CONCRETE').data()] }),
    ref: { street: 'Springhill Street', camera: [-601.2, 1181.1], views: [4683, 345, 5132], maxDistance: 75 } },
  // The west row of the West 3rd Street court; its street end is just out of the picture, so its length is taken from its windows (5017).
  { id: -2112017, kind: 'apartments', poly: [WEST_ROW.court[1], WEST_ROW.court[0], WEST_ROW.back[0], WEST_ROW.back[1]], height: 2.6, ridge: 5.3, roof: 'gable', front: Math.PI / 2, by: 823004331, at: [-372, 2206], reach: 40, model: 'court-row',
    build: () => courtRow(WEST_ROW), ref: { street: 'West 3rd Street', camera: [-389, 2164], views: [5017] } },
  // Milbank Mills: the concrete elevator and the steel leg over the bins, which the map leaves out (milbank-mills.js).
  { id: -2112018, kind: 'industrial', name: 'Milbank Mills', poly: ELEVATOR, height: 33, ridge: 33, roof: 'flat', front: 0, by: 639948248, at: [838, 2515], model: 'grain-elevator', build: elevator,
    ref: { street: 'Brunswick Street', camera: [809.96, 2565.06], views: [1905, 1900, 5190], maxDistance: 75 } },
  { id: -2112019, kind: 'industrial', poly: [[LEG[0] - 1.6, LEG[1] - 1.6], [LEG[0] + 1.6, LEG[1] - 1.6], [LEG[0] + 1.6, LEG[1] + 1.6], [LEG[0] - 1.6, LEG[1] + 1.6]], height: 54, ridge: 54, roof: 'flat', front: 0, by: 1019564077, at: [887.8, 2451.5], model: 'grain-leg', build: grainLeg,
    ref: { street: 'Brunswick Street', camera: [808.75, 2382.57], views: [5190, 1905], maxDistance: 110 } },
  // Two billboards over the west side of Washington Street, south of 1st (washington-billboards.js).
  { id: -2112020, name: 'Billboard', poly: V_PLAN, height: 10, ridge: 10, roof: 'flat', front: 0, by: 780767946, at: [118, 2353], reach: 45, model: 'billboard', build: vBillboard,
    ref: { street: 'Washington Street', camera: [148.53, 2339.37], views: [1299, 1358, 151] } },
  { id: -2112021, name: 'Billboard', poly: TALL_PLAN, height: 10, ridge: 10, roof: 'flat', front: 0, by: 780767946, at: [118, 2353], reach: 45, model: 'billboard', build: century21,
    ref: { street: 'Washington Street', camera: [164.62, 2414.09], views: [1359, 1358, 1299], maxDistance: 105 } },
  { id: -2112513, name: 'Billboard', poly: PRESS_PLAN, height: 10.1, ridge: 10.1, roof: 'flat', front: 0, by: 543097480, at: [126.7, 1305.4], reach: 5, model: 'billboard', build: pressBillboard,
    ref: { street: 'Washington Street', camera: [136.74, 1343.34], views: [6216, 6083, 1103] } },
  // The pair of boards on dark posts behind Woody's, over the trees north of the overpass (5949 and 5950).
  { id: -2112515, name: 'Billboard', poly: LOT_PLANS[0], height: 14.5, ridge: 14.5, roof: 'flat', front: 0, by: 849606175, at: [229.9, 2492.8], reach: 5, model: 'billboard', build: powerBillboard,
    ref: { street: 'US 65', camera: [184.36, 2532.82], views: [5949, 5950], maxDistance: 75 } },
  { id: -2112516, name: 'Billboard', poly: LOT_PLANS[1], height: 12.5, ridge: 12.5, roof: 'flat', front: 0, by: 849606175, at: [229.9, 2492.8], reach: 5, model: 'billboard', build: homesBillboard,
    ref: { street: 'US 65', camera: [184.36, 2532.82], views: [5949, 5950], maxDistance: 75 } },
  // White garden barn with red-framed doors at the back of the Dickinson Street corner lot (4761, July 2023).
  { id: -2112012, poly: shedPlan(...BARN), height: 1.25, ridge: 2.65, roof: 'gable', front: Math.PI / 2, by: 781188528, at: [-442, 1684], model: 'yard-barn',
    build: () => yardShed(...BARN, { eave: 1.25, ridge: 2.65, knee: [.42, 2.0], wall: '#eceeed', roof: '#8f9192', trim: '#d8483f', crossed: true }),
    ref: { street: 'Dickinson Street', camera: [-406.67, 1699.94], views: [4761] } },
  // Brown steel garage with a white roof on the gravel lot behind the Locust Street sidewalk (0148, June 2026), sized by its door.
  { id: -2112015, kind: 'garage', poly: BROWN, height: 3.25, ridge: 5.2, roof: 'gable', front: Math.PI / 2, by: -920, at: [171.5, 1479], model: 'steel-shed',
    build: () => { const { both, near, far } = steelShed(BROWN, 3.25, 5.2, '#6d4a40', [[0, 1.5, 3.3, 2.65, '#4a4e53', 'SECTIONAL_GARAGE'], [2, .35, .95, 2.1, '#eceeec', 'DOOR']], '#3b302e'); return { floorAt: [210.2, 1462.9], step: .05, groups: [both, near, far].map(g => g.data()) }; },
    ref: { street: 'Locust Street', camera: [241.7, 1427.41], views: [148], maxDistance: 75 } },
  // Two low white sheds between the blue garage and the hipped garage (4747, May 2026). One photo, so their depth is estimated.
  ...[[-2112013, LOW_SHED, 1.9, 2.4], [-2112014, END_SHED, 1.7, 2.1]].map(([id, plan, eave, ridge]) => ({ id, poly: shedPlan(...plan), height: eave, ridge, roof: 'gable', front: -Math.PI / 4, by: 900013463, at: [-351, 2072.5],
    model: 'yard-shed', build: () => yardShed(...plan, { eave, ridge, wall: '#e9ebea', roof: '#a9a59d', trim: '#d9dcda' }), ref: { street: 'Dickinson Street', camera: [-404.19, 2074.87], views: [4747], maxDistance: 75 } })),
];

// Red hydrants the fixture survey missed: heading is the way the pumper nozzle faces (4765 and 4782, May 2026).
const HYDRANTS = [
  { type: 'hydrant', x: -1108.6, z: 1144.6, heading: 2.27, by: [4765] },
  { type: 'hydrant', x: -888.2, z: 2250.4, heading: 1.87, by: [4782] },
];
const LIBRARY_BLANK = ['back', 'left'];
const PROP_SOURCE = 'landmark-business-fronts';

/** Back of the youth library (0148, June 2026): a book-return window under a black steel awning, wall lights, and the white shed with its bollards. */
function libraryRear() {
  const s = frame([184.22, 1407.52], [215.31, 1407.74]), g = group({ near: true }), black = '#33383d', out = 1.55;
  windowOn(g, s, 22.6, 1.15, 1.2, 1.55, '#d9dcda', .16);
  g.face([s.p(20, 3.7, out), s.p(24.6, 3.7, out), s.p(24.6, 5.55, .04), s.p(20, 5.55, .04)], black, 'METALROOF', [0, 1, .8]).face([s.p(24.6, 3.62, out), s.p(20, 3.62, out), s.p(20, 5.47, .04), s.p(24.6, 5.47, .04)], '#5f4a38', 'WOOD', [0, -1, 0]);
  for (const u of [20.1, 22.2, 24.4]) { g.box(s, u, 3.6, .12, .14, out - .1, out - .1, '#4b3a2d', 'WOOD', { bottom: true }).box(s, u, 3.6, .12, 1.85, .1, .08, '#4b3a2d', 'WOOD'); }
  for (const u of [5.2, 29.2]) g.box(s, u, 5.35, .9, .16, .75, .6, '#3f4448', 'METAL', { bottom: true, back: true }); g.box(s, 12.5, 3.3, .35, .22, .2, .18, '#8b8f91', 'METAL', { bottom: true });
  const both = group(), a = [215.75, 1406.4], b = [217.85, 1406.4], d = 5.2, gable = frame(a, b), wall = '#e6e7e3';
  for (const [q, n] of [[0, gable.n], [-d, gable.n.map(x => -x)]]) both.face([gable.p(0, -.3, q), gable.p(gable.L, -.3, q), gable.p(gable.L, 2.15, q), gable.p(gable.L / 2, 2.85, q), gable.p(0, 2.15, q)], wall, 'SIDING', n);
  const [e, w] = [frame(b, [b[0], b[1] - d]), frame([a[0], a[1] - d], a)];
  for (const f of [e, w]) both.quad(f, 0, -.3, f.L, 2.45, 0, wall, 'SIDING').face([f.p(-.12, 2.1, .14), f.p(f.L + .12, 2.1, .14), f.p(f.L + .12, 2.9, -gable.L / 2), f.p(-.12, 2.9, -gable.L / 2)], '#77787a', 'SHINGLE', [f.n[0] * .6, 1, 0]);
  for (const [x, z] of [[218.5, 1407], [218.6, 1403.6], [215.9, 1408.1]]) fpost(g, frame([x - .1, z], [x + .1, z]), .1, 0, .16, -.3, 1.1, '#d8b23c');
  return [g.data(), both.data()];
}

const SITES = new Map();
/** reach: how far the principal photo stood off (39 m by default; the round roofs read clearly from farther). */
const add = (id, street, camera, views, model, build, reach = 39, kind = null) => SITES.set(id, { street, camera, views, model, build, reach, kind });
add(485216769, 'Jackson Street', [305.13, 1739.42], [5226, 4558], 'storefront', axiomFront);
add(1009731876, 'Jackson Street', [305.13, 1739.42], [5226, 4558], 'storefront', axiomEast);
add(737084055, 'Jackson Street', [305.13, 1739.42], [5226, 2172], 'arched-brick', archedBrick);
add(6309284, 'Jackson Street', [305.13, 1739.42], [5227, 4559], 'steakhouse', elkhorn);
add(849606175, 'US 65', [189.1, 2563.1], [5949, 753, 1362], 'equipment-store', woodys, 75);
add(582586354, 'N Washington Street', [627.9, -1849.4], [3685, 3686], 'steel-hall', churchHall, 75);
add(2408179758, 'Birch Drive', [2974.4, 3649.6], [991, 939], 'roadside-shop', blueMansard, 75);
add(823003494, 'Jackson Street', [1170.5, 1741], [2789], 'loading-dock', loadingDock, 75);
add(818711154, 'Liv 238', [144, 2974.7], [2064, 2066, 2068, 2069], 'sonic', sonicDrive, 75);
add(130922980, 'Liv 238', [144, 2974.7], [2064, 2066, 2068, 2069], 'sonic-stalls', sonicStalls, 75);
add(647178996, 'N Washington Street', [212.2, 3641.8], [1790, 1788, 1781], 'codes', codesShop, 75);
/** Red ribbed-steel shed under a white steel roof: gable ends p0-p1 and p2-p3 (viewer's left to right); doors [side, u, w, h, colour, material]. */
function steelShed([p0, p1, p2, p3], eave, ridge, wall, doors, trim = '#eceeed') {
  const both = group(), near = group({ near: true }), far = group({ far: true }), white = '#eceeed';
  const ends = [frame(p0, p1), frame(p2, p3)], sides = [frame(p1, p2), frame(p3, p0)], top = f => f.p(f.L / 2, ridge, .25);
  for (const f of ends) both.face([f.p(0, -1, 0), f.p(f.L, -1, 0), f.p(f.L, eave, 0), f.p(f.L / 2, ridge, 0), f.p(0, eave, 0)], wall, 'METAL', f.n);
  for (const f of sides) both.quad(f, 0, -1, f.L, eave + 1, 0, wall, 'METAL');
  const [r0, r1] = ends.map(top);
  sides.forEach((f, i) => { const [p, q] = i ? [r1, r0] : [r0, r1]; both.face([f.p(-.25, eave - .08, .3), f.p(f.L + .25, eave - .08, .3), q, p], white, 'METALROOF', [f.n[0] * .4, 1, f.n[2] * .4]); near.quad(f, -.25, eave - .3, f.L + .5, .24, .3, trim, 'METAL'); });
  for (const f of ends) for (const [u, v, h, k] of [[-.2, f.L / 2, eave - .1, ridge], [f.L / 2, f.L + .2, ridge, eave - .1]]) near.face([f.p(u, h - .2, .24), f.p(v, k - .2, .24), f.p(v, k + .02, .24), f.p(u, h + .02, .24)], trim, 'METAL', f.n);
  for (const f of [...ends, ...sides]) near.box(f, 0, -.3, .12, eave + .25, .03, .03, trim, 'METAL');
  for (const [k, u, w, h, c, m] of doors) { const f = [...ends, ...sides][k]; near.box(f, u - .08, -.1, w + .16, h + .18, .04, .04, trim, 'METAL', { top: false }); both.quad(f, u, -.1, w, h + .1, .06, c, m); far.quad(f, u, -.1, w, h + .1, .05, c); }
  return { both, near, far };
}
const RED_STEEL = '#8f2f2b';
add(821, 'Springhill Road', [-362.85, 997.2], [5132], 'steel-shed', () => { // its long side toward the road has a white overhead door
  const { both, near, far } = steelShed([[-381.7, 1007.4], [-393.1, 1005.3], [-395.3, 1017.5], [-384, 1019.6]], 4.1, 6.1, RED_STEEL, [[3, 8.55, 3.2, 3.1, '#eef0ef', 'SECTIONAL_GARAGE'], [0, 2.9, .95, 2.1, '#86302b', 'DOOR']]);
  return { floorAt: [-385, 1006.2], step: .05, groups: [both, near, far].map(g => g.data()) };
});
add(832, 'Springhill Road', [-362.85, 997.2], [5132], 'steel-shed', () => {
  const { both, near, far } = steelShed([[-362.4, 1035.3], [-362.1, 1027.1], [-371.1, 1026.8], [-371.4, 1035]], 3.6, 4.9, '#7c2b26', [[0, 3.55, .95, 2.1, '#e6e8e6', 'DOOR'], [3, 3, 3, 2.7, '#eef0ef', 'SECTIONAL_GARAGE']]);
  return { floorAt: [-361.8, 1031.2], step: .05, groups: [both, near, far].map(g => g.data()) };
});
add(823004331, 'West 3rd Street', [-389, 2164], [5017], 'court-row', () => courtRow(EAST_ROW), 39, 'apartments');
add(239772032, 'Oak Street', [809.1, 1181.4], [2373, 132, 133, 2654], 'field-school', fieldSchool);
add(240976059, 'Third Street', [-801, 1459], [741, 742, 4873], 'school-gym', thirdStreetGym);
add(962449709, 'Third Street', [-548, 1461], [4550, 4873], 'classroom-block', classroomBlock, 60);
add(153511321, 'Dickinson Street', [-405.28, 1368.31], [4951, 57, 58], 'dickinson-school', dickinsonSchool);
add(961, 'Edgewood Drive', [-715.92, 1235.17], [916, 674, 4872], 'first-baptist', firstBaptist);
add(50202561, 'Maple Street', [711, 275], [4969, 5162], 'care-centre', morningside);
add(116, 'N Washington Street', [253.94, -895.11], [3841, 3844, 3847, 3850], 'hospital-link', hospitalLink, 110);
add(881, 'Springhill Street', [-301.08, 1172.08], [5371, 5372, 5095, 5132], 'technical-school', technicalSchool, 75);
add(2392287810, 'Liv 247', [2993.55, 3572.66], [942, 939, 5079], 'airfield-office', airfieldOffice, 75, 'commercial');
add(546731676, 'Jackson Street', [-467.91, 1742.43], [4754, 4670, 4671], 'free-methodist', freeMethodist, 75);
add(105, 'Adam Drive', [168.52, -967.9], [3417], 'youth-hall', youthHall, 125);
add(120, 'Adam Drive', [168.52, -967.9], [3417], 'white-shed', whiteShed, 150);
add(806135876, 'Ann Street', [149.75, 2035.22], [1338], 'shop-strip', washingtonStrip, 75);
add(823002658, 'Leeper Street', [94.89, 2575], [1370, 1373], 'steel-shed', blueShed, 45);
add(612433118, 'Morningside Drive', [845, 267], [5162], 'steel-store', careStore, 39, 'shed');
add(639948248, 'Brunswick Street', [808.75, 2382.57], [5190, 1905], 'feed-mill', mill, 75);
add(874833649, 'Brunswick Street', [808.75, 2382.57], [5190], 'pump-house', pumpHouse);
add(149892152, 'Brunswick Street', [889.73, 2548.3], [1905], 'mill-office', office, 75);
add(383339612, 'Brunswick Street', [889.73, 2548.3], [1905], 'steel-store', steelStore, 75);
for (const row of [...PHOTO_HALLS, ...PHOTO_YARDS, ...PHOTO_SHOPS, ...SOUTHTOWN]) add(...row);
const HUTS = [
  [2201991693, 3.65, [991, 939], [2993.6, 3572.7], [[3053.3, 3585.5], [3059.6, 3585.7], [3059.4, 3594.1], [3053.05, 3593.9]]], [2261643583, 5.1, [991, 939], [2993.6, 3572.7]], [2304844490, 5.1, [991, 939], [2993.6, 3572.7]],
];
export const HUT_IDS = HUTS.map(([id]) => id);
const HUT = new Map(HUTS.map(([id, rise, views, camera, plan]) => [id, { rise, views, camera, plan }]));

export const landmarkBusinessIds = [...SITES.keys(), ...HUT_IDS];
const built = new Map();
const within = (b, [x, z], reach) => b.poly?.some(([a, c]) => Math.hypot(a - x, c - z) < reach);

export function landmarkBusinessFit(b) {
  if (!b || b.fit?.streetReference || b.style?.source === 'seen' || b.industrialSite || !Array.isArray(b.poly)) return b;
  const s = SITES.get(b.id), hut = HUT.get(b.id);
  if (!(s ? within(b, s.camera, s.reach) : hut && (hut.plan || b.poly.length === 4) && within(b, hut.camera, 110))) return b;
  if (!built.has(b.id)) {
    if (s) built.set(b.id, { district: 'street-view', model: s.model, ...s.build(b) });
    else {
      const plan = hut.plan ?? b.poly, [x, z] = plan.reduce(([p, q], [a, c]) => [p + a / 4, q + c / 4], [0, 0]);
      built.set(b.id, { district: 'street-view', model: 'quonset', ...site([+x.toFixed(2), +z.toFixed(2)], quonset(plan, hut.rise)) });
    }
  }
  const { workshop, ...rest } = b, { camera, views } = s ?? hut, street = s?.street ?? 'Birch Drive';
  // The style names its photos too: a colours-only row for the same building in a later pass finds it already matched.
  const { outline, ...made } = built.get(b.id); // outline: measured walls where the map's differ
  return { ...rest, ...(s?.kind ? { kind: s.kind } : {}), ...(outline ? { poly: outline } : {}), industrialSite: made, style: { ...b.style, source: 'seen', photoReference: { street, camera, views } },
    fit: { ...b.fit, streetReference: { street, camera, views, ...((s?.reach ?? 75) > 39 ? { maxDistance: Math.min(75, s?.reach ?? 75) } : {}) } } };
}

// LiDAR returns planted as trees: Sonic's rooftop sign and the two canopy ends at CODES: [x, z, height, radius, kind].
const ROOF_RETURNS = [[141.5, 3014.5, 7.6364898681640625, 3, 0], [244.5, 3614.5, 5.071533203125, 1.5, 0], [257.5, 3614.5, 5.1990814208984375, 1.5, 0]];

// Returns off the old gymnasium's and the classroom block's roof edges; the photos show bare walls there (0741, 4550, 4873).
const GYM_RETURNS = [[-795.5, 1546.5, 10.208358764648438, 2, 0], [-774.5, 1488.5, 4.7013092041015625, 1.5, 0], [-760.5, 1488.5, 3.8755340576171875, 1.5, 0], [-743.5, 1533.5, 11.367538452148438, 3, 1], [-743.5, 1527.5, 10.37353515625, 3, 1], [-729.5, 1461.5, 9.0379638671875, 4, 0],
  [-723.5, 1511.5, 5.60992431640625, 3, 0], [-723.5, 1525.5, 6.0510101318359375, 2, 0], [-723.5, 1521.5, 5.72515869140625, 2.5, 0], [-719.5, 1492.5, 4.6101531982421875, 2.5, 0]];
const CLASS_RETURNS = [[-652.5, 1517.5, 6.21875, 2, 0], [-629.5, 1464.5, 6.364957809448242, 1.5, 0], [-620.5, 1505.5, 5.98089599609375, 2, 0], [-610.5, 1534.5, 8.731597900390625, 2, 0], [-619.5, 1496.5, 3.9002532958984375, 1.5, 0], [-599.5, 1534.5, 8.234725952148438, 2.5, 0]];
// Returns off First Baptist's gable end, spire and eave.
const CHURCH_RETURNS = [[-747.5, 1253.5, 12.175018310546875, 2, 0], [-743.5, 1253.5, 11.004776000976562, 2, 0], [-735.5, 1243.5, 8.6085205078125, 2.5, 0]];
// Returns off the mill's legs, spouts, bins and eaves (the 40 m one is the tall leg itself).
const MILL_RETURNS = [[839.5, 2437.5, 4.612152099609375, 3, 0], [839.5, 2435.5, 4.553741455078125, 2, 0], [839.5, 2420.5, 4.6996612548828125, 2, 0], [840.5, 2523.5, 5.890899658203125, 2, 0],
  [872.5, 2454.5, 27.498428344726562, 3, 0], [865.5, 2456.5, 19.89599609375, 4, 0], [878.5, 2459.5, 7.045074462890625, 3, 0], [876.5, 2449.5, 6.751068115234375, 3, 0], [871.5, 2487.5, 5.511383056640625, 3.5, 0],
  [871.5, 2497.5, 4.9044952392578125, 2.5, 0], [886.5, 2427.5, 20.099700927734375, 3.5, 0], [885.5, 2454.5, 40, 5, 0], [897.5, 2458.5, 23.52520751953125, 2.5, 0], [914.5, 2466.5, 23.449081420898438, 2, 0],
  [912.5, 2471.5, 9.118621826171875, 2, 0], [923.5, 2470.5, 32.332977294921875, 2.5, 1], [905.5, 2486.5, 5.480118274688721, 1.5, 0], [815.5, 2523.5, 8.517120361328125, 2, 0]];

// Returns off the youth library's back awning and its white shed; the photo shows bare wall and pavement (0148).
const LIBRARY_RETURNS = [[207.5, 1408.5, 6.825286865234375, 2, 0], [216.5, 1404.5, 5.455902099609375, 1.5, 0]];

/** Adds the small structures and hydrants the map lacks, each once its neighbouring house or street is on the map. */
function finish(course) {
  if (!Array.isArray(course?.buildings)) return;
  // St Columban is fitted from its own survey, which the passes above leave alone: only the photographed details go on.
  const church = course.buildings.findIndex(b => b?.id === 913 && b.fit && b.style && b.roofParts?.length && !b.fit.streetDetails);
  if (church >= 0) course.buildings[church] = columbanDetails(course.buildings[church]);
  // The youth library likewise: only its photographed back is added.
  const library = course.buildings.findIndex(b => b?.id === 895386089 && b.fit?.outlineWalls && !b.fit.streetDetails);
  if (library >= 0) { const b = course.buildings[library]; course.buildings[library] = { ...b, fit: { ...b.fit, blankFaces: [...(b.fit.blankFaces ?? []), ...LIBRARY_BLANK], streetDetails: libraryRear() } };
    course.photoTreeExclusions = [...(course.photoTreeExclusions ?? []), ...LIBRARY_RETURNS]; }
  course.buildings.forEach((b, i) => { if (SHOP_DETAILS.has(b?.id)) course.buildings[i] = shopDetails(b); else if (b?.id === CITY_TOWER.id) course.buildings[i] = cityTowerFoot(b); });
  const have = new Map(course.buildings.map(b => [b?.id, b]));
  for (const [id, model, rows] of [[130922980, 'sonic-stalls', ROOF_RETURNS], [639948248, 'feed-mill', MILL_RETURNS], ...HALL_RETURNS, [961, 'first-baptist', CHURCH_RETURNS], [240976059, 'school-gym', GYM_RETURNS], [962449709, 'classroom-block', CLASS_RETURNS]])
    if (have.get(id)?.industrialSite?.model === model && !course.photoTreeExclusions?.includes(rows[0])) course.photoTreeExclusions = [...(course.photoTreeExclusions ?? []), ...rows];
  for (const { by, at, reach = 18, model, build, ref, paving, ...row } of ADDED) {
    if (have.has(row.id) || !have.get(by)?.poly?.some(([x, z]) => Math.hypot(x - at[0], z - at[1]) < reach)) continue;
    if (!built.has(row.id)) built.set(row.id, { district: 'street-view', model, ...build() });
    course.buildings.push({ kind: 'shed', name: '', ...row, industrialSite: built.get(row.id), style: { source: 'seen' }, fit: { streetReference: ref } });
    if (paving) course.features = { ...course.features, surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...paving] };
  }
  withCourthouseLawn(course);
  const props = course.surveyedStreetProps ?? [];
  if (course.roads?.some(r => r.name === 'Southwest Drive') && !props.some(p => p?.source === PROP_SOURCE))
    course.surveyedStreetProps = [...props, ...HYDRANTS.map(({ by, ...p }) => ({ ...p, source: PROP_SOURCE }))];
}

export const landmarkBusinessPass = { name: 'Businesses, halls and huts matched to their newest photo', fit: landmarkBusinessFit, finish };
