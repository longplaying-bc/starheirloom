# Combate a pé: design

Marcas: **[autor]** decidido por quem escreve o jogo · **[aceito]** proposto na conversa e não contestado · **[Claude]** decisão minha, ainda não discutida.

## 1. Intenção

Hoje toda briga entre pessoas se resolve num dado só, e o evento não sabe como uma luta terminou: em "The Rival", a rival foge e larga o spike **antes** da luta. O combate a pé usa a lógica do combate de naves, com pessoas no lugar do casco.

**Metas:** quem já joga o combate de naves entende este sem explicação; o jogador escolhe quem proteger e quem ainda aguenta um golpe; num motim, luta-se contra gente conhecida; o autor escreve a história inteira da luta no evento.

**Fora desta etapa:** armas e armaduras pessoais; trocar a abordagem das naves por uma luta a pé; brigas entre dois tripulantes; mudanças automáticas de relação depois da luta.

**O que seria um fracasso:** atacar com todo mundo ser sempre o melhor; contas escondidas; uma luta que não acaba; perder uma dinastia numa briga de bar.

**Restrições:** texto do jogo em inglês; sem dependências; tudo o que o autor já escreveu continua funcionando; saves atuais continuam valendo, mesmo no meio de uma luta de naves.

## 2. Abordagens consideradas

**Onde fica o resultado da luta**
1. **No evento: escolhida [autor].** A história fica num lugar só, e o mesmo adversário serve em vários eventos.
2. No arquivo do inimigo, como nas naves. Nada novo a aprender, mas cada situação pediria um inimigo próprio, e o motim não cabe.
3. Cada final abre outro evento. Já funciona quase todo, mas uma briga viraria quatro arquivos.

**Como são os adversários**
1. **Cada um com sua vida, até três: escolhida [autor].** Cada queda alivia o turno seguinte, e o motim tem rosto. Em troca, Atacar ganha a escolha do alvo.
2. Uma vida para o grupo. Mais simples, mas apaga quem é quem.

## 3. Vida

- **Vida = 2 + Toughness**, de 3 a 7 **[aceito]**. Traços não mudam a vida **[Claude]**.
- Ao zerar, a pessoa **sai da luta e fica ferida [autor]**, com o ferimento que já existe. Quem já estava ferido continua ferido.
- Ninguém morre por zerar a vida. Só morre quem o autor escrever no resultado **[aceito]**.
- A vida volta cheia na luta seguinte **[aceito]**. Fora da luta ela não aparece.
- Quem entra ferido começa com metade, arredondada para cima **[aceito]**, e soma 2 a menos nos postos, como hoje.

## 4. Quem luta

- **O evento decide [autor]:** `with {crew}`, `with {crew} and {pilot}`, `with {target}`. Sem `with`, entram o capitão e todos os adultos a bordo **[aceito]**.
- Num motim, "todos" são o capitão e os leais; na prisão, só o capitão e o {crew} da opção. É a mesma regra dos testes de hoje, que deixa de fora as crianças (menos um capitão criança) **[Claude]**.
- Se ninguém do `with` puder lutar, entram todos os que podem **[Claude]**.
- Bônus de peças da nave não contam a pé **[Claude]**.

## 5. O turno

1. Cada adversário anuncia o que vai fazer e **em quem**.
2. O jogador distribui as pessoas entre os postos. Pode deixar gente descansando.
3. Os postos agem nesta ordem: Atacar, Socorrer, Fugir, Interagir. A luta acaba na hora se todos os adversários caírem, se o grupo escapar ou se uma interação a encerrar.
4. Os adversários de pé fazem o que anunciaram, e anunciam a próxima ação. Se todos os seus caírem, a luta está perdida.

