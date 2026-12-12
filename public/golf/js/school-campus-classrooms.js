// Original, standalone gallery vignettes. Dimensions are invented; the rooms
// borrow only general finishes (plank accent walls, sheer curtains, glazed
// commons, block-walled training rooms) and never depict people or names.
import { RoomModel, halfTurn, label, randomSequence, surfacePattern, tilePattern } from './school-room-geometry.js';
import { desk, lunchTable, stackChair } from './school-room-furnishings.js';

// Width, depth, height for each vignette. Shared with tests and the cast.
export const classroomSizes = {
  'hogan-classroom': [9.6, 8.8, 3.05],
  'elementary-commons': [17.4, 14.4, 4.1],
  'grts-training': [10.4, 9.2, 3.0],
};

const room = (id) => new RoomModel(...classroomSizes[id]);
const paper = ['#e9a23b', '#d9534f', '#5b9bd5', '#7dbb68', '#b07cc6', '#f2d16b'];

// A light curtain made from shallow folds, drawn on both faces.
function sheerCurtain(r, x, z0, z1, bottom, top, colors = ['#f1eee6', '#e4e1d8', '#f7f5ef']) {
  const n = Math.round((z1 - z0) * 14);
  const wave = (i) => x + 0.03 * Math.sin(i * 0.9);
  for (let i = 0; i < n; i++) {
    const a = z0 + (i * (z1 - z0)) / n, b = a + (z1 - z0) / n;
    const c = colors[i % colors.length];
    r.quad([wave(i), bottom, a], [wave(i), top, a], [wave(i + 1), top, b], [wave(i + 1), bottom, b], c, [1, 0, 0]);
    r.quad([wave(i) - 0.006, bottom, b], [wave(i) - 0.006, top, b], [wave(i + 1) - 0.006, top, a], [wave(i + 1) - 0.006, bottom, a], c, [-1, 0, 0]);
  }
  r.rod([x + 0.06, top + 0.03, z0 - 0.1], [x + 0.06, top + 0.03, z1 + 0.1], 0.014, '#9b9a94');
}

// Paper cut-outs hanging on thread from the ceiling grid.
function hangingArt(r, points, height) {
  points.forEach(([x, z, drop], i) => {
    r.rod([x, height, z], [x, height - drop, z], 0.003, '#8c8a86', 3);
    r.box([0.3, 0.34, 0.006], [x, height - drop - 0.17, z], paper[i % paper.length], [0, i * 0.7, 0.05 * (i % 3 - 1)]);
    r.box([0.18, 0.08, 0.008], [x, height - drop - 0.12, z], '#fbf6e8', [0, i * 0.7, 0]);
  });
}

function whiteboard(r, side, along, y, [w, h], draw) {
  r.wallPanel(side, along, y, [w + 0.06, h + 0.06], (ctx, cw, ch) => {
    ctx.fillStyle = '#a7aaa8';
    ctx.fillRect(0, 0, cw, ch);
  }, 0.02);
  r.wallPanel(side, along, y, [w, h], draw, 0.03);
}

// Individual student desk: wood laminate top, black steel frame, book box.
function studentDesk(r, x, z, chair = '#2f4f8f') {
  r.shadow(x, z + 0.2, 0.95, 1.1, 0.4);
  r.box([0.62, 0.03, 0.46], [x, 0.69, z], '#c9a063');
  r.box([0.636, 0.012, 0.476], [x, 0.672, z], '#262626');
  r.box([0.56, 0.12, 0.4], [x, 0.6, z - 0.01], '#2b2b2c');
  for (const dx of [-0.27, 0.27]) {
    r.rod([x + dx, 0.02, z - 0.17], [x + dx, 0.66, z - 0.17], 0.014, '#232323');
    r.rod([x + dx, 0.02, z + 0.17], [x + dx, 0.66, z + 0.17], 0.014, '#232323');
    r.rod([x + dx, 0.02, z - 0.2], [x + dx, 0.02, z + 0.2], 0.012, '#232323');
  }
  stackChair(r, x, z + 0.42, 0, chair, 0, 0.86);
}

