// Runs events: picks one that fits, binds {crew}/{target} to real people,
// and applies the effects of the option the player chose.
import { evaluate, aboardCrew, alive } from '../content/conditions.js';
import { ATTRIBUTES } from '../content/effects.js';
import { createCharacter, passTime, kill, log, aboard, ageOf, leaveCrew, wound } from './characters.js';
import { adjustRelation, setBond, areRelatives, relationOf } from './relations.js';
import { breakPart, losePart, shipStats } from './ship.js';
import { predictChance, rollCheck } from './checks.js';
import { revealClue } from './world.js';
import { makePromise, keepPromise } from './promises.js';
import { pronoun } from './gender.js';
import { imprison, free } from './captivity.js';
import { precariousShip } from './inheritance.js';
import { spendDays } from './travel.js';
import { hasPower, settleMood, felt, changeMood, gainTrait } from './trait-powers.js';
import { ADULT_LOVE } from './family.js';
import { theShip } from './mutiny.js';
import { activeSides, endMutiny, mutineersLeave, mutineersDie, forgiveMutineers, retakeShip, loseShip } from './mutiny.js';
import { callName, fullName } from './naming.js';

// Contexts that only get events written for them: "place: any" never shows up there.
const STOP_CONTEXTS = new Set(['travel', 'desperate', 'clue', 'crew', 'busy', 'theft', 'desertion', 'fight', 'romance', 'mutiny', 'prison', 'retake']);
const PROMISE_TYPES = /"type":"(promise|keepPromise|promised|brokePromise)"/; // these always act on {crew}
const uses = (event, who) => {
  const json = JSON.stringify(event);
  return json.includes(`{${who}}`) || json.includes(`"${who}"`) || (who === 'crew' && PROMISE_TYPES.test(json));
};

// {crew} appears only in options that ask for a trait ("if: crew has trait Drunk"): the event can
// happen even with nobody else aboard, since the captain may be the one with the trait.
const traitOption = (o) => o.showIf.some((c) => c.type === 'crewTrait' || c.type === 'partner');
// An option with a test whose text names {crew} ("{crew} takes the helm") can be taken by the
// captain too, and random: outcomes that ask for a trait bring in whoever has it.
const stepUp = (o) => o.test && o.text.includes('{crew}');
const withoutTraitOutcomes = (o) => ({ ...o, random: (o.random ?? []).filter((r) => !(r.showIf ?? []).some((c) => PICKS_CREW.has(c.type))) });
const crewOnlyInTraitOptions = (event) => {
  const { options, ...rest } = event;
  return !uses(rest, 'crew') && options.every((o) => traitOption(o) || stepUp(o) || !uses(withoutTraitOutcomes(o), 'crew'));
};
// {target} named only inside random: outcomes is chosen there, by the outcome's if: lines.
const usesOutsideOutcomes = (event, who) => uses({ ...event, options: event.options.map((o) => ({ ...o, random: undefined })) }, who);

// Option "if:" lines that name {target}: the target is chosen among people who make one true.
const targetTests = (event) => event.options.flatMap((o) => o.showIf).filter((c) => c.type === 'targetTrait' || JSON.stringify(c).includes('"target"'));

function bindPeople(random, state, content, event, bindings) {
  const b = { ...bindings };
  // "same crew: yes": the {crew} of the event before stays; nobody else steps up.
  if (event.sameCrew && b.crew) delete b.crewRandom;
  if (!b.crew && uses(event, 'crew')) {
    let adults = aboardCrew(state).filter((c) => ageOf(c, state.date) >= 16);
    // Held by mutineers: a friend in the crew is the one who shows up, if there is one.
    if (state.captivity && state.mutiny) { const loyal = activeSides(state).loyal; if (adults.some((c) => loyal.includes(c.id))) adults = adults.filter((c) => loyal.includes(c.id)); }
    if (!adults.length && !crewOnlyInTraitOptions(event)) return null;
    if (adults.some((c) => c.id !== b.target)) adults = adults.filter((c) => c.id !== b.target); // a {target} carried from the event before stays someone else
    if (adults.length) b.crew = random.pick(adults).id;
    b.crewRandom = true; // options that ask for a trait may bring in someone else (optionBindings)
  }
  if (!b.target && usesOutsideOutcomes(event, 'target')) {
    let others = aboardCrew(state).filter((c) => c.id !== b.crew && ageOf(c, state.date) >= 16);
    if (state.mutiny && !state.captivity) { const loyal = activeSides(state).loyal; others = others.filter((c) => loyal.includes(c.id)); }
    // With "show:", options about a {target} just don't show when there's nobody to be one.
    if (!others.length && !event.showMax) return null;
    const tests = targetTests(event);
    const fitting = others.filter((c) => tests.some((t) => evaluate(t, { state, bindings: { ...b, target: c.id }, content }).ok));
    if (others.length) b.target = random.pick(fitting.length ? fitting : others).id;
  }
  if (event.showMax && !b.shown) pickShown(random, state, content, event, b);
  return b;
}

