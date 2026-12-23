# Ship Combat with Crew Stations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship fights where, each turn, the whole crew is split between Shoot, Repair, Flee and Interact, and a successful Interact opens a screen of interactions written in the enemy's file.

**Architecture:** `checks.js` gains a pooled check (one die for a group). `combat.js` is rewritten around posts; `parley.js` is new and holds the interaction rules, reusing `chooseOption` and `previewOption` by treating an enemy's options as an event. The option parser moves out of `parse-event.js` so enemy files share it.

**Tech Stack:** Plain JavaScript ES modules, no build; Node 22 `node --test`; Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-23-combate-de-naves-design.md`

## Global Constraints

- All game text, content keywords and code in English. No new dependencies.
- Every existing content file keeps working unedited (`negotiable: yes`, `on negotiate`).
- One die per post, −2..+2; a roll of +2 always succeeds; +1 effect for every 3 points above the difficulty, except in Interact.
- Difficulty 3 for Shoot, Repair and Flee. Interact: `interact:`, else 4 with written options, else 5.
- Shield limit `2 + shipStats().shield`; starts at `shipStats().shield`. Hull repair costs 1 spare, only on success.
- Post order: Shoot, Repair, Flee, Interact; then the enemy.
- Only the captain and adults (16+) aboard take posts: use `testers(state, content)`.
- Every commit ends with the session trailer (`Co-Authored-By` and `Claude-Session` lines).

**One addition to the spec:** an interaction's outcome text is written `result: He counts it twice and leaves.` The spec asks for a result text but forbids `success:`, so it needs a word. It works like `random:`, but always happens.

## Review Focus

1. **A lone, wounded captain with Toughness 1.** Every post still has a 20% chance; the fight can always end. (Task 1)
2. **An interaction that costs more than the player has.** Shown closed with the reason, and refused by the rules. (Task 4)
3. **An interaction in which someone leaves or dies.** They vanish from the remembered posts; if it's the captain, the fight ends and end-of-life shows. (Task 4)
4. **Reloading during the interaction screen, or with a save from the old combat.** The same screen returns; an old fight continues. (Tasks 3 and 5)
5. **The shield part breaks mid-fight.** Limit and current shield drop together, never below 0. (Task 3)

---

### Task 1: The pooled check

**Files:** Modify `js/rules/checks.js`. Test: `tests/checks.test.js`.

**Interfaces — Produces:**
- `EXTRA_STEP = 3`
- `predictPost(state, content, { ids, attribute, difficulty, action }) -> { chance, extraChance, sum, people: [{ id, value, modifiers }], modifiers }` (`people` sorted by `value`, highest first; `modifiers` are the shared ones)
- `rollPost(random, state, content, args) -> { ...predictPost result, success, roll, total, extra, rerolledBy, firstRoll }`

Split `modifiersFor` into personal modifiers (own traits, protective, mood, wound, age) and shared ones (ship bonuses, parts, mutiny). `predictChance` and `rollCheck` keep their results.

- [ ] **Step 1: Failing tests** (`testState`, `fixedRandom`)
  - `two people add up`: Toughness 4 and 2, difficulty 4 → `sum 6`, `chance 1`, `extraChance 0.4`; Toughness 4 alone → `chance 0.6`.
  - `a part counts once per post`: a part with `toughness +1 on shoot` and two people → sum rises by 1. Same for a trait with `shipBonuses`.
  - `nobody drags the post down`: a wounded person with Toughness 1 has `value 0`.
  - `a roll of +2 always succeeds`: sum 0, difficulty 3, `fixedRandom(2)` → `success true`, `extra 0`; `chance 0.2`.
  - `extra`: sum 6, roll 0, difficulty 3 → `extra 1`; roll −2 → `extra 0`.
  - `luck rerolls once per post`: two people with a `reroll` trait and a failed roll → only one gets `rerolledYear`.
- [ ] **Step 2:** `node --test tests/checks.test.js` → fails, `predictPost` not exported.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → all pass.
- [ ] **Step 5:** Commit `Checks: several people can share one roll`.

### Task 2: Enemy files with interactions

**Files:** Create `js/content/parse-options.js`. Modify `js/content/parse-event.js`, `parse-sheet.js`, `effects.js`, `verifier.js`. Test: `tests/parse-sheet.test.js`, `effects.test.js`, `verifier.test.js`.

**Interfaces — Produces:**
- `parseOptions(lines, start, { err, ref, combat = false }) -> options[]`, moved from `parseEvent` unchanged for events.
- `parseEffect(phrase, { combat = false } = {})`. New effects: `{ type: 'endFight' }`, `{ type: 'enemyLosesTurn' }`, `{ type: 'enemyStat', field: 'damage'|'shield'|'hull', delta }`, `{ type: 'shipShield', delta }`; `COMBAT_EFFECTS` is the set of those types. Without `combat`, they return the error `"end fight" only works in an enemy's options`, also inside `N% chance:`.
- Enemy sheets gain `interact: number|null` (null), `distance: 1`, `talk: ''`, `options: []`, `refs: []`.
- Bonuses and part risks "on negotiate" parse as action `interact`. `ACTIONS` lists `interact` instead of `negotiate`.

