# Captivity and Mutiny Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The crew can mutiny on its own, and the captain can be imprisoned (by mutineers or by anything an event names), living through weekly prison events until freed or dead.

**Architecture:** Two new rule modules: `js/rules/mutiny.js` (sides, chance, outcomes, precarious ship) and `js/rules/captivity.js` (imprison, freed, the prison week). The mutiny joins the monthly happenings queue. Prison and retake are new screens that reuse the event screen, reached through `screenAfter`. The content format gains places `mutiny`, `prison` and `retake`, plus a few conditions and effects.

**Tech Stack:** Plain JavaScript ES modules, no build; Node 22 `node --test`; Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-11-captivity-and-mutiny-design.md`

## Global Constraints

- All game text, content keywords and code in English.
- No new dependencies. No story text in code beyond short fallbacks.
- Mutiny numbers in one constant: `MUTINY = { perDislike: 0.01, perHate: 0.03, max: 0.12, minPeople: 2, minShare: 0.5, cooldownMonths: 12 }`.
- Prison numbers: `PRISON = { autoReleaseAfterWeeks: 26, autoReleaseChance: 0.1, shipMovesEveryWeeks: 8 }`.
- Precarious ship resources: fuel 2, supplies 4, credits 0, cargo 0, spares 0; hull 5 of 8 and the cheapest weapon (what `passInheritance` already builds).
- Saves without `mutiny` or `captivity` keep working (`migrateState` sets both `??= null`).
- Every commit ends with the session trailer (`Co-Authored-By` and `Claude-Session` lines).

## Review Focus

1. **A captain imprisoned with zero prison events written.** Fallback text each week, and auto-release after week 26, so the game never stalls. Test it in Task 3.
2. **A reload in the middle of prison.** Redrawing the prison screen must not advance another week. The week runs on a click, and its result is stored in the screen data. Check it in Task 5 (smoke).
3. **The captain dies of old age or wounds while imprisoned.** End-of-life must show, and inheritance must clear `captivity` and `mutiny`. In a mutiny the heir gets the precarious ship. Test it in Task 4.
4. **Mutineers or crew die or leave mid-mutiny.** Sides are re-filtered to the living crew aboard before every use, so counts and conditions never include the dead. Test it in Task 2.
5. **A mutiny or retake event whose option has no outcome effect.** The mutiny ends quietly (mutiny) or the mutineers leave (retake), so `state.mutiny` is never left dangling. Test it in Task 2 and Task 4.

---

### Task 1: Mutiny trigger and sides

**Files:**
- Create: `js/rules/mutiny.js`
- Modify: `js/rules/happenings.js` (candidates, `stillFits`, fallback, `nextHappening`), `js/rules/events.js` (`STOP_CONTEXTS` gains `mutiny`, `prison`, `retake`), `js/core/state.js` (`newState` and `migrateState`: `mutiny: null`, `captivity: null`)
- Test: `tests/mutiny.test.js`

**Interfaces:**
- Produces:
  - `MUTINY` (constant above);
  - `mutinySides(state, content) -> { leaderId, mutineers: id[], loyal: id[], neutral: id[] }`, following spec 3.2;
  - `mutinyChance(state, content) -> number`, which returns 0 when the spec 3.1 rules or the cooldown fail;
  - `activeSides(state) -> { mutineers, loyal }`, with the living crew aboard only (the captain is never in either list);
  - `endMutiny(state)`, which clears `state.mutiny` and sets `state.memories.mutiny = { since: {year, month} }`.
- `state.mutiny` shape: `{ leaderId, mutineers, loyal, neutral, retakePending: false }`.

- [ ] **Step 1: Write the failing tests** (`tests/mutiny.test.js`), with crew built via `testCharacter` and relations set via `adjustRelation`:
  - `no mutiny with one unhappy person`: crew of 3, one at −8 → `mutinyChance === 0`.
  - `chance grows with how many and how much`: 2 crew at −4 (2 total) → `0.02`. 3 crew at −8 → `0.09`. 5 at −8 → `0.12` (cap).
  - `unhappy must be at least half the adults`: 2 at −4 and 3 at +5 → `0`.
  - `loyal trait never counts`: 2 at −8, one with a `loyal: true` trait → `0`.
  - `friends of a mutineer join, unless friends with the captain`: A at −8, B at −8, C `close` to A with relation 0 to the captain → C is in `mutineers`. D `close` to A and +4 with the captain → D is in `loyal`.
  - `family that did not mutiny counts as loyal`: the captain's child, aged 20, at relation 0 → in `loyal`. Aged 10 → in neither list.
  - `leader is the one who hates the captain most`: A −7, B −9 → leader B.
  - `cooldown`: `memories.mutiny` 11 months ago → 0; 12 months ago → > 0.
  - `monthly roll queues a mutiny`: with `fixedRandom(0, true)`, `rollHappenings` pushes `{ kind: 'mutiny' }` when the chance is > 0, and pushes no mutiny while `state.captivity` or `state.mutiny` is set.
- [ ] **Step 2:** Run `node --test tests/mutiny.test.js`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `mutiny.js` and the happenings wiring.
  - The mutiny candidate rolls `random.chance(mutinyChance(...))` as one entry next to the others. `stillFits` for `mutiny` means `mutinyChance > 0`.
  - `rollHappenings` returns early when `state.captivity || state.mutiny`.
  - `nextHappening` for `mutiny`:
    - set `state.mutiny = { ...mutinySides(), retakePending: false }`;
    - `pickEvent(random, state, content, 'mutiny', { crew: leaderId })`;
    - if no event fits, return `{ text: mutinyFallback(random, state, content) }`. In this task it only ends the mutiny with a short text. Task 3 finishes it: a Charm test by the captain at difficulty 3 through `rollCheck`. Success → `mutineersLeave` (Task 2). Failure → `imprison(state, content, 'mutineers')`. The text is short ("{leader} and {n} others seize the bridge...").
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit `feat: the crew can mutiny`.

### Task 2: Mutiny content language and tests during a mutiny

**Files:**
- Modify:
  - `js/content/conditions.js` (parse and evaluate);
  - `js/content/effects.js` (parse);
  - `js/rules/events.js`: `applyEffect`; `bindPeople`, where `{target}` comes from loyal crew during a mutiny; `chooseOption`, for the end-of-mutiny default; `bestFor`;
  - `js/rules/checks.js` (modifiers);
  - `js/ui/common.js` (`whoPicker` uses `testers`).
- Test: `tests/mutiny.test.js`, `tests/conditions.test.js`, `tests/effects.test.js`

**Interfaces:**
- Consumes: Task 1 `activeSides`, `endMutiny`.
- Produces:
  - Conditions:
    - `mutineers outnumber loyal` → `{type:'outnumber', who:'mutineers'}`, and `loyal outnumber mutineers` → `{type:'outnumber', who:'loyal'}`;
    - `(crew|target) is (not )?a mutineer` → `{type:'mutineer', who, negate}` (binds like the `gender` rule, through `withRoles`);
    - `mutineers OP N` → `{type:'mutineers', op, value}`.
    All of them are false when `state.mutiny` is null.
  - Effects, each a no-op when `state.mutiny` is null:
    - `mutineers leave` → `{type:'mutineersLeave'}`;
    - `mutineers die` → `{type:'mutineersDie'}`;
    - `forgive mutineers` → `{type:'forgiveMutineers'}`.
  - In `mutiny.js`:
    - `mutineersLeave(state)`: `leaveCrew` for each mutineer, with a chronicle line, then `endMutiny`;
    - `mutineersDie(state)`: `kill` each with cause `executed after a mutiny`, then `endMutiny`;
    - `forgiveMutineers(state)`: each mutineer's relation with the captain becomes `Math.max(current, -2)`, then `endMutiny`.
  - `testers(state, content, namedId = null) -> character[]` in `js/rules/events.js`:
    - in captivity: `[pilot]`, plus `namedId` if given (Task 3 relies on this);
    - during an active mutiny: the pilot plus the living loyal crew aboard;
    - otherwise the current list (adults aboard plus the pilot).
    `bestFor` and `whoPicker` both use it.

- [ ] **Step 1: Write the failing tests.**
  - Parse round-trips for each new condition and effect. Also `mutineers outnumber` alone is a parse error.
  - With `state.mutiny` set (2 mutineers, 1 loyal):
    - `mutineers outnumber loyal` is ok;
    - `crew is a mutineer` binds crew to a mutineer;
    - `mutineers >= 3` fails.
  - Kill one mutineer → `mutineers outnumber loyal` fails (Review Focus 4).
  - `rollCheck` during the mutiny lists modifiers `{source:'Loyal crew', value:1}` and `{source:'Mutineers', value:-1}` (2 mutineers minus the leader). There are none when `state.captivity` is set or `state.mutiny` is null.
  - `testers` during the mutiny returns the pilot and the loyal person only.
  - Effects: `forgive mutineers` leaves a −8 mutineer at −2 and a −1 mutineer at −1. `state.mutiny` becomes null and `memories.mutiny` is set. `mutineers leave` removes both from `state.crew`. `mutineers die` marks both dead.
  - `chooseOption` on a `place: mutiny` event whose chosen option has no outcome effect → `state.mutiny === null` afterwards (Review Focus 5).
  - `bindPeople` for a mutiny event that uses `{target}` → target is the loyal person. With no loyal person the event is not eligible.
- [ ] **Step 2:** Run the tests. Expected: FAIL on the unknown condition and effect.
- [ ] **Step 3: Implement.** Mutiny modifiers go in `modifiersFor` whenever `state.mutiny` is set and `state.captivity` is null: during the mutiny event and during retake, never in prison weeks. The end-of-mutiny default in `chooseOption`: after the effects run, if the event's place includes `mutiny`, `state.mutiny` is still set, and there is no `state.captivity`, call `endMutiny`.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit `feat: mutiny conditions, outcomes and who can try`.

### Task 3: Captivity

**Files:**
- Create: `js/rules/captivity.js`
- Modify:
  - `js/content/conditions.js`: `captor is (not )?X` → `{type:'captor', captor:key, negate}`, and `prison weeks OP N` → `{type:'prisonWeeks', op, value}`, both false outside captivity;
  - `js/content/effects.js`: `{pilot} imprisoned by X` → `{type:'imprison', captor:key(X)}`, and `{pilot} freed` → `{type:'freed'}`;
  - `js/rules/events.js` (`applyEffect`; `bindPeople`, where in captivity `{crew}` comes from the loyal crew first when held by mutineers);
  - `js/rules/checks.js` (no part bonuses when `who.whereabouts !== 'ship'`);
  - `js/rules/characters.js`, in `monthTick` while `state.captivity`: skip `rollHappenings`; when the captor is not mutineers, call `captivityDesertions`.
- Test: `tests/captivity.test.js`

**Interfaces:**
- Consumes: `testers` (Task 2); `mutinySides` and `MUTINY` (Task 1); `spendDays` and `destinations` (travel.js); `pickEvent`.
- Produces:
  - `PRISON` (constant above);
  - `imprison(state, content, captor)`:
    - sets `state.captivity = { captor, since: {...date}, weeks: 0, stopId: state.location, news: [] }`;
    - sets `pilot.whereabouts = 'prison'`;
    - empties `state.queue`;
    - logs the chronicle line `Imprisoned by ${captor}.`;
    - when the captor is `mutineers` and `state.mutiny` is null, sets `state.mutiny` from `mutinySides`.
  - `free(state)`:
    - clears `captivity` and sets `whereabouts = 'ship'`;
    - if `state.mutiny` is set, sets `retakePending = true`;
    - logs the chronicle line.
  - `prisonWeek(random, state, content) -> { event?: {event, bindings}, text?: string, messages: string[], freed?: true }`, in this order:
    1. `weeks += 1`;
    2. `messages = spendDays(random, state, content, 7)`, and return early if the captain died;
    3. for mutineers, every `shipMovesEveryWeeks` weeks, move to a random affordable `destinations` stop, paying its fuel, and push `The ship is now at ${name}.`;
    4. move `captivity.news` into `messages`;
    5. from `autoReleaseAfterWeeks` on, with chance `autoReleaseChance`, call `free` and return the fallback text with `freed: true`;
    6. `pickEvent(..., 'prison')`;
    7. if no event fits, return the fallback text `Another week in the dark.`
  - `captivityDesertions(random, state, content)`: each aboard adult who `dislikes` or `hates` the captain and is not loyal leaves with chance `CHANCES.desertion`. Push `${first} left the ship while you were away.` to `captivity.news`.

- [ ] **Step 1: Write the failing tests.**
  - `imprison` makes the pilot not aboard, and `aboard(state)` excludes the pilot.
  - Captain does not eat: 1 crew, 4 weeks → supplies go down by 1, not 2.
  - `captor is police` is ok under police and fails under bandits. `captor is not mutineers` is ok under police.
  - `prisonWeek` with no prison events → `text === 'Another week in the dark.'` and `weeks === 1` (Review Focus 1).
  - Week 26 with `fixedRandom(0, true)` → `freed: true`, `state.captivity === null`, `pilot.whereabouts === 'ship'` (Review Focus 1).
  - A prison event with `- {pilot} freed` frees the captain. When held by mutineers it sets `state.mutiny.retakePending`.
  - Held by mutineers at week 8 with fuel → location changes and fuel drops. With fuel 0 → location unchanged.
  - Held by police, a crew member at −5, `fixedRandom(0, true)`, 4 weeks → they leave, and the next `prisonWeek` messages include `left the ship while you were away`.
  - No theft or fight is queued during captivity.
  - `testers` in captivity → only the pilot. A prison option that names `{crew}` → the pilot and that crew member.
  - Part bonuses are not applied to the imprisoned captain's check.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement**, including the full `mutinyFallback` from Task 1 (test: no mutiny events, roll −2 → captain imprisoned by mutineers; roll +2 → mutineers left).
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit `feat: the captain can be imprisoned`.

### Task 4: Retake, the precarious ship, and death in captivity

**Files:**
- Modify:
  - `js/rules/mutiny.js`;
  - `js/content/effects.js`: `retake ship` → `{type:'retakeShip'}`, and `lose ship` → `{type:'loseShip'}`;
  - `js/rules/events.js` (`applyEffect`; `chooseOption`, for the retake default);
  - `js/rules/inheritance.js`: extract `precariousShip(random, content)` from `passInheritance`; in `possibleHeirs`, exclude `state.mutiny?.mutineers`; in `passInheritance`, handle a mutiny or captivity.
- Test: `tests/mutiny.test.js`, `tests/inheritance.test.js`

**Interfaces:**
- Produces:
  - `retakeShip(state)`: marks `state.mutiny.retaken = true`. The verdict effects (Task 2) end the mutiny.
  - `retakeDefault(state)`: at the end of a `place: retake` event, if `state.mutiny` is still set and the ship was not lost, call `mutineersLeave`.
  - `loseShip(random, state, content)`:
    - chronicle `Lost the ${ship} to a mutiny led by ${leader}.`;
    - `state.ship = precariousShip(...)`;
    - crew = living loyal ids; everyone else leaves at this stop;
    - resources as in Global Constraints;
    - `endMutiny`.
  - `retakeFallback(random, state, content) -> text`: a Toughness test by the captain at difficulty 3, with the mutiny modifiers. Success → `mutineersLeave`. Failure → `loseShip`.

- [ ] **Step 1: Write the failing tests.**
  - `lose ship`: the old ship is gone, the hull is 5, fuel is 2 and credits are 0. The loyal person and a 10-year-old child are in the crew. The mutineer and the neutral are not. `state.mutiny` is null.
  - A retake event with `retake ship` and no verdict → the mutineers have left (Review Focus 5).
  - `retakeFallback` with roll +2 → the mutineers leave. With roll −2 and Toughness 1 → the ship is lost.
  - Captain dies while held by mutineers (Review Focus 3):
    - `possibleHeirs` excludes a mutineer child;
    - after `passInheritance` to the loyal heir: `state.ship.hull === 5`, mutineers and neutrals are gone from the crew, and `captivity` and `mutiny` are null.
  - Captain dies held by police → `passInheritance` keeps the same ship and clears `captivity`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit `feat: retake the ship or flee in a precarious one`.

### Task 5: Screens

**Files:**
- Create: `js/ui/screen-prison.js`, `js/ui/screen-retake.js` (both imported in `js/main.js` and wrapped in `screen-author.js`'s screen list)
- Modify:
  - `js/rules/happenings.js` `screenAfter`. The order is:
    1. a dead captain → `end-of-life`;
    2. `state.captivity` and a type in `place`, `happening`, `travel` → `prison`;
    3. `state.mutiny?.retakePending` and type `place` → `retake`;
    4. the queue → `happening`.
  - `js/ui/common.js`: `statusBar` shows `Imprisoned by ${captor} · week ${weeks}` instead of the resources line while in captivity.
  - `js/ui/screen-crew.js`: a `⚑ mutineer` tag during a mutiny.
  - `js/ui/router.js` MUSIC: `prison: 'death'`, `retake: 'combat'`.
  - `js/ui/screen-author.js`: for `mutiny`, `retake` or `prison` events, the sandbox adds 2 crew members and sets up `state.mutiny` (mutineers = new crew, loyal = the first mate). For `prison` it also calls `imprison` with the event's first `captor is X`, or `police`.
  - `style.css`: `.prison-banner`.
- Test: `tests/smoke.mjs`

**Interfaces:**
- The prison screen data is `{ result }`. With no result it shows a banner and a `Another week` button. The click runs `act(prisonWeek)`:
  - if there is an event → `show('event', { eventId, bindings, before: messages })`;
  - otherwise → `show('prison', { result: { text, messages } })`.
  The week never runs during render (Review Focus 2).
- The retake screen runs the same way on a `Face them` click: a retake event with `{crew: leaderId}`, or `retakeFallback`.

- [ ] **Step 1: Write the failing smoke check.**
  - In `tests/smoke.mjs`, after the existing flow, evaluate in the page: `imprison(app.state, app.content, 'police')`, then `show('place')`.
  - Expect the text `Imprisoned by police` and the button `Another week`.
  - Reload the page and expect `week 0` still shown (no week passed on render).
  - Click `Another week` and expect `week 1`.
- [ ] **Step 2:** Run `npm run smoke`. Expected: FAIL.
- [ ] **Step 3: Implement** the screens and wiring.
- [ ] **Step 4:** Run `npm test && npm run smoke`, then the scratchpad random-click bot, which must finish without errors. Expected: pass.
- [ ] **Step 5:** Commit `feat: prison and retake screens`.

### Task 6: Verifier, author guide, example content

**Files:**
- Modify:
  - `js/content/verifier.js` (`checkReferences` warnings);
  - `js/content/parse-event.js`: refs `{kind:'imprison', id:captor}`, `{kind:'captor', id}`, and `{kind:'freed'}`;
  - `.claude/skills/write-event/format.md` and `SKILL.md`;
  - `README.md` (content folders row).
- Create:
  - `content/events/mutiny/` (2 events: a talk-down with Charm; a fight with Toughness and the outcomes);
  - `content/events/prison/` (`the-loose-bolt.txt` and `bread-and-water.txt` for mutineers; `the-interrogation.txt` and `a-friend-at-the-bars.txt` for police, the second with `crew is devoted to pilot` or `crew is close to pilot`);
  - `content/events/retake/` (1);
  - `content/events/station/a-warrant.txt` (`- {pilot} imprisoned by police` on one branch);
  - `content/traits/bad-leg.txt` (piloting −1, toughness −1) and `content/traits/nightmares.txt` (charm −1), both `inheritable: no`.
- Test: `tests/verifier.test.js`

- [ ] **Step 1: Write the failing tests.** The verifier warns, as warnings and not errors:
  - `imprisoned by bandits` with no prison event that has no captor condition or has `captor is bandits` → a message containing `no prison events for bandits yet`;
  - a `place: mutiny` option with no outcome effect in any branch → `doesn't end the mutiny`;
  - `{pilot} freed` outside `place: prison` → `only works in prison events`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the warnings. Write the example content (English, the tone of "Old Debt"; every prison event can wound, scar via a trait, or free). Update the guides with the new places, conditions and effects, and with Portuguese mappings: "preso por" → `imprisoned by`, "libertado/solto" → `freed`, "amotinados" → `mutineers`, "retomar a nave" → `retake ship`.
- [ ] **Step 4:** Run `npm test && node tools/verify.js && npm run smoke`. Expected: all pass. verify prints `All good!` with no new warnings from the example content.
- [ ] **Step 5:** Commit `feat: mutiny and prison examples, verifier and guide`.
