import * as THREE from 'three';
import { finish } from './stream-work.js';
import { Mesher } from './vehicles-view.js';

const WALL = .15;
const QUARTER_TURN = Math.PI / 2;
const COLOURS = {
  oak: 0xa5733c, oakEdge: 0xc39457, darkOak: 0x754823, walnut: 0x512d1b,
  black: 0x30322c, carpet: 0x686e5b, tile: 0xbcb4a2, marble: 0xb9aa91,
  paint: 0xd9d9bd, green: 0xa9bd85, brass: 0xb69a5e,
  white: 0xe7e4d7, light: 0xfff1cb, glass: 0xb3cabf,
};
const bookColours = [0x793e36, 0xa3865c, 0x677254, 0x363d42, 0xb99c70, 0x28444c,
  0xd1bda1, 0x71524f, 0x6a6845, 0x503e50, 0x8f9d9d, 0xc8ba95, 0x546a7f, 0x6a4735];
const WALLS = {
  gallery: [3.66, 0xd5c5a7, 0xab9676, 1.12],
  reading: [3.05, 0xd5d8bd, 0x9a8b62, .12],
  computer: [2.84, 0xc4c9a5, 0x9d8e63, .10],
  'upper-hall': [3.22, 0xf0dab0, 0xb5a382, 1.19],
  courtroom: [4.30, 0x77664c, 0x754822, 1.22],
  genealogy: [2.63, 0xd1cdb5, 0xa4875d, .11],
  smithson: [2.91, 0xd6c5a6, 0x977748, .12],
  'lower-hall': [2.63, 0xd6cb9b, 0xa99266, .14],
  lower: [2.60, 0xcad0b5, 0x9a8558, .12],
  stone: [2.64, 0xbcad8e, 0xa18d6c, .12],
  lift: [2.55, 0xac9470, 0x696256, .15],
};
const FLOOR = {
  gallery: [0xc9c2b3, .46, .06],
  'upper-hall': [0xaaa18c, .23, .045],
  'lower-hall': [0xc7c3ad, .39, .07],
  circulation: [0x7d8466, .73, .065],
  reading: [0x747e60, .73, .061],
  computer: [0x827f69, .73, .058],
  'large-print': [0x72795a, .73, .065],
  genealogy: [0x788269, .73, .058],
  courtroom: [0xc6b68f, .50, .07],
  smithson: [0x9d8767, .39, .09],
  'lower-reading': [0x7d886c, .71, .063],
};
const CARPETED = new Set(['circulation', 'reading', 'computer', 'large-print', 'genealogy', 'lower-reading']);

const shade = (rgb, value) => rgb.map(channel => channel * value);
const up = [0, 1, 0];
const down = [0, -1, 0];
const colour = new THREE.Color();
function hex(n) { colour.setHex(n); return [colour.r, colour.g, colour.b]; }

function floorMesh(mesh, room) {
  const [base, step, contrast] = FLOOR[room.finish], paint = hex(base);
  const left = room.x - room.w / 2, front = room.z - room.d / 2;
  const cols = Math.ceil(room.w / step), rows = Math.ceil(room.d / step);
  const tile = room.finish === 'gallery';
  mesh.box(room.w, .14, room.d, room.x, -.075, room.z, hex(0x545044));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = left + i * room.w / cols, z = front + j * room.d / rows;
    const gap = tile ? .006 : 0;
    const farX = x + room.w / cols - gap, farZ = z + room.d / rows - gap;
    const variation = ((i * 19 + j * 7 + i * j * 3) % 37) / 36;
    mesh.quad([x,.003,z], [farX,.003,z], [farX,.003,farZ], [x,.003,farZ],
      shade(paint, 1 - contrast * variation), up);
  }
}

function carpetMesh(mesh) {
  const geometry = mesh.build(), xyz = geometry.getAttribute('position');
  const uv = new Float32Array(xyz.count * 2);
  for (let i = 0; i < xyz.count; i++) {
    uv[i * 2] = xyz.getX(i) * 1.15;
    uv[i * 2 + 1] = xyz.getZ(i) * 1.15;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const size = 128, samples = new Uint8Array(size * size * 4);
  let state = 713902;
  for (let i = 0; i < samples.length; i += 4) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const thread = state >>> 24;
    samples[i] = 199 + thread % 57;
    samples[i + 1] = 191 + thread % 65;
    samples[i + 2] = 183 + thread % 73;
    samples[i + 3] = 255;
  }
  const grain = new THREE.DataTexture(samples, size, size);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  const view = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, map: grain }));
  view.name = 'Library woven floors';
  view.userData.ownedTexture = grain;
  return view;
}

