// People: creation, aging, death, children and how traits pass to them.
import { ageOf } from '../core/time.js';
import { hasPower, sumPower, maxPower, firstWith, settleMood, changeMood, compatible } from './trait-powers.js';
import { childChance } from './family.js';
import { ATTRIBUTES } from '../content/effects.js';
import { adjustRelation, relationOf } from './relations.js';
import { checkPromises } from './promises.js';
import { rollGender, pickName, pickSurname, pickNickname } from './gender.js';
import { rollHappenings } from './happenings.js';
import { callName, fullName } from './naming.js';

export { ageOf };
let counter = 0;
const newId = (random) => `ch${random.int(0, 2 ** 30).toString(36)}${(++counter).toString(36)}`;
const clamp = (v) => Math.max(1, Math.min(5, v));
const surname = (name) => (name.includes(' ') ? name.split(' ').slice(1).join(' ') : '');

export const alive = (c) => c && !c.died;
export const aboard = (state) =>
  [state.pilotId, ...state.crew].map((id) => state.characters[id]).filter((c) => alive(c) && c.whereabouts === 'ship');

export function createCharacter(random, content, { age, traits, parents = [], name, gender } = {}, date) {
  const attributes = Object.fromEntries(ATTRIBUTES.map((a) => [a, random.int(1, 5)]));
  let chosen = traits;
  if (!chosen) {
    // Recruits can come with any trait that is inherited, or that says "recruits: yes". Scars and
    // sequels (not inherited, no "recruits: yes") are earned in life: nobody starts with them.
    const pool = random.shuffle(Object.keys(content.traits).filter((t) => content.traits[t].recruits ?? content.traits[t].inheritable !== false));
    const count = random.int(2, 3);
    chosen = compatible(content, pool).slice(0, count);
  }
  const g = gender ?? rollGender(random);
  const bornMonth = random.int(1, 12);
  let bornYear = date.year - age;
  if (bornMonth > date.month) bornYear -= 1;
  // Strangers come with a family name of their own (surnames.txt).
  const fullName = name ?? [pickName(random, content.names, g), pickSurname(random, content.names)].filter(Boolean).join(' ');
  // Some strangers already go by a nickname; others earn one in events.
  const nickname = name ? '' : pickNickname(random, content.names);
  return {
    id: newId(random),
    name: fullName, ...(nickname ? { nickname } : {}), gender: g,
    born: { year: bornYear, month: bornMonth }, died: null,
    attributes, traits: [...chosen], mood: 5, wounded: false,
    relations: {}, bonds: {}, parents: [...parents], children: [], whereabouts: 'ship',
  };
}

// The child carries the dynasty's name when a parent does; otherwise the first parent's.
export function makeChild(random, content, a, b, date, dynastyName) {
  let traits = new Set();
  for (const parent of [a, b]) {
    for (const t of parent.traits) {
      const sheet = content.traits[t];
      if (sheet && sheet.inheritable !== false && random.chance(sheet.alwaysInherited ? 1 : 0.5)) traits.add(t);
    }
  }
  // One parent Bulky and the other Frail: the child takes after one of them, by chance.
  if (compatible(content, [...traits]).length < traits.size) traits = new Set(compatible(content, random.shuffle([...traits])));
  // Each trait rolls its own birth chance: "birth chance: 8" means 8% of newborns get it fresh.
  for (const t of Object.values(content.traits)) {
    if (!traits.has(t.id) && t.inheritable !== false && random.chance((t.birthChance ?? 5) / 100)) traits.add(t.id);
  }
  traits = new Set(compatible(content, [...traits])); // what is inherited comes first
  const gender = rollGender(random);
  const first = pickName(random, content.names, gender).split(' ')[0];
  const family = [a, b].map((p) => surname(p.name)).find((s) => dynastyName && s === dynastyName) || surname(a.name) || surname(b.name);
  const attributes = Object.fromEntries(ATTRIBUTES.map((k) => [k, clamp(Math.round((a.attributes[k] + b.attributes[k]) / 2) + random.int(-1, 1))]));
  // Dormant: the gift shows in the children, in two different attributes.
  const gifts = Math.max(maxPower(a, content, 'giftedChildren'), maxPower(b, content, 'giftedChildren'));
  if (gifts) for (const k of random.shuffle(ATTRIBUTES.filter((x) => attributes[x] < 5)).slice(0, gifts)) attributes[k] += 1;
  return {
    id: newId(random), name: family ? `${first} ${family}` : first, gender,
    born: { year: date.year, month: date.month }, died: null,
    attributes, traits: [...traits], mood: 5, wounded: false,
    relations: { [a.id]: 8, [b.id]: 8 }, bonds: {}, parents: [a.id, b.id], children: [], whereabouts: 'ship',
  };
}

