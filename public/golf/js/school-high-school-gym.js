import { RoomModel, halfTurn, label, paintBoards, surfacePattern } from './school-room-geometry.js';
import { stackChair } from './school-room-furnishings.js';

const width = 37;
const depth = 27.6;
const scarlet = '#aa252e';
const wine = '#8a1c2a';
const shadowRed = '#741e28';
const charcoal = '#25272a';
const cream = '#f4e9d8';

function paintHornet(ctx, w, h) {
  const outline = (path, color, lineWidth = 4.2) => {
    const shape = new Path2D(path);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#242124';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = lineWidth;
    ctx.fill(shape);
    ctx.stroke(shape);
  };
  ctx.save();
  ctx.scale(w / 200, h / 144);
  outline('M 102 69 C 76 44 32 18 11 15 C 4 14 9 21 18 27 L 65 67 C 78 77 95 79 108 76 Z', '#f1dfa7');
  outline('M 106 73 C 112 48 124 22 153 7 C 172 -3 176 5 169 17 L 143 56 C 132 69 125 77 113 80 Z', '#f4e4b6');
  outline('M 106 69 C 90 47 60 36 40 37 C 55 52 73 72 95 81 L 110 77 Z', '#eee0b2', 3.2);
  outline('M 103 75 C 100 63 108 62 119 58 C 133 51 143 32 154 24 C 150 48 130 76 113 81 Z', '#faf0c9', 3.2);
  outline('M 120 75 C 145 66 166 69 185 83 L 195 84 L 179 94 C 161 105 137 106 115 93 Z', '#a82637');
  outline('M 147 72 L 158 73 Q 164 90 157 101 L 143 102 Q 152 87 147 72 Z', '#292429', 1.8);
  outline('M 172 76 L 180 79 Q 184 87 178 94 L 171 97 Q 173 86 172 76 Z', '#292429', 1.8);
  outline('M 89 91 C 94 74 118 70 129 83 C 135 91 133 104 119 111 C 107 114 95 108 89 91 Z', '#a62c3d');
  outline('M 88 87 C 81 90 77 100 68 102 C 58 102 52 110 52 116 C 62 124 68 130 80 131 C 96 135 112 123 117 111 C 119 98 107 86 97 84 Z', '#b22738');
  outline('M 95 108 C 107 105 116 109 114 117 C 108 128 99 133 91 135 C 86 138 78 138 77 132 C 80 121 83 112 95 108 Z', '#f0e7d1');
  outline('M 57 103 C 56 94 64 89 70 92 C 76 94 76 103 73 106 C 68 110 61 108 57 103 Z', '#f5edd6', 3.4);
  outline('M 74 101 C 75 91 86 88 92 94 C 94 99 89 107 83 109 C 77 111 73 107 74 101 Z', '#f5edd6', 3.4);
  outline('M 62 104 L 64 97 L 69 99 L 68 106 Z M 80 106 L 82 98 L 87 96 L 87 104 Z', '#242124', 1.5);
  ctx.beginPath();
  ctx.moveTo(68, 91);
  ctx.quadraticCurveTo(68, 75, 57, 70);
  ctx.moveTo(83, 89);
  ctx.quadraticCurveTo(89, 70, 78, 62);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#242124';
  ctx.stroke();
  ctx.restore();
}

