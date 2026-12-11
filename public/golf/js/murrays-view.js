import * as THREE from 'three';
import { M, Mesher } from './vehicles-view.js';

const rgb = value => new THREE.Color(value).toArray();
const tint = (colour, value) => colour.map(channel => channel * value);
const palette = Object.fromEntries(Object.entries({
  cream: 0xd6c5a8, lower: 0xaf9b87, oak: 0xae753c, oakEdge: 0xc08b51, darkOak: 0x805026,
  seat: 0xa92d23, charcoal: 0x242728, frame: 0x171b1e, steel: 0x949c9e, lightSteel: 0xcad0ce,
  deepSteel: 0x626b6a, acrylic: 0xc3d4d8, grout: 0x635951, tile: 0xa3a094, carpet: 0x686158,
  wine: 0x7e3b2d, grid: 0x292a28, beam: 0x3d362f, blind: 0xd2c0a2, light: 0xffeac4,
  white: 0xece2d0, kitchen: 0xc3c8bd, plate: 0xe9e3d3, darkPlate: 0x323632,
}).map(([key, value]) => [key, rgb(value)]));
const FACING_DOWN = [0, -1, 0];
const FACING_UP = [0, 1, 0];
const sample = (i, j) => ((i * 53 + j * 97 + i * j * 13) % 23 + 23) % 23 / 22;
const { oak, oakEdge, darkOak, seat, charcoal, frame, steel, lightSteel, deepSteel, acrylic, white } = palette;

const region = ({ x, z, w, d }) => [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
function plane(mesh, x0, x1, z0, z1, y, colour, normal = FACING_UP) {
  mesh.quad([x0,y,z0], [x1,y,z0], [x1,y,z1], [x0,y,z1], colour, normal);
}

function floor(room, body, tile, carpet) {
  const [left,right,near,far] = region(room);
  if (room.finish === 'carpet' || room.finish === 'entry') {
    plane(carpet, left, right, near, far, .003, palette.carpet);
    return;
  }
  plane(body, left, right, near, far, .001, palette.grout);
  const step = .43, gap = .009;
  for (let i = Math.floor(left / step); i * step < right; i++) {
    for (let j = Math.floor(near / step); j * step < far; j++) {
      const x0 = Math.max(left, i * step + gap), x1 = Math.min(right, (i + 1) * step - gap);
      const z0 = Math.max(near, j * step + gap), z1 = Math.min(far, (j + 1) * step - gap);
      if (x1 > x0 && z1 > z0) plane(tile, x0, x1, z0, z1, .006, tint(palette.tile, .85 + .24 * sample(i,j)));
    }
  }
}

function surfaceDetail(material, effect) {
  material.customProgramCacheKey = () => `murrays-surface-${effect}`;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 surfacePosition;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nsurfacePosition = position.xz;');
    const variation = effect === 'carpet' ? /* glsl */ `
      vec2 thread = surfacePosition * vec2(83.0, 98.0);
      float raised = sin(thread.x * 6.283) * sin(thread.y * 6.283);
      vec2 darkerRows = surfacePosition * vec2(12.9, 4.6);
      vec2 panel = floor(darkerRows);
      float row = fract(sin(dot(panel,vec2(142.8,93.2))) * 42614.83);
      float rib = 1.0 - smoothstep(0.03, 0.16, fract(darkerRows.x + floor(darkerRows.y) * 0.29));
      float cross = 1.0 - smoothstep(0.02, 0.18, fract(darkerRows.y + floor(darkerRows.x) * 0.125));
      float detail = 1.0 - smoothstep(0.26, 0.74, max(fwidth(thread.x), fwidth(thread.y)));
      diffuseColor.rgb *= 1.01 - 0.16 * rib - 0.075 * cross + 0.14 * (row - 0.5) + detail * 0.16 * raised;
    ` : /* glsl */ `
      vec2 stone = surfacePosition;
      float veining = sin(stone.x * 42.0 + cos(stone.y * 37.0) + sin(stone.y * 8.7) * 1.7);
      float mineral = sin(stone.x * 74.4 + stone.y * 88.9) * sin(stone.x * 112.9 - stone.y * 53.7);
      float cloud = cos(stone.x * 17.2 + sin(stone.y * 8.8)) * cos(stone.y * 19.4 + sin(stone.x * 13.0));
      float mottled = cos(stone.y * 54.6 + cos(stone.x * 31.2)) * sin(stone.x * 46.8 + stone.y * 42.1);
      diffuseColor.rgb *= 0.93 + 0.035 * veining + 0.055 * mineral + 0.11 * cloud + 0.095 * mottled;
    `;
    shader.fragmentShader = 'varying vec2 surfacePosition;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n${variation}`);
  };
  return material;
}

