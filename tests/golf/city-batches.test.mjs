import './three-register.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Frustum, Matrix4, Mesh, PerspectiveCamera, OrthographicCamera, Box3, Vector3 } from 'three';
import { GeoBuffer } from '../../public/golf/js/houses.js';
import { gridGeometry } from '../../public/golf/js/tiles.js';
import { addBatch, batchCityMesh, shadowBatch, streetOrder } from '../../public/golf/js/city-batches.js';

function panel(x, z, cell, length = 4) {
  const b = new GeoBuffer();
  b.cellId = cell;
  b.face([[x,0,z],[x+length,0,z],[x+length,4,z],[x,4,z]], [.14,.65,.33], 5, [[0,0],[1,0],[1,1],[0,1]], 4.25);
  return b;
}

test('direct packing matches legacy merge, preserving damage indices and byte attributes', () => {
  const a = panel(50,-20,3), b = panel(-30,11,7);
  const index = [...a.idx];
  for (const list of [[],[a,new GeoBuffer(),b],Array(16384).fill(a)]) {
    const merged = GeoBuffer.merge(list);
    const g = GeoBuffer.geometryFromParts(list);
    assert.deepEqual(g.index.array, new (merged.pos.length/3 > 65535 ? Uint32Array : Uint16Array)(merged.idx));
    for (const [attr,key] of Object.entries({position:'pos',normal:'nrm',color:'col',uv:'uv',aMat:'mat',aCell:'cell',aEave:'eave'})) {
      const Type = attr.startsWith('a') ? Uint8Array : Float32Array;
      assert.deepEqual(g.attributes[attr].array, new Type(merged[key]));
      assert.equal(g.attributes[attr].count, merged.pos.length/3);
    }
    g.dispose();
  }
  assert.deepEqual(a.idx,index);
  assert.deepEqual(b.idx,index);
});

test('ordering for street draws preserves fixture identities, wiring and original simulation order', () => {
  const tile={x0:0,z0:-256,x1:256,z1:0};
  const items=Array.from({length:97},(_,i)=>({x:(i%3)*101,z:-14-(i%2)*200,id:i}));
  items[1].prev=items[0];
  const ordered=streetOrder(Object.freeze(items),tile);
  assert.equal(ordered.length,items.length);
  assert.equal(new Set(ordered).size,items.length);
  assert.equal(ordered.find(p=>p.id===1).prev,items[0]);
  items.forEach((p,i)=>{assert.equal(p.id,i);assert.equal(ordered.find(q=>q.id===i),p);});
  assert.ok(ordered.slice(0,16).every(p=>p.x===ordered[0].x&&p.z===ordered[0].z));
});

function fixture() {
  const parts=[], spans=[];
  for(let i=0;i<12;i++){
    // One wire spans most of the test street, well outside its pole's cell.
    const b=panel(i*18-110,-40,i,i===2?138:5);
    parts.push(b);
    addBatch(spans,parts.length*6,1<<i);
  }
  addBatch(spans,72);
  assert.equal(spans.length,12);
  const mesh=new Mesh(GeoBuffer.geometryFromParts(parts),{uniforms:{uHide:{value:0}}});
  batchCityMesh(mesh,spans);
  return {mesh,parts};
}

function aim(camera,x,z,dx,dz) {
  camera.position.set(x,2,z);
  camera.lookAt(x+dx,2,z+dz);
  camera.updateMatrixWorld();
  return new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
}

test('batched streets keep every visible triangle across moving cameras, LOD switches and long wires',()=>{
  const {mesh,parts}=fixture(), camera=new PerspectiveCamera(45,1.6,.05,210);
  let skipped=0;
  for(let i=0;i<96;i++){
    mesh.position.x=i%7;
    mesh.updateMatrixWorld();
    const f=aim(camera,i-48,0,Math.sin(i*.1),Math.cos(i*.1));
    const mask=i%2?0x34:0;
    mesh.material.uniforms.uHide.value=mask;
    mesh.onBeforeRender(null,null,camera);
    const {start,count}=mesh.geometry.drawRange;
    assert.equal(start%6,0);
    assert.equal(count%6,0);
    skipped+=72-count;
    parts.forEach((p,j)=>{
      const box=new Box3().setFromArray(p.pos).applyMatrix4(mesh.matrixWorld);
      if (!(mask & (1<<j)) && f.intersectsBox(box)) {
        assert.ok(start<=j*6 && j*6+6<=start+count, 'visible span '+j);
      }
    });
  }
  assert.ok(skipped>72*48);
  mesh.geometry.dispose();
});

test('an off-camera caster stays in the independent sun pass and the camera restores on return',()=>{
  const {mesh}=fixture();
  const camera=new PerspectiveCamera(48,1,.01,150);
  aim(camera,0,0,0,1);
  mesh.onBeforeRender(null,null,camera);
  assert.equal(mesh.geometry.drawRange.count,0);
  const light=new OrthographicCamera(-7,7,8,-8,.1,90);
  const f=aim(light,56,0,0,-1);
  const range=shadowBatch(mesh,f);
  assert.ok(range.start<=12 && range.start+range.count>=60);
  assert.equal(mesh.geometry.drawRange.count,0);
  aim(camera,0,0,0,-1);
  mesh.onBeforeRender(null,null,camera);
  assert.ok(mesh.geometry.drawRange.count>0);
  mesh.material.uniforms.uHide.value=0xffff;
  mesh.onBeforeRender(null,null,camera);
  assert.equal(mesh.geometry.drawRange.count,0);
  assert.ok(shadowBatch(mesh,f).count>0);
  mesh.position.copy(new Vector3(12,0,0)); mesh.updateMatrixWorld();
  assert.equal(shadowBatch(mesh,f),null);
  mesh.geometry.dispose();
});

