// Entry point: load the content files, then start the game (or the author screen with ?author).
import { loadContentFromWeb } from './content/loader.js';
import { load, pruneReferences, migrateState } from './core/state.js';
import { app, render } from './ui/router.js';
import { setupAudio } from './ui/audio.js';
import './ui/screen-title.js';
import './ui/screen-place.js';
import './ui/screen-travel.js';
import './ui/screen-event.js';
import './ui/screen-combat.js';
import './ui/screen-fight.js';
import './ui/screen-parley.js';
import './ui/screen-crew.js';
import './ui/screen-ship.js';
import './ui/screen-end-of-life.js';
import './ui/screen-dynasty.js';
import './ui/screen-happening.js';
import './ui/screen-prison.js';
import './ui/screen-retake.js';

export function startGame(content, storage) {
  app.content = content;
  app.storage = storage;
  app.state = load(storage);
  if (app.state) { migrateState(app.state, content); pruneReferences(app.state, content); } // drop traits/parts/events deleted since the last session
  render();
}

async function boot() {
  const root = document.getElementById('screen');
  try {
    const content = await loadContentFromWeb();
    for (const e of content.errors) console.warn(`content/${e.file}:${e.line} — ${e.message}`);
    if (new URLSearchParams(location.search).has('author')) {
      const { startAuthor } = await import('./ui/screen-author.js');
      return startAuthor(content);
    }
    setupAudio();
    startGame(content, localStorage);
  } catch (e) {
    root.textContent = `Heirs of the Stars could not start: ${e.message}`;
    console.error(e);
  }
}

boot();
