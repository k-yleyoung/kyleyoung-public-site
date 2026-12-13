// Fire simulation on coarse grids. Pure: no DOM, no three.js, no clock; randomness only through a passed rng.
//
// A burning building is a small 3D grid over its footprint (about 3 m cells, a layer per storey and one for
// the roof). Each cell carries fuel, heat, flame, burnt and wet. Fire climbs faster than it spreads sideways,
// leans with the wind, is held back indoors until windows fail (ventilation), breaks through the roof,
// brings the roof down and finally the walls, then burns out as a smouldering rubble heap.
// Grass and spilled petrol burn on a sparse 1.5 m ground grid. Trees, fence runs, cars and people are point
// fires. Everything that burns radiates heat to what is near it (fireflux), which is how fire jumps between
// houses, trees, fences and cars.

export const FIRE = Object.freeze({
  cell: 3.2, // target structure cell (m)
  maxCells: 9, // per axis for a house; large buildings use bigger cells
  storey: 2.9,
  ti: 0.45, // ignition heat
  growth: 0.3, // logistic flame growth per second
  heatGain: 0.5, // heat per second at flame 1
  cool: 0.1, // heat lost per second per unit heat above ambient
  spreadSide: 0.11, // heat given per second at flame 1 to each side neighbour
  spreadUp: 0.36, // to the cell above (fire climbs)
  spreadDown: 0.025,
  burn: 0.0042, // fuel per second at flame 1 (a full cell lasts ~4 minutes at full flame)
  window: 0.68, // heat at which glass fails
  flashover: 0.9, // mean level heat at which every window on that level goes
  sealed: 0.38, // flame cap of an unvented room
  roofFall: 0.52, // mean roof burnt that brings the roof down
  wallFall: 0.66, // mean interior burnt that brings the walls down
  flux: 0.25, // radiant coupling (see fluxAt)
  wind: 0.09, // downwind bias per m/s of wind
  radiant: 0.07, // exposure() at the wall of a fully involved building (heat per second)
});

const finite = Number.isFinite;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Heat per second a fire of `power` gives to something `d` metres away (`wind` multiplies it downwind). */
export function fluxAt(power, d, wind = 1) {
  if (!(power > 0) || !finite(d)) return 0;
  return FIRE.flux * power * wind / (d * d + 1);
}

/**
 * Heat per second on something `gap` metres from a burning building's wall: `intensity` is how involved the
 * fire is (0..1, about 1.2 at its peak), `d0` the size of the burning face (m) and `wind` the downwind factor.
 */
export function exposure(intensity, gap, d0 = 3.5, wind = 1) {
  if (!(intensity > 0) || !finite(gap)) return 0;
  return FIRE.radiant * intensity * wind / (1 + (Math.max(0, gap) / d0) ** 2);
}

/** Downwind multiplier from a source toward a target for a wind vector (m/s). */
export function windFactor(dx, dz, windX, windZ) {
  const w = Math.hypot(windX, windZ);
  const d = Math.hypot(dx, dz);
  if (w < 0.05 || d < 0.01) return 1;
  const along = (dx * windX + dz * windZ) / (w * d);
  return clamp(1 + FIRE.wind * w * along * 1.6, 0.45, 2.4);
}

// ---------------------------------------------------------------------------------------------
// Structures

/**
 * A fresh structure-fire grid for a building.
 * @param {{id:*, poly:number[][], floor:number, eave:number, ridge:number, storeys?:number, front?:number[]|null,
 *   porch?:boolean, masonry?:boolean, commercial?:boolean, fuel?:number}} spec world-space outline and heights
 */
