import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { Frustum, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { makeWorld } from './helpers.mjs';
import { People } from '../../public/golf/js/people.js';
import { buildWater, waterDepthAtlas } from '../../public/golf/js/scenery.js';
import { createTerrainApron } from '../../public/golf/js/terrain.js';
import { gridGeometry } from '../../public/golf/js/tiles.js';

test('empty character batches leave both render passes and return on the next occupied frame', t => {
  const people = new People(2);
  t.after(() => people.dispose());
  const visitor = { id: 3, x: 0, y: 0, z: 0, heading: 0, anim: 'walk', look: [1, 4, 2, 1] };
  for (const n of [0, 1, 2, 0, 1]) {
    people.begin();
    for (let i = 0; i < n; i++) people.add({ ...visitor, id: i });
    people.end();
    assert.equal(people.parts.torso.count, n);
    for (const mesh of people.list) assert.equal(mesh.visible, mesh.count > 0, mesh.name);
  }
});

test('batched water retains per-pond height and depth UVs, pool shells and separate distant bounds', t => {
  const world = makeWorld();
  const pond = (x, level, kind = 'pond') => ({ kind, level, poly: [[x,2],[x+6,2],[x+6,9],[x,9]] });
  const list = world.course.water = [pond(1, 12), pond(35, 15), pond(65, 11, 'pool'),
    pond(85, 17, 'pool'), pond(1400, 5), pond(95, 16, 'pool')];
  const water = buildWater(world, {}, new Set([list[5]]));
  const atlas = waterDepthAtlas(world, list, world.bounds);
  t.after(() => {
    water.group.children.forEach(m => m.geometry.dispose());
    water.dispose();
    atlas.texture.dispose();
  });
  const meshes = water.group.children;
  assert.equal(meshes.length, 5, 'one for each material');
  const ponds = meshes.filter(m => m.material === water.material);
  assert.equal(ponds.length, 1);
  // Each body of water is a piece of its own: only those in the picture are drawn.
  const drawnFrom = (x, z, dx, dz) => {
    const camera = new PerspectiveCamera(60, 1.6, .1, 5000), [mesh] = ponds;
    camera.position.set(x, 14, z); camera.lookAt(x + dx, 14, z + dz); camera.updateMatrixWorld();
    const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (!mesh.intersectsFrustum(frustum)) return 0;
    mesh.onBeforeRender(null, null, camera);
    const { count } = mesh.geometry.drawRange;
    mesh.onAfterRender();
    mesh.geometry.setDrawRange(0, Infinity);
    return count;
  };
  assert.equal(drawnFrom(20, 60, 0, -1), 12, 'the two near ones');
  assert.equal(drawnFrom(1403, 60, 0, -1), 6, 'the distant one');
  assert.equal(drawnFrom(700, 60, 0, -1), 0, 'between them none, and no draw call');
  // Floors and translucent surfaces each have two triangles per pool.
  // The four-sided wall and the deck with a hole each have eight.
  assert.deepEqual(meshes.filter(m => m.material !== water.material)
    .map(m => m.geometry.index.count).sort((a, b) => a - b), [12, 12, 48, 48]);
  assert.equal(ponds[0].geometry.index.count, 18);
  for (const m of meshes) {
    assert.equal(m.renderOrder, m.material.transparent ? 2 : 0);
    const { position, uv, normal } = m.geometry.attributes;
    if (m.material !== water.material) {
      assert.ok(normal && normal.count === position.count);
      continue;
    }
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      const source = list.find(w => x >= w.poly[0][0] && x <= w.poly[1][0]);
      const tile = atlas.tiles.get(source);
      assert.equal(position.getY(i), source.level);
      assert.ok(Math.abs(uv.getX(i) - (tile.x + (x - tile.x0) / atlas.dx) / atlas.width) < 1e-6);
      assert.ok(Math.abs(uv.getY(i) - (tile.y + (z - tile.z0) / atlas.dz) / atlas.height) < 1e-6);
    }
  }
});

