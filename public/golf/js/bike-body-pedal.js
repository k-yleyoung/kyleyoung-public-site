// The two bicycles: a hardtail mountain bike and an old balloon-tyred cruiser. Built like the motorcycles of bike-body.js.
import { axisZ, legZ } from './bike-designs.js';
import { MAT } from './bike-kit.js';
import { LINK } from './bike-parts.js';

const { PAINT, CHROME, ALLOY, STEEL, GLOSS, WHITE, BLACK, GREY, RUBBER, SEAT, HOLE } = MAT;
const REFLECT = { f: 11, c: [.42, .02, .015] }, BROWN = { f: 0, c: [.085, .04, .02] };

/** Cranks, pedals and the chain, on the right-hand side. */
function drive(K, B, tags, metal) {
  const { near, level } = K, { at: [by, bz], crank, x } = B.pedals, [cx, , , r0, r1] = B.chain, ry = B.rear[0], rz = B.wheelbase / 2;
  K.turn(STEEL, [-.036, by, bz], [1, 0, 0], [[0, .019], [.072, .019]], 9);
  K.part(tags.crank);
  K.turn(metal, [cx - .003, by, bz], [1, 0, 0], [[0, r0 * .98], [0, r0 * 1.03], [.005, r0 * 1.03], [.005, r0 * .74], [0, r0 * .74]], near ? 24 : 10);
  if (level) for (let i = 0; i < 4; i++) K.block(metal, [.006, r0 * 1.5, .016], [cx, by, bz], [i * Math.PI / 4, 0, 0], 0);
  // At rest the right pedal is at the bottom: vehicle-paint.js turns them from there.
  for (const s of [1, -1]) K.pipe(metal, [[s * .062, by, bz], [s * .078, by - s * crank, bz]], [.0145, .0105], { sides: 6 });
  for (const s of [1, -1]) {
    const y = by - s * crank;
    K.part([17, by, bz, s * crank]);
    K.block(near ? BLACK : STEEL, [.085, near ? .012 : .02, near ? .03 : .085], [s * x, y, bz], [], 0);
    if (near) for (const z of [-.034, .034]) K.block(metal === CHROME ? RUBBER : ALLOY, [.088, .018, .017], [s * x, y, bz + z], [], .15);
    if (near) K.block({ f: 11, c: [.55, .2, .01] }, [.05, .009, .003], [s * x, y, bz + .044], [], 0);
  }
  if (!level) { K.part(); return; }
  // Upper and lower run, moving with the pedals; the wrap round the ring turns with the cranks.
  const D = Math.hypot(ry - by, rz - bz), base = Math.atan2(ry - by, rz - bz), swing = Math.asin((r1 - r0) / D);
  for (const side of [1, -1]) {
    const a = base + side * swing, dir = [Math.sin(a), Math.cos(a)], off = [side * Math.cos(a), -side * Math.sin(a)], len = D * Math.cos(swing), step = LINK, n = near ? Math.floor(len / step) : 1;
    const y = by + off[0] * r0, z = bz + off[1] * r0;
    K.part();
    K.block(BLACK, [.004, .006, len], [cx + .002, y + dir[0] * len / 2, z + dir[1] * len / 2], [-a, 0, 0], 0);
    if (near) { K.part([side > 0 ? 18 : 19, by, bz, a]); for (let i = 0; i < n; i++) K.block(STEEL, [.0075, .0085, .0145], [cx + .002, y + dir[0] * (i + .3) * step, z + dir[1] * (i + .3) * step], [-a, 0, 0], 0); }
  }
  K.part();
  if (near) K.turn(STEEL, [cx - .012, ry, rz], [1, 0, 0], [[-.03, 0], [-.03, r1 * 1.25], [-.012, r1 * 1.25], [-.012, r1 * 1.1], [0, r1 * 1.1], [.006, r1 * .9], [.006, 0]], 14);
}

/** Bars, stem and grips: `path` the right half of the bar. */
function bars(K, B, path, metal, r = .0112) {
  const { near, level } = K, g = B.grip, a = B.gripAim;
  K.both(() => {
    K.pipe(metal, path, r, { sides: 7, steps: 9, ends: false });
    K.turn(RUBBER, [g[0] - a[0] * .062, g[1] - a[1] * .062, g[2] - a[2] * .062], a, level ? [[0, .019], [.004, .0155], [.118, .0155], [.123, .018], [.126, 0]] : [[0, .017], [.126, .017]], 8);
  });
}

