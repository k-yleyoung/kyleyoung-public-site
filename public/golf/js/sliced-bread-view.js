import * as THREE from 'three';
import { slicedBreadTexture } from './sliced-bread-art.js';
import { Mesher } from './vehicles-view.js';

const WALL = .15;
const UP = [0, 1, 0];
const DOWN = [0, -1, 0];
const shade = value => new THREE.Color(value).toArray();
const C = {
  wall: shade(0xb9b6ac), hall: shade(0xd0c6b6), trim: shade(0x534d40), slab: shade(0x353637),
  metal: shade(0x8b8e8d), window: shade(0xaaa9a0), black: shade(0x292b2a), dark: shade(0x33312b),
  walnut: shade(0x534335), grainEdge: shade(0x7f6b51), chair: shade(0x878477),
  machine: shade(0xbab39e), machineDark: shade(0x99917f), steel: shade(0x676b67), motor: shade(0x414441),
  castIron: shade(0x79705e), brass: shade(0xa3855f), rust: shade(0x6b5140), paper: shade(0xf3ece0),
  ceiling: shade(0xc4c2b8), grid: shade(0x9c9a90), lamp: shade(0xffe8ae), white: shade(0xeee5d3),
};

function colouredMesh(group, name, m, unlit = false) {
  const material = unlit ? new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    : new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(m.build(), material);
  mesh.name = name;
  group.add(mesh);
}

function textured(group, name, art, points, {
  uv = [0, 0, 1, 0, 1, 1, 0, 1], alpha = false, lit = true,
} = {}) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  const texture = slicedBreadTexture(art);
  const options = { map: texture, side: THREE.DoubleSide, transparent: alpha, depthWrite: !alpha };
  const material = lit ? new THREE.MeshLambertMaterial(options) : new THREE.MeshBasicMaterial(options);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.userData.ownedTexture = texture;
  group.add(mesh);
  return mesh;
}

function xPlate(x0, x1, y0, y1, z) {
  return [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];
}

function zPlate(z0, z1, y0, y1, x) {
  return [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]];
}

function span(m, alongX, fixed, a, b, y0, y1, depth, colour) {
  const length = b - a;
  if (length < .004 || y1 - y0 < .004) return;
  const middle = (a + b) / 2;
  m.box(alongX ? length : depth, y1 - y0, alongX ? depth : length,
    alongX ? middle : fixed, (y0 + y1) / 2, alongX ? fixed : middle, colour);
}

function windows(group, m, style, alongX, fixed, a, b, height, toward) {
  const darkGlass = style === 'wood-glass';
  const y0 = style === 'tall-window' ? .19 : darkGlass ? .24 : .81;
  const y1 = darkGlass ? 2.15 : 2.54;
  const frame = darkGlass ? C.walnut : C.window;
  span(m, alongX, fixed, a, b, 0, y0, WALL, darkGlass ? C.walnut : C.wall);
  span(m, alongX, fixed, a, b, y1, height, WALL, C.wall);
  const line = fixed + toward * WALL * .11;
  if (darkGlass) {
    span(m, alongX, line, a, b, y0 + .022, y1 - .035, .023, shade(0x535b52));
  } else {
    const points = alongX ? xPlate(a, b, y0 + .035, y1 - .015, line)
      : zPlate(a, b, y0 + .035, y1 - .015, line);
    textured(group, 'Daylight through the gallery window', 'daylight', points, { lit: false });
  }
  const edge = .055;
  for (const y of [y0 + .029, (y0 + y1) / 2, y1 - .023]) {
    span(m, alongX, line + toward * .015, a, b, y - .021, y + .021, .054, frame);
  }
  const count = darkGlass ? 5 : 3;
  for (let i = 0; i < count; i++) {
    const at = a + edge + (b - a - 2 * edge) * i / (count - 1);
    span(m, alongX, line + toward * .017, at - edge / 2, at + edge / 2, y0, y1, .056, frame);
  }
  if (darkGlass) {
    for (const shift of [-.075, .075]) {
      const at = (a + b) / 2 + shift;
      span(m, alongX, line + toward * .075, at - .014, at + .014, 1.03, 1.18, .039, C.brass);
    }
  }
}

