// Original illustrations for the painted side walls of downtown. Draw directly into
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
const ink = '#28252a';

/** The painted wall of the Palace of Fashion (2174, 2177, 5920): old brickwork, a shop front with hats and gowns, a passage, and
 *  a popcorn wagon under a brick arch, with a painted gallery above. 18.36 m wide by 6.05 m high, 100 units to the metre. */
export function fashion(c, w, h) {
  const { rect, poly, disk, line, text } = tools(c, w, h, 1836, 605), Y = y => 605 - y * 100;
  const person = (u, y, s, coat, skirt, hat = coat) => {
    c.save(); c.translate(u * 100, Y(y)); c.scale(s * 1.55, s * 1.55);
    if (skirt) poly(coat, [-6, -58], [6, -58], [17, 0], [-17, 0]); else { rect(-9, -52, 8, 52, ink); rect(2, -52, 8, 52, ink); }
    poly(coat, [-12, -86], [12, -86], [15, -76], [9, -52], [-9, -52], [-15, -76]);
    for (const k of [-1, 1]) line(12 * k, -82, 17 * k, -54, 6, coat);
    disk(0, -95, 7, '#d9b392', 9); disk(0, -103, skirt ? 14 : 11, hat, 4); rect(-6, -109, 12, 7, hat); c.restore();
  };
  // Brickwork left of the shop, on the pier and round the arch: red, plum and slate bricks with pale joints.
  rect(0, Y(4.1), 1836, 410, '#b58a7c');
  for (let r = 0; r < 41; r++) for (let i = -1; i < 58; i++) { const x = i * 32 + (r % 2 ? 16 : 0); if (x > 915 && x < 1400) continue; rect(x, 195 + r * 10, 30, 8.4, ['#a5483a', '#8d3a31', '#b55644', '#3d3c4d', '#a04338'][Math.floor((Math.sin(r * 3 + i * 17) + 1) * 2.49)]); }
  // The painted canvas shade and window at the Webster Street corner.
  rect(12, Y(3.0), 176, 300, '#c9a46f'); rect(28, Y(2.9), 144, 250, '#3a3431'); poly('#7da7d9', [28, Y(2.45)], [172, Y(2.1)], [172, Y(1.75)], [28, Y(1.7)]);
  for (let i = 0; i < 9; i++) disk(36 + i * 16, Y(1.66), 11, '#2f3a33', 14 + 5 * Math.sin(i * 2)); rect(0, 565, 196, 40, '#6b4a3a');
  poly('#cdb58a', [0, Y(4.1)], [188, Y(4.1)], [222, Y(3.1)], [0, Y(3.1)]); for (let i = 0; i < 20; i++) rect(i * 11, Y(3.1), 6, 15, '#b39a70');
  // Shop front.
  rect(918, Y(4.1), 462, 410, '#40302b'); rect(918, Y(0.95), 440, 95, '#7b4a38'); for (let i = 0; i < 30; i++) rect(926 + i * 14, Y(0.85), 5, 60, '#94604a');
  rect(946, Y(2.95), 92, 200, '#8a6a4d'); rect(1196, Y(2.95), 98, 205, '#8a6a4d');
  for (const [x, a] of [[952, 80], [1202, 86]]) { rect(x, Y(2.88), a, 190, '#2b2d2f'); rect(x, Y(2.88), a, 62, '#7fa6d4'); for (let i = 0; i < 6; i++) disk(x + 8 + i * a / 6, Y(2.2), 11, '#27352f', 15 + 5 * Math.sin(i * 2)); }
  for (let i = 0; i < 6; i++) poly('#c5b9ac', [956 + i * 12, Y(2.2)], [963 + i * 12, Y(2.2)], [961 + i * 11, Y(1.0)], [953 + i * 11, Y(1.0)]);
  for (let i = 0; i < 9; i++) { const x = 1216 + (i % 3) * 27 + (i > 5 ? 6 : 0), y = Y(1.95 - Math.floor(i / 3) * 0.3); disk(x, y, 11, '#d7cfc0', 8); disk(x, y - 1, 6, '#4b4441', 4.5); }
  for (const x of [1060, 1112, 1162]) rect(x, Y(3.05), 10, 220, '#7a5138'); rect(1072, Y(2.9), 88, 205, '#28211f'); for (const x of [1078, 1122]) rect(x, Y(2.88), 34, 30, '#86aede');
  for (const x of [1084, 1124]) rect(x, Y(2.45), 26, 120, '#4d392f');
  // Tied-back curtains, scalloped shade and the green name board.
  for (const [x, k] of [[916, 1], [1342, -1]]) poly('#d6bfa0', [x, Y(3.15)], [x + k * 36, Y(3.15)], [x + k * 10, Y(1.9)], [x, Y(1.85)]);
  poly('#e2d8c0', [908, Y(3.12)], [1348, Y(3.12)], [1334, Y(3.4)], [922, Y(3.4)]); for (let i = 0; i < 24; i++) disk(918 + i * 18.4, Y(3.1), 9, '#e2d8c0', 7);
  rect(930, Y(4.06), 412, 66, '#8a4236'); rect(935, Y(4.02), 402, 58, '#1f4038');
  c.textAlign = 'center'; c.textBaseline = 'middle'; text(1026, Y(3.72), 50, 'PALACE', '#ece2ca', 166); text(1132, Y(3.76), 28, 'OF', '#ece2ca', 36); text(1244, Y(3.72), 50, 'FASHION', '#ece2ca', 178);
  person(10.68, 0.42, 0.82, '#7d5834', true); person(11.17, 0.42, 0.55, '#dcdcd6', true); person(11.5, 0.42, 0.8, '#71809a', true, '#9aa3b5'); person(8.7, 0.72, 0.74, '#5c3f34', false);
  rect(840, Y(0.72), 60, 22, '#8a6a4b'); for (const x of [770, 806]) { disk(x, Y(0.75), 21, '#6f4a35', 33); rect(x - 21, Y(0.97), 42, 4, '#3a302b'); rect(x - 21, Y(0.57), 42, 4, '#3a302b'); }
  // Passage beside the shop: a dark brick arch, ladder and tan name band.
  rect(1346, Y(3.3), 66, 290, '#5f3a31'); disk(1379, Y(3.0), 36, '#7a4b3d', 34); disk(1379, Y(2.98), 27, '#2c2423', 27); rect(1352, Y(2.95), 54, 95, '#2c2423');
  poly('#b58d5e', [1346, Y(2.36)], [1379, Y(2.5)], [1412, Y(2.36)], [1412, Y(2.24)], [1379, Y(2.38)], [1346, Y(2.24)]); line(1368, Y(2.1), 1406, Y(0.6), 4, '#8a6444'); for (let i = 0; i < 8; i++) line(1360 + i * 5, Y(1.9 - i * 0.17), 1384 + i * 4, Y(1.95 - i * 0.17), 2, '#8a6444');
  // Popcorn wagon in its arch.
  disk(1655, Y(2.2), 118, '#c56a52', 118); for (let i = 0; i <= 26; i++) { const t = Math.PI * i / 26; line(1655 - 98 * Math.cos(t), Y(2.2) - 98 * Math.sin(t), 1655 - 118 * Math.cos(t), Y(2.2) - 118 * Math.sin(t), 1.6, '#e3c8b8'); }
  disk(1655, Y(2.2), 98, '#26232a', 98); rect(1557, Y(2.2), 196, 222, '#26232a');
  poly('#b9b4ae', [1578, Y(2.62)], [1600, Y(2.72)], [1722, Y(2.72)], [1738, Y(2.6)], [1738, Y(2.52)], [1572, Y(2.5)]);
  for (let i = 0; i < 12; i++) poly(i % 2 ? '#efe8dc' : '#b03a30', [1574 + i * 8.6, Y(2.5)], [1582.6 + i * 8.6, Y(2.5)], [1580 + i * 8.6, Y(2.32)], [1571 + i * 8.6, Y(2.32)]);
  rect(1580, Y(2.36), 152, 142, '#8f3228'); rect(1690, Y(2.5), 44, 156, '#7a2a25'); for (const [x, y] of [[1590, 2.2], [1628, 2.2], [1662, 2.2], [1590, 1.72]]) rect(x, Y(y), 26, 34, '#3a2a2c');
  for (const x of [1592, 1632, 1664]) rect(x + 4, Y(2.15), 14, 24, '#cfd6d9'); rect(1636, Y(1.55), 44, 18, '#efe8dc'); text(1658, Y(1.46), 11, 'POPCORN', '#7a2a25', 40);
  for (const [x, r] of [[1650, 35], [1746, 30]]) { disk(x, Y(1.05), r, x > 1700 ? '#3c3030' : '#c9a548'); disk(x, Y(1.05), r - 5, '#2b2626'); for (let i = 0; i < 12; i++) line(x, Y(1.05), x + (r - 3) * Math.cos(i * Math.PI / 6), Y(1.05) - (r - 3) * Math.sin(i * Math.PI / 6), 2.6, x > 1700 ? '#5a4643' : '#d8b65c'); }
  person(15.62, 0.45, 0.7, '#d9d2c4', true); person(17.3, 0.35, 0.62, '#9a9690', false, '#cbb58d');
  // Grey stone course, the painted gallery rail and the people on it.
  rect(0, Y(4.4), 1836, 32, '#4f4a50'); rect(0, Y(4.44), 1836, 6, '#8d878a'); rect(0, Y(5.02), 1836, 4, '#b8968f'); for (let i = 0; i < 108; i++) rect(i * 17, Y(5.02), 3, 60, '#b8968f');
  person(1.55, 4.42, 0.88, '#cdb99a', false, '#8d6b52'); person(6.0, 4.42, 0.88, '#dcd6c8', false, '#b5ada0'); person(9.4, 4.42, 0.88, '#4c5160', true, '#33363f'); person(9.75, 4.42, 0.8, '#3a3538', true, '#c9c3bd'); person(14.25, 4.32, 0.55, '#5c7394', false, '#b08c5a');
  rect(655, Y(5.85), 80, 46, '#2b4a42'); text(695, Y(5.62), 26, 'Rooms', '#d8d4c4', 70);
}

