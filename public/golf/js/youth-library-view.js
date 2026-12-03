import * as THREE from 'three';
import { LIBRARY_WALL_HEIGHT } from './venue-interiors.js';

// Oak millwork, blue upholstery, dark bulkheads and striped tile from the library tour.
export const LIBRARY_PAINT = { white: 0xf3f1ec, charcoal: 0x414c5d };
const OAK = 0xe1be86;
const DARK_OAK = 0xb29160;
const ACCENTS = [0x19859a, 0xe4ab38, 0xa53878];
const BOOKS = [0x2e4a62, 0x4e7289, 0xa66739, 0x87434b, 0xc9b995, 0x6b8467, 0xc9a748, 0xd1d3ca, 0x5b4875, 0x292d3a];
const CARPET = [0x12637a, 0x2c8296, 0x599caf, 0x88b2b8, 0x2f7486];

function timber(m, a, b, width, colour) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const v = to.clone().sub(from);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize());
  const matrix = new THREE.Matrix4().makeRotationFromQuaternion(turn).setPosition(from.lerp(to, .5));
  m.geometry(new THREE.BoxGeometry(width, v.length(), width), colour, matrix);
}

export const LIBRARY_PROPS = {
  'library-desk'(m, L, D, h, hex) {
    m.box(L, 0.10, D * .94, 0, .05, .02, hex(0x303238));
    m.box(L * .98, .83, D * .87, 0, .48, .04, hex(OAK));
    m.box(L, .065, D * .82, 0, .918, -D * .07, hex(0xf0efe5));
    m.box(.067, .88, D * .82, -L * .49, .45, -D * .07, hex(0xf0efe5));
    m.box(L * .33, .76, .19, L * .316, .63, -D * .43, hex(0x343b44));
    m.box(.47, .064, .023, -L * .04, .793, -D * .40, hex(0x535a60));
    for (const x of [L * .19, L * .38]) {
      m.box(.08, .19, .075, x, 1.026, .077, hex(0x40434a));
      m.box(.38, .245, .045, x, h - .083, .07, hex(0x343b44));
    }
  },
  'library-cabinets'(m, L, D, h, hex) {
    const wood = hex(OAK);
    m.box(L, h - .06, D, 0, .03 + (h - .06) / 2, 0, wood);
    m.box(L + .035, .06, D + .035, 0, h - .03, 0, hex(0xf0ece0));
    for (let i = 1; i <= 6; i++) {
      const x = L * (i / 7 - .5);
      m.box(.009, .76, .01, x, .45, -D / 2 - .003, hex(DARK_OAK));
      m.box(.014, .103, .019, x - .047, .59, -D / 2 - .013, hex(0x515454));
    }
  },
  'library-stack'(m, L, D, h, hex, prop, variant) {
    const oak = hex(OAK), back = hex(DARK_OAK);
    const shelves = h > 1.45 ? 5 : h >= 1.10 ? 4 : 3;
    const rows = Math.ceil(L / 1.05);
    const spacing = L / rows, bottom = .08, span = (h - bottom - .04) / shelves;
    m.box(L, h - .04, .038, 0, h / 2, prop.double ? 0 : D / 2 - .019, back);
    for (let i = 0; i <= rows; i++) {
      const x = Math.max(-L / 2 + .022, Math.min(L / 2 - .022, -L / 2 + spacing * i));
      m.box(.044, h, D, x, h / 2, 0, oak);
    }
    for (let i = 0; i <= shelves; i++) m.box(L, .032, D, 0, bottom + i * span, 0, oak);
    const colors = BOOKS.map(hex), labels = hex(0xd7d7c8);
    for (const side of prop.double ? [-1, 1] : [-1]) {
      for (let bay = 0; bay < rows; bay++) for (let level = 0; level < shelves; level++) {
        const baseX = -L / 2 + bay * spacing + .043;
        const baseY = bottom + .016 + level * span;
        const z = side * (D / 2 - .037);
        let offset = 0;
        const count = Math.floor((spacing - .08) / .055);
        for (let i = 0; i < count; i++) {
          const seed = (31 * variant + i * 23 + level * 11 + bay * 43 + side * 7) >>> 0;
          const w = .028 + (seed % 5) * .008;
          const bookH = Math.min(span - .04, .133 + (seed % 9) * .012);
          const x = baseX + offset;
          offset += w + (i % 7 === 5 ? .038 : .005);
          if (offset > spacing - .075) break;
          m.quad([x, baseY, z], [x + w, baseY, z], [x + w, baseY + bookH, z], [x, baseY + bookH, z],
            colors[(seed >>> 2) % colors.length], [0, 0, side]);
          if (i % 3 === 0) {
            const zz = z + side * .001;
            m.quad([x, baseY + .014, zz], [x + w, baseY + .014, zz], [x + w, baseY + .032, zz],
              [x, baseY + .032, zz], labels, [0, 0, side]);
          }
        }
      }
    }
  },
  'library-nook'(m, L, D, h, hex, prop) {
    const wood = hex(OAK), tone = hex(ACCENTS[prop.accent]);
    const knee = h * .67, sill = .19, post = .128;
    m.box(L, sill, D, 0, sill / 2, 0, wood);
    m.box(L - .19, .13, D - .09, 0, sill + .065, 0, tone);
    const sides = [-1, 1];
    for (const side of sides) {
      const x = side * (L / 2 - post / 2);
      m.box(post, knee, D, x, knee / 2, 0, wood);
      m.box(.038, knee - sill, D - .10, x - side * .067, (knee + sill) / 2, 0, tone);
      for (const z of sides.map(s => s * (D / 2 - .06))) {
        timber(m, [x,knee,z], [0,h - .065,z], post, wood);
        timber(m, [x * .94,knee - .06,z], [0,h - .164,z], .06, tone);
      }
      m.quad([x,knee,-D / 2], [0,h,D * -.5], [0,h,D * .5], [x,knee,D / 2], wood, [side,1,0]);
    }
  },
  'library-tree'(m, L, D, h, hex) {
    const wood = hex(OAK), top = LIBRARY_WALL_HEIGHT - .07;
    m.box(L, h, D, 0, h / 2, 0, wood);
    for (const [x, z] of [[-1.22, -.4], [.96, -.45], [.42, 1.05], [-.55, .76]]) {
      timber(m, [0,h - .07,0], [x,top,z], .15, wood);
    }
  },
  'library-computers'(m, L, D, h, hex) {
    const wood = hex(OAK), frame = hex(0x373e44), screen = hex(0x889da9);
    m.box(L, .056, D * .76, 0, .743, D * .092, wood);
    for (const x of [-.46, .46]) m.box(.081, .71, D * .69, L * x, .355, D * .07, wood);
    for (const x of [-L / 3, 0, L / 3]) {
      m.box(.12, .17, .15, x, .838, D * .28, frame);
      m.box(.49, .328, .052, x, h - .164, D * .24, frame);
      m.box(.448, .269, .007, x, h - .157, D * .24 - .03, screen);
      m.box(.38, .018, .151, x, .783, .019, frame);
    }
  },
  'library-sofa'(m, L, D, h, hex) {
    const cloth = hex(0x237b9a), cushion = hex(0x66717d), legs = hex(0x292d2e);
    m.box(L * .93, .23, D * .94, 0, .245, 0, cloth);
    m.box(L * .90, h - .35, .164, 0, (.35 + h) / 2, D * .39, cloth);
    for (const side of [-1, 1]) {
      m.box(.15, .26, D, side * (L / 2 - .075), .50, 0, cloth);
      for (const z of [-D * .37, D * .37]) m.box(.039, .145, .043, side * L * .4, .072, z, legs);
    }
    const span = (L - .31) / 3;
    for (const i of [-1, 0, 1]) m.box(span - .021, .104, D * .71, i * span, .414, -D * .074, cushion);
  },
  'library-table'(m, L, D, h, hex) {
    const legs = hex(0x2c3338);
    m.box(L, .039, D, 0, h - .019, 0, hex(0xe2c698));
    for (const x of L > 1.1 ? [-L * .39, L * .39] : [0]) {
      m.box(.037, h - .04, .04, x, (h - .04) / 2, 0, legs);
      m.box(Math.min(.29, L * .50), .025, D * .55, x, .0125, 0, legs);
    }
  },
  'library-slat-screen'(m, L, D, h, hex) {
    const wood = hex(OAK);
    m.box(.084, h, D, -L / 2 + .042, h / 2, 0, wood);
    m.box(.084, h, D, L / 2 - .042, h / 2, 0, wood);
    m.box(L, .084, D, 0, h - .042, 0, wood);
    const hinge = .23 * L, lower = x => .44 + (x > hinge ? (x - hinge) * .61 : (hinge - x) * .65);
    for (let x = -L / 2 + .12; x < L / 2 - .08; x += .145) {
      const y = lower(x);
      m.box(.047, h - y, D * .46, x, (h + y) / 2, 0, wood);
    }
    for (const offset of [0, .15, .3]) {
      const left = -L / 2 + .04, right = L / 2 - .04;
      timber(m, [left,lower(left) - offset,0], [hinge,.44 - offset,0], .066, wood);
      timber(m, [hinge,.44 - offset,0], [right,lower(right) - offset,0], .066, wood);
    }
  },
  'library-ottoman'(m, L, D, h, hex, prop) {
    m.beam([0,.035,0],[0,h - .025,0],L * .50,L * .475,hex(ACCENTS[prop.accent]),14);
  },
};