export function newStructure(spec) {
  const poly = spec.poly;
  // Frame along the longest wall.
  let best = -1, angle = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l > best) { best = l; angle = Math.atan2(q[1] - p[1], q[0] - p[0]); }
  }
  const cos = Math.cos(angle), sin = Math.sin(angle);
  let cx = 0, cz = 0;
  for (const p of poly) { cx += p[0]; cz += p[1]; }
  cx /= poly.length; cz /= poly.length;
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, z] of poly) {
    const u = (x - cx) * cos + (z - cz) * sin, v = -(x - cx) * sin + (z - cz) * cos;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  const span = Math.max(u1 - u0, v1 - v0);
  const cell = Math.max(FIRE.cell, span / FIRE.maxCells);
  const nu = clamp(Math.round((u1 - u0) / cell), 1, 14);
  const nv = clamp(Math.round((v1 - v0) / cell), 1, 14);
  const du = (u1 - u0) / nu, dv = (v1 - v0) / nv;
  const floor = finite(spec.floor) ? spec.floor : 0;
  const eave = Math.max(floor + 2.2, finite(spec.eave) ? spec.eave : floor + 3);
  const ridge = Math.max(eave, finite(spec.ridge) ? spec.ridge : eave);
  const storeys = clamp(Math.round(spec.storeys ?? Math.max(1, (eave - floor) / (spec.commercial ? 3.6 : FIRE.storey))), 1, 4);
  const levels = storeys + 1; // interior storeys and the roof
  const plan = nu * nv;
  const n = plan * levels;
  const inside = new Uint8Array(plan);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    let hit = 0;
    for (const [a, b] of [[.5, .5], [.2, .2], [.8, .2], [.2, .8], [.8, .8]]) {
      const u = u0 + (i + a) * du, v = v0 + (j + b) * dv;
      if (pointInPoly(cx + u * cos - v * sin, cz + u * sin + v * cos, poly)) hit++;
    }
    inside[j * nu + i] = hit >= 2 ? 1 : 0;
  }
  if (!inside.some(Boolean)) inside[Math.floor(nv / 2) * nu + Math.floor(nu / 2)] = 1;
  // Outward faces of each plan cell: 1 +u, 2 -u, 4 +v, 8 -v.
  const faces = new Uint8Array(plan);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = j * nu + i;
    if (!inside[k]) continue;
    const out = (a, b) => a < 0 || b < 0 || a >= nu || b >= nv || !inside[b * nu + a];
    faces[k] = (out(i + 1, j) ? 1 : 0) | (out(i - 1, j) ? 2 : 0) | (out(i, j + 1) ? 4 : 0) | (out(i, j - 1) ? 8 : 0);
  }
  const fuelScale = clamp(spec.fuel ?? (spec.commercial ? 0.8 : 1), 0.2, 2);
  const fuel = new Float32Array(n), fuel0 = new Float32Array(n);
  for (let L = 0; L < levels; L++) for (let k = 0; k < plan; k++) {
    if (!inside[k]) continue;
    const f = (L === storeys ? 0.75 : 1) * fuelScale;
    fuel[L * plan + k] = fuel0[L * plan + k] = f;
  }
  // The porch: open-air cells outside the front wall.
  const porch = [];
  const front = spec.front && finite(spec.front[0]) && finite(spec.front[1]) ? spec.front : null;
  if (spec.porch && front) {
    const fu = front[0] * cos + front[1] * sin, fv = -front[0] * sin + front[1] * cos;
    const bit = Math.abs(fu) > Math.abs(fv) ? (fu > 0 ? 1 : 2) : (fv > 0 ? 4 : 8);
    for (let k = 0; k < plan && porch.length < 4; k++) {
      if (!(faces[k] & bit)) continue;
      const i = k % nu, j = (k - i) / nu;
      let u = u0 + (i + .5) * du, v = v0 + (j + .5) * dv;
      if (bit === 1) u += du / 2 + 1.1; else if (bit === 2) u -= du / 2 + 1.1;
      else if (bit === 4) v += dv / 2 + 1.1; else v -= dv / 2 + 1.1;
      porch.push({ cell: k, x: cx + u * cos - v * sin, z: cz + u * sin + v * cos, fuel: 0.45, fuel0: 0.45, heat: 0, flame: 0, burnt: 0, wet: 0 });
    }
  }
  return {
    id: spec.id, poly, cx, cz, cos, sin, u0, v0, du, dv, nu, nv, plan, storeys, levels, floor, eave, ridge,
    masonry: !!spec.masonry, commercial: !!spec.commercial,
    inside, faces, fuel, fuel0, heat: new Float32Array(n), flame: new Float32Array(n), burnt: new Float32Array(n),
    wet: new Float32Array(n), broken: new Uint8Array(n), give: new Float32Array(n), porch,
    glass: null, // optional per-cell window mask (set from the building's geometry)
    roofCollapsed: false, collapsed: false, collapseAt: -1, roofAt: -1, flashed: new Uint8Array(levels),
    t: 0, power: 0, burning: 0, charred: 0, out: false, events: [],
  };
}

