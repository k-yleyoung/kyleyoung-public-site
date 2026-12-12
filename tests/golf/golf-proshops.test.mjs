import test from 'node:test';
import { M } from '../../public/golf/js/vehicles-view.js';
import assert from 'node:assert/strict';
import {
  CHILLICOTHE_CLUBHOUSE, GREEN_HILLS_CLUBHOUSE, layoutFor, interiorEnv,
} from '../../public/golf/js/interiors.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';
import { GOLF_SHOP_PALETTES, golfRoomAt, golfShopProp } from '../../public/golf/js/golf-proshop-view.js';

const rectangle = (cx, cz, w, d) => [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2]];
const clubs = {
  [CHILLICOTHE_CLUBHOUSE]: { id: 382, poly: rectangle(0, 0, 30, 22), height: 6, kind: 'clubhouse' },
  [GREEN_HILLS_CLUBHOUSE]: { id: 254834908, poly: rectangle(0, 0, 22, 16), height: 5, kind: 'clubhouse' },
};
const hex = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];

/** Records primitive extents so footprints and detail counts can be checked without WebGL. */
function recorder() {
  const out = { count: 0, minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, colours: new Set() };
  const note = (x, z, r, c, depth = r) => {
    out.count++;
    out.minX = Math.min(out.minX, x - r); out.maxX = Math.max(out.maxX, x + r);
    out.minZ = Math.min(out.minZ, z - depth); out.maxZ = Math.max(out.maxZ, z + depth);
    assert.ok(c.every(Number.isFinite), 'finite colour');
    out.colours.add(c.map(v => v.toFixed(2)).join());
  };
  const m = {
    box(w, h, d, x, y, z, c, rx = 0, ry = 0, rz = 0) {
      assert.ok([w, h, d, x, y, z, rx, ry, rz].every(Number.isFinite));
      const a = M(x,y,z,rx,ry,rz).elements;
      const extent = i => (Math.abs(a[i])*w + Math.abs(a[i+4])*h + Math.abs(a[i+8])*d) / 2;
      note(x,z,extent(0),c,extent(2));
      return m;
    },
    beam(a, b, r0, r1, c) { assert.ok([...a, ...b].every(Number.isFinite)); note(a[0], a[2], r0, c); note(b[0], b[2], r1, c); return m; },
    tri() { return m; }, quad() { return m; },
  };
  return { m, out };
}

for (const [program, building] of Object.entries(clubs)) {
  test(`${program} pro shop props are detailed and stay in their footprints`, () => {
    const layout = layoutFor(building, 1);
    assert.equal(layout.profile, program);
    const shopProps = layout.props.filter(p => golfRoomAt(layout, p.x, p.z) === 'pro shop' || golfRoomAt(layout, p.x, p.z) === 'snack bar');
    let modeled = 0;
    for (const p of shopProps) {
      const sideways = Math.abs(Math.sin(p.rot ?? 0)) > .5;
      const L = sideways ? p.d : p.w, D = sideways ? p.w : p.d;
      const { m, out } = recorder();
      if (!golfShopProp(m, layout, p, L, D, p.h ?? .8, 3, hex)) continue;
      modeled++;
      assert.ok(out.count >= 40, `${p.kind} has ${out.count} parts`);
      assert.ok(out.colours.size >= 6, `${p.kind} uses ${out.colours.size} tones`);
      assert.ok(out.minX >= -L / 2 - .12 && out.maxX <= L / 2 + .12, `${p.kind} width ${out.minX}..${out.maxX} vs ${L}`);
      assert.ok(out.minZ >= -D / 2 - .14 && out.maxZ <= D / 2 + .12, `${p.kind} depth ${out.minZ}..${out.maxZ} vs ${D}`);
    }
    assert.ok(modeled >= 2, `modeled ${modeled} shop props`);
    assert.ok(interiorEnv(layout), 'interior stays traversable');
  });

  test(`${program} interior still builds with the shop models`, () => {
    const group = buildInterior(layoutFor(building, 2));
    let triangles = 0;
    group.traverse(o => { if (o.geometry?.index) triangles += o.geometry.index.count / 3; else if (o.geometry) triangles += (o.geometry.getAttribute('position')?.count ?? 0) / 3; });
    assert.ok(triangles > 0 && triangles < 1.2e6, `triangles ${triangles}`);
    const glass = group.getObjectByName('Golf display glass');
    assert.ok(glass?.geometry.getAttribute('position').count > 0);
    assert.equal(glass.material.transparent, true);
    assert.equal(glass.material.depthWrite, false);
    assert.ok(glass.material.opacity > 0 && glass.material.opacity < .4);
    let released = false;
    glass.material.addEventListener('dispose', () => { released = true; });
    disposeInterior(group);
    assert.ok(released);
  });
}

test('other venues and non-shop rooms fall through to existing builders', () => {
  const { m, out } = recorder();
  const plain = { profile: undefined, rooms: [{ name: 'pro shop', x: 0, z: 0, w: 9, d: 9 }] };
  assert.equal(golfShopProp(m, plain, { kind: 'rack', x: 0, z: 0 }, 1.8, .6, 1.5, 0, hex), false);
  const dining = { profile: CHILLICOTHE_CLUBHOUSE, rooms: [{ name: 'dining room', x: 0, z: 0, w: 9, d: 9 }] };
  assert.equal(golfShopProp(m, dining, { kind: 'counter', x: 0, z: 0 }, 2.4, .6, .9, 0, hex), false);
  assert.equal(out.count, 0);
  assert.notDeepEqual(GOLF_SHOP_PALETTES[CHILLICOTHE_CLUBHOUSE].wood, GOLF_SHOP_PALETTES[GREEN_HILLS_CLUBHOUSE].wood);
});
