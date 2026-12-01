import './style.css';
import {
  RESIDENTS, makeWorld, worldFromJSON, worldToJSON, tickWorld,
  resident, talkTo, greet, moveResident, returnHomeForMeal, restAtBench, cancelAction, chooseSpeed, relationshipKey
} from './simulation.js';
import { createNeighborhood } from './isometric.js';

const qaMemory = new URLSearchParams(location.search).get('qa') === 'memory';
const SAVE_KEY = qaMemory ? 'mathilde_qa_memory_v1' : 'mathilde_les_tilleuls_v1';
function memoryFixture(){
  const w=makeWorld();
  for(const p of w.residents){p.hunger=90;p.energy=90;p.idle=-1000;}
  const a=resident(w,'lea'), b=resident(w,'ines');
  a.x=0;a.z=0;a.social=20;b.x=1;b.z=0;b.social=95;
  chooseSpeed(w,0);
  return w;
}
let savedData = null;
try { savedData = window.localStorage.getItem(SAVE_KEY); } catch { /* private browsing */ }
const world = savedData ? worldFromJSON(savedData) : qaMemory ? memoryFixture() : makeWorld();
if(qaMemory)chooseSpeed(world,0);
let lastRunningSpeed = world.speed || 1;
const player = () => resident(world, 'lea');
const peopleById = Object.fromEntries(RESIDENTS.map(p => [p.id, p]));
let openNeighbor = null;
let toastTimeout = null;
let lastSavedAt = 0;
const escapeHtml = text => String(text ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const root = document.querySelector('#app');

root.innerHTML = [
  '<div class="game-shell">',
  '<div id="viewport" class="viewport" aria-label="Quartier interactif en vue isométrique"></div>',
  '<header class="topbar panel">',
  '  <div class="top-meta">',
  '    <button class="character-toggle" id="character-toggle" aria-expanded="false" aria-controls="game-menu">Léa</button>',
  '    <span class="clock" id="clock" data-testid="clock">LUNDI · 09:00</span>',
  '    <div class="speed-controls" aria-label="Vitesse de simulation"><button type="button" data-speed="0" aria-label="Pause" aria-keyshortcuts="Space">Ⅱ</button><button type="button" data-speed="1" class="active" aria-label="Vitesse normale" aria-keyshortcuts="1">1×</button><button type="button" data-speed="3" aria-label="Vitesse rapide" aria-keyshortcuts="3">3×</button></div>',
  '  </div>',
  '</header>',
  '<nav id="game-menu" class="game-menu panel" aria-label="Menu de Léa" hidden>',
  '  <button type="button" data-panel="character-panel" aria-expanded="false" aria-controls="character-panel">Personnage</button>',
  '  <button type="button" data-panel="district-panel" aria-expanded="false" aria-controls="district-panel">Voisins et journal</button>',
  '</nav>',
  '<aside id="character-panel" class="left-panel panel" hidden aria-label="Informations du personnage">',
  '  <div class="topline"><span class="caps">VOTRE FOYER</span><span class="corner-icon">⌂</span></div>',
  '  <div class="identity"><div class="avatar" aria-hidden="true">L</div><div><div class="mini">PERSONNAGE PRINCIPAL</div><h1>Léa Martin</h1><p class="muted">Curieuse · Aux Tilleuls</p></div></div>',
  '  <div class="separator"></div><div class="caps section-heading">SES BESOINS <span class="faint">/ EN DIRECT</span></div>',
  '  <div id="needs" data-testid="needs"></div>',
  '  <div class="separator"></div><div class="caps section-heading">EN CE MOMENT</div>',
  '  <div class="activity" id="player-activity"></div>',
  '  <div class="action-controls">',
  '    <button type="button" class="save-button" id="return-meal">Rentrer manger</button>',
  '    <button type="button" class="save-button" id="rest-bench">♧ &nbsp; Se reposer au banc</button>',
  '    <button type="button" class="save-button" id="cancel-action" aria-keyshortcuts="Escape">✕ &nbsp; Annuler l’activité</button>',
  '  </div>',
  '  <p class="muted">Espace : pause/reprise · 1/3 : vitesse · Échap : annuler</p><div class="separator"></div><div class="caps section-heading">SES SOUVENIRS</div>',
  '  <div class="memories" id="memories"></div>',
  '  <button type="button" class="save-button" id="save-game">◈ &nbsp; Sauvegarder la partie</button>',
  '  <div class="save-note" id="save-note" aria-live="polite"></div>',
  '</aside>',
  '<aside id="district-panel" class="right-panel panel" hidden aria-label="Vie du quartier">',
  '  <div class="caps section-heading section-between">VIE DU QUARTIER <span class="feed-beacon">● EN DIRECT</span></div>',
  '  <div id="feed" class="feed" data-testid="feed"></div>',
  '  <div class="separator"></div><div class="caps section-heading">VOS VOISINS</div>',
  '  <div id="neighbors" class="neighbors" data-testid="neighbors"></div>',
  '  <div id="person-actions" class="person-actions" hidden></div>',
  '</aside>',
  '<div id="toast" class="toast" role="status" aria-live="polite"></div>',
  '<div id="render-fallback" class="render-fallback" role="alert" hidden>La vue du quartier n’a pas pu se charger. Les commandes de simulation restent accessibles.</div>',
  '</div>'
].join('');

const $ = id => document.getElementById(id);
const panelButtons = [...document.querySelectorAll('[data-panel]')];
const characterToggle = $('character-toggle');
const gameMenu = $('game-menu');

function showPanel(id) {
  for (const button of panelButtons) {
    const open = button.dataset.panel === id;
    $(button.dataset.panel).hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }
}

function showMenu(open) {
  gameMenu.hidden = !open;
  characterToggle.setAttribute('aria-expanded', String(open));
  if (!open) showPanel();
}

characterToggle.addEventListener('click', () => showMenu(gameMenu.hidden));
for (const button of panelButtons) {
  button.addEventListener('click', () => {
    showPanel($(button.dataset.panel).hidden ? button.dataset.panel : undefined);
  });
}
$('viewport').addEventListener('pointerdown', () => showMenu(false));
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || gameMenu.hidden || event.defaultPrevented) return;
  event.preventDefault();
  showMenu(false);
  characterToggle.focus();
});

