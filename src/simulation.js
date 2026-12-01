import { BENCHES, homeApproach, nearestWalkable, findRoute, segmentClear } from './navigation.js';
// Coeur de la simulation, indépendant du rendu 3D.
// Les valeurs représentent un prototype ; elles ne prétendent pas reproduire une simulation de vie complète.
export const WORLD_VERSION = 1; // Save format v1 remains readable.
const GREETING_INTERVAL_MINUTES = 60;
export const RESIDENTS = [
  { id: 'lea', name: 'Léa', role: 'Votre personnage', home: [-18, 12], start: [-15, 8], color: '#d7856f', personality: 'Curieuse', autonomous: true },
  { id: 'noe', name: 'Noé', role: 'Voisin', home: [18, -13], start: [7, -4], color: '#678ba6', personality: 'Sociable', autonomous: true },
  { id: 'ines', name: 'Inès', role: 'Voisine', home: [16, 13], start: [13, 7], color: '#bb9c5e', personality: 'Indépendante', autonomous: true },
  { id: 'sacha', name: 'Sacha', role: 'Voisin', home: [-17, -14], start: [-8, -8], color: '#7d9a83', personality: 'Rêveuse', autonomous: true }
];
export const clamp = (value, min = 0, max = 100) => Math.min(max, Math.max(min, value));
export const relationshipKey = (a, b) => [a, b].sort().join(':');
export function makeWorld() {
  return {
    version: WORLD_VERSION, minute: 9 * 60, speed: 1, paused: false, selectedId: 'lea',
    residents: RESIDENTS.map(p => ({
      id: p.id, x: p.start[0], z: p.start[1], hunger: 78, energy: 83,
      social: p.id === 'lea' ? 65 : 42 + (p.id.length * 5), target: null,
      action: null, activity: 'Observe le quartier', idle: p.id === 'lea' ? 0 : 100,
      memories: [], step: 0, route: null, routeGoal: null
    })),
    relations: {}, lastGreetingByPair: {},
    events: [{ minute: 9 * 60, text: 'Bienvenue aux Tilleuls. La journée commence.' }]
  };
}
export function resident(world, id) { return world.residents.find(p => p.id === id); }
export function addEvent(world, text) {
  world.events.unshift({ minute: world.minute, text });
  world.events = world.events.slice(0, 12);
}
export function chooseSpeed(world, value) {
  world.speed = [0, 1, 3].includes(value) ? value : 1;
  world.paused = world.speed === 0;
}
function startAction(actor,destination,action,activity){
  const goal=nearestWalkable(destination.x,destination.z);
  if(!goal)return false;
  const route=findRoute(actor,goal);
  if(!route)return false; // Ne pas effacer l'ordre précédent si le lieu est inaccessible.
  actor.target=goal;
  actor.route=route;
  actor.routeGoal={...goal};
  actor.action=action;
  actor.activity=activity;
  actor.idle=0;
  return true;
}
export function moveResident(world,id,x,z){
  const actor=resident(world,id);
  if(!actor)return false;
  return startAction(actor,{x,z},{kind:'walk'},'Se promène');
}
function startMeal(actor,home,requested=false){
  return startAction(actor,homeApproach(home),{kind:'meal',requested},'Rentre pour manger');
}
export function returnHomeForMeal(world,id){
  const actor=resident(world,id);
  const person=RESIDENTS.find(p=>p.id===id);
  return !!actor&&!!person&&startMeal(actor,person.home,true);
}
function approachNeighbor(world,speakerId,listenerId,kind){
  const a=resident(world,speakerId),b=resident(world,listenerId);
  if(!a||!b||a.id===b.id)return false;
  const name=RESIDENTS.find(p=>p.id===b.id)?.name||'un voisin';
  return startAction(a,{x:b.x,z:b.z},{kind,to:b.id},
    (kind==='greet'?'Va saluer ':'Va voir ')+name);
}
export function talkTo(world,speakerId,listenerId){
  return approachNeighbor(world,speakerId,listenerId,'talk');
}
export function greet(world,speakerId,listenerId){
  return approachNeighbor(world,speakerId,listenerId,'greet');
}
function isNeighborAction(action){
  return action?.kind==='talk'||action?.kind==='greet';
}
function freeBenchSlot(world,actor,bench,preferred=null){
  const used=new Set(world.residents.filter(p=>p.id!==actor.id&&p.action?.kind==='rest'&&p.action.benchId===bench.id).map(p=>p.action.slotId));
  return [preferred,0,1].find(slot=>(slot===0||slot===1)&&!used.has(slot));
}
export function restAtBench(world,id,benchId=null){
  const actor=resident(world,id);
  if(!actor)return false;
  const benches=benchId===null?[...BENCHES].sort((a,b)=>Math.hypot(actor.x-a.stand.x,actor.z-a.stand.z)-Math.hypot(actor.x-b.stand.x,actor.z-b.stand.z)):BENCHES.filter(b=>b.id===benchId);
  for(const bench of benches){
    const slotId=freeBenchSlot(world,actor,bench,actor.action?.benchId===bench.id?actor.action.slotId:null);
    if(slotId===undefined)continue;
    if(startAction(actor,bench.stand,{kind:'rest',benchId:bench.id,slotId,phase:'travel'},'Va se reposer sur un banc'))return true;
  }
  return false;
}
export function cancelAction(world,id){
  const actor=resident(world,id);
  if(!actor||!actor.action)return false;
  actor.action=null;actor.target=null;actor.route=null;actor.routeGoal=null;
  actor.activity='Attend vos instructions';actor.idle=0;
  return true;
}
function finishTalk(world,actor,other){
  const key=relationshipKey(actor.id,other.id);
  const listener=RESIDENTS.find(p=>p.id===other.id);
  if(listener.personality==='Indépendante' && other.social>=85){
    world.relations[key]=clamp((world.relations[key]??10)-4);
    actor.memories.unshift({minute:world.minute,text:listener.name+' a préféré rester seule',kind:'conversation',otherId:other.id,valence:-1});
    actor.memories=actor.memories.slice(0,8);
    actor.activity='Conversation refusée';
    addEvent(world,listener.name+' a décliné la conversation avec '+RESIDENTS.find(p=>p.id===actor.id).name+'.');
    actor.action=null;actor.target=null;actor.route=null;actor.routeGoal=null;actor.idle=0;
    return;
  }
  world.relations[key]=clamp((world.relations[key]??10)+12);
  actor.social=clamp(actor.social+24);
  other.social=clamp(other.social+15);
  actor.activity='Discute avec '+RESIDENTS.find(p=>p.id===other.id).name;
  other.activity='En pleine conversation';
  const personName=RESIDENTS.find(p=>p.id===actor.id).name;
  const otherName=RESIDENTS.find(p=>p.id===other.id).name;
  actor.memories.unshift({minute:world.minute,text:'Une conversation avec '+otherName,kind:'conversation',otherId:other.id,valence:1});
  actor.memories=actor.memories.slice(0,8);
  other.memories.unshift({minute:world.minute,text:'Une conversation avec '+personName,kind:'conversation',otherId:actor.id,valence:1});
  other.memories=other.memories.slice(0,8);
  addEvent(world,personName+' et '+otherName+' ont discuté. Leur relation progresse.');
  actor.action=null;actor.target=null;actor.route=null;actor.routeGoal=null;actor.idle=0;
}
function finishGreeting(world,actor,other){
  const key=relationshipKey(actor.id,other.id);
  const otherName=RESIDENTS.find(p=>p.id===other.id).name;
  const lastGreeting=world.lastGreetingByPair[key];
  if(lastGreeting!==undefined&&world.minute-lastGreeting<GREETING_INTERVAL_MINUTES){
    actor.activity='A déjà salué '+otherName+' récemment';
    return;
  }
  world.lastGreetingByPair[key]=world.minute;
  const personName=RESIDENTS.find(p=>p.id===actor.id).name;
  world.relations[key]=clamp((world.relations[key]??10)+3);
  actor.social=clamp(actor.social+4);
  other.social=clamp(other.social+2);
  actor.activity='Vient de saluer '+otherName;
  addEvent(world,personName+' et '+otherName+' ont échangé un salut.');
}
// Provisional gameplay preferences, not psychometric scores.
const PERSONALITY_PREFERENCES = Object.freeze({
  Curieuse: { socialThreshold: 42, explorationSpan: 30 },
  Sociable: { socialThreshold: 60, explorationSpan: 22 },
  Indépendante: { socialThreshold: 25, explorationSpan: 22 },
  Rêveuse: { socialThreshold: 33, explorationSpan: 12 }
});
function chooseAutonomousAction(world,actor,random){
  const p=RESIDENTS.find(v=>v.id===actor.id);
  const preference=PERSONALITY_PREFERENCES[p.personality] ?? {socialThreshold:33,explorationSpan:22};
  let started=false;
  if(actor.hunger<40){
    started=startMeal(actor,p.home);
  } else if(actor.energy<45){
    started=restAtBench(world,actor.id);
  } else if(actor.hunger<55){
    started=startMeal(actor,p.home);
  } else if(actor.social<preference.socialThreshold){
    const others=world.residents.filter(v=>v.id!==actor.id&&!actor.memories.some(m=>m.kind==='conversation'&&m.valence===-1&&m.otherId===v.id&&Number.isFinite(m.minute)&&world.minute-m.minute>=0&&world.minute-m.minute<120));
    const friend=others[Math.floor(random()*others.length)]||others[0];
    if(friend)started=talkTo(world,actor.id,friend.id);
    else {
      started=moveResident(world,actor.id,actor.x+(random()-.5)*preference.explorationSpan,actor.z+(random()-.5)*preference.explorationSpan);
      if(started)actor.activity='Explore le quartier';
    }
  } else {
    started=moveResident(world,actor.id,actor.x+(random()-.5)*preference.explorationSpan,actor.z+(random()-.5)*preference.explorationSpan);
    if(started)actor.activity='Explore le quartier';
  }
  actor.idle=started?0:2; // Un objectif bloqué ne fait pas tourner la boucle en continu.
}
function arrival(world,actor){
  const action=actor.action;
  actor.target=null;actor.route=null;actor.routeGoal=null;actor.idle=0;
  if(action?.kind==='talk'){
    const other=resident(world,action.to);
    if(other)finishTalk(world,actor,other);
    else actor.action=null;
  } else if(action?.kind==='greet'){
    const other=resident(world,action.to);
    if(other)finishGreeting(world,actor,other);
    actor.action=null;
  } else if(action?.kind==='meal'){
    actor.action=null;
    actor.hunger=clamp(actor.hunger+46);
    actor.activity='Vient de manger';
    const name=RESIDENTS.find(p=>p.id===actor.id).name;
    actor.memories.unshift({minute:world.minute,text:'A pris un repas à la maison'});
    actor.memories=actor.memories.slice(0,8);
    addEvent(world,action.requested
      ? name+' a mangé à la maison à votre demande.'
      : name+' a choisi de rentrer manger.');
  } else if(action?.kind==='rest'){
    actor.action={...action,phase:'resting'};
    actor.activity='Se repose sur un banc';
  } else {
    actor.action=null;
    actor.activity='Profite du quartier';
  }
}
function walkAlongRoute(actor,minutes){
  let remaining=minutes*1.6;
  let steps=0;
  while(actor.route?.length&&remaining>0&&steps++<64){
    const next=actor.route[0],dx=next.x-actor.x,dz=next.z-actor.z;
    const dist=Math.hypot(dx,dz);
    if(dist<1e-6){actor.route.shift();continue;}
    const amount=Math.min(remaining,dist);
    actor.x+=dx/dist*amount;actor.z+=dz/dist*amount;
    actor.step+=amount;remaining-=amount;
    if(amount+1e-6>=dist){actor.x=next.x;actor.z=next.z;actor.route.shift();}
  }
}
export function tickWorld(world,simulatedMinutes,random=Math.random){
  if(!Number.isFinite(simulatedMinutes)||simulatedMinutes<=0||world.speed===0)return;
  const minutes=Math.min(simulatedMinutes,2);
  world.minute+=minutes;
  for(const actor of world.residents){
    actor.hunger=clamp(actor.hunger-minutes*.085);
    actor.energy=clamp(actor.energy-minutes*.024);
    actor.social=clamp(actor.social-minutes*.031);
    actor.idle+=minutes;
    if(actor.action?.kind==='rest'&&actor.action.phase==='resting'){
      const bench=BENCHES.find(b=>b.id===actor.action.benchId);
      if(!bench||![0,1].includes(actor.action.slotId)||freeBenchSlot(world,actor,bench,actor.action.slotId)!==actor.action.slotId){
        cancelAction(world,actor.id);continue;
      }
      actor.energy=clamp(actor.energy+minutes*3.1);
      actor.activity='Se repose sur un banc';
      if(actor.energy>=93){
        actor.action=null;actor.activity='A retrouvé son énergie';actor.idle=0;
        addEvent(world,RESIDENTS.find(p=>p.id===actor.id).name+' a repris des forces au parc.');
      }
      continue;
    }
    if(isNeighborAction(actor.action)){
      const other=resident(world,actor.action.to);
      if(other)actor.target={x:other.x,z:other.z};
      else {actor.action=null;actor.target=null;actor.route=null;actor.routeGoal=null;}
    }
    if(actor.target){
      const target=actor.target;
      const goalMoved=!actor.routeGoal||Math.hypot(actor.routeGoal.x-target.x,actor.routeGoal.z-target.z)>2.0;
      if(!actor.route||goalMoved){
        const route=findRoute(actor,target);
        if(!route){
          actor.action=null;actor.target=null;actor.route=null;actor.routeGoal=null;
          actor.activity='Destination inaccessible';actor.idle=0;
          continue;
        }
        actor.route=route;actor.routeGoal={...target};
      }
      const closeEnough=()=>Math.hypot(actor.x-target.x,actor.z-target.z)<=(isNeighborAction(actor.action)?2.45:.5)
        &&segmentClear(actor,target);
      if(!closeEnough())walkAlongRoute(actor,minutes);
      if(closeEnough())arrival(world,actor);
      else if(actor.route?.length===0){actor.route=null;} // cible mobile : recalcul borné au prochain tick
    } else if(!actor.action&&((actor.id!=='lea'&&actor.idle>=4)||(actor.id==='lea'&&actor.idle>=24))){
      chooseAutonomousAction(world,actor,random);
    }
  }
}
export function worldToJSON(world) {
  return JSON.stringify({
    version: WORLD_VERSION, minute: world.minute, speed: world.speed,
    selectedId: world.selectedId, residents: world.residents.map(({route,routeGoal,...actor})=>actor), relations: world.relations,
    lastGreetingByPair: world.lastGreetingByPair,
    events: world.events
  });
}
export function worldFromJSON(serialized) {
  try {
    const saved = JSON.parse(serialized);
    if (!saved || saved.version !== WORLD_VERSION || !Array.isArray(saved.residents)) return makeWorld();
    const world = makeWorld();
    if (typeof saved.minute === 'number' && Number.isFinite(saved.minute)) world.minute = clamp(saved.minute, 0, 1e7);
    chooseSpeed(world, saved.speed);
    if (RESIDENTS.some(p => p.id === saved.selectedId)) world.selectedId = saved.selectedId;
    for (const actor of world.residents) {
      const prev = saved.residents.find(p => p.id === actor.id);
      if (!prev || !Number.isFinite(prev.x) || !Number.isFinite(prev.z)) continue;
      const safe=nearestWalkable(prev.x,prev.z);
      if(!safe)continue;
      actor.x=safe.x;actor.z=safe.z;
      for (const key of ['hunger', 'energy', 'social']) if (Number.isFinite(prev[key])) actor[key] = clamp(prev[key]);
      actor.memories = Array.isArray(prev.memories) ? prev.memories.filter(m => m && typeof m.text === 'string').slice(0, 8).map(m => ({text:m.text,minute:m.minute,...(m.kind==='conversation' && RESIDENTS.some(p=>p.id===m.otherId && p.id!==actor.id) && [-1,1].includes(m.valence) && Number.isFinite(m.minute) && m.minute>=0 && m.minute<=world.minute ? {kind:m.kind,otherId:m.otherId,valence:m.valence}: {})})) : [];
      actor.activity = typeof prev.activity === 'string' ? prev.activity.slice(0, 90) : actor.activity;
      actor.target = prev.target && Number.isFinite(prev.target.x) && Number.isFinite(prev.target.z)
        ? nearestWalkable(prev.target.x,prev.target.z) : null;
      actor.action = isNeighborAction(prev.action) && RESIDENTS.some(p => p.id === prev.action.to && p.id !== actor.id)
        ? {kind:prev.action.kind,to:prev.action.to}
        : prev.action?.kind === 'meal' ? {kind:'meal',requested:prev.action.requested===true}
        : prev.action?.kind === 'walk' ? {kind:'walk'}
        : prev.action?.kind === 'rest' && BENCHES.some(b=>b.id===prev.action.benchId)
          ? {kind:'rest',benchId:prev.action.benchId,slotId:prev.action.slotId,phase:prev.action.phase==='resting'?'resting':'travel'} : null;
      actor.route=null;actor.routeGoal=null;
      if(actor.action?.kind==='rest'){
        const bench=BENCHES.find(b=>b.id===actor.action.benchId);
        const slotId=freeBenchSlot(world,actor,bench,actor.action.slotId);
        if(slotId===undefined){cancelAction(world,actor.id);}
        else actor.action.slotId=slotId;
      }
      if(actor.action?.kind==='rest' && actor.action.phase==='resting'){
        const bench=BENCHES.find(b=>b.id===actor.action.benchId);
        if(Math.hypot(actor.x-bench.stand.x,actor.z-bench.stand.z)>0.8){
          actor.action.phase='travel';actor.target={...bench.stand};
        }else actor.target=null;
      }
      if(actor.action && actor.action.phase!=='resting' && !actor.target)actor.action=null;
      actor.idle = Number.isFinite(prev.idle) ? clamp(prev.idle, 0, 1000) : 0;
    }
    world.relations = saved.relations && typeof saved.relations === 'object' && !Array.isArray(saved.relations) ? saved.relations : {};
    for (const [index, actor] of RESIDENTS.entries()) {
      for (const other of RESIDENTS.slice(index + 1)) {
        const key = relationshipKey(actor.id, other.id);
        const minute = saved.lastGreetingByPair?.[key];
        if (Number.isFinite(minute) && minute >= 0 && minute <= world.minute) {
          world.lastGreetingByPair[key] = minute;
        }
      }
    }
    world.events = Array.isArray(saved.events) ? saved.events.filter(e => typeof e.text === 'string').slice(0, 12) : world.events;
    return world;
  } catch { return makeWorld(); }
}
