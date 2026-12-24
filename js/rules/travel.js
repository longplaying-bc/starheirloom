// Moving between stops and the actions available at each stop.
import { aboardCrew, alive } from '../content/conditions.js';
import { passTime, createCharacter, aboard, ageOf, log } from './characters.js';
import { shipStats, repairHull, partRisks, savesSpare } from './ship.js';
import { distanceBetween, revealClue } from './world.js';
import { pickEvent } from './events.js';
import { rollDesertion } from './happenings.js';
import { hasPower, appetite, maxPower, changeMood } from './trait-powers.js';
import { callName, fullName } from './naming.js';

export const PRICES = { fuel: 20, supplies: 10, spares: 25, recruit: 100 };

// A cook aboard: the ship eats 1 supply less a month, never under 1.
export const mouths = (state, content) => {
  const n = aboard(state).reduce((sum, c) => sum + appetite(c, content), 0);
  return aboard(state).some((c) => hasPower(c, content, 'cook')) ? Math.max(1, n - 1) : n;
};

// A good haggler aboard (a trait with "better prices: 10") makes prices 10% better: cheaper to
// buy, dearer to sell. The best one does the talking; it doesn't add up.
export function priceOf(state, content, base, op) {
  const pct = Math.max(0, ...aboard(state).flatMap((c) => c.traits.map((t) => content.traits[t]?.betterPrices ?? 0)));
  return op === 'sell' ? Math.floor(base * (1 + pct / 100)) : Math.ceil(base * (1 - pct / 100));
}

// What a part brings when sold: half its price, or more with a Fence aboard ("sell price: 75").
export function sellPrice(state, content, partId) {
  const pct = Math.max(50, ...aboard(state).map((c) => maxPower(c, content, 'sellPrice')));
  return priceOf(state, content, Math.floor((content.parts[partId]?.price ?? 0) * pct / 100), 'sell');
}

export function destinations(state, content) {
  const engine = state.ship ? shipStats(state.ship, content).engine : 1;
  return state.world.stops[state.location].links.map((stopId) => {
    const base = Math.max(1, Math.ceil(distanceBetween(state.world, state.location, stopId) / 25));
    const fuel = Math.max(1, base - (engine - 1));
    return { stopId, fuel, months: fuel, affordable: fuel <= state.resources.fuel && !!state.ship };
  });
}

function eat(random, state, months, content) {
  const need = Math.ceil(months * mouths(state, content));
  if (state.resources.supplies >= need) { state.resources.supplies -= need; return null; }
  state.resources.supplies = 0;
  const people = aboard(state);
  const victim = people.length ? random.pick(people) : null;
  if (victim) victim.wounded = true;
  return victim ? `Supplies ran out. ${callName(victim)} is weak with hunger.` : 'Supplies ran out.';
}

export function travel(random, state, content, stopId) {
  const d = destinations(state, content).find((x) => x.stopId === stopId);
  if (!d) throw new Error('That place is not reachable from here.');
  if (!d.affordable) throw new Error(`Not enough fuel: the trip needs ${d.fuel}.`);
  state.resources.fuel -= d.fuel;
  const messages = [];
  // A navigator aboard finds a shortcut one trip in three.
  if (aboard(state).some((c) => hasPower(c, content, 'navigator')) && random.chance(1 / 3)) {
    state.resources.fuel += 1; messages.push('The navigator found a shortcut: 1 fuel saved.');
  }
  const hunger = eat(random, state, d.months, content);
  if (hunger) messages.push(hunger);
  messages.push(...passTime(random, state, content, d.months * 4));
  state.location = stopId;
  state.world.stops[stopId].visited = true;
  state.talked = [];
  rollDesertion(random, state, content);
  for (const s of Object.values(state.world.stops)) { delete s.recruits; }
  const travelEvent = random.chance(0.35) ? pickEvent(random, state, content, 'travel') : null;
  return { travelEvent, messages };
}

const clueHere = (state) => state.world.clues.find((c) => !c.found && c.stopId === state.location);
const atTreasure = (state) => state.location === state.world.treasure.stopId && state.world.clues.every((c) => c.found) && !state.dynasty.treasureFound;

export function placeActions(state, content) {
  const stop = state.world.stops[state.location];
  const actions = [...(content.places[stop.type]?.actions ?? ['explore'])];
  if (clueHere(state) || atTreasure(state)) actions.push('investigate');
  return actions;
}

// Days add up into weeks (7 days); each new month people eat, age and so on.
export function spendDays(random, state, content, days) {
  const messages = [];
  state.date.day = (state.date.day ?? 0) + days;
  while (state.date.day >= 7) {
    state.date.day -= 7;
    messages.push(...passTime(random, state, content, 1));
    if (state.date.week === 0) { const h = eat(random, state, 1, content); if (h) messages.push(h); }
    if (!alive(state.characters[state.pilotId])) break;
  }
  return messages;
}

const spendWeek = (random, state, content) => spendDays(random, state, content, 7);

export function shopStock(random, state, content) {
  const stop = state.world.stops[state.location];
  if (!stop.stock) stop.stock = random.shuffle(Object.keys(content.parts)).slice(0, 3);
  return stop.stock;
}

