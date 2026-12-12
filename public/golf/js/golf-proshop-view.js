// Original hand-built merchandise for the two playable golf clubhouses.
// Green Hills follows its public photos (honey oak snack counter, glass coolers,
// apparel T-racks, black stepped shoe display). The Chillicothe Country Club pro
// shop has no verified photo, so its furniture is a plausible walnut-and-brass
// interpretation matched to the club's dining finishes. No text, logos or people.
// Every model stays inside the prop's existing footprint; the front faces -z.
import { CHILLICOTHE_CLUBHOUSE, GREEN_HILLS_CLUBHOUSE } from './interiors.js';

export const GOLF_SHOP_PALETTES = {
  [CHILLICOTHE_CLUBHOUSE]: {
    wood: 0x5c3a26, woodLight: 0x7d5236, top: 0x2f2b28, metal: 0xc5a173, glass: 0xbfd2d4,
    bags: [0x24344a, 0x5e1f24, 0x2f4a38, 0xe5e1d6, 0x1f1f22], towels: [0xf0ece2, 0x2f4a38, 0x8a1f2a],
    caps: [0x203048, 0xf1efe8, 0x3c5a43, 0x8e2a2f, 0xb8ab8a],
  },
  [GREEN_HILLS_CLUBHOUSE]: {
    wood: 0xc49a62, woodLight: 0xd9b27a, top: 0x1d1e20, metal: 0xc9ccce, glass: 0xc6dbe0,
    bags: [0x2a8bd0, 0x1b1c1f, 0xe9eaec, 0x3f8f45, 0xc63b2f], towels: [0xf2f2ee, 0x2a6fb0, 0x1b1c1f],
    caps: [0x1b1c1f, 0xf2f2ee, 0x2b4f80, 0x7d8c94, 0x3f6b3b],
  },
};

const APPAREL = [0x2c2f33, 0x3b3f45, 0x1d1f22, 0xe6e7e9, 0xd5d8dc, 0xf3f3f1, 0x4f5a66, 0x8a949c];

/** Which authored room a layout-space point belongs to. */
export function golfRoomAt(layout, x, z) {
  return (layout.rooms ?? []).find(r => Math.abs(x - r.x) <= r.w / 2 && Math.abs(z - r.z) <= r.d / 2)?.name;
}

function bag(m, x, z, P, i, hex) {
  const body = hex(P.bags[i % P.bags.length]), trim = hex(P.bags[(i + 2) % P.bags.length]);
  const dark = hex(0x1a1a1c);
  m.beam([x, .03, z], [x, .11, z], .118, .118, dark, 10);
  m.beam([x, .1, z], [x, .84, z + .05], .112, .098, body, 10);
  m.beam([x, .83, z + .048], [x, .9, z + .053], .121, .121, trim, 10);
  m.box(.13, .42, .055, x, .44, z - .115, trim);
  m.box(.1, .2, .02, x, .5, z - .147, body.map(c => c * .82));
  m.beam([x + .1, .78, z + .02], [x + .1, .34, z - .04], .013, .013, dark, 4);
  m.box(.15, .3, .014, x - .08, .7, z - .128, hex(P.towels[i % P.towels.length]));
  m.beam([x - .08, .86, z - .12], [x - .08, .82, z - .12], .012, .012, hex(P.metal), 6);
  // Woods in knit covers, then iron and putter grips in the divider top.
  for (let k = 0; k < 3; k++) {
    const dx = (k - 1) * .055, dz = .08 + (k % 2) * .02;
    const base = [x + dx, .9, z + dz];
    const cover = hex(k === 1 ? P.caps[(i + 1) % P.caps.length] : P.bags[(i + 3) % P.bags.length]);
    m.beam(base, [x + dx * 1.3, 1.08, z + dz + .02], .03, .044, cover, 8);
    m.beam([x + dx * 1.3, 1.08, z + dz + .02], [x + dx * 1.3, 1.13, z + dz + .02], .044, .02, cover, 8);
  }
  for (let k = 0; k < 5; k++) {
    const dx = (k - 2) * .04, dz = -.04;
    m.beam([x + dx, .88, z + dz], [x + dx * 1.2, 1.03 + (k % 2) * .03, z + dz], .011, .011, hex(0xa8acae), 4);
    m.box(.075, .028, .03, x + dx * 1.2 + .02, 1.05 + (k % 2) * .03, z + dz - .01, hex(0xb9bdc0), 0, .3);
  }
}

