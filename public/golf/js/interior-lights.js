// Light for the plain public rooms (place-view.js): the fittings each ceiling has (2x4 troffers in a drop
// ceiling, schoolhouse globes under pressed tin, high-bays in a big store, tube strips in a workshop,
// bowls on chains in the courthouse, small spots in a dark ceiling), their light baked into the walls and
// goods with a real falloff, and the front windows' daylight. Built once per visit, nothing per frame.
// `lightPlan` and `storefront` are pure.

import * as THREE from 'three';

/** Rooms with lamps of their own (the photographed cafes, the rink, the library) have this many: a few, or a lot. */
export const LAMPS = [4, 8];

/**
 * Tops a room's own lamps up to one of those counts with dark ones. A program is compiled for the number of
 * lamps in the scene, so without this each such room compiled every material in it afresh, the people's too.
 */
export function evenLamps(group) {
  let lamps = 0, spots = 0;
  group.traverse((o) => { if (o.isPointLight) lamps++; if (o.isSpotLight) spots++; });
  if (lamps && !spots) for (const all = LAMPS.find((n) => n >= lamps) ?? lamps; lamps < all; lamps++) { const idle = new THREE.PointLight(0xffffff, 0, 1, 2); idle.name = 'Idle lamp'; group.add(idle); }
  return group;
}

/** Fittings: size (m), grid spacing, colour, how strong it is and how far it hangs. */
export const FITTINGS = {
  troffer: { w: 0.6, d: 1.2, spacing: [2.4, 2.4], colour: 0xf6f8ff, gain: 1 },
  strip: { w: 0.14, d: 2.4, spacing: [3.2, 3.6], colour: 0xf1f6ff, gain: 1.05, drop: 0.3 },
  globe: { w: 0.36, d: 0.36, spacing: [2.8, 3.2], colour: 0xffeac6, gain: 1.05, drop: 0.55 },
  dome: { w: 0.5, d: 0.5, spacing: [2.6, 3.0], colour: 0xffe6bd, gain: 1.05, drop: 0.8 },
  bowl: { w: 0.5, d: 0.5, spacing: [3.6, 3.6], colour: 0xfff0d2, gain: 1.1, drop: 0.75 },
  highbay: { w: 0.5, d: 0.5, spacing: [4.4, 4.4], colour: 0xfbf6ea, gain: 1.35, drop: 0.35 },
  spot: { w: 0.16, d: 0.16, spacing: [2.0, 2.0], colour: 0xffd9a0, gain: 0.62, drop: 0.12 },
  flush: { w: 0.34, d: 0.34, spacing: [4.2, 4.2], colour: 0xfff0d0, gain: 1.1 }, // at home: a glass bowl against the ceiling, or a fan with one below it
  fan: { w: 0.3, d: 0.3, spacing: [5.4, 5.4], colour: 0xfff0d0, gain: 1.15, drop: 0.36 },
};
export const MAX_FITTINGS = 40;
const BY_CEILING = { grid: 'troffer', tray: 'troffer', tin: 'globe', plaster: 'bowl', open: 'highbay', deck: 'strip', black: 'spot', home: 'flush', fan: 'fan' };

/** Where the fittings go: an even grid over each room, thinned to MAX_FITTINGS. `ceilings` is one type per room. */
export function lightPlan(rooms, ceilings) {
  let stretch = 1, out = [];
  for (let pass = 0; pass < 6; pass++, stretch *= 1.2) {
    out = [];
    rooms.forEach((room, r) => {
      if (!(room.w > 0.8 && room.d > 0.8)) return;
      const style = BY_CEILING[ceilings[r]] ?? 'troffer', f = FITTINGS[style];
      const along = room.d >= room.w; // the room's long side runs along z
      const [sa, sb] = f.spacing.map((s) => s * stretch);
      const nx = Math.max(1, Math.round(room.w / (along ? sa : sb))), nz = Math.max(1, Math.round(room.d / (along ? sb : sa)));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        out.push({ x: room.x - room.w / 2 + (i + 0.5) * room.w / nx, z: room.z - room.d / 2 + (j + 0.5) * room.d / nz,
          w: along ? f.w : f.d, d: along ? f.d : f.w, style, room: r });
      }
    });
    if (out.length <= MAX_FITTINGS) break;
  }
  return out.slice(0, MAX_FITTINGS);
}