function drawCourt(ctx, pixelsX, pixelsZ) {
  paintBoards(ctx, pixelsX, pixelsZ, 255, ['#c99454', '#d4a261', '#d8a869', '#d4a164', '#e1af6d', '#c99b65', '#dfb37b']);
  ctx.save();
  ctx.scale(pixelsX / width, pixelsZ / depth);
  ctx.translate(width / 2, depth / 2);

  const line = (x, z, x2, z2) => {
    ctx.beginPath();
    ctx.moveTo(x, z);
    ctx.lineTo(x2, z2);
    ctx.stroke();
  };
  const center = (rx, rz, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, rz, 0, 0, halfTurn * 2);
    ctx.fill();
  };

  ctx.fillStyle = '#a62430';
  ctx.fillRect(-13.65, -2.13, 6.04, 4.26);
  ctx.fillRect(7.61, -2.13, 6.04, 4.26);
  ctx.strokeStyle = '#262229';
  ctx.lineWidth = 0.083;
  ctx.strokeRect(-13.65, -7.56, 27.3, 15.12);
  ctx.strokeRect(-13.65, -2.13, 6.04, 4.26);
  ctx.strokeRect(7.61, -2.13, 6.04, 4.26);
  line(0, -7.56, 0, 7.56);

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.arc(12.2, 0, 6.05, halfTurn / 2, halfTurn * 1.5);
    ctx.stroke();
    line(12.2, -6.05, 13.65, -6.05);
    line(12.2, 6.05, 13.65, 6.05);
    ctx.beginPath();
    ctx.arc(7.61, 0, 2.13, halfTurn / 2, halfTurn * 1.5);
    ctx.stroke();
    ctx.closePath();
    for (const x of [8.3, 9.15, 10.02, 10.88]) {
      line(x, -2.14, x, -2.29);
      line(x, 2.14, x, 2.29);
    }
    ctx.restore();
  }

  ctx.lineWidth = 0.039;
  ctx.strokeStyle = '#846a43';
  ctx.strokeRect(-15.23, -8.16, 30.46, 16.32);
  for (const x of [-4.58, 4.58]) line(x, -8.18, x, 8.18);
  ctx.strokeStyle = '#6c8364';
  ctx.lineWidth = 0.048;
  ctx.strokeRect(-9.15, -4.61, 18.3, 9.22);
  ctx.strokeStyle = '#9b423e';
  ctx.strokeRect(-12.87, -6.61, 25.74, 13.22);
  ctx.fillStyle = '#242225';
  ctx.fillRect(-16.1, -1.8, 0.78, 3.6);
  ctx.fillRect(15.32, -1.8, 0.78, 3.6);
  label(ctx, 'HORNETS', 0, 8.79, 0.52, '#322a22', 900);
  ctx.rotate(halfTurn);
  label(ctx, 'CHILLICOTHE', 0, 8.79, 0.52, '#322a22', 900);
  ctx.rotate(halfTurn);

  center(2.04, 1.78, '#252121');
  center(1.96, 1.70, '#e2b877');
  center(1.82, 1.58, '#a32631');
  ctx.lineWidth = 0.09;
  ctx.strokeStyle = '#f6ce8f';
  ctx.font = 'italic 900 2.72px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('C', -0.034, 0.085);
  ctx.fillStyle = '#eac28d';
  ctx.fillText('C', -0.034, 0.085);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 9.92, side * 8.7);
    if (side > 0) ctx.rotate(halfTurn);
    paintHornet(ctx, 4.05, 2.76);
    ctx.restore();
  }
  for (const z of [-7.6, -5.05, -2.7, 2.82, 5.29, 7.51]) {
    for (const x of [-11.6, -5.65, 1.9, 8.3]) {
      const haze = ctx.createRadialGradient(x, z, 0, x, z, 0.6);
      haze.addColorStop(0, '#fff1c741');
      haze.addColorStop(0.32, '#fff0cb20');
      haze.addColorStop(1, '#fff4d600');
      ctx.fillStyle = haze;
      ctx.fillRect(x - 0.6, z - 0.6, 1.2, 1.2);
    }
  }
  ctx.restore();
}