```
Mutiny on the bridge
Rook     Life ███░░░ 3/6     Next, hits Kara for 2
Tamsin   Life █████  5/5     Next, hits Ana for 1

Attack   100%   Bo 5 → 5 vs 3     [Rook]  Tamsin
Help      60%   Ana 3 → 3 vs 3    [guard]  patch up      Ana  [Kara]  Bo
Flee     nobody
Interact nobody

Ana   5/5    Attack 2  [Help 3]  Flee 4   Interact 4  Rest
Kara  2/6    Attack 4   Help 2   Flee 2   Interact 1 [Rest]
Bo    4/4   [Attack 5]  Help 2   Flee 3   Interact 2  Rest
                                                      [ Go! ]
```

A divisão do turno anterior já vem marcada; no primeiro, todos em Atacar. Se o alvo escolhido caiu, passa a ser o próximo de pé **[Claude]**.

## 6. Os postos [autor: os mesmos quatro das naves]

A conta é a das naves: quem está no posto soma, um dado de −2 a +2, dificuldade 3, o +2 sempre dá certo, e cada 4 pontos de sobra dão +1 ao efeito, menos em Interagir.

| Posto | Habilidade | Se der certo |
|---|---|---|
| **Attack** | Toughness | tira 2 de vida do alvo; o que sobra não passa para outro |
| **Help** | Tech | **guard:** anula o próximo golpe em uma pessoa neste turno (cada extra anula mais um) **ou** **patch up:** devolve 2 de vida a uma pessoa |
| **Flee** | Piloting | +1 de distância para o grupo; quem caiu vai junto |
| **Interact** | Charm | abre a tela de opções do adversário, como nas naves |

- `patch up` não levanta quem já caiu, e fecha quando ninguém perdeu vida. Dá para socorrer a si mesmo **[Claude]**.
- As opções de Interagir valem para o grupo adversário inteiro **[aceito]**.

**Traços:** os bônus a pé usam `on attack` e `on help`; `on flee` e `on interact` valem nas duas lutas. Assim um Gunner não soca melhor por saber usar canhões. Brawler, Hothead, Ex-Military, Veteran e Reckless ganham o mesmo +1 também em `attack`; Shell-Shocked, o mesmo −1; Obsessive, o +1 em `help` **[Claude]**.

## 7. Os adversários

Um arquivo por grupo, em `content/foes/`:

```
# Dockhands
person: Big Moe, life 6, damage 2
person: Sal, life 3, damage 1
moves: hit, wind up, hit
interact: 3
distance: 1

Three shifts without sleep and one bottle between them.

talk: "You want to say something? Say it."

* Buy the bottle's replacement
  result: Moe weighs the offer, then the bottle.
  - credits -30
  - end fight
```

- De 1 a 3 linhas `person:`. O nome pode ser `{leader}` ou outra pessoa do evento.
- `moves:` cada um começa pelo primeiro e depois sorteia: `hit` (golpe), `wind up` (o próximo golpe dobra) e `recover` (+2 de vida). Sem a linha, só `hit`.
- O alvo é sorteado entre os seus que estão de pé. Se o alvo cair antes, o golpe se perde.
- `interact:` e `distance:` valem 4 e 1 se não forem escritos. Sem opções, `negotiable: yes` oferece a trégua (dificuldade 5), como nas naves.
- **Efeitos só da luta:** `end fight`, `enemy loses turn` e `enemy damage +1/-1` valem para o grupo; `enemy life -2` atinge o primeiro que estiver de pé. Os de escudo e casco são só das naves, e o verificador avisa.
- Não há recompensa no arquivo: ela fica em `victory:`.

**Amotinados.** `→ fight: mutineers` usa os tripulantes que se rebelaram: o líder e até dois outros, os de maior Toughness. Vida pela mesma regra; dano 2, ou 3 com Toughness 4 ou mais (eram 1 e 2; a simulação pediu mais). Ao cair, ficam feridos de verdade. Se houver mais, a tela diz que os outros ficaram fora da ponte. As interações deles ficam em `content/foes/mutineers.txt`, que não tem linhas `person:` **[Claude]**.

## 8. Os finais, escritos no evento [autor]