function cap(m, x, y, z, c, ry = 0) {
  m.beam([x, y, z], [x, y + .075, z], .088, .045, c, 10);
  m.box(.11, .007, .085, x - Math.sin(ry) * .1, y + .004, z - Math.cos(ry) * .1, c.map(v => v * .86), 0, ry);
  m.beam([x, y + .075, z], [x, y + .085, z], .011, .009, c.map(v => v * .7), 6);
}

function shoe(m, x, y, z, upper, ry, hex) {
  const a = Math.cos(ry), b = Math.sin(ry);
  const at = (u) => [x + a * u, z - b * u];
  m.box(.3, .028, .11, x, y + .014, z, hex(0xe9e9e6), 0, ry);
  const [hx, hz] = at(-.04);
  m.box(.21, .075, .098, hx, y + .066, hz, upper, 0, ry);
  const [tx, tz] = at(.1);
  m.box(.11, .05, .094, tx, y + .053, tz, upper, 0, ry);
  const [lx, lz] = at(.02);
  m.box(.12, .012, .05, lx, y + .107, lz, upper.map(v => Math.min(1, v * 1.25 + .08)), 0, ry);
  for (const s of [-.11, -.03, .05, .12]) {
    const [sx, sz] = at(s);
    m.box(.022, .012, .07, sx, y - .004, sz, hex(0x2b2c2f), 0, ry);
  }
}

function ballBox(m, x, y, z, accent, hex, ry = 0) {
  m.box(.21, .065, .15, x, y + .033, z, hex(0xf2f1ec), 0, ry);
  m.box(.212, .018, .152, x, y + .046, z, accent, 0, ry);
}

function gloves(m, x, y, z, n, hex) {
  for (let k = 0; k < n; k++) {
    m.box(.085, .19, .012, x + k * .1, y + .095, z, hex(0xf4f2ec), -.12);
    m.box(.087, .03, .013, x + k * .1, y + .15, z - .002, hex([0x1d1f22, 0x2a6fb0, 0x8a1f2a][k % 3]), -.12);
  }
}

// Chillicothe Country Club: walnut check-in desk with granite top and brass rail.
function clubCounter(m, w, d, h, P, hex, panes) {
  const wood = hex(P.wood), light = hex(P.woodLight), metal = hex(P.metal);
  m.box(w - .08, h - .07, d - .06, 0, (h - .07) / 2, .01, wood);
  m.box(w + .04, .06, d + .04, 0, h - .03, 0, hex(P.top));
  m.box(w, .1, .025, 0, .05, -d / 2 + .02, hex(0x1d1a18));
  const n = Math.max(2, Math.round(w / .6));
  for (let i = 0; i < n; i++) {
    const x = w * ((i + .5) / n - .5);
    m.box(w / n - .1, h * .6, .02, x, h * .46, -d / 2 + .02, light);
    m.box(w / n - .17, h * .5, .014, x, h * .46, -d / 2 + .006, wood);
  }
  m.beam([-w / 2 + .1, h - .1, -d / 2 - .02], [w / 2 - .1, h - .1, -d / 2 - .02], .012, .012, metal, 8);
  // Check-in screen, card reader, tee jar and scorecard tray.
  m.box(.36, .025, .22, -w * .25, h + .012, .08, hex(0x232628));
  m.box(.34, .24, .03, -w * .25, h + .17, .14, hex(0x202224), .18);
  m.box(.31, .2, .006, -w * .25, h + .17, .122, hex(0x3d5a6a), .18);
  m.box(.08, .03, .12, -w * .07, h + .015, -.08, hex(0x2a2a2c), 0, .3);
  m.beam([w * .05, h, -.1], [w * .05, h + .13, -.1], .05, .055, hex(P.glass), 10);
  for (let k = 0; k < 8; k++) m.beam([w * .05 + (k % 3 - 1) * .022, h + .05, -.1 + (k % 2 - .5) * .02],
    [w * .05 + (k % 3 - 1) * .026, h + .15, -.1 + (k % 2 - .5) * .025], .004, .004, hex([0xf2f2ee, 0xd9c37a, 0x8a1f2a][k % 3]), 3);
  m.box(.26, .018, .16, w * .16, h + .009, -.06, wood);
  for (let k = 0; k < 4; k++) m.box(.21, .003, .14, w * .16, h + .02 + k * .004, -.06, hex(0xefe9da));
  // Glass countertop glove and ball case at the right end.
  m.box(.6, .02, .4, w * .34, h + .01, .0, wood);
  for (const y of [h + .02, h + .27]) panes.box(.6, .008, .4, w * .34, y + .004, 0, hex(P.glass));
  for (const sx of [-.3, .3]) for (const sz of [-.2, .2]) m.box(.014, .26, .014, w * .34 + sx, h + .15, sz, metal);
  gloves(m, w * .34 - .2, h + .03, .05, 4, hex);
  for (let k = 0; k < 2; k++) ballBox(m, w * .34 + .03 + k * .03, h + .03 + k * .066, -.08, hex(P.bags[k]), hex);
}

