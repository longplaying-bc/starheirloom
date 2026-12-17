// Reads one event file (see the reference event "Old Debt" in tests/fixtures/old-debt.txt).
import { toLines } from './lines.js';
import { parseCondition } from './conditions.js';
import { parseEffect, ATTRIBUTES, attributeError } from './effects.js';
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
    case 'gainPart': return [{ kind: 'part', id: obj.part }];
    case 'imprison': return [{ kind: 'imprison', id: obj.captor }];
    case 'freed': return [{ kind: 'freed', id: 'freed' }];
    case 'goCombat': return [{ kind: 'enemy', id: obj.id }];
    case 'goEvent': return [{ kind: 'event', id: obj.id }];
    case 'chance': return refsOf(obj.effect);
    case 'promise': return [{ kind: 'promiseWrite', id: obj.key }];
    case 'keepPromise': return [{ kind: 'promiseRead', id: obj.key }, { kind: 'promiseKeep', id: obj.key }];
    case 'promised': case 'brokePromise': return [{ kind: 'promiseRead', id: obj.key }];
    case 'memory': return [{ kind: 'remember' in obj ? (obj.remember ? 'memoryWrite' : 'memoryRead') : 'memoryRead', id: obj.key }];
    default: return [];
  }
}

const ARROW = /\s*(→|->)\s*(combat|event)\s*:\s*(.+)$/i;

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

  // Options.
  let option = null, result = null;
  const finish = () => {
    if (!option) return;
    const o = option;
    if (o.test && (!o.success || !o.failure)) err(o.line, "an option with a test needs both 'success:' and 'failure:'");
    else if (!o.test && !o.effects.length && !o.success && !o.failure && !o.random) err(o.line, `option "${o.text}" doesn't say what happens`);
    delete o.resultIndent;
    event.options.push(o);
  };
  const addEffect = (l, phrase, target) => {
    const e = parseEffect(phrase);
    if (e.error) err(l.number, e.error); else { target.push(e); ref(e, l.number); }
  };
  const splitArrow = (l, textPart, effects) => {
    const m = textPart.match(ARROW);
    if (!m) return textPart.trim();
    addEffect(l, `→ ${m[2]}: ${m[3]}`, effects);
    return textPart.slice(0, m.index).trim();
  };

  for (; i < lines.length; i++) {
    const l = lines[i];
    if (!l.content) continue;
    if (l.indent === 0 && l.content.startsWith('*')) {
      finish();
      let t = l.content.replace(/^\*\s*/, '');
      let test = null;
      const tm = t.match(/\[\s*test\s*:\s*([^\]]+?)\s+(\d+)\s*\]/i);
      if (tm) {
        t = (t.slice(0, tm.index) + t.slice(tm.index + tm[0].length)).trim();
        const attribute = key(tm[1]);
        if (!ATTRIBUTES.includes(attribute)) err(l.number, attributeError(tm[1]));
        else test = { attribute, difficulty: Number(tm[2]) };
      }
      if (!tm && /\[\s*test/i.test(t)) err(l.number, 'didn\'t understand the test: write it like [test: Charm 4]');
      option = { text: '', line: l.number, showIf: [], tags: [], help: [], test, effects: [], success: null, failure: null, resultIndent: null };
      option.text = splitArrow(l, t, option.effects);
      result = null;
      continue;
    }
    if (!option) { err(l.number, `this line is outside any option: "${l.content}"`); continue; }
    if (result && l.indent <= result.indent) result = null;
    const rnd = l.content.match(/^random\s*:\s*(.*)$/i);
    if (rnd) {
      if (option.test || option.success || option.failure) err(l.number, "random: can't be mixed with a test or success:/failure: in the same option — use one or the other");
      const block = { text: '', effects: [] };
      block.text = splitArrow(l, rnd[1], block.effects);
      (option.random ??= []).push(block);
      option.resultIndent = l.indent;
      result = { block, indent: l.indent };
      continue;
    }
    const rm = l.content.match(/^(success|failure)\s*:\s*(.*)$/i);
    if (rm) {
      if (option.random) err(l.number, "random: can't be mixed with a test or success:/failure: in the same option — use one or the other");
      const block = { text: '', effects: [] };
      block.text = splitArrow(l, rm[2], block.effects);
      option[rm[1].toLowerCase()] = block;
      option.resultIndent = l.indent;
      result = { block, indent: l.indent };
      continue;
    }
    const hp = l.content.match(/^help\s*:\s*(.+?)\s+([+-]\d+)$/i);
    if (hp) {
      const traits = hp[1].split(/\s+or\s+|\s*,\s*/i).map((t) => key(t)).filter(Boolean);
      option.help.push({ traits, value: Number(hp[2]) });
      for (const id of traits) event.refs.push({ kind: 'trait', id, line: l.number });
      continue;
    }
    if (/^help\s*:/i.test(l.content)) { err(l.number, `didn't understand "${l.content}" (example: help: Botanist +1)`); continue; }
    const tg = l.content.match(/^tags?\s*:\s*(.+)$/i);
    if (tg) { option.tags.push(...tg[1].split(',').map((t) => key(t)).filter(Boolean)); continue; }
    const im = l.content.match(/^if\s*:\s*(.+)$/i);
    if (im) {
      const c = parseCondition(im[1]);
      // Under a random: outcome, an if: says when that outcome can be drawn.
      const into = result && option.random?.includes(result.block) ? (result.block.showIf ??= []) : option.showIf;
      if (c.error) err(l.number, c.error); else { into.push(c); ref(c, l.number); }
      continue;
    }
    if (l.content.startsWith('-') && !l.content.startsWith('->') && !result && option.resultIndent !== null && l.indent <= option.resultIndent) {
      err(l.number, 'this effect is level with success:/failure:, so it would happen either way — indent it under success:/failure:, or move it above them');
      continue;
    }
    if (l.content.startsWith('-') && !l.content.startsWith('->')) {
      addEffect(l, l.content.replace(/^-\s*/, ''), result ? result.block.effects : option.effects);
      continue;
    }
    if (/^(→|->)/.test(l.content)) { addEffect(l, l.content, result ? result.block.effects : option.effects); continue; }
    err(l.number, `didn't understand this line: "${l.content}" (effects start with "-")`);
  }
  finish();
  if (!event.options.length) err(lines.at(-1)?.number ?? 1, 'the event has no options (lines starting with *)');
  return { event, errors };
}