function woodGrain(material) {
  material.customProgramCacheKey = () => 'murrays-wood-grain';
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 grainPoint, grainNormal;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ngrainPoint = position; grainNormal = normal;');
    shader.fragmentShader = 'varying vec3 grainPoint, grainNormal;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 direction = abs(grainNormal);
        vec2 wood = direction.y > 0.5 ? grainPoint.xz : direction.x > 0.5 ? grainPoint.zy : grainPoint.xy;
        float fibres = wood.y * 207.0 + 3.2 * sin(wood.x * 9.4 + wood.y * 6.3)
          + 1.3 * sin(wood.x * 24.5 + wood.y * 66.1);
        float broadGrain = sin(wood.y * 38.4 + 2.8 * sin(wood.x * 5.3 + wood.y * 8.3));
        float fine = 1.0 - smoothstep(0.5, 2.0, fwidth(fibres));
        diffuseColor.rgb *= 0.98 + 0.063 * broadGrain + 0.09 * sin(fibres) * fine;
      `);
  };
  return material;
}

function rectanglesOnWall(mesh, a, b, bottom, top, thickness, colour) {
  const length = Math.hypot(a[0]-b[0], a[1]-b[1]);
  if (length < .014 || top <= bottom) return;
  mesh.box(length, top-bottom, thickness, (a[0]+b[0])/2, (top+bottom)/2,
    (a[1]+b[1])/2, colour, 0, Math.atan2(a[1]-b[1], b[0]-a[0]));
}

function plaster(body, a, b, high) {
  rectanglesOnWall(body, a, b, 0, .86, .145, palette.lower);
  rectanglesOnWall(body, a, b, .86, high, .145, palette.cream);
  rectanglesOnWall(body, a, b, .02, .11, .169, darkOak);
  rectanglesOnWall(body, a, b, .84, .904, .180, oakEdge);
}

function windows(body, daylight, { x0, x1, z, count }) {
  const sill = .78, header = 2.29, planeZ = z - .056;
  const unit = (x1 - x0) / count;
  for (let n = 0; n < count; n++) {
    const left = x0 + n * unit, centre = left + unit / 2;
    const across = unit - .105;
    body.box(across + .045, .087, .095, centre, sill, planeZ, oakEdge);
    body.box(across + .045, .110, .100, centre, header, planeZ, oakEdge);
    for (const x of [left + .05, left + unit - .05]) {
      body.box(.091, header - sill, .092, x, (sill + header) / 2, planeZ, oakEdge);
    }
    body.box(.041, header - sill, .065, centre, (sill + header) / 2, planeZ - .01, tint(oakEdge, .88));
    body.box(across, .042, .084, centre, 1.48, planeZ - .014, tint(oakEdge, .91));
    for (let row = 0; row < 5; row++) {
      const sky = [0xc3cfac, 0xc5d7be, 0xe1e4d3, 0xdbeaf2, 0xc4dde5][row];
      daylight.box(across, (header - sill) / 5 + .004, .011, centre,
        sill + (row + .5) * (header - sill) / 5, planeZ + .045, rgb(sky));
    }
    for (let y = sill + .087; y < header - .05; y += .078) {
      body.box(across - .093, .014, .034, centre, y, planeZ - .068, palette.blind, -.19);
    }
    for (const x of [centre - unit * .29, centre + unit * .29]) {
      body.box(.008, header - sill, .012, x, (sill + header) / 2, planeZ - .093, tint(palette.blind, .85));
    }
  }
}

function walls(body, daylight, layout) {
  for (const [ax,az,bx,bz] of layout.walls) {
    const bay = layout.murrays.windowBays.find(({ z }) => Math.abs(z - az) < .001 && Math.abs(z - bz) < .001);
    if (bay) {
      plaster(body, [bx,bz], [bay.x0,bz], layout.wallHeight);
      plaster(body, [bay.x1,bz], [ax,bz], layout.wallHeight);
      rectanglesOnWall(body, [bay.x0,bz], [bay.x1,bz], 0, .78, .145, palette.lower);
      rectanglesOnWall(body, [bay.x0,bz], [bay.x1,bz], 2.29, layout.wallHeight, .145, palette.cream);
      windows(body, daylight, bay);
    } else {
      plaster(body, [ax,az], [bx,bz], layout.wallHeight);
    }
  }
  const exit = layout.doors[0];
  const width = exit.width, height = exit.height;
  rectanglesOnWall(body, [exit.x,exit.z-width/2], [exit.x,exit.z+width/2], height, layout.wallHeight, .145, palette.cream);
  for (const side of [-1,1]) {
    body.box(.22, height, .065, exit.x, height/2, exit.z + side * (width / 2 - .018), charcoal);
  }
  body.box(.22, .065, width, exit.x, height, exit.z, charcoal);
  body.box(.90, .008, width - .07, exit.x + .48, .017, exit.z, tint(frame, .83));
  body.box(.054, .133, .42, exit.x + .095, 2.28, exit.z, frame);
  daylight.box(.009, .095, .273, exit.x + .125, 2.28, exit.z, rgb(0xb92e22));
}

function plankFace(mesh, x, z, width, depth, y, height, colour, vertical = false) {
  const rows = Math.ceil((vertical ? width : height) / (vertical ? .073 : .116));
  for (let i = 0; i < rows; i++) {
    const shift = (i + .5) / rows - .5;
    const w = vertical ? width / rows - .004 : width;
    const h = vertical ? height : height / rows - .004;
    mesh.box(w, h, depth, x + (vertical ? shift * width : 0), y + (vertical ? 0 : shift * height), z,
      tint(colour, .87 + .27 * sample(i,3)));
  }
}

function kitchen(body, metal, daylight, { x0, x1 }) {
  const yWall = 2.35, rear = -2.226;
  const run = x1 - x0, center = (x0 + x1) / 2;
  body.box(run, .28, .18, center, yWall + .19, -1.29, palette.beam);
  plankFace(body, center, -1.186, run, .024, 2.59, .294, palette.wine, true);
  body.box(run, .065, .24, center, 2.423, -1.29, tint(palette.beam, 1.2));
  body.box(run, 1.36, .073, center, 1.48, rear, palette.kitchen);
  for (let x = x0 + .18; x < x1; x += .225) {
    body.box(.010, 1.22, .01, x, 1.55, rear + .041, tint(palette.kitchen, .84));
  }
  for (let y = 1.03; y < 2.03; y += .204) {
    body.box(run, .009, .012, center, y, rear + .041, tint(palette.kitchen, .86));
  }
  for (const x of [-6.4,-2.92,2.79,6.79]) {
    body.box(.125, 1.41, .09, x, 1.67, -1.41, palette.cream);
    metal.box(2.15, .087, .32, x + .72, 2.14, rear + .16, steel);
    metal.box(2.12, .045, .35, x + .72, 1.66, rear + .18, steel);
    for (let i = 0; i < 4; i++) {
      body.box(.247, .165, .20, x + .02 + i * .34, 1.79, rear + .174, tint(palette.kitchen, .74 + i * .09));
    }
    daylight.box(1.16, .025, .124, x + .76, 2.32, -1.78, rgb(0xd5edfa));
  }
  for (const x of [-5.18,.35,4.93,8.52]) {
    metal.box(.76, 1.28, .56, x, 1.52, -2.0, tint(lightSteel, .81));
    metal.box(.685, .59, .006, x, 1.75, -1.717, tint(lightSteel, .88));
    metal.box(.026, .20, .032, x + .286, 1.71, -1.693, deepSteel);
    metal.box(.685, .51, .006, x, 1.14, -1.717, steel);
  }
  body.box(run - .06, .69, .53, center, .43, -1.92, tint(darkOak, .72));
  metal.box(run - .06, .039, .62, center, .974, -1.91, steel);
}

function vessel(mesh, x, y, z, radius, height, colour, sides = 12) {
  mesh.geometry(new THREE.CylinderGeometry(radius, radius * .91, height, sides), colour, M(x,y,z));
}

function servingPan(body, metal, x, z, width, depth, y, index, mode, side) {
  metal.box(width, .024, depth, x, y, z, deepSteel);
  for (const edge of [-1,1]) {
    metal.box(width + .016, .02, .020, x, y+.019, z+edge*depth*.47, lightSteel);
    metal.box(.020, .02, depth, x+edge*width*.47, y+.019, z, lightSteel);
  }
  const colours = mode === 'salad' ? [0x678c3b,0xb1bd62,0xbd6539,0x726734,0xe1b45d,0xaa3930]
    : mode === 'dessert' ? [0x9a6237,0xbc9354,0xc5a26e,0x704831,0xd2bc8a] : [0xb17841,0xdec487,0x708745,0x946944,0xc59d51,0xb36331];
  const colour = rgb(colours[index % colours.length]);
  body.box(width - .057, .022, depth - .057, x, y + .012, z, tint(colour, .84));
  for (let p = 0; p < 9; p++) {
    const px = x + (sample(index,p + 13) - .5) * (width-.075);
    const pz = z + (sample(p,index + 7) - .5) * (depth-.08);
    const size = .035 + .044 * sample(index + p, p + 1);
    body.box(size * 1.21, .019 + .019 * sample(p+4,index), size, px, y+.03, pz,
      tint(colour, .74 + sample(p+11,index) * .46), .19, p * 1.1);
  }
  const tip = [x + width * .21, y + .024, z + side * .02];
  const end = [x + width * .31, y + .087, z + side * (depth * .68)];
  metal.beam(tip, end, .012, .011, steel, 6);
  body.beam([end[0] - .017,end[1] - .012,end[2] - side * .031], [end[0]+.015,end[1]+.012,end[2]+side*.045], .019, .019, frame, 6);
}

function buffet(body, finish, metal, transparent, lamps, prop) {
  const { x,z,w,d,fixture } = prop;
  const island = fixture === 'salad island', sign = fixture === 'carving station';
  const sweets = fixture === 'dessert station';
  const foot = sign ? .10 : .13;
  const grain = sign ? oakEdge : island ? rgb(0x906239) : rgb(0xa47c53);
  body.box(w-.12, .72, d-.12, x, .49, z, tint(grain, .77));
  for (const side of [-1,1]) {
    plankFace(finish, x, z + side * (d / 2 - .040), w-.143, .035, .49, .70, grain);
    for (const edge of [-1,1]) {
      metal.box(.038, .83, .042, x+edge*(w/2-.046), foot+.333, z+side*(d/2-.046), steel);
    }
  }
  if (sign) {
    body.box(w-.045, .11, d-.058, x, .063, z, charcoal);
    body.box(w-.042, .56, .058, x, .48, z+d/2-.018, oakEdge);
    body.box(w+.032, .072, d+.055, x, .915, z, oakEdge);
  }
  metal.box(w+.06, .060, d+.042, x, .963, z, lightSteel);
  const cols = island ? 9 : sign ? 4 : 6;
  const bin = (w - .29) / cols;
  if (sign) {
    metal.box(1.66,.039,.55,x,1.006,z,deepSteel);
    finish.box(.55,.028,.38,x+.024,1.038,z+.116,tint(oakEdge,.88));
    vessel(body,x+.587,1.090,z+.236,.060,.149,rgb(0xa63228),12);
    vessel(body,x-.539,1.072,z+.251,.044,.132,charcoal,10);
    vessel(body,x-.667,1.046,z+.224,.039,.081,tint(white,.8),10);
    metal.beam([x+.167,1.073,z+.015],[x+.365,1.076,z-.067],.012,.014,lightSteel,8);
  } else {
    for (const side of [-1,1]) for (let i = 0; i < cols; i++) {
      servingPan(body, metal, x - bin * ((cols-1)/2 - i), z + side * d * .23, bin - .027, d * .362,
        .995, i + (side === -1 ? 2 : 0), island ? 'salad' : sweets ? 'dessert' : 'hot', side);
    }
  }
  const top = sign ? 1.77 : 1.79;
  for (const side of [-1,1]) {
    const lowerZ = z + side * d * .43;
    const upperZ = z + side * d * .28;
    for (let j = 0; j < 4; j++) {
      const stem = x + (.5 - j/3) * (w - .11);
      metal.box(.037, top - .992, .038, stem, (top+.992)/2, upperZ, steel);
      metal.beam([stem,top-.022,upperZ], [stem,1.29,lowerZ], .018, .018, lightSteel, 6);
    }
    metal.box(w+.025, .036, .036, x, top-.02, upperZ, steel);
    metal.box(w-.02, .023, .025, x, 1.28, lowerZ, lightSteel);
    transparent.quad([x-w/2,1.291,lowerZ], [x+w/2,1.291,lowerZ],
      [x+w/2,top-.027,upperZ], [x-w/2,top-.027,upperZ], acrylic);
    for (let i = 0; i < 5; i++) {
      const panX = x + (i/4-.5) * (w-.48);
      vessel(metal, panX, top - .115, upperZ - side * .11, .048, .047, deepSteel, 8);
      vessel(lamps, panX, top - .144, upperZ - side * .11, .036, .014, palette.light, 8);
    }
  }
  metal.box(w+.075, .083, d*.64, x, top+.023, z, tint(deepSteel, .83));
  if (sign) signCabinet(body, finish, x, z, w);
  if (island) {
    const end = x + w/2 - .13;
    for (const side of [-1,1]) {
      metal.box(.38, .039, .37, end, .899, z+side*(d/2-.06), steel);
      for (let k = 0; k < 3; k++) vessel(body, end, .923 + k * .023, z+side*(d/2-.06), .145, .026,
        side === 1 ? palette.darkPlate : palette.plate, 12);
    }
  }
}

function signCabinet(body, wood, x, z, w) {
  wood.box(w+.04, .835, .80, x, 2.182, z, tint(oak, .87));
  wood.box(w-.06, .740, .036, x, 2.182, z+.411, oakEdge);
  wood.box(w+.13, .095, .894, x, 2.588, z, oakEdge);
  wood.box(w+.073, .032, .861, x, 2.531, z, tint(oakEdge, .78));
  wood.box(w+.078, .042, .882, x, 1.761, z, darkOak);
  body.box(1.24, .584, .028, x, 2.188, z+.440, charcoal);
}

function signText(group, x, z) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 302;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#222628';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#723d35';
  ctx.beginPath();
  ctx.ellipse(320, 151, 138, 128, 0, 0, Math.PI * 2);
  ctx.fill();
  const line = (start, end) => {
    ctx.beginPath();ctx.moveTo(...start);ctx.lineTo(...end);ctx.stroke();
  };
  ctx.strokeStyle = '#dbcab7';
  ctx.lineWidth = 5;
  for (let i = 0; i < 3; i++) line([408 + i*7, 63 + i*3], [428+i*7,44+i*3]);
  ctx.beginPath();ctx.ellipse(221, 249, 23, 8, .43, 0, Math.PI*2);ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#d8c8b0';
  ctx.beginPath();ctx.arc(320, 151, 110, .18*Math.PI, .83*Math.PI);ctx.stroke();
  ctx.beginPath();ctx.arc(320, 151, 110, 1.20*Math.PI, 1.83*Math.PI);ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f1e4ce';
  ctx.font = 'bold 101px Georgia, serif';
  ctx.fillText('MURRAY’S', 320, 155, 570);
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('BUFFET & GRILL', 320, 214, 505);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.23,.576), new THREE.MeshBasicMaterial({ map }));
  mesh.position.set(x,2.188,z+.456);
  mesh.name = 'Murray’s Buffet & Grill sign';
  mesh.userData.ownedTexture = map;
  group.add(mesh);
}

function roundedSurface(mesh, x, z, sections, colour) {
  const corners = [[1,1],[-1,1],[-1,-1],[1,-1]];
  const contour = ([y,w,d,r]) => corners.flatMap(([sx,sz],corner) => Array.from({ length: 4 },(_,i) => {
    const angle = (corner + i/3) * Math.PI / 2;
    return [x + sx*(w/2-r) + Math.cos(angle)*r, y, z + sz*(d/2-r) + Math.sin(angle)*r];
  }));
  let lower = contour(sections[0]);
  for (const section of sections.slice(1)) {
    const upper = contour(section);
    for (let i = 0; i < upper.length; i++) {
      const j = (i+1) % upper.length;
      const outward = [upper[i][0]+upper[j][0]-2*x,0,upper[i][2]+upper[j][2]-2*z];
      mesh.quad(lower[i],lower[j],upper[j],upper[i],tint(colour,.89),outward);
    }
    lower = upper;
  }
  for (let i = 0; i < lower.length; i++) {
    mesh.tri([x,lower[i][1],z],lower[i],lower[(i+1)%lower.length],colour,FACING_UP);
  }
}

function chair(body, upholstery, x, z, turn, seatColour) {
  const at = (u,y,v) => [x + turn*u, y, z + turn*v];
  const tube = (a,b,radius=.014) => body.beam(at(...a), at(...b), radius, radius, frame, 6);
  for (const side of [-1,1]) {
    tube([side*.190,.03,-.21], [side*.176,.43,-.188]);
    tube([side*.195,.03,.196], [side*.179,.44,.190]);
    tube([side*.179,.44,.190], [side*.204,.921,.248], .016);
    tube([side*.181,.185,-.191], [side*.187,.185,.192], .011);
  }
  for (let i = 0; i < 4; i++) {
    const y = .660 + i * .073, end = .220 + i * .009;
    const colour = tint(charcoal, i % 2 ? 1.23 : .88);
    for (const [lo,hi] of [[-.194,-.076],[-.076,.076],[.076,.194]]) {
      const a = at(lo,y,end - .064 * (.194-Math.abs(lo)));
      const b = at(hi,y,end - .064 * (.194-Math.abs(hi)));
      body.beam(a, b, .018, .018, colour, 6);
    }
  }
  roundedSurface(body, x, z, [[.404,.404,.423,.066],[.443,.413,.436,.073]], frame);
  roundedSurface(upholstery, x, z, [
    [.441,.407,.430,.074], [.456,.434,.449,.079], [.480,.422,.439,.077], [.490,.397,.415,.075],
  ], seatColour);
}

function diningTable(body, finish, upholstery, prop, index) {
  const { x,z,seats } = prop;
  const wide = seats ? .82 : 1.355;
  const tableDepth = .78;
  const tableHeight = .745;
  const colour = tint(rgb(0xa66942), .89 + sample(index,6) * .24);
  roundedSurface(body, x, z, [[tableHeight-.052,wide,tableDepth,.066],
    [tableHeight-.019,wide+.014,tableDepth+.016,.074]], rgb(0x69615b));
  roundedSurface(finish, x, z, [[tableHeight-.019,wide+.010,tableDepth+.011,.072],
    [tableHeight,wide,tableDepth,.068]], colour);
  vessel(body, x, .359, z, .056, .667, frame, 10);
  body.box(.61, .042, .075, x, .042, z, frame);
  body.box(.075, .042, .52, x, .038, z, frame);

  const caddyX = x + (index % 3 - 1) * .087;
  body.box(.176, .16, .148, caddyX, .824, z, charcoal);
  body.box(.114, .099, .007, caddyX, .819, z+.074, rgb(0xa8a9a0));
  finish.box(.134, .009, .141, caddyX, .904, z, tint(frame, .75));
  body.box(.093, .008, .073, caddyX + .018, .912, z, white, -.055, .18, .15);
  vessel(finish, caddyX + .144, .818, z + .088, .035, .147, seat, 10);
  vessel(body, caddyX + .144, .751, z + .088, .036, .034, white, 10);
  body.box(.063, .051, .076, caddyX + .229, .772, z + .082, charcoal);
  for (const [i,c] of [0xffffe6,0xf3dfb7,0xc6d4db,0xe8a8a3].entries()) {
    body.box(.009, .041, .040, caddyX + .208 + i*.014, .802, z + .081, rgb(c));
  }
  const rows = seats ? [0] : [-.315,.315];
  for (const offset of rows) for (const side of [-1,1]) {
    chair(body, upholstery, x + offset, z + side * .61, side, tint(seat, .87 + .21 * sample(index,side + 5)));
  }
}

function hostCounter(body, finish, { x,z,w,d }) {
  body.box(w-.04, .095, d-.04, x, .049, z, charcoal);
  body.box(w, .90, d, x, .532, z, tint(oakEdge, .8));
  plankFace(body, x, z-d/2-.009, w-.055, .026, .544, .755, oakEdge, true);
  finish.box(w+.08, .055, d+.074, x, .999, z, tint(darkOak,.87));
  body.box(.33, .067, .24, x + .37, 1.061, z, charcoal);
  finish.box(.287, .114, .018, x + .37, 1.128, z - .06, rgb(0x171e21), .17);
  body.box(.13, .015, .21, x-.30, 1.043, z+.092, white);
}

function hangArt(body, x,z, width, angle = 0) {
  const at = (u, d) => [x + Math.cos(angle)*u + Math.sin(angle)*d, z + Math.sin(angle)*u - Math.cos(angle)*d];
  const shape = (u,y,d,w,h,colour) => {
    const [sx,sz] = at(u,d);
    body.box(w,h,.031,sx,y,sz,colour,0,-angle);
  };
  shape(0,1.64,.025,width,.57,darkOak);
  shape(0,1.64,.045,width-.073,.512,white);
  shape(0,1.64,.064,width-.214,.379,rgb(0xa59d8b));
  shape(0,1.714,.078,width-.232,.182,rgb(0xb8af94));
  const tones = [0x6b6557,0x5e6152,0x706e61,0x7e6e50];
  for (let i = 0; i < 6; i++) {
    shape((i-2.5)*(width-.26)/6,1.598+sample(i,4)*.05,.082,.046+sample(i,7)*.10,
      .055+sample(i,9)*.076,rgb(tones[i%tones.length]));
  }
}

function wallAccessories(body) {
  hangArt(body, 5.62,6.168,1.0);
  hangArt(body, 8.49,6.168,.85);
  hangArt(body, 14.70,6.168,1.02);
  hangArt(body, 17.50,4.01,1.06,Math.PI/2);
  // Oak staff door and the visible slim cupboard beside the window area.
  body.box(.089, 2.04, .81, 3.055, 1.03, 7.075, oakEdge);
  body.box(.013, 1.94, .683, 3.005, 1.02, 7.075, tint(oakEdge,.84));
  body.box(.029, .060, .053, 2.989, .94, 7.306, deepSteel);
}

function ceilingPanel(body, paletteLight, room, mainAisle, index) {
  const [left,right,near,far] = region(room);
  const buffetRoom = room.finish === 'tile' || room.finish === 'kitchen';
  if (buffetRoom) {
    const y = room.finish === 'kitchen' ? 2.355 : 2.752;
    const cell = .6096, joint = .014;
    const base = room.finish === 'kitchen' ? tint(palette.kitchen,.84) : palette.grid;
    plane(body,left,right,near,far,y+.014,tint(base,.70),FACING_DOWN);
    for (let i = Math.floor(left/cell); i*cell < right; i++) {
      for (let j = Math.floor(near/cell); j*cell < far; j++) {
        const x0=Math.max(left,i*cell+joint), x1=Math.min(right,(i+1)*cell-joint);
        const z0=Math.max(near,j*cell+joint), z1=Math.min(far,(j+1)*cell-joint);
        if (x1>x0 && z1>z0) plane(body,x0,x1,z0,z1,y,tint(base,.85 + .23*sample(i,j)),FACING_DOWN);
      }
    }
    return;
  }
  const board = .122;
  const warm = room.finish === 'carpet';
  for (let j = Math.floor(near/board); j*board < far; j++) {
    const z0=Math.max(near,j*board+.002), z1=Math.min(far,(j+1)*board-.002);
    for (let i = -1, x = left; x < right; i++) {
      const x1 = Math.min(right,x + (i === -1 ? .30 + sample(j,index)*1.40 : 2.15));
      const soffit = Math.abs(left + 7.63) < .05 && room.finish === 'carpet' && z0 > 6.079;
      if (z1 > z0) plane(body,x,x1-.003,z0,z1,soffit ? 2.51 : 2.735,
        warm ? tint(oakEdge,.89+.28*sample(j,i+index)) : paletteLight,FACING_DOWN);
      x = x1;
    }
  }
  if (warm && near <= mainAisle.z1 && far > mainAisle.z1) {
    body.box(right-left,.205,.165,(right+left)/2,2.635,mainAisle.z1,palette.beam);
  }
}

function ceilingTrack(body, lamp, x0, x1, z, step, side, y = 2.64) {
  body.box(x1-x0,.031,.049,(x1+x0)/2,y,z,frame);
  for (let x = x0 + .38; x < x1 - .20; x += step) {
    const tip = [x, y - .178, z + side*.10];
    body.box(.071,.067,.065,x,y-.038,z,frame);
    body.beam([x,y-.084,z+side*.029],tip,.039,.041,frame,12);
    lamp.beam(tip,[x,y-.194,z+side*.113],.028,.025,palette.light,10);
  }
}

function vent(body, x,z,y) {
  body.box(.62,.024,.34,x,y,z,tint(palette.grid,1.23));
  for (let u = -.246; u < .25; u += .057) {
    body.box(.023,.009,.272,x+u,y-.015,z,deepSteel,0,.10);
  }
}

function chandelier(body, lamp, x,z) {
  const y = 2.47;
  body.box(.078,.207,.076,x,2.615,z,tint(darkOak,.66));
  body.box(.50,.023,.32,x,y+.071,z,tint(darkOak,.87));
  for (const side of [-1,1]) for (const dz of [-.105,.105]) {
    body.box(.027,.091,.026,x+side*.191,y+.026,z+dz,deepSteel);
    roundedSurface(lamp,x+side*.191,z+dz,[[y-.127,.109,.105,.012], [y+.024,.086,.086,.009]],palette.light);
    body.box(.090,.014,.091,x+side*.191,y+.031,z+dz,tint(steel,.73));
  }
}

function ceilingCut(material, value) {
  const compile = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${cacheKey}|murrays-ceiling-${value}`;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>\nif (cameraPosition.y > ${value.toFixed(3)}) discard;`);
  };
  return material;
}

function floorContacts(props) {
  const positions = [], opacity = [];
  const contact = (x,z,w,d,alpha) => {
    const y=.011;
    for (let i = 0; i < 12; i++) {
      const a=i*Math.PI/6, b=(i+1)*Math.PI/6;
      positions.push(x,y,z,x+Math.cos(b)*w,y,z+Math.sin(b)*d,x+Math.cos(a)*w,y,z+Math.sin(a)*d);
      opacity.push(alpha,0,0);
    }
  };
  for (const p of props) {
    if (p.kind === 'dining-set') {
      contact(p.x,p.z,.58,.54,.24);
      const rows = p.seats ? [0] : [-.315,.315];
      for (const row of rows) for (const side of [-1,1]) contact(p.x+row,p.z+side*.61,.29,.30,.21);
    } else if (p.kind !== 'counter') {
      const samples = Math.ceil(p.w / .56);
      for (let i = 0; i < samples; i++) contact(p.x + p.w*((i+.5)/samples-.5),p.z,.58,p.d*.61,.18);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('strength', new THREE.Float32BufferAttribute(opacity,1));
  const material = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader: /* glsl */ `
      attribute float strength;
      varying float shade;
      void main() { shade = strength; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying float shade;
      void main() { gl_FragColor = vec4(0.077,0.064,0.054,shade); }
    `,
  });
  const mesh = new THREE.Mesh(geometry,material);
  mesh.name = 'Murray’s furniture floor shadows';
  return mesh;
}

export function buildMurrays(layout) {
  const body = new Mesher(), tile = new Mesher(), carpet = new Mesher(), metal = new Mesher();
  const furniture = new Mesher(), upholstery = new Mesher(), glazing = new Mesher(), daylight = new Mesher();
  const ceilings = new Mesher(), luminaires = new Mesher();
  const group = new THREE.Group();
  group.name = 'Murray’s Buffet & Grill';
  group.position.y = layout.levelY;
  const { aisle } = layout.murrays;
  for (const [i,room] of layout.rooms.entries()) {
    floor(room, body, tile, carpet);
    ceilingPanel(ceilings, palette.cream, room, aisle, i);
  }
  walls(body, daylight, layout);
  kitchen(body, metal, daylight, layout.murrays.kitchen);
  wallAccessories(body);
  layout.props.forEach((prop,i) => {
    if (prop.kind === 'dining-set') diningTable(body, furniture, upholstery, prop, i);
    else if (prop.kind === 'sales-desk') hostCounter(body, furniture, prop);
    else if (prop.kind === 'steam-table' || prop.kind === 'pie-counter') {
      buffet(body, furniture, metal, glazing, daylight, prop);
      if (prop.fixture === 'carving station') signText(group, prop.x, prop.z);
    }
  });
  for (const z of [-.77,1.77]) ceilingTrack(ceilings,luminaires,-13.96,9.90,z,.78,z < 0 ? 1 : -1);
  ceilingTrack(ceilings,luminaires,-7.35,2.87,6.05,1.26,1,2.63);
  ceilingTrack(ceilings,luminaires,10.58,16.70,2.51,1.31,-1);
  for (const [x,z,y] of [[-4.9,2.10,2.71],[4.76,1.79,2.71],[-4.88,6.11,2.49],[12.90,3.57,2.70]]) vent(ceilings,x,z,y);
  for (const [x,z] of [[-4.76,4.06],[.60,4.31],[6.38,4.20],[13.74,2.58],[-10.37,-4.06]]) chandelier(ceilings,luminaires,x,z);

  const add = (source, name, material) => {
    const mesh = new THREE.Mesh(source.build(), material);
    mesh.name = name;
    group.add(mesh);
  };
  const phong = (specular, shininess) => new THREE.MeshPhongMaterial({ vertexColors: true, specular, shininess });
  add(body,'interior-lit',new THREE.MeshLambertMaterial({ vertexColors:true }));
  add(tile,'Murray’s mineral tile',surfaceDetail(phong(0x37342f,20),'tile'));
  add(carpet,'Murray’s woven dining carpet',surfaceDetail(new THREE.MeshLambertMaterial({vertexColors:true}),'carpet'));
  add(metal,'Murray’s stainless kitchen and buffet hardware',phong(0x999f9d,56));
  add(furniture,'Murray’s varnished table and counter tops',woodGrain(phong(0x7b5a39,42)));
  add(upholstery,'Murray’s red vinyl chair seats',phong(0x736050,31));
  add(glazing,'Murray’s transparent sneeze guards',new THREE.MeshPhongMaterial({ vertexColors:true, transparent:true,
    opacity:.22, depthWrite:false, side:THREE.DoubleSide, specular:0xb3ced9, shininess:87 }));
  add(daylight,'Murray’s dining windows and counter lamps',new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  const ceilingLimit = layout.wallHeight + .075;
  const ceilingFinish = woodGrain(new THREE.MeshPhongMaterial({ vertexColors:true, specular:0x44392d,
    emissive:0x302923, emissiveIntensity:.09, shininess:16 }));
  add(ceilings,'Murray’s timber and acoustic ceilings',ceilingCut(ceilingFinish,ceilingLimit));
  add(luminaires,'Murray’s illuminated tracks and pendants',ceilingCut(new THREE.MeshBasicMaterial({ vertexColors:true,
    toneMapped:false }),ceilingLimit));
  group.add(floorContacts(layout.props));
  for (const [x,z,c] of [[-5.9,.32,0xffd8a3],[1.18,.15,0xffdcac],[6.66,.22,0xffefd0],[-4.76,4.06,0xffc480],
    [.60,4.31,0xffc480],[13.74,2.58,0xffc480],[-4.70,-1.56,0xc8ebfa]]) {
    const light = new THREE.PointLight(c,x === 1.18 ? 2.65 : 3.6,5.2,2);
    light.position.set(x,2.19,z);
    group.add(light);
  }
  return group;
}
