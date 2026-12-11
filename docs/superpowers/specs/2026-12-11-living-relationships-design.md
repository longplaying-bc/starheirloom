# Relações vivas: design (projeto A)

> Status: rascunho para aprovação do autor. Data: 2026-12-11.
> Legenda: **[decidido]** = escolha do autor; **[proposta]** = escolha do Claude.
> Projeto B (prisão e motim) virá depois e depende deste.
> Base: o jogo publicado em `main` (design original: `docs/design/2026-12-11-design-do-jogo.md`; plano: `docs/superpowers/plans/2026-12-11-first-playable-version.md`).
> Todo texto do jogo, formato de conteúdo e código continuam **em inglês** [decidido].

## 1. Intenção

Hoje as relações entre personagens existem (um número de −10 a +10 por par), mas o jogador não age sobre elas, e elas só importam na herança. O autor quer que **a tripulação seja um elenco vivo**: o jogador conversa com cada tripulante, atende ou ignora pedidos, prega peças, organiza festas, aproxima o futuro herdeiro de quem importa. E as relações **mudam o que acontece**: quem ajuda, quem trai, quem rouba, quem vai embora, quem briga, quem se apaixona.

Isso serve ao objetivo central do jogo, que é gerar histórias orgânicas, e dá ao jogador uma forma de preparar a sucessão.

## 2. Objetivos, não objetivos, antiobjetivos

**Objetivos**
- Interagir com cada tripulante em cada parada, por meio de mini-eventos escritos pelo autor. [decidido]
- As interações dependem dos traços e da relação existente, e podem envolver um terceiro (peça pregada, festa, apresentar alguém). [decidido]
- Tripulantes trazem pedidos, reclamações e desejos; promessas ficam pendentes. [decidido]
- Faixas de relação com nome para escrever condições sem números. [decidido]
- O próprio jogo dispara roubo, deserção, briga e romance com uma chance mensal, usando texto escrito pelo autor. [decidido]
- Atributos simplificados de 6 para 4. [decidido]

**Não objetivos (deste projeto)**
- Motim e o estado "preso" (projeto B). [decidido]
- Relações assimétricas (A gosta de B mais do que B de A). A relação continua uma só por par. [proposta]
- Diálogos ramificados longos; uma interação tem o tamanho de um evento.

**Antiobjetivos**
- "Clicar até +10": relações que só sobem e sem custo.
- Interações repetidas a ponto de parecerem um menu fixo.
- Acontecimentos automáticos que surgem do nada, sem o jogador perceber que a relação estava ruim.
- Texto de história preso no código (o código só tem textos curtos de reserva).

## 3. Atributos: de 6 para 4 [decidido]

| Novo | Absorve | Cobre |
|---|---|---|
| `piloting` | piloting | pilotar, fugir |
| `toughness` | combat + vigor | lutar, atirar, aguentar dor, frio, bebida |
| `tech` | tech + science | consertar, ciência, decifrar |
| `charm` | charm | conversar, negociar, enganar |

- Valores continuam de 1 a 5. A regra de teste não muda (atributo + bônus + dado −2..+2 ≥ dificuldade).
- **Saves antigos** [proposta]: `toughness = max(combat, vigor)`, `tech = max(tech, science)`.
- **Conteúdo existente** [proposta]: o Claude converte eventos, traços e peças. `combat` e `vigor` viram `toughness`; `science` vira `tech`.
- O verificador rejeita os nomes antigos com sugestão: `unknown attribute "combat" — use toughness`.
- Velhice passa a reduzir `toughness` (antes reduzia `vigor`).

## 4. Faixas de relação [decidido]

A relação de cada par continua um número de −10 a +10. As faixas dão nomes:

| Faixa | Valor | Na condição, significa |
|---|---|---|
| hates | ≤ −7 | valor ≤ −7 |
| dislikes | −6 a −3 | valor ≤ −3 (inclui hates) |
| neutral | −2 a +2 | exatamente nessa faixa |
| friends | +3 a +5 | valor ≥ +3 (inclui close e devoted) |
| close | +6 a +7 | valor ≥ +6 |
| devoted | ≥ +8 | valor ≥ +8 |

As faixas positivas e negativas funcionam como "pelo menos" [proposta]: um evento que pede `friends` também aparece para quem é `devoted`. Isso é o que um autor espera ao escrever "se forem amigos".

**Novas condições** (A e B são `pilot`, `crew` ou `target`):
```
condition: crew is devoted to pilot
condition: crew is close to pilot
condition: crew is friends with target
condition: crew is neutral to pilot
condition: crew dislikes pilot
condition: crew hates target
condition: relation crew pilot >= 5        ← forma numérica, para casos finos
condition: crew age < 16                    ← também para pilot e target [proposta]
```
- Quando a condição cita `target` ainda sem ninguém atribuído, o jogo escolhe para `{target}` alguém a bordo que satisfaça a condição. É o mesmo comportamento que `crew has trait` já tem. [proposta]

