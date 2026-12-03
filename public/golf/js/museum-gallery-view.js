import * as THREE from 'three';

// Original meshes of the exhibits shown in the museum gallery (IMG_9592, 9573–9575)
// and KCUR's July 2022 photograph of the displayed Rohwedder machine.
export const MUSEUM_PROPS = {
  'bread-slicer-exhibit'(m, L, D, h, color) {
    const ivory = color(0xb9b8a9), iron = color(0x464b45), steel = color(0x797d70), base = color(0x302d29);
    const w = Math.min(1.05, L * 0.59), z = -D / 2 + 0.075;
    m.box(L, 0.09, D, 0, 0.045, 0, base);
    m.box(w, h * 0.56, D * 0.75, 0, h * 0.37, 0.025, ivory);
    m.box(w, h * 0.30, D * 0.69, 0, h * 0.84, 0.025, ivory);
    m.box(w + 0.06, 0.06, D * 0.83, 0, h * 0.64, 0, iron);
    m.box(w + 0.04, 0.06, D * 0.77, 0, h - 0.015, 0.025, iron);
    m.box(w * 0.58, h * 0.15, 0.08, 0, h * 0.755, z, base);
    for (let n = -4; n <= 4; n++) m.box(0.016, h * 0.103, 0.028, n * w / 18, h * 0.755, z - 0.045, steel);
    for (const side of [-1, 1]) {
      m.box(0.05, h * 0.90, 0.053, side * w / 2, h * 0.53, z, iron);
      m.beam([side * w * 0.43, h * 0.125, z - 0.027], [0, h * 0.383, z - 0.027], 0.023, 0.023, iron, 4);
      m.beam([0, h * 0.383, z - 0.027], [side * w * 0.43, h * 0.62, z - 0.027], 0.023, 0.023, iron, 4);
    }
    m.box(w * 0.30, 0.12, 0.027, 0, h * 0.91, z - 0.02, color(0x494239));
    m.box(w * 0.21, 0.012, 0.028, 0, h * 0.923, z - 0.03, color(0xa49162));
  },
  'depot-counter'(m, L, D, h, color) {
    const wood = color(0x795037), walnut = color(0x503a2c), trim = color(0xa37d51), ink = color(0x2c322e);
    m.box(L, 0.93, D * 0.83, 0, 0.465, 0.02, walnut);
    m.box(L + 0.06, 0.08, D, 0, 0.94, 0, trim);
    m.box(L * 0.83, 0.21, 0.17, 0, h - 0.11, 0.14, walnut);
    for (let n = -4; n <= 4; n++) m.box(0.031, 0.69, 0.031, n * L * 0.076, 1.33, 0.14, wood);
    for (const side of [-1, 1]) m.box(0.105, h - 0.93, 0.14, side * L * 0.42, (h + 0.93) / 2, 0.14, wood);
    for (const x of [-0.34, -0.115, 0.115, 0.34]) m.box(L * 0.18, 0.57, 0.032, x * L, 0.48, -D * 0.41, wood);
    m.box(L * 0.56, 0.095, 0.013, 0, h - 0.11, 0.05, ink);
  },
  'museum-storefront'(m, L, D, h, color) {
    const oak = color(0xa87745), wall = color(0xb6bd9f), plum = color(0x81605c), stone = color(0xa9a69d);
    const navy = color(0x334b6b), glazing = color(0x463e39), z = -D / 2;
    m.box(L, h, 0.14, 0, h / 2, D / 2 - 0.07, glazing);
    m.box(L, 0.47, D, 0, 0.235, 0, wall);
    m.box(L, 0.057, D, 0, 0.47, 0, oak);
    m.box(L, 0.30, D, 0, h - 0.15, 0, oak);
    m.box(L * 0.62, 0.274, 0.027, L * 0.095, h - 0.157, z - 0.012, navy);
    const mullions = [-0.49, -0.33, -0.15, 0.04, 0.23, 0.42, 0.49];
    for (const x of mullions) m.box(0.095, h - 0.65, 0.09, x * L, h / 2 + 0.087, z + 0.012, oak);
    for (let n = 0; n < 7; n++) {
      m.box(L * 0.205, 0.043, 0.025, -L * 0.36, 0.55 + n * 0.22, z + 0.013, n % 2 ? plum : stone);
    }
    for (const [i, x] of [-0.18, 0.01, 0.18, 0.34].entries()) {
      m.box(L * 0.12, 0.05, 0.48, L * x, 0.76, 0, oak);
      const shade = color([0xb7b1a6, 0x6b827b, 0xbe9775, 0x987c83][i]);
      m.loft([[0.78, 0.22, 0.14], [1.26, 0.15, 0.11], [1.49, 0.12, 0.10]], 9,
        shade, new THREE.Matrix4().makeTranslation(L * x, 0, 0.035));
      m.box(0.15, 0.045, 0.11, L * x, 1.52, 0.035, oak);
    }
  },
  'parlor-organ'(m, L, D, h, color) {
    const timber = color(0x493329), carved = color(0x72523a), ivory = color(0xf0deb7), black = color(0x292525);
    m.box(L, 0.85, D * 0.76, 0, 0.465, D * 0.11, timber);
    m.box(L, h - 0.89, D * 0.40, 0, (h + 0.89) / 2, D * 0.30, timber);
    for (const side of [-1, 1]) m.box(0.10, 1.17, D * 0.37, side * L * 0.46, 1.38, D * 0.26, carved);
    m.box(L * 0.84, 0.065, D * 0.60, 0, 0.90, -D * 0.17, carved);
    for (let i = 0; i < 35; i++) {
      const x = ((i + 0.5) / 35 - 0.5) * L * 0.77;
      m.box(L * 0.021, 0.028, D * 0.29, x, 0.951, -D * 0.30, ivory);
      if ([0, 1, 3, 4, 5].includes(i % 7)) m.box(L * 0.013, 0.032, D * 0.17, x + 0.014, 0.973, -D * 0.224, black);
    }
    m.box(L * 0.73, 0.11, 0.045, 0, 1.45, D * 0.095, carved);
    m.box(L * 0.80, 0.09, D * 0.5, 0, h - 0.035, D * 0.25, carved);
  },
  'china-cabinet'(m, L, D, h, color) {
    const wood = color(0x714a35), backing = color(0x342b26), dishes = color(0xe2c6ae);
    m.box(L, 0.79, D, 0, 0.395, 0, wood);
    m.box(L, h - 0.79, 0.12, 0, (0.79 + h) / 2, D / 2 - 0.06, backing);
    m.box(L, 0.075, D, 0, h - 0.037, 0, wood);
    for (const side of [-1, 0, 1]) m.box(0.09, h - 0.79, D, side * (L / 2 - 0.045), (h + 0.79) / 2, 0, wood);
    for (const y of [0.84, 1.21, 1.57]) {
      m.box(L, 0.043, D * 0.87, 0, y, 0.015, wood);
      for (const side of [-1, 1]) m.beam([side * L * 0.24, y + 0.15, -0.018],
        [side * L * 0.24, y + 0.15, 0.018], 0.117, 0.117, dishes, 14);
    }
  },
};

