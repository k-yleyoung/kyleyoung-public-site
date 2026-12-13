// Furnishings and signs for CTA's imagined pawn shop.
import * as THREE from 'three';
import { armoryModel, ARMORY_STYLES } from './armory-models.js';
import { M, Mesher } from './vehicles-view.js';

const hex = h => new THREE.Color(h).toArray();
const OAK = hex(0x96684a), OAK_END = hex(0x765239), OAK_EDGE = hex(0xb8895e);
const INK = hex(0x203237), FELT = hex(0x283d45), FELT_EDGE = hex(0x405960);
const IRON = hex(0x39484b), BRASS = hex(0xe2bd7f), LINEN = hex(0xe4d5b7);
const LIGHT = hex(0xffdfae), SHELF_LIGHT = hex(0xffebc8), GLASS = hex(0xbce2e5);
const EQUIPMENT = ['pistol', 'shotgun', 'rifle']; // the sign's three panels (the counter sells more)
const ITEM_LABELS = { pistol: 'Compact pistol', shotgun: 'Field shotgun', rifle: 'Range rifle' };
const PACKS = [0x97845b, 0x6e7d76, 0xa3725c, 0xa88d6f, 0x758b8d].map(hex);

export const ARMORY_FINISH = {
  wall: 0xd4cbb8,
  floors: { 'shop floor': [0x82796d, 'tile'], 'back room': [0x918c7f, 'plain'] },
};

function window(m, a, b, c, d, normal) { m.quad(a, b, c, d, GLASS, normal); }

function cabinetBase(m, L, D, h) {
  m.box(L - 0.095, 0.065, D - 0.08, 0, 0.03, 0.013, INK);
  m.box(L - 0.028, h - 0.059, D - 0.032, 0, (h + 0.059) / 2, 0.012, OAK_END);
  const bays = L < 2.6 ? 2 : 3;
  for (let i = 0; i < bays; i++) {
    const x = ((i + 0.5) / bays - 0.5) * (L - 0.073);
    m.box((L - 0.073) / bays - 0.033, h - 0.16, 0.031, x, h * 0.5 + 0.027, -D / 2 + 0.038, OAK);
    m.box(0.15, 0.018, 0.034, x, h - 0.15, -D / 2 + 0.012, BRASS);
  }
  m.box(L, 0.04, D, 0, h - 0.015, 0, IRON);
  m.box(L - 0.035, 0.008, 0.018, 0, h - 0.014, -D / 2 - 0.002, BRASS);
}

function product(m, kind, x, y, z, scale, tilt = 0) {
  m.geometry(armoryModel(kind), null, M(x, y, z, 0, 0, tilt, scale, scale, scale));
}

function placard(m, { width, height, x, y, z, pitch }) {
  m.box(width + 0.013, height + 0.012, 0.014, x, y, z, BRASS, pitch);
}

function casePlacards(kind, L, D, index) {
  const z = -D / 2;
  if (kind === 'armory-showcase') {
    return [
      { id: index % 2 ? 'rifle' : 'shotgun', width: 0.37, height: 0.098, x: -L * 0.14, y: 0.892, z: z + 0.103, pitch: 0.79 },
      { id: 'pistol', width: 0.35, height: 0.091, x: L * 0.28, y: 0.887, z: z + 0.102, pitch: 0.79 },
    ];
  }
  if (kind !== 'armory-wall-display') return [];
  const display = index % 2 === 0 ? [['shotgun', 'pistol'], ['rifle', 'pistol']] : [['pistol', 'shotgun'], ['pistol', 'rifle']];
  return display.flatMap((row, r) => row.map((id, c) => ({ id, width: 0.39, height: 0.10,
    x: (c ? 1 : -1) * L * 0.265, y: 0.76 + r * 0.71, z: z + 0.105, pitch: 0.22 })));
}

// Warm shelf lighting is baked into the case backing, so it doesn't add scene lights or draws.
function displayBacking(m, width, center, y, z, id) {
  const positions = [], colors = [], index = [];
  const accent = hex(ARMORY_STYLES[id].colour);
  const rows = 6, columns = 7;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const u = column / (columns - 1) * 2 - 1, v = row / (rows - 1);
      positions.push(center + u * width / 2, y + (v - 0.50) * 0.41, z);
      const falloff = Math.max(0, 1 - Math.hypot(u * 0.95, (v - 0.60) * 1.48));
      for (let c = 0; c < 3; c++) colors.push(FELT[c] + falloff ** 2 * (0.094 * LIGHT[c] + 0.033 * accent[c]));
      if (column > 0 && row > 0) {
        const b = row * columns + column, a = b - columns;
        index.push(a - 1, b - 1, a, a, b - 1, b);
      }
    }
  }
  const panel = new THREE.BufferGeometry();
  panel.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  panel.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  panel.setIndex(index);
  panel.computeVertexNormals();
  m.geometry(panel, null);
}

