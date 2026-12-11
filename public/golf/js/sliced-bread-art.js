import * as THREE from 'three';

function randomFor(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function block(ctx, fill, x, y, w, h) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function ellipse(ctx, fill, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function shape(ctx, fill, points) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function line(ctx, fill, width, points) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.stroke();
}

function text(ctx, value, x, y, font, fill = '#343030', align = 'start') {
  ctx.font = font;
  ctx.fillStyle = fill;
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
}

function carpet(ctx) {
  const random = randomFor(4928);
  for (let tile = 0; tile < 4; tile++) {
    ctx.save();
    ctx.translate((tile % 2) * 128 + 64, Math.floor(tile / 2) * 128 + 64);
    ctx.rotate((tile === 1 || tile === 2) ? Math.PI / 2 : 0);
    block(ctx, ['#555955', '#515653', '#545953', '#535854'][tile], -64, -64, 128, 128);
    for (let y = -63; y < 64; y += 2.9) {
      for (let x = -64; x < 64; x += 3 + random() * 13) {
        const tone = 64 + Math.floor(random() * 52);
        const colour = 'rgb(' + tone + ',' + (tone + 4) + ',' + (tone + 1) + ')';
        block(ctx, colour, x, y, Math.min(64 - x, 3 + random() * 15), 0.45 + random() * 1.35);
      }
    }
    line(ctx, '#484c48', .65, [[-64, -64], [64, -64], [64, 64]]);
    ctx.restore();
  }
}

function woodGrain(ctx, w, h) {
  const random = randomFor(14033);
  block(ctx, '#564331', 0, 0, w, h);
  for (let i = 0; i < 325; i++) {
    const x = random() * w;
    const flex = 6 * random();
    const phase = random() * 6.283;
    const spacing = 21 + 64 * random();
    const points = [];
    for (let y = 0; y <= h; y += 4) {
      points.push([x + flex * Math.sin(y / spacing + phase) + .48 * Math.sin(y * .104 + phase), y]);
    }
    line(ctx, i % 3 ? 'rgba(36,27,21,.32)' : 'rgba(167,137,94,.42)', .4 + random() * 1.65, points);
  }
}

function stone(ctx, w, h) {
  const random = randomFor(9752);
  block(ctx, '#ae9773', 0, 0, w, h);
  for (let i = 0; i < 11850; i++) {
    ellipse(ctx, ['#7c644c', '#8c7258', '#ba9f7e', '#c7ad8a', '#d0b693', '#b39e81'][i % 6],
      random() * w, random() * h, .38 + random() * 3.9, .27 + random() * 1.9);
  }
}

function banner(ctx, w, h) {
  block(ctx, '#d3d2ca', 0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.font = 'bold small-caps 122px Georgia, serif';
  ctx.strokeStyle = '#262622';
  ctx.lineWidth = 4.6;
  ctx.fillStyle = '#efede5';
  ctx.strokeText('#GreatestCitySince', w / 2, h * .83, w - 48);
  ctx.fillText('#GreatestCitySince', w / 2, h * .83, w - 48);
}

function loaf(ctx, x, y, width, height, paper = '#e9c994') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 50, height / 50);
  ctx.beginPath();
  ctx.moveTo(8, 47);
  ctx.lineTo(8, 22);
  ctx.bezierCurveTo(-4, 9, 10, 1, 24, 1);
  ctx.bezierCurveTo(44, 1, 55, 11, 43, 23);
  ctx.lineTo(43, 47);
  ctx.closePath();
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.strokeStyle = '#855e3c';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
}

function logo(ctx, w, h) {
  ellipse(ctx, '#ece8dc', w / 2, h / 2, w * .49, h * .48);
  text(ctx, 'Home Of', w / 2, 53, 'bold 29px sans-serif', '#33322d', 'center');
  text(ctx, 'SLICED', w / 2, 126, '900 66px sans-serif', '#20201d', 'center');
  loaf(ctx, 26, 137, 104, 92);
  loaf(ctx, 41, 147, 83, 80, '#ebd6ac');
  text(ctx, 'BREAD', w * .64, 176, '900 48px sans-serif', '#22221e', 'center');
  text(ctx, 'CHILLICOTHE, MISSOURI', w * .56, 221, 'bold 16px sans-serif', '#282822', 'center');
}

