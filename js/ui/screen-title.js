import { el, button } from './dom.js';
import { app, register, show, render } from './router.js';
import { load, exportSave, importSave, clearSave } from '../core/state.js';
import { newDynasty } from '../rules/world.js';

register('title', () => {
  const saved = app.state ?? load(app.storage);
  const firstInput = el('input', { type: 'text', placeholder: 'Your first name, e.g. Ana', maxlength: 20, 'aria-label': 'First name' });
  const genderSelect = el('select', { 'aria-label': 'Captain' },
    el('option', { value: 'woman' }, 'she/her'), el('option', { value: 'man' }, 'he/him'), el('option', { value: 'nonbinary' }, 'they/them'));
  const nameInput = el('input', { type: 'text', placeholder: 'Family name, e.g. Vorn', maxlength: 24, 'aria-label': 'Family name' });
  const error = el('p', { class: 'error' });
  const start = () => {
    const name = nameInput.value.trim();
    if (!name) { error.textContent = 'Every dynasty needs a name.'; return; }
    if (saved && !saved.dynasty.ended && !confirm(`Start over? The house of ${saved.dynasty.name} will be lost forever.`)) return;
    clearSave(app.storage);
    app.state = newDynasty((Date.now() ^ (Math.random() * 1e9)) >>> 0, app.content, name, { firstName: firstInput.value, gender: genderSelect.value });
    show('place', { messages: [`The house of ${name} begins. Somewhere among the stars lies a lost treasure.`] });
  };
  const fileInput = el('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
  fileInput.addEventListener('change', async () => {
    try {
      app.state = importSave(await fileInput.files[0].text(), app.content);
      show(app.state.screen?.type ?? 'place', app.state.screen?.data ?? null);
    } catch (e) { error.textContent = e.message; }
  });
  const exportIt = () => {
    const blob = new Blob([exportSave(saved)], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `heirs-${saved.dynasty.name}-${saved.date.year}.json` });
    a.click();
  };
  return el('section', { class: 'title' },
    el('h1', {}, 'Heirs of the Stars'),
    el('p', { class: 'tagline' }, 'A family, a battered ship, and a treasure that may take generations to find.'),
    saved && !saved.dynasty.ended ? el('div', { class: 'box' },
      el('p', {}, `The house of ${saved.dynasty.name}, generation ${saved.dynasty.generation}, year ${saved.date.year}.`),
      button('Continue', () => { app.state = saved; app.state.screen?.type === 'title' ? show('place') : render(); })) : null,
    el('div', { class: 'box' }, el('h2', {}, 'New dynasty'), firstInput, ' ', genderSelect, ' ', nameInput, ' ', button('Begin', start),
      el('p', { class: 'hint' }, 'Leave the first name empty for a random one.')),
    el('div', { class: 'box' },
      saved ? button('Export save file', exportIt) : null, ' ',
      button('Import save file', () => fileInput.click()), fileInput,
      el('p', { class: 'hint' }, 'The game saves itself after every action. Export a save to continue on another computer.')),
    error);
});
