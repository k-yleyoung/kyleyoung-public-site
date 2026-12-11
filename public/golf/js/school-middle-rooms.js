import { RoomModel, halfTurn, label, randomSequence, tilePattern } from './school-room-geometry.js';
import { desk, lunchTable, shelfCabinet, stackChair } from './school-room-furnishings.js';

const red = '#a12532';
const tile = '#dad7cc';
const paint = '#d8d2b9';
const charcoal = '#3c3b3c';

function cafeteriaWalls(room) {
  room.walls(tile, '#b8b9b2', 0, 1.19);
  room.walls('#363737', null, 1.19, 1.32);
  room.walls(red, '#8c2530', 1.32);
  room.baseboards('#757370');
  room.wallPanel('north', 0, 2.24, [1.41, 1.06], (ctx, w, h) => {
    ctx.fillStyle = '#e9dfc8';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9c2838';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w * 0.385, h * 0.385, 0, 0, 2 * halfTurn);
    ctx.fill();
    label(ctx, 'C', w / 2, h / 2, h * 0.67, '#e5d4b5', 900);
  }, 0.036);
  for (const x of [-4.42, 4.1]) {
    room.wallPanel('north', x, 2.16, [0.95, 0.6], (ctx, w, h) => {
      ctx.fillStyle = '#e1d6ba';
      ctx.fillRect(0, 0, w, h);
      label(ctx, 'HORNETS', w / 2, h / 2, h * 0.28, '#742834', 900);
    });
  }
}

function foldedLunchTable(room, x, z) {
  for (const side of [-1, 1]) {
    const angle = side * 1.07;
    const cx = x + side * 0.398;
    room.box([1.7, 0.068, 0.752], [cx, 0.91, z], '#d8d3c5', [0, 0, angle]);
    room.box([1.694, 0.058, 0.762], [cx, 0.871, z], '#454444', [0, 0, angle]);
    for (const d of [-0.57, 0.57]) {
      room.box([1.585, 0.041, 0.275], [cx, 0.73, z + d], '#cbc8b9', [0, 0, angle]);
      room.rod([cx + side * 0.59, 0.11, z + d], [cx - side * 0.17, 0.93, z + d], 0.023, '#343635');
      room.round([0.065, 0.065, 0.037], [cx + side * 0.59, 0.065, z + d], '#242726');
    }
  }
}

export function buildMiddleCafeteria() {
  const room = new RoomModel(14.6, 17.75, 3.36);
  room.floor(tilePattern('#bfc8b9', '#a7b3a6', ['#acb9ae', '#c7cec1']), 4.5, 34);
  cafeteriaWalls(room);
  room.ceiling('#d2d0c6', 0.61);
  room.lightGrid(4, 7, 1.16, 0.53);
  for (const x of [-4.57, 0, 4.57]) {
    for (const z of [-5.69, -3.06, -0.43, 2.2, 4.83])
      lunchTable(room, x, z, 3.67, '#d9d6cb');
  }
  for (const z of [-7.61, 6.95]) foldedLunchTable(room, 5.51, z);
  room.box([1.83, 0.77, 0.49], [-4.91, 0.406, -8.32], '#77807b');
  room.box([1.91, 0.07, 0.56], [-4.91, 0.825, -8.32], '#b8bcb4');
  return room.finish();
}

function periodicChart(ctx, w, h) {
  ctx.fillStyle = '#e0d5b8';
  ctx.fillRect(0, 0, w, h);
  label(ctx, 'PERIODIC TABLE', w * 0.45, h * 0.125, h * 0.113, '#534554', 900);
  const colors = ['#ba987a', '#bca878', '#a38b9e', '#9d9c75', '#959ca3'];
  const unit = w * 0.048;
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 18; col++) {
      if ((row === 0 && col !== 0 && col !== 17) || (row < 3 && col > 1 && col < 12)) continue;
      const x = w * 0.034 + col * unit * 1.07;
      const y = h * 0.219 + row * unit * 1.04;
      ctx.fillStyle = colors[Math.floor(col / 4.1) % colors.length];
      ctx.fillRect(x, y, unit, unit * 0.96);
      ctx.fillStyle = '#6c5b51';
      ctx.fillRect(x + unit * 0.27, y + unit * 0.39, unit * 0.41, unit * 0.1);
      ctx.fillRect(x + unit * 0.22, y + unit * 0.73, unit * 0.51, unit * 0.07);
    }
  }
  for (let i = 0; i < 28; i++) {
    const col = i % 14, row = Math.floor(i / 14);
    ctx.fillStyle = row ? '#a290a1' : '#ac987f';
    ctx.fillRect(w * 0.26 + col * unit * 1.06, h * 0.822 + row * unit, unit, unit * 0.91);
  }
}

