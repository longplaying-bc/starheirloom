import { MUTINY_MEMORIES } from '../rules/mutiny.js';
import { MUTINEERS } from './parse-sheet.js';
import { fightsOf } from './parse-options.js';
// Checks that every name an event or sheet mentions really exists,
// suggesting the closest existing name when it looks like a typo.

export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length][b.length];
}

function suggest(id, table, nameOf) {
  let best = null, bestD = 3;
  for (const k of Object.keys(table)) {
    const dd = distance(id, k);
    if (dd < bestD) { best = k; bestD = dd; }
  }
  return best ? ` — did you mean "${nameOf(best)}"?` : '';
}

const LABEL = { trait: 'trait', part: 'part', enemy: 'enemy', foe: 'foe', event: 'event' };

export function checkReferences(content, parsedEvents = [], eventIds = new Set(Object.keys(content.events))) {
  const errors = [], warnings = [], badEvents = new Set();
  const tables = {
    trait: content.traits, part: content.parts, enemy: content.enemies,
    foe: { [MUTINEERS]: { name: 'mutineers' }, ...content.foes }, // they can be fought without a file
    event: Object.fromEntries([...eventIds].map((id) => [id, { name: id }])),
  };
  const shown = (id) => id.replace(/_/g, ' ');
  const missing = (kind, id) => `${LABEL[kind]} "${shown(id)}" doesn't exist${suggest(id, tables[kind], (k) => tables[kind][k].name ?? k)}`;
  const written = new Map(), read = new Map(), promised = new Map(), owed = new Map(), kept = new Set();

  // An enemy's interactions name traits, memories and events just like an event's options do.
  const enemies = [...Object.values(content.enemies), ...Object.values(content.foes ?? {})].filter((e) => e.options?.length).map((e) => ({ event: { id: null, refs: e.refs, options: e.options, place: [], conditions: [] }, path: e.file }));
  const parsedAll = [...parsedEvents, ...enemies];

  for (const { event, path } of parsedAll) {
    for (const r of event.refs ?? []) {
      if (r.kind === 'memoryWrite') { if (!written.has(r.id)) written.set(r.id, { file: path, line: r.line }); continue; }
      if (r.kind === 'memoryRead') { if (!read.has(r.id)) read.set(r.id, { file: path, line: r.line }); continue; }
      if (r.kind === 'promiseWrite') { if (!promised.has(r.id)) promised.set(r.id, { file: path, line: r.line }); continue; }
      if (r.kind === 'promiseKeep') { kept.add(r.id); continue; }
      if (r.kind === 'imprison' || r.kind === 'freed') continue;
      if (r.kind === 'promiseRead') { if (!owed.has(r.id)) owed.set(r.id, { file: path, line: r.line }); continue; }
      if (!tables[r.kind][r.id]) {
        errors.push({ file: path, line: r.line, message: missing(r.kind, r.id) });
        badEvents.add(event.id);
      }
    }
  }
  checkCaptivity(parsedAll, warnings);
  checkFights(parsedEvents, warnings);
  checkChained(parsedAll, errors, warnings);
  // Option tags only matter if some trait reacts to them: an unknown one is probably a typo.
  const reacted = new Set(Object.values(content.traits).flatMap((t) => [...(t.reactions ?? []).map((r) => r.tag), ...(t.bonuses ?? []).map((b) => b.action)]));
  for (const { event, path } of parsedAll) {
    for (const o of event.options) {
      for (const tag of o.tags ?? []) {
        if (!reacted.has(tag)) warnings.push({ file: path, line: o.line, message: `no trait reacts to the tag "${tag}"${suggest(tag, Object.fromEntries([...reacted].map((x) => [x, 1])), (k) => k)}` });
      }
    }
  }
  for (const t of Object.values(content.traits)) {
    for (const id of [...t.clashes, ...t.likes, ...(t.neverWith ?? [])]) {
      if (!content.traits[id]) errors.push({ file: t.file, line: 1, message: missing('trait', id) });
    }
  }
  for (const [id, where] of read) {
    if (!written.has(id) && id !== 'regency' && !MUTINY_MEMORIES.includes(id) && !['escaped_in_pod', 'left_crew_behind'].includes(id)) warnings.push({ ...where, message: `memory "${id}" is checked here but no event ever remembers it` });
  }
  for (const [id, where] of written) {
    if (!read.has(id)) warnings.push({ ...where, message: `memory "${id}" is remembered but no event ever checks it (fine if it's for later)` });
  }
  for (const [id, where] of owed) {
    if (!promised.has(id)) warnings.push({ ...where, message: `promise "${id}" is kept or checked here but no event ever makes it` });
  }
  for (const [id, where] of promised) {
    if (!kept.has(id)) warnings.push({ ...where, message: `promise "${id}" is made here but no event ever keeps it, so it will always break` });
  }
  return { errors, warnings, badEvents };
}

