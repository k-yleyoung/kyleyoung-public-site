// Published scripts lose their comments and nothing else (tools/golf/strip-js.mjs, release.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripScript } from '../../tools/golf/strip-js.mjs';

const RELEASE = fileURLToPath(new URL('../../tools/golf/release.mjs', import.meta.url));
const lineOf = (text, what) => text.slice(0, text.indexOf(what)).split('\n').length;

test('comments and spare spaces go; text, patterns and shaders stay', () => {
  const source = [
    '// a note', 'const a = 1; /* two', 'lines */ const b = "// not a comment";', 'const re = /\\/\\/ [/*] x/g;',
    'const shader = `', '  // shader note', '  float x = ${ a /* inner */ + b }; /* kept */', '`;', '    export   { a , b , re , shader } ;', ''].join('\n');
  const out = stripScript(source);
  assert.ok(!/a note|two|inner/.test(out));
  for (const kept of ['"// not a comment"', '/\\/\\/ [/*] x/g', '\n  // shader note\n  float x = ${', '; /* kept */\n`']) assert.ok(out.includes(kept), kept);
  assert.ok(out.includes('export{a,b,re,shader};'));
});

test('spaces and line ends that mean something stay', () => {
  const same = code => assert.equal(stripScript(code), code + '\n');
  same('let a=1,b=2;let c=a+ +b,d=a- -b,e=a+ ++b,f=1 .toFixed();');
  same('let i=0,j=1\ni\n++j\nconst f=()=>{return\n1}');
  assert.equal(stripScript('const o = { x : 1 } ; const t = /x/ in o ;'), 'const o={x:1};const t=/x/ in o;\n');
  assert.equal(stripScript('class A { static #n = 1 ; static get  n ( ) { return A . #n } }'), 'class A{static #n=1;static get n(){return A.#n}}\n');
});

test('licence notes stay, and every line keeps its number', () => {
  const source = '/**\n * @license\n * Someone 2010\n */\n/*! short */\n// gone\n\nexport function late() { /* gone\n too */\n  throw Error("x");\n}\n// @preserve this\n';
  const out = stripScript(source);
  assert.ok(out.startsWith('/**\n * @license\n * Someone 2010\n */\n/*! short */\n') && out.includes('// @preserve this') && !out.includes('gone'));
  for (const what of ['function late', 'throw', '@preserve this']) assert.equal(lineOf(out, what), lineOf(source, what), what);
});

test('three.js keeps its licence and one real module keeps its lines', () => {
  const read = file => readFileSync(new URL('../../public/golf/' + file, import.meta.url), 'utf8');
  assert.match(stripScript(read('vendor/three.module.js')).slice(0, 200), /@license[\s\S]*SPDX-License-Identifier: MIT/);
  const source = read('js/map-files.js'), out = stripScript(source);
  assert.equal(lineOf(out, 'export async function readMapFiles'), lineOf(source, 'export async function readMapFiles'));
  assert.ok(out.length < source.length);
  assert.equal(stripScript(out), out, 'a second pass changes nothing');
});

test('a script that does not parse stops the release', () => assert.throws(() => stripScript('const = 1', 'broken.js')));

test('a release: stripped copies, the same stamp each time, old folders still accepted, damage noticed', t => {
  const root = mkdtempSync(join(tmpdir(), 'cta-release-')), golf = join(root, 'golf');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ['js/sub', 'data', 'data2', 'vendor', 'artwork']) mkdirSync(join(golf, dir), { recursive: true });
  const put = (file, text) => writeFileSync(join(golf, file), text);
  put('js/main.js', '// note\nexport const one = 1; // more\n'); put('js/sub/b.js', '/* b */ export default 2;\n'); put('js/ui.css', '/* css */ a { }\n');
  put('golf.css', '/* css */\n'); put('data/x.json', '{}'); put('data2/y.bin', '// not a script'); put('vendor/v.js', '/*! v */ export const v = 3; // n\n'); put('artwork/a.txt', 'a');
  for (const page of ['index', 'about', 'school-rooms', 'feedback']) put(page + '.html', '<script src="/golf/r/0000000000/js/main.js"></script><link href="/golf/r/0000000000/vendor/v.js">');
  const env = { ...process.env, CTA_PUBLIC_DIR: root }, run = (...args) => spawnSync(process.execPath, [RELEASE, ...args], { env, encoding: 'utf8' });
  const page = () => readFileSync(join(golf, 'index.html'), 'utf8');
  assert.equal(run().status, 0);
  const first = page(), code = first.match(/r\/(\w{10})\/js/)[1], vendor = first.match(/r\/(\w{10})\/vendor/)[1];
  const at = (...path) => readFileSync(join(golf, 'r', ...path), 'utf8');
  assert.equal(at(code, 'js/main.js'), '\nexport const one=1;\n');
  assert.equal(at(code, 'js/sub/b.js'), 'export default 2;\n');
  assert.equal(at(code, 'js/ui.css'), '/* css */ a { }\n');
  assert.equal(at(vendor, 'vendor/v.js'), '/*! v */export const v=3;\n');
  assert.equal(readFileSync(join(golf, 'js/main.js'), 'utf8'), '// note\nexport const one = 1; // more\n', 'the source is untouched');
  assert.equal(run('--check').status, 0);
  assert.equal(run().status, 0);
  assert.equal(page(), first, 'same source, same stamp');
  // A folder that an older release published with its comments, stamped from its own bytes.
  const old = execFileSync(process.execPath, ['--input-type=module', '-e', `import { createHash } from 'node:crypto'; import { readFileSync } from 'node:fs';
    const d = createHash('sha256'); for (const f of ['js/main.js', 'js/sub/b.js', 'js/ui.css', 'golf.css']) d.update(f).update('\\0').update(readFileSync(${JSON.stringify(golf)} + '/' + f)).update('\\0');
    process.stdout.write(d.digest('hex').slice(0, 10));`], { encoding: 'utf8' });
  mkdirSync(join(golf, 'r', old)); for (const part of ['js', 'golf.css']) cpSync(join(golf, part), join(golf, 'r', old, part), { recursive: true });
  assert.equal(run('--check').status, 0, 'the older folder still verifies');
  appendFileSync(join(golf, 'r', code, 'js/main.js'), '//');
  assert.notEqual(run('--check').status, 0, 'a changed published file is noticed');
  assert.equal(readdirSync(join(golf, 'r')).filter(name => name.startsWith('.stage')).length, 0);
});