function labSink(room, x, y, z) {
  room.box([0.44, 0.038, 0.346], [x, y, z], '#464b4e');
  room.box([0.334, 0.005, 0.248], [x, y + 0.023, z], '#171c1f');
  room.box([0.119, 0.027, 0.103], [x, y + 0.025, z - 0.24], '#a5adaa');
  const neck = [[x, y + 0.02, z - 0.24], [x, y + 0.282, z - 0.24],
    [x, y + 0.355, z - 0.199], [x, y + 0.376, z - 0.103], [x, y + 0.326, z - 0.038]];
  for (let i = 1; i < neck.length; i++) room.rod(neck[i - 1], neck[i], 0.014, '#b5bebb', 8);
  for (const side of [-1, 1])
    room.box([0.059, 0.027, 0.065], [x + side * 0.092, y + 0.036, z - 0.22], '#a7b2b0');
}

export function buildScience() {
  const room = new RoomModel(10.95, 9.1, 3.37);
  room.floor(tilePattern('#b3aa98', '#a79e8f'), 4.6, 16);
  room.walls('#d6cfb7', '#b9b19a');
  room.baseboards('#6f6359');
  room.ceiling('#d0cdc1', 0.61);
  room.lightGrid(3, 4, 1.16, 0.53);
  shelfCabinet(room, 0.25, -4.04, 9.58, 0.92, 0.77, 13, '#b5814f', '#303235');
  room.box([9.59, 0.29, 0.074], [0.25, 1.085, -4.422], '#43413d');
  for (let i = 0; i < 44; i++) {
    room.box([0.126, 0.119, 0.021], [-4.42 + i * 0.218, 1.106, -4.374], i % 2 ? '#dcba67' : '#353338');
  }
  for (const [x, w, n] of [[-3.78, 2.45, 3], [0.1, 2.6, 4]]) {
    for (let i = 0; i < n; i++) {
      const u = x + (i + 0.5) * w / n - w / 2;
      room.box([w / n - 0.022, 0.57, 0.39], [u, 2.47, -4.284], '#b9b4a4');
      room.box([0.013, 0.112, 0.029], [u + 0.139, 2.326, -4.079], '#777a73');
    }
  }
  room.wallPanel('north', 3.2, 2.08, [2.61, 1.19], periodicChart, 0.07);
  labSink(room, -1.46, 0.93, -4.015);
  labSink(room, 2.74, 0.93, -4.017);
  const colors = ['#dae0c4', '#ddd8b9', '#d0d3bd'];
  for (const [row, z] of [-2.17, 0.15, 2.6].entries()) {
    for (const [col, x] of [-2.64, 1.76].entries()) {
      room.shadow(x, z, 3.77, 1.55, 0.52);
      room.box([3.12, 0.086, 1.05], [x, 0.875, z], '#2c2d30');
      room.box([3.03, 0.026, 0.99], [x, 0.927, z], '#37383c');
      shelfCabinet(room, x + 0.93, z + 0.02, 0.91, 0.835, 0.846, 2, colors[row], '#333435');
      for (const dx of [-1.43, -0.019])
        room.box([0.069, 0.81, 0.89], [x + dx, 0.413, z], colors[row]);
      if (row === 0 || col === 1) labSink(room, x + 0.91, 0.943, z);
      for (const j of [-1, 1]) {
        stackChair(room, x - 0.6 + j * 0.47, z + 0.83, 0, '#414248', 0, 0.96);
        room.box([0.235, 0.011, 0.288], [x - 0.62 + j * 0.48, 0.946, z + 0.182], '#d1cbbe', [0, j * 0.14, 0]);
      }
    }
  }
  return room.finish();
}

function artWindows(ctx, w, h) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#8fb1c2');
  bg.addColorStop(1, '#ced3b7');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const rng = randomSequence(35);
  for (let row = 0; row < 11; row++) {
    for (let col = 0; col < 64; col++) {
      ctx.fillStyle = [0, 1].includes(Math.floor(col / 6)) && row < 5 ? '#517796bb'
        : row % 2 ? '#de625390' : '#f2dac794';
      ctx.fillRect(w * (0.012 + col / 64), row * h / 11 + rng() * 6, w * 0.013, h / 13);
    }
  }
  ctx.fillStyle = '#827e71';
  for (let i = 0; i <= 8; i++) ctx.fillRect(w * i / 8 - w * 0.004, 0, w * 0.008, h);
  ctx.fillRect(0, h * 0.48, w, h * 0.014);
  ctx.strokeStyle = '#5f625a';
  ctx.lineWidth = h * 0.026;
  ctx.strokeRect(0, 0, w, h);
}

function paintedPapers(ctx, w, h) {
  const rng = randomSequence(79);
  ctx.fillStyle = '#554d48';
  ctx.fillRect(0, 0, w, h);
  const colors = ['#c58f52', '#d3bf5e', '#9eb977', '#578ea2', '#c27567', '#b492ab'];
  for (let i = 0; i < 16; i++) {
    const x = (i + 0.28) * w / 16;
    ctx.fillStyle = '#e2d5b4';
    ctx.fillRect(x, h * 0.12, w * 0.042, h * 0.75);
    for (let j = 0; j < 5; j++) {
      ctx.fillStyle = colors[(i * 5 + j) % colors.length];
      ctx.fillRect(x + rng() * w * 0.025, h * (0.23 + rng() * 0.52), w * 0.012, h * 0.15);
    }
  }
}