export function museumSign(group, layout) {
  const store = layout.props.find((prop) => prop.kind === 'museum-storefront');
  if (!store || typeof document === 'undefined') return;
  const board = document.createElement('canvas');
  board.width = 512;
  board.height = 48;
  const pen = board.getContext('2d');
  pen.fillStyle = '#344c70';
  pen.fillRect(0, 0, board.width, board.height);
  pen.fillStyle = '#ede5c9';
  pen.font = 'bold 32px sans-serif';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText('PALACE OF FASHION', 256, 25);
  const texture = new THREE.CanvasTexture(board);
  texture.colorSpace = THREE.SRGBColorSpace;
  const cos = Math.cos(store.rot), sin = Math.sin(store.rot);
  const sideways = Math.abs(sin) > 0.5;
  const length = sideways ? store.d : store.w;
  const depth = sideways ? store.w : store.d;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(length * 0.61, 0.258),
    new THREE.MeshBasicMaterial({ map: texture }));
  panel.name = 'Palace of Fashion sign';
  panel.rotation.y = Math.PI - store.rot;
  const front = depth / 2 + 0.03;
  panel.position.set(store.x + sin * front + cos * length * 0.095, store.h - 0.157,
    store.z - cos * front + sin * length * 0.095);
  panel.userData.ownedTexture = texture;
  group.add(panel);
}

export function museumParlorWalls(m, layout, wallThickness, color) {
  const room = layout.rooms.find((r) => r.name === 'Grandma’s House');
  if (!room) return;
  const wine = color(0x793b4d), stripe = color(0x895063), wood = color(0x654333);
  for (const [x0, z0, x1, z1] of layout.walls) {
    const across = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const edge = across ? z0 : x0;
    const center = across ? room.z : room.x;
    const half = (across ? room.d : room.w) / 2;
    if (Math.abs(Math.abs(edge - center) - half) > 0.002) continue;
    const sign = Math.sign(center - edge);
    const u0 = across ? x0 : z0, u1 = across ? x1 : z1;
    const along = across ? room.x : room.z, span = (across ? room.w : room.d) / 2;
    const start = Math.max(along - span, Math.min(u0, u1));
    const end = Math.min(along + span, Math.max(u0, u1));
    if (end - start < 0.025) continue;
    const outside = wallThickness / 2 + 0.008;
    const normal = across ? [0, 0, sign] : [sign, 0, 0];
    const p = (u, y, lift = 0) => {
      const side = edge + sign * (outside + lift);
      return across ? [u, y, side] : [side, y, u];
    };
    m.quad(p(start, 0.13), p(end, 0.13), p(end, 2.52), p(start, 2.52), wine, normal);
    m.quad(p(start, 0.02), p(end, 0.02), p(end, 0.16), p(start, 0.16), wood, normal);
    for (let u = start + 0.16; u + 0.035 < end; u += 0.28) {
      m.quad(p(u, 0.16, 0.005), p(u + 0.035, 0.16, 0.005),
        p(u + 0.035, 2.52, 0.005), p(u, 2.52, 0.005), stripe, normal);
    }
  }
}
