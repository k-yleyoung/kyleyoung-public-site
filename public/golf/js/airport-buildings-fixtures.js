// Airfield fixtures at Chillicothe Municipal Airport: rotating beacon tower, lighted wind cone and segmented
// circle, RCAG / AWOS compound, the 2024 self-serve 100LL fuel system and the older skid tank, tie-down anchors
// with ropes and chocks, and light poles. Pure geometry on Geo writers; animated parts are returned as separate
// writers in their own local frames so the view can turn them.

import { Geo, hex, tint, yawFor } from './airport-buildings-geo.js';
import { BEACON, FUEL, LIGHT_POLES, RCAG, TIE_DOWNS, WIND_CONE, beaconLegs } from './airport-buildings-data.js';
import { POOL_SODIUM, POOL_WHITE, wallPack } from './airport-buildings-hangars.js';

const CHAIN = -4; // chain-link surface code for the airport material
const ORANGE = hex(0xe2541c);
const WHITE = hex(0xeeeeea);
const GALV = hex(0xa4a9aa);
const CONCRETE = hex(0xa9a69e);
const YELLOW = hex(0xe5b81f);
const DARK = hex(0x24272a);
const LAMP = hex(0xfff1d6, 6.5);
const SODIUM = hex(0xffc98a, 5.5);
const RED_LAMP = hex(0xff2a10, 6);

/** Height of the ground at a world point (falls back to the field elevation). */
function groundAt(heightAt, x, z) {
  const y = heightAt ? heightAt(x, z) : NaN;
  return Number.isFinite(y) ? y : 238.75;
}

/** Steel lattice beacon tower in orange and white bands, with platform, ladder and cage. Returns the lens height. */
export function beaconTower(g, heightAt, lod) {
  const [bx, bz] = BEACON.at;
  const y0 = groundAt(heightAt, bx, bz);
  g.frame(bx, y0, bz, 0);
  const H = BEACON.height;
  const base = 1.5, top = 0.6;
  const bands = 7;
  const legAt = (sx, sz, y) => {
    const r = base + (top - base) * (y / H);
    return [sx * r, y, sz * r];
  };
  const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const bandColour = (y) => (Math.floor((y / H) * bands) % 2 === 0 ? ORANGE : WHITE);
  g.finish(0, 0.35, 0.45);
  for (const [sx, sz] of legs) {
    for (let i = 0; i < bands; i++) {
      const ya = (i * H) / bands, yb = ((i + 1) * H) / bands;
      g.rod(legAt(sx, sz, ya), legAt(sx, sz, yb), 0.075, 0.07, bandColour(ya + 0.01), lod === 'far' ? 4 : 6, false);
    }
    g.finish(0, 0.6, 0.05).block(...[sx * base, -0.4, sz * base], 0.55, 0.62, 0.55, CONCRETE).finish(0, 0.35, 0.45);
  }
  if (lod !== 'far') {
    // girts and X bracing on each face
    const levels = 8;
    for (let i = 0; i <= levels; i++) {
      const y = 0.4 + (i * (H - 0.6)) / levels;
      for (let k = 0; k < 4; k++) {
        const a = legs[k], b = legs[(k + 1) % 4];
        g.rod(legAt(a[0], a[1], y), legAt(b[0], b[1], y), 0.035, 0.035, bandColour(y), 4, false);
        if (i < levels) {
          const y2 = 0.4 + ((i + 1) * (H - 0.6)) / levels;
          g.rod(legAt(a[0], a[1], y), legAt(b[0], b[1], y2), 0.025, 0.025, bandColour((y + y2) / 2), 4, false);
          g.rod(legAt(b[0], b[1], y), legAt(a[0], a[1], y2), 0.025, 0.025, bandColour((y + y2) / 2), 4, false);
        }
      }
    }
    // ladder up the south face with a safety cage
    for (const s of [-0.22, 0.22]) g.rod([s, 0, base + 0.2], [s, H, top + 0.2], 0.022, 0.022, GALV, 4, false);
    for (let y = 0.3; y < H; y += 0.3) {
      const r = base + (top - base) * (y / H) + 0.2;
      g.rod([-0.22, y, r], [0.22, y, r], 0.012, 0.012, GALV, 3, false);
    }
    for (let y = 2.5; y < H; y += 1.2) {
      const r = base + (top - base) * (y / H) + 0.2;
      for (let k = 0; k < 6; k++) {
        const a0 = (k / 6) * Math.PI, a1 = ((k + 1) / 6) * Math.PI;
        g.rod([Math.cos(a0) * 0.38, y, r + Math.sin(a0) * 0.38], [Math.cos(a1) * 0.38, y, r + Math.sin(a1) * 0.38], 0.012, 0.012, GALV, 3, false);
      }
    }
  }
  // grating platform with railing at the top
  g.finish(0, 0.4, 0.3).block(0, H, 0, 1.9, 0.08, 1.9, GALV);
  if (lod !== 'far') {
    for (const [sx, sz] of legs) g.rod([sx * 0.95, H, sz * 0.95], [sx * 0.95, H + 1.05, sz * 0.95], 0.025, 0.025, GALV, 4, false);
    for (let k = 0; k < 4; k++) {
      const a = legs[k], b = legs[(k + 1) % 4];
      for (const y of [H + 0.55, H + 1.05]) g.rod([a[0] * 0.95, y, a[1] * 0.95], [b[0] * 0.95, y, b[1] * 0.95], 0.02, 0.02, GALV, 4, false);
    }
    // conduit up a leg and a junction box at the base
    g.rod([base + 0.1, 0.2, -base], [top + 0.1, H, -top], 0.025, 0.025, GALV, 4, false);
    g.block(base + 0.15, 0.6, -base, 0.35, 0.45, 0.2, GALV);
  }
  // pedestal for the rotating head
  g.rod([0, H + 0.08, 0], [0, H + 0.5, 0], 0.18, 0.18, DARK, 10);
  return y0 + H + 0.5;
}