function showcase(m, glass, light, L, D, H, index) {
  const deck = 0.83;
  const left = -L / 2 + 0.025, right = L / 2 - 0.025, front = -D / 2, rear = D / 2;
  const top = H - 0.015, y0 = deck + 0.022;
  cabinetBase(m, L, D, deck);
  m.box(L - 0.114, 0.028, D - 0.105, 0, deck + 0.014, 0, FELT);
  for (const x of [left, right]) {
    for (const z of [front, rear]) m.box(0.037, top - deck, 0.037, x, (top + deck) / 2, z, IRON);
    m.box(0.037, 0.032, D + 0.021, x, top, 0, IRON);
  }
  for (const z of [front, rear]) m.box(L - 0.02, 0.032, 0.037, 0, top, z, IRON);
  light.box(L - 0.11, 0.012, 0.014, 0, top - 0.022, front + 0.041, SHELF_LIGHT);
  window(glass, [left,y0,front], [right,y0,front], [right,top,front], [left,top,front], [0,0,-1]);
  window(glass, [left,y0,rear], [right,y0,rear], [right,top,rear], [left,top,rear], [0,0,1]);
  window(glass, [left,y0,rear], [left,y0,front], [left,top,front], [left,top,rear], [-1,0,0]);
  window(glass, [right,y0,rear], [right,y0,front], [right,top,front], [right,top,rear], [1,0,0]);
  window(glass, [left,top,front], [right,top,front], [right,top,rear], [left,top,rear], [0,1,0]);
  const labels = casePlacards('armory-showcase', L, D, index);
  const long = labels[0].id;
  m.box(L * 0.54, 0.068, D * 0.48, -L * 0.11, deck + 0.061, 0.05, FELT_EDGE, 0.14);
  m.box(L * 0.22, 0.064, D * 0.42, L * 0.285, deck + 0.059, 0.05, FELT_EDGE, 0.14);
  product(m, long, -L * 0.16, deck + 0.172, 0.034, 1.17, 0.06);
  product(m, 'pistol', L * 0.27, deck + 0.197, 0.037, 1.38, -0.12);
  for (const label of labels) placard(m, label);
}

function wallDisplay(m, glass, light, L, D, H, index) {
  const base = 0.62, top = H - 0.09, left = -L / 2 + 0.032, right = L / 2 - 0.032;
  const front = -D / 2 + 0.018, back = D / 2;
  cabinetBase(m, L, D, base);
  m.box(L - 0.045, H - base - 0.04, 0.082, 0, (H + base) / 2, back - 0.048, FELT);
  for (const x of [left, right]) m.box(0.063, H - base, D, x, (H + base) / 2, 0, OAK_END);
  for (let i = 0; i < 4; i++) {
    const y = base + (top - base) * (i + 0.04) / 4;
    m.box(L - 0.14, 0.013, 0.014, 0, y, back - 0.099, FELT_EDGE);
  }
  m.box(L, 0.118, D + 0.018, 0, H - 0.059, 0.009, OAK);
  m.box(L - 0.095, 0.012, 0.031, 0, H - 0.082, front - 0.018, BRASS);
  m.box(0.039, top - base, 0.034, 0, (top + base) / 2, front, IRON);
  for (const x of [-L * 0.265, L * 0.265]) {
    m.box(L * 0.45, 0.040, D * 0.74, x, base + 0.10, 0.033, IRON);
    m.box(L * 0.45, 0.040, D * 0.74, x, base + 0.81, 0.033, IRON);
    light.box(L * 0.43, 0.011, 0.019, x, top - 0.039, front + 0.051, SHELF_LIGHT);
  }
  for (const label of casePlacards('armory-wall-display', L, D, index)) {
    const { id, x } = label;
    const y = label.y + 0.16;
    const mounts = id === 'pistol' ? [-0.08, 0.093] : [-0.25, 0.23];
    displayBacking(m, L * 0.39, x, y, back - 0.117, id);
    for (const dx of mounts) {
      m.box(0.062, 0.036, 0.112, x + dx, y - 0.075, back - 0.168, IRON);
      m.box(0.042, 0.013, 0.106, x + dx, y - 0.051, back - 0.181, BRASS);
    }
    product(m, id, x - (id === 'pistol' ? 0.078 : 0.122), y, back - 0.18, id === 'pistol' ? 1.43 : 1.08, 0.09);
    placard(m, label);
  }
  window(glass, [left,base,front], [right,base,front], [right,top,front], [left,top,front], [0,0,-1]);
}

