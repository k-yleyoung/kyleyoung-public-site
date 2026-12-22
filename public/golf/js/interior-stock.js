// Everything printed or patterned inside the plain public rooms (place-view.js): rows of goods for the
// shelves, labels, menus, notices and pictures, and the surfaces (boards, tiles, brick, pressed tin,
// drop ceiling). One canvas per visit holds what that room uses, so a stocked shop is one texture and
// a couple of draws. Brands and wording are made up; nothing is copied from a photograph.
// References for the look of the stock: the Hy-Vee, Mid-Town Grocery, Westlake, Maurices, Friends
// Clothing, Donut Palace and Healthy Living interiors in the Desktop photos.
import * as THREE from 'three';

const SIDE = 1024;
const GUTTER = 12;
const TONES = ['#c8352c', '#1f6fb2', '#f2b632', '#2f8a57', '#7a3f9a', '#e2722a', '#1d9aa3', '#b8264f', '#41536b', '#f0e6c8'];
const SOFT = ['#d9c7a8', '#8e5a3c', '#a9b7a0', '#c9a7a0', '#5f7f8c', '#e6dfcf', '#7a6a86', '#b98b4f', '#46584a', '#d4d8d6'];
const CLOTH = ['#2c3a55', '#7b2b34', '#d8cdb0', '#4f5a66', '#94a58c', '#c9a0a0', '#22252b', '#b5653d', '#e9e6de', '#5d7f97'];
const SPINES = ['#7a2f2b', '#27415f', '#c9a24c', '#2f5a41', '#e0d6bf', '#5b3a66', '#1f2329', '#a8562f'];
const PLASTIC = ['#f4f4f0', '#d8302a', '#2b6cb0', '#f2c230', '#3b8f5a', '#1e2226'];

