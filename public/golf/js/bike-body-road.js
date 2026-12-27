// The sport bike and the small old standard, built like the two in bike-body.js.
import { axisZ, legZ } from './bike-designs.js';
import { MAT } from './bike-kit.js';
import { chain, plate } from './bike-parts.js';

const { PAINT, CHROME, ALLOY, STEEL, GOLD, HEAT, GLOSS, WHITE, BLACK, GREY, RUBBER, SEAT, SPRING, AMBER, MIRROR, HOLE } = MAT;

export function sportbike(K, B, tags) {
  const { near, level } = K, L = (y) => legZ(B, y), axF = [B.front[0], -B.wheelbase / 2], both = (fn) => K.both(fn);
  // Twin spars round the engine from the steering head to the swingarm pivot.
  both(() => K.pipe(ALLOY, [[.045, .815, -.40], [.12, .78, -.30], [.15, .69, -.10], [.145, .56, .08], [.115, .42, .13], [.1, .33, .13]], [.05, .058, .056, .054, .05, .036], { sides: 8, steps: 9, flat: .42 }));
  K.pipe(GLOSS, [[0, .76, axisZ(B, .76)], [0, .90, axisZ(B, .90)]], .034, { sides: 10 });
  // Engine: a wide four leaning forward, mostly behind the fairing.
  const cases = [[-.33, .34], [-.30, .46], [-.17, .52], [.04, .50], [.1, .42], [.09, .29], [-.02, .235], [-.26, .24]];
  both(() => K.panel(STEEL, cases, .175, .175, 0, null));
  K.block(STEEL, [.36, .2, .19], [0, .57, -.20], [-.42, 0, 0], .1);
  if (level) both((s) => K.turn(near ? GREY : STEEL, [.172, .385, s > 0 ? -.05 : -.2], [1, 0, 0], [[0, .085], [.03, .083], [.042, .066], [.046, 0]], 14)); // clutch and generator covers
  // Tank, narrow at the knees, and the thin seat behind it; the tail with its hump instead of a pillion.
  K.hull(PAINT, [[-.34, .83, .05, .03, .06, 2.4], [-.30, .85, .13, .075, .09, 2.6], [-.20, .865, .172, .10, .12, 2.8], [-.08, .86, .165, .10, .13, 2.8], [.03, .835, .115, .075, .11, 2.5], [.095, .81, .085, .03, .06, 2.4], [.11, .80, .05, .01, .03, 2]], { sides: 16, steps: 11 });
  if (near) K.turn(STEEL, [0, .966, -.17], [0, 1, .06], [[-.004, .043], [.006, .042], [.009, .03], [.0095, 0]], 16);
  K.hull(SEAT, [[.07, .80, .06, .012, .03, 2.8], [.11, .795, .10, .017, .04, 3], [.25, .79, .135, .017, .04, 3], [.37, .80, .13, .018, .03, 3], [.415, .815, .10, .02, .02, 2.6]], { sides: 12, steps: 7 });
  K.hull(PAINT, [[.385, .855, .085, .035, .06, 2.4], [.43, .87, .115, .045, .085, 2.8], [.56, .892, .112, .046, .075, 2.8], [.75, .915, .086, .036, .05, 2.8], [.90, .932, .058, .022, .03, 2.6], [.955, .938, .03, .01, .012, 2.4]], { sides: 14, steps: 9 });
  both(() => K.panel(PAINT, [[.10, .785], [.36, .795], [.66, .865], [.58, .80], [.40, .72], [.2, .70]], (z, y) => .148 - .13 * Math.max(0, z - .36) - .25 * Math.max(0, .76 - y), .004, 1, BLACK));

  // The fairing: nose, side panels down to the belly pan, a smoked screen.
  K.hull(PAINT, [[-.925, .795, .035, .018, .018, 2.2], [-.905, .802, .098, .042, .042, 2.5], [-.85, .825, .158, .074, .07, 2.7], [-.74, .865, .212, .093, .10, 2.9], [-.58, .885, .24, .072, .12, 3], [-.47, .872, .238, .038, .09, 3]], { sides: 18, steps: 10 });
  const skin = (z, y) => .238 - .55 * Math.max(0, -.56 - z) ** 1.35 - 1.05 * Math.max(0, .50 - y) ** 1.55 - .05 * Math.max(0, z + .12) - .25 * Math.max(0, y - .83);
  both(() => {
    K.panel(PAINT, [[-.79, .80], [-.72, .885], [-.50, .90], [-.36, .85], [-.31, .74], [-.17, .68], [-.12, .57], [-.24, .50], [-.22, .36], [.02, .335], [.075, .265], [.03, .215], [-.28, .205], [-.42, .26], [-.475, .36], [-.455, .50], [-.52, .62], [-.66, .70]], skin, .004, 2, BLACK);
    if (!level) return;
    K.panel(WHITE, [[-.70, .80], [-.52, .815], [-.36, .77], [-.2, .655], [-.16, .59], [-.30, .665], [-.47, .72], [-.63, .74]], (z, y) => skin(z, y) + .0016, .001, 1, null); // a flash along the side
    K.panel(BLACK, [[-.42, .575], [-.30, .60], [-.255, .53], [-.38, .455], [-.435, .47]], (z, y) => skin(z, y) + .002, .001, 1, null); // the vent behind the radiator
    if (near) for (let i = 0; i < 3; i++) K.block(PAINT, [.006, .012, .12], [skin(-.34, .5) + .006, .495 + i * .032, -.345], [-.42, .1, 0], 0);
  });
  K.block(near ? STEEL : BLACK, [.33, .26, .035], [0, .52, -.425], [-.24, 0, 0], .1); // radiator
  if (near) for (let i = 0; i < 6; i++) K.block(BLACK, [.32, .006, .04], [0, .43 + i * .036, -.424 - (i - 2.5) * -.0088], [-.24, 0, 0], 0);
  K.hull(PAINT, [[-.40, .235, .06, .03, .02, 3], [-.32, .23, .155, .04, .055, 3], [-.05, .225, .165, .035, .06, 3], [.05, .24, .14, .03, .05, 3], [.09, .25, .08, .015, .02, 3]], { sides: 12, steps: 5 });
  const screen = (off) => Array.from({ length: near ? 9 : 4 }, (_, i, n = near ? 8 : 3) => { const t = i / n, z = -.80 + .30 * t, w = .105 + .105 * Math.sin(t * 1.35); return Array.from({ length: near ? 11 : 5 }, (_, j, m = near ? 10 : 4) => { const a = (j / m * 2 - 1) * 1.45; return [Math.sin(a) * (w - off), .925 + .175 * t ** .85 - (1 - Math.cos(a)) * (.055 + .125 * t ** .85) - off, z + .05 * (1 - Math.cos(a))]; }); });
  K.grid(GLOSS, screen(0), false, () => [0, 1, -.6]);
  if (level) K.grid(BLACK, screen(.003), false, () => [0, -1, .6]);
  K.block(BLACK, [.2, .098, .012], [0, B.lamps.head[1] - .008, B.lamps.head[2] + .009], [.74, 0, 0], .3);
  K.lamp(4, B.lamps.head, [0, .9, -1], .084, .038, 2, { round: false, bulge: .1 });
  if (near) both(() => { K.panel(BLACK, [[-.89, .775], [-.85, .80], [-.79, .80], [-.82, .765]], (z) => .128 + (z + .89) * .62, .002, 1, null); }); // intakes beside the lamp
  both(() => {
    K.hull(AMBER, [[-.70, .80, .012, .008, .01, 2.4, .232], [-.68, .80, .018, .016, .018, 2.4, .234], [-.61, .80, .012, .01, .012, 2.4, .238]], { sides: 7, steps: 2 });
    if (level) K.pipe(BLACK, [[.17, .955, -.73], [.25, 1.02, -.70], [.29, 1.04, -.69]], [.012, .009, .009], { sides: 5, steps: 3 });
    K.hull(near ? BLACK : GLOSS, [[-.735, 1.05, .035, .018, .016, 2.6, .315], [-.715, 1.05, .058, .032, .028, 2.8, .315], [-.688, 1.05, .056, .031, .027, 2.8, .315]], { sides: 10, steps: 2 });
    if (near) K.quad(MIRROR, [.266, 1.026, -.6865], [.364, 1.026, -.6865], [.364, 1.076, -.6865], [.266, 1.076, -.6865], [0, 0, 1]);
  });

  // Four pipes into one silencer low on the right.
  if (level) for (const x of [-.12, -.04, .04, .12]) K.pipe(HEAT, [[x, .56, -.30], [x, .50, -.385], [x * .95, .34, -.385], [x * .6, .235, -.27], [x * .3 + .02, .21, -.1]], .019, { sides: near ? 7 : 4, steps: 8, ends: false });
  K.pipe(HEAT, [[.03, .215, -.12], [.05, .215, .06], [.11, .24, .2], [.165, .27, .30]], .026, { sides: 7, steps: 5, ends: false });
  K.pipe(near ? STEEL : BLACK, [[.165, .265, .28], [.172, .29, .36], [.178, .35, .64], [.18, .362, .70]], [.03, .055, .058, .05], { sides: 10, steps: 6 });
  K.pipe(BLACK, [[.18, .362, .70], [.181, .367, .735]], [.036, .032], { sides: 10, ends: 'open' });

  // Swingarm, chain, pegs, stand.
  K.part(tags.swing).both(() => {
    K.pipe(ALLOY, [[.1, .42, .13], [.115, .435, .27], [.122, .39, .48], [.118, .325, .67]], [.045, .05, .042, .032], { sides: 7, steps: 5, flat: .46 });
    if (near) K.turn(STEEL, [.128, .315, B.wheelbase / 2], [1, 0, 0], [[0, .02], [.014, .02], [.016, 0]], 8);
  });
  if (level) K.guard(BLACK, [B.rear[0], B.wheelbase / 2], .345, .088, .03, -.95, .25, { steps: 6, taper: .2 }); // hugger
  K.part();
  if (level) chain(K, B, tags);
  if (near) { const coil = []; for (let i = 0; i <= 12; i++) coil.push([.02 + i * .0135, i % 2 ? .036 : .027]); K.turn(SPRING, [0, .42, .20], [0, .98, -.18], coil, 10); }
  if (level) both((s) => {
    const [x, y, z] = B.peg;
    K.pipe(ALLOY, [[.12, .47, .15], [.15, .43, .21], [x - .07, y - .01, z]], .012, { sides: 5 }).pipe(STEEL, [[x - .075, y - .012, z], [x + .035, y - .012, z]], .011, { sides: 6 });
    if (!near) return;
    K.panel(ALLOY, [[.17, .47], [.27, .47], [.30, .38], [.25, .37]], .152, .004, 0); // heel plate
    if (s > 0) K.pipe(ALLOY, [[.16, .385, .23], [.175, .365, .14], [.2, .372, .09]], .006, { sides: 5, steps: 3 }).block(ALLOY, [.03, .01, .03], [.21, .375, .085], [], .2);
    else K.pipe(ALLOY, [[.16, .385, .22], [.175, .37, .12]], .006, { sides: 5 }).turn(RUBBER, [.16, .372, .11], [1, 0, 0], [[0, .009], [.05, .009], [.051, 0]], 7);
  });
  if (level) K.part(tags.stand).pipe(BLACK, [[-.12, .30, .06], [-.18, .15, .08], [-.232, .02, .095]], .0105, { sides: 6 }).block(BLACK, [.045, .009, .05], [-.24, .012, .1], [0, 0, .19]).part();

  // The steering: gold fork, clip-on bars, dash behind the screen.
  K.part(tags.steer);
  for (const y of [.735, .885]) K.block(BLACK, [.25, .03, .08], [0, y, L(y) + .025], [-.1, 0, 0], .3);
  both(() => {
    K.pipe(near ? GOLD : STEEL, [[.103, .54, L(.54)], [.103, .915, L(.915)]], .0275, { sides: 10 });
    const g = B.grip, a = B.gripAim, at = (t) => [g[0] + a[0] * t, g[1] + a[1] * t, g[2] + a[2] * t];
    K.pipe(BLACK, [at(-.19), at(.07)], .011, { sides: 7 });
    K.turn(RUBBER, at(-.06), a, level ? [[0, .022], [.004, .0165], [.12, .0165], [.124, .019], [.128, 0]] : [[0, .018], [.128, .018]], 9);
    if (!near) return;
    K.block(BLACK, [.045, .035, .045], at(-.09), [0, .45, .1], .25);
    K.pipe(ALLOY, [[.245, .888, -.42], [.30, .875, -.41], [.385, .853, -.36]], [.007, .006, .005], { sides: 5, steps: 4 });
    K.turn(BLACK, [.215, .905, -.42], [0, 1, 0], [[-.015, .02], [.016, .02], [.018, 0]], 9);
  });
  if (near) K.block(BLACK, [.17, .085, .03], [0, .935, -.50], [-.75, 0, 0], .2).block(MIRROR, [.13, .055, .002], [0, .947, -.488], [-.75, 0, 0], 0);
  K.part(tags.slide).both(() => {
    if (level) K.pipe(CHROME, [[.103, .33, L(.33)], [.103, .57, L(.57)]], .021, { sides: 9, ends: false });
    K.block(near ? BLACK : STEEL, [.045, .1, .065], [.103, .31, axF[1] + .01], [-.44, 0, 0], .3);
    if (near) K.block(GLOSS, [.045, .11, .06], [.086, .375, axF[1] + .125], [.75, 0, 0], .25).pipe(BLACK, [[.1, .43, axF[1] + .13], [.125, .56, -.56], [.12, .68, -.53]], .005, { sides: 4, steps: 5, ends: false });
  });
  K.guard(PAINT, axF, .328, .072, .055, -.62, 1.35, { steps: 11, taper: .3 }).part();

  // Behind: a red strip in the tail, the plate on its arm.
  const [, ty, tz] = B.lamps.tail;
  K.lamp(5, [0, ty + .012, tz - .02], [0, -.35, 1], .055, .014, 1, { round: false });
  if (level) { K.pipe(BLACK, [[0, .905, .82], [0, .80, .90], [0, .70, .955]], .018, { sides: 5, steps: 4, flat: 2.4 }); plate(K, [0, .70, .975], -.42); }
  both(() => {
    if (near) K.pipe(BLACK, [[.015, .765, .90], [.11, .745, .895]], .006, { sides: 5 });
    K.hull(AMBER, [[.87, .74, .02, .01, .01, 2.4, .14], [.9, .74, .03, .014, .014, 2.4, .14], [.92, .74, .018, .01, .01, 2.4, .14]], { sides: 7, steps: 2 });
  });
}

