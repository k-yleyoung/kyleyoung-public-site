// Original room dressing. The palette follows local photographs of red and
// gold gym pads, pale cabinetry, birch desks and blue workshop curtains.
// No source imagery is loaded by the game.
import { RoomModel, surfacePattern, label } from './school-room-geometry.js';
import { tray, bookcase } from './school-room-furnishings.js';

const { PI, sin, cos } = Math;
const paint = ['#c04b41', '#e6b144', '#408275', '#37516c', '#a25561', '#e2d3ac'];

// Soft reflected light on linoleum and wood. One static texture covers the
// entire floor, including the contact falloff near walls and under chairs.
function bounce(room, id, shadows) {
  const { width, depth } = room;
  const stage = id === 'high-auditorium';
  const height = stage ? 0.883 : 0.004;
  const length = stage ? 8.05 : depth;
  const center = stage ? -10.72 : 0;
  const size = 768;
  const lighting = surfacePattern(size, size, (ctx, w, h) => {
    ctx.scale(w / width, h / length);
    ctx.translate(width * 0.5, length * 0.5 - center);
    function spot(x, z, sx, sz, tint) {
      ctx.save();
      ctx.translate(x, z);
      ctx.scale(sx, sz);
      const g = ctx.createRadialGradient(0, 0, 0.07, 0, 0, 1);
      g.addColorStop(0, tint);
      g.addColorStop(1, tint.slice(0, 7) + '00');
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        spot(
          i * width * 0.32,
          center + j * length * 0.31,
          width * 0.22,
          length * 0.26,
          stage ? '#ffcf771e' : '#fff4dc17',
        );
      }
    }
    const side = id === 'middle-art' ? 1 : id === 'high-foyer' ? -1 : 0;
    if (side) {
      spot(side * width * 0.46, 0, 6, 9, '#e6f6ff56');
      for (let i = -3; i <= 3; i++) spot(side * width * 0.4, i * 1.44, 4.3, 0.76, '#fffef63e');
    }
    for (const s of [-1, 1]) {
      spot(s * width * 0.506, center, 1.31, length, '#110a0866');
      spot(0, center + s * length * 0.511, width, 1.65, '#1a161468');
    }
    for (const { x, z, seat, scale } of shadows) {
      if (seat && id === 'elementary-alcove') continue;
      spot(x, z, 0.67 * scale, 0.74 * scale, '#1a141178');
      if (!seat) spot(x, z, 0.42 * scale, 0.27 * scale, '#211a15a0');
    }
  });
  room.surface([width, length], [0, height, center], lighting, { unlit: true, opacity: 0.96, pitch: -PI / 2 });
}

