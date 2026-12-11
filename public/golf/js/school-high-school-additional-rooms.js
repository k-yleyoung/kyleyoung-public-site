import { RoomModel, carpetPattern, halfTurn, label, randomSequence, tilePattern } from './school-room-geometry.js';
import { bookcase, desk, shelfCabinet, stackChair } from './school-room-furnishings.js';

const steel = '#777d7e';
const maple = '#c49a68';

function windowPanel(ctx, width, height, columns, rows) {
  const light = ctx.createLinearGradient(0, 0, 0, height);
  light.addColorStop(0, '#9bb8c5');
  light.addColorStop(0.58, '#b8cbd0');
  light.addColorStop(1, '#9da6a1');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#4c555c';
  const frame = height * 0.022;
  for (let i = 0; i <= columns; i++) ctx.fillRect(width * i / columns - frame / 2, 0, frame, height);
  for (let i = 0; i <= rows; i++) ctx.fillRect(0, height * i / rows - frame / 2, width, frame);
}

function foyerTable(room, x, z, decorated) {
  room.shadow(x, z, 2.34, 2.24, 0.6);
  room.rod([x, 0.395, z], [x, 0.749, z], 0.782, '#28282a', 44);
  for (let i = 0; i < 56; i++) {
    const point = (index, bottom) => {
      const a = index * halfTurn / 28;
      const r = bottom ? 0.774 + 0.019 * Math.cos(index * halfTurn / 3) : 0.783;
      return [x + r * Math.cos(a), bottom ? 0.375 : 0.731, z + r * Math.sin(a)];
    };
    const a = i * halfTurn / 28;
    room.quad(point(i, true), point(i + 1, true), point(i + 1, false), point(i, false),
      ['#29292b', '#303031', '#242426'][i % 3], [Math.cos(a), 0, Math.sin(a)]);
  }

  for (let i = 0; i < 6; i++) {
    const angle = i * halfTurn / 3 + halfTurn / 6;
    stackChair(room, x + 1.008 * Math.sin(angle), z + 1.008 * Math.cos(angle), angle, '#343537', 0, 0.962);
  }
  if (!decorated) return;
  room.rod([x, 0.745, z], [x, 0.856, z], 0.076, '#913846', 15);
  room.rod([x, 0.851, z], [x - 0.066, 1.061, z - 0.032], 0.004, '#b7ad99');
  room.rod([x, 0.851, z], [x + 0.082, 1.027, z + 0.034], 0.004, '#b7ad99');
  for (const [dx, y, depth] of [[-0.071, 1.024, -0.032], [0.09, 0.994, 0.035]]) {
    for (let i = 0; i < 5; i++) {
      room.box([0.083, 0.01, 0.006], [x + dx - 0.034, y + i * 0.012, z + depth], i % 2 ? '#e1d9c6' : '#ba4853', [0, 0.21, 0.13]);
    }
    room.box([0.037, 0.028, 0.007], [x + dx, y + 0.036, z + depth - 0.001], '#374974', [0, 0.21, 0.13]);
  }
}

