// Reads the simpler "sheet" files: traits, parts, places and enemies.
// Format: "# Name", then "key: value" lines, then a free description.
import { toLines } from './lines.js';
import { key } from '../core/key.js';
import { parseOptions } from './parse-options.js';
import { refsOf } from './parse-event.js';
import { ATTRIBUTES, parseEffect, attributeError } from './effects.js';

export const ACTIONS = ['shoot', 'repair', 'flee', 'interact', 'attack', 'help', 'any'];
const actionOf = (word) => (key(word) === 'negotiate' ? 'interact' : key(word)); // its old name
export const SLOTS = ['weapon', 'engine', 'shield', 'utility'];
export const PLACE_ACTIONS = ['trade', 'repair', 'recruit', 'rest', 'explore'];
export const INTENTS = ['shoot', 'charge', 'repair'];
export const MOVES = ['hit', 'wind_up', 'recover']; // on foot
export const MUTINEERS = 'mutineers'; // foes who are the player's own crew, so their file names nobody
const PART_FIELDS = ['damage', 'shield', 'engine', 'berths', 'cargo', 'hull'];

// What a trait can do in a fight (rules/fight-traits.js): the line's name and the key it is kept under.
// The second line is for ships, the first for people on foot (`command` and `side by side` work in both).
const FIGHT_POWERS = { anger: 'anger', patch_up: 'patchUp', guard: 'guard', command: 'command', side_by_side: 'sideBySide', attack_mood: 'attackMood', finish_off: 'finishOff', discord: 'discord', life: 'life', loot: 'loot', truce_mood: 'truceMood',
  first_shot: 'firstShot', quick_shield: 'quickShield', free_patch: 'freePatch', head_start: 'headStart', plot_escape: 'plotEscape' };

const KEYS = {
  trait: ['bonus', 'clashes', 'likes', 'never_with', 'inheritable', 'birth_chance', 'loyal', 'when_chosen', 'when_refused', 'reroll', 'better_prices', 'mood_floor', 'mood_drifts_to', 'eats', 'leader', 'medic', 'sickly', 'lifespan', 'fertility', 'superstitious', 'recruits', 'interest', 'ship_bonus', 'instigator', 'romance', 'jealous', 'protective', 'navigator', 'cook', 'always_inherited', 'late_bloomer', 'gifted_children', 'tutor', 'unravels', 'trauma', 'numb', 'sell_price', 'save_spare', ...Object.keys(FIGHT_POWERS)],
  part: ['slot', 'effect', 'bonus', 'risk', 'price', 'escape_pod'],
  place: ['type', 'actions', 'names'],
  enemy: ['hull', 'damage', 'shield', 'intents', 'reward', 'negotiable', 'defeat', 'interact', 'distance', 'talk'],
  foe: ['person', 'moves', 'negotiable', 'interact', 'distance', 'talk'],
};
const list = (v) => v.split(',').map((s) => s.trim()).filter(Boolean);
const yes = (v) => /^(yes|true|sim)$/i.test(v.trim());

function parseBonus(value) {
  const m = value.match(/^(\w+)\s*([+-]\d+)(?:\s+on\s+(\w+))?$/i);
  if (!m) return { error: `didn't understand the bonus "${value}" (example: toughness +1 on shoot)` };
  const attribute = key(m[1]);
  if (!ATTRIBUTES.includes(attribute)) return { error: attributeError(m[1]) };
  // "on shoot/repair/flee/interact" is a combat action; any other word is an option tag
  // ("tech +2 on plants" counts in tests of options tagged plants).
  const action = m[3] ? actionOf(m[3]) : 'any';
  return { attribute, value: Number(m[2]), action };
}

