import * as THREE from 'three';
import { RoomModel, carpetPattern, clockFace, halfTurn, label, randomSequence, surfacePattern, tilePattern } from './school-room-geometry.js';
import { desk, shelfCabinet, stackChair, tray } from './school-room-furnishings.js';

const birch = '#b3946d';
const lightWood = '#dbc19d';
const spineColors = ['#724553', '#3d6267', '#c49a5d', '#7c8a52', '#5e5a83', '#b76857', '#8c4a45', '#d5cbb5', '#64718a', '#b39a63'];

function bookcase(room, x, z, width, levels, yaw, seed) {
  const rng = randomSequence(seed);
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const at = (u, y, v) => [x + u * cos + v * sin, y, z - u * sin + v * cos];
  const put = (w, h, d, u, y, v, c) => room.box([w, h, d], at(u, y, v), c, [0, yaw, 0]);
  const top = levels * 0.325 + 0.13;
  put(width, 0.1, 0.353, 0, 0.065, 0, '#8b7560');
  put(width, 0.059, 0.404, 0, top + 0.029, 0, lightWood);
  put(width, top, 0.048, 0, top / 2, -0.172, '#bda783');
  for (const side of [-1, 1]) put(0.049, top, 0.404, side * width / 2, top / 2, 0, lightWood);
  for (let level = 0; level < levels; level++) {
    const shelf = 0.128 + level * 0.325;
    put(width, 0.043, 0.393, 0, shelf, 0, '#45494b');
    put(width, 0.025, 0.022, 0, shelf, 0.199, lightWood);
    for (let u = -width / 2 + 0.081; u < width / 2 - 0.125;) {
      const w = 0.029 + rng() * 0.074, h = 0.13 + rng() * 0.135, d = 0.11 + rng() * 0.195;
      const center = u + w / 2, v = d * 0.48 - 0.126;
      const color = spineColors[Math.floor(rng() * spineColors.length)];
      put(w, h, d, center, shelf + 0.023 + h / 2, v, color);
      if (w > 0.039) {
        put(w * 0.69, 0.016, 0.006, center, shelf + h * 0.41, v + d / 2 + 0.003, '#d2c6a5');
        put(w * 0.71, 0.059, d * 0.61, center, shelf + h * 0.86, v - d * 0.08, color);
      }
      u += w + 0.007 + (rng() > 0.94 ? 0.17 : 0);
    }
  }
}

function daylight(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#a9c3cf');
  g.addColorStop(0.56, '#d4ded5');
  g.addColorStop(1, '#d5d2ba');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d9dad1';
  ctx.fillRect(0, 0, w, h * 0.43);
  ctx.fillStyle = '#f1eee3';
  ctx.fillRect(0, h * 0.415, w, h * 0.038);
  ctx.strokeStyle = '#8c8e86';
  ctx.lineWidth = w * 0.016;
  ctx.strokeRect(w * 0.006, w * 0.008, w * 0.988, h - w * 0.016);
  for (let col = 1; col <= 3; col++) ctx.fillRect(w * col / 4, 0, w * 0.009, h);
}

function rugPattern() {
  return surfacePattern(512, 560, (ctx, w, h) => {
    ctx.fillStyle = '#292827';
    ctx.fillRect(0, 0, w, h);
    const dots = ['#d96d64', '#e29653', '#e3c65d', '#8fb363', '#63a6ad', '#aa83a1'];
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = dots[(x + y * 2) % dots.length];
        ctx.beginPath();
        ctx.arc(65 + x * 128, 54 + y * 112, 34 + ((x + y) % 3) * 3, 0, 2 * halfTurn);
        ctx.fill();
      }
    }
  });
}

function libraryDesk(room) {
  const x = 4.06, z = -1.18;
  room.shadow(x, z, 4.96, 2.4, 0.48);
  room.box([4.1, 0.88, 0.7], [x, 0.47, z], birch);
  room.box([4.18, 0.083, 0.84], [x, 0.927, z], '#e9e5d9');
  room.box([4.09, 0.09, 0.723], [x, 0.071, z], '#655d55');
  for (const dx of [-1.03, 0, 1.03]) room.box([0.011, 0.75, 0.016], [x + dx, 0.5, z + 0.358], '#8e7659');
  for (const dx of [-1.18, 0.92]) {
    room.box([0.43, 0.298, 0.034], [x + dx, 1.245, z - 0.08], '#393b3b', [0.09, 0, 0]);
    room.box([0.135, 0.215, 0.045], [x + dx, 1.072, z - 0.093], '#6c7472');
    room.box([0.29, 0.027, 0.189], [x + dx, 0.986, z - 0.079], '#656c6b');
    room.box([0.34, 0.016, 0.116], [x + dx, 0.978, z + 0.18], '#4d5353');
  }
  for (const dx of [-0.56, -0.38, 1.49]) {
    room.box([0.185, 0.048, 0.214], [x + dx, 0.982, z + 0.23], dx > 0 ? '#986b60' : '#868a67', [0, dx * 0.2, 0]);
  }
  stackChair(room, 4.8, -1.92, halfTurn, '#545456');
  stackChair(room, 2.78, -1.82, halfTurn, '#53575a');
}