export function buildPerformingArtsFoyer() {
  const room = new RoomModel(10.8, 15.2, 3.81);
  room.floor(tilePattern('#d5d2c3', '#c5c2b6'), 4.52, 21);
  room.walls('#e0d9c9', '#cccbba');
  room.ceiling('#d9d4c7', 0.61);
  room.baseboards('#7c796f');
  for (const z of [-3.95, 2.01]) {
    room.box([10.84, 0.405, 0.98], [0, 3.41, z], '#5d6368');
    room.box([1.17, 0.039, 0.294], [0, 3.203, z], '#7b7d7a');
  }
  for (const z of [-5.8, -1.08, 4.66]) {
    for (const x of [-2.73, 2.73]) room.light([1.3, 0.54], [x, 3.763, z], '#fff5dd');
  }
  for (const z of [-2.46, 3.65]) {
    for (const x of [-2.69, 2.67]) {
      room.rod([x, 3.35, z], [x, 3.785, z], 0.022, '#7d807b');
      room.round([0.3, 0.087, 0.3], [x, 3.325, z], '#ebe5cf');
      room.light([0.195, 0.195], [x, 3.25, z], '#fff0cf', '#e1d9c5');
    }
  }
  room.wallPanel('west', -0.82, 2.2, [10.16, 2.82], (ctx, w, h) => windowPanel(ctx, w, h, 9, 4), 0.025, true);
  for (const z of [-5.88, -0.68, 4.71]) room.box([0.205, 3.6, 0.23], [-5.26, 1.8, z], '#80564b');
  room.box([0.21, 0.405, 10.2], [-5.25, 0.544, 0.82], '#918980');
  room.box([0.235, 0.394, 11.7], [5.24, 3.296, -0.42], '#5b4145');
  room.wallPanel('east', -3.57, 2.3, [4.55, 1.44], (ctx, w, h) => {
    label(ctx, 'GARY DICKINSON', w / 2, h * 0.19, h * 0.23, '#615e55', 800);
    label(ctx, 'PERFORMING ARTS CENTER', w / 2, h * 0.415, h * 0.137, '#655f53', 760);
    ctx.fillStyle = '#797468';
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.745, h * 0.2, 0, 2 * halfTurn);
    ctx.fill();
    ctx.strokeStyle = '#c7bca2';
    ctx.lineWidth = h * 0.024;
    ctx.stroke();
  }, 0.058);
  shelfCabinet(room, -2.85, -7.18, 3.85, 0.95, 0.67, 6, '#8c7158', '#b0a18e');
  for (const [row, z] of [-3.89, -0.96, 2.06, 5.04].entries()) {
    for (const [i, x] of [-2.85, 0, 2.85].entries()) foyerTable(room, x, z, (i + row) % 3 !== 1);
  }
  return room.finish();
}

function faucet(room, x, z, y) {
  room.box([0.307, 0.014, 0.242], [x, y + 0.003, z], '#969d9b');
  room.box([0.25, 0.003, 0.175], [x, y + 0.013, z], '#404648');
  const pipe = [[x, y + 0.02, z - 0.159], [x, y + 0.262, z - 0.159],
    [x, y + 0.306, z - 0.101], [x, y + 0.282, z - 0.054], [x, y + 0.227, z - 0.019]];
  for (let i = 1; i < pipe.length; i++) room.rod(pipe[i - 1], pipe[i], 0.013, '#c0c2b9', 8);
}

function range(room, x, z, y, oven) {
  room.box([0.747, 0.032, 0.578], [x, y + 0.013, z], '#292d31');
  for (const dx of [-0.181, 0.181]) {
    for (const dz of [-0.133, 0.133]) {
      room.rod([x + dx, y + 0.03, z + dz], [x + dx, y + 0.035, z + dz], 0.107, '#505559', 24);
      room.rod([x + dx, y + 0.035, z + dz], [x + dx, y + 0.038, z + dz], 0.084, '#2a2c31', 24);
    }
    room.round([0.022, 0.017, 0.017], [x + dx, y + 0.029, z + 0.25], '#888c8a');
  }
  if (!oven) return;
  room.box([0.76, y - 0.054, 0.598], [x, y / 2, z], '#8c8d88');
  room.box([0.642, 0.428, 0.034], [x, 0.407, z + 0.313], '#393b3e');
  room.box([0.542, 0.302, 0.011], [x, 0.384, z + 0.334], '#22252a');
  room.box([0.55, 0.042, 0.046], [x, 0.647, z + 0.345], '#b1b5af');
}

function wallKitchen(room) {
  const z = -5.72;
  const accents = ['#5b8799', '#607e8d', '#a76070', '#aca784', '#af8a50', '#6e8492'];
  for (let i = 0; i < 16; i++) {
    const x = (i - 7.5) * 0.639;
    const paint = i % 4 < 2 ? accents[Math.floor(i / 3)] : '#bfc0b8';
    room.box([0.621, 0.729, 0.40], [x, 2.31, z], paint);
    room.box([0.613, 0.701, 0.027], [x, 2.31, z + 0.215], paint);
    room.box([0.022, 0.129, 0.025], [x + (i % 2 ? -0.214 : 0.214), 2.149, z + 0.236], '#818683');
    if (i % 3 === 0) {
      room.box([0.219, 0.089, 0.157], [x, 2.72, z + 0.02], '#8a8b79', [0, 0.16 * (i % 3 - 1), 0]);
    }
  }
  for (const x of [-3.58, 0, 3.58]) shelfCabinet(room, x, z + 0.18, 3.14, 0.914, 0.71, 5, '#9fa6a2', '#44484c');
  faucet(room, -2.5, z + 0.36, 0.927);
  faucet(room, 2.89, z + 0.37, 0.927);
  for (const x of [-5.21, 1.74, 5.26]) range(room, x, z + 0.21, 0.917, true);
  for (const x of [-4.09, 4.55]) {
    room.box([0.587, 0.304, 0.427], [x, 1.067, z + 0.187], '#777b7a');
    room.box([0.438, 0.229, 0.016], [x - 0.043, 1.073, z + 0.407], '#2d3239');
    room.box([0.044, 0.124, 0.018], [x + 0.238, 1.12, z + 0.409], '#b9bdb5');
  }
}

