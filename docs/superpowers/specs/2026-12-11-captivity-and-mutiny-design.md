# Prisão e motim: design (projeto B)

> Status: rascunho para aprovação do autor. Data: 2026-12-11.
> Legenda: **[decidido]** = escolha do autor; **[proposta]** = escolha do Claude (o autor pode corrigir).
> Base: o jogo publicado em `main`, com o projeto A ("Relações vivas") já pronto.
> Todo texto do jogo, formato de conteúdo e código continuam **em inglês** [decidido].

## 1. Intenção

Relações ruins com o capitão hoje levam a roubo e deserção. O autor quer o passo seguinte, mais dramático: **a tripulação pode se rebelar**. Quando o motim acontece, quem decide o desfecho são testes: o capitão pode vencer e expulsar, perdoar ou matar os traidores, ou perder e ser **preso** ou morto. [decidido]

A prisão é um **estado novo do jogo**, que não serve só ao motim: o capitão também pode ser preso pela polícia galáctica, por bandidos, por um monstro, por qualquer coisa que um evento invente. [decidido]

Isso serve ao objetivo central do jogo (histórias orgânicas): as relações que o jogador cultivou, ou deixou apodrecer, viram consequências grandes e memoráveis.

## 2. Objetivos, não objetivos, antiobjetivos

**Objetivos**
- O jogo dispara motins sozinho, com uma chance mensal que cresce com **quantos** estão insatisfeitos e **quanto** [decidido]. O texto vem de eventos do autor (`place: mutiny`). [decidido]
- Quem tem o traço leal nunca entra num motim. [decidido]
- Relações entre tripulantes contam: amigos de um amotinado se rebelam junto. [decidido]
- Desfecho por testes; vencendo, o capitão expulsa, perdoa ou mata; perdendo, é preso ou morto. [decidido]
- Prisão: o tempo passa; o capitão enfrenta uma sequência de testes parecidos com eventos; alguns libertam, outros ferem, deixam sequela ou matam. [decidido]
- Enquanto ele está preso, a nave e a tripulação seguem vivas (opção 2): [decidido]
  - no motim, o líder leva a nave; ao se soltar, o capitão precisa retomá-la;
  - preso fora, a nave espera na parada; quem não gosta dele pode ir embora; quem gosta muito pode tentar um resgate.
- Se ele foge mas não retoma a nave, escapa numa **nave precária** com quem fugiu com ele. [decidido]

**Não objetivos (deste projeto)**
- Jogar com outro personagem enquanto o capitão está preso. [decidido: opção 3 descartada]
- Minijogo de fuga com números próprios ("plano de fuga 3/5"). O progresso de fuga, se o autor quiser, vem de `remember:` nos próprios eventos. [decidido: opção 2 descartada]
- Combate de nave contra os amotinados. A retomada é por testes; um evento ainda pode usar `→ combat:` se o autor quiser. [proposta]
- Testamento, cápsula de fuga como peça de nave, mais galáxias: ideias futuras, fora daqui.

**Antiobjetivos**
- Motim frequente demais ou surgindo do nada: o jogador precisa ter visto a relação piorar (tudo já aparece na tela da tripulação com ☹ e ✖).
- Prisão que trava o jogo: com poucos ou nenhum evento escrito, o capitão nunca pode ficar preso para sempre.
- Texto de história preso no código (o código só tem textos curtos de reserva).

## 3. Motim

### 3.1 Quando acontece [decidido na forma; números são proposta]

Uma vez por mês, junto com roubo, briga e romance (`rollHappenings`):

1. Olha os adultos a bordo (16+), sem o capitão, sem quem tem o traço leal.
2. **Insatisfeitos** = quem está na faixa `dislikes` (−3 a −6) ou `hates` (−7 ou menos) com o capitão.
3. Só pode haver motim se houver **pelo menos 2 insatisfeitos** e eles forem **pelo menos metade dos adultos a bordo** (sem o capitão).
4. Pontos: cada `dislikes` vale 1, cada `hates` vale 3. Chance no mês = **1% por ponto, teto 12%**.
   - 2 que não gostam → 2%/mês; 3 que odeiam → 9%/mês.
