import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group, Matrix4, Quaternion, Vector3} from 'three';
import {Exotics, EXOTICS} from '../../public/golf/js/exotics.js';
import {BAYS, TOWER} from '../../public/golf/js/local-tower.js';

function fixture() {
  const manager = new Exotics(new Group());
  const requests = [];
  manager.loader.load = url => requests.push(url.split('/').at(-1));
  const eye = new Vector3(0,2,0);
  const orientation = new Quaternion();
  const draw = (time, cars, focus) => {
    manager.begin(eye, orientation, focus);
    for (const [name,x,y,z] of cars) manager.place(name,new Matrix4().makeTranslation(x,y,z));
    manager.end(time);
  };
  return {manager, requests, eye, orientation, draw};
}

test('passing Dale never downloads an unseen tower collection',()=>{
  const {draw,eye,requests} = fixture();
  const cars = EXOTICS.map((name,i)=>[name,BAYS[i].x,BAYS[i].floor*4.4,BAYS[i].z]);
  for(let i=0;i<240;i++){
    eye.set(28+i*.25,2,TOWER[1]+5);
    draw(i/60,cars);
  }
  assert.deepEqual(requests,[]);
});

test('only the closest subject in view on this deck loads, even while the camera is moving',()=>{
  const {draw,requests,orientation,manager} = fixture();
  const lineup = [['supra',0,0,7],['gt3',0,-4.4,-3],['f40',0,4.4,-4],['f1',0,0,-18],['divo',0,0,-9]];
  draw(0,lineup);
  draw(.1,lineup);
  assert.deepEqual(requests,[]);
  draw(.2,lineup,'park:94830');
  assert.deepEqual(requests,['divo.glb']);
  orientation.setFromAxisAngle(new Vector3(0,1,0),Math.PI);
  draw(.4,lineup);
  draw(.7,lineup);
  assert.deepEqual(requests,['divo.glb']);
  manager.busy=false;
  draw(.8,[]);
  draw(1.1,[]);
  assert.deepEqual(requests,['divo.glb']);
  draw(1.2,lineup);
  draw(1.4,lineup);
  assert.deepEqual(requests,['divo.glb','supra.glb']);
});

test('lift selection outranks nearby bays and cycling past other decks starts no backlog',()=>{
  const {draw,manager,requests} = fixture();
  const lineup = [['f40',0,0,-9],['f1',0,4.4,-9],['tesla',0,8.8,8]];
  draw(0,lineup,'exotic:f40');
  draw(.08,lineup,'exotic:f1');
  draw(.13,lineup,'exotic:tesla');
  draw(.33,lineup,'exotic:tesla');
  assert.deepEqual(requests,['tesla.glb']);
  manager.busy=false;
  const car = new Group();
  manager.cars.set('tesla',car);
  draw(.6,lineup,'exotic:tesla');
  assert.equal(car.visible,true);
  assert.deepEqual(car.matrix.elements.slice(12,15),[0,8.8,8]);
  manager.begin(null,null,'exotic:tesla');
  assert.equal(manager.place('tesla',new Matrix4(),true),true);
  assert.equal(car.visible,false);
  manager.end(.9);
  assert.deepEqual(requests,['tesla.glb']);
});