function timeline(ctx, w, h) {
  const band = w / 13;
  const labels = [
    ['Early industry', 'Rail and farming'], ['The motor age', 'Small-town commerce'],
    ['The bakery opens', 'Machine-sliced bread'], ['Bread by the loaf', 'National bakeries'],
    ['Home front', 'Sliced bread returns'], ['Television at home', 'Consumer design'],
    ['Space flight', 'New materials'], ['Calculators', 'Home electronics'],
    ['Personal computers', 'Digital audio'], ['The web', 'Connected communities'],
    ['Online publishing', 'Local stories'], ['Mobile media', 'Historic exhibits'],
    ['Remembering 1928', 'Home of Sliced Bread'],
  ];
  for (let i = 0; i < labels.length; i++) {
    const x = i * band;
    block(ctx, ['#a4c5d6', '#e7d09e'][i % 2], x, 0, band + .6, h);
    text(ctx, String(1900 + i * 10), x + band / 2, 61, 'bold 47px Georgia, serif', '#292929', 'center');
    for (const [j, title] of labels[i].entries()) {
      const top = 94 + j * 251 + (i * 11) % 32;
      const fill = ['#4d6263', '#69594d', '#606460','#325375','#69463d'][i % 5];
      if ((i + j) % 3 === 0) {
        ellipse(ctx, '#d6c9ac', x + band / 2, top + 38, 36, 34);
        ellipse(ctx, fill, x + band / 2, top + 39, 27, 23);
        ellipse(ctx, '#bab49f', x + band / 2, top + 39, 7, 7);
      } else {
        block(ctx, '#e5dfcb', x + band * .23, top + 16, band * .54, 53);
        block(ctx, fill, x + band * .26, top + 21, band * .48, 40);
        if (i === 2) loaf(ctx, x + band * .40, top + 22, 28, 36);
        else line(ctx, '#aca697', 4, [[x + 32, top + 52], [x + 61, top + 41], [x + 83, top + 47]]);
      }
      text(ctx, title, x + band / 2, top + 95, 'bold 14px Arial, sans-serif', '#3e3d33', 'center');
      for (let k = 0; k < 4; k++) {
        block(ctx, 'rgba(71,66,53,.35)', x + band * .2, top + 111 + k * 8, band * (.6 - (k % 3) * .05), 1.6);
      }
    }
  }
  const y = h * .58;
  block(ctx, '#262322', 7, y - 6, w - 55, 12);
  for (let x = 13; x < w - 48; x += 9) block(ctx, '#262322', x, y - 17 - (x % 4) * 3, 3, 29 + (x % 4) * 3);
  shape(ctx, '#262322', [[w - 55, y - 23], [w - 13, y], [w - 55, y + 23]]);
}

function highway(ctx, w, h) {
  block(ctx, '#d5d0c1', 0, 0, w, h);
  text(ctx, 'Rediscover Your Genius', w * .51, h * .21, 'bold italic 101px Arial, sans-serif', '#4e4b44', 'center');
  text(ctx, 'AMERICAN GENIUS HIGHWAY', w * .51, h * .32, 'bold 53px Arial, sans-serif', '#58554b', 'center');
  ellipse(ctx, '#737054', 167, h * .70, 83, 79);
  ellipse(ctx, '#d1a65e', 167, h * .70, 72, 68);
  text(ctx, '36', 167, h * .76, 'bold 86px Georgia, serif', '#4b3e2c', 'center');
  text(ctx, 'Missouri communities along U.S. 36', 334, h * .59, 'bold 30px Georgia, serif', '#504235');
  text(ctx, 'Explore local stories of invention, travel and industry.', 334, h * .72, '26px Georgia, serif', '#514737');
  text(ctx, 'CHILLICOTHE', 334, h * .86, 'bold 23px Arial, sans-serif', '#504235');
}

function routeCabinet(ctx, w, h) {
  const random = randomFor(2523);
  block(ctx, '#cca95c', 0, 0, w, h);
  for (let i = 0; i < 200; i++) {
    ellipse(ctx, i % 2 ? 'rgba(190,142,74,.07)' : 'rgba(247,218,139,.20)', random() * w, random() * h,
      3 + random() * 84, 3 + random() * 48);
  }
  for (let i = 0; i < 22; i++) {
    const x = random() * w;
    const y = random() * h;
    line(ctx, '#806849', 2, [[x - 130, y + 28], [x - 53, y - 9], [x + 17, y + 33], [x + 76, y - 21], [x + 146, y - 28]]);
    if (i % 3 === 0) ellipse(ctx, '#675841', x, y, 6, 6);
  }
  for (let i = 1; i < 5; i++) {
    const x = w * i / 5;
    line(ctx, '#4f4030', 3, [[x, 0], [x, h]]);
    block(ctx, '#423d31', x - 9, 15, 17, 39);
  }
}

