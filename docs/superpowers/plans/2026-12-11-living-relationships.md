# Living Relationships Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the crew a living cast: the player clicks crew members at stops to run authored interaction events, relations have named bands, promises can be kept or broken, and the game itself triggers theft, desertion, fights and romance from bad or good relations, with 4 attributes and a single relation number (no loyalty).

**Architecture:** Pure rules in `js/rules/` (new `bands.js`, `interactions.js`, `promises.js`, `happenings.js`), the existing condition/effect language extended in `js/content/`, a save migration in `js/core/state.js`, and thin UI changes (clickable crew line, crew screen, a new `happening` screen, one redirect in the router). Story text lives in `content/events/**` under new `place:` values; the code only holds short fallback lines.

**Tech Stack:** Plain JavaScript ES modules, no build, no dependencies. Node 22 `node:test` for tests, Playwright (pre-installed) for the smoke test.

**Spec:** `docs/superpowers/specs/2026-12-11-living-relationships-design.md` (Portuguese). Read it alongside this plan.

## Global Constraints

- All game text, content keywords, code, comments and fallback lines are in English.
- No new dependencies. Logic in `js/rules` / `js/content` stays DOM-free and tested.
- Attributes are exactly `piloting`, `toughness`, `tech`, `charm`, values 1–5.
- Relation stays one symmetric number per pair, −10..+10 (`adjustRelation` already clamps).
- Bands: hates ≤ −7 · dislikes ≤ −3 · neutral −2..+2 · friends ≥ +3 · close ≥ +6 · devoted ≥ +8 (positive/negative bands mean "at least"/"at most"; `neutral` is exact).
- Symbols: ♥ devoted/close, ☺ friends, · neutral, ☹ dislikes, ✖ hates.
- Interaction: one attempt per crew member per stop, costs 2 days (week = 7 days), availability `0.6 + 0.04 × relation(crew, pilot) + 0.03 × (mood − 5)` clamped to [0.15, 0.95].
- Happenings, monthly: theft 5% (crew hates pilot), fight 8% (two crew who hate each other), romance 5% (two adult crew ≥ close, neither with a living partner, not relatives); desertion 15% per arrival at a stop (crew dislikes pilot). At most one monthly happening per month.
- Under-16s never steal, desert, fight or get automatic romance. Traits with `loyal: yes` never steal, desert, leave at inheritance. The captain's family gets no protection.
- Old saves must load: `state.version` stays `1`; migration is idempotent.
- Every new content mistake gets a verifier message that teaches the right form.
- Tests: `npm test` (`node --test "tests/**/*.test.js"`), `node tools/verify.js`, `node tests/smoke.mjs`.

## Review Focus

1. **An old save (6 attributes, `loyalty`, no `date.day`, no `queue`) is loaded or imported** → it opens at its stop with no `NaN` chances and no crash. Test in Task 1 and Task 2 (`migrateState`).
2. **A queued happening whose people died, left, or whose captain changed before it is shown** → it is silently dropped, the next one (or the stop) shows. Test in Task 6.
3. **A child is clicked and only adult interactions exist** → the child never gets an adult event; the fallback line shows. Test in Task 4.
4. **An interaction crosses into a new month** → supplies are eaten and the monthly tick runs exactly once. Test in Task 4.
5. **The captain dies during the monthly tick of an interaction or of travel** → the end-of-life screen wins over any queued happening. Test in Task 6 (`screenAfter`).

---

### Task 1: Four attributes

**Files:**
- Modify: `js/content/effects.js`, `js/content/parse-event.js`, `js/content/parse-sheet.js`, `js/rules/combat.js:32`, `js/rules/characters.js:99-104`, `js/core/state.js`, `js/main.js`
- Modify content: `content/traits/{battle-scar,coward,gunner,hothead,iron-gut,reckless,stargazer}.txt`, `content/parts/pulse-lance.txt`, and every event using `Combat`/`Vigor`/`Science` in a test tag (`grep -rln "Combat\|Vigor\|Science" content`)
- Modify: `.claude/skills/write-event/format.md`, `README.md` (attribute list)
- Test: `tests/effects.test.js`, `tests/parse-event.test.js`, `tests/parse-sheet.test.js`, `tests/state.test.js`; update `tests/helpers.js`, `tests/checks.test.js`, `tests/combat.test.js`

