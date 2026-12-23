// The fight: split the crew between the posts, then see how the turn went.
import { el, button, art } from './dom.js';
import { app, register, show, act } from './router.js';
import { statusBar } from './common.js';
import { bar, turnReport, endScreen, postRow, personRow } from './fight-parts.js';
import { POSTS, upgradeCombat, tidyPosts, postStatus, combatTurn, describeIntent, shipShieldMax, patchBlock, patchIsFree } from '../rules/combat.js';
import { concludeFight } from '../rules/endings.js';
import { talkBlock } from '../rules/parley.js';
import { testers } from '../rules/events.js';
import { shipStats } from '../rules/ship.js';

const TITLES = { victory: 'Victory!', escaped: 'You got away.', deal: 'The fight is over.', defeat: 'The ship is lost.', captured: 'Taken prisoner.', over: "It's over." };

register('combat', (data) => {
  const st = app.state, c = app.content;
  const { combat, last } = data;
  if (data.end) return endScreen(st, c, data, TITLES[data.end]);
  const enemy = c.enemies[combat.enemyId];
  upgradeCombat(combat, st, c);
  tidyPosts(st, c, combat);
  const status = postStatus(st, c, combat);
  const people = testers(st, c);
  const redraw = () => { const y = window.scrollY; show('combat', data); window.scrollTo(0, y); };
  const assign = (id, post) => {
    for (const p of POSTS) combat.posts[p] = combat.posts[p].filter((x) => x !== id);
    if (post) combat.posts[post].push(id);
    if (post === 'repair' && !status.repair[combat.repair].open) combat.repair = combat.repair === 'hull' ? 'shield' : 'hull';
    redraw();
  };

  const repairChoice = () => el('span', { class: 'repair-choice' }, [['shield', 'raise the shield'], ['hull', `patch the hull (${patchIsFree(st, c, combat, combat.posts.repair) ? 'free' : '1 spare'})`]].map(([k, label]) => {
    const g = status.repair[k];
    return button(label, g.open ? () => { combat.repair = k; redraw(); } : null, { 'aria-pressed': String(combat.repair === k && g.open), disabled: !g.open, title: g.reason });
  }));
  const row = (p) => postRow(st, c, p, status[p], combat.posts[p], { alone: true, extra: p === 'repair' ? repairChoice() : null,
    block: !combat.posts[p].length ? null : p === 'interact' ? talkBlock(st, c, combat, combat.posts[p]) : p === 'repair' ? patchBlock(st, c, combat, combat.posts[p]) : null });
  const person = (who) => personRow(st, c, who, combat.posts, status, assign, { note: who.wounded ? el('small', { class: 'error' }, ' wounded') : null });
  const go = () => {
    const { ending, ...res } = act((r, s, cc) => {
      const turn = combatTurn(r, s, cc, combat, { posts: combat.posts, repair: combat.repair });
      return { ...turn, ending: turn.end && concludeFight(r, s, cc, combat, turn.end) };
    });
    const turn = { results: res.results, lines: res.lines };
    show(res.parley ? 'parley' : 'combat', { combat, last: turn, ...(res.end ? { end: res.end, ending, lines: res.lines } : {}) });
  };

  return el('section', { class: 'combat' }, statusBar(st),
    el('div', { class: 'scene' }, art(`art/enemies/${combat.enemyId}.png`, enemy.name),
      el('div', {},
        el('h2', {}, enemy.name),
        el('p', { class: 'mono' }, `Their hull  ${bar(combat.hull, combat.hullMax)} ${combat.hull}/${combat.hullMax}${combat.shield ? ` · shield ${combat.shield}` : ''}`),
        el('p', { class: 'mono' }, `Your hull   ${bar(st.ship.hull, st.ship.hullMax)} ${st.ship.hull}/${st.ship.hullMax} · damage ${shipStats(st.ship, c).damage}`),
        el('p', { class: 'mono' }, `Your shield ${bar(combat.shipShield, shipShieldMax(st, c))} ${combat.shipShield}/${shipShieldMax(st, c)}`),
        el('p', { class: 'mono' }, `Distance    ${bar(combat.distance, enemy.distance)} ${combat.distance}/${enemy.distance} to escape`),
        el('p', { class: 'intent' }, `Next, the ${enemy.name} ${describeIntent(combat.intent)}.${combat.charged && combat.intent.type !== 'shoot' ? ' Its weapons are still charged.' : ''}`))),
    turnReport(st, c, last),
    el('div', { class: 'posts' }, POSTS.map(row)),
    el('div', { class: 'crew-posts' }, people.map(person)),
    button('Go!', go, { class: 'primary go' }));
});
