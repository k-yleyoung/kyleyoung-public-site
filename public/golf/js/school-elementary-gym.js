import { RoomModel, halfTurn, paintBoards, surfacePattern } from './school-room-geometry.js';

const width = 23.6;
const depth = 22;
const palette = {
  charcoal: '#444846', gray: '#788182', light: '#a2aaa5', red: '#a54a44',
  gold: '#a99c4f', olive: '#70734a', ivory: '#d9d3bd',
};

function elementaryCourt(ctx, w, h) {
  paintBoards(ctx, w, h, 194, ['#d3aa73', '#d8b278', '#d4ac75', '#caa067', '#e0bb82', '#d4ad77']);
  ctx.save();
  ctx.scale(w / width, h / depth);
  ctx.translate(width / 2, depth / 2);
  ctx.lineWidth = 0.064;
  ctx.strokeStyle = '#353638';
  ctx.strokeRect(-6.71, -9.04, 13.42, 18.08);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    ctx.strokeStyle = '#33343a';
    ctx.strokeRect(-1.91, 4.63, 3.82, 4.41);
    ctx.beginPath();
    ctx.arc(0, 4.63, 1.91, halfTurn, 2 * halfTurn);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 7.92, 5.2, halfTurn, 2 * halfTurn);
    ctx.stroke();
    ctx.strokeStyle = '#a44640';
    ctx.strokeRect(-5.19, 0.03, 10.38, 7.63);
    ctx.restore();
  }
  ctx.strokeStyle = '#a5463d';
  ctx.beginPath();
  ctx.moveTo(-9.46, 0);
  ctx.lineTo(9.46, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 1.28, 0, 2 * halfTurn);
  ctx.stroke();
  ctx.restore();
}

function wallPanels(room, side, arrangement) {
  for (const [along, y, w, color] of arrangement) {
    const pos = room.wallPosition(side, along, y, 0.032);
    const dims = side === 'north' || side === 'south' ? [w, 0.523, 0.067] : [0.067, 0.523, w];
    room.box(dims, pos, palette[color]);
  }
}

function acousticPanels(room) {
  const end = [
    [-9.73, 6.03, 3.88, 'gray'], [-5.84, 6.03, 3.88, 'red'], [4.03, 6.03, 3.88, 'olive'], [7.91, 6.03, 3.88, 'charcoal'],
    [-7.15, 5.49, 4.86, 'red'], [-3.17, 5.49, 3.1, 'gray'], [2.33, 5.49, 3.48, 'gold'], [7.31, 5.49, 4.31, 'olive'],
    [-8.32, 4.94, 4.52, 'gray'], [-3.16, 4.94, 3.12, 'charcoal'], [0.7, 4.94, 2.8, 'light'], [5.3, 4.94, 5.03, 'gold'], [9.57, 4.94, 2.99, 'charcoal'],
    [-9.57, 4.38, 3.26, 'light'], [-5.47, 4.38, 4.63, 'charcoal'], [1.7, 4.38, 3.66, 'gray'], [5.25, 4.38, 3.43, 'olive'],
    [-7.58, 3.82, 2.73, 'red'], [-2.71, 3.82, 2.19, 'gray'], [3.67, 3.82, 5.41, 'charcoal'], [8.69, 3.82, 1.6, 'gray'],
  ];
  wallPanels(room, 'north', end);
  wallPanels(room, 'south', end.map(([x, y, w, color]) => [-x, y, w, color]));
  const long = [
    [-8.42, 5.82, 4.34, 'gray'], [-3.94, 5.82, 4.52, 'gold'], [7.4, 5.82, 4.54, 'gray'],
    [-6.17, 5.28, 4.46, 'charcoal'], [-1.74, 5.28, 4.38, 'olive'], [3.96, 5.28, 3.88, 'charcoal'], [8.1, 5.28, 4.34, 'olive'],
    [-8.48, 4.73, 3.21, 'gold'], [-4.83, 4.73, 4.0, 'charcoal'], [1.74, 4.73, 4.15, 'gray'], [6.09, 4.73, 4.19, 'gold'],
    [-8.51, 4.18, 4.04, 'olive'], [-3.37, 4.18, 3.92, 'gray'], [2.01, 4.18, 3.38, 'charcoal'], [8.35, 4.18, 4.0, 'light'],
  ];
  wallPanels(room, 'east', long);
  wallPanels(room, 'west', long.map(([x, y, w, color]) => [-x, y, w, color === 'olive' ? 'red' : color]));
}