const characters = {
  C: ['11111', '11000', '10000', '10000', '10000', '11000', '11111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  S: ['11111', '11000', '11000', '11111', '00011', '00011', '11111'],
};

function bleachers(room, side) {
  const step = 0.447;
  const rows = 10;
  const cell = 0.58;
  const letters = [[-7.4, 'C'], [0, 'H'], [7.4, 'S']];
  for (let row = 0; row < rows; row++) {
    const y = 0.27 + row * 0.285;
    const z = side * (8.9 + (row + 0.5) * step);
    for (let col = -26; col <= 26; col++) {
      const x = col * cell;
      const aisle = Math.abs(Math.abs(x) - 10.73) < 0.47 || Math.abs(Math.abs(x) - 3.77) < 0.47;
      const painted = row > 0 && row < 8 && letters.some(([at, letter]) => {
        const column = Math.floor((x * -side - at) / 1.16 + 2.5);
        return characters[letter][7 - row][column] === '1';
      });
      const color = aisle ? '#524d4e' : painted ? charcoal : scarlet;
      const riser = aisle ? '#3f3d3d' : painted ? '#212123' : shadowRed;
      room.box([cell, 0.285, step + 0.018], [x, y - 0.144, z], riser);
      room.box([cell - 0.008, aisle ? 0.045 : 0.094, step - 0.019], [x, y + 0.01, z], color);
      if (aisle) room.box([cell - 0.015, 0.012, 0.056], [x, y + 0.034, z - side * 0.17], '#afa09c');
    }
  }
  for (const x of [-15.42, 15.42]) {
    for (let row = 0; row < rows; row += 3) {
      const y = 1.02 + row * 0.285, z = side * (8.9 + (row + 0.5) * step);
      room.rod([x, y - 0.86, z], [x, y, z], 0.029, '#464346');
    }
    room.rod([x, 1.02, side * 9.1], [x, 3.585, side * 13.14], 0.036, '#505456', 8);
  }
  room.shadow(0, side * 10, 31.2, 2.75, 0.6);
}

function titleBoard(title, rows) {
  return (ctx, w, h) => {
    ctx.fillStyle = '#982c35';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d4b1a3';
    ctx.fillRect(w * 0.015, h * 0.065, w * 0.97, h * 0.016);
    ctx.fillRect(w * 0.015, h * 0.93, w * 0.97, h * 0.016);
    label(ctx, title, w / 2, h * 0.225, Math.min(w * 0.074, h * 0.208), '#fff1db', 900);
    rows.forEach((sport, i) => {
      label(ctx, sport, w * 0.045, h * (0.425 + 0.111 * i), h * 0.068, '#f5e4d0', 750, 'left');
      for (let n = 0; n < 8 - (i % 3); n++) {
        ctx.fillStyle = '#e5b5aa';
        ctx.fillRect(w * (0.395 + 0.064 * n), h * (0.414 + 0.111 * i), w * 0.047, h * 0.024);
      }
    });
  };
}

function flag(ctx, w, h) {
  const stripe = h / 13;
  for (let i = 0; i < 13; i++) {
    ctx.fillStyle = i % 2 ? '#f4efe2' : '#ae303b';
    ctx.fillRect(0, i * stripe, w, stripe + 0.5);
  }
  ctx.fillStyle = '#293c62';
  ctx.fillRect(0, 0, w * 0.405, stripe * 7);
  ctx.fillStyle = '#f6eee2';
  for (let row = 0; row < 9; row++) {
    const offset = row % 2 ? 0.5 : 0;
    for (let col = 0; col < 6 - row % 2; col++) {
      ctx.beginPath();
      ctx.arc(w * (0.038 + (col + offset) * 0.065), stripe * 7 * (row + 0.65) / 9.3, stripe * 0.16, 0, 2 * halfTurn);
      ctx.fill();
    }
  }
}

function missouriFlag(ctx, w, h) {
  for (const [i, color] of ['#a82b35', '#f2efe3', '#294067'].entries()) {
    ctx.fillStyle = color;
    ctx.fillRect(0, h * i / 3, w, h / 3 + 0.5);
  }
  for (const [radius, color] of [[0.23, '#25395a'], [0.193, '#ded09f'], [0.133, '#80603f']]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, h * radius, 0, 2 * halfTurn);
    ctx.fill();
  }
  for (let point = 0; point < 24; point++) {
    const angle = point * halfTurn / 12;
    ctx.fillStyle = '#fff0cf';
    ctx.fillRect(w / 2 + h * 0.207 * Math.cos(angle) - h * 0.007, h / 2 + h * 0.207 * Math.sin(angle) - h * 0.007, h * 0.013, h * 0.013);
  }
}

