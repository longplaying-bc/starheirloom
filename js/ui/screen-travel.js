import { el, button, svg } from './dom.js';
import { app, register, show, act } from './router.js';
import { statusBar, nav } from './common.js';
import { destinations, travel } from '../rules/travel.js';

// A simple chart of the known galaxy: where you are, where you can go from here.
function starMap(st, list, go) {
  const stops = Object.values(st.world.stops);
  const here = st.world.stops[st.location];
  const reach = new Map(list.map((d, i) => [d.stopId, { ...d, n: i + 1 }]));
  const lines = list.map((d) => { const t = st.world.stops[d.stopId]; return svg('line', { x1: here.x, y1: here.y, x2: t.x, y2: t.y, class: d.affordable ? 'route' : 'route far' }); });
  const dots = stops.map((s) => {
    const d = reach.get(s.id);
    const cls = ['stop', s.id === here.id ? 'here' : '', d ? 'reachable' : '', s.visited ? 'visited' : '', s.ruledOut ? 'ruled-out' : ''].filter(Boolean).join(' ');
    const label = d ? svg('text', { x: s.x, y: s.y + 1.3, 'text-anchor': 'middle' }, d.n) : null;
    const dot = svg('circle', { cx: s.x, cy: s.y, r: s.id === here.id ? 2.4 : d ? 2.6 : 1.4 });
    return svg('g', { class: cls, onclick: d?.affordable ? () => go(s.id) : null }, svg('title', {}, s.name), dot, label);
  });
  return svg('svg', { class: 'starmap', viewBox: '-12 -10 124 118', role: 'img', 'aria-label': 'Star map' }, lines, dots);
}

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
    starMap(st, list, go),
    el('p', { class: 'hint' }, '◯ you are here · numbers: where you can go · ● visited · faded: ruled out'),
    el('ul', { class: 'destinations' }, list.map((d) => {
      const stop = st.world.stops[d.stopId];
      const label = `${list.indexOf(d) + 1}. ${stop.name} — ${c.places[stop.type]?.name ?? stop.type} · ${d.fuel} fuel · ${d.months} month${d.months > 1 ? 's' : ''}`;
      return el('li', { class: stop.ruledOut ? 'ruled-out' : '' },
        button(label, () => go(d.stopId), { disabled: !d.affordable }),
        stop.visited ? el('small', {}, ' visited') : null,
        stop.ruledOut ? el('small', {}, ' ruled out — the treasure is not here') : null);
    })),
    el('p', { class: 'hint' }, 'Travel eats supplies: one per person per month.'),
    button('Stay', () => show('place'), { class: 'primary' }),
    nav());
});