function roomOcclusion(layout) {
  const { left, right, front, back } = layout.mainLibrary;
  const cell = .13;
  const width = Math.ceil((right - left) / cell);
  const height = Math.ceil((back - front) / cell);
  const values = new Uint8Array(width * height).fill(255);
  const shadeFootprint = (x0, z0, x1, z1, depth, falloff) => {
    const startX = Math.max(0, Math.floor((x0 - left - falloff) / cell));
    const startZ = Math.max(0, Math.floor((z0 - front - falloff) / cell));
    const endX = Math.min(width, Math.ceil((x1 - left + falloff) / cell));
    const endZ = Math.min(height, Math.ceil((z1 - front + falloff) / cell));
    for (let row = startZ; row < endZ; row++) {
      const z = front + (row + .5) * cell;
      for (let col = startX; col < endX; col++) {
        const x = left + (col + .5) * cell;
        const delta = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
        const lit = THREE.MathUtils.smoothstep(delta, 0, falloff);
        values[row * width + col] = Math.min(values[row * width + col], Math.round(255 * (1 - depth * (1 - lit))));
      }
    }
  };
  for (const [x0, z0, x1, z1] of layout.walls) {
    shadeFootprint(Math.min(x0,x1), Math.min(z0,z1), Math.max(x0,x1), Math.max(z0,z1), .26, .32);
  }
  for (const { x, z, w, d, h } of layout.props) {
    const falloff = Math.min(.63, .24 + h * .15);
    shadeFootprint(x - w * .46, z - d * .46, x + w * .46, z + d * .46, .36, falloff);
  }
  const texture = new THREE.DataTexture(values, width, height, THREE.RedFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, bounds: new THREE.Vector4(left, front, width * cell, height * cell) };
}

function lightLibraryMaterial(material, occlusion, stone = false) {
  material.customProgramCacheKey = () => stone ? 'main-library-stone' : 'main-library-ambient-occlusion';
  const grain = stone ? `
        vec2 chip = floor(vRoomPosition.xz * 65.0);
        float aggregate = fract(sin(dot(chip, vec2(127.1, 311.7))) * 43758.5453);
        float resolved = 1.0 - smoothstep(0.009, 0.035, length(fwidth(vRoomPosition.xz)));
        diffuseColor.rgb *= 1.0 + (aggregate - 0.5) * 0.18 * resolved;` : '';
  material.onBeforeCompile = shader => {
    shader.uniforms.tRoomOcclusion = { value: occlusion.texture };
    shader.uniforms.uRoomBounds = { value: occlusion.bounds };
    shader.vertexShader = `varying vec3 vRoomPosition;
${shader.vertexShader}`.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvRoomPosition = position;');
    shader.fragmentShader = `varying vec3 vRoomPosition;
uniform sampler2D tRoomOcclusion;
uniform vec4 uRoomBounds;
${shader.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 occlusionUV = (vRoomPosition.xz - uRoomBounds.xy) / uRoomBounds.zw;
        float contact = texture2D(tRoomOcclusion, occlusionUV).r;
        diffuseColor.rgb *= mix(contact, 1.0, smoothstep(0.05, 0.75, vRoomPosition.y));${grain}`);
  };
}

function wallFace(run) {
  const [x, z, endX, endZ] = run;
  const span = Math.hypot(endX - x, endZ - z);
  const tx = (endX - x) / span, tz = (endZ - z) / span;
  const point = (along, y, offset = 0) => [x + tx * along - tz * offset, y, z + tz * along + tx * offset];
  const yaw = -Math.atan2(tz, tx);
  const box = (mesh, along, y, offset, w, h, d, c) => mesh.box(w, h, d, ...point(along, y, offset), c, 0, yaw);
  return { span, point, box, normal: [-tz, 0, tx] };
}

function wallMesh(mesh, glassMesh, run, finish) {
  const f = wallFace(run);
  const { span, box } = f;
  if (finish === 'oak-glass') {
    const wood = hex(COLOURS.oak), edge = hex(COLOURS.darkOak);
    box(mesh, span / 2, .31, 0, span, .62, WALL, hex(0xc8c3ac));
    box(mesh, span / 2, 2.70, 0, span, .46, WALL, hex(COLOURS.paint));
    box(mesh, span / 2, .63, 0, span, .078, WALL + .04, wood);
    box(mesh, span / 2, 1.52, 0, span, .060, .108, wood);
    box(mesh, span / 2, 2.47, 0, span, .094, WALL + .04, wood);
    for (let i = 0; i < 4; i++) box(mesh, span * i / 3, 1.55, 0, .071, 1.84, .104, i % 3 ? wood : edge);
    box(glassMesh, span / 2, 1.55, 0, span, 1.80, .014, hex(COLOURS.glass));
    return;
  }
  const [h, plaster, dado, lower] = WALLS[finish];
  const stone = ['gallery', 'upper-hall'].includes(finish);
  box(mesh, span / 2, h / 2, 0, span, h, WALL, hex(plaster));
  box(mesh, span / 2, lower / 2, 0, span, lower, WALL + .010, hex(dado));
  box(mesh, span / 2, .055, 0, span, .11, WALL + .024, hex(stone ? 0x8e8169 : 0x897657));
  if (stone) {
    box(mesh, span / 2, lower, 0, span, .032, WALL + .028, hex(0xc9b99b));
    for (let n = 1.06; n < span - .44; n += 1.29) {
      box(mesh, n, lower / 2, 0, .008, lower - .15, WALL + .022, hex(0x9e8d71));
    }
  }
  if (finish === 'gallery' || finish === 'upper-hall') {
    box(mesh, span / 2, h - .036, 0, span, .072, WALL + .14, hex(0xe3dac2));
  }
}

