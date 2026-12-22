// What a traced patch is made of, from its brightness and warmth. off: the picture was taken with the leaves down.
import { GRAVEL, AS, KEEP } from './hand.mjs';
export const shadeA = (l, off) => { const v = off ? l : l * 1.12; return v < 104 ? 0 : v < 128 ? 1 : v < 150 ? 2 : 3; };
export const shadeC = (l, off) => { const v = off ? l : l * 1.1; return v < 172 ? 0 : v < 188 ? 1 : 2; };
export const gravelled = poly => GRAVEL.some(([x, z]) => poly.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.2));
/** The finish somebody settled by eye for a patch: by a point in it, or by its middle on the keep list. */
export const settled = (poly, c, inside) => { const as = AS.find(([, , [x, z]]) => inside(x, z, poly)); if (as) return as; const k = KEEP.find(([x, z]) => Math.hypot(x - c[0], z - c[1]) < 3); return k?.[2] ? [k[2], k[3]] : null; };
