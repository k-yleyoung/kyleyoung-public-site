// CTA's imagined dealer row, fitted to the existing shop and awning.
// The coordinate guard keeps rebuilt parcels from inheriting the display.
import { Color } from 'three';
const rgb = (value) => new Color(value).toArray();
const [green, forest, black, brass, ivory, gold, wood, ruby, teal] = [
  0x184441, 0x122e2c, 0x191f23, 0xb88e50, 0xf0d99d, 0xffca53, 0xa76840, 0xaf4437, 0x48c6b9,
].map(rgb);
function wordmark(c, w, h) {
  c.fillStyle = '#14332e';
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#cda867';
  c.lineWidth = h * 0.031;
  c.strokeRect(h * 0.094, h * 0.088, w - 0.188 * h, h * 0.824);
  c.fillStyle = '#ffedbc';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold ' + 0.747 * h + 'px Georgia';
  c.fillText('ROGERS', w * 0.268, h * 0.534, w * 0.39);
  c.fillStyle = '#d9ad61';
  c.fillRect(w * 0.477, h * 0.204, h * 0.035, h * 0.59);
  c.font = '800 ' + 0.484 * h + 'px system-ui';
  c.fillText('PAWN  &  GUN', w * 0.722, h * 0.514, w * 0.436);
  for (const s of [1, -1]) {
    const x = s === 1 ? w - h * 0.32 : h * 0.32;
    c.beginPath();
    c.moveTo(x, h * 0.35);
    c.lineTo(x + 0.112 * h, h * 0.5);
    c.lineTo(x, 0.65 * h);
    c.lineTo(x - 0.112 * h, h * 0.5);
    c.closePath();
    c.fill();
  }
}
export function pawnFront(buf, building, result, mat) {
  if (Math.abs(building.door?.[0] - 72.22) > 0.1 || Math.abs(building.poly[0][1] - 855) > 0.05) return result;
  const base = buf.triangles;
  const p = (x, y, z) => [72.2 + x, result.floor + y, 854.706 - 0.01224 * x + z];
  const panel = (x, y, z, w, h) => [
    p(x - w / 2, y, z),
    p(x + w / 2, y, z),
    p(x + w / 2, y + h, z),
    p(x - w / 2, y + h, z),
  ];
  const face = (points, col, material = mat.PLAIN, w = 1, h = 1) =>
    buf.face(points, col, material, [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ]);
  const plate = (x, y, z, w, h, col, material) => face(panel(x, y, z, w, h), col, material, w, h);
  function box(x, y, z, w, h, d, col, material) {
    const [a, b, c, l] = panel(x, y, z, w, h),
      [e, f, g, k] = panel(x, y, z - d, w, h);
    face([a, b, c, l], col, material, w, h);
    face([e, a, l, k], col);
    face([b, f, g, c], col);
    face([l, c, g, k], col);
    face([f, b, a, e], col);
  }
  const sign = (text, x, y, z, w, h, ink, drawLettering) =>
    result.signs.push({ text, ink, painted: true, corners: panel(x, y, z, w, h), drawLettering });
  box(0, 2.919, 2.353, 8.32, 1.034, 0.36, forest);
  box(0, 3.94, 2.449, 8.51, 0.101, 0.603, brass);
  box(0, 2.869, 2.424, 8.543, 0.071, 0.474, brass);
  sign('Rogers Pawn & Gun', 0, 2.938, 2.365, 8.244, 0.99, null, wordmark);
  for (const s of [-1, 1]) {
    box(s * 2.7, 2.604, 2.157, 0.111, 0.368, 2.141, black);
    box(s * 2.7, 2.585, 1.966, 0.057, 0.021, 1.28, ivory, mat.PORCH_LAMP);
    const cx = s * 6.158;
    box(cx, 0.218, 0.164, 8.525, 2.582, 0.138, green, mat.WOOD);
    box(cx, 0.114, 0.322, 8.826, 0.405, 0.354, forest);
    box(cx, 0.518, 0.367, 8.797, 0.083, 0.411, brass);
    box(cx, 2.684, 0.404, 8.728, 0.167, 0.447, forest);
    box(cx, 2.828, 0.426, 8.845, 0.058, 0.467, brass);
    for (let i = 0; i < 3; i++) {
      const x = cx + s * (i - 1) * 2.744;
      box(x, 0.607, 0.234, 2.632, 1.983, 0.09, black);
      plate(x, 0.618, 0.256, 2.571, 1.918, [0.046, 0.07, 0.073], mat.GLASS);
      const list = s > 0 ? ['GUITARS', 'AUDIO', 'RECORDS'] : ['WATCHES', 'CAMERAS', 'TRADE INS'];
      sign(list[i], x, 2.194, 0.32, 2.394, 0.36, '#ffe0a1');
      for (const d of [-1, 1]) box(x + d * 1.299, 0.536, 0.336, 0.052, 2.061, 0.126, brass);
      box(x, 0.774, 0.342, 2.617, 0.077, 0.109, forest);
      box(x, 2.137, 0.327, 2.617, 0.038, 0.086, brass);
      for (let j = -1; j <= 1; j++) {
        const u = x + j * 0.765;
        if (i === 0 && s === 1) {
          // Painted hollow-body guitar silhouettes with brass binding.
          const coords = [
            [-0.09, 1.013],
            [-0.216, 1.068],
            [-0.243, 1.242],
            [-0.149, 1.341],
            [-0.178, 1.463],
            [-0.087, 1.517],
            [0.087, 1.517],
            [0.178, 1.463],
            [0.149, 1.341],
            [0.243, 1.242],
            [0.216, 1.068],
            [0.09, 1.013],
          ];
          for (let k = 0; k < coords.length; k++) {
            const a = coords[k],
              b = coords[(k + 1) % coords.length];
            buf.face(
              [p(u, 1.269, 0.358), p(u + b[0], b[1], 0.358), p(u + a[0], a[1], 0.358)],
              [wood, ruby, teal][j + 1],
              mat.PLAIN
            );
          }
          plate(u, 1.473, 0.361, 0.064, 0.464, wood);
          plate(u, 1.911, 0.36, 0.108, 0.153, brass);
          plate(u, 1.26, 0.365, 0.131, 0.107, black);
          plate(u, 1.128, 0.366, 0.141, 0.055, ivory);
        } else {
          const h = s > 0 ? 0.624 : 0.312;
          box(u, 0.841, 0.339, 0.598, h, 0.077, forest);
          plate(u, 0.888, 0.35, 0.5, h - 0.096, [brass, teal, wood][(i + j + 2) % 3]);
          for (let k = 0; k < 3; k++) plate(u, 0.92 + k * 0.053, 0.36, 0.411, 0.022, black);
          if (i === 1) plate(u, 1.02, 0.364, 0.185, 0.194, black);
        }
        plate(u, 0.81, 0.38, 0.186, 0.088, ivory);
      }
    }
    box(s * 1.08, 0.067, 0.177, 0.209, 2.437, 0.194, forest);
    plate(s * 1.08, 0.665, 0.18, 0.073, 1.588, brass);
  }
  box(0, 2.342, 0.157, 2.31, 0.276, 0.164, green);
  sign('BUY   •   SELL   •   TRADE', 0, 2.354, 0.17, 2.131, 0.234, '#ffda93');
  result.bounds[4] = Math.max(result.bounds[4], result.floor + 4.041);
  result.bounds[5] = Math.max(result.bounds[5], 857.242);
  result.allowance = Math.max(result.allowance, 2.53);
  result.triangles += buf.triangles - base;
  return result;
}