export function buildHoganClassroom() {
  const r = room('hogan-classroom');
  const { width: W, depth: D, height: H } = r;
  r.floor(tilePattern('#d8d2c4', '#bfb8a8', ['#cfc8b6', '#e2ddd0']), 3.6, 18);
  r.walls('#ecebe5', '#d9d8d0');
  // Painted plank accent wall behind the windows, with horizontal boards.
  r.wallPanel('west', 0, H / 2, [D, H], (ctx, w, h) => {
    const rng = randomSequence(17);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = ['#7f939b', '#8c9fa6', '#74888f'][i % 3];
      ctx.fillRect(0, (i * h) / 18, w, h / 18);
      ctx.fillStyle = '#5d6d7333';
      ctx.fillRect(0, ((i + 1) * h) / 18 - 2, w, 2);
      for (let k = 0; k < 40; k++) {
        ctx.fillStyle = '#ffffff12';
        ctx.fillRect(rng() * w, (i + rng()) * h / 18, 20 + rng() * 60, 1);
      }
    }
  }, 0.006);
  r.baseboards('#3d3f42');
  r.ceiling('#efeee8', 0.61);
  r.lightGrid(2, 3, 1.18, 0.56);
  // Window band softened by full-height sheer curtains.
  r.wallPanel('west', 0.3, 1.75, [6.2, 1.5], (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#dbe9f2');
    sky.addColorStop(1, '#f4f2e8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
  }, 0.012, true);
  sheerCurtain(r, -W / 2 + 0.16, -3.6, 3.0, 0.62, 2.6);
  // Teaching wall: whiteboard ringed with paper suns, wooden cross above.
  whiteboard(r, 'north', 0.2, 1.55, [4.2, 1.2], (ctx, w, h) => {
    ctx.fillStyle = '#f6f7f5';
    ctx.fillRect(0, 0, w, h);
    label(ctx, 'Today: fractions + reading', w * 0.05, h * 0.16, h * 0.08, '#2d5aa3', 700, 'left');
    ctx.strokeStyle = '#3c7a43';
    ctx.lineWidth = h * 0.012;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(w * (0.2 + i * 0.16), h * 0.55, h * 0.13, 0, Math.PI * 2);
      ctx.moveTo(w * (0.2 + i * 0.16) - h * 0.13, h * 0.55);
      ctx.lineTo(w * (0.2 + i * 0.16) + h * 0.13, h * 0.55);
      ctx.stroke();
    }
    label(ctx, '1/2   2/4   3/6', w * 0.36, h * 0.85, h * 0.09, '#9a3a3a', 700);
  });
  for (let i = 0; i < 9; i++) {
    const x = -2.1 + i * 0.58;
    r.round([0.11, 0.11, 0.012], [x, 2.36 + 0.05 * Math.sin(i * 2.1), -D / 2 + 0.03], paper[i % paper.length]);
  }
  r.box([0.07, 0.46, 0.04], [0.2, 2.7, -D / 2 + 0.04], '#8a5a34');
  r.box([0.3, 0.07, 0.04], [0.2, 2.8, -D / 2 + 0.04], '#8a5a34');
  r.wallPanel('north', -3.6, 1.95, [0.9, 0.62], (ctx, w, h) => {
    ctx.fillStyle = '#2f4f8f';
    ctx.fillRect(0, 0, w, h);
    label(ctx, 'BE KIND', w / 2, h * 0.38, h * 0.22, '#f6e7b2', 900);
    label(ctx, 'BE BRAVE', w / 2, h * 0.7, h * 0.18, '#ffffff', 800);
  }, 0.02);
  // Teacher desk with tidy stacks and a closed laptop.
  desk(r, -2.9, -3.0, 1.5, 0.76, 0.76, '#b98d58', '#3a3c3e');
  r.box([0.36, 0.02, 0.25], [-2.65, 0.78, -3.0], '#2e3134');
  for (let i = 0; i < 4; i++) r.box([0.24, 0.03, 0.3], [-3.3, 0.78 + i * 0.03, -2.95], paper[i]);
  // Open shelving along the east wall with bins.
  r.box([0.45, 1.05, 3.6], [W / 2 - 0.3, 0.55, 0.6], '#f4f2ec');
  for (let s = 0; s < 3; s++) {
    r.box([0.44, 0.02, 3.56], [W / 2 - 0.29, 0.12 + s * 0.37, 0.6], '#d8d4ca');
    for (let k = 0; k < 6; k++)
      r.box([0.3, 0.22, 0.48], [W / 2 - 0.33, 0.25 + s * 0.37, -1.0 + k * 0.6], paper[(k + s) % paper.length]);
  }
  for (const x of [-2.7, -0.9, 0.9, 2.7])
    for (const z of [-1.4, 0.2, 1.8, 3.2]) studentDesk(r, x, z, '#2f4f8f');
  hangingArt(r, [[-1.8, -0.6, 0.35], [0, 0.9, 0.45], [1.8, -0.4, 0.3], [-0.9, 2.3, 0.4], [1.0, 2.6, 0.38]], H);
  return r.finish();
}

