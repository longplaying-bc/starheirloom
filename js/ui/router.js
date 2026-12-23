// Holds the running game, saves after every action, and draws the current screen.
import { restoreRandom } from '../core/random.js';
import { save } from '../core/state.js';
import { screenAfter } from '../rules/happenings.js';
import { play } from './audio.js';

export const app = { content: null, storage: null, state: null, screens: {}, sandbox: false };

export function register(type, render) { app.screens[type] = render; }

// Runs a change to the game with the saved random generator, then saves and redraws.
export function act(fn) {
  const random = restoreRandom(app.state.rng);
  const out = fn(random, app.state, app.content);
  app.state.rng = random.state();
  persist();
  return out;
}

export function persist() {
  if (app.state && app.storage) save(app.state, app.storage);
}

export function show(type, data = null) {
  if (app.state) {
    const real = screenAfter(app.state, type);
    if (real === 'end-of-life' && type !== real) data = null;
    type = real;
    app.state.screen = { type, data };
    persist();
  }
  render();
}

const MUSIC = { place: 'place', travel: 'travel', event: 'place', combat: 'combat', fight: 'combat', parley: 'combat', 'end-of-life': 'death', dynasty: 'death', trade: 'place', recruit: 'place', repair: 'place', crew: 'place', ship: 'place', happening: 'place', prison: 'death', retake: 'combat', title: 'travel' };

export function render() {
  const root = document.getElementById('screen');
  if (app.state?.screen) {
    const real = screenAfter(app.state, app.state.screen.type);
    if (real !== app.state.screen.type) app.state.screen = { type: real, data: real === 'end-of-life' ? null : app.state.screen.data };
  }
  const type = app.state?.screen?.type ?? 'title';
  const screen = app.screens[type] ?? app.screens.title;
  try {
    root.replaceChildren(screen(app.state?.screen?.data ?? null));
  } catch (e) {
    console.error(e);
    if (!app.state || type === 'place' || type === 'title') {
      root.replaceChildren(app.screens.title(null));
    } else {
      app.state.screen = { type: 'place', data: { messages: ['Something went wrong on that screen, so you are back at your current stop.'] } };
      persist();
      return render();
    }
  }
  play(MUSIC[type] ?? 'place');
  window.scrollTo?.(0, 0);
}
