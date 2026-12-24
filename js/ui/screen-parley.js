// You got through to the enemy: pick what to do with it, or go back to the fight.
import { el, button, art, percent } from './dom.js';
import { app, register, show, act } from './router.js';
import { statusBar } from './common.js';
import { turnReport } from './fight-parts.js';
import { concludeFight } from '../rules/endings.js';
import { enemyOf, parleyOptions, chooseParley, talkLine } from '../rules/parley.js';

const ATTR = (a) => a[0].toUpperCase() + a.slice(1);

register('parley', (data) => {
  const st = app.state, c = app.content;
  const { combat, last } = data;
  const enemy = enemyOf(c, combat);
  const choose = (index) => {
    const { ending, ...res } = act((r, s, cc) => {
      const told = chooseParley(r, s, cc, combat, index);
      return { ...told, ending: told.end && concludeFight(r, s, cc, combat, told.end, told) };
    });
    show(combat.foot ? 'fight' : 'combat', { combat, last: { results: res.check ? [{ label: ATTR(res.check.attribute), check: res.check, lines: [] }] : [], text: res.text, applied: res.applied, lines: res.lines },
      ...(res.end ? { end: res.end, ending, lines: res.lines } : {}) });
  };
  const options = parleyOptions(st, c, combat, combat.parley?.ids ?? []).map((o) => {
    const notes = [...o.costs, o.surprise ? '???' : null, o.likes.length ? `😊 ${o.likes.join(', ')}` : null, o.dislikes.length ? `😠 ${o.dislikes.join(', ')}` : null, o.reason].filter(Boolean);
    return el('div', { class: 'option' }, button(o.test ? `${o.text}  [${ATTR(o.test.attribute)} ${o.test.difficulty}]` : o.text, o.open ? () => choose(o.index) : null, { disabled: !o.open }),
      o.test ? el('span', { class: 'chance' }, ` ${percent(o.test.chance)} chance`) : null,
      notes.length ? el('div', { class: 'preview' }, notes.join(' · ')) : null);
  });
  return el('section', { class: 'parley' }, statusBar(st),
    el('div', { class: 'scene' }, art(`art/${combat.foot ? 'foes' : 'enemies'}/${combat.enemyId}.png`, enemy.name),
      el('div', {}, el('h2', {}, combat.foot ? 'They are listening' : `The ${enemy.name} is listening`), enemy.talk ? el('p', { class: 'story' }, talkLine(st, c, combat)) : null)),
    turnReport(st, c, last),
    el('div', { class: 'options' }, options, el('div', { class: 'option' }, button('Back to the fight', () => choose(null)))));
});