// Screen-printed school art with paper margins, a cut-paper silhouette,
// and an original hand-lettered exhibition or classroom title.
function print(title, variant) {
  const topic = title.toLowerCase();
  return (ctx, w, h) => {
    ctx.fillStyle = '#eee6ce';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = paint[variant % 5];
    ctx.fillRect(w * 0.043, h * 0.034, w * 0.914, h * 0.698);
    ctx.save();
    ctx.translate(w * 0.5, h * 0.38);
    ctx.scale(w, w);
    ctx.fillStyle = '#f7dca1';
    const circle = (x, y, r) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * PI);
      ctx.fill();
    };
    const shape = (points) => {
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fill();
    };
    if (/restore|refinish|renew|shape|finish|draw/.test(topic)) {
      const teeth = 8 + variant * 2;
      for (let i = 0; i < teeth; i++) {
        ctx.rotate((2 * PI) / teeth);
        ctx.fillRect(-0.041, -0.344, 0.082, 0.102);
      }
      circle(0, 0, 0.269);
      ctx.fillStyle = '#284258';
      circle(0, 0, 0.17);
      ctx.fillStyle = '#ebbc58';
      circle(0, 0, 0.058);
    } else if (/area|angle|shape|design|build|test|write|share|create/.test(topic)) {
      ctx.rotate(0.21 * variant);
      ctx.fillRect(-0.318, -0.069, 0.356, 0.356);
      ctx.fillStyle = '#172f54';
      circle(0.135, 0.1, 0.177);
      ctx.fillStyle = '#eee1bf';
      shape([
        [-0.221, 0.076],
        [0, -0.34],
        [0.207, 0.076],
      ]);
    } else if (/food|farm|garden|table|grow|gather|thrive/.test(topic)) {
      circle(-0.095, 0.052, 0.19);
      circle(0.095, 0.052, 0.19);
      ctx.fillStyle = '#233938';
      ctx.rotate(0.6);
      ctx.fillRect(-0.038, -0.283, 0.05, 0.274);
      ctx.fillStyle = '#8cab74';
      shape([
        [0, -0.19],
        [0.07, -0.316],
        [0.233, -0.357],
        [0.17, -0.234],
      ]);
    } else if (/measure|compare|observe/.test(topic)) {
      circle(0, 0, 0.207);
      ctx.rotate(0.45 * variant - 0.58);
      ctx.lineWidth = 0.022;
      ctx.strokeStyle = '#fff1ca';
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.386, 0.095, 0, 0, 2 * PI);
      ctx.stroke();
      circle(0.293, 0.216, 0.033);
    } else if (/read|fiction|science|history|dream/.test(topic)) {
      for (const s of [-1, 1]) {
        shape([
          [0, -0.107],
          [s * 0.306, -0.208],
          [s * 0.306, 0.153],
          [0, 0.263],
        ]);
      }
      ctx.fillStyle = '#304254';
      ctx.fillRect(-0.008, -0.108, 0.016, 0.355);
      ctx.fillStyle = '#edb952';
      circle(0.018, -0.261, 0.081);
    } else {
      const phase = title.charCodeAt(0) % 5;
      circle(0.174 * cos(variant * 1.38), -0.162, 0.114 + 0.033 * (variant % 3));
      for (let layer = 0; layer < 3; layer++) {
        ctx.fillStyle = paint[(variant + layer + 2) % 5];
        ctx.beginPath();
        ctx.moveTo(-0.457, 0.475);
        for (let i = 0; i <= 15; i++) {
          const x = i / 15;
          ctx.lineTo(
            0.914 * x - 0.457,
            0.035 + layer * 0.135 + 0.109 * sin(x * 5 + layer + variant) + 0.028 * sin(x * 15 + phase),
          );
        }
        ctx.lineTo(0.457, 0.475);
        ctx.fill();
      }
    }
    ctx.restore();
    label(ctx, title, w * 0.5, h * 0.85, Math.min(0.113 * h, (w * 1.24) / title.length), '#202d37', 800);
    ctx.fillStyle = '#b28c62';
    ctx.fillRect(0.14 * w, 0.923 * h, 0.72 * w, 0.008 * h);
  };
}

function gallery(r, side, y, width, titles, offset = 0) {
  const rotation = side === 'west' ? PI * 0.5 : side === 'east' ? -PI * 0.5 : 0;
  titles.forEach((title, i) => {
    const along = offset + (i - (titles.length - 1) * 0.5) * width * 1.24;
    r.box([width + 0.045, width * 1.36 + 0.045, 0.055], r.wallPosition(side, along, y, 0.036), '#4c453e', [
      0,
      rotation,
      0,
    ]);
    r.wallPanel(side, along, y, [width, width * 1.36], print(title, i), 0.072);
  });
}