export function standard(K, B, tags) {
  const { near, level } = K, L = (y) => legZ(B, y), ax = [B.rear[0], B.wheelbase / 2], axF = [B.front[0], -B.wheelbase / 2], both = (fn) => K.both(fn);
  // Tank with knee pads and a white panel, the flat two-man seat with its chrome strip.
  K.hull(PAINT, [[-.355, .80, .04, .03, .05, 2.2], [-.33, .805, .10, .055, .07, 2.4], [-.22, .812, .138, .075, .085, 2.6], [-.06, .805, .135, .07, .085, 2.6], [.04, .79, .10, .05, .07, 2.5], [.075, .78, .06, .025, .045, 2.2]], { sides: 16, steps: 10 });
  if (level) both(() => {
    K.panel(WHITE, [[-.31, .845], [-.19, .872], [-.05, .862], [.02, .835], [-.05, .826], [-.2, .832]], (z, y) => .1385 - .5 * Math.abs(z + .14) ** 2.2 - 6 * Math.max(0, y - .845) ** 2 + .0035, .001, 1, null);
    if (near) K.panel(RUBBER, [[-.14, .815], [-.02, .81], [.03, .79], [.0, .755], [-.12, .755]], (z) => .1425 - .45 * Math.abs(z + .14) ** 2, .006, 1, null);
  });
  if (near) K.turn(CHROME, [0, .884, -.2], [0, 1, 0], [[0, .036], [.012, .035], [.017, .026], [.018, 0]], 14);
  K.hull(SEAT, [[.045, .752, .07, .018, .04, 2.6], [.08, .755, .115, .022, .05, 3], [.30, .757, .13, .022, .052, 3.4], [.52, .765, .125, .022, .05, 3.4], [.655, .775, .10, .02, .045, 3], [.68, .775, .06, .012, .03, 2.6]], { sides: 12, steps: 8 });
  if (near) both(() => { K.pipe(CHROME, [[.118, .722, .08], [.133, .72, .3], [.128, .728, .52], [.1, .74, .66]], .005, { sides: 4, steps: 5 }); }).pipe(CHROME, [[-.12, .74, .56], [-.13, .80, .66], [0, .82, .70], [.13, .80, .66], [.12, .74, .56]], .009, { sides: 6, steps: 9 }); // grab rail
  both(() => K.panel(PAINT, [[.085, .66], [.25, .67], [.29, .60], [.25, .50], [.14, .49], [.085, .55]], (z, y) => .135 - 1.2 * (y - .585) ** 2 - .6 * Math.max(0, z - .2) ** 1.5, .02, 1, null));

  // Frame: one downtube splitting under the engine, rails to the shocks.
  K.pipe(GLOSS, [[0, .77, axisZ(B, .77)], [0, .93, axisZ(B, .93)]], .031, { sides: 9 });
  K.pipe(GLOSS, [[0, .79, -.36], [0, .55, -.375], [0, .32, -.32]], .0165, { sides: 6, steps: 4 });
  both(() => {
    K.pipe(GLOSS, [[.02, .32, -.32], [.09, .245, -.22], [.1, .235, .05], [.1, .30, .17], [.095, .55, .18], [.1, .70, .22]], .013, { sides: 6, steps: 10 });
    K.pipe(GLOSS, [[.05, .73, -.1], [.1, .715, .2], [.115, .70, .52], [.1, .71, .72]], .012, { sides: 5, steps: 5 });
  });
  // Engine: an upright twin leaning a touch forward, finned, with round side covers.
  both(() => K.panel(ALLOY, [[-.25, .30], [-.265, .38], [-.2, .455], [-.02, .455], [.1, .43], [.145, .36], [.12, .275], [-.05, .235], [-.2, .245]], .115, .115, 0, null));
  const tilt = .12, E = (t, x = 0) => [x, .44 + Math.cos(tilt) * t, -.115 - Math.sin(tilt) * t], T = [tilt * -1, 0, 0];
  K.block(near ? STEEL : ALLOY, [.2, .15, .14], E(.075), T, 0);
  if (near) for (let i = 0; i < 9; i++) K.block(ALLOY, [.245, .0055, .185], E(.008 + i * .0165), T, 0);
  K.block(ALLOY, [.225, .07, .165], E(.185), T, .2);
  if (near) { for (let i = 0; i < 3; i++) K.block(ALLOY, [.25, .005, .185], E(.165 + i * .02), T, 0); both(() => K.turn(ALLOY, E(.205, .1), [1, 0, 0], [[0, .034], [.02, .034], [.024, .02], [.0245, 0]], 12)); }
  K.block(near ? ALLOY : STEEL, [.18, .035, .12], E(.235), T, .4);
  both((s) => {
    K.turn(ALLOY, [.113, .36, s > 0 ? -.08 : -.13], [1, 0, 0], [[0, .092], [.035, .09], [.048, .072], [.052, 0]], 16);
    if (near) K.turn(ALLOY, [.113, .36, .065], [1, 0, 0], [[0, .068], [.028, .066], [.036, .05], [.038, 0]], 12);
    if (!level) return;
    K.pipe(BLACK, [[.055, .62, -.03], [.06, .625, .03]], .024, { sides: 7 }).turn(GREY, [.06, .625, .02], [0, .02, 1], [[0, .03], [.055, .03], [.06, .045], [.13, .045], [.135, 0]], 9); // carburettor and its filter
    // A chrome pipe and silencer on each side.
    K.pipe(CHROME, [[.06, .605, -.215], [.075, .60, -.295], [.1, .50, -.36], [.125, .34, -.335], [.14, .27, -.23], [.15, .255, -.05], [.165, .258, .15]], .0195, { sides: 8, steps: 13, ends: false });
  });
  both(() => {
    K.turn(CHROME, [.167, .258, .12], [.045, .058, 1], [[0, .0205], [.05, .024], [.17, .043], [.68, .045], [.80, .033]], 12);
    if (level) K.turn(HOLE, [.203, .3042, .92], [.045, .058, 1], [[0, .033], [-.05, 0]], 12);
    // Shock absorbers: a chrome top over the spring.
    if (!level) { K.pipe(BLACK, [[.125, .70, .50], [.125, .36, .62]], .026, { sides: 6 }); return; }
    const from = [.125, .355, .625], aim = [0, .935, -.355], coil = [];
    for (let i = 0; i <= (near ? 14 : 1); i++) coil.push([.04 + i * (near ? .0125 : .175), near && i % 2 ? .0275 : .021]);
    K.turn(CHROME, from, aim, coil, near ? 10 : 6).turn(CHROME, from, aim, [[.2, .024], [.21, .033], [.35, .033], [.365, .015]], 10).turn(BLACK, from, aim, [[-.01, .02], [.045, .03], [.05, 0]], 8);
  });
  if (near) both((s) => { if (s < 0) K.panel(ALLOY, [[.02, .28], [.0, .40], [.04, .44], [.12, .43], [.15, .36], [.12, .275]], .125, .012, 0, null); });

  // Fenders, swingarm, chain and its guard, pegs, stands.
  K.guard(CHROME, ax, .355, .058, .045, -.75, 1.75, { steps: 13, taper: .15 });
  K.part(tags.swing).both(() => {
    K.pipe(GLOSS, [[.09, .36, .15], [.11, .345, .4], [.105, .318, .665]], [.018, .017, .015], { sides: 6, steps: 3 });
    if (near) K.turn(CHROME, [.108, .3165, .66], [1, 0, 0], [[0, .017], [.02, .016], [.022, 0]], 7);
  });
  K.part();
  if (level) chain(K, B, tags);
  if (level) K.part(tags.swing).block(CHROME, [.022, .035, .42], [-.075, .435, .41], [.06, 0, 0], .2).part();
  if (level) both((s) => {
    const [x, y, z] = B.peg;
    K.pipe(STEEL, [[.1, y - .02, z], [x - .055, y - .014, z]], .011, { sides: 5 }).turn(RUBBER, [x - .06, y - .014, z], [1, 0, 0], [[0, .017], [.1, .017], [.104, .012], [.105, 0]], 8);
    if (!near) return;
    K.turn(RUBBER, [B.rest[0] - .05, B.rest[1] - .014, B.rest[2]], [1, 0, 0], [[0, .015], [.09, .015], [.091, 0]], 7).pipe(STEEL, [[.1, .37, .30], [B.rest[0] - .05, B.rest[1] - .014, B.rest[2]]], .009, { sides: 5 });
    if (s > 0) K.pipe(CHROME, [[.16, .27, .06], [.22, .27, -.05], [.27, .325, -.12]], .007, { sides: 5, steps: 4 }).block(CHROME, [.045, .01, .045], [.27, .33, -.125], [-.3, 0, 0], .2);
    else K.pipe(CHROME, [[.17, .34, .0], [.2, .33, -.1]], .006, { sides: 5 }).turn(RUBBER, [.2, .33, -.105], [1, 0, 0], [[0, .01], [.06, .01], [.061, 0]], 7);
  });
  if (level) K.part(tags.stand).pipe(GLOSS, [[-.12, .27, .05], [-.175, .14, .06], [-.225, .02, .07]], .01, { sides: 6 }).block(GLOSS, [.045, .009, .045], [-.232, .012, .072], [0, 0, .18]).part();

  // The steering: chrome lamp and dials, painted ears, rubber gaiters, wide bars.
  K.part(tags.steer);
  for (const y of [.75, .935]) K.block(near ? ALLOY : STEEL, [.225, .028, .07], [0, y, L(y) + .025], [-.1, 0, 0], .3);
  const [, hy, hz] = B.lamps.head;
  K.turn(PAINT, [0, hy, hz + .125], [0, 0, -1], [[-.005, 0], [0, .035], [.03, .068], [.075, .085], [.115, .089]], 16);
  K.turn(CHROME, [0, hy, hz + .015], [0, 0, -1], [[0, .092], [.012, .093], [.018, .087], [.012, .082]], 16);
  K.lamp(4, [0, hy, hz], [0, 0, -1], .083, .083, 4);
  both(() => {
    K.pipe(PAINT, [[.093, .74, L(.74)], [.093, .925, L(.925)]], .0275, { sides: 9 });
    if (near) K.pipe(BLACK, [[.093, .60, L(.60)], [.093, .74, L(.74)]], .0265, { sides: 8 });
    if (near) K.pipe(BLACK, [[.1, .86, -.40], [.19, .86, -.40]], .007, { sides: 5 });
    K.turn(AMBER, [.2, .86, -.40], [0, 0, -1], [[-.028, 0], [-.022, .022], [0, .03], [.01, .028], [.018, 0]], 9);
    if (near) { K.turn(BLACK, [.052, .985, -.355], [0, .82, .57], [[-.04, .03], [0, .036], [.006, .036]], 12).turn(WHITE, [.052, .985, -.355], [0, .82, .57], [[.004, .031], [.0045, 0]], 12).turn(CHROME, [.052, .985, -.355], [0, .82, .57], [[.004, .037], [.009, .035], [.006, .031]], 12); }
    const bar = [[0, .985, -.32], [.07, .985, -.32], [.15, 1.02, -.295], [.22, 1.03, -.24], [.37, 1.018, -.145]];
    K.pipe(CHROME, bar, .011, { sides: 7, steps: 8, ends: false });
    const g = B.grip, a = B.gripAim;
    K.turn(RUBBER, [g[0] - a[0] * .062, g[1] - a[1] * .062, g[2] - a[2] * .062], a, level ? [[0, .021], [.004, .0165], [.12, .0165], [.126, .019], [.129, 0]] : [[0, .018], [.129, .018]], 9);
    if (!near) return;
    K.block(ALLOY, [.04, .032, .035], [.245, 1.028, -.222], [0, .45, 0], .25);
    K.pipe(ALLOY, [[.23, 1.022, -.262], [.29, 1.015, -.262], [.385, 1.0, -.205]], [.007, .006, .005], { sides: 5, steps: 4 });
    K.pipe(CHROME, [[.225, 1.03, -.245], [.255, 1.10, -.265], [.285, 1.135, -.27]], .005, { sides: 5, steps: 3 });
    K.turn(CHROME, [.295, 1.145, -.27], [.1, .05, -1], [[-.004, .048], [.01, .045], [.022, .028], [.025, 0]], 13).turn(MIRROR, [.295, 1.145, -.27], [-.1, -.05, 1], [[.0035, .0475], [.004, 0]], 13);
    K.pipe(BLACK, [[.23, 1.02, -.26], [.17, .99, -.38], [.08, .85, -.43], [.07, .7, -.38]], .0045, { sides: 4, steps: 7, ends: false });
  });
  K.part(tags.slide).both(() => {
    K.pipe(near ? ALLOY : CHROME, [[.093, .29, L(.29) - .006], [.093, .53, L(.53)]], [.025, .022], { sides: 9 });
    if (level) K.pipe(CHROME, [[.093, .52, L(.52)], [.093, .64, L(.64)]], .016, { sides: 7, ends: false });
    if (near) K.pipe(CHROME, [[.09, .33, axF[1] + .02], [.07, .56, axF[1] + .19], [.045, .615, axF[1] + .13]], .005, { sides: 4, steps: 4 });
  });
  K.guard(CHROME, axF, .335, .05, .04, -.55, 1.75, { steps: 12, taper: .2 }).part();

  const [, ty, tz] = B.lamps.tail;
  K.hull(CHROME, [[tz - .09, ty + .02, .03, .02, .02, 2.6], [tz - .035, ty, .045, .04, .04, 2.8], [tz - .006, ty, .044, .038, .038, 2.8]], { sides: 12, steps: 3 });
  K.lamp(5, [0, ty, tz - .005], [0, .05, 1], .04, .034, 0);
  K.pipe(CHROME, [[0, .585, .87], [0, .635, .895], [0, ty, tz - .06]], [.03, .024, .024], { sides: 7, steps: 3, flat: 1.4 }); // its bracket on the fender
  both(() => {
    if (near) K.pipe(CHROME, [[.02, .665, .885], [.165, .675, .87]], .007, { sides: 5 });
    K.turn(AMBER, [.17, .675, .87], [0, 0, 1], [[-.028, 0], [-.022, .022], [0, .03], [.01, .028], [.018, 0]], 9);
  });
  if (level) plate(K, [0, .565, .995], -.3);
}
