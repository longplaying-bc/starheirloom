import { genderFromName } from '../rules/gender.js';
// The whole game lives in one plain object (see the plan, Task 2, for its shape).
// It is saved to the browser after every action: there is only one save per dynasty.
export const SAVE_KEY = 'heirs.save.v1';

export function newState(seed) {
  return {
    version: 1,
    rng: seed >>> 0,
    date: { year: 3100, month: 1, week: 0, day: 0 },
    dynasty: { name: '', generation: 1, chronicles: [], ended: false, treasureFound: false },
    pilotId: null,
    characters: {},
    crew: [],
    ship: null,
    resources: { credits: 0, fuel: 0, supplies: 0, spares: 0, cargo: 0 },
    world: { seed: seed >>> 0, stops: {}, startId: null, treasure: { stopId: null }, clues: [] },
    location: null,
    memories: {},
    eventsSeen: {},
    talked: [],
    queue: [],
    mutiny: null,
    captivity: null,
    lifeLog: [],
    screen: { type: 'title', data: null },
  };
}

// Brings a save from an older version of the game up to date. Safe to run twice.
export function migrateState(state, content = null) {
  const people = [...Object.values(state.characters ?? {}), ...Object.values(state.world?.stops ?? {}).flatMap((s) => s.recruits ?? [])];
  for (const c of people) {
    const a = c.attributes;
    if (!a || !('combat' in a || 'vigor' in a || 'science' in a)) continue;
    a.toughness = Math.max(a.combat ?? 1, a.vigor ?? 1, a.toughness ?? 1);
    a.tech = Math.max(a.tech ?? 1, a.science ?? 1);
    delete a.combat; delete a.vigor; delete a.science;
  }
  for (const c of people) if (!c.gender) c.gender = genderFromName(content?.names, c.name ?? '');
  if (state.date) state.date.day ??= 0;
  state.talked ??= [];
  state.queue ??= [];
  state.mutiny ??= null;
  state.captivity ??= null;
  // Loyalty became part of the relation with the captain.
  const captain = state.characters?.[state.pilotId];
  for (const c of people) {
    if (!('loyalty' in c)) continue;
    if (captain && c !== captain && state.characters[c.id] === c) {
      const v = Math.max(c.relations[captain.id] ?? 0, c.loyalty - 5);
      c.relations[captain.id] = v; captain.relations[c.id] = v;
    }
    delete c.loyalty;
  }
  return state;
}

export function save(state, storage = globalThis.localStorage) {
  storage.setItem(SAVE_KEY, JSON.stringify(state));
}

export function load(storage = globalThis.localStorage) {
  const text = storage.getItem(SAVE_KEY);
  if (!text) return null;
  try { return JSON.parse(text); } catch { return null; }
}

export function clearSave(storage = globalThis.localStorage) {
  storage.removeItem(SAVE_KEY);
}

export function exportSave(state) {
  return JSON.stringify(state, null, 1);
}

export function importSave(text, content) {
  let state;
  try { state = JSON.parse(text); } catch { throw new Error('Invalid save file: it is not readable.'); }
  if (!state || state.version !== 1 || typeof state.characters !== 'object' || !state.dynasty) {
    throw new Error('Invalid save file: it does not look like a Heirs of the Stars save.');
  }
  migrateState(state, content);
  pruneReferences(state, content);
  return state;
}

// Drops references to content that no longer exists (renamed or deleted files).
export function pruneReferences(state, content) {
  const warnings = [];
  for (const c of Object.values(state.characters)) {
    c.traits = c.traits.filter((t) => {
      if (content.traits[t]) return true;
      warnings.push(`Trait "${t}" no longer exists; removed from ${c.name}.`);
      return false;
    });
  }
  if (state.ship) {
    for (const [slot, item] of Object.entries(state.ship.slots)) {
      if (item && !content.parts[item.part]) {
        warnings.push(`Part "${item.part}" no longer exists; removed from the ship.`);
        state.ship.slots[slot] = null;
      }
    }
    state.ship.hold = state.ship.hold.filter((p) => {
      if (content.parts[p]) return true;
      warnings.push(`Part "${p}" no longer exists; removed from the hold.`);
      return false;
    });
  }
  for (const stop of Object.values(state.world?.stops ?? {})) {
    if (stop.stock) stop.stock = stop.stock.filter((p) => content.parts[p]);
    for (const r of stop.recruits ?? []) r.traits = r.traits.filter((t) => content.traits[t]);
  }
  // A screen that points at deleted content can't be shown again: go back to the stop.
  const sc = state.screen;
  const event = sc?.type === 'event' ? content.events[sc.data?.eventId] : null;
  const fight = ['combat', 'fight', 'parley'].includes(sc?.type) ? sc.data?.combat ?? {} : null;
  const broken = (fight && !(fight.foot ? fight.enemyId === 'mutineers' || content.foes[fight.enemyId] : content.enemies[fight.enemyId]))
    || (sc?.type === 'event' && (!event || (sc.data?.result && !event.options?.[sc.data.result.index])));
  if (broken) {
    warnings.push(`The saved ${sc.type} refers to content that no longer exists; returning to the current stop.`);
    state.screen = { type: 'place', data: null };
  }
  for (const id of Object.keys(state.eventsSeen)) {
    if (!content.events[id]) delete state.eventsSeen[id];
  }
  for (const w of warnings) globalThis.console?.warn?.(w);
  return warnings;
}