/** Rows of goods: [shape, width range, height range] in metres, the colours, and the aisle's name. */
export const GOODS = Object.freeze({
  pantry: { title: 'GROCERY', of: [['box', 0.1, 0.17, 0.2, 0.25], ['can', 0.07, 0.08, 0.11, 0.13], ['jar', 0.07, 0.1, 0.12, 0.17]], tones: TONES },
  snacks: { title: 'SNACKS', of: [['bag', 0.13, 0.2, 0.18, 0.25]], tones: TONES },
  candy: { title: 'CANDY', of: [['bag', 0.08, 0.13, 0.12, 0.17], ['box', 0.06, 0.12, 0.08, 0.14]], tones: TONES },
  household: { title: 'HOUSEHOLD', of: [['bottle', 0.09, 0.14, 0.2, 0.25], ['box', 0.15, 0.22, 0.16, 0.24]], tones: PLASTIC },
  care: { title: 'HEALTH', of: [['bottle', 0.05, 0.08, 0.12, 0.2], ['box', 0.06, 0.1, 0.1, 0.16]], tones: [...PLASTIC, '#b7d3cf', '#e8c9d2'] },
  auto: { title: 'AUTO', of: [['bottle', 0.1, 0.13, 0.2, 0.25], ['box', 0.1, 0.2, 0.12, 0.2]], tones: ['#1e2226', '#d8302a', '#f2c230', '#2b6cb0', '#e9e9e4'] },
  tools: { title: 'TOOLS', of: [['peg', 0.07, 0.13, 0.17, 0.24]], tones: ['#d8302a', '#f2c230', '#1e2226', '#9aa0a5', '#2b6cb0'] },
  electrical: { title: 'ELECTRICAL', of: [['peg', 0.07, 0.11, 0.14, 0.22], ['box', 0.08, 0.14, 0.1, 0.18]], tones: ['#f2c230', '#f4f4f0', '#2b6cb0', '#d8302a'] },
  plumbing: { title: 'PLUMBING', of: [['peg', 0.08, 0.14, 0.14, 0.22], ['can', 0.09, 0.11, 0.12, 0.2]], tones: ['#f4f4f0', '#c9cdd0', '#b87333', '#2b6cb0'] },
  paint: { title: 'PAINT', of: [['can', 0.15, 0.17, 0.18, 0.2]], tones: ['#f4f4f0', '#dfe6ea', '#b8c4c8', '#d8302a', '#efe2b8'] },
  garden: { title: 'LAWN & GARDEN', of: [['bag', 0.18, 0.26, 0.2, 0.25], ['bottle', 0.09, 0.13, 0.18, 0.24]], tones: ['#3b8f5a', '#7fae3f', '#f2c230', '#6b4a2c', '#d8302a'] },
  feed: { title: 'FEED & SEED', of: [['bag', 0.26, 0.38, 0.2, 0.25]], tones: ['#e6dcc0', '#c8352c', '#2f8a57', '#d9a23c', '#f1ede0'] },
  workwear: { title: 'WORKWEAR', of: [['fold', 0.24, 0.32, 0.12, 0.24]], tones: ['#a7713a', '#2c3a55', '#4f5a42', '#22252b', '#7b2b34'] },
  dairy: { title: 'DAIRY', of: [['bottle', 0.1, 0.14, 0.2, 0.25], ['box', 0.08, 0.1, 0.18, 0.24]], tones: ['#f7f7f2', '#e9f0f5', '#c8352c', '#2b6cb0', '#7fb069'] },
  drinks: { title: 'COLD DRINKS', of: [['bottle', 0.06, 0.075, 0.2, 0.25], ['can', 0.065, 0.065, 0.12, 0.13]], tones: TONES },
  pets: { title: 'PET CARE', of: [['peg', 0.09, 0.14, 0.16, 0.24], ['box', 0.08, 0.13, 0.12, 0.2]], tones: ['#2f8a57', '#f2b632', '#2b6cb0', '#d8302a', '#f4f4f0', '#7a3f9a'] },
  phones: { title: 'PHONES', of: [['peg', 0.09, 0.11, 0.17, 0.23]], tones: ['#1e2226', '#e8e8e4', '#b4287a', '#2b6cb0', '#d6d0c4'] },
  gifts: { title: 'GIFTS', of: [['jar', 0.07, 0.1, 0.1, 0.16], ['frame', 0.12, 0.2, 0.14, 0.23], ['vase', 0.09, 0.14, 0.13, 0.24], ['can', 0.08, 0.1, 0.08, 0.1]], tones: SOFT },
  antiques: { title: 'ANTIQUES', of: [['vase', 0.09, 0.16, 0.12, 0.25], ['frame', 0.13, 0.22, 0.14, 0.24], ['book', 0.03, 0.05, 0.16, 0.22], ['can', 0.09, 0.13, 0.1, 0.18]], tones: ['#6b4327', '#a57c43', '#d9cdb0', '#3f5a5e', '#8c2f2b', '#e7e1cf', '#54452f'] },
  books: { title: 'BOOKS', of: [['book', 0.022, 0.05, 0.18, 0.25]], tones: SPINES },
  records: { title: 'RECORDS', of: [['book', 0.012, 0.02, 0.22, 0.24]], tones: [...SPINES, '#e2722a', '#1d9aa3'] },
  bolts: { title: 'COTTONS', of: [['bolt', 0.06, 0.08, 0.23, 0.25]], tones: [...SOFT, ...CLOTH, '#c8352c', '#f2b632'] },
  knits: { title: 'KNITS', of: [['fold', 0.26, 0.34, 0.1, 0.24]], tones: CLOTH },
  handbags: { title: 'HANDBAGS', of: [['purse', 0.2, 0.3, 0.18, 0.25]], tones: ['#8e5a3c', '#22252b', '#b98b4f', '#7b2b34', '#d8cdb0'] },
  jewelry: { title: 'JEWELRY', of: [['peg', 0.05, 0.08, 0.12, 0.2]], tones: ['#f7f3ea', '#e9e2d2', '#cfe0dd', '#e8d2d2'] },
  donuts: { title: 'DONUTS', of: [['donut', 0.095, 0.105, 0.1, 0.1]], tones: ['#c98a45', '#5b3320', '#d99a55', '#e9a9b6', '#f2e6d2', '#c98a45'] },
  bottles: { title: 'BAR', of: [['bottle', 0.065, 0.085, 0.2, 0.25]], tones: ['#6b3a16', '#c98a2c', '#dfe7ea', '#2f5a41', '#8c2f1c', '#1e2226'] },
  cartons: { title: 'STOCK', of: [['carton', 0.2, 0.36, 0.14, 0.24]], tones: ['#b08a5e', '#a67f53', '#bd976a', '#9c774c'] },
  binders: { title: 'FILES', of: [['book', 0.045, 0.07, 0.22, 0.25]], tones: ['#f4f4f0', '#27415f', '#1f2329', '#7a2f2b', '#5f7f8c'] },
  trophies: { title: 'AWARDS', of: [['cup', 0.09, 0.14, 0.16, 0.25], ['frame', 0.14, 0.2, 0.14, 0.2]], tones: ['#c9a24c', '#b9bec2', '#a57c43'] },
  toys: { title: 'CHRISTMAS ROOM', of: [['box', 0.1, 0.18, 0.1, 0.2], ['jar', 0.07, 0.1, 0.12, 0.2], ['vase', 0.1, 0.14, 0.14, 0.24]], tones: ['#c8352c', '#2f8a57', '#f0e6c8', '#c9a24c', '#e2722a'] },
  bread: { title: 'BAKERY', of: [['bag', 0.14, 0.2, 0.12, 0.18]], tones: ['#c98a45', '#e4c48d', '#a5652f', '#f2e6d2'] },
});

const rand = (seed) => { let s = (seed % 2147483646) + 1; return () => (s = (s * 48271) % 2147483647) / 2147483647; };
const seedOf = (text) => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; };
const FONT = 'Arial,Helvetica,sans-serif';