function floor(group, m, room) {
  const left = room.x - room.w / 2, top = room.z - room.d / 2;
  m.box(room.w, .14, room.d, room.x, -.075, room.z, C.slab);
  if (room.finish === 'carpet') {
    const points = [[left, .002, top], [left + room.w, .002, top],
      [left + room.w, .002, top + room.d], [left, .002, top + room.d]];
    const w = room.w / 1.22, d = room.d / 1.22;
    textured(group, 'Charcoal woven carpet', 'carpet', points, { uv: [0, 0, w, 0, w, d, 0, d] });
  } else {
    const cols = Math.ceil(room.w / .81), rows = Math.ceil(room.d / .81);
    const width = room.w / cols, depth = room.d / rows;
    const palette = [0x9d9787, 0x9c9382, 0xa19a8c, 0xa09a86, 0x9a9487].map(shade);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = left + i * width, z = top + j * depth;
      m.quad([x, .003, z], [x + width - .004, .003, z], [x + width - .004, .003, z + depth - .004],
        [x, .003, z + depth - .004], palette[(i * 13 + j * 7 + i * j) % palette.length], UP);
    }
  }
}

function roomShell(group, m, layout) {
  const { right, publicWest, south, galleryNorth, galleryHeight, hallHeight } = layout.slicedBread;
  for (const room of layout.rooms) floor(group, m, room);
  for (const [index, [x0, z0, x1, z1]] of layout.walls.entries()) {
    const finish = layout.wallFinishes[index];
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const fixed = alongX ? z0 : x0;
    const [a, b] = alongX ? [x0, x1] : [z0, z1];
    const height = finish === 'hall' || (!alongX && fixed === publicWest) ? hallHeight : galleryHeight;
    const colour = finish === 'hall' ? C.hall : C.wall;
    if (['window', 'tall-window', 'wood-glass'].includes(finish)) {
      const toward = alongX || fixed === right ? -1 : 1;
      windows(group, m, finish, alongX, fixed, a, b, galleryHeight, toward);
      if (height > galleryHeight) span(m, alongX, fixed, a, b, galleryHeight, height, WALL, C.hall);
      continue;
    }
    span(m, alongX, fixed, a, b, .084, height, WALL, colour);
    span(m, alongX, fixed, a, b, 0, .084, WALL + .018, C.trim);
  }
  for (const door of layout.doors) {
    const alongX = door.heading === 0;
    const fixed = alongX ? door.z : door.x;
    const middle = alongX ? door.x : door.z;
    const low = middle - door.width / 2, high = middle + door.width / 2;
    const head = door.height, top = door.style === 'hall' ? hallHeight : galleryHeight;
    const frame = door.exit ? C.metal : door.style === 'hall' ? C.walnut : C.window;
    span(m, alongX, fixed, low, high, head, top, WALL, C.wall);
    span(m, alongX, fixed, low, low + .054, 0, head, WALL + .030, frame);
    span(m, alongX, fixed, high - .054, high, 0, head, WALL + .030, frame);
    span(m, alongX, fixed, low, high, head - .055, head, WALL + .027, frame);
    if (door.exit) {
      m.box(door.width - .10, .013, .77, door.x, .009, south - .53, C.dark);
      m.box(door.width - .11, .014, .073, door.x, .010, door.z, C.metal);
    }
  }
  const windowVestibule = galleryNorth + 1.49;
  m.box(1.04, .010, 1.68, right - .60, .009, windowVestibule, shade(0xd7d5c8));
  m.box(.71, .011, 1.18, right - .54, .017, windowVestibule, C.dark);
}