export function eligible(random, state, content, event, context, initial = {}) {
  const placeOk = event.place.includes(context) || (event.place.includes('any') && !STOP_CONTEXTS.has(context)) || (event.place.includes('any') && context === 'travel');
  if (!placeOk) return null;
  if (event.place.includes('chained')) return null; // only reached through → event:
  if (event.unique && state.eventsSeen[event.id]) return null;
  let bindings = { ...initial };
  for (const c of event.conditions) {
    const r = evaluate(c, { state, bindings, random, content });
    if (!r.ok) return null;
    bindings = r.bindings;
  }
  return bindPeople(random, state, content, event, bindings);
}

export function pickEvent(random, state, content, context, initial = {}, accept = () => true) {
  const options = [];
  for (const event of Object.values(content.events)) {
    if (!accept(event)) continue;
    const bindings = eligible(random, state, content, event, context, initial);
    // A mutiny or retake with no option to show would leave the mutiny hanging.
    if (bindings && ['mutiny', 'retake'].includes(context) && !visibleOptions(event, state, bindings, content).length) continue;
    if (bindings) options.push({ event, bindings, weight: event.weight / (1 + (state.eventsSeen[event.id] ?? 0)) });
  }
  if (!options.length) return null;
  let roll = random.next() * options.reduce((s, o) => s + o.weight, 0);
  const chosen = options.find((o) => (roll -= o.weight) < 0) ?? options.at(-1);
  state.eventsSeen[chosen.event.id] = (state.eventsSeen[chosen.event.id] ?? 0) + 1;
  return { event: chosen.event, bindings: chosen.bindings };
}

// Starts a specific event (used by "→ event: x"), or null if it can't happen now.
export function startEvent(random, state, content, id, bindings = {}) {
  const event = content.events[id];
  if (!event) { settleMutiny(state); return null; }
  const b = bindPeople(random, state, content, event, bindings);
  if (!b) { settleMutiny(state); return null; } // a mutiny that waited for this event ends here
  state.eventsSeen[id] = (state.eventsSeen[id] ?? 0) + 1;
  return { event, bindings: b };
}

export function fillText(text, state, bindings) {
  const name = (id) => (id && state.characters[id] ? callName(state.characters[id]) : 'someone');
  const leader = state.mutiny?.leaderId ?? state.memories?.mutiny?.about;
  const lost = state.memories?.left_crew_behind?.about;
  const ids = { pilot: state.pilotId, crew: bindings.crew, target: bindings.target, leader, lost };
  return text
    .replace(/\{(pilot|crew|target|leader|lost):(\w+)\}/gi, (m, who, form) => pronoun(state.characters[ids[who.toLowerCase()]]?.gender, form) ?? m)
    .replace(/\{pilot\}/g, name(state.pilotId))
    .replace(/\{crew\}/g, name(bindings.crew))
    .replace(/\{target\}/g, name(bindings.target))
    .replace(/\{leader\}/g, name(leader))
    .replace(/\{lost\}/g, name(lost))
    .replace(/\{place\}/g, state.world.stops[state.location]?.name ?? 'here');
}

// An option whose if: says "crew has trait X" is about someone with that trait: when the event's
// {crew} was picked at random and doesn't fit, the option brings in someone aboard who does, the
// captain included (so a Drunk and a Klepto aboard can both get their own option). A {crew} the
// place gave (the one clicked, the thief...) is never swapped.
export function optionBindings(event, state, bindings, content, index) {
  const assigned = bindings.optionCrew?.[index];
  if (assigned) return { ...bindings, crew: assigned };
  const target = bindings.optionTarget?.[index];
  if (target) return { ...bindings, target };
  return bindFor(event.options[index].showIf, state, bindings, content);
}

// "show: 3": of the options that ask for a trait ("if: crew has trait Economist"), at most 3 are
// offered, at random, each by a different person; options for everyone are always there.
function pickShown(random, state, content, event, b) {
  const people = [...aboardCrew(state).filter((c) => ageOf(c, state.date) >= 16), state.characters[state.pilotId]].filter(alive);
  const fits = (conds, role, id) => conds.every((c) => evaluate(c, { state, bindings: { ...b, [role]: id }, content }).ok);
  const asksTrait = (o) => o.showIf.some((c) => PICKS_CREW.has(c.type));
  // An option whose if: is about {target} ("if: target has trait Bookworm", "if: target age >= 16")
  // also counts: its {target} is someone of the crew other than {crew}.
  const asksTarget = (o) => !asksTrait(o) && o.showIf.some((c) => c.type === 'targetTrait' || JSON.stringify(c).includes('"target"'));
  const others = aboardCrew(state).filter((c) => c.id !== b.crew && ageOf(c, state.date) >= 16);
  const shown = event.options.map((o, i) => i).filter((i) => !asksTrait(event.options[i]) && !asksTarget(event.options[i]));
  const used = new Set(), assign = {}, assignTarget = {};
  for (const i of random.shuffle(event.options.map((o, k) => k).filter((k) => asksTrait(event.options[k]) || asksTarget(event.options[k])))) {
    if (Object.keys(assign).length + Object.keys(assignTarget).length >= event.showMax) break;
    const role = asksTrait(event.options[i]) ? 'crew' : 'target';
    const pool = role === 'crew' ? people : others;
    const who = random.shuffle(pool.filter((p) => !used.has(p.id) && fits(event.options[i].showIf, role, p.id)))[0];
    if (!who) continue;
    (role === 'crew' ? assign : assignTarget)[i] = who.id; used.add(who.id); shown.push(i);
  }
  b.shown = shown.sort((x, y) => x - y); b.optionCrew = assign; b.optionTarget = assignTarget;
}

