# Guia do autor — Heirs of the Stars

Tudo o que você pode escrever para o jogo, com exemplos.

**Como mandar:** escreva do seu jeito, em português, na conversa. Eu converto para o formato do jogo, em inglês. Este guia serve para você saber **o que é possível**. Não precisa decorar a sintaxe.

Os exemplos em `código` são como o texto fica dentro do jogo.

---

> O universo (Trono, Ordem, Casas, Sindicatos) e as regras de design estão em `docs/universo.md`.

## 1. O que existe para escrever

| Tipo | O que é | Pasta |
|---|---|---|
| **Evento** | uma cena com texto e opções | `content/events/` |
| **Traço** (trait) | uma característica de uma pessoa | `content/traits/` |
| **Peça** (part) | um equipamento da nave | `content/parts/` |
| **Inimigo** | um adversário no combate de naves | `content/enemies/` |
| **Adversário a pé** | gente com quem se luta fora da nave | `content/foes/` |
| **Lugar** | um tipo de parada (estação, planeta…) | `content/places/` |
| **Nomes** | listas de nomes de pessoas e naves | `content/names/` |

---

## 2. Eventos

### 2.1 Categorias: onde e quando um evento acontece

Cada evento diz em que **lugar** (`place:`) pode aparecer.

**Paradas** (o evento aparece ao explorar a parada):

| Lugar | Em português |
|---|---|
| `station` | estação espacial |
| `planet` | planeta |
| `moon` | lua |
| `asteroids` | cinturão de asteroides |
| `ruin` | ruína |
| `merchant_ship` | nave mercante |

**Outros momentos:**

| Lugar | Quando acontece |
|---|---|
| `travel` | durante uma viagem entre paradas |
| `any` | em qualquer parada ou viagem |
| `desperate` | sem combustível ou sem comida |
| `clue` | ao investigar uma parada que esconde uma pista do tesouro |
| `chained` | nunca sozinho: só como continuação de outro evento (`→ event:`), com as mesmas pessoas. Ficam em `content/events/chained/<evento principal>/` |

**A tripulação** (o jogo escolhe o momento):

| Lugar | Quando | Quem é `{crew}` / `{target}` |
|---|---|---|
| `crew` | você clica num tripulante e ele aceita conversar | quem foi clicado / outra pessoa a bordo |
| `busy` | você clica e ele recusa (texto curto) | quem foi clicado |
| `theft` | alguém que **odeia** o capitão rouba (5% ao mês) | o ladrão |
| `desertion` | alguém que **não gosta** do capitão, ou está **muito infeliz**, quer ir embora | quem vai desertar |
| `fight` | dois que se **odeiam** brigam (8% ao mês) | os dois |
| `romance` | dois adultos **próximos** se apaixonam (só a partir dos 18) | o casal |

**Motim e prisão:**

| Lugar | Quando | `{crew}` |
|---|---|---|
| `mutiny` | a tripulação se volta contra o capitão | o líder do motim |
| `prison` | uma vez por semana enquanto o capitão está preso | alguém da tripulação que pode aparecer |
| `retake` | o capitão saiu da cela, mas os amotinados ainda têm a nave | o líder |

Um evento pode ter vários lugares: `place: station, planet`.

### 2.2 Cabeçalho do evento

```
# The Hermit of the Belt        ← título
place: asteroids                ← onde
condition: crew has trait Medic ← só acontece se for verdade (opcional, pode repetir)
weight: 10                      ← quão comum (opcional, padrão 10; 20 = o dobro)
unique: yes                     ← acontece uma vez só por dinastia (opcional)
show: 3                         ← mostra no máximo 3 das opções de traço ("if: crew has trait X" ou "if: target has trait X"/"if: target age >= 16"), sorteadas, cada uma de uma pessoa diferente; as outras opções aparecem sempre (opcional)
same crew: yes                  ← só em evento encadeado: o {crew} continua sendo quem agiu no evento anterior, e ninguém mais pode tomar o lugar dele (opcional)
```

### 2.3 Opções: o que pode acontecer quando o jogador escolhe

**Uma opção simples, com efeitos:**
```
* Pay the debt
  - credits -300
```

**Com teste de habilidade** (dá certo ou errado):
```
* Pretend not to know him  [test: Charm 4]
  success: He walks off grumbling.
  failure: He draws a gun. → combat: thug
```
As habilidades vão de 1 a 5:
- **Piloting:** pilotar, fugir.
- **Toughness:** brigar, atirar, aguentar.
- **Tech:** consertar, ciência, decifrar.
- **Charm:** conversar, negociar.

