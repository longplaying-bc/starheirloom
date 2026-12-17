import { el, button, firstName } from './dom.js';
import { app, register, show, act } from './router.js';
import { writeChronicle, possibleHeirs, passInheritance, endDynasty } from '../rules/inheritance.js';
import { ageOf } from '../core/time.js';
import { fullName } from '../rules/naming.js';

register('end-of-life', () => {
  const st = app.state, c = app.content;
  const heirs = possibleHeirs(st);
  const pilot = st.characters[st.pilotId];
  const describe = (h) => {
    const p = st.characters[h.id];
    const traits = p.traits.map((t) => c.traits[t]?.name ?? t).join(', ') || 'no notable traits';
    return `${fullName(p)}, ${ageOf(p, st.date)} — ${h.kind === 'child' ? `child of ${firstName(pilot)}` : 'crew'}${h.minor ? ' (too young: a regent will help)' : ''} · ${traits}`;
  };
  return el('section', { class: 'chronicle' },
    el('h2', {}, `${pilot.name} is gone.`),
    el('blockquote', {}, writeChronicle(st)),
    heirs.length
      ? el('div', {}, el('h3', {}, 'Who takes the helm?'),
          el('p', { class: 'hint' }, 'The heir keeps the ship, the clues and the family name. Only a quarter of the credits remain.'),
          heirs.map((h) => el('p', {}, button(describe(h), () => {
            act((r, s, cc) => passInheritance(r, s, cc, h.id));
            show('place', { messages: [`${fullName(st.characters[h.id])} takes the helm. Generation ${st.dynasty.generation} begins.`] });
          }))))
      : el('div', {}, el('p', {}, 'There is no one left to carry the name.'),
          button('Close the chronicle', () => { act((r, s) => endDynasty(s, 'no_heir')); show('dynasty'); }, { class: 'primary' })));
});