The description ends at a `talk:` line or the first `*`. With `combat`, `result:` fills `option.success`. These give an error with file and line: `[test: …]`, `success:`, `failure:`, `help:`, `→ combat:`, and `{target}` in an option without an `if:` about a target.

The verifier treats each enemy as `{ event: { id, refs, options, place: [] }, path: file }` alongside the events, so unknown names, memories, tags, captors and events reached from an enemy are all checked. A bad enemy reference must not disable an event of the same id.

- [ ] **Step 1: Failing tests**
  - `an enemy with interactions`: parse the Thug example from spec §6 plus a `result:` line → no errors, 3 options, `interact 3`, `distance 1`, `talk '"Talk fast."'`, description without the options.
  - `an old enemy file still parses`: defaults above; `negotiable` kept.
  - `what interactions can't have`: one case for each error listed above, checking line number.
  - `combat effects are refused in events and rewards`.
  - `"on negotiate" means interact`.
  - `the verifier reads enemies`: unknown trait in an `if:` → error with a suggestion; a memory remembered only by an enemy counts as written; a chained event reached only from an enemy gets no "no event leads here" note.
- [ ] **Step 2:** `node --test tests/parse-sheet.test.js tests/effects.test.js tests/verifier.test.js` → new tests fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` and `npm run verify` → pass, "All good!".
- [ ] **Step 5:** Commit `Enemy files can hold interactions`.

### Task 3: The turn

**Files:** Rewrite `js/rules/combat.js`. Modify `tests/simulation.test.js`. Rewrite `tests/combat.test.js`.

**Interfaces**
- Consumes: Task 1 and Task 2.
- Produces:
  - `POSTS = ['shoot', 'repair', 'flee', 'interact']`
  - `startCombat(enemyId, content, state) -> combat`: `{ enemyId, name, hull, hullMax, shield, damageBonus: 0, distance: 0, shipShield, posts, repair: 'shield', used: [], parley: null, loseTurn: false, turn: 0, charged: false, intent: { type, value }, log: [] }`. `posts` maps each post to ids; everyone starts in `shoot`.
  - `upgradeCombat(combat, state, content) -> combat`: fills what an old save lacks; safe to run twice.
  - `shipShieldMax(state, content) -> number`
  - `postStatus(state, content, combat) -> { shoot, repair, flee, interact }`, each `{ open, reason, difficulty, attribute }`; `repair` also has `shield` and `hull` as `{ open, reason }`.
  - `tidyPosts(state, content, combat)`: drops people no longer able to serve, empties closed posts, and switches the repair choice if only the other one is open.
  - `combatTurn(random, state, content, combat, { posts, repair }) -> { results: [{ post, check, lines }], lines, end, parley }`
  - `enemyTurn(random, state, content, combat) -> { lines, end }`, `finishVictory(random, state, content, combat) -> lines`, `refreshIntent(content, combat)` for Task 4.
  - `end` is `null | 'victory' | 'escaped' | 'deal' | 'captured' | 'defeat' | 'over'`.

Reasons, exact copy: `The hull is whole.` · `No spares.` · `The shield is full.` · `The ${name} won't talk.` · `There is nothing left to say.` Repair is closed only when both choices are. A person in two posts, an unknown person or a closed post throws. An empty post does nothing. Someone in Interact with no option for them: no roll, line `No one there has anything to say.` (uses `parleyOptions`, Task 4; until then treat Interact as open only for the default truce).

A successful Interact sets `combat.parley = { ids }` and returns `parley: true` **before** the enemy acts. A charge lasts until the next shot, and a lost turn keeps it. Wounds (25%) and broken parts (15%) happen only when a shot reaches the hull. Victory, prison and destruction keep today's code and text.

