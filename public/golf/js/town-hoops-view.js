import { SHOT_SPOTS } from './town-hoops.js';

const W = 640,
  H = 276;
const project = (x, y, z) => {
  const perspective = 1 / (1 - z * 0.055);
  return [320 + x * 40 * perspective, 179 + (z * 9 - y * 40) * perspective];
};
export const shotAimAtPixel = (x) => (x - 320) / 40;

function path(c, points, color, width = 2, fill = false) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (fill) {
    c.closePath();
    c.fillStyle = color;
    c.fill();
  } else {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
}
function oval(c, x, y, rx, ry, color, fill = true, width = 2) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) {
    c.fillStyle = color;
    c.fill();
  } else {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
}
function ball(c, p, time) {
  const [x, y] = project(p.x, p.y, p.z),
    [sx, sy] = project(p.x, 0, p.z),
    r = 5.3 / (1 - p.z * 0.055);
  oval(c, sx, sy, Math.max(2, r * (1 - p.y * 0.05)), 1.7, '#8e623f');
  c.save();
  c.translate(x, y);
  c.rotate(time * 4.5);
  oval(c, 0, 0, r, r, '#dd7a38');
  oval(c, 0, 0, r, r, '#6f3c29', false, 1.3);
  path(
    c,
    [
      [-r, 0],
      [r, 0],
    ],
    '#693a28',
    1
  );
  oval(c, 0, 0, r * 0.38, r, '#693a28', false, 1);
  c.restore();
}
export function drawHoops(c, g) {
  const wall = c.createLinearGradient(0, 0, 0, 175);
  wall.addColorStop(0, '#274749');
  wall.addColorStop(1, '#55716b');
  c.fillStyle = wall;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 ? '#a18e70' : '#b2a185';
    c.fillRect(19 + i * 80, 32, 48, 44);
    c.fillStyle = '#597775';
    c.fillRect(22 + i * 80, 35, 42, 38);
  }
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ['#365458', '#3e605e', '#496e66'][i];
    c.fillRect(0, 108 + i * 14, W, 15);
    c.fillStyle = '#c59a6b';
    c.fillRect(0, 108 + i * 14, W, 3);
  }
  c.fillStyle = '#d7ab76';
  c.fillRect(0, 156, W, 120);
  for (let z = -2; z < 8; z += 0.39) {
    const y = project(0, 0, z)[1];
    path(
      c,
      [
        [0, y],
        [W, y],
      ],
      '#c89968',
      0.8
    );
  }
  const floor = (points, col, w) =>
    path(
      c,
      points.map(([x, z]) => project(x, 0, z)),
      col,
      w
    );
  floor(
    [
      [-8, -0.8],
      [8, -0.8],
    ],
    '#fff0d8',
    2
  );
  path(
    c,
    [
      [-1.8, -0.8],
      [1.8, -0.8],
      [1.8, 4.6],
      [-1.8, 4.6],
    ].map(([x, z]) => project(x, 0, z)),
    '#9f6951',
    1,
    true
  );
  floor(
    [
      [-1.8, -0.8],
      [-1.8, 4.6],
      [1.8, 4.6],
      [1.8, -0.8],
    ],
    '#fae7c7',
    2
  );
  const arc = (radius, center, a, b) =>
    Array.from({ length: 46 }, (_, i) => [
      Math.cos(a + ((b - a) * i) / 45) * radius,
      center + Math.sin(a + ((b - a) * i) / 45) * radius,
    ]);
  floor(arc(1.8, 4.6, 0, Math.PI * 2), '#fae7c7', 1.5);
  floor(arc(5.8, 0, 0, Math.PI), '#fff0d8', 2);
  for (const s of SHOT_SPOTS) {
    const [x, y] = project(s.x, 0, s.z);
    oval(
      c,
      x,
      y,
      g.spot === s ? 10 : 4.4,
      g.spot === s ? 3.7 : 1.8,
      g.spot === s ? '#ffe29b' : '#fff0cf'
    );
  }
  c.fillStyle = '#294a4b';
  c.fillRect(311, 18, 18, 38);
  c.fillStyle = '#ecf1dd';
  c.fillRect(277, 25, 86, 42);
  c.strokeStyle = '#45646b';
  c.lineWidth = 2;
  c.strokeRect(278, 26, 84, 40);
  c.strokeStyle = '#c37349';
  c.strokeRect(310, 45, 20, 13);
  const [rx, ry] = project(0, 3.05, 0);
  for (let i = 0; i < 7; i++) {
    const x = rx - 10 + i * 3.3;
    path(
      c,
      [
        [x, ry + 2],
        [rx + (x - rx) * 0.58, ry + 14],
        [rx + (x - rx) * 0.62 + 2, ry + 16],
      ],
      '#ece6cf',
      1
    );
  }
  oval(c, rx, ry, 10.6, 3.5, '#ad492f', false, 3.1);
  if (g.phase === 'aim') {
    const [x, y] = project(g.aim, 3.05, 0);
    path(
      c,
      [
        [x - 6, y],
        [x + 6, y],
      ],
      '#fff5aa',
      1.6
    );
    path(
      c,
      [
        [x, y - 6],
        [x, y + 6],
      ],
      '#fff5aa',
      1.6
    );
  }
  if (!g.done) ball(c, g.ball, g.phase === 'flight' ? g.elapsed : 0);
  c.fillStyle = '#233b3d';
  c.fillRect(17, 13, 165, 35);
  c.fillStyle = '#eff3dc';
  c.font = '10px system-ui';
  c.fillText('SHOT POWER', 25, 26);
  c.fillStyle = '#577273';
  c.fillRect(25, 32, 148, 7);
  c.fillStyle = '#ebbd6d';
  c.fillRect(25 + (g.targetPower - 0.036) * 148, 31, 0.072 * 148, 9);
  c.fillStyle = '#fff7e3';
  c.fillRect(24 + g.power * 148, 28, 3, 15);
  for (let i = 0; i < 10; i++)
    oval(
      c,
      461 + i * 16,
      28,
      5.2,
      5.2,
      i < g.shots.length ? (g.shots[i] ? '#d9bd70' : '#b46b58') : '#89a29b'
    );
}