**Interfaces:**
- Produces: `ATTRIBUTES = ['piloting', 'toughness', 'tech', 'charm']` and `OLD_ATTRIBUTES = { combat: 'toughness', vigor: 'toughness', science: 'tech' }` in `effects.js`; `attributeError(word): string` in `effects.js` (shared by both parsers); `migrateState(state): state` in `state.js` (extended by later tasks).

- [ ] **Step 1: Write the failing tests**

```js
// parse-event.test.js
test('old attribute names are refused with the new name', () => {
  const { errors } = parseEvent('# T\n\nx\n\n* Hit him [test: Combat 3]\n  success: ok\n  failure: no\n', 't.txt');
  assert.match(errors[0].message, /unknown attribute "Combat" — use toughness/);
});
// parse-sheet.test.js
test('a trait bonus with science suggests tech', () => {
  const { errors } = parseSheet('# Nerd\nbonus: science +1\n', 'n.txt', 'trait');
  assert.match(errors[0].message, /use tech/);
});
// state.test.js
test('migrateState merges six attributes into four, keeping the best', () => {
  const st = testState();
  const p = st.characters[st.pilotId];
  p.attributes = { piloting: 2, combat: 1, vigor: 4, tech: 3, science: 5, charm: 2 };
  migrateState(st);
  assert.deepEqual(p.attributes, { piloting: 2, toughness: 4, tech: 5, charm: 2 });
  migrateState(st); // idempotent
  assert.deepEqual(p.attributes, { piloting: 2, toughness: 4, tech: 5, charm: 2 });
});
```
Also change `testCharacter` in helpers to `{ piloting: 3, toughness: 3, tech: 3, charm: 3 }` and replace `combat` with `toughness` in `checks.test.js`, `combat.test.js`, `parse-sheet.test.js`.

- [ ] **Step 2: Run** `npm test` — Expected: the three new tests FAIL.

- [ ] **Step 3: Implement**
  - `effects.js`: new `ATTRIBUTES`, `OLD_ATTRIBUTES`, `attributeError(word)` → `unknown attribute "${word}" — use ${OLD_ATTRIBUTES[key(word)]}` when it is an old name, else `unknown attribute "${word}" (use piloting, toughness, tech, charm)`. Use it in `parse-event.js` (test tag) and `parse-sheet.js` (`parseBonus`).
  - `combat.js`: shoot uses `toughness`.
  - `characters.js` aging: `toughness` instead of `vigor`.
  - `state.js`: `migrateState` — for every character (and every `stop.recruits` person) with an old key: `toughness = max(combat, vigor)`, `tech = max(tech, science)`, delete old keys. Call it in `importSave` (before `pruneReferences`) and in `main.js` `startGame` after `load`.
  - Convert content: `combat`/`vigor` → `toughness`, `science` → `tech` (sheets lowercase, test tags capitalised: `[test: Toughness 3]`).
  - `format.md`/`README.md`: attribute list and examples.

- [ ] **Step 4: Run** `npm test && node tools/verify.js` — Expected: all pass, "All good!".

- [ ] **Step 5: Commit** `git commit -am "feat: four attributes (toughness, tech merge) with save migration"`

---

### Task 2: One relation number and the Loyal trait

**Files:**
- Modify: `js/content/effects.js`, `js/content/parse-sheet.js`, `js/content/conditions.js`, `js/rules/characters.js`, `js/rules/world.js:107`, `js/rules/inheritance.js`, `js/core/state.js`, `js/ui/screen-crew.js:19`
- Create: `content/traits/loyal.txt`
- Modify content: `loyalty` effects in `content/events/{ruin/the-trap,desperate/hunger,crew/the-quarrel,crew/the-cough,crew/the-proposal,station/old-debt}.txt` and `tests/fixtures/old-debt.txt`
- Test: `tests/effects.test.js`, `tests/inheritance.test.js`, `tests/conditions.test.js`, `tests/state.test.js`, `tests/events.test.js:31`

**Interfaces:**
- Consumes: `migrateState` (Task 1).
- Produces: `isLoyal(content, character): boolean` exported from `js/rules/relations.js` (true if any of its trait sheets has `loyal: true`); trait sheet field `loyal` (default `false`); condition `{ type: 'loyal' }` from `crew is loyal`.

