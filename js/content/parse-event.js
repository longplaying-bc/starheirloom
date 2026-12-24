// Reads one event file (see the reference event "Old Debt" in tests/fixtures/old-debt.txt).
import { toLines } from './lines.js';
import { parseCondition } from './conditions.js';
import { parseOptions } from './parse-options.js';
import { key } from '../core/key.js';
import { PRONOUN_FORMS } from '../rules/gender.js';

const HEADERS = ['place', 'condition', 'weight', 'unique', 'show', 'same_crew'];
// Records what an event refers to (traits, parts, enemies, events, memories) and on which line,
// so the verifier can point at the exact line when a name doesn't exist.
export function refsOf(obj) {
  switch (obj.type) {
    case 'crewTrait': case 'targetTrait': case 'pilotTrait': case 'roleLacksTrait': case 'someoneTrait': case 'groupMood': case 'groupRelation': return obj.traits.map((id) => ({ kind: 'trait', id }));
    case 'trait': return (obj.traits ?? [obj.trait]).map((id) => ({ kind: 'trait', id }));
    case 'recruit': return [obj.trait, ...(obj.traits ?? [])].filter(Boolean).map((id) => ({ kind: 'trait', id }));
    case 'part': return [{ kind: 'part', id: obj.part }];
    case 'gainPart': case 'losePart': return [{ kind: 'part', id: obj.part }];
    case 'imprison': return [{ kind: 'imprison', id: obj.captor }];
    case 'freed': return [{ kind: 'freed', id: 'freed' }];
    case 'goCombat': return [{ kind: 'enemy', id: obj.id }];
    case 'goFight': return [{ kind: 'foe', id: obj.id }];
    case 'goEvent': return [{ kind: 'event', id: obj.id }];
    case 'chance': return refsOf(obj.effect);
    case 'promise': return [{ kind: 'promiseWrite', id: obj.key }];
    case 'keepPromise': return [{ kind: 'promiseRead', id: obj.key }, { kind: 'promiseKeep', id: obj.key }];
    case 'promised': case 'brokePromise': return [{ kind: 'promiseRead', id: obj.key }];
    case 'memory': return [{ kind: 'remember' in obj ? (obj.remember ? 'memoryWrite' : 'memoryRead') : 'memoryRead', id: obj.key }];
    default: return [];
  }
}


export function parseEvent(text, file) {
  const errors = [];
  const err = (line, message) => errors.push({ file, line, message });
  const id = key(file.split('/').pop().replace(/\.txt$/i, ''));
  const lines = toLines(text);
  let i = 0;
  const skipBlank = () => { while (i < lines.length && !lines[i].content) i++; };

  // Pronouns like {crew:he}: catch typos anywhere in the file.
  for (const l of lines) {
    for (const m of l.content.matchAll(/\{(\w+):([^}]*)\}/g)) {
      const who = m[1].toLowerCase();
      if (!['pilot', 'crew', 'target', 'leader', 'lost'].includes(who) || !PRONOUN_FORMS.includes(m[2].toLowerCase())) {
        const w = ['pilot', 'crew', 'target', 'leader', 'lost'].includes(who) ? who : 'crew';
        err(l.number, `didn't understand ${m[0]} — use ${PRONOUN_FORMS.map((f) => `{${w}:${f}}`).join(', ')} (capitalize for the start of a sentence: {${w}:He})`);
      }
    }
  }
  skipBlank();
  if (i >= lines.length || !lines[i].content.startsWith('#')) {
    err(lines[i]?.number ?? 1, 'missing title (a line starting with #)');
    return { event: null, errors };
  }
  const event = { id, title: lines[i].content.replace(/^#+\s*/, ''), place: ['any'], conditions: [], weight: 10, unique: false, text: '', options: [], refs: [] };
  const ref = (obj, line) => { for (const r of refsOf(obj)) event.refs.push({ ...r, line }); };
  i++;

  // Headers: "key: value" lines until the first blank line.
  while (i < lines.length && lines[i].content) {
    const l = lines[i++];
    const m = l.content.match(/^([^:]+):\s*(.*)$/);
    const name = m ? key(m[1]) : null;
    if (!m || !HEADERS.includes(name)) { err(l.number, `unknown header: ${m ? m[1].trim() : l.content}`); continue; }
    const value = m[2].trim();
    if (name === 'place') event.place = value.split(',').map((p) => key(p)).filter(Boolean);
    else if (name === 'condition') {
      const c = parseCondition(value);
      if (c.error) err(l.number, c.error); else { event.conditions.push(c); ref(c, l.number); }
    } else if (name === 'weight') {
      const w = Number(value);
      if (!(w > 0)) err(l.number, `weight must be a positive number, got "${value}"`); else event.weight = w;
    } else if (name === 'unique') event.unique = /^(yes|true|sim)$/i.test(value);
    else if (name === 'show') {
      const n = Number(value.replace(/\s*options?$/i, ''));
      if (!(n >= 1)) err(l.number, `show must be a number, e.g. "show: 3" (at most 3 of the trait options, each from a different person)`); else event.showMax = n;
    } else if (name === 'same_crew') event.sameCrew = /^(yes|true|sim)$/i.test(value);
  }

  // Body text until the first option.
  const body = [];
  while (i < lines.length && !(lines[i].indent === 0 && lines[i].content.startsWith('*'))) body.push(lines[i++].content);
  event.text = body.join('\n').replace(/\n{3,}/g, '\n\n').trim();

  event.options = parseOptions(lines, i, { err, ref });
  if (!event.options.length) err(lines.at(-1)?.number ?? 1, 'the event has no options (lines starting with *)');
  return { event, errors };
}
