// Pieces shared by several screens: the status bar, navigation, and the "who does it" picker.
import { el, button, percent, firstName } from './dom.js';
import { app, show } from './router.js';
import { ageOf } from '../core/time.js';
import { aboard } from '../rules/characters.js';
import { predictChance } from '../rules/checks.js';

export function statusBar(state) {
  const r = state.resources;
  const ship = state.ship ? `Hull ${state.ship.hull}/${state.ship.hullMax}` : 'No ship';
  const found = state.world.clues.filter((c) => c.found).length;
  const clues = state.world.clues.map((c) => (c.found ? '●' : '○')).join('');
  return el('header', { class: 'status' },
    el('span', {}, `Year ${state.date.year}, month ${state.date.month}`),
    el('span', {}, `Credits ${r.credits} · Fuel ${r.fuel} · Supplies ${r.supplies} · Spares ${r.spares} · Cargo ${r.cargo} · ${ship}`),
    el('span', { title: `${found} of ${state.world.clues.length} clues found` }, `Clues ${clues}`));
}

export function crewLine(state) {
  const people = aboard(state).map((c) => {
    const bits = [`${ageOf(c, state.date)}`];
    if (c.id === state.pilotId) bits.unshift('captain');
    if (c.wounded) bits.push('wounded');
    return `${firstName(c)} (${bits.join(', ')})`;
  });
  return el('p', { class: 'crewline' }, 'Aboard: ', people.join(' · '));
}

export function nav() {
  return el('nav', {},
    button('Ship', () => show('ship')),
    button('Crew', () => show('crew')),
    button('Dynasty', () => show('dynasty')),
    button('Menu', () => show('title')));
}

// A <select> of adults aboard, showing each person's chance; defaults to the best.
// `preferred` (e.g. the {crew} an option names) is selected instead of the best when given.
export function whoPicker(state, content, { attribute, difficulty, action = 'any' }, preferred = null) {
  const people = aboard(state).filter((c) => ageOf(c, state.date) >= 16 || c.id === state.pilotId);
  const chance = (c) => predictChance(state, content, { whoId: c.id, attribute, difficulty, action });
  const best = people.find((c) => c.id === preferred) ?? [...people].sort((a, b) => chance(b) - chance(a))[0];
  const select = el('select', { class: 'who', 'aria-label': 'Who does it' },
    people.map((c) => el('option', { value: c.id, selected: c === best }, `${firstName(c)} — ${percent(chance(c))}`)));
  return select;
}

export function modifierList(state, content, mods) {
  if (!mods.length) return null;
  return el('ul', { class: 'cards' }, mods.map((m) => el('li', { class: m.value > 0 ? 'plus' : 'minus' }, `${m.value > 0 ? '+' : ''}${m.value} ${m.source}`)));
}

export function checkSummary(state, content, check, { attribute, difficulty }) {
  const who = state.characters[check.whoId];
  return el('div', { class: 'check ' + (check.success ? 'ok' : 'bad') },
    el('p', {}, `${who ? firstName(who) : 'You'} tried ${attribute} against ${difficulty}: rolled ${check.roll >= 0 ? '+' : ''}${check.roll}, total ${check.total} — ${check.success ? 'success' : 'failure'}.`),
    modifierList(state, content, check.modifiers));
}

export function messages(list) {
  if (!list?.length) return null;
  return el('ul', { class: 'messages' }, list.map((m) => el('li', {}, m)));
}

export const content = () => app.content;
