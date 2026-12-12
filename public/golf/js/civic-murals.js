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
export function paintPioneer(g, w, h) {
  const { rect, path, oval, line, text, r, sky, tree, wear } = painter(g, w, h);
  sky();
  path('#69856c', [
    [0, 197],
    [130, 164],
    [280, 212],
    [454, 125],
    [606, 189],
    [843, 110],
    [1000, 119],
    [1000, 540],
    [0, 540],
  ]);
  path('#8d9d59', [
    [0, 260],
    [309, 226],
    [529, 298],
    [805, 215],
    [1000, 220],
    [1000, 540],
    [0, 540],
  ]);
  path('#dac393', [
    [0, 540],
    [260, 331],
    [511, 290],
    [477, 263],
    [333, 259],
    [488, 257],
    [555, 279],
    [559, 311],
    [338, 375],
    [243, 540],
  ]);
  for (let i = 0; i < 18; i++) tree(50 * i + 20, 238 + Math.sin(i * 0.64) * 40, 62 + 64 * r());
  rect('#754a30', 578, 184, 310, 163);
  for (let i = 0; i < 12; i++) rect('#b0865a', 570, 184 + i * 13, 328, 8);
  path('#805539', [
    [579, 187],
    [729, 93],
    [891, 187],
  ]);
  path('#413f38', [
    [550, 183],
    [729, 78],
    [907, 181],
    [900, 196],
    [729, 100],
    [555, 200],
  ]);
  rect('#452f21', 697, 227, 64, 119);
  for (const x of [615, 800]) {
    rect(trim, x, 218, 54, 61);
    rect(roof, x + 4, 222, 46, 52);
    rect(trim, x + 25, 220, 4, 57);
    rect(trim, x + 1, 247, 49, 4);
  }
  tree(941, 423, 276);
  tree(83, 425, 219);
  for (let i = 0; i < 100; i++) oval('#617b4a77', r() * 1000, 362 + r() * 162, r() * 23, 2.6);
  // Canvas tilt, wooden bows, wagon box, wheels and drawbar.
  oval('#67564075', 646, 501, 181, 16);
  oval('#eee1bf', 667, 381, 111, 80);
  rect('#eae1c8', 556, 380, 222, 57);
  for (let j = 0; j < 5; j++) {
    let a = 582 + j * 39;
    line('#a29073', [a, 436], [a - 5, 312 + Math.abs(2 - j) * 14], 4);
  }
  rect('#a3562c', 548, 421, 241, 32);
  line('#745232', [559, 447], [445, 410], 8);
  for (const x of [580, 747]) {
    oval('#56352b', x, 460, 42, 42);
    oval('#ba9658', x, 460, 35, 35);
    for (let i = 0; i < 12; i++)
      line('#67462c', [x, 460], [x + 36 * Math.sin(i * 0.5236), 460 + 36 * Math.cos(i * 0.5236)], 3);
    oval('#4c3929', x, 460, 8, 8);
  }
  text('#48432e', 'Chillicothe', 237, 79, 53, 367);
  wear();
}
