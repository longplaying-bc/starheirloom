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
same crew: yes                              ← optional, chained events: {crew} stays who acted in the event before; nobody else steps up
show: 3                                     ← optional: at most 3 of the options about a person ("if: crew has trait X", or about {target}: "if: target has trait X", "if: target age >= 16"), at random, each from a different person (a {target} is never {crew}); the other options always show

A man with a bionic eye blocks the ramp.    ← the story text (any length)
"{crew}, long time no see. You still owe me 300 credits."

* Pay the debt                              ← an option starts with *
  - credits -300                            ← effects start with -
  - relation {crew} {pilot} +2
  - remember: debt_paid

* Pretend not to know him  [test: Charm 4]  ← an option with a skill test
  success: He hesitates, then walks off grumbling.
  failure: He draws a gun. → combat: thug   ← → (or ->) jumps to a fight or event

* Offer a bribe
  if: credits >= 100                        ← option only shown when true
  - credits -100
  success: He pockets it and leaves.        ← text shown after an option without a test
```

**The player sees the sure things before choosing.** Under each option the game shows what
surely happens: costs, time, wounds, who leaves, and who aboard will like or hate it (mood
and relation with the captain, from effects and from trait reactions to the option's tags).
Effects under a test's `success:`/`failure:` or under `random:` stay a surprise; so do the
effects under `success:` of an option without a test only when it has `random:` blocks.
Put an effect above `success:` when the player should weigh it; under it when it should surprise.

Effects can also go under `success:` / `failure:` — indent them more than that line.
Effects that happen either way go **above** `success:` / `failure:`:

```
* Fight  [test: Toughness 3]
  - time +1 weeks           ← happens whatever the result
  success: You win.
    - credits +50
  failure: You lose.
    - {pilot} wounded
```

For "one of these things happens, by chance", use `random:` blocks instead of a test. One of them
is picked (each equally likely); effects above them happen whatever is picked. `random:` can't be
mixed with a test or with `success:` / `failure:` in the same option.

```
* Accept the tea
  - time +2 days            ← happens whatever is picked
  random: He talks about fuel lines for an hour.
    - fuel +1
  random: The story is sad.
    - {pilot} mood -1
```

To make one outcome likelier, write it twice. An outcome can have its own `if:` (indented under it):
it can only be drawn when that is true. An outcome with `if: crew has trait Artist` (or `crew is partner`)
names whoever fits as its `{crew}`, like options do (below). To keep `{crew}` (say, the racer) and bring in
someone else, use `if: target has trait Hothead`: `{target}` becomes an adult of the crew with the trait, never `{crew}`.
Any `if:` about `{target}` in an outcome picks it: `if: target age < 16` picks a child; `if: crew dislikes target`
looks for a pair who dislike each other (a `{crew}` picked at random may change). If nobody fits, that outcome isn't drawn.
A child never becomes `{crew}` or `{target}` through a trait.

**Options for someone with a trait.** An option with `if: crew has trait Drunk` is about whoever
aboard has that trait, the captain included: if the event's `{crew}` (picked at random) doesn't have
it, that option's `{crew}` is someone who does (maybe the captain; then `relation {pilot} {crew}` does nothing).
An event whose `{crew}` only appears in such options can also happen to a captain sailing alone. So several such options can show up together, each with its own
person. The one clicked in a `place: crew` event (or the thief, the deserter...) is never swapped.

**Help.** `help: Botanist +1` under an option with a test: if anyone aboard has the trait (the one
taking the test included), the test gets +1, once (shown as "Ana (Botanist)" or "Ana (Botanist) helps").
Several traits: `help: Medic or Botanist +1`.

**Who tries it.** An option whose text names `{crew}` ("{crew} shoots the slab") is tried by `{crew}`.
When `{crew}` was picked at random, the player may pick anyone else who fits the option's `if:` lines
(e.g. any Gunner aboard, captain included), and that person becomes `{crew}` for the result. An option
that names only `{pilot}` is always tried by the captain. An option with a test whose text names `{crew}`
("{crew} takes the helm") can also be taken by a captain sailing alone, who then is `{crew}`.

### Tags: options that go with or against a trait
Give an option `tags:` and the crew with matching traits react (see `when chosen` / `when refused`
in Traits). Tags in use: `gamble`, `kind`, `cruel`, `violent`, `betrayal`, `revenge`, `careful`,
`risky`, `tinker`, `greed`, `lie`, `faith`, `theft`, `drink`, `fire`, `creature`, `study`, `beauty`, `plants` (Botanist: Tech +2 in tests of those options), `rude`,
`obey` (pay, cooperate with or bow to the Throne), `defy` (dodge, refuse or fight it). A tag no trait reacts to gets a note from the checker.

```
* Bet the week's pay
  tags: gamble, risky
  - credits -20
