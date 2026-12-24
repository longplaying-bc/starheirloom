// What you can do once you get through to an enemy: the options written in its file.
import { truceMood } from './fight-traits.js';
import { COMBAT_EFFECTS } from '../content/effects.js';
import { alive } from '../content/conditions.js';
import { aboard } from './characters.js';
import { predictPost, rollPost } from './checks.js';
import { chooseOption, fillText, previewOption, visibleOptions } from './events.js';
import { enemyTurn, finishVictory, refreshIntent, shipShieldMax } from './combat.js';
import { foesTurn, hurt, refreshHits, standing, winFight } from './foot.js';

// Enemies nobody wrote options for: some can still be talked into a truce.
const TRUCE = { text: 'Negotiate a truce', line: 1, showIf: [], tags: [], help: [], test: null, effects: [{ type: 'endFight' }], success: { text: 'An understanding is reached. They leave.', effects: [] }, failure: null };

// The sheet of whoever this fight is against: a ship's (content/enemies) or people's (content/foes).
// The mutineers can be fought even if nobody wrote a file for them.
const MUTINEERS_DEFAULT = { id: 'mutineers', name: 'Mutineers', people: [], moves: ['hit'], negotiable: true, interact: null, distance: 1, talk: '', options: [] };
export const enemyOf = (content, combat) => (combat.foot ? content.foes[combat.enemyId] ?? (combat.enemyId === 'mutineers' ? MUTINEERS_DEFAULT : undefined) : content.enemies[combat.enemyId]);

export function interactionsOf(state, content, combat) {
  const enemy = enemyOf(content, combat);
  const talker = () => aboard(state).some((c) => c.traits.some((t) => content.traits[t]?.bonuses.some((b) => b.action === 'interact')));
  const options = enemy.options.length ? enemy.options : enemy.negotiable || talker() ? [TRUCE] : [];
  return { id: combat.enemyId, title: enemy.name, text: '', options };
}

// Why this option can't be paid for right now, or null.
function shortOf(state, option) {
  const bill = {};
  for (const e of [...option.effects, ...(option.random || option.test ? [] : option.success?.effects ?? [])]) {
    if (e.type === 'resource' && e.resource !== 'hull') bill[e.resource] = (bill[e.resource] ?? 0) - e.delta;
  }
  const short = Object.entries(bill).find(([r, cost]) => cost > 0 && cost > state.resources[r]);
  return short ? `You don't have ${short[1]} ${short[0]}.` : null;
}

const byCharm = (state, content, ids) => predictPost(state, content, { ids, attribute: 'charm', difficulty: 0, action: 'interact' }).people.map((p) => p.id);
// The interactions still on offer: used ones are gone, so nobody can be said to refuse them.
const unused = (event, combat) => event.options.map((o, i) => i).filter((i) => !combat.used.includes(i));

// Why these people can't get anything out of talking now, or null if they can.
export function talkBlock(state, content, combat, ids) {
  const options = parleyOptions(state, content, combat, ids);
  if (!options.length) return 'No one there has anything to say.';
  return options.some((o) => o.open) ? null : options[0].reason;
}

// What the enemy says when it starts listening, with names filled in.
export function talkLine(state, content, combat) {
  const [crew] = byCharm(state, content, combat.parley?.ids ?? []);
  return fillText(enemyOf(content, combat).talk ?? '', state, { crew });
}

// What the people on Interact can do now. {crew} is the best talker among them who fits the
// option's if: lines; people on other posts don't count.
export function parleyOptions(state, content, combat, ids) {
  const event = interactionsOf(state, content, combat);
  if (!event.options.length || !ids.length) return [];
  const shown = unused(event, combat);
  const visible = byCharm(state, content, ids).map((crew) => ({ crew, can: visibleOptions(event, state, { crew, shown }, content) }));
  return event.options.flatMap((option, index) => {
    const who = visible.find((v) => v.can.includes(index));
    if (!who) return [];
    const { costs, likes, dislikes } = previewOption(state, content, event, { crew: who.crew, shown }, index);
    const reason = shortOf(state, option);
    // A test here is shared by everyone on Interact, like the roll that got them listened to.
    const test = option.test && { ...option.test, chance: predictPost(state, content, { ids, ...option.test, action: 'interact', foot: combat.foot ? combat : null }).chance };
    return [{ index, crew: who.crew, text: fillText(option.text, state, { crew: who.crew }), costs, likes, dislikes, test,
      surprise: Boolean(option.random) || option.effects.some((e) => e.type === 'chance'), open: !reason, reason }];
  });
}

const signed = (n) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