test('streamed tiles share immutable topology only across matching dimensions', () => {
  const world = makeWorld(), cache = new Map();
  for (const [width, height, step] of [[105,130,4],[100,80,1],[265,273,1]]) {
    const a = gridGeometry(world, -100,-100, width-100,height-100,step,null,cache);
    const b = gridGeometry(world, -99,-99, width-99,height-99,step,null,cache);
    assert.equal(a.index.array, b.index.array);
    assert.notEqual(a.index, b.index);
    assert.notEqual(a.attributes.position.array, b.attributes.position.array);
    const nx = Math.ceil(width/step - .25) + 1, nz = Math.ceil(height/step - .25) + 1;
    assert.equal(a.index.count, 6 * ((nx-1)*(nz-1) + 2*(nx+nz-2)));
    assert.equal(a.index.array.at(-2), a.attributes.position.count - 1);
    assert.equal(a.index.array.BYTES_PER_ELEMENT, a.attributes.position.count > 65535 ? 4 : 2);
    a.dispose();
    b.dispose();
  }
  assert.equal(cache.size, 3);
});

test('border strips cover the entire perimeter and retain every in-view vertex on the ground and in flight', t => {
  const world = makeWorld();
  world.bounds = { minX:-2500, minZ:-3000, maxX:2400, maxZ:3200 };
  world.terrainHeightAt = (x,z) => 2*Math.sin(x*.1) + Math.cos(z*.01);
  const apron = createTerrainApron(world, { tLawn: { value:null } });
  t.after(() => { apron.traverse(m => m.geometry.dispose()); apron.material.dispose(); });
  const { index, attributes, drawRange } = apron.geometry;
  assert.equal(drawRange.count, 6);
  let next = 0;
  for (const { geometry } of apron.children) {
    assert.equal(geometry.attributes.normal, attributes.normal);
    assert.equal(geometry.index, index);
    assert.equal(geometry.drawRange.start, next);
    next += geometry.drawRange.count;
  }
  const initial = [...apron.children.map(m => m.geometry.drawRange.start), next];
  // After the two backstop triangles come the same four sides with a quarter of the columns, for a camera far away.
  const camera = new PerspectiveCamera(61, 16/9, .3, 9000);
  const point = new Vector3();
  camera.position.set(0, 40000, 0); camera.far = 90000; camera.updateProjectionMatrix();
  camera.lookAt(0, 0, -1); camera.updateMatrixWorld();
  const ground = (start, count) => { // its area on the map
    let area = 0;
    for (let k = start; k < start + count; k += 3) {
      const [a, b, c] = [0, 1, 2].map(n => new Vector3().fromBufferAttribute(attributes.position, index.getX(k + n)));
      area += Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2;
    }
    return area;
  };
  let coarse = next + 6;
  const far = apron.children.map((strip) => {
    const fine = { ...strip.geometry.drawRange };
    strip.onBeforeRender(null, null, camera);
    const { start, count } = strip.geometry.drawRange;
    assert.equal(start, coarse);
    coarse += count;
    assert.ok(count < fine.count * .5);
    assert.ok(Math.abs(ground(start, count) / ground(fine.start, fine.count) - 1) < 1e-4, 'no gap in the coarse side');
    return { start, stop: coarse };
  });
  assert.equal(coarse, index.count);
  camera.far = 9000; camera.updateProjectionMatrix();
  const views = [[-3,6,10,0,5,-100],[10,2,-14,-90,0,50],[2150,890,-2990,100,0,2500],[0,2600,0,0,0,-1]];
  for (const [x,y,z,tx,ty,tz] of views) {
    camera.position.set(x,y,z);
    camera.lookAt(tx,ty,tz);
    camera.updateMatrixWorld();
    const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let visible = 0, drawn = 0, start = 0;
    for (const [i, strip] of apron.children.entries()) {
      strip.onBeforeRender(null,null,camera);
      const range = strip.geometry.drawRange;
      drawn += range.count;
      const stop = initial[i + 1], simple = range.start >= next;
      for (let k = simple ? far[i].start : start; k < (simple ? far[i].stop : stop); k++) {
        if (!frustum.containsPoint(point.fromBufferAttribute(attributes.position, index.getX(k)))) continue;
        visible++;
        assert.ok(frustum.intersectsObject(strip));
        assert.ok(k >= range.start && k < range.start + range.count);
      }
      start = stop;
    }
    if (y < 10) assert.ok(visible > 0 && drawn < next * .65);
  }
});
