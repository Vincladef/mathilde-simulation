// Coeur de la simulation, indépendant du rendu 3D.
// Les valeurs représentent un prototype ; elles ne prétendent pas reproduire une simulation de vie complète.
export const WORLD_VERSION = 1;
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
      memories: [], step: 0
    })),
    relations: {}, events: [{ minute: 9 * 60, text: 'Bienvenue aux Tilleuls. La journée commence.' }]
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
export function moveResident(world, id, x, z) {
  const p = resident(world, id);
  if (!p) return false;
  p.target = { x: clamp(x, -30, 30), z: clamp(z, -30, 30) };
  p.action = { kind: 'walk' };
  p.activity = 'Se promène';
  p.idle = 0;
  return true;
}
export function talkTo(world, speakerId, listenerId) {
  const a = resident(world, speakerId), b = resident(world, listenerId);
  if (!a || !b || a.id === b.id) return false;
  a.action = { kind: 'talk', to: b.id };
  a.target = { x: b.x, z: b.z };
  a.activity = 'Va voir ' + (RESIDENTS.find(p => p.id === b.id)?.name || 'un voisin');
  a.idle = 0;
  return true;
}
function finishTalk(world, actor, other) {
  const key = relationshipKey(actor.id, other.id);
  world.relations[key] = clamp((world.relations[key] ?? 10) + 12);
  actor.social = clamp(actor.social + 24);
  other.social = clamp(other.social + 15);
  actor.activity = 'Discute avec ' + RESIDENTS.find(p => p.id === other.id).name;
  other.activity = 'En pleine conversation';
  const personName = RESIDENTS.find(p => p.id === actor.id).name;
  const otherName = RESIDENTS.find(p => p.id === other.id).name;
  const memory = 'Une conversation avec ' + otherName;
  actor.memories.unshift({ minute: world.minute, text: memory });
  actor.memories = actor.memories.slice(0, 8);
  other.memories.unshift({ minute: world.minute, text: 'Une conversation avec ' + personName });
  other.memories = other.memories.slice(0, 8);
  addEvent(world, personName + ' et ' + otherName + ' ont discuté. Leur relation progresse.');
  actor.action = null; actor.target = null; actor.idle = 0;
}
function chooseAutonomousAction(world, actor, random) {
  const p = RESIDENTS.find(v => v.id === actor.id);
  if (actor.hunger < 54) {
    actor.target = { x: p.home[0] + 4, z: p.home[1] + 4 };
    actor.action = { kind: 'meal' };
    actor.activity = 'Rentre pour manger';
  } else if (actor.social < 33) {
    const others = world.residents.filter(v => v.id !== actor.id);
    const friend = others[Math.floor(random() * others.length)] || others[0];
    if (friend) talkTo(world, actor.id, friend.id);
  } else {
    actor.target = { x: clamp(actor.x + (random() - .5) * 22, -27, 27), z: clamp(actor.z + (random() - .5) * 22, -27, 27) };
    actor.action = { kind: 'walk' };
    actor.activity = 'Explore le quartier';
  }
  actor.idle = 0;
}
export function tickWorld(world, simulatedMinutes, random = Math.random) {
  if (!Number.isFinite(simulatedMinutes) || simulatedMinutes <= 0 || world.speed === 0) return;
  const minutes = Math.min(simulatedMinutes, 2);
  world.minute += minutes;
  for (const actor of world.residents) {
    actor.hunger = clamp(actor.hunger - minutes * .085);
    actor.energy = clamp(actor.energy - minutes * .024);
    actor.social = clamp(actor.social - minutes * .031);
    actor.idle += minutes;
    if (actor.action?.kind === 'talk') {
      const other = resident(world, actor.action.to);
      if (other) actor.target = { x: other.x, z: other.z };
      else { actor.action = null; actor.target = null; }
    }
    if (actor.target) {
      const dx = actor.target.x - actor.x, dz = actor.target.z - actor.z;
      const dist = Math.hypot(dx, dz);
      const radius = actor.action?.kind === 'talk' ? 2.45 : .5;
      if (dist > radius) {
        const step = Math.min(dist - radius, minutes * 1.6);
        actor.x += (dx / dist) * step;
        actor.z += (dz / dist) * step;
        actor.step += step;
      } else {
        const action = actor.action;
        actor.target = null; actor.action = null; actor.idle = 0;
        if (action?.kind === 'talk') {
          const other = resident(world, action.to);
          if (other) finishTalk(world, actor, other);
        } else if (action?.kind === 'meal') {
          actor.hunger = clamp(actor.hunger + 46);
          actor.activity = 'Vient de manger';
          const name = RESIDENTS.find(p => p.id === actor.id).name;
          actor.memories.unshift({ minute: world.minute, text: 'A pris un repas à la maison' });
          actor.memories = actor.memories.slice(0, 8);
          addEvent(world, name + ' a choisi de rentrer manger.');
        } else actor.activity = 'Profite du quartier';
      }
    } else if (actor.id !== 'lea' && actor.idle >= 4) {
      chooseAutonomousAction(world, actor, random);
    } else if (actor.id === 'lea' && actor.idle >= 24) {
      // Même le personnage contrôlé agit lorsque le joueur le laisse tranquille.
      chooseAutonomousAction(world, actor, random);
    }
  }
}
export function worldToJSON(world) {
  return JSON.stringify({
    version: WORLD_VERSION, minute: world.minute, speed: world.speed,
    selectedId: world.selectedId, residents: world.residents, relations: world.relations,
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
      actor.x = clamp(prev.x, -30, 30); actor.z = clamp(prev.z, -30, 30);
      for (const key of ['hunger', 'energy', 'social']) if (Number.isFinite(prev[key])) actor[key] = clamp(prev[key]);
      actor.memories = Array.isArray(prev.memories) ? prev.memories.filter(m => typeof m.text === 'string').slice(0, 8) : [];
      actor.activity = typeof prev.activity === 'string' ? prev.activity.slice(0, 90) : actor.activity;
      actor.target = prev.target && Number.isFinite(prev.target.x) && Number.isFinite(prev.target.z) ? { x: clamp(prev.target.x, -30, 30), z: clamp(prev.target.z, -30, 30) } : null;
      actor.action = prev.action?.kind === 'talk' && RESIDENTS.some(p => p.id === prev.action.to) ? { kind: 'talk', to: prev.action.to } : prev.action?.kind === 'meal' ? { kind: 'meal' } : prev.action?.kind === 'walk' ? { kind: 'walk' } : null;
      actor.idle = Number.isFinite(prev.idle) ? clamp(prev.idle, 0, 1000) : 0;
    }
    world.relations = saved.relations && typeof saved.relations === 'object' && !Array.isArray(saved.relations) ? saved.relations : {};
    world.events = Array.isArray(saved.events) ? saved.events.filter(e => typeof e.text === 'string').slice(0, 12) : world.events;
    return world;
  } catch { return makeWorld(); }
}