- [ ] **Step 1: Write the failing tests**

```js
// effects.test.js
test('loyalty is gone and the error says what to write instead', () => {
  assert.match(parseEffect('{crew} loyalty +2').error, /loyalty is gone — write relation \{crew\} \{pilot\} \+2/);
});
// inheritance.test.js (replace the three loyalty tests)
test('crew who are at least friends with the captain can inherit', () => {
  const st = testState(); const mate = st.crew[0];
  adjustRelation(st, mate, st.pilotId, 3); kill(st, st.pilotId, 'died');
  assert.ok(possibleHeirs(st).some((h) => h.id === mate));
  adjustRelation(st, mate, st.pilotId, -1);
  assert.ok(!possibleHeirs(st).some((h) => h.id === mate));
});
test('crew who dislike the new captain leave, unless they are Loyal', () => {
  // heir = mate (relation +5 with pilot); grump and stoic both at −3 with heir; stoic has trait loyal
  // after passInheritance(worldContentWithLoyal): grump.whereabouts === st.location, stoic stays in st.crew
});
test('the regent of a minor heir is the adult who likes the heir most', () => { /* two adults, relations +1 and +6 → memories.regency.about is the +6 one */ });
// conditions.test.js
test('crew is loyal binds someone with a loyal trait', () => { /* parseCondition('crew is loyal') → {type:'loyal'}; evaluate binds Kara when she has trait loyal */ });
// state.test.js
test('migrateState turns loyalty into relation with the captain and deletes it', () => {
  // mate.loyalty = 9, relation 0 → relation becomes 4; second mate loyalty 2, relation 3 → stays 3; no character keeps `loyalty`
});
```
Add `loyal: { id: 'loyal', name: 'Loyal', bonuses: [], clashes: [], likes: [], loyal: true, inheritable: true, birthChance: 10 }` to a content object in the tests that need it. In `events.test.js:31` expect `'Kara & …: relation +2'` style line from the converted fixture (`relation {crew} {pilot} +2`).

- [ ] **Step 2: Run** `npm test` — Expected: new tests FAIL.

- [ ] **Step 3: Implement**
  - `effects.js`: `STATS = ['mood', ...ATTRIBUTES]`; a rule before the generic one matching `^{who} loyalty ([+-]\d+)$` returning `{ error: 'loyalty is gone — write relation {crew} {pilot} +2' }` with the author's own who and number substituted.
  - `parse-sheet.js`: trait key `loyal` (yes/no) → `sheet.loyal`, default `false`.
  - `conditions.js`: `crew is loyal` → `{ type: 'loyal' }`; evaluate like `crewTrait` but testing `isLoyal`. `evaluate` needs content: pass it as `{ state, bindings, random, content }` from `events.js` `eligible`/`visibleOptions` (add the parameter to `visibleOptions(event, state, bindings, content)` and its callers in `screen-event.js`, `simulation.test.js`).
  - `characters.js`/`world.js`: drop every `loyalty` field.
  - `inheritance.js`: heir if `relationOf(state, id, pilotId) >= 3`; leaves if `relationOf(state, id, heirId) <= -3 && !isLoyal(content, c)`; regent = adult with highest `relationOf(state, id, heirId)`; remove `heir.loyalty = 10`.
  - `migrateState`: for each crew member with `loyalty`, set relation with the captain to `max(current, loyalty − 5)`; delete `loyalty` from every character and recruit.
  - `screen-crew.js`: remove the loyalty text (Task 7 adds bands).
  - Content: `{crew} loyalty ±N` → `relation {crew} {pilot} ±N` (same for `{target}`); create `content/traits/loyal.txt`:
    ```
    # Loyal
    loyal: yes
    birth chance: 8

    Gave their word once. Still keeping it, through gritted teeth if need be.
    ```

- [ ] **Step 4: Run** `npm test && node tools/verify.js` — Expected: all pass.

- [ ] **Step 5: Commit** `git commit -am "feat: single relation number, Loyal trait, loyalty migration"`

---

### Task 3: Relation bands and person conditions

**Files:**
- Create: `js/rules/bands.js`
- Modify: `js/content/conditions.js`, `js/content/effects.js`, `js/rules/events.js`
- Test: `tests/bands.test.js` (new), `tests/conditions.test.js`, `tests/effects.test.js`, `tests/events.test.js`