const cellsOf = (s) => s.plan * s.levels;

/** World centre of a cell and its storey heights. */
export function cellCentre(s, idx, out = [0, 0, 0]) {
  const L = Math.floor(idx / s.plan), k = idx % s.plan, i = k % s.nu, j = (k - i) / s.nu;
  const u = s.u0 + (i + .5) * s.du, v = s.v0 + (j + .5) * s.dv;
  out[0] = s.cx + u * s.cos - v * s.sin;
  out[2] = s.cz + u * s.sin + v * s.cos;
  out[1] = levelBase(s, L) + (L === s.storeys ? roofRise(s, k) * 0.5 : storeyHeight(s) * 0.55);
  return out;
}

export function storeyHeight(s) { return (s.eave - s.floor) / s.storeys; }

export function levelBase(s, L) {
  if (s.collapsed) return s.floor;
  return L >= s.storeys ? s.eave : s.floor + L * storeyHeight(s);
}

/** Roof height above the eave at a plan cell: highest in the middle (a hip approximation). */
export function roofRise(s, k) {
  const i = k % s.nu, j = (k - i) / s.nu;
  const edge = Math.min(i + .5, s.nu - i - .5, j + .5, s.nv - j - .5);
  const reach = Math.min(s.nu, s.nv) / 2;
  return (s.ridge - s.eave) * clamp(edge / Math.max(.5, reach), 0, 1);
}

/** The cell nearest a world point (level from its height). */
export function nearestCell(s, x, y, z) {
  const dx = x - s.cx, dz = z - s.cz;
  const u = dx * s.cos + dz * s.sin, v = -dx * s.sin + dz * s.cos;
  let i = clamp(Math.floor((u - s.u0) / s.du), 0, s.nu - 1);
  let j = clamp(Math.floor((v - s.v0) / s.dv), 0, s.nv - 1);
  if (!s.inside[j * s.nu + i]) {
    let best = Infinity;
    for (let k = 0; k < s.plan; k++) {
      if (!s.inside[k]) continue;
      const ci = k % s.nu, cj = (k - ci) / s.nu;
      const d = (ci - i) ** 2 + (cj - j) ** 2;
      if (d < best) { best = d; i = ci; j = cj; }
    }
  }
  let L = 0;
  if (!s.collapsed) {
    if (y >= s.eave - 0.2 && !s.roofCollapsed) L = s.storeys;
    else L = clamp(Math.floor((y - s.floor) / storeyHeight(s)), 0, s.storeys - 1);
  }
  return L * s.plan + j * s.nu + i;
}

/** Add heat at a point (radiant or contact exposure). Masonry shrugs off part of what lands on its walls. */
export function heatStructure(s, x, y, z, amount) {
  if (!(amount > 0) || s.out && s.charred > .95) return;
  const idx = nearestCell(s, x, y, z);
  const L = Math.floor(idx / s.plan);
  const wall = L < s.storeys && !s.collapsed;
  s.heat[idx] += amount * (wall && s.masonry ? 0.55 : 1) / (1 + s.wet[idx] * 3);
  // Exposure on a wall reaches the porch in front of it.
  for (const p of s.porch) if (Math.hypot(p.x - x, p.z - z) < 3) p.heat += amount * 0.8;
}

/** Set fire at a point: heat it past ignition and start a flame. */
export function igniteStructure(s, x, y, z, strength = 1) {
  let porch = null, best = 2.4;
  for (const p of s.porch) { const d = Math.hypot(p.x - x, p.z - z); if (d < best && p.fuel > .05) { best = d; porch = p; } }
  if (porch) { porch.heat = Math.max(porch.heat, FIRE.ti + .2 * strength); porch.flame = Math.max(porch.flame, .12 * strength); return -1; }
  const idx = nearestCell(s, x, y, z);
  if (s.fuel[idx] <= .02) return idx;
  s.heat[idx] = Math.max(s.heat[idx], FIRE.ti + 0.25 * strength);
  s.flame[idx] = Math.max(s.flame[idx], 0.1 * strength);
  s.wet[idx] = 0;
  s.out = false;
  return idx;
}