// Slotted walnut bag stand with brass dividers; bags are full of capped woods.
function clubBagRack(m, w, d, h, P, variant, hex) {
  const wood = hex(P.wood), metal = hex(P.metal);
  m.box(w, .12, d, 0, .06, 0, wood);
  m.box(w, .2, .05, 0, .2, d / 2 - .03, wood);
  m.box(w, .06, .06, 0, h * .62, d / 2 - .04, hex(P.woodLight));
  m.box(w, .03, d * .9, 0, .125, 0, hex(0x23211f));
  const n = Math.max(2, Math.floor(w / .34));
  for (let i = 0; i <= n; i++) {
    const x = w * (i / n - .5);
    m.box(.02, h * .62 - .12, .03, x, (h * .62 + .12) / 2, d / 2 - .06, metal);
    m.box(.02, .1, d * .8, x, .17, 0, metal);
  }
  for (let i = 0; i < n; i++) bag(m, w * ((i + .5) / n - .5), -.03 + (i % 2) * .03, P, i + variant, hex);
  cap(m, -w / 2 + .12, h * .62 + .03, d / 2 - .04, hex(P.caps[variant % P.caps.length]));
  cap(m, w / 2 - .12, h * .62 + .03, d / 2 - .04, hex(P.caps[(variant + 1) % P.caps.length]));
}

// Walnut showcase: glass top and sides, gloves, dozen boxes and caps on the deck.
function clubShowcase(m, w, d, h, P, variant, hex, panes) {
  const wood = hex(P.wood), glass = hex(P.glass), metal = hex(P.metal);
  m.box(w, .34, d, 0, .17, 0, wood);
  m.box(w + .03, .04, d + .03, 0, .36, 0, hex(P.top));
  for (const x of [-w / 2 + .02, w / 2 - .02]) for (const z of [-d / 2 + .02, d / 2 - .02])
    m.box(.03, h - .36, .03, x, (h + .36) / 2, z, metal);
  panes.box(w - .02, .012, d - .02, 0, h - .006, 0, glass);
  m.box(w - .06, .01, .006, 0, (h + .38) / 2, -d / 2 + .01, glass);
  panes.box(w - .06, h - .4, .006, 0, (h + .38) / 2, -d / 2 + .012, glass);
  for (const sign of [-1, 1]) {
    panes.box(.006, h - .4, d - .06, sign * (w / 2 - .014), (h + .38) / 2, 0, glass);
    m.box(w, .015, .018, 0, h - .008, sign * (d / 2 - .01), metal);
  }
  panes.box(w - .06, h - .4, .006, 0, (h + .38) / 2, d / 2 - .012, glass);
  m.box(w - .1, .012, d - .12, 0, .6, 0, hex(0x2c4a3a));
  for (let i = 0; i < 6; i++) {
    const x = w * ((i + .5) / 6 - .5);
    ballBox(m, x, .38, -d * .18, hex(P.bags[(i + variant) % P.bags.length]), hex);
    if (i % 2) ballBox(m, x, .445, -d * .18, hex(P.caps[i % P.caps.length]), hex);
    m.box(.12, .03, .05, x, .62, d * .2, hex(0xf2f1ec));
    for (let k = 0; k < 3; k++) m.beam([x - .04 + k * .04, .655, d * .2], [x - .04 + k * .04, .655, d * .2 + .001], .021, .021, hex(0xf7f7f3), 8);
    gloves(m, x - .05, .61, -d * .05, 1, hex);
  }
  for (let i = 0; i < 5; i++) cap(m, w * ((i + .5) / 5 - .5), h + .002, 0, hex(P.caps[(i + variant) % P.caps.length]), 0);
}