5. Os números ficam juntos numa constante (`MUTINY = { perDislike: 0.01, perHate: 0.03, max: 0.12, minPeople: 2, minShare: 0.5 }`) para o autor ajustar depois de jogar. [proposta]

Um motim disparado entra na fila de acontecimentos (como os outros) e aparece antes da tela da parada.

### 3.2 Quem fica de que lado [decidido na ideia; regra exata é proposta]

Calculado na hora do motim e guardado:

- **Amotinados**: os insatisfeitos; mais quem é `close` ou `devoted` a um insatisfeito e não é pelo menos `friends` do capitão (o "se rebelam juntos"). Leais nunca.
- **Líder**: o amotinado com a pior relação com o capitão (empate: sorteio).
- **Fiéis**: adultos a bordo `friends`, `close` ou `devoted` ao capitão que não são amotinados.
- **Neutros**: o resto. Não lutam, ficam a bordo com quem vencer.
- Menores de 16 nunca são de lado nenhum.
- **Família** (filhos, cônjuge, amante do capitão) que não virou amotinada conta como fiel para onde vai (4.6), mesmo sem ser `friends`. [proposta]

### 3.3 O evento de motim

O autor escreve eventos `place: mutiny`. Neles, `{crew}` é o líder. `{target}`, se usado, é escolhido entre os fiéis (se não houver fiel, o evento não serve). [proposta]

**Condições novas**
- `mutineers outnumber loyal`: mais amotinados que fiéis. (Também `loyal outnumber mutineers`.)
- `crew is a mutineer` / `target is a mutineer` (e `is not a mutineer`).
- `mutineers >= 3` (número de amotinados, com os operadores de sempre).

**Resultados novos**
- `- mutineers leave`: expulsar. Todos os amotinados saem da tripulação na parada atual.
- `- mutineers die`: matar. Todos morrem (entra na crônica).
- `- forgive mutineers`: perdoar. Ficam a bordo; a relação de cada um com o capitão vai para pelo menos −2 (neutro) e o motim termina.
- `- {pilot} imprisoned by mutineers`: o capitão perde e vai para a prisão (seção 4).
- `- {pilot} dies`: já existe.

**Quem tenta os testes no motim e na retomada** [proposta]: o capitão ou um fiel (o jogo sugere o melhor entre eles); amotinados e neutros não aparecem na escolha.

**Bônus nos testes do motim** [proposta]: em eventos `place: mutiny` e `place: retake`, todo teste recebe um modificador visível: **+1 por fiel** e **−1 por amotinado além do líder**, mostrado como os outros ("Loyal crew +2", "Mutineers −3").

**Reserva** (sem nenhum evento de motim escrito): texto curto; teste automático de Charm do capitão, dificuldade 3, com o modificador acima. Sucesso: amotinados expulsos. Falha: capitão preso pelos amotinados.

Se um evento de motim termina sem nenhum desses resultados (o autor esqueceu), o motim acaba sem efeito; o verificador avisa (seção 7).

**Depois de um motim** [proposta]: qualquer que seja o fim, não há outro motim por **12 meses** (guardado como memória `mutiny`, que o autor também pode usar: `remembers mutiny`).

## 4. Prisão

### 4.1 Entrar na prisão

Qualquer evento pode prender o capitão: `- {pilot} imprisoned by <captor>`.
- `<captor>` é uma palavra livre do autor: `mutineers`, `police`, `bandits`, `beast`, `the Hive`... [decidido: "pode ser qualquer coisa"]
- `mutineers` é especial (seção 4.4). Os outros são "preso fora" (seção 4.5).
- Só o capitão é preso neste projeto. [proposta]

