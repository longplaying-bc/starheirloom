import { el, button } from './dom.js';
import { app, register, show } from './router.js';
import { clearSave } from '../core/state.js';
import { writeChronicle, lifeOver } from '../rules/inheritance.js';

register('dynasty', (data) => {
  const st = app.state;
  const d = st.dynasty;
  return el('section', { class: 'chronicle' },
    el('h2', {}, `The house of ${d.name}`),
    data?.treasure ? el('p', { class: 'story' }, 'The treasure is found. The stars will remember this family.') : null,
    d.chronicles.length ? el('ol', {}, d.chronicles.map((ch) => el('li', {}, el('blockquote', {}, ch.text)))) : el('p', {}, 'No chronicles yet. The first one is still being written.'),
    !d.ended && !lifeOver(st) ? el('div', {}, el('h3', {}, 'Now'), el('blockquote', { class: 'current' }, writeChronicle(st))) : null,
    d.ended
      ? button('Begin a new dynasty', () => { clearSave(app.storage); app.state = null; show('title'); }, { class: 'primary' })
      : button('Back', () => show('place'), { class: 'primary' }));
});
