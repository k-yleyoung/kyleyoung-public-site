// Goods for the plain shops (a convenience store, a general store, a market, a store's shop floor):
// gondola shelving packed with packages of different sizes and shapes under printed labels of made-up
// local brands, shelf-edge price tags, reach-in coolers that glow with drinks behind the glass under a
// lit header, a counter with an impulse rack and a thank-you card, and department signs on the walls.
// Reference: the Mid-Town Grocery aisle and the supercenter's merchandise aisle in the Desktop photos
// (white shelving, dense mixed stock, yellow shelf tags, a pale painted block wall).
// All the printing shares one canvas atlas and one draw; no outside images, fonts or real brands.
import * as THREE from 'three';

const CELL = 128, SIDE = 1024, PER = SIDE / CELL;

/** Made-up brands and goods by aisle. */
export const AISLES = {
  snacks: { title: 'SNACKS', brands: ['Prairie Gold', 'Crisp Co.', 'Hornet', 'Riverbend'], goods: ['Potato Chips', 'Pretzels', 'Corn Puffs', 'Popcorn'] },
  candy: { title: 'CANDY', brands: ['Sweet Mo', 'Choco-Lot', 'Fizz', 'Sugar Mill'], goods: ['Chocolate', 'Gummies', 'Mints', 'Caramels'] },
  pantry: { title: 'GROCERY', brands: ['Grand River', 'Sunfield', 'Livingston', 'Old Mill'], goods: ['Corn Flakes', 'Soup', 'Pasta', 'Beans'] },
  household: { title: 'HOUSEHOLD', brands: ['Clearline', 'Fresh Day', 'HomeWorks', 'Bright'], goods: ['Detergent', 'Paper Towels', 'Dish Soap', 'Batteries'] },
  care: { title: 'HEALTH', brands: ['Daily', 'Relief', 'Wellspring', 'Care+'], goods: ['Pain Relief', 'Vitamins', 'Bandages', 'Lotion'] },
  auto: { title: 'AUTO', brands: ['Route 65', 'MotorMate', 'Highway', 'Torque'], goods: ['Motor Oil', 'Wiper Fluid', 'Coolant', 'Air Freshener'] },
};
const DRINKS = { title: 'COLD DRINKS', brands: ['Fizzle', 'Riverside', 'Spring Hill', 'Kick'], goods: ['Cola', 'Lemon-Lime', 'Water', 'Energy'] };
const TONES = ['#c8352c', '#1f6fb2', '#f2b632', '#2f8a57', '#7a3f9a', '#e2722a', '#1d9aa3', '#b8264f', '#41536b', '#f0e6c8'];

class Atlas {
  constructor() {
    this.cells = new Map();
    this.pos = [];
    this.uv = [];
    if (typeof document === 'undefined') return;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = SIDE;
    this.g = this.canvas.getContext('2d');
  }

  /** The uv rectangle of a printed cell, painted once. */
  cell(key, paint) {
    let uv = this.cells.get(key);
    if (uv) return uv;
    const i = this.cells.size;
    if (i >= PER * PER) return this.cells.values().next().value;
    const x = (i % PER) * CELL, y = Math.floor(i / PER) * CELL;
    uv = [(x + 1) / SIDE, 1 - (y + CELL - 1) / SIDE, (x + CELL - 1) / SIDE, 1 - (y + 1) / SIDE];
    this.cells.set(key, uv);
    const g = this.g;
    if (g) {
      g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, CELL, CELL); g.clip();
      paint(g);
      g.restore();
    }
    return uv;
  }

  /**
   * A printed face: centre (x, y, z) in the prop's frame, w x h, facing local -z (front) or +z;
   * placed through the prop's matrix.
   */
  face(matrix, x, y, z, w, h, front, key, paint, crop = [0, 0, 1, 1]) {
    const [l, b, r, t] = this.cell(key, paint);
    const u = (k) => l + (r - l) * k, v = (k) => b + (t - b) * k;
    const s = front ? -1 : 1, V = new THREE.Vector3();
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      V.set(x + cx * w / 2 * -s, y + cy * h / 2, z).applyMatrix4(matrix);
      this.pos.push(V.x, V.y, V.z);
      this.uv.push(u(cx < 0 ? crop[0] : crop[2]), v(cy < 0 ? crop[1] : crop[3]));
    }
  }

  build(group, name) {
    if (!this.g || !this.pos.length) return null;
    const map = new THREE.CanvasTexture(this.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, alphaTest: 0.4, color: 0xdedcd5, side: THREE.DoubleSide }));
    mesh.name = name;
    mesh.userData.ownedTexture = map;
    group.add(mesh);
    return mesh;
  }
}

