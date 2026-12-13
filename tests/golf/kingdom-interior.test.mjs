import './three-register.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { KINGDOM_ID, kingdomLayout } from '../../public/golf/js/kingdom-interior.js';
import { buildKingdom } from '../../public/golf/js/kingdom-view.js';

const building = { id:1036534371, poly:[[227.82,1632.58],[227.91,1617.52],[227.9,1614.22],[234.68,1614.25],[234.6,1632.58]],
  kind:'commercial', venue:'coffeehouse', venueKey:'kingdom', door:[231.24,1633.35,0] };

// Mirrors interiors.js orientedBox (not exported).
function orientedBox(poly) {
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const measure = a => { const ux=Math.cos(a), uz=Math.sin(a); let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
    for (const [x,z] of poly) { const u=x*ux+z*uz, v=-x*uz+z*ux; u0=Math.min(u0,u); u1=Math.max(u1,u); v0=Math.min(v0,v); v1=Math.max(v1,v); }
    return { a,u0,u1,v0,v1,area:(u1-u0)*(v1-v0) }; };
  let best=null;
  for (let i=0;i<poly.length;i++) { const [ax,az]=poly[i], [bx,bz]=poly[(i+1)%poly.length];
    if (Math.hypot(bx-ax,bz-az)<1e-6) continue; const m=measure(Math.atan2(bz-az,bx-ax)); if (!best||m.area<best.area-1e-9) best=m; }
  let a=best.a; if (best.v1-best.v0>best.u1-best.u0+1e-9) a+=Math.PI/2;
  a=wrap(a); if (a>Math.PI/2+1e-12) a-=Math.PI; if (a<=-Math.PI/2+1e-12) a+=Math.PI;
  const m=measure(a), cu=(m.u0+m.u1)/2, cv=(m.v0+m.v1)/2;
  return { cx:cu*Math.cos(a)-cv*Math.sin(a), cz:cu*Math.sin(a)+cv*Math.cos(a), angle:a, L:m.u1-m.u0, D:m.v1-m.v0 };
}

const frame = orientedBox(building.poly);
const layout = kingdomLayout(building, frame);
const k = layout.kingdom;

function blocked(x, z, r = .28) {
  for (const [ax,az,bx,bz] of layout.walls) {
    const dx=bx-ax, dz=bz-az, t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
    if (Math.hypot(x-ax-t*dx, z-az-t*dz) < r) return true;
  }
  return layout.props.some(p => Math.abs(x-p.x) < p.w/2+r && Math.abs(z-p.z) < p.d/2+r);
}

test('identity, profile and frame', () => {
  assert.equal(layout.id, KINGDOM_ID);
  assert.equal(layout.profile, 'kingdom');
  assert.equal(layout.venue, 'coffeehouse');
  assert.equal(layout.noWeapons, false); // weapons may be drawn in every interior but a school's (owner decision, Dec 2026)
  assert.deepEqual(layout.frame.angle, 0);
  assert.ok(Math.abs(layout.size[0]-6.86) < .2 && Math.abs(layout.size[1]-18.36) < .2, `size ${layout.size}`);
});

test('front door aligns with the mapped door and entry faces the back', () => {
  const [door] = layout.doors;
  assert.equal(door.exit, true);
  assert.ok(Math.abs(frame.cx + door.x - building.door[0]) < .05);
  assert.ok(Math.abs(frame.cz + door.z - building.door[1]) < 1.0);
  const [ex,ez,heading] = layout.entry;
  assert.equal(heading, 0);
  assert.ok(Math.abs(ex-door.x) < 1e-9 && ez < k.south && ez > k.south-1.2);
  assert.equal(blocked(ex, ez), false);
});

test('bar counter is present and reachable from the entry', () => {
  const bar = layout.props.find(p => p.kind === 'bar');
  assert.ok(bar && bar.h > .9 && bar.h < 1.2);
  const { x, z } = bar.order;
  assert.ok(Math.abs(x-bar.x) < bar.w/2+1.2, 'order spot beside counter');
  const [ex,ez] = layout.entry;
  for (let i=0;i<=200;i++) {
    const t=i/200, px=ex+(x-ex)*t, pz=ez+(z-ez)*t;
    assert.equal(blocked(px,pz), false, `blocked at ${px.toFixed(2)},${pz.toFixed(2)}`);
  }
});

test('furniture colliders stay inside the shell and do not overlap', () => {
  const solid = layout.props;
  for (const p of solid) {
    assert.ok(p.x-p.w/2 >= k.west-1e-6 && p.x+p.w/2 <= k.east+1e-6, `${p.kind} x`);
    assert.ok(p.z-p.d/2 >= k.north-1e-6 && p.z+p.d/2 <= k.south+1e-6, `${p.kind} z`);
  }
  for (const kind of ['banquette','cafe-set','communal-table','window-bar','lounge','back-bar'])
    assert.ok(solid.some(p => p.kind === kind), kind);
  const front = solid.filter(p => p.kind !== 'back-bar' && p.kind !== 'banquette');
  for (let i=0;i<front.length;i++) for (let j=i+1;j<front.length;j++) {
    const a=front[i], b=front[j];
    const overlap = Math.abs(a.x-b.x) < (a.w+b.w)/2-.01 && Math.abs(a.z-b.z) < (a.d+b.d)/2-.01;
    assert.equal(overlap, false, `${a.kind} overlaps ${b.kind}`);
  }
});

test('buildKingdom renders a merged, finite, bounded group', () => {
  const group = buildKingdom(layout);
  assert.equal(group.name, 'Kingdom Coffee');
  const meshes = group.children.filter(c => c.isMesh);
  assert.ok(meshes.length >= 5 && meshes.length <= 8, `mesh count ${meshes.length}`);
  assert.ok(group.children.filter(c => c.isLight).length <= 4);
  let vertices = 0;
  for (const mesh of meshes) {
    const pos = mesh.geometry.attributes.position.array;
    vertices += pos.length / 3;
    for (let i=0;i<pos.length;i+=3) {
      assert.ok(Number.isFinite(pos[i]) && Number.isFinite(pos[i+1]) && Number.isFinite(pos[i+2]));
      assert.ok(pos[i] > k.west-.3 && pos[i] < k.east+.3 && pos[i+2] > k.north-.3 && pos[i+2] < k.south+.3, mesh.name);
      assert.ok(pos[i+1] > -.05 && pos[i+1] < layout.height+.05, mesh.name);
    }
    assert.equal(mesh.geometry.attributes.color.count, mesh.geometry.attributes.position.count);
  }
  assert.ok(vertices > 20000 && vertices < 450000, `vertices ${vertices}`);
  assert.ok(meshes.some(m => /brick/i.test(m.name)) && meshes.some(m => /neon/i.test(m.name)));
});