function doorFrame(mesh, daylight, door) {
  const { x, z, width, height, heading, style } = door;
  const across = Math.abs(Math.cos(heading)) > .5;
  const tangent = across ? [1, 0] : [0, 1];
  const yaw = across ? 0 : QUARTER_TURN;
  const face = (along, y, w, h, d, c) => mesh.box(w, h, d,
    x + tangent[0] * along, y, z + tangent[1] * along, c, 0, yaw);
  const oak = hex(style === 'dark oak' ? COLOURS.walnut : style === 'lift' ? 0xac9261 : COLOURS.oak);
  const jamb = style === 'entry' || width > 2.5 ? .155 : .076;
  const head = WALLS[door.finish]?.[0] ?? 2.84;
  face(0, (head + height) / 2, width, head - height, WALL, hex(WALLS[door.finish]?.[1] ?? COLOURS.paint));
  for (const side of [-1, 1]) {
    face(side * (width / 2 + jamb / 2 - .014), height / 2, jamb, height, WALL + .036, oak);
  }
  face(0, height + jamb / 2, width + jamb * 2, jamb, WALL + .049, oak);
  if (style === 'entry') {
    for (const side of [-1, 1]) {
      const off = side * width / 4;
      const leaf = width / 2 - .028;
      face(off, .31, leaf, .60, .081, oak);
      for (const edge of [-1,1]) face(off + edge * (leaf*.5-.031), 1.49, .062, 1.854, .08, oak);
      face(off, 2.38, leaf, .082, .073, oak);
      daylight.box(leaf-.108,1.71,.014,x+off,1.50,z,hex(0xb5bcae));
      face(off, 1.38, leaf, .056, .085, oak);
      face(off, 1.075, leaf-.10, .034, .098, hex(COLOURS.brass));
    }
  }
}

function archWindow(mesh, glow, face, u, width, sill, spring, inward, tone = 0xe3d8b1) {
  const { point, box, normal } = face;
  const trim = hex(COLOURS.walnut), muntin = hex(0xc3a47e), glass = hex(tone);
  const rim = .096, offset = inward * .089, half = width / 2;
  box(mesh, u, sill - .031, offset, width + .28, .09, .16, hex(0xc3b496));
  box(glow, u, (sill + spring) / 2, offset + inward * .009, width, spring - sill, .009, glass);
  for (const side of [-1, 1]) box(mesh, u + half * side, (sill + spring) / 2, offset, rim, spring - sill, .071, trim);
  box(mesh, u, spring, offset, width, .038, .059, muntin);
  box(mesh, u, sill, offset, width, .071, .069, trim);
  for (const i of [-1, 0, 1]) box(mesh, u + (width / 4) * i, (sill + spring) / 2, offset + inward * .018, .026, spring - sill, .024, muntin);
  for (let y = sill + .42; y < spring - .10; y += .35) box(mesh, u, y, offset + inward * .018, width, .019, .019, muntin);
  for (let n = 0; n < 16; n++) {
    const t0 = n * Math.PI / 16, t1 = (n + 1) * Math.PI / 16;
    const edge = (t, r, sign = 0) => point(u + r * Math.cos(t), spring + r * Math.sin(t), offset + inward * sign);
    glow.tri(point(u, spring, offset + inward * .008), edge(t0, half, .008), edge(t1, half, .008), glass, normal.map(n => n * inward));
    mesh.beam(edge(t0, half), edge(t1, half), rim / 2, .046, trim, 7);
  }
  for (const a of [Math.PI / 4, Math.PI / 2, Math.PI * .75]) {
    mesh.beam(point(u, spring, offset + inward * .022),
      point(u + half * Math.cos(a), spring + half * Math.sin(a), offset + inward * .022), .014, .015, muntin, 6);
  }
}