// The same for a random: outcome with its own if: lines ("crew has trait Artist", "crew is partner").
const PICKS_CREW = new Set(['crewTrait', 'partner']);
function bindFor(conds, state, given, content, random = null, outcome = false) {
  const aboutTarget = (c) => c.type === 'targetTrait' || (outcome && JSON.stringify(c).includes('"target"'));
  const targetConds = conds.filter(aboutTarget);
  const crewConds = conds.filter((c) => !aboutTarget(c));
  const picksCrew = given.crewRandom && crewConds.some((c) => PICKS_CREW.has(c.type));
  if (!picksCrew && !targetConds.length) return given;
  const shuffle = (l) => (random ? random.shuffle(l) : l);
  const fits = (list, b) => list.every((c) => evaluate(c, { state, bindings: b, content }).ok);
  // {target}: someone of the crew, not {crew}, who makes the if: lines true; an adult, unless an
  // if: asks for an age ("if: target age < 16").
  const kids = targetConds.some((c) => c.type === 'age');
  const targetFor = (b) => {
    if (!targetConds.length) return b;
    if (b.target && b.target !== b.crew && fits(targetConds, b)) return b;
    const t = shuffle(aboardCrew(state).filter((c) => c.id !== b.crew && (kids || ageOf(c, state.date) >= 16)))
      .find((c) => fits(targetConds, { ...b, target: c.id }));
    return t ? { ...b, target: t.id } : null;
  };
  // {crew}: the one given, if it fits; when {crew} was picked at random, someone else who does
  // (an option or outcome asking for a trait, or "if: crew dislikes target" with nobody to dislike).
  const keepTarget = !targetConds.length && given.target;
  const everyone = () => shuffle([...aboardCrew(state).filter((c) => c.id !== keepTarget && ageOf(c, state.date) >= 16), state.characters[state.pilotId]].filter(alive))
    .filter((c) => c.id !== given.crew).map((c) => ({ ...given, crew: c.id }));
  const tries = [given, ...(given.crewRandom && (picksCrew || targetConds.length) ? everyone() : [])];
  for (const b of tries) {
    if (b.crew && !fits(crewConds.filter((c) => !JSON.stringify(c).includes('"target"')), b)) continue;
    const found = targetFor(b);
    if (found && fits(conds, found)) return found;
  }
  return { ...given, ...(picksCrew ? { crew: null } : {}), ...(targetConds.length ? { target: null } : {}) };
}

export function visibleOptions(event, state, bindings, content) {
  return event.options.map((o, i) => i).filter((i) => !bindings.shown || bindings.shown.includes(i)).filter((i) => {
    const b = optionBindings(event, state, bindings, content, i);
    return event.options[i].showIf.every((c) => evaluate(c, { state, bindings: b, content }).ok);
  });
}

// Who is best at a test: the pilot or an adult aboard with the highest chance.
// Who may take a test right now: in prison only the captain (and a {crew} the option names);
// during a mutiny the captain and the loyal; otherwise the captain and the adults aboard.
export function testers(state, content, namedId = null) {
  const pilot = state.characters[state.pilotId];
  if (state.captivity) return [pilot, ...(namedId && namedId !== pilot.id && alive(state.characters[namedId]) ? [state.characters[namedId]] : [])];
  if (state.mutiny) return [pilot, ...activeSides(state).loyal.map((id) => state.characters[id])];
  return aboard(state).filter((c) => ageOf(c, state.date) >= 16 || c.id === state.pilotId);
}

// Who takes part in a fight on foot: the roles the event names ("crew", "target", "pilot"), as far
// as they can fight; without any, everyone who can. Never one of the mutineers they fight.
export function whoFights(state, content, enemyId, roles, bindings) {
  const against = enemyId === 'mutineers' && state.mutiny ? activeSides(state).mutineers : [];
  const able = testers(state, content, bindings.crew).filter((c) => !against.includes(c.id));
  const named = roles?.map((r) => (r === 'pilot' ? state.pilotId : bindings[r]));
  const chosen = able.filter((c) => named?.includes(c.id));
  return chosen.length ? chosen : able;
}
export const namesList = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? 'nobody');