/** Milwaukee Road wall on Locust (2179, 5874): a grey wood-burning engine with its flared stack, a red baggage car and a pole in
 *  a red painted frame. 9.15 m wide by 3.75 m high. The stack rises over the frame. */
export function locomotive(c, w, h) {
  const { rect, poly, disk, line } = tools(c, w, h, 915, 405), g0 = '#4d5157', g1 = '#74797f', g2 = '#a3a8ac', g3 = '#d2d5d6';
  rect(0, 30, 915, 375, '#a8483c'); rect(7, 37, 901, 361, '#c9dcea');
  for (const [x, y, r] of [[90, 72, 70], [330, 60, 80], [560, 66, 95], [760, 58, 60]]) disk(x, y, r, '#eef2f3', 16);
  for (let i = 0; i < 34; i++) disk(8 + i * 27, 142 + 5 * Math.sin(i * 2.1), 15, i % 3 ? '#4f6766' : '#5f7468', 17 + 6 * Math.sin(i)); rect(7, 150, 901, 40, '#8fa07a'); rect(7, 176, 901, 222, '#d6c3a4');
  rect(7, 178, 170, 16, '#9db08b'); poly('#c4ab88', [7, 300], [560, 236], [700, 214], [908, 206], [908, 232], [240, 398], [7, 398]);
  // Red car behind the tender and the shed at the right.
  poly('#b1432f', [560, 100], [600, 86], [770, 94], [770, 190], [560, 208]); poly('#8f3325', [560, 100], [600, 86], [770, 94], [770, 104], [560, 112]); for (let i = 0; i < 12; i++) line(572 + i * 17, 112, 572 + i * 17, 200, 1, '#93392a');
  rect(772, 122, 36, 62, '#c9b172'); for (const x of [640, 672, 728, 752]) disk(x, 212, 13, g0);
  // Tender and cab.
  poly(g1, [470, 104], [560, 108], [560, 214], [470, 232]); poly(g2, [440, 78], [500, 84], [500, 96], [440, 92]); rect(446, 92, 46, 60, g0); rect(452, 98, 14, 26, g3); rect(474, 100, 12, 22, g3); for (const x of [508, 540]) { disk(x, 226, 18, g0); disk(x, 226, 11, g2); }
  // Boiler, domes, bands and running board.
  poly(g1, [222, 88], [445, 98], [445, 176], [222, 206]); poly(g2, [222, 92], [445, 101], [445, 122], [222, 122]); poly(g3, [222, 97], [445, 105], [445, 111], [222, 107]);
  for (const x of [262, 306, 352, 400]) rect(x, 92, 4, 104, g0); for (const [x, a] of [[300, 40], [372, 34]]) { rect(x - a / 2, 58, a, 40, g2); disk(x, 58, a / 2, g3, 11); rect(x - a / 2 - 3, 90, a + 6, 7, g0); }
  rect(338, 66, 10, 28, g0); disk(343, 62, 8, g2, 7); line(222, 178, 450, 160, 5, g0); line(222, 150, 446, 140, 2, g3);
  // Smokebox front, lamp and the flared stack.
  disk(214, 142, 62, g0, 70); disk(204, 142, 52, g1, 60); disk(202, 142, 36, g2, 43); disk(201, 142, 26, g1, 32); disk(201, 142, 6, g3); for (let i = 0; i < 12; i++) disk(203 + 46 * Math.cos(i * 0.5236), 142 + 54 * Math.sin(i * 0.5236), 2.4, g3);
  rect(212, 34, 26, 52, g0); poly(g1, [194, 4], [256, 4], [238, 44], [212, 44]); rect(190, 0, 70, 7, g2); poly(g3, [200, 7], [214, 7], [220, 42], [215, 42]); rect(176, 46, 28, 30, g1); disk(188, 60, 11, '#eef0ec'); line(190, 90, 190, 76, 4, g0);
  // Pilot, pony wheels, drivers and their rods.
  poly(g0, [136, 218], [232, 200], [252, 286], [88, 306]); for (let i = 0; i < 9; i++) line(150 + i * 10, 218 - i * 1.6, 98 + i * 18, 304 - i * 2, 3.4, g2); rect(128, 204, 118, 14, g1);
  for (const [x, y, r] of [[270, 272, 30], [312, 266, 28], [372, 222, 52], [444, 214, 48]]) { disk(x, y, r, g0); disk(x, y, r * 0.84, '#c0ae92'); for (let i = 0; i < 12; i++) line(x, y, x + r * 0.88 * Math.cos(i * Math.PI / 6), y + r * 0.88 * Math.sin(i * Math.PI / 6), 3, g2); disk(x, y, r * 0.2, g1); }
  line(296, 236, 452, 220, 7, g3); rect(262, 208, 58, 30, g1); rect(266, 212, 50, 8, g2); line(88, 310, 560, 246, 5, g0); line(100, 326, 640, 246, 4, g1);
  // Telegraph pole, scrub and sand.
  rect(818, 44, 5, 216, '#6a5a4c'); rect(804, 58, 34, 4, '#6a5a4c'); for (const [x, y, r] of [[800, 302, 36], [860, 350, 30], [612, 330, 20]]) { disk(x, y, r, '#7d8a80', r * 0.28); disk(x + 6, y - 5, r * 0.6, '#9aa595', r * 0.2); }
  // The coarse blocks show through the paint.
  for (let y = 44; y < 398; y += 17) { rect(7, y, 901, 1.6, 'rgba(70,60,52,.16)'); for (let i = 0; i < 24; i++) rect(12 + i * 38 + (y % 2) * 19, y, 1.6, 17, 'rgba(70,60,52,.13)'); }
}

/** North wall of Krystal's (5873, 2182): the depot about 1910 with its tower, an open trolley under the trees, a green touring car
 *  and a red one. The last 5 m at the back hide behind the next shop and are a plain continuation. 15.8 m wide by 9.7 m high. */
