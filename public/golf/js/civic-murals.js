// Small original illustrations for the two public wall locations. Everything
// is drawn into the building cell's existing sign atlas from geometric shapes.
function painter(g, w, h) {
  g.scale(w / 1000, h / 540);
  const rect = (c, x, y, a, b) => {
    g.fillStyle = c;
    g.fillRect(x, y, a, b);
  };
  function path(c, pts, stroke = 0) {
    g.beginPath();
    g.moveTo(...pts[0]);
    for (const xy of pts.slice(1)) g.lineTo(...xy);
    if (stroke) {
      g.strokeStyle = c;
      g.lineWidth = stroke;
      g.stroke();
    } else {
      g.closePath();
      g.fillStyle = c;
      g.fill();
    }
  }
  function oval(c, x, y, rx, ry) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
  }
  function line(c, a, b, n = 2) {
    path(c, [a, b], n);
  }
  function text(c, str, x, y, pt, width, font = 'Georgia') {
    g.fillStyle = c;
    g.font = 'bold ' + pt + 'px ' + font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(str, x, y, width);
  }
  let seed = 7123;
  const r = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  function sky() {
    const grad = g.createLinearGradient(0, 0, 0, 450);
    grad.addColorStop(0, '#789eca');
    grad.addColorStop(0.6, '#c0d2dd');
    grad.addColorStop(1, '#e7decb');
    rect(grad, 0, 0, 1000, 540);
    for (let j = 0; j < 27; j++) {
      const x = r() * 1100 - 50,
        y = r() * 263;
      for (let i = 0; i < 6; i++)
        oval('rgba(255,246,215,.33)', x + r() * 118 - 59, y + r() * 14, 24 + r() * 63, 4 + r() * 19);
    }
  }
  function tree(x, y, h) {
    line('#544939', [x, y], [x + 2, y - h * 0.66], h * 0.06);
    for (let j = 0; j < 26; j++)
      oval(
        ['#354f46', '#597255', '#718661', '#8f995e'][j % 4],
        x + (r() - 0.5) * h * 0.57,
        y - h * (0.48 + r() * 0.46),
        h * (0.046 + r() * 0.108),
        h * 0.123,
      );
  }
  function wear() {
    // Thin wash, uneven pigment and mortar courses leave the wall visible.
    rect('rgba(251,217,178,.09)', 0, 0, 1000, 540);
    for (let i = 0; i < 90; i++) {
      rect('rgba(50,39,40,.052)', 0, i * 6, 1000, 0.86);
      for (let j = 0; j < 60; j++) rect('rgba(58,44,39,.046)', j * 18 + (i % 2) * 9, i * 6, 1, 6);
    }
    for (let i = 0; i < 1900; i++)
      rect(r() > 0.5 ? '#faf1ce1a' : '#352c2718', r() * 1000, r() * 540, 1 + r() * 8, 1 + r() * 2);
  }
  return { rect, path, oval, line, text, r, sky, tree, wear };
}
const trim = '#ede2ca',
  dark = '#383946',
  roof = '#374758';