// An option whose text names {crew} ("{crew} shoots it"): whoever tries it is {crew}. When {crew}
// was picked at random, anyone who fits the option's if: lines may step up; otherwise only {crew}.
export function namedTesters(event, state, bindings, content, index) {
  const option = event.options[index];
  if (option.text.includes('{pilot}') && !option.text.includes('{crew}')) return [state.characters[state.pilotId]];
  if (!option.text.includes('{crew}')) return testers(state, content);
  const b = optionBindings(event, state, bindings, content, index);
  if (!bindings.crewRandom) return testers(state, content, b.crew).filter((c) => c.id === b.crew);
  return testers(state, content).filter((c) => c.id !== b.target
    && option.showIf.every((cond) => evaluate(cond, { state, bindings: { ...b, crew: c.id }, content }).ok));
}

export function bestFor(state, content, attribute, action = 'any', difficulty = 0, tags = [], help = []) {
  const people = testers(state, content);
  let best = people[0];
  for (const c of people) {
    if (predictChance(state, content, { whoId: c.id, attribute, difficulty, action, tags, help }) > predictChance(state, content, { whoId: best.id, attribute, difficulty, action, tags, help })) best = c;
  }
  return best?.id ?? state.pilotId;
}

const signed = (n) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

// The ship is gone, and everyone aboard with it. A working escape pod saves the captain alone,
// wounded, in a small battered ship with almost nothing. Returns a line to show, or null.
export function destroyShip(state, cause = 'went down with the ship', random = null, content = null) {
  const pilot = state.characters[state.pilotId];
  const podSlot = state.ship && content && pilot?.whereabouts === 'ship'
    ? Object.entries(state.ship.slots).find(([, s]) => s && !s.broken && content.parts[s.part]?.escapePod)?.[0] : null;
  const shipName = state.ship?.name;
  const lost = [];
  for (const id of [state.pilotId, ...state.crew]) {
    const c = state.characters[id];
    if (podSlot && id === state.pilotId) continue;
    if (alive(c) && c.whereabouts === 'ship') { kill(state, id, cause); lost.push(id); }
  }
  state.ship = null;
  if (!podSlot) return null;
  state.crew = state.crew.filter((id) => alive(state.characters[id]));
  pilot.wounded = true;
  state.ship = precariousShip(random, content);
  Object.assign(state.resources, { fuel: 2, supplies: 4, credits: 0, cargo: 0, spares: 0 });
  // Remembered for later events (a ghost, a survivor's guilt...): {lost} is whoever was closest.
  const since = { year: state.date.year, month: state.date.month };
  state.memories.escaped_in_pod = { since, ship: shipName };
  delete state.memories.left_crew_behind;
  if (lost.length) {
    const closest = [...lost].sort((a, b) => relationOf(state, b, state.pilotId) - relationOf(state, a, state.pilotId))[0];
    state.memories.left_crew_behind = { since, about: closest, lost, ship: shipName };
  }
  log(state, `Escaped alone in an escape pod when ${theShip(shipName)} was lost.`, 'chronicle');
  return `The escape pod fires. ${callName(pilot)} drifts away alone, hurt, and is picked up days later by a scrap tug that sells ${pilot.gender === 'woman' ? 'her' : 'him'} ${theShip(state.ship.name)}`;
}

// A change of mood for a group, and the line about it: whoever is too numb for it to be the same is named apart.
function shiftGroup(content, who, delta, line) {
  const odd = who.map((c) => [c, changeMood(c, content, delta)]).filter(([, d]) => d !== delta);
  return [line, ...odd.map(([c, d]) => moodLine(c, d))].join('. ');
}
const moodLine = (c, d) => (d ? `${callName(c)}: mood ${signed(d)}` : `${callName(c)} feels nothing`);

// Who an "everyone with trait X ... mood" effect touches.
// Those an "everyone with trait …" effect is about ("Ace and Jealous" asks for both).
const hasGroupTraits = (c, e) => (e.traits ?? []).length > 0 && (e.allTraits ? e.traits.every((t) => c.traits.includes(t)) : c.traits.some((t) => e.traits.includes(t)));
function groupMoodWho(state, e, whoId) {
  const toward = e.terms && whoId(e.terms.who);
  // "on good terms" = relation above 0, "on bad terms" = below 0, toward that person.
  const onTerms = (c) => !e.terms || (c.id !== toward && (e.terms.good ? relationOf(state, c.id, toward) > 0 : relationOf(state, c.id, toward) < 0));
  return aboard(state).filter((c) => hasGroupTraits(c, e) !== Boolean(e.without) && onTerms(c) && (!e.adults || ageOf(c, state.date) >= 16)
    && (!e.childAboard || aboard(state).some((k) => k.parents?.includes(c.id))));
}

