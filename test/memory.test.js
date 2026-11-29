import test from 'node:test';
import assert from 'node:assert/strict';
import {makeWorld,resident,talkTo,tickWorld,worldToJSON,worldFromJSON} from '../src/simulation.js';

test('refusal creates a negative memory and reduces relationship',()=>{
  const w=makeWorld(), a=resident(w,'lea'), b=resident(w,'ines');
  b.social=90; a.x=b.x; a.z=b.z;
  assert.ok(talkTo(w,'lea','ines'));
  tickWorld(w,1,()=>0);
  assert.equal(w.relations['ines:lea'],6);
  assert.equal(a.memories[0].valence,-1);
  assert.equal(a.memories[0].otherId,'ines');
  assert.equal(resident(worldFromJSON(worldToJSON(w)),'lea').memories[0].valence,-1);
});
test('recent refusal changes autonomous partner; expired refusal does not',()=>{
  function choice(age){
    const w=makeWorld(), a=resident(w,'lea');
    a.social=20;a.idle=24;
    if(age!==null)a.memories=[{text:'Refus',kind:'conversation',otherId:'noe',valence:-1,minute:w.minute-age}];
    tickWorld(w,1,()=>0);
    return a.action?.to;
  }
  assert.equal(choice(null),'noe');
  assert.equal(choice(10),'ines');
  assert.equal(choice(120),'noe');
});