const text = (g, word, size, x, y, colour, w = CELL - 10, weight = 'bold') => {
  g.fillStyle = colour; g.font = `${weight} ${size}px Arial,Helvetica,sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, x, y, w);
};

/** A package front: brand band, product name, a picture-ish blob, a flavour stripe. */
function pack(aisle, n) {
  const A = AISLES[aisle] ?? DRINKS;
  const tone = TONES[(n * 3 + aisle.length) % TONES.length], alt = TONES[(n * 7 + 4) % TONES.length];
  return (g) => {
    g.fillStyle = tone; g.fillRect(0, 0, CELL, CELL);
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(0, 0, CELL, 22);
    text(g, A.brands[n % 4], 17, 64, 13, '#fffdf4');
    g.fillStyle = alt; g.beginPath(); g.ellipse(64, 66, 40, 26, (n % 3) * 0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(52, 58, 12, 7, 0.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fbf6e6'; g.fillRect(0, 96, CELL, 32);
    text(g, A.goods[n % 4], 18, 64, 112, '#24323f');
  };
}
/** A drink: can or bottle label. */
function drink(n) {
  const tone = TONES[(n * 5 + 1) % TONES.length];
  return (g) => {
    g.fillStyle = tone; g.fillRect(0, 0, CELL, CELL);
    g.fillStyle = '#ffffff'; g.fillRect(0, 50, CELL, 30);
    text(g, DRINKS.brands[n % 4], 22, 64, 65, tone);
    text(g, DRINKS.goods[n % 4], 14, 64, 98, '#ffffff');
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(18, 0, 10, CELL);
  };
}
/** A yellow shelf tag. */
function price(n) {
  return (g) => {
    g.fillStyle = '#f6d24a'; g.fillRect(0, 0, CELL, CELL);
    g.fillStyle = '#d6452b'; g.fillRect(0, 0, 26, CELL);
    text(g, `$${1 + (n % 6)}.${['49', '99', '29', '79'][n % 4]}`, 42, 78, 60, '#1e2a33', 96);
    text(g, 'EACH', 18, 78, 102, '#1e2a33', 96, 'normal');
  };
}
/** A department or store sign. */
function sign(word, bg = '#1f4f7a', fg = '#ffffff') {
  return (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, CELL, CELL);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, 0, CELL, 8); g.fillRect(0, CELL - 8, CELL, 8);
    text(g, word, word.length > 9 ? 24 : 34, 64, 66, fg, CELL - 8);
  };
}

const placeMatrix = (pr) => new THREE.Matrix4().makeRotationY(-(Number.isFinite(pr.rot) ? pr.rot : 0)).setPosition(pr.x, 0, pr.z);

export class ShopStock {
  /** @param {object} layout an interiors.js layout (only its rooms, props and walls are read) */
  constructor(layout) {
    this.layout = layout;
    this.print = new Atlas();
    this.n = 0;
  }

  /** The aisle a gondola carries, from its place in the room's order. */
  aisleOf(pr) {
    const names = Object.keys(AISLES);
    return names[(this.n++ + Math.round(Math.abs(pr.x * 3 + pr.z * 7))) % names.length];
  }

  /**
   * Gondola shelving in a rack's footprint (L along the front, D deep, h tall; front at local -z,
   * open both sides when it stands free in the room).
   */
  gondola(m, pr, L, D, h, hex, free) {
    const aisle = this.aisleOf(pr), mat = placeMatrix(pr), P = this.print;
    const shell = hex(0xf1efe8), edge = hex(0x2c3035), kick = hex(0x30343a);
    m.box(L, 0.1, D, 0, 0.05, 0, kick);
    m.box(L, h - 0.02, 0.04, 0, h / 2, free ? 0 : D / 2 - 0.02, shell); // pegboard spine
    for (const s of [-1, 1]) m.box(0.035, h, D, s * (L / 2 - 0.018), h / 2, 0, shell);
    const levels = Math.max(3, Math.round((h - 0.1) / 0.36));
    const sides = free ? [-1, 1] : [-1];
    const depth = free ? D / 2 - 0.03 : D - 0.06;
    for (let k = 0; k < levels; k++) {
      const y = 0.1 + k * (h - 0.16) / levels, clear = (h - 0.16) / levels - 0.05;
      for (const s of sides) {
        const z0 = free ? s * (D / 4) : -0.01;
        m.box(L - 0.07, 0.022, depth, 0, y, z0, shell);
        m.box(L - 0.07, 0.04, 0.012, 0, y - 0.006, z0 + s * depth / 2, edge); // the shelf edge with the tags
        // A row of goods: widths and heights vary with the product; a gap now and then (sold out).
        let x = -L / 2 + 0.06, n = (k * 5 + (s > 0 ? 3 : 0) + this.n) % 4, j = 0;
        while (x < L / 2 - 0.08) {
          const kind = (n + k) % 4;
          const w = [0.09, 0.14, 0.07, 0.19][kind], bh = Math.min(clear, [0.24, 0.3, 0.14, 0.2][kind]);
          if (x + w > L / 2 - 0.05) break;
          const cx = x + w / 2, front = z0 + s * (depth / 2 - 0.03);
          if ((j * 7 + k * 3 + n) % 11 !== 5) {
            const shade = hex(parseInt(TONES[(n * 3 + aisle.length) % TONES.length].slice(1), 16));
            const back = depth - 0.06, zc = front - s * back / 2;
            if (kind === 2 && aisle !== 'household') {
              // Bottles and jars: a row of rounded shapes.
              for (let r = 0; r < 3; r++) m.beam([cx, y + 0.012, front - s * (0.04 + r * 0.08)], [cx, y + 0.012 + bh, front - s * (0.04 + r * 0.08)], w * 0.42, w * 0.3, shade, 7);
              P.face(mat, cx, y + 0.012 + bh * 0.5, front + s * 0.006, w * 0.86, bh * 0.5, s < 0, `${aisle}/${n}`, pack(aisle, n), [0.05, 0.25, 0.95, 0.85]);
            } else {
              m.box(w - 0.008, bh, back, cx, y + 0.012 + bh / 2, zc, shade);
              P.face(mat, cx, y + 0.012 + bh / 2, front + s * 0.002, w - 0.012, bh - 0.006, s < 0, `${aisle}/${n}`, pack(aisle, n));
            }
          }
          if (j % 3 === 0) P.face(mat, cx, y - 0.006, z0 + s * (depth / 2 + 0.008), 0.07, 0.035, s < 0, `tag/${(n + k) % 6}`, price(n + k));
          x += w + 0.008; n = (n + 1) % 4; j++;
        }
      }
    }
    // The aisle's name over the top.
    const sh = 0.2;
    m.box(Math.min(1.1, L * 0.6), sh, 0.03, 0, h + sh / 2 + 0.02, free ? 0 : D / 2 - 0.05, hex(0x1f4f7a));
    for (const s of sides) P.face(mat, 0, h + sh / 2 + 0.02, (free ? 0 : D / 2 - 0.05) + s * 0.017, Math.min(1.08, L * 0.6 - 0.02), sh - 0.02, s < 0,
      `sign/${aisle}`, sign(AISLES[aisle].title), [0, 0.3, 1, 0.7]);
  }

  /**
   * A reach-in cooler in a fridge's footprint: dark cabinet, glass door with a lit inside full of
   * drinks, a lit header sign. Light parts go to `glow` (unlit and bright).
   */
  cooler(m, glow, pr, L, D, h, hex) {
    const mat = placeMatrix(pr), P = this.print, body = hex(0x24272b), steel = hex(0xb8bcc0);
    const front = -D / 2;
    m.box(L, h, D - 0.06, 0, h / 2, 0.03, body);
    m.box(L, 0.12, 0.05, 0, 0.06, front + 0.025, hex(0x15171a));
    // The lit inside: back wall and ceiling light strip.
    glow.box(L - 0.12, h - 0.42, 0.01, 0, 0.2 + (h - 0.42) / 2, D / 2 - 0.08, hex(0xe9f4ff));
    glow.box(L - 0.14, 0.02, 0.04, 0, h - 0.24, front + 0.1, hex(0xffffff));
    const shelves = 5, inner = (h - 0.46) / shelves;
    for (let k = 0; k < shelves; k++) {
      const y = 0.2 + k * inner;
      m.box(L - 0.12, 0.012, D - 0.2, 0, y, 0.02, hex(0x9aa3aa));
      const count = Math.max(3, Math.floor((L - 0.16) / 0.085));
      for (let j = 0; j < count; j++) {
        const n = (j + k * 2) % 4, x = -L / 2 + 0.1 + (j + 0.5) * (L - 0.2) / count;
        const can = k % 2 === 1, tall = can ? 0.13 : Math.min(inner - 0.04, 0.27);
        const shade = hex(parseInt(TONES[(n * 5 + 1) % TONES.length].slice(1), 16));
        for (let r = 0; r < 2; r++) {
          const z = front + 0.12 + r * 0.11;
          if (can) m.beam([x, y + 0.006, z], [x, y + 0.006 + tall, z], 0.032, 0.032, shade, 8);
          else { m.beam([x, y + 0.006, z], [x, y + tall * 0.7, z], 0.034, 0.034, shade, 8); m.beam([x, y + tall * 0.7, z], [x, y + tall, z], 0.034, 0.012, shade, 8); }
        }
        P.face(mat, x, y + 0.006 + tall * (can ? 0.5 : 0.4), front + 0.085, 0.06, tall * (can ? 0.8 : 0.4), true, `drink/${n}`, drink(n), [0.1, 0.1, 0.9, 0.9]);
      }
    }
    // Door frame, handle and the header sign.
    for (const s of [-1, 1]) m.box(0.05, h - 0.3, 0.05, s * (L / 2 - 0.025), 0.15 + (h - 0.3) / 2, front + 0.025, steel);
    m.box(L, 0.05, 0.05, 0, 0.15, front + 0.025, steel);
    m.box(0.025, 0.7, 0.04, L / 2 - 0.11, 1.0, front - 0.02, steel);
    glow.box(L, 0.2, 0.04, 0, h - 0.1, front + 0.02, hex(0x2a6fb0));
    P.face(mat, 0, h - 0.1, front - 0.002, L - 0.04, 0.18, true, 'sign/drinks', sign('COLD DRINKS', '#2a6fb0'), [0, 0.3, 1, 0.7]);
  }

  /** The checkout counter's clutter: an impulse rack facing the customer, a card, a tip cup. */
  counterTop(m, pr, L, D, h, hex) {
    const mat = placeMatrix(pr), P = this.print;
    const x0 = -L / 2 + 0.3;
    m.box(0.5, 0.02, 0.2, x0 + 0.2, h + 0.01, -D / 2 + 0.12, hex(0x3a3d40));
    for (let j = 0; j < 5; j++) {
      const n = j % 4, x = x0 + j * 0.1;
      m.box(0.085, 0.07, 0.16, x, h + 0.055, -D / 2 + 0.12, hex(parseInt(TONES[(n * 3 + 5) % TONES.length].slice(1), 16)));
      P.face(mat, x, h + 0.055, -D / 2 + 0.038, 0.08, 0.065, true, `candy/${n}`, pack('candy', n));
    }
    m.beam([L / 2 - 0.25, h, -D / 2 + 0.15], [L / 2 - 0.25, h + 0.12, -D / 2 + 0.15], 0.045, 0.05, hex(0xe8e6df), 10);
    m.box(0.16, 0.11, 0.01, 0.1, h + 0.06, -D / 2 + 0.06, hex(0xf4f1e6), -0.3);
    P.face(mat, 0.1, h + 0.06, -D / 2 + 0.053, 0.15, 0.1, true, 'sign/thanks', sign('THANK YOU', '#f4f1e6', '#b23a2e'), [0, 0.15, 1, 0.85]);
  }

  /**
   * Signs on the room's walls: the department names over the shelving's wall and the store's
   * notices. `rooms` the retail rooms; signs go on long wall runs away from doorways.
   */
  wallSigns(m, rooms, hex, wallThickness = 0.15) {
    const P = this.print, words = [['OPEN 24 HOURS', '#b23a2e'], ['PAY HERE', '#1f6b45'], ['ATM INSIDE', '#1f4f7a'], ['NO LOITERING', '#41536b']];
    let w = 0;
    for (const room of rooms) {
      const segs = (this.layout.walls ?? []).map(([x1, z1, x2, z2]) => ({ x1, z1, x2, z2, L: Math.hypot(x2 - x1, z2 - z1) }))
        .filter((s) => s.L > 2.2 && onEdge(s, room)).sort((a, b) => b.L - a.L).slice(0, 2);
      for (const s of segs) {
        const [word, bg] = words[w++ % words.length];
        const cx = (s.x1 + s.x2) / 2, cz = (s.z1 + s.z2) / 2;
        const tx = (s.x2 - s.x1) / s.L, tz = (s.z2 - s.z1) / s.L;
        // Inward: towards the room's centre.
        let nx = -tz, nz = tx;
        if ((room.x - cx) * nx + (room.z - cz) * nz < 0) { nx = -nx; nz = -nz; }
        const d = wallThickness / 2 + 0.03, y = 2.05;
        const mat = new THREE.Matrix4().makeBasis(new THREE.Vector3(-tx, 0, -tz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-nx, 0, -nz))
          .setPosition(cx + nx * d, 0, cz + nz * d);
        m.box(1.24, 0.34, 0.04, cx + nx * (d - 0.02), y, cz + nz * (d - 0.02), hex(parseInt(bg.slice(1), 16)), 0, -Math.atan2(tz, tx), 0);
        P.face(mat, 0, y, 0, 1.2, 0.3, true, `wall/${word}`, sign(word, bg), [0, 0.32, 1, 0.68]);
      }
    }
  }

  build(group) { return this.print.build(group, 'Shop goods labels, price tags and signs'); }
}

/** A wall segment along one of a room's edges. */
function onEdge(s, room) {
  const x0 = room.x - room.w / 2, x1 = room.x + room.w / 2, z0 = room.z - room.d / 2, z1 = room.z + room.d / 2;
  const near = (a, b) => Math.abs(a - b) < 0.12;
  const within = (v, a, b) => v > a - 0.2 && v < b + 0.2;
  if (near(s.z1, s.z2) && (near(s.z1, z0) || near(s.z1, z1))) return within(s.x1, x0, x1) && within(s.x2, x0, x1);
  if (near(s.x1, s.x2) && (near(s.x1, x0) || near(s.x1, x1))) return within(s.z1, z0, z1) && within(s.z2, z0, z1);
  return false;
}

/** Rooms with goods for sale. */
export const RETAIL_ROOMS = new Set(['shop floor', 'drinks and snacks', 'market aisles', 'retail floor']);
