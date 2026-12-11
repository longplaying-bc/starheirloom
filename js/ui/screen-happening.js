// Something the crew did on their own (theft, desertion, a fight, a romance), shown before the stop.
import { el, button } from './dom.js';
import { app, register, show, act } from './router.js';
import { statusBar, messages } from './common.js';
import { nextHappening } from '../rules/happenings.js';

register('happening', (data) => {
  const res = act((r, st, c) => nextHappening(r, st, c));
  if (res?.event) {
    queueMicrotask(() => show('event', { eventId: res.event.id, bindings: res.bindings, before: data?.messages }));
    return el('section', {});
  }
  if (!res) {
    queueMicrotask(() => show('place', data));
    return el('section', {});
  }
  return el('section', {}, statusBar(app.state),
    messages(data?.messages),
    el('div', { class: 'box happening' }, el('p', { class: 'story' }, res.text)),
    button('Continue', () => show('place'), { class: 'primary' }));
});
