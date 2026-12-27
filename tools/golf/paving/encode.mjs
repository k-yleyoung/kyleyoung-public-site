// packed.json → public/golf/js/paving-survey-data.js
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { W } from './base.mjs';
import { DROP, LAWN } from './hand.mjs';
import { fewer } from './trim.mjs';
import { PHOTO_FRONTS } from './photo-fronts.mjs';
import { addWalks } from './walks.mjs';
import { runThrough } from './through.mjs';
const WT = fileURLToPath(new URL('../../..', import.meta.url)).replace(/\/$/, '');
const { encodeLine, encodeInts } = await import(`${WT}/public/golf/js/paving-survey.js`);
const D = JSON.parse(readFileSync(`${W}/packed.json`)), L = { asphalt: 'a', concrete: 'c', gravel: 'g', brick: 'b' }, rows = [];
const shade = JSON.parse(readFileSync(`${W}/shade.json`)).drop, lanes = D.lanes.length; // shade.py: only a tree's shade
D.lanes = D.lanes.filter(r => { const k = r.inner.length >> 1, a = r.inner[k], b = r.outer[Math.min(k, r.outer.length - 1)]; return !shade.some(({ at }) => Math.hypot(at[0] - (a[0] + b[0]) / 2, at[1] - (a[1] + b[1]) / 2) < .1); });
if (lanes - D.lanes.length !== shade.length) throw Error(`shade.json is not of these lanes: ${lanes - D.lanes.length} of ${shade.length}`);
// photocheck.py: what the street photos show to be grass
const mid = r => { const k = r.inner.length >> 1, a = r.inner[k], b = r.outer[Math.min(k, r.outer.length - 1)]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }, at = { rows: r => r.poly[0], lanes: mid, drives: r => r.path[0], walks: r => r.path[0] };
for (const [k, where] of Object.entries(at)) { const grass = JSON.parse(readFileSync(`${W}/photocheck.json`)).drop.filter(d => d.k === k), n = D[k].length; D[k] = D[k].filter(r => { const [x, z] = where(r); return !(r.m2 !== 0 && grass.some(({ at: [a, b] }) => Math.abs(a - x) < 1e-6 && Math.abs(b - z) < 1e-6)); }); if (n - D[k].length !== grass.length) throw Error(`photocheck.json is not of these ${k}: ${n - D[k].length} of ${grass.length}`); }
// settlewalks.py: front walks the photos and the aerial show to be lawn go, others move onto the walk
if (existsSync(`${W}/walkfix.json`)) { const fix = JSON.parse(readFileSync(`${W}/walkfix.json`)).filter(f => f.do !== 'keep'), n = D.walks.length; let moved = 0;
  D.walks = D.walks.filter(r => { const f = fix.find(({ at: [a, b] }) => Math.abs(a - r.path[0][0]) < 1e-6 && Math.abs(b - r.path[0][1]) < 1e-6); if (f?.path) { r.path = f.path; moved++; } return f?.do !== 'out'; });
  console.log('front walks: not there', n - D.walks.length, 'moved', moved); }
if (!process.env.NO_WALKS) addWalks(D);
// The ground map has cells of 1 m; a drive that stopped at one of them goes on to the street's true edge.
const M = JSON.parse(readFileSync(`${W}/world.json`)), curbs = M.roads.flatMap(r => r.pts.slice(1).map((b, i) => [r.pts[i], b, r.width / 2]));
const toStreet = ([x, z]) => Math.min(...curbs.map(([a, b, half]) => { const u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - a[0] - u * t, z - a[1] - v * t) - half; }));
D.walks = D.walks.map(r => fewer(r));
let run = 0; for (const r of D.drives) { const [p, q] = r.path, l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, u = [(p[0] - q[0]) / l, (p[1] - q[1]) / l]; if (toStreet(p) <= .05 || toStreet(p) > 1.5) continue;
  for (let e = .1; e <= 1.6; e += .1) if (toStreet([p[0] + u[0] * e, p[1] + u[1] * e]) <= 0) { r.path = [[p[0] + u[0] * (e + .05), p[1] + u[1] * (e + .05)], ...r.path.slice(1)]; run++; break; } }
