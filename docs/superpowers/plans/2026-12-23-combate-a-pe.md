# Combat on Foot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fights between people, with the ship combat's posts, a life bar for each person, up to three named foes, and endings written in the event that started the fight.

**Architecture:** A new content kind, `foes`, and a new effect, `→ fight:`, are read by the existing parsers. `endings.js` is new: it starts any fight from an event and, when it is over, applies the ending the event wrote (ship fights too). `foot.js` is new and holds the foot rules; it shares the pooled roll (`checks.js`) and the interactions (`parley.js`), which learn to look an enemy up in either folder.

**Tech Stack:** Plain JavaScript ES modules, no build; Node 22 `node --test`; Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-23-combate-a-pe-design.md`

## Global Constraints

- All game text, content keywords and code in English. No new dependencies.
- Every existing content file and save keeps working unedited, including a ship fight in progress.
- Life = 2 + Toughness (attribute only); someone who enters wounded starts at half, rounded up. At 0: out of the fight and wounded. Nobody dies of it.
- One die per post, −2..+2, difficulty 3 (Interact: `interact:`, else 4 with options, else 5); +2 always succeeds; +1 effect every `EXTRA_STEP` (4), except in Interact.
- Attack: 2 damage to one foe, no carry-over. Help: `guard` cancels the next blow on one person this turn (+1 blow per extra) or `patch` +2 life. Flee: +1 distance for everyone.
- Post order: attack, help, flee, interact; then every standing foe.
- 1 to 3 foes. `mutineers`: the leader and up to two others with the highest Toughness; damage 2, or 3 with Toughness 4+ (tuned in task 6).
- Who can fight: `testers(state, content, crew)`, narrowed by `with`.
- The author's prose in converted events is kept word for word.
- Every commit ends with the session trailer (`Co-Authored-By` and `Claude-Session` lines).

**One addition to the spec:** in a normal test during a mutiny, loyal crew add a bonus and mutineers a penalty. On foot both sides are really there, so that modifier is left out; otherwise they would count twice.

## Review Focus

1. **Someone in the fight leaves or dies in the middle of it** (an interaction, `mutineers leave`). They vanish from posts, targets and foes; no crash, and if a side is empty the fight ends. (Task 4)
2. **Reloading at any moment:** mid-turn, on the interaction screen, on the end screen. The ending is applied exactly once. (Task 5)
3. **The event was edited or deleted while the fight was saved.** The fight goes on and ends with the default ending. (Task 2)
4. **A mutiny whose fight ends without saying what happens to the mutineers.** The mutiny still closes, and never before the fight is over. (Task 2)
5. **The lone, wounded captain.** Starts with at least 2 life, can guard or patch themself, and every post has a 20% chance. (Task 3)

---

### Task 1: Content: foes, `→ fight:` and endings

**Files:** Modify `js/content/{effects,parse-options,parse-event,parse-sheet,loader,verifier}.js`, `tools/build-index.js`, `tools/verify.js`. Create `content/foes/drunk-miner.txt`. Test: `tests/{effects,parse-event,parse-sheet,verifier}.test.js`.

**Interfaces — Produces:**
- Effect `{ type: 'goFight', id, with: ['crew', 'pilot'] | null }` from `→ fight: Dockhands, with {crew} and {pilot}` (also inline after text, as `→ combat:` is).
- `option.endings = { victory?, defeat?, escape?, truce? }`, each `{ text, effects }`; absent when none is written.
- `content.foes[id] = { id, name, description, people: [{ name, life, damage }], moves, interact, distance, negotiable, talk, options, refs, file }`; `moves` are `hit`, `wind_up`, `recover`; default `['hit']`.
- `parseEffect(phrase, { combat })` and `parseOptions(…, { combat })` take `'ship'`, `'foot'` or `false` (`true` still means ship). New effect on foot: `enemy life -2` → `{ type: 'enemyStat', field: 'life', delta: -2 }`.
- `ACTIONS` gains `attack` and `help`.

- [ ] **Step 1: Failing tests**
  - `a fight and its endings`: the spec's section 8 example → `effects[0]` is `goFight` with `with: ['crew','pilot']`; four endings with text and effects.
  - `endings need a fight`: an option with `victory:` and no fight → error on that line. More than one fight in an option with endings → error. A fight inside an ending → error. An ending in an enemy's file → error.
  - `endings work with → combat: too`, and `a fight can come from failure:`.
  - `reads a foe`: the spec's section 7 example → two people, `moves ['hit','wind_up','hit']`, `interact 3`.
  - `a foe's mistakes`: no `person:` line (except in `mutineers.txt`), four of them, `life 0`, an unknown move → an error with the right line.
  - `ship-only effects on foot`: `shield +1`, `enemy hull -1` → error naming what to use; `enemy life -2` in a ship's enemy → error.
  - Verifier: unknown foe → error with suggestion; `mutineers` always exists; a fight without `victory:` or `defeat:` → warning; a ship fight without them → none; `→ fight: mutineers` outside `mutiny` and `retake` → warning; in a mutiny event, a fight whose written `victory:` and `defeat:` both end the mutiny → no warning; endings' memories and traits are checked like the rest.