O teste soma a habilidade, os bônus de traços e peças, o humor e um dado de −2 a +2. O jogador escolhe quem faz o teste.

**Ajuda de quem está a bordo:** numa opção com teste, `help: Botanist +1` dá +1 ao teste se alguém a bordo tiver o traço, inclusive quem faz o teste.

**Quem tenta:** se o texto da opção cita `{crew}` ("{crew} shoots the slab"), é essa pessoa quem faz o teste. Uma opção com teste assim ("{crew} takes the helm") também pode ser feita pelo capitão sozinho a bordo: ele vira o `{crew}`. Quando `{crew}` foi sorteado, o jogador pode escolher outra pessoa que cumpra os `if:` da opção (por exemplo, qualquer Gunner a bordo, inclusive o capitão), e ela passa a ser o `{crew}` do resultado. Se a opção cita só `{pilot}`, quem tenta é sempre o capitão.

**Com sorteio** ("chance de A, ou B, ou C"):
```
* Accept the tea
  - time +2 days                ← acontece sempre
  random: He talks about fuel lines.
    - fuel +1
  random: The story is sad.
    - {pilot} mood -1
```
Para deixar uma saída mais provável, escreva-a duas vezes. Uma saída pode ter seu próprio `if:` e só é sorteada quando ele é verdadeiro.

**Saída sobre outra pessoa:** numa saída, `if: crew has trait Cook` faz do Cook o `{crew}` (se o `{crew}` foi sorteado). Para manter o `{crew}` (por exemplo, quem está pilotando) e trazer mais alguém, use `if: target has trait Hothead`: o `{target}` passa a ser um adulto da tripulação com o traço, nunca o próprio `{crew}`. Ex.: `random: {target} grabs the radio and insults {crew}'s rival.` Qualquer `if:` sobre o `{target}` numa saída serve para escolhê-lo: `if: target age < 16` escolhe uma criança (o culpado de *The Broken Trophy*), e `if: crew dislikes target` procura um par que não se gosta, trocando o `{crew}` sorteado se for preciso. Se ninguém serve, essa saída não é sorteada.

**Opção para quem tem um traço:** `if: crew has trait Drunk` faz a opção aparecer se algum adulto a bordo for Drunk, inclusive o capitão, e nela `{crew}` é essa pessoa (uma criança com o traço não conta). Várias opções assim podem aparecer juntas, cada uma com a sua pessoa.

**Opção que só aparece às vezes:**
```
* Offer to trade
  if: supplies >= 2
```

**Opção que mexe com os traços (tags):**
```
* Bet the week's pay
  tags: gamble, risky
```
Quem tem um traço que gosta ou não gosta daquilo ganha ou perde humor.

| Tag | Significa | Quem reage |
|---|---|---|
| `gamble` | apostar | Gambler |
| `kind` | ser gentil | Gentle, Peacemaker, Survivor's Guilt |
| `cruel` | ser cruel | Gentle, Nightmares, Pious |
| `violent` | partir para a briga | Hothead, Brawler, Peacemaker, Nightmares, Shell-Shocked |
| `betrayal` | trair a confiança | Loyal |
| `revenge` | vingança | Resentful |
| `careful` | agir com cuidado | Obsessive |
| `risky` | arriscar | Reckless, Obsessive, Daredevil Pilot |
| `tinker` | mexer em máquinas | Tinkerer |
| `greed` | ganância, lucro | Greedy |
| `lie` | mentir, blefar | Honest |
| `faith` | fé, rezar | Pious |
| `theft` | roubar | Sticky Fingers, Klepto |
| `drink` | beber, álcool | Drunk |
| `fire` | fogo, explodir, queimar | Pyromaniac |
| `creature` | animais, criaturas | Zoologist |
| `study` | estudar, ler, pesquisar | Academic |
| `beauty` | apreciar algo belo, arte | Artist |
| `plants` | plantas, ervas, jardins | Botanist (Tech +2 nos testes dessas opções) |
| `obey` | pagar, cooperar ou se curvar ao Trono | Ex-Military, Noble, Loyalist gostam; Anarchist não |
| `defy` | sonegar, fugir ou enfrentar o Trono | Anarchist, Ex-Convict gostam; Loyalist não |
| `rude` | ser grosseiro, recusar com desdém | Gentle |

**Continuar em outra coisa:**
- `→ combat: thug` começa um combate de naves (`→ combat: Thug, enemy damage -1` já começa com o inimigo mais fraco);
- `→ fight: Dockhands, with {crew}` começa uma luta a pé (seção 5.5);
- `→ event: old-debt-returns` emenda outro evento.

### 2.4 Nomes e pronomes no texto

