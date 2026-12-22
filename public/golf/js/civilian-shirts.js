// Near-only sewn panels, in the same joint frame and fabric as the underlying shirt.
// A complete cut (including its trim) occupies one slot, shared across all dye colours.
import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';
import { SHIRT_CUT } from './npc-wardrobe.js';
import { torsoSurface } from './person-shapes.js';
import { bundle, pick, wear } from './street-outfits.js';

const FRONT = [0, 0, -1], BACK = [0, 0, 1];
const CLOTH = [1, 1, 1], FOLD = [.62, .61, .6], WELT = [.29, .29, .3], EDGE = [1.29, 1.27, 1.22];
const front = (x, y, lift = .009) => [x, y, torsoSurface(x, y) - lift];

// Subdivide broad panels over the ribs and waist so body shaping doesn't pull
// the torso through a single flat quad. Fold the pocket bottom back into the shirt.
function pocket(m, side, left, right, hem, lip, point) {
  const mid = (left + right) / 2;
  const p = (x, y, d) => front(side * x, y, d);
  const bottom = x => x === mid ? hem - point : hem;
  for (const [a, b] of [[left, mid], [mid, right]]) {
    const y = (hem + lip) / 2;
    m.quad(p(a, bottom(a)), p(b, bottom(b)), p(b, y, .012), p(a, y, .012), [.84, .83, .82], FRONT);
    m.quad(p(a, y, .012), p(b, y, .012), p(b, lip, .013), p(a, lip, .013), [.9, .9, .88], FRONT);
    m.quad(p(a, bottom(a)), p(b, bottom(b)), p(b, bottom(b) - .005, -.005), p(a, bottom(a) - .005, -.005), WELT, [0, -1, -1]);
    m.quad(p(a, lip, .013), p(b, lip, .013), p(b, lip + .004, .002), p(a, lip + .004, .002), WELT, [0, 1, -1]);
    m.quad(p(a, lip, .013), p(b, lip, .013), p(b, lip - .006, .014), p(a, lip - .006, .014), EDGE, FRONT);
  }
  for (const x of [left, right]) {
    const y = (hem + lip) / 2, normal = [side * (x === left ? -1 : 1), 0, 0];
    m.quad(p(x, hem), p(x, y, .012), p(x, y, -.006), p(x, hem, -.006), [.82, .81, .8], normal);
    m.quad(p(x, y, .012), p(x, lip, .013), p(x, lip, -.006), p(x, y, -.006), [.82, .81, .8], normal);
  }
}

// A small raised, bevelled snap with a glint on the upper rim.
function snap(m, x, y, d) {
  const at = (a, b) => front(x + a, y + b, d);
  const c = front(x, y, d + .002);
  const rim = [at(-.006, 0), at(-.003, .005), at(.003, .005), at(.006, 0), at(.003, -.005), at(-.003, -.005)];
  for (let i = 0; i < 6; i++) m.tri(rim[i], rim[(i + 1) % 6], c, i < 3 ? [3.5, 3.5, 3.3] : FOLD, FRONT);
}

function buttonShirt() {
  const m = new Mesher();
  // Continue the existing polo placket from its last button to the waistband.
  const ys = [.421, .39, .341, .29, .235, .18, .12, .082, .052];
  for (let k = 1; k < ys.length; k++) {
    const a = ys[k - 1], b = ys[k];
    m.quad(front(-.014, a), front(.014, a), front(.014, b), front(-.014, b), [.78, .78, .76], FRONT);
    m.quad(front(.014, a), front(.018, a, .004), front(.018, b, .004), front(.014, b), WELT, FRONT);
  }
  for (const y of [.36, .28, .2, .12]) snap(m, 0, y, .011);
  for (const s of [-1, 1]) {
    pocket(m, s, .043, .128, .337, .422, .024);
    const p = (x, y, d) => front(x * s, y, d);
    // Turn the ends of the collar away from the throat. The underside folds
    // into the shirt at the point rather than hanging open in profile.
    const tip = p(.065, .477, .014), crease = p(.013, .546, .012);
    const root = p(.083, .549, .01), edge = p(.101, .526, .01);
    m.tri(crease, root, tip, EDGE, FRONT);
    m.tri(edge, root, tip, [.92, .9, .89], FRONT);
    m.quad(tip, edge, p(.101, .526, -.004), p(.065, .47, -.004), FOLD, [s, -1, -1]);
    m.quad(tip, crease, p(.008, .546, -.004), p(.065, .47, -.004), FOLD, [-s, -1, -1]);
    // Pointed western flaps with a turned-under edge.
    for (const x of [.04, .131]) {
      m.quad(p(x, .435, .013), p(.0855, .435, .013), p(.0855, .389, .019), p(x, .408, .018), CLOTH, FRONT);
      m.quad(p(x, .408, .018), p(.0855, .389, .019), p(.0855, .385, .012), p(x, .404, .012), WELT, FRONT);
    }
    snap(m, .0855 * s, .405, .021);
  }
  return m.build();
}