function words(g, text, size, x, y, colour, max, align = 'center', weight = 'bold', family = FONT) {
  g.fillStyle = colour; g.font = `${weight} ${size}px ${family}`;
  g.textAlign = align; g.textBaseline = 'middle'; g.fillText(text, x, y, max);
}

/** One article standing on (or hanging above) the shelf line y = b, top at t. */
function article(g, shape, x, b, w, h, tone, r) {
  const t = b - h;
  const light = 'rgba(255,255,255,0.75)', dim = 'rgba(0,0,0,0.22)';
  g.fillStyle = tone;
  if (shape === 'box' || shape === 'carton') {
    g.fillRect(x, t, w, h);
    if (shape === 'carton') { g.fillStyle = 'rgba(90,60,30,0.5)'; g.fillRect(x, t + h * 0.08, w, 2); g.fillStyle = 'rgba(240,232,214,0.8)'; g.fillRect(x + w * 0.6, t + h * 0.45, w * 0.3, h * 0.28); } else {
      g.fillStyle = light; g.fillRect(x + w * 0.12, t + h * 0.1, w * 0.76, h * 0.2);
      g.fillStyle = TONES[Math.floor(r() * TONES.length)]; g.beginPath(); g.ellipse(x + w / 2, t + h * 0.58, w * 0.3, h * 0.18, 0, 0, 7); g.fill();
      g.fillStyle = light; g.fillRect(x + w * 0.2, t + h * 0.85, w * 0.6, h * 0.05);
    }
    g.fillStyle = dim; g.fillRect(x + w - 2, t, 2, h);
  } else if (shape === 'can' || shape === 'jar') {
    g.fillRect(x, t, w, h);
    g.fillStyle = light; g.fillRect(x, t + h * 0.35, w, h * 0.32);
    g.fillStyle = shape === 'jar' ? '#c9b27a' : '#c9cdd0'; g.fillRect(x, t, w, Math.max(3, h * 0.12));
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + w * 0.18, t, w * 0.14, h); g.fillStyle = dim; g.fillRect(x + w * 0.82, t, w * 0.18, h);
  } else if (shape === 'bottle') {
    g.fillRect(x, t + h * 0.28, w, h * 0.72); g.fillRect(x + w * 0.32, t + h * 0.08, w * 0.36, h * 0.24);
    g.fillStyle = '#f2f0ea'; g.fillRect(x + w * 0.3, t, w * 0.4, h * 0.1); g.fillStyle = light; g.fillRect(x + w * 0.06, t + h * 0.48, w * 0.88, h * 0.3);
    g.fillStyle = TONES[Math.floor(r() * 9)]; g.fillRect(x + w * 0.06, t + h * 0.56, w * 0.88, h * 0.1); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x + w * 0.14, t + h * 0.3, w * 0.12, h * 0.68);
  } else if (shape === 'bag') {
    g.beginPath(); g.moveTo(x + w * 0.06, t); g.lineTo(x + w * 0.94, t); g.quadraticCurveTo(x + w * 1.04, t + h * 0.5, x + w * 0.96, b); g.lineTo(x + w * 0.04, b); g.quadraticCurveTo(x - w * 0.04, t + h * 0.5, x + w * 0.06, t); g.fill();
    g.fillStyle = light; g.fillRect(x + w * 0.06, t, w * 0.88, 3); g.beginPath(); g.ellipse(x + w / 2, t + h * 0.38, w * 0.34, h * 0.15, -0.15, 0, 7); g.fill();
    g.fillStyle = SOFT[Math.floor(r() * 4)]; g.beginPath(); g.ellipse(x + w / 2, t + h * 0.72, w * 0.28, h * 0.14, 0, 0, 7); g.fill();
  } else if (shape === 'peg') {
    g.fillStyle = '#f3f1ea'; g.fillRect(x, 4, w, h); g.fillStyle = tone; g.fillRect(x, 4, w, h * 0.3); g.fillStyle = '#6d7276'; g.fillRect(x + w / 2 - 2, 6, 4, 4);
    g.fillStyle = TONES[Math.floor(r() * 9)]; g.fillRect(x + w * 0.26, h * 0.45, w * 0.48, h * 0.42); g.fillStyle = '#2b2f33'; g.fillRect(x + w * 0.4, h * 0.5, w * 0.2, h * 0.3);
  } else if (shape === 'book' || shape === 'bolt') {
    g.fillRect(x, t, w - 1, h);
    if (shape === 'bolt') { g.fillStyle = 'rgba(255,255,255,0.35)'; for (let k = 0; k < 5; k++) g.fillRect(x + (k % 2) * w * 0.45, t + (k + 0.4) * h / 5, w * 0.35, h * 0.06); g.fillStyle = '#efe8d8'; g.fillRect(x + w * 0.35, b - h * 0.16, w * 0.3, h * 0.12); } else {
      g.fillStyle = 'rgba(246,232,190,0.8)'; g.fillRect(x + 1, t + h * 0.16, w - 3, 2); g.fillRect(x + 1, t + h * 0.76, w - 3, 2); g.fillRect(x + w * 0.35, t + h * 0.28, Math.max(1, w * 0.25), h * 0.36);
    }
    g.fillStyle = dim; g.fillRect(x + w - 2, t, 1, h);
  } else if (shape === 'fold') {
    const n = Math.max(3, Math.round(h / 13));
    for (let k = 0; k < n; k++) { g.fillStyle = k % 3 === 2 ? CLOTH[Math.floor(r() * CLOTH.length)] : tone; g.beginPath(); g.roundRect?.(x, b - (k + 1) * h / n, w, h / n - 1.5, 4); g.fill(); g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x + 3, b - (k + 1) * h / n + 1, w - 6, 2); }
  } else if (shape === 'purse') {
    g.strokeStyle = tone; g.lineWidth = 4; g.beginPath(); g.ellipse(x + w / 2, t + h * 0.42, w * 0.24, h * 0.4, 0, Math.PI, 0); g.stroke();
    g.beginPath(); g.roundRect?.(x, t + h * 0.38, w, h * 0.62, 8); g.fill(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 4, t + h * 0.56, w - 8, 2); g.fillStyle = '#d9b65a'; g.fillRect(x + w / 2 - 4, t + h * 0.54, 8, 7);
  } else if (shape === 'vase') {
    g.beginPath(); g.ellipse(x + w / 2, b - h * 0.34, w / 2, h * 0.34, 0, 0, 7); g.fill(); g.fillRect(x + w * 0.34, t, w * 0.32, h * 0.5); g.fillRect(x + w * 0.24, t, w * 0.52, h * 0.06);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + w * 0.12, b - h * 0.42, w * 0.76, h * 0.06); g.beginPath(); g.ellipse(x + w * 0.32, b - h * 0.45, w * 0.07, h * 0.12, 0, 0, 7); g.fill();
  } else if (shape === 'frame') {
    g.fillRect(x, t, w, h); g.fillStyle = '#f4efe2'; g.fillRect(x + 5, t + 5, w - 10, h - 10); g.fillStyle = SOFT[Math.floor(r() * SOFT.length)]; g.fillRect(x + 10, t + 10, w - 20, h - 20);
    g.fillStyle = 'rgba(70,90,70,0.6)'; g.fillRect(x + 10, t + h * 0.62, w - 20, h * 0.38 - 10);
  } else if (shape === 'donut') {
    const cy = b - w * 0.46;
    g.fillStyle = '#b97b3c'; g.beginPath(); g.ellipse(x + w / 2, cy, w * 0.5, w * 0.44, 0, 0, 7); g.fill(); g.fillStyle = tone; g.beginPath(); g.ellipse(x + w / 2, cy - 2, w * 0.44, w * 0.36, 0, 0, 7); g.fill();
    if (r() > 0.55) for (let k = 0; k < 14; k++) { g.fillStyle = TONES[k % 8]; g.fillRect(x + w * (0.18 + r() * 0.64), cy - w * 0.28 + r() * w * 0.5, 4, 2); }
    g.fillStyle = '#6d4320'; g.beginPath(); g.ellipse(x + w / 2, cy, w * 0.12, w * 0.1, 0, 0, 7); g.fill();
  } else if (shape === 'cup') {
    g.fillRect(x + w * 0.2, b - h * 0.16, w * 0.6, h * 0.16); g.fillRect(x + w * 0.44, b - h * 0.45, w * 0.12, h * 0.32); g.beginPath(); g.ellipse(x + w / 2, t + h * 0.22, w * 0.36, h * 0.36, 0, 0, Math.PI); g.fill();
    g.strokeStyle = tone; g.lineWidth = 3; g.beginPath(); g.ellipse(x + w / 2, t + h * 0.32, w * 0.48, h * 0.16, 0, 0, 7); g.stroke();
  }
}