// Green Hills: chrome T-rack of quarter-zips and pullovers (photo foreground).
function apparelRack(m, w, d, h, P, variant, hex) {
  const chrome = hex(P.metal), black = hex(0x1a1b1d);
  for (const x of [-w / 2 + .1, w / 2 - .1]) {
    m.beam([x, .03, -d / 2 + .06], [x, .03, d / 2 - .06], .025, .025, black, 6);
    m.beam([x, .03, 0], [x, h, 0], .018, .018, chrome, 8);
  }
  m.beam([-w / 2 + .08, h, 0], [w / 2 - .08, h, 0], .014, .014, chrome, 8);
  m.box(.32, .42, .05, -w / 2 + .1, h + .21, 0, hex(0x24262a));
  m.box(.28, .38, .008, -w / 2 + .1, h + .21, -.03, hex(0x3a3d42));
  const n = Math.max(5, Math.floor((w - .3) / .085));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + .24 + i * (w - .34) / n;
    const c = hex(APPAREL[(Math.floor(i / 3) + variant) % APPAREL.length]);
    m.beam([x, h + .045, 0], [x, h, 0], .004, .004, chrome, 3);
    m.beam([x, h - .04, -.19], [x, h - .02, 0], .005, .005, hex(0xe8e8e8), 3);
    m.beam([x, h - .02, 0], [x, h - .04, .19], .005, .005, hex(0xe8e8e8), 3);
    m.box(.05, .68, .46, x, h - .4, 0, c);
    m.box(.052, .06, .2, x, h - .06, 0, c.map(v => v * .88));
    m.box(.045, .52, .09, x, h - .4, -.27, c.map(v => v * .93));
    m.box(.045, .52, .09, x, h - .4, .27, c.map(v => v * .93));
    m.box(.054, .16, .012, x, h - .12, 0, c.map(v => Math.min(1, v * 1.2)));
  }
}

// Black stepped shoe display with shoe boxes below and a ball sleeve grid behind.
function shoeDisplay(m, w, d, h, P, variant, hex) {
  const black = hex(0x18191b), edge = hex(0x2c2e31);
  for (let s = 0; s < 3; s++) {
    const y = .32 + s * .2, z = -d / 2 + .14 + s * .18;
    m.box(w, y, .2, 0, y / 2, z, black);
    m.box(w + .01, .012, .21, 0, y + .006, z, edge);
    for (let i = 0; i < 4; i++) {
      const x = w * ((i + .5) / 4 - .5);
      shoe(m, x, y + .012, z, hex(APPAREL[(i + s + variant) % APPAREL.length]), .35, hex);
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = w * ((i + .5) / 5 - .5);
    m.box(.3, .11, .2, x, .06, -d / 2 - .0 + .1, hex([0x1d1f22, 0xe9e9e6, 0x4f5a66][i % 3]));
  }
  m.box(w, h - .92, .03, 0, (h + .92) / 2, d / 2 - .03, hex(0x2a2b2e));
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) {
    const x = w * ((i + .5) / 6 - .5), y = 1.02 + r * .15;
    m.box(.16, .055, .055, x, y, d / 2 - .08, hex(P.bags[(i + r) % P.bags.length]));
    m.box(.162, .02, .057, x, y + .015, d / 2 - .08, hex(0xf2f2ee));
  }
}

