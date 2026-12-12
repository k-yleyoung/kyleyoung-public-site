// Counter and fitting displays stay on the solid furniture in the layout.
// Identity marks are drawn locally, including the woven floor runners.
import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';
import { arcadeTenant, COLLECTIONS } from './retail.js';
import { PARK_SHOPS } from './park-center.js';
import { LOOKS } from './people.js';

const colour = (c) => new THREE.Color(c).toArray();
const brass = colour(0xbc9754),
  timber = colour(0x965838),
  cream = colour(0xf9efd7),
  black = colour(0x142226);

function placard(group, brand, caption, w, h, x, y, z, floor = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = Math.round((canvas.width * h) / w);
  const c = canvas.getContext('2d'),
    H = canvas.height;
  c.fillStyle = floor ? brand.ink : '#f5e8cc';
  c.fillRect(0, 0, 768, H);
  c.strokeStyle = floor ? brand.accent : brand.ink;
  c.lineWidth = 4;
  c.strokeRect(11, 11, 746, H - 22);
  c.fillStyle = c.strokeStyle;
  for (const x of [59, 709]) {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        r = i % 2 ? 10 : 31;
      c.lineTo(x + Math.cos(a) * r, H / 2 + Math.sin(a) * r);
    }
    c.fill();
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold ' + Math.floor(H * 0.38) + 'px Georgia';
  c.fillText(brand.name, 384, H * 0.415, 545);
  c.font = 'bold ' + Math.floor(H * 0.135) + 'px sans-serif';
  c.fillText(caption.toUpperCase().split('').join(' '), 384, H * 0.745, 555);
  if (floor) {
    c.globalAlpha = 0.065;
    for (let j = 0; j < H; j += 4) c.fillRect(0, j, 768, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }));
  board.userData.ownedTexture = texture;
  board.rotation.set(floor ? -Math.PI / 2 : 0, 0, floor ? Math.PI : 0);
  if (!floor) board.rotation.y = Math.PI;
  board.position.set(x, y, z);
  board.name = brand.name + ' • ' + caption;
  group.add(board);
}

function terminal(m, shop) {
  const ink = colour(shop.ink),
    accent = colour(shop.accent);
  // Walnut counter slats, illuminated arcade marquee and a small CRT.
  m.box(2.39, 0.8, 0.033, 0, 0.443, -0.281, ink);
  for (let i = -18; i <= 18; i++) m.box(0.036, 0.73, 0.026, i * 0.063, 0.45, -0.304, timber);
  for (const y of [0.09, 0.805]) m.box(2.38, 0.018, 0.015, 0, y, -0.328, brass);
  m.box(0.66, 0.06, 0.48, 0, 0.932, 0, black);
  m.box(0.615, 0.48, 0.265, 0, 1.179, 0.049, ink);
  m.box(0.546, 0.355, 0.034, 0, 1.185, -0.095, black);
  m.box(0.493, 0.305, 0.018, 0, 1.185, -0.12, accent);
  for (let i = 0; i < 6; i++) m.box(0.11 + i * 0.036, 0.006, 0.005, 0, 1.065 + i * 0.014, -0.132, ink);
  m.box(0.651, 0.076, 0.36, 0, 1.443, 0.02, black);
  m.box(0.589, 0.04, 0.024, 0, 1.446, -0.168, accent);
  for (let i = -1; i <= 1; i++) {
    m.box(0.056, 0.056, 0.012, i * 0.144, 1.24, -0.135, ink, 0, 0, 0.785);
    m.beam([i * 0.105, 0.96, -0.178], [i * 0.105, 0.992, -0.178], 0.032, 0.029, i === 0 ? brass : accent, 12);
  }
  for (const s of [-1, 1]) {
    // Paper carriers with handle loops and folded gussets.
    for (let j = 0; j < 2; j++) {
      const x = s * (0.59 + j * 0.337),
        z = j * 0.09 - 0.045,
        H = 0.29 + j * 0.15;
      const tone = j === 0 ? accent : cream;
      m.box(0.291, H, 0.169, x, 0.9 + H / 2, z, tone);
      m.box(0.255, 0.005, 0.135, x, 0.901 + H, z, ink);
      m.box(0.087, 0.046, 0.005, x, 0.92 + H * 0.42, z - 0.087, ink);
      for (const a of [-1, 1]) {
        const y = 0.925 + H;
        m.beam([x - 0.064, y, z + a * 0.061], [x + 0.064, y, z + a * 0.061], 0.007, 0.007, brass, 6);
        for (const b of [-1, 1])
          m.beam([x + b * 0.064, y, z + a * 0.061], [x + b * 0.064, y - 0.04, z + a * 0.061], 0.007, 0.007, brass, 6);
      }
    }
  }
}

