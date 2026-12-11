// The condition language used by events ("crew has trait Gambler", "credits >= 100", ...).
import { key } from '../core/key.js';
import { ageOf } from '../core/time.js';
import { isLoyal } from '../rules/relations.js';

export const RESOURCES = ['credits', 'fuel', 'supplies', 'spares', 'cargo', 'hull'];
const OP = '(>=|<=|>|<|=)';
const splitOr = (s) => s.split(/\s+or\s+/i).map((t) => key(t));

const rules = [
  [/^crew has trait (.+)$/i, (m) => ({ type: 'crewTrait', traits: splitOr(m[1]) })],
  [/^pilot has trait (.+)$/i, (m) => ({ type: 'pilotTrait', traits: splitOr(m[1]) })],
  [new RegExp(`^pilot age\\s*${OP}\\s*(\\d+)$`, 'i'), (m) => ({ type: 'age', who: 'pilot', op: m[1], value: Number(m[2]) })],
  [new RegExp(`^(${RESOURCES.join('|')})\\s*${OP}\\s*(-?\\d+)$`, 'i'), (m) => ({ type: 'resource', resource: m[1].toLowerCase(), op: m[2], value: Number(m[3]) })],
  [new RegExp(`^crew size\\s*${OP}\\s*(\\d+)$`, 'i'), (m) => ({ type: 'crewSize', op: m[1], value: Number(m[2]) })],
  [/^does not remember (.+)$/i, (m) => ({ type: 'memory', key: key(m[1]), negate: true })],
  [/^remembers (.+)$/i, (m) => ({ type: 'memory', key: key(m[1]), negate: false })],
  [new RegExp(`^clues\\s*${OP}\\s*(\\d+)$`, 'i'), (m) => ({ type: 'clues', op: m[1], value: Number(m[2]) })],
  [/^has part (.+)$/i, (m) => ({ type: 'part', part: key(m[1]) })],
  [/^pilot in romance$/i, () => ({ type: 'romance' })],
  [/^pilot not in romance$/i, () => ({ type: 'romance', negate: true })],
  [/^crew is loyal$/i, () => ({ type: 'loyal' })],
  [/^crew is (lover|spouse)$/i, (m) => ({ type: 'partner', bond: m[1].toLowerCase() === 'lover' ? 'romance' : 'married' })],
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
      let candidates = aboardCrew(state).filter((c) => c.traits.some((t) => cond.traits.includes(t)));
      if (random) candidates = random.shuffle(candidates);
      return candidates.length ? yes({ ...bindings, crew: candidates[0].id }) : no;
    }
    case 'loyal': {
      if (bindings.crew) return isLoyal(content, state.characters[bindings.crew]) ? yes() : no;
      let candidates = aboardCrew(state).filter((c) => isLoyal(content, c));
      if (random) candidates = random.shuffle(candidates);
      return candidates.length ? yes({ ...bindings, crew: candidates[0].id }) : no;
    }
    case 'pilotTrait': return pilot && pilot.traits.some((t) => cond.traits.includes(t)) ? yes() : no;
    case 'age': return pilot && compare(ageOf(pilot, state.date), cond.op, cond.value) ? yes() : no;
    case 'resource': return compare(resourceValue(state, cond.resource), cond.op, cond.value) ? yes() : no;
    case 'crewSize': return compare(aboardCrew(state).length, cond.op, cond.value) ? yes() : no;
    case 'memory': return (cond.key in state.memories) !== cond.negate ? yes() : no;
    case 'clues': return compare(state.world.clues.filter((c) => c.found).length, cond.op, cond.value) ? yes() : no;
    case 'part': {
      if (!state.ship) return no;
      const has = Object.values(state.ship.slots).some((s) => s && s.part === cond.part) || state.ship.hold.includes(cond.part);
      return has ? yes() : no;
    }
    case 'romance': {
      const inLove = !!pilot && Object.entries(pilot.bonds).some(([id, b]) => (b === 'romance' || b === 'married') && alive(state.characters[id]));
      return inLove !== !!cond.negate ? yes() : no;
    }
    case 'partner': {
      const partner = aboardCrew(state).find((c) => pilot?.bonds[c.id] === cond.bond);
      if (!partner || (bindings.crew && bindings.crew !== partner.id)) return no;
      return yes({ ...bindings, crew: partner.id });
    }
    default: return no;
  }
}