console.log('drives run on to the street', run);
const w10 = w => encodeInts(w.map(v => Math.round(v * 10)));
for (const r of D.rows) rows.push(`l${L[r.mat]}${r.shade}${[r.poly, ...(r.holes ?? [])].map(encodeLine).join(' ')}`);
for (const r of D.lanes) rows.push(`k${L[r.mat]}${r.shade}${encodeLine(r.inner)} ${encodeLine(r.outer)} ${r.side < 0 ? '-' : '+'}`);
D.sidewalks = D.sidewalks.map(r => (r.path ? r : { path: r })); console.log('sidewalks run through', JSON.stringify(runThrough(D.sidewalks, M)));
for (const r of D.sidewalks) { const p = r.path ?? r; if (p.slice(1).reduce((l, q, i) => l + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0) < 1) throw Error(`sidewalk without length at ${p[0]}`); }
for (const r of D.sidewalks) rows.push(`sc1${encodeLine(r.path ?? r)}${r.width ? ' ' + w10([r.width]) : ''}`);
let beside = 0;
for (const k of ['drives', 'walks']) D[k] = D[k].filter(r => !r.path.some(([x, z]) => DROP.some(([a, b]) => Math.hypot(x - a, z - b) < 1.5)));
const off = ([x, z], p) => Math.min(...p.slice(1).map((b, i) => { const a = p[i], u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - a[0] - u * t, z - a[1] - v * t); }));
D.walks = D.walks.filter(r => !LAWN.walks.some(p => off(p, r.path) < .7));
// photo-fronts.mjs: read off the street photos. The number of the house stays off a piece beside its own older one: they are joined in the game.
for (const [use, , id, width, ...path] of PHOTO_FRONTS) {
  const k = `${use}s`, near = use === 'walk' ? 2.2 : 3.2, b = M.buildings.find(b => +b.id === id); if (!b) throw Error(`no house ${id}`);
  const n = D[k].length; D[k] = D[k].filter(r => r.photo || !((r.id === id && !b[k] && r.likely) || off(r.path[r.path.length >> 1], path) < near && off(path[1], r.path) < near * 2 || r.path.every(p => off(p, path) < 1.2))); beside += n - D[k].length;
  // Seen from the sidewalk on: a drive goes on to the street's edge.
  if (use === 'drive' && toStreet(path[0]) > .05) { const [p, q] = path, l = Math.hypot(p[0] - q[0], p[1] - q[1]); for (let e = .1; e <= 9; e += .1) { const at = [p[0] + (p[0] - q[0]) / l * (e + .05), p[1] + (p[1] - q[1]) / l * (e + .05)]; if (toStreet(at) <= 0) { path[0] = at; break; } } }
  D[k].push({ path, widths: path.map(() => width), mat: 'concrete', shade: 1, photo: true, ...(b[k] || D[k].some(r => r.id === id) ? {} : { id }) });
}
console.log('from the photos', PHOTO_FRONTS.length, 'in place of', beside, 'traced ones');
for (const r of D.drives) rows.push(`${r.likely ? 'D' : 'd'}${L[r.mat]}${r.shade}${encodeLine(r.path)} ${w10(r.widths)}${r.id >= 0 ? ' ' + encodeInts([r.id]) : ''}`);
for (const r of D.walks) rows.push(`${r.likely ? 'W' : 'w'}c1${encodeLine(r.path)} ${w10(r.widths)}${r.id >= 0 ? ' ' + encodeInts([r.id]) : ''}`);
// a crown the laser measured is a tree, not a roof edge
const crowns = readFileSync(`${WT}/public/golf/js/core-crown-survey.js`, 'utf8'), roofs = JSON.parse(readFileSync(`${W}/rooftrees.json`)).filter(([x, z]) => !crowns.includes(`[${x},${z},`));
const trees = encodeLine(roofs);
const text = `// Traced by tools/golf/paving from the aerial survey and checked against the street photos. Do not edit by hand:\n// change the hand rows in tools/golf/paving/hand.mjs and run it again. paving-survey.js reads the rows.\nexport const PAVING_TREES = '${trees}';\nexport const PAVING_ROWS = \`\n${rows.join('\n')}\n\`;\n`;
writeFileSync(process.env.OUT ?? `${WT}/public/golf/js/paving-survey-data.js`, text); console.log(rows.length, 'rows', (text.length / 1024).toFixed(0), 'KB');