function ceiling(group, layout) {
  const { galleryHeight, publicWest, right } = layout.slicedBread;
  const m = new Mesher(), glow = new Mesher();
  const gridColours = [0xc8c7bf, 0xc7c7bd, 0xcdcbc2, 0xc5c3b9, 0xc8c6be].map(shade);
  const spacing = .61;
  const galleryLights = new Set([2, 5, 8].flatMap(i => [4, 8, 12, 16].map(j => i + ',' + j)));
  for (const room of layout.rooms) {
    const left = room.x - room.w / 2, north = room.z - room.d / 2;
    const cols = Math.ceil(room.w / spacing), rows = Math.ceil(room.d / spacing);
    const dx = room.w / cols, dz = room.d / rows;
    const y = room.height;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = left + i * dx, z = north + j * dz, gap = .004;
      const lamp = room.name === 'visitor exhibit' ? galleryLights.has(i + ',' + (rows - 1 - j))
        : i % 7 === 2 && j % 7 === 3;
      const colour = gridColours[(i * 5 + j * 7 + i * j) % gridColours.length];
      const panel = (target, lift, inset, fill) => target.quad(
        [x + inset, y + lift, z + inset], [x + dx - inset, y + lift, z + inset],
        [x + dx - inset, y + lift, z + dz - inset], [x + inset, y + lift, z + dz - inset], fill, DOWN);
      panel(m, 0, gap, colour);
      panel(m, .005, 0, C.grid);
      if (lamp) panel(glow, -.012, .023, C.lamp);
      if (room.name === 'visitor exhibit' && (i === 5 && [2, 14].includes(j) || i === 8 && j === 10)) {
        const w = dx * .78;
        for (let k = 0; k < 7; k++) {
          const sub = z + .11 + k * (dz - .18) / 7;
          m.quad([x + .062, y - .018, sub], [x + w, y - .018, sub], [x + w, y - .018, sub + .014],
            [x + .062, y - .018, sub + .014], shade(0x67675e), DOWN);
        }
      }
    }
  }
  const bannerZ = layout.slicedBread.bannerZ;
  const faceBottom = galleryHeight - .355;
  // The fascia hangs just below the ceiling across the approach to the reception desk.
  m.box(right - publicWest - .065, galleryHeight - faceBottom, .112,
    (publicWest + right) / 2, (galleryHeight + faceBottom) / 2, bannerZ, C.ceiling);
  textured(group, 'Greatest City Since fascia', 'banner',
    xPlate(publicWest + .028, right - .028, faceBottom + .015, galleryHeight - .025, bannerZ + .057));
  colouredMesh(group, 'Acoustic ceiling and diffusers', m, true);
  const lights = new THREE.Mesh(glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  lights.name = 'Recessed fluorescent panels';
  group.add(lights);
}

function disc(m, x, y, z, radius, depth, colour, sides = 24) {
  const matrix = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z);
  m.geometry(new THREE.CylinderGeometry(radius, radius, depth, sides), colour, matrix);
}