export function mountainbike(K, B, tags) {
  const { near, level } = K, L = (y) => legZ(B, y), A = (y) => axisZ(B, y), axF = -B.wheelbase / 2, [by, bz] = B.pedals.at, ry = B.rear[0], rz = B.wheelbase / 2;
  const seatAt = (y) => bz + (y - by) * Math.tan(.29), both = (fn) => K.both(fn);
  // Fat hydroformed tubes.
  K.pipe(PAINT, [[0, .775, A(.775)], [0, .895, A(.895)]], .026, { sides: 10 });
  K.pipe(PAINT, [[0, .80, A(.80) + .005], [0, .70, -.26], [0, by + .015, bz - .015]], [.028, .033, .03], { sides: 10, steps: 6 });
  K.pipe(PAINT, [[0, .875, A(.875) + .005], [0, .84, -.1], [0, .735, seatAt(.735)]], [.024, .021, .017], { sides: 9, steps: 6 });
  K.pipe(PAINT, [[0, by, bz], [0, .77, seatAt(.77)]], .0185, { sides: 9 });
  if (level) both(() => K.panel(WHITE, [[-.20, .665], [-.05, .53], [-.035, .55], [-.185, .69]], .031, .001, 0, null)); // a name along the downtube
  both(() => {
    K.pipe(PAINT, [[.02, by + .005, bz + .02], [.045, .325, .22], [.062, ry - .002, rz]], [.013, .0125, .011], { sides: 6, steps: 5, flat: .8 });
    K.pipe(PAINT, [[.012, .70, seatAt(.70)], [.04, .64, .34], [.062, ry + .008, rz]], [.0095, .0095, .009], { sides: 6, steps: 5 });
    if (near) K.block(PAINT, [.008, .05, .045], [.064, ry, rz], [], .2).turn(STEEL, [.068, ry, rz], [1, 0, 0], [[0, .012], [.012, .011], [.014, 0]], 8);
  });
  // Seatpost and the narrow saddle.
  K.pipe(near ? BLACK : GLOSS, [[0, .765, seatAt(.765)], [0, .865, seatAt(.865)]], .0145, { sides: 8 });
  K.hull(SEAT, [[.165, .888, .012, .008, .012, 2.4], [.185, .892, .022, .012, .022, 2.6], [.27, .893, .028, .012, .024, 2.6], [.35, .896, .055, .013, .024, 2.8], [.42, .902, .074, .014, .024, 2.8], [.445, .902, .06, .008, .014, 2.6]], { sides: 11, steps: 9 });
  if (near) both(() => K.pipe(STEEL, [[.02, .872, .20], [.022, .866, .29], [.035, .874, .40]], .0035, { sides: 4, steps: 4 }));
  drive(K, B, tags, near ? GREY : STEEL);
  if (near) { // rear derailleur
    K.pipe(BLACK, [[.066, ry - .02, rz], [.08, ry - .075, rz - .005], [.058, ry - .135, rz - .03]], .009, { sides: 5, steps: 4 });
    for (const [y, z] of [[ry - .085, rz - .002], [ry - .145, rz - .035]]) K.turn(BLACK, [.05, y, z], [1, 0, 0], [[0, .02], [.007, .02], [.008, 0]], 9);
    K.block(BLACK, [.03, .055, .05], [-.05, ry + .06, rz - .055], [.5, 0, 0], .25); // brake
    K.turn(BLACK, [.0, .52, -.055], [0, .78, -.62], [[-.09, 0], [-.088, .034], [.05, .036], [.07, .026], [.1, .02], [.105, 0]], 11); // bottle
  }

  K.part(tags.steer);
  K.pipe(BLACK, [[0, .90, A(.90)], [0, .985, A(.985)]], .0185, { sides: 8 });
  K.block(BLACK, [.042, .04, .075], [0, .982, A(.982) - .04], [.12, 0, 0], .3);
  bars(K, B, [[0, .987, -.375], [.05, .987, -.375], [.13, 1.018, -.33], [.21, 1.022, -.275], [.385, 1.02, -.222]], near ? BLACK : GLOSS, .0135);
  both(() => {
    K.pipe(near ? GREY : BLACK, [[.052, .71, L(.71)], [.052, .77, L(.77)], [.03, .782, L(.782)], [0, .785, L(.785)]], .02, { sides: 7, steps: 4 }); // crown
    if (!near) return;
    K.pipe(BLACK, [[.245, 1.018, -.285], [.29, 1.01, -.30], [.345, 1.0, -.27]], [.006, .005, .0045], { sides: 5, steps: 4 });
    K.block(BLACK, [.028, .024, .03], [.235, 1.012, -.275], [0, .3, 0], .25);
    K.pipe(BLACK, [[.23, 1.01, -.29], [.13, .97, -.44], [.05, .84, -.42], [.055, .62, -.45]], .0032, { sides: 4, steps: 7, ends: false });
  });
  K.hull(BLACK, [[-.402, 1.0, .02, .02, .02, 2.6], [-.385, 1.0, .024, .024, .024, 2.8], [-.345, 1.0, .02, .02, .02, 2.6]], { sides: 8, steps: 2 });
  K.lamp(4, [0, 1.0, -.4035], [0, 0, -1], .016, .016, 4);
  K.part(tags.slide).both(() => {
    if (level) K.pipe(CHROME, [[.052, .56, L(.56)], [.052, .72, L(.72)]], .0155, { sides: 8, ends: false });
    K.pipe(near ? GREY : BLACK, [[.054, B.front[0] - .012, axF + .004], [.053, .50, L(.50)], [.052, .60, L(.60)]], [.016, .021, .022], { sides: 8 });
    if (near && K.flip < 0) K.block(BLACK, [.03, .06, .045], [.05, .43, axF + .065], [.3, 0, 0], .25);
  });
  K.pipe(near ? GREY : BLACK, [[-.052, .585, L(.585)], [-.045, .75, L(.75) - .085 + .05], [0, .765, L(.765) - .02], [.045, .75, L(.75) - .035], [.052, .585, L(.585)]], .012, { sides: 6, steps: 8 }).part();
  K.lamp(5, [0, .80, .335], [0, 0, 1], .017, .02, 0, { round: false });
  if (level) K.pipe(BLACK, [[0, .80, seatAt(.80)], [0, .80, .33]], .013, { sides: 5 });
}