```

### Places
`station`, `planet`, `moon`, `merchant_ship`, `ruin`, `asteroids` (stop types),
`travel` (between stops), `any` (any stop or travel), `desperate` (out of fuel or
food), `clue` (when investigating a stop that hides a clue). Several: `place: station, planet`.
`chained`: never happens on its own, only through `→ event:` from another event (a follow-up,
a request, a second roll). It keeps the people of the event that led to it: `{crew}` stays the same.
**Chained events live in `content/events/chained/<main event>/`** (e.g. `chained/the-lone-flower/the-roots-give-way.txt`),
and only there: the checker gives an ERROR for a `place: chained` event elsewhere, or a file in
`chained/` without `place: chained`, and a note for a chained event nothing leads to yet.

**Crew places** (`place: any` never matches these; folders in brackets are the usual home):
| Place | When | `{crew}` / `{target}` |
|---|---|---|
| `crew` [interactions/] | the player clicks a crew member at a stop and they agree to talk | the one clicked / anyone else aboard |
| `busy` [busy/] | the player clicks and they refuse (keep it short) | the one clicked |
| `theft` [happenings/] | someone who **hates** the captain steals (5% a month) | the thief |
| `desertion` [happenings/] | someone who **dislikes** the captain wants out (15% on arrival) | the deserter — use `- {crew} leaves` if they go |
| `fight` [happenings/] | two crew who **hate** each other come to blows (8% a month) | the two fighters |
| `romance` [happenings/] | two adult crew who are **close** fall for each other (5% a month) | the two lovers |
| `mutiny` [mutiny/] | enough of the crew turns on the captain (see below) | the leader / one of the loyal |
| `prison` [prison/] | one per week while the captain is imprisoned | someone from the crew who could show up |
| `retake` [retake/] | the captain got out of the hold; the mutineers still hold the ship | the leader |

A written theft/desertion/fight/romance event replaces the game's short fallback, so it must
say what happens. Children (under 16) never steal, desert, fight or fall in love on their own;
people with a `loyal: yes` trait never steal or desert. **A child clicked at a stop only gets
`place: crew` events that ask about `crew age`** (e.g. `condition: crew age < 16`), so give
interactions for adults `condition: crew age >= 16`.

### Names in text
`{pilot}` the captain · `{crew}` a crew member (the one who matched the condition, or a
random adult aboard) · `{target}` another crew member · `{place}` the current stop.

**Pronouns.** For now everyone is a man or a woman; about one in four gets a name from
`neutral.txt`, so don't guess gender from a name: use the pronouns. (Nonbinary is kept for later, e.g.
aliens; the column below is ready for it.) Write pronouns with the person's role:
| Write | man | woman | nonbinary |
|---|---|---|---|
| `{crew:he}` | he | she | they |
| `{crew:him}` | him | her | them |
| `{crew:his}` | his | her | their |
| `{crew:is}` / `{crew:was}` / `{crew:has}` | is / was / has | is / was / has | are / were / have |
Capitalize to start a sentence: `{crew:He} {crew:is} gone.` → "She is gone." / "They are gone."
Same with `{pilot:…}` and `{target:…}`. Verbs right after a pronoun need `{crew:is}` etc. so
"they" reads right; for other verbs, prefer the name (`{crew} laughs`).

### Attributes (for tests and effects)
`piloting` (flying, fleeing), `toughness` (fighting, shooting, enduring), `tech` (fixing, science, decoding), `charm` (talking, bargaining) — values 1 to 5.
A test adds the attribute, trait/part bonuses and a roll from −2 to +2; success if the total
reaches the difficulty. The player chooses who does it.

### Mutiny and prison
**When a mutiny happens.** Once a month, if at least 2 adults aboard dislike or hate the
captain and they are at least half the adults (Loyal people never count), a mutiny may start:
1% a month for each one who dislikes, 3% for each one who hates, at most 12%. Never again
within 12 months of the last one (the memory `mutiny`).

**Sides.** Mutineers: the unhappy, plus anyone close to one of them who isn't friends with the
captain. Leader: whoever hates the captain most (`{crew}`). Loyal: friends of the captain and
the captain's family. Everyone else is neutral. Children are on no side. In mutiny and retake
events only the captain or a loyal person can take a test, and every test gets **+1 per loyal**
and **−1 per mutineer besides the leader** (shown like the other bonuses).

**A mutiny event must end the mutiny** in every option (the verifier notes it if not):
`- mutineers leave` (thrown off), `- mutineers die` (executed), `- forgive mutineers` (they stay;
their relation with the captain goes up to at least −2), `- {pilot} imprisoned by mutineers`, or
`- {pilot} dies`.

**Prison.** Any event can imprison the captain: `- {pilot} imprisoned by police` (or `bandits`,
`the Hive`, anything). Every week the game shows one `place: prison` event; separate them with
`condition: captor is police` / `captor is not mutineers`. In prison only the captain takes tests,
unless the option names `{crew}`. A prison event frees the captain with `- {pilot} freed`; wound
them, scar them (`- {pilot} gains trait "Bad Leg"`) or kill them with the usual effects. With no
event that fits, the week passes with a short line; after half a year, there's a 10% chance a
week that they simply walk free.
- **Held by mutineers:** the ship keeps flying (a new stop every 2 months). Once freed, a
  `place: retake` event: `- retake ship` (then `mutineers leave`, `mutineers die` or
  `forgive mutineers`; if you say nothing, they leave), or `- lose ship` (the captain flees in a
  small, battered ship with the loyal and the family; fuel 2, supplies 4, no credits).
- **Held by anyone else:** the ship waits at the stop. Every month, crew who dislike the captain
  may desert. A rescue is just a prison event, e.g. `condition: crew is close to pilot`.
- If the captain dies held by mutineers, they keep the ship; the heir starts in the small one.

**Remembering the mutiny (revenge, a second betrayal...).** The game remembers how the latest
mutiny ended, as memories you can check with `remembers X` (a new mutiny replaces them; they last
across generations until an event says `forget: X`):
`mutiny` (any mutiny), `mutineers_expelled`, `mutineers_executed`, `mutineers_forgiven`,
`ship_lost_to_mutiny`, `imprisoned_by_mutineers` (also kept if the captain later got out).
`{leader}` names the leader of that mutiny anywhere in the text, even if they are long gone
(pronouns: `{leader:he}`, `{leader:his}`...). Everyone who took part is marked for good:
`condition: crew was a mutineer` (or `was not a mutineer`), and `condition: crew is the mutiny
leader` picks the leader if they are aboard (say, forgiven). Example:
`content/events/station/the-mutineer-returns.txt`.

### Conditions
| Write | Meaning |
|---|---|
| `crew has trait X or Y` | an adult aboard has one of the traits (becomes `{crew}`) |
| `target has trait X or Y` | in an option or outcome `if:`: an adult of the crew, not `{crew}`, with the trait (becomes `{target}`) |
| `crew is lover` / `crew is spouse` | the captain's partner is aboard (becomes `{crew}`) |
| `pilot has trait X` | the captain has the trait |
| `pilot does not have trait X` | also `crew does not have trait X` |
| `someone aboard has trait X or Y` / `nobody aboard has trait X` | anyone aboard, captain included; names nobody |
| `someone in the crew has trait X or Y` / `nobody in the crew has trait X` | the same, without the captain (and without children) |
| `someone is wounded` | anyone aboard |
| `crew is the captain` / `crew is not the captain` | after an option or outcome picks `{crew}` by trait, whether it landed on the captain |
| `crew is partner` | the captain's lover or spouse (becomes `{crew}`) |
| `pilot age > 50` | also `<`, `>=`, `<=`, `=` |
| `pilot in romance` / `pilot not in romance` | |
| `credits >= 100` | also `fuel`, `supplies`, `spares`, `cargo`, `hull` |
| `crew size >= 3` | people aboard besides the captain |
| `remembers X` / `does not remember X` | a memory set by any earlier event |
| `clues >= 2` | clues found so far |
| `crew is devoted to pilot` | relation bands — see below; any of `pilot`, `crew`, `target` on either side |
| `crew is close to pilot` / `crew is friends with target` / `crew is neutral to pilot` | |
| `crew dislikes pilot` / `crew hates target` | |
| `relation crew pilot >= 5` | the exact number (−10..+10), for fine cases |
| `crew age < 16` | also `pilot age`, `target age` |
| `crew mood <= 3` | also `pilot mood`, `target mood` (0..10; 5 is normal) |
| `ship mood >= 7` | the average mood of everyone aboard |
| `crew is loyal` | someone with a `loyal: yes` trait |
| `promised see_homeworld` | someone the captain made that promise to (becomes `{crew}`) |
| `crew broke promise see_homeworld` | the captain broke that promise to them |
| `crew is family` / `crew is not family` | the captain's parent, child or sibling |
| `crew has a nickname` / `crew has no nickname` | also `pilot` and `target` |
| `crew is a woman` / `crew is a man` / `crew is nonbinary` | also `pilot`, `target`, and `is not a …` |
| `has part X` / `does not have part X` | installed or in the hold |
| `mutineers outnumber loyal` / `loyal outnumber mutineers` | during a mutiny |
| `crew is a mutineer` / `target is not a mutineer` | during a mutiny |
| `mutineers >= 3` | how many mutineers are still aboard |
| `crew was a mutineer` / `crew is the mutiny leader` | after a mutiny (see "Remembering the mutiny") |
| `captor is police` / `captor is not mutineers` | in prison: who holds the captain |
| `prison weeks >= 10` | in prison: how long so far |

A condition that names `{crew}` or `{target}` before anyone is chosen picks someone aboard who
fits it. **Relation bands:** hates ≤ −7 · dislikes ≤ −3 · neutral −2..+2 · friends ≥ +3 ·
close ≥ +6 · devoted ≥ +8. "friends" also matches close and devoted; "dislikes" also matches
hates. On screen: ♥ devoted/close, ☺ friends, · neutral, ☹ dislikes, ✖ hates. Put a
helping hand on an option with `if: crew is devoted to pilot`. An option `if:` that names
`{target}` makes the game choose a `{target}` who fits it, when someone does.

`romance` and `marry` never work between relatives or with anyone under 18, whatever the event
says, but still add `condition: crew is not family` and `condition: crew age >= 18` to romantic
interactions, so the option never shows up for them at all.

### Effects
| Write | Meaning |
|---|---|
| `credits -300` | also `fuel`, `supplies`, `spares`, `cargo`, `hull` (hull 0 destroys the ship!) |
| `fuel +1 to 3` | a rolled amount, from the first number to the second (`hull -2 to -1` works too) |
| `{crew} mood +2` | also an attribute (`{pilot} charm +1`) |
| `{crew} gains trait "Resentful"` / `{crew} loses trait "Resentful"` | |
| `10% chance: {pilot} gains trait "Ruthless"` | any effect except → fight, → combat and → event (use two `random:` for those), but only that often (1–99%); not shown in the option preview |
| `{crew} gains trait "Ace" or "Famous"` | one of them, at random, among those they lack |
| `{crew} gets a nickname: "Champ", "Comet"` | one of them, at random, only if they have no nickname yet |
| `{crew} nicknamed "Sparks"` / `{crew} loses nickname` | gives or drops a nickname; from then on `{crew}` and every message use it |
| `{crew} wounded` / `{crew} dies` | |
| `relation {pilot} {crew} +2` | the relation between two people (−10..+10); `relation pilot crew +2` also works. There is no loyalty: this one number is everything |
| `{crew} leaves` | they leave the crew and stay at this stop |
| `promise: see_homeworld within 6 months` | a promise to `{crew}`; kept: +3 relation, +2 mood; broken (month passes): −3, −2 mood, a chronicle line |
| `keep promise: see_homeworld` | keeps it (use with `condition: promised see_homeworld`) |
| `romance {pilot} {crew}` / `marry {pilot} {crew}` | couples aboard can have children (married ones twice as often); only from 18 |
| `remember: debt_paid` / `forget: debt_paid` | world memory; lasts across generations |
| `clue` | the player finds the next clue toward the treasure |
| `chronicle: Paid an old debt.` | a line for this life's chronicle |
| `recruit` / `recruit with trait Gambler` | a new crew member joins (if there's a berth) |
| `recruit a man, age 26-50, tech 4, trait "Bad Leg", relation everyone +3, mood 2, nicknamed "Doc"` | a recruit with details; every part is optional (`no nickname` forbids one) (`a woman`, `someone nonbinary`; any attribute 1–5) |
| `gain part Old Cannon` / `lose part Old Cannon` / `break random part` | `lose part` takes it from the hold, else from its slot (use with `if: has part …`) |
| `time +2 months` / `time +3 weeks` / `time +2 days` | days add up into weeks and months like travel does |
| `everyone mood +1` | everyone aboard (0..10) |
| `everyone with trait Pious or Blessed mood +2` | everyone aboard with one of the traits, captain included |
| `relation {pilot} everyone with trait Botanist -1` | between the captain and everyone with the trait |
| `relation {crew} everyone +1` | between {crew} and everyone else aboard |
| `everyone with traits Ace and Jealous mood -2` | only those with **all** the traits |
| `every adult without trait Pious mood +1` | like `everyone`, without children (also `relation {crew} every adult …`) |
| `relation {pilot} everyone without trait Gambler or Reckless -2` | between the captain and everyone else aboard WITHOUT the traits |
| `everyone without trait Botanist or Shell-Shocked mood +1` | everyone aboard EXCEPT those with one of the traits, captain included |
| `everyone with trait Gambler on good terms with {crew} mood +2` | those with the trait whose relation to {crew} is above 0 (`bad terms` = below 0) |
| `everyone with trait Protective Parent and a child aboard mood -1` | those with the trait who have a child of their own aboard |
| `heal someone wounded` | one wounded person aboard, at random, gets better |
| `relation everyone +1` | every pair of people aboard, captain included |
| `{pilot} imprisoned by police` / `{pilot} freed` | prison (see "Mutiny and prison") |
| `mutineers leave` / `mutineers die` / `forgive mutineers` | how a mutiny ends |
| `retake ship` / `lose ship` | in a `place: retake` event |
| `→ fight: Dockhands, with {crew} and {pilot}` | a fight on foot (see Foes); without `with`, everyone who can fights |
| `→ combat: Thug` / `→ event: old-debt-returns` | continue into a fight or another event (by file name) |

## Traits — `content/traits/<name>.txt`
```
# Gunner
bonus: toughness +1 on shoot     ← repeatable; "on" one of: shoot, repair (ships), attack, help (on foot), flee, interact (both) (omit = always),
                                   or an option tag: "tech +2 on plants" counts in tests of options tagged plants