function slicer(group, m, { x, z, w, d, h }) {
  const shelf = .54;
  const bottom = shelf + .045, head = h - .077;
  const side = .062;
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  m.box(w + .152, shelf, d + .23, x, shelf / 2, z, C.black);
  m.box(w + .19, .076, d + .25, x, shelf - .025, z, C.dark);
  m.box(w + .18, .057, d + .15, x, head + .051, z, C.black);
  m.box(w + .122, .068, d + .116, x, head + .011, z, C.dark);
  for (const a of [x0, x1]) for (const b of [z0, z1]) {
    m.box(side, head - bottom, side, a, (head + bottom) / 2, b, C.black);
  }
  for (const y of [bottom, head]) {
    for (const at of [z0, z1]) m.box(w + side, .044, .055, x, y, at, C.black);
    for (const at of [x0, x1]) m.box(.055, .044, d, at, y, z, C.black);
  }

  const relic = new Mesher();
  // Patinated cast base, a hollow lower crossbar and fasteners visible through the glass.
  for (const sideZ of [z - .21, z + .15]) {
    relic.box(1.29, .112, .13, x, .69, sideZ, C.rust);
    relic.box(1.16, .091, .108, x, .86, sideZ, C.brass);
    for (const offset of [-.53, .53]) {
      relic.box(.13, .28, .13, x + offset, .745, sideZ, C.castIron, 0, 0, offset * .25);
      disc(relic, x + offset, .716, sideZ - .071, .048, .029, C.brass, 12);
      disc(relic, x + offset, .716, sideZ - .090, .026, .024, C.rust, 8);
    }
  }
  relic.box(1.34, .071, .61, x, .984, z, C.machineDark);
  relic.box(1.43, .052, .63, x, 1.065, z, C.machine);
  relic.box(1.35, .061, .041, x, 1.324, z - .235, C.machine);
  relic.box(1.32, .049, .063, x, 1.11, z - .24, C.machine);
  for (const [at, wide] of [[-.62, .074], [-.16, .10], [.60, .082]]) {
    relic.box(wide, .253, .082, x + at, 1.232, z - .237, C.machine);
    disc(relic, x + at, 1.295, z - .289, .019, .020, C.castIron, 8);
  }
  for (const [at, y, size] of [[.24, 1.205, .112], [.11, 1.277, .091], [-.02, 1.22, .071], [-.40, 1.218, .078]]) {
    disc(relic, x + at, y, z - .177, size, .055, C.castIron, 16);
    for (let i = 0; i < 12; i++) {
      const a = Math.PI * 2 * i / 12;
      relic.box(.031, .027, .045, x + at + size * Math.cos(a), y + size * Math.sin(a), z - .181,
        C.brass, 0, 0, a);
    }
    disc(relic, x + at, y, z - .224, .026, .025, C.steel, 12);
  }
  // The cylindrical drive motor and tall ivory housing read from opposite sides of the case.
  relic.box(.47, .065, .46, x + .36, 1.36, z, C.steel);
  disc(relic, x + .37, 1.512, z + .005, .202, .281, C.motor, 28);
  for (const at of [-.146, .12]) disc(relic, x + .37, 1.512, z + at, .211, .032, C.steel);
  disc(relic, x + .37, 1.514, z - .171, .101, .025, C.motor);
  disc(relic, x + .37, 1.514, z - .19, .048, .021, C.steel);
  for (let i = 0; i < 11; i++) relic.box(.114, .009, .013, x + .37, 1.46 + i * .008, z - .187, C.castIron);
  relic.box(.27, .58, .32, x - .22, 1.64, z + .044, C.machine);
  relic.box(.054, .49, .337, x - .363, 1.62, z + .04, C.machineDark);
  relic.box(.29, .076, .334, x - .206, 1.909, z + .044, C.machine, 0, 0, -.19);
  relic.box(.118, .319, .017, x - .207, 1.588, z - .128, C.steel);
  relic.box(.040, .325, .019, x - .201, 1.593, z - .140, C.castIron);
  for (let i = 0; i < 6; i++) {
    const at = -.43 - i * .032;
    relic.beam([x + at, 1.423, z - .18], [x + at, 1.423, z + .15], .018, .018, C.steel, 8);
  }
  relic.box(.28, .082, .09, x - .52, 1.404, z - .205, C.machine);
  const age = [
    [shade(0xb1a993), shade(0xaca38d)], [shade(0xb2ab96), shade(0xaaa18a)],
    [shade(0x725944), shade(0x674f40)],
  ];
  for (let i = 0; i < 59; i++) {
    const px = x - .64 + ((i * 43) % 59) / 59 * 1.29;
    const y = [1.102, 1.311, .65][i % 3] + ((i * 7) % 9) * .004;
    const front = z - (i % 3 === 2 ? .281 : .271);
    const r = .003 + ((i * 13) % 11) * .0015;
    relic.tri([px - r, y, front], [px, y + r, front], [px + r * 1.4, y - r * .32, front],
      age[i % 3][i % 2], [0, 0, -1]);
  }
  colouredMesh(group, 'Original slicer, drive motor and cast housing', relic);

  const glazing = new THREE.MeshPhongMaterial({
    color: 0xc1ccd0, transparent: true, opacity: .115, shininess: 105,
    depthWrite: false, side: THREE.DoubleSide,
  });
  const glass = new THREE.Group();
  glass.name = 'Glass of the slicer case';
  const paneY = (bottom + head) / 2, paneHeight = head - bottom - .03;
  for (const [px, pz, turn, width] of [[x, z0 + .006, 0, w], [x, z1 - .006, 0, w],
    [x0 + .006, z, Math.PI / 2, d], [x1 - .006, z, Math.PI / 2, d]]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(width - .06, paneHeight), glazing);
    pane.position.set(px, paneY, pz);
    pane.rotation.y = turn;
    pane.renderOrder = 3;
    glass.add(pane);
  }
  group.add(glass);
  const reflection = new THREE.MeshBasicMaterial({
    color: 0xffebce, opacity: .20, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  for (const [dx, y, width] of [[-.49, 1.82, .37], [-.59, 1.67, .19], [.46, 1.94, .28]]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(width, .026), reflection);
    strip.position.set(x + dx, y, z0 - .004);
    strip.renderOrder = 4;
    group.add(strip);
  }
  for (const [offset, y] of [[-.33, .37], [.20, .27]]) {
    m.box(.26, .22, .018, x + offset, y, z0 - .124, C.paper, .11, 0, -.06);
    m.box(.20, .082, .023, x + offset, y + .053, z0 - .135, C.castIron, .11, 0, -.06);
  }
}

