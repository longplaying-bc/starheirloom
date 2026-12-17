// The galaxy: stops linked in a network, a treasure and the clues that lead to it.
import { createRandom } from '../core/random.js';
import { newState } from '../core/state.js';
import { createCharacter } from './characters.js';
import { newShip } from './ship.js';

const RADII = [60, 35];          // after clue 1 and 2; the last clue keeps only the 3 nearest stops
const KEEP_AT_END = 3;

export const distanceBetween = (world, a, b) => {
  const s = world.stops[a], t = world.stops[b];
  return Math.hypot(s.x - t.x, s.y - t.y);
};

function link(stops, a, b) {
  if (a === b || stops[a].links.includes(b)) return;
  stops[a].links.push(b); stops[b].links.push(a);
}

export function generateWorld(random, content, { stops: count = 15, clues: clueCount = 3 } = {}) {
  const places = Object.values(content.places);
  const types = places.length ? places : [{ type: 'station', names: [] }];
  const namePool = Object.fromEntries(types.map((p) => [p.type, random.shuffle(p.names ?? [])]));
  const used = new Set();
  const stops = {};
  for (let i = 0; i < count; i++) {
    const place = i === 0 && types.find((p) => p.type === 'station') ? types.find((p) => p.type === 'station') : random.pick(types);
    let name = namePool[place.type].shift();
    if (!name || used.has(name)) name = `${place.name ?? place.type} ${['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta'][i % 8]}-${i}`;
    used.add(name);
    const id = `s${i}`;
    stops[id] = { id, name, type: place.type, x: random.int(0, 100), y: random.int(0, 100), links: [], visited: false, ruledOut: false };
  }
  const ids = Object.keys(stops);
  const world = { stops, startId: ids[0], treasure: { stopId: null }, clues: [] };
  const dist = (a, b) => distanceBetween(world, a, b);

  // Spanning tree (Prim): every stop reachable; then 1–2 extra short links per stop.
  const inTree = new Set([ids[0]]);
  while (inTree.size < ids.length) {
    let best = null;
    for (const a of inTree) for (const b of ids) if (!inTree.has(b) && (!best || dist(a, b) < best.d)) best = { a, b, d: dist(a, b) };
    link(stops, best.a, best.b); inTree.add(best.b);
  }
  for (const a of ids) {
    const extra = random.int(1, 2);
    const near = ids.filter((b) => b !== a && !stops[a].links.includes(b)).sort((p, q) => dist(a, p) - dist(a, q));
    for (const b of near.slice(0, extra)) if (stops[a].links.length < 5 && stops[b].links.length < 5) link(stops, a, b);
  }

  // Treasure: the farthest from the start among 3 random candidates.
  const candidates = random.shuffle(ids.slice(1)).slice(0, 3);
  world.treasure.stopId = candidates.sort((p, q) => dist(world.startId, q) - dist(world.startId, p))[0];
  const T = world.treasure.stopId;

  // Clue i sits inside the region still open after clue i-1, so it is never ruled out early.
  const taken = new Set([T, world.startId]);
  for (let i = 0; i < clueCount; i++) {
    const radius = i === 0 ? Infinity : (RADII[i - 1] ?? 15);
    let pool = ids.filter((s) => !taken.has(s) && dist(s, T) <= radius);
    if (!pool.length) pool = ids.filter((s) => !taken.has(s)).sort((p, q) => dist(p, T) - dist(q, T)).slice(0, 1);
    const stopId = random.pick(pool);
    taken.add(stopId);
    world.clues.push({ index: i, stopId, found: false });
  }
  return world;
}

function direction(world, from, to) {
  const s = world.stops[from], t = world.stops[to];
  const dx = t.x - s.x, dy = t.y - s.y;
  const v = dy < -15 ? 'north' : dy > 15 ? 'south' : '';
  const h = dx > 15 ? 'east' : dx < -15 ? 'west' : '';
  return v + h || 'nearby';
}

// Marks the next clue found, rules out stops far from the treasure, and returns a hint.
export function revealClue(state, stopId = null) {
  const world = state.world;
  const clue = world.clues.find((c) => !c.found && c.stopId === stopId) ?? world.clues.find((c) => !c.found);
  if (!clue) return 'There are no more clues to find.';
  clue.found = true;
  const k = world.clues.filter((c) => c.found).length;
  const T = world.treasure.stopId;
  const last = k === world.clues.length;
  const open = new Set();
  if (last) {
    Object.keys(world.stops).sort((p, q) => distanceBetween(world, p, T) - distanceBetween(world, q, T)).slice(0, KEEP_AT_END).forEach((s) => open.add(s));
  } else {
    for (const s of Object.keys(world.stops)) if (distanceBetween(world, s, T) <= (RADII[k - 1] ?? 15)) open.add(s);
    for (const c of world.clues) if (!c.found) open.add(c.stopId);
  }
  for (const s of Object.values(world.stops)) if (!open.has(s.id)) s.ruledOut = true;
  const remaining = Object.values(world.stops).filter((s) => !s.ruledOut).length;
  const dir = direction(world, state.location ?? world.startId, T);
  if (last) return `The last piece fits. The treasure lies at one of ${remaining} places, ${dir} of here.`;
  return `Clue ${k} of ${world.clues.length}: the trail points ${dir}. ${remaining} places remain possible.`;
}

// The captain starts alone unless `crew` asks for mates (used by tests and the author sandbox).
export function newDynasty(seed, content, name, { firstName = '', crew = 0, gender } = {}) {
  const random = createRandom(seed);
  const state = newState(seed);
  state.world = { seed, ...generateWorld(random, content) };
  state.dynasty.name = name;
  const pilot = createCharacter(random, content, { age: random.int(20, 25), gender }, state.date);
  pilot.name = `${firstName.trim() || pilot.name.split(' ')[0]} ${name}`;
  delete pilot.nickname; // the captain earns one in events, like anyone born aboard
  state.characters[pilot.id] = pilot;
  state.pilotId = pilot.id;
  state.crew = [];
  for (let i = 0; i < crew; i++) {
    const mate = createCharacter(random, content, { age: random.int(20, 40) }, state.date);
    state.characters[mate.id] = mate;
    state.crew.push(mate.id);
  }
  const ship = newShip(content.names.ships.length ? random.pick(content.names.ships) : 'Old Mule', 8);
  const cheapest = (slot) => Object.values(content.parts).filter((p) => p.slot === slot).sort((a, b) => a.price - b.price)[0];
  const weapon = cheapest('weapon');
  if (weapon) ship.slots.weapon1 = { part: weapon.id, broken: false };
  const other = ['utility', 'engine', 'shield'].map(cheapest).find(Boolean);
  if (other) ship.slots[other.slot === 'utility' ? 'utility1' : other.slot] = { part: other.id, broken: false };
  ship.history.push(`Bought second-hand by ${pilot.name} in ${state.date.year}.`);
  state.ship = ship;
  state.resources = { credits: 300, fuel: 6, supplies: 10, spares: 3, cargo: 0 };
  state.location = state.world.startId;
  state.world.stops[state.location].visited = true;
  state.screen = { type: 'place', data: null };
  state.rng = random.state();
  return state;
}