function feature(m, light, L, D, H) {
  m.box(L, H, D - 0.027, 0, H / 2, 0.01, OAK_END);
  for (let i = 0; i < 15; i++) {
    const x = L * ((i + 0.5) / 15 - 0.5);
    m.box(L / 15 - 0.026, H - 0.11, 0.054, x, H / 2 + 0.024, -D / 2 + 0.04, i % 3 === 0 ? OAK_EDGE : OAK);
  }
  m.box(L - 0.2, 0.064, D, 0, H - 0.062, 0, INK);
  light.box(L - 0.36, 0.014, 0.042, 0, H - 0.10, -D / 2 + 0.012, LIGHT);
  m.box(L * 0.89, 0.70, 0.047, 0, H - 0.57, -D / 2 + 0.021, BRASS);
  m.box(L * 0.86, 0.648, 0.036, 0, H - 0.57, -D / 2 + 0.002, INK);
  m.box(L - 0.32, 0.49, 0.031, 0, 0.53, -D / 2 + 0.026, INK);
  m.box(L - 0.49, 0.018, 0.015, 0, 0.70, -D / 2 + 0.005, OAK_EDGE);
  for (let i = 0; i < 6; i++) m.box(0.029, 0.17, 0.018, L * ((i + 0.5) / 6 - 0.5), 0.49, -D / 2 + 0.004, IRON, 0, 0, -0.34);
}

function stock(m, L, D, H, theme) {
  for (const x of [-L / 2 + 0.024, L / 2 - 0.024]) {
    for (const z of [-D / 2 + 0.027, D / 2 - 0.027]) m.box(0.047, H, 0.046, x, H / 2, z, IRON);
  }
  const rowY = [0.17, H * 0.41, H * 0.74];
  for (const [row, y] of rowY.entries()) {
    m.box(L, 0.038, D, 0, y, 0, IRON);
    m.box(L - 0.085, 0.009, 0.014, 0, y + 0.009, -D / 2 - 0.001, BRASS);
    for (let col = 0; col < 4; col++) {
      const x = L * ((col + 0.5) / 4 - 0.5);
      const h = 0.128 + (theme + row + col * 3) % 5 * 0.028;
      const w = (L - 0.22) / 4, depth = D - 0.088, z = 0.006;
      m.box(w, h, depth, x, y + 0.023 + h / 2, z, PACKS[(theme + col + row * 2) % PACKS.length]);
      // Labels sit flush on the package, only the front face is visible.
      const l=x-w*.33,r=x+w*.33,b=y+.05+h*.55,f=z-depth/2-.007;
      m.quad([l,b,f],[r,b,f],[r,b+.025,f],[l,b+.025,f],LINEN,[0,0,-1]);
      m.quad([l+.02,b+.009,f-.002],[x,b+.009,f-.002],[x,b+.014,f-.002],[l+.02,b+.014,f-.002],IRON,[0,0,-1]);
      m.box(w, 0.017, depth + 0.006, x, y + 0.021 + h, z, FELT_EDGE);
    }
  }
}

function pawnDisplay(m,kind,L,D,H) {
  const face=[0,0,-1];
  const covers=[0xd77e43,0xbf4949,0x639892,0x475671,0x8a5e7b,0xedd09b].map(hex);
  if(kind==='pawn-records'){
    m.box(L,H-.21,D,0,(H-.21)*.5,0,OAK_END);
    m.box(L+.038,.062,D+.028,0,H-.222,0,BRASS);
    for(let i=0;i<6;i++){
      const x=L*((i+.5)/6-.5);
      m.box(.355,.282,D-.057,x,H-.058,.006,INK);
      for(let j=0;j<9;j++){
        const z=.359-j*.089,front=j===8;
        const y=H+.122-.006*j;
        m.quad([x-.16,y,z],[x+.16,y,z],[x+.16,y,z-.077],[x-.16,y,z-.077],covers[(i+j)%6],[0,1,0]);
        if(front){
          m.quad([x-.16,y,z-.077],[x+.16,y,z-.077],[x+.16,y-.285,z-.095],[x-.16,y-.285,z-.095],covers[i],face);
          m.quad([x-.113,y-.193,z-.105],[x+.024,y-.076,z-.105],[x+.13,y-.181,z-.105],[x+.01,y-.25,z-.105],LINEN,face);
        }
      }
      m.box(.367,.053,.046,x,H+.094,.36,OAK_EDGE);
    }
    return;
  }
  m.box(L,H,.12,0,H/2,D*.5-.061,INK);
  m.box(L,.3,D,0,.15,0,OAK);
  m.box(L,.05,D,0,H-.027,0,BRASS);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.568;
    m.box(.068,.856,.078,x,1.256,-.098,OAK_EDGE);
    m.box(.106,.194,.082,x,1.725,-.098,covers[i]);
    const points=[[0,.362],[.168,.41],[.215,.513],[.169,.644],[.101,.722],[.135,.841],[.043,.942],[-.043,.942],[-.135,.841],[-.101,.722],[-.169,.644],[-.215,.513],[-.168,.41]];
    for(const [j,[u,v]] of points.entries()){
      const [q,r]=points[(j+1)%points.length];
      m.tri([x,.618,-.213],[x+u,v,-.213],[x+q,r,-.213],covers[i],face);
      m.quad([x+u,v,-.213],[x+q,r,-.213],[x+q,r,-.053],[x+u,v,-.053],OAK_END,[u,v-.632,0]);
    }
    m.beam([x,.633,-.21],[x,.633,-.219],.068,.068,INK,8);
    m.box(.149,.03,.018,x,.499,-.217,BRASS);
  }
}