/** Water on a point: knocks flames and heat down within `radius`, wets the cells. Returns flame removed. */
export function waterStructure(s, x, y, z, amount, radius = 3.5) {
  let removed = 0;
  const c = [0, 0, 0];
  const top = s.collapsed ? 0 : s.levels - 1;
  for (let idx = 0; idx < cellsOf(s); idx++) {
    if (s.fuel0[idx] <= 0) continue;
    const L = Math.floor(idx / s.plan);
    if (L > top) continue;
    cellCentre(s, idx, c);
    const d = Math.hypot(c[0] - x, (c[1] - y) * 0.6, c[2] - z);
    if (d > radius + 1.5) continue;
    // Water reaches inside through broken windows and the open roof; a sealed room is mostly shielded.
    const k = idx % s.plan;
    const exposed = L === s.storeys || s.collapsed || s.roofCollapsed || s.broken[idx] || !s.faces[k] ? 1 : 0.35;
    const w = amount * exposed * clamp(1 - d / (radius + 1.5), 0, 1);
    if (w <= 0) continue;
    const before = s.flame[idx];
    s.flame[idx] = Math.max(0, before - w * 0.9);
    s.heat[idx] = Math.max(0, s.heat[idx] - w * 1.1);
    s.wet[idx] = Math.min(1.5, s.wet[idx] + w);
    removed += before - s.flame[idx];
  }
  for (const p of s.porch) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d > radius + 1) continue;
    const w = amount * (1 - d / (radius + 1));
    removed += Math.min(p.flame, w * .9);
    p.flame = Math.max(0, p.flame - w * .9); p.heat = Math.max(0, p.heat - w); p.wet = Math.min(1.5, p.wet + w);
  }
  return removed;
}

/**
 * Advance a structure fire. env: {windX, windZ, rain (0..1)}. Pushes events into s.events:
 * {type:'ignite'|'window'|'flashover'|'roof'|'collapse'|'out', idx?, face?}.
 */
