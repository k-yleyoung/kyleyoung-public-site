// A merge can lose an import or an export without any conflict, and nothing notices until the line runs in the browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkNames } from '../../tools/golf/names.mjs';

test('every name the game uses is declared or imported, and every import exists', () => {
  const { faults, files } = checkNames();
  assert.ok(files > 800, `${files} files`);
  assert.deepEqual(faults, []);
});

test('the check finds a name never declared, a missing export and a missing file, and nothing else', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cta-names-'));
  const write = (name, text) => writeFileSync(join(dir, name), text);
  try {
    write('tools.js', 'export const saw = 1;\nexport function hammer() {}\nexport default class Box {}\n');
    write('shelf.js', "export * from './tools.js';\nexport { hammer as mallet } from './tools.js';\n");
    // Scopes, hoisting, patterns, labels, typeof and property names are all sound here.
    write('sound.js', `import Box, { saw } from './tools.js';
import { mallet, hammer } from './shelf.js?v=2';
import * as all from './shelf.js';
later(); function later() { if (saw) { var kept = 1; } return kept; }
class Crate extends Box { #n = saw; static { const s = 1; this.s = s; } size({ w = saw, ...rest } = {}) { return this.#n + w + rest.h; } }
outer: for (const [k, v] of Object.entries(all)) { for (let i = 0; i < 2; i++) if (typeof nowhere === 'undefined') continue outer; mallet(k, v); }
try { hammer(document.title); } catch ({ message }) { console.log({ message, nothing: new Crate() }); }
switch (saw) { case 1: { let one = saw; one++; } }
`);
    assert.deepEqual(checkNames(dir), { faults: [], files: 3 });
    write('faulty.js', `import { saw, drill } from './tools.js';
import { plane } from './shelf.js';
import { nail } from './nails.js';
export { chisel } from './tools.js';
export const bench = () => { { let vice = saw; vice++; } return vice + clamp; };
export const bytes = () => Buffer.from([1]);
`);
    write('broken.js', 'export const = 1;\n');
    const { faults } = checkNames(dir), text = faults.join('\n');
    assert.equal(faults.length, 2, text);
    assert.match(text, /broken\.js: Unexpected token/);
    assert.deepEqual(faults.find(f => f.startsWith('faulty.js')).slice('faulty.js: '.length).split(', '), [
      'drill is not exported by ./tools.js', 'plane is not exported by ./shelf.js', 'missing file ./nails.js',
      'chisel is not exported by ./tools.js', 'vice (line 5)', 'clamp (line 5)', 'Buffer (line 6)']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