export function armoryProp(m, panes, glow, p, L, D, H, index, transform) {
  const glass = new Mesher(), light = new Mesher();
  switch (p.kind) {
    case 'pawn-guitars': case 'pawn-records': pawnDisplay(m,p.kind,L,D,H); break;
    case 'counter': cabinetBase(m, L, D, H); break;
    case 'armory-showcase': showcase(m, glass, light, L, D, H, index); break;
    case 'armory-wall-display': wallDisplay(m, glass, light, L, D, H, index); break;
    case 'armory-feature-wall': feature(m, light, L, D, H); break;
    case 'armory-stock-shelf': stock(m, L, D, H, index); break;
    default: return false;
  }
  if (glass.p.length) panes.geometry(glass.build(), null, transform);
  if (light.p.length) glow.geometry(light.build(), null, transform);
  return true;
}

export function armoryFloor(m, layout) {
  const room = layout.rooms.find(r => r.name === 'shop floor');
  if (!room) return;
  const rot = -layout.entry[2];
  const tx = Math.cos(rot), tz = -Math.sin(rot);
  const fx = -tz, fz = tx;
  const alongX = Math.abs(tx) > 0.5;
  const width = alongX ? room.w : room.d, depth = alongX ? room.d : room.w;
  const mark = (x, z, w, d, color) => m.box(w, 0.009, d, room.x + x * tx + z * fx, 0.007,
    room.z + x * tz + z * fz, color, 0, rot);
  for (const side of [-1, 1]) mark(side * (width / 2 - 0.48), 0, 0.083, depth - 0.52, FELT);
  mark(0, 0.17, 1.25, depth * 0.65, FELT);
  for (const side of [-1, 1]) mark(side * 0.525, 0.17, 0.036, depth * 0.65 - 0.2, BRASS);
}

export function armoryCeiling(m, r, y, panel) {
  const { x, z, w, d } = r;
  const alongX = w > d;
  const length = alongX ? w : d, span = alongX ? d : w;
  const direction = alongX ? 0 : Math.PI / 2;
  const slab = hex(0xd1c6b4), tube = hex(0x938575);
  panel(m, [x - w / 2, y, z - d / 2], [w,0,0], [0,0,d], slab, [0,-1,0], 1.70);
  const anchors = r.name === 'shop floor' ? [-0.28, 0, 0.28] : [0];
  for (const shift of anchors) {
    const across = shift * span;
    const box = (a, b, c, offset, drop, color) => m.box(a, b, c, x + (alongX ? offset : across), y - drop,
      z + (alongX ? across : offset), color, 0, direction);
    box(length - 2.0, 0.049, 0.062, 0, 0.035, tube);
    const lights = Math.max(2, Math.ceil(length / 5.7));
    for (let j = 0; j < lights; j++) {
      const offset = length * ((j + 0.5) / lights - 0.5);
      box(0.87, 0.065, 0.14, offset, 0.075, IRON);
      box(0.78, 0.016, 0.097, offset, 0.112, LIGHT);
    }
  }
}

export function armoryGlass(panes) {
  if (!panes.p.length) return null;
  const glass = new THREE.Mesh(panes.build(), new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.17, depthWrite: false, toneMapped: false,
  }));
  glass.name = 'Ridge & Rail display glass';
  return glass;
}

