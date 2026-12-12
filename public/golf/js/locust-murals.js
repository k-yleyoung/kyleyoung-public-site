// Original illustrations for the two painted side walls. Draw directly into
// the street lettering atlas. Coordinates are local to each painted panel.
function tools(c, w, h, width, height) {
  c.scale(w / width, h / height);
  const rect = (x, y, a, b, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, a, b);
  };
  function poly(color, ...points) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (const p of points.slice(1)) c.lineTo(...p);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  const disk = (x, y, r, color, v = r) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, r, v, 0, 0, Math.PI * 2);
    c.fill();
  };
  const line = (x, y, u, v, width, color) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  };
  const text = (x, y, size, s, color, width) => {
    c.font = 'bold ' + size + 'px Georgia, serif';
    c.fillStyle = color;
    c.fillText(s, x, y, width);
  };
  return { rect, poly, disk, line, text };
}
const ink = '#28252a',
  bone = '#ebdcc0',
  gold = '#bc8950',
  mahogany = '#653f2f',
  sky = '#95bad6';

export function fashion(c, w, h) {
  const { rect, poly, disk, line, text } = tools(c, w, h, 1200, 512);
  const person = (x, y, s, coat, skirt) => {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    rect(-11, -58, 8, 58, ink);
    rect(4, -58, 8, 58, ink);
    poly(
      coat,
      [-13, -86],
      [11, -86],
      [16, -76],
      [12, -53],
      [skirt ? 26 : 15, -7],
      [-(skirt ? 26 : 15), -7],
      [-11, -57],
      [-15, -80],
    );
    for (let i = -2; i <= 2; i++) line(i * 4, -54, i * (skirt ? 9 : 5), -9, 1, '#ceb18d');
    rect(-10, -60, 22, 4, ink);
    poly(bone, [-8, -87], [0, -68], [8, -87]);
    disk(0, -96, 9, '#e2bc98', 11);
    disk(0, -104, 10, mahogany, 5);
    disk(-1, -106, skirt ? 18 : 14, coat, 3);
    rect(-8, -114, 16, 9, coat);
    for (const s of [-1, 1]) {
      line(13 * s, -81, 20 * s, -52, 7, coat);
      disk(20 * s, -50, 3, bone);
    }
    c.restore();
  };
  // The exposed brick and the upper windows remain dimensional masonry.
  rect(0, 160, 1200, 352, '#884434');
  for (let y = 160; y < 511; y += 8)
    for (let i = 0; i < 55; i++) {
      const x = i * 23 - (y % 16 ? 11 : 0);
      rect(
        x,
        y,
        22,
        7,
        ['#b86746', '#8c3c2c', '#6d3930', '#a7553c', '#cb8058'][Math.floor((Math.sin(y * 3 + i * 17) + 1) * 2.49)],
      );
    }
  rect(0, 156, 1200, 21, '#4e3024');
  for (let i = 0; i < 36; i++) rect(i * 34, 157, 16, 5, '#b39b7a');
  rect(292, 205, 536, 300, mahogany);
  for (const x of [316, 632]) {
    rect(x, 241, 173, 218, ink);
    rect(x + 2, 243, 169, 62, sky);
    for (let i = 0; i < 12; i++) disk(x + 10 + i * 14, 301 + Math.cos(i * 2) * 9, 13, '#1d302d', 18);
    for (let i = 0; i < 8; i++) {
      disk(x + 30 + i * 16, 391 + Math.sin(i * 2) * 34, 12, '#b3afa6');
      disk(x + 30 + i * 16, 391 + Math.sin(i * 2) * 34, 8, ink);
    }
    for (let i = 0; i < 11; i++) rect(x + 6 + i * 15, 465, 6, 27, '#ad7651');
    for (const y of [334, 458]) rect(x, y, 173, 5, '#a67a5b');
  }
  for (const x of [500, 562]) {
    rect(x, 248, 54, 46, ink);
    rect(x + 4, 253, 45, 37, sky);
    rect(x, 299, 54, 189, ink);
  }
  for (let i = 0; i < 7; i++) disk(350 + i * 15, 438 + 2 * Math.sin(i), 9, '#d7c4aa');
  poly('#c2a885', [310, 448], [361, 341], [399, 405], [429, 449]);
  for (const x of [300, 827]) poly(bone, [x, 230], [x, 346], [x + (x === 300 ? 49 : -49), 239]);
  rect(292, 178, 536, 60, gold);
  rect(296, 181, 528, 53, '#15373b');
  text(428, 210, 54, 'PALACE', bone, 244);
  text(573, 210, 32, 'OF', bone, 45);
  text(704, 210, 54, 'FASHION', bone, 204);
  rect(280, 238, 562, 19, bone);
  for (let i = 0; i < 47; i++) disk(286 + i * 12, 257, 6, bone);
  person(488, 494, 1.14, '#875534', true);
  person(547, 494, 0.79, '#d8d0c2', true);
  person(606, 494, 1.16, '#577086', true);
  person(235, 491, 1.3, '#664833', false);
  for (const x of [130, 181]) {
    disk(x, 460, 25, mahogany, 37);
    rect(x - 23, 436, 46, 53, '#8f6744');
    for (const y of [434, 448, 478, 488]) rect(x - 24, y, 48, 5, ink);
  }
  disk(1040, 315, 125, bone, 99);
  rect(915, 316, 250, 196, bone);
  disk(1040, 315, 118, ink, 92);
  rect(922, 315, 236, 197, ink);
  rect(941, 307, 192, 129, '#953e25');
  rect(949, 314, 176, 73, '#3c2423');
  for (let i = 0; i < 5; i++) {
    rect(955 + 34 * i, 319, 27, 59, sky);
    rect(951 + 34 * i, 300, 13, 17, bone);
  }
  for (const x of [987, 1097]) {
    disk(x, 438, 37, gold);
    disk(x, 438, 32, ink);
    for (let i = 0; i < 8; i++) line(x, 438, x + 34 * Math.sin(i * 0.786), 438 + 34 * Math.cos(i * 0.786), 2, gold);
  }
  person(1121, 499, 1.05, '#48505b', false);
  person(341, 150, 1.22, '#535565', false);
  person(404, 150, 1.07, '#30333a', true);
  person(925, 148, 0.89, '#425971', false);
  rect(0, 145, 1200, 7, '#776f6c');
  for (let x = 0; x < 1200; x += 30) rect(x, 87, 3, 62, '#bfae93');
  rect(0, 85, 1200, 4, bone);
}

