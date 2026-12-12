// Close-range wheel internals for alloy wheels: a real barrel, a dust shield, a
// machined brake disc behind the spokes and a valve stem. Everything here spins
// with the wheel, so nothing that should stay fixed (caliper) is modelled.
// Axis is +X (outboard face), matching closeWheel() in vehicles-view.js.
const tau = Math.PI * 2;
export const BRAKE_DISC = [0.38, 0.385, 0.392];
export const BRAKE_HAT = [0.16, 0.165, 0.172];
const shield = [0.03, 0.033, 0.036],
  barrel = [0.3, 0.31, 0.325],
  drill = [0.035, 0.037, 0.042],
  valve = [0.02, 0.021, 0.024];

// Station depths along the axle. The spokes reach back to x = 0.441.
export const DISC_X = 0.395;
const SHIELD_X = 0.36,
  LIP_X = 0.458;

const at = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];

function annulus(m, r0, r1, x, shade, n) {
  for (let i = 0; i < n; i++) {
    const a = (i * tau) / n,
      b = ((i + 1) * tau) / n;
    if (!r0) m.tri([x, 0, 0], at(x, r1, a), at(x, r1, b), shade, [1, 0, 0]);
    else m.quad(at(x, r0, a), at(x, r1, a), at(x, r1, b), at(x, r0, b), shade, [1, 0, 0]);
  }
}

/**
 * Adds 124 triangles (134 for 'sport'). `rim` is the rim radius as a fraction of the tyre
 * radius; `style` is 'touring' | 'trail' | 'sport'. Use instead of the flat
 * backing disc so the cavity between spokes has real depth.
 */
export function addWheelBrake(m, rim, style, spokes) {
  const n = 16,
    face = rim * 0.8,
    wall = rim - 0.058;
  // Ventilated disc: dark hat in the centre, machined friction face outside it.
  annulus(m, 0, 0.21, DISC_X + 0.002, BRAKE_HAT, n);
  annulus(m, 0.21, face, DISC_X, BRAKE_DISC, n);
  // Dust shield closes the gap between the disc and the barrel.
  annulus(m, face, wall, SHIELD_X, shield, n);
  // Inner rim barrel, seen from inside, so normals point at the axle.
  for (let i = 0; i < n; i++) {
    const a = (i * tau) / n,
      b = ((i + 1) * tau) / n,
      c = (a + b) / 2;
    m.quad(at(SHIELD_X, wall, a), at(LIP_X, wall, a), at(LIP_X, wall, b), at(SHIELD_X, wall, b), barrel, [0, -Math.cos(c), -Math.sin(c)]);
  }
  if (style === 'sport') {
    // Cross-drilled holes on a spiral, one per spoke gap.
    for (let i = 0; i < 5; i++) {
      const a = ((i + 0.5) * tau) / 5,
        r = 0.3 + (face - 0.34) * (i / 4),
        h = 0.016;
      const c = at(DISC_X + 0.001, r, a),
        u = [0, -Math.sin(a) * h, Math.cos(a) * h],
        v = [0, Math.cos(a) * h, Math.sin(a) * h];
      const p = (su, sv) => [c[0], c[1] + u[1] * su + v[1] * sv, c[2] + u[2] * su + v[2] * sv];
      m.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), drill, [1, 0, 0]);
    }
  }
  // Valve stem in the middle of a spoke gap, through the outer lip.
  const g = Math.PI / spokes;
  m.beam(at(0.468, rim - 0.024, g), at(0.522, rim - 0.04, g), 0.011, 0.009, valve, 3);
}
