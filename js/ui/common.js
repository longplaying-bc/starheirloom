// Pieces shared by several screens: the status bar, navigation, and the "who does it" picker.
import { el, button, percent, firstName } from './dom.js';
import { app, show, act } from './router.js';
import { ageOf, dayOfMonth } from '../core/time.js';
import { aboard } from '../rules/characters.js';
import { predictChance } from '../rules/checks.js';
import { relationOf } from '../rules/relations.js';
import { bandOf, BAND_SYMBOL } from '../rules/bands.js';
import { canTalk } from '../rules/interactions.js';
import { testers, startEvent } from '../rules/events.js';

export function statusBar(state) {
  const r = state.resources;
  const ship = state.ship ? `Hull ${state.ship.hull}/${state.ship.hullMax}` : 'No ship';
  const found = state.world.clues.filter((c) => c.found).length;
  const clues = state.world.clues.map((c) => (c.found ? '●' : '○')).join('');
  return el('header', { class: 'status' },
    el('span', {}, `Year ${state.date.year}, month ${state.date.month}, day ${dayOfMonth(state.date)}`),
    state.captivity
      ? el('span', { class: 'prison-banner' }, `Imprisoned by ${state.captivity.captor.replace(/_/g, ' ')} · week ${state.captivity.weeks}`)
      : el('span', {}, `Credits ${r.credits} · Fuel ${r.fuel} · Supplies ${r.supplies} · Spares ${r.spares} · Cargo ${r.cargo} · ${ship}`),
    el('span', { title: `${found} of ${state.world.clues.length} clues found` }, `Clues ${clues}`));
}

