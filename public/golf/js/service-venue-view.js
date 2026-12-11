import * as THREE from 'three';
import { SERVICE_COUNTER } from './service-venue-layout.js';

const STEEL = 0x858989;
const DARK = 0x303234;
const PAPER = 0xeee1c7;
const WOOD = 0x976749;

/** A few modelled clusters per venue are merged into the ordinary interior mesh. */
export function serviceProp(m, venue, kind, w, d, height, hex) {
  const [, accent, contrast] = venue.colours;
  const front = -d / 2;
  const box = (width, h, depth, x, y, z, colour) => m.box(width, h, depth, x, y, z, hex(colour));
  const jar = (x, z, y, h, radius, colour) =>
    m.beam([x, y, z], [x, y + h, z], radius, radius * 0.93, hex(colour), 9);
  const base = (h, colour) => {
    box(w - 0.08, h - 0.11, d - 0.10, 0, (h - 0.02) / 2, 0.045, colour);
    box(w - 0.09, 0.065, d - 0.12, 0, 0.04, 0.03, DARK);
    box(w, 0.072, d, 0, h - 0.036, 0, PAPER);
  };

  switch (kind) {
    case SERVICE_COUNTER: {
      const display = venue.service === 'display';
      base(0.96, display ? WOOD : accent);
      const divisions = Math.floor(w / 0.7);
      for (let i = 0; i < divisions; i++)
        box(0.027, 0.71, 0.026, (i / divisions - 0.5) * (w - 0.20) + 0.05, 0.49, front + 0.022, contrast);
      box(w - 0.12, 0.052, 0.026, 0, 0.76, front + 0.015, contrast);
      const terminal = w * 0.22;
      box(0.36, 0.035, 0.27, -terminal, 0.976, 0.09, DARK);
      box(0.079, 0.18, 0.065, -terminal, 1.07, 0.11, STEEL);
      box(0.31, 0.18, 0.036, -terminal, 1.15, 0.06, DARK);
      box(0.27, 0.14, 0.011, -terminal, 1.15, 0.037, 0x85aaa9);
      if (display) {
        box(0.50, 0.045, 0.29, terminal, 0.984, -0.05, 0x76628e);
        box(0.41, 0.009, 0.22, terminal, 1.01, -0.05, PAPER);
        return true;
      }
      box(0.66, 0.031, 0.44, terminal, 0.978, 0.01, contrast);
      box(0.55, 0.015, 0.33, terminal, 1.00, 0.01, PAPER);
      jar(terminal + 0.185, 0.10, 1.005, 0.16, 0.049, accent);
      jar(terminal + 0.185, 0.10, 1.162, 0.016, 0.052, PAPER);
      if (venue.service === 'pizza') {
        box(0.23, 0.045, 0.25, terminal - 0.105, 1.031, 0.03, 0xc47940);
        box(0.185, 0.012, 0.20, terminal - 0.105, 1.06, 0.03, 0xf1b955);
        for (const [x, z] of [[-0.04, -0.04], [0.04, 0.05], [0.05, -0.035]])
          jar(terminal - 0.105 + x, z + 0.03, 1.065, 0.008, 0.026, 0xa34333);
      } else if (venue.service === 'taco') {
        for (const offset of [-0.13, 0.03]) {
          box(0.13, 0.043, 0.20, terminal + offset, 1.029, -0.018, 0xdca652);
          box(0.105, 0.023, 0.19, terminal + offset, 1.06, -0.018, 0x677849);
        }
      } else {
        const x = terminal - 0.12;
        jar(x, -0.023, 1.006, 0.029, 0.093, 0xc47d3a);
        jar(x, -0.023, 1.033, 0.026, 0.095, 0x79503b);
        jar(x, -0.023, 1.061, 0.012, 0.098, 0x768552);
        jar(x, -0.023, 1.072, 0.044, 0.092, 0xd19b53);
      }
      return true;
    }
    case 'kitchen line': {
      base(0.92, STEEL);
      const style = venue.service;
      const hot = w * 0.28;
      if (style === 'pizza') {
        box(w * 0.62, 0.85, d * 0.88, -w * 0.13, 1.35, 0.039, STEEL);
        for (const y of [1.15, 1.53]) {
          box(w * 0.54, 0.22, 0.035, -w * 0.13, y, front + 0.023, DARK);
          box(w * 0.49, 0.046, 0.049, -w * 0.13, y + 0.096, front - 0.004, PAPER);
        }
      } else if (style === 'carhop') {
        for (let i = 0; i < 3; i++) {
          const x = -w * 0.31 + i * 0.32;
          box(0.19, 0.55, 0.24, x, 1.23, 0.19, STEEL);
          box(0.22, 0.11, 0.37, x, 1.49, 0.12, DARK);
          jar(x, -0.02, 0.925, 0.23, 0.075, PAPER);
        }
      } else {
        box(hot * 1.72, 0.17, d * 0.76, -hot, 0.995, 0, DARK);
        box(hot * 1.82, 0.17, d * 0.95, -hot, 1.93, 0.025, STEEL);
        for (let i = 0; i < 4; i++) {
          const x = -hot + (i - 1.5) * hot * 0.41;
          const ingredients = [0xb65f38, 0xb9a662, 0x719248, 0x98633c];
          box(hot * 0.36, 0.045, d * 0.57, x, 1.095, -0.015, STEEL);
          if (style === 'taco') box(hot * 0.28, 0.018, d * 0.46, x, 1.125, -0.015, ingredients[i]);
          else box(hot * 0.30, 0.018, style === 'grill' ? 0.41 : 0.25, x, 1.125, -0.015, 0x54504b);
        }
      }
      const fountain = w * 0.28;
      box(w * 0.25, 0.74, d * 0.71, fountain, 1.3, 0.10, DARK);
      box(w * 0.23, 0.22, 0.063, fountain, 1.55, front + 0.3, accent);
      for (let i = 0; i < 4; i++)
        box(0.085, 0.055, 0.053, fountain + (i - 1.5) * 0.16, 1.38, front + 0.28, PAPER);
      return true;
    }
    case 'display island':
    case 'display millwork': {
      const tall = kind === 'display millwork';
      base(tall ? 0.80 : 0.66, WOOD);
      for (const x of [-w / 2 + 0.04, w / 2 - 0.04])
        box(0.065, height - 0.60, d - 0.07, x, (height + 0.60) / 2, 0, accent);
      box(w, 0.056, d * 0.67, 0, height - 0.028, d * 0.08, DARK);
      for (const y of tall ? [0.84, 1.25, 1.68] : [0.71]) {
        box(w - 0.12, 0.047, d * 0.63, 0, y - 0.021, 0.025, PAPER);
        const count = Math.min(9, Math.floor(w / 0.26));
        for (let i = 0; i < count; i++) {
          const x = w * 0.84 * ((i + 0.5) / count - 0.5);
          const paint = i % 3 ? accent : contrast;
          if (i % 2) jar(x, 0.02, y, 0.145, 0.063, paint);
          else box(0.135, 0.16, 0.09, x, y + 0.08, 0.02, paint);
          box(0.091, 0.051, 0.012, x, y + 0.073, -0.048, PAPER);
        }
      }
      return true;
    }
    case 'service booth': {
      const edge = d * 0.38;
      for (const side of [-1, 1]) {
        box(w, 0.42, 0.42, 0, 0.21, side * edge, DARK);
        box(w, 0.086, 0.41, 0, 0.46, side * edge, accent);
        box(w, 0.52, 0.075, 0, 0.761, side * (d / 2 - 0.039), accent);
        box(w - 0.02, 0.023, 0.076, 0, 1.03, side * (d / 2 - 0.04), contrast);
      }
      box(0.11, 0.72, 0.11, 0, 0.36, 0, DARK);
      box(w - 0.22, 0.065, 0.54, 0, 0.735, 0, venue.service === 'pizza' ? WOOD : PAPER);
      box(0.22, 0.11, 0.11, w * 0.32, 0.809, 0.075, STEEL);
      return true;
    }
    case 'service bench':
      box(w - 0.06, 0.24, d - 0.04, 0, 0.23, 0, DARK);
      box(w, 0.12, d - 0.05, 0, 0.42, 0, accent);
      box(w, 0.38, 0.11, 0, 0.66, d / 2 - 0.056, contrast);
      return true;
    case 'order screen':
      box(w * 0.93, 0.046, d, 0, 0.023, 0, DARK);
      box(0.17, 1.45, 0.14, 0, 0.77, 0.02, STEEL);
      box(w, 0.65, 0.115, 0, 1.33, 0.026, DARK);
      box(w - 0.09, 0.55, 0.015, 0, 1.33, -0.037, 0xc3d4cc);
      for (const x of [-0.13, 0.13]) for (const y of [1.20, 1.38])
        box(0.20, 0.128, 0.012, x, y, -0.046, x > 0 ? accent : contrast);
      box(0.16, 0.05, 0.04, 0.17, 0.97, -0.056, DARK);
      return true;
    case 'pickup shelf':
      for (const x of [-w / 2 + 0.022, w / 2 - 0.021])
        box(0.043, 1.5, d, x, 0.75, 0, DARK);
      for (const y of [0.31, 0.72, 1.15]) {
        box(w, 0.037, d, 0, y, 0, WOOD);
        box(0.32, 0.17, 0.28, y < 0.6 ? -0.29 : 0.11, y + 0.10, 0, PAPER);
      }
      box(w, 0.18, d * 0.32, 0, 1.45, front + 0.10, accent);
      return true;
    case 'tray return':
      box(w, 0.97, d, 0, 0.485, 0, DARK);
      box(w * 0.79, 0.18, 0.024, 0, 0.76, front - 0.004, 0x171716);
      box(w * 0.96, 0.06, d, 0, 1.01, 0, contrast);
      box(w * 0.85, 0.019, d * 0.76, 0, 1.055, -0.025, PAPER);
      return true;
    default: return false;
  }
}