function garden(r, x, y, z, s = 1) {
  const at = (u, h, v) => [x + s * u, y + s * h, z + s * v];
  r.rod(at(0, 0, 0), at(0, 0.22, 0), 0.125 * s, '#a15641', 12);
  r.rod(at(0, 0.189, 0), at(0, 0.232, 0), 0.142 * s, '#c87956', 12);
  r.rod(at(0, 0.228, 0), at(0, 0.234, 0), 0.121 * s, '#544138', 12);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.397,
      h = 0.345 + (i % 4) * 0.081,
      rad = 0.39 - h * 0.5;
    const leaf = at(sin(a) * rad, h, cos(a) * rad);
    r.rod(at(0, 0.21, 0), leaf, 0.006 * s, '#4f6a3b', 5);
    r.round([0.053 * s, 0.023 * s, 0.131 * s], leaf, ['#4e7645', '#859c51', '#305b41'][i % 3], [
      -0.16 - i * 0.069,
      a,
      0.55,
    ]);
  }
}

function stack(r, x, y, z, n) {
  for (let i = 0; i < n; i++) {
    const turn = [0, -0.126, 0.062, 0.017][i % 4];
    const c = paint[(i + 3) % 5];
    const pos = (dy, dz) => [x + sin(turn) * dz, y + i * 0.04 + dy, z + cos(turn) * dz];
    r.box([0.268, 0.04, 0.188], pos(0.02, 0), c, [0, turn, 0]);
    r.box([0.249, 0.028, 0.19], pos(0.02, 0), '#e0d6c0', [0, turn, 0]);
    r.box([0.27, 0.039, 0.018], pos(0.02, 0.094), c, [0, turn, 0]);
    r.box([0.14, 0.009, 0.002], pos(0.02, 0.104), '#dddac1', [0, turn, 0]);
  }
}

function lunch(r, id) {
  const high = id === 'high-cafeteria';
  const meals = high
    ? [
        [-5.78, 2.53],
        [-6.22, 2.78],
        [-2.95, 0.08],
        [-1.9, 0.39],
        [2.54, -2.19],
        [-1.25, 4.98],
      ]
    : [
        [-4.88, 4.67],
        [-4.62, 4.99],
        [-5.66, 4.67],
        [-1.15, 2.03],
        [-0.89, 2.365],
        [-3.39, -0.41],
        [4.89, -3.24],
      ];
  for (const [i, [x, z]] of meals.entries()) {
    tray(r, x, 0.807, z, i % 2 ? '#a7424c' : '#3a6870');
    r.round([0.088, 0.032, 0.064], [x - 0.049, 0.848, z], '#af6236');
    r.round([0.088, 0.032, 0.062], [x - 0.049, 0.868, z], '#ebb668');
    r.round([0.043, 0.041, 0.043], [x + 0.085, 0.861, z + 0.048], i % 3 ? '#be4332' : '#8dae53');
    r.box([0.067, 0.127, 0.067], [x + 0.106, 0.883, z - 0.061], '#fbf9e9');
    r.box([0.069, 0.068, 0.069], [x + 0.106, 0.878, z - 0.061], '#5085a5');
    r.rod([x + 0.11, 0.946, z - 0.067], [x + 0.091, 0.993, z - 0.075], 0.004, '#e07c67');
  }
  gallery(r, 'west', 1.91, 1.18, ['GROW', 'GATHER', 'SHARE', 'THRIVE']);
}

function court(r, high) {
  const x0 = high ? -9 : -4.25,
    z0 = high ? 4.1 : -3.75;
  for (let i = 0; i < 5; i++) {
    const x = x0 + i * 2,
      z = z0 + 0.39 * sin(i * 0.8);
    r.box([0.206, 0.031, 0.206], [x, 0.019, z], '#e16328');
    for (let j = 0; j < 6; j++) {
      r.rod(
        [x, 0.032 + j * 0.032, z],
        [x, 0.064 + j * 0.032, z],
        0.088 - j * 0.013,
        j === 3 ? '#fff2d8' : '#f7782a',
        10,
      );
    }
  }
  // Wheeled rack and two rows of spare balls along the sideline.
  const x = high ? -8.4 : 6,
    z = high ? -6.8 : -8.12;
  for (const dx of [-0.73, 0.73])
    for (const dz of [-0.16, 0.16]) {
      r.round([0.049, 0.051, 0.035], [x + dx, 0.049, z + dz], '#25232c');
      r.rod([x + dx, 0.052, z + dz], [x + dx, 1.09, z + dz], 0.021, '#64747c');
    }
  for (const y of [0.26, 0.64, 1.02]) {
    for (const dz of [-0.098, 0.098]) r.rod([x - 0.74, y, z + dz], [x + 0.74, y, z + dz], 0.023, '#535a5d');
    for (let i = -2; i <= 2; i++) {
      if (y > 1 && i > 0) continue;
      r.round([0.12, 0.12, 0.12], [x + i * 0.271, y + 0.098, z], '#bf5c2a');
      r.rod([x + i * 0.271, y + 0.094, z], [x + i * 0.271, y + 0.101, z], 0.121, '#482e28', 14);
    }
  }
}

