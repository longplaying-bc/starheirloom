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

const rules = [
  [new RegExp(`^everyone with traits?\\s+(.+?)\\s+on (good|bad) terms with\\s+${ANY_WHO}\\s+mood\\s+${N}$`, 'i'), (m) => ({ type: 'groupMood', traits: traitList(m[1]), terms: { who: m[3].toLowerCase(), good: m[2].toLowerCase() === 'good' }, delta: Number(m[4]) })],
  [new RegExp(`^everyone with traits?\\s+(.+?)\\s+mood\\s+${N}$`, 'i'), (m) => ({ type: 'groupMood', traits: traitList(m[1]), delta: Number(m[2]) })],
  [new RegExp(`^everyone without traits?\\s+(.+?)\\s+mood\\s+${N}$`, 'i'), (m) => ({ type: 'groupMood', traits: traitList(m[1]), without: true, delta: Number(m[2]) })],
  [new RegExp(`^relation\\s+${ANY_WHO}\\s+everyone with traits?\\s+(.+?)\\s+${N}$`, 'i'), (m) => ({ type: 'groupRelation', who: m[1].toLowerCase(), traits: traitList(m[2]), delta: Number(m[3]) })],
  [/^heal someone wounded$/i, () => ({ type: 'healOne' })],
  [new RegExp(`^${WHO}\\s+(${Object.keys(OLD_ATTRIBUTES).join('|')})\\s+${N}$`, 'i'), (m) => ({ error: attributeError(m[2]) })],
  [new RegExp(`^${WHO}\\s+loyalty\\s+${N}$`, 'i'), (m) => ({ error: `loyalty is gone — write relation {${m[1].toLowerCase()}} {pilot} ${m[2]}` })],
  [new RegExp(`^(${RESOURCES.join('|')})\\s+${N}$`, 'i'), (m) => ({ type: 'resource', resource: m[1].toLowerCase(), delta: Number(m[2]) })],
  [new RegExp(`^${WHO}\\s+(${STATS.join('|')})\\s+${N}$`, 'i'), (m) => ({ type: 'stat', who: m[1].toLowerCase(), field: m[2].toLowerCase(), delta: Number(m[3]) })],
  [new RegExp(`^${WHO}\\s+(gains|loses) trait\\s+"?([^"]+)"?$`, 'i'), (m) => ({ type: 'trait', who: m[1].toLowerCase(), trait: key(m[3]), gain: m[2].toLowerCase() === 'gains' })],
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
  [/^gain part\s+"?([^"]+)"?$/i, (m) => ({ type: 'gainPart', part: key(m[1]) })],
  [/^break random part$/i, () => ({ type: 'breakPart' })],
  [/^time\s+\+?(\d+)\s+days?$/i, (m) => ({ type: 'time', days: Number(m[1]) })],
  [/^everyone\s+mood\s+([+-]\d+)$/i, (m) => ({ type: 'everyoneMood', delta: Number(m[1]) })],
  [/^relation\s+everyone\s+([+-]\d+)$/i, (m) => ({ type: 'relationAll', delta: Number(m[1]) })],
  [/^time\s+\+?(\d+)\s+(months?|weeks?)$/i, (m) => ({ type: 'time', weeks: Number(m[1]) * (/^month/i.test(m[2]) ? 4 : 1) })],
  [/^(?:→|->)\s*(combat|event):\s*(.+)$/i, (m) => ({ type: m[1].toLowerCase() === 'combat' ? 'goCombat' : 'goEvent', id: key(m[2]) })],
];

export function parseEffect(phrase) {
  const p = phrase.trim().replace(/\s+/g, ' ');
  for (const [re, build] of rules) {
    const m = p.match(re);
    if (m) return build(m);
  }
  return { error: `didn't understand the effect "${p}"` };
}