export function parseSheet(text, file, kind) {
  const errors = [];
  const err = (line, message) => errors.push({ file, line, message });
  const lines = toLines(text);
  let i = 0;
  while (i < lines.length && !lines[i].content) i++;
  if (i >= lines.length || !lines[i].content.startsWith('#')) {
    err(lines[i]?.number ?? 1, 'missing name (a line starting with #)');
    return { sheet: null, errors };
  }
  const name = lines[i++].content.replace(/^#+\s*/, '');
  const id = key(name); // events refer to sheets by name, e.g. "Unstable Reactor" -> unstable_reactor
  const defaults = {
    trait: { bonuses: [], clashes: [], likes: [], neverWith: [], inheritable: true, birthChance: 5, loyal: false, reactions: [], reroll: false, betterPrices: 0, moodFloor: 0, moodTarget: null, eats: 1, leader: false, medic: false, sickly: 0, lifespan: 0, fertility: 1, superstitious: false, recruits: null, interest: 0, shipBonuses: [], instigator: false, romance: 1, jealous: false, protective: false, navigator: false, cook: false, alwaysInherited: false, lateBloomer: false, giftedChildren: 0, tutor: false, unravels: false, trauma: false, numb: 0, sellPrice: 0, saveSpare: 0 },
    part: { slot: null, effects: [], bonuses: [], risk: null, price: 100, escapePod: false },
    place: { type: id, actions: [], names: [] },
    enemy: { hull: 4, damage: 1, shield: 0, intents: ['shoot'], reward: [], negotiable: false, defeat: { type: 'death' }, interact: null, distance: 1, talk: '', options: [], refs: [] },
    foe: { people: [], moves: ['hit'], negotiable: false, interact: null, distance: 1, talk: '', options: [], refs: [] },
  }[kind];
  const sheet = { id, name, description: '', ...structuredClone(defaults) };

  while (i < lines.length && lines[i].content) {
    const l = lines[i++];
    const m = l.content.match(/^([^:]+):\s*(.*)$/);
    const k = m ? key(m[1]) : null;
    if (!m || !KEYS[kind].includes(k)) { err(l.number, `unknown line: ${l.content} (expected one of: ${KEYS[kind].join(', ').replace(/_/g, ' ')})`); continue; }
    const v = m[2].trim();
    const num = () => { const n = Number(v); if (Number.isNaN(n)) err(l.number, `${m[1]} must be a number`); return n; };
    const whole = () => { if (/^[1-9]\d*$/.test(v)) return Number(v); err(l.number, `${m[1]} must be a whole number, 1 or more`); return 1; };
    if (kind === 'trait' && FIGHT_POWERS[k]) {
      const value = ['discord', 'free_patch'].includes(k) && yes(v) ? 1 : Number(v || NaN);
      if (Number.isNaN(value)) err(l.number, `${m[1]} must be a number`); else (sheet.fight ??= {})[FIGHT_POWERS[k]] = value;
      continue;
    }
    switch (`${kind}.${k}`) {
      case 'trait.bonus': case 'part.bonus': {
        const b = parseBonus(v); if (b.error) err(l.number, b.error); else sheet.bonuses.push(b); break;
      }
      case 'trait.clashes': sheet.clashes.push(...list(v).map(key)); break;
      case 'trait.likes': sheet.likes.push(...list(v).map(key)); break;
      case 'trait.never_with': sheet.neverWith.push(...list(v).map(key)); break;
      case 'trait.inheritable': sheet.inheritable = yes(v); break;
      case 'trait.birth_chance': sheet.birthChance = num(); break;
      case 'trait.loyal': sheet.loyal = yes(v); break;
      case 'trait.when_chosen': case 'trait.when_refused':
        for (const part of list(v)) {
          const r = part.match(/^([\w ]+?)\s*([+-]\d+)$/);
          if (!r) err(l.number, `didn't understand "${part}" (example: gamble +2)`);
          else sheet.reactions.push({ tag: key(r[1]), when: k === 'when_chosen' ? 'chosen' : 'refused', delta: Number(r[2]) });
        }
        break;
      case 'trait.reroll': sheet.reroll = yes(v); break;
      case 'trait.mood_floor': sheet.moodFloor = num(); break;
      case 'trait.mood_drifts_to': sheet.moodTarget = num(); break;
      case 'trait.eats': sheet.eats = num(); break;
      case 'trait.leader': sheet.leader = yes(v); break;
      case 'trait.medic': sheet.medic = yes(v); break;
      case 'trait.sickly': sheet.sickly = Number(v.replace('%', '')); break;
      case 'trait.lifespan': sheet.lifespan = num(); break;
      case 'trait.fertility': sheet.fertility = num(); break;
      case 'trait.superstitious': sheet.superstitious = yes(v); break;
      case 'trait.recruits': sheet.recruits = yes(v); break;
      case 'trait.interest': sheet.interest = Number(v.replace('%', '')); break;
      case 'trait.ship_bonus': { const b = parseBonus(v); if (b.error) err(l.number, b.error); else sheet.shipBonuses.push(b); break; }
      case 'trait.instigator': sheet.instigator = yes(v); break;
      case 'trait.romance': sheet.romance = num(); break;
      case 'trait.jealous': sheet.jealous = yes(v); break;
      case 'trait.protective': sheet.protective = yes(v); break;
      case 'trait.navigator': sheet.navigator = yes(v); break;
      case 'trait.cook': sheet.cook = yes(v); break;
      case 'trait.always_inherited': sheet.alwaysInherited = yes(v); break;
      case 'trait.late_bloomer': sheet.lateBloomer = yes(v); break;
      case 'trait.gifted_children': sheet.giftedChildren = whole(); break;
      case 'trait.tutor': sheet.tutor = yes(v); break;
      case 'trait.unravels': sheet.unravels = yes(v); break;
      case 'trait.numb': sheet.numb = whole(); break;
      case 'trait.trauma': sheet.trauma = yes(v); break;
      case 'trait.sell_price': case 'trait.save_spare': {
        const n = Number(v.replace('%', ''));
        if (!(n >= 1 && n <= 100)) err(l.number, `${m[1]} must be a percentage from 1 to 100`); else sheet[k === 'sell_price' ? 'sellPrice' : 'saveSpare'] = n;
        break;
      }
      case 'trait.better_prices': sheet.betterPrices = Number(v.replace('%', '')); if (Number.isNaN(sheet.betterPrices)) err(l.number, 'better prices must be a number (example: better prices: 10)'); break;
      case 'part.slot': {
        const s = key(v);
        if (!SLOTS.includes(s)) err(l.number, `unknown slot: ${v} (use weapon, engine, shield or utility)`); else sheet.slot = s;
        break;
      }
      case 'part.effect': {
        const e = v.match(/^(\w+)\s*\+?(-?\d+)$/);
        if (!e || !PART_FIELDS.includes(key(e[1]))) err(l.number, `didn't understand the effect "${v}" (use ${PART_FIELDS.join(', ')} with a number)`);
        else sheet.effects.push({ field: key(e[1]), value: Number(e[2]) });
        break;
      }
      case 'part.risk': {
        const r = v.match(/^(\d+)%\s+(.+?)\s+on\s+(\w+)$/i);
        if (!r) err(l.number, `didn't understand the risk "${v}" (example: 15% internal damage on repair)`);
        else sheet.risk = { chance: Number(r[1]) / 100, result: r[2], when: actionOf(r[3]) };
        break;
      }
      case 'part.price': sheet.price = num(); break;
      case 'part.escape_pod': sheet.escapePod = yes(v); break;
      case 'place.type': sheet.type = key(v); break;
      case 'place.actions':
        for (const a of list(v).map(key)) {
          if (!PLACE_ACTIONS.includes(a)) err(l.number, `unknown action: ${a} (use ${PLACE_ACTIONS.join(', ')})`); else sheet.actions.push(a);
        }
        break;
      case 'place.names': sheet.names = list(v); break;
      case 'enemy.hull': sheet.hull = num(); break;
      case 'enemy.damage': sheet.damage = num(); break;
      case 'enemy.shield': sheet.shield = num(); break;
      case 'enemy.intents': {
        const ints = list(v).map(key);
        for (const t of ints) if (!INTENTS.includes(t)) err(l.number, `unknown intent: ${t} (use ${INTENTS.join(', ')})`);
        sheet.intents = ints.filter((t) => INTENTS.includes(t));
        break;
      }
      case 'enemy.reward':
        for (const phrase of list(v)) {
          if (/\{(crew|target)\}/i.test(phrase)) { err(l.number, `rewards can't use {crew} or {target}: nobody is chosen after a fight ("${phrase}")`); continue; }
          const e = parseEffect(phrase); if (e.error) err(l.number, e.error); else sheet.reward.push(e);
        }
        break;
      case 'foe.person': {
        const p = v.match(/^(.+?)\s*,\s*life\s+(\d+)\s*,\s*damage\s+(\d+)$/i);
        if (id === MUTINEERS) err(l.number, "the mutineers are the captain's own crew: their file has no person: lines");
        else if (!p || Number(p[2]) < 1) err(l.number, `didn't understand "${v}" (example: person: Big Moe, life 6, damage 2)`);
        else if (sheet.people.length === 3) err(l.number, 'at most 3 people in a fight');
        else sheet.people.push({ name: p[1], life: Number(p[2]), damage: Number(p[3]) });
        break;
      }
      case 'foe.moves': {
        const moves = list(v).map(key);
        for (const t of moves) if (!MOVES.includes(t)) err(l.number, `unknown move: ${t.replace(/_/g, ' ')} (use ${MOVES.join(', ').replace(/_/g, ' ')})`);
        if (moves.some((t) => MOVES.includes(t))) sheet.moves = moves.filter((t) => MOVES.includes(t));
        break;
      }
      case 'foe.interact': case 'enemy.interact': sheet.interact = whole(); break;
      case 'foe.distance': case 'enemy.distance': sheet.distance = whole(); break;
      case 'foe.talk': case 'enemy.talk': sheet.talk = v; break;
      case 'foe.negotiable': case 'enemy.negotiable': sheet.negotiable = yes(v); break;
      case 'enemy.defeat': {
        const d = v.match(/^prison\s+by\s+(.+)$/i);
        if (d) sheet.defeat = { type: 'prison', captor: key(d[1]) };
        else if (/^death$/i.test(v)) sheet.defeat = { type: 'death' };
        else err(l.number, `didn't understand "defeat: ${v}" (use "defeat: death" or "defeat: prison by pirates")`);
        break;
      }
    }
  }
  if (kind === 'enemy' || kind === 'foe') {
    // After the description: what they say when you get through to them, and what you can do then.
    const first = lines.findIndex((l, n) => n >= i && l.indent === 0 && l.content.startsWith('*'));
    const end = first === -1 ? lines.length : first;
    const talk = lines.findIndex((l, n) => n >= i && n < end && /^talk\s*:/i.test(l.content));
    if (talk !== -1) { sheet.talk = lines[talk].content.replace(/^talk\s*:\s*/i, ''); lines.splice(talk, 1); }
    const start = first === -1 ? lines.length : talk === -1 ? first : first - 1;
    const ref = (obj, line) => { for (const r of refsOf(obj)) sheet.refs.push({ ...r, line }); };
    sheet.options = parseOptions(lines, start, { err, ref, combat: kind === 'foe' ? 'foot' : 'ship' });
    lines.length = start;
  }
  sheet.description = lines.slice(i).map((l) => l.content).join('\n').trim();
  if (kind === 'foe' && id !== MUTINEERS && !sheet.people.length && !errors.length) err(1, 'who is it? Add a line like person: Big Moe, life 6, damage 2');
  if (kind === 'part' && !sheet.slot) err(lines[0]?.number ?? 1, 'a part needs a slot: line');
  return { sheet, errors };
}

export function parseNames(text) {
  return toLines(text).map((l) => l.content).filter(Boolean);
}
