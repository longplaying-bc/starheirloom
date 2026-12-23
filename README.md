# Heirs of the Stars

A text-based roguelike about a family, a battered ship, and a treasure that may take
generations to find. Each captain lives one life — tragic, funny, heroic — and when
they die, a child or a loyal crew member takes the helm, keeping the ship, the clues
and the family name.

## Playing

- **Online:** once published, the game lives at `https://<your-user>.github.io/<repo>/`.
- **On your computer:** install [Node.js](https://nodejs.org), then in this folder run
  `node tools/server.js` and open http://localhost:8080.

The game saves itself in the browser after every action. There is one save per
dynasty and no going back. To continue on another computer, use **Export save file**
on the title screen and **Import save file** on the other machine.

## Writing events (no programming needed)

Everything the game says lives in plain text files in `content/`:

| Folder | What |
|---|---|
| `content/events/` | the stories (one file per event) |
| `content/traits/` | character traits |
| `content/parts/` | ship parts |
| `content/enemies/` | things you fight |
| `content/places/` | kinds of stops and their names |
| `content/names/` | names: `women.txt`, `men.txt`, `neutral.txt` (about 1 in 4 men and women get one), `surnames.txt` and `nicknames.txt` (for recruits), `ships.txt` |

The universe and its design rules are in `docs/universo.md` (in Portuguese). The full format is in `.claude/skills/write-event/format.md`. A complete example:
`content/events/station/old-debt.txt`.

### Crew and relations

Every pair of people has one relation number, from −10 to +10, shown as a band:
✖ hates · ☹ dislikes · · neutral · ☺ friends · ♥ close/devoted.

- **Talking:** at a stop, click a crew member (2 days, once per person per stop). If they
  agree, the game picks an event from `content/events/interactions/` (`place: crew`);
  if they refuse, one from `content/events/busy/` (`place: busy`).
- **On their own:** people who hate the captain may steal, people who dislike the captain
  may desert, crew who hate each other fight, crew who are close fall in love. Write what
  happens in `content/events/happenings/` (`place: theft`, `desertion`, `fight`, `romance`).
  With nothing written, a short line in the game does the job.
- **Mutiny:** when enough of the crew dislikes the captain, they may rise. Write it in
  `content/events/mutiny/` (`place: mutiny`); the retake in `content/events/retake/`.
- **Prison:** `- {pilot} imprisoned by police` (or anyone). One `place: prison` event a week
  (`content/events/prison/`) until `- {pilot} freed` or death.
- **Promises:** `promise: see_homeworld within 6 months`, kept with `keep promise: see_homeworld`.
- **Loyal:** a trait with `loyal: yes` never steals, deserts or leaves with a new captain.
- **Heirs:** children, or crew who are at least friends with the captain.

### Ship combat

Each turn the enemy says what it will do, and you split the crew between **Shoot** (Toughness),
**Repair** (Tech: shield or hull), **Flee** (Piloting) and **Interact** (Charm). People on the same
post add up and share one roll. Interact opens the options written in the enemy's file: see
"Enemies" in the format reference, or section 5 of `docs/guia-do-autor.md`.

Fights between people work the same way, with **Attack**, **Help**, **Flee** and **Interact**. Everyone
has a life of 2 + Toughness, and whoever drops to 0 is out, wounded. The foes are in `content/foes/`,
and the event that starts the fight says how it ends (section 5.5 of the guide).

### The easy way: ask Claude
Open this project with Claude Code and describe your event however you like, in
English or Portuguese:

> escreve esse evento: Nome do evento - Dívida antiga / estação espacial / ativa quando
> um tripulante tem o traço Ex-contrabandista ou apostador / texto: um homem mal-encarado
> com olho biônico bloqueia a rampa… / opções: pagar a dívida - tripulante fica mais leal…

Claude will ask about anything unclear (how much is "X"?), write the file, check it,
and tell you how to try it.

### Editing directly on GitHub
1. Open the file on github.com and click the pencil icon.
2. Make your change and click **Commit changes**.
3. In about a minute the online game updates by itself.
4. If you made a mistake, the **Actions** tab shows a red ✗ with the file, the line
   and what's wrong (e.g. `trait "Gamblr" doesn't exist — did you mean "Gambler"?`).
   The online game keeps the last working version until you fix it.

### Trying your event
Add `?author` to the game address (e.g. `http://localhost:8080/?author`). The author
tools list any problems, show every event, and let you set the crew's traits, the
captain's age, credits and memories, then **Run this event**. Nothing there touches
your real save.

## Art and music

Art is optional: anything missing shows a placeholder box with the file name it expects.
Use small pixel-art PNGs (they're scaled up crisply), 128×128 pixels shown:

| What | File |
|---|---|
| a kind of stop | `art/places/<type>.png` — `station`, `planet`, `moon`, `merchant_ship`, `ruin`, `asteroids` |
| an event | `art/events/<event file name>.png` — e.g. `art/events/old-debt.png` |
| an enemy | `art/enemies/<name>.png` — e.g. `art/enemies/thug.png`, `art/enemies/pirate_cutter.png` |

Music loops by situation: `audio/place.mp3`, `audio/travel.mp3`, `audio/combat.mp3`,
`audio/death.mp3`. Missing files are simply silent.

## For developers

- `npm test` — rule and content tests (Node 22, no dependencies)
- `npm run verify` — check all content files
- `npm run combat` and `npm run fight` — play hundreds of ship fights and fights on foot, to balance them
- `npm run smoke` — browser smoke test (needs Playwright)
- Design: `docs/design/`, implementation plan: `docs/superpowers/plans/`
