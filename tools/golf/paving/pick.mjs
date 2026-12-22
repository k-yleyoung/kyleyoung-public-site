import { readFileSync, writeFileSync } from 'node:fs';
import { M, W } from './base.mjs';
import { nearestBuilding } from './geo.mjs';
import { KEEP } from './hand.mjs';
const L = JSON.parse(readFileSync(`${W}/lots.json`));
const per = p => p.reduce((a, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return a + Math.hypot(u - x, v - z); }, 0);
const area = p => Math.abs(p.reduce((a, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * z; }, 0) / 2);
const HOME = new Set(['house', 'garage', 'shed', 'carport']), why = {}, lost = [];
const reach = (p, want) => { let m = 60; const step = Math.max(1, Math.floor(p.length / 40)); for (let i = 0; i < p.length; i += step) { const n = nearestBuilding(p[i][0], p[i][1], m, want); if (n) m = Math.min(m, n.d); if (m < .5) break; } return m; };
const keep = L.filter(l => { const A = area(l.poly) - l.holes.reduce((a, h) => a + area(h), 0), fat = A / per(l.poly); l.m2 = Math.round(A);
  const c = l.poly.reduce(([a, b], [x, z]) => [a + x / l.poly.length, b + z / l.poly.length], [0, 0]); l.c = c;
  const no = r => { why[r] = (why[r] ?? 0) + 1; if (l.m2 > 250) lost.push([l.m2, r, l.cls, l.conf, c.map(Math.round)]); return false; };
  const biz = reach(l.poly, b => !HOME.has(b.kind)), hm = reach(l.poly, b => HOME.has(b.kind)); l.home = biz > 9 || hm + 5 < biz; const sure = l.conf >= (l.cls === 1 ? .93 : .9) && fat > 1.6; if (biz > 40 && hm > 14 && !(sure && l.m2 > 400)) return no('nobody');
  if (KEEP.some(([x, z]) => Math.hypot(x - c[0], z - c[1]) < 3)) return true;
  if (l.home) { if (l.m2 < 26) return no('home small'); if (l.m2 > 700) return sure || no('home huge'); if (fat < (l.cls === 1 ? 1.3 : 1.05)) return no('home thin'); if (l.conf < (l.cls === 1 ? .9 : .84)) return no('home faint'); if (hm > 6) return no('home far'); return true; }
  if (l.m2 < 5) return no('biz small'); if (l.m2 > 1200 && l.conf < .8) return no('biz faint'); if (l.conf < .72) return no('biz faint'); if (fat < .35) return no('biz thin'); return true; });
console.log(why, keep.length, 'kept', keep.reduce((a, l) => a + l.m2, 0), 'm2', keep.reduce((a, l) => a + l.poly.length, 0), 'points', keep.filter(l => l.home).length, 'home'); lost.sort((a, b) => b[0] - a[0]); console.log(lost.slice(0, 45).map(l => l.join(' ')).join(' | '));
writeFileSync(`${W}/keep.json`, JSON.stringify(keep));
