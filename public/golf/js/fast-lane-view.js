import { HEADPIN_DISTANCE } from './venue-interiors.js';

// The lane layout is documented by the Chillicothe Area Chamber of Commerce.
// https://www.chillicothemo.com/list/member/the-fast-lane-165
// The concourse and grill follow the current venue galleries.
// https://www.loc8nearme.com/missouri/chillicothe/the-fast-lane/9541850/gallery/
// https://www.restaurantji.com/mo/chillicothe/jerseys-sports-grill-/photos/
// The photographed pin masking also appears in Today's Farmer.
// https://todaysfarmermagazine.com/mag/1741-rural-revitalization?i=11Chillicothe--MFA1554editedit
const MAPLE = [0xc4a886, 0xc8ad8e, 0xc5a888, 0xc9ae8e, 0xceaf8d, 0xc6aa8b];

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

function roundTop(m, x, y, z, rx, rz, thickness, colour) {
  const points = Array.from({ length: 16 }, (_, i) => {
    const t = i * Math.PI / 8;
    return [x + rx * Math.cos(t), z + rz * Math.sin(t)];
  });
  for (const [i, [a, b]] of points.entries()) {
    const [c, d] = points[(i + 1) % points.length];
    m.tri([x, y, z], [a, y, b], [c, y, d], colour, [0, 1, 0]);
    m.quad([a, y - thickness, b], [c, y - thickness, d], [c, y, d], [a, y, b],
      colour, [a + c - 2 * x, 0, b + d - 2 * z]);
  }
}

function rollingBall(m, x, y, z, r, colour, hex) {
  const at = (angle, ring) => {
    const longitude = angle * Math.PI / 5, latitude = (ring / 4 - .5) * Math.PI;
    return [x + r * Math.cos(longitude) * Math.cos(latitude), y + r * Math.sin(latitude),
      z + r * Math.sin(longitude) * Math.cos(latitude)];
  };
  for (let ring = 0; ring < 4; ring++) for (let angle = 0; angle < 10; angle++) {
    const a = at(angle, ring);
    m.quad(a, at(angle + 1, ring), at(angle + 1, ring + 1), at(angle, ring + 1), colour,
      [a[0] - x, a[1] - y, a[2] - z]);
  }
  for (const dx of [-.022, .022]) m.beam([x + dx, y + r - .009, z - .021], [x + dx, y + r - .002, z - .021],
    .009, .008, hex(0x1f272d), 6);
}

function ladderSeat(m, x, z, side, h, metal, seat) {
  const back = z + side * .174;
  m.box(.405, .046, .36, x, h, z, seat);
  for (const dx of [-.157, .157]) {
    m.box(.031, h - .015, .031, x + dx, h / 2, z - side * .143, metal);
    m.box(.031, h + .39, .033, x + dx, (h + .39) / 2, back, metal);
  }
  for (const y of [h + .175, h + .268, h + .381]) m.box(.37, .028, .03, x, y, back, metal);
  m.box(.36, .022, .035, x, h * .42, z - side * .13, metal);
}