function floorTile(m, points, shade, corner) {
  if (!corner) {
    m.quad(...points, shade, [0, 1, 0]);
    return;
  }
  const { left, front, run, rise } = corner;
  const distance = p => (p[0] - left) / run + (p[2] - front) / rise - 1;
  const clipped = [];
  for (let i = 0; i < 4; i++) {
    const a = points[i], b = points[(i + 1) % 4], da = distance(a), db = distance(b);
    if (da >= 0) clipped.push(a);
    if ((da < 0) !== (db < 0)) {
      const t = da / (da - db);
      clipped.push([a[0] + (b[0] - a[0]) * t, a[1], a[2] + (b[2] - a[2]) * t]);
    }
  }
  for (let i = 1; i + 1 < clipped.length; i++) m.tri(clipped[0], clipped[i], clipped[i + 1], shade, [0, 1, 0]);
}

export function libraryBase(m, library, shade) {
  const { left, right, front, back, run, rise } = library;
  const outline = [[left,front+rise],[left+run,front],[right,front],[right,back],[left,back]];
  for (const [i, [x,z]] of outline.entries()) {
    const [nx,nz] = outline[(i + 1) % outline.length];
    m.quad([x,-.18,z],[nx,-.18,nz],[nx,0,nz],[x,0,z],shade,[nz-z,0,x-nx]);
  }
}

