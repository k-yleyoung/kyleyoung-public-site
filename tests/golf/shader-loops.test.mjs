import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import './three-register.mjs';
import { HEADLIGHT_GLSL, MAX_VEHICLE_HEADLIGHTS } from '../../public/golf/js/headlight-shader.js';
import { MAT_FACADE_GLSL } from '../../public/golf/js/mat-facade.js';
import { MAT_LIGHTS_GLSL, MAT_MAX_LAMPS } from '../../public/golf/js/mat-lights.js';
import { matDefines } from '../../public/golf/js/mat-pbr.js';
import { PUDDLE_REFLECTION_GLSL } from '../../public/golf/js/street-reflections.js';

// A smoke check for simple integer loops in source templates. Check the expanded
// bounds and the placement of reads in the wet shaders separately below.
test('integer shader loop headers use literals, defines or template substitutions', () => {
  const dir = new URL('../../public/golf/js/', import.meta.url);
  let loops = 0;
  for (const file of readdirSync(dir).filter(name => name.endsWith('.js'))) {
    const text = readFileSync(new URL(file, dir), 'utf8');
    for (const [loop, name, end] of text.matchAll(/for\s*\(\s*int\s+(\w+)\s*=[^;]*;\s*\w+\s*[<>]=?\s*([^;]+);[^)]*\)/g)) {
      loops++;
      assert.match(end.trim(), /^(-?\d+|[A-Z][A-Z0-9_]*|\$\{[^}]*\})$/, `${file}: ${loop} (${name} ends at ${end})`);
    }
    assert.doesNotMatch(text, /for\s*\(\s*int\s+\w+\s*=[^;]*;\s*;/, `${file}: a loop without an end`);
  }
  assert.ok(loops > 20, `${loops} loops found`);
});

const codeOnly = glsl => glsl.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, ' ').replace(/\s+/g, ' ');

// Inspect just the requested function or loop, including nested blocks.
function body(glsl, header) {
  const code = codeOnly(glsl);
  const at = code.indexOf(header);
  assert.notEqual(at, -1, header);
  const open = code.indexOf('{', at + header.length);
  assert.ok(open > at && !/[;}]/.test(code.slice(at + header.length, open)), header);
  let depth = 1;
  for (let i = open + 1; i < code.length; i++) {
    if (code[i] === '{') depth++;
    if (code[i] === '}' && --depth === 0) return code.slice(open + 1, i).trim();
  }
  assert.fail('unterminated block ' + header);
}