export function stepStructure(s, dt, env = {}, rng = Math.random) {
  if (!(dt > 0)) return s;
  dt = Math.min(dt, 0.5);
  s.t += dt;
  const { plan, nu, nv, levels, storeys } = s;
  const n = plan * levels;
  const windX = env.windX ?? 0, windZ = env.windZ ?? 0, rain = clamp(env.rain ?? 0, 0, 1);
  const wu = windX * s.cos + windZ * s.sin, wv = -windX * s.sin + windZ * s.cos;
  const give = s.give;
  give.fill(0);
  // Ventilation per storey: broken windows and a burnt-through roof let the fire breathe.
  const vent = [];
  for (let L = 0; L < storeys; L++) {
    let windows = 0, open = 0;
    for (let k = 0; k < plan; k++) {
      if (!s.inside[k] || !s.faces[k] || (s.glass && !s.glass[L * plan + k])) continue;
      windows++;
      if (s.broken[L * plan + k]) open++;
    }
    let roof = 0;
    if (L === storeys - 1) {
      for (let k = 0; k < plan; k++) if (s.inside[k] && s.burnt[storeys * plan + k] > .7) roof++;
      roof /= Math.max(1, s.inside.reduce((a, b) => a + b, 0));
    }
    vent.push(s.collapsed || s.roofCollapsed && L === storeys - 1 ? 1 : clamp(open / Math.max(1, windows) * 2.5 + roof * 2, 0, 1));
  }
  let power = 0, burning = 0, burntSum = 0, interior = 0, roofBurnt = 0, roofCells = 0;
  const top = s.collapsed ? 1 : levels;
  for (let L = 0; L < top; L++) {
    const roof = L === storeys && !s.collapsed;
    if (roof && s.roofCollapsed) continue;
    const exterior = roof || s.collapsed;
    // A rubble heap flares up when the walls fall, then dies back to a smoulder over a few minutes.
    const rubble = s.collapsed ? 0.08 + 0.72 * Math.exp(-(s.t - s.collapseAt) / 70) : 1;
    const cap = exterior ? rubble : FIRE.sealed + (1 - FIRE.sealed) * vent[L];
    for (let k = 0; k < plan; k++) {
      if (!s.inside[k]) continue;
      const idx = L * plan + k;
      const fuel = s.fuel[idx];
      let heat = s.heat[idx], flame = s.flame[idx];
      const wet = s.wet[idx];
      if (flame <= 0 && heat > FIRE.ti * (1 + wet * 2) && fuel > 0.02) {
        flame = 0.06;
        if (!s.burning) s.events.push({ type: 'ignite', idx });
      }
      if (flame > 0) {
        const limit = cap * clamp(fuel / 0.18, 0, 1) * (exterior ? 1 - rain * 0.45 : 1);
        flame += FIRE.growth * flame * (1 - flame / Math.max(0.05, limit)) * dt;
        flame -= wet * 0.25 * dt;
        if (fuel <= 0.004 || heat < FIRE.ti * 0.35) flame -= 0.3 * dt;
        flame = clamp(flame, 0, 1);
        const used = Math.min(fuel, FIRE.burn * flame * dt * (s.collapsed ? 1.6 : 1));
        s.fuel[idx] = fuel - used;
        heat += FIRE.heatGain * flame * dt;
        // Neighbours on this level, with the wind on exterior and vented fires.
        const q = flame * dt;
        const i = k % nu, j = (k - i) / nu;
        const lean = exterior || vent[L] > 0.3 ? 1 : 0.35;
        const side = (a, b, wx) => {
          if (a < 0 || b < 0 || a >= nu || b >= nv) return;
          const m = b * nu + a;
          if (!s.inside[m]) return;
          give[L * plan + m] += q * FIRE.spreadSide * clamp(1 + FIRE.wind * wx * lean, 0.3, 2.6);
        };
        side(i + 1, j, wu); side(i - 1, j, -wu); side(i, j + 1, wv); side(i, j - 1, -wv);
        if (L + 1 < top && !(L + 1 === storeys && s.roofCollapsed)) give[idx + plan] += q * FIRE.spreadUp;
        if (L > 0) give[idx - plan] += q * FIRE.spreadDown;
        // Glass fails in the heat and the fire vents.
        if (!exterior && s.faces[k] && (!s.glass || s.glass[idx]) && !s.broken[idx] && heat > FIRE.window) {
          s.broken[idx] = 1;
          s.events.push({ type: 'window', idx, face: s.faces[k] });
        }
        const exposure = exterior ? 1 : s.faces[k] ? (s.broken[idx] ? 0.55 + 0.45 * vent[L] : 0.12) : 0.18 + 0.4 * vent[L];
        power += flame * exposure * (s.du * s.dv) / 9;
        burning++;
      }
      heat -= FIRE.cool * Math.max(0, heat - 0.05) * dt * (1 + (exterior ? rain : 0));
      s.heat[idx] = Math.max(0, heat);
      s.flame[idx] = flame;
      s.wet[idx] = Math.max(0, wet - dt * (0.02 + heat * 0.05));
      const b = 1 - s.fuel[idx] / Math.max(1e-6, s.fuel0[idx]);
      s.burnt[idx] = b;
      if (roof) { roofBurnt += b; roofCells++; } else { burntSum += b; interior++; }
    }
  }
  for (let idx = 0; idx < n; idx++) if (give[idx] > 0) s.heat[idx] += give[idx] / (1 + s.wet[idx] * 3);
  // Flashover: a hot storey loses every window at once.
  for (let L = 0; L < storeys && !s.collapsed; L++) {
    if (s.flashed[L]) continue;
    let sum = 0, cells = 0;
    for (let k = 0; k < plan; k++) if (s.inside[k]) { sum += s.heat[L * plan + k]; cells++; }
    if (cells && sum / cells > FIRE.flashover) {
      s.flashed[L] = 1;
      s.events.push({ type: 'flashover', level: L });
      for (let k = 0; k < plan; k++) {
        const idx = L * plan + k;
        if (!s.inside[k] || !s.faces[k] || s.broken[idx] || (s.glass && !s.glass[idx])) continue;
        s.broken[idx] = 1;
        s.events.push({ type: 'window', idx, face: s.faces[k] });
      }
    }
  }
  // The porch burns in the open and passes heat to the wall behind it.
  for (const p of s.porch) {
    if (p.flame <= 0 && p.heat > FIRE.ti * (1 + p.wet * 2) && p.fuel > .02) p.flame = 0.08;
    if (p.flame > 0) {
      p.flame = clamp(p.flame + FIRE.growth * 1.4 * p.flame * (1 - p.flame / Math.max(.05, clamp(p.fuel / .12, 0, 1) * (1 - rain * .5))) * dt - p.wet * .3 * dt, 0, 1);
      if (p.fuel <= 0.004) p.flame = Math.max(0, p.flame - .3 * dt);
      p.fuel = Math.max(0, p.fuel - FIRE.burn * 2.2 * p.flame * dt);
      p.heat += FIRE.heatGain * p.flame * dt;
      s.heat[p.cell] += p.flame * dt * 0.16;
      power += p.flame * 0.6;
      burning++;
    }
    p.heat = Math.max(0, p.heat - FIRE.cool * p.heat * dt);
    p.wet = Math.max(0, p.wet - dt * 0.03);
    p.burnt = 1 - p.fuel / p.fuel0;
  }
  const meanInterior = interior ? burntSum / interior : 0;
  const meanRoof = roofCells ? roofBurnt / roofCells : (s.roofCollapsed ? 1 : 0);
  if (!s.roofCollapsed && !s.collapsed && meanRoof > FIRE.roofFall) {
    s.roofCollapsed = true;
    s.roofAt = s.t;
    s.events.push({ type: 'roof' });
    // The roof falls into the top storey: its remaining fuel and heat land there.
    const R = storeys * plan, T = (storeys - 1) * plan;
    for (let k = 0; k < plan; k++) {
      if (!s.inside[k]) continue;
      s.fuel[T + k] += s.fuel[R + k] * 0.7; s.fuel0[T + k] += s.fuel[R + k] * 0.7;
      s.heat[T + k] += 0.4; s.flame[T + k] = Math.max(s.flame[T + k], 0.5);
      s.fuel[R + k] = 0; s.flame[R + k] = 0;
    }
  }
  const tooLong = s.roofCollapsed && s.t - s.roofAt > 40 && meanInterior > FIRE.wallFall * 0.75;
  if (!s.collapsed && (meanInterior > FIRE.wallFall || tooLong)) collapse(s);
  s.power = power;
  s.burning = burning;
  s.charred = s.collapsed ? 1 : clamp(meanInterior * 1.1 + meanRoof * 0.45, 0, 1);
  const wasOut = s.out;
  s.out = burning === 0 && s.t > 1;
  if (s.out && !wasOut) s.events.push({ type: 'out' });
  return s;
}