export function libraryFloor(m, room, layout, hex) {
  const x0 = room.x - room.w / 2, z0 = room.z - room.d / 2;
  const corner = room.name === 'front desk circulation' ? layout.library : null;
  const geometric = ['middle reader area', 'storytime', 'program room'].includes(room.name);
  const roomRug = room.name === 'young adult area';
  const nx = Math.ceil(room.w / .71), nz = Math.ceil(room.d / .71);
  const w = room.w / nx, d = room.d / nz;
  const grey = [0x989ca0, 0x9fa3a5, 0x92989d, 0x9fa1a1, 0x989ea2].map(hex);
  const blues = CARPET.map(hex);
  const threads = [0xaeb4b7, 0x999fa3, 0xa1a6a8, 0x979da0, 0xa2a6a8].map(hex);
  const rug = [0x286c84, 0x839e9d, 0xa4694b, 0xc2b28e, 0x395c6b].map(hex);
  const fixtures = layout.props.filter(p => Math.abs(p.x - room.x) < (p.w + room.w) / 2 + .65 &&
    Math.abs(p.z - room.z) < (p.d + room.d) / 2 + .65);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = x0 + i * w, z = z0 + j * d, y = .003;
    const points = [[x,y,z], [x + w,y,z], [x + w,y,z + d], [x,y,z + d]];
    const s = (i * 19 + j * 13) % 5;
    // Small contact shadows under the furnishings share the floor mesh and the scene's light.
    let light = 1;
    for (const p of fixtures) {
      const dx = Math.max(0, Math.abs(x + w / 2 - p.x) - p.w / 2);
      const dz = Math.max(0, Math.abs(z + d / 2 - p.z) - p.d / 2);
      light = Math.min(light, .76 + .56 * (dx + dz));
    }
    const shade = color => light === 1 ? color : color.map(c => c * light);
    if (geometric) {
      const b = points[(i + j) % 4], c = points[(i + j + 2) % 4];
      const middle = [b[0] * .34 + c[0] * .66, y, b[2] * .34 + c[2] * .66];
      for (let n = 0; n < 4; n++) m.tri(points[n], points[(n + 1) % 4], middle, shade(blues[(s + n * (j % 2 + 1)) % 5]), [0, 1, 0]);
      continue;
    }
    const onRug = roomRug && Math.abs(x - room.x) < 2.5 && Math.abs(z - room.z) < 2.35;
    floorTile(m, points, shade(onRug ? rug[s] : grey[s]), corner);
    if (s > 1 && !onRug) {
      const a = i % 2 ? [.54,.76] : [.08,.22], b = j % 2 ? [.05,.96] : [.18,.83];
      floorTile(m, [[x + a[0]*w,y+.001,z + b[0]*d], [x + a[1]*w,y+.001,z + b[0]*d],
        [x + a[1]*w,y+.001,z + b[1]*d], [x + a[0]*w,y+.001,z + b[1]*d]], shade(threads[s]), corner);
    }
  }
}