// A fight on foot changes nothing by itself, so the event should say what winning and losing mean.
function checkFights(parsedEvents, warnings) {
  for (const { event, path } of parsedEvents) for (const o of event.options) {
    const fights = fightsOf(o).filter((e) => e.type === 'goFight');
    if (!fights.length) continue;
    const silent = ['victory', 'defeat'].filter((k) => !o.endings?.[k]);
    if (silent.length) warnings.push({ file: path, line: o.line, message: `the fight in "${o.text}" has no ${silent.map((k) => `${k}:`).join(' and no ')} — it will just end there` });
    if (fights.some((e) => e.id === MUTINEERS) && !event.place.some((p) => ['mutiny', 'retake'].includes(p))) {
      warnings.push({ file: path, line: o.line, message: 'there are only mutineers to fight in mutiny or retake events (place: mutiny or retake)' });
    }
    if (fights.some((e) => e.id === MUTINEERS && e.with?.includes('crew'))) {
      warnings.push({ file: path, line: o.line, message: 'here {crew} leads the mutiny, so they fight against the captain: use "with {target} and {pilot}", or no "with" for everyone loyal' });
    }
  }
}

const MUTINY_ENDS = new Set(['mutineersLeave', 'mutineersDie', 'forgiveMutineers', 'imprison', 'die', 'goEvent', 'goCombat']);

// Notes about prison and mutiny events: captors nobody wrote a cell for, mutinies that never end,
// "freed" where nobody is imprisoned.
function checkCaptivity(parsedEvents, warnings) {
  const prisons = parsedEvents.map((p) => p.event).filter((e) => e.place.includes('prison'));
  const servesCaptor = (e, captor) => {
    const conds = e.conditions.filter((c) => c.type === 'captor');
    return conds.every((c) => (c.captor === captor) !== c.negate);
  };
  for (const { event, path } of parsedEvents) {
    for (const r of event.refs ?? []) {
      if (r.kind === 'imprison' && !prisons.some((e) => servesCaptor(e, r.id))) {
        warnings.push({ file: path, line: r.line, message: `no prison events for ${r.id.replace(/_/g, ' ')} yet: the captain will only get the short fallback text each week` });
      }
      if (r.kind === 'freed' && !event.place.includes('prison')) {
        warnings.push({ file: path, line: r.line, message: '"{pilot} freed" only works in prison events (place: prison)' });
      }
    }
    if (!event.place.includes('mutiny')) continue;
    const endsIt = (effects) => effects.some((e) => MUTINY_ENDS.has(e.type) && (e.type !== 'die' || e.who === 'pilot'));
    // A fight on foot ends the mutiny if both of its main endings do.
    let endings = null;
    const ends = (effects) => endsIt(effects) || (effects.some((e) => e.type === 'goFight') && ['victory', 'defeat'].every((k) => endings?.[k] && endsIt(endings[k].effects)));
    for (const o of event.options) {
      endings = o.endings;
      const branches = [o.success, o.failure].filter(Boolean);
      const ok = ends(o.effects) || (o.random ? o.random.every((b) => ends(b.effects)) : o.test ? branches.length === 2 && branches.every((b) => ends(b.effects)) : branches.some((b) => ends(b.effects)));
      if (!ok) warnings.push({ file: path, line: o.line, message: `option "${o.text}" doesn't end the mutiny (mutineers leave / mutineers die / forgive mutineers / {pilot} imprisoned by mutineers / {pilot} dies) — it will just fizzle out` });
    }
  }
}

// Follow-ups (place: chained) live in events/chained/<main event>/, and only there, so a theme
// folder holds only events that happen on their own.
function checkChained(parsedEvents, errors, warnings) {
  const reached = new Set(parsedEvents.flatMap(({ event }) => (event.refs ?? []).filter((r) => r.kind === 'event').map((r) => r.id)));
  for (const { event, path } of parsedEvents) {
    const inFolder = /(^|\/)events\/chained\//.test(path) || path.startsWith('chained/');
    const chained = event.place.includes('chained');
    if (chained && !inFolder) errors.push({ file: path, line: 1, message: 'a "place: chained" event goes in content/events/chained/<main event>/ (e.g. chained/the-lone-flower/)' });
    if (inFolder && !chained) errors.push({ file: path, line: 1, message: 'events in content/events/chained/ need "place: chained" (they only happen through → event:)' });
    if (chained && !reached.has(event.id)) warnings.push({ file: path, line: 1, message: `no event leads here yet (→ event: ${event.id})` });
  }
}
