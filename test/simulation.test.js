import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RESIDENTS, makeWorld, tickWorld, moveResident, talkTo, resident,
  chooseSpeed, worldToJSON, worldFromJSON, relationshipKey
} from '../src/simulation.js';

test('initial world contains four named residents and a controllable character',()=>{
  const world=makeWorld();
  assert.equal(world.residents.length,4);
  assert.deepEqual(world.residents.map(p=>p.id),RESIDENTS.map(p=>p.id));
  assert.equal(world.selectedId,'lea');
  assert.equal(world.minute,540);
  assert.equal(world.speed,1);
});

test('moving a resident changes its position and stays inside neighborhood bounds',()=>{
  const world=makeWorld();
  const lea=resident(world,'lea');
  const x=lea.x,z=lea.z;
  assert.equal(moveResident(world,'lea',400,-400),true);
  assert.deepEqual(lea.target,{x:30,z:-30});
  tickWorld(world,2,()=>.5);
  assert.ok(Math.hypot(lea.x-x,lea.z-z)>0.1);
  assert.ok(lea.x<=30&&lea.z>=-30);
  assert.equal(moveResident(world,'invalid',0,0),false);
});

test('autonomous NPC chooses an action without the player intervening',()=>{
  const world=makeWorld();
  const noe=resident(world,'noe');
  assert.equal(noe.target,null);
  tickWorld(world,1,()=>.8);
  assert.ok(noe.action);
  assert.ok(noe.target);
  const oldX=noe.x,oldZ=noe.z;
  tickWorld(world,1,()=>.8);
  assert.ok(noe.x!==oldX||noe.z!==oldZ);
});

test('talking updates both participants social needs, memories and their relationship',()=>{
  const world=makeWorld();
  const lea=resident(world,'lea');
  const noe=resident(world,'noe');
  noe.x=lea.x+1;
  noe.z=lea.z;
  assert.equal(talkTo(world,'lea','noe'),true);
  assert.equal(talkTo(world,'lea','lea'),false);
  tickWorld(world,.5,()=>.5);
  assert.equal(world.relations[relationshipKey('lea','noe')],22);
  assert.ok(lea.memories.some(m=>m.text.includes('Noé')));
  assert.ok(noe.memories.some(m=>m.text.includes('Léa')));
  assert.ok(world.events.some(e=>e.text.includes('discuté')));
  assert.ok(lea.social>65);
});

test('pause prevents simulated time and needs from progressing',()=>{
  const world=makeWorld();
  chooseSpeed(world,0);
  const time=world.minute,hunger=resident(world,'lea').hunger;
  tickWorld(world,1);
  assert.equal(world.minute,time);
  assert.equal(resident(world,'lea').hunger,hunger);
  chooseSpeed(world,3);
  assert.equal(world.speed,3);
  tickWorld(world,1);
  assert.equal(world.minute,time+1);
});

test('actions can be overridden by a later player order',()=>{
  const world=makeWorld();
  assert.equal(talkTo(world,'lea','noe'),true);
  assert.equal(resident(world,'lea').action.kind,'talk');
  assert.equal(moveResident(world,'lea',5,5),true);
  assert.equal(resident(world,'lea').action.kind,'walk');
});

test('save and restore preserve needs, positions, relationships, memories and clock',()=>{
  const world=makeWorld();
  const lea=resident(world,'lea');
  lea.hunger=31;
  lea.memories.unshift({minute:550,text:'Une promenade dans le parc'});
  world.relations[relationshipKey('lea','ines')]=64;
  moveResident(world,'lea',4,9);
  tickWorld(world,1,()=>.5);
  chooseSpeed(world,3);
  const restored=worldFromJSON(worldToJSON(world));
  assert.equal(restored.speed,3);
  assert.equal(restored.minute,world.minute);
  assert.equal(restored.relations[relationshipKey('lea','ines')],64);
  assert.equal(resident(restored,'lea').x,lea.x);
  assert.equal(resident(restored,'lea').z,lea.z);
  assert.equal(resident(restored,'lea').memories[0].text,'Une promenade dans le parc');
  assert.ok(resident(restored,'lea').hunger<31);
});

test('invalid saved content is rejected without throwing',()=>{
  assert.equal(worldFromJSON('bad JSON').residents.length,4);
  assert.equal(worldFromJSON(JSON.stringify({version:999,residents:[]})).residents.length,4);
});

test('movement and simulation values are bounded for invalid user input',()=>{
  const world=makeWorld();
  moveResident(world,'lea',Number.POSITIVE_INFINITY,-Infinity);
  assert.ok(Number.isFinite(resident(world,'lea').target.x));
  assert.ok(Number.isFinite(resident(world,'lea').target.z));
  chooseSpeed(world,999);
  assert.equal(world.speed,1);
});
