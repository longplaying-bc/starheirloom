// Shared test utilities.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const fixture = (name) => readFileSync(join(here, 'fixtures', name), 'utf8');

export function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

let nextId = 0;
export function testCharacter(overrides = {}) {
  return {
    id: overrides.id ?? `c${++nextId}`, name: 'Test', born: { year: 3070, month: 1 }, died: null,
    attributes: { piloting: 3, combat: 3, tech: 3, charm: 3, science: 3, vigor: 3 },
    traits: [], mood: 5, loyalty: 5, wounded: false, relations: {}, bonds: {}, parents: [], children: [],
    whereabouts: 'ship', ...overrides,
  };
}

// Fake RNG: int(-2, 2) always returns `roll`; chance() returns `chances`; next() 0.5; shuffle keeps order.
export function fixedRandom(roll = 0, chances = false) {
  return {
    next: () => 0.5,
    int: (min, max) => (min === -2 && max === 2 ? roll : min),
    pick: (l) => l[0],
    shuffle: (l) => [...l],
    chance: () => chances,
    state: () => 1,
  };
}

export function testContent(overrides = {}) {
  return {
    events: {}, traits: {}, parts: {}, places: {}, enemies: {},
    names: { people: ['Ada', 'Bo', 'Cy', 'Dee'], ships: ['Old Mule'] },
    errors: [], warnings: [], ...overrides,
  };
}

// A small but complete content set for world, travel and inheritance tests.
const place = (type, names) => ({ id: type, name: type, type, actions: ['trade', 'explore'], names });
export const worldContent = testContent({
  places: { station: place('station', ['Kessa Port', 'Glass Ring']), planet: place('planet', ['Vorn', 'Ilis', 'Tamb']), ruin: place('ruin', ['The Hollow']) },
  traits: { gambler: { id: 'gambler', name: 'Gambler', bonuses: [], clashes: [], likes: [], inheritable: true, birthChance: 10 } },
  parts: { old_cannon: { id: 'old_cannon', name: 'Old Cannon', slot: 'weapon', effects: [{ field: 'damage', value: 1 }], bonuses: [], price: 80 },
           patch_kit: { id: 'patch_kit', name: 'Patch Kit', slot: 'utility', effects: [], bonuses: [], price: 60 } },
});


import { parseEvent } from '../js/content/parse-event.js';
import { newDynasty } from '../js/rules/world.js';
// Content with parsed events added, for engine tests.
export function contentWithEvents(sources, base = worldContent) {
  const events = {};
  for (const [file, text] of Object.entries(sources)) {
    const { event, errors } = parseEvent(text, file);
    if (errors.length) throw new Error(JSON.stringify(errors));
    events[event.id] = event;
  }
  return { ...base, events };
}
// A fresh dynasty whose crew member has the given traits and is named Kara.
export function testState(content = worldContent, { traits = [], resources } = {}) {
  const st = newDynasty(3, content, 'Vorn');
  const mate = st.characters[st.crew[0]];
  mate.name = 'Kara'; mate.traits = traits;
  if (resources) Object.assign(st.resources, resources);
  return st;
}