export function buildFoodsClassroom() {
  const room = new RoomModel(12.9, 12.1, 3.47);
  room.floor(tilePattern('#d6d3c9', '#c0c1b6', ['#ab9d8c', '#c6c7c2']), 4.82, 20);
  room.walls('#c3c9cb', '#afb5b3');
  room.ceiling('#d6d3c8', 0.61);
  room.lightGrid(4, 5);
  room.baseboards('#737b7a');
  wallKitchen(room);
  shelfCabinet(room, 0.42, -1.52, 4.06, 0.913, 1.13, 7, '#929a98', '#45494b');
  faucet(room, -0.92, -1.36, 0.93);
  range(room, 1.41, -1.37, 0.929, false);
  room.box([1.59, 0.311, 0.87], [0.53, 2.868, -1.52], '#bababa', [0, 0, 0]);
  room.box([1.69, 0.073, 0.95], [0.53, 2.70, -1.52], '#62696d');
  room.box([0.309, 0.443, 0.337], [0.53, 3.242, -1.52], '#c1c5c0');
  room.light([0.74, 0.37], [0.53, 2.668, -1.52], '#f6e8ca', steel);
  for (const x of [-4.22, 4.25]) {
    shelfCabinet(room, x, -0.13, 2.21, 0.908, 1.032, 3, '#9ca29f', '#404447');
    faucet(room, x - 0.48, -0.104, 0.923);
    range(room, x + 0.3, -0.132, 0.922, false);
  }
  for (const [x, z] of [[-3.11, 2.29], [0.25, 2.56], [3.62, 2.55], [-3.25, 4.62], [0.19, 4.61], [3.55, 4.61]]) {
    room.shadow(x, z, 2.58, 1.79);
    desk(room, x, z, 2.54, 0.961, 0.772, '#b99269', '#5b5f61');
    for (const dx of [-0.68, 0.6]) stackChair(room, x + dx, z + 0.723, 0, '#4b5154');
    room.box([0.238, 0.008, 0.307], [x + 0.382, 0.778, z - 0.101], '#e4dcc7', [0, 0.19, 0]);
  }
  return room.finish();
}

function crt(room, x, y, z, scale = 1) {
  const put = (w, h, d, u, v, t, paint) =>
    room.box([w * scale, h * scale, d * scale], [x + u * scale, y + v * scale, z + t * scale], paint);
  put(0.358, 0.33, 0.3, 0, 0.237, -0.064, '#a8a599');
  put(0.444, 0.363, 0.175, 0, 0.23, 0.083, '#cbc5b2');
  put(0.365, 0.269, 0.014, 0, 0.236, 0.179, '#64655b');
  put(0.328, 0.241, 0.013, 0, 0.24, 0.184, '#323b40');
  put(0.319, 0.015, 0.116, 0, 0.02, 0.365, '#c2bbaa');
  put(0.25, 0.042, 0.217, 0, 0.033, 0.025, '#b9b4a4');
  for (let i = 0; i < 3; i++) put(0.271, 0.004, 0.006, 0, 0.028, 0.336 + i * 0.026, '#8c897a');
}

function oakStation(room, x, z, scale = 1) {
  const wood = '#a87951';
  room.box([1.56 * scale, 0.079, 0.84], [x, 0.762, z], maple);
  room.box([1.53 * scale, 0.561, 0.07], [x, 1.047, z - 0.384], '#374554');
  for (const sign of [-1, 1]) {
    const side = x + sign * 0.755 * scale;
    room.box([0.082, 0.795, 0.8], [side, 0.396, z], wood);
    room.box([0.077, 0.464, 0.447], [side, 0.957, z - 0.21], '#b88d61', [0.49, 0, 0]);
  }
  room.box([0.149, 0.587, 0.354], [x + scale * 0.521, 0.404, z + 0.06], '#494a49');
  crt(room, x, 0.806, z - 0.125, 0.84);
  stackChair(room, x, z + 0.754, 0, '#3c6068');
}