export function bicycle(K, B, tags) {
  const { near, level } = K, L = (y) => legZ(B, y), A = (y) => axisZ(B, y), axF = -B.wheelbase / 2, [by, bz] = B.pedals.at, ry = B.rear[0], rz = B.wheelbase / 2;
  const seatAt = (y) => bz + (y - by) * Math.tan(.40), both = (fn) => K.both(fn);
  // The curved cantilever frame with its tank between the top tubes.
  K.pipe(PAINT, [[0, .70, A(.70)], [0, .84, A(.84)]], .0195, { sides: 9 });
  K.pipe(PAINT, [[0, .72, A(.72)], [0, .56, -.27], [0, .36, -.03], [0, by, bz]], .0155, { sides: 8, steps: 8 });
  K.pipe(PAINT, [[0, .82, A(.82)], [0, .815, -.1], [0, .74, .13], [0, .70, seatAt(.70)]], .0145, { sides: 8, steps: 8 });
  K.pipe(PAINT, [[0, by, bz], [0, .745, seatAt(.745)]], .0155, { sides: 8 });
  both(() => {
    K.pipe(PAINT, [[.012, .745, A(.745) + .01], [.016, .70, -.1], [.02, .60, .16], [.045, .48, .36], [.062, ry + .004, rz]], [.0095, .0095, .009, .008, .007], { sides: 6, steps: 10 });
    K.pipe(PAINT, [[.02, by, bz + .01], [.045, .30, .28], [.062, ry, rz]], .009, { sides: 6, steps: 5 });
    if (near) K.turn(CHROME, [.064, ry, rz], [1, 0, 0], [[0, .012], [.012, .011], [.014, 0]], 8);
  });
  K.hull(PAINT, [[-.355, .775, .012, .025, .025, 2.4], [-.30, .772, .028, .036, .036, 3], [-.12, .76, .031, .042, .042, 3], [.05, .725, .026, .034, .034, 3], [.12, .70, .010, .016, .016, 2.4]], { sides: 10, steps: 7 });
  if (level) both(() => K.panel(WHITE, [[-.29, .79], [-.12, .785], [.04, .745], [.03, .725], [-.12, .755], [-.28, .765]], .0315, .001, 0, null));
  // Fenders with stays, the sprung saddle and a rack.
  K.guard(CHROME, [ry, rz], .358, .034, .02, -1.25, 1.95, { steps: 14, taper: .15 });
  both(() => {
    if (level) for (const a of [1.1, 1.8]) K.pipe(CHROME, [[.066, ry, rz], [.034, ry + .336 * Math.cos(a), rz + .336 * Math.sin(a)]], .0028, { sides: 4, ends: false });
    if (!level) return;
    K.pipe(CHROME, [[.03, .70, .32], [.055, .715, .42], [.06, .715, .72], [.03, .715, .79], [0, .715, .80]], .0055, { sides: 5, steps: 8 });
    K.pipe(CHROME, [[.066, ry + .01, rz], [.06, .715, .62]], .005, { sides: 4, ends: false });
  });
  if (near) for (const z of [.46, .54, .62, .70]) K.block(CHROME, [.115, .005, .022], [0, .716, z], [], 0);
  K.pipe(CHROME, [[0, .74, seatAt(.74)], [0, .805, seatAt(.805)]], .0125, { sides: 7 });
  K.hull(BROWN, [[.175, .845, .016, .01, .018, 2.4], [.2, .85, .028, .016, .03, 2.6], [.29, .85, .042, .016, .03, 2.6], [.37, .853, .092, .018, .032, 2.8], [.44, .86, .112, .02, .034, 2.8], [.485, .86, .09, .012, .02, 2.6]], { sides: 12, steps: 9 });
  if (near) both(() => { const coil = []; for (let i = 0; i <= 8; i++) coil.push([i * .0065, i % 2 ? .016 : .0115]); K.turn(CHROME, [.06, .79, .435], [0, 1, 0], coil, 8); K.pipe(CHROME, [[0, .795, seatAt(.795)], [.05, .79, .40], [.06, .79, .45]], .005, { sides: 4, steps: 3 }); });
  drive(K, B, tags, CHROME);
  if (level) { // guard over the top of the chain
    K.panel(PAINT, [[-.005, .33], [.03, .395], [.12, .405], [.30, .385], [.50, .365], [.50, .345], [.30, .355], [.17, .345], [.08, .30], [.03, .30]], .068, .004, 0);
    K.part(tags.stand).pipe(CHROME, [[-.05, .27, .16], [-.10, .14, .17], [-.15, .015, .185]], .008, { sides: 5 }).part();
  }

  K.part(tags.steer);
  K.pipe(CHROME, [[0, .845, A(.845)], [0, .945, A(.945)], [0, .96, A(.96) - .045]], .0125, { sides: 7, steps: 4 });
  bars(K, B, [[0, .962, -.32], [.05, .965, -.32], [.14, 1.03, -.30], [.235, 1.06, -.215], [.285, 1.045, -.1], [.318, 1.024, .03]], CHROME, .0112);
  both(() => K.pipe(CHROME, [[0, .69, A(.69)], [.035, .672, L(.672)], [.052, .62, L(.62)], [.058, B.front[0], axF]], [.018, .014, .013, .009], { sides: 7, steps: 8 }));
  K.guard(CHROME, [B.front[0], axF], .358, .034, .02, -.75, 1.75, { steps: 13, taper: .15 });
  if (level) both(() => K.pipe(CHROME, [[.06, B.front[0], axF], [.034, B.front[0] + .336 * Math.cos(1.45), axF + .336 * Math.sin(1.45)]], .0028, { sides: 4, ends: false }));
  const [, hy, hz] = B.lamps.head;
  K.hull(CHROME, [[hz + .004, hy, .034, .034, .034, 2], [hz + .04, hy, .036, .036, .034, 2], [hz + .11, hy, .02, .02, .018, 2], [hz + .145, hy - .004, .006, .006, .006, 2]], { sides: 11, steps: 5 });
  if (level) K.block(CHROME, [.022, .04, .05], [0, hy - .042, hz + .07], [-.2, 0, 0], .2);
  K.lamp(4, [0, hy, hz], [0, 0, -1], .032, .032, 4);
  if (near) both((s) => { if (s < 0) K.turn(CHROME, [.225, 1.075, -.215], [.2, 1, 0], [[0, .024], [.006, .024], [.017, .016], [.02, 0]], 12); }); // the bell
  K.part();
  K.turn(near ? CHROME : REFLECT, [0, .60, .81], [0, 0, 1], [[-.02, 0], [-.012, .026], [0, .028]], 9);
  K.lamp(5, [0, .60, .811], [0, 0, 1], .024, .024, 0);
}