function bakeryPainting(ctx, w, h) {
  const random = randomFor(1228);
  const wall = ctx.createLinearGradient(0, 0, w, h * .4);
  wall.addColorStop(0, '#474d52');
  wall.addColorStop(.33, '#817a70');
  wall.addColorStop(1, '#e1d5be');
  block(ctx, wall, 0, 0, w, h);
  block(ctx, '#9f927b', 0, h * .76, w, h * .24);
  for (let i = 0; i < 45; i++) {
    const x = random() * w;
    const y = random() * h;
    block(ctx, 'rgba(91,66,51,.14)', x, y, 2 + random() * 37, 1.7 + random() * 10);
  }
  for (let i = 1; i < 6; i++) line(ctx, '#bfb5aa', 8, [[i * w * .18, 0], [i * w * .18 - 12, h * .42]]);
  shape(ctx, '#553b29', [[w * .29, h * .28], [w, h * .12], [w, h * .75], [w * .28, h * .82]]);
  for (let i = 0; i < 4; i++) {
    const y = h * (.29 + i * .128);
    shape(ctx, '#926346', [[w * .28, y], [w, y - h * .15], [w, y - h * .119], [w * .28, y + h * .027]]);
  }
  for (let row = 0; row < 3; row++) for (let column = 0; column < 10; column++) {
    const x = w * (.41 + column * .053);
    const y = h * (.31 + row * .126 - column * .010);
    shape(ctx, ['#f6dfb0', '#e8d4b8', '#e6d6ad'][(row + column) % 3],
      [[x, y + 8], [x + 44, y], [x + 53, y + 53], [x + 48, y + 89], [x + 4, y + 88]]);
    block(ctx, row === 1 ? '#3e6379' : '#a4553a', x + 3, y + 37, 46, 4);
    block(ctx, row === 1 ? '#7e6571' : '#be7551', x + 7, y + 49, 38, 4);
  }
  const dx = w * .43, dy = h * .49;
  shape(ctx, '#ebe5d1', [[dx - 71, dy - 110], [dx - 35, dy - 123], [dx + 31, dy - 107], [dx + 72, dy - 77],
    [dx + 49, dy + 94], [dx - 60, dy + 105], [dx - 75, dy + 37]]);
  shape(ctx, '#d5c4a2', [[dx - 61, dy + 52], [dx + 49, dy + 52], [dx + 62, dy + 174], [dx - 56, dy + 185]]);
  ellipse(ctx, '#352a24', dx - 5, dy - 159, 42, 56);
  ellipse(ctx, '#bd8b6e', dx + 2, dy - 147, 34, 43);
  ellipse(ctx, '#dcb49a', dx + 9, dy - 152, 23, 28);
  shape(ctx, '#ab785c', [[dx - 22, dy - 152], [dx - 8, dy - 127], [dx + 29, dy - 117],
    [dx + 8, dy - 105], [dx - 11, dy - 113]]);
  line(ctx, '#5f4537', 4, [[dx - 17, dy - 155], [dx - 8, dy - 159], [dx - 1, dy - 157]]);
  line(ctx, '#634838', 3.5, [[dx + 12, dy - 157], [dx + 23, dy - 157], [dx + 28, dy - 154]]);
  ellipse(ctx, '#563c31', dx - 7, dy - 153, 2.9, 2.7);
  ellipse(ctx, '#5f4538', dx + 19, dy - 152, 2.8, 2.5);
  line(ctx, '#95674f', 3.8, [[dx + 8, dy - 151], [dx + 11, dy - 140], [dx + 4, dy - 137]]);
  line(ctx, '#795348', 3.4, [[dx - 1, dy - 124], [dx + 12, dy - 124]]);
  shape(ctx, '#443128', [[dx - 30, dy - 178], [dx - 14, dy - 211], [dx + 25, dy - 198], [dx + 37, dy - 170], [dx + 1, dy - 182]]);
  line(ctx, '#a76f54', 19, [[dx + 64, dy + 4], [dx + 56, dy - 65], [dx + 31, dy - 127]]);
  line(ctx, '#3c332f', 10, [[dx + 29, dy - 171], [dx + 41, dy - 136], [dx + 27, dy - 107]]);
  line(ctx, '#c9baa2', 5, [[dx - 47, dy - 95], [dx - 35, dy - 41], [dx - 53, dy + 10]]);
  line(ctx, '#ae9c80', 4, [[dx - 17, dy + 61], [dx - 10, dy + 114], [dx - 14, dy + 167]]);
  line(ctx, '#625b4d', 5, [[dx - 56, dy + 52], [dx - 16, dy + 49], [dx + 39, dy + 52]]);
  ellipse(ctx, '#474943', w * .19, h * .37, 52, 43);
  ellipse(ctx, '#9a9381', w * .19, h * .37, 47, 38);
  ellipse(ctx, '#494a45', w * .19, h * .37, 43, 34);
  for (let i = 0; i < 9; i++) {
    const angle = i * 2 * Math.PI / 9;
    line(ctx, '#a7a08a', 2.4, [[w * .19, h * .37], [w * .19 + Math.cos(angle) * 45, h * .37 + Math.sin(angle) * 35]]);
  }
  ellipse(ctx, '#868170', w * .19, h * .37, 13, 10);
  shape(ctx, '#e5ddca', [[0, h * .71], [w * .63, h * .66], [w * .80, h * .74], [0, h * .84]]);
  shape(ctx, '#c9bda7', [[0, h * .82], [w * .8, h * .736], [w * .8, h * .81], [0, h * .929]]);
  for (const x of [54, w * .44, w * .71]) {
    shape(ctx, '#e7e0d0', [[x, h * .79], [x + 53, h * .77], [x + 40, h], [x - 9, h]]);
    line(ctx, '#beb19b', 12, [[x + 39, h * .8], [x + 150, h]]);
  }
  shape(ctx, '#40494a', [[0, h * .62], [w * .18, h * .59], [w * .35, h * .60], [w * .34, h * .67], [0, h * .75]]);
  line(ctx, '#7e7e75', 7, [[3, h * .68], [w * .19, h * .63], [w * .34, h * .62]]);
  for (let i = 0; i < 5; i++) loaf(ctx, 51 + i * 51, h * .557 - i * 3, 55, 38);
}

