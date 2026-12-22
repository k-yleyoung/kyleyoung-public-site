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

/** Edge-Mar Dairy wall on North Locust (2172): the old street under dark elms, brick fronts and red awnings, the grey
 *  columned bank at the west end and the white delivery truck parked before it. Drawn 33 m wide by 5.6 m high. */
export function dairyStreet(c, w, h) {
  const { rect, poly, disk, line } = tools(c, w, h, 990, 168);
  const sky = c.createLinearGradient(0, 0, 0, 120); sky.addColorStop(0, '#7f9fc4'); sky.addColorStop(1, '#c9d5de');
  c.fillStyle = sky; c.fillRect(0, 0, 990, 168);
  for (const [x, y, r] of [[35, 26, 24], [70, 32, 18], [800, 22, 22], [826, 30, 18], [778, 32, 16]]) disk(x, y, r, '#e6eaec', r * .5);
  // Brick blocks across the street, their awnings and dark shop windows.
  for (const [x, y, a, col] of [[95, 52, 110, '#8d4438'], [205, 62, 130, '#6f3a33'], [335, 58, 150, '#7f4036'], [485, 64, 120, '#5f3530'], [735, 46, 95, '#a8483a']]) {
    rect(x, y, a, 88, col); rect(x, y, a, 4, '#c6a08d');
    for (let i = x + 10; i < x + a - 10; i += 20) { rect(i, y + 13, 9, 17, '#2d333a'); rect(i, y + 12, 9, 2, '#c9b7a6'); rect(i - 3, y + 56, 15, 24, '#232a30'); }
    poly('#b9402f', [x + 4, y + 42], [x + a - 4, y + 42], [x + a + 3, y + 54], [x - 3, y + 54]);
  }
  // Lawn and road, then the elms, light through their leaves.
  rect(0, 126, 990, 42, '#6f8a52'); poly('#8f9a96', [560, 140], [990, 128], [990, 168], [470, 168]);
  for (const [x, y, r] of [[190, 58, 46], [245, 44, 40], [420, 46, 60], [500, 38, 62], [580, 42, 60], [645, 50, 52], [690, 42, 40], [850, 78, 24]]) {
    disk(x, y, r, '#34423a', r * .86);
    for (let i = 0; i < 260; i++) {
      const t = i * 2.4 + ((i * 53) % 17) * .11, k = Math.sqrt(((i * 37) % 260) / 260) * r * (1 + ((i * 29) % 13) * .014);
      disk(x + Math.cos(t) * k, y + Math.sin(t) * k * .86, 2 + (i % 3), ['#4b5f4c', '#2a372f', '#58694f', '#3a4b40'][(i * 7) % 4], 1.4 + (i % 2));
    }
  }
  for (const x of [240, 430, 520, 612, 672]) poly('#3b352f', [x - 5, 78], [x + 5, 78], [x + 8, 142], [x - 8, 142]);
  // Street lamps in the park.
  for (const x of [330, 560, 742, 852]) { rect(x - 1.5, 58, 3, 84, '#a9b3b6'); disk(x, 53, 4.5, '#eef1ec', 8); }
  // Grey bank front with columns, tall windows and steps.
  rect(872, 0, 118, 146, '#b7bcc0'); rect(872, 0, 118, 9, '#8b9297'); rect(872, 50, 118, 7, '#d6dadb');
  for (const x of [882, 924, 962]) { rect(x, 14, 15, 30, '#4b535b'); rect(x, 70, 15, 52, '#3b434b'); }
  for (const x of [906, 947, 982]) { rect(x, 9, 9, 132, '#dfe3e4'); rect(x + 6, 9, 3, 132, '#8f979c'); }
  for (let i = 0; i < 4; i++) rect(884 - i * 3, 134 + i * 4, 106 + i * 3, 4, i % 2 ? '#c8cdce' : '#a5abae');
  // The dairy truck: white body, red band, dark wheels, the driver at the open side.
  poly('#6b7476', [798, 156], [980, 156], [990, 164], [788, 164]);
  poly('#f3f2ea', [800, 80], [806, 74], [906, 74], [920, 84], [920, 148], [800, 148]); rect(800, 84, 120, 2, '#c5c8c4');
  poly('#e9e9e1', [920, 106], [956, 112], [968, 122], [968, 148], [920, 148]); rect(884, 88, 18, 30, '#59666c'); rect(904, 88, 13, 58, '#7e898c');
  rect(800, 122, 82, 7, '#9e2f28'); rect(920, 126, 40, 5, '#9e2f28');
  c.textAlign = 'center'; c.fillStyle = '#3b2c2a'; c.font = 'italic bold 15px Georgia, serif'; c.fillText('Edge-Mar', 841, 97);
  c.font = 'bold 8px Georgia, serif'; c.fillText('DAIRY', 843, 112); c.fillStyle = '#f7f1e2'; c.font = 'bold 5px Arial'; c.fillText('GRADE A PASTEURIZED', 841, 126);
  for (const x of [826, 950]) { disk(x, 149, 14, '#23272a'); disk(x, 149, 8, '#a9b0b2'); disk(x, 149, 3, '#4c5254'); }
  disk(898, 97, 4, '#c79f83'); rect(893, 101, 10, 20, '#eceee8'); rect(894, 121, 8, 25, '#48505c');
  // The pale stone wall that runs down from the park to the kerb.
  poly('#d5cfbf', [0, 130], [470, 136], [700, 160], [700, 168], [0, 168]);
  for (let i = 0; i < 90; i++) line((i * 71) % 640, 142 + ((i * 13) % 24), ((i * 71) % 640) + 12, 142 + ((i * 13) % 24), 1, '#b3ab99');
}

