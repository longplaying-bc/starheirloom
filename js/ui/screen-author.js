// Author tools (open the game with ?author at the end of the address).
// Lists content problems and lets you run any event with the crew you choose.
// Everything here happens in a sandbox: your real save is never touched.
import { el, button } from './dom.js';
import { app, register, show, render } from './router.js';
import { newDynasty } from '../rules/world.js';
import { evaluate } from '../content/conditions.js';
import { eligible } from '../rules/events.js';
import { createRandom } from '../core/random.js';
import { createCharacter } from '../rules/characters.js';
import { adjustRelation } from '../rules/relations.js';
import { imprison } from '../rules/captivity.js';
import './screen-place.js';
import './screen-travel.js';
import './screen-event.js';
import './screen-combat.js';
import './screen-crew.js';
import './screen-ship.js';
import './screen-end-of-life.js';
import './screen-dynasty.js';
import './screen-happening.js';
import './screen-prison.js';
import './screen-retake.js';

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

const settings = { traits: new Set(), age: 30, credits: 300, memories: '', place: '' };
let selected = null;

// Mutiny, retake and prison events need a mutiny or a prison to happen in.
function stage(st, content, event) {
  const places = event?.place ?? [];
  if (!places.some((p) => ['mutiny', 'retake', 'prison'].includes(p))) return;
  const rnd = createRandom(7);
  const ids = [0, 1].map(() => { const c = createCharacter(rnd, content, { age: 30 }, st.date); st.characters[c.id] = c; st.crew.push(c.id); return c.id; });
  for (const id of ids) adjustRelation(st, id, st.pilotId, -8);
  adjustRelation(st, st.crew[0], st.pilotId, 5);
  const captorCond = event.conditions.find((c) => c.type === 'captor' && !c.negate);
  const captor = places.includes('prison') ? (captorCond?.captor ?? (event.conditions.some((c) => c.type === 'captor') ? 'police' : 'mutineers')) : null;
  st.mutiny = (places.includes('prison') && captor !== 'mutineers') ? null
    : { leaderId: ids[0], mutineers: ids, loyal: [st.crew[0]], neutral: [], retakePending: false, ...(places.includes('retake') ? { phase: 'retake' } : {}) };
  if (captor) imprison(st, content, captor);
}

function sandbox(content, event = null) {
  const st = newDynasty(12345, content, 'Sandbox', { crew: 1 });
  const mate = st.characters[st.crew[0]];
  mate.traits = [...settings.traits];
  st.characters[st.pilotId].born.year = st.date.year - Number(settings.age);
  st.resources.credits = Number(settings.credits);
  for (const k of settings.memories.split(',').map((s) => s.trim()).filter(Boolean)) st.memories[k] = { since: { ...st.date } };
  stage(st, content, event);
  return st;
}

function conditionReport(content, event, st) {
  let bindings = {};
  return event.conditions.map((c, i) => {
    const r = evaluate(c, { state: st, bindings, content: app.content });
    bindings = r.bindings;
    return el('li', { class: r.ok ? 'ok' : 'bad' }, `${r.ok ? '✓' : '✗'} condition ${i + 1}: ${JSON.stringify(c)}`);
  });
}

function runEvent(content, event) {
  const st = sandbox(content, event);
  const bindings = eligible(createRandom(1), st, content, event, event.place[0] === 'any' ? st.world.stops[st.location].type : event.place[0])
    ?? { crew: st.crew[0], target: st.crew[0] };
  app.storage = memoryStorage();
  app.state = st;
  app.sandbox = true;
  show('event', { eventId: event.id, bindings });
}

function authorScreen() {
  const content = app.content;
  const events = Object.values(content.events).sort((a, b) => a.title.localeCompare(b.title));
  const trait = (t) => el('label', { class: 'check-label' },
    el('input', { type: 'checkbox', checked: settings.traits.has(t.id), onchange: (e) => { e.target.checked ? settings.traits.add(t.id) : settings.traits.delete(t.id); } }), ' ', t.name);
  const field = (label, key, type = 'text') => el('label', {}, label, ' ',
    el('input', { type, value: settings[key], oninput: (e) => { settings[key] = e.target.value; } }));
  const detail = selected ? (() => {
    const ev = content.events[selected];
    return el('div', { class: 'box' },
      el('h3', {}, ev.title), el('p', { class: 'hint' }, `place: ${ev.place.join(', ')} · weight ${ev.weight}${ev.unique ? ' · unique' : ''}`),
      el('p', {}, ev.text),
      el('ul', { class: 'conditions' }, conditionReport(content, ev, sandbox(content, ev))),
      button('Run this event', () => runEvent(content, ev), { class: 'primary' }));
  })() : null;
  return el('section', { class: 'author' },
    el('h1', {}, 'Author tools'),
    el('p', { class: 'hint' }, 'Nothing here touches your real save. ', el('a', { href: './' }, 'Back to the game')),
    el('h2', {}, content.errors.length ? `${content.errors.length} problem(s)` : 'No problems found'),
    content.errors.length ? el('ul', { class: 'problems' }, content.errors.map((e) => el('li', { class: 'error' }, `content/${e.file}:${e.line} — ${e.message}`))) : null,
    content.warnings.length ? el('details', {}, el('summary', {}, `${content.warnings.length} note(s)`),
      el('ul', {}, content.warnings.map((w) => el('li', { class: 'hint' }, `content/${w.file}:${w.line} — ${w.message}`)))) : null,
    el('h2', {}, 'Test crew'),
    el('div', { class: 'box' },
      el('p', {}, 'Traits for the crew member:'), el('div', { class: 'trait-grid' }, Object.values(content.traits).map(trait)),
      el('p', {}, field('Captain age', 'age', 'number'), ' ', field('Credits', 'credits', 'number')),
      el('p', {}, field('Memories (comma separated)', 'memories'))),
    el('h2', {}, `Events (${events.length})`),
    el('ul', { class: 'event-list' }, events.map((ev) => el('li', {},
      button(ev.title, () => { selected = ev.id; render(); }), el('small', { class: 'hint' }, ` ${ev.place.join(', ')}`)))),
    detail);
}

register('author', authorScreen);

// In the sandbox, every game screen gets a banner and a way back.
const wrap = (type) => {
  const original = app.screens[type];
  register(type, (data) => {
    const node = original(data);
    if (app.sandbox) node.prepend(el('div', { class: 'sandbox-banner' }, 'Author sandbox — not your real game. ', el('a', { href: './?author' }, 'Back to author tools')));
    return node;
  });
};

export function startAuthor(content) {
  app.content = content;
  app.storage = memoryStorage();
  app.state = null;
  for (const t of ['place', 'travel', 'event', 'combat', 'fight', 'parley', 'crew', 'ship', 'end-of-life', 'dynasty', 'trade', 'recruit', 'repair', 'happening', 'prison', 'retake']) wrap(t);
  const root = document.getElementById('screen');
  root.replaceChildren(authorScreen());
  // render() draws the author screen whenever there is no sandbox game running
  app.screens.title = authorScreen;
}