test('wet light loops stop before any read past the live lamps or vehicles', () => {
  assert.equal(MAT_MAX_LAMPS, 16);
  assert.equal(MAX_VEHICLE_HEADLIGHTS, 3);
  assert.match(codeOnly(MAT_LIGHTS_GLSL), /#ifndef MAT_LAMPS #define MAT_LAMPS 16 #endif/);
  assert.equal(matDefines('medium').MAT_LAMPS, 8);
  assert.equal(matDefines('high').MAT_LAMPS, undefined);
  const streaks = body(MAT_LIGHTS_GLSL, 'vec3 matLampStreaks(');
  assert.ok(streaks.startsWith('#ifdef MAT_OFF return vec3(0.0); #endif if (wet <= 0.01) return vec3(0.0);'));
  assert.equal(streaks.match(/\bfor\s*\(/g)?.length, 3);
  const reads = code => [...code.matchAll(/\b(u(?:MatLamp|Headlight)\w*)\s*\[([^\]]+)\]/g)].map(([, name, index]) => {
    assert.equal(index.trim(), 'i', name);
    return name;
  });
  const lamps = body(streaks, 'int count = min(uMatLampCount, MAT_LAMPS); for (int i = 0; i < MAT_LAMPS; i++)');
  const cars = body(streaks, 'int cars = min(uHeadlightCount, 3); for (int i = 0; i < 3; i++)');
  assert.ok(lamps.startsWith('if (i >= count) break;'));
  assert.ok(cars.startsWith('if (i >= cars) break;'));
  const lampReads = reads(lamps), carReads = reads(cars);
  assert.deepEqual(new Set(lampReads), new Set(['uMatLamp', 'uMatLampColour']));
  assert.deepEqual(new Set(carReads), new Set(['uHeadlightOrigin', 'uHeadlightSide', 'uHeadlightAim']));
  assert.deepEqual(reads(streaks), [...lampReads, ...carReads], 'no indexed reads outside the guarded loops');
  for (const name of new Set(lampReads)) assert.match(codeOnly(MAT_LIGHTS_GLSL), new RegExp('uniform vec[34] ' + name + '\\[16\\];'));
  for (const name of new Set(carReads)) assert.ok(codeOnly(HEADLIGHT_GLSL).includes('uniform vec4 ' + name + '[3];'), name);
  const lenses = body(cars, 'for (int k = 0; k < 2; k++)');
  assert.ok(lenses.includes('o + (k == 0 ? side : -side)'));
});

test('wall sheen keeps the environment without the block march or lamp streaks', () => {
  const sheen = body(MAT_FACADE_GLSL, 'vec3 matFacadeSheen(');
  assert.ok(sheen.startsWith('#ifdef MAT_OFF return col; #endif'));
  assert.ok(sheen.includes('matEnvironment(R, mfRough, matSky(R, mfRough))'));
  assert.ok(sheen.includes('matSkyline(R, mfRough)'));
  assert.ok(sheen.includes('#if !defined(MAT_WALLS) && !defined(MAT_NO_PUDDLE_BLOCK) ' +
    'if (mfPuddle > 0.02 && dist < 44.0) env = puddleBlock(vWorld + vec3(0.0, 0.02, 0.0), R, env, dist); #endif'));
  assert.match(sheen, /#ifndef MAT_WALLS if \(mfPool >= 0\.0 && uNight > 0\.02\) lit \+= matLampStreaks\([^;]+; #endif/);
  assert.deepEqual(sheen.match(/\b(?:puddle\w*|matLampStreaks|texture\w*|for|while)\s*\(/g), ['puddleBlock(', 'matLampStreaks(']);
});

test('the 22-step puddle march reads inside the field and shades only the first accepted site', () => {
  const puddle = body(PUDDLE_REFLECTION_GLSL, 'vec3 puddleBlock(');
  const march = body(puddle, 'for (int i = 0; i < 22; i++)');
  assert.equal(puddle.match(/\bfor\s*\(/g)?.length, 1);
  assert.equal(puddle.match(/\btexture\w*\s*\(/g)?.length, 1);
  assert.ok(puddle.startsWith('float strength = (1. - smoothstep(26., 44., dist)) * step(1e-6, uPuddleBlock.w); ' +
    'if (strength <= 0. || ray.y <= 0.) return sky;'));
  assert.ok(puddle.includes('bool hit = false; for ('));
  assert.ok(march.startsWith('t = 0.6 + float(i) * (0.9 + 0.06 * float(i)); p = start + ray * t;'));
  assert.ok(march.includes('vec2 uv = (p.xz - uPuddleBlock.xy) * uPuddleBlock.w; ' +
    'if (min(min(uv.x, uv.y), min(1. - uv.x, 1. - uv.y)) <= .001) break; ' +
    'site = textureLod(tPuddleBlock, uv, 0.) * 255.; if (site.a < .5) continue;'));
  assert.ok(march.includes('h = p.y - (uPuddleBlock.z + site.r * .25); if (h < -.1 || h > site.g * .125 + .15) continue;'));
  const leaves = body(march, 'if (site.a > 128.)');
  assert.ok(leaves.includes('if (spray + site.b / 640. < .37) continue;'));
  assert.ok(march.endsWith('} hit = true; break;'));
  assert.ok(puddle.includes('break; } if (!hit) return sky;'));
});