/** The walls come down: upper storeys and the roof fall into a rubble heap on the ground storey. */
export function collapse(s) {
  if (s.collapsed) return;
  s.collapsed = true;
  s.collapseAt = s.t;
  s.events.push({ type: 'collapse' });
  for (let k = 0; k < s.plan; k++) {
    if (!s.inside[k]) continue;
    let fuel = 0, flame = 0;
    for (let L = 1; L < s.levels; L++) {
      const idx = L * s.plan + k;
      fuel += s.fuel[idx]; flame = Math.max(flame, s.flame[idx]);
      s.fuel[idx] = 0; s.flame[idx] = 0; s.heat[idx] = 0;
    }
    s.fuel[k] += fuel * 0.6;
    s.fuel0[k] = Math.max(s.fuel0[k], s.fuel[k]);
    s.flame[k] = Math.max(s.flame[k], Math.min(.8, flame + .2));
    s.heat[k] += 0.3;
  }
}

/** Mean flame over the cells and porch (0..1). */
export function structureIntensity(s) {
  let sum = 0, cells = 0;
  for (let idx = 0; idx < s.plan * s.levels; idx++) if (s.fuel0[idx] > 0) { sum += s.flame[idx]; cells++; }
  return cells ? sum / cells : 0;
}

// ---------------------------------------------------------------------------------------------
// Ground: grass and petrol on a sparse 1.5 m grid

export const GROUND = Object.freeze({ cell: 1.5, max: 1600, grass: 0.42, gasBurn: 0.16, grassBurn: 0.03, grassSpread: 0.17 });

export class GroundFire {
  /** @param {(x:number, z:number) => number} fuelAt dry fuel at a point (0 for road, about 0.4 for winter grass) */
  constructor(fuelAt, { max = GROUND.max } = {}) {
    this.fuelAt = fuelAt;
    this.cells = new Map();
    this.active = new Set();
    this.max = max;
    this.events = [];
    this._spread = [];
  }

