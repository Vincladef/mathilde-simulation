import test from 'node:test';
import assert from 'node:assert/strict';
import {HOUSES,BENCHES,isWalkable,segmentClear,findRoute} from '../src/navigation.js';
import {makeWorld,resident,tickWorld,restAtBench,cancelAction,worldFromJSON,worldToJSON,moveResident} from '../src/simulation.js';

test('navigation avoids the footprint of a house without cutting corners',()=>{
  const start={x:-18,z:9},end={x:-18,z:24};
  assert.equal(isWalkable(HOUSES[0].x,HOUSES[0].z),false);
  assert.equal(segmentClear(start,end),false);
  const route=findRoute(start,end);
  assert.ok(route&&route.length>1,'A* must find a detour');
  let previous=start;
  for(const waypoint of route){
    assert.equal(isWalkable(waypoint.x,waypoint.z),true);
    assert.equal(segmentClear(previous,waypoint),true);
    previous=waypoint;
  }
  assert.deepEqual(previous,end);
});

test('blocked route endpoints are rejected by pathfinder and projected by player movement',()=>{
  const world=makeWorld();
  const lea=resident(world,'lea');
  const inside={x:HOUSES[0].x,z:HOUSES[0].z};
  assert.equal(findRoute({x:lea.x,z:lea.z},inside),null);
  assert.equal(moveResident(world,'lea',inside.x,inside.z),true);
  assert.equal(isWalkable(lea.target.x,lea.target.z),true);
});

test('rest begins only after arriving at a real bench and is interruptible',()=>{
  const world=makeWorld(),lea=resident(world,'lea');
  lea.x=-9;lea.z=6.5;lea.energy=25;
  assert.equal(restAtBench(world,'lea','west'),true);
  assert.deepEqual(lea.target,BENCHES[0].stand);
  const before=lea.energy;
  tickWorld(world,1,()=>.5);
  assert.equal(lea.action.phase,'travel');
  assert.ok(lea.energy<=before,'walking does not restore energy');
  tickWorld(world,1,()=>.5);
  assert.equal(lea.action.phase,'resting');
  const atBench=lea.energy;
  tickWorld(world,1,()=>.5);
  assert.ok(lea.energy>atBench);
  assert.equal(cancelAction(world,'lea'),true);
  const afterCancel=lea.energy;
  tickWorld(world,1,()=>.5);
  assert.ok(lea.energy<=afterCancel,'restoration ends when cancelled');
});

test('tired neighbor chooses a bench autonomously',()=>{
  const world=makeWorld(),noe=resident(world,'noe');
  noe.energy=27;
  tickWorld(world,1,()=>.6);
  assert.equal(noe.action?.kind,'rest');
  assert.ok(noe.target);
});

test('v1 save restores invalid position safely and preserves the actor state',()=>{
  const world=makeWorld(),lea=resident(world,'lea');
  lea.x=-18;lea.z=17;lea.hunger=39;
  const old=JSON.parse(worldToJSON(world));
  old.version=1;
  const restored=worldFromJSON(JSON.stringify(old));
  assert.equal(isWalkable(resident(restored,'lea').x,resident(restored,'lea').z),true);
  assert.equal(resident(restored,'lea').hunger,39);
});

test('resting state survives a save and reload without duplicating recovery',()=>{
  const world=makeWorld(),lea=resident(world,'lea');
  lea.x=-9;lea.z=8.7;lea.energy=30;
  assert.equal(restAtBench(world,'lea','west'),true);
  tickWorld(world,.5,()=>.5);
  assert.equal(lea.action.phase,'resting');
  const restored=worldFromJSON(worldToJSON(world));
  const resumed=resident(restored,'lea');
  assert.equal(resumed.action.kind,'rest');
  assert.equal(resumed.action.phase,'resting');
  const energy=resumed.energy;
  tickWorld(restored,1,()=>.5);
  assert.ok(resumed.energy>energy);
});

test('bench capacity includes travelers and cancellation releases a stable slot',()=>{
  const world=makeWorld();
  assert.equal(restAtBench(world,'lea','west'),true);
  assert.equal(restAtBench(world,'noe','west'),true);
  assert.equal(resident(world,'lea').action.slotId,0);
  assert.equal(resident(world,'noe').action.slotId,1);
  assert.equal(restAtBench(world,'ines','west'),false);
  assert.equal(restAtBench(world,'ines'),true);
  assert.equal(resident(world,'ines').action.benchId,'east');
  const restored=worldFromJSON(worldToJSON(world));
  assert.equal(resident(restored,'noe').action.slotId,1);
  assert.equal(cancelAction(restored,'lea'),true);
  assert.equal(restAtBench(restored,'sacha','west'),true);
  assert.equal(resident(restored,'sacha').action.slotId,0);
  assert.equal(resident(restored,'noe').action.slotId,1);
});
