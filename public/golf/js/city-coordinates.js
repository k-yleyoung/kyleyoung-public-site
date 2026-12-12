// WGS84 to UTM zone 15N (Krüger series, as tools/golf/geo.py), then to world metres.
const E0 = 452450;
const N0 = 4406715;
export function lonLatToWorld(lon, lat) {
  const a = 6378137;
  const f = 1 / 298.257223563;
  const k0 = 0.9996;
  const lon0 = (-93 * Math.PI) / 180;
  const n = f / (2 - f);
  const A = (a / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64);
  const alpha = [n / 2 - (2 * n ** 2) / 3 + (5 * n ** 3) / 16, (13 * n ** 2) / 48 - (3 * n ** 3) / 5, (61 * n ** 3) / 240];
  const e = Math.sqrt(f * (2 - f));
  const phi = (lat * Math.PI) / 180;
  const lam = (lon * Math.PI) / 180 - lon0;
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e * Math.atanh(e * Math.sin(phi)));
  const xi = Math.atan2(t, Math.cos(lam));
  const eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  let x = eta;
  let y = xi;
  alpha.forEach((al, i) => {
    const j = i + 1;
    y += al * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta);
    x += al * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta);
  });
  const easting = 500000 + k0 * A * x;
  const northing = k0 * A * y;
  return [easting - E0, N0 - northing];
}