/** Milbank Mills street scene on the brick wall beside the plaza (5073, 5822): storm clouds over the white mill, a brown and
 *  a yellow barn, white sheds, wagons in the yard and a green strip in front. Drawn 15.1 m wide by 5.9 m high. */
export function milbank(c, w, h) {
  const { rect, poly, disk, line, text } = tools(c, w, h, 1000, 390);
  const day = c.createLinearGradient?.(0, 0, 0, 260);
  if (day?.addColorStop) { day.addColorStop(0, '#5f7fae'); day.addColorStop(0.55, '#5b82c0'); day.addColorStop(1, '#a9bfd8'); }
  c.fillStyle = day?.addColorStop ? day : '#5f82b8'; c.fillRect(0, 0, 1000, 390);
  // Rolling banks of cloud: slate undersides with white crests.
  for (const [y, k, dark, pale] of [[26, 0, '#5d6573', '#8b95a3'], [62, 1.7, '#4e5663', '#eef0f1'], [108, 3.1, '#6a7484', '#f3f4f3']])
    for (let i = 0; i < 26; i++) {
      const x = i * 42 - 20, r = 17 + 8 * Math.sin(i * 1.9 + k), t = y + 11 * Math.sin(i * 0.55 + k);
      if (y > 100 && i > 5 && i < 19) continue;
      disk(x, t, r * 1.9, pale, r * 0.72); disk(x + 8, t + 9, r * 1.8, dark, r * 0.6);
    }
  // Far trees and the brown house at the left end.
  for (let i = 0; i < 34; i++) disk(i * 31, 236 + 7 * Math.sin(i * 2.3), 21, i % 2 ? '#4f6250' : '#5f7159', 17 + 6 * Math.sin(i));
  rect(128, 178, 90, 82, '#8a5a47'); poly('#6b463b', [118, 180], [150, 142], [200, 142], [228, 180]); rect(196, 120, 14, 40, '#9a5a45');
  for (const x of [142, 170, 196]) { rect(x, 192, 11, 20, '#39404a'); rect(x, 226, 11, 20, '#39404a'); }
  rect(218, 196, 122, 66, '#b7b9b8'); poly('#6d5a4e', [212, 198], [240, 166], [330, 166], [346, 198]); rect(212, 246, 132, 5, '#8d8f90');
  // The mill: long wing with the name, tall gabled tower, brick chimney.
  rect(352, 160, 124, 116, '#d9dcda'); poly('#c4c8c8', [345, 162], [372, 126], [478, 126], [478, 162]); rect(428, 74, 12, 44, '#a55643');
  poly('#eef0ee', [474, 276], [474, 122], [522, 82], [572, 122], [572, 276]); line(468, 126, 522, 80, 5, '#6b625c'); line(522, 80, 578, 126, 5, '#6b625c');
  for (const x of [492, 516, 542]) rect(x, 134, 11, 28, '#5d6a78');
  rect(420, 138, 13, 22, '#5d6a78'); text(362, 200, 21, 'MILBANK MILLS', '#4b5a72', 110); text(376, 218, 10, 'FLOUR   MEAL   FEED', '#6a7687', 84); line(362, 224, 468, 224, 2, '#8b95a0');
  for (const x of [366, 396, 440]) rect(x, 240, 15, 36, '#59636d');
  poly('#f2f2ee', [540, 290], [540, 232], [590, 196], [640, 232], [640, 290]); poly('#7b6a5b', [484, 234], [536, 194], [592, 194], [540, 236]); rect(484, 234, 57, 56, '#d4d8d7'); rect(500, 246, 16, 40, '#4d5862'); rect(580, 238, 15, 22, '#6a7682');
  // Yellow barn with its white lean-to.
  poly('#d9a441', [672, 300], [672, 200], [716, 158], [762, 200], [762, 300]); line(666, 204, 716, 156, 5, '#6f5638'); line(716, 156, 768, 204, 5, '#6f5638'); rect(694, 240, 48, 60, '#5a4632');
  poly('#e9e7dc', [762, 300], [762, 200], [742, 172], [830, 172], [858, 206], [858, 300]); poly('#c9c6ba', [716, 157], [812, 157], [860, 206], [764, 206]); for (const x of [782, 812, 838]) disk(x, 288, 9, '#5f7a4b', 14);
  // Yard: pale sand, a green verge and a cream drive.
  rect(0, 276, 1000, 114, '#d8d3c4'); poly('#7fa287', [0, 306], [330, 322], [420, 352], [0, 366]); poly('#e8dfc4', [560, 300], [1000, 284], [1000, 390], [500, 390]); poly('#b9b7ae', [0, 366], [420, 352], [500, 390], [0, 390]);
  // Teams and loaded wagons before the mill, shapes only.
  for (const [x, y, s] of [[470, 330, 1], [560, 326, 0.9]]) {
    rect(x, y - 26 * s, 66 * s, 18 * s, '#8d7a66'); disk(x + 34 * s, y - 28 * s, 32 * s, '#c9a27a', 11 * s);
    for (const k of [12, 54]) { disk(x + k * s, y, 13 * s, '#4d463f'); disk(x + k * s, y, 9 * s, '#c5bfae'); }
    for (const k of [-20, -44]) { disk(x + k * s, y - 20 * s, 14 * s, '#5b4c42', 8 * s); line(x + (k - 9) * s, y - 18 * s, x + (k - 10) * s, y + 9 * s, 3, '#4a3d35'); line(x + (k + 8) * s, y - 18 * s, x + (k + 9) * s, y + 9 * s, 3, '#4a3d35'); line(x + (k - 12) * s, y - 24 * s, x + (k - 20) * s, y - 38 * s, 5, '#5b4c42'); }
  }
  for (let x = 640; x < 1000; x += 13) rect(x, 318, 3, 32, '#70675a'); rect(640, 324, 360, 3, '#70675a'); rect(640, 340, 360, 3, '#70675a');
  // Coarse brick joints show through the paint.
  for (let y = 0; y < 390; y += 9) rect(0, y, 1000, 1, 'rgba(60,50,48,.13)');
}
