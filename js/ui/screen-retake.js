// Out of the hold, but the mutineers still hold the ship: one try to take it back.
import { el, button } from './dom.js';
import { app, register, show, act } from './router.js';
import { statusBar } from './common.js';
import { startRetake, currentLeader } from '../rules/mutiny.js';
import { callName } from '../rules/naming.js';

register('retake', (data) => {
  const st = app.state;
  if (data?.text) {
    return el('section', {}, statusBar(st),
      el('div', { class: 'box happening' }, el('p', { class: 'story' }, data.text)),
      button('Continue', () => show('place'), { class: 'primary' }));
  }
  const leader = st.characters[currentLeader(st)];
  return el('section', {}, statusBar(st),
    el('div', { class: 'box happening' },
      el('p', { class: 'story' }, `You are out of the hold, but the ship is still theirs${leader ? `, and ${callName(leader)} sits in your chair` : ''}.`)),
    button('Face them', () => {
      const res = act((r, s, c) => startRetake(r, s, c));
      if (res.event) return show('event', { eventId: res.event.event.id, bindings: res.event.bindings });
      show('retake', { text: res.text });
    }, { class: 'primary' }),
    button('Crew', () => show('crew')));
});