function* builtIns(mesh, glow, layout) {
  const { left, right, front, doorX, lift } = layout.mainLibrary;
  const floor = layout.floor;
  const frontFace = wallFace([left, front, right, front]);
  if (floor === 0) {
    for (const along of [3.65, 7.15, doorX - left, 20.80, 24.28]) {
      const overDoor = along === doorX - left;
      archWindow(mesh, glow, frontFace, along, overDoor ? 1.48 : 1.38, overDoor ? 2.62 : 1.47, 2.74, 1, 0xc6d1c0);
      yield;
    }
    for (const side of [-1, 1]) {
      frontFace.box(mesh, doorX - left + side * 1.38, 1.44, .105, .27, 2.79, .10, hex(COLOURS.darkOak));
    }
    frontFace.box(mesh, doorX - left, 2.52, .131, 2.65, .17, .15, hex(COLOURS.darkOak));
    const rear = wallFace([-14, -5.57, 14, -5.57]);
    for (const [x, side] of [[-7.12, -1], [-3.18, -1], [4.52, -1], [7.05, -1], [-3.55, 1]]) {
      rear.box(mesh, x + 14, 1.83, side * .111, .18, .43, .16, hex(COLOURS.brass));
      rear.box(glow, x + 14, 1.84, side * .188, .125, .33, .038, hex(0xf9e9bc));
    }
    const clock = left + .081;
    mesh.beam([clock,2.14,-2.11],[clock+.027,2.14,-2.11],.120,.120,hex(COLOURS.darkOak),18);
    glow.beam([clock+.028,2.14,-2.11],[clock+.031,2.14,-2.11],.099,.099,hex(0xe1dfc6),18);
    mesh.beam([clock+.034,2.14,-2.11],[clock+.034,2.202,-2.122],.006,.005,hex(0x575540),6);
    mesh.beam([clock+.035,2.14,-2.11],[clock+.035,2.117,-2.068],.007,.005,hex(0x575540),6);
  } else if (floor === 1) {
    const court = layout.rooms.find(r => r.finish === 'courtroom');
    const x0 = court.x - court.w / 2, x1 = court.x + court.w / 2;
    const z0 = court.z - court.d / 2, z1 = court.z + court.d / 2;
    const faces = [wallFace([x0,z0,x1,z0]), wallFace([x1,z0,x1,z1]),
      wallFace([x1,z1,x0,z1]), wallFace([x0,z1,x0,z0])];
    for (const [index, wall] of faces.entries()) {
      const { span, box } = wall;
      // Skip the two corridor openings. They carry full-depth oak casings.
      const openingAt = u => index === 2 && (Math.abs(x1 - u + 5.9) < .94 || Math.abs(x1 - u - 8.77) < .87);
      box(mesh, span / 2, 3.31, .019, span, 1.97, WALL, hex(0x8e7752));
      const wallpaper = hex(0x8e7752), oak = hex(0x9b6d42);
      for (let u = .33; u < span - .28; u += .61) {
        if (openingAt(u)) continue;
        box(mesh, u, .645, .098, .61, 1.24, .025, oak);
        box(mesh, u, .65, .116, .48, .83, .026, hex(0xa57540));
        for (const edge of [-1, 1]) box(mesh, u + edge * .229, .65, .107, .022, .83, .020, hex(0x9c6735));
      }
      for (let u = .09; u < span - .07; u += .19) for (let row = 0; row < 16; row++) {
        const y = 1.27 + row * .183;
        if (openingAt(u) && y < 2.46) continue;
        const a = u + (row % 2) * .069, normal = wall.normal;
        const colour = shade(wallpaper, [.95,1.12,1.24,1.49][(row + Math.floor(u*8)) % 4]);
        const p = (dx,dy) => wall.point(a+dx,y+dy,.108);
        const mark = (dx,dy) => wall.point(a+dx,y+dy,.110);
        mesh.quad(p(-.096,-.102),p(.096,-.102),p(.096,.102),p(-.096,.102),wallpaper,normal);
        mesh.quad(mark(-.061,0),mark(0,-.066),mark(.061,0),mark(0,.066),colour,normal);
      }
      box(mesh, span / 2, 1.23, .103, span, .049, .064, hex(COLOURS.oakEdge));
      box(mesh, span / 2, 4.21, .087, span, .065, .092, hex(0xd8c7a0));
    }
    const inset = wallFace([left,front+.038,right,front+.038]);
    for (const x of [-4.83,.46,5.80,10.05]) archWindow(mesh, glow, inset, x - left, 1.72, .99, 2.71, 1, 0xf0e3c1);
    for (const side of [-1, 1]) {
      for (const x of [-7.91, -1.86, .99, 4.73, 10.19]) {
        const z = side < 0 ? -.2 + .49 : -2.28 + .09;
        if (side < 0 && [6.32,-3.95].some(y=>Math.abs(x-y)<1.02)) continue;
        mesh.box(.44,.57,.056,x,1.72,z,hex(COLOURS.walnut));
        mesh.box(.32,.45,.061,x,1.72,z,hex(0xadb39b));
        mesh.box(.17,.18,.066,x,1.72,z,hex(0x5a654b));
      }
    }
  }
  const [cabLeft, cabFront, cabRight, cabBack] = lift.bounds;
  mesh.box(cabRight - cabLeft, .017, cabBack - cabFront, (cabLeft + cabRight) / 2, .012, lift.z, hex(0x8b8067));
  mesh.box(.055,.27,.12,cabRight + .023,1.17,lift.z + .75,hex(0x9d8d73));
  glow.box(.058,.045,.047,cabRight + .033,1.21,lift.z + .75,hex(0xda884d));
  mesh.box(.059,.15,.34,cabRight + .029,2.24,lift.z,hex(0x292d29));
  if (floor !== 0) glow.box(.061,.055,.078,cabRight + .032,2.24,lift.z,hex(0xedb464));
  else glow.box(.061,.061,.061,cabRight + .032,2.24,lift.z,hex(0xcddab1));
  if (floor >= 0) {
    archWindow(mesh, glow, frontFace, 1.18, 1.02, .91, 2.18, 1, 0xe2e2cb);
    mesh.box(1.45,.098,.48,left + 1.22,.82,front + .41,hex(0xb6a788));
  }
}

