// Checks every content file and lists problems with file and line.
// Run: node tools/verify.js
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildIndex, contentRoot } from './build-index.js';
import { loadContent } from '../js/content/loader.js';

const index = buildIndex(contentRoot);
const content = await loadContent((p) => readFile(join(contentRoot, p), 'utf8'), index);
for (const w of content.warnings) console.log(`note  content/${w.file}:${w.line} — ${w.message}`);
for (const e of content.errors) console.log(`ERROR content/${e.file}:${e.line} — ${e.message}`);
const n = (o) => Object.keys(o).length;
if (content.errors.length) {
  console.log(`\n${content.errors.length} problem(s) found. Events with problems are skipped by the game until fixed.`);
  process.exit(1);
}
console.log(`All good! ${n(content.events)} events, ${n(content.traits)} traits, ${n(content.parts)} parts, ${n(content.places)} places, ${n(content.enemies)} enemies, ${n(content.foes)} foes on foot.`);