test('terrain patches preserve every original face and all four skirts on rectangular and partial grids',()=>{
  const world={heightAt:(x,z)=>4*Math.sin(x*.07)+z*.21};
  const topology=new Map();
  for(const [width,depth,step] of [[128,128,1],[101,67,2],[256,256,16],[265,273,1]]){
    const batches=[];
    const geo=gridGeometry(world,0,0,width,depth,step,null,topology,batches);
    const nx=Math.ceil(width/step-.25)+1,nz=Math.ceil(depth/step-.25)+1;
    const faces=new Set();
    const tri=(a,b,c)=>faces.add(a+','+b+','+c);
    for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
      const a=j*nx+i;
      tri(a,a+nx,a+1);tri(a+1,a+nx,a+nx+1);
    }
    let k=nx*nz;
    for(const [first,stride,length] of [[0,1,nx],[(nz-1)*nx,1,nx],[0,nx,nz],[nx-1,nx,nz]]){
      for(let i=0;i<length-1;i++){
        const v=first+i*stride;
        tri(v,v+stride,k+i);tri(v+stride,k+i+1,k+i);
      }
      k+=length;
    }
    const ix=geo.index.array;
    for(let i=0;i<ix.length;i+=3)assert.ok(faces.delete(ix[i]+','+ix[i+1]+','+ix[i+2]));
    assert.equal(faces.size,0);
    if(batches.length){
      const mesh=new Mesh(geo,{uniforms:{}});
      batchCityMesh(mesh,batches);
      const camera=new PerspectiveCamera(35,1.7,.1,310);
      const frustum=aim(camera,width/2,depth/2,0,-1);
      mesh.onBeforeRender(null,null,camera);
      const {start,count}=geo.drawRange;
      assert.ok(count<ix.length);
      const v=new Vector3();
      for(let i=0;i<ix.length;i++){
        if(i>=start && i<start+count)continue;
        assert.ok(!frustum.containsPoint(v.fromBufferAttribute(geo.attributes.position,ix[i])));
      }
    }
    geo.dispose();
  }
});

test('several visible stretches go out in one draw call, and only for the mesh they belong to', () => {
  const parts = [], spans = [];
  for (let i = 0; i < 12; i++) { // 250 panels a batch, so that the gaps between batches are worth leaving out
    for (let k = 0; k < 250; k++) parts.push(panel(i * 6 - 36, -40 - (i % 3) * 400, i));
    addBatch(spans, parts.length * 6, 1 << i);
  }
  const mesh = new Mesh(GeoBuffer.geometryFromParts(parts), { uniforms: { uHide: { value: 0 } } }), calls = [];
  batchCityMesh(mesh, spans);
  const gl = { drawElements: (mode, count, type, offset) => calls.push(['one', count, offset]) };
  let known = { multiDrawElementsWEBGL: (mode, counts, a, type, offsets, b, n) => calls.push(['several', [...counts.slice(a, n)], [...offsets.slice(b, n)]]) };
  const renderer = { extensions: { has: name => name === 'WEBGL_multi_draw' && !!known, get: () => known }, getContext: () => gl };
  const camera = new PerspectiveCamera(60, 1.6, .05, 210), bytes = mesh.geometry.index.array.BYTES_PER_ELEMENT;
  const f = aim(camera, 0, 0, 0, -1), seen = spans.filter(s => f.intersectsBox(s.box));
  assert.ok(seen.length > 1 && seen.length < 6);
  mesh.onBeforeRender(renderer, null, camera);
  const { start, count } = mesh.geometry.drawRange;
  gl.drawElements(4, count, 0, start * bytes);
  gl.drawElements(4, count, 0, start * bytes); // both sides of a see-through material
  mesh.onAfterRender(renderer, null, camera);
  gl.drawElements(4, 3, 0, 0); // another mesh, and one that was left out after its turn began
  const each = ['several', seen.map(s => s.end - s.start), seen.map(s => s.start * bytes)];
  assert.deepEqual(calls, [each, each, ['one', 3, 0]]);
  assert.equal(count, seen.reduce((n, s) => n + s.end - s.start, 0), 'the counters see what is drawn');
  known = null; // no such extension: one stretch from the first to the last
  mesh.onBeforeRender(renderer, null, camera);
  assert.deepEqual({ ...mesh.geometry.drawRange }, { start: seen[0].start, count: seen.at(-1).end - seen[0].start });
  mesh.geometry.dispose();
});

test('a block with no piece in sight takes no draw call, whatever its own box says', () => {
  const near = panel(-40, -60, 0), far = panel(40, -60, 1), spans = [], uHide = { value: 0 };
  addBatch(spans, 6, 1); addBatch(spans, 12, 2);
  const mesh = new Mesh(GeoBuffer.geometryFromParts([near, far]), { uniforms: { uHide } }), camera = new PerspectiveCamera(30, 1, .05, 500);
  batchCityMesh(mesh, spans);
  const between = aim(camera, 0, 0, 0, -1);
  assert.ok(between.intersectsBox(mesh.geometry.boundingBox), 'its box is in the picture');
  assert.equal(mesh.intersectsFrustum(between), false);
  const left = aim(camera, 0, 0, -.55, -.83);
  assert.equal(mesh.intersectsFrustum(left), true);
  uHide.value = 1; // drawn in detail by another block instead
  assert.equal(mesh.intersectsFrustum(left), false);
  uHide.value = 2;
  assert.equal(mesh.intersectsFrustum(left), true);
  uHide.value = 0;
  mesh.position.x = 80; mesh.updateMatrixWorld(); // not in world coordinates: only its own box counts
  assert.equal(mesh.intersectsFrustum(aim(camera, 80, 0, 0, -1)), true);
  mesh.geometry.dispose();
});
