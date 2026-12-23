# Combate de naves: design

Data: 2026-12-23. Status: **aprovado pelo autor em 2026-12-23.**
Legenda: **[autor]** = decidido pelo autor do jogo; **[aceito]** = proposto pelo Claude e aceito na conversa; **[Claude]** = decisão minha ao escrever, a conferir.

## 1. Intenção

Refazer todo o combate entre naves. Hoje uma pessoa age por turno, quase sempre atirando, e o que o inimigo anuncia não muda a decisão. No novo combate, **toda a tripulação participa**: a cada turno o jogador distribui as pessoas entre quatro postos, e quem está no mesmo posto soma forças.

**Objetivos**
- A decisão do turno é a divisão da tripulação, e ela responde ao que o inimigo anunciou.
- Todo tripulante ajuda, inclusive o fraco. O capitão sozinho sempre tem chance.
- Nenhuma luta trava.
- O autor escreve as interações de cada inimigo em texto, sem programar.

**Fora desta etapa**
- Combate entre tripulantes (é a próxima etapa **[autor]**). Até lá, eventos como "Old Debt" continuam levando a uma luta de naves.
- O evento de origem dizer o que acontece em cada desfecho da luta.
- Novos inimigos, peças ou traços.

**O que seria um fracasso:** atirar com todo mundo ser sempre o melhor; contas escondidas do jogador; telas com escolhas demais por turno.

**Restrições:** texto do jogo em inglês; sem compilação nem dependências; tudo o que o autor já escreveu continua funcionando sem ele editar nada; o save de quem está no meio de uma luta não pode quebrar.

## 2. Abordagens consideradas

1. **Somar as habilidades do posto e rolar um dado só: escolhida [autor].** Todos ajudam, a conta é curta e aproveita traços e peças. Em troca, exige equilibrar os inimigos para tripulações grandes.
2. Cada pessoa rola o seu dado. Rende momentos individuais, mas o fraco quase não ajuda, e há mais texto e sorte.
3. Sem dado, só pontos. É mais estratégico, mas perde o suspense, e os traços de sorte ficam sem uso.

## 3. O turno

1. O inimigo anuncia o que vai fazer.
2. O jogador distribui o capitão e os adultos a bordo entre os postos, como quiser **[autor]**. Pode deixar gente sem posto ou postos vazios. Menores de 16 não ocupam posto, a não ser que um deles seja o capitão, como nos testes de hoje **[Claude]**.
3. Os postos agem nesta ordem: **Atirar, Reparar, Fugir, Interagir [aceito]**. A luta acaba na hora se o inimigo cair, se a nave escapar ou se uma interação a encerrar.
4. O inimigo faz o que anunciou, e anuncia a próxima ação.

A única escolha dentro de um posto é a do Reparar: escudo ou casco **[autor]**.

A divisão do turno anterior já vem marcada. No primeiro turno, todos começam em Atirar **[Claude]**.

### Tela

```
Pirate Cutter          Hull 6/6   Shield 0
Next, it will fire for 4 damage.

Your ship              Hull 6/8   Shield 1/3   Distance 0/2

Shoot      Kara, Bo       100%
Repair     Ana             60%    (•) shield  ( ) hull, 1 spare
Flee       nobody
Interact   Captain         40%

Kara      [Shoot]  Repair   Flee   Interact   Rest
Bo        [Shoot]  Repair   Flee   Interact   Rest
Ana        Shoot  [Repair]  Flee   Interact   Rest
Captain    Shoot   Repair   Flee  [Interact]  Rest
                                              [ Go! ]
```

As chances mudam na hora em que alguém troca de posto. Cada posto mostra a lista do que está somando ("Kara 4, Gunner +1, Pulse Lance +1"), e o resultado do turno mostra o dado e os mesmos bônus. O arranjo exato fica com quem constrói.

## 4. A conta, igual para os quatro postos

- **Contribuição de cada pessoa:** habilidade do posto + bônus dos traços dela + humor, idade e ferimento, como nos testes de hoje. Ferido vale 2 a menos. O mínimo é 0: ninguém atrapalha a soma **[aceito]**.
- **Bônus de peças** contam uma vez por posto **[aceito]**. Bônus que valem para todos a bordo (Strategist) e os de motim também contam uma vez por posto **[Claude]**.
- **Dado:** um só por posto, de −2 a +2.
- **Sucesso:** soma + dado maior ou igual à dificuldade. O resultado +2 no dado sempre dá certo, então todo posto ocupado tem pelo menos 20% **[aceito]**.
- **Extra:** cada 4 pontos acima da dificuldade dão +1 ao efeito, menos em Interagir. (Eram 3; as simulações pediram 4, ver seção 8.) Se o sucesso veio só do +2 no dado, não há extra.
- **Traço de sorte** (segunda tentativa, uma vez por ano): vale para o posto em que a pessoa está, no máximo uma por posto por turno **[Claude]**.