function science(r) {
  // A suspended solar-system model with fine threads and a tilted ring.
  for (let i = 0; i < 9; i++) {
    const x = -4.43 + i * 0.984,
      z = -2.38 + sin(i * 2) * 0.56,
      y = 2.39 + 0.22 * cos(i * 1.29);
    const rad = [0.345, 0.084, 0.118, 0.123, 0.096, 0.274, 0.216, 0.149, 0.145][i];
    r.rod([x, y, z], [x, 3.34, z], 0.004, '#555353', 4);
    r.round(
      [rad, rad, rad],
      [x, y, z],
      ['#e8a03b', '#a78461', '#c7713b', '#4184a6', '#a34033', '#c08b65', '#ba955e', '#5d8b94', '#326794'][i],
    );
    if (i === 6) {
      const ring = (a) => [x + 0.368 * cos(a), y + 0.133 * sin(a), z + 0.34 * sin(a)];
      for (let j = 0; j < 32; j++) r.rod(ring((j * PI) / 16), ring(((j + 1) * PI) / 16), 0.023, '#cfa876');
    }
  }
  for (const x of [-2.92, 1.66])
    for (const z of [-2.44, -0.12, 2.33]) {
      for (let i = 0; i < 3; i++) {
        const u = x + i * 0.199;
        r.rod([u, 0.943, z], [u, 1.011 + 0.037 * i, z], 0.066, ['#66b8bf', '#df8453', '#96be74'][i], 12);
        r.crystal([0.145, 0.202, 0.145], [u, 1.046, z], '#d2faf4', 0.19);
      }
    }
  gallery(r, 'west', 1.89, 0.937, ['OBSERVE', 'MEASURE', 'COMPARE']);
}

function art(r) {
  for (const [i, x] of [-4.25, -2.38, -0.51, 1.37].entries()) {
    for (let j = 0; j < 3; j++)
      r.panel([0.368, 0.504], [x + (j - 1) * 0.427, 1.916, -4.962], print(['SUN', 'HILLS', 'LAKE'][j], (j + i) % 4));
    for (let j = 0; j < 5; j++) {
      const u = x + (j - 2) * 0.182;
      r.rod([u, 0.934, -4.76], [u, 1.104, -4.76], 0.071, paint[(i + j) % 5], 10);
      r.rod([u, 1.104, -4.76], [u, 1.134, -4.76], 0.075, '#f5f0d9', 10);
    }
  }
  for (const x of [-2.36, 1.93])
    for (const z of [-2.82, -0.26, 2.48]) {
      r.box([0.41, 0.024, 0.18], [x - 0.55, 0.791, z - 0.116], '#262427');
      for (let j = 0; j < 6; j++)
        r.rod(
          [x - 0.72 + j * 0.066, 0.803, z - 0.116],
          [x - 0.72 + j * 0.066, 0.815, z - 0.116],
          0.03,
          paint[j],
          12,
        );
      for (const [n, dx] of [-0.79, -0.155, 0.51].entries()) {
        r.surface(
          [0.229, 0.269],
          [x + dx, 0.788, z + 0.17],
          surfacePattern(128, 150, print(' ', (n + Math.round(z) + 6) % 5)),
          { pitch: -PI / 2 },
        );
      }
    }
}