export function paintBread(g, w, h) {
  const { rect, path, oval, line, text, r, sky, tree, wear } = painter(g, w, h);
  sky();
  const road = g.createLinearGradient(0, 398, 0, 540);
  road.addColorStop(0, '#c5bdab');
  road.addColorStop(1, '#ab927b');
  rect(road, 0, 399, 1000, 141);
  for (let i = 0; i < 120; i++)
    oval(r() < 0.5 ? '#9b907d60' : '#ebdec545', r() * 1000, 407 + r() * 134, r() * 34, 1 + r() * 2);
  for (const left of [true, false]) {
    g.save();
    if (!left) {
      g.translate(1000, 0);
      g.scale(-1, 1);
    }
    const vl = left ? 551 : 449;
    const vp = (u, y) => [vl * (1 - u), 403 + (y - 403) * u];
    const wall = (c, a, b, top, bottom) => path(c, [vp(a, top), vp(b, top), vp(b, bottom), vp(a, bottom)]);
    wall('#d9cdb8', 1.1, 0.035, 486, 525);
    for (let i = 0; i < 17; i++) tree(vl - (i + 1) * 10, 403 + i * 0.74, 6 + i * 3);
    for (let j = 7; j >= 0; j--) {
      const a = Math.pow(0.793, j),
        b = a * 0.793;
      const top = left ? [33, 142, 89, 62, 116, 54, 80, 72][j] : [74, 108, 93, 60, 74, 113, 56, 109][j];
      wall(['#974e3f', '#dbb870', '#b5b3a7', '#8b5040', '#c38c69'][j % 5], a, b, top, 490);
      wall('#4b3c38', a, b, top + 3, top + 17);
      for (const y of [top, top + 25, 268, 467]) wall(trim, a, b, y, y + 6);
      for (let i = 0; i < 3; i++) {
        const x = a - (i * (a - b)) / 3 - (a - b) * 0.037,
          dx = (a - b) * 0.231;
        wall(trim, x, x - dx, top + 45, 246);
        wall(roof, x - 0.006 * a, x - dx + 0.006 * a, top + 52, 238);
        wall(trim, x, x - dx, top + 95, top + 99);
        wall(dark, x, x - dx, 334, 454);
        wall('#b7c4c3', x - 0.006 * a, x - dx + 0.006 * a, 339, 420);
      }
      for (let i = 0; i < 8; i++) {
        const u = a - (i * (a - b)) / 8,
          v = u - (a - b) / 8;
        path(i % 2 ? trim : j % 2 ? '#718e7d' : '#aa6249', [
          vp(u, 289),
          vp(v, 289),
          [vp(v, 335)[0] + v * 26, vp(v, 335)[1]],
          [vp(u, 335)[0] + u * 26, vp(u, 335)[1]],
        ]);
      }
    }
    g.restore();
  }
  tree(848, 437, 145);
  tree(823, 440, 116);
  // A period delivery wagon and two touring cars, diminishing into the street.
  function wheel(x, y, s) {
    oval(dark, x, y, s, s);
    oval('#cebca0', x, y, s * 0.84, s * 0.84);
    for (let i = 0; i < 8; i++)
      line(dark, [x, y], [x + Math.cos((i * Math.PI) / 4) * s, y + Math.sin((i * Math.PI) / 4) * s], 1.4);
    oval(dark, x, y, s * 0.18, s * 0.18);
  }
  for (const [x, y, k] of [
    [373, 436, 0.51],
    [712, 451, 0.81],
    [216, 476, 1],
  ]) {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    oval('#493f3755', 0, 5, 78, 9);
    rect('#453636', -53, -66, 74, 43);
    rect('#adb0a1', -43, -59, 52, 32);
    rect('#343438', -62, -72, 92, 8);
    rect('#4b4949', -62, -28, 122, 23);
    rect('#63524a', 20, -40, 36, 20);
    oval('#e7c278', 57, -29, 5, 5);
    wheel(-39, -7, 18);
    wheel(39, -7, 16);
    g.restore();
  }
  oval('rgba(224,226,207,.66)', 536, 107, 165, 94);
  text('#584b3f', 'Home of', 525, 41, 28, 232);
  text(roof, 'SLICED', 521, 93, 89, 353);
  text(dark, 'BREAD', 584, 151, 62, 226);
  for (let i = 2; i >= 0; i--) {
    const x = 376 + i * 10;
    oval('#7d6249', x + 37, 139, 43, 22);
    rect('#7d6249', x + 5, 140, 64, 56);
    oval(trim, x + 37, 139, 39, 19);
    rect(trim, x + 8, 141, 58, 51);
  }
  text(roof, 'CHILLICOTHE, MISSOURI', 562, 206, 18, 283, 'Arial');
  wear();
}

