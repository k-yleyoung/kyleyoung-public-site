import * as THREE from 'three';
import { MAT } from './houses.js';
import { YOUTH_LIBRARY, YOUTH_LIBRARY_ID } from './venue-interiors.js';

// The concrete base was measured in the MSDIS 2023–24 six-inch imagery. Letter profiles,
// heights and finishes follow the library tour's view from the Washington and Polk corner.
const SCULPTURE = { type: 'library-read-sculpture', x: 165.50, z: 1357.59 };
const ACROSS = [-.686, .728], OUT = [-.728, -.686];
const CONCRETE = 0xc9c4b9;
const R = [[0,0],[.22,0],[.22,.53],[.38,.53],[.62,0],[.89,0],[.60,.56],[.78,.65],[.84,.82],[.84,1.02],[.72,1.17],[.54,1.24],[0,1.24]];
const E = [[0,0],[.68,0],[.68,.21],[.23,.21],[.23,.50],[.60,.50],[.60,.68],[.23,.68],[.23,.93],[.68,.93],[.68,1.13],[0,1.13]];
const A = [[0,0],[.23,0],[.33,.31],[.69,.31],[.80,0],[1.02,0],[.64,1.40],[.39,1.40]];
const D = [[0,0],[.46,0],[.67,.065],[.81,.22],[.87,.44],[.87,.67],[.81,.88],[.65,1.04],[.44,1.10],[0,1.10]];
const DOT = [[0,.06],[.055,0],[.144,0],[.20,.06],[.20,.139],[.144,.196],[.055,.196],[0,.139]];
const PUNCTUATION = [[.026,.30],[.169,.30],[.204,1.26],[-.007,1.26]];

export function planLibraryLandmark(course, add) {
  if (course.buildings?.some(b => b.id === YOUTH_LIBRARY_ID && b.venue === YOUTH_LIBRARY)) add(SCULPTURE);
}

export function buildLibraryLandmark(buf, item, ground) {
  const height = ground(item.x, item.z);
  const color = new THREE.Color();
  function shade(hex) {
    color.setHex(hex);
    return [color.r, color.g, color.b];
  }
  const point = (u, y, v) => [
    item.x + u * ACROSS[0] + v * OUT[0],
    height + y,
    item.z + u * ACROSS[1] + v * OUT[1],
  ];
  const ring = (w, d, y) => [[-w/2,d/2],[w/2,d/2],[w/2,-d/2],[-w/2,-d/2]].map(([x,z]) => point(x,y,z));
  const courses = [ring(4.30,1.27,-.13),ring(4.28,1.24,.14),ring(4.10,1.10,.24)];
  for (let n = 0; n + 1 < courses.length; n++) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      buf.face([courses[n][i],courses[n][j],courses[n+1][j],courses[n+1][i]],shade(n ? CONCRETE : 0xb7b1a7),MAT.CONCRETE);
    }
  }
  buf.face(courses.at(-1),shade(CONCRETE),MAT.CONCRETE);
  function glyph(contour, holes, offset, base, ink, skew = 0, depth = .13) {
    const vector = p => new THREE.Vector2(...p);
    const rings = [contour, ...holes];
    const xy = rings.flat();
    const triangles = THREE.ShapeUtils.triangulateShape(contour.map(vector), holes.map(hole => hole.map(vector)));
    const p = ([x,y], v) => point(offset+x+skew*y,base+y,v);
    const front = shade(ink), side = front.map(c => c * .72);
    for (const triangle of triangles) {
      buf.face(triangle.map(i=>p(xy[i],depth/2)),front,MAT.PLAIN);
      buf.face(triangle.slice().reverse().map(i=>p(xy[i],-depth/2)),side,MAT.PLAIN);
    }
    for (const [ringIndex, outline] of rings.entries()) for (const [i,a] of outline.entries()) {
      const b = outline[(i + 1) % outline.length];
      const face = [p(b,depth/2),p(a,depth/2),p(a,-depth/2),p(b,-depth/2)];
      buf.face(ringIndex ? face.reverse() : face,side,MAT.PLAIN);
    }
  }

  glyph([[0,0],[.13,0],[.13,1.02],[0,1.02]],[],-1.87,.245,0x98427a,-.18,.12);
  glyph([[0,0],[.16,0],[.16,1.12],[0,1.12]],[],-1.79,.245,0xdfbd35,-.07,.13);
  glyph(R,[[[.22,.73],[.51,.73],[.62,.80],[.62,.96],[.53,1.04],[.22,1.04]]],-1.48,.245,0x285fa0,-.05);
  glyph(E,[],-.69,.245,0xc65b38,-.06);
  glyph(A,[[[.39,.51],[.64,.51],[.51,1.00]]],.015,.245,0x449744,.035);
  glyph(D,[[[.23,.21],[.43,.21],[.57,.28],[.64,.41],[.64,.65],[.57,.80],[.43,.89],[.23,.89]]],1.056,.245,0x513e79,.025);
  glyph(DOT,[],1.94,.245,0x257d85);
  glyph(PUNCTUATION,[],1.94,.245,0x257d85,.035);
}
