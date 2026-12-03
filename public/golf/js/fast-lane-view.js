import { HEADPIN_DISTANCE } from './venue-interiors.js';

// Maple approaches, low gray returns and the blue-and-violet pin masking from Today's Farmer.
// https://todaysfarmermagazine.com/mag/1741-rural-revitalization?i=11Chillicothe--MFA1554editedit
const MAPLE = [0xc49d78, 0xcba984, 0xc8a17c, 0xd0af88, 0xd4b28b, 0xc5a785];

function pin(m, x, z, hex) {
  const ivory = hex(0xfff4de), stripe = hex(0xb24441);
  const rings = [[.004,.039], [.127,.061], [.202,.050], [.277,.027], [.306,.027], [.344,.040], [.381,.014]];
  const sides = 5;
  const points = rings.map(([y,r]) => Array.from({length:sides}, (_, i) => {
    const angle = i * Math.PI * 2 / sides;
    return [x + r * Math.cos(angle), y + .024, z + r * Math.sin(angle)];
  }));
  for (let j = 0; j + 1 < points.length; j++) {
    const a = points[j], b = points[j + 1];
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      m.quad(a[i],a[next],b[next],b[i],j === 3 ? stripe : ivory,[a[i][0] - x,0,a[i][2] - z]);
    }
  }
  m.tri(points.at(-1)[0], points.at(-1)[2], points.at(-1)[4], ivory, [0,1,0]);
}

export const FAST_LANE_PROPS = {
  'bowling-lane'(m, L, D, h, hex) {
    const deck = 1.054, edge = deck / 2, board = deck / 11;
    const wood = MAPLE.map(hex), trim = hex(0x5b5047), gutter = hex(0x424f5f);
    for (let i = 0; i < 11; i++) {
      const x = -edge + i * board;
      m.quad([x,.023,-D/2],[x+board,.023,-D/2],[x+board,.023,D/2],[x,.023,D/2],wood[(i * 7) % 6],[0,1,0]);
    }
    m.box(deck,.006,.025,0,.028,-D / 2 + .012,trim);
    for (const side of [-1, 1]) {
      const x = side * (edge + .112);
      m.box(.224,.018,D,x,.009,0,gutter);
      m.box(.047,.060,D,side * (edge + .212),.03,0,hex(0x77838b));
    }
    const aiming = hex(0x795c45);
    for (let i = -3; i <= 3; i++) {
      const x = i * .120, z = -D / 2 + 4.5 - Math.abs(i) * .16;
      m.tri([x-.018,.027,z-.025],[x+.018,.027,z-.025],[x,.027,z+.037],aiming,[0,1,0]);
    }
    const headpin = -D / 2 + HEADPIN_DISTANCE;
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i <= row; i++) pin(m, .3048 * (i - row / 2), headpin + row * .264, hex);
    }
  },
  'bowling-return'(m, L, D, h, hex) {
    const gray = hex(0x737d84), rim = hex(0x4b5c6d), anthracite = hex(0x272c31);
    m.box(L,.086,D,0,.043,0,anthracite);
    m.extrude([[-D*.49,.09],[-D*.45,.51],[-D*.34,.67],[-D*.09,h],
      [D*.15,h],[D*.28,.75],[D*.36,.45],[D*.47,.09]], -L / 2, L / 2, gray);
    m.box(L * .84,.09,D * .46,0,.524,-D * .245,rim);
    m.box(L * .58,.131,D * .23,0,.606,-D * .35,anthracite);
    for (const [i, z] of [-.50,-.30,-.10].entries()) {
      const ball = hex([0x506783,0x68475c,0x536a54][i]);
      m.loft([[.570,.05,.05,z],[.637,.102,.102,z],[.704,.057,.057,z],[.719,.013,.013,z]],9,ball);
    }
    for (const side of [-1,1]) for (let j=0;j<3;j++) {
      m.box(.009,.023,.29,side * (L / 2 + .004),.21 + j * .06,D * .16,rim);
    }
  },
};

export function fastLaneFloor(m, room, lane, hex, panel) {
  const across = Math.abs(Math.sin(lane.rot)) > .5;
  const x0 = room.x - room.w / 2, z0 = room.z - room.d / 2;
  const colors = MAPLE.map(hex);
  const u = across ? [room.w,0,0] : [0,0,room.d];
  const v = across ? [0,0,room.d] : [room.w,0,0];
  panel(m,[x0,.002,z0],u,v,colors[0],[0,1,0],[5,.15],(i,j) => colors[(j * 17 + (i % 4 === 3 ? 1 : 0)) % 6]);
}