function commonsFloor(ctx, w, h) {
  ctx.fillStyle = '#e9e8e2';
  ctx.fillRect(0, 0, w, h);
  const rng = randomSequence(61);
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      if ((x * 3 + y * 5) % 7 === 0) {
        ctx.fillStyle = '#b8bcbd';
        ctx.fillRect((x * w) / 8, (y * h) / 8, w / 8, h / 8);
      }
    }
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = i % 2 ? '#9a9a9433' : '#ffffff40';
    ctx.fillRect(rng() * w, rng() * h, 1, 1);
  }
  ctx.fillStyle = '#c9c8c0';
  for (let i = 0; i <= 8; i++) {
    ctx.fillRect((i * w) / 8 - 0.5, 0, 1, h);
    ctx.fillRect(0, (i * h) / 8 - 0.5, w, 1);
  }
}

export function buildElementaryCommons() {
  const r = room('elementary-commons');
  const { width: W, depth: D, height: H } = r;
  r.floor(surfacePattern(512, 512, commonsFloor), 4.8, 70);
  r.walls('#a9d1e3', null);
  r.box([W - 0.1, 0.9, 0.02], [0, 0.55, D / 2 - 0.04], '#8fc0d6');
  r.baseboards('#5d7f8c', 0.12);
  r.ceiling('#f4f4f0', 0.61);
  r.lightGrid(5, 4, 1.18, 0.58);
  // Glazed north wall: tall panes, thin mullions and a deep sill.
  r.wallPanel('north', 0, 2.05, [W - 1.2, 2.9], (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#bfe0f3');
    sky.addColorStop(0.72, '#eef6f4');
    sky.addColorStop(1, '#bcd3a5');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#6a7378';
    for (let i = 0; i <= 10; i++) ctx.fillRect((i * w) / 10 - 3, 0, 6, h);
    ctx.fillRect(0, h * 0.32, w, 5);
  }, 0.02, true);
  r.box([W - 1.1, 0.06, 0.3], [0, 0.6, -D / 2 + 0.15], '#d4d2c9');
  // Steel columns that carry the expansion roof.
  for (const x of [-4.3, 4.3])
    for (const z of [-2.0, 3.2]) {
      r.box([0.24, H, 0.24], [x, H / 2, z], '#5b6166');
      r.box([0.34, 0.08, 0.34], [x, 0.04, z], '#41464a');
    }
  // A cheerful striped display wall into the yellow activity room.
  r.wallPanel('east', 0.5, 1.75, [6.4, 2.2], (ctx, w, h) => {
    ctx.fillStyle = '#f3d65a';
    ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < 9; row++)
      for (let col = 0; col < 14; col++) {
        ctx.fillStyle = paper[(row + col * 2) % paper.length];
        ctx.fillRect(w * (0.03 + col * 0.068), h * (0.06 + row * 0.1), w * 0.055, h * 0.06);
      }
    label(ctx, 'WE ARE GROWING', w / 2, h * 0.96, h * 0.05, '#334f7a', 900);
  }, 0.02);
  r.wallPanel('west', -1.5, 2.6, [3.2, 0.7], (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    label(ctx, 'WELCOME', w / 2, h / 2, h * 0.5, '#2f74a8', 900);
  }, 0.02);
  // Folding bench tables in bright laminate.
  const tops = ['#f1e7a5', '#bfe1ef', '#f6c9a8'];
  let i = 0;
  for (const x of [-6.2, -1.9, 2.4])
    for (const z of [-3.6, 0.4, 4.2]) lunchTable(r, x, z, 3.2, tops[i++ % tops.length]);
  // A folded mobile table parked by the windows.
  r.box([0.08, 1.6, 2.4], [6.8, 0.95, -5.6], '#e8dfa3', [0, 0, 0.06]);
  r.box([0.12, 0.06, 1.0], [6.8, 0.1, -5.6], '#3a3d40');
  for (const dz of [-0.4, 0.4]) r.round([0.06, 0.06, 0.03], [6.8, 0.06, -5.6 + dz], '#191a1a', [0, halfTurn / 2, 0]);
  // Crayon caddies and paper on the tables where children are drawing.
  for (const [x, z] of [[-6.2, 0.4], [-1.9, 0.4], [2.4, 4.2]]) {
    r.box([0.3, 0.1, 0.2], [x + 0.9, 0.84, z], '#3e7bbf');
    for (let k = 0; k < 5; k++) r.rod([x + 0.8 + k * 0.05, 0.88, z], [x + 0.8 + k * 0.05, 0.96, z], 0.008, paper[k]);
  }
  return r.finish();
}

