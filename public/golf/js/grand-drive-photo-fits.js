import { Color } from 'three';
import { patioChair } from './dale-yard.js';
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { SURFACE } from './config.js';
import { MAT } from './houses.js';

const buildingId = 25;
// Aligned against the 2024 NAIP and Missouri leaf-off roofs and the 2020 3DEP returns.
const offset = [-5.9305, 1.447];
const origin = [144.3695, -1240.253];
const across = [0.363, -0.932];
const outward = [0.932, 0.363];
const floor = 236.70;
const faceLength = 64.25;
const plan = (u, v) => [
  origin[0] + across[0] * u + outward[0] * v,
  origin[1] + across[1] * u + outward[1] * v,
];
const position = (u, v, y) => {
  const [x, z] = plan(u, v);
  return [x, y, z];
};
const color = (hex) => new Color(hex).toArray();
const fascia = color('#d3d5d1');
const returnWall = color('#b7bbb6');
const tanBlock = color('#8d7c63');
const coping = color('#a6967e');
const walk = color('#b8af9d');
const asphalt = color('#777873');
const newerAsphalt = color('#646967');
const bluePaint = color('#3f6797');
const whitePaint = color('#d2d1c5');
const lamp = color('#242a29');
const globe = color('#c7c8b7');
const foldedFabric = ['#a63c32', '#91392e', '#ae4539', '#84372e'].map(color);
// Edges traced in the registered leaf-off and leaf-on orthos, including the newer upper lot.
const apronSections = [
  [-24, -4.25, -31.2, 14.65, asphalt], [-4.25, 47.65, 2.5, 14.65, asphalt],
  [47.65, 75.35, 8.08, 14.65, newerAsphalt], [75.35, 96.0, -10.45, 14.65, newerAsphalt],
];
const apronOutline = apronSections.map(([u0, u1, v0, v1]) =>
  [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => plan(u, v)));
const patioFrom = 47.65;
const patioTo = 64.35;
const patioEdge = 7.84;

const fadeBasis = ['front', 'right', 'left', 'back'];
const horizontalCladding = fadeBasis.flatMap(face => [
  { kind: 'cladding', face, y0: -.09, y1: .93, material: 'block', colour: '#8e7d61' },
  { kind: 'cladding', face, y0: .93, y1: 2.85, material: 'metal', colour: '#d7dcda' },
]);
const frontWindow = (u, w, h = 1.45, y = .94) => ({
  kind: 'window', face: 'front', u: u / faceLength, w, h, y,
  style: 'picture', layout: 'single', frame: '#b5bfbd',
});
const frontDoor = (u, w, h, double = false) => ({
  kind: 'door', face: 'front', u: u / faceLength, w, h,
  double, colour: '#7b8580',
  glazedPanel: { tint: .45, frame: '#bfc9c2', stile: .10, sill: .15, hardware: '#b9bdb7' },
});

// Three connected spans share one measured ridge and the same street eave.
const roofParts = [
  { c: plan(32.0, -25.85), w: 51.7, d: 45.92, type: 'gable', ridgeAt: plan(32.0, -21.0),
    eave: 4.04, eaves: [4.29, 4.04], ridge: 6.61 },
  { c: plan(4.54, -8.8), w: 17.5, d: 8.98, type: 'shed', eave: 4.04, eaves: [6.19, 4.04] },
  { c: plan(59.55, -13.54), w: 27.08, d: 9.30, type: 'gable', ridgeAt: plan(59.55, -21.0),
    eave: 4.04, eaves: [6.15, 4.04], ridge: 6.61 },
].map(part => ({ ...part, angle: 1.948, ridgeDir: .372, continuous: true, datum: 237.0 }));

function contains(x, z, polygon) {
  let inside = false;
  for (let i = 0, previous = polygon.length - 1; i < polygon.length; previous = i++) {
    const [a, b] = [polygon[i], polygon[previous]];
    if ((a[1] > z) !== (b[1] > z) && x < a[0] + (b[0]-a[0]) * (z-a[1]) / (b[1]-a[1])) inside = !inside;
  }
  return inside;
}

