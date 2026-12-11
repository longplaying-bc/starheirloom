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

const LABEL = { trait: 'trait', part: 'part', enemy: 'enemy', event: 'event' };

export function checkReferences(content, parsedEvents = [], eventIds = new Set(Object.keys(content.events))) {
  const errors = [], warnings = [], badEvents = new Set();
  const tables = {
    trait: content.traits, part: content.parts, enemy: content.enemies,
    event: Object.fromEntries([...eventIds].map((id) => [id, { name: id }])),
  };
  const shown = (id) => id.replace(/_/g, ' ');
  const missing = (kind, id) => `${LABEL[kind]} "${shown(id)}" doesn't exist${suggest(id, tables[kind], (k) => tables[kind][k].name ?? k)}`;
  const written = new Map(), read = new Map(), promised = new Map(), owed = new Map(), kept = new Set();

  for (const { event, path } of parsedEvents) {
    for (const r of event.refs ?? []) {
      if (r.kind === 'memoryWrite') { if (!written.has(r.id)) written.set(r.id, { file: path, line: r.line }); continue; }
      if (r.kind === 'memoryRead') { if (!read.has(r.id)) read.set(r.id, { file: path, line: r.line }); continue; }
      if (r.kind === 'promiseWrite') { if (!promised.has(r.id)) promised.set(r.id, { file: path, line: r.line }); continue; }
      if (r.kind === 'promiseKeep') { kept.add(r.id); continue; }
      if (r.kind === 'promiseRead') { if (!owed.has(r.id)) owed.set(r.id, { file: path, line: r.line }); continue; }
      if (!tables[r.kind][r.id]) {
        errors.push({ file: path, line: r.line, message: missing(r.kind, r.id) });
        badEvents.add(event.id);
      }
    }
  }
  for (const t of Object.values(content.traits)) {
    for (const id of [...t.clashes, ...t.likes]) {
      if (!content.traits[id]) errors.push({ file: t.file, line: 1, message: missing('trait', id) });
    }
  }
  for (const [id, where] of read) {
    if (!written.has(id) && id !== 'regency') warnings.push({ ...where, message: `memory "${id}" is checked here but no event ever remembers it` });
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
