# Heirs of the Stars — First Playable Version: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A dynasty playable end to end in the browser (design milestone 1, section 8), mostly text-based, with all content in plain text files the author writes without programming.

**Architecture:** Static site in plain JavaScript (native ES modules), no build step. Game logic (`js/rules/`, `js/content/`) is pure and tested with `node --test`; the UI (`js/ui/`) only reads state and calls rules. Content lives in `content/**/*.txt`. A generated `content/index.json` lists the files (browsers can't list folders on GitHub Pages). GitHub Actions runs tests and the verifier, generates the index and publishes to Pages.

**Tech Stack:** HTML/CSS/JS (ES2022 modules), Node 22 only for tests and tools (`node:test`, `node:assert`, zero npm dependencies), pre-installed Playwright only for the local smoke test, GitHub Actions + GitHub Pages.

**Spec:** `docs/design/2026-12-11-design-do-jogo.md` (Portuguese; section 10 amends it: everything in English, mostly text-based)

## Global Constraints

- **Everything in English**: player-facing text, content, format keywords, verifier messages, code, author guide.
- **Simple and mostly text-based**: text, buttons, static art boxes. Map = list of destinations. No animation, no canvas.
- No runtime dependencies; no `npm install` needed to play or edit content.
- Game code contains no event prose; all content comes from `content/`.
- Permadeath: one save per dynasty (`localStorage` key `heirs.save.v1`), auto-saved after every action; no loading earlier states. Export/import `.json` exists only to move between computers.
- All randomness goes through the seeded RNG stored in state (never `Math.random` in logic).
- Content identifiers (traits, parts, memories, events, enemies) compared by **normalized key**: lowercase, accents stripped, spaces → `_` (`"Ex-Smuggler"` → `ex-smuggler`, `"Battle Scar"` → `battle_scar`).
- Time: travel = 1–3 months; place action = 1 week; pilot starts aged 20–25; adulthood at 16.
- Milestone 1: 1 galaxy of ~15 stops, 3 clues, ~15 traits, ~12 parts, 3–4 enemies, ~20 events.
- Inheritance: ship (if it survived), all clues, memories and explored map stay; 25% of credits (rounded down) and 50% of cargo pass; crew with relation < 3 to the heir leave.
- Pixel art with `image-rendering: pixelated`; missing file → placeholder box showing the expected path.
- Reference tone for sample events: "Old Debt" (Task 4) — a mix of absurd humor, pulp adventure and serious drama.

## Review Focus

1. **Author writes a broken event** (unknown trait, option with no outcome, `→ combat:` to a missing enemy, messy indentation): the verifier reports file + line with a "did you mean" suggestion, and the game **skips** the broken event instead of crashing. → Tasks 4 and 6.
2. **Old save after content changes** (trait/part/event renamed or deleted): the save still loads; unknown references are dropped with a console warning. → Task 2.
3. **No eligible heir** (everyone dead, no children): the dynasty ends with a final chronicle, never an empty screen. → Task 11.
4. **Out of fuel or supplies with no reachable destination**: a `place: desperate` event fires, or a default rescue with a cost; never a dead end. → Task 9.
5. **Missing art/audio or blocked autoplay**: visible placeholder; music starts on first click. → Task 13.

---

## File structure

```
index.html                      single page; loads js/main.js
style.css
js/main.js                      boot, load content, start UI
js/core/random.js               seeded RNG
js/core/key.js                  identifier normalization
js/core/state.js                state shape, new state, save/load/export/import
js/content/lines.js             text → numbered, indented lines
js/content/conditions.js        condition phrase → object; evaluate
js/content/effects.js           effect phrase → object
js/content/parse-event.js
js/content/parse-sheet.js       traits, parts, places, enemies ("sheet" format)
js/content/loader.js            reads index.json and .txt files (browser and Node)
js/content/verifier.js
js/rules/characters.js          create, age, die, children, trait inheritance
js/rules/relations.js
js/rules/ship.js
js/rules/checks.js              skill checks with visible modifiers
js/rules/events.js              pick event, bind {crew}, apply effects
js/rules/combat.js
js/rules/world.js               galaxy, stops, treasure, clues, new dynasty
js/rules/travel.js              travel, place actions, time, trouble
js/rules/inheritance.js         end of life, chronicle, heirs
js/ui/*.js                      one screen per file (Task 12)
content/{events,traits,parts,places,enemies,names}/
content/index.json              GENERATED — do not edit
art/, audio/
tools/build-index.js
tools/verify.js                 verifier CLI
tools/server.js                 local static server (builds index on start)
tests/*.test.js, tests/helpers.js
tests/smoke.mjs                 Playwright smoke test (local only)
.github/workflows/publish.yml
.claude/skills/write-event/SKILL.md, format.md
README.md                       author guide
```

---

### Task 1: Skeleton, RNG and key

**Files:**
- Create: `index.html`, `style.css`, `js/main.js`, `js/core/random.js`, `js/core/key.js`, `tools/server.js`, `package.json` (`"type": "module"`, script `"test": "node --test tests/"`), `.gitignore`
- Test: `tests/core.test.js`

**Interfaces:**
- Produces:
  - `createRandom(seed: number) -> { next(): number /*[0,1)*/, int(min, max): number /*inclusive*/, pick(list), shuffle(list) -> new list, chance(p): boolean, state(): number }` and `restoreRandom(state: number)` — mulberry32; internal state is one serializable integer.
  - `key(text: string) -> string` per Global Constraints.

- [ ] **Step 1: Failing tests**

```js
test('same seed, same sequence', () => {
  const a = createRandom(42), b = createRandom(42);
  assert.deepEqual([a.next(), a.next()], [b.next(), b.next()]);
});
test('restore continues where it stopped', () => {
  const a = createRandom(7); a.next();
  const b = restoreRandom(a.state());
  assert.equal(a.next(), b.next());
});
test('int is inclusive and in range', () => {
  const a = createRandom(1);
  for (let i = 0; i < 500; i++) { const n = a.int(1, 3); assert.ok(n >= 1 && n <= 3); }
});
test('key normalizes', () => {
  assert.equal(key('Ex-Smuggler'), 'ex-smuggler');
  assert.equal(key('  Battle Scar '), 'battle_scar');
  assert.equal(key('Café'), 'cafe');
});
```

- [ ] **Step 2:** `npm test` → FAIL (modules missing).
- [ ] **Step 3:** Implement both modules. `index.html` has `<main id="screen">` and `<script type="module" src="js/main.js">`; `main.js` writes "Heirs of the Stars — loading…". `tools/server.js`: `node:http` serving the repo root on port 8080 (or `PORT` env) with MIME types for `.html .js .css .json .txt .png .mp3 .ogg`.
- [ ] **Step 4:** `npm test` → PASS; `node tools/server.js` and `http://localhost:8080` shows the text.
- [ ] **Step 5:** Commit `feat: project skeleton, seeded RNG and key`.

---

### Task 2: Game state and saving

**Files:**
- Create: `js/core/state.js`, `tests/helpers.js`
- Test: `tests/state.test.js`

**Interfaces:**
- Consumes: `createRandom`, `restoreRandom`.
- Produces — state shape (every task uses these names):

```js
{
  version: 1,
  rng: number,
  date: { year: number, month: number },          // month 1–12
  dynasty: { name, generation: number, chronicles: [ {characterId, text, born, died} ], ended: false, treasureFound: false },
  pilotId: string,
  characters: { [id]: Character },                // everyone, alive and dead, incl. NPCs
  crew: [id],                                     // aboard, excluding the pilot
  ship: { name, hull, hullMax, slots: { weapon1, weapon2, engine, shield, utility1, utility2 } /* {part, broken} | null */, hold: [partId], history: [string] } | null,
  resources: { credits, fuel, supplies, spares, cargo },
  world: { seed, stops: { [id]: Stop }, startId, treasure: { stopId }, clues: [Clue] },
  location: stopId,
  memories: { [key]: { since: {year,month}, about?: characterId } },
  eventsSeen: { [eventId]: number },
  lifeLog: [ {date, text, kind: 'chronicle'|'death'|'birth'|'other'} ],
  screen: { type, data }                          // resume after reload
}
// Character: { id, name, born:{year,month}, died:null|{year,month,cause}, attributes:{piloting,combat,tech,charm,science,vigor},
//   traits:[key], mood:number, loyalty:number, wounded:boolean, relations:{[id]:number},
//   bonds:{[id]:'romance'|'married'|'enemies'|'mentor'}, parents:[id,id]|[], children:[id], whereabouts:'ship'|stopId }
```

  - `newState(seed: number) -> State` (empty world and characters; filled by Task 8).
  - `save(state, storage = localStorage)`, `load(storage = localStorage) -> State|null`, `exportSave(state) -> string`, `importSave(text, content) -> State` (throws `Error('Invalid save file: …')`).
  - `pruneReferences(state, content) -> string[]` — drops traits, slot/hold parts and `eventsSeen` entries that no longer exist in loaded content; returns warnings.
  - `tests/helpers.js`: `memoryStorage()`, `testCharacter(overrides)`, `fixedRandom(roll)` (fake RNG whose `int(-2,2)` always returns `roll` and `chance()` returns false), `testContent(overrides)`.

- [ ] **Step 1: Failing tests**

```js
test('save then load returns the same state', () => {
  const s = memoryStorage(); const st = newState(5);
  save(st, s); assert.deepEqual(load(s), st);
});
test('load without a save returns null', () => assert.equal(load(memoryStorage()), null));
test('importing garbage throws a readable error', () =>
  assert.throws(() => importSave('garbage', testContent()), /invalid save/i));
test('trait removed from content is dropped with a warning', () => {
  const st = newState(1);
  st.characters.p1 = testCharacter({ id: 'p1', traits: ['gunner', 'deleted_trait'] });
  const warnings = pruneReferences(st, testContent({ traits: { gunner: {} } }));
  assert.deepEqual(st.characters.p1.traits, ['gunner']);
  assert.match(warnings[0], /deleted_trait/);
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: game state and saving`.

---

### Task 3: Conditions and effects (the event language)

**Files:**
- Create: `js/content/conditions.js`, `js/content/effects.js`
- Test: `tests/conditions.test.js`, `tests/effects.test.js`

**Interfaces:**
- Produces:
  - `parseCondition(phrase) -> Condition | { error: string }`
  - `evaluate(cond, ctx: { state, bindings: {crew?: id, target?: id}, random? }) -> { ok: boolean, bindings }` — "crew has trait…" binds the first matching crew member (order shuffled by `random` if given).
  - `parseEffect(phrase) -> Effect | { error: string }`

Accepted condition phrases (case and accents ignored; `or` separates alternatives):

| Phrase | Object |
|---|---|
| `crew has trait X or Y` | `{type:'crewTrait', traits:['x','y']}` |
| `pilot has trait X` | `{type:'pilotTrait', traits:['x']}` |
| `pilot age > 50` (`> < >= <= =`) | `{type:'age', who:'pilot', op:'>', value:50}` |
| `credits >= 100` (also fuel, supplies, spares, cargo, hull) | `{type:'resource', resource:'credits', op, value}` |
| `crew size >= 3` | `{type:'crewSize', op, value}` |
| `remembers X` / `does not remember X` | `{type:'memory', key:'x', negate:false/true}` |
| `clues >= 2` | `{type:'clues', op, value}` |
| `has part X` | `{type:'part', part:'x'}` |
| `pilot in romance` | `{type:'romance'}` |

Accepted effect phrases (`{pilot}`, `{crew}`, `{target}` are references):

| Phrase | Object |
|---|---|
| `credits -300` (resources and `hull`) | `{type:'resource', resource, delta:-300}` |
| `{crew} loyalty +2` / `mood` / attribute (`charm +1`) | `{type:'stat', who:'crew', field:'loyalty', delta:2}` |
| `{crew} gains trait "X"` / `loses trait "X"` | `{type:'trait', who, trait:'x', gain:true}` |
| `{crew} wounded` / `{crew} dies` | `{type:'wound'|'die', who}` |
| `relation {pilot} {crew} +2` | `{type:'relation', a, b, delta}` |
| `romance {pilot} {crew}` / `marry {pilot} {crew}` | `{type:'romance'|'marry', a, b}` |
| `remember: x` / `forget: x` | `{type:'memory', key, remember:true/false}` |
| `clue` | `{type:'clue'}` |
| `chronicle: text` | `{type:'chronicle', text}` |
| `recruit` / `recruit with trait X` | `{type:'recruit', trait?:'x'}` |
| `gain part X` / `break random part` | `{type:'gainPart', part}` / `{type:'breakPart'}` |
| `time +2 months` / `weeks` | `{type:'time', weeks: 8}` (1 month = 4 weeks) |
| `→ combat: x` / `→ event: x` (`->` also accepted) | `{type:'goCombat'|'goEvent', id:'x'}` |

- [ ] **Step 1: Failing tests** — one test per table row asserting the exact object, plus:

```js
test('unknown phrase returns a readable error', () =>
  assert.match(parseEffect('dance a lot').error, /didn't understand/i));
test('crew has trait binds whoever has it', () => {
  const state = stateWith({ crew: [testCharacter({ id: 'k', traits: ['gambler'] })] });
  const r = evaluate(parseCondition('crew has trait Ex-Smuggler or Gambler'), { state, bindings: {} });
  assert.deepEqual(r, { ok: true, bindings: { crew: 'k' } });
});
test('does not remember X is true without the memory', () =>
  assert.equal(evaluate(parseCondition('does not remember debt_paid'), { state: newState(1), bindings: {} }).ok, true));
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement with one regex per table row over a normalized copy of the phrase, keeping the original text for names and chronicle.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: condition and effect language`.

---

### Task 4: Event parser

**Files:**
- Create: `js/content/lines.js`, `js/content/parse-event.js`
- Test: `tests/parse-event.test.js`, `tests/fixtures/old-debt.txt` (exactly the reference event below)

Reference event (also the tone reference):
```
# Old Debt
place: station
condition: crew has trait Ex-Smuggler or Gambler

A man with a bionic eye blocks the ramp.
"{crew}, long time no see. You still owe me 300 credits."

* Pay the debt
  - credits -300
  - {crew} loyalty +2
  - remember: debt_paid

* Pretend not to know him  [test: Charm 4]
  success: He hesitates, then walks off grumbling.
  failure: He draws a gun. → combat: thug

* Let {crew} handle it alone
  - {crew} gains trait "Resentful"
  - remember: debt_active
```

**Interfaces:**
- Consumes: `parseCondition`, `parseEffect`, `key`.
- Produces: `parseEvent(text, file) -> { event: Event|null, errors: [{file, line, message}] }`

```js
// Event
{ id /* key of file name */, title, place: ['station'] /* stop types, 'travel', 'desperate', 'clue' or 'any' */,
  conditions: [Condition], weight: 10, unique: false, text,
  options: [ { text, line, showIf: [Condition], test: null | { attribute, difficulty },
               effects: [Effect], success: { text, effects } | null, failure: { text, effects } | null } ] }
```

Grammar:
- `# Title` on the first non-empty line.
- Header `key: value` lines until the first blank line: `place` (comma-separated), `condition` (repeatable), `weight`, `unique: yes`.
- Body: free text until the first line starting with `*`.
- Option: `* Text  [test: Attribute N]` (brackets optional). Indented lines below: `if: condition`, `- effect`, `success: text [→ …]`, `failure: text [→ …]`; `- effect` lines indented deeper than `success:`/`failure:` belong to them. A trailing `→ x: y` on a text line becomes an effect.
- `//` starts a comment line. Tab = 2 spaces.
- Errors (exact messages tested): `"missing title (a line starting with #)"`, `'option "X" doesn\'t say what happens'` (no effects, no test, no result text), `"an option with a test needs both 'success:' and 'failure:'"`, `"unknown header: X"`, plus `parseCondition`/`parseEffect` errors with their line.

- [ ] **Step 1: Failing tests**

```js
test('parses Old Debt', () => {
  const { event, errors } = parseEvent(fixture('old-debt.txt'), 'old-debt.txt');
  assert.deepEqual(errors, []);
  assert.equal(event.title, 'Old Debt');
  assert.deepEqual(event.place, ['station']);
  assert.equal(event.options.length, 3);
  assert.deepEqual(event.options[1].test, { attribute: 'charm', difficulty: 4 });
  assert.deepEqual(event.options[1].failure.effects, [{ type: 'goCombat', id: 'thug' }]);
});
test('empty option reports its line', () => {
  const { errors } = parseEvent('# X\nplace: station\n\nText.\n\n* Run\n', 'x.txt');
  assert.deepEqual(errors[0], { file: 'x.txt', line: 6, message: 'option "Run" doesn\'t say what happens' });
});
test('mixed tabs and spaces parse the same as spaces', /* fixture with \t gives same event */);
test('an unreadable effect is an error but the rest still parses', /* event !== null, errors.length === 1 */);
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement (`lines.js`: `toLines(text) -> [{number, indent, content}]`).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: event parser`.

---

### Task 5: Sheets (traits, parts, places, enemies, names)

**Files:**
- Create: `js/content/parse-sheet.js`
- Test: `tests/parse-sheet.test.js`

**Interfaces:**
- Consumes: `key`.
- Produces: `parseSheet(text, file, kind: 'trait'|'part'|'place'|'enemy') -> { sheet, errors }` and `parseNames(text) -> string[]` (one per line, blanks and `//` skipped).

Common format: `# Name`, then `key: value` lines, then free description.
- **trait:** `bonus: combat +1 on shoot` (repeatable; `Attribute ±N [on action]`, actions: `shoot, repair, flee, negotiate, any`), `clashes: Coward` (relation −1/month while together), `likes: X` (+1/month), `inheritable: yes|no` (default yes), `birth chance: 10` (%).
  → `{ id, name, description, bonuses:[{attribute, value, action}], clashes:[], likes:[], inheritable, birthChance }`
- **part:** `slot: weapon|engine|shield|utility`, `effect: damage 3` / `shield +1` / `engine +1` / `berths +1` / `cargo +10`, `bonus: tech +2 on repair`, `risk: 15% internal damage on repair`, `price: 200`.
  → `{ id, name, description, slot, effects:[{field, value}], bonuses:[…], risk:{chance, when, result}|null, price }`
- **place:** `type: station`, `actions: trade, repair, recruit, rest, explore`, `names: Kessa Port, Glass Ring, …`.
- **enemy:** `hull: 6`, `damage: 2`, `shield: 0`, `intents: shoot, shoot, charge`, `reward: credits +150`, `negotiable: yes`.

- [ ] **Step 1: Failing tests** — one sample sheet per kind with the full expected object; error `"unknown slot: X (use weapon, engine, shield or utility)"`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: sheet parser`.

---

### Task 6: Loader, index and verifier

**Files:**
- Create: `js/content/loader.js`, `js/content/verifier.js`, `tools/build-index.js`, `tools/verify.js`
- Modify: `tools/server.js` (build the index on start)
- Test: `tests/verifier.test.js`

**Interfaces:**
- Produces:
  - `buildIndex(root) -> { events:[path], traits:[…], parts:[…], places:[…], enemies:[…], names:[…] }`, written to `content/index.json`.
  - `loadContent(readFile: (path) => Promise<string>, index) -> Promise<Content>`
    `Content = { events:{[id]:Event}, traits:{}, parts:{}, places:{}, enemies:{}, names:{people:[], ships:[]}, errors:[{file,line,message}], warnings:[…] }` — events with errors are **left out** of `events`.
  - `checkReferences(content) -> errors[]` — unknown trait, part, enemy, `→ event:` target, attribute; adds `did you mean "X"?` when Levenshtein distance to an existing name ≤ 2; warnings (not errors) for memories remembered but never checked and vice versa.
  - CLI `node tools/verify.js` prints `file:line — message` per error and ends with `All good! N events, N traits, …` (exit 0) or `N problem(s) found` (exit 1).

- [ ] **Step 1: Failing tests**

```js
test('a misspelled trait suggests the right name', async () => {
  const c = await loadContent(...fakeFiles({
    'traits/gambler.txt': '# Gambler\n',
    'events/x.txt': '# X\nplace: station\ncondition: crew has trait Gamblr\n\nT.\n\n* Ok\n  - credits +1\n' }));
  assert.match(c.errors[0].message, /trait "Gamblr" doesn't exist — did you mean "Gambler"\?/);
});
test('an event with errors is left out of the game', /* c.events.x === undefined */);
test('combat against a missing enemy is an error', /* … */);
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS; `node tools/verify.js` on an empty `content/` prints "All good! 0 events…".
- [ ] **Step 5:** Commit `feat: content loader and verifier`.

---

### Task 7: Characters, relations, ship and skill checks

**Files:**
- Create: `js/rules/characters.js`, `js/rules/relations.js`, `js/rules/ship.js`, `js/rules/checks.js`
- Test: `tests/characters.test.js`, `tests/ship.test.js`, `tests/checks.test.js`

**Interfaces:**
- Produces:
  - `createCharacter(random, content, { age, traits?, parents? }, date) -> Character` — attributes 1–5; 2–3 random traits if none given; name from `content.names.people`.
  - `ageOf(character, date) -> number`
  - `passTime(random, state, content, weeks) -> [string]` — advances `state.date`; per month: relation drift from `clashes`/`likes` between characters aboard; natural death risk per month `0` until 50, then `(age-50) * 0.0015`; vigor −1 every 10 years past 50; a `married` couple both aboard and aged 16–45 has 1.5%/month to have a child (`makeChild`, `whereabouts: 'ship'`, logged as `birth`).
  - `makeChild(random, content, parentA, parentB, date) -> Character` — each inheritable trait of each parent passes with 50%; plus one new trait rolled against `birthChance`; attributes = parents' average ±1, clamped 1–5.
  - `adjustRelation(state, a, b, delta)` (symmetric, clamped −10..10); `relationOf(state, a, b) -> number`.
  - `shipStats(ship, content) -> { damage, shield, engine, berths, cargo }` from non-broken slotted parts (base: damage 1, shield 0, engine 1, berths 3, cargo 10); `breakPart(random, ship) -> partName|null`; `repairHull(ship, amount)`; `installPart(ship, content, partId, slot)` (old part goes to `hold`; throws if the slot type doesn't match).
  - `rollCheck(random, state, content, { whoId, attribute, difficulty, action }) -> { success, total, roll, chance, modifiers: [{ source: 'Kara (Gunner)', value: 1 }] }` — total = attribute + matching trait and part bonuses + roll `int(-2, 2)`; wounded −2; success if total ≥ difficulty. `predictChance(state, content, {…}) -> number` gives the same `chance` without rolling (5 equally likely rolls).

- [ ] **Step 1: Failing tests**

```js
test('modifiers are named', () => {
  const r = rollCheck(fixedRandom(0), stateWithKaraGunner(), testContent(), { whoId: 'kara', attribute: 'combat', difficulty: 4, action: 'shoot' });
  assert.deepEqual(r.modifiers, [{ source: 'Kara (Gunner)', value: 1 }]);
});
test('chance of 3 vs 4 is 40%', /* attribute 3, no bonus → needs roll ≥ +1 → 2/5 */);
test('children only inherit inheritable traits', /* trait with inheritable:false never appears in 200 children */);
test('nobody dies of old age before 50', /* 1000 months at age 30 → alive */);
test('clashing traits sour relations over time', /* Reckless + Coward aboard, 3 months → relation -3 */);
test('broken parts do not count in shipStats', /* … */);
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: characters, relations, ship and checks`.

---

### Task 8: World generation and new dynasty

**Files:**
- Create: `js/rules/world.js`
- Test: `tests/world.test.js`

**Interfaces:**
- Produces:
  - `generateWorld(random, content, { stops: 15, clues: 3 }) -> World` with `Stop = { id, name, type, x, y /* 0–100, used for distance only */, links:[id], visited:false, ruledOut:false }` and `Clue = { index, stopId, found:false }`. Connected network (nearest-neighbor spanning tree + 1–2 extra links per stop); treasure at the farthest of 3 random candidates from the start; each clue at a different stop, never the treasure's. Finding clue `i` marks `ruledOut` on every stop outside a shrinking radius around the treasure (60 → 35 → 15).
  - `revealClue(state) -> string` — marks the next unfound clue found, updates `ruledOut`, returns a hint line ("The trail points toward the …").
  - `newDynasty(seed, content, name) -> State` — world, pilot aged 20–25, 1 crew member, starting ship with 2 common parts, resources `{ credits: 300, fuel: 6, supplies: 10, spares: 3, cargo: 0 }`, date year 3100 month 1.

- [ ] **Step 1: Failing tests** — same seed → identical world; every stop reachable from start; 3 clues on distinct stops, none on the treasure; after all 3 clues at most 3 stops are not `ruledOut` and the treasure is one of them; `newDynasty` survives `save`/`load` unchanged.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: world generation and new dynasty`.

---

### Task 9: Event engine, travel and place actions

**Files:**
- Create: `js/rules/events.js`, `js/rules/travel.js`
- Test: `tests/events.test.js`, `tests/travel.test.js`

**Interfaces:**
- Consumes: Tasks 2–8.
- Produces:
  - `pickEvent(random, state, content, context: stopType|'travel'|'desperate'|'clue') -> { event, bindings } | null` — eligible = place matches or `any`, all conditions ok, not a seen `unique`; weighted by `weight / (1 + timesSeen)`.
  - `fillText(text, state, bindings) -> string` — replaces `{pilot}`, `{crew}`, `{target}`, `{place}`.
  - `visibleOptions(event, state, bindings) -> [index]`
  - `chooseOption(random, state, content, { event, bindings }, index) -> { text, check: CheckResult|null, applied: [string /* "−300 credits", "Kara: loyalty +2" */], next: null | { type:'combat'|'event', id } }` — applies effects to `state`; `chronicle:` and deaths go into `lifeLog`; `clue` calls `revealClue`.
  - `destinations(state, content) -> [{ stopId, fuel, months }]` — linked stops; fuel = 1 per 25 distance units (min 1), reduced by 1 per engine above 1 (min 1); months = fuel.
  - `travel(random, state, content, stopId) -> { travelEvent: {event,bindings}|null }` — spends fuel and `supplies = months × (1 + crew size)` (min 0), `passTime`, marks visited, 35% chance of a travel event.
  - `placeActions(state, content) -> ['trade'|'repair'|'recruit'|'rest'|'explore'|'investigate']` — from the place sheet; `investigate` only if the stop holds an unfound clue.
  - `doAction(random, state, content, action, args?) -> result` — each costs 1 week (`passTime`). `trade`: buy/sell parts (sheet price, sell at 50%), fuel 20 cr, supplies 10 cr; `repair`: 1 spare → +2 hull, or fix one broken part; `recruit`: offer 2 `createCharacter` candidates at 100 credits each, up to `berths`; `rest`: +1 mood, wounded heal with 50%; `explore`: `pickEvent` with the stop type; `investigate`: `pickEvent(…, 'clue')`, or if none a built-in clue event that just applies `clue`.
  - `inTrouble(state, content) -> boolean` — no affordable destination, or supplies ≤ 0. When true the UI calls `pickEvent(…, 'desperate')`; if that is `null`, `defaultRescue(state)`: +2 fuel, +3 supplies, credits halved (rounded down), chronicle "Was towed to safety by strangers."

- [ ] **Step 1: Failing tests**

```js
test('Old Debt only appears with an Ex-Smuggler or Gambler aboard', /* … */);
test('{crew} becomes the name of whoever met the condition', /* … */);
test('paying the debt removes 300 credits and stores the memory', /* applied includes "−300 credits"; state.memories.debt_paid exists */);
test('failing the test leads to combat with the thug', /* next = {type:'combat', id:'thug'} */);
test('out of fuel with no desperate event, the default rescue saves the player', () => {
  const st = testState({ resources: { fuel: 0, supplies: 0, credits: 100 } });
  assert.equal(inTrouble(st, contentWithoutDesperate), true);
  defaultRescue(st);
  assert.equal(inTrouble(st, contentWithoutDesperate), false);
  assert.equal(st.resources.credits, 50);
});
test('travel advances time and consumes supplies', /* … */);
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: event engine, travel and place actions`.

---

### Task 10: Turn-based combat

**Files:**
- Create: `js/rules/combat.js`
- Test: `tests/combat.test.js`

**Interfaces:**
- Produces:
  - `startCombat(enemyId, content) -> Combat = { enemy, hull, shield, turn: 0, intent: { type, value }, log: [] }`
  - `combatActions(state, content, combat) -> [{ id: 'shoot'|'repair'|'flee'|'negotiate', attribute, difficulty, available, reason? }]` — `negotiate` only if the enemy is `negotiable` **or** someone aboard has a trait bonus `on negotiate`.
  - `combatTurn(random, state, content, combat, { action, whoId }) -> { check, lines:[string], end: null|'victory'|'escaped'|'deal'|'defeat' }` — player acts (shoot: combat vs 3, damage = `shipStats.damage` minus enemy shield; repair: tech vs 3, +2 hull; flee: piloting vs `3 + turn`; negotiate: charm vs 5), then the enemy performs the **shown** intent and draws the next from `intents`. Hull damage past the shield: 25% to wound someone aboard, 15% to break a part. Ship hull ≤ 0 → `defeat`: `state.ship = null`, everyone with `whereabouts: 'ship'` (pilot included) dies, cause "went down with the ship". Victory applies `reward`.

- [ ] **Step 1: Failing tests** — enemy intent is visible before the player acts; victory at enemy hull 0 applies the reward; defeat sets `ship` to `null` and kills those aboard but not those at a stop; wound sets `wounded: true`; unavailable negotiate has a readable `reason`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: turn-based combat`.

---

### Task 11: End of life, chronicle and inheritance

**Files:**
- Create: `js/rules/inheritance.js`
- Test: `tests/inheritance.test.js`

**Interfaces:**
- Produces:
  - `lifeOver(state) -> boolean` (pilot dead).
  - `writeChronicle(state) -> string` — "Name, N years old." + up to 5 `lifeLog` entries (chronicle and death/birth first) + cause of death + "N clue(s) from the treasure" or "found the treasure".
  - `possibleHeirs(state) -> [{ id, kind: 'child'|'crew', minor: boolean }]` — living children of any age; living crew with loyalty ≥ 5.
  - `passInheritance(random, state, content, heirId)` — applies the inheritance rules from Global Constraints; appends the chronicle to `dynasty.chronicles`; `generation + 1`; `lifeLog = []`; heir becomes `pilotId` and leaves `crew`; if `ship === null`, a battered ship (hull 5/8, 1 part); a minor heir gets −1 to all attributes until 16 and the most loyal crew member becomes regent (memory `regency`); crew with relation < 3 to the heir leave (`whereabouts` = current stop).
  - `endDynasty(state, reason: 'no_heir'|'treasure')` — `dynasty.ended = true` plus a final chronicle.

- [ ] **Step 1: Failing tests** — childless pilot with dead crew → `possibleHeirs` empty and `endDynasty(…, 'no_heir')` writes a final chronicle; inheritance keeps clues and memories and passes 25% of credits rounded down; destroyed ship → heir gets the battered ship; an 8-year-old child is `minor: true`; the chronicle mentions the cause of death.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: end of life, chronicle and inheritance`.

---

### Task 12: Game UI (text-based)

**Files:**
- Create: `js/ui/dom.js` (`el(tag, attrs, ...children)`, `art(path, label)` with placeholder), `js/ui/router.js` (`show(type, data)` stores `state.screen`, saves, re-renders), `js/ui/screen-title.js`, `screen-place.js`, `screen-travel.js`, `screen-event.js`, `screen-combat.js`, `screen-crew.js`, `screen-ship.js`, `screen-end-of-life.js`, `screen-dynasty.js`, `js/ui/audio.js`
- Modify: `js/main.js`, `style.css`

**Interfaces:**
- Consumes: Tasks 2–11. The UI never mutates state directly, only through `js/rules/`.
- Produces: `startGame(content, storage)`.

Layout (text + buttons; art in fixed boxes):
```
┌ Year 3104, month 7 ─ Credits 420 · Fuel 4 · Supplies 9 · Spares 2 · Hull 6/8 ┐
│ [place art 128×128]   GLASS RING STATION                                     │
│                       Trade · Repair · Recruit · Explore · Investigate ·    │
│                       Depart                                                │
├ Crew: Lia (pilot, 34) · Kara (41, wounded) · Bo (29) ───────────────────────┤
│ Clues: ●●○   [Ship] [Crew] [Dynasty]                                        │
└─────────────────────────────────────────────────────────────────────────────┘
```
- **Travel:** list of destinations with name, type, fuel, months; ruled-out stops greyed and labelled "ruled out".
- **Event:** art, text, options; tested options show "Charm 4 · 60%" and list the modifiers under the button; the result shows which cards kicked in and the `applied` list.
- **Combat:** both hulls/shields, enemy intent, actions with a "who" selector and chance.
- **Crew:** each character with age, attributes, traits, relations, bonds.
- **Ship:** slots, hold, install/swap parts.
- **End of life:** chronicle and heir choice (or final chronicle).
- **Dynasty:** generations as an indented list with chronicles.
- **Title:** New dynasty (asks for a family name), Continue, Import save, Export save.
- `audio.js`: `play(context: 'travel'|'place'|'combat'|'death')` loads `audio/<context>.mp3` if present; starts only after the first click.

- [ ] **Step 1:** Implement the screens, one per file.
- [ ] **Step 2:** `node tools/server.js` and play by hand: new dynasty → explore → event → travel → combat → reload page (resumes on the same screen) → die (set age via console) → choose heir.
- [ ] **Step 3:** Commit `feat: text-based game UI`.

---

### Task 13: Author screen and smoke test

**Files:**
- Create: `js/ui/screen-author.js`, `tests/smoke.mjs`
- Modify: `js/main.js` (`?author` in the URL opens the author screen)

**Interfaces:**
- Consumes: `loadContent`, `checkReferences`, `chooseOption`, `createCharacter`.
- Produces: screen with (1) verifier errors and warnings; (2) event list with a "Try it" button; (3) try = build a test state (or copy the current one), let the author set traits, age, resources and memories, bind `{crew}` manually, then open the normal event screen; never touches the real save (uses memory storage).

- [ ] **Step 1: Smoke test** `tests/smoke.mjs` (Playwright, server on a random port): open `/`, click "New dynasty", enter a name, see a stop name; open `/?author` and see ≥ 1 event; with an empty `art/`, an element `.placeholder` shows the expected path; no console errors.
- [ ] **Step 2:** `node tests/smoke.mjs` → FAIL (author screen missing).
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `node tests/smoke.mjs` → PASS.
- [ ] **Step 5:** Commit `feat: author screen and smoke test`.

---

### Task 14: Starter content

**Files:**
- Create: `content/traits/*.txt` (15), `content/parts/*.txt` (12), `content/places/*.txt` (6 types: planet, moon, station, merchant_ship, ruin, asteroids), `content/enemies/*.txt` (4, including `thug`), `content/names/people.txt` (≥ 80), `content/names/ships.txt` (≥ 30), `content/events/**/*.txt` (20)

20 events: `old-debt.txt` (the reference), 3 travel, 3 desperate, 3 clue (`place: clue`), 3 relationship (romance, quarrel, mentor), 1 marriage, 1 recruitment, 1 illness/old age, 4 assorted places. Traits include Ex-Smuggler, Gambler, Gunner, Obsessive, Reckless, Coward, Resentful, Battle Scar. Parts include Old Cannon and Unstable Reactor.

- [ ] **Step 1:** Write the content.
- [ ] **Step 2:** `node tools/verify.js` → "All good!".
- [ ] **Step 3:** Balance test `tests/simulation.test.js`: 50 dynasties with random choices for 200 actions each; no exceptions; state stays valid; at least one clue found in ≥ 30% of them. `npm test` → PASS.
- [ ] **Step 4:** Commit `feat: starter content`.

---

### Task 15: "write-event" skill and author guide

**Files:**
- Create: `.claude/skills/write-event/SKILL.md`, `.claude/skills/write-event/format.md` (full reference: headers, the condition and effect tables from Task 3, sheet formats from Task 5, 3 examples), `README.md`

**SKILL.md** — `name: write-event`; description triggers on "write/create/turn this into an event", "new trait", "new part", "review event X", in English or Portuguese. Steps:
1. Read `format.md` and list existing traits, parts, enemies and memories under `content/`.
2. Convert the author's free description (often in Portuguese, e.g. "Nome do evento - Divida antiga / estação espacial / ativa quando…") into the English format, translating the prose naturally and keeping the author's tone.
3. **Ask before inventing** open values ("X credits"), test difficulty, unknown traits (create new or use a close one?) and who `{crew}` is; propose a default in each question.
4. Save to `content/events/<theme>/<id>.txt`, run `node tools/verify.js`, fix until "All good!".
5. Offer to create any new sheet (trait, part, enemy) the event mentions.
6. Show the final file and suggest trying it at `?author`.

**README.md** (plain English for a non-programmer): what the game is; how to play online; how to edit an event directly on github.com; how to ask Claude ("write this event: …"); where art and music go and the expected file names/sizes; what to do when GitHub says verification failed.

- [ ] **Step 1:** Write the three files.
- [ ] **Step 2:** Try the skill with the author's original Portuguese description from the conversation and check it asks for the value of X and produces a file that passes the verifier and matches `old-debt.txt` in substance.
- [ ] **Step 3:** Commit `feat: write-event skill and author guide`.

---

### Task 16: Publish to GitHub Pages

**Files:**
- Create: `.github/workflows/publish.yml`

**Workflow:** on `push` to `main`: `actions/checkout`, `actions/setup-node` (22), `npm test`, `node tools/verify.js`, `node tools/build-index.js`, `actions/upload-pages-artifact` (a copy of the site without `tests/`, `docs/`, `.claude/`), `actions/deploy-pages`. A verifier failure stops publishing and the readable messages appear in the Actions tab.

- [ ] **Step 1:** Write the workflow.
- [ ] **Step 2:** With the author: create the repo on their account, push (`git push -u origin main`), enable Pages with source "GitHub Actions".
- [ ] **Step 3:** Confirm the run passed and `https://<user>.github.io/<repo>/` opens the game.
- [ ] **Step 4:** Commit `ci: publish to GitHub Pages`.