| Escreva | Vira |
|---|---|
| `{pilot}` | o capitão |
| `{crew}` | um tripulante (o que se encaixa na condição) |
| `{target}` | outro tripulante |
| `{place}` | a parada atual |
| `{leader}` | o líder do último motim (mesmo que já tenha ido embora) |
| `{lost}` | quem ficou para trás quando a cápsula de fuga foi usada |

**Pronomes:** `{crew:he}`, `{crew:him}`, `{crew:his}` viram he/she/they conforme a pessoa. `{crew:is}`, `{crew:was}` e `{crew:has}` acertam o verbo. Funciona com `pilot`, `crew`, `target`, `leader` e `lost`. Com letra maiúscula no começo da frase: `{crew:He}`.

### 2.5 Condições (quando o evento ou a opção acontece)

**Pessoas**

| Condição | Significa |
|---|---|
| `crew has trait Gambler or Reckless` | alguém a bordo tem o traço |
| `pilot has trait Lucky` | o capitão tem o traço |
| `pilot does not have trait Melancholic` | o capitão não tem o traço (também `crew`) |
| `someone aboard has trait Pious or Blessed` | alguém a bordo tem, inclusive o capitão (sem nomear ninguém) |
| `someone in the crew has trait Pious or Blessed` | igual, mas sem contar o capitão (nem crianças) |
| `nobody aboard has trait Botanist` | ninguém a bordo tem |
| `someone is wounded` | alguém a bordo está ferido |
| `crew is the captain` / `crew is not the captain` | se o `{crew}` escolhido pelo traço é (ou não é) o capitão |
| `crew is partner` | o amor ou cônjuge do capitão |
| `crew age >= 18`, `pilot age > 50` | idade |
| `crew is a woman` / `crew is a man` | gênero |
| `crew is family` / `crew is not family` | parente do capitão |
| `crew has a nickname` / `crew has no nickname` | tem (ou não) apelido; vale também `pilot` e `target` |
| `crew is loyal` | alguém leal |
| `crew is lover` / `crew is spouse` | o amor ou o cônjuge do capitão |
| `pilot in romance` / `pilot not in romance` | |

**Relações** (de −10 a +10)

| Condição | Significa |
|---|---|
| `crew is devoted to pilot` (+8) | |
| `crew is close to pilot` (+6) | |
| `crew is friends with pilot` (+3) | |
| `crew is neutral to pilot` | |
| `crew dislikes pilot` (−3) | |
| `crew hates pilot` (−7) | |
| `relation crew pilot >= 5` | o número exato |

**Humor** (de 0 a 10; 5 é o normal)

| Condição | Significa |
|---|---|
| `crew mood <= 3` | alguém triste (também `pilot mood`, `target mood`) |
| `ship mood >= 7` | a média da nave |

**Recursos e progresso**

| Condição | Significa |
|---|---|
| `credits >= 100` | também `fuel`, `supplies`, `spares`, `cargo`, `hull` |
| `crew size >= 3` | quantas pessoas a bordo além do capitão |
| `clues >= 2` | pistas do tesouro encontradas |
| `has part Old Cannon` / `does not have part Old Cannon` | a nave tem (ou não tem) a peça |

**Memória e promessas**

| Condição | Significa |
|---|---|
| `remembers debt_paid` / `does not remember debt_paid` | algo que um evento anterior marcou; dura entre gerações |
| `promised see_homeworld` | o capitão prometeu isso a alguém |
| `crew broke promise see_homeworld` | o capitão quebrou essa promessa |

**Motim e prisão**

| Condição | Significa |
|---|---|
| `mutineers outnumber loyal` / `loyal outnumber mutineers` | durante um motim |
| `crew is a mutineer`, `mutineers >= 3` | durante um motim |
| `crew was a mutineer`, `crew is the mutiny leader` | depois de um motim |
| `captor is police` / `captor is not mutineers` | na prisão: quem prendeu |
| `prison weeks >= 10` | na prisão: há quanto tempo |

### 2.6 Efeitos (o que muda no jogo)

**Recursos**

| Efeito | Significa |
|---|---|
| `credits -300`, `fuel +1`, `supplies +2`, `spares +1`, `cargo +1` | |
| `fuel +1 to 3` | quantidade sorteada, entre o primeiro e o segundo número |
| `hull -2 to -1` | também com números negativos: perde 1 ou 2 |
| `hull -2` | dano na nave; casco 0 destrói a nave |

**Pessoas**

