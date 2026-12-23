// The fight: split the crew between the posts, then see how the turn went.
import { el, button, art, percent, firstName } from './dom.js';
import { app, register, show, act } from './router.js';
import { statusBar, postSummary, followEvent } from './common.js';
import { POSTS, upgradeCombat, tidyPosts, postStatus, combatTurn, describeIntent, shipShieldMax } from '../rules/combat.js';
import { concludeFight } from '../rules/endings.js';
import { talkBlock } from '../rules/parley.js';
import { predictPost } from '../rules/checks.js';
import { testers } from '../rules/events.js';
import { shipStats } from '../rules/ship.js';

const LABEL = { shoot: 'Shoot', repair: 'Repair', flee: 'Flee', interact: 'Interact' };
const TITLES = { victory: 'Victory!', escaped: 'You got away.', deal: 'The fight is over.', defeat: 'The ship is lost.', captured: 'Taken prisoner.', over: "It's over." };
const bar = (value, max) => '█'.repeat(Math.max(0, value)) + '░'.repeat(Math.max(0, max - value));
const list = (lines) => (lines?.length ? el('ul', { class: 'log' }, lines.map((l) => el('li', {}, l))) : null);

// What happened last: each post's roll, the interaction, and the enemy's answer.
export function turnReport(st, c, last) {
  if (!last?.results) return null; // nothing yet, or a turn saved by the old version
  return el('div', { class: 'box turn-result' },
    last.results.map((r) => el('div', {}, r.check ? postSummary(st, LABEL[r.post], r.check) : null, list(r.lines))),
    last.text ? el('p', { class: 'story' }, last.text) : null,
    last.applied?.length ? el('ul', { class: 'applied' }, last.applied.map((l) => el('li', {}, l))) : null,
    list(last.lines));
}

function endScreen(st, c, data) {
  const e = data.ending ?? data; // a fight that ended in an older version has no ending
  const next = () => followEvent(e.next, e.bindings) || show('place');
  return el('section', { class: 'combat-end' }, statusBar(st), el('h2', {}, TITLES[data.end]),
    turnReport(st, c, data.last) ?? list(data.lines),
    e.text ? el('p', { class: 'story ending' }, e.text) : null,
    e.applied?.length ? el('ul', { class: 'applied' }, e.applied.map((l) => el('li', {}, l))) : null,
    button('Continue', next, { class: 'primary' }));
}

register('combat', (data) => {
  const st = app.state, c = app.content;
  const { combat, last } = data;
  if (data.end) return endScreen(st, c, data);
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

  const repairChoice = () => el('span', { class: 'repair-choice' }, [['shield', 'raise the shield'], ['hull', 'patch the hull (1 spare)']].map(([k, label]) => {
    const g = status.repair[k];
    return button(label, g.open ? () => { combat.repair = k; redraw(); } : null, { 'aria-pressed': String(combat.repair === k && g.open), disabled: !g.open, title: g.reason });
  }));
  const postRow = (p) => {
    const s = status[p], ids = combat.posts[p];
    const row = (cls, ...rest) => el('div', { class: `post ${cls}`, 'data-post': p }, el('strong', {}, LABEL[p]), ...rest);
    if (!s.open) return row('closed', el('span', { class: 'hint' }, s.reason));
    if (!ids.length) return row('empty', el('span', { class: 'hint' }, 'nobody'), p === 'repair' ? repairChoice() : null);
    const block = p === 'interact' && talkBlock(st, c, combat, ids);
    if (block) return row('', el('span', { class: 'error' }, block));
    const o = predictPost(st, c, { ids, attribute: s.attribute, difficulty: s.difficulty, action: p });
    const parts = [
      ...o.people.map((x) => `${firstName(st.characters[x.id])} ${x.value}`),
      ...o.modifiers.map((m) => `${m.source} ${m.value > 0 ? '+' : '−'}${Math.abs(m.value)}`),
    ];
    return row('', el('span', { class: 'chance' }, percent(o.chance)),
      el('span', { class: 'sum' }, `${parts.join(' · ')} → ${o.sum} vs ${s.difficulty}`,
        p !== 'interact' && o.extraChance ? ` · ${percent(o.extraChance)} for a stronger result` : ''),
      p === 'repair' ? repairChoice() : null);
  };
  const personRow = (who) => {
    const at = POSTS.find((p) => combat.posts[p].includes(who.id)) ?? null;
    return el('div', { class: 'crew-post', 'data-who': who.id },
      el('span', { class: 'name' }, firstName(who), who.wounded ? el('small', { class: 'error' }, ' wounded') : null),
      el('span', {}, [...POSTS, null].map((p) => button(p ? `${LABEL[p]} ${predictPost(st, c, { ids: [who.id], attribute: status[p].attribute, difficulty: status[p].difficulty, action: p }).people[0].value}` : 'Rest',
        () => assign(who.id, p), { 'data-post': p ?? 'rest', 'aria-pressed': String(at === p), disabled: Boolean(p) && !status[p].open, title: p ? status[p].reason : 'Sits this turn out' }))));
  };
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
    el('div', { class: 'posts' }, POSTS.map(postRow)),
    el('div', { class: 'crew-posts' }, people.map(personRow)),
    button('Go!', go, { class: 'primary go' }));
});