function desk(group, m, { x, z, w, d, h }) {
  const shape = [[-.49, -.46], [.39, -.47], [.49, -.26], [.49, .19],
    [.40, .37], [.19, .48], [-.26, .49], [-.44, .37], [-.49, .18]];
  const outline = shape.map(([u, v]) => [x + u * w, z + v * d]);
  const wood = slicedBreadTexture('wood'), top = slicedBreadTexture('stone');
  const edgeMaterial = new THREE.MeshLambertMaterial({ map: wood, side: THREE.DoubleSide });
  const topMaterial = new THREE.MeshPhongMaterial({ map: top, shininess: 18, side: THREE.DoubleSide });
  for (let i = 0; i < outline.length; i++) {
    const [ax, az] = outline[i], [bx, bz] = outline[(i + 1) % outline.length];
    const width = Math.hypot(bx - ax, bz - az);
    const angle = -Math.atan2(bz - az, bx - ax);
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(width, h - .090), edgeMaterial);
    tile.position.set((ax + bx) / 2, h / 2, (az + bz) / 2);
    tile.rotation.y = angle;
    tile.name = 'Curved visitor desk woodwork';
    if (i === 0) tile.userData.ownedTexture = wood;
    group.add(tile);
    for (const y of [.08, .14, h - .10]) {
      m.box(width + .01, y === .08 ? .080 : .043, .043, (ax + bx) / 2, y, (az + bz) / 2,
        y === .14 ? C.grainEdge : C.walnut, 0, angle, 0);
    }
    const u = (bx - ax) / width, v = (bz - az) / width;
    if (width >= .30) for (const t of [.073, width - .073]) {
      m.box(.047, h - .255, .029, ax + u * t, h / 2 - .007, az + v * t, C.grainEdge, 0, angle, 0);
    }
  }
  const cap = new THREE.Shape(outline.map(([a,b]) => new THREE.Vector2(x + (a - x) * 1.035, -z - (b - z) * 1.058)));
  const deskTop = new THREE.Mesh(new THREE.ExtrudeGeometry(cap, { depth: .068, bevelEnabled: false, steps: 1 }),
    topMaterial);
  deskTop.position.y = h - .057;
  deskTop.rotation.x = -Math.PI / 2;
  deskTop.name = 'Rounded stone reception counter';
  deskTop.userData.ownedTexture = top;
  group.add(deskTop);
  m.box(.38, .012, .27, x - .49, h + .015, z + .37, shade(0x974141), 0, .11, 0);
  m.box(.22, .012, .20, x + .63, h + .015, z + .18, C.dark, 0, .09, 0);
  for (const [dx, dz] of [[-.11, .19], [.38, -.12], [.65, .23]]) {
    m.box(.11, .22, .025, x + dx, h + .112, z + dz, C.paper, -.11, .17, 0);
    m.box(.074, .074, .027, x + dx, h + .139, z + dz + .011, shade(0xa49978), -.11, .17, 0);
  }
}