| Efeito | Significa |
|---|---|
| `{crew} mood +2` | humor |
| `{pilot} charm +1` | habilidade (piloting, toughness, tech, charm) |
| `{crew} gains trait "Battle Scar"` / `{crew} loses trait "Resentful"` | |
| `10% chance: {pilot} gains trait "Ruthless"` | o efeito depois dos dois-pontos só acontece nessa porcentagem das vezes (1 a 99); serve para qualquer efeito, menos `→ fight:`, `→ combat:` e `→ event:` (para esses, use duas saídas `random:`), e fica em segredo na prévia |
| `{crew} gains trait "Ace" or "Famous"` | um dos traços, sorteado entre os que a pessoa ainda não tem |
| `{crew} gets a nickname: "Champ", "Comet", "Flash"` | um desses apelidos, sorteado, **só se a pessoa ainda não tiver apelido** |
| `{crew} nicknamed "Sparks"` / `{crew} loses nickname` | dá ou tira um apelido; daí em diante o jogo chama a pessoa pelo apelido |
| `{crew} wounded` / `{crew} dies` | |
| `{crew} leaves` | sai da tripulação e fica na parada |
| `recruit` / `recruit with trait Medic` | alguém novo entra na tripulação |
| `recruit a man, age 26-50, tech 4, trait "Bad Leg", relation everyone +3, mood 2, nicknamed "Doc"` | recruta com detalhes; cada parte é opcional (`no nickname` garante que venha sem apelido) (`a woman`, `someone nonbinary`; qualquer atributo de 1 a 5) |

**Relações e todos a bordo**

| Efeito | Significa |
|---|---|
| `relation {pilot} {crew} +2` | |
| `everyone mood +1` | todo mundo a bordo |
| `relation everyone +1` | todos com todos |
| `romance {pilot} {crew}` / `marry {pilot} {crew}` | só a partir dos 18 e nunca entre parentes |
| `everyone with trait Pious or Blessed mood +2` | todos a bordo com o traço |
| `relation {pilot} everyone with trait Botanist -1` | relação do capitão com todos que têm o traço |
| `relation {crew} everyone +1` | relação de `{crew}` com todos os outros a bordo |
| `everyone with traits Ace and Jealous mood -2` | só quem tem **os dois** traços |
| `every adult without trait Pious mood +1` | como `everyone`, mas sem as crianças (também em `relation {crew} every adult …`) |
| `relation {pilot} everyone without trait Gambler or Reckless -2` | relação do capitão com todos MENOS quem tem os traços |
| `everyone without trait Botanist or Shell-Shocked mood +1` | todos a bordo, MENOS quem tem um dos traços |
| `everyone with trait Gambler on good terms with {crew} mood +2` | quem tem o traço e gosta de {crew} (relação acima de 0; `bad terms` = abaixo de 0) |
| `everyone with trait Protective Parent and a child aboard mood -1` | quem tem o traço e um filho a bordo |
| `heal someone wounded` | cura um ferido aleatório |

**Promessas e memória**

| Efeito | Significa |
|---|---|
| `promise: see_homeworld within 6 months` | uma promessa a `{crew}` |
| `keep promise: see_homeworld` | cumpre a promessa |
| `remember: debt_paid` / `forget: debt_paid` | memória do mundo |
| `chronicle: Paid an old debt.` | uma linha na crônica da vida do capitão |

**Nave e tempo**

| Efeito | Significa |
|---|---|
| `gain part Old Cannon` / `lose part Old Cannon` / `break random part` | `lose part` tira a peça do porão ou, se estiver instalada, da nave (use com `if: has part …`) |
| `time +2 days` / `time +3 weeks` / `time +2 months` | o tempo passa |
| `clue` | encontra a próxima pista do tesouro |

**Prisão e motim**

| Efeito | Significa |
|---|---|
| `{pilot} imprisoned by police` | prisão, com qualquer captor: police, pirates, the Hive… |
| `{pilot} freed` | libertado (em eventos de prisão) |
| `mutineers leave` / `mutineers die` / `forgive mutineers` | como o motim termina |
| `retake ship` / `lose ship` | em eventos de retomada |

### 2.7 Sistemas que você pode usar em histórias

- **Motim.** Acontece quando pelo menos metade dos adultos está infeliz ou não gosta do capitão. Todo evento de motim precisa terminar o motim em todas as opções: expulsar, executar, perdoar, o capitão é preso ou o capitão morre.
- **Prisão.** Qualquer evento ou inimigo pode prender o capitão. Toda semana aparece um evento `prison`. Neles dá para ferir, deixar sequelas (`gains trait "Bad Leg"`), matar ou libertar. Um amigo pode aparecer para resgatar, com `condition: crew is close to pilot`.
- **Vingança.** O jogo lembra como terminou o último motim, com estas memórias: `mutineers_expelled`, `mutineers_executed`, `mutineers_forgiven`, `ship_lost_to_mutiny`, `imprisoned_by_mutineers`. Exemplo: o amotinado que volta para se vingar.
- **Cápsula de fuga.** Se a nave é destruída e tem a peça Escape Pod, só o capitão sobrevive. Ficam as memórias `escaped_in_pod` e `left_crew_behind`, com `{lost}` = quem ficou para trás. Bom para fantasmas e culpa.