function realignGround(grid, surface, oldOutline, outline) {
  if (!grid || !(surface instanceof Uint8Array)) return;
  const extent = [...oldOutline, ...outline, ...apronOutline.flat()];
  const xs = extent.map(p => p[0]);
  const zs = extent.map(p => p[1]);
  const { w, h, cell, x0, z0 } = grid;
  const column = (x) => Math.floor((x-x0)/cell);
  const row = (z) => Math.floor((z-z0)/cell);
  const fromColumn = Math.max(0, column(Math.min(...xs)));
  const toColumn = Math.min(w-1, column(Math.max(...xs)));
  const fromRow = Math.max(0, row(Math.min(...zs)));
  const toRow = Math.min(h-1, row(Math.max(...zs)));
  for (let j = fromRow; j <= toRow; j++) {
    const z = z0 + (j+.5)*cell;
    for (let i = fromColumn; i <= toColumn; i++) {
      const x = x0 + (i+.5)*cell;
      const k = j*w+i;
      if (contains(x, z, outline)) {
        surface[k] = SURFACE.BUILDING;
        continue;
      }
      const vacated = surface[k] === SURFACE.BUILDING && contains(x, z, oldOutline);
      const u = (x-origin[0])*across[0] + (z-origin[1])*across[1];
      const v = (x-origin[0])*outward[0] + (z-origin[1])*outward[1];
      const walkway = u >= 0 && u <= faceLength && v >= 0 && v < 2.5;
      const terrace = u >= patioFrom && u <= patioTo && v >= 0 && v <= patioEdge;
      if (walkway || terrace) surface[k] = SURFACE.PATH;
      else if (vacated || apronSections.some(([u0, u1, v0, v1]) => u >= u0 && u <= u1 && v >= v0 && v <= v1)) surface[k] = SURFACE.ROAD;
    }
  }
}

export function withGrandDrivePhotoFits(course, surface) {
  const original = course.buildings?.find(building => building.id === buildingId);
  if (!hasChillicotheCivicMap(course) || course.features?.grandDriveFrontage?.length
    || original?.kind !== 'commercial' || original.poly?.length !== 12 || !original.door) {
    return course;
  }
  const buildings = course.buildings.map(building => {
    if (building.id !== buildingId) return building;
    // The four Overture jogs trace the roofed arcade. The enclosed frontage
    // behind its piers is straight, ending at the independently aligned north corner.
    const poly = building.poly.slice(0, 8).map(([x, z]) => [x + offset[0], z + offset[1]]);
    realignGround(course.surface, surface, building.poly, poly);
    return {
      ...building, poly, door: [...plan(38.60, .56), building.door[2]],
      height: 4.93, ridge: 7.03, roof: 'gable', storeys: 1,
      roofParts,
      style: {
        ...building.style, source: 'seen', form: 'commercial', storeys: 1,
        wall: 'metal', wallColour: '#afa18d', trim: '#c8c6b8', metalPanelWidth: .27,
        roof: 'gable', ridge: 'toward-street', roofMaterial: 'metal', roofColour: '#b8c0c0',
        porch: 'none', shrubs: 'none', chimney: 'none', garage: { type: 'none' },
      },
      fit: {
        ...building.fit, floor, blankFaces: fadeBasis, noSign: true, outlineWalls: true, surveyedRoofOutline: true,
        features: [
          ...horizontalCladding,
          { kind: 'cladding', face: 'front', u0: 22.18 / faceLength, u1: 41.93 / faceLength,
            y0: .93, y1: 3.67, material: 'stucco', colour: '#cdceca' },
          frontWindow(18.25, 1.14), frontWindow(26.50, 1.32), frontWindow(31.62, 1.31),
          frontWindow(34.72, 1.27), frontDoor(38.60, 3.05, 2.39, true),
          frontDoor(53.78, 1.12, 2.42), frontWindow(56.53, 1.32, 2.23, .65),
          frontWindow(62.25, 1.43, 2.23, .65),
          { kind: 'window', face: 'right', u: .09, w: 2.40, h: 2.15, y: .66, style: 'picture' },
          { kind: 'window', face: 'right', u: .19, w: 2.05, h: 2.15, y: .66, style: 'picture' },
        ],
      },
    };
  });
  return {
    ...course, buildings,
    features: {
      ...course.features,
      grandDriveFrontage: [{ type: 'grand-drive-frontage', x: 164, z: -1273 }],
    },
  };
}

