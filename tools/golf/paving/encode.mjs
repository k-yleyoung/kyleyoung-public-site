// packed.json → public/golf/js/paving-survey-data.js
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { W } from './base.mjs';
import { DROP } from './hand.mjs';
const WT = fileURLToPath(new URL('../../..', import.meta.url)).replace(/\/$/, '');
const { encodeLine, encodeInts } = await import(`${WT}/public/golf/js/paving-survey.js`);
const D = JSON.parse(readFileSync(`${W}/packed.json`)), L = { asphalt: 'a', concrete: 'c', gravel: 'g', brick: 'b' }, rows = [];
const w10 = w => encodeInts(w.map(v => Math.round(v * 10)));
for (const r of D.rows) rows.push(`l${L[r.mat]}${r.shade}${[r.poly, ...(r.holes ?? [])].map(encodeLine).join(' ')}`);
for (const r of D.lanes) rows.push(`k${L[r.mat]}${r.shade}${encodeLine(r.inner)} ${encodeLine(r.outer)} ${r.side < 0 ? '-' : '+'}`);
for (const r of D.sidewalks) rows.push(`sc1${encodeLine(r)}`);
for (const k of ['drives', 'walks']) D[k] = D[k].filter(r => !r.path.some(([x, z]) => DROP.some(([a, b]) => Math.hypot(x - a, z - b) < 1.5)));
for (const r of D.drives) rows.push(`${r.likely ? 'D' : 'd'}${L[r.mat]}${r.shade}${encodeLine(r.path)} ${w10(r.widths)}${r.id >= 0 ? ' ' + encodeInts([r.id]) : ''}`);
for (const r of D.walks) rows.push(`${r.likely ? 'W' : 'w'}c1${encodeLine(r.path)} ${w10(r.widths)}${r.id >= 0 ? ' ' + encodeInts([r.id]) : ''}`);
// a crown the laser measured is a tree, not a roof edge
const crowns = readFileSync(`${WT}/public/golf/js/core-crown-survey.js`, 'utf8'), roofs = JSON.parse(readFileSync(`${W}/rooftrees.json`)).filter(([x, z]) => !crowns.includes(`[${x},${z},`));
const trees = encodeLine(roofs);
const text = `// Traced by tools/golf/paving from the aerial survey and checked against the street photos. Do not edit by hand:\n// change the hand rows in tools/golf/paving/hand.mjs and run it again. paving-survey.js reads the rows.\nexport const PAVING_TREES = '${trees}';\nexport const PAVING_ROWS = \`\n${rows.join('\n')}\n\`;\n`;
writeFileSync(process.env.OUT ?? `${WT}/public/golf/js/paving-survey-data.js`, text); console.log(rows.length, 'rows', (text.length / 1024).toFixed(0), 'KB');
