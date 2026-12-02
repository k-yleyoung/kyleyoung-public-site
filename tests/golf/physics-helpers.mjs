// Helpers shared by the physics and clubs tests.
import { makeWorld } from './helpers.mjs';
import { SURFACE } from '../../public/golf/js/config.js';

/** Small deterministic PRNG (mulberry32), returns floats in [0, 1). */
export function seededRng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cache = new Map();

/** A flat synthetic world (ground at 10 m) painted with one surface everywhere, cached by key. */
export function flatWorld(surface = SURFACE.FAIRWAY, { trees, key } = {}) {
  const k = key ?? `flat-${surface}`;
  if (!trees && cache.has(k)) return cache.get(k);
  const w = makeWorld({ height: () => 10, paint: () => surface, trees });
  if (!trees) cache.set(k, w);
  return w;
}

export const RPM = (2 * Math.PI) / 60;

/**
 * Launch conditions for a straight shot along heading `aim` (0 = north) with pure backspin.
 * @returns {{vel:number[], spin:number[]}}
 */
export function shot(speed, launchDeg, rpm, aim = 0) {
  const l = (launchDeg * Math.PI) / 180;
  const d = [Math.sin(aim), 0, -Math.cos(aim)];
  const h = speed * Math.cos(l);
  const w = rpm * RPM;
  return {
    vel: [d[0] * h, speed * Math.sin(l), d[2] * h],
    spin: [Math.cos(aim) * w, 0, Math.sin(aim) * w],
  };
}

/** Horizontal distance between two [x, ?, z] or [x, z] points. */
export function flatDist(a, b) {
  const az = a.length === 3 ? a[2] : a[1];
  const bz = b.length === 3 ? b[2] : b[1];
  return Math.hypot(a[0] - b[0], az - bz);
}
