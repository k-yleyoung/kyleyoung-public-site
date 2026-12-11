import * as THREE from 'three';
import { vehicleGeometry } from './vehicles-view.js';
import { RoomModel, halfTurn, label, randomSequence, surfacePattern } from './school-room-geometry.js';
import { shelfCabinet } from './school-room-furnishings.js';

const steel = '#767a78';
const dark = '#303639';
const liftRed = '#ac352e';

function shopFloor(ctx, w, h) {
  const rng = randomSequence(83);
  ctx.fillStyle = '#9d9c90';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 315; i++) {
    const x = rng() * w, y = rng() * h, r = 6 + rng() * 45;
    const stain = ctx.createRadialGradient(x, y, 0, x, y, r);
    stain.addColorStop(0, i % 2 ? '#554d372a' : '#ced0c325');
    stain.addColorStop(1, '#65625a00');
    ctx.fillStyle = stain;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 46000; i++) {
    ctx.fillStyle = i % 2 ? '#554a3944' : '#ddd8c641';
    ctx.fillRect(rng() * w, rng() * h, 0.5 + rng() * 2, 0.8 + rng());
  }
}

function stripe(room, x, z, width, depth) {
  room.box([width, 0.003, depth], [x, 0.003, z], '#bf9d4b');
}

function shopsCeiling(room) {
  room.ceiling('#675d51');
  const h = room.height;
  for (const z of [-5.96, -3.0, 0, 3, 5.96]) {
    room.box([room.width, 0.14, 0.12], [0, h - 0.23, z], '#797265');
    room.box([room.width, 0.088, 0.12], [0, h - 0.91, z], '#77736a');
    for (let x = -room.width / 2 + 0.24; x < room.width / 2 - 0.7; x += 0.78) {
      room.rod([x, h - 0.91, z], [x + 0.39, h - 0.23, z], 0.032, '#7c786d');
      room.rod([x + 0.39, h - 0.23, z], [x + 0.78, h - 0.91, z], 0.032, '#827d72');
    }
  }
  for (const x of [-5.2, -0.1, 4.94]) {
    for (const z of [-4.49, -0.12, 4.28]) {
      room.rod([x, h - 0.19, z - 1.04], [x, h - 1.015, z - 1.04], 0.012, '#51534d');
      room.rod([x, h - 0.19, z + 1.04], [x, h - 1.015, z + 1.04], 0.012, '#51534d');
      room.light([0.148, 3.01], [x, h - 1.034, z], '#faf3dd', '#7e8075');
    }
  }
  for (const x of [-5.88, -5.68, -5.48, -5.28]) {
    room.rod([x, h - 0.665, -room.depth / 2], [x, h - 0.665, room.depth / 2], 0.076, '#918d81', 9);
  }
}

function toolChest(room, x, z, color, drawers = 6) {
  room.box([1.071, 0.891, 0.567], [x, 0.577, z], color);
  room.box([1.116, 0.074, 0.594], [x, 1.016, z], '#373939');
  for (let i = 0; i < drawers; i++) {
    const y = 0.237 + i * 0.74 / drawers;
    room.box([1.015, 0.74 / drawers - 0.017, 0.034], [x, y, z + 0.291], color);
    room.box([0.678, 0.023, 0.032], [x, y + 0.023, z + 0.322], '#9a9c94');
  }
  for (const dx of [-0.425, 0.425]) {
    for (const dz of [-0.197, 0.197]) room.round([0.079, 0.081, 0.046], [x + dx, 0.09, z + dz], '#252726');
  }
}

