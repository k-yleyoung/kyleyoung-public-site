// Tall transmission structures and span-wire signal rigging for the photo-fitted streetscape.
//
// 'steel-pole' items: { x, z, heading (along the line), kind: 'davit'|'double-davit'|'crossarm'|
//   'deadend', height (m), arm (bearing the davit arms reach), material: 'steel'|'concrete',
//   colour (of the shaft and arms), underbuild (distribution crossarm lower down), prev (previous structure: conductors) }.
// 'signal-span' items: { x, z (junction), a: [x, z], b: [x, z], height } — two wood poles with a
//   messenger and tether wire across the junction; the heads hang from it ('signal' mount 'span').
import { MAT } from './houses.js';
import { poleTimber } from './utility-lines.js';

const GALV = '#9ea5a8';
const CONCRETE = '#a3a198';

/** Conductor attachment points (world) of a steel structure, top to bottom; the shield wire last. */
export function steelAttachments(pole, ground) {
  const { x, z } = pole;
  const y = ground(x, z);
  const H = pole.height ?? 20;
  const ax = Math.sin(pole.arm ?? 0), az = -Math.cos(pole.arm ?? 0);
  const rx = Math.cos(pole.heading ?? 0), rz = Math.sin(pole.heading ?? 0);
  const out = [];
  if (pole.kind === 'crossarm' || pole.kind === 'deadend') {
    for (const u of [-2.1, 0, 2.1]) out.push([x + rx * u, y + H - 1.0 - 1.05, z + rz * u]);
  } else {
    const sides = pole.kind === 'double-davit' ? [1, -1] : [1];
    for (const side of sides) for (const k of [0, 1, 2]) {
      out.push([x + ax * side * 2.0, y + H - 1.3 - k * 2.3 - 1.1, z + az * side * 2.0]);
    }
  }
  out.push([x, y + H + 0.3, z]);
  return out;
}

export function buildSteelPole(buf, ground, pole, { box, lin }) {
  const { x, z } = pole;
  const y = ground(x, z);
  const H = pole.height ?? 20;
  const concrete = pole.material === 'concrete';
  const colour = lin(pole.colour ?? (concrete ? CONCRETE : GALV)), mat = concrete ? MAT.CONCRETE : MAT.METAL;
  const r0 = concrete ? 0.26 : 0.36, r1 = concrete ? 0.15 : 0.17, n = 12;
  const ring = (i, h, r) => {
    const a = i * 2 * Math.PI / n;
    return [x + r * Math.cos(a), y + h, z + r * Math.sin(a)];
  };
  for (let i = 0; i < n; i++) {
    buf.face([ring(i + 1, -0.3, r0), ring(i, -0.3, r0), ring(i, H, r1), ring(i + 1, H, r1)], colour, mat,
      [[0, 0], [0.2, 0], [0.2, H], [0, H]]);
  }
  buf.face(Array.from({ length: n }, (_, i) => ring(n - i, H, r1)), colour, mat);
  if (!concrete) box(buf, x, y - 0.05, z, r0 * 2.6, 0.35, r0 * 2.6, pole.heading ?? 0, lin('#b9b6ad'), MAT.CONCRETE); // pier
  const insulator = lin('#6d7270');
  const heading = pole.heading ?? 0;
  const tips = steelAttachments(pole, ground);
  if (pole.kind === 'crossarm' || pole.kind === 'deadend') {
    box(buf, x, y + H - 1.15, z, 4.8, 0.24, 0.2, heading, colour, mat);
  } else {
    const arm = pole.arm ?? 0, ax = Math.sin(arm), az = -Math.cos(arm);
    const sides = pole.kind === 'double-davit' ? [1, -1] : [1];
    for (const side of sides) for (const k of [0, 1, 2]) {
      // Davit arm from the shaft to the insulator clevis, with a brace below it.
      const h0 = H - 1.3 - k * 2.3;
      box(buf, x + ax * side * 1.0, y + h0 - 0.1, z + az * side * 1.0, 0.13, 0.18, 2.0, arm, colour, mat);
      box(buf, x + ax * side * 0.55, y + h0 - 0.55, z + az * side * 0.55, 0.08, 0.45, 0.08, arm, colour, mat);
    }
  }
  // Suspension insulator strings hang from each phase attachment.
  for (const [tx, ty, tz] of tips.slice(0, -1)) box(buf, tx, ty, tz, 0.16, 1.05, 0.16, heading, insulator, MAT.PLAIN);
  if (pole.underbuild) {
    const ub = y + H * 0.52;
    box(buf, x, ub, z, 2.6, 0.12, 0.12, heading, lin('#7a6a55'), MAT.WOOD);
    const rx = Math.cos(heading), rz = Math.sin(heading);
    for (const u of [-1.1, 0, 1.1]) box(buf, x + rx * u, ub + 0.12, z + rz * u, 0.09, 0.2, 0.09, heading, insulator, MAT.PLAIN);
  }
  const prev = pole.prev;
  if (!prev) return;
  const span = Math.hypot(x - prev.x, z - prev.z);
  if (span > 160) return;
  const from = steelAttachments(prev, ground);
  const wire = lin('#2a2a2a');
  const segments = Math.ceil(span / 6), sag = span * 0.025;
  for (let k = 0; k < Math.min(from.length, tips.length); k++) {
    const a = from[k], b = tips[k];
    const diameter = k === tips.length - 1 ? 0.016 : 0.03;
    const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i < segments; i++) {
      const p = at(i / segments), q = at((i + 1) / segments);
      buf.face([p, q, [q[0], q[1] - diameter, q[2]], [p[0], p[1] - diameter, p[2]]], wire, MAT.PLAIN);
    }
  }
}

