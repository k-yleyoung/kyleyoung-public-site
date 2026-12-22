// A shader variable named after a GLSL reserved word parses in node and on some drivers, and draws nothing on the
// others: the wheels once vanished because one was called `long`. Every shader in the game is text in these modules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

const RESERVED = ('attribute varying coherent volatile restrict readonly writeonly resource atomic_uint noperspective patch sample subroutine '
  + 'common partition active asm class union enum typedef template this goto inline noinline public static extern external interface '
  + 'long short double half fixed unsigned superp input output filter sizeof cast namespace using '
  + 'hvec2 hvec3 hvec4 dvec2 dvec3 dvec4 fvec2 fvec3 fvec4').split(' ');
const DECLARATION = /\b(?:float|int|uint|bool|[biu]?vec[234]|mat[234])\s+([a-zA-Z_][^;{}`]*)/g;
const NAMED = new RegExp(`(?:^|,)\\s*(${RESERVED.join('|')})\\s*(?=[=,;)\\[]|$)`);
/** The first reserved word a declaration in this text uses as a name, or null. */
export function reservedName(text) {
  for (const [, names] of text.matchAll(DECLARATION)) { const hit = NAMED.exec(names); if (hit) return hit[1]; }
  return null;
}

test('the check sees a reserved name anywhere in a declaration', () => {
  assert.equal(reservedName('float a=1.0, long=cover ? .07 : .0;'), 'long');
  assert.equal(reservedName('vec3 sample = texture2D(map, uv).rgb;'), 'sample');
  assert.equal(reservedName('float longest = 1.0, along = 2.0; // long way'), null);
});

test('no shader names a variable after a GLSL reserved word', async () => {
  const folder = new URL('../../public/golf/js/', import.meta.url);
  const found = [];
  for (const name of (await readdir(folder)).filter((n) => n.endsWith('.js'))) {
    const word = reservedName(await readFile(new URL(name, folder), 'utf8'));
    if (word) found.push(`${name}: ${word}`);
  }
  assert.deepEqual(found, []);
});