function folded(m, shop, offset) {
  const colours = COLLECTIONS[shop.key].map(([, , top]) => colour(LOOKS.top[top]));
  m.box(1.8, 1.42, 0.012, 0, 0.775, -0.304, colour(shop.ink));
  for (let row = 0; row < 3; row++) {
    const y = 0.138 + 0.46 * row;
    m.box(1.78, 0.032, 0.058, 0, y, -0.325, timber);
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.421;
      for (let k = 0; k < 4; k++) {
        const tone = colours[(j + row + offset + Math.floor(k / 2)) % 3];
        const X = x + Math.sin(j + k + row) * 0.009,
          Y = y + 0.061 + k * 0.093;
        m.box(0.358, 0.081, 0.051, X, Y, -0.33, tone);
        m.box(
          0.31,
          0.006,
          0.008,
          X,
          Y - 0.029,
          -0.356,
          tone.map((c) => c * 0.56),
        );
        if (k === 3) m.box(0.055, 0.023, 0.007, x + 0.12, Y, -0.358, cream);
      }
    }
  }
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.537;
    for (let j = 0; j < 3; j++) {
      const y = 1.55 + j * 0.115,
        x0 = x + Math.sin(i * 3 + j) * 0.021;
      m.box(0.418, 0.103, 0.36, x0, y, 0, colours[(i + 1 + j) % 3]);
      m.box(0.367, 0.008, 0.012, x0, y - 0.038, -0.183, black);
      m.box(0.036, 0.105, 0.369, x0 - 0.11, y, 0, cream);
    }
  }
}

