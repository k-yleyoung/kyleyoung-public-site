import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { People } from '../../public/golf/js/people.js';
import { GroundContacts } from '../../public/golf/js/ground-contacts.js';
import { cleanStyle, CLASSIC, validStyle, saveStyle, savedStyle } from '../../public/golf/js/appearance.js';
import { RoamNet } from '../../public/golf/js/roam-net.js';
import { intentFrom } from '../../public/golf/js/roam-core.js';
import { NeighborGreeting, neighborInView } from '../../public/golf/js/neighbor.js';
import { localForecast } from '../../public/golf/js/seasonal-weather.js';
import { streetSeed } from '../../public/golf/js/street-gestures.js';

const camera = new Vector3(0, 1.7, 3);
const walker = { id: 11, civilian: true, x: 0, y: 0, z: 0, heading: 0, anim: 'idle', look: [1, 4, 2, 13] };
const local = { ...walker, civilian: false, id: 'local-avatar', face: 14, outfit: 1, pack: true };
const read = (mesh, i = 0) => {
  const m = new Matrix4();
  mesh.getMatrixAt(i, m);
  return m;
};

test('near clothing, hand and face batches appear together and release slots on a distance change', () => {
  const a = new People(3);
  try {
    a.begin(0, camera);
    a.add(local);
    a.add({ ...walker, z: -36 });
    a.add({ ...walker, id: 14, z: -80 });
    a.end();
    const p = a.parts;
    for (const name of ['portrait-glasses', 'portrait-skin-2', 'portrait-beard-2', 'fingersL', 'fingersR'])
      assert.equal(p[name].count, 1, name);
    assert.ok(p.daypack.count && p.jacket.count);
    assert.equal(p.head.count, 2);
    assert.equal(p.torso.count, 3);
    assert.equal(p.head.material, p['portrait-skin-2'].material);
    a.begin(1, camera);
    a.add({ ...local, z: -100 });
    a.end();
    for (const name of ['daypack', 'jacket', 'portrait-glasses', 'wave', 'fingersL', 'gripR'])
      assert.equal(p[name].count, 0, name);
    assert.equal(p.head.count, 1);
    a.begin(2, camera);
    a.add({ ...local, noHead: true });
    a.end();
    assert.ok(!p.head.count && !p['portrait-skin-2'].count);
  } finally {
    a.dispose();
  }
});

test('a rainy crowd shares bounded batches and keeps props in the free hand', () => {
  const a = new People(32);
  try {
    const weather = localForecast({ time: 7 }, 'rain');
    assert.ok(weather.rain > 0.7 && weather.wetness > 0.9);
    function populate(anim, rain) {
      a.begin(2, camera, { rain });
      for (let id = 1; id <= 32; id++) a.add({ ...walker, id, x: id * 0.05, anim, t: id * 0.6 });
      a.end();
      for (const mesh of a.list) {
        assert.ok(mesh.count <= mesh.instanceMatrix.count);
        assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
        assert.equal(mesh.geometry.getAttribute('aTextile').count, mesh.geometry.getAttribute('position').count);
      }
    }
    populate('carry-walk', weather.rain);
    const p = a.parts;
    assert.equal(p.bag.count, 32);
    assert.equal(p.gripL.count, 32);
    assert.ok(p.umbrella.count > 12 && p.umbrella.count < 32);
    // An umbrella handle sits in a fist; a coffee cup in its own cupped hand (npc-hands.js).
    assert.equal(p.gripR.count, p.umbrella.count);
    assert.equal(p.fingersCup.count, p.coffee.count);
    // Shared per-style hair-card, per-face brow and hand-pose batches: still a fixed set, not per person.
    assert.ok(a.list.filter((m) => m.count).length < 56);
    populate('idle', 0);
    assert.ok(p.phone.count > 0 && p.coffee.count > 0 && p.umbrella.count === 0);
    populate('flee', 1);
    for (const name of ['phone', 'coffee', 'umbrella', 'bag']) assert.equal(p[name].count, 0);
    assert.equal(new Set(Array.from({ length: 128 }, (_, i) => streetSeed(i))).size, 128);
  } finally {
    a.dispose();
  }
});

test('weight shifts keep the resting shoes fixed on a slope and their short shadows follow them', () => {
  const a = new People(1);
  const floorAt = (x, z) => 0.07 * x - 0.03 * z;
  const c = (a.contacts = new GroundContacts({ heightAt: floorAt, normalAt: () => [-0.07, 1, 0.03] }));
  try {
    const still = [];
    for (const t of [0, 1.2, 2.5, 3.9]) {
      c.begin(0, 0);
      a.begin(t, camera);
      a.add({ ...local, t, floorAt });
      a.end();
      c.end();
      assert.equal(c.mesh.count, 3);
      for (const i of [0, 1]) {
        const foot = new Vector3().setFromMatrixPosition(read(a.parts.shoe, i));
        if (!still[i]) still[i] = foot;
        assert.ok(still[i].distanceTo(foot) < 1e-5);
        const contact = read(c.mesh, i + 1);
        assert.ok(c.cast.getZ(i + 1) < 0);
        assert.ok(Math.hypot(contact.elements[12] - foot.x, contact.elements[14] - foot.z) < 0.075);
      }
    }
    c.begin(0, 0);
    c.sole(new Matrix4().makeTranslation(0, 0.6, 0), 1, 0);
    assert.equal(c.mesh.count, 0);
  } finally {
    a.dispose();
    c.mesh.geometry.dispose();
    c.mesh.material.dispose();
    c.mesh.dispose();
  }
});