// Applies the effects that only exist in a fight; undefined for all the others.
function combatEffect(random, state, content, combat, outcome, e) {
  if (e.type === 'chance' && COMBAT_EFFECTS.has(e.effect.type)) return random.chance(e.percent / 100) ? combatEffect(random, state, content, combat, outcome, e.effect) : '';
  const name = enemyOf(content, combat).name;
  switch (e.type) {
    case 'endFight': outcome.over = true; return '';
    case 'enemyLosesTurn': combat.loseTurn = true; return '';
    case 'enemyStat':
      if (combat.foot) return footStat(state, content, combat, e);
      if (e.field === 'damage') { combat.damageBonus += e.delta; refreshIntent(content, combat); }
      else combat[e.field] = Math.max(0, Math.min(e.field === 'hull' ? combat.hullMax : Infinity, combat[e.field] + e.delta));
      return `${name}: ${e.field} ${signed(e.delta)}`;
    case 'nextHit': combat.nextHit = (combat.nextHit ?? 0) + e.delta; refreshIntent(content, combat); return `${name}: next hit ${signed(e.delta)}`;
    case 'nextShot': combat.nextShot = (combat.nextShot ?? 0) + e.delta; return `Your next shot: ${signed(e.delta)} damage`;
    case 'shipShield':
      if (!state.ship) return '';
      combat.shipShield = Math.max(0, Math.min(shipShieldMax(state, content), combat.shipShield + e.delta));
      return `Shield ${signed(e.delta)}`;
    default: return undefined;
  }
}

// The same on foot: damage is everyone's, life is the first one's still standing.
function footStat(state, content, combat, e) {
  if (e.field === 'damage') { combat.damageBonus += e.delta; refreshHits(combat); return `Their damage ${signed(e.delta)}`; }
  const [foe] = standing(state, combat).foes;
  if (!foe) return '';
  if (e.delta > 0) { foe.life = Math.min(foe.lifeMax, foe.life + e.delta); return `${foe.name}: life ${signed(e.delta)}`; }
  return [`${foe.name}: life ${signed(e.delta)}`, ...hurt(state, content, combat, foe, -e.delta)].join('. ').replace(/\.$/, '');
}

// Is the fight on foot over after an interaction? People may have fallen, left or made peace.
function footEnd(state, combat) {
  if (combat.enemyId === 'mutineers' && !state.mutiny) return 'deal';
  const { fighters, foes } = standing(state, combat);
  if (!foes.length) return combat.foes.some((f) => !f.life) ? 'victory' : 'deal';
  return fighters.length ? null : 'defeat';
}

// Picks an interaction (or null: back to the fight). If the fight isn't over, the enemy acts.
export function chooseParley(random, state, content, combat, index) {
  const none = { text: '', applied: [], next: null, bindings: {} };
  const outcome = { over: false };
  const wasCaptive = Boolean(state.captivity);
  const ship = state.ship;
  let told = none;
  if (index !== null) {
    const option = parleyOptions(state, content, combat, combat.parley?.ids ?? []).find((o) => o.index === index);
    if (!option?.open) throw new Error(option?.reason ?? "That can't be done now.");
    const event = interactionsOf(state, content, combat);
    const ids = combat.parley.ids;
    const roll = (test) => ({ ...rollPost(random, state, content, { ids, ...test, action: 'interact', foot: combat.foot ? combat : null }), ...test });
    told = chooseOption(random, state, content, { event, bindings: { crew: option.crew, shown: unused(event, combat) } }, index, null,
      (e) => combatEffect(random, state, content, combat, outcome, e), roll);
    combat.used.push(index);
  }
  combat.parley = null;
  const { text, next, bindings, check = null } = told;
  const applied = told.applied.filter(Boolean);
  const done = (end, lines = []) => { combat.log.push(...[text, ...applied, ...lines].filter(Boolean)); return { text, applied, lines, end, next, bindings, check }; };
  // An escape pod leaves the captain in another ship: that fight is over too.
  if (state.ship !== ship || !alive(state.characters[state.pilotId]) || (state.captivity && !wasCaptive)) return done('over');
  if (combat.foot) {
    const end = footEnd(state, combat) ?? (outcome.over || next ? 'deal' : null);
    if (end) return done(end, end === 'victory' ? winFight(state, content, combat) : end === 'deal' ? truceMood(state, content, standing(state, combat).fighters.map((f) => f.id)) : []);
    const reply = foesTurn(random, state, content, combat);
    return done(reply.end, reply.lines);
  }
  combat.shipShield = Math.min(combat.shipShield, shipShieldMax(state, content)); // the shield part may have broken
  if (combat.hull <= 0) return done('victory', finishVictory(random, state, content, combat));
  if (outcome.over || next) return done('deal');
  const reply = enemyTurn(random, state, content, combat);
  return done(reply.end, reply.lines);
}