---

### O jogador vê o que é certo antes de escolher

Embaixo de cada opção, o jogo mostra o que **com certeza** acontece:
- custos (`−100 credits`), tempo (`2 days pass`), feridos e quem sai da tripulação;
- 😊 quem vai gostar e 😠 quem não vai gostar. Isso vem dos efeitos de humor, da relação com o capitão e das reações dos traços às tags da opção, por exemplo "Ana (Gambler)".

O que vem depois de um teste (`success:`/`failure:`) ou de um sorteio (`random:`) continua sendo surpresa.

Ao escrever: coloque um efeito **acima** do `success:` quando o jogador deve pesar isso antes de escolher, e **embaixo** quando deve ser surpresa.

## 3. Traços

```
# Gambler
bonus: charm +1                  ← bônus em habilidade
when chosen: gamble +2           ← humor quando o capitão escolhe uma opção com essa tag
when refused: gamble -2          ← humor quando a opção estava lá e o capitão não escolheu

Will bet on anything, including things that have already happened.
```

Tudo o que um traço pode ter:

**Habilidades e relações**

| Linha | Faz |
|---|---|
| `bonus: toughness +1` | bônus sempre |
| `bonus: toughness +1 on shoot` | só numa ação: na nave: `shoot`, `repair`; a pé: `attack`, `help`; nas duas: `flee`, `interact` (o antigo `negotiate` ainda vale) |
| `bonus: tech +2 on plants` | só em testes de opções com essa tag |
| `likes: Gambler` | a relação melhora quando os dois estão a bordo |
| `clashes: Coward` | a relação piora quando os dois estão a bordo |
| `never with: Frail` | a mesma pessoa não pode ter os dois; basta escrever em um deles (Bulky e Frail, Glutton e Light Eater, Cheerful e Melancholic, Gentle e Ruthless) |
| `loyal: yes` | nunca rouba, deserta nem se amotina |

**Herança**

| Linha | Faz |
|---|---|
| `inheritable: no` | não passa para os filhos (aprendido ou adquirido) |
| `recruits: yes` | recrutas podem vir com ele, mesmo não sendo hereditário |
| `birth chance: 3` | % de bebês que nascem com ele sem herdar |

**Humor e reações**

| Linha | Faz |
|---|---|
| `when chosen: kind +2, cruel -2` | reage às escolhas do capitão |
| `when refused: gamble -2` | reage quando o capitão recusa |
| `mood floor: 3` | o humor nunca cai abaixo de 3 |
| `mood drifts to: 2` | o humor tende a 2 em vez de 5 |
| `superstitious: yes` | humor +1 ou −1 quando o teste de outra pessoa dá certo ou errado |

**Poderes especiais**