/** Tile bands at the counter mark where to line up. Fixtures and trim remain batched. */
export function serviceInteriorDetails(m, glow, layout, venue, hex, fixtures) {
  const counter = layout.props.find(p => p.kind === SERVICE_COUNTER);
  if (!counter) return;
  const c = Math.cos(counter.rot), s = Math.sin(counter.rot);
  const frontDepth = (Math.abs(s) > 0.5 ? counter.w : counter.d) / 2;
  const box = (target, w, h, d, u, y, v, colour) => target.box(w, h, d,
    counter.x + u * c - v * s, y, counter.z + v * c + u * s, hex(colour), 0, -counter.rot);
  const [, accent, , floor] = venue.colours;
  box(m, 2.15, 0.01, 1.0, 0, 0.01, -frontDepth - 0.66, floor);
  for (const u of [-1.03, 1.03]) box(m, 0.035, 0.008, 0.94, u, 0.018, -frontDepth - 0.66, accent);
  for (const { x, y, z, yaw } of fixtures.pendants) {
    m.box(0.028, 0.096, 0.028, x, y + 0.199, z, hex(DARK), 0, yaw);
    m.box(0.51, 0.15, 0.30, x, y + 0.083, z, hex(accent), 0, yaw);
    m.box(0.20, 0.038, 0.21, x, y + 0.241, z, hex(STEEL), 0, yaw);
    glow.box(0.41, 0.016, 0.24, x, y, z, hex(0xffe9c6), 0, yaw);
  }
  const room = layout.rooms[0];
  const trim = venue.service === 'pizza' || venue.service === 'display' ? WOOD : accent;
  const entry = layout.doors.find(door => door.exit);
  for (const [ax, az, bx, bz] of layout.walls) {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    if (len < 1.1) continue;
    const tx = dx / len, tz = dz / len;
    const x = (ax + bx) / 2, z = (az + bz) / 2;
    const side = Math.sign((room.z - z) * tx - (room.x - x) * tz);
    const nx = -tz * side, nz = tx * side;
    const face = (w, h, along, height, out, shade) => {
      const corner = (u, y) => [x + tx * (along + u) + nx * out, height + y, z + tz * (along + u) + nz * out];
      m.quad(corner(-w / 2, -h / 2), corner(w / 2, -h / 2), corner(w / 2, h / 2), corner(-w / 2, h / 2),
        hex(shade), [nx, 0, nz]);
    };
    face(len - 0.06, 0.84, 0, 0.49, 0.091, trim);
    face(len - 0.06, 0.039, 0, 0.94, 0.099, DARK);
    const front = entry && Math.abs((entry.x - x) * nx + (entry.z - z) * nz) < 0.08;
    if (front && len > 3.3) {
      const window = Math.min(4.4, len - 0.74);
      const glass = venue.service === 'display' ? 0x8a869f : 0x819696;
      face(window + 0.09, 1.25, 0, 1.62, 0.110, DARK);
      face(window - 0.02, 1.16, 0, 1.62, 0.122, glass);
      face(window - 0.02, 0.52, 0, 1.921, 0.124, venue.service === 'display' ? 0xb1a7bf : 0xb2c4c0);
      for (const u of [-0.20, 0.20]) face(0.049, 1.16, u * window, 1.62, 0.13, PAPER);
      face(window, 0.043, 0, 1.40, 0.131, PAPER);
      face(window + 0.045, 0.052, 0, 1.01, 0.139, STEEL);
      continue;
    }
    const panels = Math.min(4, Math.floor(len / 6.4));
    for (let i = 0; i < panels; i++) {
      const at = len * ((i + 0.5) / panels - 0.5);
      face(1.28, 0.98, at, 1.62, 0.111, DARK);
      face(1.18, 0.88, at, 1.62, 0.122, PAPER);
      face(1.06, 0.76, at, 1.62, 0.132, i % 2 ? accent : trim);
      for (let j = 0; j < 3; j++)
        face(0.12 + j * 0.044, 0.36 + j * 0.10, at + (j - 1) * 0.22, 1.56 + j * 0.037, 0.142, venue.colours[2]);
    }
  }
}