export function libraryMillwork(m, layout, hex) {
  const { left, right, front, back, vestibule } = layout.library;
  const wood = hex(OAK), dark = hex(LIBRARY_PAINT.charcoal);
  const colored = [0xdba43e, 0xa73e79, 0x493a76, 0x137c90].map(hex);
  m.box(7.8,.92,.16,-4.7,2.84,1.5,dark);
  m.box(.12,2.3,9.12,-8.54,1.15,6.11,hex(LIBRARY_PAINT.white));
  m.box(4.55,2.2,.11,-7.60,1.55,-5.78,hex(0xece9db));
  for (const [i, shade] of colored.entries()) {
    m.box(i === 3 ? .73 : .22,2.28,.125,-5.64 + i * .24 + (i === 3 ? .24 : 0),1.54,-5.78,shade);
  }
  for (let i = 0; i < 9; i++) {
    const shade = i % 3 ? wood : colored[Math.floor(i / 3) % colored.length];
    m.box(.066,2.24,.078,-10.15 + i * .081,1.54,-5.85,shade);
  }
  m.box(.12, .61, 9.75, right - .087, 2.83, -10.5, dark);

  // Interior faces of the three street-facing window bays on each frontage.
  const frame = hex(0x586772), glass = hex(0xc4dceb), light = hex(0xe4edf0);
  function windows(centers, across, wall) {
    for (const c of centers) {
      const length = 4.25, y = 2.37, h = 1.03;
      const inward = (span, height, thickness, along, at, inset, shade) =>
        m.box(across ? span : thickness, height, across ? thickness : span,
          across ? along : wall + inset, at, across ? wall + inset : along, shade);
      inward(length, h, .038, c, y, .105, frame);
      inward(length - .12, h - .10, .032, c, y, .126, glass);
      inward(length - .12, .32, .023, c, y + .295, .147, light);
      inward(length + .13, .075, .108, c, y - h / 2 - .026, .134, wood);
      for (const n of [-1, 1]) inward(.036, h, .03, c + n * length / 6, y, .148, frame);
    }
  }
  windows([-5.65, 1.42, 8.45], true, front);
  windows([-6.7, -.65, 5.40], false, left);

  const latch = hex(0x545c62);
  for (const [x, z, w, h] of [[left + 4.42, vestibule, 2.38, 1.05], [left + 1.37, vestibule, .78, .87]]) {
    for (const side of [-1, 1]) {
      m.box(w,h,.033,x,1.55,z + side * .089,latch);
      m.box(w - .11,h - .11,.037,x,1.55,z + side * .102,glass);
    }
  }
  // The teen-lounge opening has the high charcoal surround and the triangular side panel.
  const panelX = -7.48, plane = 1.485;
  m.box(.92,2.30,.065,panelX,1.15,plane,hex(0xe2dfd7));
  for (let j = 0; j < 8; j++) for (let i = 0; i < 3; i++) {
    const x = panelX - .40 + i * .28, y = .08 + j * .268, z = plane - .037;
    const a = [x,y,z], b = [x+.21,y,z], c = [x+.105,y+.17,z];
    m.tri(a,b,c,hex(i % 2 ? 0x3e4249 : j % 3 ? 0xbac1bf : 0x687177),[0,0,-1]);
  }
  // Pale frames and a tall teal door accent mark the public programming area.
  m.box(1.64,2.59,.054,5.4,1.30,back - .09,hex(0x217b8d));
}