| Linha | Faz |
|---|---|
| `reroll: yes` | uma vez por ano, rola de novo um teste falhado |
| `better prices: 10` | preços 10% melhores com ele a bordo |
| `leader: yes` | todo mês, duas pessoas a bordo ficam mais próximas |
| `medic: yes` | descansar sempre cura; feridos melhoram sozinhos |
| `interest: 2` | os créditos rendem 2% ao mês com ele a bordo |
| `ship bonus: toughness +1 on shoot` | bônus para todo mundo a bordo, ele incluído |
| `anger: 2` | a pé: depois de levar um golpe, +2 em Attack até o fim da luta (Hothead) |
| `patch up: 1` | a pé: ao socorrer, devolve 1 de vida a mais (Medic) |
| `guard: 1` | a pé: ao proteger, anula 1 golpe a mais (Strategist) |
| `command: 1` | a pé e na nave: cada outra pessoa no mesmo posto soma +1 (Natural Leader) |
| `side by side: 1` | a pé e na nave: ele ganha +1 se houver mais alguém no mesmo posto (Loyalist) |
| `first shot: 1` | na nave: o primeiro tiro dele que acertar na luta tira 1 a mais (Gunner) |
| `quick shield: 1` | na nave: o primeiro escudo que ele levanta na luta vale +1 (Tinkerer) |
| `free patch: yes` | na nave: o primeiro remendo de casco dele na luta não gasta peça (Obsessive) |
| `head start: 1` | na nave: a primeira fuga dele que der certo abre 1 de distância a mais (Daredevil Pilot) |
| `plot escape: 2` | na nave: +2 em Flee (Navigator) |
| `attack mood: -1` | a pé: perde 1 de humor se atacar, uma vez por luta (Coward) |
| `finish off: 1` | a pé: 1 de dano a mais em quem está com metade da vida ou menos (Ruthless) |
| `discord: yes` | a pé: quando o Interact dele dá certo, um adversário bate em outro (Instigator) |
| `life: +1` / `life: -1` | a pé: 1 de vida a mais (Bulky) ou a menos (Frail) |
| `loot: 20` | a pé: 20 créditos se a luta for vencida e ele estiver de pé (Klepto, Sticky Fingers) |
| `truce mood: 1` | a pé: se a luta acabar em trégua, todos a bordo ganham 1 de humor (Peacemaker) |
| `instigator: yes` | todo mês, duas pessoas a bordo se desentendem (−1 relação) |
| `romance: 2` | se apaixona com o dobro de facilidade |
| `jealous: yes` | todo mês, se a pessoa amada estiver muito próxima (+6) de outra a bordo: humor −1 e relação −1 com o rival |
| `protective: yes` | +1 em todos os testes com um filho a bordo; humor −3 quando um filho se fere |
| `navigator: yes` | uma viagem em cada três gasta 1 combustível a menos |
| `cook: yes` | a nave come 1 suprimento a menos por mês (nunca menos que 1); o humor tende a 6, não 5 |
| `always inherited: yes` | todo filho de quem tem o traço nasce com ele (Noble); use com `birth chance: 0` e `recruits: no` |
| `unravels: yes` | uma vez por ano, tenta desfazer o trauma de outra pessoa: some (50%), vira outro (25%) ou passa para ele (25%) (Unraveler) |
| `trauma: yes` | marca um traço que o Unraveler pode desfazer (Nightmares, Resentful, Shell-Shocked, Hollow) |
| `numb: 1` | cada ganho e cada perda de humor é 1 menor: +2 vira +1, −1 vira nada (Hollow) |
| `tutor: yes` | a criança que passar 12 meses a bordo com ele ganha +1 em um atributo aos 16 e perde 2 de relação com os pais (Tutor) |
| `sell price: 75` | peças da nave vendidas por 75% do preço, não 50% (Fence) |
| `save spare: 25` | 25% de chance de um reparo não gastar peça; na luta, só se ele estiver em Repair (Scrapper) |

**Corpo e família**

| Linha | Faz |
|---|---|
| `eats: 2` / `eats: 0.5` | come o dobro ou a metade |
| `sickly: 4` | 4% de chance por mês de adoecer |
| `lifespan: +10` / `lifespan: -10` | a velhice chega 10 anos depois ou antes |
| `fertility: 3` | o casal tem filhos 3× mais vezes |
| `late bloomer: yes` | −1 em todos os testes até os 25 anos, +1 depois dos 40 (Late Bloomer) |
| `gifted children: 2` | os filhos nascem com +1 em 2 atributos diferentes (Dormant) |

Se você quiser um efeito que não está na lista, descreva. Eu programo a regra nova.

---

## 4. Peças da nave

```
# Unstable Reactor
slot: utility                    ← weapon, engine, shield ou utility
effect: engine +1                ← damage, shield, engine, berths (leitos), cargo
bonus: tech +2 on repair         ← bônus para quem usa
risk: 15% internal damage on repair   ← risco ao usar
price: 200
escape pod: yes                  ← (opcional) é uma cápsula de fuga

Hums. Sometimes screams.
```

---

## 5. Inimigos e combate de naves

### 5.1 Como é uma luta

A cada turno, o inimigo anuncia o que vai fazer, e o jogador divide a tripulação entre quatro postos:

| Posto | Habilidade | Se der certo |
|---|---|---|
| **Shoot** | Toughness | dano das armas da nave |
| **Repair** | Tech | +2 de escudo (grátis, some no fim da luta) **ou** +2 de casco (gasta 1 spare) |
| **Flee** | Piloting | +1 de distância; ao chegar na distância do inimigo, a nave escapa |
| **Interact** | Charm | abre a tela com as opções que você escreveu para o inimigo |

- Quem está no mesmo posto **soma** a habilidade, com os traços e as peças, e rola **um dado só** (−2 a +2).
- A dificuldade é 3, menos em Interact, que depende do inimigo. O melhor resultado do dado sempre dá certo.
- A cada 4 pontos acima da dificuldade, o efeito ganha +1 (menos em Interact).
- Depois dos postos, o inimigo faz o que anunciou. O tiro gasta primeiro o escudo.

### 5.2 O arquivo do inimigo