/** Rotating beacon head in its own frame (pivot at the origin): drum, white lens one side, green the other. */
export function beaconHead() {
  const g = new Geo();
  g.frame(0, 0, 0, 0);
  g.finish(0, 0.25, 0.6);
  g.rod([0, 0, 0], [0, 0.25, 0], 0.28, 0.3, DARK, 12);
  g.rod([0, 0.25, 0], [0, 0.85, 0], 0.36, 0.36, hex(0x34383b), 14);
  g.rod([0, 0.85, 0], [0, 1.05, 0], 0.36, 0.12, DARK, 14);
  // lens barrels: white along +z, green along -z (they rotate together)
  g.glow(hex(0xfff8ea, 9), 0.0);
  g.rod([0, 0.55, 0.3], [0, 0.55, 0.48], 0.27, 0.27, hex(0xf6f4ee), 14);
  g.glow(hex(0x30ff90, 7), 0.0);
  g.rod([0, 0.55, -0.3], [0, 0.55, -0.48], 0.27, 0.27, hex(0x58c48b), 14);
  g.glow(null);
  return g;
}

/** Wind cone mast with lighted frame, obstruction light and the segmented circle (white panels on gravel). */
export function windCone(g, heightAt, lod) {
  const [x, z] = WIND_CONE.at;
  const y0 = groundAt(heightAt, x, z);
  g.frame(x, y0, z, 0);
  const H = WIND_CONE.mast;
  // segmented circle: twelve raised white panels around a gravel disc
  const R = WIND_CONE.circle;
  g.finish(0, 0.45, 0.05);
  g.disc(0, 0.035, 0, R - 0.55, hex(0xc9c3b4), 28);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    const cx = Math.cos(a) * R, cz = Math.sin(a) * R;
    g.turnedBox(cx, 0.05, cz, 0.85, 0.1, 2.4, -a, WHITE);
  }
  // mast: galvanised pipe on a concrete base, hinged (tilt-down) at mid height
  g.finish(0, 0.6, 0.05).block(0, -0.3, 0, 0.9, 0.42, 0.9, CONCRETE);
  g.finish(0, 0.35, 0.5);
  g.rod([0, 0.1, 0], [0, H, 0], 0.09, 0.07, GALV, 10);
  if (lod !== 'far') {
    g.box(0, H * 0.45, 0.12, 0.2, 0.3, 0.1, GALV, '');
    g.rod([0, 0.1, 0.4], [0, 1.2, 0.4], 0.02, 0.02, GALV, 4);
    g.box(0, 1.2, 0.4, 0.3, 0.35, 0.18, hex(0x8e9294), '');
    // lighted frame: four floods aimed up into the sock, plus a red obstruction light on top
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      g.rod([0, H - 0.25, 0], [Math.cos(a) * 0.55, H - 0.25, Math.sin(a) * 0.55], 0.02, 0.02, GALV, 4);
      g.glow(LAMP).box(Math.cos(a) * 0.55, H - 0.22, Math.sin(a) * 0.55, 0.12, 0.1, 0.12, hex(0xf3f1ea), '').glow(null);
    }
  }
  g.glow(RED_LAMP).rod([0, H + 0.75, 0], [0, H + 0.92, 0], 0.07, 0.05, hex(0xc4221a), 8).glow(null);
  g.pool(0, 0, 5, POOL_WHITE, 0.6);
  return y0 + H + 0.35;
}

