import './three-register.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { kingdomLayout } from '../../public/golf/js/kingdom-interior.js';
import { buildKingdom } from '../../public/golf/js/kingdom-view.js';

const building = { id:1036534371, poly:[[227.82,1632.58],[227.91,1617.52],[227.9,1614.22],[234.68,1614.25],[234.6,1632.58]],
  kind:'commercial', venue:'coffeehouse', venueKey:'kingdom', door:[231.24,1633.35,0] };
const frame = { cx:231.25, cz:1623.4, angle:0, L:6.86, D:18.36 };
const layout = kingdomLayout(building, frame);
const k = layout.kingdom;
const group = buildKingdom(layout);
const mesh = re => group.children.find(c => c.isMesh && re.test(c.name));

test('outside view sits behind the glazing and the door opening is not a void', () => {
  const g = mesh(/neon/i), pos = g.geometry.attributes.position.array, col = g.geometry.attributes.color.array;
  let behind = 0, inDoor = 0, white = 0;
  for (let i=0;i<pos.length;i+=3) {
    if (pos[i+2] > k.south+.05) { behind++; if (Math.abs(pos[i]-k.door) < .55 && pos[i+1] < 2.3) inDoor++;
      if (col[i] > .95 && col[i+1] > .95 && col[i+2] > .95) white++; }
  }
  assert.ok(behind > 300, `outside vertices ${behind}`);
  assert.ok(inDoor > 20, 'street scene visible through the door');
  assert.equal(white, 0, 'no blown-out white backdrop');
});

test('floor light pools stay subtle (no white glowing sheet)', () => {
  const g = mesh(/light pools/i).geometry, pos = g.attributes.position.array, col = g.attributes.color.array;
  for (let i=0;i<pos.length;i+=3) if (pos[i+1] < .05)
    assert.ok(col[i] <= .07 && col[i+1] <= .07 && col[i+2] <= .07, `pool colour ${col[i]}`);
});

test('art pass adds gray armchairs, violet emblem and yellow flowers within draw budget', () => {
  const col = mesh(/interior-lit/).geometry.attributes.color.array;
  const has = hex => { const c = new THREE.Color(hex).toArray();
    for (let i=0;i<col.length;i+=3) if (Math.abs(col[i]-c[0])+Math.abs(col[i+1]-c[1])+Math.abs(col[i+2]-c[2]) < .02) return true; return false; };
  for (const hex of [0x7d7f80, 0x5b3a8c]) assert.ok(has(hex), hex.toString(16));
  assert.ok(group.children.filter(c => c.isMesh).length <= 8);
  assert.ok(group.children.filter(c => c.isLight).length <= 4);
});
