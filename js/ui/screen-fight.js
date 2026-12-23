// A fight between people: everyone's life, whom each foe is about to hit, and the four posts.
import { el, button, art, firstName } from './dom.js';
import { app, register, show, act } from './router.js';
import { statusBar } from './common.js';
import { bar, turnReport, endScreen, postRow, personRow } from './fight-parts.js';
import { FOOT_POSTS, tidyFight, footStatus, footTurn, standing, describeMove, aboutFoe } from '../rules/foot.js';
import { enemyOf, talkBlock } from '../rules/parley.js';
import { concludeFight } from '../rules/endings.js';

const TITLES = { victory: 'You won the fight.', escaped: 'You got away.', deal: 'The fight is over.', defeat: 'You lost the fight.', over: "It's over." };

register('fight', (data) => {
  const st = app.state, c = app.content;
  const { combat, last } = data;
  if (data.end) return endScreen(st, c, data, TITLES[data.end]);
  const enemy = enemyOf(c, combat);
  tidyFight(st, c, combat);
  const status = footStatus(st, c, combat);
  const { fighters, foes } = standing(st, combat);
  const redraw = () => { const y = window.scrollY; show('fight', data); window.scrollTo(0, y); };
  const set = (changes) => () => { Object.assign(combat, changes); redraw(); };
  const assign = (id, post) => {
    for (const p of FOOT_POSTS) combat.posts[p] = combat.posts[p].filter((x) => x !== id);
    if (post) combat.posts[post].push(id);
    redraw();
  };
  const choice = (cls, items) => el('span', { class: `choice ${cls}` }, items.map(([label, on, go, reason]) => button(label, go, { 'aria-pressed': String(on), disabled: !go, title: reason })));

  const targets = foes.length > 1 ? choice('target', foes.map((f) => { const i = combat.foes.indexOf(f); return [f.name, combat.target === i, set({ target: i })]; })) : null;
  const helping = el('span', {},
    choice('help-kind', [['guard', 'guard'], ['patch', 'patch up']].map(([k, label]) => [label, combat.help === k, status.help[k].open ? set({ help: k, helped: null }) : null, status.help[k].reason])),
    choice('help-who', fighters.map((f) => [firstName(st.characters[f.id]), combat.helped === f.id, combat.help === 'guard' || f.life < f.lifeMax ? set({ helped: f.id }) : null])));
  const row = (p) => postRow(st, c, p, status[p], combat.posts[p], { foot: combat, extra: { attack: targets, help: helping }[p],
    block: p === 'interact' && combat.posts[p].length ? talkBlock(st, c, combat, combat.posts[p]) : null });

  const foeRow = (f) => el('p', { class: `mono foe${f.life ? '' : ' down'}` }, `${f.name}  `, el('span', { class: 'life' }, `${bar(f.life, f.lifeMax)} ${f.life}/${f.lifeMax}`),
    foes.includes(f) ? el('span', { class: 'intent' }, ` Next, ${describeMove(st, f)}.${f.charged && f.intent.type !== 'hit' ? ' Still wound up.' : ''}`) : ' out of the fight');
  const lifeNote = (f) => el('small', { class: 'fighter mono', 'data-who': f.id }, ` ${bar(f.life, f.lifeMax)} ${f.life}/${f.lifeMax}`, st.characters[f.id].wounded ? el('span', { class: 'error' }, ' wounded') : null);
  const fallen = combat.fighters.filter((f) => !fighters.includes(f) && st.characters[f.id]);

  const go = () => {
    const { ending, ...res } = act((r, s, cc) => {
      const turn = footTurn(r, s, cc, combat, { posts: combat.posts });
      return { ...turn, ending: turn.end && concludeFight(r, s, cc, combat, turn.end) };
    });
    show(res.parley ? 'parley' : 'fight', { combat, last: { results: res.results, lines: res.lines }, ...(res.end ? { end: res.end, ending, lines: res.lines } : {}) });
  };

  return el('section', { class: 'combat fight' }, statusBar(st),
    el('div', { class: 'scene' }, art(`art/foes/${combat.enemyId}.png`, enemy.name),
      el('div', {},
        el('h2', {}, enemy.name),
        enemy.description && !last ? el('p', { class: 'story' }, aboutFoe(st, c, combat)) : null,
        combat.foes.map(foeRow),
        combat.outside ? el('p', { class: 'hint' }, `${combat.outside} more mutineer${combat.outside > 1 ? 's' : ''} can't get through the door.`) : null,
        enemy.distance > 1 ? el('p', { class: 'mono' }, `Distance  ${bar(combat.distance, enemy.distance)} ${combat.distance}/${enemy.distance} to escape`) : null)),
    turnReport(st, c, last),
    el('div', { class: 'posts' }, FOOT_POSTS.map(row)),
    el('div', { class: 'crew-posts' },
      fighters.map((f) => personRow(st, c, st.characters[f.id], combat.posts, status, assign, { foot: combat, note: lifeNote(f) })),
      fallen.map((f) => el('div', { class: 'crew-post down', 'data-who': f.id }, el('span', { class: 'name' }, firstName(st.characters[f.id])), el('span', { class: 'hint' }, f.life ? 'gone' : 'down')))),
    button('Go!', go, { class: 'primary go' }));
});
