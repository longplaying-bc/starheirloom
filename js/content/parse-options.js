// Reads the options of an event or an enemy ("* Pay him", with effects, conditions and outcomes).
import { parseCondition } from './conditions.js';
import { parseEffect, ATTRIBUTES, attributeError } from './effects.js';
import { key } from '../core/key.js';

const ARROW = /\s*(→|->)\s*(combat|fight|event)\s*:\s*(.+)$/i;
export const ENDINGS = ['victory', 'defeat', 'escape', 'truce']; // how a fight can end
const isFight = (e) => e.type === 'goFight' || e.type === 'goCombat';
export const fightsOf = (o) => [o.effects, o.success?.effects, o.failure?.effects, ...(o.random ?? []).map((b) => b.effects)].flatMap((l) => (l ?? []).filter(isFight));
const usesTarget = (o) => JSON.stringify({ ...o, showIf: null }).match(/\{target[}:]|"(who|a|b)":"target"/);

// With `combat`, these are an enemy's interactions: no help:, success:/failure: only with a test,
// "result:" without one (what is told afterwards) and the combat effects ("end fight").
export function parseOptions(lines, start, { err, ref, combat = false }) {
  const options = [];
  let option = null, result = null;
  const finish = () => {
    if (!option) return;
    const o = option;
    if (o.test && (!o.success || !o.failure)) err(o.line, "an option with a test needs both 'success:' and 'failure:'");
    else if (!o.test && !o.effects.length && !o.success && !o.failure && !o.random) err(o.line, `option "${o.text}" doesn't say what happens`);
    if (o.endings) {
      const fights = fightsOf(o).length;
      if (!fights) err(o.endingLine, 'an ending needs a fight in the same option (→ fight: or → combat:)');
      if (fights > 1) err(o.line, 'an option with endings can have only one fight');
      for (const b of Object.values(o.endings)) if (b.effects.some(isFight)) err(b.line, "an ending can't start another fight");
      for (const b of Object.values(o.endings)) delete b.line;
    }
    delete o.resultIndent; delete o.endingLine;
    if (combat && usesTarget(o) && !o.showIf.some((c) => JSON.stringify(c).includes('"target"') || c.type === 'targetTrait')) err(o.line, "{target} needs an if: about them here, like \"if: target has trait Gunner\"");
    options.push(o);
  };
  const addEffect = (l, phrase, target) => {
    const e = parseEffect(phrase, { combat });
    if (e.error) err(l.number, e.error); else { target.push(e); ref(e, l.number); }
  };
  const splitArrow = (l, textPart, effects) => {
    const m = textPart.match(ARROW);
    if (!m) return textPart.trim();
    addEffect(l, `→ ${m[2]}: ${m[3]}`, effects);
    return textPart.slice(0, m.index).trim();
  };

  for (let i = start; i < lines.length; i++) {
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
    const ending = !combat && l.content.match(/^(victory|defeat|escape|truce)\s*:\s*(.*)$/i);
    if (ending) {
      const block = { text: '', effects: [], line: l.number };
      block.text = splitArrow(l, ending[2], block.effects);
      (option.endings ??= {})[ending[1].toLowerCase()] = block;
      option.endingLine ??= l.number;
      option.resultIndent = l.indent;
      result = { block, indent: l.indent };
      continue;
    }
    const refused = combat && !(option.test && /^(success|failure)\s*:/i.test(l.content)) && l.content.match(/^(success|failure|help|victory|defeat|escape|truce)\s*:/i);
    if (refused) { err(l.number, `"${refused[1].toLowerCase()}:" doesn't work in an enemy's options (write what happens as "result:" or "random:")`); continue; }
    const said = combat && l.content.match(/^result\s*:\s*(.*)$/i);
    if (said) {
      if (option.test) { err(l.number, 'an option with a test needs success: and failure:, not result:'); continue; }
      if (option.random) err(l.number, "result: can't be mixed with random: in the same option — each random: has its own text");
      option.success = { text: '', effects: [] };
      option.success.text = splitArrow(l, said[1], option.success.effects);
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
      for (const id of traits) ref({ type: 'crewTrait', traits: [id] }, l.number);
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
      err(l.number, option.endings ? 'this effect is level with an outcome (success:, victory:...), so it would happen either way — indent it under the outcome, or move it above them'
        : 'this effect is level with success:/failure:, so it would happen either way — indent it under success:/failure:, or move it above them');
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
  return options;
}