// What the player can see before choosing: what surely happens (costs, time, wounds...) and
// who aboard will like or hate it. What a test or a random: outcome brings stays a surprise.
export function previewOption(state, content, event, given, index) {
  const option = event.options[index];
  const b = optionBindings(event, state, given, content, index);
  const whoId = (w) => (w === 'pilot' ? state.pilotId : b[w]);
  const nameOf = (id) => (state.characters[id] ? callName(state.characters[id]) : null);
  const sure = [...option.effects, ...(!option.test && !option.random?.length ? option.success?.effects ?? [] : [])];
  const costs = [];
  const mood = new Map();
  const feel = (c, delta, reason) => {
    if (!c || !delta) return;
    const m = mood.get(c.id) ?? { delta: 0, reasons: new Map() };
    m.delta += delta; if (reason) m.reasons.set(reason, (m.reasons.get(reason) ?? 0) + delta); mood.set(c.id, m);
  };
  const feelMood = (c, delta, reason) => { if (c) feel(c, felt(c, content, delta), reason); };
  const traitName = (c, traits) => content.traits[c.traits.find((t) => traits.includes(t))]?.name;
  for (const e of sure) {
    switch (e.type) {
      case 'resource': costs.push(`${signed(e.delta)}${e.upTo != null ? ` to ${e.upTo < 0 ? signed(e.upTo) : e.upTo}` : ''} ${e.resource}`); break;
      case 'time': costs.push(e.days ? `${e.days} day${e.days === 1 ? ' passes' : 's pass'}` : e.weeks >= 4 ? `${Math.round(e.weeks / 4)} month(s) pass` : `${e.weeks} week(s) pass`); break;
      case 'nickname': { const c = state.characters[whoId(e.who)]; if (c && e.nickname) costs.push(`${callName(c)} becomes "${e.nickname}"`); else if (c && e.choices && !c.nickname) costs.push(`${callName(c)} gets a nickname`); break; }
      case 'wound': { const n = nameOf(whoId(e.who)); if (n) costs.push(`${n} is wounded`); break; }
      case 'leave': { const n = nameOf(whoId(e.who)); if (n) costs.push(`${n} leaves`); break; }
      case 'die': { const n = nameOf(whoId(e.who)); if (n) costs.push(`${n} dies`); break; }
      case 'goFight': costs.push(`a fight: ${namesList(whoFights(state, content, e.id, e.with, b).map(callName))}`); break;
      case 'endFight': costs.push('the fight ends'); break;
      case 'enemyLosesTurn': costs.push('they lose this turn'); break;
      case 'enemyStat': costs.push(`enemy ${e.field} ${signed(e.delta)}`); break;
      case 'nextHit': costs.push(`their next hit ${signed(e.delta)}`); break;
      case 'nextShot': costs.push(`your next shot ${signed(e.delta)}`); break;
      case 'losePart': costs.push(`you lose the ${content.parts[e.part]?.name ?? e.part}`); break;
      case 'shipShield': costs.push(`shield ${signed(e.delta)}`); break;
      case 'recruit': costs.push('someone joins the crew'); break;
      case 'stat': if (e.field === 'mood') feelMood(state.characters[whoId(e.who)], e.delta); break;
      case 'everyoneMood': for (const c of aboard(state)) if (!e.adults || ageOf(c, state.date) >= 16) feelMood(c, e.delta); break;
      case 'groupMood': for (const c of groupMoodWho(state, e, whoId)) feelMood(c, e.delta, e.without ? null : traitName(c, e.traits)); break;
      // How people feel about the captain counts too.
      case 'groupRelation': if (whoId(e.who) === state.pilotId) for (const c of aboard(state)) {
        if (c.id !== state.pilotId && hasGroupTraits(c, e) !== Boolean(e.without) && (!e.adults || ageOf(c, state.date) >= 16)) feel(c, e.delta, e.without ? null : traitName(c, e.traits));
      } break;
      case 'relation': {
        const [a, z] = [whoId(e.a), whoId(e.b)];
        if (a !== z && (a === state.pilotId || z === state.pilotId)) feel(state.characters[a === state.pilotId ? z : a], e.delta);
        break;
      }
      default: break;
    }
  }
  // The same reactions chooseOption applies (traitReactions).
  const chosen = new Set(option.tags ?? []);
  const offered = new Set(visibleOptions(event, state, given, content).filter((i) => i !== index).flatMap((i) => event.options[i].tags ?? []));
  for (const c of aboard(state)) {
    for (const t of c.traits) {
      const s = content.traits[t];
      const d = (s?.reactions ?? []).reduce((sum, r) => sum + (r.when === 'chosen' ? (chosen.has(r.tag) ? r.delta : 0) : (offered.has(r.tag) && !chosen.has(r.tag) ? r.delta : 0)), 0);
      feelMood(c, d, s?.name);
    }
  }
  // Only the traits that pull the way the person ends up feeling.
  const label = (id, m) => {
    const why = [...m.reasons].filter(([, d]) => Math.sign(d) === Math.sign(m.delta)).map(([r]) => r);
    return `${nameOf(id)}${why.length ? ` (${why.join(', ')})` : ''}`;
  };
  const people = [...mood];
  return {
    costs,
    likes: people.filter(([, m]) => m.delta > 0).map(([id, m]) => label(id, m)),
    dislikes: people.filter(([, m]) => m.delta < 0).map(([id, m]) => label(id, m)),
  };
}