  key(i, j) { return i * 65536 + j; }

  cell(x, z, create = true) {
    const i = Math.floor(x / GROUND.cell), j = Math.floor(z / GROUND.cell);
    return this.cellAt(i, j, create);
  }

  cellAt(i, j, create = true) {
    const key = this.key(i, j);
    let c = this.cells.get(key);
    if (!c && create && this.cells.size >= this.max) this.prune();
    if (!c && create && this.cells.size < this.max) {
      const x = (i + .5) * GROUND.cell, z = (j + .5) * GROUND.cell;
      const grass = Math.max(0, this.fuelAt(x, z) || 0);
      c = { key, i, j, x, z, grass, grass0: grass, gas: 0, heat: 0, flame: 0, wet: 0, scorch: 0, owner: null, t: 0 };
      this.cells.set(key, c);
    }
    return c ?? null;
  }

  /**
   * Make room when the grid is full: forget cells that only ever warmed up (no fuel spilt, no flame, no scorch),
   * then if that is not enough the most lightly scorched of the cold ones, so a long session never runs out of
   * cells for a new fire. Returns how many were dropped.
   */
  prune() {
    let dropped = 0;
    // Out of the active set means cooled below the threshold (it stops cooling there, so heat can sit near 0.03).
    const cold = (c) => c.flame <= 0 && c.gas < 0.01 && !this.active.has(c);
    for (const [key, c] of this.cells) {
      if (cold(c) && c.scorch < 0.08) { this.cells.delete(key); dropped++; }
    }
    if (this.cells.size > this.max * 0.9) {
      const marks = [...this.cells.values()].filter(cold).sort((a, b) => a.scorch - b.scorch);
      for (let k = 0; k < marks.length && this.cells.size > this.max * 0.85; k++) { this.cells.delete(marks[k].key); dropped++; }
    }
    return dropped;
  }

  /** Spill petrol (litres) at a point. */
  pour(x, z, litres, owner = null) {
    const c = this.cell(x, z);
    if (!c) return null;
    c.gas = Math.min(4, c.gas + litres);
    c.owner = owner ?? c.owner;
    if (c.flame > 0) this.active.add(c);
    return c;
  }

  ignite(x, z, strength = 1, owner = null) {
    const c = this.cell(x, z);
    if (!c) return null;
    if (c.gas + c.grass <= 0.02) return c;
    c.heat = Math.max(c.heat, 0.5 + 0.3 * strength);
    c.flame = Math.max(c.flame, 0.2 * strength);
    c.owner = owner ?? c.owner;
    this.active.add(c);
    return c;
  }

  heat(x, z, amount) {
    if (!(amount > 0)) return;
    const c = this.cell(x, z, true);
    if (!c || c.gas + c.grass <= 0.02) return;
    c.heat += amount / (1 + c.wet * 3);
    this.active.add(c);
  }