Guardado no estado: `state.captivity = { captor, since: date, weeks: 0, stopId, mutiny: { leaderId, mutineers: [...], loyal: [...] } | null }`.

### 4.2 Uma semana na prisão [decidido na ideia; ritmo é proposta]

- Enquanto preso, o jogo mostra **um evento de prisão por semana**, na tela de eventos de sempre, com uma faixa no topo: "Imprisoned by police · week 6".
- A tela da parada (viagem, loja, conversas, tripulação) fica escondida; só eventos de prisão.
- Cada evento passa **uma semana** de jogo (o tempo corre: idade, comida da nave, meses...).
- Eventos de prisão: `place: prison`. Condição nova `captor is police` (ou `captor is not mutineers`) para separar cela de nave e cela de polícia.
- Nos testes de prisão, quem tenta é sempre o capitão, a não ser que o texto da opção nomeie `{crew}`. [proposta]
- Em eventos de prisão, `{crew}` é escolhido entre a tripulação (no motim, entre os fiéis primeiro; preso fora, entre quem está a bordo da nave que espera), para um tripulante poder aparecer e ajudar. Se o evento usa `{crew}` e não há ninguém, o evento não serve. [proposta]
- Ferir, dar sequela, matar: usa o que já existe (`{pilot} wounded`, `{pilot} gains trait "Bad Leg"`, `{pilot} dies`). **Sequelas são traços negativos** que o autor cria na pasta de traços, como os outros. [proposta aceita pelo autor]
- Libertar: `- {pilot} freed` (resultado novo).

### 4.3 Nunca preso para sempre [proposta]

- Se nenhum evento de prisão serve naquela semana, aparece um texto curto de reserva ("Another week in the dark.") e a semana passa.
- A partir da **semana 26** (meio ano), cada semana tem 10% de chance de soltura automática, com texto de reserva (preso fora: "released"; motim: "slips out of the hold").
- Opcional para o autor: `prison weeks >= 10` como condição, para eventos que só aparecem depois de muito tempo.

### 4.4 Preso pelos amotinados

- O líder comanda. A nave **segue viajando**: a cada 8 semanas, ela vai para uma parada vizinha sorteada, gastando combustível como uma viagem normal; sem combustível, fica parada. [proposta]
- A tripulação continua toda a bordo (amotinados, fiéis, neutros). Acontecimentos automáticos (roubo, briga, romance, motim) ficam desligados enquanto o capitão está preso. [proposta]
- Quando sai `{pilot} freed`, vem **o evento de retomada** (`place: retake`), escrito pelo autor, com `{crew}` = líder. Resultados:
  - `- retake ship`: o capitão volta ao comando; depois disso o autor decide no mesmo evento `- mutineers leave`, `- mutineers die` ou `- forgive mutineers`.
  - `- lose ship`: foge na nave precária (4.6).
  - Se o evento diz `retake ship` mas não decide o destino dos amotinados, eles são expulsos. [proposta]
- Reserva da retomada (sem evento escrito): teste de Toughness do capitão, dificuldade 3, com o modificador do motim. Sucesso: retoma e os amotinados saem. Falha: nave precária.
- **Se o capitão morre** preso pelos amotinados: os amotinados ficam com a nave e saem da história. Os fiéis e a família (4.6) seguem na **nave precária**, na parada onde a nave está; o herdeiro é escolhido entre eles como hoje (filho, ou fiel com relação ≥ +3). Um filho que virou amotinado **não herda**. [proposta]

### 4.5 Preso fora (polícia, bandidos, monstro...)

