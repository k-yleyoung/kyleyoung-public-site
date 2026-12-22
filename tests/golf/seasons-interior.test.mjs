import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { atExit, interiorEnv, localToWorld } from '../../public/golf/js/interiors.js';
import { seasonsLayout } from '../../public/golf/js/seasons-interior.js';
import { buildSeasons } from '../../public/golf/js/seasons-view.js';
import { buildSeasonsFront } from '../../public/golf/js/seasons-front.js';

const building = {
  id: 104326408, poly: [[257.36, 1922.07], [258.09, 1849.55], [290.67, 1849.89], [289.94, 1922.41]],
  kind: 'commercial', venue: 'event hall', venueKey: 'seasons', height: 9.3, ridge: 9.3, roof: 'flat',
  door: [256.84, 1896.5, 1.5708],
};
const layout = seasonsLayout(building, null);
const env = interiorEnv(layout);
const s = layout.seasons;

function corridor(a, b) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.08);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    assert.ok(!env.blocked(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.3), `blocked at ${t} ${a}->${b}`);
  }
}

test('443 Locust event room: frame, door gap, aisle to lit nook, collisions', () => {
  assert.equal(layout.profile, 'seasons');
  assert.equal(layout.venue, 'event hall');
  assert.equal(layout.noWeapons, false); // weapons may be drawn in every interior but a school's (owner decision, Dec 2026)
  assert.deepEqual(layout.frame.origin, [267.75, 1897.2]);
  assert.equal(layout.frame.angle, 0);
  assert.ok(Math.abs(s.east - s.west - 20.3) < 1e-6 && Math.abs(s.south - s.north - 5.5) < 1e-6);
  assert.equal(layout.entry[2], Math.PI / 2);
  const exit = layout.doors.find(d => d.exit);
  assert.ok(exit.x < 0, 'exit is on the -X storefront');
  const [wx, wz] = localToWorld(layout, exit.x, exit.z);
  assert.ok(Math.abs(wz - building.door[1]) < 0.05);
  assert.ok(Math.abs(wx - building.door[0]) < 1.0);
  assert.ok(atExit(layout, ...layout.entry));
  corridor(layout.entry, [-8, -1.75]);
  corridor([-8, -1.75], [8.6, -1.75]);
  corridor([8.6, -1.75], [8.6, -1.2]);
  assert.ok(env.blocked(s.west - 0.01, s.winN[0] + 0.5, 0.3), 'display window keeps a wall');
  assert.ok(env.blocked(s.east + 0.01, 0, 0.3));
  for (const kind of ['bench', 'linen table', 'ring chair', 'console']) {
    const p = layout.props.find(item => item.kind === kind);
    assert.ok(p && env.blocked(p.x, p.z, 0.3), kind);
  }
  assert.equal(layout.props.filter(p => p.kind === 'bench').length, 1);
});

test('interior geometry is finite and merged into a few draws', () => {
  const group = buildSeasons(layout);
  assert.ok(group instanceof THREE.Group);
  assert.ok(group.children.length <= 6);
  assert.ok(group.getObjectByName('interior-lit').geometry.getAttribute('position').count > 3000);
  group.traverse(o => {
    if (!o.geometry) return;
    const b = new THREE.Box3().setFromObject(o);
    assert.ok(!b.isEmpty() && [...b.min, ...b.max].every(Number.isFinite), o.name);
    assert.ok(b.min.x > s.west - 0.2 && b.max.x < s.east + 0.2 && b.min.z > s.north - 0.2 && b.max.z < s.south + 0.2, o.name);
  });
  group.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); });
});

test('Locust brick row front stays within triangle budgets', () => {
  const run = lod => {
    const buf = { triangles: 0, face(points, col) {
      assert.ok(points.flat().every(Number.isFinite) && col.every(Number.isFinite));
      this.triangles += points.length - 2;
    } };
    const mat = { PLAIN: 0, GLASS: 1, PORCH_LAMP: 2 };
    return [buf, buildSeasonsFront(buf, building, { ground: 0, lod, style: null, mat })];
  };
  const [near, nearOut] = run(0), [far] = run('far');
  assert.ok(near.triangles > 1500 && near.triangles <= 3500, `near ${near.triangles}`);
  assert.ok(far.triangles <= 140, `far ${far.triangles}`);
  assert.equal(nearOut.triangles, near.triangles);
  assert.ok(!nearOut.signs.some(sg => /^\d+$/.test(sg.text)), 'no house number');
  assert.equal(buildSeasonsFront(run(0)[0], { ...building, id: 1 }, { mat: {} }).triangles, 0);
});

test('Locust front faces wind outward with world-metre UVs and west-facing signs', () => {
  const normals = [];
  const buf = { face(pts, col, m, uv) {
    assert.equal(uv.length, pts.length);
    const [a, b, c] = pts, u = b.map((v, k) => v - a[k]), v = c.map((q, k) => q - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length, len = Math.hypot(...n);
    assert.ok(len > 1e-9, 'degenerate face');
    normals.push({ n: n.map(x => x / len), cx, uv, pts });
  } };
  const out = buildSeasonsFront(buf, building, { ground: 2, mat: { PLAIN: 0 } });
  // Nothing on the west storefront faces east, except awning soffits facing down.
  // Farther back the roofs fall to the east and two rear walls face it.
  // Photo 5255: the third bay's false front (top 14.45 m) slopes back to its lower roof; only that slope may face east here.
  const falseFront = pts => pts.some(q => q[1] > 2 + 14.4) && pts.every(q => q[1] > 2 + 11.9);
  for (const { n, cx, pts } of normals) if (cx < 262 && !(n[1] > 0.5 && falseFront(pts))) assert.ok(n[0] <= 0.02 || n[1] < 0, `east-facing face at x=${cx}`);
  assert.ok(normals.some(f => f.cx > 289 && f.n[0] > 0), 'rear wall faces +X');
  assert.ok(normals.some(f => f.n[2] < -0.99 && f.cx > 270), 'north end faces -Z');
  assert.ok(normals.some(f => f.n[1] > 0 && f.pts[0][1] > 11), 'roof faces up');
  // Photo 2166 and the LiDAR: three storeys at Clay Street, one at the south end.
  const roof = z => Math.max(...normals.filter(f => f.n[1] > 0.9 && f.pts.every(q => Math.abs(q[2] - z) < 8 && q[0] < 292)).flatMap(f => f.pts.map(q => q[1] - 2)));
  assert.ok(roof(1856) > 14 && roof(1918) < 7);
  assert.ok(out.signs.some(sg => sg.text === 'WENZEL’S' && sg.corners[0][0] > sg.corners[1][0]), 'ghost sign reads from the north');
  // Vertical faces use ground-relative metres for V.
  for (const f of normals) if (Math.abs(f.n[1]) < 1e-4) f.uv.forEach(t => assert.ok(t[1] >= -1.21 && t[1] <= 14.8));
  // Front wall closes the storefront/upper-floor seam (no gap 3.3-3.55).
  assert.ok(normals.some(f => f.n[0] < 0 && Math.min(...f.pts.map(q => q[1])) <= 2 + 3.15 && Math.max(...f.pts.map(q => q[1])) >= 2 + 3.55));
  const sign = out.signs.find(sg => sg.text === 'Joyful Seasons');
  assert.ok(sign.corners[1][2] > sign.corners[0][2], 'reads left->right (+Z) seen from the west');
  assert.ok(sign.corners[2][1] > sign.corners[1][1]);
  assert.equal(out.bounds, undefined);
});