/** Repeating surfaces, in greys (the wall or floor colour multiplies them). Each is `size` metres square. */
export const SURFACES = Object.freeze({
  plain: { size: 1.2, paint(g, s) { g.fillStyle = '#fbfbfb'; g.fillRect(0, 0, s, s); speck(g, s, 260, 0.05, 2); } },
  tile: { size: 1.2, paint(g, s) { squares(g, s, 4, '#ffffff', '#f1f1f1', '#c2c0bb', 1.5); } },
  check: { size: 1.2, paint(g, s) { squares(g, s, 4, '#ffffff', '#5a5d60', '#c9c7c2', 1); } },
  tiles: { size: 0.6, paint(g, s) { squares(g, s, 4, '#ffffff', '#dcd6d0', '#efe7da', 3); } },
  slate: { size: 1.2, paint(g, s) { bond(g, s, 4, 2, ['#f4f4f4', '#dadada', '#e7e7e7'], '#b2b0ab', 2.5); } },
  brick: { size: 1.2, paint(g, s) { bond(g, s, 16, 6, ['#ffffff', '#dccfc8', '#eadfd9', '#c6b4ab', '#f3e9e3'], '#d9cfc2', 2); } },
  board: { size: 1.2, paint(g, s) { boards(g, s, 15); } },
  plank: { size: 1.2, paint(g, s) { boards(g, s, 7); } },
  carpet: { size: 0.8, paint(g, s) { g.fillStyle = '#eeeeee'; g.fillRect(0, 0, s, s); speck(g, s, 2600, 0.16, 2); } },
  slab: { size: 1.6, paint(g, s) { g.fillStyle = '#f2f2f0'; g.fillRect(0, 0, s, s); speck(g, s, 700, 0.05, 5); g.fillStyle = 'rgba(80,78,72,0.4)'; g.fillRect(0, 0, s, 1.5); g.fillRect(0, 0, 1.5, s); } },
  mosaic: { size: 0.6, paint(g, s) { squares(g, s, 16, '#ffffff', '#ece9df', '#cfcabb', 1); } },
  marble: { size: 1.2, paint(g, s) {
    g.fillStyle = '#f1f0ea'; g.fillRect(0, 0, s, s); const r = rand(7);
    for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(${k % 3 ? '96,110,96' : '255,255,255'},${0.12 + r() * 0.22})`; g.lineWidth = 1 + r() * 4; const x = r() * s; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * s, s * 0.3, x + (r() - 0.5) * s, s * 0.7, x, s); g.stroke(); }
    g.fillStyle = 'rgba(70,72,62,0.55)'; g.fillRect(0, 0, 1.5, s); } },
  bead: { size: 0.6, paint(g, s) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s); for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(0,0,0,0.42)'; g.fillRect(k * s / 8, 0, 2, s); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(k * s / 8 + 2, 0, 3, s); } } },
  panel: { size: 1.2, paint(g, s) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s); for (const k of [0, 1]) { const x = k * s / 2 + s * 0.05, w = s * 0.4; g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 3; g.strokeRect(x, s * 0.08, w, s * 0.84); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5; g.strokeRect(x + 4, s * 0.08 + 4, w, s * 0.84); } } },
  rib: { size: 0.9, paint(g, s) { for (let k = 0; k < 6; k++) { const x = k * s / 6; g.fillStyle = '#ffffff'; g.fillRect(x, 0, s / 6, s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, 0, 3, s); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x + s / 12, 0, s / 12, s); } } },
  slat: { size: 0.6, paint(g, s) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s); for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, k * s / 8, s, 3); g.fillStyle = 'rgba(0,0,0,0.13)'; g.fillRect(0, k * s / 8 + 3, s, 3); } } },
  pegs: { size: 0.4, paint(g, s) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(0,0,0,0.5)'; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) g.fillRect((i + 0.4) * s / 12, (j + 0.4) * s / 12, 2.5, 2.5); } },
  tin: { size: 0.6, paint(g, s) {
    g.fillStyle = '#ededed'; g.fillRect(0, 0, s, s); g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 3; g.strokeRect(1, 1, s - 2, s - 2);
    g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 2; g.strokeRect(s * 0.12, s * 0.12, s * 0.76, s * 0.76); g.strokeStyle = '#ffffff'; g.strokeRect(s * 0.14, s * 0.14, s * 0.76, s * 0.76);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.fillStyle = k % 2 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.9)'; g.beginPath(); g.ellipse(s / 2 + Math.cos(a) * s * 0.17, s / 2 + Math.sin(a) * s * 0.17, s * 0.14, s * 0.06, a, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.05, 0, 7); g.fill(); } },
  drop: { size: 1.2, paint(g, s) { g.fillStyle = '#f0efea'; g.fillRect(0, 0, s, s); speck(g, s, 900, 0.14, 1.6); g.fillStyle = 'rgba(90,88,82,0.42)'; g.fillRect(0, 0, s, 2); g.fillRect(0, 0, 2, s); g.fillRect(0, s / 2, s, 2); g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(0, 2, s, 2); g.fillRect(2, 0, 2, s); g.fillRect(0, s / 2 + 2, s, 2); } },
});

function speck(g, s, n, alpha, size) { const r = rand(91); for (let k = 0; k < n; k++) { g.fillStyle = `rgba(${k % 2 ? '255,255,255' : '40,38,34'},${alpha})`; g.fillRect(r() * s, r() * s, 1 + r() * size, 1 + r() * size); } }
function squares(g, s, n, a, b, grout, line) {
  const r = rand(17), t = s / n;
  g.fillStyle = grout; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? b : a; g.fillRect(i * t + line / 2, j * t + line / 2, t - line, t - line); g.fillStyle = `rgba(60,56,50,${r() * 0.07})`; g.fillRect(i * t, j * t, t, t); }
}
function bond(g, s, rows, cols, tones, mortar, line) {
  const r = rand(33), h = s / rows, w = s / cols;
  g.fillStyle = mortar; g.fillRect(0, 0, s, s);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i * w + (j % 2) * w / 2; g.fillStyle = tones[Math.floor(r() * tones.length)];
    g.fillRect(x + line / 2, j * h + line / 2, w - line, h - line); if (x + w > s) g.fillRect(x - s + line / 2, j * h + line / 2, w - line, h - line);
  }
}
function boards(g, s, n) {
  const r = rand(5), h = s / n;
  for (let j = 0; j < n; j++) {
    const v = Math.round(206 + r() * 49), cut = r() * s;
    g.fillStyle = `rgb(${v},${v - 4},${v - 9})`; g.fillRect(0, j * h, s, h);
    for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(70,44,22,${0.05 + r() * 0.1})`; g.fillRect(0, j * h + r() * h, s, 1); }
    g.fillStyle = 'rgba(40,24,12,0.5)'; g.fillRect(0, j * h, s, 1.2); g.fillRect(cut, j * h, 1.6, h);
  }
}

const PICTURES = ['prairie', 'barn', 'river', 'certificate', 'portrait', 'map', 'quilt', 'train'];
function picture(kind) {
  return (g, w, h) => {
    const frame = kind === 'certificate' ? '#2a2320' : ['#5a3a22', '#1f1d1b', '#8a6b3c'][kind.length % 3];
    g.fillStyle = frame; g.fillRect(0, 0, w, h); g.fillStyle = '#f3eee1'; g.fillRect(6, 6, w - 12, h - 12);
    const x = 14, y = 14, W = w - 28, H = h - 28;
    g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip();
    if (kind === 'certificate') { g.fillStyle = '#faf6ea'; g.fillRect(x, y, W, H); words(g, 'CERTIFICATE', 11, w / 2, y + 14, '#3a3a3a', W); for (let k = 0; k < 4; k++) { g.fillStyle = '#8c8880'; g.fillRect(x + W * 0.2, y + 28 + k * 9, W * 0.6, 2); } g.fillStyle = '#b8862c'; g.beginPath(); g.arc(x + W * 0.78, y + H * 0.8, 7, 0, 7); g.fill(); } else if (kind === 'map') { g.fillStyle = '#e6e0c6'; g.fillRect(x, y, W, H); g.strokeStyle = '#a8a088'; g.lineWidth = 1; for (let k = 1; k < 8; k++) { g.beginPath(); g.moveTo(x + k * W / 8, y); g.lineTo(x + k * W / 8, y + H); g.moveTo(x, y + k * H / 8); g.lineTo(x + W, y + k * H / 8); g.stroke(); } g.strokeStyle = '#5f8aa6'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y + H * 0.7); g.bezierCurveTo(x + W * 0.3, y + H * 0.4, x + W * 0.6, y + H, x + W, y + H * 0.6); g.stroke(); } else if (kind === 'quilt') { for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { g.fillStyle = [...SOFT, ...CLOTH][(i * 7 + j * 5) % 20]; g.fillRect(x + i * W / 6, y + j * H / 6, W / 6 + 1, H / 6 + 1); g.fillStyle = '#efe6d2'; g.beginPath(); g.moveTo(x + i * W / 6, y + j * H / 6); g.lineTo(x + (i + 1) * W / 6, y + j * H / 6); g.lineTo(x + i * W / 6, y + (j + 1) * H / 6); g.fill(); } } else if (kind === 'portrait') { g.fillStyle = '#b9ab90'; g.fillRect(x, y, W, H); g.fillStyle = '#5c4a38'; g.fillRect(x + W * 0.2, y + H * 0.3, W * 0.6, H * 0.5); g.fillStyle = '#e8dcc0'; for (let k = 0; k < 4; k++) g.fillRect(x + W * (0.25 + k * 0.13), y + H * 0.38, W * 0.07, H * 0.14); g.fillStyle = '#6f6350'; g.fillRect(x, y + H * 0.8, W, H * 0.2); } else {
      const sky = g.createLinearGradient(0, y, 0, y + H); sky.addColorStop(0, '#8fb6d0'); sky.addColorStop(1, '#f1dcb8'); g.fillStyle = sky; g.fillRect(x, y, W, H);
      g.fillStyle = '#8c9a4c'; g.fillRect(x, y + H * 0.6, W, H * 0.4); g.fillStyle = '#c9a94e'; g.beginPath(); g.ellipse(x + W * 0.3, y + H * 0.95, W * 0.6, H * 0.28, 0, 0, 7); g.fill();
      if (kind === 'barn') { g.fillStyle = '#9b2f26'; g.fillRect(x + W * 0.5, y + H * 0.42, W * 0.28, H * 0.26); g.beginPath(); g.moveTo(x + W * 0.47, y + H * 0.43); g.lineTo(x + W * 0.64, y + H * 0.24); g.lineTo(x + W * 0.81, y + H * 0.43); g.fill(); } else if (kind === 'river') { g.fillStyle = '#6f9db8'; g.beginPath(); g.moveTo(x + W * 0.5, y + H * 0.6); g.lineTo(x + W * 0.95, y + H); g.lineTo(x + W * 0.35, y + H); g.fill(); } else if (kind === 'train') { g.fillStyle = '#23262a'; g.fillRect(x + W * 0.12, y + H * 0.48, W * 0.66, H * 0.16); g.fillRect(x + W * 0.18, y + H * 0.36, W * 0.08, H * 0.14); g.fillStyle = 'rgba(240,240,240,0.8)'; g.beginPath(); g.ellipse(x + W * 0.4, y + H * 0.26, W * 0.24, H * 0.08, 0, 0, 7); g.fill(); }
    }
    g.restore();
  };
}

