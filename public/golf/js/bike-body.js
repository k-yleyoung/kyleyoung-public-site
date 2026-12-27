// The bodies of the motorcycles and bicycles, drawn from the measurements in bike-designs.js with bike-kit.js.
// A near body and a plain far one come from the same calls. Parts that move are tagged for vehicle-paint.js: 10 turns
// with the bars, 11 also slides with the fork, 12 swings with the rear wheel, 13 is the stand, 14 and 15 the chain's runs;
// 16 turns with a bicycle's cranks, 17 is a pedal on them, 18 and 19 the runs of its chain.
import { BIKES, axisZ, legZ } from './bike-designs.js';
import { Kit, MAT } from './bike-kit.js';
import { LINK, chain, plate } from './bike-parts.js';
import { sportbike, standard } from './bike-body-road.js';
import { bicycle, mountainbike } from './bike-body-pedal.js';

const { PAINT, CHROME, ALLOY, STEEL, GOLD, HEAT, GLOSS, ENAMEL, WHITE, BLACK, GREY, RUBBER, SEAT, SPRING, AMBER, MIRROR, HOLE } = MAT;
export { LINK };

function cruiser(K, B, tags) {
  const { near, level } = K, L = (y) => legZ(B, y), ax = [B.rear[0], B.wheelbase / 2], axF = [B.front[0], -B.wheelbase / 2];
  // Tank: two halves over the backbone with a chrome console along the top.
  K.hull(PAINT, [[-.53, .905, .035, .03, .03, 2], [-.505, .902, .1, .06, .055, 2.2], [-.42, .895, .165, .094, .08, 2.4], [-.29, .885, .187, .105, .085, 2.5], [-.15, .868, .168, .095, .08, 2.4], [-.02, .842, .118, .068, .062, 2.2], [.06, .818, .066, .038, .045, 2], [.095, .806, .012, .008, .01, 2]], { sides: 16, steps: 12 });
  if (level) K.hull(CHROME, [[-.45, .975, .028, .012, .02, 2.4], [-.36, .988, .047, .014, .02, 2.6], [-.24, .982, .045, .014, .02, 2.6], [-.1, .948, .033, .012, .02, 2.4], [.03, .885, .018, .01, .02, 2]], { sides: 8, steps: 7 });
  if (near) {
    K.turn(CHROME, [0, .985, -.315], [0, .94, .34], [[0, .058], [.018, .058], [.022, .053], [.019, .05]], 18);
    K.turn(BLACK, [0, .985, -.315], [0, .94, .34], [[.017, .05], [.0175, 0]], 16);
    K.turn(WHITE, [0, .9855, -.3148], [0, .94, .34], [[.0175, .043], [.0177, .036]], 16); // the dial's ring
    K.both(() => { K.turn(CHROME, [.095, .966, -.27], [.42, .9, 0], [[0, .034], [.012, .034], [.017, .028], [.018, 0]], 14); }); // caps
    // A two-tone panel on each flank with the maker's badge.
    K.both(() => K.panel(CHROME, [[-.37, .905], [-.33, .92], [-.27, .92], [-.23, .905], [-.27, .89], [-.33, .89]], .1885, .003, 0, null));
  }
  // Seat: a scooped saddle and a raised pillion, on the fender's rails.
  K.hull(SEAT, [[-.045, .81, .05, .02, .07, 2.4], [.0, .79, .088, .028, .08, 2.5], [.06, .75, .125, .026, .08, 2.6], [.16, .715, .172, .012, .085, 2.8], [.29, .72, .182, .015, .09, 2.8], [.385, .765, .165, .04, .11, 2.6], [.45, .80, .135, .034, .1, 2.6], [.6, .805, .128, .028, .08, 2.6], [.74, .80, .105, .02, .06, 2.4], [.79, .79, .06, .01, .03, 2]], { sides: 12, steps: 14 });
  if (near) K.both(() => K.pipe(BLACK, [[.176, .716, .16], [.186, .72, .28], [.166, .76, .385], [.137, .79, .46], [.131, .795, .6], [.107, .793, .735]], .0035, { sides: 3, steps: 7, ends: false })); // piping
  // Fenders. The front one rides on the sliders and turns with them.
  K.part(tags.slide).guard(PAINT, axF, .372, .092, .085, -.72, 1.95, { steps: 15, taper: .25 });
  if (near) K.pipe(CHROME, [-.55, -.3, 0, .3, .5].map((a) => [0, B.front[0] + .375 * Math.cos(a), axF[1] + .375 * Math.sin(a)]), .006, { sides: 4, steps: 6 });
  K.part().guard(PAINT, ax, .412, .118, .1, -.42, 1.93, { steps: 14, taper: .12 });
  if (level) K.both(() => {
    K.pipe(CHROME, [[.116, .69, .38], [.124, .705, .6], [.122, .69, .85], [.116, .665, 1.02]], [.014, .017, .015, .01], { sides: 5, steps: 5, flat: .5 }); // fender strut
    K.panel(GLOSS, [[.135, .70], [.40, .715], [.44, .60], [.40, .50], [.2, .485], [.15, .53]], (z, y) => .128 - .9 * (y - .6) ** 2, .02, 1, null); // side cover
  });

  // Engine: a 45 degree twin, its crankcase, gearbox and round air cleaner.
  const crank = [0, .37, -.1], twin = [[-.3827, 1], [.3827, -1]];
  K.both(() => K.panel(ENAMEL, [[-.265, .30], [-.27, .40], [-.215, .485], [.01, .50], [.1, .47], [.34, .47], [.38, .40], [.36, .24], [.26, .20], [-.19, .20]], .098, .098, 0, null));
  for (const [lean] of twin) {
    const dir = [0, .9239, lean], fins = [];
    if (near) for (let i = 0; i < 9; i++) fins.push([.122 + i * .0235, .068], [.134 + i * .0235, .087]); else fins.push([.12, .084], [.33, .084]);
    K.turn(ENAMEL, crank, dir, fins, 12);
    const c = Math.atan2(lean, .9239), at = (t, x = 0) => [x, crank[1] + dir[1] * t, crank[2] + dir[2] * t];
    K.block(ENAMEL, [.168, .062, .158], at(.362), [c, 0, 0], .2);
    K.block(CHROME, [.16, .034, .15], at(.41), [c, 0, 0], .3); // the rocker cover, in two steps
    if (near) {
      K.block(CHROME, [.128, .03, .118], at(.438), [c, 0, 0], .45);
      for (let i = 0; i < 3; i++) K.block(ALLOY, [.182, .005, .17], at(.342 + i * .018), [c, 0, 0], 0);
      // Pushrod tubes on the right, a pair to each cylinder.
      for (const o of [-.018, .018]) K.pipe(CHROME, [[.108, .425, crank[2] + lean * .16 + o * 1.4], [.09, crank[1] + dir[1] * .345, crank[2] + dir[2] * .345 + o * 2]], .0085, { sides: 5, ends: false });
      K.pipe(BLACK, [at(.36, -.08), at(.385, -.135), [-.12, .80, crank[2] + lean * .5 + .05]], .005, { sides: 4, steps: 3 }); // plug lead
    }
  }
  K.turn(CHROME, [.105, .632, -.1], [1, 0, 0], [[-.06, .05], [.02, .05], [.022, .1], [.1, .1], [.112, .094], [.114, .076]], 18);
  K.turn(GLOSS, [.105, .632, -.1], [1, 0, 0], [[.114, .076], [.109, .07], [.112, 0]], 16);
  if (near) K.turn(CHROME, [.105, .632, -.1], [1, 0, 0], [[.112, .03], [.118, .028], [.119, 0]], 10);
  // Right: timing cover and gearbox. Left: the long primary case.
  K.turn(CHROME, [.098, .37, -.105], [1, 0, 0], [[0, .094], [.035, .092], [.052, .08], [.058, .05], [.075, .045], [.078, 0]], 16);
  if (near) { K.turn(CHROME, [.098, .355, .24], [1, 0, 0], [[0, .072], [.03, .07], [.042, .055], [.044, 0]], 12); K.turn(ALLOY, [.1, .27, -.23], [0, -.3, -1], [[0, .036], [.07, .036], [.074, .03], [.075, 0]], 10); } // gearbox end, oil filter
  const primary = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * (.5 + i / 10); primary.push([-.115 + .104 * Math.cos(a), .368 + .104 * Math.sin(a)]); } for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.5 + i / 10); primary.push([.205 + .122 * Math.cos(a), .362 + .122 * Math.sin(a)]); }
  const outline = near ? primary : primary.filter((_, i) => i % 3 === 0);
  K.flip = -1;
  K.panel(CHROME, outline, .2, .1, 0, null);
  if (level) K.panel(CHROME, outline.map(([z, y]) => [.045 + (z - .045) * .9, .365 + (y - .365) * .86]), .212, .012, 0, null);
  K.turn(near ? CHROME : BLACK, [.21, .362, .205], [1, 0, 0], [[0, .078], [.01, .076], [.014, .066], [.0145, 0]], 16);
  if (near) for (let i = 0; i < 5; i++) K.turn(STEEL, [.224, .362 + .069 * Math.cos(i * 1.2566), .205 + .069 * Math.sin(i * 1.2566)], [1, 0, 0], [[0, .005], [.0012, 0]], 5);
  K.flip = 1;

  // Exhaust: a pipe from each head on the right, crossing over to a long silencer on both sides.
  K.pipe(CHROME, [[.05, .69, -.315], [.115, .68, -.375], [.158, .6, -.40], [.168, .45, -.39], [.182, .33, -.30], [.198, .292, -.14], [.222, .29, .06], [.24, .29, .26]], .0235, { sides: 8, steps: 15, ends: false });
  K.pipe(CHROME, [[.05, .68, .13], [.12, .655, .16], [.165, .57, .15], [.186, .44, .1], [.2, .335, .12], [.222, .296, .22], [.24, .29, .3]], .0235, { sides: 8, steps: 11, ends: false });
  K.both(() => {
    K.turn(CHROME, [.243, .29, .22], [0, .012, 1], [[0, .026], [.05, .03], [.13, .051], [.84, .053], [.955, .046]], 14);
    if (level) K.turn(HOLE, [.243, .301, 1.17], [0, .012, 1], [[0, .046], [-.05, 0]], 14);
  });
  if (near) K.pipe(HEAT, [[-.05, .30, .16], [-.2, .29, .2], [-.243, .29, .25]], .022, { sides: 7, steps: 4, ends: false });

  // Frame: twin downtubes under the engine, and the swingarm behind.
  K.both(() => K.pipe(GLOSS, [[.03, .84, axisZ(B, .84) + .02], [.07, .60, -.47], [.1, .32, -.36], [.112, .185, -.24], [.118, .175, .05], [.12, .2, .33], [.115, .36, .36], [.1, .6, .27]], .0165, { sides: 6, steps: 12 }));
  K.pipe(GLOSS, [[0, .795, axisZ(B, .795) + .005], [0, .97, axisZ(B, .97) + .005]], .037, { sides: 10 });
  K.part(tags.swing).both(() => {
    K.pipe(GLOSS, [[.105, .35, .34], [.135, .335, .55], [.14, .325, .8125]], [.03, .025, .022], { sides: 7, steps: 4 });
    if (near) K.turn(CHROME, [.14, .325, .8125], [1, 0, 0], [[0, .024], [.03, .022], [.034, .014], [.035, 0]], 10);
  }).part();
  // Boards for the feet, the crash bar, brake and shift pedals.
  K.both((s) => {
    K.block(RUBBER, [.105, .02, .315], [B.peg[0], B.peg[1] - .012, B.peg[2] - .02], [.06, 0, 0], .3);
    if (level) K.block(CHROME, [.112, .008, .325], [B.peg[0], B.peg[1] - .026, B.peg[2] - .02], [.06, 0, 0], 0);
    if (!near) return;
    K.block(RUBBER, [.09, .016, .2], [B.rest[0], B.rest[1] - .01, B.rest[2]], [0, 0, 0], .3);
    K.pipe(CHROME, [[.12, .2, -.2], [.2, .27, -.2], [.27, .3, -.2]], .01, { sides: 6, ends: false });
    K.pipe(CHROME, [[.12, .38, .33], [.2, .41, .3], [.27, .42, .3]], .009, { sides: 5, ends: false });
    K.pipe(CHROME, [[.05, .61, -.49], [.2, .605, -.52], [.335, .57, -.52], [.385, .45, -.50], [.35, .30, -.46], [.2, .215, -.38], [.1, .19, -.27]], .0155, { sides: 7, steps: 15, ends: false });
    if (s > 0) K.pipe(CHROME, [[.2, .3, -.16], [.24, .33, -.3], [.27, .385, -.41]], .007, { sides: 5, steps: 4 }).block(RUBBER, [.06, .012, .05], [.285, .39, -.42], [-.4, 0, 0], .3);
    else { K.pipe(CHROME, [[.245, .37, -.44], [.24, .375, -.3], [.245, .39, -.1]], .007, { sides: 5, steps: 4 }); for (const z of [-.44, -.1]) K.turn(RUBBER, [.23, z < -.3 ? .378 : .398, z], [1, 0, 0], [[0, .011], [.06, .011], [.061, 0]], 7); }
  });
  // Hard bags behind the saddle, lid over box, with a chrome latch.
  K.both(() => {
    K.hull(PAINT, [[.50, .515, .02, .05, .05, 3, .345], [.515, .52, .085, .095, .125, 4, .345], [.58, .52, .108, .1, .155, 5, .352], [.85, .52, .112, .1, .165, 5, .355], [1.1, .52, .105, .1, .15, 5, .352], [1.165, .52, .08, .095, .12, 4, .345], [1.175, .52, .03, .06, .06, 3, .345]], { sides: 12, steps: 9 });
    if (level) K.hull(PAINT, [[.50, .64, .02, .012, .012, 3, .345], [.515, .635, .09, .035, .01, 4, .345], [.58, .633, .113, .052, .008, 4, .352], [.85, .633, .117, .058, .008, 4, .355], [1.1, .633, .11, .052, .008, 4, .352], [1.165, .635, .085, .034, .01, 4, .345], [1.175, .64, .03, .012, .012, 3, .345]], { sides: 10, steps: 8 });
    if (near) { K.block(CHROME, [.01, .07, .035], [.468, .61, .85]); K.pipe(CHROME, [[.2, .36, .5], [.33, .36, .485], [.462, .42, .5], [.47, .5, .52]], .009, { sides: 5, steps: 6 }); }
  });

  // Everything on the steering: nacelle, covered fork tubes, bars.
  K.part(tags.steer);
  const lampZ = B.lamps.head[2];
  K.hull(CHROME, [[lampZ + .012, .90, .101, .101, .101, 2], [-.70, .902, .109, .108, .107, 2], [-.65, .908, .119, .104, .108, 2.2], [-.59, .92, .131, .09, .11, 2.6], [-.53, .937, .13, .064, .1, 2.8], [-.485, .952, .112, .036, .075, 2.8]], { sides: 16, steps: 7 });
  K.turn(CHROME, [0, .90, lampZ + .02], [0, 0, -1], [[0, .103], [.022, .102], [.028, .096], [.02, .091]], 18);
  K.lamp(4, [0, .90, lampZ - .001], [0, .02, -1], .091, .091, 4);
  K.both(() => {
    K.pipe(CHROME, [[.118, .53, L(.53)], [.118, .84, L(.84)]], .033, { sides: 10 });
    if (near) { // spot lamps and indicators on a bar below the headlamp
      K.pipe(CHROME, [[.1, .835, -.6], [.18, .825, -.62], [.275, .83, -.6]], .011, { sides: 5, steps: 3 });
      K.turn(CHROME, [.187, .848, -.585], [0, 0, -1], [[-.05, 0], [-.045, .03], [-.02, .052], [.05, .06], [.058, .056]], 14);
      K.lamp(4, [.187, .848, -.641], [0, 0, -1], .056, .056, 4);
    }
    if (level) K.turn(CHROME, [.275, .83, -.595], [0, 0, -1], [[-.03, 0], [-.026, .018], [0, .031], [.04, .034]], 10);
    K.turn(AMBER, [.275, .83, -.635], [0, 0, -1], [[0, .033], [.01, .026], [.015, 0]], 10);
  });
  const bar = [[0, 1.035, -.485], [.09, 1.035, -.485], [.18, 1.07, -.462], [.29, 1.125, -.385], [.355, 1.128, -.30], [.385, 1.112, -.235], [.418, 1.093, -.125]];
  K.both((s) => {
    K.pipe(CHROME, bar, .0127, { sides: 7, steps: 12, ends: false });
    const a = B.gripAim, g = B.grip;
    K.turn(RUBBER, [g[0] - a[0] * .065, g[1] - a[1] * .065, g[2] - a[2] * .065], a, level ? [[0, .02], [.004, .0185], [.122, .0185], [.13, .0205], [.133, .012]] : [[0, .019], [.133, .019]], 9);
    if (!near) return;
    K.turn(CHROME, [g[0] + a[0] * .066, g[1] + a[1] * .066, g[2] + a[2] * .066], a, [[0, .02], [.008, .02], [.012, 0]], 9);
    K.block(CHROME, [.05, .05, .07], [.373, 1.118, -.275], [0, -.4, 0], .25); // switches
    K.turn(CHROME, [.355, 1.15, -.31], [0, 1, 0], [[-.02, .03], [.014, .03], [.017, 0]], 9);
    K.pipe(CHROME, [[.36, 1.115, -.32], [.43, 1.1, -.29], [.462, 1.085, -.17]], [.008, .007, .006], { sides: 5, steps: 5 }); // lever
    K.pipe(CHROME, [[.36, 1.15, -.31], [.385, 1.215, -.325], [.405, 1.245, -.33]], .006, { sides: 5, steps: 3 });
    K.turn(CHROME, [.415, 1.245, -.33], [.12, .02, -1], [[-.004, .05], [.012, .046], [.024, .03], [.027, 0]], 14);
    K.turn(MIRROR, [.415, 1.245, -.33], [-.12, -.02, 1], [[.0035, .0495], [.004, 0]], 14);
    K.pipe(BLACK, [[.35, 1.12, -.33], [.26, 1.09, -.44], [.13, .99, -.52], [.1, .9, -.5]], .0055, { sides: 5, steps: 7, ends: false }); // cable
    K.block(CHROME, [.035, .075, .04], [.055, 1.0, -.487], [.2, 0, 0], .2); // riser
  });
  // Sliders and the front brakes move with the wheel.
  if (level) K.part(tags.slide).both(() => {
    K.pipe(near ? ALLOY : CHROME, [[.118, .275, L(.275) - .004], [.118, .56, L(.56)]], [.03, .027], { sides: 10 });
    if (!near) return;
    K.block(ALLOY, [.045, .07, .06], [.118, .325, axF[1]], [], .3);
    K.block(GLOSS, [.05, .1, .075], [.1, .39, axF[1] + .12], [.6, 0, 0], .25);
    K.pipe(BLACK, [[.11, .44, axF[1] + .13], [.13, .56, -.66], [.1, .72, -.6]], .005, { sides: 4, steps: 5, ends: false });
  });
  K.part();

  // Behind: the lamp, plate and indicators.
  const [, ty, tz] = B.lamps.tail;
  K.hull(CHROME, [[tz - .06, ty, .05, .05, .045, 3], [tz - .005, ty, .062, .037, .037, 3]], { sides: 14, steps: 2 });
  K.lamp(5, [0, ty, tz - .003], [0, .1, 1], .058, .034, 0, { round: false });
  if (level) K.pipe(CHROME, [[-.15, ty, tz - .05], [.15, ty, tz - .05]], .011, { sides: 5, ends: false });
  K.both(() => {
    if (level) K.turn(CHROME, [.155, ty, tz - .06], [0, 0, 1], [[-.03, 0], [-.026, .018], [0, .031], [.035, .034]], 10);
    K.turn(AMBER, [.155, ty, tz - .025], [0, 0, 1], [[0, .033], [.01, .026], [.015, 0]], 10);
  });
  if (level) plate(K, [0, .53, 1.225], -.12);
  // The stand: a leg with a foot, folded back along the frame.
  if (level) K.part(tags.stand).pipe(GLOSS, [[-.13, .25, -.1], [-.21, .13, -.105], [-.262, .02, -.115]], .0105, { sides: 6 }).block(GLOSS, [.05, .008, .05], [-.268, .012, -.12], [0, 0, .17]).part();
}