Exemplo: Kara (4) e Bo (2) contra dificuldade 4 somam 6. O acerto é garantido, com 20% de chance de +1.

## 5. Os postos

| Posto | Habilidade | Dificuldade | Sucesso |
|---|---|---|---|
| Atirar | Toughness | 3 | dano das armas da nave, + extra |
| Reparar | Tech | 3 | +2 de escudo **ou** +2 de casco, + extra |
| Fugir | Piloting | 3 | +1 de distância, + extra |
| Interagir | Charm | a do inimigo | abre a tela de interação |

**Falha:** nada acontece, em qualquer posto.

**Atirar.** O dano é o que a nave tem hoje (1 + peças). O acerto crítico atual sai; o extra ocupa o lugar dele.

**Reparar [autor aprovou].**
- O posto inteiro faz uma coisa só no turno.
- Escudo: grátis, some no fim da luta. O limite é 2 + a peça de escudo.
- Casco: gasta 1 spare, só se der certo, e permanece depois da luta. Sem spares, ou com o casco inteiro, a opção fica fechada e diz por quê.
- Riscos de peça ("on repair") valem uma vez por turno em que o posto é usado, nas duas opções.

**Escudo como barra [aceito].**
- Todo tiro gasta primeiro o escudo; o resto atinge o casco.
- A luta começa com o valor da peça: Rust Shield começa em 1, com limite 3; Mirror Ward começa em 2, com limite 4; sem peça, começa em 0, com limite 2.
- Se a peça quebra na luta, o limite cai, e o escudo atual cai até ele.
- O escudo do inimigo também é uma barra: começa no valor do arquivo e não se recupera sozinho.

**Fugir [autor aprovou].** Cada inimigo diz a distância para escapar. A distância não se perde. Ao atingi-la, a nave escapa antes de o inimigo agir.

## 6. Interagir

**[autor]** O sucesso leva a uma tela própria com as interações do inimigo. No turno em si, não se escolhe qual interação tentar.

```
THE THUG LOWERS HIS GUN
"Talk fast."

> Offer him a bribe      −100 credits, the fight ends
> Insult his ship        he loses this turn
> Ask who sent him       ???
> Back to the fight
```

- A opção escolhida funciona sem outro teste **[aceito]**.
- O que é certo aparece antes, inclusive quem vai gostar ou não, como nos eventos. Sorteios (`random:`) aparecem como "???".
- Uma opção que custa créditos ou outro recurso que você não tem fica fechada **[Claude]**.
- Uma opção usada não volta na mesma luta. "Back to the fight" sempre existe e não gasta nada.
- Se a luta não acabar, o inimigo age em seguida, a menos que tenha perdido o turno.
- Fechar o jogo nessa tela e voltar mostra a mesma tela **[Claude]**.
- Se não sobrou opção disponível, o posto fica fechado e diz por quê **[Claude]**.
- **Quem conta para um `if:` de tripulante [Claude]:** só quem está no posto Interagir, inclusive o capitão. Se a opção pede um Artist, basta ele estar no posto, mesmo sem ser quem mais contribuiu, e ele vira o `{crew}`. Quem está atirando não conta. Assim, escolher quem mandar conversar é uma decisão.
- Sem `if:` desse tipo, `{crew}` é quem mais contribuiu no posto.
- O posto só fica fechado se nenhuma opção servir a ninguém a bordo. Se só faltar a pessoa certa no posto, ele avisa: "no one here has anything to say".

### Como se escreve

Depois da descrição, no arquivo do inimigo:

```
# Thug
hull: 4
damage: 1
intents: shoot, board, shoot
reward: credits +80
interact: 3
distance: 1
defeat: prison by thugs

A hired gun in a borrowed skiff.

talk: "Talk fast."

* Offer him a bribe
  - credits -100
  - end fight

* Insult his ship
  - enemy loses turn

* Ask who sent him
  random: He laughs and tells you everything.
    - remember: thug_talked
  random: Wrong question.
    - enemy damage +1
```