```
# Thug
hull: 5                          ← vida
damage: 1                        ← dano por tiro
shield: 0                        ← escudo: gasta antes da vida e não volta
intents: shoot, charge, shoot    ← o que ele faz: começa pelo primeiro, depois sorteia
reward: credits +80, spares +1   ← o que você ganha se vencer
interact: 3                      ← dificuldade para conversar com ele (se não disser: 4)
distance: 1                      ← distância para escapar: 1 = lento, 3 ou mais = rápido (se não disser: 1)
defeat: prison by thugs          ← se você perder: "prison by X" ou "death"

A hired gun in a borrowed skiff.

talk: "Talk fast."

* Offer him more than he's being paid
  result: He counts it twice and leaves.
  - credits -100
  - end fight

* Insult his ship
  tags: rude
  result: He spends the next minute shouting instead of aiming.
  - enemy loses turn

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

**O que o inimigo pode fazer em cada turno:**
- `shoot`: atira;
- `charge`: carrega, e o próximo tiro dobra, mesmo que ele faça outra coisa antes;
- `repair`: se conserta (+2).

### 5.3 As interações

Vêm depois da descrição, como as opções de um evento. O jogador só as vê quando o posto Interact dá certo. Ele escolhe uma, e ela **funciona sem outro teste**. Cada uma vale uma vez por luta. "Back to the fight" aparece sempre, sem você escrever.

| Linha | Faz |
|---|---|
| `talk: "Talk fast."` | o que aparece no alto da tela (opcional), antes das opções |
| `result: texto` | o que se conta depois da escolha |
| `random: texto` | um de vários resultados, sorteado; para o jogador aparece como `???` |
| `if: crew has trait Artist` | a opção só aparece se alguém **no posto Interact** tiver o traço; essa pessoa vira o `{crew}` |
| `tags: rude` | quem gosta ou não gosta reage, como nos eventos |

**Efeitos que só existem aqui:**

| Efeito | Faz |
|---|---|
| `end fight` | a luta acaba, sem recompensa (se houver prêmio, escreva: `credits +50`) |
| `enemy loses turn` | ele não faz o que anunciou |
| `enemy next hit -1` / `next shot +1` | só o próximo golpe dele / só o próximo tiro de vocês que acertar (combate de naves) |
| `enemy damage +1` / `-1` | muda o dano dele até o fim da luta |
| `enemy shield -1` / `enemy hull -2` | muda o escudo ou o casco dele; casco 0 é vitória |
| `shield +2` | muda o escudo da sua nave |

Os outros efeitos dos eventos também valem (créditos, humor, traços, memórias, `10% chance: …`). `→ event: nome` encerra a luta e abre o evento. Se a opção custa mais do que o jogador tem, ela aparece fechada.

**Teste dentro da interação:** `* Explain yourself [test: Charm 4]`, com `success:` e `failure:` no lugar de `result:`. Quem está no posto Interact soma forças nesse teste, que vem depois do teste para ser ouvido. Ex.: `content/enemies/scarred-leviathan.txt`.

**Não valem aqui:** `help:` e `→ combat:`. O verificador avisa.

**Inimigo sem opções:** com `negotiable: yes`, ou com alguém a bordo que tenha bônus `on interact`, aparece só "Negotiate a truce" (dificuldade 5). Sem isso, ele não conversa.

### 5.4 Se você perder

- `defeat: prison by pirates`: eles saqueiam metade dos créditos e levam o capitão. Os eventos de prisão podem usar `captor is pirates`.
- `defeat: death`: a nave é destruída, e todos morrem, a menos que haja uma cápsula de fuga.

Inimigos de hoje: Thug (prisão), Pirate Cutter (prisão), Collector Frigate (prisão), Void Leech (morte).

**Para equilibrar um inimigo novo:** `node tools/simulate-combat.js` joga centenas de lutas e mostra quem vence, por tamanho de tripulação.

### 5.5 Lutas a pé

Funcionam como as de naves, com pessoas no lugar do casco. **Cada pessoa tem vida: 2 + Toughness.** Quem chega a 0 sai da luta ferido, mas não morre. Quem já entra ferido começa com metade. Na luta seguinte, a vida volta cheia.

Cada adversário anuncia em quem vai bater, e o jogador divide as pessoas:

| Posto | Habilidade | Se der certo |
|---|---|---|
| **Attack** | Toughness | tira 2 de vida do adversário escolhido |
| **Help** | Tech | **guard:** anula o próximo golpe em alguém, **ou** **patch up:** devolve 2 de vida |
| **Flee** | Piloting | +1 de distância para todos; quem caiu vai junto |
| **Interact** | Charm | abre as opções do adversário |

A conta é a mesma das naves (5.1). As peças da nave não ajudam a pé.

**O adversário**, em `content/foes/`:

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

- `person:` de 1 a 3 pessoas, cada uma com vida e dano. O nome pode ser `{leader}`.
- `moves:` cada pessoa começa pelo primeiro e depois sorteia: `hit` (bate), `wind up` (o próximo golpe dobra), `recover` (+2 de vida).
- `interact:`, `distance:`, `talk:`, `negotiable:` e as opções são como nas naves (5.2 e 5.3).
- **Efeitos só da luta a pé:** `end fight`, `enemy loses turn` e `enemy damage +1` valem para todos eles; `enemy life -2` atinge o primeiro que estiver de pé.
- Não há recompensa aqui: ela fica no evento, em `victory:`.

**A luta e os finais**, no evento:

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

- **Quem luta:** `with {crew}`, `with {crew} and {pilot}`, `with {target}`. Sem `with`, entram todos os adultos a bordo.
- **Os finais:** `victory:`, `defeat:`, `escape:` e `truce:` (quando uma interação encerra a luta). Cada um tem texto e efeitos, como `success:`. O verificador avisa se faltar `victory:` ou `defeat:`.
- A luta também pode vir de `failure:`, como em Old Debt. Os finais ficam no nível da opção.
- Cada opção com finais tem uma luta só.
- **Os finais também valem para `→ combat:`**, e se somam ao que o inimigo já faz.

**Motim:** `→ fight: mutineers`, em eventos `place: mutiny` ou `retake`, põe na luta os seus próprios tripulantes: o líder e até dois outros, com 2 de dano (3 se tiverem Toughness 4 ou mais). Ali `{crew}` é o líder do motim: para dar um aliado ao capitão, use `with {target} and {pilot}`, ou nada, para todos os leais lutarem. As interações deles ficam em `content/foes/mutineers.txt`. Diga nos finais o que acontece com eles (`mutineers leave`, `forgive mutineers`, `{pilot} imprisoned by mutineers`).

Adversários de hoje: Drunk Miner, Debt Collector, The Rival, Old Mutineer, Mutineers.

**Para equilibrar:** `npm run fight` (ou `node tools/simulate-fight.js`).

---

## 6. Lugares

```
# Station
type: station
actions: trade, repair, recruit, rest, explore
names: Kessa Port, Glass Ring, Anchorage Nine

