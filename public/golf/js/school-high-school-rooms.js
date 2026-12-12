import * as THREE from 'three';
import { RoomModel, carpetPattern, clockFace, halfTurn, label, paintBoards, randomSequence, surfacePattern, tilePattern } from './school-room-geometry.js';
import { lunchTable, stackChair, tray } from './school-room-furnishings.js';

const cream = '#f1e9d6';
const darkRed = '#8b2736';

function framedAwards(room) {
  const wallZ = -8.17;
  const rng = randomSequence(24);
  for (let i = 0; i < 20; i++) {
    const x = (i - 9.5) * 0.78;
    if (Math.abs(x) < 1.2) continue;
    const y = 2.88 + (i % 2 === 0 ? 0.023 : -0.018);
    room.box([0.56, 0.355, 0.09], [x, y, wallZ + 0.08], '#854746');
    room.box([0.49, 0.277, 0.025], [x, y, wallZ + 0.138], i % 3 ? '#bdad83' : '#e5d8ae');
    room.box([0.4, 0.034, 0.014], [x, y - 0.049, wallZ + 0.158], '#af7846');
    room.box([0.095, 0.105, 0.015], [x, y + 0.041, wallZ + 0.159], i % 3 ? '#344642' : '#794845');
  }
  room.wallPanel('north', 0, 2.53, [6.9, 0.315], (ctx, w, h) => {
    label(ctx, 'ACADEMIC EXCELLENCE', w / 2, h / 2, h * 0.7, '#542e35', 900);
  }, 0.058);
  for (const center of [-5.45, -1.88, 1.88, 5.45]) {
    room.box([3.28, 1.48, 0.37], [center, 1.17, wallZ + 0.224], '#6c5c5a');
    room.box([3.13, 1.34, 0.056], [center, 1.17, wallZ + 0.425], '#a9a4a0');
    const front = wallZ + 0.718;
    for (const y of [0.48, 0.99, 1.45, 1.91]) room.box([3.27, 0.05, 0.32], [center, y, front - 0.14], '#7d7570');
    for (const x of [-1.625, 0, 1.625]) room.box([0.048, 1.44, 0.058], [center + x, 1.2, front], '#6e6563');
    for (const y of [0.51, 1.015, 1.47]) {
      for (let i = 0; i < 7; i++) {
        const x = center + (i - 3) * 0.43, height = 0.13 + rng() * 0.21;
        room.box([0.135, 0.052, 0.11], [x, y + 0.032, front - 0.12], '#54443b');
        room.rod([x, y + 0.048, front - 0.12], [x, y + height, front - 0.12], 0.021, '#bc9653');
        room.round([0.043 + rng() * 0.018, height * 0.19, 0.034], [x, y + height, front - 0.12], i % 3 ? '#d4ad57' : '#c3c5b8');
      }
    }
    room.crystal([3.21, 1.43, 0.011], [center, 1.2, front], '#c3d6d3', 0.09);
  }
  for (const [i, color] of ['#843c3a', '#3a5465', '#973e42'].entries()) {
    room.panel([0.67, 0.97], [(i - 1) * 0.8, 2.79, -7.63], (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ddc2a1';
      ctx.lineWidth = w * 0.028;
      ctx.strokeRect(w * 0.075, h * 0.07, w * 0.85, h * 0.82);
      label(ctx, i === 1 ? 'CHS' : 'C', w / 2, h * 0.45, w * 0.47, cream, 900);
    });
  }
}