function electronics(r, id) {
  function crt(x, y, z, s) {
    r.panel(
      [0.315 * s, 0.225 * s],
      [x, y + 0.24 * s, z + 0.193 * s],
      (ctx, w, h) => {
        ctx.fillStyle = '#176467';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#bfbfbd';
        ctx.fillRect(0, 0.94 * h, w, 0.06 * h);
        ctx.fillRect(0.18 * w, 0.16 * h, 0.73 * w, 0.64 * h);
        ctx.fillStyle = '#202e66';
        ctx.fillRect(0.19 * w, 0.18 * h, 0.71 * w, 0.082 * h);
        label(ctx, 'Library catalogue', 0.23 * w, 0.222 * h, 0.059 * h, '#fff', 600, 'left');
        ctx.fillStyle = '#faf5df';
        ctx.fillRect(0.199 * w, 0.288 * h, 0.692 * w, 0.471 * h);
        for (let j = 0; j < 6; j++) {
          ctx.fillStyle = paint[j];
          ctx.fillRect(0.036 * w, (0.069 + j * 0.14) * h, 0.052 * w, 0.076 * h);
          ctx.fillStyle = '#53626a';
          ctx.fillRect(0.243 * w, (0.33 + j * 0.067) * h, 0.47 * w, 0.011 * h);
        }
      },
      0,
      true,
    );
  }
  if (id === 'high-media-2001') {
    for (const x of [-3.93, -1.68]) crt(x, 0.884, 3.63, 0.87);
    stack(r, -3.18, 0.884, 3.54, 5);
    garden(r, -0.98, 0.884, 3.51, 0.75);
    gallery(r, 'east', 2.18, 1.24, ['FICTION', 'SCIENCE', 'HISTORY']);
  } else {
    for (const x of [-3.67, -2.12, 0.64, 2.19, 3.74]) crt(x, 0.806, -3.815, 0.84);
    for (const x of [-3.29, 0.18, 2.52]) crt(x, 0.806, -1.775, 0.84);
    for (const x of [-2.58, -0.18, 2.22]) stack(r, x + 0.25, 0.723, 0.64, 3);
    gallery(r, 'east', 1.82, 0.96, ['DESIGN', 'BUILD', 'TEST']);
    gallery(r, 'west', 1.82, 0.96, ['WRITE', 'SHARE', 'CREATE']);
    garden(r, -4.33, 0, -1.67, 1.72);
  }
}

function foods(r) {
  for (const [x, z, y] of [
    [0.163, -1.824, 0.924],
    [-3.068, 2.248, 0.772],
    [3.38, 2.56, 0.772],
  ]) {
    r.box([0.56, 0.022, 0.319], [x, y + 0.012, z], '#c1996e');
    r.rod([x, y + 0.022, z], [x, y + 0.158, z], 0.141, '#609596', 22);
    r.rod([x, y + 0.158, z], [x, y + 0.168, z], 0.15, '#b6dad1', 22);
    r.rod([x, y + 0.165, z], [x, y + 0.17, z], 0.13, '#f4c98a', 22);
    for (let j = 0; j < 3; j++)
      r.round([0.054, 0.052, 0.055], [x + 0.218, y + 0.081, z - 0.106 + j * 0.108], paint[j]);
  }
  gallery(r, 'east', 1.93, 1.03, ['FARM', 'GARDEN', 'TABLE']);
  for (const x of [-3.26, -1.92, 2.45, 3.86]) {
    for (let j = 0; j < 4; j++) {
      r.rod([x + j * 0.18, 0.929, -5.51], [x + j * 0.18, 1.17, -5.51], 0.071, paint[j], 12);
      r.rod([x + j * 0.18, 1.17, -5.51], [x + j * 0.18, 1.203, -5.51], 0.075, '#dedbc9', 12);
    }
  }
}