function block(buf, u0, u1, v0, v1, y0, y1, tone, material) {
  const rings = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const bottom = rings.map(([u, v]) => position(u, v, y0));
  const top = rings.map(([u, v]) => position(u, v, y1));
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const length = Math.hypot(top[j][0] - top[i][0], top[j][2] - top[i][2]);
    buf.face([bottom[i], bottom[j], top[j], top[i]], tone, material,
      [[0, 0], [length, 0], [length, y1-y0], [0, y1-y0]]);
  }
  buf.face(top, tone, material, rings);
}

const portalEdge = [
  [22.20, 243.10], [27.50, 243.50], [27.50, 243.76], [31.9, 244.02], [38.0, 243.90],
  [38.00, 243.70], [41.92, 243.10],
];

function portal(buf) {
  const soffit = 240.29;
  const depth = 1.62;
  for (let i = 1; i < portalEdge.length; i++) {
    const [a, ha] = portalEdge[i - 1], [b, hb] = portalEdge[i];
    const a0 = position(a, depth, soffit), b0 = position(b, depth, soffit);
    const af = position(a, depth, ha), bf = position(b, depth, hb);
    const ar = position(a, -.08, ha), br = position(b, -.08, hb);
    if (a === b) {
      buf.face([af, bf, br, ar], returnWall, MAT.STUCCO);
      continue;
    }
    const texture = [[a, 0], [b, 0], [b, hb-soffit], [a, ha-soffit]];
    buf.face([a0, b0, bf, af], fascia, MAT.STUCCO, texture);
    buf.face([af, bf, br, ar], returnWall, MAT.CONCRETE);
    buf.face([a0, position(a, -.08, soffit), position(b, -.08, soffit), b0], returnWall, MAT.CONCRETE);
    if (i === 1) buf.face([a0, af, ar, position(a, -.08, soffit)], returnWall, MAT.STUCCO);
    if (i === portalEdge.length - 1) buf.face([b0, position(b, -.08, soffit), br, bf], returnWall, MAT.STUCCO);
  }
  for (const u of [22.48, 28.86, 35.19, 41.64]) {
    block(buf, u-.26, u+.26, 1.06, depth, floor-.10, floor+.98, tanBlock, MAT.BLOCK);
    block(buf, u-.26, u+.26, 1.06, depth, floor+.98, soffit+.025, fascia, MAT.STUCCO);
  }
}

function board(signs, u, v, bottom, width, height, content) {
  const a = u-width/2, b = u+width/2;
  signs.push({
    ...content,
    corners: [position(a, v, bottom), position(b, v, bottom), position(b, v, bottom+height), position(a, v, bottom+height)],
  });
}

function patioUmbrella(buf, u, v, y) {
  block(buf, u-.027, u+.027, v-.027, v+.027, y, y+2.20, lamp, MAT.METAL);
  const rings = [[.91, .072], [1.22, .15], [1.45, .105], [1.98, .063], [2.17, .028]];
  const rim = ([h, radius], side) => {
    const a = side * Math.PI / 4;
    const r = radius * (side % 2 ? .70 : 1);
    return position(u+Math.cos(a)*r, v+Math.sin(a)*r, y+h);
  };
  for (let i = 1; i < rings.length; i++) {
    for (let side = 0; side < 8; side++) {
      buf.face([rim(rings[i-1], side), rim(rings[i-1], side+1), rim(rings[i], side+1), rim(rings[i], side)],
        foldedFabric[side % foldedFabric.length], MAT.PLAIN);
    }
  }
}