function ceilingTiles(mesh, room) {
  const [x0, z0] = [room.x - room.w / 2, room.z - room.d / 2];
  const y = room.ceiling;
  const n = Math.ceil(room.w / .62), m = Math.ceil(room.d / 1.16);
  const finish = room.finish;
  const solid = ['gallery','upper-hall','courtroom'].includes(finish);
  if (solid) {
    mesh.box(room.w, .072, room.d, room.x, y + .037, room.z, hex(0xe2dbca));
    return;
  }
  const base = hex(0xd5d7c5), joint = hex(0xb5bbad);
  mesh.box(room.w,.048,room.d,room.x,y + .030,room.z,joint);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const x = x0 + i * room.w / n, z = z0 + j * room.d / m;
    const paint = shade(base, .95 + .012 * ((i * 3 + j * 5) % 7));
    mesh.quad([x + .008,y,z + .008],[x + room.w / n - .008,y,z + .008],
      [x + room.w / n - .008,y,z + room.d / m - .008],[x + .008,y,z + room.d / m - .008], paint, down);
  }
}

function ceilingLights(mesh, room, base, lamps) {
  const { x, z, w, d, ceiling: y, finish } = room;
  const trim = hex(0xd9cfad), lamp = hex(COLOURS.light);
  const globe = (a,b) => {
    const brass = hex(0x8f7855);
    mesh.beam([a,y - .13,b],[a,y,b],.016,.016,brass,8);
    mesh.loft([[y-.276,.041,.041,b,a],[y-.235,.146,.146,b,a],[y-.142,.195,.195,b,a]],14,lamp);
    for (let i = 0; i < 4; i++) {
      const theta = Math.PI * i / 2;
      mesh.beam([a,y-.255,b],[a+Math.cos(theta)*.187,y-.155,b+Math.sin(theta)*.187],.008,.009,brass,6);
    }
  };
  if (finish === 'gallery' || finish === 'upper-hall') {
    for (let a = x - w / 2 + 1.60; a < x + w / 2 - .34; a += 3.68) {
      globe(a, z);
      const warm = finish === 'upper-hall';
      const light = new THREE.PointLight(warm ? 0xffcb8d : 0xffe9c1, warm ? 5.5 : 3.8, 4.5, 2);
      light.position.set(a, y - .31, z);
      lamps.add(light);
    }
    return;
  }
  if (finish === 'courtroom') {
    for (const side of [-1,1]) for (let a = x - w / 2 + 2.13; a < x + w / 2 - 1.11; a += 3.75) {
      mesh.box(1.23,.042,.64,a,y - .026,z + side * d * .27,lamp);
    }
    for (const a of [x - w * .24, x + w * .24]) {
      mesh.beam([a,y - .45,z],[a,y,z],.024,.024,hex(COLOURS.brass),8);
      mesh.beam([a,y - .47,z],[a,y - .43,z],.19,.19,trim,12);
      for (let i = 0; i < 6; i++) {
        const t = i * Math.PI / 3;
        const pos = [a + .23 * Math.cos(t), y - .38, z + .23 * Math.sin(t)];
        mesh.beam([a,y - .46,z],pos,.013,.013,trim,6);
        mesh.box(.052,.10,.052,...pos,lamp);
      }
    }
    return;
  }
  if (finish === 'large-print') {
    const green = hex(0x9eab7d), cove = hex(0xd3d4ab);
    for (const side of [-1,1]) {
      mesh.box(.79,.16,d,x + side * (w/2 - .395),y-.09,z,green);
      mesh.box(w,.16,.61,x,y-.09,z + side * (d/2-.305),green);
      mesh.box(.095,.052,d-1.22,x + side * (w/2-.82),y-.069,z,cove);
    }
    for (const a of [x-2.10,x,x+2.10]) {
      for (const b of [z-d*.21,z+d*.21]) {
        mesh.beam([a,y-.133,b-1.43],[a,y-.133,b+1.43],.068,.068,trim,10);
        mesh.box(.102,.032,2.68,a,y-.193,b,lamp);
      }
    }
    return;
  }
  const narrow = ['computer','large-print'].includes(finish);
  for (let a = x - w / 2 + 1.21; a < x + w / 2 - .7; a += narrow ? 1.99 : 3.15) {
    if (base.floor === 0 && Math.abs(a) < 2.24 && ['circulation','reading'].includes(finish)) continue;
    for (let b = z - d / 2 + .85; b < z + d / 2 - .38; b += 2.99) {
      mesh.box(narrow ? .16 : .63,.058,1.17,a,y - .036,b,trim);
      mesh.box(narrow ? .13 : .57,.02,1.07,a,y - .072,b,lamp);
    }
  }
}