- [ ] **Step 1: Failing tests**
  - `everyone starts on Shoot`; children don't take posts.
  - `shooting`: starter weapon and one person at Toughness 3, roll 0 → damage 2; a sum 6 → 3. An enemy with shield 1 loses the shield first.
  - `raising the shield`: from 0 to 2 before a shot of 3 → shield 0, hull −1.
  - `the shield limit`: no part, 2; `shield 1` part starts at 1, limit 3.
  - `the shield part breaks`: limit and shield drop to 2 and at most 2.
  - `patching the hull`: +2 and 1 spare on success; failure spends nothing; closed with no spares and with a whole hull.
  - `fleeing`: distance 2 enemy → two successes escape, distance kept after a failure; escaping happens before the enemy shoots.
  - `order`: an enemy killed by Shoot never acts, and Repair spends no spare.
  - `a charge lasts until the next shot`: charge, then repair, then shoot → double.
  - `a full talk pauses the turn`: Interact succeeds → `parley true`, hull unchanged.
  - `refuses bad orders`: the same person in two posts throws.
  - `an old save continues`: a combat object with only today's fields, through `upgradeCombat` twice → playable.
  - Kept from today: defeat destroys the ship and spares those at a stop; prison; victory reward.
- [ ] **Step 2:** `node --test tests/combat.test.js` → fails.
- [ ] **Step 3:** Implement. In `simulation.test.js`, `fight` assigns each person to a random open post.
- [ ] **Step 4:** `npm test` → pass.
- [ ] **Step 5:** Commit `Combat: the whole crew takes stations`.

### Task 4: The interaction

**Files:** Create `js/rules/parley.js`. Modify `js/rules/events.js` (`chooseOption`, `previewOption`), `js/rules/combat.js`. Test: create `tests/parley.test.js`; modify `tests/simulation.test.js`.

**Interfaces — Produces:**
- `parleyOptions(state, content, combat, ids) -> [{ index, text, crew, costs, likes, dislikes, surprise, open, reason }]`, without the used ones.
- `chooseParley(random, state, content, combat, index) -> { text, applied, lines, end, next, bindings }`; `index` null is "Back to the fight".
- `chooseOption(..., whoId = null, onEffect = null)`: `onEffect(effect)` returns a line or `''` when it handled the effect, `undefined` otherwise.

How `{crew}` is found: try `ids` from the biggest contribution down, and take the first for whom `visibleOptions(asEvent, state, { crew: id }, content)` includes the option. Do not set `crewRandom`: it would search the whole ship. An enemy with no options uses one built-in option, `Negotiate a truce` with `endFight`, when `negotiable` or when someone aboard has an `interact` bonus.

`previewOption` adds costs for the new effects: `the fight ends`, `they lose this turn`, `enemy damage +1`, `shield +1`. `surprise` is true with a `random:`. An option is closed when a certain cost exceeds the resource: `You don't have 100 credits.`

After the effects, in this order: captain dead or ship lost or captive → `end 'over'`; enemy hull 0 → `'victory'` with reward; `next` event or `endFight` → `'deal'`; otherwise the enemy acts, unless it loses the turn. `combat.parley` is cleared and the index goes into `combat.used`.

- [ ] **Step 1: Failing tests**
  - `the bribe ends the fight`: −100 credits, `end 'deal'`, no reward, the enemy doesn't act.
  - `can't afford it`: 50 credits → `open false`, that reason; `chooseParley` throws.
  - `losing the turn`: hull unchanged, a new intent announced, a charge kept.
  - `enemy damage +1` changes the announced value; never below 0.
  - `enemy hull −9` wins with the reward.
  - `who has to be there`: "if: crew has trait Artist" → absent while the Artist shoots; present, with `{crew}` the Artist, when they talk beside a stronger talker.
  - `used once`: gone from the list; with all used, Interact is closed with `There is nothing left to say.`
  - `back to the fight`: nothing used, the enemy acts.
  - `chance of a combat effect`: `50% chance: end fight` works.
  - `someone leaves`: they are gone from `combat.posts` after `tidyPosts`.
  - `the captain dies`: `end 'over'`.
  - `the default truce`: negotiable enemy, difficulty 5; non-negotiable without a talker → `won't talk`.
  - `→ event:` returns `next` and `end 'deal'`.
- [ ] **Step 2:** `node --test tests/parley.test.js` → fails.
- [ ] **Step 3:** Implement; the simulation picks a random open interaction and follows `next`.
- [ ] **Step 4:** `npm test` → pass.
- [ ] **Step 5:** Commit `Combat: interactions written in the enemy's file`.