function roomProps(group, m, layout) {
  for (const item of layout.props) {
    const { x, z, w, d, h, detail } = item;
    if (item.kind === 'bread-slicer-exhibit') { slicer(group, m, item); continue; }
    if (item.kind === 'sales-desk') { desk(group, m, item); continue; }
    if (item.kind === 'slicer-interpretation-panel') {
      textured(group, 'Otto Rohwedder exhibit panel', 'machine-panel',
        xPlate(x + w / 2, x - w / 2, .025, h, z - .021));
      m.box(w + .012, h - .023, .04, x, h / 2, z + .006, C.brass);
    } else if (item.kind === 'highway-cabinet') {
      m.box(w, h - .05, d, x, h / 2, z, C.dark);
      m.box(w + .029, .042, d + .06, x, h, z, C.black);
      m.box(w + .015, .064, d + .032, x, .065, z, C.dark);
      textured(group, 'Yellow map cabinet doors', 'route-cabinet',
        zPlate(z - d / 2, z + d / 2, .095, h - .047, x - w / 2 - .006));
    } else if (item.kind === 'office-chair') {
      m.box(w, .105, d - .11, x, .48, z, C.chair);
      m.box(w - .08, .51, .137, x, .76, z - .208, C.chair, -.18);
      m.beam([x, .08, z], [x, .433, z], .048, .046, C.metal, 8);
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * .4;
        const px = x + Math.sin(angle) * .23, pz = z + Math.cos(angle) * .23;
        m.beam([x, .115, z], [px, .046, pz], .027, .019, C.dark);
        disc(m, px, .044, pz, .034, .032, C.dark, 9);
      }
    } else if (item.kind === 'guide-rack' || item.kind === 'museum-sign') {
      if (detail === 'wall') {
        for (const [dy, dz] of [[-.52,-.14],[-.52,.12],[-.21,-.14],[-.21,.12]]) {
          m.box(.075, .227, .17, x, h + dy, z + dz, C.paper);
          m.box(.078, .11, .076, x - .012, h + dy + .039, z + dz, C.brass);
        }
      } else if (detail === 'chalkboard') {
        const side = shade(0x4e6066);
        for (const offset of [-w * .45, w * .45]) {
          m.beam([x + offset, .06, z - .15], [x + offset, h, z + .08], .028, .025, C.walnut);
          m.beam([x + offset, .05, z + .19], [x + offset, h, z + .08], .028, .025, C.walnut);
        }
        m.box(w - .06, h - .16, .030, x, h * .51, z + .09, side, .14, 0, 0);
      } else {
        m.box(w * .78, .028, d * .59, x, .035, z, C.black);
        m.beam([x, .04, z], [x, h - .23, z], .023, .022, C.black);
        m.box(w * .98, .037, d * .52, x, h - .13, z, C.dark, -.48, 0, 0);
        if (detail) m.box(w * .88, .041, d * .40, x, h - .10, z - .017, C.paper, -.48, 0, 0);
      }
    } else if (item.kind === 'meeting table') {
      m.box(w, .053, d, x, h - .022, z, shade(0x987b60));
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        m.box(.053, h - .045, .053, x + a * (w / 2 - .15), (h - .045) / 2, z + b * (d / 2 - .12), C.walnut);
      }
    }
  }
}

function galleryArt(group, m, layout) {
  const { publicWest, right, south, galleryNorth, galleryHeight, openingX, openingWidth } = layout.slicedBread;
  const west = publicWest + WALL / 2 + .003;
  const east = right - WALL / 2 - .003;
  const end = galleryNorth + WALL / 2 + .004;
  const left = publicWest + .082, far = right - .078;
  const y0 = .092, y1 = galleryHeight - .021;
  const openingLow = openingX - openingWidth / 2, header = 2.08;
  const edge = (openingLow - left) / (far - left);
  const cut = (header - y0) / (y1 - y0);
  textured(group, 'Gallery timeline, 1900 to 2020', 'timeline', xPlate(left, openingLow, y0, y1, end),
    { uv: [0, 0, edge, 0, edge, 1, 0, 1] });
  textured(group, 'Timeline over the hall doorway', 'timeline', xPlate(openingLow, far, header, y1, end),
    { uv: [edge, cut, 1, cut, 1, 1, edge, 1] });
  textured(group, 'Bakery history wall illustration', 'bakery', zPlate(south - .08, south - 4.46, .093, y1, west));
  textured(group, 'Home of Sliced Bread wall medallion', 'logo', zPlate(south - 4.57, south - 5.67, 1.215, 2.16, west),
    { alpha: true });
  textured(group, 'Chillicothe community display', 'communities',
    zPlate(south - 7.52, galleryNorth + .08, .094, y1, west));
  textured(group, 'American Genius Highway text panel', 'highway',
    zPlate(galleryNorth + 2.54, south - 3.22, 1.01, 2.54, east));
  m.box(.084, .83, 1.33, east - .045, 1.81, south - 2.83, C.black);
  m.box(.090, .71, 1.20, east - .055, 1.81, south - 2.83, shade(0x444b4d));
  m.box(1.10, .572, .064, publicWest + 3.68, 1.45, south - .119, C.black);
  m.box(1.04, .513, .069, publicWest + 3.68, 1.45, south - .133, shade(0x383d3c));
}

export function buildSlicedBreadInterior(layout) {
  const group = new THREE.Group();
  group.name = 'Sliced Bread Welcome Center interior';
  group.add(new THREE.AmbientLight(0xf9f5eb, .52));
  const m = new Mesher();
  roomShell(group, m, layout);
  roomProps(group, m, layout);
  galleryArt(group, m, layout);
  ceiling(group, layout);
  colouredMesh(group, 'interior-lit', m);
  return group;
}
