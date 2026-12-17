// When the pilot dies: write the chronicle of their life and pass the ship to an heir.
import { ageOf } from '../core/time.js';
import { alive } from '../content/conditions.js';
import { newShip } from './ship.js';
import { relationOf, isLoyal } from './relations.js';
import { abandonShip } from './mutiny.js';
import { fullName } from './naming.js';

export const lifeOver = (state) => !alive(state.characters[state.pilotId]);

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function writeChronicle(state) {
  const p = state.characters[state.pilotId];
  const parts = [`${fullName(p)}, ${ageOf(p, state.date)} years old.`];
  const priority = { chronicle: 0, death: 1, birth: 1, other: 2 };
  const entries = state.lifeLog
    .filter((l) => !(l.kind === 'death' && l.text.startsWith(fullName(p))))
    .map((l, i) => ({ ...l, i }))
    .sort((a, b) => priority[a.kind] - priority[b.kind] || a.i - b.i)
    .slice(0, 5)
    .sort((a, b) => a.i - b.i);
  parts.push(...entries.map((e) => e.text));
  const left = state.world.clues.filter((c) => !c.found).length;
  const quest = state.dynasty.treasureFound ? 'having found the lost treasure' : `${left} clue${left === 1 ? '' : 's'} from the treasure`;
  if (p.died) parts.push(`${cap(p.died.cause)}, ${quest}.`);
  else parts.push(cap(`${quest}.`));
  return parts.join(' ');
}

export function possibleHeirs(state) {
  const pilot = state.characters[state.pilotId];
  const heirs = [];
  const mutineers = state.mutiny?.mutineers ?? [];
  for (const id of pilot.children) {
    const c = state.characters[id];
    if (alive(c) && !mutineers.includes(id)) heirs.push({ id, kind: 'child', minor: ageOf(c, state.date) < 16 });
  }
  for (const id of state.crew) {
    const c = state.characters[id];
    if (alive(c) && !mutineers.includes(id) && relationOf(state, id, state.pilotId) >= 3 && !heirs.some((h) => h.id === id)) heirs.push({ id, kind: 'crew', minor: ageOf(c, state.date) < 16 });
  }
  return heirs;
}

function recordChronicle(state) {
  const p = state.characters[state.pilotId];
  state.dynasty.chronicles.push({ characterId: p.id, text: writeChronicle(state), born: p.born, died: p.died, generation: state.dynasty.generation });
}

// A small, battered ship: what an heir gets with no ship, or a captain who flees a mutiny.
export function precariousShip(random, content) {
  const ship = newShip(content.names.ships.length ? random.pick(content.names.ships) : 'Old Mule', 8);
  ship.hull = 5;
  const part = Object.values(content.parts).filter((p) => p.slot === 'weapon').sort((a, b) => a.price - b.price)[0];
  if (part) ship.slots.weapon1 = { part: part.id, broken: false };
  return ship;
}

export function passInheritance(random, state, content, heirId) {
  recordChronicle(state);
  // Died while the mutineers held the ship: they keep it; the rest go on in a small one.
  if (state.mutiny) abandonShip(random, state, content);
  state.captivity = null;
  const heir = state.characters[heirId];
  state.pilotId = heirId;
  state.crew = state.crew.filter((id) => id !== heirId && alive(state.characters[id]));
  heir.whereabouts = 'ship';
  state.resources.credits = Math.floor(state.resources.credits * 0.25);
  state.resources.cargo = Math.floor(state.resources.cargo * 0.5);
  if (!state.ship) state.ship = precariousShip(random, content);
  state.ship.history.push(`Passed to ${fullName(heir)} in ${state.date.year}.`);
  // Crew who dislike the new captain leave at this stop, unless they are Loyal.
  state.crew = state.crew.filter((id) => {
    const c = state.characters[id];
    const stays = relationOf(state, id, heirId) > -3 || isLoyal(content, c);
    if (!stays) c.whereabouts = state.location;
    return stays;
  });
  if (ageOf(heir, state.date) < 16) {
    const regent = state.crew.map((id) => state.characters[id]).filter((c) => ageOf(c, state.date) >= 16).sort((a, b) => relationOf(state, b.id, heirId) - relationOf(state, a.id, heirId))[0];
    if (regent) state.memories.regency = { since: { year: state.date.year, month: state.date.month }, about: regent.id };
  }
  state.dynasty.generation += 1;
  state.lifeLog = [];
}

export function endDynasty(state, reason) {
  const pilot = state.characters[state.pilotId];
  if (reason === 'treasure' || !state.dynasty.chronicles.some((c) => c.characterId === pilot.id)) recordChronicle(state);
  state.dynasty.ended = true;
  const n = state.dynasty.generation;
  const text = reason === 'treasure'
    ? `After ${n} generation${n === 1 ? '' : 's'}, the house of ${state.dynasty.name} found the lost treasure.`
    : `With no one left to take the helm, the line of ${state.dynasty.name} ends after ${n} generation${n === 1 ? '' : 's'}.`;
  state.dynasty.chronicles.push({ characterId: null, text, generation: n });
}
