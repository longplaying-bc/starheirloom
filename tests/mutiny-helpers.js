// Shared setup for mutiny and captivity tests.
import { contentWithEvents, testState, worldContent } from './helpers.js';

export const traits = { ...worldContent.traits, loyal: { id: 'loyal', name: 'Loyal', bonuses: [], clashes: [], likes: [], loyal: true, inheritable: true, birthChance: 8 } };
export const none = { ...contentWithEvents({}), traits };
export const set = (st, a, b, v) => { st.characters[a].relations[b] = v; st.characters[b].relations[a] = v; };
export function add(st, id, extra = {}) {
  st.characters[id] = { ...st.characters[st.crew[0]], id, name: `${id[0].toUpperCase()}${id.slice(1)} Vale`, traits: [], relations: {}, bonds: {}, children: [], parents: [], ...extra };
  st.crew.push(id);
  return st.characters[id];
}
// Captain plus crew a, b, c (Kara is renamed "a").
export function crewOf(n, content = none) {
  const st = testState(content);
  const first = st.crew[0];
  st.characters.a = { ...st.characters[first], id: 'a', name: 'A Vale' };
  delete st.characters[first];
  st.crew = ['a'];
  for (let i = 1; i < n; i++) add(st, 'abcdefgh'[i]);
  return st;
}