function trade(r, auto) {
  if (auto) {
    gallery(r, 'west', 2.68, 1.51, ['RESTORE', 'REFINISH', 'RENEW']);
    for (const x of [-2.45, 0, 2.35])
      for (let i = 0; i < 5; i++) {
        const u = x + i * 0.224;
        r.box([0.184, 0.274, 0.171], [u, 1.21, -6.38], i % 3 ? '#3d6675' : '#b64538');
        r.box([0.191, 0.081, 0.179], [u, 1.237, -6.38], '#dec890');
        r.rod([u - 0.04, 1.35, -6.38], [u - 0.04, 1.403, -6.38], 0.036, '#2e3233', 8);
      }
    // Stacked spare tires and work stands.
    for (const [x, z, n] of [
      [-5.41, 1.82, 4],
      [-4.6, 2.16, 2],
      [4.06, -3.51, 3],
    ]) {
      r.shadow(x, z, 1.39, 1.39, 0.52);
      for (let i = 0; i < n; i++) {
        const y = 0.026 + i * 0.238;
        r.rod([x, y, z], [x, y + 0.229, z], 0.376, '#232428', 24);
        for (let j = 1; j <= 3; j++)
          r.rod([x, y + j * 0.051, z], [x, y + j * 0.051 + 0.013, z], 0.378, '#131417', 24);
        r.rod([x, y + 0.23, z], [x, y + 0.237, z], 0.232, '#101114', 24);
      }
    }
  } else {
    gallery(r, 'east', 2.06, 1.16, ['DRAW', 'SHAPE', 'FINISH']);
    for (const z of [-3.83, 0.39, 4.63]) {
      r.box([0.46, 0.01, 0.32], [2.34, 1.009, z + 0.21], '#e3dbba');
      for (let i = 0; i < 6; i++) r.box([0.203, 0.003, 0.005], [2.31, 1.016, z + 0.14 + i * 0.028], '#627787');
      for (let i = 0; i < 4; i++)
        r.box([0.319, 0.027, 0.22], [3.49, 1.015 + i * 0.03, z + 0.296], i % 2 ? '#989c9b' : '#746f63');
    }
  }
}

// Red-wall art room: colour wheel, wire drying rack and a clothesline of work.
function artPolish(r) {
  r.wallPanel('west', -1.6, 1.85, [0.95, 0.95], (ctx, w, h) => {
    ctx.fillStyle = '#efe6cf';
    ctx.fillRect(0, 0, w, h);
    const hues = ['#d23b3b', '#e9822f', '#f1cf3a', '#7cb342', '#2f8fc9', '#6a4aa8'];
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? hues[(i - 1) / 2] + 'aa' : hues[i / 2];
      ctx.beginPath();
      ctx.moveTo(w / 2, h / 2);
      ctx.arc(w / 2, h / 2, w * 0.42, (i * PI) / 6, ((i + 1) * PI) / 6);
      ctx.fill();
    }
    ctx.fillStyle = '#efe6cf';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.14, 0, PI * 2);
    ctx.fill();
  }, 0.03);
  const [x, z] = [4.4, 4.2];
  for (const dx of [-0.42, 0.42])
    for (const dz of [-0.26, 0.26]) r.rod([x + dx, 0.02, z + dz], [x + dx, 1.32, z + dz], 0.012, '#3c3f41');
  for (let i = 0; i < 12; i++) {
    const y = 0.22 + i * 0.09;
    r.rod([x - 0.42, y, z], [x + 0.42, y, z], 0.004, '#53575a', 4);
    if (i % 3 !== 1) r.box([0.7, 0.003, 0.42], [x, y + 0.006, z], paint[i % 5]);
  }
  r.rod([-4.6, 2.48, 4.9], [3.6, 2.42, 4.9], 0.005, '#6b6257', 4);
  for (let i = 0; i < 11; i++) {
    const u = -4.2 + i * 0.75;
    r.panel([0.42, 0.56], [u, 2.13, 4.88], print(['SKY', 'BARN', 'FIELD', 'RIVER'][i % 4], i), PI);
    r.box([0.03, 0.06, 0.02], [u, 2.42, 4.87], '#c8a46a');
  }
}