**Interfaces:**
- Produces:
  - `bandOf(value: number): 'hates'|'dislikes'|'neutral'|'friends'|'close'|'devoted'` (exact band, for display)
  - `inBand(value: number, band: string): boolean` ("at least"/"at most" semantics; neutral exact)
  - `BAND_SYMBOL = { devoted: '♥', close: '♥', friends: '☺', neutral: '·', dislikes: '☹', hates: '✖' }`
  - Conditions: `{ type: 'band', a, b, band }`, `{ type: 'relation', a, b, op, value }`, `{ type: 'age', who, op, value }` (who now `pilot|crew|target`), where `a`/`b`/`who` ∈ `pilot|crew|target`
  - `eligible(random, state, content, event, context, initial = {})` and `pickEvent(random, state, content, context, initial = {})` — `initial` pre-binds `{crew}`/`{target}`
  - `STOP_CONTEXTS` gains `crew`, `busy`, `theft`, `desertion`, `fight`, `romance` (so `place: any` never matches them)

- [ ] **Step 1: Write the failing tests**

```js
// bands.test.js
test('bands by value', () => {
  assert.deepEqual([-10, -7, -6, -3, -2, 2, 3, 5, 6, 7, 8, 10].map(bandOf),
    ['hates', 'hates', 'dislikes', 'dislikes', 'neutral', 'neutral', 'friends', 'friends', 'close', 'close', 'devoted', 'devoted']);
});
test('positive bands mean at least, negative at most, neutral exact', () => {
  assert.ok(inBand(9, 'friends')); assert.ok(!inBand(2, 'friends'));
  assert.ok(inBand(-8, 'dislikes')); assert.ok(!inBand(-2, 'dislikes'));
  assert.ok(inBand(0, 'neutral')); assert.ok(!inBand(3, 'neutral'));
});
// conditions.test.js
test('relation phrases parse', () => {
  assert.deepEqual(parseCondition('crew is devoted to pilot'), { type: 'band', a: 'crew', b: 'pilot', band: 'devoted' });
  assert.deepEqual(parseCondition('crew hates target'), { type: 'band', a: 'crew', b: 'target', band: 'hates' });
  assert.deepEqual(parseCondition('relation crew pilot >= 5'), { type: 'relation', a: 'crew', b: 'pilot', op: '>=', value: 5 });
  assert.deepEqual(parseCondition('crew age < 16'), { type: 'age', who: 'crew', op: '<', value: 16 });
});
test('an unbound crew or target is chosen among people who satisfy the condition', () => {
  // Kara +8 with pilot, Bo 0: 'crew is devoted to pilot' binds crew = Kara; with Kara pre-bound as crew,
  // 'crew is friends with target' binds target = Bo only if Kara–Bo ≥ 3, otherwise fails
});
test('pilot age keeps working', () => { assert.deepEqual(parseCondition('pilot age > 50'), { type: 'age', who: 'pilot', op: '>', value: 50 }); });
// effects.test.js
test('relation accepts names without braces', () => {
  assert.deepEqual(parseEffect('relation pilot crew +2'), { type: 'relation', a: 'pilot', b: 'crew', delta: 2 });
});
// events.test.js
test('pickEvent with an initial crew only offers events that fit that person', () => { /* place: crew event with 'crew has trait Gambler'; pickEvent(..., 'crew', { crew: kara }) returns it when Kara is a Gambler, null when not */ });
test('place: any never appears as a crew interaction', () => { /* an any-event is not picked for context 'crew' */ });
```

- [ ] **Step 2: Run** `npm test` — Expected: new tests FAIL.

- [ ] **Step 3: Implement**
  - `bands.js` as in Interfaces.
  - `conditions.js`: band rule `^(pilot|crew|target) (is devoted to|is close to|is friends with|is neutral to|dislikes|hates) (pilot|crew|target)$`; numeric relation rule; generalise the age rule to `(pilot|crew|target) age OP N`. In `evaluate`, a role (`crew`/`target`) not yet in `bindings` is bound by trying aboard crew (shuffled when `random` is given), skipping people already bound to the other role, and keeping the first who satisfies the condition. A bound role is just checked. `pilot` is always `state.pilotId`.
  - `effects.js`: `WHO` accepts `pilot|crew|target` with or without braces in the `relation`, `romance`, `marry` rules only.
  - `events.js`: `initial` parameter threaded through `eligible` → condition loop starts from `{ ...initial }`; `STOP_CONTEXTS` extended.