  water(x, z, amount, radius = 3) {
    let removed = 0;
    const r = Math.ceil(radius / GROUND.cell);
    const i0 = Math.floor(x / GROUND.cell), j0 = Math.floor(z / GROUND.cell);
    for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) {
      const c = this.cells.get(this.key(i, j));
      if (!c) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d > radius) continue;
      const w = amount * (1 - d / radius);
      removed += Math.min(c.flame, w);
      c.flame = Math.max(0, c.flame - w * (c.gas > .05 ? .5 : 1.2));
      c.heat = Math.max(0, c.heat - w);
      c.wet = Math.min(2, c.wet + w);
    }
    return removed;
  }

  /** Advance burning cells; spread to neighbours (fast through petrol, slow through grass, with the wind). */
  step(dt, env = {}) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.5);
    const windX = env.windX ?? 0, windZ = env.windZ ?? 0, rain = clamp(env.rain ?? 0, 0, 1);
    const spread = this._spread;
    spread.length = 0;
    for (const c of this.active) {
      c.t += dt;
      const fuel = c.gas + c.grass;
      if (c.flame <= 0 && c.heat > (c.gas > .05 ? 0.18 : GROUND.grass) * (1 + c.wet * 2) && fuel > 0.02) c.flame = 0.15;
      if (c.flame > 0) {
        const gas = c.gas > 0.02;
        // Petrol burns hard; grass by how dry and long it is (a mown lawn barely carries a flame without wind).
        const cap = gas ? 1 : clamp(c.grass0 / 0.4, 0, 1) * 0.9 * clamp(c.grass / 0.06, 0, 1) * (1 - rain * 0.8);
        c.flame = clamp(c.flame + (gas ? 2.5 : 0.8) * c.flame * (1 - c.flame / Math.max(.05, cap)) * dt - c.wet * .4 * dt, 0, 1);
        if (gas) c.gas = Math.max(0, c.gas - GROUND.gasBurn * c.flame * dt * (1 + c.gas));
        else c.grass = Math.max(0, c.grass - GROUND.grassBurn * c.flame * dt);
        if (c.gas + c.grass <= 0.004) c.flame = Math.max(0, c.flame - 0.6 * dt);
        c.heat += 0.6 * c.flame * dt;
        c.scorch = Math.min(1, c.scorch + c.flame * dt * (gas ? .2 : .12));
        spread.push(c);
      }
      c.heat = Math.max(0, c.heat - 0.22 * c.heat * dt * (1 + rain));
      c.wet = Math.max(0, c.wet - 0.02 * dt);
      if (c.flame <= 0 && c.heat < 0.03) this.active.delete(c);
    }
    for (const c of spread) {
      const gas = c.gas > 0.02;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const n = this.cellAt(c.i + di, c.j + dj, true);
        if (!n) continue;
        const fuel = n.gas + n.grass;
        if (fuel <= 0.02) continue;
        const along = (di * windX + dj * windZ) / Math.hypot(di, dj);
        const wind = clamp(1 + 0.22 * along, 0.25, 3);
        const rate = (n.gas > .02 ? (gas ? 3.2 : 1.4) : GROUND.grassSpread) * c.flame * wind * dt / (di && dj ? 1.4 : 1);
        n.heat += rate / (1 + n.wet * 3);
        if (!n.owner) n.owner = c.owner;
        this.active.add(n);
      }
    }
  }

  /** Burning cells (for drawing and for heating what stands on them). */
  *burning() { for (const c of this.active) if (c.flame > 0.01) yield c; }
}

// ---------------------------------------------------------------------------------------------
// Point fires: trees, fence runs, cars and anything else with one flame

/** A point fire. kind: 'tree' | 'fence' | 'car' | 'debris'. */
export function newPoint(kind, x, y, z, { fuel = 1, r = 1, ti = FIRE.ti, power = 4, cap = 1 } = {}) {
  return { kind, x, y, z, r, fuel, fuel0: fuel, ti, power, cap, heat: 0, flame: 0, wet: 0, burnt: 0, t: 0, owner: null };
}

export function stepPoint(p, dt, env = {}) {
  if (!(dt > 0)) return p;
  dt = Math.min(dt, 0.5);
  const rain = clamp(env.rain ?? 0, 0, 1);
  p.t += dt;
  if (p.flame <= 0 && p.heat > p.ti * (1 + p.wet * 2) && p.fuel > 0.02) p.flame = 0.08;
  if (p.flame > 0) {
    const cap = p.cap * clamp(p.fuel / (0.15 * p.fuel0), 0, 1) * (1 - rain * 0.4);
    p.flame = clamp(p.flame + 0.45 * p.flame * (1 - p.flame / Math.max(.05, cap)) * dt - p.wet * .35 * dt, 0, 1);
    p.fuel = Math.max(0, p.fuel - FIRE.burn * 2.4 * p.flame * dt);
    if (p.fuel <= 0.003) p.flame = Math.max(0, p.flame - .25 * dt);
    p.heat += FIRE.heatGain * p.flame * dt;
  }
  p.heat = Math.max(0, p.heat - FIRE.cool * p.heat * dt * (1 + rain));
  p.wet = Math.max(0, p.wet - 0.03 * dt);
  p.burnt = 1 - p.fuel / Math.max(1e-6, p.fuel0);
  return p;
}

export function waterPoint(p, amount) {
  const before = p.flame;
  p.flame = Math.max(0, p.flame - amount * .9);
  p.heat = Math.max(0, p.heat - amount);
  p.wet = Math.min(1.5, p.wet + amount);
  return before - p.flame;
}

/** Radiated power of a point fire. */
export function pointPower(p) { return p.flame * p.power; }
