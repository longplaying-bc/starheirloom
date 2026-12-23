// The condition language used by events ("crew has trait Gambler", "credits >= 100", ...).
import { key } from '../core/key.js';
import { ageOf } from '../core/time.js';
import { isLoyal, relationOf, areRelatives } from '../rules/relations.js';
import { inBand } from '../rules/bands.js';
import { activeSides } from '../rules/sides.js';

export const RESOURCES = ['credits', 'fuel', 'supplies', 'spares', 'cargo', 'hull'];
const OP = '(>=|<=|>|<|=)';
const splitOr = (s) => s.split(/\s+or\s+/i).map((t) => key(t));
const ROLE = '(pilot|crew|target)';
const BANDS = { 'is devoted to': 'devoted', 'is close to': 'close', 'is friends with': 'friends', 'is neutral to': 'neutral', dislikes: 'dislikes', hates: 'hates' };

const rules = [
  [/^crew has trait (.+)$/i, (m) => ({ type: 'crewTrait', traits: splitOr(m[1]) })],
  [/^target has trait (.+)$/i, (m) => ({ type: 'targetTrait', traits: splitOr(m[1]) })],
  [/^(someone aboard has|nobody aboard has) traits? (.+)$/i, (m) => ({ type: 'someoneTrait', traits: splitOr(m[2]), negate: /^nobody/i.test(m[1]) })],
  [/^(someone in the crew has|nobody in the crew has) traits? (.+)$/i, (m) => ({ type: 'someoneTrait', traits: splitOr(m[2]), negate: /^nobody/i.test(m[1]), crewOnly: true })],
  [/^someone is wounded$/i, () => ({ type: 'someoneWounded' })],
  [/^crew is (not )?the captain$/i, (m) => ({ type: 'crewIsCaptain', negate: !!m[1] })],
  [/^pilot has trait (.+)$/i, (m) => ({ type: 'pilotTrait', traits: splitOr(m[1]) })],
  [/^pilot does not have trait (.+)$/i, (m) => ({ type: 'pilotTrait', traits: splitOr(m[1]), negate: true })],
  [/^(crew|target) does not have trait (.+)$/i, (m) => ({ type: 'roleLacksTrait', who: m[1].toLowerCase(), traits: splitOr(m[2]) })],
  [new RegExp(`^${ROLE} mood\\s*${OP}\\s*(\\d+)$`, 'i'), (m) => ({ type: 'mood', who: m[1].toLowerCase(), op: m[2], value: Number(m[3]) })],
  [new RegExp(`^ship mood\\s*${OP}\\s*(\\d+)$`, 'i'), (m) => ({ type: 'shipMood', op: m[1], value: Number(m[2]) })],
  [new RegExp(`^${ROLE} age\\s*${OP}\\s*(\\d+)$`, 'i'), (m) => ({ type: 'age', who: m[1].toLowerCase(), op: m[2], value: Number(m[3]) })],
  [new RegExp(`^${ROLE} (${Object.keys(BANDS).join('|')}) ${ROLE}$`, 'i'), (m) => ({ type: 'band', a: m[1].toLowerCase(), b: m[3].toLowerCase(), band: BANDS[m[2].toLowerCase()] })],
  [new RegExp(`^relation ${ROLE} ${ROLE}\\s*${OP}\\s*(-?\\d+)$`, 'i'), (m) => ({ type: 'relation', a: m[1].toLowerCase(), b: m[2].toLowerCase(), op: m[3], value: Number(m[4]) })],
  [new RegExp(`^(${RESOURCES.join('|')})\\s*${OP}\\s*(-?\\d+)$`, 'i'), (m) => ({ type: 'resource', resource: m[1].toLowerCase(), op: m[2], value: Number(m[3]) })],
  [new RegExp(`^crew size\\s*${OP}\\s*(\\d+)$`, 'i'), (m) => ({ type: 'crewSize', op: m[1], value: Number(m[2]) })],
  [/^does not remember (.+)$/i, (m) => ({ type: 'memory', key: key(m[1]), negate: true })],
  [/^remembers (.+)$/i, (m) => ({ type: 'memory', key: key(m[1]), negate: false })],
  [new RegExp(`^clues\\s*${OP}\\s*(\\d+)$`, 'i'), (m) => ({ type: 'clues', op: m[1], value: Number(m[2]) })],
  [/^has part (.+)$/i, (m) => ({ type: 'part', part: key(m[1]) })],
  [/^(?:does not have|has no) part (.+)$/i, (m) => ({ type: 'part', part: key(m[1]), negate: true })],
  [/^pilot in romance$/i, () => ({ type: 'romance' })],
  [/^pilot not in romance$/i, () => ({ type: 'romance', negate: true })],
  [/^crew broke promise (.+)$/i, (m) => ({ type: 'brokePromise', key: key(m[1]) })],
  [/^promised (.+)$/i, (m) => ({ type: 'promised', key: key(m[1]) })],
  [/^captor is (not )?(.+)$/i, (m) => ({ type: 'captor', captor: key(m[2]), negate: !!m[1] })],
  [new RegExp(`^prison weeks\\s*${OP}\\s*(\\d+)$`, 'i'), (m) => ({ type: 'prisonWeeks', op: m[1], value: Number(m[2]) })],
  [/^(mutineers outnumber loyal|loyal outnumber mutineers)$/i, (m) => ({ type: 'outnumber', who: m[1].toLowerCase().split(' ')[0] })],
  [/^(crew|target) was (not )?a mutineer$/i, (m) => ({ type: 'wasMutineer', who: m[1].toLowerCase(), negate: !!m[2] })],
  [/^(crew|target) is the mutiny leader$/i, (m) => ({ type: 'mutinyLeader', who: m[1].toLowerCase() })],
  [/^(crew|target) is (not )?a mutineer$/i, (m) => ({ type: 'mutineer', who: m[1].toLowerCase(), negate: !!m[2] })],
  [new RegExp(`^mutineers\\s*${OP}\\s*(\\d+)$`, 'i'), (m) => ({ type: 'mutineers', op: m[1], value: Number(m[2]) })],
  [/^(pilot|crew|target) is (not )?(a man|a woman|nonbinary)$/i, (m) => ({ type: 'gender', who: m[1].toLowerCase(), gender: m[3].toLowerCase().replace(/^a /, ''), negate: !!m[2] })],
  [/^(pilot|crew|target) has (a|no) nickname$/i, (m) => ({ type: 'nickname', who: m[1].toLowerCase(), negate: m[2].toLowerCase() === 'no' })],
  [/^crew is (not )?family$/i, (m) => ({ type: 'family', negate: !!m[1] })],
  [/^crew is loyal$/i, () => ({ type: 'loyal' })],
  [/^crew is (lover|spouse|partner)$/i, (m) => ({ type: 'partner', bond: { lover: 'romance', spouse: 'married', partner: 'any' }[m[1].toLowerCase()] })],
];