clashes: Coward                 ← relations sour while both are aboard
likes: Gambler                  ← relations improve while both are aboard
never with: Frail               ← one person can't have both; writing it in one of the two traits is enough
inheritable: yes                ← can children get it? (default yes). "no" = earned in life (scars,
                                   sequels): never inherited, never born with, new recruits never start with it
birth chance: 10                ← % of newborns that get it fresh, besides inheriting it (default 5)
recruits: yes                   ← new recruits may start with it even if it isn't inherited (a learned
                                   trait like Gunner). Default: only inherited traits come with recruits
loyal: yes                      ← never steals, deserts or leaves with a new captain (default no)
when chosen: gamble +2           ← mood of everyone aboard with this trait when the captain picks an
                                   option tagged gamble (several: "kind +2, cruel -2")
when refused: gamble -2          ← …when an option tagged gamble was on offer and the captain picked another
reroll: yes                      ← once a year, a failed test by this person is rolled again
better prices: 10                ← with this person aboard, buying costs 10% less and selling pays 10% more
mood floor: 3                    ← mood never drops below 3
mood drifts to: 2                ← every 3 months mood moves 1 step toward this (everyone else: toward 5)
eats: 2                          ← supplies eaten per month (default 1; 0.5 = half)
leader: yes                      ← every month two people aboard get +1 relation
medic: yes                       ← rest always heals; the wounded aboard may heal on their own (25% a month)
sickly: 4                        ← % chance a month of falling ill (wounded)
lifespan: +10                    ← old age comes 10 years later (−10: sooner)
fertility: 3                     ← married couples with this have children 3× as often
superstitious: yes               ← mood +1 / −1 when someone else passes / fails a test in an event
interest: 2                      ← with this person aboard, credits grow 2% a month
ship bonus: toughness +1 on shoot ← like bonus:, but for everyone aboard (themselves included)
anger: 2                         ← fights on foot: +2 on attack after being hit, until the fight ends
patch up: 1                      ← on foot: heals 1 more when patching up
guard: 1                         ← on foot: stops 1 more blow when guarding
command: 1                       ← any fight: +1 to each other person on the same post
side by side: 1                  ← any fight: +1 to them when someone else is on the same post (Loyalist)
first shot: 1                    ← in a ship: the first shot they land does 1 more damage
quick shield: 1                  ← in a ship: the first shield they raise is 1 stronger
free patch: yes                  ← in a ship: the first hull they patch costs no spare
head start: 1                    ← in a ship: their first escape that works opens 1 more distance
plot escape: 2                   ← in a ship: +2 to flee
attack mood: -1                  ← on foot: mood −1 if they attack, once a fight
finish off: 1                    ← on foot: +1 damage to a foe with half their life or less
discord: yes                     ← on foot: when their interact works, one foe hits another
life: -1                         ← on foot: 1 life less (Frail); "life: +1" is 1 more (Bulky)
loot: 20                         ← on foot: 20 credits after a win, if they are still standing
truce mood: 1                    ← on foot: everyone's mood +1 if it ends in a truce
instigator: yes                  ← every month two people aboard get −1 relation
romance: 2                       ← falls in love twice as easily
jealous: yes                     ← every month, if the one they love is close (+6) to someone else aboard: mood −1, relation −1 with the rival
protective: yes                  ← +1 to every test while a child of theirs is aboard; mood −3 when a child is wounded
navigator: yes                   ← one trip in three costs 1 fuel less
cook: yes                        ← the ship eats 1 supply less a month (never under 1); moods settle at 6, not 5
always inherited: yes            ← every child of someone with it gets it (Noble); use with birth chance: 0 and recruits: no
late bloomer: yes                ← −1 to every test up to 25 years old, +1 after 40
gifted children: 2               ← their children are born with +1 in 2 different attributes (Dormant)
tutor: yes                       ← a child taught aboard for 12 months gains +1 in an attribute at 16, relation −2 with the parents
unravels: yes                    ← once a year tries to undo someone else's trauma: gone (50%), another one (25%), passes to them (25%)
trauma: yes                      ← marks a trait an Unraveler can undo (Nightmares, Resentful, Shell-Shocked, Hollow)
numb: 1                          ← every gain and loss of mood is 1 smaller (+2 becomes +1, −1 becomes nothing)
sell price: 75                   ← with this person aboard, ship parts sell for 75% of their price (normally 50%)
save spare: 25                   ← 25% chance that a repair costs no spare (at a stop: anyone aboard; in a fight: on the Repair post)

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
`escape pod: yes` makes a part an escape pod (see `content/parts/escape-pod.txt`): when the ship
is destroyed (hull 0 in an event, or lost in combat) and the pod is installed and not broken, the
captain alone survives, wounded, in a small battered ship (hull 5 of 8, fuel 2, supplies 4, no
credits). Everyone else aboard is lost, and the pod is used up. A captain who is in prison isn't
aboard, so they survive anyway.

