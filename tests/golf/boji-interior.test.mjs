import './three-register.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { atExit, interiorEnv, localToWorld } from '../../public/golf/js/interiors.js';
import { BOJI_ID, bojiLayout, isBoji } from '../../public/golf/js/boji-interior.js';
import { buildBoji } from '../../public/golf/js/boji-view.js';

const building = { id:627900820, poly:[[97.84,1690.57],[97.84,1684.21],[131.93,1684.16],[131.97,1690.51]],
  kind:'commercial', venue:'coffeehouse', venueKey:'boji', door:[132.76,1687.36,-1.5708] };

// Minimal oriented box matching interiors.js orientedBox for this rectangle (long axis ~east-west).
function frameOf(poly) {
  const [[ax,az],[bx,bz]] = [poly[1],poly[2]];
  const a = Math.atan2(bz-az,bx-ax), c = Math.cos(a), s = Math.sin(a);
  const u = poly.map(([x,z]) => x*c+z*s), v = poly.map(([x,z]) => -x*s+z*c);
  const cu = (Math.min(...u)+Math.max(...u))/2, cv = (Math.min(...v)+Math.max(...v))/2;
  return { cx:cu*c-cv*s, cz:cu*s+cv*c, angle:a, L:Math.max(...u)-Math.min(...u), D:Math.max(...v)-Math.min(...v) };
}
const frame = frameOf(building.poly);
const layout = bojiLayout(building, frame);
const env = interiorEnv(layout);

function corridor(start, end, r = .3) {
  const n = Math.ceil(Math.hypot(end[0]-start[0], end[1]-start[1]) / .08);
  for (let i = 0; i <= n; i++) {
    const t = i/n;
    assert.ok(!env.blocked(start[0]*(1-t)+end[0]*t, start[1]*(1-t)+end[1]*t, r), `blocked at ${t} ${start}->${end}`);
  }
}

test('identity, profile and storefront door alignment at 612', () => {
  assert.equal(BOJI_ID, building.id);
  assert.ok(isBoji(building, frame));
  assert.ok(!isBoji({ ...building, id:1 }, frame));
  assert.equal(layout.id, building.id);
  assert.equal(layout.profile, 'boji');
  assert.equal(layout.venue, 'coffeehouse');
  assert.equal(layout.noWeapons, false); // weapons may be drawn in every interior but a school's (owner decision, Dec 2026)
  assert.ok(layout.size[0] >= 18 && layout.size[0] <= 22);
  const exit = layout.doors.find(d => d.exit);
  const [wx, wz] = localToWorld(layout, exit.x, exit.z);
  assert.ok(Math.abs(wz - building.door[1]) < .1, `door z ${wz}`);
  assert.ok(building.door[0] > wx && building.door[0] - wx < 1.2, `door x ${wx}`);
  assert.ok(Math.abs(wx - 131.95) < .1, 'public room sits on the east storefront');
  assert.ok(atExit(layout, ...layout.entry));
  assert.ok(!env.blocked(layout.entry[0], layout.entry[1]));
});

test('central aisle clear from door to the order counter, shelves browseable', () => {
  const { aisle, counterX, doorZ } = layout.boji;
  const bar = layout.props.find(p => p.kind === 'bar');
  assert.ok(bar && env.blocked(bar.x, bar.z, .3));
  const order = [bar.x + bar.w/2 + .42, Math.min(doorZ, bar.z + bar.d/2 - .3)];
  corridor(layout.entry, [aisle.x0, doorZ]);
  corridor([aisle.x0, doorZ], order);
  for (let x = aisle.x0; x <= aisle.x1; x += .25) for (const z of [aisle.z0, aisle.z1])
    assert.ok(!env.blocked(x, z, .3), `aisle ${x},${z}`);
  assert.ok(counterX < aisle.x0);
  const shelves = layout.props.filter(p => p.kind === 'shelf');
  assert.ok(shelves.length >= 3);
  for (const s of shelves) {
    assert.ok(env.blocked(s.x, s.z, .3));
    const front = s.z < 0 ? s.z + s.d/2 + .4 : s.z - s.d/2 - .4;
    assert.ok(!env.blocked(s.x, front, .3), `stand in front of shelf ${s.fixture}`);
  }
  for (const kind of ['cafe-table', 'book-table', 'back-bar', 'window-display', 'condiment-stand'])
    for (const p of layout.props.filter(q => q.kind === kind)) assert.ok(env.blocked(p.x, p.z, .3), kind);
  // Staff side behind the counter is reachable around the south end.
  corridor(order, [counterX + .7, bar.z + bar.d/2 + .55]);
  corridor([counterX + .7, bar.z + bar.d/2 + .55], [counterX - .9, bar.z + bar.d/2 + .55]);
});

test('flipped frame still faces the storefront east', () => {
  const flipped = bojiLayout(building, { ...frame, angle: frame.angle + Math.PI });
  const exit = flipped.doors.find(d => d.exit);
  const [wx, wz] = localToWorld(flipped, exit.x, exit.z);
  assert.ok(Math.abs(wx - 131.95) < .1 && Math.abs(wz - building.door[1]) < .1);
});

test('buildBoji returns finite, detailed named geometry with warm lights', () => {
  const group = buildBoji(layout);
  assert.ok(group instanceof THREE.Group);
  assert.ok(group.getObjectByName('interior-lit').geometry.getAttribute('position').count > 20000);
  assert.ok(group.getObjectByName('Boji book shelves').geometry.getAttribute('position').count > 5000);
  for (const name of ['Boji strip lights and chalk menus', 'Boji storefront and pastry glass', 'Boji contact shadows', 'Boji storefront daylight']) {
    const o = group.getObjectByName(name);
    assert.ok(o, name);
    const b = new THREE.Box3().setFromObject(o);
    assert.ok(!b.isEmpty() && [...b.min, ...b.max].every(Number.isFinite), name);
  }
  const lights = [];
  group.traverse(o => {
    if (o.isLight) lights.push(o);
    if (o.geometry) {
      assert.ok(o.geometry.getAttribute('position').array.every(Number.isFinite), o.name);
      o.geometry.dispose();
    }
  });
  assert.ok(lights.length >= 3 && lights.length <= 6, 'mobile light budget');
  const box = new THREE.Box3().setFromObject(group.getObjectByName('interior-lit'));
  const { east, west, north, south, height } = layout.boji;
  assert.ok(box.min.x >= west - .05 && box.max.x <= east + .12 && box.min.z >= north - .05 && box.max.z <= south + .05);
  assert.ok(box.max.y <= height + .05);
});