- [ ] **Step 4: Run** `npm test` — Expected: all pass.

- [ ] **Step 5: Commit** `git commit -am "feat: relation bands, person conditions and pre-bound event picking"`

---

### Task 4: Days on the calendar and crew interactions

**Files:**
- Create: `js/rules/interactions.js`
- Modify: `js/rules/travel.js` (`spendWeek` → `spendDays`, reset `state.talked` on arrival), `js/core/state.js` (`newState`: `date.day: 0`, `talked: []`; `migrateState` fills them)
- Test: `tests/interactions.test.js` (new), `tests/travel.test.js`

**Interfaces:**
- Consumes: `pickEvent(..., initial)` and `STOP_CONTEXTS` (Task 3), `relationOf`.
- Produces:
  - `spendDays(random, state, content, days): string[]` exported from `travel.js` (adds to `date.day`, every 7 days calls `passTime(…, 1)`, eats when the month turns, exactly like `spendWeek` did; `spendWeek` becomes `spendDays(…, 7)`)
  - `availability(state, id): number`
  - `canTalk(state, id): boolean` — alive, aboard, not the pilot, not in `state.talked`
  - `talk(random, state, content, id): { accepted: boolean, event: {event, bindings} | null, text: string, messages: string[] }`
  - Fallback lines: refusal `"${first} waves you off. Not now."`; accepted with no event `"You and ${first} talk for a while. Nothing much is said, but it was nice."` (no effects)

- [ ] **Step 1: Write the failing tests**

```js
test('availability follows relation and mood, clamped', () => {
  // relation 0 mood 5 → 0.6; relation 10 mood 10 → 0.95; relation −10 mood 0 → 0.15
});
test('one attempt per crew member per stop, reset on arrival', () => {
  // talk() → canTalk false; travel to a neighbour → canTalk true again
});
test('a talk costs 2 days, refused or not', () => { /* date.day 0 → 2; with day 6 → next week, day 1 */ });
test('refusal shows a busy event for that person, or the fallback line', () => {
  // fixedRandom(0, false) makes chance() false = refusal; with a place: busy event → event.bindings.crew === id; without → text matches /waves you off/
});
test('accepted talk picks a place: crew event bound to the clicked person', () => { /* chance() true */ });
test('a child never gets an interaction that does not ask for crew age', () => {
  // only a generic place: crew event (no age condition) exists; clicked person is 12 → event null, fallback text
  // an event with 'condition: crew age < 16' is offered to the 12-year-old
});
test('a talk that crosses the month eats supplies and runs the month once', () => {
  // date {month 1, week 3, day 6}, supplies 10, 2 aboard → after talk: month 2, supplies 8
});
```

- [ ] **Step 2: Run** `npm test` — Expected: new tests FAIL.

- [ ] **Step 3: Implement** `interactions.js` and `spendDays`. `talk` order: push id to `state.talked`; `messages = spendDays(…, 2)`; if the pilot died, return `{ accepted: false, event: null, text: '', messages }`; roll `random.chance(availability)`; pick `busy` or `crew` event with `{ crew: id }`. Minor rule: when the person is under 16, discard a picked `crew` event unless one of its conditions is `{ type: 'age', who: 'crew' }` — implement by filtering in a local loop over `eligible` rather than `pickEvent` if simpler, keeping the same weighting and `eventsSeen` bookkeeping.

- [ ] **Step 4: Run** `npm test` — Expected: all pass.

- [ ] **Step 5: Commit** `git commit -am "feat: talk to crew at stops, calendar days"`

---

### Task 5: Promises

**Files:**
- Create: `js/rules/promises.js`
- Modify: `js/content/effects.js`, `js/content/conditions.js`, `js/content/parse-event.js` (`refsOf`), `js/content/verifier.js`, `js/rules/events.js` (`applyEffect`), `js/rules/characters.js` (`monthTick` calls `checkPromises`), `js/core/state.js` (`migrateState`: `promises: {}`, `brokenPromises: []` on characters)
- Test: `tests/promises.test.js` (new), `tests/effects.test.js`, `tests/conditions.test.js`, `tests/verifier.test.js`