function scrubTop() {
  const m = new Mesher();
  for (const s of [-1, 1]) {
    const p = (x, y, d) => front(s * x, y, d);
    // Ribbed binding crosses at the point of the V. Let the undershirt dip
    // in the middle to keep the neck opening distinct from the collar band.
    m.tri(p(0, .483), p(.056, .55), p(0, .536), [.33, .34, .37], FRONT);
    m.quad(p(0, .486, .012), p(.053, .55, .012), p(.077, .55), p(0, .455), s > 0 ? FOLD : [.8, .79, .78], FRONT);
    m.quad(p(0, .455), p(.077, .55), p(.081, .55), p(0, .449), WELT, FRONT);
    m.quad(p(0, .488, .013), p(.053, .55, .013), p(.058, .55, .012), p(0, .481, .013), EDGE, FRONT);
    pocket(m, s, .025, .133, .07, .209, .005);
  }
  // Pen channels in the lower pocket, plus a clipped ID with no personal information.
  for (const x of [-.071, -.093]) {
    m.quad(front(x, .211), front(x + .01, .211), front(x + .01, .251), front(x, .251), [.12, .12, .13], FRONT);
    m.quad(front(x, .247, .01), front(x, .224, .014), front(x + .004, .224, .014), front(x + .004, .247, .01), [3, 3, 3], FRONT);
  }
  const card = (x, y, w, h, d, colour) =>
    m.quad(front(x, y, d), front(x + w, y, d), front(x + w, y + h, d), front(x, y + h, d), colour, FRONT);
  card(.067, .399, .014, .039, .012, WELT);
  card(.045, .327, .058, .083, .015, [.24, .25, .26]);
  card(.049, .332, .05, .069, .022, [7, 7, 7]);
  card(.049, .387, .05, .014, .024, [.24, 1, 1.8]);
  card(.055, .36, .019, .02, .025, [.54, .57, .58]);
  card(.055, .348, .035, .005, .025, FOLD);
  return m.build();
}

function sportsTop() {
  const m = new Mesher();
  // A broad chest chevron flanked by a narrow pinstripe, wrapping onto the back.
  // The last stitch tucks inside the torso at either armhole.
  const xs = [0, .04, .08, .118, .148, .169, .184];
  for (const s of [-1, 1]) for (const side of [-1, 1]) {
    const at = (x, h) => {
      const y = (side < 0 ? .372 + .43 * x : .394 + .31 * x) + h;
      const lift = x > .18 ? -.015 : side < 0 ? .009 : .006;
      return [s * x, y, torsoSurface(s * x, y, side) + side * lift];
    };
    for (let j = 1; j < xs.length; j++) {
      const a = xs[j - 1], b = xs[j];
      for (const [low, high, shade] of [[0, .008, FOLD], [.018, .044, CLOTH], [.044, .047, EDGE]]) {
        m.quad(at(a, low), at(b, low), at(b, high), at(a, high), shade, side < 0 ? FRONT : BACK);
      }
    }
  }
  return m.build();
}

const DARK_TRIMS = [0x18253d, 0x732c2c, 0x284842].map(hex => new THREE.Color(hex));
const LIGHT_TRIMS = [0xefe9d8, 0xf2bc58, 0xa7c3d9].map(hex => new THREE.Color(hex));

export class CivilianShirts {
  constructor(make, parts) {
    this.torso = parts.torso;
    this.tint = new THREE.Color();
    // All cuts share one mesh and one draw: `aInner.x` names a vertex's cut, the instance (aCloth.w)
    // the one being worn, and person-material.js folds the others away.
    const geometry = bundle([[SHIRT_CUT.BUTTON + 1, buttonShirt()], [SHIRT_CUT.SCRUB + 1, scrubTop()], [SHIRT_CUT.SPORT + 1, sportsTop()]]);
    geometry.userData.shirtDetail = true;
    this.batch = parts['shirt-detail'] = make('shirt-detail', geometry, 1);
    this.batch.castShadow = false;
    this.batches = [this.batch];
  }

  begin() {
    this.batch.count = 0;
  }

  dress(i, plan, top, pack) {
    if (!(plan.shirtCut >= 0) || pack) return; // let the pack's shoulder straps lie flat
    let tint = top;
    if (plan.shirtCut === SHIRT_CUT.SPORT) {
      // Contrasting team colours with some of the base dye retained.
      const trims = top.r + 2 * top.g + top.b > .77 ? DARK_TRIMS : LIGHT_TRIMS;
      tint = this.tint.copy(top).lerp(trims[plan.shirtTrim % trims.length], .7);
    }
    wear(this.batch, this.torso, i, tint, plan.topFabric);
    pick(this.batch, plan.shirtCut + 1);
  }
}
