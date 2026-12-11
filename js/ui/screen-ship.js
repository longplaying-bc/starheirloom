import { el, button } from './dom.js';
import { app, register, show, act } from './router.js';
import { statusBar } from './common.js';
import { shipStats, installPart, SLOT_NAMES, slotType } from '../rules/ship.js';

register('ship', (data) => {
  const st = app.state, c = app.content;
  if (!st.ship) return el('section', {}, el('p', {}, 'There is no ship.'), button('Back', () => show('place')));
  const s = shipStats(st.ship, c);
  const rows = SLOT_NAMES.map((slot) => {
    const item = st.ship.slots[slot];
    const part = item ? c.parts[item.part] : null;
    const fits = [...new Set(st.ship.hold)].filter((id) => c.parts[id]?.slot === slotType(slot));
    return el('tr', {},
      el('td', {}, slot),
      el('td', {}, part ? `${part.name}${item.broken ? ' (broken)' : ''}` : '—'),
      el('td', {}, part?.description ?? ''),
      el('td', {}, fits.map((id) => button(`Install ${c.parts[id].name}`, () => {
        try { act((r, stt, cc) => installPart(stt.ship, cc, id, slot)); show('ship', { message: `${c.parts[id].name} installed.` }); }
        catch (e) { show('ship', { message: e.message }); }
      }))));
  });
  return el('section', {}, statusBar(st),
    el('h2', {}, st.ship.name),
    data?.message ? el('p', { class: 'messages' }, data.message) : null,
    el('p', { class: 'mono' }, `Hull ${st.ship.hull}/${st.ship.hullMax} · damage ${s.damage} · shield ${s.shield} · engine ${s.engine} · berths ${s.berths} · cargo ${s.cargo}`),
    el('table', { class: 'slots' }, el('tbody', {}, rows)),
    el('h3', {}, 'Hold'),
    el('p', {}, st.ship.hold.length ? st.ship.hold.map((id) => c.parts[id]?.name ?? id).join(', ') : 'Empty.'),
    el('h3', {}, 'History'),
    el('ul', {}, st.ship.history.map((h) => el('li', {}, h))),
    button('Back', () => show('place'), { class: 'primary' }));
});