function gymIdentity(room) {
  const sports = ['BASKETBALL', 'FOOTBALL', 'VOLLEYBALL', 'WRESTLING', 'TRACK & FIELD'];
  room.wallPanel('north', -9.1, 5.1, [8.75, 2.5], titleBoard('DISTRICT CHAMPIONS', sports));
  room.wallPanel('north', 0, 5.1, [8.75, 2.5], titleBoard('STATE CHAMPIONS', sports));
  room.wallPanel('north', 9.1, 5.1, [8.75, 2.5], titleBoard('CONFERENCE CHAMPIONS', sports));
  for (const [index, color] of ['#ceab52', '#465b96', '#6b7d52', '#b64849', '#334d67', '#793942', '#4b675f'].entries()) {
    room.wallPanel('south', -10.8 + index * 3.6, 4.92, [1.08, 1.53], (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, h * 0.75);
      ctx.lineTo(w / 2, h);
      ctx.lineTo(0, h * 0.75);
      ctx.fill();
      label(ctx, ['M', 'S', 'M', 'C', 'L', 'S', 'B'][index], w / 2, h * 0.39, w * 0.53, cream, 900);
    });
  }
  room.wallPanel('west', 3.3, 6.06, [4.55, 2.41], flag, 0.05);
  room.wallPanel('west', -0.53, 6.43, [2.67, 1.63], missouriFlag, 0.05);
  room.wallPanel('east', -4.4, 5.74, [4.5, 2.12], (ctx, w, h) => {
    ctx.fillStyle = '#242626';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#908e79';
    ctx.lineWidth = h * 0.024;
    ctx.strokeRect(w * 0.018, h * 0.034, w * 0.964, h * 0.932);
    label(ctx, 'HOME OF THE HORNETS', w / 2, h * 0.136, h * 0.123, cream, 900);
    label(ctx, 'HOME', w * 0.19, h * 0.41, h * 0.085, cream);
    label(ctx, 'GUEST', w * 0.81, h * 0.41, h * 0.085, cream);
    label(ctx, '00', w * 0.19, h * 0.64, h * 0.3, '#f06b46');
    label(ctx, '10:00', w / 2, h * 0.49, h * 0.25, '#ffd969');
    label(ctx, '00', w * 0.81, h * 0.64, h * 0.3, '#f06b46');
    label(ctx, 'PERIOD', w / 2, h * 0.78, h * 0.085, cream);
  }, 0.075);
  room.wallPanel('east', -4.4, 4.12, [3.66, 0.61], (ctx, w, h) => {
    label(ctx, 'HORNETS', w / 2, h * 0.54, w * 0.172, wine, 900);
  });
  room.wallPanel('east', -5.08, 2.71, [3.7, 2.65], paintHornet, 0.04);
  room.wallPanel('west', -4.87, 3.02, [3.66, 2.63], paintHornet, 0.039);
  room.wallPanel('west', 5.77, 1.79, [2.05, 1.48], paintHornet, 0.041);
  room.wallPanel('west', -8.08, 1.65, [1.84, 1.33], paintHornet, 0.042);
}