```
* Go for the pistol
  tags: violent, risky
  - → fight: mutineers, with {target} and {pilot}
  victory: When the smoke clears, they are the ones on the floor.
    - mutineers leave
  defeat: The flare doesn't miss.
    - {pilot} imprisoned by mutineers
  escape: You make it back to the hold and bar the door.
    - {pilot} imprisoned by mutineers
  truce: Nobody fires. Nobody apologizes either.
    - forgive mutineers
```

- `truce:` vale quando uma interação encerra a luta. É opcional **[Claude]**.
- A luta pode vir direto da opção ou de `success:`, `failure:` ou `random:`. Os finais são da opção: uma luta por opção.
- Cada final aceita os mesmos efeitos de `success:`, com os mesmos nomes, e pode abrir outro evento. Não pode abrir outra luta.
- **Sem o final escrito,** a luta só acaba: os feridos ficam feridos e a viagem segue. O verificador avisa se faltar `victory:` ou `defeat:` numa luta a pé **[aceito]**.
- **Nas naves**, os quatro finais também funcionam, com `→ combat:`, e se somam ao que o inimigo já faz (recompensa, prisão). Lá são todos opcionais e sem aviso. Se o capitão morrer, o final não acontece.
- **Motim:** hoje ele se encerra sozinho quando a opção termina. Com luta, só se encerra depois do final. Se o final não disser nada sobre os amotinados, vale a regra de hoje: o motim se desfaz ou, na retomada da nave, eles são expulsos.
- A luta fica no save com o evento que a abriu. Se o evento mudou ou sumiu, vale o final padrão.

## 9. Eventos convertidos, como modelo

Os textos do autor ficam; o que era sucesso ou falha vira final. As outras opções não mudam.

| Evento | A opção que vira luta | Quem luta |
|---|---|---|
| The Bar at the End of the Dock | Let {crew} handle it | só {crew} |
| Old Debt | falhar em fingir que não o conhece | {crew} e o capitão |
| The Rival | Fight for it | todos |
| The Mutineer Returns | Stand your ground | todos |
| Knives in the Galley | Fight them, side by side with {target} | {target} e o capitão |
| The Bridge at Gunpoint | Go for the pistol | o capitão e os leais |
| Taking Back the Helm | Take the bridge | o capitão e os leais |

Adversários novos: Drunk Miner, Debt Collector, The Rival, Old Mutineer e as interações de Mutineers.

**Consequência:** "Old Debt" e "The Rival" eram os únicos caminhos até a nave Thug. Ela continua no jogo, mas, como o Pirate Cutter, fica sem evento até o autor escrever um.

As demais opções com teste de Toughness continuam com um dado só.

## 10. Equilíbrio

Medido por simulação, como nas naves, sem usar Interagir:
- Uma luta dura de 2 a 6 turnos em média; menos de 1% passa de 15 jogando com sensatez.
- Uma pessoa comum vence o Drunk Miner entre 55% e 80% das vezes.
- Num motim de 2 contra 2, com gente comum, a vitória fica entre 40% e 65%.
- Contra dois ou mais adversários, usar Socorrer na hora certa vence mais do que só atacar.
- Fugir sozinho funciona mais da metade das vezes.

Os números de vida, dano e efeito desta página podem mudar para cumprir essas metas; as mudanças serão contadas ao autor.

## 11. O que muda no projeto

- Uma pasta nova de conteúdo, `content/foes/`, lida e conferida como as outras.
- Regras da luta a pé separadas das da nave, com a conta dos postos e a tela de interações compartilhadas.
- Finais de luta nos eventos, para as duas lutas.
- Uma tela nova, com o mesmo aspecto da de naves. Imagens opcionais em `art/foes/`.
- Guia do autor, formato dos arquivos e simulador atualizados.

## 12. Fica com quem constrói

Nomes internos, arranjo exato da tela, textos curtos do turno ("Kara steps in front of Bo") e as interações iniciais, que o autor pode trocar.