- [ ] **Step 2:** `node --test tests/effects.test.js tests/parse-event.test.js tests/parse-sheet.test.js tests/verifier.test.js` → the new tests fail.
- [ ] **Step 3:** Implement. Both kinds of enemy file share the reading of `talk:` and options.
- [ ] **Step 4:** `npm test` and `npm run verify` → pass; the count line includes foes.
- [ ] **Step 5:** Commit `Content: foes, fights on foot and endings`.

### Task 2: Endings, for ship fights first

**Files:** Create `js/rules/endings.js`, `tests/endings.test.js`. Modify `js/rules/events.js`, `js/ui/screen-event.js`, `js/ui/screen-combat.js`, `js/ui/screen-parley.js`.

**Interfaces — Produces:**
- `chooseOption` returns `next: { type: 'fight', id, with }` for `goFight`, and leaves an open mutiny alone when `next` is a fight or a combat. Exports `settleMutiny(state) -> line | null` with today's closing rule.
- `storyOf(event, index, bindings) -> { eventId, index, option: text, bindings }`, stored as `combat.story`.
- `concludeFight(random, state, content, combat, end, told = {}) -> { text, applied, next, bindings }`. `end` is what `combatTurn` returns: `victory`, `escaped` → `escape`, `deal` → `truce`, `defeat` and `captured` → `defeat`, `over` → no ending. A dead captain → no ending. `told.next` (an interaction's `→ event:`) wins over the ending's. It always settles the mutiny last, unless an event follows.

- [ ] **Step 1: Failing tests**
  - Each `end` applies the right ending once, with `{crew}` filled in; none written → empty text, no error.
  - `the rival drops the spike only if you win`: ship fight, `victory: - clue` → no clue before the fight nor after `escaped`; one after `victory`.
  - `the event changed`: the option's text differs, or the event is gone → default ending.
  - `a mutiny waits for its fight`: after `chooseOption`, `state.mutiny` still exists; after `concludeFight` with a silent ending it is null; in the retake phase the mutineers are thrown off; with `→ event:` it stays open.
  - `captain dead` and `captured by the enemy`: no ending; `defeat:` runs.
  - A fight that can't start (no ship, enemy gone) settles the mutiny instead of leaving it open.
- [ ] **Step 2:** `node --test tests/endings.test.js` → fails, module not found.
- [ ] **Step 3:** Implement. Screens call `concludeFight` in the same `act` that ended the fight and store `{ end, ending }` in the screen data; the end screen shows the ending's text and effects.
- [ ] **Step 4:** `npm test` and `npm run smoke` → pass.
- [ ] **Step 5:** Commit `Fights: endings written in the event`.

### Task 3: The rules on foot

**Files:** Create `js/rules/foot.js`, `tests/foot.test.js`. Modify `js/rules/checks.js`.

**Interfaces**
- Consumes: `rollPost`, `predictPost`, `testers`, `wound`.
- Produces:
  - `predictPost` and `rollPost` accept `foot: true`: ship parts and mutiny modifiers don't count.
  - `FOOT_POSTS = ['attack', 'help', 'flee', 'interact']`
  - `startFight(random, state, content, { id, with, bindings }) -> combat | null` (`null` when there is nobody to fight). `combat = { foot: true, enemyId, name, fighters: [{ id, life, lifeMax }], foes: [{ name, id, life, lifeMax, damage, charged, move, intent: { type, value, target } }], outside, distance, posts, target, help, helped, used, parley, loseTurn, damageBonus, turn, log }`. `foes[].id` is a character only for mutineers; `outside` counts mutineers left out.
  - `standing(state, combat) -> { fighters, foes }`; `tidyFight(state, content, combat)`; `footStatus(state, content, combat)` (each post `{ open, reason, attribute, difficulty }`; `help` has `guard` and `patch`)
  - `footTurn(random, state, content, combat, { posts, target, help, helped }) -> { results, lines, end, parley }`; `foesTurn(random, state, content, combat) -> { lines, end }`; `describeMove(state, foe) -> string`

- [ ] **Step 1: Failing tests** (`fixedRandom`)
  - Life: Toughness 4 → 6; wounded → 3; Toughness 1, wounded → 2.
  - Who fights: `with {crew}` → one; none → all adults; a child named by `with` → everyone who can; in a mutiny → captain and loyal; in prison → captain only.
  - Attack takes 2 (3 with `extra` 1) from the chosen foe only; a fallen foe doesn't hit; the target moves to the next one standing.
  - A blow that empties life wounds the character and takes them off their post; all down → `defeat`, everyone alive.
  - Guard cancels one blow, not a second one; with extra 1, both; it is gone next turn. Patch never passes the maximum, is closed when all are whole, and can't choose someone who fell.
  - `wind up` doubles only the next hit; `recover` +2 up to the maximum; each foe announces its first move first.
  - A target who fell before the blow: the blow is lost.
  - Flee: distance reached → `escaped`, before anyone hits.
  - Mutineers: leader first, then the two toughest; Toughness 4 → damage 2; four mutineers → `outside` 1; one at 0 → that character is wounded.
  - `foot: true`: a weapon part's bonus and `Loyal crew` don't appear in the sum. Gunner adds nothing to `attack`.
  - Orders for someone fallen, on two posts or on a closed post throw.
  - A lone wounded captain with every attribute 1: over 200 seeds, all-attack fights end within 60 turns.
- [ ] **Step 2:** `node --test tests/foot.test.js` → fails, module not found.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → pass.
- [ ] **Step 5:** Commit `Rules: combat on foot`.

### Task 4: Interactions on foot

**Files:** Modify `js/rules/parley.js`, `js/rules/foot.js`. Test: `tests/foot-parley.test.js`.

**Interfaces — Produces:** `enemyOf(content, combat)` in `parley.js` (looks in `foes` when `combat.foot`; a plain truce for `mutineers` when the file doesn't exist). `interactionsOf`, `talkBlock`, `talkLine`, `parleyOptions` and `chooseParley` keep their signatures and work for both kinds of fight.

- [ ] **Step 1: Failing tests**
  - `end fight` → `deal`; `enemy loses turn` → no foe hits; `enemy damage -1` lowers every announced hit, never below 0; `enemy life -2` hits the first one standing, and dropping the last → `victory`.
  - `someone leaves mid-fight`: `{crew} leaves` → gone from fighters and posts, a foe aiming at them loses the blow. If nobody is left standing → `defeat`.
  - `mutineers leave` in an interaction → `deal`, `state.mutiny` null. `forgive mutineers` too.
  - The captain dies → `over`.
  - A person who fell can't be `{crew}` of an interaction. `{leader}` works in a foe's name.
  - Every ship parley test still passes unchanged.
- [ ] **Step 2:** `node --test tests/foot-parley.test.js` → fails.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → pass.
- [ ] **Step 5:** Commit `Interactions work on foot`.

### Task 5: The screen

**Files:** Create `js/ui/screen-fight.js`. Modify `js/ui/{screen-event,screen-parley,screen-combat,screen-author,router}.js`, `js/main.js`, `js/core/state.js`, `js/rules/events.js` (preview), `style.css`. Test: `tests/state.test.js`, `tests/events.test.js`, `tests/smoke.mjs`.

**Interfaces:** Consumes everything above. Screen type `fight`, data `{ combat, last, end?, ending? }`. `parley` returns to `fight` when `combat.foot`. The post rows and end screen shared with ship fights move to `js/ui/common.js`.

- [ ] **Step 1: Failing tests**
  - `previewOption` shows `a fight: Kara and Ana` for a sure `goFight`.
  - `pruneReferences`: a saved `fight` or foot `parley` whose foe is gone returns to the stop; `mutineers` without a file does not.
  - Smoke: start a fight from an event; the bars, announced targets and chances are there; change a target, a guard and a post without the page scrolling; play a turn; reload and find the same turn; win; the ending's text shows and its credits are added; reload the end screen and the credits are not added again; Continue leads to the stop. No sideways scrolling at 390 px.
- [ ] **Step 2:** Run `npm test` and `npm run smoke` → the new checks fail.
- [ ] **Step 3:** Implement the layout of spec section 5.
- [ ] **Step 4:** `npm test`, `npm run smoke` → pass. Look at screenshots at 1280 and 390 px: fight, interactions, end.
- [ ] **Step 5:** Commit `Screen: combat on foot`.

### Task 6: Foes, converted events, balance and guides

**Files:** Create `content/foes/{debt-collector,the-rival,old-mutineer,mutineers}.txt`, `tools/simulate-fight.js`. Modify `content/foes/drunk-miner.txt`, the seven events of spec section 9, `content/traits/{brawler,hothead,ex-military,veteran,reckless,shell-shocked,obsessive}.txt`, `docs/guia-do-autor.md`, `.claude/skills/write-event/{format,SKILL}.md`, `README.md`, `package.json`. Test: `tests/balance.test.js`, `tests/parse-sheet.test.js`.

**Interfaces — Produces:** `simulateFight({ content, foe, crew, policy, fights, seed })` with policies `attack`, `flee` and `smart` (guards whoever would fall, patches who is low, else attacks the weakest foe).

- [ ] **Step 1: Failing tests** for the goals of spec section 10, 400 fights each:
  - average 2 to 6 turns for each foe at its intended crew size; under 1% over 15 turns with `smart`;
  - one person against the Drunk Miner wins 55–80%; two against two mutineers win 40–65%;
  - against two or more foes `smart` wins at least 5 points more than `attack`;
  - a lone captain escapes more than 50% of the time.
- [ ] **Step 2:** `node --test tests/balance.test.js` → fails.
- [ ] **Step 3:** Write the foes (2 or 3 interactions each), convert the events, add the trait lines, then tune numbers until the goals hold. Any number of the spec that changes is changed in the spec too, and reported.
- [ ] **Step 4:** Guides: the four posts, life, foe files, `→ fight:`, `with`, the four endings and the new trait actions, in Portuguese in the author guide, with one complete event and foe that a test parses without errors.
- [ ] **Step 5:** `npm test`, `npm run verify`, `npm run smoke` → pass.
- [ ] **Step 6:** Commit `Foes, first fights on foot, balance and author guide`.