function servingCounter(room) {
  const x = 6.65;
  const z = -0.92;
  room.shadow(x, z, 2.05, 7.2, 0.55);
  room.box([0.96, 0.91, 5.4], [x, 0.475, z], '#989a95');
  room.box([1.05, 0.1, 5.54], [x, 0.968, z], '#c4c4b9');
  room.box([0.023, 0.71, 5.37], [x - 0.49, 0.48, z], '#aeb2af');
  room.box([0.057, 0.057, 5.5], [x - 0.68, 0.854, z], '#9fa7a5');
  room.box([0.042, 0.041, 5.5], [x - 0.775, 0.846, z], '#989e9c');
  for (const end of [-2.6, -1.31, 0, 1.31, 2.6]) {
    room.rod([x - 0.36, 1.008, z + end], [x - 0.36, 1.59, z + end], 0.021, '#9eaca9');
  }
  room.crystal([0.045, 0.485, 5.38], [x - 0.36, 1.384, z], '#bad5d2', 0.14);
  room.box([0.13, 0.032, 5.44], [x - 0.32, 1.644, z], '#afb9b1');
  const contents = ['#886649', '#a5976b', '#43614c', '#c58a55'];
  for (let i = 0; i < 8; i++) {
    const pan = z - 2.25 + i * 0.641;
    room.box([0.56, 0.023, 0.53], [x + 0.05, 1.026, pan], '#606967');
    room.box([0.468, 0.019, 0.447], [x + 0.05, 1.034, pan], i % 2 ? contents[Math.floor(i / 2)] : '#afb0a5');
    if (i % 2 === 0) room.box([0.12, 0.03, 0.039], [x + 0.05, 1.05, pan], '#676e6d');
  }
  room.box([0.39, 0.9, 3.2], [8.75, 0.45, -0.4], '#8b8e88');
  room.box([0.49, 0.1, 3.28], [8.74, 0.9, -0.4], '#60333b');
  room.box([0.28, 0.82, 1.85], [8.8, 1.61, -0.55], '#b8bdbc');
  room.box([0.35, 0.08, 2.6], [8.75, 2.11, -0.47], '#73333b');
  room.wallPanel('east', 0.25, 2.39, [1.32, 0.25], (ctx, w, h) => {
    ctx.fillStyle = '#5a3b3c';
    ctx.fillRect(0, 0, w, h);
    label(ctx, 'HORNET CAFÉ', w / 2, h / 2, h * 0.54, '#f3eddf');
  }, 0.06);
  room.wallPanel('east', 2.5, 2.55, [0.49, 0.49], clockFace, 0.047);
  room.wallPanel('east', 3.75, 1.84, [1.03, 0.9], (ctx, w, h) => {
    ctx.fillStyle = '#a1323d';
    ctx.fillRect(0, 0, w, h);
    label(ctx, 'C', w / 2, h / 2, h * 0.7, '#eee4d1', 900);
  });
}

export function buildHighCafeteria() {
  const room = new RoomModel(18.3, 16.4, 3.58);
  room.floor(tilePattern('#cecec1', '#a7aaa1', ['#657a6a', '#a48991', '#bdc8b8', '#7a8a7e']), 4.46, 24);
  room.walls('#cbcbc1', '#b2b6ae', 0, 3.04);
  room.walls('#9aa5a6', null, 3.04, 3.58);
  room.baseboards('#6a7571');
  room.ceiling('#d3d1c4', 0.61);
  room.lightGrid(5, 6);
  for (const wall of [-8.03, 8.03]) {
    room.box([18.29, 0.25, 0.31], [0, 3.17, wall], '#9da7a9');
    room.box([18.25, 0.043, 0.146], [0, 3.025, wall], '#bec5bc');
  }
  framedAwards(room);
  servingCounter(room);
  for (const x of [-5.95, -1.69, 2.59]) {
    for (const z of [-4.58, -2.18, 0.22, 2.62, 5.02]) {
      lunchTable(room, x, z, 3.52, '#d7d6cc');
      if ((Math.round(z) + Math.round(x)) % 3 === 0) tray(room, x - 0.76, 0.801, z + 0.065);
    }
  }
  return room.finish();
}

const prosceniumZ = -6.75;
const stageTop = 0.88;

function proscenium(room, outer, inner, color, z) {
  const shape = new THREE.Shape();
  const [edge, top, radius] = outer;
  const [opening, innerTop, innerRadius] = inner;
  shape.moveTo(-edge, stageTop);
  shape.lineTo(-edge, top - radius);
  shape.quadraticCurveTo(-edge, top, -edge + radius, top);
  shape.lineTo(edge - radius, top);
  shape.quadraticCurveTo(edge, top, edge, top - radius);
  shape.lineTo(edge, stageTop);
  shape.lineTo(opening, stageTop);
  shape.lineTo(opening, innerTop - innerRadius);
  shape.quadraticCurveTo(opening, innerTop, opening - innerRadius, innerTop);
  shape.lineTo(-opening + innerRadius, innerTop);
  shape.quadraticCurveTo(-opening, innerTop, -opening, innerTop - innerRadius);
  shape.lineTo(-opening, stageTop);
  shape.closePath();
  room.shape(shape, [0, 0, z], color);
}