// Turned oak tailor's stand with a stitched overshirt and a folded stock display.
function tableStock(m, shop, variant) {
  const colors = COLLECTIONS[shop.key].map(([, , top]) => colour(LOOKS.top[top]));
  const tone = colors[variant % 3],
    edge = tone.map((n) => n * 0.59),
    x = -0.48;
  m.box(1.92, 0.048, 0.85, 0, 0.338, 0, timber);
  for (let i = 0; i < 4; i++) {
    const at = -0.64 + i * 0.422;
    m.box(0.38, 0.22, 0.54, at, 0.472, 0, colors[(i + variant) % 3]);
    m.box(0.392, 0.045, 0.56, at, 0.585, 0, cream);
    m.box(0.101, 0.051, 0.01, at - 0.048, 0.48, -0.274, cream);
  }
  m.beam([x, 0.78, 0], [x, 0.814, 0], 0.171, 0.153, black, 16);
  m.beam([x, 0.815, 0], [x, 1.766, 0], 0.024, 0.024, brass, 8);
  m.loft(
    [
      [1.04, 0.18, 0.111, 0, x],
      [1.082, 0.195, 0.121, 0, x],
      [1.23, 0.174, 0.119, 0, x],
      [1.44, 0.219, 0.149, -0.018, x],
      [1.56, 0.229, 0.121, 0, x],
      [1.614, 0.087, 0.083, 0, x],
    ],
    14,
    tone,
  );
  m.beam([x, 1.59, 0], [x, 1.701, 0], 0.076, 0.061, timber, 12);
  m.beam([x, 1.705, 0], [x, 1.75, 0], 0.042, 0.021, brass, 10);
  for (const s of [-1, 1]) {
    m.beam([x + s * 0.299, 1.242, 0], [x + s * 0.196, 1.516, 0], 0.067, 0.093, tone, 10);
    m.beam([x + s * 0.309, 1.209, 0], [x + s * 0.297, 1.246, 0], 0.065, 0.069, edge, 10);
    m.beam([x + s * 0.108, 1.577, -0.067], [x + s * 0.027, 1.484, -0.159], 0.039, 0.012, cream, 7);
    m.box(0.076, 0.076, 0.015, x + s * 0.094, 1.367, -0.146, edge);
  }
  m.box(0.017, 0.474, 0.011, x, 1.29, -0.157, edge);
  for (let j = 0; j < 6; j++) m.box(0.012, 0.012, 0.009, x, 1.088 + j * 0.074, -0.166, brass);
  for (let k = 0; k < 4; k++) {
    const at = 0.176 + (k % 2) * 0.421,
      z = k < 2 ? -0.188 : 0.191;
    for (let j = 0; j < 2 + ((k + variant) % 3); j++) {
      const y = 0.819 + j * 0.075,
        shade = colors[(variant + j + k) % 3];
      m.box(0.376, 0.069, 0.331, at, y, z, shade);
      m.box(0.062, 0.014, 0.251, at + 0.089, y + 0.03, z, cream);
      m.box(
        0.347,
        0.009,
        0.021,
        at,
        y - 0.011,
        z - 0.16,
        shade.map((v) => v * 0.62),
      );
    }
  }
}

function shoeCounter(m) {
  for (const s of [-1, 1]) {
    const x = 0.523 * s,
      navy = colour(0x315272);
    m.box(0.398, 0.159, 0.271, x, 0.81, 0, navy);
    m.box(0.411, 0.044, 0.288, x, 0.897, 0, cream);
    m.box(0.125, 0.054, 0.008, x, 0.811, -0.137, cream);
    m.loft(
      [
        [0.92, 0.167, 0.065, 0, x],
        [0.947, 0.164, 0.068, 0, x],
      ],
      12,
      cream,
    );
    m.loft(
      [
        [0.947, 0.163, 0.061, 0, x],
        [0.989, 0.152, 0.061, 0, x],
        [1.052, 0.086, 0.057, 0, x + 0.055],
      ],
      12,
      s > 0 ? navy : timber,
    );
    for (let j = 0; j < 4; j++) m.box(0.01, 0.01, 0.081, x - 0.072 + j * 0.018, 1.003 + j * 0.011, 0, cream);
  }
}

// One contact-shadow batch ties the merchandise and the racks to the floor.
function furnitureShadows(inside, props) {
  if (!props.length) return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  c.filter = 'blur(10px)';
  c.fillStyle = '#140b06';
  c.fillRect(19, 23, 90, 83);
  const texture = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0.38 }),
    props.length,
  );
  mesh.name = 'Shop floor contact shade';
  mesh.userData.ownedTexture = texture;
  props.forEach((p, i) => {
    const transform = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    transform.scale(new THREE.Vector3(p.w * 1.18 + 0.43, p.d * 1.18 + 0.43, 1));
    mesh.setMatrixAt(i, transform.setPosition(p.x, 0.019, p.z));
  });
  inside.group.add(mesh);
}