// Green Hills shop check-out: slatted honey oak with a glass display deck.
function hillsCounter(m, w, d, h, P, variant, hex, panes) {
  const wood = hex(P.wood), light = hex(P.woodLight);
  m.box(w - .06, h - .06, d - .06, 0, (h - .06) / 2, .02, wood);
  for (let i = 0; i < Math.floor(w / .09); i++)
    m.box(.06, h - .16, .015, -w / 2 + .07 + i * .09, h / 2, -d / 2 + .005, i % 2 ? wood : light);
  m.box(w + .04, .05, d + .04, 0, h - .025, 0, light);
  m.box(w * .62, .03, d * .8, -w * .17, h + .015, 0, hex(0x3d7a4a));
  for (const sign of [-1, 1]) {
    m.box(w * .62, .012, .012, -w * .17, h + .1, sign * d * .41, hex(P.metal));
    m.box(.013, .1, d * .82, -w * .17 + sign * w * .31, h + .05, 0, light);
  }
  panes.box(w * .62, .008, d * .82, -w * .17, h + .1, 0, hex(P.glass));
  for (let i = 0; i < 9; i++) {
    const x = -w * .17 + w * .62 * ((i + .5) / 9 - .5);
    m.box(.16, .04, .055, x, h + .05, -.05, hex(P.caps[(i + variant) % P.caps.length]));
    m.beam([x + .03, h + .034, .1], [x + .03, h + .04, .1], .02, .02, hex(0xf7f7f3), 6);
  }
  m.box(.34, .3, .05, w * .3, h + .2, .1, hex(0x1f2023), .15);
  m.box(.3, .24, .006, w * .3, h + .21, .074, hex(0x48606e), .15);
  m.box(.38, .05, .28, w * .3, h + .025, -.02, hex(0xe9e9e6));
  for (let i = 0; i < 6; i++) m.box(.13, .03, .006, w * .44 - (i % 3) * .14, h * .55 + Math.floor(i / 3) * .2, -d / 2 - .008, hex([0xf2f2ee, 0xd8442f, 0x2a6fb0][i % 3]));
}

// Green Hills snack counter: glass-door coolers behind a honey oak paneled bar.
function snackCounter(m, w, d, footprintH, P, variant, hex, panes) {
  const h = Math.min(footprintH, 1.08);
  const wood = hex(P.wood), light = hex(P.woodLight), black = hex(0x141517);
  const back = d / 2 - .32, front = -d / 2 + .5;
  const doors = Math.min(5, Math.max(3, Math.floor(w / .72)));
  const coolerW = Math.min(.7, (w - .9) / doors);
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + .1 + coolerW * (i + .5);
    // Leave the door opening clear so the bottles show through the glass.
    for (const sign of [-1, 1]) {
      m.box(.03, 1.98, .6, x + sign * (coolerW / 2 - .015), .99, back, black);
      m.box(.015, 1.56, .018, x + sign * (coolerW / 2 - .041), .98, back - .28, hex(0xe5f5ff));
    }
    for (const y of [.1, 1.87]) m.box(coolerW, .2, .6, x, y, back, black);
    m.box(coolerW - .06, 1.56, .025, x, .98, back + .28, black);
    m.box(coolerW - .02, .2, .02, x, 1.86, back - .3, hex(i % 2 ? 0x1f3f86 : 0x223f7a));
    m.box(coolerW - .1, .03, .006, x, 1.86, back - .312, hex(0xe9eef6));
    m.box(coolerW - .08, 1.56, .02, x, .98, back + .25, hex(0xf4f7f2));
    for (let s = 0; s < 5; s++) {
      const y = .26 + s * .3;
      m.box(coolerW - .08, .012, .5, x, y, back, hex(0x9fa5a8));
      const row = [0x3c9a4a, 0xd23b32, 0x2f6fc0, 0xe7e3d8, 0xe48a2a][(s + i + variant) % 5];
      for (let k = 0; k < 6; k++) {
        const bx = x - coolerW / 2 + .08 + k * (coolerW - .14) / 5;
        m.beam([bx, y + .01, back - .17], [bx, y + .19, back - .17], .028, .02, hex(row), 6);
        m.beam([bx, y + .07, back - .17], [bx, y + .113, back - .17], .028, .027, hex(0xfff2cf), 6);
        m.beam([bx, y + .19, back - .17], [bx, y + .22, back - .17], .011, .011, hex(0xf2f2ee), 4);
      }
    }
    panes.box(coolerW - .06, 1.58, .012, x, .98, back - .305, hex(P.glass));
    m.box(.018, .9, .025, x + coolerW / 2 - .07, 1.0, back - .325, hex(0xb9bdc0));
  }
  // Fountain tower and coffee brewer on a black back ledge.
  const ledgeX = w / 2 - .4;
  m.box(.7, .95, .5, ledgeX, .475, back, wood);
  m.box(.72, .04, .52, ledgeX, .97, back, black);
  m.box(.48, .62, .38, ledgeX - .08, 1.31, back + .03, hex(0x202226));
  m.box(.44, .16, .006, ledgeX - .08, 1.5, back - .162, hex(0x8b2b2a));
  for (let k = 0; k < 3; k++) m.box(.04, .08, .05, ledgeX - .22 + k * .14, 1.08, back - .19, hex(0xc9ccce));
  m.box(.18, .34, .22, ledgeX + .23, 1.16, back, hex(0x2a2b2e));
  m.beam([ledgeX + .23, .99, back - .04], [ledgeX + .23, 1.12, back - .04], .06, .055, hex(P.glass), 8);
  // The paneled bar: honey oak raised panels, black top, footrail.
  const barD = .52;
  m.box(w - .1, h - .06, barD - .06, 0, (h - .06) / 2, front, wood);
  m.box(w, .05, barD, 0, h - .025, front, black);
  const panels = Math.max(3, Math.round(w / .7));
  for (let i = 0; i < panels; i++) {
    const x = w * ((i + .5) / panels - .5);
    m.box(w / panels - .08, h * .7, .02, x, h * .46, front - barD / 2 + .02, light);
    m.box(w / panels - .18, h * .58, .016, x, h * .46, front - barD / 2 + .008, wood);
  }
  m.box(w, .1, .03, 0, .05, front - barD / 2 + .015, black);
  m.beam([-w / 2 + .1, .2, front - barD / 2 - .07], [w / 2 - .1, .2, front - barD / 2 - .07], .016, .016, hex(P.metal), 8);
  // Counter service: register, napkins, candy rack and cups.
  m.box(.36, .3, .05, -w * .3, h + .18, front + .08, hex(0xeeeeec), -.2);
  m.box(.32, .24, .006, -w * .3, h + .19, front + .053, hex(0x4a6470), -.2);
  m.box(.42, .05, .3, -w * .3, h + .025, front + .02, hex(0xe4e4e2));
  m.box(.14, .1, .1, -w * .1, h + .05, front, hex(0x9b9ea0));
  for (let k = 0; k < 4; k++) m.beam([w * .05 + k * .09, h, front - .05], [w * .05 + k * .09, h + .16 - k * .01, front - .05], .04, .045, hex(0xf2f2ee), 8);
  m.box(.42, .4, .22, w * .3, h + .2, front + .05, hex(0x2a2b2e));
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++)
    m.box(.08, .1, .04, w * .3 - .15 + k * .1, h + .08 + r * .12, front - .07, hex([0xd8442f, 0xe6c23a, 0x3c9a4a, 0x2a6fb0][(k + r) % 4]));
}