test('guest appearance messages preserve old palette data and discard untrusted wardrobe keys', () => {
  const guest = { connected: true },
    net = { remote: new Map([['s', guest]]) };
  const style = { outfit: 2, pack: true, face: 13 };
  for (const wrong of [{ ...style, face: 16 }, { ...style, outfit: 3 }, { ...style, pack: 1 }, null, 1]) {
    assert.ok(!validStyle(wrong));
    assert.equal(cleanStyle(wrong), CLASSIC);
  }
  const send = (extra) => RoamNet.prototype.onEv.call(net, { from: 's', k: 'appearance', look: walker.look, ...extra });
  send({ style: { ...style, hidden: true } });
  assert.deepEqual(guest.wardrobe, style);
  send({});
  assert.deepEqual(guest.look, walker.look);
  assert.equal(guest.wardrobe, CLASSIC);
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let data;
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        setItem(k, v) {
          assert.equal(k, 'cta.wardrobe.v1');
          data = v;
        },
        getItem() {
          return data;
        },
      },
    });
    assert.ok(saveStyle(style));
    assert.deepEqual(savedStyle(), style);
    data = '{';
    assert.equal(savedStyle(), CLASSIC);
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else delete globalThis.localStorage;
  }
});

test('a passerby returns a greeting after a delay, without interrupting walking or repeating it', () => {
  const target = { id: 21, x: 150, y: 10, z: 1576, heading: Math.PI, state: 'walk' };
  const player = { mode: 'foot', x: 150, z: 1579, y: 10 };
  const replies = [];
  const r = {
    player,
    systems: { peds: { peds: [target] } },
    world: { buildingAt: () => null },
    loadout: { holstered: true },
    hud: { showNotice: (text) => replies.push(text) },
    time: 1,
    cam: { yaw: 0 },
  };
  const g = new NeighborGreeting();
  assert.ok(intentFrom({ pad: {}, padPressed: new Set(['left']) }).greet, 'D-pad left; the left stick press crouches');
  g.update(r, intentFrom({ pressed: new Set(['KeyH']) }));
  assert.equal(replies.length, 0);
  r.time += 0.39;
  g.update(r, {});
  assert.equal(replies.length, 1);
  assert.ok(g.weight() > g.weight(target));
  r.time += 0.33;
  g.update(r, { greet: true });
  assert.equal(g.weight(target), 1);
  r.time += 1.6;
  g.update(r, { greet: true });
  assert.equal(g.weight(), 0);
  assert.equal(replies.length, 1);
  for (const patch of [{ z: 1582 }, { y: 15 }, { state: 'flee' }, { heading: 0 }])
    assert.equal(neighborInView(player, 0, [{ ...target, ...patch }], r.world), null);
  assert.equal(neighborInView(player, 0, [target], { buildingAt: () => true }), null);
  assert.equal(target.state, 'walk');
});

test('a second greeting marks the recommended open venue only by choice and keeps other routes intact', () => {
  const ped={id:21,x:150,y:10,z:1576,heading:Math.PI,state:'walk'};
  const build=() => ({
    player:{mode:'foot',x:150,z:1579,y:10},systems:{peds:{peds:[ped]}},cam:{yaw:0},
    time:1,hud:{showNotice:()=>{}},loadout:{holstered:true},world:{buildingAt:()=>null},
    town:{state:{},doors:{cinema:{x:213,z:-1416,allowed:true},lanes:{x:158,z:-1276,allowed:false}}},
    visibleWeather:{time:309,night:.9},
  });
  for (const action of ['mark','timeout','other route','mission','touch']) {
    const r=build(),g=new NeighborGreeting();
    g.update(r,{greet:true});
    r.time+=.4;
    g.update(r,{});
    assert.equal(g.tip.id,'cinema');
    assert.equal(r.town.waypoint,undefined);
    if(action==='mission') r.town.state.active={id:'trip'};
    if(action==='other route') r.town.waypoint='dealer';
    if(action==='timeout') r.time+=7;
    if(action==='touch') g.tapped=true;
    r.time+=.7;
    g.update(r,{greet:action!=='touch'});
    assert.equal(r.town.waypoint,action==='mark'||action==='touch'?'cinema':action==='other route'?'dealer':undefined);
    assert.equal(g.tip,null);
  }
});