function drapery(room, left, right, z, bottom, top, color) {
  const segments = Math.round((right - left) * 23);
  const fold = (s, y) => z + (0.024 + 0.019 * (y - bottom) / (top - bottom)) * (1 + Math.sin(s * 0.79));
  for (let i = 0; i < segments; i++) {
    const x = left + (right - left) * i / segments;
    const nx = left + (right - left) * (i + 1) / segments;
    const shade = color[Math.floor((Math.sin(i * 0.79) + 1) * 0.5 * (color.length - 0.01))];
    room.quad([x, bottom, fold(i, bottom)], [nx, bottom, fold(i + 1, bottom)], [nx, top, fold(i + 1, top)], [x, top, fold(i, top)], shade, [0, 0, 1]);
  }
}

function musicStand(room, x, z, lean = 0) {
  room.rod([x, stageTop + 0.08, z], [x, stageTop + 1.03, z], 0.017, '#333335');
  for (let i = 0; i < 3; i++) {
    const angle = i * 2 * halfTurn / 3;
    room.rod([x, stageTop + 0.15, z], [x + 0.19 * Math.cos(angle), stageTop + 0.017, z + 0.19 * Math.sin(angle)], 0.012, '#343435');
  }
  room.box([0.39, 0.27, 0.025], [x, stageTop + 1.07, z], '#2c2d30', [-0.32, lean, 0]);
  room.box([0.415, 0.028, 0.08], [x, stageTop + 0.947, z + 0.056], '#333438', [0, lean, 0]);
}

function theaterSeat(room, x, floor, z, color) {
  room.box([0.508, 0.445, 0.099], [x, floor + 0.663, z + 0.166], '#381f28', [-0.175, 0, 0]);
  room.box([0.458, 0.394, 0.071], [x, floor + 0.665, z + 0.118], color, [-0.175, 0, 0]);
  room.box([0.464, 0.094, 0.419], [x, floor + 0.438, z - 0.03], '#3d3037', [0.11, 0, 0]);
  room.box([0.103, 0.346, 0.241], [x + 0.238, floor + 0.237, z + 0.044], '#2c282c');
  room.box([0.071, 0.046, 0.42], [x + 0.26, floor + 0.625, z - 0.022], '#4a3839');
}

function auditoriumLighting(room) {
  const wash = (color, intensity, x, z, tx, tz, angle) => {
    const lamp = new THREE.SpotLight(color, intensity, 25, angle, 0.52, 1.2);
    lamp.position.set(x, 5.9, z);
    lamp.target.position.set(tx, 2.4, tz);
    room.root.add(lamp, lamp.target);
  };
  wash('#ffe1af', 49, -4.3, -4.7, -3.6, -9.9, 0.55);
  wash('#fff0cc', 50, 3.35, -4.7, 3.1, -10.1, 0.57);
  wash('#5d79f4', 20, -5.8, -9.76, -4.45, -13.1, 0.43);
  wash('#cb3c57', 20, 2.6, -9.61, 4.9, -13.1, 0.39);
}