export function libraryCeiling(cover, layout, hex, panel) {
  const { left, right, front, back, run, rise } = layout.library;
  const y = LIBRARY_WALL_HEIGHT + .012;
  const tile = hex(0xe0ddd3), seam = hex(0xc6c2b7), light = hex(0xf7f4e9);
  panel(cover, [left,y,front + rise], [right - left,0,0], [0,0,back - front - rise], tile, [0,-1,0], 1.21);
  panel(cover, [left + run,y,front], [right - left - run,0,0], [0,0,rise], tile, [0,-1,0], 1.21);
  cover.tri([left,y,front+rise],[left+run,y,front],[left+run,y,front+rise],tile,[0,-1,0]);
  for (let x = left + 1.22; x < right; x += 1.22) {
    const start = x >= left + run ? front : front + (1 - (x - left) / run) * rise;
    cover.box(.009,.008,back - start,x,y-.006,(start+back)/2,seam);
  }
  for (let z = front + .62; z < back; z += .62) {
    const start = z >= front + rise ? left : left + (1 - (z - front) / rise) * run;
    cover.box(right - start,.008,.009,(right+start)/2,y-.006,z,seam);
  }
  for (const z of [-12.9, -8.4, -3.2, 2.7, 7.7]) {
    for (let x = -11.2; x <= 12.5; x += 4.7) cover.box(4.26,.023,.135,x,y-.032,z,light);
  }

  // The circulation canopy uses an open lattice with sparse painted diagonals.
  const wood = hex(OAK), top = 2.83, startX = -10.04, startZ = -10.43, step = 1.38;
  for (let i = 0; i <= 4; i++) {
    const x = startX + i * step;
    cover.box(.080,.116,step * 3,x,top,startZ + step * 1.5,wood);
  }
  for (let j = 0; j <= 3; j++) {
    const z = startZ + j * step;
    cover.box(step * 4,.116,.080,startX + step * 2,top,z,wood);
  }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const x = startX + i * step, z = startZ + j * step;
    const a = [x,top,z + (j % 2) * step], b = [x + step,top,z + ((j + 1) % 2) * step];
    timber(cover,a,b,.074,(i + j) % 3 === 1 ? hex(ACCENTS[(i + 2 * j) % 3]) : wood);
  }
}

export function librarySigns(group, layout) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const pen = canvas.getContext('2d');
  const messages = [
    ['LILLIAN DESMARIAS YOUTH LIBRARY', -7.73, 2.22, -5.859, 3.77, .31, Math.PI, '#242a2d'],
    ['INSPIRE. EXCITE. ENCOURAGE.', layout.library.right - .154, 2.83, -10.5, 8.68, .53, -Math.PI / 2, '#f7f3ea'],
    ['TEEN LOUNGE', -4.67, 2.86, 1.407, 3.42, .44, Math.PI, '#fff9ee'],
  ];
  const positions = [], uv = [];
  for (const [i, sign] of messages.entries()) {
    const [text,x,y,z,w,h,yaw,fill] = sign;
    pen.font = '700 41px sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = fill;
    pen.fillText(text,512,(i + .51) * 64,974);
    for (const [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
      positions.push(x + (a - .5) * w * Math.cos(yaw), y + (b - .5) * h, z - (a - .5) * w * Math.sin(yaw));
      uv.push(a,1 - (i + 1 - b) / messages.length);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  const sign = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
  sign.name = 'Library lettering';
  sign.userData.ownedTexture = texture;
  group.add(sign);
}