function communityScene(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * .60);
  sky.addColorStop(0, '#8da7bb');
  sky.addColorStop(.66, '#bacad0');
  sky.addColorStop(1, '#c7ccc3');
  block(ctx, sky, 0, 0, w, h);
  const next = randomFor(369891);
  for (let i = 0; i < 27; i++) {
    ellipse(ctx, ['rgba(224,223,210,.22)', 'rgba(237,234,220,.34)', 'rgba(176,185,187,.21)'][i % 3],
      w * next(), h * .32 * next(), 9 + next() * 132, 4 + next() * 24);
  }
  shape(ctx, '#697e58', [[0, h * .44], [w * .16, h * .36], [w * .36, h * .44], [w * .66, h * .28],
    [w, h * .41], [w, h], [0, h]]);
  shape(ctx, '#829052', [[0, h * .63], [w * .23, h * .47], [w * .49, h * .57], [w, h * .43], [w, h], [0, h]]);
  for (const [x, y, dw, dh, roof] of [[.14,.45,.15,.11,'#81614e'], [.43,.39,.12,.14,'#605752'],
    [.68,.41,.13,.10,'#80543e'], [.82,.37,.10,.16,'#4e4140']]) {
    block(ctx, '#d6cabc', w * x, h * y, w * dw, h * dh);
    shape(ctx, roof, [[w * (x - .011), h * y], [w * (x + dw * .54), h * (y - .073)], [w * (x + dw + .014), h * y]]);
    block(ctx, '#646956', w * (x + dw * .54), h * (y + dh * .42), 16, 38);
  }
  shape(ctx, '#baad86', [[w * .1, h], [w * .32, h * .59], [w * .62, h * .53], [w * .58, h * .68],
    [w * .47, h], [w * .31, h]]);
  for (let i = 0; i < 61; i++) {
    const x = next() * w, y = h * (.41 + next() * .50);
    const size = 4 + next() * 24;
    ellipse(ctx, ['#566748', '#667b4c', '#7b8651', '#919663'][i % 4], x, y, size, size * .72);
  }
  block(ctx, '#ddd6be', w * .14, h * .57, w * .28, h * .28);
  for (let i = 0; i < 32; i++) {
    const x = w * (.162 + (i % 8) * .031);
    const y = h * (.615 + Math.floor(i / 8) * .054);
    block(ctx, '#ada58f', x, y, 5, 8);
    block(ctx, '#98907a', x - 2, y + 11, 12, 1.7);
  }
}