/** The fabric wind cone in its own frame: throat at the origin, streaming along +x (12 ft FAA size 2). */
export function windSock() {
  const g = new Geo();
  g.frame(0, 0, 0, 0);
  const L = 3.66, r0 = 0.46, r1 = 0.23, hoops = 5, seg = 12;
  // swivel arm and throat ring
  g.finish(0, 0.3, 0.4).rod([0, 0.4, 0], [0, -0.05, 0], 0.03, 0.03, GALV, 6);
  g.rod([0, 0, 0], [0.15, 0, 0], 0.03, 0.03, GALV, 6);
  g.finish(0, 0.15, 0.08);
  for (let i = 0; i < hoops; i++) {
    const xa = 0.15 + (i * L) / hoops, xb = 0.15 + ((i + 1) * L) / hoops;
    const ra = r0 + ((r1 - r0) * i) / hoops, rb = r0 + ((r1 - r0) * (i + 1)) / hoops;
    const col = i % 2 === 0 ? ORANGE : tint(ORANGE, 0.86);
    g.glow(hex(0xffa060, 0.35));
    g.rod([xa, 0, 0], [xb, 0, 0], ra, rb, col, seg, false);
    // inside face so the open throat is not see-through
    g.rod([xb, 0, 0], [xa, 0, 0], rb * 0.98, ra * 0.98, tint(col, 0.6), seg, false);
    g.glow(null);
  }
  return g;
}

/** Fenced RCAG / AWOS compound: shelter, antenna mast, AWOS wind mast and sensors (positions estimated). */
export function rcagCompound(g, heightAt, lod) {
  const [x, z] = RCAG.at;
  const y0 = groundAt(heightAt, x, z);
  g.frame(x, y0, z, 0);
  const h = RCAG.size / 2;
  // gravel pad
  g.finish(0, 0.4, 0.05).quad([-h - 0.5, 0.03, -h - 0.5], [h + 0.5, 0.03, -h - 0.5], [h + 0.5, 0.03, h + 0.5], [-h - 0.5, 0.03, h + 0.5], hex(0xa49f93), [0, 1, 0]);
  chainFence(g, [[-h, -h], [h, -h], [h, h], [-h, h]], 2.1, lod, { gap: [2, 0.4, 1.6] });
  // equipment shelter (prefab, tan) with door, HVAC and a lamp
  g.frame(x - 1.5, y0, z + 1.6, yawFor(180));
  g.finish(0, 0.35, 0.15).block(0, 0, 0, 3.6, 2.7, 2.6, hex(0xd7ceb5));
  g.box(0, 2.75, 0, 3.8, 0.12, 2.8, hex(0xc9c0a8), '');
  if (lod !== 'far') {
    g.finish(0, 0.3, 0.3).box(0.8, 1.05, 1.32, 0.95, 2.05, 0.05, hex(0xb6ae96), 'b');
    g.box(-0.9, 1.4, 1.34, 0.8, 0.7, 0.3, hex(0xbfc0bd), '');
    wallPack(g, 0.8, 2.5, 1.3, [0, 0, 1], LAMP);
  }
  g.frame(x, y0, z, 0);
  // antenna mast: three-legged galvanised lattice with whips
  const mx = 2.2, mz = -2.2, H = RCAG.mast;
  const tri = [0, 1, 2].map((k) => [mx + Math.cos((k * 2 * Math.PI) / 3) * 0.22, mz + Math.sin((k * 2 * Math.PI) / 3) * 0.22]);
  g.finish(0, 0.3, 0.45);
  for (const [lx, lz] of tri) g.rod([lx, 0, lz], [lx, H, lz], 0.025, 0.025, GALV, 4, false);
  if (lod !== 'far') {
    for (let y = 0.5; y < H; y += 0.6) {
      for (let k = 0; k < 3; k++) {
        const a = tri[k], b = tri[(k + 1) % 3];
        g.rod([a[0], y, a[1]], [b[0], y + 0.6, b[1]], 0.01, 0.01, GALV, 3, false);
      }
    }
    for (const [dx, dz, len] of [[0.5, 0, 2.6], [-0.4, 0.3, 2.0], [0, -0.5, 1.6]]) {
      g.rod([mx + dx * 0.4, H - 0.6, mz + dz * 0.4], [mx + dx, H - 0.6, mz + dz], 0.015, 0.015, GALV, 3, false);
      g.rod([mx + dx, H - 0.6, mz + dz], [mx + dx, H - 0.6 + len, mz + dz], 0.018, 0.008, hex(0xe8e8e4), 4, false);
    }
  }
  g.glow(RED_LAMP).rod([mx, H, mz], [mx, H + 0.2, mz], 0.06, 0.05, hex(0xc4221a), 8).glow(null);
  // AWOS-3P: 10 m tilt-down wind mast with cup anemometer and vane, sensor shield, rain gauge and cabinet
  const ax = -2.4, az = -2.6, AH = RCAG.awosMast;
  g.rod([ax, 0, az], [ax, AH, az], 0.06, 0.045, GALV, 8);
  g.rod([ax - 0.5, AH, az], [ax + 0.5, AH, az], 0.02, 0.02, GALV, 4, false);
  if (lod !== 'far') {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      g.rod([ax - 0.5, AH + 0.25, az], [ax - 0.5 + Math.cos(a) * 0.12, AH + 0.25, az + Math.sin(a) * 0.12], 0.008, 0.008, DARK, 3, false);
      g.block(ax - 0.5 + Math.cos(a) * 0.14, AH + 0.22, az + Math.sin(a) * 0.14, 0.06, 0.05, 0.06, DARK);
    }
    g.rod([ax - 0.5, AH, az], [ax - 0.5, AH + 0.25, az], 0.012, 0.012, DARK, 4, false);
    g.rod([ax + 0.5, AH, az], [ax + 0.5, AH + 0.2, az], 0.012, 0.012, DARK, 4, false);
    g.box(ax + 0.62, AH + 0.2, az, 0.35, 0.12, 0.02, DARK, '');
    for (let i = 0; i < 5; i++) g.rod([ax + 0.12, 1.6 + i * 0.07, az], [ax + 0.12, 1.65 + i * 0.07, az], 0.1 - i * 0.008, 0.1 - i * 0.008, WHITE, 8);
    g.rod([ax + 1.6, 0, az + 1.2], [ax + 1.6, 0.9, az + 1.2], 0.03, 0.03, GALV, 4);
    g.rod([ax + 1.6, 0.9, az + 1.2], [ax + 1.6, 1.3, az + 1.2], 0.11, 0.11, GALV, 10);
    g.block(ax + 0.2, 0.3, az + 2.2, 0.8, 1.0, 0.4, hex(0xd8d8d3));
    g.rod([ax + 0.2, 0, az + 2.2], [ax + 0.2, 0.3, az + 2.2], 0.04, 0.04, GALV, 4);
    // visibility sensor on its pedestal
    g.rod([ax + 2.8, 0, az - 0.4], [ax + 2.8, 2.0, az - 0.4], 0.05, 0.05, GALV, 6);
    g.box(ax + 2.8, 2.1, az - 0.4, 1.1, 0.12, 0.12, WHITE, '');
    for (const s of [-1, 1]) g.box(ax + 2.8 + s * 0.55, 1.95, az - 0.4, 0.16, 0.25, 0.16, WHITE, '');
  }
}