export function trolleyDepot(c, w, h) {
  const { rect, poly, disk, line } = tools(c, w, h, 948, 582), X = u => u * 60, Y = y => 582 - y * 60;
  const day = c.createLinearGradient?.(0, 0, 0, 300); if (day?.addColorStop) { day.addColorStop(0, '#5c8fdc'); day.addColorStop(1, '#a9cdf2'); }
  c.fillStyle = day?.addColorStop ? day : '#6b9ce0'; c.fillRect(0, 0, 948, 582);
  for (const [u, y, a] of [[2.8, 8.55, 2.4], [8.4, 8.5, 1.5], [10.6, 8.7, 1], [2.6, 7.2, 1.9], [8.6, 7.25, 2.6], [12.8, 7.6, 1.8], [4.4, 6.75, 1.6], [13.6, 8.8, 1.4]]) for (let i = 0; i < 9; i++) { const x = X(u - a + (a * 2 * i) / 8), t = Y(y) + 5 * Math.sin(i * 1.9 + u); disk(x, t, 21, '#e6eefa', 8 + 5 * Math.sin(i * 0.4)); disk(x + 7, t + 8, 22, '#7484a6', 6); }
  // Crowns are solid masses first, then small leaves scattered without a visible spiral.
  const tree = (u, y, r, tones, n = 150) => {
    const R = r * 60, noise = i => { const v = Math.sin(i * 127.1 + u * 311.7 + y * 74.7) * 43758.5; return v - Math.floor(v); };
    for (let i = 0; i < 11; i++) { const t = (i * Math.PI * 2) / 10, k = i === 10 ? 0 : R * (0.45 + 0.18 * noise(i)); disk(X(u) + Math.cos(t) * k, Y(y) + Math.sin(t) * k * 0.85, R * 0.5, tones[i % 2 ? 2 : 0], R * 0.44); }
    for (let i = 0; i < n * 2; i++) { const t = noise(i + 20) * Math.PI * 2, k = Math.sqrt(noise(i + 900)) * R * 1.08; disk(X(u) + Math.cos(t) * k, Y(y) + Math.sin(t) * k * 0.85, 3 + 2.5 * noise(i + 50), tones[Math.floor(noise(i + 400) * tones.length)], 2.4 + 1.6 * noise(i + 70)); }
  };
  rect(X(4.42), Y(6.3), 6, 90, '#5d4a3c'); tree(4.45, 6.35, 0.95, ['#8a7a3f', '#6d6236', '#a4854a', '#5d6a3c']); tree(6.6, 6.6, 0.95, ['#2f8f5f', '#48ab74', '#256f50', '#6cc08c']); tree(13.6, 6.2, 1.3, ['#2f8f5f', '#48ab74', '#256f50', '#5f9a5a']);
  // Depot: dark red hip roof, gold tower on a white pediment, lit windows in a grey wall over a tan platform.
  poly('#8f98a8', [X(3.2), Y(5.2)], [X(15.8), Y(5.2)], [X(15.8), Y(3.8)], [X(4.2), Y(3.8)]); poly('#6b2f30', [X(2.6), Y(5.2)], [X(5.0), Y(5.9)], [X(14.6), Y(5.9)], [X(15.8), Y(5.35)], [X(15.8), Y(5.12)]); rect(X(3.2), Y(5.16), X(12.6), 9, '#3d3644');
  poly('#c4793c', [X(8.28), Y(6.2)], [X(8.35), Y(7.3)], [X(8.5), Y(7.6)], [X(8.65), Y(7.3)], [X(8.72), Y(6.2)]); disk(X(8.05), Y(6.25), 20, '#a13a30', 30); disk(X(8.95), Y(6.25), 20, '#a13a30', 30); rect(X(8.36), Y(7.1), 17, 50, '#d99a4c'); poly('#dfe2e4', [X(7.55), Y(5.6)], [X(7.7), Y(5.95)], [X(8.5), Y(6.25)], [X(9.3), Y(5.95)], [X(9.45), Y(5.6)]); disk(X(8.5), Y(5.8), 11, '#aeb6be', 8);
  for (const u of [4.62, 4.92, 5.22, 6.7, 7.0, 7.3, 7.68, 8.02, 8.4, 8.72, 9.05, 9.4, 9.75, 10.6, 10.95, 11.3, 12.2, 12.55, 12.9, 13.7, 14.05, 14.4]) for (const y of [5.05, 4.62]) rect(X(u), Y(y), 14, 22, '#ecd592');
  poly('#d9c39c', [X(3.6), Y(3.8)], [X(15.8), Y(3.8)], [X(15.8), Y(0.3)], [X(3.6), Y(0.3)]); for (let i = 0; i < 26; i++) line(X(6.3 + (i * 1.7) % 9), Y(3.5 - (i * 0.37) % 3), X(7.1 + (i * 1.7) % 9), Y(3.5 - (i * 0.37) % 3), 2, '#b99f78');
  // Yellow coach at the left, the open grey trolley with its riders, the step and the rails.
  rect(0, Y(4.75), X(1.7), 14, '#7f8f8c'); rect(0, Y(4.55), X(1.7), 46, '#c9c98a'); for (let i = 0; i < 6; i++) rect(6 + i * 16, Y(4.45), 10, 18, '#5f7466'); rect(0, Y(3.8), X(1.6), 40, '#7b4c39');
  poly('#aab4bd', [X(1.1), Y(4.75)], [X(1.6), Y(5.0)], [X(4.2), Y(5.0)], [X(4.85), Y(4.6)], [X(4.85), Y(4.48)], [X(1.1), Y(4.62)]); rect(X(1.45), Y(4.62), X(2.95), 60, '#39404b'); for (const u of [1.45, 2.05, 2.7, 3.4, 3.95, 4.3]) rect(X(u), Y(4.65), 5, 110, '#8b97a3');
  poly('#8794a1', [X(1.35), Y(3.7)], [X(4.0), Y(3.7)], [X(4.0), Y(2.75)], [X(1.5), Y(2.8)]); for (let i = 0; i < 15; i++) rect(X(1.5 + i * 0.165), Y(3.65), 2, 48, '#6b7783'); rect(X(1.5), Y(2.8), X(2.9), 7, '#454b52');
  for (const [u, y, col] of [[2.45, 4.1, '#c9b7a0'], [3.25, 4.2, '#eceae2'], [4.3, 4.05, '#c98f86']]) { rect(X(u) - 7, Y(y), 14, 26, col); disk(X(u), Y(y) - 7, 6, '#c9a184', 7); disk(X(u), Y(y) - 13, 10, col, 3); }
  // Lawn, brick walk and the dark street.
  poly('#1f7a4b', [0, Y(3.05)], [X(1.4), Y(3.0)], [X(3.5), Y(2.65)], [X(4.0), Y(2.2)], [X(3.0), Y(1.75)], [0, Y(0.75)]); tree(1.4, 1.7, 1.1, ['#1b6440', '#2a8f58', '#175236'], 70); poly('#b3622f', [0, Y(0.75)], [X(3.0), Y(1.75)], [X(4.4), Y(1.9)], [X(4.4), Y(0.35)], [0, Y(0.3)]); line(0, Y(0.77), X(3.0), Y(1.77), 4, '#dcd3b2'); for (let i = 0; i < 40; i++) rect(X((i * 0.77) % 4), Y(0.35 + ((i * 0.23) % 0.9)), 13, 4, i % 2 ? '#8d4a28' : '#cf8a4e');
  // The green touring car, nose to the street, and the red one with a tan top.
  poly('#24443f', [X(4.4), Y(3.35)], [X(6.4), Y(3.45)], [X(6.4), Y(2.0)], [X(5.2), Y(1.3)], [X(4.2), Y(1.6)]); rect(X(4.45), Y(3.45), 82, 62, '#cfd3c9'); rect(X(4.52), Y(3.38), 72, 50, '#5a6a70'); poly('#33504b', [X(3.7), Y(2.3)], [X(5.0), Y(2.45)], [X(5.0), Y(0.95)], [X(3.8), Y(0.95)]); for (let i = 0; i < 12; i++) rect(X(4.08), Y(2.15) + i * 6, 50, 2.4, '#9aa6a8');
  for (const u of [3.75, 5.2]) disk(X(u), Y(1.95), 11, '#d6dadb'); for (const [u, y, rx, ry] of [[3.42, 1.15, 17, 44], [5.45, 1.1, 16, 42], [6.45, 2.0, 15, 26]]) { disk(X(u), Y(y), rx, '#20242a', ry); disk(X(u), Y(y), rx * 0.6, '#b9ad8e', ry * 0.72); line(X(u), Y(y) - ry * 0.7, X(u), Y(y) + ry * 0.7, 3, '#4c4638'); }
  poly('#dcb58f', [X(8.6), Y(3.75)], [X(9.8), Y(4.7)], [X(11.4), Y(4.6)], [X(11.4), Y(3.6)]); poly('#5c2f30', [X(8.0), Y(3.05)], [X(9.0), Y(3.55)], [X(11.4), Y(3.55)], [X(11.4), Y(2.4)], [X(8.0), Y(2.4)]); for (const u of [8.1, 9.4, 10.9]) { disk(X(u), Y(2.35), 24, '#2a2a30', 28); disk(X(u), Y(2.35), 17, '#a9b2bf', 20); disk(X(u), Y(2.35), 5, '#2a2a30'); }
  rect(0, Y(0.32), 948, 24, '#343a46'); for (let i = 0; i < 40; i++) rect((i * 71) % 940, Y(0.26) + (i % 3) * 5, 16, 1.6, '#566072');
  // Leaves hanging over the left edge.
  for (const [u, y, r] of [[0.9, 9.2, 1.0], [1.9, 9.0, 0.9], [0.8, 7.9, 0.9], [1.9, 7.4, 0.8], [0.7, 6.4, 0.8], [2.3, 5.8, 0.75], [1.2, 5.7, 0.7]]) tree(u, y, r, ['#2f9a63', '#55b985', '#277a52', '#a5844c'], 60);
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

// Block letters as outlines in a unit square, so that the wall reads the same on every device.
const ROUND = (from, to, r, n) => Array.from({ length: n + 1 }, (_, i) => { const t = from + (to - from) * i / n; return [.5 + r * Math.cos(t), .5 + r * Math.sin(t)]; });
const BLOCK = {
  C: [...ROUND(-.72, -5.56, .5, 14), ...ROUND(-5.4, -.88, .2, 12)],
  H: [[0, 0], [.36, 0], [.36, .35], [.64, .35], [.64, 0], [1, 0], [1, 1], [.64, 1], [.64, .64], [.36, .64], [.36, 1], [0, 1]],
  I: [[0, 0], [1, 0], [1, 1], [0, 1]],
  L: [[0, 0], [.45, 0], [.45, .72], [1, .72], [1, 1], [0, 1]],
  O: ROUND(0, Math.PI * 2, .5, 18),
  T: [[0, 0], [1, 0], [1, .28], [.69, .28], [.69, 1], [.31, 1], [.31, .28], [0, .28]],
  E: [[0, 0], [1, 0], [1, .24], [.42, .24], [.42, .39], [.9, .39], [.9, .61], [.42, .61], [.42, .76], [1, .76], [1, 1], [0, 1]],
};

/** "Greetings from Chillicothe, Missouri" on the Community Press wall (6083, Jun 2026): big postcard letters filled with scenes, on teal.
 *  The word hangs 85 units out over the bare wall at its left end. */
export function greetings(c, w, h) {
  const { rect, poly } = tools(c, w, h, 1845, 400);
  rect(85, 0, 1760, 400, '#2f8d75');
  for (let i = 0; i < 16; i++) poly(i % 3 ? '#3f9c84' : '#25796a', [85 + i * 112, 400], [150 + i * 112, 400], [Math.min(1845, 330 + i * 112), 0], [Math.min(1845, 290 + i * 112), 0]);
  // letter, left, width, top, bottom, and the bands of its scene from the top down
  const word = [
    ['C', 6, 240, 46, 372, ['#26275c', '#3b3a86', '#c06a34', '#a4522c', '#e0a24e']], ['H', 250, 232, 48, 318, ['#cfd9de', '#7f9fb4', '#22262b', '#e9e7de', '#30343a', '#c9c4b4']],
    ['I', 497, 78, 54, 306, ['#e8e4d6', '#8fa9b5', '#53606a']], ['L', 590, 138, 57, 298, ['#7fb2cf', '#c8b48e', '#8c5b41', '#e6d9b8']], ['L', 742, 142, 59, 292, ['#cfd3cf', '#6d8fa6', '#3a4a57', '#b9a27c']],
    ['I', 898, 72, 60, 284, ['#9fc2d4', '#a8412f', '#54321f']], ['C', 984, 158, 61, 278, ['#c23a55', '#7c2a4c', '#dd8d8a', '#4a2036']], ['O', 1156, 164, 70, 266, ['#5f8fbf', '#d9d4c4', '#b2352d', '#5a3a2a']],
    ['T', 1332, 122, 74, 256, ['#e7dfcb', '#4f7f9c', '#33505f']], ['H', 1466, 126, 78, 252, ['#d8b25a', '#7f9a4c', '#41602f']], ['E', 1606, 126, 80, 250, ['#7fb0d8', '#e4e2da', '#8b4a35']],
  ];
  const place = ([k, x, a, t, b], dx = 0, dy = 0) => BLOCK[k].map(([u, v]) => [x + u * a + dx, t + v * (b - t) + dy]);
  const outline = (pts, colour, width) => { c.beginPath(); c.moveTo(...pts[0]); for (const p of pts.slice(1)) c.lineTo(...p); c.closePath(); c.lineJoin = 'round'; c.strokeStyle = colour; c.lineWidth = width; c.stroke(); };
  for (const l of word) for (let k = 26; k > 0; k -= 2) poly('#d8692c', ...place(l, k * .5, k + 6));
  for (const l of word) for (let k = 24; k > 0; k -= 2) poly('#23262f', ...place(l, k, k * .35));
  for (const l of word) {
    const [k, x, a, t, b, bands] = l, pts = place(l), fill = c.createLinearGradient?.(0, t, x * 0, b);
    if (fill?.addColorStop) bands.forEach((colour, i) => { fill.addColorStop(i / bands.length, colour); fill.addColorStop((i + .92) / bands.length, colour); });
    outline(pts, '#f3f1ea', 13); poly(fill?.addColorStop ? fill : bands[1], ...pts);
    if (k === 'O') { const eye = BLOCK.O.map(([u, v]) => [x + a * (.5 + (u - .5) * .4), t + (b - t) * (.5 + (v - .5) * .4)]); poly('#2f8d75', ...eye); outline(eye, '#f3f1ea', 7); }
    outline(pts, '#2a2d3a', 3);
  }
  // Barn and stars in the first letter, the striped walk in the H.
  poly('#8f4327', [30, 330], [30, 235], [62, 200], [94, 235], [94, 330]); for (const [x, y] of [[70, 110], [120, 80], [168, 92], [52, 160]]) rect(x, y, 6, 6, '#f2e9b8');
  for (let i = 0; i < 5; i++) poly('#f0eee6', [345, 160 + i * 20], [390, 150 + i * 20], [390, 158 + i * 20], [345, 168 + i * 20]);
  const script = (s, x, y, size, width, font) => { c.font = `${font} ${size}px Georgia, serif`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.strokeStyle = '#1f3f3a'; c.lineWidth = 7; c.strokeText?.(s, x, y, width); c.fillStyle = '#e2722f'; c.fillText(s, x, y, width); };
  script('Greetings from', 1235, 56, 62, 480, 'italic 700'); script('Missouri', 1140, 378, 78, 420, '900');
}

/** The painted front of Community Press on Washington Street (6216, 6083): blue lettering over streaks of paint running up from the walk. */
export function pressFront(c, w, h) {
  const { poly, disk, text } = tools(c, w, h, 1440, 620);
  const streaks = [[40, 330, 150, '#3f63b8'], [120, 250, 130, '#6fa8e0'], [215, 190, 170, '#2c3f8c'], [330, 300, 120, '#7a4fa8'], [420, 210, 150, '#4f86d0'], [540, 270, 190, '#86bdf0'], [700, 230, 150, '#3a55a8'],
    [820, 330, 140, '#8a3f8f'], [920, 220, 130, '#b03f79'], [1020, 290, 150, '#6a3f92'], [1130, 240, 130, '#c2477f'], [1230, 350, 150, '#5a3f86']];
  for (const [x, top, a, colour] of streaks) poly(colour, [x, 620], [x + a * .1, top + 60], [x + a * .42, top], [x + a * .6, top + 40], [x + a * .9, top + 90], [x + a, 620]);
  poly('#5b8fe0', [430, 620], [560, 430], [690, 330], [720, 345], [650, 470], [640, 620]); poly('#a9d3f6', [500, 620], [600, 470], [680, 380], [640, 500], [590, 620]);
  for (const [x, y, r, colour] of [[180, 300, 13, '#e09a3c'], [390, 260, 10, '#e4c24a'], [780, 280, 14, '#d9623c'], [980, 250, 9, '#e09a3c'], [1180, 300, 12, '#d9623c']]) disk(x, y, r, colour);
  disk(150, 95, 78, '#2a4f9c'); disk(150, 95, 60, '#e4cba6'); text(98, 122, 78, 'CP', '#2a4f9c', 104);
  text(262, 128, 104, 'Community Press', '#1f3a78', 950); text(256, 122, 104, 'Community Press', '#4f7fd0', 950);
}

const crown = (disk, u, v, a, b, colours) => { for (let i = 0; i < 26; i++) { const t = i * 2.4, r = Math.sqrt((i + .5) / 26); disk(u + a * r * Math.cos(t), v + b * r * Math.sin(t), a * .3, colours[i % colours.length], b * .27); } };
const arched = ({ rect, disk }, x, y, w, h, frame, pane) => { disk(x + w / 2, y + w / 2, w * .62, frame); rect(x - w * .12, y + w / 2, w * 1.24, h - w / 2 + 6, frame); disk(x + w / 2, y + w / 2, w * .44, pane); rect(x + w * .06, y + w / 2, w * .88, h - w / 2, pane); };

/** Downtown as a street scene on the Cultural Corner's south wall (0419, Jun 2026): theatre, gazebo, brick fronts, a white tent under a
 *  great tree and the ART sign at the Locust Street corner. 34.1 m wide by 5.55 m high, 100 units to the metre. */
export function downtownRow(c, w, h) {
  const t = tools(c, w, h, 3410, 555), { rect, poly, disk, line, text } = t, U = u => u * 100 + 160, Y = y => 555 - y * 100, brick = '#9a5548', deep = '#7f4238', glass = '#4d5560', cream = '#ddd6c8';
  const block = (u, v, y0, y1, colour) => rect(U(u), Y(y1), (v - u) * 100, (y1 - y0) * 100, colour), shape = (colour, ...p) => poly(colour, ...p.map(([u, y]) => [U(u), Y(y)]));
  const courses = (u, v, y0, y1) => { for (let y = y0; y < y1; y += .16) line(U(u), Y(y), U(v), Y(y), 1.2, '#b0705f'); };
  rect(0, 0, 3410, 555, '#bcd0dd'); block(-1.6, 32.5, 0, 1.5, '#8f9fa4');
  // Red corner building and the theatre with its orange fins.
  block(-1.6, 0, 1, 5.55, brick); courses(-1.6, 0, 1, 5.5); for (const u of [-1.2, -.6]) for (const y of [4, 2.5]) arched(t, U(u), Y(y + .9), 38, 90, '#c98a78', glass);
  block(0, 2, 1.4, 4.6, '#c8bcae'); shape('#d8c3a2', [1.9, 1.4], [1.9, 4.3], [2.4, 4.5], [4.3, 4.3], [4.3, 1.4]); for (const [u, y] of [[2.3, 4.6], [2.65, 4.8], [3, 4.9], [3.35, 4.8], [3.7, 4.6]]) block(u, u + .28, 2.9, y, '#e9a873'); block(3.05, 3.2, 2.9, 5, '#5f86b8');
  block(1.9, 3.9, 2.2, 2.85, '#eceae2'); for (const y of [2.4, 2.62]) block(2.1, 3.7, y, y + .07, '#8b8f93'); block(0, 4.3, 1.3, 2.1, '#7d6f68');
  // Brickwork, tree and gazebo in the park.
  block(5, 9.9, 1.2, 4.6, '#a9655a'); courses(5, 9.9, 1.3, 4.5); crown(disk, U(5.4), Y(4.6), 250, 95, ['#7f9d88', '#93ae97', '#6b8c79', '#a5bba5']);
  shape('#59636e', [5.4, 3.2], [7.5, 4.35], [9.75, 3.15], [9.5, 2.95], [5.7, 2.95]); shape('#6f7a85', [7.5, 4.35], [8.2, 3.05], [6.8, 3.05]); block(5.75, 9.55, 2.8, 2.98, '#f1f1ee');
  for (const u of [5.8, 6.6, 7.5, 8.4, 9.35]) block(u, u + .13, 1, 2.9, '#f3f3f0'); for (const u of [5.95, 6.75, 7.65, 8.55]) { c.strokeStyle = '#f3f3f0'; c.lineWidth = 9; c.beginPath(); c.arc(U(u + .37), Y(2.35), 40, Math.PI, 0); c.stroke(); } for (let u = 5.9; u < 9.4; u += .14) line(U(u), Y(1.65), U(u), Y(1.05), 3, '#f3f3f0'); block(5.8, 9.45, 1.62, 1.7, '#f3f3f0');
  // Two-storey front with the red sign, tall sashes and blue awnings; its long side runs off to the right.
  block(9.7, 14.15, .9, 5.55, brick); courses(9.7, 14.15, 1, 5.5); block(10.75, 14, 3.1, 5.45, '#cfcabf'); for (let i = 0; i < 6; i++) { block(10.88 + i * .52, 11.27 + i * .52, 3.25, 5.3, glass); block(10.88 + i * .52, 11.27 + i * .52, 4.2, 4.26, '#cfcabf'); }
  block(10, 10.62, 4.15, 5.5, '#c8362f'); for (const y of [5.1, 4.75, 4.4]) block(10.12, 10.5, y, y + .16, '#f0dcd4'); disk(U(10.95), Y(3.35), 17, '#c8362f'); block(9.85, 13.95, 2.95, 3.12, deep); block(10.1, 13.8, .95, 2.9, '#4a3a36');
  for (const u of [10.1, 12.85]) shape('#5c86c4', [u + .1, 3.05], [u + .9, 3.05], [u + .85, 2.1], [u - .05, 2.1]);
  shape(brick, [14.15, 1.4], [14.15, 5.5], [18.2, 4.75], [18.2, 1.9]); for (const [u, k] of [[14.85, 1], [16.15, .82], [16.55, .82], [17.3, .72], [17.6, .72], [17.95, .66]]) arched(t, U(u), Y(3.05 + k * 1.65), 30 * k, 150 * k, '#d9cfc0', glass);
  // Tree, tent and the brick gateway.
  crown(disk, U(22.2), Y(4.35), 385, 125, ['#6fae8c', '#5c9c7b', '#86bf9d', '#4f8d70']); for (let u = 14; u < 25; u += .8) disk(U(u), Y(1.35), 58, '#7b9396', 34);
  shape('#f0eee6', [14.4, 1.65], [14.5, 2], [17, 2.55], [19, 3.45], [22.1, 3.55], [23.8, 2.3], [23.8, 1], [15.5, 1.3]); shape('#dcd9cf', [22.1, 3.55], [23.8, 2.3], [23.8, 1], [22.4, 1]); block(19.65, 20.7, 2.1, 3.1, '#8d99a3'); block(19.72, 20.63, 2.17, 3.03, '#a9b6be');
  block(21.4, 23.3, 1, 2.25, brick); shape(deep, [21.3, 2.2], [22.35, 3], [23.4, 2.2]); arched(t, U(21.95), Y(2.1), 80, 110, '#d9cfc0', '#4b3a36');
  // The red fragment with its ladder, then the brown block and the sign at the corner.
  shape('#cf6a57', [25, 1.2], [25.1, 3.3], [26, 3.9], [26.3, 4.6], [26.9, 4.5], [27.4, 1.2]); shape('#b9584a', [26.3, 4.6], [26.9, 4.5], [27.4, 1.2], [26.7, 1.2]); for (const u of [0, .35]) line(U(25.5 + u), Y(1), U(26.5 + u), Y(3.4), 6, '#7b6a5b'); for (let i = 1; i < 9; i++) line(U(25.5 + i / 9), Y(1 + i * .267), U(25.85 + i / 9), Y(1 + i * .267), 5, '#7b6a5b');
  block(27.9, 31.5, 1, 5.4, '#7c5a4c'); block(27.8, 31.55, 5.2, 5.45, cream); block(27.9, 31.5, 3.05, 3.3, cream); for (const u of [28.35, 29.2, 30.3, 31]) arched(t, U(u), Y(4.75), u > 30 ? 34 : 46, 130, cream, glass); block(28.05, 31.4, 1.05, 2.9, '#ded8ca'); for (const u of [28.2, 29.35, 30.5]) block(u, u + .95, 1.3, 2.35, glass); shape('#6b7f8c', [28, 2.95], [31.45, 2.95], [31.5, 2.5], [27.95, 2.5]);
  block(31.4, 32.25, .9, 5.55, '#b23a33'); c.textAlign = 'center'; ['A', 'R', 'T'].forEach((s, i) => text(U(31.82), Y(4.55 - i * .85), 78, s, '#f3e6da')); c.textAlign = 'left';
  // Lawn, bench and the grey kerb along the foot.
  block(-1.6, 32.5, .25, .85, '#7fc99c'); for (let u = -1.5; u < 32; u += .55) disk(U(u), Y(.82 + .06 * Math.sin(u * 7)), 30, '#93d3ab', 10); block(-1.6, 32.5, 0, .27, '#a7adab');
  for (const y of [.62, .5, .36]) block(6.5, 9.2, y, y + .08, '#d8cbb4'); for (const u of [6.6, 7.8, 9]) block(u, u + .08, .1, .7, '#b7aa94');
  rect(0, 0, 3410, 555, 'rgba(226, 232, 228, .2)'); // the paint has faded to pastel
}

/** Covered bridge, weir and mill on the side of Martin House (5448, May 2026; the west end, behind the oak, from 6211). 29.6 m by 8 m. */
export function coveredBridge(c, w, h) {
  const t = tools(c, w, h, 2960, 800), { rect, poly, disk, line } = t, Y = y => 800 - y * 100, shape = (colour, ...p) => poly(colour, ...p.map(([u, y]) => [u * 100, Y(y)]));
  const cloud = (u, y, a, b) => { for (let i = 0; i < 16; i++) disk(u * 100 + a * Math.sin(i * 2.4) * Math.sqrt(i / 16), Y(y) + b * Math.cos(i * 2.4) * Math.sqrt(i / 16), a * .36, ['#dfe6f2', '#ffffff', '#c3d0e8', '#f4f7fb'][i % 4], b * .42); };
  // Bare brick stays between the painted shapes.
  rect(0, 0, 2960, 800, '#a0674e'); for (let r = 0; r < 100; r++) for (let i = 0; i < 46; i++) if ((r * 7 + i * 13) % 5 < 2) rect(i * 66 + (r % 2 ? 33 : 0), r * 8, 62, 6.6, ['#8f5842', '#b07a5f', '#96604b'][(r + i) % 3]);
  cloud(1.6, 7.3, 130, 55); cloud(17.4, 6.8, 165, 85); cloud(20.9, 6.9, 210, 105);
  crown(disk, 370, Y(5.4), 330, 230, ['#8a9a5c', '#a7a86a', '#6f8a57', '#c08a4a']); crown(disk, 90, Y(4.6), 170, 220, ['#6f8a57', '#87985f', '#5c7a4e']);
  shape('#8f3a33', [7.8, 3.2], [7.8, 6.6], [9.7, 7.9], [11.6, 6.8], [11.6, 3.2]); shape('#6b2c29', [7.5, 6.5], [9.7, 8], [12, 6.8], [11.8, 6.55], [9.7, 7.6], [7.7, 6.3]); arched(t, 905, Y(6.4), 110, 220, '#b98a78', '#59393a');
  // Far bank, river and the bridge running into the distance.
  shape('#b9803f', [11, 3.4], [21, 4.4], [29.6, 4.6], [29.6, 3], [11, 3]); shape('#6e8b62', [11, 4.1], [21.3, 4.45], [22.6, 3.9], [11, 3.3]);
  shape('#a33a30', [11.4, 7.1], [21.3, 5.55], [21.3, 4.45], [11.4, 4.1]); shape('#5d2b2b', [11.2, 7.75], [21.5, 5.75], [21.4, 5.45], [11.2, 7.05]); for (let i = 0; i < 24; i++) { const k = i / 24, u = 11.5 + 9.7 * (1 - (1 - k) * (1 - k * .35)); line(u * 100, Y(7 - (u - 11.4) * .152), u * 100, Y(4.12 + (u - 11.4) * .034), 3, '#7f2a26'); }
  crown(disk, 2270, Y(5.2), 140, 130, ['#d79a3e', '#e3b257', '#b9782f', '#c98d3a']); shape('#c8b795', [21.4, 3.3], [21.4, 4.1], [23.7, 4], [23.7, 3.3]);
  crown(disk, 2795, Y(6), 185, 215, ['#4f8a4a', '#6aa35a', '#3f7540', '#83b56c']); crown(disk, 2690, Y(4.1), 90, 60, ['#d79a3e', '#c9803a']);
  shape('#b8362d', [23.65, 3.45], [23.65, 6.7], [24.75, 8], [25.85, 6.7], [25.85, 3.45]); shape('#8f2a25', [23.5, 6.6], [24.75, 8], [26, 6.6], [25.8, 6.55], [24.75, 7.75], [23.7, 6.55]); rect(2415, Y(6.85), 125, 55, '#efe6cf'); for (const y of [6.7, 6.5]) rect(2430, Y(y), 95, 8, '#9a5a48');
  for (const [u, y] of [[24.6, 7.2], [24.05, 5.6], [25.1, 5.6], [24.05, 4.7], [25.1, 4.7]]) { rect(u * 100, Y(y + .42), 34, 42, '#f0ece0'); rect(u * 100 + 5, Y(y + .37), 24, 32, '#4a4548'); } rect(2330, Y(3.5), 290, 55, '#cdbfa6');
  c.save(); const g = c.createLinearGradient?.(0, Y(3.3), 0, 800); if (g) { g.addColorStop(0, '#5d7fae'); g.addColorStop(.5, '#3f639b'); g.addColorStop(1, '#2f4f86'); } c.fillStyle = g ?? '#41659c'; c.fillRect(1500, Y(3.2), 1460, 320); c.restore();
  shape('#5d7fae', [11.5, 3.3], [23.5, 3.3], [23.5, 2.2], [11.5, 1.4]); for (let i = 0; i < 260; i++) { const u = 12.5 + (i * 7.31) % 17, y = .1 + (i * 1.37) % 3; line(u * 100, Y(y), u * 100 + 26 + i % 30, Y(y), 2.6, ['#8fb0d8', '#28457a', '#b9cde6'][i % 3]); }
  // The weir: a white lip and the water coming down it.
  shape('#dfe9f5', [17.3, 1.85], [23.1, 3.35], [23.2, 3], [21, .1], [18.9, .1]); for (let i = 0; i < 46; i++) { const k = i / 46, u = 17.4 + 5.7 * k; line(u * 100, Y(1.85 + 1.5 * k), (18.9 + 2.2 * k + .12 * Math.sin(i * 5)) * 100, Y(.1 + .25 * Math.abs(Math.sin(i * 3))), 5, ['#ffffff', '#a9c3e2', '#c9daee'][i % 3]); } line(1730, Y(1.88), 2310, Y(3.38), 9, '#ffffff');
  for (const [u, y] of [[17, 3.35], [18, 3.5], [19, 3.45], [20, 3.6], [21.2, 3.4], [22.3, 3.45]]) disk(u * 100, Y(y), 42, '#8d8577', 17);
  crown(disk, 1430, Y(4.6), 215, 320, ['#5f9a63', '#4b8453', '#7fb478', '#3e7449']);
  // Near bank: path, rocks, bushes and the red canoe.
  shape('#6fa35a', [0, 2.9], [6, 2.2], [13, 1.5], [18.2, .75], [18.8, 0], [0, 0]); shape('#d1853f', [0, 1.1], [6, .85], [13, .5], [19.5, .12], [19.5, 0], [0, 0]);
  shape('#c23a30', [6.2, .75], [8, .8], [11, 1.15], [13.2, 1.75], [12.6, 1.8], [9.5, 1.55], [6.6, 1.15]); line(690, Y(1.12), 1270, Y(1.72), 7, '#7d2622');
  for (const [u, y, r, k] of [[13.4, 1.25, 62, '#8a6a5c'], [14.5, 1.2, 75, '#a07c68'], [15.8, 1.05, 80, '#8f7263'], [16.9, .95, 52, '#a58b78']]) { disk(u * 100, Y(y), r, k, r * .55); disk(u * 100 - 12, Y(y) - 10, r * .6, '#c4a48c', r * .24); }
  for (const [u, y, k] of [[13.6, 1.85, '#c9c05c'], [14.5, 1.75, '#7f9fc0'], [15.4, 1.95, '#e0d48a'], [16.3, 1.6, '#6f97ad'], [16.9, 2, '#d8cf7d'], [17.1, 1.35, '#7fa860']]) crown(disk, u * 100, Y(y), 44, 30, [k, '#8fae72', k]);
  // Three townspeople on the path.
  for (const [u, y, coat, low, hat] of [[20.75, 1.78, '#8a6a48', '#6b5138', '#5b4632'], [21.25, 1.66, '#3f4c66', '#2f3a50', '#3b3a3c'], [21.75, 1.68, '#e6e0d6', '#a03a34', '#8d3a34']]) { rect(u * 100 - 15, Y(.95), 30, 92, low); poly(coat, [u * 100 - 20, Y(y - .3)], [u * 100 + 20, Y(y - .3)], [u * 100 + 17, Y(.72)], [u * 100 - 17, Y(.72)]); disk(u * 100, Y(y - .17), 11, '#d9b392', 13); disk(u * 100, Y(y - .05), 17, hat, 5); }
}

/** The green alley wall on Ann Street with its row of painted snapshots (0417, Jun 2026). 18.8 m by 4.4 m, the foot at y = -.25. The
 *  children in the pictures are left out on purpose, as nothing in the game may show a child being hit. */
export function snapshotWall(c, w, h) {
  const { rect, poly, disk, line } = tools(c, w, h, 1880, 440), X = u => (u - .4) * 100, Y = y => 440 - (y + .25) * 100;
  rect(0, 0, 1880, 440, '#5ba58b'); for (let r = 0; r < 22; r++) { line(0, r * 20, 1880, r * 20, 1.6, '#4c937a'); for (let i = 0; i < 47; i++) line(i * 40 + (r % 2 ? 20 : 0), r * 20, i * 40 + (r % 2 ? 20 : 0), r * 20 + 20, 1.4, '#4c937a'); }
  // Each snapshot casts a painted shadow down to the left; a, b are its half sizes.
  const shot = (u, y, a, b, turn, draw) => { c.save(); c.translate(X(u), Y(y)); c.rotate(turn); rect(-a - 13, -b + 12, 2 * a, 2 * b, '#2f5a4c'); rect(-a, -b, 2 * a, 2 * b, '#f2efe6'); c.beginPath(); c.rect(-a + 9, -b + 9, 2 * a - 18, 2 * b - 18); c.clip(); draw(a, b); c.restore(); };
  shot(1.95, 2.3, 107, 152, -.11, (a, b) => { // a woman in a rust robe at her door
    rect(-a, -b, 2 * a, 2 * b, '#d3a672'); rect(-30, -b, 62, 2 * b, '#8a4a34'); rect(-22, -b + 16, 46, 2 * b - 70, '#9c5a40'); rect(-a, b - 52, 2 * a, 52, '#c39a78'); for (let i = 0; i < 6; i++) line(-a, b - 48 + i * 9, a, b - 48 + i * 9, 2, '#a67c5e');
    poly('#8f3d33', [-82, -84], [-46, -84], [-36, 62], [-90, 62]); line(-64, -80, -62, 60, 4, '#6d2c26'); poly('#a34a3c', [-82, -82], [-94, -10], [-82, -4], [-70, -60]); rect(-82, 62, 14, 22, '#3a2c28'); rect(-58, 62, 14, 22, '#3a2c28'); disk(-64, -100, 14, '#dcb08c', 17); disk(-64, -112, 16, '#5b3a2a', 10); rect(48, 40, 44, 34, '#4f8a5a'); rect(54, 14, 32, 26, '#e3d6b4');
  });
  line(X(3.75), Y(3.3), X(3.1), Y(2.2), 7, '#2f5a4c'); disk(X(3.8), Y(3.45), 44, '#1f5f3f'); for (const k of [0, 1, 2]) { poly('#f2f4ee', [X(3.5 + k * .16), Y(3.2 + k * .05)], [X(3.62 + k * .16), Y(3.55 + k * .05)], [X(3.78 + k * .16), Y(3.72 + k * .03)], [X(3.86 + k * .16), Y(3.62 + k * .03)], [X(3.72 + k * .16), Y(3.42 + k * .05)], [X(3.64 + k * .16), Y(3.18 + k * .05)]); }
  shot(6.05, 2.35, 112, 150, .05, (a, b) => { // the red wagon with its crate, on rocks in front of clapboards
    rect(-a, -b, 2 * a, 2 * b, '#a9adb4'); for (let y = -b; y < 30; y += 16) line(-a, y, a, y, 2.4, '#8b9098'); rect(-62, -62, 92, 74, '#c9a06a'); for (const y of [-40, -16]) line(-62, y, 30, y, 3, '#9a7446'); rect(-80, 12, 170, 30, '#b8322b'); rect(-80, 12, 170, 6, '#d35a4e'); line(88, 14, 108, -34, 6, '#4a4648');
    for (let i = 0; i < 46; i++) disk(-a + (i * 47) % (2 * a), 62 + (i * 29) % 88, 15, ['#8f8a88', '#a4483c', '#c4bfbb', '#7b3a33', '#6f6c6c'][i % 5], 10); for (const x of [-46, 56]) { disk(x, 52, 27, '#e8e4da'); disk(x, 52, 21, '#5a4a48'); for (let k = 0; k < 6; k++) line(x, 52, x + 22 * Math.cos(k * 1.05), 52 + 22 * Math.sin(k * 1.05), 3, '#e8e4da'); }
  });
  shot(3.7, 1.35, 145, 112, -.09, (a, b) => { // harvest: pumpkins on a green wagon and a white turkey
    rect(-a, -b, 2 * a, 2 * b, '#8fbbe0'); poly('#7f9a62', [-a, -18], [-40, -34], [60, -26], [a, -40], [a, b], [-a, b]); poly('#9fbf6a', [-a, 26], [a, 14], [a, b], [-a, b]); for (const x of [-110, -84, 70, 104, 126]) { line(x, -20, x + 4, -92, 5, '#5b4636'); for (const k of [-1, 1]) line(x + 2, -58, x + 22 * k, -88, 3, '#5b4636'); }
    for (const [x, y, r] of [[-38, -22, 20], [-6, -30, 23], [26, -24, 21], [-22, -46, 17], [12, -52, 18], [44, -14, 15]]) { disk(x, y, r, '#dd8a34', r * .8); disk(x, y, r * .45, '#ec9f48', r * .78); rect(x - 2, y - r - 2, 5, 8, '#5b7a3a'); }
    rect(-62, -14, 126, 34, '#3f7f4a'); rect(-62, -14, 126, 6, '#5c9a62'); for (const x of [-40, 44]) { disk(x, 34, 25, '#4a6b3c'); disk(x, 34, 18, '#a9c27a'); for (let k = 0; k < 4; k++) line(x - 18 * Math.cos(k * .79), 34 - 18 * Math.sin(k * .79), x + 18 * Math.cos(k * .79), 34 + 18 * Math.sin(k * .79), 3, '#4a6b3c'); }
    disk(100, 28, 26, '#f2f0ea', 20); disk(122, 8, 15, '#e4e0d6', 24); disk(80, 8, 7, '#f2f0ea', 14); disk(79, -6, 6, '#c8463c');
  });
  // Oval garden picture with an empty swing.
  c.save(); disk(X(9.05), Y(2.05), 144, '#2f5a4c', 194); disk(X(9.18), Y(2.15), 140, '#f2efe6', 190); c.beginPath(); c.ellipse(X(9.18), Y(2.15), 126, 176, 0, 0, Math.PI * 2); c.clip(); c.translate(X(9.18), Y(2.15));
  rect(-126, -176, 252, 352, '#4f8a4a'); crown(disk, 0, -90, 120, 95, ['#5f9a52', '#3f7540', '#86b566', '#d8d27a']); poly('#c98d4c', [-126, 92], [0, 60], [126, 84], [126, 176], [-126, 176]); poly('#a9703a', [-90, 130], [20, 96], [110, 176], [-60, 176]); for (const x of [-34, 34]) line(x, -176, x, 40, 5, '#d9c9a0'); rect(-46, 38, 92, 11, '#7a5230'); for (let i = 0; i < 16; i++) disk(-110 + i * 15, 70 + 12 * Math.sin(i * 2), 7, ['#e4cf5a', '#d8705a', '#f0ece0'][i % 3]); c.restore();
  shot(12.5, 2.1, 128, 166, .13, (a, b) => { // a brown awning against the sky over straw bales
    rect(-a, -b, 2 * a, 2 * b, '#7fb0e0'); poly('#f0f3f6', [-a, -10], [-40, -34], [30, -14], [a, -30], [a, 30], [-a, 30]); poly('#9a5240', [-a, -b], [-20, -b], [98, -44], [72, -40], [-a, -96]); poly('#7a3c30', [-a, -96], [72, -40], [98, -44], [92, -30], [-a, -82]); for (const x of [-78, -30, 20, 62]) rect(x, -60 + x * .2, 7, 130, '#d9dfe4');
    rect(-a, 62, 2 * a, 110, '#c9a062'); for (let r = 0; r < 4; r++) for (let i = -1; i < 4; i++) { rect(-a + i * 66 + (r % 2 ? 30 : 0), 64 + r * 26, 61, 22, ['#d8b06c', '#bd9250', '#caa25e'][(r + i + 3) % 3]); }
  });
  shot(15.05, 2.45, 108, 163, -.05, (a, b) => { // a man in a dark suit in the stubble
    rect(-a, -b, 2 * a, 2 * b, '#6f9fdc'); disk(-40, -92, 70, '#eef2f7', 20); disk(50, -72, 80, '#eef2f7', 18); for (let i = 0; i < 12; i++) disk(-a + i * 20, -42, 20, i % 2 ? '#4f7a4a' : '#6a8f55', 18); rect(-a, -34, 2 * a, 200, '#d0a866'); poly('#e2c48c', [-30, -34], [6, -34], [90, 166], [-70, 166]);
    rect(-24, 14, 17, 86, '#2f2a30'); rect(2, 14, 17, 86, '#2f2a30'); poly('#4a2f34', [-32, -74], [28, -74], [30, 26], [-34, 26]); rect(-42, -70, 12, 74, '#4a2f34'); rect(27, -70, 12, 74, '#4a2f34'); disk(-2, -92, 14, '#c99a78', 17); disk(-2, -106, 22, '#2b2629', 6); rect(-14, -120, 24, 15, '#2b2629');
  });
  shot(17.5, 1.75, 110, 142, 0, (a, b) => { // green banner and flag under the trees
    rect(-a, -b, 2 * a, 2 * b, '#a9cdea'); crown(disk, 0, -66, 120, 62, ['#5c8a58', '#47754a', '#7ba56a']); rect(-a, 0, 2 * a, 150, '#8fae72'); rect(-40, -46, 84, 116, '#3f8f6c'); rect(-34, -40, 72, 104, '#5fae88'); disk(2, 6, 22, '#e8efe4'); rect(-88, -30, 40, 52, '#f0ece0'); line(-90, 100, -90, -60, 6, '#6b4a34'); line(66, 100, 66, -120, 6, '#6b4a34'); rect(69, -118, 34, 40, '#c8463c'); for (let i = 0; i < 4; i++) rect(69, -114 + i * 10, 34, 4, '#f3f0ea');
  });
}

/** Winter hills with riders on the clapboards of the shop on West Calhoun Street (4770, May 2026), faded; 21.2 m by 3.6 m. */
export function ridersWall(c, w, h) {
  const { rect, poly, disk, line } = tools(c, w, h, 2120, 360), Y = y => 360 - y * 100, shape = (colour, ...p) => poly(colour, ...p.map(([u, y]) => [u * 100, Y(y)]));
  rect(0, 0, 2120, 360, '#a9bcc6'); for (let i = 0; i < 22; i++) disk(860 + (i * 61) % 560, 40 + (i * 37) % 130, 70, i % 2 ? '#c7d3d8' : '#b9c8d0', 24);
  shape('#7f9896', [0, 3.6], [4.2, 3.6], [6.6, 2.3], [9.6, 1.6], [9.6, 0], [0, 0]); shape('#6f8a88', [0, 2.2], [3.4, 2.6], [7.8, .9], [8.6, 0], [0, 0]); shape('#a7b39f', [2.8, 2.7], [4.4, 2.9], [7.2, 1.7], [6.2, 1.6]); shape('#c3c6b6', [4.6, 2.1], [8.8, 2], [12.4, 1.2], [12, .5], [7.6, 1.2]);
  crown(disk, 720, Y(.8), 60, 34, ['#b5745c', '#a9634b', '#c08a6c']); crown(disk, 1010, Y(2.75), 70, 40, ['#8ba095', '#78918a']);
  for (let i = 0; i < 60; i++) { const u = 1420 + (i * 97) % 700, y = 2.05 + ((i * 53) % 100) / 78; poly(['#5f7d78', '#74918a', '#4f6d6a', '#8aa39a'][i % 4], [u, Y(y + .55)], [u + 26, Y(y - .15)], [u - 26, Y(y - .15)]); }
  shape('#c9cbbd', [11.6, 1.9], [14.8, 2], [21.2, 2.3], [21.2, 0], [9.6, 0]); shape('#b4b49f', [12, 1.2], [21.2, 1.5], [21.2, .8], [12, .5]); for (let i = 0; i < 40; i++) line(1250 + (i * 71) % 840, Y(.2 + (i % 9) * .13), 1300 + (i * 71) % 840, Y(.24 + (i % 9) * .13), 3, '#9da393');
  for (const [u, k] of [[1840, '#8a6a52'], [1905, '#b9a98f'], [1965, '#6f5546'], [2025, '#94735a']]) { disk(u, Y(1.5), 26, k, 13); for (const x of [-18, -8, 10, 18]) line(u + x, Y(1.45), u + x, Y(1.05), 4, k); poly(k, [u + 18, Y(1.55)], [u + 38, Y(1.95)], [u + 46, Y(1.8)], [u + 28, Y(1.45)]); rect(u - 9, Y(2.02), 15, 40, '#5b6a78'); disk(u - 2, Y(2.1), 7, '#cfa98a'); rect(u - 13, Y(2.2), 23, 5, '#4a4038'); }
  for (const [a, b] of [[4, 5.9], [5.6, 7.9], [11.6, 13.2], [17.2, 19.4]]) line(a * 100, Y(3.55), b * 100, Y(1.05), 11, '#5c7378'); for (let y = 0; y < 3.6; y += .17) line(0, Y(y), 2120, Y(y), 2.4, 'rgba(70, 92, 96, .45)');
}

/** The snow scene round the corner of the same shop (6223, May 2026); 5.1 m by 3.8 m. */
export function snowEnd(c, w, h) {
  const { rect, poly, disk, line } = tools(c, w, h, 510, 380), Y = y => 380 - y * 100;
  rect(0, 0, 510, 380, '#93aaa8'); for (let i = 0; i < 34; i++) line((i * 47) % 510, Y(3.8), (i * 47) % 510 + 4, Y(2.4), 5, i % 2 ? '#7f9694' : '#b9c6c0');
  for (const [y, k, colour] of [[2.35, 30, '#e8ecea'], [1.75, 24, '#a9b8bb'], [1.95, 22, '#dfe5e4'], [1.2, 26, '#93a6ab'], [.75, 32, '#e9edeb'], [.2, 24, '#a3b4b8']]) { poly(colour, [0, Y(y)], [510, Y(y)], [510, Y(y - .5)], [0, Y(y - .5)]); for (let i = 0; i < 7; i++) disk(i * 85, Y(y), 56, colour, k); }
  rect(220, Y(1.65), 58, 30, '#b9ab8e'); poly('#8d7c63', [212, Y(1.65)], [249, Y(1.95)], [286, Y(1.65)]); for (let y = 0; y < 3.8; y += .17) line(0, Y(y), 510, Y(y), 2.4, 'rgba(70, 92, 96, .4)');
}