export function team(c, w, h) {
  const { rect, poly, disk, line } = tools(c, w, h, 660, 250);
  rect(0, 0, 660, 250, '#a64c31');
  rect(5, 5, 650, 240, '#b6c4ca');
  rect(5, 91, 650, 154, '#cab89a');
  for (let i = 0; i < 27; i++) disk(16 + i * 24, 95, 14, '#768167', 16 + 11 * Math.sin(i));
  for (let x = 0; x < 240; x++) rect(7 + ((x * 101) % 640), 139 + ((x * 39) % 104), 8, 2, '#a99578');
  for (let x = 0; x < 4; x++) line(96 + x * 164, 44, 93 + x * 164, 135, 3, '#675849');
  rect(362, 79, 179, 68, '#9b4934');
  rect(506, 79, 30, 68, mahogany);
  for (let y = 0; y < 8; y++) rect(363, 83 + 8 * y, 141, 2, '#773c2b');
  poly('#964030', [343, 80], [372, 64], [521, 64], [559, 80]);
  for (const x of [400, 498]) {
    disk(x, 163, 33, ink);
    disk(x, 163, 28, '#bfb398');
    for (let i = 0; i < 10; i++) line(x, 163, x + 30 * Math.cos(i * 0.628), 163 + 30 * Math.sin(i * 0.628), 3, ink);
  }
  for (let i = 0; i < 3; i++) {
    const x = 130 + i * 78,
      y = 112 + i * 6,
      coat = ['#d9d5c5', '#aca79a', '#666260'][i];
    for (const k of [-1, 1]) {
      line(x + k * 24, y + 18, x + k * 28, y + 93, 10, coat);
      rect(x + k * 28 - 8, y + 90, 15, 7, ink);
    }
    disk(x, y + 6, 49, coat, 39);
    line(x - 28, y + 4, x - 39, y - 48, 34, coat);
    disk(x - 47, y - 42, 15, coat, 29);
    disk(x - 54, y - 48, 3, ink);
    disk(x - 47, y - 17, 11, ink, 7);
    line(x - 19, y - 25, x - 2, y + 37, 6, ink);
    line(x - 10, y + 18, 400, 145, 3, ink);
    line(x - 41, y - 45, 358, 94, 2, ink);
  }
  for (let i = 0; i < 480; i++) rect(8 + ((i * 731) % 640), 8 + ((i * 239) % 232), 4, 1, '#f3e6cf');
}
