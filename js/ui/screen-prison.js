// The captain is imprisoned: a week passes only when the player clicks, never on a redraw.
import { el, button } from './dom.js';
import { app, register, show, act } from './router.js';
import { statusBar, messages } from './common.js';
import { prisonWeek, captorName } from '../rules/captivity.js';

function nextWeek() {
  const res = act((r, st, c) => prisonWeek(r, st, c));
  if (res.event) return show('event', { eventId: res.event.event.id, bindings: res.event.bindings, before: res.messages });
  show('prison', { result: { text: res.text, messages: res.messages, freed: !!res.freed } });
}

register('prison', (data) => {
  const st = app.state;
  const r = data?.result;
  const where = st.captivity ? `You are held by ${captorName(st.captivity.captor)}.` : '';
  return el('section', {}, statusBar(st),
    el('div', { class: 'box prison' },
      el('h2', {}, st.captivity ? 'Imprisoned' : 'Free'),
      messages(r?.messages),
      el('p', { class: 'story' }, r?.text ?? `${where} Time passes slowly here.`)),
    st.captivity
      ? button('Another week', nextWeek, { class: 'primary' })
      : button('Continue', () => show('place'), { class: 'primary' }),
    button('Crew', () => show('crew')));
});
