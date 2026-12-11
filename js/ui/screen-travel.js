import { el, button } from './dom.js';
import { app, register, show, act } from './router.js';
import { statusBar, nav } from './common.js';
import { destinations, travel } from '../rules/travel.js';

register('travel', () => {
  const st = app.state, c = app.content;
  const list = destinations(st, c);
  const go = (stopId) => {
    const res = act((r, s, cc) => travel(r, s, cc, stopId));
    if (res.travelEvent) return show('event', { eventId: res.travelEvent.event.id, bindings: res.travelEvent.bindings, before: res.messages });
    show('place', { messages: [`You arrive at ${st.world.stops[stopId].name}.`, ...res.messages] });
  };
  return el('section', {}, statusBar(st),
    el('h2', {}, `Where to, from ${st.world.stops[st.location].name}?`),
    el('ul', { class: 'destinations' }, list.map((d) => {
      const stop = st.world.stops[d.stopId];
      const label = `${stop.name} — ${c.places[stop.type]?.name ?? stop.type} · ${d.fuel} fuel · ${d.months} month${d.months > 1 ? 's' : ''}`;
      return el('li', { class: stop.ruledOut ? 'ruled-out' : '' },
        button(label, () => go(d.stopId), { disabled: !d.affordable }),
        stop.visited ? el('small', {}, ' visited') : null,
        stop.ruledOut ? el('small', {}, ' ruled out — the treasure is not here') : null);
    })),
    el('p', { class: 'hint' }, 'Travel eats supplies: one per person per month.'),
    button('Stay', () => show('place'), { class: 'primary' }),
    nav());
});
