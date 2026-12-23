import { el, button, art, percent } from './dom.js';
import { app, register, show, act } from './router.js';
import { statusBar, whoPicker, whoChoice, checkSummary } from './common.js';
import { combatActions, combatTurn, describeIntent } from '../rules/combat.js';
import { shipStats } from '../rules/ship.js';

const bar = (value, max) => '█'.repeat(Math.max(0, value)) + '░'.repeat(Math.max(0, max - value));

register('combat', (data) => {
  const st = app.state, c = app.content;
  const combat = data.combat;
  const enemy = c.enemies[combat.enemyId];
  if (data.end) {
    const titles = { victory: 'Victory!', escaped: 'You got away.', deal: 'An understanding was reached.', defeat: 'The ship is lost.', captured: 'Taken prisoner.', killed: 'The captain is dead.' };
    return el('section', {}, statusBar(st), el('h2', {}, titles[data.end]),
      el('ul', { class: 'log' }, data.lines.map((l) => el('li', {}, l))),
      button('Continue', () => show('place'), { class: 'primary' }));
  }
  const stats = shipStats(st.ship, c);
  const rows = combatActions(st, c, combat).map((a) => {
    if (!a.available) return el('div', { class: 'option' }, button(a.label, null, { disabled: true }), el('small', {}, ' ', a.reason));
    const picker = whoPicker(st, c, { attribute: a.attribute, difficulty: a.difficulty, action: a.id });
    return el('div', { class: 'option' },
      button(`${a.label}  [${a.attribute} ${a.difficulty}]`, () => {
        const res = act((r, s, cc) => combatTurn(r, s, cc, combat, { action: a.id, whoId: picker.value }));
        show('combat', { combat, last: { lines: res.lines, check: res.check, action: a }, ...(res.end ? { end: res.end, lines: res.lines } : {}) });
      }),
      whoChoice(st, picker));
  });
  return el('section', {}, statusBar(st),
    el('div', { class: 'scene' }, art(`art/enemies/${combat.enemyId}.png`, enemy.name),
      el('div', {},
        el('h2', {}, enemy.name),
        el('p', { class: 'mono' }, `Their hull  ${bar(combat.hull, combat.hullMax)} ${combat.hull}/${combat.hullMax}`, combat.shield ? ` · shield ${combat.shield}` : ''),
        el('p', { class: 'mono' }, `Your hull   ${bar(st.ship.hull, st.ship.hullMax)} ${st.ship.hull}/${st.ship.hullMax} · shield ${stats.shield} · damage ${stats.damage}`),
        el('p', { class: 'intent' }, `Next, the ${enemy.name} ${describeIntent(combat.intent)}.`))),
    data.last ? el('div', { class: 'box' }, checkSummary(st, c, { ...data.last.check, whoId: data.last.check?.whoId ?? null }, data.last.action), el('ul', { class: 'log' }, data.last.lines.map((l) => el('li', {}, l)))) : null,
    el('div', { class: 'options' }, rows));
});