function apron(buf, world) {
  const grade = (u, v, lift = .024) => position(u, v, world.terrainHeightAt(...plan(u, v)) + lift);
  for (const [u0, u1, v0, v1, tone] of apronSections) {
    for (let u = u0; u < u1; u += 3) {
      for (let v = v0; v < v1; v += 3) {
        const endU = Math.min(u + 3, u1), endV = Math.min(v + 3, v1);
        const corners = [[u, v], [endU, v], [endU, endV], [u, endV]];
        buf.face(corners.map(([s, t]) => grade(s, t, .073)), tone, MAT.ASPHALT, corners);
      }
    }
  }
  const line = (u0, v0, u1, v1, width, tone) => {
    const span = Math.hypot(u1-u0, v1-v0);
    const du = (v0-v1) * width / (2*span), dv = (u1-u0) * width / (2*span);
    buf.face([grade(u0+du, v0+dv, .113), grade(u0-du, v0-dv, .113),
      grade(u1-du, v1-dv, .113), grade(u1+du, v1+dv, .113)], tone, MAT.PLAIN);
  };
  // The leaf-off ortho shows a sidewalk, four marked bays and two hatched aisles.
  for (let u = 0; u < patioFrom; u += 2) {
    const end = Math.min(patioFrom, u+2);
    buf.face([grade(u, .08), grade(end, .08), grade(end, 2.50), grade(u, 2.50)], walk, MAT.CONCRETE);
  }
  const blueBoundaries = [21.65, 24.5, 26.30, 29.15, 32.00, 34, 36.85, 39.70];
  for (const u of blueBoundaries) line(u, 2.74, u, 8.10, .105, bluePaint);
  for (const u of [24.5, 32]) {
    for (let v = 2.9; v < 7.75; v += .73) line(u+.07, v, u+1.72, v+.37, .08, bluePaint);
  }
  for (let u = 1.7; u < 20.2; u += 2.76) line(u, 2.78, u, 8.06, .086, whitePaint);
  for (let v = -28.1; v <= 8.65; v += 2.72) line(-20.9, v, -9.17, v, .09, whitePaint);
  for (const u of [23.10, 27.7, 30.60, 35.55, 38.15]) {
    const y = world.terrainHeightAt(...plan(u, 3.11));
    block(buf, u-.86, u+.86, 2.98, 3.24, y-.012, y+.10, coping, MAT.CONCRETE);
  }
}

function patio(buf, world) {
  const localGrade = (u, v) => world.terrainHeightAt(...plan(u, v));
  for (let u = patioFrom; u < patioTo; u += 2.15) {
    const end = Math.min(u+2.15, patioTo);
    const corners = [[u, .12], [end, .12], [end, patioEdge], [u, patioEdge]];
    buf.face(corners.map(([x, z]) => position(x, z, localGrade(x,z)+.055)), walk, MAT.CONCRETE, corners);
    const y = localGrade((u+end)/2, patioEdge);
    block(buf, u, end, patioEdge-.16, patioEdge+.17, y-.08, y+.53, tanBlock, MAT.BLOCK);
    block(buf, u, end, patioEdge-.20, patioEdge+.22, y+.53, y+.61, coping, MAT.CONCRETE);
  }
  const wrap = localGrade(64.16, 2.25);
  block(buf, 64.09, 64.43, .07, patioEdge, wrap-.11, wrap+.52, tanBlock, MAT.BLOCK);
  block(buf, 64.03, 64.50, .07, patioEdge+.06, wrap+.52, wrap+.60, coping, MAT.CONCRETE);
  for (const u of [48.95, 52.9, 57.0, 62.10]) {
    const y = localGrade(u, 2.42)+.06;
    patioUmbrella(buf, u, 2.42, y);
    patioSet(buf, u, 2.42, y);
  }
  for (const u of [48.65, 60.25]) {
    const y = localGrade(u, 4.0);
    block(buf, u-.046, u+.046, 3.955, 4.045, y, y+2.32, lamp, MAT.METAL);
    block(buf, u-.132, u+.132, 3.868, 4.132, y+2.30, y+2.57, globe, MAT.GLOBE_LAMP);
    block(buf, u-.16, u+.16, 3.84, 4.16, y+2.56, y+2.63, lamp, MAT.METAL);
  }
}

