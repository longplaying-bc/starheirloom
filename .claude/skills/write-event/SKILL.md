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
   Read `docs/universo.md` too: the universe (Throne, Loom, Houses, Syndicates, Margin), its design
   rules, what must stay unexplained, and the memories its forces use. When an event adds a memory
   about one of them, add it to the table there.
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
   - "ele/ela" for a person → `{crew:he}`, "dele/dela" → `{crew:his}`, "o/a (objeto)" → `{crew:him}`;
     after a pronoun use `{crew:is}`/`{crew:was}`/`{crew:has}` so "they are" stays correct
   - "se for mulher/homem/não binário" → `condition: crew is a woman` / `crew is a man` / `crew is nonbinary`
   - each "Opção:" → `* Option text`, with its effects as `- effect` lines
   - "fica mais leal" / "pontos de amizade" → `relation {crew} {pilot} +N` (there is no loyalty: one relation number)
   - "ele lembra que você pagou" → `remember: some_key` (short, lowercase, underscores)
   - "se der certo / se der errado" with a skill → `[test: Attribute N]` + `success:` / `failure:`
   - "apostar" → `tags: gamble`; "ser gentil / bondoso" → `tags: kind`; "ser cruel / grosseiro" → `tags: cruel`;
     "partir pra briga" → `tags: violent`; "trair a confiança" → `tags: betrayal`; "vingança" → `tags: revenge`;
     "com cuidado" → `tags: careful`; "arriscado" → `tags: risky`; "mexer na máquina" → `tags: tinker`;
     "ganância / lucro" → `tags: greed`; "mentir / blefar" → `tags: lie`; "rezar / fé" → `tags: faith`; "roubar" → `tags: theft`; "beber / álcool" → `tags: drink`;
     "fogo / explodir / queimar" → `tags: fire`; "animais / criaturas" → `tags: creature`; "estudar / ler / pesquisar" → `tags: study`;
     "apreciar algo belo / arte / festa" → `tags: beauty`; "plantas / ervas / jardim" → `tags: plants`;
     "obedecer / pagar o Trono / cooperar com a polícia" → `tags: obey`; "desafiar / sonegar / fugir do Trono" → `tags: defy`
   - "se estiver triste / de mau humor" → `condition: crew mood <= 3`; "tripulação animada" → `condition: ship mood >= 7`
   - "todos com o traço X ganham humor" → `- everyone with trait X mood +N`; "X fica irritado com o capitão" →
     `- relation {pilot} everyone with trait X -1`; "só se tiver X a bordo (sem nomear)" → `if: someone aboard has trait X`;
     "X impede isso" → `if: nobody aboard has trait X`; "cura um ferido" → `- heal someone wounded`;
     "parceiro / namorado(a) / cônjuge do capitão" → `crew is partner`;
     "direcionar para outro evento / pergunta / continuação" → `→ event: id` + `place: chained` no evento seguinte;
     a test inside a chance ("chance de X, aí teste de Y") → a `random:` that goes `→ event:` to a chained event with the test
   - "chance de A; ou B; ou C" (sem teste) → one `random:` block per outcome
   - "passa N dias / semanas / meses" → `- time +N days` / `weeks` / `months`
   - "todo mundo fica mais feliz" → `- everyone mood +1`; "melhora a relação de todos" → `- relation everyone +1`
   - "quando clicar no tripulante / interação / conversa" → `place: crew` (add `condition: crew age >= 16`,
     or `crew age < 16` for children); "recusa / está ocupado" → `place: busy`
   - "rouba" → `place: theft`; "deserta / abandona a nave" → `place: desertion` (with `- {crew} leaves`);
     "briga" → `place: fight`; "se apaixonam" → `place: romance` (`{crew}` and `{target}` are the pair)
  - "motim / amotinados" → `place: mutiny` (`{crew}` = o líder); "na prisão / na cela" → `place: prison`;
    "retomar a nave" → `place: retake`; "preso por X" → `- {pilot} imprisoned by X`; "libertado / solto /
    foge da cela" → `- {pilot} freed`; "expulsa / mata / perdoa os amotinados" → `- mutineers leave` /
    `- mutineers die` / `- forgive mutineers`; "foge numa nave precária" → `- lose ship`;
    "sequela" → `- {pilot} gains trait "Bad Leg"` (sequelas são traços em content/traits/);
    "vingança / o amotinado volta" → `condition: remembers mutineers_expelled` (ou `mutineers_executed`,
    `mutineers_forgiven`, `ship_lost_to_mutiny`, `imprisoned_by_mutineers`), com `{leader}` = o líder do
    motim; "foi amotinado" → `condition: crew was a mutineer`;
    "fantasma / quem ficou para trás na cápsula de fuga" → `condition: remembers left_crew_behind`, com
    `{lost}` = o tripulante perdido mais próximo do capitão (`remembers escaped_in_pod` = usou a cápsula)
   - "se forem amigos / próximos / devotos / se não gostar / se odiar" → band conditions
     (`crew is friends with pilot`, `crew dislikes target`, …); "o tripulante ajuda" at +8 → an option
     with `if: crew is devoted to pilot`
   - "promete X em N meses" → `promise: x within N months`; "cumpre a promessa" → `keep promise: x`
     with `condition: promised x`; "se quebrou a promessa" → `condition: crew broke promise x`
   - "leal (nunca trai)" → a trait sheet with `loyal: yes`; `condition: crew is loyal`
   - anything romantic with the captain → add `condition: crew is not family` and `condition: pilot age >= 16`
   - every promise needs some event that keeps it (`keep promise:`), or it will always break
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
   kebab-case). Crew interactions go in `interactions/`, refusals in `busy/`, and
   theft/desertion/fight/romance in `happenings/`. Follow-ups (`place: chained`) go in
   `chained/<main-event-id>/` — one folder per main event, never next to the main event. Run `node tools/verify.js` and fix every ERROR until it prints "All good!".
   Notes about memories that are never checked are fine when the author plans a follow-up.

5. **Offer what's missing.** If the event mentions a trait, part or enemy that doesn't
   exist, offer to create its sheet (formats in `format.md`), then verify again. A new enemy
   or foe should come with 2–3 interactions. People fight on foot (`→ fight:`), ships with `→ combat:`.

6. **Show and suggest a test.** Show the final file, summarize the choices you made in one
   short list, and tell the author they can try it at the game address with `?author`
   at the end (Author tools → pick the event → set the crew's traits → "Run this event").

## When the author asks what to write

Ideas for crew interactions (spec §5.4), to offer as a list:
- for anyone: share a meal, talk about home, teach me something, a quiet watch, complaint about the food, a bad dream;
- for a trait: Gambler, Obsessive, Reckless, Coward, Stargazer, Hothead, Gentle, Loyal;
- with a third person (`{target}`): a prank, a surprise birthday, matchmaking, mediating a feud;
- requests and promises: borrow credits, see my homeworld, find a part I need;
- refusals (`place: busy`): fixing the reactor, wants to be alone, still angry about something.
Examples to copy: `content/events/interactions/`, `busy/`, `happenings/`.

## Reviewing an existing event

Read it, run the verifier, and report problems in plain language: unclear options,
options with no consequence, tests without both outcomes, tone drift, memories that
are set but never used. Propose fixes; change the file only after the author agrees.
