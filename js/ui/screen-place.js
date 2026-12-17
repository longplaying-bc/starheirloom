import { el, button, art, firstName } from './dom.js';
import { app, register, show, act } from './router.js';
import { statusBar, crewLine, nav, messages, traitItem } from './common.js';
import { placeActions, doAction, inTrouble, defaultRescue, PRICES, shopStock } from '../rules/travel.js';
import { pickEvent } from '../rules/events.js';
import { talk } from '../rules/interactions.js';
import { PRONOUN_LABEL } from '../rules/gender.js';
import { endDynasty } from '../rules/inheritance.js';
import { SLOT_NAMES } from '../rules/ship.js';
import { fullName } from '../rules/naming.js';

const LABELS = { trade: 'Trade', repair: 'Repair', recruit: 'Recruit', rest: 'Rest a week', explore: 'Explore', investigate: 'Investigate' };

function runAction(action) {
  if (action === 'trade') return show('trade');
  if (action === 'recruit') return show('recruit');
  if (action === 'repair') return show('repair');
  const res = act((r, st, c) => doAction(r, st, c, action));
  if (res.treasure) {
    act((r, st) => endDynasty(st, 'treasure'));
    return show('dynasty', { treasure: true });
  }
  if (res.event) return show('event', { eventId: res.event.event.id, bindings: res.event.bindings, before: res.messages });
  show('place', { messages: [res.text, ...(res.messages ?? [])].filter(Boolean) });
}

function talkTo(id) {
  const res = act((r, st, c) => talk(r, st, c, id));
  if (res.event) return show('event', { eventId: res.event.event.id, bindings: res.event.bindings, before: res.messages });
  show('place', { messages: [res.text, ...res.messages].filter(Boolean) });
}

register('place', (data) => {
  const st = app.state, c = app.content;
  const stop = st.world.stops[st.location];
  const sheet = c.places[stop.type];
  const trouble = inTrouble(st, c);
  const clueHere = st.world.clues.some((x) => !x.found && x.stopId === st.location);
  return el('section', {},
    statusBar(st),
    el('div', { class: 'scene' },
      art(`art/places/${stop.type}.png`, sheet?.name ?? stop.type),
      el('div', {},
        el('h2', {}, stop.name),
        el('p', { class: 'kind' }, sheet?.name ?? stop.type, stop.ruledOut ? ' · ruled out' : '', clueHere ? ' · a clue is hidden here' : ''),
        el('p', {}, sheet?.description ?? ''),
        messages(data?.messages))),
    trouble ? el('div', { class: 'box warn' },
      el('p', {}, st.resources.supplies <= 0 ? 'The larder is empty.' : 'Not enough fuel to go anywhere.'),
      button('Look for help', () => {
        const ev = act((r, s, cc) => pickEvent(r, s, cc, 'desperate'));
        if (ev) return show('event', { eventId: ev.event.id, bindings: ev.bindings });
        const text = act((r, s) => defaultRescue(s));
        show('place', { messages: [text] });
      })) : null,
    el('div', { class: 'actions' },
      placeActions(st, c).map((a) => button(LABELS[a] ?? a, () => runAction(a))),
      button('Depart', () => show('travel'), { class: 'primary' })),
    crewLine(st, talkTo),
    st.crew.length ? el('p', { class: 'hint' }, 'Click a crew member to talk (2 days, once per stop).') : null,
    nav());
});

register('trade', (data) => {
  const st = app.state, c = app.content;
  const stock = act((r, s, cc) => shopStock(r, s, cc));
  const trade = (op, item) => {
    const res = act((r, s, cc) => doAction(r, s, cc, 'trade', { op, item }));
    show('trade', { messages: [res.text, ...(res.messages ?? [])] });
  };
  return el('section', {}, statusBar(st), el('h2', {}, 'Trade'), messages(data?.messages),
    el('div', { class: 'box' }, el('h3', {}, 'Supplies'),
      ['fuel', 'supplies', 'spares'].map((k) => button(`Buy 1 ${k} (${PRICES[k]} cr)`, () => trade('buy', k)))),
    el('div', { class: 'box' }, el('h3', {}, 'Parts for sale'),
      stock.length ? stock.map((id) => { const p = c.parts[id]; return el('p', {}, button(`Buy ${p.name} (${p.price} cr)`, () => trade('buy', id)), ` ${p.slot}: ${p.description}`); }) : el('p', {}, 'Sold out.')),
    el('div', { class: 'box' }, el('h3', {}, 'Sell from the hold'),
      st.ship?.hold.length ? st.ship.hold.map((id) => button(`Sell ${c.parts[id]?.name ?? id} (${Math.floor((c.parts[id]?.price ?? 0) / 2)} cr)`, () => trade('sell', id))) : el('p', {}, 'The hold is empty.')),
    el('p', { class: 'hint' }, 'Each purchase takes a week.'),
    button('Back', () => show('place'), { class: 'primary' }));
});

register('recruit', (data) => {
  const st = app.state, c = app.content;
  const offer = act((r, s, cc) => doAction(r, s, cc, 'recruit'));
  return el('section', {}, statusBar(st), el('h2', {}, 'Looking for crew'), messages(data?.messages),
    offer.candidates.length ? offer.candidates.map((p, i) => el('div', { class: 'box' },
      el('h3', {}, fullName(p), PRONOUN_LABEL[p.gender] ? el('small', { class: 'pronouns' }, ` (${PRONOUN_LABEL[p.gender]})`) : ''),
      el('p', {}, Object.entries(p.attributes).map(([k, v]) => `${k} ${v}`).join(' · ')),
      p.traits.length ? el('ul', { class: 'traits' }, p.traits.map((t) => traitItem(c, t))) : el('p', {}, 'No traits.'),
      button(`Hire for ${offer.price} credits`, () => {
        const res = act((r, s, cc) => doAction(r, s, cc, 'recruit', { index: i }));
        show('recruit', { messages: [res.text, ...(res.messages ?? [])] });
      }))) : el('p', {}, 'Nobody else is looking for work here.'),
    button('Back', () => show('place'), { class: 'primary' }));
});

register('repair', (data) => {
  const st = app.state, c = app.content;
  const fix = (target) => {
    const res = act((r, s, cc) => doAction(r, s, cc, 'repair', { target }));
    show('repair', { messages: [res.text, ...(res.messages ?? [])] });
  };
  const broken = SLOT_NAMES.filter((s) => st.ship?.slots[s]?.broken);
  return el('section', {}, statusBar(st), el('h2', {}, 'Repairs'), messages(data?.messages),
    el('p', {}, `Each repair uses 1 spare and a week. Spares: ${st.resources.spares}.`),
    button(`Patch the hull (+2) — ${st.ship.hull}/${st.ship.hullMax}`, () => fix('hull')),
    broken.map((s) => button(`Fix ${c.parts[st.ship.slots[s].part]?.name}`, () => fix(s))),
    el('p', {}, button('Back', () => show('place'), { class: 'primary' })));
});