export function log(state, text, kind = 'other') {
  state.lifeLog.push({ date: { year: state.date.year, month: state.date.month }, text, kind });
}

// Someone leaves the crew and stays behind at the current stop.
export function leaveCrew(state, id, chronicle) {
  const c = state.characters[id];
  if (!alive(c)) return;
  c.whereabouts = state.location;
  state.crew = state.crew.filter((x) => x !== id);
  log(state, chronicle ?? `${c.name} left the crew at ${state.world.stops[state.location]?.name ?? 'a stop'}.`, 'chronicle');
}

export function kill(state, id, cause) {
  const c = state.characters[id];
  if (!alive(c)) return;
  c.died = { year: state.date.year, month: state.date.month, cause };
  log(state, `${fullName(c)} ${cause}.`, 'death');
}

// Tutor: a child taught aboard for at least a year comes of age with +1 in something, and a
// little further from their parents (relation −2).
const LESSONS = 12; // months
function teach(random, state, content, people, messages) {
  const tutor = people.some((c) => hasPower(c, content, 'tutor'));
  for (const kid of people) {
    if (ageOf(kid, state.date) < 16) { if (tutor) kid.lessons = (kid.lessons ?? 0) + 1; continue; }
    if (!kid.lessons) continue;
    const ready = kid.lessons >= LESSONS;
    delete kid.lessons;
    if (!ready) continue;
    const learned = random.shuffle(ATTRIBUTES.filter((a) => kid.attributes[a] < 5))[0];
    if (learned) kid.attributes[learned] += 1;
    for (const id of kid.parents ?? []) if (alive(state.characters[id])) adjustRelation(state, kid.id, id, -2);
    messages.push(`${callName(kid)} is 16, and the lessons are over.${learned ? ` ${learned[0].toUpperCase()}${learned.slice(1)} +1.` : ''} ${kid.gender === 'woman' ? 'She looks' : kid.gender === 'man' ? 'He looks' : 'They look'} at the family a little differently now.`);
  }
}

// Unraveler: once a year they try to undo someone else's trauma (traits with "trauma: yes").
// Half the time it goes; otherwise it turns into another one, or passes to them.
function unravel(random, state, content, people, messages) {
  const traumas = (c) => c.traits.filter((t) => content.traits[t]?.trauma);
  for (const c of people) {
    if (!hasPower(c, content, 'unravels') || c.unraveledYear === state.date.year) continue;
    const patients = people.filter((p) => p !== c && traumas(p).length);
    if (!patients.length) continue;
    c.unraveledYear = state.date.year;
    const patient = random.pick(patients), trauma = random.pick(traumas(patient));
    const others = Object.values(content.traits).filter((t) => t.trauma && !patient.traits.includes(t.id)).map((t) => t.id);
    const name = (t) => content.traits[t].name;
    const start = `${callName(c)} sat up all night with ${callName(patient)}, pulling at one thread.`;
    patient.traits = patient.traits.filter((t) => t !== trauma);
    const luck = random.int(1, 4);
    if (luck === 3 && others.length) {
      const next = random.pick(others);
      patient.traits.push(next);
      messages.push(`${start} ${name(trauma)} came loose, and something else tightened: ${name(next)}.`);
    } else if (luck === 4) {
      if (!c.traits.includes(trauma)) c.traits.push(trauma);
      messages.push(`${start} ${name(trauma)} is gone from ${callName(patient)}. Now ${callName(c)} has it.`);
    } else messages.push(`${start} In the morning ${name(trauma)} was gone.`);
  }
}

