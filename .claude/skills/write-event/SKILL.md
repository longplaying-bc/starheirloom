---
name: write-event
description: Turn the author's free-form description of a Heirs of the Stars event (often written in Portuguese, e.g. "Nome do evento - Dívida antiga / estação espacial / ativa quando…") into a valid content file, or create/review traits, ship parts and enemies. Use when the author says "write/create/turn this into an event", "escreve/cria esse evento", "new trait", "nova peça", "review event X", or pastes an event idea.
---

# Write an event for Heirs of the Stars

The author writes stories; you turn them into content files the game can read.
The author does not program. Talk to them in the language they used (usually
Portuguese), but **everything you write into the game is in English**.

## Steps

1. **Read the reference.** Open `.claude/skills/write-event/format.md` in this folder.
   Then list what already exists, so you reuse names exactly:
   - traits: `content/traits/*.txt` (the `# Name` line is the name)
   - parts: `content/parts/*.txt`
   - enemies: `content/enemies/*.txt`
   - memories: `grep -rhoE "(remember|forget): *[a-z_0-9-]+|remembers [a-z_0-9-]+" content/events`

2. **Convert the description.** Map what the author wrote to the format:
   - "Nome do evento - X" → `# Title` (translated naturally, keep their flavor)
   - "estação espacial", "planeta", "lua", "ruína", "asteroides", "nave mercante",
     "durante a viagem", "em qualquer lugar", "quando está sem combustível/comida", "pista"
     → `place: station | planet | moon | ruin | asteroids | merchant_ship | travel | any | desperate | clue`
   - "ativa quando um tripulante tem o traço A ou B" → `condition: crew has trait A or B`
   - "Tripulante com o traço tal" in the text → `{crew}`; the captain → `{pilot}`
   - each "Opção:" → `* Option text`, with its effects as `- effect` lines
   - "fica mais leal" / "pontos de amizade" → `relation {crew} {pilot} +N` (there is no loyalty: one relation number)
   - "ele lembra que você pagou" → `remember: some_key` (short, lowercase, underscores)
   - "se der certo / se der errado" with a skill → `[test: Attribute N]` + `success:` / `failure:`
   Translate the prose into natural English that keeps the author's tone (a mix of
   absurd humor, pulp adventure and real drama; see `content/events/station/old-debt.txt`).

3. **Ask before inventing.** Do not silently pick numbers or names that matter. In ONE
   message, ask about everything open, each with a proposed default, e.g.:
   - "Quanto é o X da dívida? Sugiro 300 créditos."
   - "Qual a dificuldade do teste de Charm? Sugiro 4 (≈60% para alguém mediano)."
   - "O traço 'Apostador' ainda não existe. Crio 'Gambler' novo, ou uso um parecido?"
   - "Quem é o tripulante do texto: o que tem o traço (padrão) ou qualquer um?"
   Difficulty guide: 2 easy · 3 normal · 4 hard · 5 very hard · 6+ heroic (attributes are 1–5, roll −2..+2).
   If the author says "pode decidir" / "you decide", use your defaults.

4. **Save and verify.** Write `content/events/<theme>/<id>.txt` (theme = the place folder:
   station, planet, ruin, asteroids, travel, desperate, clue, crew; id = title in
   kebab-case). Run `node tools/verify.js` and fix every ERROR until it prints "All good!".
   Notes about memories that are never checked are fine when the author plans a follow-up.

5. **Offer what's missing.** If the event mentions a trait, part or enemy that doesn't
   exist, offer to create its sheet (formats in `format.md`), then verify again.

6. **Show and suggest a test.** Show the final file, summarize the choices you made in one
   short list, and tell the author they can try it at the game address with `?author`
   at the end (Author tools → pick the event → set the crew's traits → "Run this event").

## Reviewing an existing event

Read it, run the verifier, and report problems in plain language: unclear options,
options with no consequence, tests without both outcomes, tone drift, memories that
are set but never used. Propose fixes; change the file only after the author agrees.