**Interfaces:**
- Produces:
  - Effects `{ type: 'promise', key, months }` from `promise: see_homeworld within 6 months`; `{ type: 'keepPromise', key }` from `keep promise: see_homeworld` (both act on `{crew}`)
  - Conditions `{ type: 'promised', key }` from `promised X` (binds/checks `crew`); `{ type: 'brokePromise', key }` from `crew broke promise X`
  - Character fields `promises: { [key]: { due: { year, month } } }`, `brokenPromises: string[]`
  - `checkPromises(state): string[]` (messages) — called in `monthTick`
  - refs kinds `promiseWrite` / `promiseRead` for the verifier
- Kept: +3 relation with the pilot and mood +2 (max 10). Broken (due month passed): −3 relation, mood −2 (min 0), chronicle line `Broke a promise to ${name}.`, key added to `brokenPromises`, promise removed. A promise held by someone dead or not aboard is dropped silently.

- [ ] **Step 1: Write the failing tests**

```js
test('a promise is stored on {crew} with its due month', () => { /* date 3100/1, within 6 months → due 3100/7 */ });
test('keeping a promise: +3 relation, +2 mood, promise gone', () => {});
test('a promise past its month breaks: −3 relation, −2 mood, chronicle, remembered on the person', () => {
  // passTime past the due month → relation −3, lifeLog has 'Broke a promise to Kara.', condition 'crew broke promise see_homeworld' true for Kara
});
test('promised X binds the person who holds that promise', () => {});
test('a promise held by someone who left is dropped without a chronicle line', () => {});
test('verifier warns when a promise is kept or checked but never made', () => {});
```

- [ ] **Step 2: Run** `npm test` — Expected: new tests FAIL.

- [ ] **Step 3: Implement** as in Interfaces; due month via `addMonths`, compare with `monthsBetween(due, state.date) > 0`. Verifier warnings follow the existing memory warning pattern: `promise "x" is kept or checked here but no event ever makes it`.

- [ ] **Step 4: Run** `npm test && node tools/verify.js` — Expected: all pass.

- [ ] **Step 5: Commit** `git commit -am "feat: promises to crew members"`

---

### Task 6: Automatic happenings

**Files:**
- Create: `js/rules/happenings.js`
- Modify: `js/content/effects.js`, `js/rules/events.js` (`leave` effect), `js/rules/characters.js` (`monthTick` calls `rollHappenings` last, only if the pilot is alive), `js/rules/travel.js` (`travel` calls `rollDesertion` after arrival), `js/core/state.js` (`newState`/`migrateState`: `queue: []`)
- Test: `tests/happenings.test.js` (new), `tests/simulation.test.js`

**Interfaces:**
- Consumes: `bandOf`/`inBand` (Task 3), `isLoyal` (Task 2), `pickEvent(..., initial)`.
- Produces:
  - `CHANCES = { theft: 0.05, fight: 0.08, romance: 0.05, desertion: 0.15 }`
  - `rollHappenings(random, state, content): void` — monthly; collects firing candidates of theft/fight/romance, pushes at most one `{ kind, crew, target? }` onto `state.queue`
  - `rollDesertion(random, state, content): void` — per arrival; at most one desertion pushed
  - `nextHappening(random, state, content): { event, bindings } | { text } | null` — shifts the queue, drops stale items (anyone dead, not aboard, a minor, or the relation no longer in band), tries `pickEvent(random, state, content, kind, { crew, target })`, else applies the fallback and returns its text
  - Effect `{crew} leaves` → `{ type: 'leave', who }` in `effects.js`/`applyEffect`: `whereabouts = state.location`, removed from `state.crew`, chronicle `${name} left the crew at ${stop}.` (used by desertion events; the desertion fallback calls the same helper)
  - `screenAfter(state, type): string` — `'end-of-life'` if the pilot is dead and the dynasty not ended; `'happening'` if `type === 'place'` and `state.queue.length`; else `type`