// Ergonomic mesh task chair on a five-star base.
function taskChair(r, x, z, yaw) {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const at = (dx, dy, dz) => [x + dx * c + dz * s, dy, z - dx * s + dz * c];
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * halfTurn) / 5;
    r.rod(at(0, 0.09, 0), at(0.3 * Math.cos(a), 0.06, 0.3 * Math.sin(a)), 0.018, '#202122');
    r.round([0.03, 0.03, 0.03], at(0.3 * Math.cos(a), 0.035, 0.3 * Math.sin(a)), '#111111');
  }
  r.rod(at(0, 0.09, 0), at(0, 0.42, 0), 0.028, '#3a3b3d', 8);
  r.box([0.48, 0.07, 0.46], at(0, 0.46, 0), '#1d1e20', [0, yaw, 0]);
  r.box([0.44, 0.52, 0.03], at(0, 0.82, 0.24), '#26272a', [-0.12, yaw, 0]);
  for (const side of [-1, 1]) r.box([0.04, 0.03, 0.26], at(side * 0.25, 0.66, 0.02), '#1b1c1e', [0, yaw, 0]);
}

export function buildTrainingClassroom() {
  const r = room('grts-training');
  const { width: W, depth: D, height: H } = r;
  r.floor(tilePattern('#d9d3c0', '#c3bca8', ['#cfc6ae', '#e2dccb']), 3.2, 22);
  r.walls('#e2ddcf', '#c9c3b2');
  r.baseboards('#5c5146');
  r.ceiling('#ebe9e2', 0.61);
  for (const [x, z] of [[-2.6, -2.2], [2.6, -2.2], [-2.6, 1.8], [2.6, 1.8]]) r.light([0.3, 2.3], [x, H - 0.04, z]);
  // Round ceiling diffusers.
  for (const [x, z] of [[0, -2.2], [0, 1.8]]) {
    r.rod([x, H - 0.02, z], [x, H - 0.06, z], 0.32, '#dedcd5', 20);
    for (let k = 1; k < 4; k++) r.rod([x, H - 0.065, z], [x, H - 0.07 - k * 0.01, z], 0.3 - k * 0.07, '#c8c6be', 20);
  }
  // Interactive board with a projected slide, flanked by notes and speakers.
  whiteboard(r, 'north', -0.6, 1.5, [3.4, 1.3], (ctx, w, h) => {
    ctx.fillStyle = '#f8f9f7';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#dfeefa';
    ctx.fillRect(w * 0.08, h * 0.08, w * 0.6, h * 0.84);
    label(ctx, 'CIRCUIT BASICS', w * 0.38, h * 0.2, h * 0.09, '#1f4f7c', 900);
    ctx.strokeStyle = '#2b2b2b';
    ctx.lineWidth = h * 0.012;
    ctx.strokeRect(w * 0.18, h * 0.38, w * 0.4, h * 0.38);
    ctx.fillStyle = '#e4a537';
    ctx.beginPath();
    ctx.arc(w * 0.58, h * 0.57, h * 0.06, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, 'V = I × R', w * 0.83, h * 0.3, h * 0.08, '#2b2b2b', 700);
    label(ctx, 'Safety', w * 0.83, h * 0.5, h * 0.07, '#b23a3a', 700);
    label(ctx, 'check', w * 0.83, h * 0.62, h * 0.07, '#b23a3a', 700);
  });
  for (let k = 0; k < 4; k++)
    r.wallPanel('north', 1.9 + (k % 2) * 0.48, 1.95 - Math.floor(k / 2) * 0.5, [0.4, 0.4], (ctx, w, h) => {
      ctx.fillStyle = k % 3 ? '#f6a9b8' : '#f7d9a1';
      ctx.fillRect(0, 0, w, h);
      for (let l = 0; l < 5; l++) ctx.fillRect(w * 0.1, h * (0.25 + l * 0.12), w * 0.8, 1.5);
      ctx.fillStyle = '#7a3c48';
      for (let l = 0; l < 5; l++) ctx.fillRect(w * 0.1, h * (0.25 + l * 0.12), w * (0.4 + 0.08 * l), 2);
    }, 0.02);
  for (const x of [-2.75, 1.55]) r.box([0.18, 0.26, 0.16], [x, 2.4, -D / 2 + 0.1], '#1b1c1e');
  // Ceiling-mounted projector with its drop pole and cable loop.
  r.rod([-0.6, H, -1.6], [-0.6, H - 0.48, -1.6], 0.025, '#e6e5e0');
  r.box([0.42, 0.14, 0.34], [-0.6, H - 0.56, -1.6], '#e9e8e3');
  r.rod([-0.6, H - 0.56, -1.77], [-0.6, H - 0.56, -1.8], 0.045, '#2c3a44', 14);
  for (let k = 0; k < 8; k++)
    r.rod([-0.5 + k * 0.03, H - 0.1 - Math.sin(k * Math.PI / 8) * 0.2, -1.55], [-0.47 + k * 0.03, H - 0.1 - Math.sin((k + 1) * Math.PI / 8) * 0.2, -1.55], 0.006, '#222');
  // Instructor bench with a wiring trainer and a document camera.
  r.box([2.2, 0.05, 0.75], [-3.8, 0.88, -3.1], '#b0865a');
  r.box([2.1, 0.82, 0.7], [-3.8, 0.43, -3.1], '#e8e4da');
  r.box([1.0, 0.7, 0.06], [-4.1, 1.26, -3.3], '#2f5c8a');
  r.panel([0.94, 0.62], [-4.1, 1.26, -3.26], (ctx, w, h) => {
    ctx.fillStyle = '#2f5c8a';
    ctx.fillRect(0, 0, w, h);
    label(ctx, 'ELECTRICAL TRAINER', w / 2, h * 0.12, h * 0.08, '#ffffff', 800);
    for (let k = 0; k < 12; k++) {
      ctx.fillStyle = paper[k % paper.length];
      ctx.beginPath();
      ctx.arc(w * (0.12 + (k % 6) * 0.15), h * (0.4 + Math.floor(k / 6) * 0.3), h * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  r.rod([-3.0, 0.9, -3.0], [-3.0, 1.32, -3.0], 0.012, '#c9c9c7');
  r.box([0.16, 0.05, 0.12], [-3.0, 1.33, -2.95], '#d6d6d3');
  // Door with a narrow vision panel and an extinguisher cabinet.
  r.wallPanel('east', -2.8, 1.05, [0.95, 2.1], (ctx, w, h) => {
    ctx.fillStyle = '#c99a5f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9fb7c4';
    ctx.fillRect(w * 0.6, h * 0.12, w * 0.18, h * 0.4);
    ctx.fillStyle = '#6c6c68';
    ctx.fillRect(w * 0.08, h * 0.5, w * 0.12, h * 0.03);
  }, 0.02);
  r.box([0.12, 0.5, 0.24], [W / 2 - 0.08, 1.35, -1.6], '#c03530');
  // Wood-top tables in a shallow U facing the board, with mesh chairs.
  const tables = [[-2.6, -0.4, 0.3], [0, 0.2, 0], [2.6, -0.4, -0.3], [-2.6, 2.3, 0.3], [0, 2.9, 0], [2.6, 2.3, -0.3]];
  for (const [x, z, turn] of tables) {
    r.shadow(x, z + 0.3, 2.3, 1.6, 0.45);
    r.box([1.9, 0.04, 0.7], [x, 0.74, z], '#b28455', [0, turn, 0]);
    for (const dx of [-0.85, 0.85]) {
      const ox = dx * Math.cos(turn), oz = -dx * Math.sin(turn);
      r.box([0.05, 0.72, 0.6], [x + ox, 0.36, z + oz], '#3b3c3e', [0, turn, 0]);
    }
    for (const dx of [-0.45, 0.45]) {
      const ox = dx * Math.cos(turn), oz = -dx * Math.sin(turn);
      taskChair(r, x + ox + 0.6 * Math.sin(turn), z + oz + 0.6 * Math.cos(turn), turn);
      r.box([0.22, 0.004, 0.3], [x + ox, 0.762, z + oz + 0.1], '#f2efe6', [0, turn, 0]);
    }
  }
  r.wallPanel('south', 0, 2.0, [4.2, 0.36], (ctx, w, h) => {
    ctx.fillStyle = '#2f5c8a';
    ctx.fillRect(0, 0, w, h);
    label(ctx, 'MEASURE TWICE · WORK SAFE · ASK QUESTIONS', w / 2, h / 2, h * 0.4, '#f2e9cf', 800);
  }, 0.02);
  return r.finish();
}