### Task 5: The screens

**Files:** Rewrite `js/ui/screen-combat.js`. Create `js/ui/screen-parley.js`. Modify `js/main.js` (import), `js/ui/router.js` (`MUSIC.parley: 'combat'`), `js/ui/screen-event.js` (`startCombat` with state), `js/ui/screen-author.js` (wrap `parley`), `js/ui/common.js` (`postSummary`), `js/core/state.js` (deleted-enemy check covers `parley`), `style.css`. Test: `tests/smoke.mjs`, `tests/state.test.js`.

**Interfaces — Consumes:** Tasks 3 and 4. Screen data: `{ combat, last, end, lines, next, bindings }` for both screens.

- Combat screen as the sketch in spec §3: one line per post with people, chance and what adds up; one row of buttons per person (`Shoot`, `Repair`, `Flee`, `Interact`, `Rest`), the current one with `aria-pressed="true"`; the shield/hull choice beside Repair; `Go!`. Closed posts are disabled and show the reason. A captain alone sees the same screen.
- Changing a post saves nothing and rolls nothing: it only redraws.
- It runs `upgradeCombat` and `tidyPosts` before drawing, and ignores a `last` from the old combat (no `results`).
- The interaction screen as the sketch in spec §6, using `talk`, `costs`, likes and dislikes as on the event screen, `???` for surprises, and `Back to the fight` last.
- The end screen's `Continue` follows `next` to an event, as the event screen does. Title for `over`: `It's over.`

- [ ] **Step 1: Failing tests**
  - `state.test.js`: a saved `parley` screen for a deleted enemy returns to the stop.
  - Smoke: put a two-person fight with the Thug in the save, reload; move the mate to Repair and check that the chance on both lines changes; reload and check nothing was rolled; click `Go!` and check a result shows. Set `combat.parley` and the `parley` screen, reload twice, and check the options remain; click the first one. Load a fight in the old format and check it draws.
- [ ] **Step 2:** `node --test tests/state.test.js`; `npm run smoke` → fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Both pass, with no console errors. Look at screenshots of both screens at 1280 and 390 px wide.
- [ ] **Step 5:** Commit `Combat screens: stations and interactions`.

### Task 6: Enemies, balance and guides

**Files:** Modify `content/enemies/*.txt`, the traits and parts that say `on negotiate` (now `on interact`), `docs/guia-do-autor.md` §5, `.claude/skills/write-event/format.md`, `.claude/skills/write-event/SKILL.md` (where it covers enemies), `README.md`. Create `tools/simulate-combat.js`. Test: `tests/balance.test.js`.

**Interfaces — Produces:** `simulate({ content, enemyId, crew, kit, policy, fights, seed }) -> { win, escape, lost, turns, long, hullLost, wounded }`, exported from the tool; policies `shoot`, `smart`, `flee`; kits `starter` and `better` (Rail Driver, Pulse Lance, Rust Shield).

The `smart` policy plays to win: it raises the shield with the best techs when the announced shot, or a charged one next turn, would reach the hull; everyone else shoots.

- [ ] **Step 1:** Write the interactions from the table in spec §7, two or three per enemy, in the tone of the existing files, with `distance` 1, 2, 1, 1. `npm run verify` → "All good!".
- [ ] **Step 2: Failing test** in `balance.test.js`, 400 fights per case, fixed seeds:
  - captain alone, starter ship, Thug: the better of `smart` and `flee` wins or escapes ≥ 70%;
  - `smart`, every enemy, crews 1–5, both kits: over 15 turns < 1%;
  - Pirate Cutter and Collector Frigate, crew 3, starter: `smart` wins more than `shoot`, or equally with less hull lost;
  - crew 3, all on Flee, Pirate Cutter: escapes on turn 1 less than half the time.
- [ ] **Step 3:** Tune the numbers in the enemy files, then `distance`, then `EXTRA_STEP`, until it passes and most `smart` fights last 3–6 turns. If a goal can't be met, report it; don't loosen the test.
- [ ] **Step 4:** Run the old combat from the commit before Task 1 in a temporary worktree for the "before" column. Save the before/after table in the plan's folder as `2026-12-23-combate-de-naves-equilibrio.md`, in Portuguese.
- [ ] **Step 5:** Update the guides. The author guide explains, in Portuguese, the four posts, every new line and effect, and has a complete example that passes the verifier.
- [ ] **Step 6:** `npm test`, `npm run verify`, `npm run smoke` → pass. Commit `Enemies: interactions, new balance and author guide`.