- A nave **espera na parada** onde ele foi preso; não viaja.
- **Todo mês**, cada tripulante que `dislikes` ou `hates` o capitão (e não é leal) tem a chance de deserção que já existe (15%) de ir embora. [proposta]
- Resgate: o autor escreve eventos de prisão com `crew is devoted to pilot` (ou outra condição); o resgate é só um evento que termina em `{pilot} freed`. Não há sistema separado. [proposta]
- Ao sair, o capitão volta à nave, na mesma parada, e o jogo segue normal.
- **O que continua rodando** enquanto ele está preso fora [proposta]: o capitão **não conta como a bordo** (não come; peças da nave não dão bônus nos testes dele). Para a tripulação o mês corre como sempre (idade, nascimentos, relações mudando com traços). Roubo, briga, romance e motim ficam desligados; só a deserção mensal acontece. Quem desertou aparece como mensagem no topo do próximo evento de prisão ("Kara left the ship while you were away").
- O mesmo vale no motim: o capitão não come da nave, e as mensagens do mês aparecem no topo do evento de prisão seguinte.
- Se ele morre preso, a herança funciona como hoje (a nave está esperando).

### 4.6 A nave precária [decidido]

Quando o capitão foge sem retomar a nave (`- lose ship` ou falha na reserva):
- A nave da família fica com os amotinados (sai do jogo, fica só na crônica).
- Nova nave pequena, igual à que a herança já cria quando não há nave: casco 5 de 8, a arma mais barata, nome sorteado da lista de naves. [proposta: reaproveitar]
- Vão com ele os **fiéis e a família** que não se amotinou (inclusive filhos pequenos); amotinados e neutros ficam com a nave antiga. [proposta]
- Recursos: combustível 2, suprimentos 4, créditos e carga zerados, peças de reposição zeradas. [proposta]
- A crônica registra: "Lost the {ship name} to a mutiny led by {leader}."

## 5. Telas [proposta]

- **Prisão**: tela de eventos de sempre + faixa "Imprisoned by mutineers · week 6". Sem botões de parada. Quando não há evento, a reserva aparece com um botão "Another week".
- **Barra de status**: durante a prisão, mostra a faixa no lugar da parada.
- **Tripulação**: na prisão, continua visível (só leitura), com um marcador nos amotinados (⚑) durante a prisão por motim.

Esboço:

```
Year 3104, month 3, day 14 · Imprisoned by mutineers · week 6
┌───────────────────────────────────────────┐
│ The Loose Bolt                            │
│ A bolt in the bulkhead wiggles when the   │
│ engines surge...                          │
│  › Work it free  [Tech 3]                 │
│  › Leave it, wait for Kara                │
└───────────────────────────────────────────┘
```

## 6. Exemplos para o autor [proposta]

O Claude escreve, como exemplo (o autor revisa, troca ou apaga):
- 2 eventos de motim (um que pode ser vencido no papo; um de confronto físico);
- 4 eventos de prisão (2 na nave, 2 da polícia: um com tripulante ajudando);
- 1 evento de retomada;
- 1 evento comum numa estação em que o capitão pode ser preso pela polícia;
- 2 traços de sequela ("Bad Leg", "Nightmares").

E atualiza a skill `write-event` (format.md e SKILL.md) com as palavras novas, com mapeamentos em português ("preso por", "libertado", "amotinados").

## 7. Verificador [proposta]

- Conhece `place: mutiny`, `prison`, `retake`, as condições e resultados novos.
- Aviso (não erro): `imprisoned by X` sem nenhum evento de prisão que sirva a X ("no prison events for police yet: the fallback text will be used").
- Aviso: evento `place: mutiny` cuja opção não termina em nenhum desfecho do motim.
- Aviso: `{pilot} freed` fora de `place: prison`.

## 8. Saves antigos

- Saves sem `captivity` funcionam: o capitão não está preso. `migrateState` não precisa mudar nada além de `captivity ??= null`.

## 9. Fica a cargo de quem constrói

- Onde o código mora (provável `js/rules/mutiny.js` e `js/rules/captivity.js`), nomes de funções, testes.
- Como a tela de eventos ganha a faixa da prisão e esconde a parada.
- Textos exatos de reserva (curtos, em inglês).
- O sandbox do autor (`screen-author.js`) deve conseguir testar eventos de motim, prisão e retomada.