Rings of steel, docks that smell of fuel and fried noodles.
```

O que dá para fazer em cada lugar (`actions`):
- `trade`: comprar e vender;
- `repair`: consertar a nave;
- `recruit`: contratar;
- `rest`: descansar, que cura e melhora o humor;
- `explore`: explorar, que é quando aparecem os eventos.

Dá para criar tipos novos de parada, como um cemitério de naves ou um mosteiro. Cada tipo novo ganha sua própria categoria de eventos.

---

## 7. Nomes

`men.txt`, `women.txt`, `neutral.txt` (cerca de 1 pessoa em 4 recebe um nome daqui), `surnames.txt`, `nicknames.txt` e `ships.txt`. Um nome por linha.

**Apelidos:** cerca de 1 recruta em 4 já chega com um apelido de `nicknames.txt`; os outros (e o capitão) só ganham apelido em eventos, com `{crew} nicknamed "X"`. Quem tem apelido é chamado por ele em todo texto (`{crew}` vira o apelido); a tela Crew mostra o nome completo: Kara "Sparks" Okafor.

**Sobrenomes:** recrutas e pessoas que entram por eventos ganham um sobrenome sorteado de `surnames.txt`. O capitão usa o nome da família digitado na tela inicial. Um filho leva o nome da família quando um dos pais o tem; senão, leva o sobrenome de um dos pais.

---

## 8. Como o jogo funciona (para escrever em cima)

- **Humor** (0 a 10): a cada 3 meses volta um passo em direção a 5.
  - **2 ou menos:** −1 nos testes, pode desertar, conta para motim.
  - **9 ou mais:** +1 nos testes.
- **Filhos:** qualquer casal a bordo, a partir dos 18. Casados têm o dobro de chance. A fertilidade cai depois dos 35 e acaba aos 50. Há pelo menos 1 ano entre um filho e outro.
- **Herdeiros:** quando o capitão morre, um herdeiro assume a nave.
- **Traços adquiridos na vida** (Veteran, Famous, Blessed, Burned Hands, Shell-Shocked, Survivor's Guilt, Bad Leg, Nightmares, Resentful, Battle Scar) só aparecem quando um evento os dá. Hoje quase nenhum evento faz isso.