**A "opção de ajuda" em +8** [decidido] é escrita pelo autor na própria opção:
```
* Kara steps in front of you
  if: crew is devoted to pilot
  ...
```

**Na interface** [proposta]: a tela de tripulação e a lista "Aboard" mostram a faixa em palavras e um símbolo (♥ devoted/close, ☺ friends, · neutral, ☹ dislikes, ✖ hates).

## 5. Interações com a tripulação

### 5.1 Como o jogador interage [decidido]
- Numa parada, a lista da tripulação vira **botões**. Clicar num tripulante tenta uma interação.
- **Uma tentativa por tripulante por parada.** Ao chegar a uma nova parada, todos ficam disponíveis de novo.
- Uma tentativa **custa 2 dias** [proposta], e o calendário passa a ter dias (semana = 7 dias). Recusas também custam, porque você foi atrás da pessoa.
- **Disponibilidade** [proposta]: chance de o tripulante topar =
  `0.6 + 0.04 × relação com o capitão + 0.03 × (humor − 5)`, limitada entre 15% e 95%.
  Se ele recusar, o jogo mostra um evento `place: busy` escrito pelo autor (só texto e, opcionalmente, efeitos), ou uma frase de reserva ("Kara waves you off. Not now.").
- Se ele topar, o jogo sorteia um evento `place: crew` válido para **aquele** tripulante (`{crew}` = quem foi clicado), com o mesmo sorteio ponderado dos eventos de hoje.
- Não há interação durante a viagem nem com quem não está a bordo.
- **Crianças (menores de 16) também podem ser clicadas** [proposta]; as interações para elas usam `condition: crew age < 16`, e as genéricas pedem `crew age >= 16`. O conteúdo inicial inclui 2 interações para crianças.
- **Se a interação vira o mês** [proposta], o mês é processado normalmente (envelhecer, relações, acontecimentos); o tempo é um só.
- O próprio capitão não é clicável.

```
Aboard: Bram (captain) · [Kara ♥ close] · [Bo ✖ hates · talked] · [Lio, 12 · ☺ friends]
```

### 5.2 Como o autor escreve uma interação [decidido: mesmo formato dos eventos]
```
# Card Night
place: crew
condition: crew has trait Gambler

{crew} is shuffling a deck that has clearly been marked. "One hand, Captain?"

* Play along  [test: Charm 3]
  success: You lose gracefully. {crew} laughs for the first time in weeks.
    - relation pilot crew +2
  failure: You catch the marked cards and say so. Loudly.
    - relation pilot crew -2

* Invite {target} to the table
  if: crew is friends with target
  - relation pilot crew +1
  - relation crew target +1
  success: Three hands later, nobody remembers who's winning.

* "Not tonight."
  - {crew} mood -1
```
- Nos efeitos, a relação aceita os dois jeitos: `relation {pilot} {crew} +2` e `relation pilot crew +2`. [proposta]
- Interações com terceiros usam `{target}`, como em "The Quarrel".

### 5.3 Pedidos, reclamações, desejos e promessas [decidido]
**Promessas são por pessoa** [proposta]: duas pessoas podem ter a mesma promessa ao mesmo tempo; `condition: promised X` escolhe como `{crew}` quem tem essa promessa; a memória de promessa quebrada fica ligada à pessoa (`condition: crew broke promise X`). Não existe "planeta natal" nos dados do personagem: o autor decide onde a promessa se cumpre (ex.: um evento de `place: planet` com `condition: promised see_homeworld`).

Pedidos e reclamações são interações comuns. Os desejos que ficam para depois usam **promessas** [proposta]:
```
- promise: see_homeworld within 6 months
```
- A promessa é uma memória ligada àquele tripulante, com prazo.
- **Para cumprir:** qualquer evento com `condition: promised see_homeworld` pode ter `- keep promise: see_homeworld`. Isso dá +3 de relação e humor +2, e apaga a promessa.
- **Para quebrar:** se o prazo vencer, a relação cai 3 e o humor cai 2, entra uma linha na crônica ("Broke a promise to Kara."), e fica a memória `broke_promise_see_homeworld`, que eventos futuros podem consultar.
- **Na tela de tripulação** aparecem as promessas em aberto e o prazo.

### 5.4 Conteúdo inicial [proposta]
O Claude escreve cerca de 20 interações e 3 recusas, no tom de "Old Debt":
- 6 genéricas, que servem para qualquer um: share a meal, talk about home, teach me something, a quiet watch, complaint about the food, a bad dream;
- 7 ligadas a traços: Gambler, Obsessive, Reckless, Coward, Stargazer, Hothead, Gentle;
- 4 com terceiros: prank on `{target}`, surprise birthday for `{target}`, matchmaking, mediate a feud;
- 3 de pedido ou promessa: borrow credits, see my homeworld, find a part I need.

