import test from 'node:test';
import assert from 'node:assert/strict';
import {makeWorld,resident,tickWorld,worldToJSON,worldFromJSON,cancelAction} from '../src/simulation.js';

function decision(id, overrides={}, rng=.75){
  const world=makeWorld();
  for(const p of world.residents) Object.assign(p,{idle:0,hunger:78,energy:83,social:45});
  const actor=resident(world,id);
  Object.assign(actor,{x:0,z:0,idle:100,...overrides});
  tickWorld(world,.1,()=>rng);
  return {world,actor};
}
test('same needs, different social preferences',()=>{
  assert.equal(decision('noe').actor.action.kind,'talk');
  assert.equal(decision('ines').actor.action.kind,'walk');
});
test('physiological needs retain priority for all traits',()=>{
  for(const id of ['lea','noe','ines','sacha']){
    assert.equal(decision(id,{social:15}).actor.action.kind,'talk');
    assert.equal(decision(id,{hunger:30,social:15}).actor.action.kind,'meal');
    assert.equal(decision(id,{energy:30,social:15}).actor.action.kind,'rest');
  }
});
test('curious resident explores farther than dreamy resident',()=>{
  const a=decision('lea',{social:90},.7).actor.target;
  const b=decision('sacha',{social:90},.7).actor.target;
  assert.ok(Math.hypot(a.x,a.z)>Math.hypot(b.x,b.z));
});
test('v1 save and cancellation preserve compatibility',()=>{
  const {world}=decision('noe');
  const restored=worldFromJSON(worldToJSON(world));
  assert.equal(restored.version,1);
  assert.equal(resident(restored,'noe').action.kind,'talk');
  assert.equal(cancelAction(restored,'noe'),true);
  assert.equal(resident(restored,'noe').action,null);
});