function hoopAtEnd(room, side) {
  const z = side * 8.43;
  const pitch = '#c8c4b3';
  for (const x of [-0.53, 0.53]) {
    room.rod([x, 7.07, side * 9.98], [x, 3.71, z], 0.047, pitch, 8);
    room.rod([x * 1.92, 7.12, side * 7.17], [x, 4.13, z], 0.034, pitch, 8);
  }
  room.crystal([1.69, 0.962, 0.036], [0, 3.51, z], '#c2d6db', 0.2);
  for (const y of [3.03, 3.99]) room.box([1.70, 0.045, 0.045], [0, y, z], '#4c5353');
  for (const x of [-0.849, 0.849]) room.box([0.045, 0.962, 0.046], [x, 3.51, z], '#4c5353');
  const face = z - side * 0.022;
  for (const y of [3.078, 3.575]) room.box([0.595, 0.021, 0.007], [0, y, face], '#ede5d4');
  for (const x of [-0.294, 0.294]) room.box([0.02, 0.511, 0.008], [x, 3.33, face], '#ede5d4');
  const rim = z - side * 0.392;
  room.box([0.153, 0.032, 0.2], [0, 3.053, z - side * 0.137], '#bf4b36');
  const loop = (i, r, y) => [r * Math.cos(i * halfTurn / 7), y, rim + r * Math.sin(i * halfTurn / 7)];
  for (let i = 0; i < 14; i++) {
    room.rod(loop(i, 0.222, 3.056), loop(i + 1, 0.222, 3.056), 0.013, '#d35d3f');
    for (const shift of [-0.42, 0.42])
      room.rod(loop(i, 0.216, 3.045), loop(i + shift, 0.137, 2.735), 0.004, '#e7e4d9', 5);
  }
}

export function buildElementaryGym() {
  const room = new RoomModel(width, depth, 7.45);
  room.floor(surfacePattern(1920, 1800, elementaryCourt), 0, 34);
  room.walls('#d8d6c8', '#c2c4b9');
  room.ceiling('#d2cec0');
  room.baseboards('#666964', 0.112);
  acousticPanels(room);
  for (const z of [-9.92, -6.63, -3.31, 0, 3.31, 6.63, 9.92]) {
    const top = 7.22;
    const bottom = 6.67;
    room.box([width, 0.087, 0.104], [0, top, z], '#d5cfbb');
    room.box([width, 0.058, 0.091], [0, bottom, z], '#c7c6b8');
    for (let i = -11; i < 11; i++) {
      room.rod([i, bottom, z], [i + 0.5, top, z], 0.027, '#cbc8b8');
      room.rod([i + 0.5, top, z], [i + 1, bottom, z], 0.027, '#cbc8b8');
    }
    for (const x of [-7.35, -2.45, 2.45, 7.35]) {
      room.light([1.08, 0.64], [x, bottom - 0.15, z], '#fff6e5', '#cfcec3');
    }
  }
  for (const side of [-1, 1]) {
    hoopAtEnd(room, side);
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.638;
      room.box([0.623, 1.557, 0.101], [x, 0.865, side * 10.915], '#a93940');
    }
    for (const z of [-7.84, -7.2, -6.56, 6.56, 7.2, 7.84])
      room.box([0.101, 1.564, 0.626], [side * 11.72, 0.861, z], '#a03740');
    for (const z of [-7.72, 4.49]) {
      room.box([0.31, 0.347, 0.3], [side * 10.95, 6.528, z], '#454748', [0, 0, side * 0.24]);
      room.rod([side * 10.95, 6.72, z], [side * 10.95, 7.19, z], 0.017, '#7a7971');
    }
  }
  return room.finish();
}