- Eligibility: theft = adult crew aboard, `inBand(rel(crew,pilot),'hates')`, not loyal; desertion = adult crew aboard, `inBand(…,'dislikes')`, not loyal; fight = two adult crew aboard (not the pilot), `inBand(rel(a,b),'hates')`; romance = two adult crew aboard (not the pilot), `inBand(rel(a,b),'close')`, neither has a `romance`/`married` bond with a living person, not relatives (parent/child, or sharing a parent).
- Fallbacks (exact text):
  - theft: credits −25% (floor), relation −1 with pilot, memory `theft` about crew → `"A quarter of the credits is gone. ${crew} won't meet your eyes."`
  - desertion: `whereabouts = state.location`, removed from `state.crew`, chronicle `${name} deserted at ${stop}.` → `"${crew} is gone at dawn, kit and all. They stay behind at ${stop}."`
  - fight: both wounded, relation −1 → `"${crew} and ${target} come to blows in the galley. Both need patching up."`
  - romance: `setBond(…,'romance')` → `"${crew} and ${target} have stopped pretending. Everyone noticed weeks ago."`

- [ ] **Step 1: Write the failing tests**

```js
test('a crew member who hates the captain may steal; a Loyal one never does', () => {});
test('minors never take part, even if they hate the captain', () => {});
test('the captain\'s own child can desert when they dislike the captain', () => {}); // family gets no protection
test('relatives never get automatic romance; people with a living partner neither', () => {});
test('at most one monthly happening is queued per month', () => { /* chance() always true, three candidates → queue.length 1 */ });
test('desertion is rolled on arrival, not monthly', () => {});
test('{crew} leaves: parsed, and the person stays behind at this stop', () => {});
test('each fallback does what it says', () => { /* four small asserts, one per kind, with no events in content */ });
test('a written event is used when one fits, with crew and target bound', () => {});
test('a stale happening is dropped and the next one shows', () => { /* queue two; kill the first's crew → nextHappening returns the second */ });
test('screenAfter: end-of-life beats a queued happening; place with a queue becomes happening', () => {});
// simulation.test.js
test('happenings are occasional: hostile crew over 10 years', () => {
  // one crew at −8 with the pilot, another pair at −8: run passTime 120 months with createRandom(7), resolving the queue each month
  // assert total happenings between 3 and 40
});
```

- [ ] **Step 2: Run** `npm test` — Expected: new tests FAIL.

- [ ] **Step 3: Implement** `happenings.js` per Interfaces; hook into `monthTick` and `travel`.

- [ ] **Step 4: Run** `npm test` — Expected: all pass, including the existing random-play simulation.

- [ ] **Step 5: Commit** `git commit -am "feat: theft, desertion, fights and romance happen on their own"`

---

### Task 7: Screens

**Files:**
- Create: `js/ui/screen-happening.js`
- Modify: `js/ui/common.js` (`crewLine`), `js/ui/screen-place.js`, `js/ui/screen-crew.js`, `js/ui/router.js` (`show` uses `screenAfter`; `MUSIC.happening = 'place'`), `js/main.js` (import the new screen), `js/ui/screen-author.js` (wrap list), `style.css` (crew buttons)
- Test: `tests/smoke.mjs`

**Interfaces:**
- Consumes: `talk`, `canTalk` (Task 4), `nextHappening`, `screenAfter` (Task 6), `bandOf`, `BAND_SYMBOL` (Task 3).
- Produces: screen `'happening'` (data: `{ messages }` carried from the `place` call it replaced).

- [ ] **Step 1: Extend the smoke test** — after the existing checks: on the place screen, a crew button with text matching `/[♥☺·☹✖]/` exists; clicking it leads to an event screen or back to the place screen with a message; then the same button shows `talked` and is disabled. Seed a queued fallback (`state.queue = [{ kind: 'fight', … }]` via localStorage) and check that going to the place shows the happening text and then the stop.

- [ ] **Step 2: Run** `npm run smoke` — Expected: FAIL.

- [ ] **Step 3: Implement**
  - `crewLine(state, onTalk)`: captain as text (`Bram (captain)`); each aboard crew member a button `Kara ♥ close`, child shows age `Lio, 12 · ☺ friends`, talked ones disabled with `· talked`. Used only on the place screen.
  - `screen-place.js`: `onTalk(id)` → `act(talk)` → event screen with `before: messages`, or `show('place', { messages: [text, ...messages] })`.
  - `screen-crew.js`: replace the `feeling` helper with `bandOf` (list non-neutral relations as `close to Kara`, `hates Bo`), show `mood`, and open promises as `Promised: see homeworld (by month 7, 3100)`.
  - `screen-happening.js`: `act(nextHappening)`; `{event}` → `show('event', …)`; `{text}` → text + Continue to `show('place', data)`; `null` → `show('place', data)`.
  - `router.js` `show`: `type = screenAfter(app.state, type)` replaces the inline end-of-life check (keep the title/dynasty exemptions).

