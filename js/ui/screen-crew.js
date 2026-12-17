import { el, button, firstName } from './dom.js';
import { app, register, show } from './router.js';
import { statusBar, traitItem } from './common.js';
import { ageOf } from '../core/time.js';
import { relationOf } from '../rules/relations.js';
import { bandOf, BAND_SYMBOL } from '../rules/bands.js';
import { PRONOUN_LABEL } from '../rules/gender.js';
import { theShip } from '../rules/mutiny.js';
import { fullName } from '../rules/naming.js';

const WORDS = { devoted: 'devoted to', close: 'close to', friends: 'friends with', neutral: 'neutral to', dislikes: 'dislikes', hates: 'hates' };
const signedNum = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');
const feeling = (v) => { const b = bandOf(v); return `${BAND_SYMBOL[b]} ${WORDS[b]}`; };
const tone = (v) => (v >= 3 ? 'good' : v <= -3 ? 'bad' : 'dim');

// Everyone against everyone: the band's symbol and the number (−10..+10).
function relationsTable(st, ids) {
  if (ids.length < 2) return null;
  const name = (id) => firstName(st.characters[id]);
  return el('div', { class: 'box' },
    el('h3', {}, 'Relations'),
    el('table', { class: 'relations' },
      el('tr', {}, el('th', {}, ''), ids.map((id) => el('th', {}, name(id)))),
      ids.map((a) => el('tr', {}, el('th', {}, name(a)), ids.map((b) => {
        if (a === b) return el('td', { class: 'dim' }, '—');
        const v = relationOf(st, a, b);
        return el('td', { class: tone(v), title: `${name(a)} ${WORDS[bandOf(v)]} ${name(b)} (${signedNum(v)})` }, `${BAND_SYMBOL[bandOf(v)]} ${signedNum(v)}`);
      })))),
    el('p', { class: 'hint' }, '♥ devoted / close · ☺ friends · · neutral · ☹ dislikes · ✖ hates'));
}

register('crew', () => {
  const st = app.state, c = app.content;
  const ids = [st.pilotId, ...st.crew].filter((id) => !st.characters[id].died);
  const card = (p) => {
    const others = ids.filter((id) => id !== p.id);
    const rel = others.map((id) => { const v = relationOf(st, p.id, id); return `${feeling(v)} ${firstName(st.characters[id])} (${signedNum(v)})`; });
    const bonds = Object.entries(p.bonds).filter(([id]) => st.characters[id] && !st.characters[id].died).map(([id, b]) => `${b === 'married' ? 'married to' : b === 'romance' ? 'in love with' : b} ${firstName(st.characters[id])}`);
    const kids = p.children.map((id) => st.characters[id]).filter((k) => k && !k.died).map(firstName);
    return el('div', { class: 'box person' },
      el('h3', {}, fullName(p), PRONOUN_LABEL[p.gender] ? el('small', { class: 'pronouns' }, ` (${PRONOUN_LABEL[p.gender]})`) : '', p.id === st.pilotId ? ' — captain' : '', p.wounded ? ' (wounded)' : ''),
      el('p', {}, `Age ${ageOf(p, st.date)} · mood ${p.mood}${p.whereabouts === 'prison' ? ' · imprisoned' : p.whereabouts !== 'ship' ? ` · staying at ${st.world.stops[p.whereabouts]?.name}` : ''}${st.mutiny?.mutineers.includes(p.id) ? ' · ⚑ mutineer' : ''}`),
      el('p', { class: 'mono' }, Object.entries(p.attributes).map(([k, v]) => `${k} ${v}`).join(' · ')),
      el('ul', { class: 'traits' }, p.traits.map((t) => traitItem(c, t))),
      [...bonds, ...rel].length ? el('p', {}, [...bonds, ...rel].join(' · ')) : null,
      kids.length ? el('p', {}, 'Children: ', kids.join(', ')) : null,
      Object.keys(p.promises ?? {}).length ? el('p', { class: 'promises' }, 'Promised: ',
        Object.entries(p.promises).map(([k, v]) => `${k.replace(/_/g, ' ')} (by month ${v.due.month}, ${v.due.year})`).join(' · ')) : null);
  };
  return el('section', {}, statusBar(st), el('h2', {}, `The crew of ${st.ship ? theShip(st.ship.name) : 'a lost ship'}`),
    relationsTable(st, ids),
    ids.map((id) => card(st.characters[id])),
    button('Back', () => show('place'), { class: 'primary' }));
});