export function buildLibrary() {
  const room = new RoomModel(13.8, 11.3, 4.22);
  room.floor(carpetPattern('#89817a', '#c8bdae1d'), 1.45);
  room.walls('#dfd9c9');
  room.baseboards('#6f6d64');
  room.ceiling('#d7d1c2');
  room.wallPanel('north', 4.1, 2.46, [3.92, 1.27], daylight);
  room.wallPanel('east', 0, 2.77, [4.9, 0.83], daylight);
  room.box([11.1, 0.36, 0.38], [-1.12, 3.57, -5.18], '#e1d5bd');
  room.box([9.6, 0.45, 0.062], [-1.6, 3.18, -5.59], '#6687a4');
  for (const x of [-4.78, -1.93, 0.93, 3.77]) {
    room.box([0.185, 0.194, 10.91], [x, 3.992, 0], '#bda782');
    room.rod([x + 0.28, 4.095, -4.32], [x + 0.28, 3.74, -4.32], 0.018, '#6f726e');
    room.rod([x + 0.28, 4.095, 1.95], [x + 0.28, 3.74, 1.95], 0.018, '#6f726e');
    room.light([0.17, 4.35], [x + 0.29, 3.74, -2.55], '#fff6df');
    room.light([0.17, 4.35], [x + 0.29, 3.74, 2.57], '#fff6df');
  }
  for (const [i, x] of [-4.94, -2.13, 0.69].entries()) bookcase(room, x, -5.24, 2.7, 4, 0, 70 + i * 5);
  for (const [i, z] of [-3.32, -0.87, 1.63].entries()) bookcase(room, -6.5, z, 2.36, 4, halfTurn / 2, 89 + i * 13);
  for (const [i, x] of [-3.99, -1.09].entries()) bookcase(room, x, 0.25, 2.51, 2, 0, 221 + i * 7);
  libraryDesk(room);
  room.wallPanel('north', 3.76, 3.49, [0.42, 0.42], clockFace);
  room.surface([3.1, 3.4], [-1, 0.016, 2.85], rugPattern(), { pitch: -halfTurn / 2 });
  for (const [x, z, turn, color] of [[-3.25, 3.51, -0.25, '#a83f46'], [-2.4, 4.22, 0.28, '#b7424d'], [0.81, 3.93, 0.14, '#3d8e9b']]) {
    room.shadow(x, z, 1.57, 1.52, 0.56);
    room.round([0.53, 0.25, 0.54], [x, 0.24, z], color, [-0.23, turn, 0]);
    room.round([0.382, 0.433, 0.315], [x + 0.06, 0.37, z - 0.25], color, [-0.47, turn, 0]);
  }
  for (const [i, x] of [3.35, 4.82, 6.17].entries()) {
    desk(room, x, 3.07, 1.04, 0.65, 0.59, '#c9ae88');
    stackChair(room, x, 3.7, 0, i % 2 ? '#a88951' : '#557b86', 0, 0.84);
  }
  return room.finish();
}

const hexagon = (x, y, r) => Array.from({ length: 6 }, (_, i) => {
  const a = i * halfTurn / 3;
  return [x + r * Math.cos(a), y + r * Math.sin(a)];
});

function trace(path, points) {
  path.moveTo(...points[0]);
  for (const point of points.slice(1)) path.lineTo(...point);
  path.closePath();
  return path;
}

export function buildReadingAlcove() {
  const room = new RoomModel(9.4, 8.4, 4.9);
  room.floor(carpetPattern('#817a72', '#c2b9ad1e'), 1.65);
  room.walls('#dbd1bf');
  room.ceiling('#d5cdbd');
  room.baseboards('#7e695e');
  const z = -3.45;
  const cells = [
    { x: -1.08, y: 1.39, radius: 1.14, rear: '#687c41', edge: '#889851' },
    { x: 0.77, y: 0.88, radius: 0.99, rear: '#445c81', edge: '#56729d' },
    { x: 0.7, y: 2.61, radius: 0.99, rear: '#ab976f', edge: '#bfad85' },
  ];
  const facade = trace(new THREE.Shape(), [[-3.56, 0], [3.13, 0], [3.13, 4.9], [-3.56, 4.9]]);
  for (const cell of cells) facade.holes.push(trace(new THREE.Path(), hexagon(cell.x, cell.y, cell.radius)));
  room.shape(facade, [0, 0, z], '#aa343b');
  room.box([0.1, 4.9, 0.76], [-3.57, 2.45, z - 0.375], '#96313a');
  room.box([0.1, 4.9, 0.76], [3.14, 2.45, z - 0.375], '#9d303a');
  for (const cell of cells) {
    const outer = hexagon(cell.x, cell.y, cell.radius);
    const inner = hexagon(cell.x, cell.y, cell.radius - 0.112);
    const wood = trace(new THREE.Shape(), outer);
    wood.holes.push(trace(new THREE.Path(), inner));
    room.shape(wood, [0, 0, z + 0.036], '#e3d1ae');
    room.shape(trace(new THREE.Shape(), inner), [0, 0, z - 0.66], cell.rear);
    for (let i = 0; i < 6; i++) {
      const a = inner[i], b = inner[(i + 1) % 6];
      room.quad([...a, z + 0.037], [...b, z + 0.037], [...b, z - 0.66], [...a, z - 0.66],
        i === 4 ? cell.rear : cell.edge, [cell.x - (a[0] + b[0]) / 2, cell.y - (a[1] + b[1]) / 2, 0]);
    }
  }
  room.light([2.21, 0.17], [0, 4.68, -1.36], '#fff1d6');
  room.light([2.21, 0.17], [0, 4.68, 1.38], '#fff1d6');
  return room.finish();
}

