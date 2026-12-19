import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import * as THREE from 'three';
import { GeoBuffer } from '../../public/golf/js/houses.js';
import { streetscapeFixtures } from '../../public/golf/js/streetscape-photo-fixtures.js';
import { buildStreetItems } from '../../public/golf/js/streetkit.js';
import { CrossingView } from '../../public/golf/js/train-crossing-view.js';
import { TrainRoam } from '../../public/golf/js/train-roam.js';

const ground = () => 237.5;
const masts = streetscapeFixtures({}).filter(it => it.sign === 'crossbuck' && it.flashers);
function build(it) {
  const geometry = new GeoBuffer();
  const signs = buildStreetItems(geometry, { heightAt:ground }, [it]);
  return { geometry, signs };
}
function local(it, x, y, z) {
  const c = Math.cos(it.heading), s = Math.sin(it.heading);
  return [(x-it.x)*c+(z-it.z)*s,y-ground(),(x-it.x)*s-(z-it.z)*c];
}
function points(it, pos) {
  const result = [];
  for (let i=0;i<pos.length;i+=3) result.push(local(it,pos[i],pos[i+1],pos[i+2]));
  return result;
}
const close = (a,b) => Math.abs(a-b)<.0001;

test('West Third signal heads have round lenses, projecting visors and the original three sign faces', () => {
  assert.equal(masts.length,2);
  for (const it of masts) {
    const { geometry:g, signs } = build(it);
    assert.deepEqual(signs.map(s=>s.text),['crossbuck','crossbuck','tracks']);
    assert.ok(g.triangles < 1250, String(g.triangles));
    for (const k of ['pos','nrm','uv','mat','col']) assert.ok(g[k].every(Number.isFinite),k);
    assert.ok(g.idx.every(i=>i>=0 && i<g.mat.length));
    const verts=points(it,g.pos);
    for (const side of [-.66,.66]) for (const a of [.19,-.53]) {
      const lens=verts.filter(([x,y,d])=>close(d,a)&&close(Math.hypot(x-side,y-2.75),.151));
      assert.equal(lens.length,12);
      assert.ok(verts.some(([x,y,d])=>close(x,side)&&close(y,2.936)&&(d-a)*Math.sign(a)>.4));
    }
    const passive=build({ ...it, flashers:false });
    assert.ok(passive.geometry.triangles < 200);
    assert.ok(Math.max(...points(it,passive.geometry.pos).map(p=>p[1]))<4);
  }
});

test('train adoption hides exactly the six upright sections at either mast and keeps the gate turning on its pin', t => {
  const sites = masts.map(it => ({ protection:'gates', spots:[{ x:it.x,z:it.z,facing:it.heading,arm:4.5 }] }));
  const mat = new THREE.MeshBasicMaterial();
  const crossView = new CrossingView(new THREE.Scene(),sites,mat,ground);
  t.after(()=>{ crossView.dispose(); mat.dispose(); });
  const hidden = new Map();
  const fixtures = { geometryOf:it=>build(it).geometry, hide:(tile,geom)=>hidden.set(tile,geom.pos) };
  const streetItems = new Map(masts.map(it=>[it.id,[it]]));
  TrainRoam.prototype.adoptSurveyed.call({ sites,crossView,r:{ view:{streetItems},destruct:{fixtures} } });
  assert.equal(hidden.size,2);
  for (const [index,it] of masts.entries()) {
    const d = crossView.sites[index].devices[0];
    assert.equal(d.adopted,true);
    assert.equal(d.mesh.visible,false);
    const [x,y,a] = local(it,...d.pivot);
    assert.ok(close(x,-.55)&&close(y,1.25)&&close(a,-.25));
    const section = points(it,hidden.get(it.id));
    assert.equal(section.length,6*5*4);
    for (const [u,v,depth] of section) {
      assert.ok(close(Math.abs(u-x),.05)&&close(Math.abs(depth-a),.05));
      assert.ok(close(v-1.2,Math.round(v-1.2)) && v>1.19 && v<7.21);
    }
    const tip = () => local(it,...new THREE.Vector3(d.spot.arm,0,0).applyMatrix4(d.arm.matrix).toArray());
    const upright=tip();
    crossView.setArm(d,1);
    const down=tip();
    assert.ok(upright[1]>y+5.4 && close(upright[2],a));
    assert.ok(close(down[1],y)&&close(down[0],x+5.45)&&close(down[2],a));
    crossView.setArm(d,0);
    assert.deepEqual(tip(),upright);

    // Choose either road approach. The corresponding pair should glow on
    // the lens centres and alternate with the phase of the crossing clock.
    const itView = { sites:[crossView.sites[index]], setArm:crossView.setArm };
    for (const dir of [-1,1]) {
      const camera = { position:{ x:it.x+12*Math.sin(it.heading)*dir,z:it.z-12*Math.cos(it.heading)*dir } };
      for (const phase of [0,1]) {
        const glows=[];
        crossView.update.call(itView,[{flash:true,gate:0}],phase*.54,1,camera,
          (wx,wy,wz,size,r,g,b,strength)=>{ if (strength>.7) glows.push(local(it,wx,wy,wz)); });
        assert.equal(glows.length,1);
        const [u,v,depth]=glows[0];
        assert.ok(close(u, phase ? .66 : -.66) && close(v, 2.75) && close(depth, dir > 0 ? .19 : -.53));
      }
    }
  }
});
