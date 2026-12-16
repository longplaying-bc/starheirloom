import { el, button, art, percent } from './dom.js';
import { app, register, show, act } from './router.js';
import { statusBar, whoPicker, whoChoice, checkSummary, messages } from './common.js';
import { fillText, visibleOptions, chooseOption, startEvent, optionBindings, namedTesters, previewOption } from '../rules/events.js';
import { predictChance } from '../rules/checks.js';
import { startCombat } from '../rules/combat.js';

const ATTR = (a) => a.charAt(0).toUpperCase() + a.slice(1);

const artFor = (event) => art(`art/events/${event.id}.png`, event.title);

register('event', (data) => {
  const st = app.state, c = app.content;
  const event = c.events[data.eventId];
  if (!event) return el('section', {}, el('p', {}, 'This event no longer exists.'), button('Continue', () => show('place')));
  const bindings = data.bindings ?? {};
  const header = [statusBar(st), el('div', { class: 'scene' }, artFor(event), el('div', {}, el('h2', {}, event.title), messages(data.before)))];

  if (data.result) {
    const r = data.result;
    const option = event.options[r.index];
    const next = () => {
      if (r.next?.type === 'combat' && st.ship && c.enemies[r.next.id]) return show('combat', { combat: startCombat(r.next.id, c) });
      if (r.next?.type === 'event') {
        const ev = act((rand, s, cc) => startEvent(rand, s, cc, r.next.id, r.bindings ?? bindings));
        if (ev) return show('event', { eventId: ev.event.id, bindings: ev.bindings });
      }
      show('place');
    };
    return el('section', {}, ...header,
      el('p', { class: 'chosen' }, '› ', fillText(option.text, st, r.bindings ?? bindings)),
      r.check ? checkSummary(st, c, r.check, option.test) : null,
      r.text ? el('p', { class: 'story' }, r.text) : null,
      r.applied.length ? el('ul', { class: 'applied' }, r.applied.map((a) => el('li', {}, a))) : null,
      button(r.next?.type === 'combat' ? 'To battle!' : 'Continue', next, { class: 'primary' }));
  }

  const choices = visibleOptions(event, st, bindings, c).map((i) => {
    const o = event.options[i];
    const ob = optionBindings(event, st, bindings, c, i);
    const text = fillText(o.text, st, ob);
    const p = previewOption(st, c, event, bindings, i);
    const parts = [...p.costs, p.likes.length ? `😊 ${p.likes.join(', ')}` : null, p.dislikes.length ? `😠 ${p.dislikes.join(', ')}` : null].filter(Boolean);
    const preview = parts.length ? el('div', { class: 'preview' }, parts.join(' · ')) : null;
    if (!o.test) {
      return el('div', { class: 'option' }, button(text, () => choose(i, null)), preview);
    }
    const named = o.text.includes('{crew}') ? ob.crew : o.text.includes('{target}') ? ob.target : o.text.includes('{pilot}') ? st.pilotId : null;
    const picker = whoPicker(st, c, { ...o.test, tags: o.tags, help: o.help }, named, /\{(crew|pilot)\}/.test(o.text) ? namedTesters(event, st, bindings, c, i) : null);
    return el('div', { class: 'option' },
      button(`${text}  [${ATTR(o.test.attribute)} ${o.test.difficulty}]`, () => choose(i, picker.value)),
      whoChoice(st, picker), preview);
  });
  function choose(index, whoId) {
    const res = act((r, s, cc) => chooseOption(r, s, cc, { event, bindings }, index, whoId));
    show('event', { ...data, result: { index, ...res } });
  }
  return el('section', {}, ...header,
    el('div', { class: 'story' }, fillText(event.text, st, bindings).split('\n').map((line) => el('p', {}, line))),
    el('div', { class: 'options' }, choices.length ? choices : button('Continue', () => show('place'))));
});