- [ ] **Step 4: Run** `npm test && npm run smoke` — Expected: all pass. Then play a few stops in the browser with Playwright at `?` and check the console has no errors besides missing art/audio 404s.

- [ ] **Step 5: Commit** `git commit -am "feat: talk buttons, relation bands on screen, happening screen"`

---

### Task 8: Example content and author tools

**Files:**
- Create: `content/events/interactions/card-night.txt`, `content/events/interactions/star-charts.txt`, `content/events/busy/not-now.txt`, `content/events/happenings/{missing-credits,gone-at-dawn,fists-in-the-galley,two-hearts}.txt`
- Modify: `content/events/crew/late-night-talk.txt` (`place: crew`, add `condition: crew age >= 16`; keep `pilot not in romance`), move it to `content/events/interactions/`
- Modify: `.claude/skills/write-event/SKILL.md`, `.claude/skills/write-event/format.md`, `README.md`
- Test: `node tools/verify.js`, `tests/simulation.test.js` (loads real content)

**Interfaces:**
- Consumes: every syntax added in Tasks 1–6.

- [ ] **Step 1: Write the examples** in the "Old Debt" tone (absurd, pulp, drama), each using at least one new feature:
  - `card-night` — the spec §5.2 example (`place: crew`, `crew has trait Gambler`, `crew age >= 16`, Charm test, `{target}` option with `if: crew is friends with target`).
  - `star-charts` — `place: crew`, `crew age < 16`; the child asks to learn the stars; one option makes `promise: show_a_nebula within 6 months`.
  - `not-now` — `place: busy`, one option `* Leave them be` with `- {crew} mood +1`.
  - `missing-credits` — `place: theft`: confront `{crew}` (`[test: Charm 4]`), or let it go (`credits -100`, `relation {crew} {pilot} -1`).
  - `gone-at-dawn` — `place: desertion`: talk them into staying (`[test: Charm 4]`; success `relation {crew} {pilot} +2`, failure `{crew} leaves`), or let them go (`{crew} leaves`).
  - `fists-in-the-galley` — `place: fight`: step in (`[test: Toughness 3]`), or let them settle it (`{crew} wounded`, `relation {crew} {target} +1`).
  - `two-hearts` — `place: romance`: bless it (`romance {crew} {target}`), or forbid it (`relation {crew} {pilot} -2`, `relation {target} {pilot} -2`).
  - A written happening event replaces the fallback entirely: the event itself says what happens.

- [ ] **Step 2: Run** `node tools/verify.js` — Expected: "All good!" (fix until it is).

- [ ] **Step 3: Update the author tools**
  - `format.md`: new places (`crew`, `busy`, `theft`, `desertion`, `fight`, `romance`) and what `{crew}`/`{target}` are in each; the band table and conditions; `crew age`; `crew is loyal`; promises; `{crew} leaves`; `loyal: yes` on traits; the minor rule (a child only gets interactions that ask for `crew age`).
  - `SKILL.md`: Portuguese → syntax mappings ("quando clicar no tripulante" → `place: crew`, "se recusa/ocupado" → `place: busy`, "rouba" → `place: theft`, "deserta/abandona" → `place: desertion`, "briga" → `place: fight`, "se apaixonam" → `place: romance`, "se forem amigos/odeiam" → bands, "promete X em N meses" → `promise:`, "fica mais leal / amizade" → `relation {crew} {pilot} +N`), folders (`interactions/`, `busy/`, `happenings/`), and the idea list from spec §5.4 to offer when the author asks what to write.
  - `README.md`: a short "Crew and relations" section for the author.

- [ ] **Step 4: Run** `npm test && node tools/verify.js && npm run smoke` — Expected: all pass.

- [ ] **Step 5: Commit** `git commit -am "content: example interactions and happenings; author guide for relations"`