// Black-top lab: tall storage, glassware, goggle cabinet and a rear board.
function sciencePolish(r) {
  r.box([0.6, 2.2, 1.6], [-5.15, 1.1, 1.2], '#b5814f');
  for (const dz of [-0.4, 0.4]) {
    r.box([0.02, 2.08, 0.76], [-4.84, 1.1, 1.2 + dz], '#c08a56');
    r.box([0.025, 0.14, 0.02], [-4.82, 1.1, 1.2 + dz * 0.15], '#585855');
  }
  for (const [x, z] of [[-3.7, -2.45], [0.75, -2.45], [-3.7, -0.1], [0.75, 2.35]]) {
    r.box([0.32, 0.012, 0.18], [x, 0.946, z], '#d9d4c4');
    [0.06, 0.1, 0.075].forEach((rad, i) => {
      const u = x - 0.1 + i * 0.1;
      r.rod([u, 0.952, z], [u, 0.952 + rad * 1.6, z], rad * 0.45, '#cfe4e6', 10);
      r.rod([u, 0.953, z], [u, 0.952 + rad * 0.6, z], rad * 0.43, ['#6fb3d6', '#e7a33e', '#8fbf6a'][i], 10);
    });
  }
  r.box([0.22, 0.9, 1.0], [5.36, 1.55, 1.4], '#d8dad5');
  r.crystal([0.02, 0.78, 0.9], [5.15, 1.55, 1.4], '#9fc3cf', 0.3);
  for (let i = 0; i < 6; i++) r.box([0.07, 0.05, 0.14], [5.2, 1.24 + (i % 3) * 0.24, 1.15 + Math.floor(i / 3) * 0.5], '#2f3a44');
  r.wallPanel('south', 0, 1.65, [3.4, 1.1], (ctx, w, h) => {
    ctx.fillStyle = '#b48a5a';
    ctx.fillRect(0, 0, w, h);
    const titles = ['CELLS', 'MATTER', 'ENERGY', 'WEATHER', 'FORCES', 'ROCKS'];
    titles.forEach((t, i) => {
      const x = w * (0.05 + (i % 3) * 0.31), y = h * (0.08 + Math.floor(i / 3) * 0.46);
      ctx.fillStyle = '#f2ecdc';
      ctx.fillRect(x, y, w * 0.27, h * 0.38);
      ctx.fillStyle = paint[i % 5];
      ctx.fillRect(x + w * 0.02, y + h * 0.06, w * 0.23, h * 0.18);
      label(ctx, t, x + w * 0.135, y + h * 0.31, h * 0.07, '#333', 800);
    });
  }, 0.03);
}

// Commons alcove: red-banded counter front, milk cooler and an original mural.
function cafeteriaPolish(r) {
  r.box([0.02, 0.2, 5.36], [6.148, 0.2, -0.92], '#a3242f');
  r.box([0.02, 0.03, 5.36], [6.147, 0.32, -0.92], '#e0c45a');
  r.box([0.82, 1.02, 1.2], [8.6, 0.52, -4.4], '#b9bcb8');
  r.crystal([0.02, 0.6, 1.0], [8.18, 0.62, -4.4], '#c9e0e6', 0.35);
  for (let i = 0; i < 8; i++)
    r.box([0.12, 0.16, 0.12], [8.4, 0.42 + Math.floor(i / 4) * 0.28, -4.8 + (i % 4) * 0.26], i % 3 ? '#e9e4d6' : '#c7473f');
  r.wallPanel('east', -4.6, 2.05, [2.8, 1.5], (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, w, h);
    sky.addColorStop(0, '#7a1f2a');
    sky.addColorStop(1, '#a8323d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w * 0.3, h * 0.52);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#ffffffaa';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * w * 0.04, -h * 0.2, w * 0.05, h * 0.2, s * 0.5, 0, PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#1b1b1b' : '#f2c230';
      ctx.beginPath();
      ctx.ellipse(-w * 0.12 + i * w * 0.045, 0, w * 0.035, h * (0.16 - i * 0.012), 0, 0, PI * 2);
      ctx.fill();
    }
    ctx.restore();
    label(ctx, 'GO', w * 0.68, h * 0.35, h * 0.2, '#f2c230', 900);
    label(ctx, 'HORNETS', w * 0.68, h * 0.62, h * 0.2, '#ffffff', 900);
  }, 0.03);
}