/** Chain-link fence along a closed ring of local points: posts, top rail, fabric (and barbed wire). */
export function chainFence(g, ring, height, lod, { gap = null, barbed = true, closed = true } = {}) {
  const n = closed ? ring.length : ring.length - 1;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    let segs = [[0, len]];
    if (gap && gap[0] === i) segs = [[0, gap[1] * len], [gap[1] * len + gap[2], len]];
    for (const [s0, s1] of segs) {
      const p0 = [a[0] + (dx * s0) / len, a[1] + (dz * s0) / len], p1 = [a[0] + (dx * s1) / len, a[1] + (dz * s1) / len];
      g.finish(CHAIN, 0.2, 0.35);
      g.panel(p0, p1, 0.05, height, GALV);
      g.finish(0, 0.3, 0.45);
      g.rod([p0[0], height, p0[1]], [p1[0], height, p1[1]], 0.02, 0.02, GALV, 4, false);
      const posts = Math.max(1, Math.ceil((s1 - s0) / 3));
      for (let k = 0; k <= posts; k++) {
        const t = k / posts;
        const px = p0[0] + (p1[0] - p0[0]) * t, pz = p0[1] + (p1[1] - p0[1]) * t;
        g.rod([px, 0, pz], [px, height + (barbed ? 0.35 : 0.05), pz], 0.035, 0.035, GALV, lod === 'far' ? 3 : 6, false);
      }
      if (barbed && lod !== 'far') {
        for (const o of [0.12, 0.22, 0.32]) g.rod([p0[0], height + o, p0[1]], [p1[0], height + o, p1[1]], 0.005, 0.005, hex(0x6f7375), 3, false);
      }
    }
  }
}

