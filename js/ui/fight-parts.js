// What the two fight screens (ships, and people on foot) have in common: the report of the last
// turn, the rows of the posts, the crew's buttons, and the end screen.
import { el, button, percent, firstName } from './dom.js';
import { show } from './router.js';
import { statusBar, postSummary, followEvent } from './common.js';
import { predictPost } from '../rules/checks.js';

export const LABEL = { shoot: 'Shoot', repair: 'Repair', attack: 'Attack', help: 'Help', flee: 'Flee', interact: 'Interact' };
export const bar = (value, max) => '█'.repeat(Math.max(0, value)) + '░'.repeat(Math.max(0, max - value));
const list = (lines) => (lines?.length ? el('ul', { class: 'log' }, lines.map((l) => el('li', {}, l))) : null);

// What happened last: each post's roll, the interaction, and the enemy's answer.
export function turnReport(st, c, last) {
  if (!last?.results) return null; // nothing yet, or a turn saved by the old version
  return el('div', { class: 'box turn-result' },
    last.results.map((r) => el('div', {}, r.check ? postSummary(st, r.label ?? LABEL[r.post], r.check) : null, list(r.lines))),
    last.text ? el('p', { class: 'story' }, last.text) : null,
    last.applied?.length ? el('ul', { class: 'applied' }, last.applied.map((l) => el('li', {}, l))) : null,
    list(last.lines));
}

export function endScreen(st, c, data, title) {
  const e = data.ending ?? data; // a fight that ended in an older version has no ending
  const next = () => followEvent(e.next, e.bindings) || show('place');
  return el('section', { class: 'combat-end' }, statusBar(st), el('h2', {}, title),
    turnReport(st, c, data.last) ?? list(data.lines),
    e.text ? el('p', { class: 'story ending' }, e.text) : null,
    e.applied?.length ? el('ul', { class: 'applied' }, e.applied.map((l) => el('li', {}, l))) : null,
    button('Continue', next, { class: 'primary' }));
}

// One post: who is on it, what adds up and the chance. `extra` is the choice some posts have;
// `alone` keeps that choice in sight with nobody on the post; `block` is why these people can't do it.
export function postRow(st, c, p, status, ids, { extra = null, alone = false, block = null, foot = null } = {}) {
  const row = (cls, ...rest) => el('div', { class: `post ${cls}`, 'data-post': p }, el('strong', {}, LABEL[p]), ...rest);
  if (!status.open) return row('closed', el('span', { class: 'hint' }, status.reason));
  if (!ids.length) return row('empty', el('span', { class: 'hint' }, 'nobody'), alone ? extra : null);
  if (block) return row('', el('span', { class: 'error' }, block), alone ? extra : null);
  const o = predictPost(st, c, { ids, attribute: status.attribute, difficulty: status.difficulty, action: p, foot });
  const parts = [
    ...o.people.map((x) => `${firstName(st.characters[x.id])} ${x.value}`),
    ...o.modifiers.map((m) => `${m.source} ${m.value > 0 ? '+' : '−'}${Math.abs(m.value)}`),
  ];
  return row('', el('span', { class: 'chance' }, percent(o.chance)),
    el('span', { class: 'sum' }, `${parts.join(' · ')} → ${o.sum} vs ${status.difficulty}`,
      p !== 'interact' && o.extraChance ? ` · ${percent(o.extraChance)} for a stronger result` : ''),
    extra);
}

// One person and where they can go. `note` goes next to the name (wounded, or their life).
export function personRow(st, c, who, posts, status, assign, { note = null, foot = null } = {}) {
  const order = Object.keys(posts);
  const at = order.find((p) => posts[p].includes(who.id)) ?? null;
  const value = (p) => predictPost(st, c, { ids: [who.id], attribute: status[p].attribute, difficulty: status[p].difficulty, action: p, foot }).people[0].value;
  return el('div', { class: 'crew-post', 'data-who': who.id },
    el('span', { class: 'name' }, firstName(who), note),
    el('span', {}, [...order, null].map((p) => button(p ? `${LABEL[p]} ${value(p)}` : 'Rest', () => assign(who.id, p),
      { 'data-post': p ?? 'rest', 'aria-pressed': String(at === p), disabled: Boolean(p) && !status[p].open, title: p ? status[p].reason : 'Sits this turn out' }))));
}