export function parseCondition(phrase) {
  const p = phrase.trim().replace(/\s+/g, ' ');
  for (const [re, build] of rules) {
    const m = p.match(re);
    if (m) return build(m);
  }
  return { error: `didn't understand the condition "${p}"` };
}

export function compare(a, op, b) {
  switch (op) {
    case '>': return a > b;
    case '<': return a < b;
    case '>=': return a >= b;
    case '<=': return a <= b;
    default: return a === b;
  }
}

export const alive = (c) => c && !c.died;
export const aboardCrew = (state) => state.crew.map((id) => state.characters[id]).filter((c) => alive(c) && c.whereabouts === 'ship');

export function resourceValue(state, resource) {
  if (resource === 'hull') return state.ship ? state.ship.hull : 0;
  return state.resources[resource] ?? 0;
}

// Checks a test about people. A role not yet bound ({crew}/{target}) is bound to the first
// person aboard who passes; one already bound is just checked.
function withRoles(roles, { state, bindings, random }, check) {
  const id = (r, b) => (r === 'pilot' ? state.pilotId : b[r]);
  const open = [...new Set(roles.filter((r) => r !== 'pilot' && !bindings[r]))];
  if (!open.length) return check((r) => id(r, bindings)) ? { ok: true, bindings } : { ok: false, bindings };
  const loyal = state.mutiny && !state.captivity ? activeSides(state).loyal : null;
  const tryRole = (i, b) => {
    if (i === open.length) return check((r) => id(r, b)) ? b : null;
    const taken = new Set(Object.values(b));
    let people = aboardCrew(state).filter((c) => !taken.has(c.id));
    // In a mutiny, {target} is an adult who stands with the captain, never a child or a mutineer.
    if (open[i] === 'target' && loyal) people = people.filter((c) => loyal.includes(c.id) && ageOf(c, state.date) >= 16);
    if (random) people = random.shuffle(people);
    for (const c of people) { const r = tryRole(i + 1, { ...b, [open[i]]: c.id }); if (r) return r; }
    return null;
  };
  const found = tryRole(0, { ...bindings });
  return found ? { ok: true, bindings: found } : { ok: false, bindings };
}