export function armorySign(group, layout) {
  const backdrop = layout.props.find(p => p.kind === 'armory-feature-wall');
  if (!backdrop || typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 320;
  const ink = canvas.getContext('2d');
  if (!ink) return;
  ink.fillStyle = '#233237';
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.strokeStyle = '#dcba82';
  ink.lineWidth = 5;
  ink.strokeRect(14, 14, 996, 196);
  ink.lineWidth = 8;
  ink.beginPath();
  ink.moveTo(66, 147); ink.lineTo(111, 78); ink.lineTo(136, 110); ink.lineTo(159, 68); ink.lineTo(209, 147);
  ink.stroke();
  ink.beginPath();
  ink.moveTo(81, 157); ink.lineTo(194, 157);
  ink.stroke();
  ink.fillStyle = '#fff2d5';
  ink.font = '700 87px system-ui, sans-serif';
  ink.fillText('ROGERS', 252, 110, 695);
  ink.fillStyle = '#dcba82';
  ink.font = '600 32px system-ui, sans-serif';
  ink.fillText('PAWN & GUN     •     TRADE DESK', 258, 169);
  const labelRects = {};
  for (const [index, id] of EQUIPMENT.entries()) {
    const x = 17 + index * 336, y = 240;
    labelRects[id] = [x, y, 318, 66];
    ink.fillStyle = '#253b40';
    ink.fillRect(x, y, 318, 66);
    ink.fillStyle = '#' + ARMORY_STYLES[id].colour.toString(16).padStart(6, '0');
    ink.fillRect(x + 12, y + 12, 15, 42);
    ink.fillStyle = '#fff0d4';
    ink.font = '650 37px system-ui, sans-serif';
    ink.fillText(ITEM_LABELS[id], x + 42, y + 46, 267);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const positions = [], uv = [], triangles = [];
  const layoutSize = p => Math.abs(Math.sin(p.rot)) > 0.5 ? [p.d, p.w] : [p.w, p.d];
  const add = (p, x, y, z, w, h, pitch, [left, top, width, height]) => {
    const a = Math.cos(p.rot), b = Math.sin(p.rot), rise = Math.cos(pitch), depth = Math.sin(pitch);
    const i = positions.length / 3;
    for (const [du, dv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const u = x + (0.5 - du) * w, offset = (dv - 0.5) * h;
      const v = z + offset * depth;
      positions.push(p.x + a * u - b * v, y + offset * rise, p.z + b * u + a * v);
      uv.push((left + du * width) / canvas.width, 1 - (top + (1 - dv) * height) / canvas.height);
    }
    triangles.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const [width, depth] = layoutSize(backdrop);
  add(backdrop, 0, backdrop.h - 0.57, -depth / 2 - 0.021, width * 0.858, 0.626, 0, [0, 0, 1024, 224]);
  for (const [index, p] of layout.props.entries()) {
    const [L, D] = layoutSize(p);
    for (const label of casePlacards(p.kind, L, D, index)) {
      const { id, x, y, z, width, height, pitch } = label;
      add(p, x, y + 0.009 * Math.sin(pitch), z - 0.009 * Math.cos(pitch), width, height, pitch, labelRects[id]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(triangles);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  mesh.userData.ownedTexture = map;
  mesh.name = 'Ridge & Rail wordmark';
  group.add(mesh);
}

export function armoryRegister(display) {
  const housing = new Mesher(), glow = new Mesher();
  housing.box(0.55, 0.04, 0.36, 0.60, 0.02, -0.047, INK);
  housing.box(0.094, 0.19, 0.086, 0.60, 0.136, 0.035, IRON);
  housing.box(0.42, 0.23, 0.048, 0.60, 0.265, -0.006, INK, -0.18);
  housing.box(0.27, 0.021, 0.041, 0.60, 0.177, -0.051, BRASS);
  housing.box(0.22, 0.042, 0.17, 0.26, 0.036, -0.15, IRON);
  glow.box(0.30, 0.111, 0.008, 0.60, 0.281, -0.038, FELT_EDGE, -0.18);
  glow.box(0.10, 0.013, 0.008, 0.54, 0.29, -0.043, BRASS, -0.18);
  housing.box(0.68, 0.013, 0.38, -0.46, 0.012, -0.045, FELT);
  housing.box(0.24, 0.027, 0.16, -0.32, 0.028, -0.080, LINEN);
  for (let k = 0; k < 3; k++) {
    const x = -0.70 + k * 0.089;
    housing.box(0.071, 0.019, 0.14, x, 0.024, -0.040, PACKS[k]);
  }
  const unit = new THREE.Mesh(housing.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  unit.name = 'Ridge & Rail checkstand';
  display.add(unit, new THREE.Mesh(glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true })));
}
