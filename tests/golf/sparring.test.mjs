import test from 'node:test';
import assert from 'node:assert/strict';
import { Sparring, RIVALS, TARGET, PARRY_WINDOW } from '../../public/golf/js/sparring.js';

function start(level = 0) {
  const game = new Sparring(level);
  game.start();
  return game;
}
function advance(game, until, input = () => [0,false], dt = 1/60) {
  for (let frame=0; frame*dt<60; frame++) {
    if (until(game)) return;
    game.step(dt, ...input(game, frame));
  }
  assert.fail('Expected event did not arrive');
}
const end = g => g.phase === 'done';
const green = g => g.incoming != null && g.incoming < PARRY_WINDOW-.05;

test('The bell starts play, the clock settles a draw, and score freezes at the end',()=>{
  const g = new Sparring();
  g.press('jab');
  g.step(.12,1,true);
  assert.equal(g.time,0);
  assert.equal(g.buffer,undefined);
  g.start();
  g.remaining = .05;
  g.step(.1);
  assert.equal(g.result,'Draw');
  assert.equal(g.phase,'done');
  g.press('cross');
  g.step(.12);
  assert.equal(g.attempts,0);
});

test('Holding guard can block but never parries automatically after fatigue',()=>{
  for (const level of [0,1,2]) {
    const g = start(level);
    advance(g,game=>game.feedback?.kind==='block',()=>[0,true]);
    assert.equal(g.foe.points,0);
    advance(g,end,()=>[0,true]);
    assert.equal(g.result,'Loss');
    assert.equal(g.parries,0);
    assert.ok(g.me.energy>=0 && g.me.energy<=100);
  }
});

test('A single guard tap during the green cue opens a scoring response at varied frame rates',()=>{
  for (const [level] of RIVALS.entries()) for(const dt of [1/15,1/60,1/120]) {
    const g=start(level);
    advance(g,end,game=>{
      if(green(game)&&!game.me.guard) game.press('guard');
      if(game.me.counter>0) game.press('cross');
      return [];
    },dt);
    assert.equal(g.result,'Win');
    assert.equal(g.counters,4);
    assert.equal(g.parries,g.counters);
    assert.equal(g.me.points, TARGET);
    assert.equal(g.foe.points,0);
  }
});

test('A buffered cross links after the jab, while an early repeat cannot queue forever',()=>{
  const g = start();
  advance(g,game=>game.cue && game.distance<1.13);
  g.press('jab');
  advance(g, game=>game.me.age>.238);
  assert.equal(g.me.points,1);
  g.press('cross');
  advance(g,game=>game.combos===1);
  assert.equal(g.me.points,4);
  g.press('jab');
  advance(g,game=>!game.me.move);
  assert.equal(g.attempts,2);
});

test('Later rivals punish single-button repetition. Footwork respects both ropes.',()=>{
  for (const level of [1,2]) {
    const g=start(level);
    advance(g,end,(game,i)=>{
      if(i%12===0)game.press('cross');
      assert.ok(game.distance>1.06);
      return [];
    });
    assert.equal(g.result,'Loss');
    assert.ok(g.foe.points >= TARGET);
  }
  for(const sign of [-1,1]){
    const g = start();
    advance(g,end,game=>{
      assert.ok(game.me.x>=-2.43 && game.foe.x<=2.43 && game.distance>1.06);
      return [sign];
    });
    assert.equal(g.result,'Loss');
  }
});