export function applyEffect(random, state, content, e, bindings, source = 'an event') {
  const whoId = (w) => (w === 'pilot' ? state.pilotId : bindings[w]);
  const person = (w) => state.characters[whoId(w)];
  switch (e.type) {
    case 'resource': {
      const amount = e.upTo != null ? random.int(e.delta, e.upTo) : e.delta;
      if (e.resource === 'hull') {
        if (!state.ship) return null;
        state.ship.hull = Math.max(0, Math.min(state.ship.hullMax, state.ship.hull + amount));
        if (state.ship.hull === 0) { const pod = destroyShip(state, undefined, random, content); return pod ? `The ship breaks apart! ${pod}` : 'The ship breaks apart!'; }
      } else {
        state.resources[e.resource] = Math.max(0, state.resources[e.resource] + amount);
      }
      return `${signed(amount)} ${e.resource}`;
    }
    case 'stat': {
      const c = person(e.who); if (!alive(c)) return null;
      if (ATTRIBUTES.includes(e.field)) c.attributes[e.field] = Math.max(1, Math.min(5, c.attributes[e.field] + e.delta));
      else return moodLine(c, changeMood(c, content, e.delta));
      return `${callName(c)}: ${e.field} ${e.delta > 0 ? '+' : '−'}${Math.abs(e.delta)}`;
    }
    case 'trait': {
      const c = person(e.who); if (!alive(c)) return null;
      const nameOf = (t) => content.traits[t]?.name ?? t;
      if (e.gain) {
        // "gains trait "Ace" or "Famous"": one they don't have yet, at random.
        const pool = (e.traits ?? [e.trait]).filter((t) => !c.traits.includes(t));
        if (!pool.length) return null;
        const t = e.traits ? random.pick(pool) : pool[0];
        const gone = gainTrait(c, content, t); return `${callName(c)} gains ${nameOf(t)}${gone.length ? ` and loses ${gone.map(nameOf).join(', ')}` : ''}`;
      }
      const lost = (e.traits ?? [e.trait]).filter((t) => c.traits.includes(t));
      if (!lost.length) return null;
      c.traits = c.traits.filter((t) => !lost.includes(t));
      return `${callName(c)} loses ${lost.map(nameOf).join(', ')}`;
    }
    case 'chance': return random.chance(e.percent / 100) ? applyEffect(random, state, content, e.effect, bindings, source) : null;
    case 'nickname': {
      const c = person(e.who); if (!alive(c)) return null;
      const before = fullName(c);
      if (e.choices) {
        if (c.nickname) return null; // "gets a nickname": only someone without one
        e = { ...e, nickname: random.pick(e.choices) };
      }
      if (!e.nickname) {
        if (!c.nickname) return null;
        const old = c.nickname; delete c.nickname;
        return `${callName(c)} is no longer called "${old}"`;
      }
      c.nickname = e.nickname;
      log(state, `${before} is now known as "${e.nickname}".`, 'chronicle');
      return `${before} is now called "${e.nickname}"`;
    }
    case 'wound': { const c = person(e.who); if (!alive(c)) return null; const more = wound(state, content, c); return [`${callName(c)} is wounded`, ...more].join('. '); }
    case 'leave': {
      const c = person(e.who); if (!alive(c) || c.id === state.pilotId) return null;
      leaveCrew(state, c.id); return `${callName(c)} leaves the crew`;
    }
    case 'die': { const c = person(e.who); if (!alive(c)) return null; kill(state, c.id, `died (${source})`); return `${callName(c)} dies`; }
    case 'relation': if (whoId(e.a) === whoId(e.b)) return null; adjustRelation(state, whoId(e.a), whoId(e.b), e.delta); return `${callName(person(e.a))} & ${callName(person(e.b))}: relation ${signed(e.delta)}`;
    case 'romance': case 'marry': {
      // Never between relatives or with a child, whatever an event says.
      const a = person(e.a), b = person(e.b);
      if (!alive(a) || !alive(b) || areRelatives(a, b) || ageOf(a, state.date) < ADULT_LOVE || ageOf(b, state.date) < ADULT_LOVE) return null;
      setBond(state, a.id, b.id, e.type === 'romance' ? 'romance' : 'married');
      if (e.type === 'romance') return `${callName(a)} and ${callName(b)} fall for each other`;
      log(state, `${a.name} married ${b.name}.`, 'chronicle');
      return `${callName(a)} and ${callName(b)} are married`;
    }
    case 'memory':
      if (e.remember) state.memories[e.key] = { since: { year: state.date.year, month: state.date.month }, ...(bindings.crew ? { about: bindings.crew } : {}) };
      else delete state.memories[e.key];
      return null;
    case 'promise': return makePromise(state, bindings.crew, e.key, e.months);
    case 'keepPromise': return keepPromise(state, bindings.crew, e.key, content);
    case 'imprison': return imprison(state, content, e.captor);
    case 'freed': return free(state);
    case 'retakeShip': return retakeShip(state);
    case 'loseShip': return loseShip(random, state, content);
    case 'mutineersLeave': return mutineersLeave(state);
    case 'mutineersDie': return mutineersDie(state);
    case 'forgiveMutineers': return forgiveMutineers(state);
    case 'clue': return revealClue(state, state.location);
    case 'chronicle': log(state, fillText(e.text, state, bindings), 'chronicle'); return null;
    case 'recruit': {
      if (!state.ship) return null;
      const berths = shipStats(state.ship, content).berths;
      const [lo, hi] = e.age ?? [18, 45];
      const c = createCharacter(random, content, { age: random.int(lo, hi), gender: e.gender }, state.date);
      if (e.trait && !c.traits.includes(e.trait)) { c.traits.shift(); gainTrait(c, content, e.trait); }
      for (const t of e.traits ?? []) if (!c.traits.includes(t)) gainTrait(c, content, t);
      Object.assign(c.attributes, e.attributes ?? {});
      if (e.mood != null) c.mood = e.mood;
      if (e.nickname === '') delete c.nickname; else if (e.nickname) c.nickname = e.nickname;
      if (aboardCrew(state).length >= berths) return `No berth free for ${fullName(c)}`;
      const everyone = aboard(state);
      state.characters[c.id] = c; state.crew.push(c.id);
      if (e.relation) for (const o of everyone) adjustRelation(state, c.id, o.id, e.relation);
      return `${fullName(c)} joins the crew`;
    }
    case 'gainPart': {
      if (!state.ship) return null;
      state.ship.hold.push(e.part);
      return `Gained ${content.parts[e.part]?.name ?? e.part}`;
    }
    case 'losePart': return state.ship && losePart(state.ship, e.part) ? `Lost ${content.parts[e.part]?.name ?? e.part}` : null;
    case 'breakPart': { if (!state.ship) return null; const n = breakPart(random, state.ship, content); return n ? `${n} breaks` : null; }
    case 'groupMood': {
      const who = groupMoodWho(state, e, whoId);
      return who.length ? shiftGroup(content, who, e.delta, `${who.map((c) => callName(c)).join(', ')}: mood ${signed(e.delta)}`) : null;
    }
    case 'groupRelation': {
      const other = whoId(e.who);
      const who = aboard(state).filter((c) => c.id !== other && hasGroupTraits(c, e) !== Boolean(e.without) && (!e.adults || ageOf(c, state.date) >= 16));
      for (const c of who) adjustRelation(state, other, c.id, e.delta);
      return who.length ? `${callName(person(e.who))} & ${who.map((c) => callName(c)).join(', ')}: relation ${signed(e.delta)}` : null;
    }
    case 'healOne': {
      const hurt = aboard(state).filter((c) => c.wounded);
      if (!hurt.length) return null;
      const c = random.pick(hurt); c.wounded = false;
      return `${callName(c)} recovers`;
    }
    case 'everyoneMood': {
      return shiftGroup(content, aboard(state).filter((p) => !e.adults || ageOf(p, state.date) >= 16), e.delta, `Everyone's mood ${signed(e.delta)}`);
    }
    case 'relationAll': {
      const people = aboard(state);
      for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) adjustRelation(state, people[i].id, people[j].id, e.delta);
      return people.length > 1 ? `Everyone aboard: relation ${signed(e.delta)}` : null;
    }
    case 'time': {
      if (e.days) { const msgs = spendDays(random, state, content, e.days); return [`${e.days} day${e.days === 1 ? '' : 's'} pass`, ...msgs].join('. '); } const msgs = passTime(random, state, content, e.weeks); return [`${e.weeks >= 4 ? `${Math.round(e.weeks / 4)} month(s)` : `${e.weeks} week(s)`} pass`, ...msgs].join('. '); }
    default: return null;
  }
}