- **Linhas novas:** `interact:` (dificuldade, padrão 4), `distance:` (padrão 1) e `talk:` (frase da tela, opcional).
- **Opções:** o mesmo formato dos eventos, com `if:`, `tags:`, `random:` e um texto de resultado. `[test: …]`, `success:`/`failure:`, `help:` e `→ combat:` não valem aqui; o verificador explica.
- **Efeitos novos, só para interações:** `end fight`, `enemy loses turn`, `enemy damage +1`, `enemy shield +1`, `enemy hull +1` e `shield +1`, com números positivos ou negativos. Dano e escudo do inimigo não ficam abaixo de 0. Mudanças de dano duram até o fim da luta. Se o casco do inimigo chega a 0, é vitória, com recompensa.
- **Todos os efeitos dos eventos** também valem. `→ event:` encerra a luta e segue para o evento. Se um efeito mata ou prende o capitão, ou destrói a nave, a luta acaba e o jogo segue como faz hoje.
- `end fight` encerra sem recompensa. Se houver prêmio, o autor o escreve na opção.
- O verificador avisa o arquivo e a linha de qualquer erro, e recusa esses efeitos novos em eventos.

**Inimigo sem opções escritas.** Se hoje dá para negociar com ele, isto é, se tem `negotiable: yes` ou se há alguém a bordo com traço de negociação, a tela traz uma opção padrão, "Negotiate a truce", que encerra a luta. A dificuldade padrão nesse caso é 5, como hoje. Se não dá, o posto fica fechado.

**Bônus "on negotiate"** passam a valer para Interagir. A palavra nova é `on interact`; a antiga continua aceita.

## 7. O inimigo

- **Ações e consequências iguais a hoje [aceito]:** atirar, carregar, consertar (+2 de casco), abordar; chance de ferir alguém e de quebrar peça quando um tiro atinge o casco; recompensas, prisão e destruição da nave.
- **Uma correção [Claude]:** hoje a carga se perde se a ação seguinte não for um tiro, embora o jogo prometa que o próximo tiro dobra. A carga passa a durar até o próximo tiro.
- **Abordagem** ignora o escudo. A defesa é vencer, escapar ou fazer o inimigo perder o turno; isso será revisto no combate entre tripulantes.

### Interações iniciais, como modelo para o autor trocar

| Inimigo | Distância | Ideias |
|---|---|---|
| Thug | 1 | suborno; insultar a nave (perde o turno); perguntar quem o mandou (sorteio) |
| Pirate Cutter | 3 (era 2) | entregar suprimentos para que parta; blefar que há reforço (perde o turno); um Ex-Smuggler cita um nome conhecido (encerra) |
| Collector Frigate | 1 | pagar parte da dívida; contestar a papelada (perde o turno); um Economist acha erro na conta (encerra) |
| Void Leech | 1 | oferecer calor, gastando combustível, para que parta; um Artist canta para ela (dano −1); piscar as luzes (sorteio) |

## 8. Equilíbrio

Os números deste documento são ponto de partida. Quem constrói ajusta dificuldades, distância para escapar, casco, dano e escudo dos inimigos e o passo do extra, simulando lutas com tripulações de 1 a 5 pessoas, nave inicial e nave melhorada. Metas **[Claude]**:

- Nas lutas jogadas para vencer, a maioria dura de 3 a 6 turnos.
- Jogando com sensatez, menos de 1% das lutas passam de 15 turnos.
- O capitão sozinho na nave inicial vence ou escapa do Thug em pelo menos 70% das vezes.
- Reagir ao que o inimigo anuncia dá resultado melhor do que atirar com todos sempre, contra o Pirate Cutter e a Collector Frigate. As duas estratégias jogam para vencer. Compara-se primeiro a taxa de vitória, depois o casco perdido e os feridos.
- A fuga é medida à parte. Com 3 ou mais pessoas, todas no leme, escapar logo no primeiro turno de um inimigo rápido deve ser a exceção, não a regra.

O autor recebe a tabela final com o antes e o depois.

## 9. O que muda no projeto

- Regras da luta, tela da luta, a nova tela de interação e a soma por posto (que reaproveita os bônus dos testes de hoje).
- Leitura e verificação dos arquivos de inimigos, com o formato de opções compartilhado com os eventos.
- Os quatro inimigos ganham interações e distância.
- Saves no meio de uma luta são completados com os valores iniciais novos (escudo, distância, nada usado) e continuam.
- Testes: cada posto, a soma, o escudo, a fuga, a interação, os erros do verificador, o save antigo e a simulação de dinastias, que passa a usar o combate novo.
- Guia do autor, referência de formato da skill de eventos e README.

## 10. Fica com quem constrói

Estrutura do código, layout exato das telas, textos curtos do registro de luta e a redação das interações iniciais.