function circulationCanopy(mesh, x) {
  const oak = hex(0x9e8970), cream = hex(0xcbc8a7), bright = hex(0xede4cc);
  const z = -2.44, rx = 4.07, rz = 1.67;
  // The leading edge is an oval. The recessed middle stays open to its ceiling panel.
  for (let n = 0; n < 40; n++) {
    const theta = n * Math.PI / 20, next = (n + 1) * Math.PI / 20;
    const p = (t,a,b,y) => [x + a * Math.cos(t), y, z + b * Math.sin(t)];
    const a = p(theta,rx,rz,2.71), b = p(next,rx,rz,2.71);
    const c = p(next,rx - 1.09,rz - .57,2.71), d = p(theta,rx - 1.09,rz - .57,2.71);
    mesh.quad(a,b,c,d,cream,down);
    mesh.quad(a,b,p(next,rx,rz,3.06),p(theta,rx,rz,3.06),cream);
    mesh.quad(c,d,p(theta,rx - 1.09,rz - .57,3.05),p(next,rx - 1.09,rz - .57,3.05),oak);
  }
  for (const a of [-2.75, -1.35,1.35,2.75]) mesh.beam([x+a,2.70,z-.97],[x+a,2.716,z-.97],.071,.071,bright,13);
  mesh.box(.61,.023,.55,x,2.96,z,bright);
  for (const b of [.12,2.76,5.37,7.99]) {
    const length = 2.62;
    for (const side of [-1,1]) {
      mesh.box(.55,.15,length,x + 1.96 * side,2.916,b,cream);
      mesh.box(.083,.067,length,x + 1.64 * side,2.999,b,oak);
      mesh.box(.043,.024,length,x + 1.57 * side,2.985,b,bright);
    }
    mesh.beam([x,2.883,b],[x,2.929,b],.22,.22,bright,18);
  }
}

function shelf(mesh, width, depth, height, detail, variant) {
  const wood = hex(COLOURS.oakEdge), edge = hex(0x956f40), decks = hex(0xc8c1a1), backing = hex(0x5a5b4a);
  const twoSided = Boolean(detail);
  const ends = detail === 'large print' ? hex(0x5d6146) : wood;
  const bays = Math.max(1, Math.round(width / .93));
  const count = height > 1.79 ? 6 : 5;
  const bay = width / bays;
  mesh.box(width,.08,depth,0,.043,0,edge);
  mesh.box(width,.046,depth,0,height - .023,0,wood);
  mesh.box(width,height - .080,.028,0,height / 2,twoSided ? 0 : depth * .465,backing);
  for (const side of [-1,1]) mesh.box(.063,height,depth+.018,side*(width/2-.026),height/2,0,ends);
  for (let i = 1; i < bays; i++) mesh.box(.051,height-.008,depth-.008,-width/2+i*bay,height*.5,0,wood);
  for (let k = 0; k < count; k++) {
    const y = .12 + (height - .15) * k / count;
    mesh.box(width,.027,depth,0,y,0,decks);
    for (const side of twoSided ? [-1, 1] : [-1]) {
      const z = side * (depth / 2 - .011);
      mesh.box(width,.018,.020,0,y+.003,z,wood);
      for (let i = 0; i < bays; i++) {
        let x = -width / 2 + i * bay + .054;
        const end = x + bay - .097;
        for (let j = 0; x + .075 < end; j++) {
          const v = (variant * 71 + i * 31 + k * 53 + j * 83 + side * 11 + 221) % 101;
          const w = .028 + (v % 7) * .007, h = (height - .15) / count * (.47 + .048 * (v % 10));
          if (v % 17 === 0) { x += .058; continue; }
          mesh.box(w,h,.075 + (v % 4) * .008,x + w / 2,y + .032 + h / 2,z - side * .072,hex(bookColours[v % bookColours.length]));
          if (v % 4 === 0) mesh.box(w * .70,.024,.004,x + w / 2,y+.073,z - side * .019,hex(0xc5b699));
          x += w + .009;
        }
      }
    }
  }
}

function monitor(mesh, x, y, z, variant) {
  const frame = hex(0x333830), tint = hex([0x6f8690,0x818ca8,0x8e8f79,0x778d83][variant % 4]);
  mesh.box(.23,.020,.16,x,y+.018,z,frame);
  mesh.box(.054,.13,.044,x,y+.088,z,frame);
  mesh.box(.445,.282,.045,x,y+.272,z,frame);
  mesh.box(.402,.242,.014,x,y+.273,z-.028,tint);
  for (let i = 0; i < 3; i++) mesh.box(.23,.012,.003,x-.043,y+.30-i*.034,z-.037,shade(tint,1.26));
  mesh.box(.33,.018,.095,x,y+.011,z-.24,frame);
  mesh.box(.046,.018,.070,x+.239,y+.011,z-.215,frame);
}

function desk(mesh, glassMesh, width, depth, height, lower = false) {
  const oak = hex(lower ? 0xbca07b : COLOURS.oak), worktop = hex(lower ? 0xe1d7b8 : 0x4e5245);
  const post = hex(0xd8d5be), apron = hex(0x654625);
  const half = width / 2;
  const point = x => -depth / 2 + (lower ? .11 : .61) * (x / half) ** 2;
  for (let i = 0; i < 22; i++) {
    const a = -half + i * width / 22, b = a + width / 22;
    const x = (a+b)/2, z = (point(a) + point(b)) / 2;
    const yaw = -Math.atan2(point(b) - point(a), b - a);
    const lowered = !lower && i >= 10 && i <= 13;
    const h = height - (lowered ? .24 : 0);
    const length = Math.hypot(b-a,point(b)-point(a))+.014;
    mesh.box(length,h-.075,.204,x,(h-.075)/2,z + .031,shade(oak,.86 + .032 * (i % 6)),0,yaw);
    mesh.box(length,.068,.63,x,h-.034,z + .20,worktop,0,yaw);
    mesh.box(length,.068,.224,x,.041,z + .041,apron,0,yaw);
  }
  for (const side of [-1,1]) {
    const x = side * (half - .24), rear = depth * .48 - .32;
    mesh.box(.456,height-.054,depth * .65,x,(height-.054)/2,rear - .26,oak);
    mesh.box(.54,.062,depth * .67,x,height-.031,rear - .28,worktop);
    monitor(mesh, side * 1.36, .79, rear - .15,lower ? 1 : side === 1 ? 2 : 0);
    const frameX = side * width * .284;
    const run = width * .318, z = point(frameX) + .09;
    for (const i of [-1,1]) mesh.box(.049,.80,.051,frameX+i*run/2,1.41,z,post);
    mesh.box(run,.041,.058,frameX,1.79,z,post);
    glassMesh.box(run,.765,.012,frameX,1.40,z,hex(COLOURS.glass));
  }
  if (lower) mesh.box(width*.42,.038,.24,0,height+.022,-depth/2+.12,hex(0xe7dfc9));
  mesh.box(width * .51,.071,.58,0,.779,depth / 2 - .37,worktop);
  for (const x of [-width*.22,width*.22]) mesh.box(.086,.75,.078,x,.38,depth/2-.35,oak);
}