const MOOD_DRIFT_MONTHS = 3;
function monthTick(random, state, content, messages) {
  // Every 3 months moods drift a step back toward 5, or toward a trait's own mood (Melancholic: 2).
  // First, so that this month's news (a broken promise...) is felt in full.
  // A cook aboard: good food, and moods settle a little higher (6 instead of 5).
  const cookAboard = aboard(state).some((c) => hasPower(c, content, 'cook'));
  if (state.date.month % MOOD_DRIFT_MONTHS === 0) for (const c of aboard(state)) {
    const target = firstWith(c, content, 'moodTarget')?.moodTarget ?? (cookAboard ? 6 : 5);
    c.mood += Math.sign(target - c.mood);
  }
  messages.push(...checkPromises(state, content));
  const people = aboard(state);
  for (const c of people) {
    // Illness that comes on its own (Sickly).
    const sick = maxPower(c, content, 'sickly');
    if (sick && !c.wounded && random.chance(sick / 100)) { wound(state, content, c, messages); messages.push(`${callName(c)} fell ill.`); }
    // A medic aboard: the wounded may get better on their own.
    if (c.wounded && people.some((m) => m !== c && hasPower(m, content, 'medic')) && random.chance(0.25)) c.wounded = false;
  }
  // An economist aboard makes the credits grow a little every month (the best one counts).
  const interest = Math.max(0, ...people.map((c) => maxPower(c, content, 'interest')));
  if (interest && state.resources) state.resources.credits += Math.floor(state.resources.credits * interest / 100);
  // An instigator sets two people aboard against each other every month.
  if (people.length > 1 && people.some((c) => hasPower(c, content, 'instigator'))) {
    const [a, b] = random.shuffle(people);
    adjustRelation(state, a.id, b.id, -1);
  }
  // Jealous: when the one they love grows close (+6) to someone else aboard.
  for (const c of people.filter((p) => hasPower(p, content, 'jealous'))) {
    const loves = Object.entries(c.bonds ?? {}).filter(([, b]) => b === 'romance' || b === 'married').map(([id]) => id);
    const rival = people.find((o) => o.id !== c.id && !loves.includes(o.id) && loves.some((l) => relationOf(state, l, o.id) >= 6));
    if (!rival) continue;
    changeMood(c, content, -1); adjustRelation(state, c.id, rival.id, -1);
    messages.push(`${callName(c)} is jealous of ${callName(rival)}.`);
  }
  // A natural leader brings two people aboard a little closer every month.
  if (people.length > 1 && people.some((c) => hasPower(c, content, 'leader'))) {
    const [a, b] = random.shuffle(people);
    adjustRelation(state, a.id, b.id, 1);
  }
  teach(random, state, content, people, messages);
  unravel(random, state, content, people, messages);
  // Traits that clash or get along change relations a little every month.
  for (let i = 0; i < people.length; i++) {
    for (let j = i + 1; j < people.length; j++) {
      const a = people[i], b = people[j];
      const sheet = (t) => content.traits[t] ?? { clashes: [], likes: [] };
      const links = (x, y) => x.traits.flatMap((t) => [
        ...sheet(t).clashes.filter((c) => y.traits.includes(c)).map(() => -1),
        ...sheet(t).likes.filter((c) => y.traits.includes(c)).map(() => 1),
      ]);
      const all = [...links(a, b), ...links(b, a)];
      const delta = (all.some((v) => v > 0) ? 1 : 0) + (all.some((v) => v < 0) ? -1 : 0);
      if (delta) adjustRelation(state, a.id, b.id, delta);
    }
  }
  // Couples aboard, married or not, may have a child (see family.js).
  for (let i = 0; i < people.length; i++) {
    for (let j = i + 1; j < people.length; j++) {
      const a = people[i], b = people[j];
      const p = childChance(state, content, a, b);
      if (p > 0 && random.chance(p)) {
        const kid = makeChild(random, content, a, b, state.date, state.dynasty?.name);
        a.lastChild = b.lastChild = { year: state.date.year, month: state.date.month };
        state.characters[kid.id] = kid;
        state.crew.push(kid.id);
        a.children.push(kid.id); b.children.push(kid.id);
        log(state, `${kid.name} was born to ${fullName(a)} and ${fullName(b)}.`, 'birth');
        messages.push(`${kid.name} was born!`);
      }
    }
  }
  // Aging: toughness fades after 50, and the old may die.
  for (const id of [state.pilotId, ...state.crew]) {
    const c = state.characters[id];
    if (!alive(c)) continue;
    const age = ageOf(c, state.date);
    if (age > 50 && c.born.month === state.date.month && age % 10 === 0) c.attributes.toughness = clamp(c.attributes.toughness - 1);
    const old = 50 + sumPower(c, content, 'lifespan'); // Long-Lived +10, Frail -10
    if (age >= old && random.chance((age - old) * 0.0015)) {
      kill(state, id, 'died of old age');
      messages.push(`${fullName(c)} died of old age.`);
    }
  }
  for (const c of aboard(state)) settleMood(c, content);
  rollHappenings(random, state, content);
}

// Advances the calendar week by week; once per month people age, bond, are born and die.
export function passTime(random, state, content, weeks) {
  const messages = [];
  state.date.week ??= 0;
  for (let w = 0; w < weeks; w++) {
    state.date.week += 1;
    if (state.date.week < 4) continue;
    state.date.week = 0;
    state.date.month += 1;
    if (state.date.month > 12) { state.date.month = 1; state.date.year += 1; }
    monthTick(random, state, content, messages);
    if (!alive(state.characters[state.pilotId])) break;
  }
  return messages;
}

// Someone gets hurt. A protective parent aboard feels it too (mood −3).
export function wound(state, content, c, messages = []) {
  c.wounded = true;
  for (const p of aboard(state)) {
    if (!c.parents?.includes(p.id) || !hasPower(p, content, 'protective')) continue;
    changeMood(p, content, -3);
    messages.push(`${callName(p)} is beside ${p.gender === 'woman' ? 'herself' : p.gender === 'man' ? 'himself' : 'themself'} with worry.`);
  }
  return messages;
}