function dirtbike(K, B, tags) {
  const { near, level } = K, L = (y) => legZ(B, y), axF = [B.front[0], -B.wheelbase / 2], both = (fn) => K.both(fn);
  // Frame: aluminium spars from the steering head to the swingarm pivot, a cradle and the subframe.
  both(() => {
    K.pipe(ALLOY, [[.03, .935, -.345], [.085, .875, -.24], [.105, .75, -.06], [.108, .60, .09], [.1, .47, .14], [.09, .38, .15]], [.036, .04, .038, .036, .04, .03], { sides: 8, steps: 9, flat: .5 });
    if (!level) return;
    K.pipe(ALLOY, [[.02, .86, -.36], [.03, .62, -.36], [.07, .36, -.27], [.08, .285, -.14], [.085, .29, .08], [.09, .38, .15]], .015, { sides: 6, steps: 9, flat: .8 });
    K.pipe(ALLOY, [[.07, .87, -.05], [.075, .855, .2], [.06, .885, .62]], .0105, { sides: 5, steps: 5 });
    K.pipe(ALLOY, [[.09, .56, .12], [.085, .72, .34], [.062, .87, .56]], .0105, { sides: 5, steps: 4 });
  });
  K.pipe(ALLOY, [[0, .855, axisZ(B, .855)], [0, .985, axisZ(B, .985)]], .032, { sides: 10 });
  // Engine: a tall single leaning a little forward.
  const cases = [[-.235, .37], [-.2, .50], [-.09, .555], [.06, .545], [.13, .47], [.13, .36], [.07, .30], [-.14, .285]];
  both(() => K.panel(STEEL, cases, .092, .092, 0, null));
  K.turn(near ? ALLOY : STEEL, [.092, .425, .0], [1, 0, 0], [[0, .088], [.02, .086], [.026, .074], [.036, .072], [.038, 0]], 14);
  K.flip = -1; K.turn(near ? ALLOY : STEEL, [.09, .41, -.1], [1, 0, 0], [[0, .074], [.018, .072], [.03, .055], [.032, 0]], 14); K.flip = 1;
  const up = [0, .966, -.259], tilt = Math.atan2(-.259, .966), E = (t, x = 0) => [x, .545 + up[1] * t, -.07 + up[2] * t];
  K.block(STEEL, [.125, .12, .13], E(.045), [tilt, 0, 0], .2);
  K.block(ALLOY, [.13, .085, .15], E(.145), [tilt, 0, 0], .2);
  K.block(near ? { f: 11, c: [.16, .012, .012] } : BLACK, [.118, .045, .13], E(.21), [tilt, 0, 0], .35);
  if (near) {
    for (let i = 0; i < 4; i++) K.block(ALLOY, [.14, .005, .145], E(.0 + i * .024), [tilt, 0, 0], 0);
    K.pipe(BLACK, [[.03, .70, -.03], [.02, .73, .06], [0, .76, .14]], .026, { sides: 8, steps: 4 }); // intake
    K.hull(BLACK, [[.14, .77, .05, .05, .08, 3], [.2, .79, .085, .06, .12, 3.5], [.42, .81, .08, .05, .09, 3.5], [.5, .84, .05, .03, .04, 3]], { sides: 10, steps: 5 }); // airbox
    K.panel(ALLOY, [[-.27, .40], [-.25, .30], [-.15, .262], [.09, .268], [.13, .30], [.1, .31], [-.14, .29], [-.23, .33]], (z) => .095, .19, 0, null); // skid plate
    // The red spring behind the engine.
    const coil = []; for (let i = 0; i <= 14; i++) coil.push([.02 + i * .0145, i % 2 ? .038 : .028]);
    K.turn(SPRING, [0, .50, .215], [0, .97, -.24], coil, 10); K.turn(ALLOY, [0, .47, .222], [0, .97, -.24], [[0, .02], [.3, .02], [.31, 0]], 8);
  }
  // Tank between the shrouds, and the long flat seat running up onto it.
  K.hull(near ? BLACK : SEAT, [[-.335, .90, .04, .03, .09, 2.6], [-.3, .92, .095, .045, .13, 2.8], [-.2, .925, .115, .05, .15, 2.8], [-.08, .90, .1, .04, .12, 2.8], [.02, .87, .07, .02, .06, 2.6]], { sides: 10, steps: 5 });
  if (near) K.turn(ALLOY, [0, .965, -.235], [0, 1, .05], [[0, .034], [.016, .034], [.021, .028], [.022, 0]], 12);
  K.hull(SEAT, [[-.215, .965, .035, .012, .02, 2.6], [-.17, .955, .062, .018, .04, 2.8], [-.02, .925, .082, .018, .055, 3], [.13, .908, .1, .019, .06, 3], [.35, .912, .112, .019, .06, 3], [.6, .93, .1, .019, .05, 3], [.755, .945, .07, .012, .03, 2.6], [.775, .945, .04, .006, .015, 2.4]], { sides: 10, steps: 12 });
  // Plastics.
  const shroud = (z, y) => .118 + .075 * Math.max(0, Math.min(1, (-.06 - z) / .32)) ** .8 - .25 * Math.max(0, y - .9) ** 1.2 - .12 * Math.max(0, .74 - y);
  both(() => {
    K.panel(PAINT, [[-.47, .875], [-.44, .945], [-.34, .975], [-.2, .965], [-.05, .925], [.06, .87], [.03, .845], [-.12, .815], [-.22, .72], [-.33, .60], [-.40, .635], [-.45, .75]], shroud, .004, 2, BLACK);
    if (level) K.panel(WHITE, [[-.36, .80], [-.33, .86], [-.18, .885], [-.05, .872], [-.13, .838], [-.24, .775], [-.32, .70]], (z, y) => shroud(z, y) + .0015, .001, 1, null);
    K.block(near ? STEEL : BLACK, [.04, .235, .115], [.108, .745, -.335], [.12, -.15, 0], .1); // radiator
    if (near) for (let i = 0; i < 5; i++) K.block(BLACK, [.046, .006, .125], [.112, .665 + i * .04, -.338 + i * .004], [.35, -.15, 0], 0);
    K.panel(PAINT, [[.10, .855], [.36, .885], [.60, .905], [.63, .885], [.52, .80], [.40, .70], [.24, .665], [.14, .72]], (z, y) => .125 + .02 * Math.sin((z - .1) * 5) - .28 * Math.max(0, y - .84), .004, 2, BLACK);
    if (level) K.panel(WHITE, [[.2, .82], [.36, .85], [.5, .86], [.42, .765], [.3, .715], [.2, .735]], (z, y) => .1268 + .02 * Math.sin((z - .1) * 5) - .28 * Math.max(0, y - .84), .001, 1, null); // number panel
  });
  const fender = (st, sides) => K.hull(PAINT, st, { sides, steps: 9 });
  fender([[.5, .895, .085, .012, .03, 3], [.62, .895, .1, .016, .028, 3], [.8, .925, .095, .018, .022, 3], [.98, .965, .075, .014, .012, 3], [1.09, .985, .045, .006, .006, 2.5], [1.105, .987, .02, .003, .003, 2]], 12);
  // Exhaust on the right, up and over to the silencer under the side panel.
  K.pipe(HEAT, [[.02, .70, -.185], [.045, .69, -.26], [.085, .60, -.325], [.125, .49, -.29], [.142, .465, -.14], [.138, .52, .04], [.122, .64, .17], [.12, .74, .28], [.13, .785, .38]], .0205, { sides: 8, steps: 17, ends: false });
  K.pipe(near ? ALLOY : STEEL, [[.13, .775, .36], [.137, .79, .42], [.15, .83, .62], [.155, .862, .80]], [.024, .05, .052, .045], { sides: 11, steps: 6 });
  K.pipe(BLACK, [[.155, .862, .80], [.156, .872, .85], [.156, .878, .88]], [.046, .036, .026], { sides: 11, ends: 'open' });
  // Swingarm, chain, stand, pegs.
  K.part(tags.swing).both(() => {
    K.pipe(ALLOY, [[.085, .47, .14], [.088, .455, .25], [.095, .40, .5], [.092, .33, .74]], [.04, .042, .034, .026], { sides: 7, steps: 5, flat: .5 });
    K.block(ALLOY, [.022, .055, .1], [.092, .325, .765], [.12, 0, 0], .25);
    if (near) K.turn(STEEL, [.103, .325, .75], [1, 0, 0], [[0, .017], [.012, .017], [.014, 0]], 6);
  });
  if (near) K.block(ALLOY, [.17, .07, .05], [0, .455, .23], [], .2).block(BLACK, [.03, .05, .11], [-.082, .30, .60], [], .2).pipe(BLACK, [[-.085, .49, .16], [-.087, .47, .4]], .008, { sides: 4 });
  K.part();
  if (level) chain(K, B, tags);
  if (near) { K.flip = -1; K.panel(BLACK, [[.0, .40], [-.01, .47], [.03, .505], [.1, .50], [.12, .455], [.1, .40], [.05, .385]], .098, .03, 0, null); K.flip = 1; } // sprocket cover
  if (level) both((s) => {
    const [x, y, z] = B.peg;
    K.pipe(STEEL, [[.09, y - .01, z], [x - .05, y - .012, z]], .012, { sides: 6 }).block(STEEL, [.09, .016, .05], [x, y - .011, z], [], .15);
    if (!near) return;
    for (let i = 0; i < 5; i++) K.block(STEEL, [.006, .008, .046], [x - .036 + i * .018, y - .001, z], [], 0); // teeth
    if (s > 0) K.pipe(ALLOY, [[.115, .37, .1], [.14, .35, -.02], [.165, .365, -.09]], .007, { sides: 5, steps: 4 }).block(ALLOY, [.035, .012, .04], [.17, .37, -.1], [], .2);
    else K.pipe(ALLOY, [[.115, .40, .02], [.13, .395, -.08], [.135, .41, -.125]], .006, { sides: 5, steps: 3 }).turn(RUBBER, [.12, .415, -.13], [1, 0, 0], [[0, .009], [.045, .009], [.046, 0]], 7);
  });
  if (level) K.part(tags.stand).pipe(ALLOY, [[-.105, .40, .15], [-.17, .21, .165], [-.225, .035, .18]], .0105, { sides: 6 }).block(ALLOY, [.05, .01, .055], [-.236, .02, .182], [0, 0, .19]).part();

  // The steering: clamps, fat upside-down fork, high fender, lamp mask and wide bars.
  K.part(tags.steer);
  for (const y of [.845, .985]) K.block(near ? ALLOY : STEEL, [.25, .034, .085], [0, y, L(y) + .03], [-.09, 0, 0], .3);
  both(() => K.pipe(near ? GOLD : STEEL, [[.1, .665, L(.665)], [.1, 1.01, L(1.01)]], .0295, { sides: 10 }));
  K.hull(PAINT, [[-1.205, .80, .03, .004, .004, 2.4], [-1.185, .807, .058, .008, .006, 2.8], [-1.05, .842, .078, .018, .006, 3], [-.85, .865, .084, .022, .012, 3], [-.62, .858, .08, .018, .024, 3], [-.45, .815, .068, .012, .02, 3], [-.36, .775, .045, .006, .01, 2.6]], { sides: 10, steps: 11 });
  // The lamp mask: a number plate's shape bent back round the fork, open behind.
  const mask = (out) => Array.from({ length: near ? 7 : 4 }, (_, i, n = near ? 6 : 3) => { const t = i / n, y = .835 + .27 * t, w = .062 + .052 * Math.sin(Math.PI * Math.min(1, .12 + t * .72)) ** 1.3 - .012 * t; return Array.from({ length: near ? 9 : 5 }, (_, j, m = near ? 8 : 4) => { const u = j / m * 2 - 1; return [u * (w - out), y, -.632 + .42 * (y - .86) + .11 * u * u * Math.abs(u) + out]; }); });
  K.grid(PAINT, mask(0), false, () => [0, .3, -1]);
  if (level) K.grid(BLACK, mask(.004), false, () => [0, -.3, 1]);
  K.block(BLACK, [.134, .088, .012], [0, B.lamps.head[1] - .001, B.lamps.head[2] + .007], [.37, 0, 0], .3);
  K.lamp(4, [0, B.lamps.head[1], B.lamps.head[2]], [0, .36, -1], .056, .034, 2, { round: false });
  const bar = [[0, 1.075, -.352], [.07, 1.075, -.352], [.15, 1.135, -.325], [.2, 1.155, -.305], [.28, 1.162, -.26], [.4, 1.168, -.212]];
  both(() => {
    K.pipe(near ? GOLD : BLACK, bar, .0135, { sides: 7, steps: 9, ends: false });
    const g = B.grip, a = B.gripAim;
    K.turn(RUBBER, [g[0] - a[0] * .062, g[1] - a[1] * .062, g[2] - a[2] * .062], a, level ? [[0, .023], [.005, .0165], [.115, .0165], [.122, .019], [.124, 0]] : [[0, .018], [.124, .018]], 9);
    // Hand guards.
    if (level) K.pipe(BLACK, [[.2, 1.15, -.33], [.27, 1.145, -.36], [.37, 1.15, -.325], [.415, 1.165, -.225]], .007, { sides: 5, steps: 7 });
    K.panel(PAINT, [[-.355, 1.10], [-.36, 1.19], [-.30, 1.205], [-.25, 1.19], [-.265, 1.12]], (z) => .285 + (z + .355) * 1.05, .003, 1, BLACK);
    if (!near) return;
    K.block(BLACK, [.045, .035, .04], [.245, 1.158, -.285], [0, .4, 0], .2);
    K.pipe(ALLOY, [[.25, 1.155, -.31], [.31, 1.15, -.31], [.4, 1.15, -.262]], [.007, .006, .005], { sides: 5, steps: 5 });
    K.pipe(BLACK, [[.24, 1.15, -.31], [.17, 1.12, -.42], [.08, 1.02, -.47], [.05, .9, -.44]], .005, { sides: 4, steps: 7, ends: false });
    K.pipe(BLACK, [[.245, 1.17, -.29], [.27, 1.24, -.30], [.3, 1.265, -.30]], .005, { sides: 5, steps: 3 });
    K.hull(BLACK, [[-.312, 1.265, .03, .02, .02, 2.6, .33], [-.302, 1.265, .056, .035, .035, 2.6, .33], [-.296, 1.265, .056, .035, .035, 2.6, .33]], { sides: 10, steps: 2 });
    K.quad(MIRROR, [.28, 1.236, -.2945], [.38, 1.236, -.2945], [.38, 1.294, -.2945], [.28, 1.294, -.2945], [0, 0, 1]);
    K.block(ALLOY, [.03, .06, .045], [.045, 1.035, -.372], [-.2, 0, 0], .2);
  });
  if (near) { K.pipe(GOLD, [[-.17, 1.14, -.32], [.17, 1.14, -.32]], .007, { sides: 6 }).turn(BLACK, [-.085, 1.14, -.32], [1, 0, 0], [[0, 0], [.002, .024], [.168, .024], [.17, 0]], 10); K.block(BLACK, [.1, .055, .03], [0, 1.09, -.41], [-.5, 0, 0], .25); K.pipe(BLACK, [[.03, 1.0, -.43], [.13, .9, -.55], [.125, .7, -.58]], .005, { sides: 4, steps: 5, ends: false }); }
  both(() => {
    if (near) K.pipe(BLACK, [[.1, .93, -.505], [.17, .93, -.5]], .008, { sides: 5 });
    K.hull(AMBER, [[-.535, .93, .02, .012, .012, 2.4, .185], [-.52, .93, .03, .017, .017, 2.4, .185], [-.48, .93, .022, .012, .012, 2.4, .185]], { sides: 8, steps: 3 });
  });
  K.part(tags.slide).both((s) => {
    if (level) K.pipe(CHROME, [[.1, .37, L(.37)], [.1, .70, L(.70)]], .0235, { sides: 10, ends: false });
    K.block(near ? ALLOY : STEEL, [.05, .1, .062], [.1, .352, axF[1] + .012], [-.5, 0, 0], .3);
    K.panel(WHITE, [[L(.36) - .05, .345], [L(.62) - .042, .62], [L(.62) + .02, .625], [L(.4) + .035, .40], [L(.36) + .03, .345]], (z, y) => .134 - 9 * (z - L(y) + .012) ** 2, .004, 1, BLACK); // guards
    if (near && s < 0) { K.block(GLOSS, [.045, .085, .06], [.075, .42, axF[1] + .125], [.5, 0, 0], .25); K.pipe(BLACK, [[.09, .46, axF[1] + .13], [.125, .6, -.6], [.12, .72, -.55]], .005, { sides: 4, steps: 5, ends: false }); }
  });
  K.part();
  // Behind: a small red lamp under the fender, plate and stalked indicators.
  const [, ty, tz] = B.lamps.tail;
  K.block(BLACK, [.1, .04, .05], [0, ty, tz - .027], [.2, 0, 0], .3);
  K.lamp(5, [0, ty, tz], [0, -.1, 1], .042, .014, 1, { round: false });
  if (level) { K.pipe(BLACK, [[0, .95, .95], [0, .88, 1.03], [0, .80, 1.09]], .018, { sides: 5, steps: 4, flat: 2.2 }); plate(K, [0, .80, 1.115], -.35); }
  both(() => {
    if (near) K.pipe(BLACK, [[.02, .87, 1.0], [.115, .86, 1.02]], .007, { sides: 5 });
    K.hull(AMBER, [[.985, .86, .022, .012, .012, 2.4, .13], [1.02, .86, .03, .017, .017, 2.4, .13], [1.04, .86, .02, .012, .012, 2.4, .13]], { sides: 8, steps: 3 });
  });
}

const BUILD = { cruiser, dirtbike, sportbike, standard, mountainbike, bicycle };

/** Moving-part tags of a bike for the paint shader: [id, y, z, extra]; the steering's carry its axis (foot z, tan of the rake). */
export function bikeTags(kind) {
  const B = BIKES[kind], z0 = axisZ(B, 0), slope = Math.tan(B.rake);
  return { steer: [10, z0, slope, 0], slide: [11, z0, slope, 0], swing: [12, B.pivot[0], B.pivot[1], 0], stand: B.stand ? [13, B.stand[1], B.stand[2], 0] : null,
    crank: B.pedals ? [16, ...B.pedals.at, 0] : null };
}

/** Build a bike's body into mesher `m`: `close` true the detailed one, 'mid' the middle one, else the far one. Wheels are bike-wheels.js. */
export function buildBike(m, kind, close) {
  const B = BIKES[kind];
  BUILD[kind](new Kit(m, close === true || close === 'near' ? 2 : close === 'mid' ? 1 : 0), B, bikeTags(kind));
  m.tag = null;
  return m;
}
