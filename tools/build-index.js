// Writes content/index.json, the list of content files the game loads.
// The browser can't list folders on GitHub Pages, so this list is generated.
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FOLDERS = ['events', 'traits', 'parts', 'places', 'enemies', 'foes', 'names'];

function walk(dir) {
  let out = [];
  let entries = [];
  try { entries = readdirSync(dir); } catch { return out; }
  for (const name of entries.sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out = out.concat(walk(full));
    else if (name.endsWith('.txt')) out.push(full);
  }
  return out;
}

export function buildIndex(root) {
  const index = {};
  for (const folder of FOLDERS) index[folder] = walk(join(root, folder)).map((f) => relative(root, f).split(sep).join('/'));
  return index;
}

export const contentRoot = join(dirname(fileURLToPath(import.meta.url)), '..', 'content');

export function writeIndex(root = contentRoot) {
  const index = buildIndex(root);
  writeFileSync(join(root, 'index.json'), JSON.stringify(index, null, 1) + '\n');
  return index;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const index = writeIndex();
  console.log(`Wrote content/index.json (${FOLDERS.map((f) => `${index[f].length} ${f}`).join(', ')})`);
}