/** Height of a span wire above the ground at the junction centre, where the heads hang. */
export function spanWireHeight(span, t) {
  const h = span.height ?? 8.2;
  return h - 4 * (span.sag ?? 0.9) * t * (1 - t);
}

export function buildSignalSpan(buf, ground, span, { box, lin, C }) {
  const [ax, az] = span.a, [bx, bz] = span.b;
  const ya = ground(ax, az), yb = ground(bx, bz);
  const heading = Math.atan2(bx - ax, az - bz);
  for (const [px, pz, py] of [[ax, az, ya], [bx, bz, yb]]) {
    box(buf, px, py - 0.3, pz, 0.3, 11.3, 0.3, heading, poleTimber(0.35), MAT.WOOD);
  }
  const wire = lin('#1d1d1d');
  const h = span.height ?? 8.2;
  const n = 16;
  const at = (t, lift) => [ax + (bx - ax) * t, ya + (yb - ya) * t + spanWireHeight(span, t) + lift, az + (bz - az) * t];
  for (const lift of [0, -0.55]) {
    for (let i = 0; i < n; i++) {
      const p = at(i / n, lift), q = at((i + 1) / n, lift);
      buf.face([p, q, [q[0], q[1] - 0.025, q[2]], [p[0], p[1] - 0.025, p[2]]], wire, MAT.PLAIN);
    }
  }
  // Guy wires back from each pole, away from the junction.
  for (const [px, pz, py, s] of [[ax, az, ya, -1], [bx, bz, yb, 1]]) {
    const dx = (bx - ax) / Math.hypot(bx - ax, bz - az) * s, dz = (bz - az) / Math.hypot(bx - ax, bz - az) * s;
    const top = [px, py + h + 0.2, pz], foot = [px + dx * 5, ground(px + dx * 5, pz + dz * 5), pz + dz * 5];
    buf.face([top, foot, [foot[0], foot[1] + 0.03, foot[2]], [top[0], top[1] + 0.03, top[2]]], wire, MAT.PLAIN);
  }
}
