import { el, button, firstName } from './dom.js';
import { app, register, show } from './router.js';
import { statusBar } from './common.js';
import { ageOf } from '../core/time.js';
import { relationOf } from '../rules/relations.js';
import { bandOf, BAND_SYMBOL } from '../rules/bands.js';

const WORDS = { devoted: 'devoted to', close: 'close to', friends: 'friends with', dislikes: 'dislikes', hates: 'hates' };
const feeling = (v) => { const b = bandOf(v); return WORDS[b] ? `${BAND_SYMBOL[b]} ${WORDS[b]}` : null; };

register('crew', () => {
  const st = app.state, c = app.content;
  const ids = [st.pilotId, ...st.crew].filter((id) => !st.characters[id].died);
  const card = (p) => {
    const others = ids.filter((id) => id !== p.id);
    const rel = others.map((id) => { const f = feeling(relationOf(st, p.id, id)); return f ? `${f} ${firstName(st.characters[id])}` : null; }).filter(Boolean);
    const bonds = Object.entries(p.bonds).filter(([id]) => st.characters[id] && !st.characters[id].died).map(([id, b]) => `${b === 'married' ? 'married to' : b === 'romance' ? 'in love with' : b} ${firstName(st.characters[id])}`);
    const kids = p.children.map((id) => st.characters[id]).filter((k) => k && !k.died).map(firstName);
    return el('div', { class: 'box person' },
      el('h3', {}, p.name, p.id === st.pilotId ? ' — captain' : '', p.wounded ? ' (wounded)' : ''),
      el('p', {}, `Age ${ageOf(p, st.date)} · mood ${p.mood}${p.whereabouts !== 'ship' ? ` · staying at ${st.world.stops[p.whereabouts]?.name}` : ''}`),
      el('p', { class: 'mono' }, Object.entries(p.attributes).map(([k, v]) => `${k} ${v}`).join(' · ')),
      el('ul', { class: 'traits' }, p.traits.map((t) => el('li', { title: c.traits[t]?.description ?? '' }, c.traits[t]?.name ?? t,
        c.traits[t]?.bonuses.length ? el('small', {}, ' ', c.traits[t].bonuses.map((b) => `${b.attribute} ${b.value > 0 ? '+' : ''}${b.value}${b.action !== 'any' ? ` on ${b.action}` : ''}`).join(', ')) : null))),
      [...bonds, ...rel].length ? el('p', {}, [...bonds, ...rel].join(' · ')) : null,
      kids.length ? el('p', {}, 'Children: ', kids.join(', ')) : null,
      Object.keys(p.promises ?? {}).length ? el('p', { class: 'promises' }, 'Promised: ',
        Object.entries(p.promises).map(([k, v]) => `${k.replace(/_/g, ' ')} (by month ${v.due.month}, ${v.due.year})`).join(' · ')) : null);
  };
  return el('section', {}, statusBar(st), el('h2', {}, `The crew of the ${st.ship?.name ?? 'lost ship'}`),
    ids.map((id) => card(st.characters[id])),
    button('Back', () => show('place'), { class: 'primary' }));
});