**After an escape (ghosts, survivor's guilt...).** The game remembers `escaped_in_pod` (always)
and `left_crew_behind` (if anyone died in the ship). `{lost}` names the one of them who was
closest to the captain, with pronouns `{lost:he}`, `{lost:his}`... Check with
`condition: remembers left_crew_behind`; end the haunting with `forget: left_crew_behind`.
Example: `content/events/travel/the-voice-in-the-vents.txt`.

## Enemies — `content/enemies/<name>.txt`
```
# Thug
hull: 5
damage: 1
shield: 0                       ← a bar: used up before the hull, doesn't come back
intents: shoot, charge, shoot   ← starts with the first, then at random: shoot, charge (next shot
                                   doubles), repair (+2)
reward: credits +80, spares +1  ← effects, comma separated
interact: 3                     ← Charm difficulty to get through to them (default 4)
distance: 1                     ← distance to open to escape: 1 slow, 3 fast (default 1)
defeat: prison by thugs         ← if you lose: "prison by X" (they loot half the credits and take the
                                   captain; prison events with "captor is thugs") or "death" (default:
                                   the ship is destroyed)

A hired gun in a borrowed skiff.

talk: "Talk fast."              ← shown when the Interact post succeeds (optional)

* Offer him more than he's being paid
  result: He counts it twice and leaves.
  - credits -100
  - end fight

* {crew} mentions an old friend
  if: crew has trait Ex-Smuggler
  result: {crew} knows his boss. He lets you pass.
  - end fight

* Ask who sent him
  random: He thinks about it, and leaves.
    - end fight
  random: "Wrong question."
    - enemy damage +1
```
**Interactions** are written like event options. They show only after the Interact post (pooled Charm)
succeeds; the one picked simply works (unless it has a test), once per fight. "Back to the fight" is always added.
- `result:` is the text told afterwards; `random:`, `if:` and `tags:` work as in events.
- `if: crew has trait X` looks only at the people on Interact; that person becomes `{crew}`.
- `{target}` needs an `if:` about a target.
- Only here: `end fight` (no reward), `enemy loses turn`, `enemy damage/shield/hull +N/-N`, `shield +N`,
  `enemy next hit -1` (their next hit only), `next shot +1` (your next shot that lands); the last two not on foot.
- An option may have a `[test: Charm 4]` with `success:`/`failure:` (instead of `result:`): everyone on Interact shares
  the roll, on top of the one that got them listened to. Example: `content/enemies/scarred-leviathan.txt`.
- From an event, `→ combat: Thug, enemy damage -1` starts the fight with a weaker (or stronger) enemy.
- All other effects work. `→ event: x` ends the fight. A cost the player can't pay closes the option.
- Not here: `help:`, `→ combat:`, `→ fight:`.
- Without options: `negotiable: yes` (or someone aboard with a bonus `on interact`) offers only a truce,
  difficulty 5.

Write 2–3 per enemy: one that costs something and ends the fight, one that wins a turn, and one
that needs a trait or is a gamble. Check the balance with `node tools/simulate-combat.js`.

## Foes — people to fight on foot, `content/foes/<name>.txt`
```
# Dockhands
person: Big Moe, life 6, damage 2
person: Sal, life 3, damage 1
moves: hit, wind up, hit
interact: 3
distance: 1

Three shifts without sleep and one bottle between them.

talk: "You want to say something? Say it."

* Buy them another bottle
  result: Moe weighs the offer, then the bottle.
  - credits -30
  - end fight

* Shout that the shift boss is coming
  tags: lie
  result: Both of them hide the bottle. It takes a while.
  - enemy loses turn
```
- `person:` 1 to 3 lines. A name can be `{leader}`. Typical: life 5-6 damage 2 is a fair match for one
  person; the player's people have life 2 + Toughness (3 to 7) and hit for 2.
- `moves:` starts with the first, then at random: hit, wind up (next hit doubles), recover (+2 life).
- `interact:`, `distance:`, `talk:`, `negotiable:` and the options work as for ship enemies.
- Fight effects: `end fight`, `enemy loses turn`, `enemy damage +1/-1` (all of them), `enemy life -2`
  (the first one standing). No `shield`, no `enemy hull`.
- Someone who drops to 0 is out and wounded, never dead. Don't write `{crew} wounded` in `defeat:`.
- No reward line: write it in the event's `victory:`.
- `→ fight: mutineers` (only in mutiny and retake events) fights the crew who rebelled; their options are
  in `content/foes/mutineers.txt`, which has no `person:` lines. There {crew} is the leader of the mutiny:
  write `with {target} and {pilot}`, or no `with` for everyone loyal.

**Endings** go in the event, on the option that starts the fight (also from `failure:`):
```
# The Wrong Table
place: station

{crew} sits down at a table that belongs to someone else.

* "We were here first."
  tags: violent
  - → fight: Dockhands, with {crew} and {pilot}
  victory: Nobody asks for the table back.
    - {crew} mood +1
  defeat: You finish your drinks on the floor.
    - credits -40
  escape: You leave through the kitchen.
  truce: By midnight there are six of you at that table.
    - {crew} mood +1

* Find another table
  tags: careful
  - {crew} mood -1
```
`truce:` is for when an interaction ends the fight. `victory:` and `defeat:` should always be there on foot.
They also work with `→ combat:`, on top of the enemy's reward and defeat. One fight per option. In a
mutiny, each ending says what happens to the mutineers. Check the balance with `node tools/simulate-fight.js`.

## Places — `content/places/<type>.txt`
```
# Station
type: station
actions: trade, repair, recruit, rest, explore
names: Kessa Port, Glass Ring, Anchorage Nine

Rings of steel, docks that smell of fuel and fried noodles.
```

## Names — `content/names/men.txt`, `women.txt`, `neutral.txt`, `surnames.txt`, `nicknames.txt`, `ships.txt`
One name per line. About one person in four gets a name from `neutral.txt`, whatever their gender.
Recruits and people who join through events get a family name from `surnames.txt`; about one in four also comes with a nickname from `nicknames.txt` (others earn one with `{crew} nicknamed "X"`). People with a nickname are called by it everywhere; the crew sheet shows Kara "Sparks" Okafor. A child takes the dynasty's name when a parent has it, otherwise a parent's.

## How the game treats mood, children and defeat (for writing events around them)
- **Mood** (0..10) drifts one step every 3 months back toward 5. At 2 or less a person is miserable: −1 on
  tests, may desert, and counts toward a mutiny even if they like the captain. At 9 or more: +1 on tests.
- **Children**: any couple aboard (lovers or married) may have one; married couples twice as often.
  Only from 18 (no romance before 18 either). Full fertility until 35, fading to none at 50; at least a year between children; Fertile triples it.
- **Defeat in combat** depends on the enemy's `defeat:` line: prison (by thugs, pirates, debt
  collectors…) or death.