function notify(message){
  const box = $('toast');
  box.textContent = message;
  box.classList.add('visible');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => box.classList.remove('visible'), 2600);
}
function formatTime(minutes) {
  const d = Math.max(0, Math.floor(minutes));
  const day = ['LUNDI','MARDI','MERCREDI','JEUDI','VENDREDI','SAMEDI','DIMANCHE'][Math.floor(d / 1440) % 7];
  return day + ' · ' + String(Math.floor(d / 60) % 24).padStart(2,'0') + ':' + String(d % 60).padStart(2,'0');
}
function needRow(icon,label,value,tone) {
  const v = Math.max(0,Math.min(100,Number(value)||0));
  return '<div class="need"><div class="need-line"><span>' + icon + ' ' + label + '</span><strong>' + Math.floor(v) + '%</strong></div><div class="need-track"><div class="need-fill ' + tone + '" style="width:' + v + '%"></div></div></div>';
}
function updateUI() {
  $('clock').textContent = formatTime(world.minute);
  $('needs').innerHTML = needRow('◌','Faim',player().hunger,'hunger') +
    needRow('☼','Énergie',player().energy,'energy') +
    needRow('♡','Vie sociale',player().social,'social');
  $('player-activity').textContent = player().activity;
  $('memories').innerHTML = player().memories.length
    ? player().memories.slice(0,3).map(m => '<div class="memory">✧ ' + escapeHtml(m.text) + '</div>').join('')
    : '<div class="empty-note">Les souvenirs de Léa apparaîtront ici.</div>';
  $('feed').innerHTML = world.events.slice(0,5).map((e,i) =>
    '<div class="feed-item"><span class="feed-time">' + escapeHtml(formatTime(e.minute).split(' · ')[1]) +
    '</span><p>' + escapeHtml(e.text) + '</p></div>'
  ).join('');
  // Keep interactive DOM nodes stable. Re-creating them every frame breaks clicks.
  const neighborsElement = $('neighbors');
  for(const p of RESIDENTS.filter(p => p.id !== 'lea')) {
    const actor = resident(world,p.id);
    const relation = Math.floor(world.relations[relationshipKey('lea',p.id)] ?? 10);
    let button = neighborsElement.querySelector('[data-person="' + p.id + '"]');
    if(!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'neighbor';
      button.dataset.person = p.id;
      button.setAttribute('aria-label','Voir et parler avec ' + p.name);
      button.setAttribute('aria-controls','person-actions');
      button.innerHTML = '<span class="neighbor-avatar" style="--person-color:' + p.color + '">' + escapeHtml(p.name.slice(0,1)) + '</span>' +
        '<span class="neighbor-body"><strong>' + escapeHtml(p.name) + '</strong><small></small></span><span class="relation"></span>';
      neighborsElement.appendChild(button);
    }
    button.classList.toggle('neighbor-selected',openNeighbor===p.id);
    button.setAttribute('aria-expanded',String(openNeighbor===p.id));
    button.querySelector('.neighbor-body small').textContent = actor.activity;
    button.querySelector('.relation').textContent = '♡ ' + relation;
  }
  const active = $('person-actions');
  if (openNeighbor && peopleById[openNeighbor]) {
    const p = peopleById[openNeighbor];
    const current = resident(world,openNeighbor);
    active.hidden = false;
    if(active.dataset.person !== openNeighbor) {
      active.dataset.person = openNeighbor;
      active.innerHTML = '<div class="person-action-heading"><strong>' + escapeHtml(p.name) +
        '</strong><button type="button" class="close-action" id="close-person" aria-label="Fermer">×</button></div>' +
        '<div class="person-subtitle"></div>' +
        '<div class="neighbor-choices">' +
        '<button class="talk-button greet-button" type="button" id="greet-neighbor">Saluer ' + escapeHtml(p.name) + '</button>' +
        '<button class="talk-button" type="button" id="talk-neighbor">Discuter avec ' + escapeHtml(p.name) + '</button></div>';
    }
    active.querySelector('.person-subtitle').textContent = p.personality + ' · ' + current.activity;
  } else {
    active.hidden = true;
    if(active.dataset.person) {
      delete active.dataset.person;
      active.innerHTML = '';
    }
  }
  for(const button of document.querySelectorAll('[data-speed]')) {
    const active = Number(button.dataset.speed)===world.speed;
    button.classList.toggle('active',active);
    button.setAttribute('aria-pressed',String(active));
  }
}
function saveGame({silent=false}={}){
  try {
    window.localStorage.setItem(SAVE_KEY,worldToJSON(world));
    lastSavedAt=performance.now();
    if(!silent){
      $('save-note').textContent = 'Partie sauvegardée sur cet ordinateur';
      notify('Votre quartier a été sauvegardé.');
    }
    return true;
  } catch {
    if(!silent){
      $('save-note').textContent = 'Sauvegarde locale indisponible sur ce navigateur';
      notify('Sauvegarde locale indisponible.');
    }
    return false;
  }
}
function selectNeighbor(id) {
  if(id === 'lea'){
    notify('Léa est votre personnage principal.');
    return;
  }
  if(!peopleById[id])return;
  showMenu(true);
  showPanel('district-panel');
  openNeighbor=id;
  updateUI();
  $('greet-neighbor').focus();
}
function closeNeighbor() {
  const trigger=$('neighbors').querySelector('[data-person="' + openNeighbor + '"]');
  openNeighbor=null;
  updateUI();
  trigger?.focus();
}
$('neighbors').addEventListener('click',e=>{
  const button=e.target.closest('[data-person]');
  if(button)selectNeighbor(button.dataset.person);
});
$('person-actions').addEventListener('click',e=>{
  if(e.target.closest('#close-person')) {
    closeNeighbor();
    return;
  }
  const command=e.target.closest('#greet-neighbor, #talk-neighbor');
  if(!command||!openNeighbor)return;
  const greeting=command.id==='greet-neighbor';
  const neighbor=peopleById[openNeighbor];
  const start=greeting?greet:talkTo;
  if(start(world,'lea',openNeighbor)) {
    notify(greeting?'Léa va saluer ' + neighbor.name + '.':'Léa se dirige vers ' + neighbor.name + ' pour discuter.');
    closeNeighbor();
  } else notify('Léa ne peut pas rejoindre ' + neighbor.name + '.');
});
$('person-actions').addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  event.preventDefault();
  closeNeighbor();
});
$('return-meal').addEventListener('click',()=>{
  if(returnHomeForMeal(world,'lea'))notify('Léa rentre chez elle pour manger.');
  else notify('Léa ne peut pas rejoindre sa maison depuis cette position.');
  updateUI();
});
$('rest-bench').addEventListener('click',()=>{
  if(restAtBench(world,'lea'))notify('Léa rejoint le banc pour récupérer son énergie.');
  else notify('Aucun banc accessible depuis cette position.');
  updateUI();
});
function cancelPlayerAction(){
  if(cancelAction(world,'lea'))notify('Activité interrompue.');
  else notify('Aucune activité en cours.');
  updateUI();
}
$('cancel-action').addEventListener('click',cancelPlayerAction);
$('save-game').addEventListener('click',()=>saveGame());
function setSpeed(speed){
  chooseSpeed(world,speed);
  if(world.speed!==0)lastRunningSpeed=world.speed;
  updateUI();
  notify(world.speed===0?'Simulation en pause':('Vitesse : '+world.speed+'×'));
}
document.querySelectorAll('[data-speed]').forEach(button=>button.addEventListener('click',()=>setSpeed(Number(button.dataset.speed))));
document.addEventListener('keydown',event=>{
  if(event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey)return;
  if(event.target?.isContentEditable || event.target?.closest?.('input,textarea,select,button,a[href],[contenteditable]:not([contenteditable="false"]),[role="button"],[role="textbox"],[role="slider"],[role="combobox"]'))return;
  if(event.key===' '){event.preventDefault();setSpeed(world.speed===0?lastRunningSpeed:0);}
  else if(event.key==='1'||event.key==='3'){event.preventDefault();setSpeed(Number(event.key));}
  else if(event.key==='Escape'){event.preventDefault();cancelPlayerAction();}
});
document.title='Les Tilleuls · Le jeu de Mathilde';
let view;
try {
  view=createNeighborhood($('viewport'),world,{
    onGround(x,z){
      if(!moveResident(world,'lea',x,z))notify('Cette destination est inaccessible.');
      openNeighbor=null;
      updateUI();
    },
    onPerson(id){ selectNeighbor(id); },
    onBench(id){
      if(restAtBench(world,'lea',id))notify('Léa va se reposer sur le banc.');
      else notify('Le banc est inaccessible.');
      updateUI();
    }
  });
} catch(error) {
  console.error('Échec du rendu isométrique :',error);
  $('render-fallback').hidden=false;
}
updateUI();
if(savedData) $('save-note').textContent='Sauvegarde locale chargée';
else $('save-note').textContent='Nouvelle partie · Sauvegarde locale';
let previous=performance.now();
let lastUi=0;
function frame(now) {
  const delta=Math.min(Math.max(0,(now-previous)/1000),.1);
  previous=now;
  if(world.speed>0) tickWorld(world,delta * world.speed);
  if(view)view.draw();
  if(now-lastUi>260) {updateUI();lastUi=now;}
  if(now-lastSavedAt>15000)saveGame({silent:true});
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('pagehide',()=>saveGame({silent:true}));
window.__mathildeDebug=Object.freeze({
  getWorld:()=>JSON.parse(worldToJSON(world)),
  version:'0.3.0'
});

if(qaMemory){
  const snapshot=()=>JSON.parse(worldToJSON(world));
  const advance=(n=1,rng=.5)=>{
    chooseSpeed(world,1);
    try {for(let i=0;i<Math.min(240,Math.max(0,Math.floor(n)));i++)tickWorld(world,1,()=>rng);}
    finally {chooseSpeed(world,0);updateUI();}
    return snapshot();
  };
  const reset=()=>{Object.assign(world,memoryFixture());updateUI();return snapshot();};
  const refusal=()=>{reset();if(!talkTo(world,'lea','ines'))throw Error('Route inaccessible');return advance(1);};
  const compare=()=>{
    const a=resident(world,'lea');
    const base=structuredClone(world);
    const trial=(forget,age)=>{
      const w=structuredClone(base),p=resident(w,'lea');
      if(forget)p.memories=[];
      w.minute+=age;p.idle=24;p.hunger=90;p.energy=90;p.social=20;
      p.action=null;p.target=null;p.route=null;p.routeGoal=null;
      for(const other of w.residents)if(other.id!=='lea')other.idle=-1000;
      chooseSpeed(w,1);tickWorld(w,1,()=>.5);
      return {action:p.action,activity:p.activity,minute:w.minute};
    };
    return {memory:a.memories,withMemory:trial(false,0),control:trial(true,0),expired:trial(false,120)};
  };
  window.__mathildeMemoryQA=Object.freeze({reset,refusal,advance,compare,snapshot,save:()=>saveGame(),storageKey:SAVE_KEY});
  const panel=document.createElement('section');
  panel.style.cssText='position:fixed;bottom:12px;left:50%;transform:translateX(-50%);z-index:100;background:#fff;color:#222;padding:12px;max-width:90vw;border:1px solid #777;border-radius:8px';
  panel.innerHTML='<strong>QA mémoire sociale · sauvegarde isolée</strong> <button data-qa="reset">Reset</button> <button data-qa="refusal">Refus</button> <button data-qa="compare">Comparer</button> <button data-qa="save">Sauver</button> <a href="/">Retour au jeu</a><pre style="max-height:120px;overflow:auto;white-space:pre-wrap"></pre>';
  panel.addEventListener('click',e=>{const key=e.target.dataset.qa;if(!key)return;try{const result=window.__mathildeMemoryQA[key]();panel.querySelector('pre').textContent=JSON.stringify(key==='refusal'?{relation:world.relations[relationshipKey('lea','ines')],memories:player().memories,events:world.events}:key==='reset'?'Réinitialisé':result,null,2);}catch(err){panel.querySelector('pre').textContent=String(err);}});
  document.body.append(panel);
}