export function buildOriginalComputerLab() {
  const room = new RoomModel(10.3, 8.84, 3.16);
  room.floor(carpetPattern('#828284', '#a8aba318'), 1.73);
  room.walls('#c6cdcf', '#afbcbd', 0.14);
  room.walls('#98a6a9', null, 0, 0.14);
  room.ceiling('#d4d4cb', 0.61);
  room.lightGrid(3, 4);
  for (const x of [-3.67, -2.12, 0.64, 2.19, 3.74]) oakStation(room, x, -3.69);
  for (const x of [-3.29, 0.18, 2.52]) oakStation(room, x, -1.65, 1.03);
  for (const x of [-2.58, -0.18, 2.22]) {
    for (const z of [0.66, 3.02]) {
      desk(room, x, z, 1.18, 0.638, 0.723, '#c8c4b3', '#707777');
      stackChair(room, x, z + 0.717, 0, '#486a72', 0, 0.962);
    }
  }
  return room.finish();
}

export function buildOriginalMediaCenter() {
  const room = new RoomModel(16.4, 14.2, 4.42);
  room.floor(carpetPattern('#888482', '#bbb2ad16'), 1.48);
  room.walls('#d5d0c7');
  room.ceiling('#d7d1c6', 0.61);
  room.lightGrid(5, 5, 1.1, 0.49);
  room.baseboards('#666762');
  const band = '#9da8ac';
  for (const x of [-6.47, -1.38, 4.63]) {
    room.box([0.71, 0.69, 14.15], [x, 3.99, 0], band);
    for (const z of [-3.99, 1.95]) room.box([0.409, 4.08, 0.405], [x, 2.042, z], '#b5bcb9');
    for (const z of [-5.82, 0, 5.82]) room.light([0.46, 1.12], [x, 3.622, z], '#fff5de');
  }
  room.wallPanel('north', 0.21, 2.7, [13.98, 2.03], (ctx, w, h) => windowPanel(ctx, w, h, 15, 3), 0.021, true);
  for (const [i, x] of [-6.44, -3.23, 0, 3.23, 6.46].entries()) {
    bookcase(room, x, -6.585, 2.81, 4, 0, 274 + i * 12, '#bd9466');
  }
  for (const [i, x] of [-5.52, -2.51, 0.558].entries()) {
    bookcase(room, x, -2.66, 2.48, 3, 0, 333 + i * 7, '#be966b');
    bookcase(room, x, -3.12, 2.48, 3, halfTurn, 374 + i * 9, '#be966b');
  }

  room.box([4.39, 0.804, 1.139], [-2.81, 0.418, 3.75], '#b88658');
  room.box([4.51, 0.088, 1.17], [-2.81, 0.835, 3.75], '#c69c67');
  room.box([4.47, 0.272, 0.091], [-2.81, 0.944, 3.216], '#b58455');
  room.box([4.55, 0.066, 0.224], [-2.81, 1.106, 3.206], '#c69b64');
  room.box([0.081, 1.06, 1.02], [-4.974, 0.564, 3.778], '#b28860');
  room.box([0.081, 1.06, 1.02], [-0.629, 0.564, 3.778], '#b28860');
  crt(room, -3.93, 0.884, 3.63, 0.87);
  crt(room, -1.68, 0.884, 3.67, 0.87);
  for (const [x, z] of [[-4.73, 0.347], [-1.92, 0.15], [2.12, 1.1], [5.18, 2.78], [5.16, -1.84], [4.77, 5.44]]) {
    room.shadow(x, z, 2.4, 2.4, 0.54);
    room.rod([x, 0.715, z], [x, 0.771, z], 0.765, '#ad835e', 42);
    room.rod([x, 0.108, z], [x, 0.732, z], 0.065, '#565958');
    for (let j = 0; j < 4; j++) {
      const a = j * halfTurn / 2 + 0.34;
      stackChair(room, x + 1.01 * Math.sin(a), z + 1.01 * Math.cos(a), a, j % 2 ? '#415866' : '#50545c');
    }
  }
  const seed = randomSequence(2001);
  for (const dx of [-0.68, 0.27, 1.31]) {
    const turn = seed() * 0.39 - 0.195;
    room.box([0.272, 0.045, 0.318], [-2.81 + dx, 0.896, 3.975], '#e1d1ad', [0, turn, 0]);
  }
  return room.finish();
}