// People react to the captain's choice when it goes with or against their traits: a gambler
// loves a bet and hates walking away from one; the gentle hate cruelty. "Refused" only counts
// when an option with that tag was on offer and the captain picked another one.
function traitReactions(state, content, event, bindings, index) {
  const chosen = new Set(event.options[index].tags ?? []);
  const offered = new Set(visibleOptions(event, state, bindings, content).filter((i) => i !== index).flatMap((i) => event.options[i].tags ?? []));
  const lines = [];
  for (const c of aboard(state)) {
    for (const t of c.traits) {
      const s = content.traits[t];
      const wanted = (s?.reactions ?? []).reduce((sum, r) => sum + (r.when === 'chosen' ? (chosen.has(r.tag) ? r.delta : 0) : (offered.has(r.tag) && !chosen.has(r.tag) ? r.delta : 0)), 0);
      const delta = changeMood(c, content, wanted);
      if (!delta) continue;
      lines.push(`${callName(c)} (${s.name}) ${delta > 0 ? 'liked that' : 'hated that'}: mood ${signed(delta)}`);
    }
  }
  return lines;
}

// `onEffect` gets each effect first: it returns a line (or '') when it took care of it (see parley.js).
export function chooseOption(random, state, content, { event, bindings: given }, index, whoId = null, onEffect = null, roll = null) {
  const option = event.options[index];
  let bindings = optionBindings(event, state, given, content, index);
  if (option.test && whoId && option.text.includes('{crew}') && whoId !== bindings.crew
    && namedTesters(event, state, given, content, index).some((c) => c.id === whoId)) bindings = { ...bindings, crew: whoId };
  const applied = traitReactions(state, content, event, bindings, index);
  const ship = state.ship;
  let next = null, text = '', check = null;
  const run = (effects, b = bindings) => {
    for (const e of effects) {
      if (e.type === 'goCombat') { next = { type: 'combat', id: e.id, ...(e.damage ? { damage: e.damage } : {}) }; continue; }
      if (e.type === 'goFight') { next = { type: 'fight', id: e.id, with: e.with }; continue; }
      if (e.type === 'goEvent') { next = { type: 'event', id: e.id }; continue; }
      const line = onEffect?.(e) ?? applyEffect(random, state, content, e, b, event.title);
      if (line) applied.push(line);
    }
  };
  if (option.test && roll) check = roll(option.test); // in a fight, everyone on the post shares it
  else if (option.test) {
    const tags = option.tags ?? [];
    const help = option.help ?? [];
    const named = option.text.includes('{crew}') ? bindings.crew : option.text.includes('{pilot}') ? state.pilotId : null;
    const who = whoId ?? (named || bestFor(state, content, option.test.attribute, 'any', option.test.difficulty, tags, help));
    check = { ...rollCheck(random, state, content, { whoId: who, attribute: option.test.attribute, difficulty: option.test.difficulty, action: 'any', tags, help }), whoId: who };
    if (option.text.includes('{crew}') && !bindings.crew) bindings = { ...bindings, crew: who };
  }
  run(option.effects);
  const drawn = !check && option.random?.length ? pickOutcome(random, state, content, option, bindings) : null;
  const result = check ? (check.success ? option.success : option.failure) : option.random?.length ? drawn?.block : (option.success ?? null);
  const resultBindings = drawn?.b ?? bindings;
  if (result) { text = fillText(result.text, state, resultBindings); run(result.effects, resultBindings); }
  // The superstitious read omens in other people's tests.
  if (check) {
    for (const c of aboard(state)) {
      if (c.id === check.whoId || check.people?.some((p) => p.id === c.id) || !hasPower(c, content, 'superstitious')) continue;
      if (!changeMood(c, content, check.success ? 1 : -1)) continue;
      applied.push(`${callName(c)} (superstitious) took it as a ${check.success ? 'good' : 'bad'} omen: mood ${check.success ? '+1' : '−1'}`);
    }
  }
  for (const c of aboard(state)) settleMood(c, content);
  // The ship was lost on the way to the fight: there is nobody left to fight in it.
  if (next?.type === 'combat' && (state.ship !== ship || !alive(state.characters[state.pilotId]))) next = null;
  // Not in the middle of a fight, nor before one: the mutiny waits for it (see endings.js).
  if (!next && !onEffect) { const line = settleMutiny(state); if (line) applied.push(line); }
  const { shown, optionCrew, optionTarget, ...passOn } = resultBindings; // the next event picks its own
  return { text, check, applied, next, bindings: passOn };
}