/** 12,000 gal 100LL above-ground tank, pump skid, dispenser, card reader, bollards and fuel light pole. */
export function fuelSystem(g, heightAt, lod) {
  const t = FUEL.tank;
  const y0 = groundAt(heightAt, ...t.at);
  // the long axis bears t.bearing: use a frame whose local +x runs along it
  g.frame(t.at[0], y0, t.at[1], yawFor(t.bearing + 90));
  g.finish(0, 0.6, 0.05).box(0, -0.15, 0, t.pad[0], 0.42, t.pad[1], CONCRETE, 'b');
  const r = t.diameter / 2, L = t.length;
  g.finish(0, 0.3, 0.55);
  // saddles
  for (const sx of [-L * 0.32, L * 0.32]) g.block(sx, 0.06, 0, 0.35, 0.55, t.diameter * 0.85, hex(0x9da0a0));
  const cy = 0.06 + 0.3 + r;
  g.rod([-L / 2, cy, 0], [L / 2, cy, 0], r, r, WHITE, lod === 'far' ? 10 : 22, false);
  for (const s of [-1, 1]) g.rod([s * L / 2, cy, 0], [s * (L / 2 + 0.18), cy, 0], r, r * 0.82, WHITE, lod === 'far' ? 10 : 22, true);
  if (lod !== 'far') {
    // grade band and label, vents, gauge, stair to the top platform
    g.finish(0, 0.2, 0.4);
    g.rod([-0.9, cy, 0], [0.9, cy, 0], r + 0.006, r + 0.006, hex(0x2b4f9a), 22, false);
    g.sign({ text: 'AVGAS 100LL', at: [0, cy + 0.15, r + 0.02], width: 1.6, height: 0.34, colour: '#ffffff', back: '#b3261e', font: 'bold' });
    g.sign({ text: 'AVGAS 100LL', at: [0, cy + 0.15, -r - 0.02], normal: [0, 0, -1], width: 1.6, height: 0.34, colour: '#ffffff', back: '#b3261e', font: 'bold' });
    g.sign({ text: 'FLAMMABLE   NO SMOKING', at: [-L * 0.3, cy - 0.35, r - 0.05], width: 1.4, height: 0.2, colour: '#b3261e', back: '#ffffff', font: 'bold' });
    for (const vx of [-1.6, 0.4, 1.9]) {
      g.rod([vx, cy + r - 0.05, 0], [vx, cy + r + 0.35, 0], 0.06, 0.06, GALV, 8);
      g.rod([vx, cy + r + 0.35, 0], [vx, cy + r + 0.45, 0], 0.16, 0.12, GALV, 10);
    }
    g.box(1.0, cy + r + 0.06, 0.4, 0.25, 0.25, 0.25, hex(0x6a6e71), '');
    // stair and platform at the +x end
    const px = L / 2 - 0.8;
    g.block(px, cy + r + 0.02, 0, 1.4, 0.06, 1.1, GALV);
    for (const sz of [-0.55, 0.55]) {
      g.rod([px - 0.7, cy + r + 0.05, sz], [px - 0.7, cy + r + 1.1, sz], 0.02, 0.02, YELLOW, 4, false);
      g.rod([px + 0.7, cy + r + 0.05, sz], [px + 0.7, cy + r + 1.1, sz], 0.02, 0.02, YELLOW, 4, false);
      g.rod([px - 0.7, cy + r + 1.1, sz], [px + 0.7, cy + r + 1.1, sz], 0.02, 0.02, YELLOW, 4, false);
    }
    const sx0 = L / 2 + 0.35, sx1 = L / 2 + 0.35 + (cy + r) * 0.9;
    for (const sz of [-0.4, 0.4]) {
      g.rod([sx1, 0, sz], [sx0, cy + r, sz], 0.03, 0.03, GALV, 4, false);
      g.rod([sx1, 1.0, sz], [sx0, cy + r + 1.0, sz], 0.02, 0.02, YELLOW, 4, false);
    }
    for (let i = 1; i < 12; i++) {
      const f = i / 12;
      g.block(sx1 + (sx0 - sx1) * f, (cy + r) * f - 0.02, 0, 0.22, 0.03, 0.8, GALV);
    }
    // pump / filter skid on the -x end with piping and an electrical rack
    g.block(-L / 2 - 1.4, 0.06, 0, 1.2, 0.12, 1.4, GALV);
    g.block(-L / 2 - 1.4, 0.18, -0.25, 0.6, 0.5, 0.5, hex(0x2f5f86));
    g.rod([-L / 2 - 1.4, 0.18, 0.35], [-L / 2 - 1.4, 1.05, 0.35], 0.14, 0.14, GALV, 10);
    g.rod([-L / 2 - 0.2, 0.45, 0.35], [-L / 2 - 1.4, 0.45, 0.35], 0.05, 0.05, GALV, 6);
    g.rod([-L / 2 - 1.4, 0.45, -0.25], [-L / 2 - 1.4, 0.45, -1.8], 0.05, 0.05, GALV, 6);
    g.rod([-L / 2 - 1.4, 0.45, -1.8], [-L / 2 - 1.4, -0.3, -1.8], 0.05, 0.05, GALV, 6);
    for (const ex of [-L / 2 - 2.6, -L / 2 - 1.2]) g.rod([ex, 0, 1.55], [ex, 1.9, 1.55], 0.03, 0.03, GALV, 4);
    g.box(-L / 2 - 1.9, 1.7, 1.55, 1.6, 0.05, 0.05, GALV, '');
    g.box(-L / 2 - 2.2, 1.25, 1.53, 0.5, 0.6, 0.18, hex(0x9a9d9e), '');
    g.box(-L / 2 - 1.55, 1.2, 1.53, 0.35, 0.45, 0.15, hex(0x9a9d9e), '');
    wallPack(g, -L / 2 - 1.9, 1.62, 1.58, [0, 0, 1], LAMP);
  }
  // bollards: concrete-filled steel posts painted yellow, 4 ft apart from the tank toward the dispenser
  const b = FUEL.bollards;
  g.frame(0, 0, 0, 0);
  g.finish(0, 0.45, 0.3);
  for (let i = 0; i < b.count; i++) {
    const f = i / (b.count - 1);
    const bx = b.from[0] + (b.to[0] - b.from[0]) * f, bz = b.from[1] + (b.to[1] - b.from[1]) * f;
    const by = groundAt(heightAt, bx, bz);
    g.rod([bx, by - 0.2, bz], [bx, by + 1.07, bz], 0.085, 0.085, YELLOW, lod === 'far' ? 5 : 10, false);
    if (lod !== 'far') g.rod([bx, by + 1.07, bz], [bx, by + 1.15, bz], 0.085, 0.02, YELLOW, 10, false);
  }
  // offload spill box at the truck connection
  {
    const [ox, oz] = FUEL.offload;
    const oy = groundAt(heightAt, ox, oz);
    g.frame(ox, oy, oz, yawFor(t.bearing));
    g.finish(0, 0.45, 0.3).block(0, 0, 0, 1.1, 0.95, 0.7, hex(0xd8d6cf));
    g.box(0, 0.97, 0, 1.15, 0.05, 0.75, hex(0xb9b7b0), '');
    if (lod !== 'far') g.rod([0.3, 0.6, 0.36], [0.3, 0.6, 0.6], 0.05, 0.05, GALV, 6);
  }
  // self-serve dispenser on its pad, the card reader kiosk and the three-headed light pole
  {
    const d = FUEL.dispenser;
    const py = groundAt(heightAt, ...d.padAt);
    g.frame(d.padAt[0], py, d.padAt[1], yawFor(d.bearing + 90));
    g.finish(0, 0.6, 0.05).box(0, -0.12, 0, d.pad[1], 0.4, d.pad[0], CONCRETE, 'b');
    const dy = groundAt(heightAt, ...d.at);
    g.frame(d.at[0], Math.max(py + 0.08, dy), d.at[1], yawFor(d.bearing + 90));
    g.finish(0, 0.35, 0.45);
    g.block(0, 0, 0, 1.25, 0.15, 0.95, hex(0x8e9192));
    g.block(0, 0.15, 0, 1.1, 1.75, 0.8, hex(0xe9e9e4));
    g.block(0, 1.9, 0, 1.2, 0.12, 0.9, hex(0x2b4f9a));
    if (lod !== 'far') {
      g.sign({ text: '100LL', at: [0, 1.45, 0.41], width: 0.7, height: 0.26, colour: '#ffffff', back: '#2b4f9a', font: 'bold' });
      g.box(0, 1.05, 0.405, 0.8, 0.45, 0.01, hex(0x30363c), '');
      // hose reel housing on the side, nozzle and static ground reel
      g.rod([0.62, 1.0, -0.3], [0.85, 1.0, -0.3], 0.45, 0.45, hex(0xd7d6d0), 14);
      g.rod([0.86, 1.0, -0.3], [0.9, 1.0, -0.3], 0.3, 0.3, RUBBERISH, 14);
      g.rod([0.9, 0.8, -0.3], [1.1, 0.3, 0.2], 0.025, 0.025, RUBBERISH, 4);
      g.box(-0.4, 0.9, 0.43, 0.12, 0.25, 0.1, hex(0x3a3d40), '');
      g.rod([-0.62, 0.6, 0.2], [-0.72, 0.6, 0.2], 0.16, 0.16, hex(0xc81e1e), 10);
      // fire extinguisher on a post
      g.rod([-1.2, 0, 0.7], [-1.2, 1.2, 0.7], 0.03, 0.03, hex(0xc81e1e), 4);
      g.rod([-1.15, 0.65, 0.7], [-1.15, 1.1, 0.7], 0.08, 0.08, hex(0xc81e1e), 8);
    }
    const [rx, rz] = FUEL.reader;
    g.frame(rx, Math.max(py + 0.08, groundAt(heightAt, rx, rz)), rz, yawFor(d.bearing + 90));
    g.finish(0, 0.35, 0.4);
    g.rod([0, 0, 0], [0, 1.0, 0], 0.08, 0.08, hex(0x7a7d80), 8);
    g.block(0, 1.0, 0, 0.45, 0.55, 0.3, hex(0x3d4247));
    g.box(0, 1.6, 0, 0.55, 0.06, 0.4, hex(0x3d4247), '');
    if (lod !== 'far') {
      g.glow(hex(0x9fd8ff, 1.4), 0.5).box(0, 1.33, 0.156, 0.3, 0.18, 0.01, hex(0x203b52), '').glow(null);
      g.box(0, 1.12, 0.17, 0.22, 0.12, 0.06, hex(0x23272b), '');
    }
  }
}
const RUBBERISH = hex(0x1c1d1e);