function classroomCubbies(room) {
  const x = -1.1, z = -4.02;
  room.box([6.23, 1.78, 0.07], [x, 0.92, z - 0.03], '#bf9d74');
  for (let row = 0; row < 4; row++) {
    room.box([6.24, 0.058, 0.51], [x, 0.095 + row * 0.55, z + 0.19], lightWood);
  }
  for (let i = 0; i <= 12; i++) {
    const u = x + (i - 6) * 0.513;
    room.box([0.044, 1.71, 0.51], [u, 0.91, z + 0.19], lightWood);
    if (i === 12) continue;
    const colors = ['#3e7297', '#ad5455', '#c69e50', '#839a63'];
    for (let row = 0; row < 3; row++) {
      if ((i + row) % 4 === 0) continue;
      const paint = colors[(i * 3 + row) % colors.length];
      room.box([0.418, 0.18, 0.345], [u + 0.258, 0.224 + row * 0.55, z + 0.196], paint);
      room.box([0.17, 0.026, 0.01], [u + 0.258, 0.245 + row * 0.55, z + 0.371], '#ded3bc');
    }
  }
  shelfCabinet(room, 3.03, -3.92, 1.82, 1.8, 0.53, 3, '#bd9e76', '#d9c7ac');
}

function classroomBoard(room) {
  room.wallPanel('west', -0.94, 1.6, [4.55, 1.42], (ctx, w, h) => {
    ctx.fillStyle = '#a88f6c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#5d6f81';
    ctx.fillRect(w * 0.027, h * 0.04, w * 0.945, h * 0.925);
    const colors = ['#ddc971', '#ddd5b1', '#9cbdba', '#d19783', '#a6ab72'];
    for (let i = 0; i < 12; i++) {
      const height = h * (0.24 + (i % 3) * 0.095);
      const x = w * (0.042 + (i % 6) * 0.151), y = h * (0.114 + Math.floor(i / 6) * 0.424);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(x, y, w * 0.119, height);
      label(ctx, 'Aa Bb Cc Dd Ee Ff Gg Hh Ii Jj Kk Ll'.split(' ')[i], x + w * 0.0595, y + height * 0.47, height * 0.5, '#334141');
    }
  }, 0.033);
  room.wallPanel('north', -0.9, 2.19, [5.83, 0.52], (ctx, w, h) => {
    ctx.fillStyle = '#afa18b';
    ctx.fillRect(0, 0, w, h);
    const colors = ['#ceaa5d', '#668c83', '#b16c57', '#648399'];
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(w * (0.02 + i * 0.096), h * 0.14, w * 0.08, h * 0.69);
      label(ctx, i + 1, w * (0.06 + i * 0.096), h / 2, h * 0.4, '#f0e8d6');
    }
  });
}

export function buildFirstGrade() {
  const room = new RoomModel(10.4, 8.7, 3.12);
  room.floor(tilePattern('#d0c8b6', '#beb7a7'), 4.7, 16);
  room.walls('#d9d2c1');
  room.baseboards('#7a7065');
  room.ceiling('#d6d1c5', 0.61);
  room.lightGrid(3, 4, 1.18, 0.46);
  room.wallPanel('east', -1.57, 1.94, [4.17, 1.5], daylight);
  room.wallPanel('east', 1.26, 2.51, [0.41, 0.41], clockFace);
  classroomCubbies(room);
  classroomBoard(room);
  for (const [row, z] of [-2.12, 0.13, 2.41].entries()) {
    for (const [column, x] of [-2.3, 1.46].entries()) {
      room.shadow(x, z, 2.86, 1.61);
      desk(room, x, z, 2.16, 0.92, 0.622, '#d8d6cc');
      for (const dx of [-0.51, 0.51]) {
        stackChair(room, x + dx, z + 0.78, 0, row % 2 ? '#426179' : '#42516a', 0, 0.86);
        stackChair(room, x + dx, z - 0.79, halfTurn, column % 2 ? '#466882' : '#535b65', 0, 0.86);
      }
      tray(room, x + 0.54, 0.632, z - 0.05, column === 0 ? '#4c7283' : '#9c7750');
      for (const [i, color] of ['#bd6264', '#d5b65d', '#599a8b'].entries())
        room.box([0.036, 0.057, 0.035], [x + 0.474 + 0.072 * i, 0.669, z - 0.06], color);
    }
  }
  return room.finish();
}