const WINDOWS = {
  shop: { w: 2.1, bar: 0.09, sill: 0.5, head: 2.35, from: 0.12 },
  office: { w: 1.15, bar: 1.25, sill: 0.85, head: 2.4, from: 0.75 },
  small: { w: 1.1, bar: 2.6, sill: 1.05, head: 2.05, from: 1.2 },
  high: { w: 1.5, bar: 0.09, sill: 0.08, head: 2.45, from: 0.12, most: 2 },
};

/**
 * The front wall's windows, either side of the way out, broken where an inside wall meets the front.
 * @returns {{x, z, tx, tz, fx, fz, w, sill, head}[]} centre on the wall line, along-wall and inward unit vectors
 */
export function storefront(layout, style = 'shop') {
  const door = (layout.doors ?? []).find((d) => d.exit);
  const kind = WINDOWS[style] ?? WINDOWS.shop;
  if (!door) return [];
  const h = door.heading, fx = Math.sin(h), fz = -Math.cos(h), tx = Math.cos(h), tz = Math.sin(h), out = [];
  const along = (x, z) => (x - door.x) * tx + (z - door.z) * tz, off = (x, z) => (x - door.x) * fx + (z - door.z) * fz;
  const ends = [], breaks = [];
  for (const [x1, z1, x2, z2] of layout.walls ?? []) {
    const a = off(x1, z1), b = off(x2, z2);
    if (Math.abs(a) < 0.06 && Math.abs(b) < 0.06) ends.push([along(x1, z1), along(x2, z2)].sort((p, q) => p - q));
    else if (Math.min(Math.abs(a), Math.abs(b)) < 0.1) breaks.push(along(x1, z1));
  }
  const half = (door.width ?? 1.2) / 2;
  for (const s of [-1, 1]) {
    const reach = Math.max(0, ...ends.map(([a, b]) => (s > 0 ? b : -a)));
    const stops = [...breaks.map((b) => b * s).filter((b) => b > half + 0.1 && b < reach - 0.1), reach].sort((a, b) => a - b);
    let from = half + kind.from, made = 0;
    for (const stop of stops) {
      const to = stop - 0.28, span = to - from;
      const n = Math.max(0, Math.round((span + kind.bar) / (kind.w + kind.bar)));
      if (n > 0 && span > 0.7) {
        const w = Math.min(kind.w * 1.35, (span - (n - 1) * kind.bar) / n), pad = (span - n * w - (n - 1) * kind.bar) / 2;
        for (let i = 0; i < n && made < (kind.most ?? 12); i++, made++) {
          const u = s * (from + (kind.most ? 0 : pad) + w / 2 + i * (w + kind.bar));
          out.push({ x: door.x + tx * u, z: door.z + tz * u, tx, tz, fx, fz, w, sill: kind.sill, head: kind.head });
        }
      }
      from = stop + 0.28;
    }
  }
  return out;
}

/**
 * Multiply a mesher's colours by the light of the fittings: each lights what faces it, falling off with
 * distance, over a fill that is stronger from above; by day the windows light what is near them.
 */
export function bakeFittings(m, plan, height, panes = [], { fill = 0.6, day = 1, from = 0, ceiling = 0 } = {}) {
  const { p, c, n } = m, L = [];
  for (const f of plan) { const F = FITTINGS[f.style]; L.push(f.x, height - 0.05 - (F.drop ?? 0), f.z, F.gain); }
  if (day > 0.05) for (let i = 0; i < panes.length; i += Math.max(1, Math.ceil(panes.length / 6))) L.push(panes[i].x + panes[i].fx * 0.7, 1.6, panes[i].z + panes[i].fz * 0.7, 0.9 * day);
  for (let i = from * 3; i < p.length; i += 3) {
    let light = 0;
    const px = p[i], py = p[i + 1], pz = p[i + 2], nx = n[i], ny = n[i + 1], nz = n[i + 2];
    for (let k = 0; k < L.length; k += 4) {
      const dx = px - L[k], dz = pz - L[k + 2], flat = dx * dx + dz * dz;
      if (flat > 42) continue;
      const dy = py - L[k + 1], d2 = flat + dy * dy, facing = -(nx * dx + ny * dy + nz * dz) / Math.sqrt(d2 + 1e-4);
      light += L[k + 3] * (0.3 + (facing > 0 ? 0.7 * facing : 0)) / (1 + d2 / 6);
    }
    const s = (fill + (ny < -0.5 ? ceiling : 0) + 0.07 * ny + 0.025 * nx - 0.02 * nz) + 0.4 * (light < 1.35 ? light : 1.35);
    c[i] *= s; c[i + 1] *= s; c[i + 2] *= s;
  }
}