function table(mesh, width, depth, h, folding) {
  const top = hex(folding ? 0xbdbdbc : 0xa47642), legs = hex(folding ? 0x6a6a5f : COLOURS.darkOak);
  mesh.box(width,.056,depth,0,h-.028,0,top);
  for (const a of [-1,1]) for (const b of [-1,1]) {
    const x = a * (width / 2 - .123), z = b * (depth / 2 - .094);
    mesh.box(.047,h-.059,.047,x,(h-.060)/2,z,legs);
  }
  if (!folding) mesh.box(width-.141,.10,depth-.177,0,h-.098,0,legs);
}

function chair(mesh, w, d, h, meeting, colourIndex) {
  const frame = hex(meeting ? 0x5e6057 : COLOURS.darkOak), seatY = .439;
  const seat = hex(meeting ? [0x67333c,0x484741,0x7e384d][colourIndex ?? 0] : 0x8d6a39);
  for (const a of [-1,1]) for (const b of [-1,1]) {
    const height = b === 1 ? h-.022 : seatY;
    mesh.box(.043,height,.040,a*w*.43,height/2,b*d*.424,frame,0,0,b*.045);
  }
  mesh.box(w,.067,d,0,seatY,0,seat);
  mesh.box(w*.91,.191,.068,0,h-.096,d*.443,seat);
}

function millwork(mesh, glassMesh, prop, variant) {
  const { kind, rot, h, detail, x, z } = prop;
  const turned = Math.abs(Math.sin(rot)) > .5;
  const [w,d] = turned ? [prop.d, prop.w] : [prop.w, prop.d];
  const body = new Mesher(), glass = new Mesher();
  const oak = hex(COLOURS.oak), edge = hex(COLOURS.oakEdge), dark = hex(COLOURS.black);
  switch (kind) {
    case 'book shelving': shelf(body,w,d,h,detail,variant); break;
    case 'curved circulation desk': desk(body,glass,w,d,h); break;
    case 'lower circulation counter': desk(body,glass,w,d,h,true); break;
    case 'library pier': {
      body.box(w,h,d,0,h/2,0,hex(COLOURS.green));
      body.box(w+.035,.106,d+.035,0,.055,0,hex(0x667258));
      body.box(w+.026,.182,d+.026,0,h-.090,0,hex(0xa1aa81));
      break;
    }
    case 'computer pier': {
      body.box(w,h,d,0,h/2,0,hex(0xe2dbb9));
      break;
    }
    case 'computer carrels': {
      body.box(w,.075,d,0,.754,0,edge);
      body.box(w,.65,.052,0,.39,d*.43,oak);
      const n = detail;
      for (let i = 0; i <= n; i++) {
        const x = w * (i/n-.5);
        body.extrude([[-d/2,.21],[-d/2,.90],[-d*.20,1.12],[d*.28,h],[d/2,h],[d/2,.21]], x-.019,x+.019,oak);
      }
      for (let i = 0; i < n; i++) monitor(body,w*((i+.5)/n-.5),.80,.14,(variant+i)%4);
      break;
    }
    case 'oak counter terminal': {
      body.box(w,.92,d,0,.463,0,oak);
      body.box(w,.054,d,0,.944,0,edge);
      monitor(body,0,1.008,.06,variant);
      break;
    }
    case 'card drawers': {
      const metal = detail ? hex(0x6d6859) : oak;
      body.box(w,h,d,0,h/2,0,metal);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) {
        const a = w*((i+.5)/4-.5), b = .13 + (h-.18)*(j+.5)/6;
        body.box(w*.237,(h-.18)/6-.009,.014,a,b,-d*.503,shade(metal,.88+.06*((i+j)%3)));
        body.box(.112,.038,.026,a,b+.017,-d*.529,hex(0xbaab86));
        body.box(.069,.015,.007,a,b+.017,-d*.546,hex(0xcec7a8));
      }
      break;
    }
    case 'oak courtroom screen': {
      body.box(w,h,d,0,h/2,0,hex(COLOURS.darkOak));
      body.box(w-.52,h-.51,d+.026,0,(h-.36)/2,0,oak);
      body.box(w*.69,h*.70,.026,0,h*.39,-d*.54,dark);
      body.box(w+.18,.12,d+.12,0,h-.060,0,edge);
      break;
    }
    case 'new-book display':
    case 'brochure cabinet': {
      body.box(w,.081,d,0,.052,0,oak);
      for (let i = 0; i < 4; i++) {
        const y = .25 + i * (h - .28) / 4, span = w * (1 - i * .10);
        body.box(span,.055,d*(1-i*.142),0,y,0,oak);
        for (let j = -1; j <= 1; j++) body.box(.21,.205,.061,j*span*.28,y+.128,-d*(.38-i*.042),hex(bookColours[(variant+i*2+j+2)%bookColours.length]),-.18);
      }
      body.box(.117,h,.087,0,h/2,d*.31,edge);
      break;
    }
    case 'printer unit': {
      const paper = hex(0xdadacb);
      body.box(w,.75,d,0,.375,0,paper);
      body.box(w*.91,.30,d*.88,0,.87,0,hex(0xb6beb0));
      body.box(w*.61,.13,.040,0,.87,-d*.452,dark);
      body.box(.225,.043,.17,w*.24,1.045,-d*.17,hex(0x737f74),-.26);
      body.box(.42,.026,.059,0,1.040,.17,paper);
      break;
    }
    case 'oak reading table': table(body,w,d,h,false); break;
    case 'meeting table': table(body,w,d,h,true); break;
    case 'study chair': chair(body,w,d,h,false); break;
    case 'meeting chair': chair(body,w,d,h,true,detail); break;
    case 'waiting bench': {
      body.box(w,.068,d,0,.453,0,oak);
      for (const side of [-1,1]) body.box(.088,.84,d*.75,side*(w*.5-.074),.42,.035,hex(COLOURS.darkOak));
      body.box(w-.13,.27,.064,0,.72,d*.42,oak);
      break;
    }
  }
  const matrix = new THREE.Matrix4().makeRotationY(-rot).setPosition(x,0,z);
  if (body.p.length) mesh.geometry(body.build(), null, matrix);
  if (glass.p.length) glassMesh.geometry(glass.build(), null, matrix);
}