/**
 * Build a pro shop or snack bar prop for the golf clubhouses. Returns false for
 * anything else so existing venue and clubhouse builders keep their behavior.
 */
export function golfShopProp(m, layout, prop, width, depth, height, variant, hex, panes = m) {
  const program = layout?.profile;
  const P = GOLF_SHOP_PALETTES[program];
  if (!P) return false;
  const room = golfRoomAt(layout, prop.x, prop.z);
  if (program === CHILLICOTHE_CLUBHOUSE && room === 'pro shop') {
    if (prop.kind === 'counter') { clubCounter(m, width, depth, height, P, hex, panes); return true; }
    if (prop.kind === 'rack') { clubBagRack(m, width, depth, height, P, variant, hex); return true; }
    if (prop.kind === 'display-case') { clubShowcase(m, width, depth, height, P, variant, hex, panes); return true; }
  }
  if (program === GREEN_HILLS_CLUBHOUSE) {
    if (room === 'pro shop') {
      if (prop.kind === 'rack') {
        if (variant % 3 === 0) clubBagRack(m, width, depth, height, P, variant, hex);
        else apparelRack(m, width, depth, height, P, variant, hex);
        return true;
      }
      if (prop.kind === 'golf-merchandise-rack') { shoeDisplay(m, width, depth, height, P, variant, hex); return true; }
      if (prop.kind === 'counter') { hillsCounter(m, width, depth, height, P, variant, hex, panes); return true; }
    }
    if (room === 'snack bar' && prop.kind === 'bar') { snackCounter(m, width, depth, height, P, variant, hex, panes); return true; }
  }
  return false;
}