export function roomDetails(id, shadows, { width, depth, height }) {
  const room = new RoomModel(width, depth, height);
  bounce(room, id, shadows);
  switch (id) {
    case 'high-foyer':
      gallery(room, 'north', 2.14, 1.31, ['AUTUMN', 'WINTER', 'SPRING', 'SUMMER']);
      garden(room, -4.42, 0, -5.04, 2);
      garden(room, 3.88, 0, -6.21, 2.3);
      break;
    case 'high-auditorium':
      for (const x of [-5.18, 5.18]) {
        room.box([0.66, 0.94, 0.71], [x, 1.35, -7.72], '#24242b');
        room.rod([x, 1.29, -7.38], [x, 1.29, -7.31], 0.263, '#18191a', 22);
        room.rod([x, 1.29, -7.32], [x, 1.29, -7.31], 0.126, '#38393a', 22);
      }
      break;
    case 'elementary-library':
      stack(room, 4.53, 0.97, -1.076, 5);
      garden(room, 5.84, 0.97, -1.15, 0.88);
      for (let i = 0; i < 5; i++)
        room.panel(
          [0.67, 0.914],
          [-5.61 + i * 1.27, 2.307, -5.59],
          print(['ASK', 'READ', 'THINK', 'LEARN', 'GROW'][i], i),
        );
      break;
    case 'elementary-first-grade':
      for (const x of [-2.3, 1.46]) for (const z of [-2.12, 0.13, 2.41]) stack(room, x - 0.38, 0.622, z, 2);
      garden(room, -4.07, 0, -3.44, 1.43);
      break;
    case 'elementary-alcove':
      bookcase(room, 3.894, -3.19, 1.18, 3, 0, 99);
      garden(room, 4.08, 1.164, -3.21, 0.77);
      stack(room, 1.63, 0, -2.74, 4);
      for (const [i, title] of ['READ', 'DREAM', 'GROW'].entries()) {
        room.panel([0.52, 0.697], [-3.04 + i * 0.701, 3.241, -3.433], print(title, i));
      }
      break;
    case 'middle-math':
      gallery(room, 'east', 1.89, 1.04, ['SHAPES', 'ANGLES', 'AREA']);
      garden(room, -3.86, 0.905, -4.02, 0.86);
      stack(room, 1.84, 0.906, -4.096, 4);
      break;
    case 'middle-art':
      art(room);
      artPolish(room);
      break;
    case 'middle-science':
      science(room);
      sciencePolish(room);
      break;
    case 'high-gym':
    case 'elementary-gym':
      court(room, id === 'high-gym');
      break;
    case 'high-media-2001':
    case 'high-computer-2001':
      electronics(room, id);
      break;
    case 'high-cafeteria':
    case 'middle-cafeteria':
      lunch(room, id);
      if (id === 'high-cafeteria') cafeteriaPolish(room);
      break;
    case 'high-foods':
      foods(room);
      break;
    case 'grts-auto':
    case 'grts-welding':
      trade(room, id === 'grts-auto');
      break;
  }
  return room.finish();
}