/** Draw the fittings: bodies into `m` (baked), lit parts into `glow` (as they are). */
export function drawFittings(m, glow, plan, height) {
  for (const f of plan) {
    const F = FITTINGS[f.style], drop = F.drop ?? 0, y = height - drop, { x, z } = f;
    if (drop && f.style !== 'spot') m.beam([x, height, z], [x, y, z], 0.012, 0.012, 0x3a3835, 4);
    if (f.style === 'troffer') {
      m.box(f.w + 0.05, 0.02, f.d + 0.05, x, y - 0.01, z, 0xd9d8d2);
      const long = f.d > f.w;
      for (const s of [-1, 1]) glow.quad(...plate(x + (long ? s * f.w * 0.24 : 0), y - 0.026, z + (long ? 0 : s * f.d * 0.24), long ? f.w * 0.44 : f.w - 0.06, long ? f.d - 0.06 : f.d * 0.44), F.colour, [0, -1, 0]);
    } else if (f.style === 'flush') { m.beam([x, height, z], [x, height - 0.03, z], 0.18, 0.18, 0xb9a077, 12); glow.beam([x, height - 0.03, z], [x, height - 0.1, z], 0.16, 0.09, F.colour, 12, true);
    } else if (f.style === 'fan') {
      m.beam([x, y + 0.16, z], [x, y + 0.03, z], 0.1, 0.12, 0xb08d57, 10); glow.beam([x, y + 0.03, z], [x, y - 0.06, z], 0.12, 0.06, F.colour, 10, true);
      for (let k = 0; k < 5; k++) { const a = k * Math.PI * 0.4 + x; m.box(0.5, 0.012, 0.13, x + Math.cos(a) * 0.38, y + 0.1, z - Math.sin(a) * 0.38, 0x7a4f30, 0, a); }
    } else if (f.style === 'strip') { m.box(f.w, 0.07, f.d, x, y + 0.03, z, 0xdedfdd); glow.box(f.w * 0.7, 0.035, f.d - 0.1, x, y - 0.02, z, F.colour); } else if (f.style === 'globe') { m.beam([x, y + 0.2, z], [x, y + 0.12, z], 0.06, 0.09, 0x8a6a3a, 8); glow.ball(x, y, z, 0.18, 0.15, 0.18, F.colour, 9, 5); } else if (f.style === 'bowl') { glow.ball(x, y, z, 0.25, 0.13, 0.25, F.colour, 10, 5); m.beam([x, y + 0.03, z], [x, y + 0.07, z], 0.265, 0.265, 0x4a3a22, 12); } else if (f.style === 'dome' || f.style === 'highbay') {
      m.beam([x, y - 0.12, z], [x, y + 0.1, z], f.w / 2, 0.07, f.style === 'dome' ? 0x1d1f21 : 0x9da2a5, 10); glow.quad(...plate(x, y - 0.115, z, f.w * 0.62, f.w * 0.62), F.colour, [0, -1, 0]);
    } else { m.beam([x, height, z], [x, y - 0.06, z], 0.05, 0.075, 0x191b1d, 7); glow.quad(...plate(x, y - 0.066, z, 0.1, 0.1), F.colour, [0, -1, 0]); }
  }
}
const plate = (x, y, z, w, d) => [[x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x - w / 2, y, z + d / 2]];
