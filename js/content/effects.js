// The effect language used by events ("credits -300", "{crew} gains trait \"Resentful\"", ...).
import { key } from '../core/key.js';
import { RESOURCES } from './conditions.js';

export const ATTRIBUTES = ['piloting', 'toughness', 'tech', 'charm'];
// Names from the first version, and what they became.
export const OLD_ATTRIBUTES = { combat: 'toughness', vigor: 'toughness', science: 'tech' };

export function attributeError(word) {
  const now = OLD_ATTRIBUTES[key(word)];
  return now ? `unknown attribute "${word}" — use ${now}` : `unknown attribute "${word}" (use ${ATTRIBUTES.join(', ')})`;
}
const STATS = ['mood', ...ATTRIBUTES];
const WHO = '\\{(pilot|crew|target)\\}';
const ANY_WHO = '\\{?(pilot|crew|target)\\}?';
const N = '([+-]\\d+)';

const traitList = (s) => s.split(/\s+or\s+|\s*,\s*/i).map((t) => key(t.replace(/"/g, ''))).filter(Boolean);
// "Ace and Jealous": only people with all of them.
const traitsOf = (s) => (/\s+and\s+/i.test(s) ? { traits: s.split(/\s+and\s+/i).map((t) => key(t.replace(/"/g, ''))), allTraits: true } : { traits: traitList(s) });

const rules = [
  [new RegExp(`^everyone with traits?\\s+(.+?)\\s+on (good|bad) terms with\\s+${ANY_WHO}\\s+mood\\s+${N}$`, 'i'), (m) => ({ type: 'groupMood', traits: traitList(m[1]), terms: { who: m[3].toLowerCase(), good: m[2].toLowerCase() === 'good' }, delta: Number(m[4]) })],
  [new RegExp(`^everyone with traits?\\s+(.+?)\\s+and a child aboard\\s+mood\\s+${N}$`, 'i'), (m) => ({ type: 'groupMood', traits: traitList(m[1]), childAboard: true, delta: Number(m[2]) })],
  [new RegExp(`^everyone with traits?\\s+(.+?)\\s+mood\\s+${N}$`, 'i'), (m) => ({ type: 'groupMood', ...traitsOf(m[1]), delta: Number(m[2]) })],
  [new RegExp(`^everyone without traits?\\s+(.+?)\\s+mood\\s+${N}$`, 'i'), (m) => ({ type: 'groupMood', traits: traitList(m[1]), without: true, delta: Number(m[2]) })],
  [new RegExp(`^relation\\s+${ANY_WHO}\\s+everyone without traits?\\s+(.+?)\\s+${N}$`, 'i'), (m) => ({ type: 'groupRelation', who: m[1].toLowerCase(), traits: traitList(m[2]), without: true, delta: Number(m[3]) })],
  [new RegExp(`^relation\\s+${ANY_WHO}\\s+everyone with traits?\\s+(.+?)\\s+${N}$`, 'i'), (m) => ({ type: 'groupRelation', who: m[1].toLowerCase(), traits: traitList(m[2]), delta: Number(m[3]) })],
  [new RegExp(`^relation\\s+${ANY_WHO}\\s+everyone\\s+${N}$`, 'i'), (m) => ({ type: 'groupRelation', who: m[1].toLowerCase(), traits: [], without: true, delta: Number(m[2]) })],
  [/^heal someone wounded$/i, () => ({ type: 'healOne' })],
  [new RegExp(`^${WHO}\\s+(${Object.keys(OLD_ATTRIBUTES).join('|')})\\s+${N}$`, 'i'), (m) => ({ error: attributeError(m[2]) })],
  [new RegExp(`^${WHO}\\s+loyalty\\s+${N}$`, 'i'), (m) => ({ error: `loyalty is gone — write relation {${m[1].toLowerCase()}} {pilot} ${m[2]}` })],
  [new RegExp(`^(${RESOURCES.join('|')})\\s+${N}\\s+to\\s+([+-]?\\d+)$`, 'i'), (m) => (Number(m[3]) > Number(m[2]) ? { type: 'resource', resource: m[1].toLowerCase(), delta: Number(m[2]), upTo: Number(m[3]) } : { error: `"${m[2]} to ${m[3]}": the second number must be bigger` })],
  [new RegExp(`^(${RESOURCES.join('|')})\\s+${N}$`, 'i'), (m) => ({ type: 'resource', resource: m[1].toLowerCase(), delta: Number(m[2]) })],
  [new RegExp(`^${WHO}\\s+(${STATS.join('|')})\\s+${N}$`, 'i'), (m) => ({ type: 'stat', who: m[1].toLowerCase(), field: m[2].toLowerCase(), delta: Number(m[3]) })],
  [new RegExp(`^${WHO}\\s+(gains|loses) trait\\s+(.+)$`, 'i'), (m) => {
    // "gains trait "Ace" or "Famous"": one of them, at random, among those they don't have yet.
    const traits = m[3].split(/"?\s+or\s+"?/i).map((t) => key(t.replace(/"/g, ''))).filter(Boolean);
    return { type: 'trait', who: m[1].toLowerCase(), trait: traits[0], ...(traits.length > 1 ? { traits } : {}), gain: m[2].toLowerCase() === 'gains' };
  }],
  [new RegExp(`^${WHO}\\s+(?:is\\s+)?nicknamed\\s+"([^"]+)"$`, 'i'), (m) => ({ type: 'nickname', who: m[1].toLowerCase(), nickname: m[2].trim() })],
  [new RegExp(`^${WHO}\\s+gets a nickname:?\\s+(.+)$`, 'i'), (m) => {
    // One of the names, at random, and only if they have no nickname yet.
    const choices = [...m[2].matchAll(/"([^"]+)"/g)].map((x) => x[1].trim()).filter(Boolean);
    return choices.length ? { type: 'nickname', who: m[1].toLowerCase(), choices, ifNone: true } : { error: 'write the nicknames in quotes: {crew} gets a nickname: "Champ", "Comet"' };
  }],
  [new RegExp(`^${WHO}\\s+loses (?:the |their |a )?nickname$`, 'i'), (m) => ({ type: 'nickname', who: m[1].toLowerCase(), nickname: '' })],
  [new RegExp(`^${WHO}\\s+wounded$`, 'i'), (m) => ({ type: 'wound', who: m[1].toLowerCase() })],
  [new RegExp(`^${WHO}\\s+leaves$`, 'i'), (m) => ({ type: 'leave', who: m[1].toLowerCase() })],
  [new RegExp(`^${WHO}\\s+dies$`, 'i'), (m) => ({ type: 'die', who: m[1].toLowerCase() })],
  [new RegExp(`^relation\\s+${ANY_WHO}\\s+${ANY_WHO}\\s+${N}$`, 'i'), (m) => ({ type: 'relation', a: m[1].toLowerCase(), b: m[2].toLowerCase(), delta: Number(m[3]) })],
  [new RegExp(`^(romance|marry)\\s+${ANY_WHO}\\s+${ANY_WHO}$`, 'i'), (m) => ({ type: m[1].toLowerCase(), a: m[2].toLowerCase(), b: m[3].toLowerCase() })],
  [/^promise:\s*(.+?)\s+within\s+(\d+)\s+months?$/i, (m) => ({ type: 'promise', key: key(m[1]), months: Number(m[2]) })],
  [/^keep promise:\s*(.+)$/i, (m) => ({ type: 'keepPromise', key: key(m[1]) })],
  [/^(remember|forget):\s*(.+)$/i, (m) => ({ type: 'memory', key: key(m[2]), remember: m[1].toLowerCase() === 'remember' })],
  [/^\{pilot\}\s+imprisoned by\s+(.+)$/i, (m) => ({ type: 'imprison', captor: key(m[1]) })],
  [/^\{pilot\}\s+freed$/i, () => ({ type: 'freed' })],
  [/^retake ship$/i, () => ({ type: 'retakeShip' })],
  [/^lose ship$/i, () => ({ type: 'loseShip' })],
  [/^mutineers leave$/i, () => ({ type: 'mutineersLeave' })],
  [/^mutineers die$/i, () => ({ type: 'mutineersDie' })],
  [/^forgive mutineers$/i, () => ({ type: 'forgiveMutineers' })],
  [/^clue$/i, () => ({ type: 'clue' })],
  [/^chronicle:\s*(.+)$/i, (m) => ({ type: 'chronicle', text: m[1].trim() })],
  [/^recruit with trait\s+"?([^"]+)"?$/i, (m) => ({ type: 'recruit', trait: key(m[1]) })],
  [/^recruit$/i, () => ({ type: 'recruit' })],
  [/^recruit(?:\s+a\s+(man|woman)|\s+someone\s+(nonbinary))?\s*(,.*)?$/i, (m) => recruitDetails(m)],
  [/^gain part\s+"?([^"]+)"?$/i, (m) => ({ type: 'gainPart', part: key(m[1]) })],
  [/^lose part\s+"?([^"]+)"?$/i, (m) => ({ type: 'losePart', part: key(m[1]) })],
  [/^break random part$/i, () => ({ type: 'breakPart' })],
  [/^time\s+\+?(\d+)\s+days?$/i, (m) => ({ type: 'time', days: Number(m[1]) })],
  [/^everyone\s+mood\s+([+-]\d+)$/i, (m) => ({ type: 'everyoneMood', delta: Number(m[1]) })],
  [/^relation\s+everyone\s+([+-]\d+)$/i, (m) => ({ type: 'relationAll', delta: Number(m[1]) })],
  [/^time\s+\+?(\d+)\s+(months?|weeks?)$/i, (m) => ({ type: 'time', weeks: Number(m[1]) * (/^month/i.test(m[2]) ? 4 : 1) })],
  [/^(?:→|->)\s*fight:\s*(.+?)(?:\s*,\s*with\s+(.+))?$/i, (m) => {
    const who = m[2] ? m[2].split(/\s*,\s*(?:and\s+)?|\s+and\s+/i).map((w) => w.match(/^\{(pilot|crew|target)\}$/i)?.[1].toLowerCase()) : null;
    return who?.includes(undefined) ? { error: `didn't understand who fights in "with ${m[2]}": write it like with {crew} and {pilot}` } : { type: 'goFight', id: key(m[1]), with: who };
  }],
  // "→ combat: Leviathan, enemy damage -1": the whole fight starts with it.
  [new RegExp(`^(?:→|->)\\s*combat:\\s*(.+?)\\s*,\\s*enemy damage\\s+${N}$`, 'i'), (m) => ({ type: 'goCombat', id: key(m[1]), damage: Number(m[2]) })],
  [/^(?:→|->)\s*(combat|event):\s*(.+)$/i, (m) => ({ type: m[1].toLowerCase() === 'combat' ? 'goCombat' : 'goEvent', id: key(m[2]) })],
];

// Effects on the fight itself: only an enemy's options can have them. Some only make sense
// against a ship, others only on foot.
export const COMBAT_EFFECTS = new Set(['endFight', 'enemyLosesTurn', 'enemyStat', 'shipShield', 'nextHit', 'nextShot']);
const combatRules = [
  [/^end fight$/i, () => ({ type: 'endFight' })],
  [/^enemy loses (?:a |the |its |their )?turn$/i, () => ({ type: 'enemyLosesTurn' })],
  [new RegExp(`^enemy (damage|shield|hull|life)\\s+${N}$`, 'i'), (m) => ({ type: 'enemyStat', field: m[1].toLowerCase(), delta: Number(m[2]) })],
  [new RegExp(`^enemy next hit\\s+${N}$`, 'i'), (m) => ({ type: 'nextHit', delta: Number(m[1]) })],
  [new RegExp(`^next shot\\s+${N}$`, 'i'), (m) => ({ type: 'nextShot', delta: Number(m[1]) })],
  [new RegExp(`^shield\\s+${N}$`, 'i'), (m) => ({ type: 'shipShield', delta: Number(m[1]) })],
];

const wrongFight = (e, combat) => (combat === 'foot'
  ? (e.type === 'shipShield' ? "there are no shields on foot" : ['nextHit', 'nextShot'].includes(e.type) ? '"enemy next hit" and "next shot" only work in ship fights' : ['hull', 'shield'].includes(e.field) ? `on foot there is no enemy ${e.field}: use "enemy life -2"` : null)
  : e.field === 'life' ? 'ships have no life: use "enemy hull -2"' : null);

// `combat`: 'ship' (or true) for the options of a ship's crew, 'foot' for those of people on foot.
export function parseEffect(phrase, { combat = false } = {}) {
  const p = phrase.trim().replace(/\s+/g, ' ');
  // "every adult …" is "everyone …" without the children.
  if (/(^|\s)every adult(\s|$)/i.test(p) && !/^\d+\s*%/.test(p)) {
    const e = parseEffect(p.replace(/(^|\s)every adult(?=\s|$)/i, '$1everyone'));
    return e.error || !['groupMood', 'groupRelation', 'everyoneMood'].includes(e.type) ? (e.error ? e : { error: `"every adult" only works with mood and relation of a group` }) : { ...e, adults: true };
  }
  // "10% chance: {pilot} gains trait "Ruthless"" — the effect happens only now and then.
  const chance = p.match(/^(\d+)\s*%\s*chance\s*:\s*(.+)$/i);
  if (chance) {
    const percent = Number(chance[1]);
    if (percent < 1 || percent > 99) return { error: `"${percent}% chance": use a number from 1 to 99` };
    const effect = parseEffect(chance[2], { combat });
    if (['goFight', 'goCombat', 'goEvent'].includes(effect.type)) return { error: `"${chance[2]}" can't be left to a % chance: write two random: outcomes, one of them with it` };
    return effect.error ? effect : { type: 'chance', percent, effect };
  }
  for (const [re, build] of combatRules) {
    const m = p.match(re);
    if (!m) continue;
    if (!combat) return { error: `"${p}" only works in an enemy's options (content/enemies or content/foes)` };
    const e = build(m), wrong = wrongFight(e, combat);
    return wrong ? { error: wrong } : e;
  }
  for (const [re, build] of rules) {
    const m = p.match(re);
    if (!m) continue;
    const e = build(m);
    return combat && ['goCombat', 'goFight'].includes(e.type) ? { error: "an enemy's options can't lead to another fight" } : e;
  }
  return { error: `didn't understand the effect "${p}"` };
}

// "recruit a man, age 26-50, tech 4, trait "Bad Leg", relation everyone +3, mood 2"
function recruitDetails(m) {
  const e = { type: 'recruit' };
  const g = (m[1] ?? m[2])?.toLowerCase();
  if (g) e.gender = g;
  for (const part of (m[3] ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
    let p;
    if ((p = part.match(/^age\s+(\d+)\s*-\s*(\d+)$/i))) e.age = [Number(p[1]), Number(p[2])];
    else if ((p = part.match(new RegExp(`^(${ATTRIBUTES.join('|')})\\s+([1-5])$`, 'i')))) e.attributes = { ...e.attributes, [p[1].toLowerCase()]: Number(p[2]) };
    else if ((p = part.match(/^trait\s+"?([^"]+)"?$/i))) e.traits = [...(e.traits ?? []), key(p[1])];
    else if ((p = part.match(/^relation everyone\s+([+-]\d+)$/i))) e.relation = Number(p[1]);
    else if ((p = part.match(/^mood\s+(\d+)$/i))) e.mood = Math.min(10, Number(p[1]));
    else if ((p = part.match(/^nicknamed\s+"([^"]+)"$/i))) e.nickname = p[1].trim();
    else if ((p = part.match(/^no nickname$/i))) e.nickname = '';
    else return { error: `didn't understand "${part}" in recruit (use: a man / a woman, age 26-50, tech 4, trait "Bad Leg", relation everyone +3, mood 2, nicknamed "Doc")` };
  }
  return e;
}