/** The older white skid tank north of the terminal, with its own bollards and a small pump. */
export function oldTank(g, heightAt, lod) {
  const o = FUEL.oldTank;
  const y0 = groundAt(heightAt, ...o.at);
  g.frame(o.at[0], y0, o.at[1], yawFor(o.bearing + 90));
  g.finish(0, 0.55, 0.05).box(0, -0.12, 0, o.length + 1.8, 0.36, o.diameter + 2.2, hex(0xb3aea2), 'b');
  g.finish(0, 0.3, 0.4);
  for (const s of [-1, 1]) g.box(0, 0.12, s * 0.6, o.length, 0.18, 0.15, hex(0x6c6f70), 'b');
  const r = o.diameter / 2;
  g.rod([-o.length / 2, 0.21 + r, 0], [o.length / 2, 0.21 + r, 0], r, r, hex(0xe6e5df), lod === 'far' ? 10 : 18, true);
  if (lod === 'far') return;
  g.rod([0, 0.21 + 2 * r, 0], [0, 0.21 + 2 * r + 0.35, 0], 0.05, 0.05, GALV, 6);
  g.block(o.length / 2 + 0.45, 0, 0, 0.6, 1.2, 0.6, hex(0x9ea2a3));
  g.finish(0, 0.45, 0.3);
  for (const [bx, bz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1]]) {
    g.rod([bx * (o.length / 2 + 0.8), -0.1, bz * (r + 0.95)], [bx * (o.length / 2 + 0.8), 1.07, bz * (r + 0.95)], 0.085, 0.085, YELLOW, 8);
  }
}

