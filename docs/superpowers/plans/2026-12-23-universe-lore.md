# Universe Lore Implementation Plan

**Goal:** A lore guide plus four events that put the Throne, the Loom, the Houses and the Syndicate in play.
**Architecture:** Content files only; no engine changes. Forces interact through world memories.
**Tech Stack:** content `.txt` format, Node test runner.
**Spec:** `docs/superpowers/specs/2026-12-23-universe-lore-design.md`

## Global Constraints
- Game text in English, author docs in Portuguese. `npm run verify` has no ERROR; `npm test` passes.
- Rules and memory names as in `docs/universo.md`.

## Review Focus
- No children aboard: the Loom event never appears.
- A child given away stays alive and can be chosen as heir.
- A captain with no money can always get out of the Tithe event.
- A favor used against the Tithe is spent.
- After betraying Halden, no more jobs from them.

### Task 1: Guide
- [x] `docs/universo.md`; point to it from the write-event skill, README and author guide.
### Task 2: Events
- [x] Tests for the Review Focus in `tests/universe-events.test.js`; see them fail.
- [x] Enemy `tithe-cutter`; events `station/the-tithe`, `planet/the-loose-thread`,
  `planet/a-wedding-between-houses`, `station/a-small-favor`; edit `a-warrant`, `the-prophet`.
- [x] `npm test`, `npm run verify`.