export function attachRetailDisplays(inside) {
  const shop = arcadeTenant(inside.b);
  const park = inside.b.parkTenants;
  if (!shop && !park) return;
  const room = inside.layout.rooms.find((r) => r.name === 'shop floor');
  const furnished = inside.layout.rooms.filter((r) => ['formalwear boutique', 'shoe shop', 'shop floor'].includes(r.name));
  furnitureShadows(
    inside,
    inside.layout.props.filter((p) =>
      furnished.some((r) => Math.abs(p.x - r.x) < r.w / 2 && Math.abs(p.z - r.z) < r.d / 2),
    ),
  );
  if (shop && room) {
    // Inlaid wood shop floor with staggered joints. A narrow reveal preserves the surrounding tile border.
    const m = new Mesher(),
      w = room.w - 0.48,
      d = room.d - 0.48;
    for (let k = 0; k < Math.floor(d / 0.275); k++) {
      const z = room.z - d / 2 + 0.1375 + 0.275 * k;
      for (let i = 0; i < w; ) {
        const length = Math.min(w - i, i === 0 ? 0.53 + (k % 4) * 0.55 : 2.36);
        const tone = 0.74 + 0.24 * Math.abs(Math.sin(k * 51 + i * 3));
        m.box(
          length - 0.005,
          0.012,
          0.269,
          room.x - w / 2 + i + length / 2,
          0.009,
          z,
          colour(0xb28562).map((c) => c * tone),
        );
        i += length;
      }
    }
    // The side returns are uninterrupted by doors in both shops.
    for (const s of [-1, 1]) {
      const z = room.z + (room.d / 2 - 0.093) * s;
      m.box(room.w - 0.18, 0.14, 0.026, room.x, 0.11, z, timber);
      m.box(room.w - 0.18, 0.385, 0.026, room.x, 2.31, z, colour(shop.ink));
      for (const h of [2.14, 2.48]) m.box(room.w - 0.2, 0.016, 0.032, room.x, h, z, colour(shop.accent));
      for (let i = 0; i < room.w - 1; i += 0.39)
        m.box(0.11, 0.11, 0.038, room.x - room.w / 2 + 0.52 + i, 2.31, z, brass, 0, 0, Math.PI / 4);
    }
    const floor = new THREE.Mesh(m.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    floor.name = shop.name + ' • Oak flooring';
    inside.group.add(floor);
    const mat = new THREE.Group();
    mat.rotation.y = Math.PI / 2;
    mat.position.set(inside.layout.entry[0] + 1.3, 0, inside.layout.entry[1]);
    placard(mat, shop, 'New collections', 2.14, 0.82, 0, 0.022, 0, true);
    inside.group.add(mat);
  }
  let display = 0;
  for (const prop of inside.layout.props) {
    const station = inside.stations.find((s) => s.fixture === prop);
    const rack = shop && prop.kind === 'rack' && room && Math.abs(prop.x - room.x) < room.w / 2;
    if (!station && !rack && !(shop && prop.stock)) continue;
    const fit = park && PARK_SHOPS[station?.id];
    if (!shop && (!fit || !COLLECTIONS[station.id])) continue;
    const brand = shop ?? { name: fit.name, ink: fit.sign, accent: '#ffda9e' };
    const group = new THREE.Group();
    group.rotation.y = -prop.rot;
    group.position.set(prop.x, 0, prop.z);
    group.name = brand.name + ' • ' + prop.kind;
    const m = new Mesher();
    if (prop.stock) tableStock(m, shop, display++);
    if (rack) folded(m, shop, display++);
    if (station?.id === 'shoes') {
      shoeCounter(m);
      placard(group, brand, 'Sportswear', 1.57, 0.432, 0, 1.79, 0.302);
    }
    if (station?.id === 'retail-arcade') {
      terminal(m, shop);
      m.box(2.34, 0.596, 0.065, 0, 2.027, 0.219, black);
      placard(group, shop, shop.game + ' • Arcade', 2.29, 0.55, 0, 2.027, 0.182);
    }
    if (station) {
      const label = station.id === 'retail-arcade' ? 'Arcade • ' + shop.game : 'Try on outfits';
      const width =
        station.id === 'shoes' ? 1.59 : station.id === 'fitting' || station.id === 'retail-fitting' ? 1.82 : 2.4;
      placard(group, brand, label, width, 0.82, 0, 0.024, -1.77, true);
    }
    if (m.p.length)
      group.add(new THREE.Mesh(m.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.81 })));
    inside.group.add(group);
  }
}