// "Aboard: Bram (captain) · [Kara ♥ close] · [Lio, 12 · ☺ friends]". With onTalk, crew are buttons.
export function crewLine(state, onTalk = null) {
  const people = aboard(state).map((c) => {
    if (c.id === state.pilotId) return `${firstName(c)} (captain${c.wounded ? ', wounded' : ''})`;
    const age = ageOf(c, state.date);
    const band = bandOf(relationOf(state, c.id, state.pilotId));
    const label = `${firstName(c)}${age < 16 ? `, ${age}` : ''} ${BAND_SYMBOL[band]} ${band}${c.wounded ? ' · wounded' : ''}`;
    if (!onTalk) return label;
    const free = canTalk(state, c.id);
    return button(free ? label : `${label} · talked`, () => onTalk(c.id),
      { class: 'talk', disabled: !free, title: free ? `Talk to ${firstName(c)} (2 days)` : 'Already talked here' });
  });
  return el('p', { class: 'crewline' }, 'Aboard: ', people.flatMap((p, i) => (i ? [' · ', p] : [p])));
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
export function whoPicker(state, content, { attribute, difficulty, action = 'any', tags = [], help = [] }, preferred = null, only = null) {
  const people = only ?? testers(state, content, preferred);
  const chance = (c) => predictChance(state, content, { whoId: c.id, attribute, difficulty, action, tags, help });
  const best = people.find((c) => c.id === preferred) ?? [...people].sort((a, b) => chance(b) - chance(a))[0];
  const select = el('select', { class: 'who', 'aria-label': 'Who tries it' },
    people.map((c) => el('option', { value: c.id, selected: c === best }, `${firstName(c)} — ${percent(chance(c))}`)));
  if (people.length < 2) select.hidden = true;
  return select;
}

// "who tries it: [Kara — 60%]" next to an option with a test; just the chance when the captain is alone.
export function whoChoice(state, picker) {
  if (picker.hidden) return el('span', { class: 'who-label' }, ` ${picker.options[0]?.textContent.split(' — ')[1] ?? ''} chance `, picker);
  return el('span', { class: 'who-label' }, ' who tries it: ', picker);
}

// A trait shows only its name; what it does is in the hover text.
export function traitItem(content, id) {
  const t = content.traits[id];
  if (!t) return el('li', {}, id);
  const bonuses = t.bonuses.map((b) => `${b.attribute} ${b.value > 0 ? '+' : ''}${b.value}${b.action !== 'any' ? ` on ${b.action}` : ''}`);
  const sign = (n) => `${n > 0 ? '+' : ''}${n}`;
  const powers = [
    ...(t.reactions ?? []).map((r) => r.when === 'chosen' ? `mood ${sign(r.delta)} when the captain chooses ${r.tag.replace(/_/g, ' ')}` : `mood ${sign(r.delta)} when the captain turns down ${r.tag.replace(/_/g, ' ')}`),
    t.reroll ? 'rerolls one failed test a year' : null,
    t.betterPrices ? `prices ${t.betterPrices}% better while aboard` : null,
    t.moodFloor ? `mood never below ${t.moodFloor}` : null,
    t.moodTarget !== null && t.moodTarget !== undefined ? `mood drifts toward ${t.moodTarget} instead of 5` : null,
    t.eats !== undefined && t.eats !== 1 ? `eats ${t.eats === 0.5 ? 'half' : `${t.eats}×`}` : null,
    t.leader ? 'brings the crew closer every month' : null,
    t.medic ? 'the wounded heal faster' : null,
    t.sickly ? `${t.sickly}% chance a month of falling ill` : null,
    t.lifespan ? `old age comes ${Math.abs(t.lifespan)} years ${t.lifespan > 0 ? 'later' : 'sooner'}` : null,
    t.fertility && t.fertility !== 1 ? `children come ${t.fertility}× as often` : null,
    t.interest ? `credits grow ${t.interest}% a month while aboard` : null,
    ...(t.shipBonuses ?? []).map((b) => `everyone aboard: ${b.attribute} ${b.value > 0 ? '+' : ''}${b.value}${b.action !== 'any' ? ` on ${b.action}` : ''}`),
    t.instigator ? 'sets two people against each other every month' : null,
    t.romance > 1 ? `falls in love ${t.romance}x as easily` : null,
    t.jealous ? 'jealous when the one they love grows close to someone else' : null,
    t.protective ? '+1 to every test with a child aboard; suffers when a child is hurt' : null,
    t.navigator ? 'one trip in three costs 1 fuel less' : null,
    t.alwaysInherited ? 'always passed on to children' : null,
    t.lateBloomer ? '−1 to every test up to 25 years old, +1 after 40' : null,
    t.giftedChildren ? `their children are born with +1 in ${t.giftedChildren} attributes` : null,
    t.numb ? `every gain and loss of mood is ${t.numb} smaller` : null,
    t.tutor ? 'children taught for a year gain +1 in an attribute at 16, and drift from their parents (relation −2)' : null,
    t.unravels ? "once a year, tries to undo someone's trauma: it goes (50%), turns into another (25%) or passes to them (25%)" : null,
    t.sellPrice ? `ship parts sell for ${t.sellPrice}% of their price while aboard, not 50%` : null,
    t.saveSpare ? `${t.saveSpare}% chance that a repair costs no spare` : null,
    t.fight?.sideBySide ? `+${t.fight.sideBySide} in a fight when someone else is on the same post` : null,
    t.cook ? 'the ship eats 1 supply less a month; moods settle at 6' : null,
    t.fight?.anger ? `+${t.fight.anger} on attack after being hit in a fight on foot` : null,
    t.fight?.patchUp ? `patches people up for ${t.fight.patchUp} more in fights on foot` : null,
    t.fight?.guard ? `stops ${t.fight.guard} more blow when guarding someone` : null,
    t.fight?.command ? `+${t.fight.command} to everyone else on the same post in a fight` : null,
    t.fight?.attackMood ? `mood ${sign(t.fight.attackMood)} the first time they attack in a fight on foot` : null,
    t.fight?.finishOff ? `+${t.fight.finishOff} damage to foes with half their life or less` : null,
    t.fight?.discord ? 'getting through to foes makes one hit another' : null,
    t.fight?.life ? `${sign(t.fight.life)} life in fights on foot` : null,
    t.fight?.loot ? `finds ${t.fight.loot} credits after winning a fight on foot` : null,
    t.fight?.firstShot ? `the first shot they land in a ship fight does ${t.fight.firstShot} more damage` : null,
    t.fight?.quickShield ? `the first shield they raise in a ship fight is ${t.fight.quickShield} stronger` : null,
    t.fight?.freePatch ? 'the first hull they patch in a ship fight costs no spare' : null,
    t.fight?.headStart ? `their first escape that works opens ${t.fight.headStart} more distance, in a ship` : null,
    t.fight?.plotEscape ? `${sign(t.fight.plotEscape)} to flee in a ship` : null,
    t.fight?.truceMood ? `everyone's mood ${sign(t.fight.truceMood)} when a fight on foot ends in a truce` : null,
    t.superstitious ? "mood +1 / −1 when someone else's test succeeds / fails" : null,
  ].filter(Boolean);
  return el('li', { title: [t.description, bonuses.join(', '), ...powers].filter(Boolean).join('\n') }, t.name);
}

export function modifierList(state, content, mods) {
  if (!mods.length) return null;
  return el('ul', { class: 'cards' }, mods.map((m) => el('li', { class: m.value > 0 ? 'plus' : 'minus' }, `${m.value > 0 ? '+' : ''}${m.value} ${m.source}`)));
}

export function checkSummary(state, content, check, { attribute, difficulty }) {
  const who = state.characters[check.whoId];
  return el('div', { class: 'check ' + (check.success ? 'ok' : 'bad') },
    check.rerolledBy ? el('p', {}, `${check.rerolledBy} failed the first roll (${check.firstRoll >= 0 ? '+' : ''}${check.firstRoll}) and got a second try. Next one: in a year.`) : null,
    el('p', {}, `${who ? firstName(who) : 'You'} tried ${attribute} against ${difficulty}: rolled ${check.roll >= 0 ? '+' : ''}${check.roll}, total ${check.total} — ${check.success ? 'success' : 'failure'}.`),
    modifierList(state, content, check.modifiers));
}

// The roll of a combat post: who was on it, what added up, and the die.
export function postSummary(state, label, check) {
  return el('div', { class: 'check ' + (check.success ? 'ok' : 'bad') },
    check.rerolledBy ? el('p', {}, `${check.rerolledBy} saved a failed roll (${signedRoll(check.firstRoll)}) with a second try. Next one: in a year.`) : null,
    el('p', {}, `${label}: ${check.sum} ${signedRoll(check.roll)} on the die = ${check.total} against ${check.difficulty} — ${check.success ? 'success' : 'failure'}${check.success && check.total < check.difficulty ? ' (the best roll always works)' : ''}.`),
    modifierList(state, null, [...check.people.flatMap((p) => [{ value: p.value, source: state.characters[p.id] ? firstName(state.characters[p.id]) : 'someone' }]), ...check.modifiers]));
}
const signedRoll = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

// Goes on to the event something led to ("→ event: x"); false if there is none to show.
export function followEvent(next, bindings) {
  if (next?.type !== 'event') return false;
  const ev = act((r, s, c) => startEvent(r, s, c, next.id, bindings));
  if (ev) show('event', { eventId: ev.event.id, bindings: ev.bindings });
  return Boolean(ev);
}

export function messages(list) {
  if (!list?.length) return null;
  return el('ul', { class: 'messages' }, list.map((m) => el('li', {}, m)));
}

export const content = () => app.content;
