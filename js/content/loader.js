// Loads every content file listed in content/index.json, parses it and checks
// that names used in events exist. Works in the browser (fetch) and in Node (fs).
import { parseEvent } from './parse-event.js';
import { parseSheet, parseNames } from './parse-sheet.js';
import { checkReferences } from './verifier.js';

const KINDS = { traits: 'trait', parts: 'part', places: 'place', enemies: 'enemy', foes: 'foe' };

export async function loadContent(readFile, index) {
  const content = { events: {}, traits: {}, parts: {}, places: {}, enemies: {}, foes: {}, names: { men: [], women: [], neutral: [], people: [], ships: [], surnames: [], nicknames: [] }, errors: [], warnings: [] };
  const parsedEvents = [];
  for (const path of index.events ?? []) {
    const { event, errors } = parseEvent(await readFile(path), path);
    content.errors.push(...errors);
    const twin = event && parsedEvents.find((p) => p.event.id === event.id);
    if (twin) content.errors.push({ file: path, line: 1, message: `another event file is also called "${event.id}" (${twin.path}); rename one of them` });
    else if (event) parsedEvents.push({ event, path, hadErrors: errors.length > 0 });
  }
  for (const [folder, kind] of Object.entries(KINDS)) {
    for (const path of index[folder] ?? []) {
      const { sheet, errors } = parseSheet(await readFile(path), path, kind);
      content.errors.push(...errors);
      if (sheet) {
        if (content[folder][sheet.id]) content.errors.push({ file: path, line: 1, message: `another file already defines "${sheet.name}"` });
        content[folder][sheet.id] = { ...sheet, file: path };
      }
    }
  }
  for (const path of index.names ?? []) {
    // ships.txt, surnames.txt, nicknames.txt, women.txt, men.txt; anything else (e.g. an old people.txt) counts as neutral names.
    const file = path.split('/').pop();
    const which = file.includes('ship') ? 'ships' : file.includes('surname') ? 'surnames' : file.includes('nickname') ? 'nicknames' : file.includes('women') ? 'women' : file.includes('men') ? 'men' : 'neutral';
    const list = parseNames(await readFile(path));
    content.names[which].push(...list);
    if (!['ships', 'surnames', 'nicknames'].includes(which)) content.names.people.push(...list);
  }
  const allEventIds = new Set(parsedEvents.map((p) => p.event.id));
  const { errors, warnings, badEvents } = checkReferences(content, parsedEvents, allEventIds);
  content.errors.push(...errors);
  content.warnings.push(...warnings);
  for (const { event, hadErrors } of parsedEvents) {
    if (!hadErrors && !badEvents.has(event.id)) content.events[event.id] = event;
  }
  return content;
}

// Browser helper: fetch the generated index and every file next to it.
export async function loadContentFromWeb(base = 'content/') {
  const get = async (path) => {
    const res = await fetch(base + path, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Could not load ${base + path}`);
    return res.text();
  };
  const index = JSON.parse(await get('index.json'));
  return loadContent(get, index);
}