function liftedCar(room) {
  const deck = 0.78;
  for (const x of [-0.826, 0.826]) {
    room.box([0.81, 0.24, 5.85], [x, deck - 0.15, -0.15], liftRed);
    room.box([0.752, 0.059, 5.7], [x, deck - 0.026, -0.15], '#585958');
    for (let i = 0; i < 21; i++) room.box([0.567, 0.01, 0.067], [x, deck + 0.006, -2.8 + i * 0.27], '#26282a');
    room.box([0.66, 0.105, 1.47], [x, 0.415, 3.406], '#9b3b36', [-0.48, 0, 0]);
  }
  for (const x of [-1.81, 1.81]) {
    const height = 3.73;
    room.box([0.347, height, 0.348], [x, height / 2, -1.49], '#9e3830');
    room.box([0.12, height - 0.055, 0.16], [x, height / 2, -1.298], '#c44237');
    room.box([0.627, 0.075, 0.69], [x, 0.047, -1.49], '#6b3f38');
    room.box([0.215, 0.462, 0.151], [x, 1.35, -1.266], '#484c49');
    room.box([0.054, 0.077, 0.018], [x, 1.439, -1.182], '#b9a45d');
  }
  room.box([3.91, 0.17, 0.23], [0, 3.76, -1.47], '#943631');
  room.box([2.64, 0.184, 0.57], [0, deck - 0.249, -0.47], '#a74439');
  room.shadow(0, -0.15, 4.68, 7.2, 0.6);

  const body = vehicleGeometry('car');
  const finish = body.getAttribute('aFinish'), colors = body.getAttribute('color');
  const ink = new THREE.Color('#293541');
  for (let i = 0; i < colors.count; i++) {
    if (finish.getX(i) === 1) colors.setXYZ(i, ink.r, ink.g, ink.b);
  }
  const car = new THREE.Mesh(body, new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xb2b3b6, shininess: 75 }));
  car.position.set(0, deck + 0.013, -0.17);
  room.root.add(car);
  for (const x of [-0.78, 0.78]) {
    const side = Math.sign(x);
    for (const z of [-1.59, 1.21]) {
      const y = deck + 0.343;
      room.rod([x - 0.105, y, z], [x + 0.105, y, z], 0.328, '#24262a', 32);
      room.rod([x + side * 0.103, y, z], [x + side * 0.12, y, z], 0.219, '#64696b', 24);
      room.rod([x + side * 0.12, y, z], [x + side * 0.139, y, z], 0.066, '#b2b4b0', 12);
      for (let i = 0; i < 8; i++) {
        const a = i * halfTurn / 4, u = x + side * 0.135;
        room.rod([u, y + Math.cos(a) * 0.056, z + Math.sin(a) * 0.056],
          [u, y + Math.cos(a + 0.16) * 0.195, z + Math.sin(a + 0.16) * 0.195], 0.02, '#b9bdb9');
      }
    }
  }
  for (const x of [-0.6, 0.6]) {
    room.box([0.35, 0.091, 0.028], [x, deck + 0.665, -2.426], '#c4cbc6');
    room.box([0.35, 0.089, 0.03], [x, deck + 0.794, 2.095], '#8f2b38');
  }
}

function monitorCart(room) {
  const x = 3.18, z = 0.76;
  toolChest(room, x, z, '#727a78', 3);
  room.box([0.63, 0.475, 0.065], [x, 1.48, z + 0.036], '#2d3334');
  room.box([0.093, 0.277, 0.033], [x, 1.16, z + 0.008], '#353938');
  room.panel([0.555, 0.388], [x, 1.489, z + 0.074], (ctx, w, h) => {
    ctx.fillStyle = '#d3d4bf';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#51606a';
    ctx.fillRect(0, 0, w, h * 0.12);
    label(ctx, 'ALIGNMENT', w / 2, h * 0.365, h * 0.101, '#4e5b4e', 800);
    ctx.strokeStyle = '#71995c';
    ctx.lineWidth = h * 0.036;
    ctx.strokeRect(w * 0.31, h * 0.47, w * 0.38, h * 0.285);
    for (const u of [0.29, 0.68]) {
      for (const v of [0.47, 0.69]) {
        ctx.fillStyle = '#9eae54';
        ctx.fillRect(w * u, h * v, w * 0.04, h * 0.096);
      }
    }
  }, 0, true);
}

export function buildAutoShop() {
  const room = new RoomModel(16.5, 14.1, 5.78);
  room.floor(surfacePattern(512, 512, shopFloor), 2.42, 14);
  room.walls('#aaa99e', '#96968b', 0, 1.47);
  room.walls('#c8c6b9', '#aaa99b', 1.47);
  room.baseboards('#6f6c62');
  shopsCeiling(room);
  for (const x of [-2.45, 2.45]) stripe(room, x, 0.02, 0.1, 9.2);
  stripe(room, 0, -4.58, 4.95, 0.095);
  liftedCar(room);
  monitorCart(room);
  toolChest(room, -3.68, -0.5, '#a43832');
  toolChest(room, -5.53, -4.61, '#7b3a35');
  shelfCabinet(room, 0.98, -6.53, 11.7, 1.055, 0.72, 15, '#7a7f73', '#777670');
  for (const x of [-3.7, -1.5, 0.7, 2.9]) {
    room.box([1.86, 0.822, 0.38], [x, 2.02, -6.77], '#676d65');
    room.box([1.77, 0.734, 0.05], [x, 2.02, -6.568], '#83877b');
  }
  for (const x of [-4.92, 5.46]) {
    room.rod([x, 3.53, -6.87], [x, 3.04, -6.69], 0.041, '#66675f');
    for (let i = 0; i < 40; i++) {
      const hanging = (i) => [x + Math.sin(i * 0.72) * 0.135, 3.04 - i * 0.05, -6.52 + Math.cos(i * 0.72) * 0.128];
      room.rod(hanging(i), hanging(i + 1), 0.017, '#c3a43e');
    }
  }
  return room.finish();
}