export const FAST_LANE_PROPS = {
  'bowling-lane'(m, L, D, h, hex) {
    const deck = 1.054, edge = deck / 2, boards = 39, boardWidth = deck / boards;
    const wood = MAPLE.map(hex), trim = hex(0x5b5047), gutter = hex(0x424f5f);
    for (let i = 0; i < boards; i++) {
      const x = -edge + i * boardWidth;
      m.quad([x,.023,-D/2],[x+boardWidth,.023,-D/2],[x+boardWidth,.023,D/2],[x,.023,D/2],wood[(i * 7) % 6],[0,1,0]);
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
  'bowling-concourse-seat'(m, L, D, h, hex, prop) {
    const post = hex(0x5b6269), shell = hex(0x91a0a6), edge = hex(0x3d4d5b);
    const top = hex([0x586d8b, 0x526783, 0x5b748a][prop.tint ?? 0]);
    m.beam([0, .025, 0], [0, .706, 0], .081, .064, post, 12);
    roundTop(m, 0, .755, 0, L * .27, D * .22, .064, edge);
    roundTop(m, 0, .768, 0, L * .264, D * .213, .016, top);
    for (const side of [-1, 1]) for (const x of [-.34, .34]) {
      const z = side * D * .33;
      m.beam([x, .025, z], [x, .42, z], .037, .036, post, 10);
      m.box(.43, .079, .355, x, .448, z, shell);
      m.box(.41, .332, .085, x, .662, z + side * .171, shell, side * .13);
      m.box(.31, .019, .017, x, .736, z + side * .214, edge);
    }
  },
  'bowling-ball-rack'(m, L, D, h, hex) {
    const rail = hex(0x899393), graphite = hex(0x48555f);
    for (const [row, height] of [.14, .47, .80].entries()) {
      roundTop(m, 0, height, 0, .349, .349, .045, rail);
      for (let slot = 0; slot < 5 - row; slot++) {
        const a = slot * Math.PI * 2 / 5 + row * .36;
        const ball = hex([0x583d59, 0xaf4433, 0x25674e, 0x253c79, 0x685261][(slot + row * 2) % 5]);
        rollingBall(m, .214 * Math.cos(a), height + .106, .214 * Math.sin(a), .106, ball, hex);
      }
    }
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      const x = .322 * Math.cos(a), z = .322 * Math.sin(a);
      m.beam([x, .02, z], [x, .86, z], .020, .019, rail, 8);
      m.beam([x, .002, z], [x, .05, z], .041, .028, graphite, 8);
    }
  },
  'bar-stool'(m, L, D, h, hex) {
    ladderSeat(m, 0, 0, 1, .70, hex(0x2b2927), hex(0xab653d));
  },
  'dining-set'(m, L, D, h, hex) {
    const metal = hex(0x353330), seat = hex(0x965e3c), slate = hex(0x5d6464);
    m.box(L * .62, .059, D * .45, 0, .758, 0, slate);
    for (const x of [-.38, .38]) {
      m.box(.059, .70, .057, x, .35, 0, metal);
      m.box(.056, .029, .55, x, .018, 0, metal);
    }
    for (const side of [-1, 1]) for (const x of [-.31, .31]) {
      ladderSeat(m, x, side * D * .37, side, .46, metal, seat);
    }
    m.box(.061, .109, .056, .09, .842, 0, hex(0x9b4738));
    m.box(.116, .081, .078, -.04, .832, 0, hex(0xcec8af));
  },
};

export function fastLaneBar(m, L, D, hex) {
  const cherry = hex(0x884936), panel = hex(0x6d392f), oak = hex(0xaf7761);
  const slate = hex(0x63585e), metal = hex(0x8e8b81), black = hex(0x2a2423);
  const outline = [[-L/2+.43,-D/2],[L/2-.43,-D/2],[L/2,-.03],[L/2,D/2],[-L/2,D/2],[-L/2,-.03]];
  for (const [i, [x, z]] of outline.entries()) {
    const [a, b] = outline[(i + 1) % outline.length];
    const normal = [b - z, 0, x - a];
    m.quad([x,.08,z],[a,.08,b],[a,.99,b],[x,.99,z],i === 0 ? panel : cherry,normal);
    m.quad([x,.99,z],[a,.99,b],[a,1.09,b],[x,1.09,z],oak,normal);
    m.tri([0,1.09,0],[x,1.09,z],[a,1.09,b],slate,[0,1,0]);
  }
  m.box(L - .86, .084, .028, 0, .085, -D / 2, black);
  for (const x of [-1.26, -.63, 0, .63, 1.26]) {
    m.box(.545, .64, .021, x, .515, -D / 2 - .001, cherry);
    m.box(.034, .67, .031, x - .302, .515, -D / 2 - .013, oak);
  }
  m.beam([-L/2+.49,.19,-D/2-.063],[L/2-.49,.19,-D/2-.063],.021,.021,metal,10);
  // The liquor display rises behind the cherrywood counter.
  m.box(.79, 1.12, .052, .25, 1.65, D * .355, panel);
  for (const x of [-.166, .666]) m.box(.042, .98, .38, x, 1.62, D * .23, cherry);
  for (const y of [1.16, 1.47, 1.79, 2.11]) {
    m.box(.88, .042, .40, .25, y, D * .21, cherry);
    if (y > 2) continue;
    for (const [i, colour] of [0x58634e, 0x7e5b37, 0xa67348, 0x68717a].entries()) {
      const x = i * .151 + .024;
      m.beam([x,y+.026,D*.16],[x,y+.173,D*.16],.04,.036,hex(colour),8);
      m.beam([x,y+.17,D*.16],[x,y+.214,D*.16],.015,.013,metal,7);
    }
  }
  for (const x of [-1.17, -1.05]) {
    m.beam([x,1.09,.04],[x,1.40,.04],.018,.018,metal,8);
    m.beam([x,1.40,.04],[x,1.40,-.034],.019,.017,metal,8);
    m.box(.026,.117,.029,x,1.42,-.040,black);
  }
}

export function fastLaneFloor(m, room, lane, hex, panel) {
  const tile = (area, shade, cell, pattern) => panel(m,
    [area.x - area.w / 2, .002, area.z - area.d / 2], [area.w, 0, 0], [0, 0, area.d],
    shade, [0, 1, 0], cell, pattern);
  if (room.name === 'sports grill') {
    const shades = [0x484c43, 0x50554a, 0x53574c, 0x43483f, 0x494e45].map(hex);
    tile(room, shades[0], [.32, .32], (i, j) => shades[(Math.floor(i / 2) + j * 3 + i * j) % 5]);
    return true;
  }
  if (room.name === 'arcade') {
    const shades = [0x312735, 0x392d39, 0x29222e, 0x352d39].map(hex);
    tile(room, shades[0], .30, (i, j) => shades[(i * 17 + j * 11 + i * j) % 4]);
    const accents = [0x9f5546, 0xa08752, 0x605288, 0x85655f, 0x526b6b].map(hex);
    for (let i = 0; i < Math.floor(room.w / .34); i++) for (let j = 0; j < Math.floor(room.d / .34); j++) {
      const key = (i * 31 + j * 23 + i * j * 17) % 19;
      const x = room.x - room.w / 2 + (i + .23 + key * .023) * .34;
      const z = room.z - room.d / 2 + (j + .23 + key % 7 * .06) * .34;
      const shade = accents[key % accents.length];
      const direction = key % 2 ? 1 : -1;
      m.quad([x,.006,z],[x+.055,.006,z+.046*direction],[x+.045,.006,z+.059*direction],
        [x-.011,.006,z+.013*direction],shade,[0,1,0]);
      if (key % 3) m.tri([x+.095,.006,z+.071],[x+.126,.006,z+.079],[x+.118,.006,z+.104],
        accents[(key+2)%accents.length],[0,1,0]);
    }
    return true;
  }
  if (!lane || room.name !== 'lanes') return false;

  const across = Math.abs(Math.sin(lane.rot)) > .5;
  const axis = across ? 'x' : 'z', span = across ? 'w' : 'd';
  const strip = across ? 'z' : 'x', width = across ? 'd' : 'w';
  const front = Math.sign(across ? Math.sin(lane.rot) : -Math.cos(lane.rot));
  const band = 2.66;
  const maple = { ...room, [axis]: room[axis] - front * band / 2, [span]: room[span] - band };
  const concourse = { ...room, [axis]: room[axis] + front * (room[span] - band) / 2, [span]: band };
  const colours = MAPLE.map(hex);
  tile(maple, colours[0], across ? [4.5,.062] : [.062,4.5], (i, j) => {
    const board = across ? j : i, seam = across ? i : j;
    return colours[(board * 17 + (seam % 4 === 3 ? 1 : 0)) % colours.length];
  });
  const blues = [0x4a5978, 0x4b5874, 0x495777, 0x465570].map(hex);
  tile(concourse, blues[0], [.42,.42], (i, j) => blues[(i * 19 + j * 17 + i * j) % 4]);
  const block = (u, v) => across ? [v,.009,u] : [u,.009,v];
  const low = room[strip] - room[width] / 2 + 2.15;
  for (let i = 0; i < Math.floor((room[width] - 3.6) / 6.2); i++) {
    const u = low + i * 6.2, v = concourse[axis] - front * .23;
    for (const [offset, colour] of [[.03,0x8e493b],[.71,0xb59653],[1.14,0x935444]]) {
      const x = u + offset;
      m.quad(block(x,v-.47),block(x+.35,v-.47),block(x+.63,v+.38),block(x+.21,v+.38),
        hex(colour),[0,1,0]);
    }
  }
  return true;
}

export function fastLaneScoring(m, glow, lanes, hex) {
  for (const [i, lane] of lanes.entries()) {
    const a = Math.cos(lane.rot), b = Math.sin(lane.rot);
    const run = Math.abs(b) > .5 ? lane.w : lane.d;
    const z = -run / 2 - 2.14;
    const withinPair = i % 2 ? .086 : -.086;
    const box = (target, x, y, v, w, h, d, colour) => target.box(w,h,d,
      lane.x + a * (x + withinPair) - b * v, y, lane.z + b * (x + withinPair) + a * v, hex(colour), 0, -lane.rot);
    box(m,0,2.75,z,1.30,.45,.155,0x313438);
    box(m,0,3.05,z,.061,.21,.065,0x565958);
    box(glow,0,2.75,z-.086,1.18,.348,.018,[0x275a92,0x285f94,0x34587f][i%3]);
    box(glow,0,2.85,z-.099,1.10,.055,.006,0x4d77a5);
    for (let col = 0; col < 6; col++) {
      const x = -.463 + col * .182;
      box(glow,x,2.726,z-.100,.009,.184,.006,0x7295b9);
      for (let row = 0; row < 3; row++) {
        box(glow,x+.055,2.666+row*.062,z-.106,.095,.021,.005,
          (col + row + i)%4 === 0 ? 0xe3c275 : 0xd8e7e5);
      }
    }
  }
}

// Decorative meshes are constrained to the modeled wall segments, including existing door gaps.
function roomWallRuns(layout, room) {
  return layout.walls.flatMap(([x0, z0, x1, z1]) => {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const edge = alongX ? z0 : x0, center = alongX ? room.z : room.x;
    const depth = alongX ? room.d : room.w;
    if (Math.abs(Math.abs(edge - center) - depth / 2) > .001) return [];
    const axis = alongX ? room.x : room.z, span = alongX ? room.w : room.d;
    const a = alongX ? x0 : z0, b = alongX ? x1 : z1;
    const lo = Math.max(axis - span / 2, Math.min(a, b));
    const hi = Math.min(axis + span / 2, Math.max(a, b));
    if (hi - lo <= .15) return [];
    const normal = Math.sign(center - edge);
    const point = (u, y, offset) => alongX ? [lo + u, y, edge + offset * normal]
      : [edge + offset * normal, y, lo + u];
    return [{ width: hi - lo, point, normal: alongX ? [0, 0, normal] : [normal, 0, 0], angle: alongX ? 0 : Math.PI / 2 }];
  });
}

const JERSEYS_GLYPHS = {
  G: ['01111','10000','10011','10001','01111'], I: ['111','010','010','010','111'],
  L: ['10000','10000','10000','10000','11111'], O: ['01110','10001','10001','10001','01110'],
  P: ['11110','10001','11110','10000','10000'], T: ['11111','00100','00100','00100','00100'],
  J: ['00111','00010','00010','10010','01100'], E: ['11111','10000','11110','10000','11111'],
  R: ['11110','10001','11110','10100','10010'], S: ['01111','10000','01110','00001','11110'],
  Y: ['10001','01010','00100','00100','00100'],
};

export function fastLaneRoomDetails(m, glow, layout, hex) {
  const arcade = layout.rooms.find(room => room.name === 'arcade');
  if (arcade) for (const run of roomWallRuns(layout, arcade)) {
    const { width, point, angle } = run;
    m.box(width,.91,.019,...point(width/2,.49,.081),hex(0x4e364e),0,angle);
    m.box(width,1.62,.014,...point(width/2,1.745,.083),hex(0xbcaa59),0,angle);
    m.box(width,.048,.032,...point(width/2,.978,.094),hex(0x776349),0,angle);
  }
  const grill = layout.rooms.find(room => room.name === 'sports grill');
  if (!grill) return;
  const runs = roomWallRuns(layout, grill).sort((a,b) => b.width - a.width);
  for (const { width, point, angle } of runs) {
    m.box(width,.72,.021,...point(width/2,.405,.083),hex(0x904c3c),0,angle);
    m.box(width,.066,.048,...point(width/2,.765,.104),hex(0x984f3e),0,angle);
    for (let x = .45; x < width - .12; x += .67) {
      m.box(.027,.65,.022,...point(x,.398,.102),hex(0x704035),0,angle);
    }
  }
  const [televisionWall, signWall] = runs;
  if (televisionWall?.width >= 5) {
    const { width, point, angle, normal } = televisionWall;
    const count = Math.min(4, Math.floor(width / 2.06));
    for (let i = 0; i < count; i++) {
      const x = width * (i + .5) / count;
      m.box(1.29,.75,.077,...point(x,1.93,.143),hex(0x25272b),0,angle);
      glow.box(1.14,.61,.012,...point(x,1.93,.186),hex([0x476188,0x476d59,0x526476,0x4f664a][i]),0,angle);
      glow.box(1.12,.094,.011,...point(x,1.679,.197),hex(0x323e52),0,angle);
      for (let mark = 0; mark < 3; mark++) {
        glow.box(.22,.031,.013,...point(x-.32+mark*.31,1.685,.208),hex(0xc9d7d7),0,angle);
        glow.box(.10,.15+((mark+i)%2)*.04,.013,...point(x-.29+mark*.30,1.935,.205),
          hex([0xdcd2bb,0xba5649,0x9faebd][(mark+i)%3]),0,angle);
      }
      if (i >= count-1) continue;
      const offset = width * (i + 1) / count;
      const shirt = [[-.19,.24],[-.34,.15],[-.31,-.06],[-.21,-.025],[-.21,-.33],
        [.21,-.33],[.21,-.025],[.31,-.06],[.34,.15],[.19,.24],[.09,.23],[.0,.155],[-.09,.23]];
      for (let j = 0; j < shirt.length; j++) {
        const [a,b] = shirt[j], [c,d] = shirt[(j+1)%shirt.length];
        m.tri(point(offset,1.76,.097),point(offset+a,1.76+b,.097),point(offset+c,1.76+d,.097),
          hex([0x874f47,0xe3dece,0xbbb5a9][i]),normal);
      }
    }
  }
  if (signWall?.width >= 3.3) {
    const { width, point, angle, normal } = signWall;
    const readingDirection = normal[2] || -normal[0];
    const x = width / 2;
    m.box(2.97,.81,.068,...point(x,1.83,.116),hex(0x8a4843),0,angle);
    m.box(2.85,.71,.029,...point(x,1.83,.155),hex(0x314c66),0,angle);
    for (const [label, y, letterWidth, dot] of [['JERSEYS',2.034,.324,.049],['SPORTS GRILL',1.732,.184,.027]]) {
      const offset = (label.length - 1) / 2;
      for (const [i, letter] of [...label].entries()) {
        if (letter === ' ') continue;
        const rows = JERSEYS_GLYPHS[letter];
        for (const [j, row] of rows.entries()) for (const [k, pixel] of [...row].entries()) {
          if (pixel !== '1') continue;
          const letterX = (i - offset) * letterWidth + (k - (row.length - 1) / 2) * dot;
          const u = x + readingDirection * letterX;
          m.box(dot*.94,dot*1.08,.012,...point(u,y-j*dot*1.16,.177),hex(0xf3e6ce),0,angle);
        }
      }
    }
  }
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
  panel(cover,[x0,y,z0],[room.w,0,0],[0,0,room.d],tile,[0,-1,0],[1.22,.61]);
  for (let x = x0 + 1.22; x < x0 + room.w; x += 1.22) {
    cover.box(.01,.009,room.d,x,y-.008,room.z,seam);
  }
  for (let z = z0 + .61; z < z0 + room.d; z += .61) {
    cover.box(room.w,.009,.01,room.x,y-.008,z,seam);
  }
  for (let x = x0 + 2.65; x < x0 + room.w - 1; x += 4.07) {
    for (const z of [z0 + 2.1,z0 + 6.7,z0 + 11.15,z0 + 15.9,z0 + 21.3]) {
      cover.box(1.12,.036,.62,x,y-.024,z,light);
    }
  }
  for (let x = x0 + 4.65; x < x0 + room.w - 2; x += 5.3) {
    cover.box(.50,.27,.36,x,y-.14,room.z+4.25,black);
    cover.box(.46,.022,.31,x,y-.281,room.z+4.25,hex(0x292a2d));
  }
  for (const z of [z0, z0 + room.d]) cover.box(room.w,y - 2.6,.12,room.x,(y+2.6)/2,z,tile);
  for (const x of [x0, x0 + room.w]) cover.box(.12,y - 2.6,room.d,x,(y+2.6)/2,room.z,tile);
}
