import assert from 'node:assert/strict';
import test from 'node:test';
import { buildWalkways, Peds } from '../../public/golf/js/peds.js';
import { SURFACE } from '../../public/golf/js/config.js';

const world = { inBounds: () => true, surfaceAt: () => SURFACE.ROUGH, heightAt: () => 0 };
const square = (kind,x,z) => ({ kind, poly:[[x,z],[x+4,z],[x+4,z+4],[x,z+4]] });

test('walkway clearance extends across positive and negative grid seams with no duplicate candidates', () => {
  const stats = {};
  const paths = buildWalkways({
    roads:[
      { kind:'residential', width:6, pts:[[-56,0],[56,0]] },
      { kind:'primary', width:9, pts:[[-24.75,-90],[-24.75,90]] },
    ],
    features:{ path:[[[24.15,-90],[24.15,90]]] },
  },world,{ stats });
  const cuts = [[-56,-30],[-19.5,22.5],[25.5,56]];
  assert.deepEqual(paths.map(w => w.pts),[-4.6,4.6].flatMap(z => cuts.map(([a,b]) => [[a,z],[b,z]])));
  assert.equal(stats.sources,2);
  assert.equal(stats.split,4);
  const peds = new Peds(paths,world,{rng:()=>.3,streetLife:true});
  // Spawn and idle decisions reuse the same index with a narrower buffer.
  assert.equal(peds._clearForStop(-20,0),false);
  assert.equal(peds._clearForStop(-20,8),false);
  assert.equal(peds._clearForStop(-19.8,8),true);
  const nearby = peds._roadGrid.near(-22,1);
  assert.equal(nearby.length,2);
  assert.equal(new Set(nearby).size,nearby.length);
});

test('clipping keeps all the corners between cuts and resets excluded polygons for every leg', () => {
  const paths = buildWalkways({
    features:{ footpath:[[[-16,0],[0,0],[0,16],[16,16]],[[4,32],[16,32]]] },
    zones:[square('childcare',-8,-2),square('school',4,14),square('playground',-2,5),square('park',8,30)],
  },world);
  assert.deepEqual(paths.map(w => w.pts),[
    [[-16,0],[-8.5,0]], [[-4,0],[0,0],[0,4.5]],
    [[0,9],[0,16],[3.5,16]], [[8,16],[16,16]], [[4,32],[16,32]],
  ]);
});

test('offset paths and diagonal streets retain the exact segment distance test inside a bucket', () => {
  // This survey crosses a diagonal while the original centre line stays
  // well away. A point in a segment bounding box can be perfectly safe.
  const course = {
    roads:[
      { kind:'tertiary', width:7, pts:[[-48,12],[48,12]],
        sidewalkSurvey:{ left:{width:1.2,pts:[[-48,0],[48,0]]} } },
      { kind:'primary', width:12, pts:[[-48,-48],[48,48]] },
    ],
    features:{ footpath:[[[-48,1],[48,1]]] },
  };
  const paths = buildWalkways(course,world);
  assert.deepEqual(paths.map(w => w.pts),[
    [[-48,1],[48,1]], [[-48,0],[-9.5,0]], [[9.5,0],[48,0]],
  ]);
  const crowd = new Peds(paths,world,{rng:()=>.3,streetLife:true});
  for (let x=-40;x<=40;x+=.25) {
    assert.equal(crowd._clearForStop(x,0),Math.abs(x)/Math.SQRT2 >= 6.38);
  }
});
