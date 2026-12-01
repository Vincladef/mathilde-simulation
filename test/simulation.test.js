import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RESIDENTS, makeWorld, tickWorld, moveResident, talkTo, greet, resident,
  returnHomeForMeal, cancelAction,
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

test('a greeting has a smaller social effect and lets the neighbor continue their activity',()=>{
  const play=(command)=>{
    const world=makeWorld();
    const lea=resident(world,'lea'), ines=resident(world,'ines');
    ines.x=lea.x+1;
    ines.z=lea.z;
    assert.ok(moveResident(world,'ines',ines.x+5,ines.z));
    assert.ok(command(world,'lea','ines'));
    tickWorld(world,.5,()=>.5);
    return {lea,ines,world,relation:world.relations[relationshipKey('lea','ines')]};
  };
  const greeting=play(greet);
  const discussion=play(talkTo);
  assert.equal(greeting.relation,13);
  assert.equal(discussion.relation,22);
  assert.ok(greeting.lea.social<discussion.lea.social);
  assert.equal(greeting.ines.action.kind,'walk');
  assert.equal(greeting.lea.action,null);
  assert.equal(greeting.lea.memories.length,0);
  assert.equal(greeting.world.events[0].text,'Léa et Inès ont échangé un salut.');
  assert.equal(greet(greeting.world,'lea','lea'),false);
});

test('a queued greeting survives a paused save and resolves once after resuming',()=>{
  const world=makeWorld(), lea=resident(world,'lea'), ines=resident(world,'ines');
  ines.x=lea.x+1;
  ines.z=lea.z;
  chooseSpeed(world,0);
  assert.ok(greet(world,'lea','ines'));
  const restored=worldFromJSON(worldToJSON(world));
  const key=relationshipKey('lea','ines');
  assert.deepEqual(resident(restored,'lea').action,{kind:'greet',to:'ines'});
  tickWorld(restored,1,()=>.5);
  assert.equal(restored.relations[key],undefined);
  chooseSpeed(restored,1);
  tickWorld(restored,1,()=>.5);
  tickWorld(restored,1,()=>.5);
  assert.equal(restored.relations[key],13);
  assert.equal(restored.events.filter(event=>event.text.includes('un salut')).length,1);
});

test('only one greeting per pair is rewarded for 60 minutes, even across a reload',()=>{
  let world=makeWorld();
  const inesKey=relationshipKey('lea','ines');
  const noeKey=relationshipKey('lea','noe');
  const greetNearby=(neighbor)=>{
    const lea=resident(world,'lea'), other=resident(world,neighbor);
    other.x=lea.x+1;
    other.z=lea.z;
    for (const actor of world.residents) actor.idle=0;
    assert.ok(greet(world,'lea',neighbor));
    tickWorld(world,1,()=>.5);
  };

  greetNearby('ines');
  const firstGreeting=world.minute;
  const social=resident(world,'lea').social;
  const inesSocial=resident(world,'ines').social;
  world=worldFromJSON(worldToJSON(world));
  for(let i=0;i<3;i++)greetNearby('ines');
  assert.equal(world.relations[inesKey],13);
  assert.equal(world.lastGreetingByPair[inesKey],firstGreeting);
  assert.ok(resident(world,'lea').social<social);
  assert.ok(resident(world,'ines').social<inesSocial);
  assert.match(resident(world,'lea').activity,/A déjà salué Inès/);
  assert.equal(world.events.filter(event=>event.text.includes('Inès ont échangé un salut')).length,1);

  greetNearby('noe');
  assert.equal(world.relations[noeKey],13);
  world.minute=firstGreeting+58;
  greetNearby('ines');
  assert.equal(world.relations[inesKey],13);
  greetNearby('ines');
  assert.equal(world.minute,firstGreeting+60);
  assert.equal(world.relations[inesKey],16);
  assert.equal(world.events.filter(event=>event.text.includes('Inès ont échangé un salut')).length,2);
});

test('an older save without greeting history still grants its first greeting',()=>{
  const old=JSON.parse(worldToJSON(makeWorld()));
  delete old.lastGreetingByPair;
  const world=worldFromJSON(JSON.stringify(old));
  const lea=resident(world,'lea'), ines=resident(world,'ines');
  ines.x=lea.x+1;
  ines.z=lea.z;
  assert.ok(greet(world,'lea','ines'));
  tickWorld(world,1,()=>.5);
  assert.equal(world.relations[relationshipKey('lea','ines')],13);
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

test('a requested meal waits for play and completes once after resuming a saved trip',()=>{
  const world=makeWorld(), lea=resident(world,'lea');
  Object.assign(lea,{x:0,z:0,hunger:62});
  chooseSpeed(world,0);
  assert.ok(returnHomeForMeal(world,'lea'));
  assert.equal(lea.activity,'Rentre pour manger');
  tickWorld(world,2,()=>.5);
  assert.equal(lea.hunger,62);
  assert.equal(lea.x,0);
  assert.equal(lea.z,0);

  chooseSpeed(world,1);
  tickWorld(world,1,()=>.5);
  assert.ok(Math.hypot(lea.x,lea.z)>0);
  assert.equal(lea.action.kind,'meal');
  const restored=worldFromJSON(worldToJSON(world));
  const traveler=resident(restored,'lea');
  assert.equal(traveler.action.requested,true);
  for(let i=0;i<20&&traveler.action?.kind==='meal';i++)tickWorld(restored,1,()=>.5);
  assert.equal(traveler.activity,'Vient de manger');
  assert.ok(traveler.hunger>95);
  tickWorld(restored,2,()=>.5);
  assert.equal(restored.events.filter(e=>e.text==='Léa a mangé à la maison à votre demande.').length,1);
  assert.equal(traveler.memories.filter(m=>m.text==='A pris un repas à la maison').length,1);
});

test('canceling a requested meal before arrival leaves hunger and the journal alone',()=>{
  const world=makeWorld(), lea=resident(world,'lea');
  lea.hunger=62;
  assert.ok(returnHomeForMeal(world,'lea'));
  assert.ok(cancelAction(world,'lea'));
  tickWorld(world,2,()=>.5);
  assert.ok(lea.hunger<62);
  assert.equal(lea.action,null);
  assert.equal(world.events.some(e=>e.text.startsWith('Léa a mangé')),false);
});

test('a legacy meal in progress still finishes as an autonomous decision',()=>{
  const world=makeWorld(), lea=resident(world,'lea');
  lea.hunger=38;
  lea.idle=24;
  tickWorld(world,1,()=>.5);
  assert.equal(lea.action.kind,'meal');
  const saved=JSON.parse(worldToJSON(world));
  delete saved.residents.find(p=>p.id==='lea').action.requested;
  const restored=worldFromJSON(JSON.stringify(saved));
  const traveler=resident(restored,'lea');
  for(let i=0;i<20&&traveler.action?.kind==='meal';i++)tickWorld(restored,1,()=>.5);
  assert.ok(traveler.hunger>80);
  assert.ok(restored.events.some(e=>e.text==='Léa a choisi de rentrer manger.'));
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
