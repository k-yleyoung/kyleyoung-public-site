import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getIn, getOut, boardingPose, boardingDoor, stillOutside } from '../../public/golf/js/vehicle-boarding.js';
import { newVehicle, seatPosition, VEHICLES } from '../../public/golf/js/vehicle.js';
import { People } from '../../public/golf/js/people.js';
import { makeGolfer } from '../../public/golf/js/golfer.js';

const car = (kind = 'car', heading = .8) => { const v = newVehicle(kind, [10, -4], heading, { id: 'c' }); v.y = 1; return v; };
const beside = (v, across, along = 0) => [v.x + Math.cos(v.heading) * across + Math.sin(v.heading) * along, v.y, v.z + Math.sin(v.heading) * across - Math.cos(v.heading) * along];

test('getting in runs from where the player stood to the seat without a jump, and the door shuts after', () => {
  for (const kind of ['car', 'roadster', 'cart']) {
    for (const at of [beside(car(kind), -2.2, 1), beside(car(kind), 2.4, -1.5)]) {
      const v = car(kind), m = getIn(v, at, 5);
      let last = at, shut = 0, end = null;
      for (let t = 5; t < 7; t += 1 / 60) {
        const p = boardingPose(m, t);
        const door = boardingDoor(m, 'c', t);
        if (door) { assert.ok(door.every((u) => u >= 0 && u <= 1)); shut = Math.max(...door); }
        if (!p) { assert.equal(stillOutside(m, 'c', t), false); continue; }
        assert.ok(Math.hypot(p.x - last[0], p.z - last[2]) < .3 && Math.abs(p.y - last[1]) < .07, `${kind} jumps at ${t}`);
        last = [p.x, p.y, p.z]; end = p;
      }
      assert.ok(end.board > .97 && shut < .1, `${kind} ends seated with the door shut`);
      const seat = seatPosition(v, 0);
      assert.ok(Math.abs(end.y - seat[1]) < .05);
      if (VEHICLES[kind].openCabin) assert.ok(Math.hypot(end.x - seat[0], end.z - seat[2]) < .06);
      assert.equal(boardingDoor(m, 'c', 7), undefined);
      assert.equal(boardingDoor(m, 'another car', 5.3), undefined);
    }
  }
});

test('a car that pulls off at once takes its driver along; nothing waits for the body', () => {
  const v = car(), m = getIn(v, beside(v, -2), 0);
  assert.ok(boardingPose(m, .1));
  v.speed = 6;
  assert.equal(boardingPose(m, .1), null);
  assert.equal(stillOutside(m, 'c', .1), false);
  assert.ok(Math.max(...boardingDoor(m, 'c', .3)) < .01, 'no door hangs open on a moving car');
});

test('stepping out starts in the seat and ends exactly on the walker, wherever they have run to', () => {
  const v = car(), [x, y, z] = beside(v, -2.3), walker = { x, y, z }, m = getOut(v, walker, 0);
  const seat = seatPosition(v, 0), first = boardingPose(m, 0, walker);
  assert.ok(Math.hypot(first.x - seat[0], first.y - seat[1], first.z - seat[2]) < 1e-6 && first.board === 1);
  for (let t = 0; t < .39; t += .02) walker.x += .1;
  const late = boardingPose(m, .39, walker);
  assert.ok(Math.hypot(late.x - walker.x, late.z - walker.z) < .02);
  assert.equal(boardingPose(m, .41, walker), null);
});

test('a golf swing on the player\'s own body keeps both hands on the club and the soles on the grass', () => {
  const people = new People(2), golfer = makeGolfer(0xbb5269), m = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3();
  golfer.place([5, 2, 8], .7); golfer.setVisible(true);
  for (const club of ['DR', '7I', 'LW', 'PT']) {
    golfer.setClub(club);
    for (let s = -1; s <= 1.001; s += .125) {
      golfer.setSwing(s);
      people.begin(1);
      golfer.person(people, { id: 'me', look: [1, 0, 0, 1], outfit: -1 });
      people.end();
      golfer.group.updateMatrixWorld(true);
      for (const n of [0, 1]) {
        people.parts.forearm.getMatrixAt(n, m);
        golfer.group.getObjectByName(`${n ? 'trail' : 'lead'} hand`).getWorldPosition(w);
        assert.ok(v.set(0, -.318, 0).applyMatrix4(m).distanceTo(w) < .02, `${club} ${s}: hand ${n} on the grip`);
        people.parts.shoe.getMatrixAt(n, m);
        const heel = v.set(0, -.077, .055).applyMatrix4(m).y, toe = v.set(0, -.077, -.12).applyMatrix4(m).y;
        assert.ok(Math.min(heel, toe) > 1.98 && Math.min(heel, toe) < 2.06, `${club} ${s}: shoe ${n}`);
      }
    }
  }
  for (const name of ['golfer pelvis', 'golfer torso', 'lead shoe']) assert.equal(golfer.group.getObjectByName(name).visible, false, `${name}: the plain figure is put away`);
  assert.ok(golfer.group.visible, 'the club stays');
});

test('a rider opens the door by their own seat, and the driver stays at the wheel meanwhile', () => {
  const v = car('car');
  for (const [place, door] of [[1, 1], [2, 2], [3, 3]]) {
    const m = getIn(v, beside(v, place === 2 ? -2.2 : 2.2), 5, place), [sx, , sz] = seatPosition(v, place);
    const open = boardingDoor(m, 'c', 5 + m.walk + .1);
    assert.deepEqual(open.map((u) => u > 0), [0, 1, 2, 3].map((n) => n === door), `seat ${place}`);
    assert.equal(stillOutside(m, 'c', 5.05), false, 'the driver’s seat is taken all along');
    let last = null;
    for (let t = 5; t < m.until; t += 1 / 60) last = boardingPose(m, t) ?? last;
    assert.ok(Math.hypot(last.x - sx, last.z - sz) < .25, `ends on seat ${place}`);
  }
});