export function buildMainLibrary(layout) { return finish(mainLibrarySteps(layout)); }

/** buildMainLibrary a step at a time (interior-warmup.js builds the ground floor while its door is near). */
export function* mainLibrarySteps(layout) {
  const solid = new Mesher(), carpet = new Mesher(), glass = new Mesher(), glow = new Mesher(), ceiling = new Mesher();
  const stone = new Mesher();
  const lamps = new THREE.Group();
  lamps.name = 'Library pendant lights';
  for (const room of layout.rooms) {
    floorMesh(CARPETED.has(room.finish) ? carpet : stone, room);
    yield;
    ceilingTiles(ceiling, room);
    yield;
    ceilingLights(ceiling, room, layout, lamps);
    yield;
  }
  for (const [i, wall] of layout.walls.entries()) { wallMesh(solid, glass, wall, layout.wallStyles[i]); yield; }
  layout.doors.forEach(door => doorFrame(solid, glow, door));
  yield;
  yield* builtIns(solid, glow, layout);
  for (const [index, prop] of layout.props.entries()) { yield; millwork(solid, glass, prop, index); }
  if (layout.floor === 0) circulationCanopy(ceiling, layout.mainLibrary.doorX);
  yield;
  const group = new THREE.Group();
  group.name = 'Livingston County Main Library';
  group.position.y = layout.levelY;
  const base = new THREE.Mesh(solid.build(), new THREE.MeshLambertMaterial({ vertexColors: true,
    emissive: 0x4b4538, emissiveIntensity: .12 }));
  base.name = 'interior-lit';
  yield;
  if (glass.p.length) {
    const panes = new THREE.Mesh(glass.build(), new THREE.MeshBasicMaterial({ vertexColors: true,
      opacity: .24, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    panes.name = 'Library glazing';
    group.add(panes);
  }
  const daylight = new THREE.Mesh(glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true,
    toneMapped: false, side: THREE.DoubleSide }));
  daylight.name = 'Library daylight and indicators';
  yield;
  const cut = (layout.levelY + layout.wallHeight + .11).toFixed(3);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  material.customProgramCacheKey = () => `main-library-ceiling:${cut}`;
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>\nif (cameraPosition.y > ${cut}) discard;`);
  };
  const roof = new THREE.Mesh(ceiling.build(), material);
  roof.name = 'Library ceilings';
  yield;
  const carpetView = carpetMesh(carpet);
  yield;
  const stoneView = new THREE.Mesh(stone.build(), new THREE.MeshPhongMaterial({
    vertexColors: true, specular: 0x6b5f4b, shininess: 22,
  }));
  stoneView.name = 'Library polished floors';
  yield;
  const occlusion = roomOcclusion(layout);
  base.userData.ownedTexture = occlusion.texture;
  lightLibraryMaterial(base.material, occlusion);
  lightLibraryMaterial(carpetView.material, occlusion);
  lightLibraryMaterial(stoneView.material, occlusion, true);
  group.add(base, stoneView, carpetView, daylight, roof, lamps);
  return group;
}