/** Tie-down anchors (three per T), loose rope tails and a pair of chocks at each painted T. */
export function tieDowns(g, heightAt) {
  const rope = hex(0xe2cf6a), chock = hex(0xe0a21b), ring = hex(0x55585a);
  for (const td of TIE_DOWNS) {
    const y0 = groundAt(heightAt, ...td.at);
    // local +z points toward the tail
    g.frame(td.at[0], y0, td.at[1], yawFor(td.tail));
    const anchors = [[-2.6, 0], [2.6, 0], [0, 3.0]];
    for (const [ax, az] of anchors) {
      g.finish(0, 0.3, 0.35).disc(ax, 0.03, az, 0.11, ring, 8, 0.06);
      // rope tail lying on the pavement in a loose S
      g.finish(0, 0.4, 0.05);
      const dir = ax === 0 ? [0.4, -1] : [Math.sign(ax) * -0.3, -1];
      let px = ax, pz = az;
      for (let k = 0; k < 5; k++) {
        const wob = Math.sin(k * 1.7 + ax) * 0.18;
        const nx = px + dir[0] * 0.28 + wob, nz = pz + dir[1] * 0.28;
        g.rod([px, 0.035, pz], [nx, 0.035, nz], 0.012, 0.012, rope, 3, false);
        px = nx;
        pz = nz;
      }
    }
    // chocks joined by a rope, left where the main wheels would stand
    g.finish(0, 0.45, 0.15);
    for (const s of [-1, 1]) {
      const cx = s * 1.25, cz = -0.9;
      g.prism([[cz - 0.12, 0.02], [cz + 0.12, 0.02], [cz, 0.14]], cx - 0.12, cx + 0.12, chock);
    }
    g.rod([-1.25, 0.06, -0.9], [1.25, 0.06, -0.9], 0.01, 0.01, rope, 3, false);
  }
}

/**
 * Yellow tie-down T marks painted on the apron (5.2 m bar where the wings go, 3 m stem toward the tail), written in
 * world space and draped over the ground in 1 m pieces. Drawn with a polygon-offset material by the view.
 */