// A mutiny or retake that ended without saying what happens to the mutineers: a mutiny just
// fizzles out; after a retake they are thrown off. Not if the story goes on in another event,
// if the captain is (back) in the hold, or dead (then the mutineers keep the ship).
export function settleMutiny(state) {
  const m = state.mutiny;
  if (!m || state.captivity || m.retakePending || !alive(state.characters[state.pilotId])) return null;
  if (m.phase === 'retake') return mutineersLeave(state);
  endMutiny(state);
  return null;
}

// Tells an outcome and applies its effects, outside chooseOption: how a fight ended (endings.js).
export function applyOutcome(random, state, content, block, bindings, source) {
  const text = fillText(block.text, state, bindings), applied = [];
  let next = null;
  for (const e of block.effects) {
    if (e.type === 'goEvent') { next = { type: 'event', id: e.id }; continue; }
    const line = applyEffect(random, state, content, e, bindings, source);
    if (line) applied.push(line);
  }
  for (const c of aboard(state)) settleMood(c, content);
  return { text, applied, next };
}

// One random: outcome, among those whose if: lines (if any) are true.
function pickOutcome(random, state, content, option, bindings) {
  const fitting = option.random.map((block) => ({ block, b: bindFor(block.showIf ?? [], state, bindings, content, random, true) }))
    .filter(({ block, b }) => (block.showIf ?? []).every((c) => evaluate(c, { state, bindings: b, content }).ok
      && !(/"(a|b|who)":"crew"|"crewTrait"/.test(JSON.stringify(c)) && !b.crew) && !(/"target"|"targetTrait"/.test(JSON.stringify(c)) && !b.target)));
  return fitting.length ? random.pick(fitting) : null;
}