function lockers(room) {
  for (let i = 0; i < 11; i++) {
    const x = -5.05 + i * 0.408, z = -6.79;
    const paint = i < 2 ? '#424541' : '#888b81';
    room.box([0.403, 1.83, 0.531], [x, 0.995, z], paint);
    room.box([0.362, 1.715, 0.027], [x, 1.006, z + 0.282], paint);
    for (let line = 0; line < 6; line++) {
      room.box([0.229, 0.021, 0.011], [x, 1.62 - 0.041 * line, z + 0.301], '#575d57');
    }
    room.box([0.027, 0.119, 0.02], [x + 0.116, 0.952, z + 0.304], '#545853');
    if (i % 3 === 0) {
      room.round([0.146, 0.156, 0.145], [x, 1.972, z + 0.032], i % 2 ? '#35435a' : '#313436', [0.45, 0.53, 0]);
      room.box([0.16, 0.073, 0.018], [x, 2.024, z + 0.169], '#343d49', [-0.33, 0.1, 0]);
    }
  }
}

function blueCurtain(room, x, center, range) {
  const z0 = center - range / 2;
  for (const z of [z0, z0 + range]) {
    room.rod([x, 0.04, z], [x, 2.1, z], 0.035, '#424441');
    room.box([0.62, 0.04, 0.15], [x, 0.055, z], '#4a4a43');
  }
  room.rod([x, 2.12, z0], [x, 2.12, z0 + range], 0.023, '#676862');
  const n = 52;
  for (let i = 0; i < n; i++) {
    const wave = (i) => x + 0.033 * Math.sin(i * 0.82);
    const a = z0 + i * range / n, b = a + range / n;
    const color = ['#202e58', '#273968', '#304275'][i % 3];
    room.quad([wave(i), 0.163, a], [wave(i), 2.105, a], [wave(i + 1), 2.105, b], [wave(i + 1), 0.163, b], color, [1, 0, 0]);
    room.quad([wave(i) - 0.008, 0.163, a], [wave(i) - 0.008, 2.105, a], [wave(i + 1) - 0.008, 2.105, b], [wave(i + 1) - 0.008, 0.163, b], color, [-1, 0, 0]);
  }
}

function extractionArm(room, x, z) {
  const points = [[x - 0.66, 2.94, z - 0.49], [x - 0.66, 4.31, z - 0.49],
    [x + 0.11, 4.89, z - 0.27], [x + 0.95, 3.69, z + 0.135], [x + 1.05, 2.66, z + 0.57]];
  for (let i = 1; i < points.length; i++) {
    room.rod(points[i - 1], points[i], 0.104, i === 3 ? '#a83f37' : '#474a47', 12);
    room.round([0.121, 0.12, 0.12], points[i], '#59574f');
  }
  room.rod([x + 1.05, 2.54, z + 0.57], [x + 1.05, 2.665, z + 0.57], 0.235, '#51544e', 16);
}

export function buildWeldingShop() {
  const room = new RoomModel(13.6, 14.14, 5.75);
  room.floor(surfacePattern(512, 512, shopFloor), 2.52, 7);
  room.walls('#6f554a', '#b5aa92');
  room.baseboards('#52524b');
  shopsCeiling(room);
  for (const x of [-2.53, 2.09]) stripe(room, x, 0.62, 0.094, 10.46);
  for (const y of [3.89, 4.19]) {
    room.rod([-6.61, y, -6.89], [-6.61, y, 6.88], 0.036, '#8b8679', 8);
    room.rod([-6.61, y, -6.89], [5.51, y, -6.89], 0.031, '#7c796e', 8);
  }
  lockers(room);
  for (const [i, z] of [-3.83, 0.39, 4.63].entries()) {
    const x = 2.8;
    blueCurtain(room, x - 1.35, z - 0.33, 3.24);
    room.shadow(x, z, 3.68, 2.2, 0.51);
    room.box([2.34, 0.082, 1.16], [x, 0.96, z], steel);
    room.box([1.98, 0.055, 0.83], [x, 0.27, z], '#4d514c');
    for (const dx of [-1.02, 1.02]) {
      for (const dz of [-0.48, 0.48])
        room.box([0.081, 0.916, 0.081], [x + dx, 0.481, z + dz], dark);
    }
    room.box([0.55, 0.044, 0.32], [x + 0.615, 1.019, z - 0.142], '#574b42');
    room.box([0.51, 0.719, 0.47], [x + 1.43, 0.44, z - 0.36], i % 2 ? '#506779' : '#a74438');
    room.box([0.365, 0.305, 0.022], [x + 1.43, 0.552, z - 0.11], '#444947');
    extractionArm(room, x, z);
  }
  room.wallPanel('north', 2.84, 2.98, [2.79, 1.44], (ctx, w, h) => {
    ctx.fillStyle = '#994c47';
    ctx.fillRect(0, 0, w, h);
    label(ctx, 'WELDING TECHNOLOGY', w / 2, h * 0.437, h * 0.155, '#e1cdb1', 900);
    ctx.strokeStyle = '#cd9e85';
    ctx.lineWidth = h * 0.017;
    ctx.strokeRect(w * 0.04, h * 0.062, w * 0.92, h * 0.877);
  }, 0.014);
  return room.finish();
}