export function serviceMenuBoard(group, layout, venue) {
  const wall = layout.props.find(p => p.kind === (venue.food ? 'kitchen line' : 'display millwork'));
  if (!wall || !globalThis.document) return;
  const board = document.createElement('canvas');
  board.width = 1024;
  board.height = 200;
  const ctx = board.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#24252a';
  ctx.fillRect(0, 0, 1024, 200);
  ctx.fillStyle = venue.exterior[2];
  ctx.fillRect(0, 0, 1024, 61);
  ctx.fillStyle = '#fff6eb';
  ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(venue.food ? venue.sign + '   •   ORDER HERE' : 'CODES   •   RECEPTION', 512, 30);
  const options = venue.food?.map(item => item.name + '   $' + item.price) ?? ['Welcome desk', 'Display gallery'];
  for (let i = 0; i < options.length; i++) {
    ctx.fillStyle = i % 2 ? '#393837' : '#333135';
    ctx.fillRect(i * 503 + 13, 72, 496, 115);
    ctx.fillStyle = '#fff0df';
    ctx.font = '600 29px system-ui, sans-serif';
    ctx.fillText(options[i], i * 503 + 261, 129, 465);
  }
  const map = new THREE.CanvasTexture(board);
  map.colorSpace = THREE.SRGBColorSpace;
  const width = Math.min(Math.max(wall.w, wall.d) * 0.85, 4.3);
  const menu = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.67),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  const distance = (Math.abs(Math.sin(wall.rot)) > 0.5 ? wall.w : wall.d) / 2 + 0.095;
  menu.name = venue.food ? 'local order board' : 'local dispensary board';
  menu.position.set(wall.x + Math.sin(wall.rot) * distance, 2.23, wall.z - Math.cos(wall.rot) * distance);
  menu.rotation.y = Math.PI - wall.rot;
  menu.userData.ownedTexture = map;
  group.add(menu);
}