O autor edita ou substitui livremente. A skill `write-event` passa a conhecer `place: crew`, `place: busy`, as faixas e as promessas.

## 6. Acontecimentos automáticos [decidido]

**Eventos atuais da pasta `crew/`** [proposta]: "Late Night on the Bridge" (romance com o capitão) vira interação `place: crew` — o romance do capitão acontece clicando na pessoa. "The Proposal", "The Quarrel" e "Old Hands" continuam aleatórios.


Uma vez por mês (no mesmo momento em que hoje se envelhece), o jogo rola chances. Se uma delas acontece, entra numa **fila de acontecimentos** que a interface mostra assim que a ação ou viagem atual termina, um de cada vez, antes de voltar à parada. [proposta]

| Acontecimento | Quem | Chance por mês [proposta] | Pasta de texto | Reserva, se não houver evento escrito |
|---|---|---|---|---|
| Roubo | tripulante que **hates** o capitão | 5% | `place: theft` | some 25% dos créditos; relação −1; memória `theft` sobre ele |
| Deserção | tripulante que **dislikes** o capitão e tem lealdade < 5 | 15% **a cada chegada numa parada** (não mensal) | `place: desertion` | fica na parada e deixa a tripulação |
| Briga | dois tripulantes que se **hates** | 8% | `place: fight` | os dois ficam feridos; relação −1 |
| Romance | dois tripulantes adultos **close**, sem romance com outra pessoa | 5% | `place: romance` | viram um casal (romance) |

- **Menores de 16 nunca** roubam, desertam, brigam ou entram em romance automático; **parentes** (pais, filhos, irmãos) nunca entram em romance entre si. [proposta]
- No evento escrito, `{crew}` é o tripulante envolvido e `{target}` o segundo (briga, romance).
- **No máximo um acontecimento por mês** [proposta], sorteado entre os que dispararam, para não virar avalanche.
- Antes de piorar de vez, o jogo dá **sinais**: a lista "Aboard" mostra ☹/✖, e o humor baixo aparece na tela de tripulação. [proposta]
- O romance automático é só **entre tripulantes**. O romance com o capitão continua vindo de eventos e interações, decididos pelo jogador.
- O casamento entre tripulantes vem de eventos `place: romance` escritos pelo autor, que podem incluir `marry {crew} {target}`.

## 7. Lealdade e relação: como convivem [proposta, a confirmar]

Hoje existem dois números:
- **lealdade** (0–10): a fidelidade à família e à nave;
- **relação** com o capitão: pessoal.

Proposta:
- A **relação** é o que as interações e as faixas movem no dia a dia.
- A **lealdade** é a fidelidade ao nome da família, e por isso **sobrevive à morte do capitão**. A relação com o falecido não passa para o herdeiro.
- **Todo mês**, a lealdade se aproxima 1 ponto de `5 + relação com o capitão ÷ 2`. Assim, anos de boa relação constroem lealdade, que depois pesa na herança (herdeiro elegível com lealdade ≥ 5; vai embora com lealdade < 3 ou relação com o herdeiro ≤ −3).
- Os efeitos `{crew} loyalty +N` continuam valendo.

## 8. Restrições

- Sem dependências novas; mesma arquitetura (lógica pura testada em `js/rules`, conteúdo em `content/`).
- Saves existentes continuam carregando (migração de atributos, calendário com dias, fila e promessas vazias).
- O verificador cobre tudo o que for novo, com mensagens que ensinam a forma certa.
- Interface continua texto e botões.

## 9. Abordagens consideradas [decidido: 1]

1. **Interações como eventos escritos pelo autor** (`place: crew`), sorteados ao clicar. *Escolhida*: cabe pedidos, festas e peças, mantém a voz do autor e reaproveita o formato e a skill. Custo: depende de bastante conteúdo escrito.
2. **Verbos fixos** (Talk, Gift, Joke…) com resultado calculado: funciona com pouco texto, mas fica repetitivo e não cabe o que o autor descreveu.
3. **Híbrido** (verbos + eventos): mais trabalhoso de construir e equilibrar, e confunde o jogador.

Para os acontecimentos automáticos houve uma escolha de fato: o jogo decide quando e quem, e o autor escreve o texto. Escrever tudo só como eventos foi descartado, porque essas coisas deixariam de acontecer quando faltasse um evento.

## 10. Fica a cargo de quem constrói
- Nomes internos, estrutura da fila e do calendário com dias.
- Ajuste fino das chances e do custo em dias, que serão testados por simulação: numa vida típica, roubo, deserção, briga e romance devem acontecer algumas vezes, e não todo mês.
- Layout exato dos botões da tripulação.