function backboard(room, side) {
  const bx = side * 12.65;
  const rim = side * 12.21;
  for (const dz of [-0.54, 0.54]) {
    room.rod([side * 15.22, 8.35, dz], [bx + side * 0.15, 3.74, dz], 0.062, charcoal);
    room.rod([bx, 5.42, dz], [bx, 3.62, dz], 0.052, charcoal);
  }
  room.crystal([1.86, 1.05, 0.047], [bx, 3.56, 0], '#aeb8ba', 0.22, halfTurn / 2);
  for (const y of [3.035, 4.085]) room.box([0.057, 0.044, 1.88], [bx, y, 0], '#373939');
  for (const z of [-0.93, 0.93]) room.box([0.058, 1.06, 0.045], [bx, 3.56, z], '#333638');
  for (const z of [-0.31, 0.31]) room.box([0.009, 0.457, 0.019], [bx - side * 0.029, 3.34, z], cream);
  for (const y of [3.12, 3.57]) room.box([0.009, 0.021, 0.635], [bx - side * 0.029, y, 0], cream);
  room.box([0.26, 0.043, 0.135], [bx - side * 0.12, 3.072, 0], '#d54a2a');
  const n = 14;
  for (let i = 0; i < n; i++) {
    const ring = (index, r, y) => [rim + r * Math.sin(index * halfTurn * 2 / n), y, r * Math.cos(index * halfTurn * 2 / n)];
    room.rod(ring(i, 0.231, 3.07), ring(i + 1, 0.231, 3.07), 0.014, '#e75428');
    room.rod(ring(i, 0.226, 3.055), ring(i + 0.6, 0.14, 2.725), 0.005, '#eae6d8', 5);
    room.rod(ring(i, 0.226, 3.055), ring(i - 0.6, 0.14, 2.725), 0.005, '#eae6d8', 5);
  }
}

export function buildGym() {
  const room = new RoomModel(width, depth, 9.2);
  room.floor(surfacePattern(2400, 1800, drawCourt), 0, 36);
  room.walls('#c6cac7', '#a5aba9');
  room.ceiling('#d2c3aa');
  room.baseboards('#5b5c5a', 0.16);
  for (const side of [-1, 1]) {
    bleachers(room, side);
    backboard(room, side);
    for (let i = -5; i <= 5; i++) {
      room.box([0.17, 1.82, 0.754], [side * 18.35, 0.96, i * 0.775], i % 2 ? '#a8303a' : '#2a2b2d');
    }
    room.box([0.52, 0.38, 0.33], [side * 18.25, 6.8, 7.5], '#3b3a36');
    room.rod([side * 17.58, 8.42, -13.75], [side * 17.58, 8.42, 13.75], 0.36, '#b5ada0', 12);
    for (const z of [-10.5, -4.2, 2.0, 8.4]) {
      room.box([0.62, 0.51, 0.46], [side * 17.54, 8.17, z], '#9d998d');
    }
  }
  gymIdentity(room);

  for (let z = -12.6; z < 13.2; z += 2.8) {
    const top = 8.89, bottom = 8.14;
    room.box([36.88, 0.085, 0.083], [0, top, z], '#d4c8af');
    room.box([36.88, 0.078, 0.072], [0, bottom, z], '#c4b79d');
    for (let panel = 0; panel < 29; panel++) {
      const x = -18.3 + panel * 1.265;
      room.rod([x, bottom, z], [x + 0.632, top, z], 0.026, '#d6ccb4');
      room.rod([x + 0.632, top, z], [x + 1.264, bottom, z], 0.026, '#c4b99f');
    }
    if (Math.round((z + 12.6) / 2.8) % 2 === 1) {
      for (const x of [-13, -6.5, 0, 6.5, 13]) room.light([1.44, 0.69], [x, 8.015, z + 0.11], '#fff8dd', '#c5c1b2');
    }
  }
  for (const x of [-14.8, -7.4, 0, 7.4, 14.8]) {
    room.box([0.108, 0.11, 27.5], [x, 8.71, 0], '#c8b99e');
  }

  for (let i = -8; i <= 8; i++) {
    if (Math.abs(i) < 2) continue;
    stackChair(room, i * 0.62, 8.36, 0, '#29292c');
  }
  room.box([3.4, 0.85, 0.51], [0, 0.436, 8.21], '#29242a');
  room.box([3.47, 0.095, 0.585], [0, 0.85, 8.21], '#a24a4b');
  room.panel([2.86, 0.48], [0, 0.49, 7.947], (ctx, w, h) => {
    label(ctx, 'CHILLICOTHE HORNETS', w / 2, h / 2, h * 0.65, '#e8c995', 900);
  }, halfTurn, true);
  return room.finish();
}