// Grand Drive captures 0964 (front arcade) and 0966 (Jerseys terrace,
// north return and rooftop equipment). Draw the two local marks into the
// existing sign atlas so individual letters do not cost separate meshes.
function laneLettering(ctx, w, h) {
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#271c22';
  ctx.fillStyle = '#f3632f';
  ctx.lineWidth = h*.078;
  ctx.font = `italic 900 ${h*.86}px Helvetica, Arial, sans-serif`;
  for (const [word,x] of [['Fast',.20],['Lane',.814]]) {
    ctx.strokeText(word,x*w,h*.55,.372*w);
    ctx.fillText(word,x*w,h*.55,.372*w);
  }
  for (const a of [-.57, .57, 0]) {
    ctx.save();
    ctx.translate(w*.52,h*.93);
    ctx.rotate(a);
    ctx.scale(h,h);
    ctx.lineWidth = .035;
    ctx.fillStyle = '#f1efe5';
    ctx.beginPath();
    ctx.moveTo(-.069,0);
    ctx.bezierCurveTo(-.26,-.32,-.034,-.46,-.057,-.62);
    ctx.bezierCurveTo(-.14,-.96,.14,-.96,.057,-.62);
    ctx.bezierCurveTo(.034,-.46,.26,-.32,.069,0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b6241b';
    ctx.fillRect(-.061,-.59,.122,.05);
    ctx.restore();
  }
  ctx.fillStyle = '#f5cb55';
  ctx.lineWidth = .042*h;
  ctx.beginPath(); ctx.arc(.425*w,.673*h,h*.288,0,Math.PI*2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#271c22';
  for (const [x,y] of [[.11,.60],[.19,.60],[.10,.70]]) {
    ctx.beginPath(); ctx.arc(.42*w+x*h,y*h,h*.032,0,Math.PI*2); ctx.fill();
  }
}

function jerseysLettering(ctx,w,h) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = .048*h;
  ctx.strokeStyle = '#142b4d';
  ctx.fillStyle = '#627fa0';
  ctx.beginPath();
  ctx.moveTo(.018*w,.49*h); ctx.lineTo(.5*w,.05*h);
  ctx.lineTo(.982*w,.49*h); ctx.lineTo(.5*w,.96*h);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.font = `bold ${h*.48}px Georgia, serif`;
  ctx.fillStyle = '#e6ebee';
  ctx.strokeText('JERSEYS',w*.5,h*.407,.834*w);
  ctx.fillText('JERSEYS',w*.5,h*.407,.834*w);
  ctx.fillRect(w*.18,h*.62,w*.64,h*.22);
  ctx.fillStyle = '#294264';
  ctx.font = `bold ${h*.18}px Helvetica, Arial, sans-serif`;
  ctx.fillText('SPORTS GRILL',w*.5,h*.74,w*.59);
}

function patioSet(buf,u,v,y) {
  const iron = color('#414743');
  block(buf,u-.079,u+.079,v-.079,v+.079,y,y+.73,lamp,MAT.PLAIN);
  block(buf,u-.48,u+.48,v-.48,v+.48,y+.72,y+.77,iron,MAT.PLAIN);
  for (const a of [-1.57,1.57,0]) {
    const c = Math.cos(a), s = Math.sin(a);
    patioChair(buf, (x,dy,z) => position(u+x*c+(z-.84)*s, v+x*s+(.84-z)*c, y+dy),
      .53,.83,iron,lamp,MAT.PLAIN);
  }
}

function roofUnits(buf) {
  const zinc = color('#858985');
  const ridgeY = (v) => 237 + 4.04 - .122*v;
  for (const [u,v,w,h] of [[47,-12,1.88,1.44],[55,-15,2.13,1.45],[59,-18,1.26,.87]]) {
    const y = ridgeY(v);
    block(buf,u-w/2,u+w/2,v-.77,v+.77,y-.24,y+.34,lamp,MAT.PLAIN);
    block(buf,u-w/2,u+w/2,v-.77,v+.77,y+.34,y+h,zinc,MAT.LOUVER);
    block(buf,u-w/2-.04,u+w/2+.04,v-.82,v+.82,y+h,y+h+.057,returnWall,MAT.METAL);
    block(buf,u-w*.28,u+w*.28,v+.77,v+1.54,y+.31,y+h*.87,lamp,MAT.LOUVER);
  }
  for (const [u,v] of [[44,-4],[52,-7],[61,-14],[45,-18]]) {
    const y = ridgeY(v);
    block(buf,u-.068,u+.068,v-.068,v+.068,y-.24,y+.49,zinc,MAT.METAL);
    block(buf,u-.116,u+.116,v-.116,v+.116,y+.49,y+.54,fascia,MAT.PLAIN);
  }
}

function entranceDetail(buf) {
  // Recessed white-framed double doors, flanking panes and transom.
  const glass = color('#2f4148');
  const threshold = floor+.06;
  block(buf,37.04,40.16,.19,.238,threshold,threshold+2.44,glass,MAT.PLAIN);
  for (const x of [37.04,37.79,38.60,39.41,40.16]) {
    block(buf,x-.031,x+.031,.238,.286,threshold,threshold+2.44,fascia,MAT.PLAIN);
  }
  for (const dy of [0,1.15,1.94,2.39]) {
    block(buf,37,40.20,.239,.288,threshold+dy,threshold+dy+.06,fascia,MAT.PLAIN);
  }
  for (const u of [38.49,38.71]) {
    block(buf,u-.018,u+.018,.282,.353,threshold+.79,threshold+1.15,returnWall,MAT.METAL);
  }
  for (const u of [25.5,33.3,40.89]) {
    block(buf,u-.145,u+.145,.125,.155,238.02,238.47,bluePaint,MAT.PLAIN);
    block(buf,u-.12,u+.12,.155,.162,238.055,238.1,fascia,MAT.PLAIN);
  }
  for (const u of [23.0,27.2,39.12,41.0]) {
    block(buf,u-.25,u+.25,1.615,1.76,241.24,241.90,lamp,MAT.PLAIN);
    block(buf,u-.22,u+.22,1.76,1.789,241.28,241.86,foldedFabric[2],MAT.PLAIN);
    for (const y of [241.35,241.45,241.55]) {
      block(buf,u-.16,u+.16,1.789,1.798,y,y+.034,fascia,MAT.PLAIN);
    }
  }
  for (const u of [25.8,32.03,38.60]) {
    block(buf,u-.43,u+.43,.58,.915,240.23,240.28,globe,MAT.STREET_LAMP);
  }
}

export function buildGrandDriveFrontage(buf, world, item, signs) {
  if (item.type !== 'grand-drive-frontage') return;
  portal(buf);
  apron(buf, world);
  patio(buf, world);
  roofUnits(buf);
  entranceDetail(buf);
  board(signs, 33.06, 1.81, 241.46, 6.14, 1.08, {
    text: 'FAST LANE', painted: true, drawLettering: laneLettering,
  });
  block(buf,30.02,36.1,1.61,1.804,240.80,241.47,lamp,MAT.PLAIN);
  board(signs, 33.06, 1.82, 240.86, 5.97, .56, { text: 'ENTERTAINMENT CENTER' });
  board(signs, 53.73, .26, 239.54, 4.04, 1.53, {
    lines: ['JERSEYS', 'SPORTS GRILL'], painted: true, drawLettering: jerseysLettering,
  });
}
