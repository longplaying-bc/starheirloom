# Content format reference

All content lives in `content/` as plain `.txt` files. Lines starting with `//` are
comments. Indentation can be spaces or tabs. Names are matched ignoring case and
accents, so `Ex-Smuggler`, `ex-smuggler` and `EX-SMUGGLER` are the same trait.

## Events — `content/events/<theme>/<id>.txt`

```
# Old Debt                                  ← title (required, first line)
place: station                              ← where it can happen (see below)
condition: crew has trait Ex-Smuggler or Gambler   ← optional, repeatable
weight: 10                                  ← optional: how common (default 10)
unique: yes                                 ← optional: happens only once per dynasty

A man with a bionic eye blocks the ramp.    ← the story text (any length)
"{crew}, long time no see. You still owe me 300 credits."

* Pay the debt                              ← an option starts with *
  - credits -300                            ← effects start with -
  - {crew} loyalty +2
  - remember: debt_paid

* Pretend not to know him  [test: Charm 4]  ← an option with a skill test
  success: He hesitates, then walks off grumbling.
  failure: He draws a gun. → combat: thug   ← → (or ->) jumps to a fight or event

* Offer a bribe
  if: credits >= 100                        ← option only shown when true
  - credits -100
  success: He pockets it and leaves.        ← text shown after an option without a test
```

Effects can also go under `success:` / `failure:` — indent them more than that line.
Effects that happen either way go **above** `success:` / `failure:`:

```
* Fight  [test: Combat 3]
  - time +1 weeks           ← happens whatever the result
  success: You win.
    - credits +50
  failure: You lose.
    - {pilot} wounded
```

### Places
`station`, `planet`, `moon`, `merchant_ship`, `ruin`, `asteroids` (stop types),
`travel` (between stops), `any` (any stop or travel), `desperate` (out of fuel or
food), `clue` (when investigating a stop that hides a clue). Several: `place: station, planet`.

### Names in text
`{pilot}` the captain · `{crew}` a crew member (the one who matched the condition, or a
random adult aboard) · `{target}` another crew member · `{place}` the current stop.

### Attributes (for tests and effects)
`piloting` (flying, fleeing), `toughness` (fighting, shooting, enduring), `tech` (fixing, science, decoding), `charm` (talking, bargaining) — values 1 to 5.
A test adds the attribute, trait/part bonuses and a roll from −2 to +2; success if the total
reaches the difficulty. The player chooses who does it.

### Conditions
| Write | Meaning |
|---|---|
| `crew has trait X or Y` | someone aboard has one of the traits (becomes `{crew}`) |
| `crew is lover` / `crew is spouse` | the captain's partner is aboard (becomes `{crew}`) |
| `pilot has trait X` | the captain has the trait |
| `pilot age > 50` | also `<`, `>=`, `<=`, `=` |
| `pilot in romance` / `pilot not in romance` | |
| `credits >= 100` | also `fuel`, `supplies`, `spares`, `cargo`, `hull` |
| `crew size >= 3` | people aboard besides the captain |
| `remembers X` / `does not remember X` | a memory set by any earlier event |
| `clues >= 2` | clues found so far |
| `has part X` | installed or in the hold |

### Effects
| Write | Meaning |
|---|---|
| `credits -300` | also `fuel`, `supplies`, `spares`, `cargo`, `hull` (hull 0 destroys the ship!) |
| `{crew} loyalty +2` | also `mood`, or an attribute (`{pilot} charm +1`) |
| `{crew} gains trait "Resentful"` / `{crew} loses trait "Resentful"` | |
| `{crew} wounded` / `{crew} dies` | |
| `relation {pilot} {crew} +2` | friendship (−10..+10) |
| `romance {pilot} {crew}` / `marry {pilot} {crew}` | married couples aboard can have children |
| `remember: debt_paid` / `forget: debt_paid` | world memory; lasts across generations |
| `clue` | the player finds the next clue toward the treasure |
| `chronicle: Paid an old debt.` | a line for this life's chronicle |
| `recruit` / `recruit with trait Gambler` | a new crew member joins (if there's a berth) |
| `gain part Old Cannon` / `break random part` | |
| `time +2 months` / `time +3 weeks` | |
| `→ combat: Thug` / `→ event: old-debt-returns` | continue into a fight or another event (by file name) |

## Traits — `content/traits/<name>.txt`
```
# Gunner
bonus: toughness +1 on shoot     ← repeatable; "on" one of: shoot, repair, flee, negotiate (omit = always)
clashes: Coward                 ← relations sour while both are aboard
likes: Gambler                  ← relations improve while both are aboard
inheritable: yes                ← can children get it? (default yes)
birth chance: 10                ← % chance a newborn gets it fresh (default 10)

Talks to the cannons. The cannons seem to listen.
```

## Parts — `content/parts/<name>.txt`
```
# Unstable Reactor
slot: utility                   ← weapon, engine, shield or utility
effect: engine +1               ← damage, shield, engine, berths, cargo (repeatable)
bonus: tech +2 on repair
risk: 15% internal damage on repair
price: 200

Hums. Sometimes screams.
```

## Enemies — `content/enemies/<name>.txt`
```
# Thug
hull: 4
damage: 1
shield: 0
intents: shoot, board, shoot    ← shoot, charge (next shot doubles), repair, board (wounds someone)
reward: credits +80, spares +1  ← effects, comma separated
negotiable: yes

A hired gun in a borrowed skiff.
```

## Places — `content/places/<type>.txt`
```
# Station
type: station
actions: trade, repair, recruit, rest, explore
names: Kessa Port, Glass Ring, Anchorage Nine

Rings of steel, docks that smell of fuel and fried noodles.
```

## Names — `content/names/people.txt`, `content/names/ships.txt`
One name per line.