export function paintCollege(g, w, h) {
  const { rect, path, oval, line, text, sky, tree, wear } = painter(g, w, h);
  sky();
  rect('#879573', 0, 340, 1000, 200);
  for (let i = 0; i < 38; i++) tree(28 * i, 367, 77 + 29 * Math.sin(i));
  path('#c7b59c', [
    [0, 413],
    [496, 362],
    [1000, 395],
    [1000, 540],
    [0, 540],
  ]);
  function wing(x, base, W, H, c, rows, cols) {
    rect(c, x, base - H, W, H);
    rect('#51443b', x, base - H, W, 6);
    path(roof, [
      [x - 5, base - H],
      [x + 18, base - H - 39],
      [x + W - 15, base - H - 39],
      [x + W + 6, base - H],
    ]);
    for (let i = 0; i < cols; i++) {
      const a = x + (W * (i + 0.5)) / cols;
      if (i % 2 === 0) {
        rect(trim, a - 9, base - H - 24, 18, 22);
        rect(roof, a - 5, base - H - 20, 10, 16);
        path(trim, [
          [a - 12, base - H - 23],
          [a, base - H - 33],
          [a + 12, base - H - 23],
        ]);
      }
      for (let j = 0; j < rows; j++) {
        const y = base - H + 15 + ((H - 10) * j) / rows;
        rect('#5f4a3f', a - 9, y - 3, 18, 28);
        oval(trim, a, y, 8, 6);
        rect(trim, a - 8, y, 16, 25);
        rect(roof, a - 6, y, 12, 22);
        line(trim, [a - 6, y + 9], [a + 6, y + 9], 1.5);
      }
    }
    rect('#e2c4a2', x, base - 12, W, 12);
  }
  wing(125, 354, 308, 99, '#ded1bc', 2, 10);
  wing(410, 363, 402, 161, '#9a4939', 3, 12);
  for (const [x, y, H, c] of [
    [217, 363, 157, '#d4c7b2'],
    [469, 375, 206, '#a95741'],
    [635, 359, 231, '#9e4936'],
    [721, 356, 187, '#b4684b'],
  ]) {
    wing(x - 34, y, 68, H, c, Math.floor(H / 45), 2);
    path(roof, [
      [x - 39, y - H],
      [x, y - H - 105],
      [x + 39, y - H],
    ]);
    line('#687887', [x, y - H - 105], [x + 20, y - H - 8], 4);
    line(dark, [x, y - H - 96], [x, y - H - 126], 2);
    oval(trim, x, y - H - 27, 9, 9);
  }
  for (let i = 0; i < 7; i++) tree(98 + i * 135, 389, 71 + (i % 3) * 29);
  for (const x of [68, 877, 943]) tree(x, 489, 137);
  rect('#e4d5b7', 155, 434, 691, 82);
  text('#392f29', 'Chillicothe Business College', 500, 473, 48, 649);
  wear();
}