function machinePanel(ctx, w, h) {
  block(ctx, '#dfb95a', 0, 0, w, h);
  ellipse(ctx, '#554638', w / 2, h / 2, w * .46, h * .46);
  ellipse(ctx, '#ead7a3', w / 2, h / 2, w * .445, h * .452);
  text(ctx, 'SLICED BREAD', w / 2, 88, 'bold 36px Georgia, serif', '#342d2b', 'center');
  text(ctx, 'Otto Rohwedder', w / 2, 148, 'bold 30px Georgia, serif', '#322a25', 'center');
  ['His commercial slicer', 'helped change the way', 'Americans bought bread.'].forEach((s, i) =>
    text(ctx, s, w / 2, 192 + 27 * i, '22px Georgia, serif', '#3e352b', 'center'));
  const mx = w * .56, my = h * .62;
  ellipse(ctx, '#82745f', mx, my + 64, 74, 95);
  ellipse(ctx, '#a4927b', mx, my - 2, 47, 63);
  ellipse(ctx, '#d4b995', mx + 3, my + 8, 35, 53);
  for (const x of [mx - 12, mx + 17]) ellipse(ctx, '#766653', x, my - 2, 13, 10);
  line(ctx, '#7e6d58', 3.5, [[mx - 12, my - 2], [mx + 17, my - 2]]);
  shape(ctx, '#645445', [[mx - 55, my + 57], [mx - 14, my + 42], [mx + 46, my + 53],
    [mx + 73, my + 130], [mx - 61, my + 121]]);
  shape(ctx, '#e3d1aa', [[mx - 14, my + 54], [mx + 14, my + 52], [mx + 1, my + 109]]);
  line(ctx, '#9f634e', 11, [[48, h - 121], [111, h - 92], [186, h - 60], [w - 55, h - 106]]);
}

function windowLight(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#b7cfdc');
  sky.addColorStop(.53, '#ebeff0');
  sky.addColorStop(.8, '#e0e6db');
  sky.addColorStop(1, '#c4cbb3');
  block(ctx, sky, 0, 0, w, h);
  const random = randomFor(1124);
  for (let i = 0; i < 37; i++) {
    ellipse(ctx, ['#a6b29d', '#9dac95', '#aab59f', '#bbc4ae'][i % 4],
      random() * w, h * (.75 + random() * .33), random() * w * .095, h * (.019 + random() * .045));
  }
}

const artwork = {
  carpet: [256, 256, carpet, 0x555955],
  wood: [256, 256, woodGrain, 0x564331],
  stone: [256, 256, stone, 0xae9773],
  banner: [1536, 166, banner, 0xd3d2ca],
  logo: [380, 250, logo, 0xece8dc],
  timeline: [1690, 620, timeline, 0xb4c7c5],
  highway: [1520, 500, highway, 0xd5d0c1],
  'route-cabinet': [1200, 220, routeCabinet, 0xcca95c],
  bakery: [1152, 760, bakeryPainting, 0x9f927b],
  communities: [900, 600, communityScene, 0x8a996f],
  'machine-panel': [330, 670, machinePanel, 0xdfb95a],
  daylight: [256, 448, windowLight, 0xd4e1e5],
};

export function slicedBreadTexture(name) {
  const [width, height, draw, fill] = artwork[name];
  let texture;
  if (typeof document === 'undefined') {
    const rgba = new Uint8Array([fill >> 16, (fill >> 8) & 255, fill & 255, 255]);
    texture = new THREE.DataTexture(rgba, 1, 1);
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    texture = new THREE.CanvasTexture(canvas);
  }
  texture.colorSpace = THREE.SRGBColorSpace;
  if (['carpet', 'wood', 'stone'].includes(name)) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