/** The printed sheet of one room: cells painted once, found again by key. */
export class Print {
  /** `tall`: twice the height, for shops with many kinds of stock. */
  constructor(tall = false) {
    this.high = tall ? 2 * SIDE : SIDE;
    this.cells = new Map();
    this.x = 0; this.y = 0; this.row = 0;
    if (typeof document !== 'undefined') {
      this.canvas = document.createElement('canvas');
      this.canvas.width = SIDE; this.canvas.height = this.high;
      this.g = this.canvas.getContext('2d');
    }
    this.white = this.cell('white', 24, 24, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 24, 24); }, -8);
  }

  /** The uv rectangle [u0, v0, u1, v1] of a cell; `pad` pixels of repeated edge keep neighbours out of its mips. */
  cell(key, w, h, paint, pad = 0) {
    const known = this.cells.get(key);
    if (known) return known;
    const out = Math.max(0, pad), W = w + 2 * out + 2, H = h + 2 * out + 2;
    if (this.x + W > SIDE) { this.x = 0; this.y += this.row; this.row = 0; }
    if (this.y + H > this.high) return this.cells.get('white') ?? [0, 0, 1, 1]; // the sheet is full: plain colour
    const x = this.x + out + 1, y = this.y + out + 1, g = this.g;
    this.x += W; this.row = Math.max(this.row, H);
    if (g) {
      g.save(); g.beginPath(); g.rect(x - out, y - out, w + 2 * out, h + 2 * out); g.clip();
      for (const dx of out ? [-w, 0, w] : [0]) for (const dy of out ? [-h, 0, h] : [0]) { g.save(); g.translate(x + dx, y + dy); paint(g, w, h); g.restore(); }
      g.restore();
    }
    const inset = pad < 0 ? -pad : pad ? 0 : 0.5;
    const uv = [(x + inset) / SIDE, 1 - (y + h - inset) / this.high, (x + w - inset) / SIDE, 1 - (y + inset) / this.high];
    this.cells.set(key, uv);
    return uv;
  }

  surface(name) { const s = SURFACES[name] ?? SURFACES.plain; return this.cell('s/' + name, 144, 144, (g, w) => s.paint(g, w), GUTTER); }

  /** A shelf's worth of goods, 1.3 m by 0.26 m, on a clear ground. */
  goods(name, variant = 0) {
    const kind = GOODS[name] ?? GOODS.pantry;
    return this.cell(`g/${name}/${variant}`, 500, 92, (g, W, H) => {
      const r = rand(seedOf(name) + variant * 7919), px = W / 1.3, py = H / 0.26;
      for (let x = 3; x < W - 8;) {
        const [shape, w0, w1, h0, h1] = kind.of[Math.floor(r() * kind.of.length)];
        const w = (w0 + r() * (w1 - w0)) * px, h = (h0 + r() * (h1 - h0)) * py, tone = kind.tones[Math.floor(r() * kind.tones.length)];
        // The same article stands two or three deep along the shelf, as a shop faces its stock.
        const same = shape === 'book' || shape === 'bolt' || shape === 'donut' ? 1 : 1 + Math.floor(r() * 3);
        for (let k = 0; k < same && x + w < W - 2; k++) { article(g, shape, x, H, w, h, tone, r); x += w + 2; }
        if (x + w0 * px >= W - 2) break;
        if (r() > 0.93) x += 14;
      }
    });
  }

  tags() { return this.cell('tags', 250, 14, (g, w, h) => { g.fillStyle = '#e9e7df'; g.fillRect(0, 0, w, h); for (let k = 0; k < 8; k++) { g.fillStyle = k % 4 === 1 ? '#f6d24a' : '#ffffff'; g.fillRect(6 + k * 31, 1, 20, 12); g.fillStyle = '#2b2f33'; g.fillRect(9 + k * 31, 4, 9, 6); } }); }

  /** A sign: one or more lines on a coloured board. */
  sign(text, { bg = '#1f4f7a', fg = '#ffffff', aspect = 4, edge = null, serif = false, px = 56 } = {}) {
    const lines = String(text).split('\n');
    const h = Math.round(px * Math.min(2.4, lines.length > 1 ? 0.7 * lines.length : 1)), w = Math.min(500, Math.round(h * aspect));
    return this.cell(`t/${text}/${bg}/${fg}/${w}`, w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      if (edge) { g.strokeStyle = edge; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8); }
      lines.forEach((line, i) => words(g, line, Math.min(h / lines.length * 0.62, 1.75 * w / Math.max(4, line.length)), w / 2, h * (i + 0.53) / lines.length, fg, w - 14, 'center', 'bold', serif ? 'Georgia,serif' : FONT));
    });
  }

  /** A menu board: a heading and [name, price] rows. */
  menu(title, rows, { bg = '#24282b', fg = '#f4efe0', accent = '#f2b632' } = {}) {
    return this.cell(`m/${title}/${rows[0]?.[0]}/${rows.length}`, 220, 150, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = accent; g.fillRect(0, 0, w, 28); words(g, title, 18, w / 2, 15, bg, w - 12);
      rows.slice(0, 7).forEach(([name, price], i) => { words(g, name, 12, 10, 42 + i * 16, fg, 150, 'left'); words(g, price, 12, w - 10, 42 + i * 16, accent, 50, 'right'); });
    });
  }

  picture(n) { const kind = PICTURES[n % PICTURES.length]; return this.cell('p/' + kind, 112, 88, picture(kind)); }

  notices() {
    return this.cell('notices', 180, 120, (g, w, h) => {
      g.fillStyle = '#7a5634'; g.fillRect(0, 0, w, h); g.fillStyle = '#c39a68'; g.fillRect(6, 6, w - 12, h - 12); const r = rand(3);
      for (let k = 0; k < 11; k++) { const x = 10 + (k % 5) * 33 + r() * 5, y = 11 + Math.floor(k / 5) * 35 + r() * 6; g.fillStyle = ['#ffffff', '#f7f0a8', '#cfe6f2', '#f5c9c2', '#d7ecc6'][k % 5]; g.fillRect(x, y, 26, 30); g.fillStyle = '#555'; for (let j = 0; j < 4; j++) g.fillRect(x + 4, y + 8 + j * 5, 18 - (j % 2) * 5, 1.5); g.fillStyle = '#c8352c'; g.fillRect(x + 12, y + 2, 3, 3); }
    });
  }

  screen(n = 0) {
    return this.cell('tv/' + n, 128, 74, (g, w, h) => {
      g.fillStyle = '#0d0f12'; g.fillRect(0, 0, w, h); g.fillStyle = ['#2d7a3c', '#25548c'][n % 2]; g.fillRect(4, 4, w - 8, h - 8);
      if (n % 2) { g.fillStyle = '#f2b632'; g.beginPath(); g.arc(34, 30, 11, 0, 7); g.fill(); words(g, 'WEATHER', 13, 84, 22, '#fff', 74); words(g, '41°', 22, 84, 44, '#fff', 74); } else { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1; for (let k = 1; k < 9; k++) { g.beginPath(); g.moveTo(4 + k * 13, 4); g.lineTo(4 + k * 13, h - 4); g.stroke(); } for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? '#f4f4f0' : '#c8352c'; g.fillRect(24 + (k * 37) % 80, 16 + (k * 17) % 38, 4, 7); } }
      g.fillStyle = 'rgba(12,14,18,0.8)'; g.fillRect(4, h - 15, w - 8, 11); words(g, n % 2 ? 'LIVINGSTON COUNTY' : 'HOME 21   AWAY 17', 8, w / 2, h - 9, '#fff', w - 16);
    });
  }

  clock() { return this.cell('clock', 64, 64, (g) => { g.fillStyle = '#23262a'; g.beginPath(); g.arc(32, 32, 31, 0, 7); g.fill(); g.fillStyle = '#fbf8ef'; g.beginPath(); g.arc(32, 32, 26, 0, 7); g.fill(); g.strokeStyle = '#23262a'; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.lineWidth = k % 3 ? 1.5 : 3; g.beginPath(); g.moveTo(32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20); g.lineTo(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24); g.stroke(); } g.lineWidth = 3; g.beginPath(); g.moveTo(32, 32); g.lineTo(42, 24); g.moveTo(32, 32); g.lineTo(28, 13); g.stroke(); }); }

  foliage(n = 0) {
    return this.cell('leaf/' + n, 120, 120, (g, w, h) => {
      const r = rand(40 + n);
      for (let k = 0; k < 46; k++) { const a = -Math.PI * (0.06 + r() * 0.88), l = h * (0.35 + r() * 0.58), x = w / 2 + Math.cos(a) * l * 0.52, y = h + Math.sin(a) * l; g.strokeStyle = ['#2f5a34', '#3f7440', '#5a8f4a'][k % 3]; g.lineWidth = 3 + r() * 4; g.beginPath(); g.moveTo(w / 2, h); g.quadraticCurveTo(w / 2 + (x - w / 2) * 0.35, y + 12, x, y); g.stroke(); if (n) { g.fillStyle = ['#c8352c', '#f2b632', '#e9a9b6', '#ffffff', '#7a3f9a', '#e2722a'][k % 6]; g.beginPath(); g.arc(x, y, 5 + r() * 4, 0, 7); g.fill(); } }
    });
  }

  texture() {
    if (!this.canvas) return null;
    const map = new THREE.CanvasTexture(this.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  }
}