export function buildArtRoom() {
  const room = new RoomModel(11.2, 10.6, 3.45);
  room.floor(tilePattern('#c0b8a4', '#aaab9a'), 4.38, 26);
  room.walls('#c2c3b6', '#a2a395', 0, 0.81);
  room.walls('#af2935', null, 0.81);
  room.baseboards('#535754');
  room.ceiling('#d4d1c6', 0.61);
  room.lightGrid(3, 5, 1.14, 0.49);
  room.wallPanel('east', -0.04, 2.022, [8.8, 1.93], artWindows, 0.043, true);
  room.wallPanel('north', 0, 2.995, [9.7, 0.476], paintedPapers, 0.048);
  room.wallPanel('west', 0.15, 2.98, [7.5, 0.46], paintedPapers, 0.036);
  shelfCabinet(room, -1.73, -4.86, 6.77, 0.92, 0.657, 12, '#b18460', '#bcb9a7');
  for (const x of [-4.25, -2.38, -0.51, 1.37]) {
    room.box([1.47, 0.73, 0.19], [x, 1.915, -5.11], '#4b4e4a');
    room.box([1.38, 0.65, 0.05], [x, 1.91, -4.995], '#6c6255');
  }
  const colors = ['#8a535d', '#4a8091', '#bca15c', '#829b83', '#e2d5bc'];
  for (const [row, z] of [-2.82, -0.26, 2.48].entries()) {
    for (const x of [-2.36, 1.93]) {
      room.shadow(x, z, 3.15, 1.53, 0.53);
      desk(room, x, z, 2.84, 1.03, 0.777, '#c49e66', '#666e70');
      for (const [i, dx] of [-0.79, -0.155, 0.51].entries()) {
        stackChair(room, x + dx, z + 0.81, 0, '#41444a', 0, 0.94);
        room.box([0.27, 0.008, 0.302], [x + dx, 0.782, z + 0.17], '#ded5be', [0, 0.11 * (i - 1), 0]);
        const color = colors[(i + row) % colors.length];
        room.rod([x + dx + 0.33, 0.781, z - 0.04], [x + dx + 0.33, 0.892, z - 0.04], 0.043, color, 12);
        room.rod([x + dx + 0.32, 0.873, z - 0.05], [x + dx + 0.345, 0.985, z - 0.025], 0.007, '#392d2b');
      }
    }
  }
  return room.finish();
}

export function buildMathRoom() {
  const room = new RoomModel(10.8, 9.25, 3.15);
  room.floor(tilePattern('#b1b3a5', '#a6a99d'), 4.28, 18);
  room.walls(paint, '#b9b6a6');
  room.ceiling('#d4d0c3', 0.61);
  room.lightGrid(3, 4);
  room.baseboards('#706b61');
  shelfCabinet(room, 0, -4.2, 8.33, 0.894, 0.73, 10, '#c4ab85', '#c7beab');
  room.wallPanel('north', -2.45, 1.866, [3.13, 1.32], (ctx, w, h) => {
    ctx.fillStyle = '#4a585c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#a6a391';
    ctx.fillRect(w * 0.02, h * 0.031, w * 0.96, h * 0.061);
    label(ctx, 'Mathematics', w * 0.11, h * 0.35, h * 0.138, '#f0e7ca', 700, 'left');
    label(ctx, 'Area and perimeter', w * 0.11, h * 0.68, h * 0.102, '#d5c9a7', 600, 'left');
  }, 0.042);
  room.wallPanel('north', 1.18, 1.846, [3.21, 1.24], paintedPapers, 0.036);
  const rng = randomSequence(73);
  for (const x of [-2.76, 1.97]) {
    for (const z of [-2.48, 0.37, 3.02]) {
      room.shadow(x, z, 2.5, 2.4, 0.49);
      room.rod([x, 0.731, z], [x, 0.779, z], 0.936, '#cda977', 42);
      room.rod([x, 0.696, z], [x, 0.734, z], 0.945, '#333535', 42);
      room.rod([x, 0.07, z], [x, 0.718, z], 0.05, '#656865', 10);
      for (let i = 0; i < 4; i++) {
        const a = halfTurn / 4 + i * halfTurn / 2, u = Math.sin(a), v = Math.cos(a);
        room.rod([x, 0.094, z], [x + u * 0.43, 0.062, z + v * 0.43], 0.028, '#565a59');
        stackChair(room, x + u * 1.09, z + v * 1.09, a, '#434648', 0, 0.96);
        room.box([0.205, 0.009, 0.269], [x + u * 0.64, 0.785, z + v * 0.64], '#e2dccb', [0, a, 0]);
      }
      for (let placard = 0; placard < 9; placard++) {
        const px = x + (rng() - 0.5) * 0.89, pz = z + (rng() - 0.5) * 0.61;
        room.rod([px, 0.781, pz], [px, 0.791, pz], 0.043, '#d59b4b', 6);
      }
    }
  }
  return room.finish();
}