export function doAction(random, state, content, action, args = {}) {
  const stop = state.world.stops[state.location];
  const fail = (text) => ({ text, ok: false });
  switch (action) {
    case 'trade': {
      if (!args.op) return { stock: shopStock(random, state, content), prices: Object.fromEntries(Object.entries(PRICES).map(([k, v]) => [k, priceOf(state, content, v, 'buy')])) };
      const r = state.resources;
      if (args.op === 'buy' && PRICES[args.item] && args.item !== 'recruit') {
        const cost = priceOf(state, content, PRICES[args.item], 'buy');
        if (r.credits < cost) return fail('Not enough credits.');
        r.credits -= cost; r[args.item] += 1;
        return { text: `Bought 1 ${args.item}.`, ok: true, messages: spendWeek(random, state, content) };
      }
      if (args.op === 'buy') {
        const part = content.parts[args.item];
        if (!part || !shopStock(random, state, content).includes(args.item)) return fail('That is not for sale here.');
        const cost = priceOf(state, content, part.price, 'buy');
        if (r.credits < cost) return fail('Not enough credits.');
        r.credits -= cost; state.ship.hold.push(part.id);
        stop.stock = stop.stock.filter((p) => p !== part.id);
        return { text: `Bought ${part.name}. It is in the hold.`, ok: true, messages: spendWeek(random, state, content) };
      }
      if (args.op === 'sell') {
        const at = state.ship.hold.indexOf(args.item);
        if (at === -1) return fail('That is not in the hold.');
        state.ship.hold.splice(at, 1);
        const price = sellPrice(state, content, args.item);
        r.credits += price;
        return { text: `Sold ${content.parts[args.item]?.name ?? args.item} for ${price} credits.`, ok: true, messages: spendWeek(random, state, content) };
      }
      return fail('Unknown trade.');
    }
    case 'repair': {
      if (!state.ship) return fail('There is no ship to repair.');
      if (state.resources.spares < 1) return fail('No spares left.');
      const useSpare = () => {
        const saver = savesSpare(random, content, aboard(state).filter((c) => ageOf(c, state.date) >= 16 || c.id === state.pilotId));
        if (!saver) state.resources.spares -= 1;
        return saver ? ` ${callName(saver)} made do without a spare.` : '';
      };
      if (args.target === 'hull' || !args.target) {
        if (state.ship.hull >= state.ship.hullMax) return fail('The hull is already whole.');
        const saved = useSpare(); repairHull(state.ship, 2);
        return { text: [`Hull patched (+2).${saved}`, ...partRisks(random, state.ship, content, 'repair')].join(' '), ok: true, messages: spendWeek(random, state, content) };
      }
      const item = state.ship.slots[args.target];
      if (!item || !item.broken) return fail('Nothing to fix there.');
      const saved = useSpare(); item.broken = false;
      return { text: `${content.parts[item.part]?.name ?? item.part} fixed.${saved}`, ok: true, messages: spendWeek(random, state, content) };
    }
    case 'recruit': {
      if (!stop.recruits) stop.recruits = [0, 1].map(() => createCharacter(random, content, { age: random.int(18, 45) }, state.date));
      if (args.index === undefined) return { candidates: stop.recruits, price: priceOf(state, content, PRICES.recruit, 'buy') };
      const c = stop.recruits[args.index];
      if (!c) return fail('That person is gone.');
      if (state.resources.credits < priceOf(state, content, PRICES.recruit, 'buy')) return fail('Not enough credits.');
      if (aboardCrew(state).length >= shipStats(state.ship, content).berths) return fail('No free berth aboard.');
      state.resources.credits -= priceOf(state, content, PRICES.recruit, 'buy');
      state.characters[c.id] = c; state.crew.push(c.id);
      stop.recruits.splice(args.index, 1);
      return { text: `${fullName(c)} joins the crew.`, ok: true, messages: spendWeek(random, state, content) };
    }
    case 'rest': {
      const healed = [];
      const medic = aboard(state).some((m) => hasPower(m, content, 'medic'));
      for (const c of aboard(state)) {
        changeMood(c, content, 1);
        if (c.wounded && (medic || random.chance(0.5))) { c.wounded = false; healed.push(callName(c)); }
      }
      return { text: healed.length ? `Rested. ${healed.join(', ')} recovered.` : 'Rested a week.', ok: true, messages: spendWeek(random, state, content) };
    }
    case 'explore': {
      const messages = spendWeek(random, state, content);
      const event = pickEvent(random, state, content, stop.type);
      return { text: event ? '' : 'You look around. Nothing of note happens.', event, ok: true, messages };
    }
    case 'investigate': {
      const messages = spendWeek(random, state, content);
      if (atTreasure(state)) {
        state.dynasty.treasureFound = true;
        log(state, `Found the lost treasure at ${stop.name}.`, 'chronicle');
        return { text: 'There it is. After all these years, the lost treasure.', treasure: true, ok: true, messages };
      }
      if (!clueHere(state)) return { text: 'There is nothing left to find here.', ok: true, messages };
      const event = pickEvent(random, state, content, 'clue');
      if (event) return { text: '', event, ok: true, messages };
      return { text: revealClue(state, state.location), ok: true, messages };
    }
    default: return fail('Unknown action.');
  }
}

export function inTrouble(state, content) {
  if (!state.ship) return false;
  return state.resources.supplies <= 0 || !destinations(state, content).some((d) => d.affordable);
}

export function defaultRescue(state) {
  state.resources.fuel += 2;
  state.resources.supplies += 3;
  state.resources.credits = Math.floor(state.resources.credits / 2);
  log(state, 'Was towed to safety by strangers, for a price.', 'chronicle');
  return 'A passing hauler tows you to safety. They take half your credits for the trouble.';
}