export function evaluate(cond, { state, bindings = {}, random, content } = {}) {
  const pilot = state.characters[state.pilotId];
  const yes = (b = bindings) => ({ ok: true, bindings: b });
  const no = { ok: false, bindings };
  switch (cond.type) {
    case 'crewTrait': {
      if (bindings.crew) {
        const c = state.characters[bindings.crew];
        return alive(c) && c.traits.some((t) => cond.traits.includes(t)) ? yes() : no;
      }
      // {crew} is never a child: a child with the trait doesn't make the event (or option) happen.
      let candidates = aboardCrew(state).filter((c) => c.id !== bindings.target && c.traits.some((t) => cond.traits.includes(t)) && (!state.date || ageOf(c, state.date) >= 16));
      if (random) candidates = random.shuffle(candidates);
      return candidates.length ? yes({ ...bindings, crew: candidates[0].id }) : no;
    }
    case 'targetTrait': return withRoles(['target'], { state, bindings, random }, (id) => {
      const c = state.characters[id('target')];
      return alive(c) && c.traits.some((t) => cond.traits.includes(t));
    });
    case 'promised': case 'brokePromise': return withRoles(['crew'], { state, bindings, random }, (id) => {
      const c = state.characters[id('crew')];
      return alive(c) && (cond.type === 'promised' ? !!c.promises?.[cond.key] : (c.brokenPromises ?? []).includes(cond.key));
    });
    case 'gender': return withRoles([cond.who], { state, bindings, random }, (id) => {
      const c = state.characters[id(cond.who)];
      return alive(c) && (c.gender === cond.gender) !== cond.negate;
    });
    case 'nickname': return withRoles([cond.who], { state, bindings, random }, (id) => {
      const c = state.characters[id(cond.who)];
      return alive(c) && !!c.nickname !== cond.negate;
    });
    case 'family': return withRoles(['crew'], { state, bindings, random }, (id) => {
      const c = state.characters[id('crew')];
      return alive(c) && areRelatives(c, pilot) !== cond.negate;
    });
    case 'loyal': {
      if (bindings.crew) return isLoyal(content, state.characters[bindings.crew]) ? yes() : no;
      let candidates = aboardCrew(state).filter((c) => isLoyal(content, c));
      if (random) candidates = random.shuffle(candidates);
      return candidates.length ? yes({ ...bindings, crew: candidates[0].id }) : no;
    }
    case 'someoneTrait': {
      // Anyone aboard, the captain included; nobody is named.
      const people = [...(cond.crewOnly ? [] : [pilot]), ...aboardCrew(state)].filter((c) => alive(c) && c.whereabouts === 'ship' && (!cond.crewOnly || ageOf(c, state.date) >= 16));
      return people.some((c) => c.traits.some((t) => cond.traits.includes(t))) !== !!cond.negate ? yes() : no;
    }
    case 'crewIsCaptain': return (bindings.crew === state.pilotId) !== cond.negate ? yes() : no;
    case 'someoneWounded': return [pilot, ...aboardCrew(state)].some((c) => alive(c) && c.whereabouts === 'ship' && c.wounded) ? yes() : no;
    case 'pilotTrait': return pilot && pilot.traits.some((t) => cond.traits.includes(t)) !== !!cond.negate ? yes() : no;
    case 'roleLacksTrait': return withRoles([cond.who], { state, bindings, random }, (id) => {
      const c = state.characters[id(cond.who)];
      return alive(c) && !c.traits.some((t) => cond.traits.includes(t));
    });
    case 'mood': return withRoles([cond.who], { state, bindings, random }, (id) => {
      const c = state.characters[id(cond.who)];
      return alive(c) && compare(c.mood, cond.op, cond.value);
    });
    case 'shipMood': {
      const people = [state.characters[state.pilotId], ...aboardCrew(state)].filter((c) => alive(c) && c.whereabouts === 'ship');
      const avg = people.length ? people.reduce((s, c) => s + c.mood, 0) / people.length : 5;
      return compare(avg, cond.op, cond.value) ? yes() : no;
    }
    case 'age': return withRoles([cond.who], { state, bindings, random }, (id) => {
      const c = state.characters[id(cond.who)];
      return alive(c) && compare(ageOf(c, state.date), cond.op, cond.value);
    });
    case 'band': case 'relation': return withRoles([cond.a, cond.b], { state, bindings, random }, (id) => {
      const a = id(cond.a), b = id(cond.b);
      if (!a || !b || a === b || !alive(state.characters[a]) || !alive(state.characters[b])) return false;
      const v = relationOf(state, a, b);
      return cond.type === 'band' ? inBand(v, cond.band) : compare(v, cond.op, cond.value);
    });
    case 'resource': return compare(resourceValue(state, cond.resource), cond.op, cond.value) ? yes() : no;
    case 'crewSize': return compare(aboardCrew(state).length, cond.op, cond.value) ? yes() : no;
    case 'memory': return (cond.key in state.memories) !== cond.negate ? yes() : no;
    case 'clues': return compare(state.world.clues.filter((c) => c.found).length, cond.op, cond.value) ? yes() : no;
    case 'part': {
      if (!state.ship) return no;
      const has = Object.values(state.ship.slots).some((s) => s && s.part === cond.part) || state.ship.hold.includes(cond.part);
      return has !== !!cond.negate ? yes() : no;
    }
    case 'romance': {
      const inLove = !!pilot && Object.entries(pilot.bonds).some(([id, b]) => (b === 'romance' || b === 'married') && alive(state.characters[id]));
      return inLove !== !!cond.negate ? yes() : no;
    }
    case 'partner': {
      const partner = aboardCrew(state).find((c) => (cond.bond === 'any' ? ['romance', 'married'].includes(pilot?.bonds[c.id]) : pilot?.bonds[c.id] === cond.bond));
      if (!partner || (bindings.crew && bindings.crew !== partner.id)) return no;
      return yes({ ...bindings, crew: partner.id });
    }
    case 'captor': return state.captivity && (state.captivity.captor === cond.captor) !== cond.negate ? yes() : no;
    case 'prisonWeeks': return state.captivity && compare(state.captivity.weeks, cond.op, cond.value) ? yes() : no;
    case 'outnumber': {
      if (!state.mutiny) return no;
      const s = activeSides(state);
      const [a, b] = cond.who === 'mutineers' ? [s.mutineers, s.loyal] : [s.loyal, s.mutineers];
      return a.length > b.length ? yes() : no;
    }
    case 'mutineers': return state.mutiny && compare(activeSides(state).mutineers.length, cond.op, cond.value) ? yes() : no;
    case 'wasMutineer': return withRoles([cond.who], { state, bindings, random }, (id) => {
      const c = state.characters[id(cond.who)];
      return alive(c) && !!c.wasMutineer !== cond.negate;
    });
    case 'mutinyLeader': {
      const leader = state.mutiny?.leaderId ?? state.memories?.mutiny?.about;
      return withRoles([cond.who], { state, bindings, random }, (id) => !!leader && id(cond.who) === leader);
    }
    case 'mutineer': {
      if (!state.mutiny) return no;
      const ids = activeSides(state).mutineers;
      return withRoles([cond.who], { state, bindings, random }, (id) => alive(state.characters[id(cond.who)]) && ids.includes(id(cond.who)) !== cond.negate);
    }
    default: return no;
  }
}