const DIGITS = ['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
const STROKES = { a:[0,.056,.044,.010], b:[.023,.03,.009,.047], c:[.023,-.022,.009,.047],
  d:[0,-.049,.044,.010], e:[-.023,-.022,.009,.047], f:[-.023,.03,.009,.047], g:[0,.004,.044,.009] };

export function fastLaneMask(m, lanes, hex) {
  const blue = hex(0x286b9b), pale = hex(0xd4c5a7), purple = hex(0x8c7394);
  const deep = hex(0x23465c), shadow = hex(0x151f29);
  for (const [i,lane] of lanes.entries()) {
    const c = Math.cos(lane.rot), s = Math.sin(lane.rot);
    const sideways = Math.abs(s) > .5;
    const v = (sideways ? lane.w : lane.d) / 2 - .12;
    const point = (x,y,d = 0) => [lane.x + x*c - (v + d)*s,y,lane.z + x*s + (v + d)*c];
    const normal = [s,0,-c];
    const quad = (x0,y0,x1,y1,d,colour) =>
      m.quad(point(x0,y0,d),point(x1,y0,d),point(x1,y1,d),point(x0,y1,d),colour,normal);
    quad(-.775,.03,.775,.55,.137,shadow);
    quad(-.775,.53,.775,2.54,0,blue);
    quad(-.773,.49,.773,.67,-.009,shadow);
    quad(-.774,2.50,.774,2.58,-.007,deep);
    const x0 = i % 2 ? -.74 : -.65, x1 = i % 2 ? .14 : .75;
    m.quad(point(x0,2.47,-.006),point(x1,2.47,-.006),
      point(x1-.54,1.58,-.006),point(x0-.1,1.58,-.006), i % 2 ? purple : pale,normal);
    const x = i % 2 ? .32 : -.27, y = i % 2 ? 1.15 : 1.83;
    const ball = hex(i % 2 ? 0x488cae : 0x3f98c4), highlight = hex(0x91b9c7);
    for (let j = 0; j < 12; j++) {
      const start = j * Math.PI / 6, end = start + Math.PI / 6;
      m.tri(point(x,y,-.015),point(x+.278*Math.cos(start),y+.315*Math.sin(start),-.015),
        point(x+.278*Math.cos(end),y+.315*Math.sin(end),-.015),deep,normal);
      m.tri(point(x+.048,y+.055,-.017),point(x+.238*Math.cos(start),y+.279*Math.sin(start),-.017),
        point(x+.238*Math.cos(end),y+.279*Math.sin(end),-.017),j > 1 && j < 6 ? highlight : ball,normal);
    }
    const num = String(i + 1), white = hex(0xeee9ce);
    for (const [n,glyph] of [...num].entries()) for (const segment of DIGITS[Number(glyph)]) {
      const [cx,cy,w,h] = STROKES[segment], x = cx + (n - (num.length - 1)/2) * .065, y = .583 + cy;
      quad(x-w/2,y-h/2,x+w/2,y+h/2,-.021,white);
    }
    if (i === lanes.length / 2 - 1) {
      // The flag above the center of the masking panels is visible in the lane photograph.
      const red = hex(0xa64c49), cream = hex(0xf0e8d7), navy = hex(0x394967);
      for (let row = 0; row < 13; row++) {
        const y = 2.52 + row * .029;
        quad(-1.13,y,-.42,y+.029,-.033,row % 2 ? cream : red);
      }
      quad(-.714,2.694,-.42,2.897,-.034,navy);
      for (let row = 0; row < 4; row++) for (let star = 0; star < 5; star++) {
        const x = -.668 + star * .052, y = 2.708 + row * .045;
        quad(x,y,x+.011,y+.011,-.036,cream);
      }
    }
  }
}

export function fastLaneCeiling(cover, room, hex, panel) {
  const y = 3.18, x0=room.x-room.w/2, z0=room.z-room.d/2;
  const tile = hex(0xd0c6b5), seam = hex(0xaca294), light = hex(0xfff3d9), black = hex(0x373637);
  panel(cover,[x0,y,z0],[room.w,0,0],[0,0,room.d],tile,[0,-1,0],1.22);
  for (let x = x0 + 1.22; x < x0 + room.w; x += 1.22) {
    cover.box(.01,.009,room.d,x,y-.008,room.z,seam);
  }
  for (let z = z0 + 1.22; z < z0 + room.d; z += 1.22) {
    cover.box(room.w,.009,.01,room.x,y-.008,z,seam);
  }
  for (let x = x0 + 2.65; x < x0 + room.w - 1; x += 4.07) {
    for (const z of [z0 + 2.1,z0 + 6.7,z0 + 11.15,z0 + 15.9,z0 + 21.3]) {
      cover.box(1.12,.036,.62,x,y-.024,z,light);
    }
  }
  for (const x of [room.x-room.w*.28, room.x, room.x+room.w*.28]) {
    cover.box(.51,.23,.37,x,y-.12,room.z+3.1,black);
  }
  for (const z of [z0, z0 + room.d]) cover.box(room.w,y - 2.6,.12,room.x,(y+2.6)/2,z,tile);
  for (const x of [x0, x0 + room.w]) cover.box(.12,y - 2.6,room.d,x,(y+2.6)/2,room.z,tile);
}