export function tieDownMarks(g, heightAt) {
  const paint = hex(0xe3b92e);
  g.frame(0, 0, 0, 0).finish(0, 0.55, 0.1);
  const W = 0.15;
  const strip = (a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const nx = (-dz / len) * (W / 2), nz = (dx / len) * (W / 2);
    const n = Math.max(1, Math.ceil(len));
    for (let i = 0; i < n; i++) {
      const p0 = [a[0] + (dx * i) / n, a[1] + (dz * i) / n], p1 = [a[0] + (dx * (i + 1)) / n, a[1] + (dz * (i + 1)) / n];
      const y0 = groundAt(heightAt, ...p0) + 0.03, y1 = groundAt(heightAt, ...p1) + 0.03;
      g.quad([p0[0] - nx, y0, p0[1] - nz], [p1[0] - nx, y1, p1[1] - nz], [p1[0] + nx, y1, p1[1] + nz], [p0[0] + nx, y0, p0[1] + nz], paint, [0, 1, 0]);
    }
  };
  for (const td of TIE_DOWNS) {
    const t = (td.tail * Math.PI) / 180;
    const tx = Math.sin(t), tz = -Math.cos(t); // toward the tail
    const bx = -tz, bz = tx; // along the bar
    const [x, z] = td.at;
    strip([x - bx * 2.6, z - bz * 2.6], [x + bx * 2.6, z + bz * 2.6]);
    strip([x + tx * W / 2, z + tz * W / 2], [x + tx * 3.0, z + tz * 3.0]);
  }
}

/** Light poles: cobra heads on steel poles, apron floods and the three-headed fuel-area pole. */
export function lightPoles(g, heightAt, lod, poles = LIGHT_POLES) {
  for (const [x, z, kind] of poles) {
    const y0 = groundAt(heightAt, x, z);
    g.frame(x, y0, z, 0);
    const H = kind === 'fuel' ? 7.6 : 9.0;
    g.finish(0, 0.35, 0.4);
    g.block(0, -0.3, 0, 0.6, 0.6, 0.6, CONCRETE);
    g.rod([0, 0.3, 0], [0, H, 0], 0.11, 0.07, GALV, lod === 'far' ? 5 : 8);
    if (kind === 'cobra') {
      // arm toward the pavement (estimated as west for the access road, south-west elsewhere)
      const ang = x > 5180 ? Math.PI : Math.PI * 0.75;
      const ax = Math.cos(ang) * 2.2, az = Math.sin(ang) * 2.2;
      g.rod([0, H - 0.5, 0], [ax, H, az], 0.04, 0.04, GALV, 5);
      g.finish(0, 0.25, 0.5).turnedBox(ax * 1.12, H - 0.05, az * 1.12, 0.75, 0.2, 0.35, -ang, hex(0x9a9d9f));
      g.glow(SODIUM).turnedBox(ax * 1.12, H - 0.17, az * 1.12, 0.5, 0.04, 0.26, -ang, hex(0xf4e8d0)).glow(null);
      g.pool(ax * 1.1, az * 1.1, 13, POOL_SODIUM, 1);
    } else if (kind === 'flood') {
      for (const ang of [0.6, 0.6 + Math.PI]) {
        const ax = Math.cos(ang) * 0.5, az = Math.sin(ang) * 0.5;
        g.rod([0, H - 0.2, 0], [ax, H - 0.2, az], 0.03, 0.03, GALV, 4);
        g.finish(0, 0.25, 0.5).turnedBox(ax * 1.3, H - 0.3, az * 1.3, 0.6, 0.14, 0.45, -ang, hex(0x3a3d40));
        g.glow(LAMP).turnedBox(ax * 1.3, H - 0.38, az * 1.3, 0.5, 0.02, 0.37, -ang, hex(0xf2f0e8)).glow(null);
        g.pool(ax * 7, az * 7, 14, POOL_WHITE, 0.9);
      }
    } else {
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI * 2 + 0.4;
        const ax = Math.cos(ang) * 0.55, az = Math.sin(ang) * 0.55;
        g.rod([0, H - 0.15, 0], [ax, H - 0.15, az], 0.03, 0.03, GALV, 4);
        g.finish(0, 0.25, 0.5).turnedBox(ax * 1.35, H - 0.22, az * 1.35, 0.55, 0.12, 0.4, -ang, hex(0x3a3d40));
        g.glow(LAMP).turnedBox(ax * 1.35, H - 0.29, az * 1.35, 0.45, 0.02, 0.32, -ang, hex(0xf2f0e8)).glow(null);
      }
      g.pool(0, 0, 13, POOL_WHITE, 1);
    }
    if (lod !== 'far') g.finish(0, 0.3, 0.3).box(0.13, 1.2, 0, 0.08, 0.3, 0.2, hex(0x7d8083), '');
  }
}

export { beaconLegs };
