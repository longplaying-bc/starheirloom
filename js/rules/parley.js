// What you can do once you get through to an enemy: the options written in its file.
import { aboard } from './characters.js';

// Enemies nobody wrote options for: some can still be talked into a truce.
const TRUCE = { text: 'Negotiate a truce', line: 1, showIf: [], tags: [], help: [], test: null, effects: [{ type: 'endFight' }], success: { text: 'An understanding is reached. They leave.', effects: [] }, failure: null };

export function interactionsOf(state, content, combat) {
  const enemy = content.enemies[combat.enemyId];
  const talker = () => aboard(state).some((c) => c.traits.some((t) => content.traits[t]?.bonuses.some((b) => b.action === 'interact')));
  const options = enemy.options.length ? enemy.options : enemy.negotiable || talker() ? [TRUCE] : [];
  return { id: combat.enemyId, title: enemy.name, text: '', options };
}

export function parleyOptions(state, content, combat, ids) {
  return interactionsOf(state, content, combat).options.map((o, index) => ({ index, text: o.text })).filter((o) => !combat.used.includes(o.index));
}