export function buildAuditorium() {
  const room = new RoomModel(21.8, 29.6, 7.6);
  const floor = carpetPattern('#514f4c', '#a99e841a');
  floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
  floor.repeat.set(11, 10);
  const slope = 0.081;
  const audienceFront = -6.6;
  const audienceLength = room.depth / 2 - audienceFront;
  room.surface([room.width, audienceLength * Math.hypot(1, slope)], [
    0, audienceLength * slope / 2, audienceFront + audienceLength / 2,
  ], floor, { pitch: -halfTurn / 2 - Math.atan(slope) });
  room.walls('#464441', null, 2.25);
  room.walls('#65625c', null, 0, 2.25);
  room.ceiling('#343230');
  for (const x of [-10.78, 10.78]) {
    for (const z of [-5, -1.7, 1.6, 4.9, 8.2, 11.5]) {
      room.box([0.12, 2.93, 2.04], [x, 4.03, z], '#514c48');
      room.box([0.14, 0.055, 1.89], [x, 2.512, z], '#2e2e2f');
    }
  }

  const stage = surfacePattern(1536, 704, (ctx, w, h) =>
    paintBoards(ctx, w, h, 83, ['#b08757', '#c59d69', '#bb9361', '#c4a276', '#aa7e54']));
  room.floor(stage, 0, 19, 21.72, 8.16, stageTop, -10.72);
  room.box([21.77, 0.79, 0.2], [0, 0.437, -6.66], '#aaa294');
  room.box([21.8, 0.17, 0.25], [0, 0.794, -6.6], '#673841');
  room.box([21.8, 0.036, 0.26], [0, 0.892, -6.55], '#b18c65');
  room.box([21.77, 0.12, 0.22], [0, 0.085, -6.64], '#423938');
  proscenium(room, [10.92, 7.68, 0.29], [9.1, 6.41, 0.79], '#686461', prosceniumZ);
  proscenium(room, [9.22, 6.55, 0.88], [8.83, 6.15, 0.7], '#2f2d32', prosceniumZ + 0.012);
  proscenium(room, [8.91, 6.26, 0.78], [8.42, 5.89, 0.61], '#8b3e49', prosceniumZ + 0.036);
  proscenium(room, [8.48, 5.95, 0.67], [8.32, 5.79, 0.55], '#532735', prosceniumZ + 0.018);
  drapery(room, -8.45, 8.45, -13.55, stageTop, 6.56, ['#1d1a20', '#242027', '#2a2429', '#31292e', '#352b2f']);
  drapery(room, -8.95, -7.48, -7.25, stageTop, 6.16, ['#3e1724', '#521d2d', '#652537', '#772e40']);
  drapery(room, 7.48, 8.95, -7.25, stageTop, 6.16, ['#3e1724', '#521d2d', '#652537', '#772e40']);
  drapery(room, -8.52, 8.52, -7.3, 5.37, 6.1, ['#4a1a27', '#622532', '#742737', '#883344']);
  room.box([17.4, 0.075, 0.068], [0, 5.315, -7.33], '#332c2c');
  for (let i = -6; i <= 6; i++) {
    room.box([0.195, 0.195, 0.24], [i * 1.17, 5.25, -7.32], '#29292b', [-0.38, 0, 0]);
    room.light([0.12, 0.115], [i * 1.17, 5.148, -7.31], i % 4 ? '#ffe6b4' : '#f6e9d7', '#44403d');
  }
  for (let row = 0; row < 3; row++) {
    for (let i = -4; i <= 4; i++) {
      if (row === 0 && Math.abs(i) > 3) continue;
      const z = -9.02 - row * 0.987 + Math.abs(i) * 0.114;
      const x = i * 1.15;
      const angle = halfTurn + i * 0.078;
      stackChair(room, x, z, angle, '#29272b', stageTop);
      // The front row uses handheld scores.
      if (row > 0) musicStand(room, x - i * 0.039, z + 0.435, i * 0.074);
      room.shadow(x, z, 0.83, 1.06, 0.58, stageTop + 0.006);
    }
  }
  room.box([0.64, 0.91, 0.58], [-6.51, stageTop + 0.46, -7.97], '#604232');
  room.box([0.73, 0.092, 0.64], [-6.51, stageTop + 0.96, -7.97], '#744f38', [0.16, 0, 0]);
  const colors = ['#323237', '#353438', '#36343a', '#383638'];
  for (let row = 0; row < 15; row++) {
    const z = -4.67 + row * 1.12;
    const floorY = (z - audienceFront) * slope;
    for (const [start, count] of [[-8.98, 5], [-4.33, 15], [6.5, 5]]) {
      for (let i = 0; i < count; i++) theaterSeat(room, start + i * 0.598, floorY, z, colors[(row + i) % colors.length]);
    }
  }
  for (const x of [-5.44, 5.37]) {
    for (const z of [-4.05, -1.81, 0.43, 2.67, 4.91, 7.15, 9.39, 11.63]) {
      room.box([0.116, 0.022, 0.074], [x, (z - audienceFront) * slope + 0.018, z], '#c1a976');
    }
  }
  for (const z of [0.8, 4.8, 8.8, 12.8]) {
    for (const x of [-7.2, 0, 7.2]) room.light([0.23, 0.25], [x, 7.33, z], '#b9a98e', '#4f4a46');
  }
  auditoriumLighting(room);
  return room.finish();
}