// Two side walls are viewed from the parking courts rather than Washington.
// These vignettes use the same limited palette as the other murals.
export function paintGallery(g, w, h) {
  const { rect, path, oval, line, text, r, tree, wear } = painter(g, w, h);
  rect('#566740', 0, 0, 1000, 540);
  function print(x, y, width, height, j) {
    g.save();
    g.translate(x, y);
    g.scale(width / 400, height / 254);
    rect('#eee5cb', 0, 0, 400, 254);
    rect('#abc0c8', 8, 8, 384, 202);
    rect('#cab89c', 8, 184, 384, 50);
    const rise = j % 2 ? 48 : 69,
      tone = ['#d2b87c', '#b96e46', '#a8563c', '#925342', '#c58a5f', '#b5553b'][j];
    path('#734e40', [
      [256, rise],
      [366, rise + 20],
      [366, 189],
      [256, 209],
    ]);
    rect(tone, 33, rise, 223, 209 - rise);
    for (let k = 0; k < 9; k++) rect('#eed7b6', 36 + k * 26.1, rise - 6, 8, 14);
    rect('#624538', 29, rise - 10, 231, 6);
    rect('#f1d9a7', 32, 151, 224, 7);
    for (let k = 0; k < 7; k++) {
      const u = 45 + k * 30;
      for (let i = 0; i < (j % 2 ? 3 : 2); i++) {
        const v = rise + 12 + i * 31;
        rect('#72473a', u - 1, v - 2, 17, 24);
        rect(trim, u, v, 15, 23);
        rect('#3c4450', u + 3, v + 2, 9, 18);
        rect(trim, u + 1, v + 9, 14, 2);
      }
      rect('#604737', u - 4, 158, 26, 48);
      rect('#9bb0b0', u - 2, 163, 21, 36);
      rect(trim, u - 2, 174, 21, 2);
    }
    for (let k = 0; k < 5; k++)
      for (let i = 0; i < 3; i++) rect('#ede3cc', 265 + k * 20, rise + 15 + k * 3 + 29 * i, 10, 17);
    if (j % 2) tree(349, 202, 108);
    for (let i = 0; i < 28; i++) oval('#e3d4b591', r() * 357 + 20, 212 + r() * 11, r() * 23, 2);
    text(
      '#6d5740',
      ['Main Street', 'Washington', 'Downtown Chillicothe', 'The Square', 'Webster', 'Calhoun'][j],
      200,
      241,
      16,
      329,
    );
    g.restore();
  }
  print(25, 66, 185, 154, 0);
  print(234, 46, 196, 183, 1);
  print(451, 25, 519, 327, 2);
  print(83, 278, 335, 215, 3);
  print(468, 371, 193, 130, 4);
  print(686, 376, 270, 125, 5);
  wear();
}
// Pioneer trail on the title company's wall (photo 4623): pale sky, a red elevator tower, a steam tractor in grey,
// a white road winding between rail fences, a log cabin, and a covered wagon behind two red oxen.
export function paintPioneer(g, w, h) {
  const { rect, path, oval, line, r, tree, wear } = painter(g, w, h);
  // The wall is long and low, so round things are drawn narrower than tall.
  const K = (540 / 1000) * (w / h), disc = (c, x, y, R) => oval(c, x, y, R / K, R);
  rect('#e6e9e8', 0, 0, 1000, 540);
  for (let i = 0; i < 40; i++) oval('rgba(196,214,224,.35)', r() * 1000, r() * 210, 20 + r() * 50, 6 + r() * 16);
  for (let i = 0; i < 16; i++) tree(560 + i * 27, 190 + r() * 20, 60 + 55 * r());
  path('#9dbdae', [[0, 262], [240, 214], [420, 232], [620, 190], [1000, 230], [1000, 540], [0, 540]]);
  path('#86ab9b', [[0, 330], [300, 300], [560, 268], [1000, 300], [1000, 540], [0, 540]]);
  for (let i = 0; i < 240; i++) oval(['#6f9a8a66', '#b6cfc066'][i % 2], r() * 1000, 290 + r() * 240, 4 + r() * 16, 2 + r() * 3);
  // Red elevator with its tall gable, and a grey hopper wagon at its foot.
  path('#a8493a', [[262, 236], [262, 150], [292, 62], [326, 150], [326, 236]]);
  path('#8b3a30', [[292, 62], [326, 150], [326, 236], [300, 236]]);
  rect('#e8dfcd', 288, 172, 9, 18);
  rect('#c9c7bc', 340, 176, 64, 44); disc('#8d8f8b', 352, 224, 15); disc('#8d8f8b', 392, 224, 15);
  line('#7b5d49', [40, 226], [262, 186], 9); line('#7b5d49', [40, 246], [262, 204], 7);
  // Steam tractor.
  rect('#cfd2cf', 148, 330, 92, 76); rect('#8f9695', 148, 330, 92, 12); rect('#767d7d', 176, 250, 10, 80);
  rect('#a5abaa', 150, 244, 112, 10); rect('#e4e4de', 192, 268, 16, 62); disc('#6b7272', 200, 260, 11);
  for (const [x, y, R] of [[250, 392, 62], [168, 420, 38]]) {
    disc('#646b6b', x, y, R); disc('#c3cdc6', x, y, R * 0.86);
    for (let i = 0; i < 12; i++) line('#646b6b', [x, y], [x + (R / K) * Math.sin(i * 0.5236), y + R * Math.cos(i * 0.5236)], 3);
    disc('#646b6b', x, y, R * 0.18);
  }
  for (let i = 0; i < 6; i++) line('#6f7f78', [24 + i * 9, 372], [42 + i * 9, 420], 2);
  line('#6f7f78', [18, 378], [100, 392], 3);
  // Road.
  path('#f1efe8', [[430, 540], [470, 420], [560, 340], [640, 304], [640, 274], [700, 262], [690, 288], [600, 366], [560, 430], [700, 470], [760, 540]]);
  path('#cfd2c8', [[520, 420], [600, 344], [668, 296], [672, 300], [608, 352], [530, 432]]);
  const fence = (pts) => { for (let i = 0; i < pts.length; i++) { const [x, y] = pts[i]; line('#8a6248', [x, y - 6], [x, y + 58], 5);
    if (i) for (const d of [8, 32]) line('#9a7154', [pts[i - 1][0], pts[i - 1][1] + d], [x, y + d], 5); } };
  fence([[150, 470], [205, 460], [330, 420], [432, 384]]); fence([[660, 356], [745, 322], [850, 292]]); fence([[850, 500], [930, 474], [1000, 450]]);
  // Log cabin with a shingled lean-to roof.
  rect('#8b5a41', 700, 196, 170, 98); for (let i = 0; i < 6; i++) rect('#e9e1d2', 700, 200 + i * 16, 170, 5);
  path('#b98c72', [[870, 118], [940, 110], [1000, 170], [1000, 262], [870, 294]]);
  for (let i = 0; i < 9; i++) line('#efe6d6', [870, 142 + i * 17], [1000, 158 + i * 13], 4);
  path('#a99b8e', [[690, 200], [772, 128], [940, 104], [866, 206]]);
  for (let i = 0; i < 7; i++) line('#8c8076', [700 + i * 12, 190 - i * 11], [872 + i * 10, 194 - i * 13], 2);
  rect('#60412f', 760, 222, 34, 72);
  // Covered wagon and driver.
  oval('#f3f0e8', 930, 292, 62, 96); oval('#c9c9c2', 930, 306, 34, 66); rect('#7c5a45', 868, 344, 130, 30);
  disc('#c79a7c', 930, 284, 13); rect('#7f97ab', 914, 298, 32, 44); rect('#5a4636', 912, 266, 36, 7);
  // Two oxen in a yoke.
  for (const [x, y, c] of [[838, 392, '#a4553f'], [775, 404, '#9a4a36']]) {
    oval(c, x, y, 58, 48); rect('#f0ebe2', x - 46, y + 28, 13, 78); rect(c, x + 30, y + 22, 13, 84); rect('#f0ebe2', x - 16, y + 30, 11, 74); rect('#f0ebe2', x + 8, y + 30, 11, 74);
    oval('#f3eee6', x - 58, y + 14, 25, 36); oval('#d9a99a', x - 62, y + 40, 11, 10); line('#e8dcc6', [x - 80, y - 18], [x - 38, y - 20], 6);
  }
  line('#8a6248', [700, 392], [812, 372], 9);
  wear();
}
// The breaking wave on the Calhoun Street wall (photo 5004).
export function paintWave(g, w, h) {
  const { rect, path, oval, line, text, r, wear } = painter(g, w, h);
  const grad = g.createLinearGradient(0, 0, 0, 540);
  for (const [t, c] of [[0, '#d5dbe2'], [0.18, '#b4cbe2'], [0.4, '#4f7fc0'], [0.52, '#8fb4d6'], [0.62, '#7fc0c6'], [1, '#4d87ab']]) grad.addColorStop(t, c);
  rect(grad, 0, 0, 1000, 540);
  for (let i = 0; i < 60; i++) oval(['rgba(240,244,248,.3)', 'rgba(70,120,190,.22)'][i % 2], r() * 1000, 60 + r() * 200, 20 + r() * 70, 6 + r() * 22);
  // Headland and calm water towards the back.
  path('#6b8299', [[520, 330], [640, 268], [800, 262], [1000, 300], [1000, 350], [520, 356]]);
  rect('#8ecbc9', 440, 346, 560, 60);
  path('#5d8fb4', [[380, 420], [1000, 392], [1000, 540], [300, 540]]);
  for (let i = 0; i < 60; i++) line('rgba(225,240,244,.55)', [420 + r() * 560, 400 + r() * 130], [440 + r() * 580, 402 + r() * 130], 2);
  // The curl: dark barrel, pale lip and spray.
  path('#3f86ad', [[60, 540], [90, 380], [150, 270], [240, 236], [330, 270], [360, 340], [330, 420], [420, 540]]);
  path('#7cc0cf', [[120, 540], [130, 400], [180, 300], [250, 268], [300, 296], [290, 380], [250, 440], [300, 540]]);
  for (let i = 0; i < 16; i++) { const t = i / 15; line('rgba(226,243,247,.75)', [150 + t * 60, 520], [170 + t * 110, 290 + 50 * Math.abs(t - 0.4)], 3); }
  for (let i = 0; i < 90; i++) { const a = Math.PI * (0.95 + r() * 1.05); oval('#eef5f7cc', 262 + Math.cos(a) * 118 + r() * 20, 330 + Math.sin(a) * 96 + r() * 16, 5 + r() * 14, 6 + r() * 16); }
  for (let i = 0; i < 70; i++) oval('#f4f8f9cc', 300 + r() * 120, 300 + r() * 120, 4 + r() * 13, 5 + r() * 14);
  // Station mark high on the street end.
  text('#3b4f80', 'the Wave', 330, 62, 58, 200, 'Georgia');
  text('#3c74ad', 'KULH', 80, 96, 84, 120, 'Arial'); text('#d98f45', '105.9', 88, 160, 40, 96, 'Arial');
  for (let i = 0; i < 26; i++) oval('rgba(196,190,178,.5)', r() * 1000, 505 + r() * 40, 20 + r() * 40, 6 + r() * 14);
  wear();
}
