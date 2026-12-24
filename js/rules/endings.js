// Fights that start in an event, and what the event says about how they ended
// ("victory:", "defeat:", "escape:", "truce:").
import { alive } from '../content/conditions.js';
import { applyOutcome, settleMutiny } from './events.js';
import { startCombat } from './combat.js';
import { startFight } from './foot.js';
import { enemyOf } from './parley.js';

const ENDING = { victory: 'victory', escaped: 'escape', deal: 'truce', defeat: 'defeat', captured: 'defeat' };
const silent = (bindings = {}) => ({ text: '', applied: [], next: null, bindings });

// What a fight has to remember about where it came from. It is saved with the fight, so it holds
// the option's text too: if the author changes the event meanwhile, its endings no longer apply.
export const storyOf = (event, index, bindings) => ({ eventId: event.id, index, option: event.options[index].text, bindings });

function endingOf(content, story, end) {
  const option = content.events[story?.eventId]?.options[story.index];
  return option?.text === story?.option ? option?.endings?.[ENDING[end]] : undefined;
}

function settled(state, told) {
  if (told.next) return told; // the story goes on in another event
  const line = settleMutiny(state);
  return line ? { ...told, applied: [...told.applied, line] } : told;
}

// Starts the fight an option led to: { combat }, or { ending } if there is nobody to fight.
export function beginFight(random, state, content, next, story) {
  const foot = next.type === 'fight';
  const known = enemyOf(content, { foot, enemyId: next.id });
  if (!known || (!foot && !state.ship)) return { ending: settled(state, silent(story.bindings)) };
  const combat = foot ? startFight(random, state, content, { ...next, bindings: story.bindings }) : startCombat(next.id, content, state, next);
  if (!combat) return { ending: concludeFight(random, state, content, { story }, 'victory') };
  combat.story = story;
  return { combat };
}

// The fight is over: applies the ending its event wrote, once. `told` is the interaction that
// ended it, if one did: the event it opens comes before the ending's.
export function concludeFight(random, state, content, combat, end, told = {}) {
  const { story } = combat;
  const bindings = story?.bindings ?? {};
  delete combat.story;
  const block = alive(state.characters[state.pilotId]) && endingOf(content, story, end);
  const ending = block ? { ...applyOutcome(random, state, content, block, bindings, content.events[story.eventId].title), bindings } : silent(bindings);
  return settled(state, told.next ? { ...ending, next: told.next, bindings: told.bindings } : ending);
}
