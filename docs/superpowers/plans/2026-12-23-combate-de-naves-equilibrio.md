# Combate de naves: equilíbrio, antes e depois

Simulação de 600 lutas por caso. Tripulantes com habilidades sorteadas, como no jogo.
Refazer a tabela nova: `node tools/simulate-combat.js`.

- **Atirar:** todo mundo atira sempre (antes, a melhor pessoa a cada turno).
- **Reagir:** sobe o escudo quando o tiro anunciado passaria para o casco; o resto atira.
- **Fugir:** todos no leme desde o primeiro turno.
- "4,2t" é a duração média em turnos.

## Nave inicial

| Inimigo | Pessoas | Antes: atirar | Agora: atirar | Agora: reagir | Antes: fugir | Agora: fugir |
|---|---|---|---|---|---|---|
| Thug | 1 | 71% · 5,6t | 71% · 6,8t | 73% · 7,4t | 75% | 99% |
| Thug | 3 | 99% · 2,6t | 100% · 2,1t | 100% · 2,2t | 96% | 100% |
| Thug | 5 | 100% · 2,3t | 100% · 1,3t | 100% · 1,4t | 99% | 100% |
| Pirate Cutter | 1 | 51% · 3,9t | 16% · 4,6t | 15% · 5,7t | 75% | 52% |
| Pirate Cutter | 3 | 84% · 3,4t | 92% · 3,3t | 99% · 3,9t | 95% | 100% |
| Pirate Cutter | 5 | 92% · 3,2t | 100% · 2,3t | 100% · 2,4t | 99% | 100% |
| Collector Frigate | 1 | 1% · 6,3t | 0% · 4,4t | 0% · 6,7t | 75% | 90% |
| Collector Frigate | 3 | 2% · 6,3t | 17% · 4,2t | 56% · 7,1t | 95% | 100% |
| Collector Frigate | 5 | 2% · 6,3t | 63% · 3,6t | 97% · 4,4t | 99% | 100% |
| Void Leech | 1 | 61% · 13,7t | 32% · 6,3t | 28% · 7,3t | 67% | 93% |
| Void Leech | 3 | 97% · 4,8t | 98% · 2,8t | 100% · 3,3t | 94% | 100% |
| Void Leech | 5 | 100% · 3,3t | 100% · 2,0t | 100% · 2,0t | 98% | 100% |

## Nave melhorada (Rail Driver, Pulse Lance, Rust Shield)

| Inimigo | Pessoas | Antes: atirar | Agora: atirar | Agora: reagir |
|---|---|---|---|---|
| Thug | 1 | 97% · 3,0t | 99% · 1,5t | 99% · 1,6t |
| Thug | 3 | 100% · 1,0t | 100% · 1,0t | 100% · 1,0t |
| Pirate Cutter | 1 | 95% · 1,6t | 88% · 2,8t | 85% · 3,2t |
| Pirate Cutter | 3 | 100% · 1,1t | 100% · 1,9t | 100% · 2,0t |
| Collector Frigate | 1 | 88% · 3,7t | 62% · 3,6t | 47% · 4,9t |
| Collector Frigate | 3 | 99% · 2,3t | 99% · 2,7t | 100% · 2,9t |
| Void Leech | 1 | 90% · 7,1t | 87% · 3,7t | 84% · 3,9t |
| Void Leech | 3 | 100% · 1,1t | 100% · 1,1t | 100% · 1,1t |

## O que os números dizem

- **Tripulação grande agora faz diferença.** Contra a Collector Frigate, 5 pessoas venciam 2% das vezes; agora vencem de 63% a 97%.
- **Reagir compensa** contra os inimigos fortes. Com 3 pessoas contra a Collector Frigate, vai de 17% para 56%. Contra os fracos, a diferença é sair com o casco inteiro.
- **Lutas que não acabavam sumiram.** Contra a Void Leech, 41% das lutas do capitão sozinho passavam de 15 turnos; agora, no máximo 2%, e menos de 1% para quem foge quando a luta vai mal.
- **Limites conhecidos.** Uma nave muito boa com muita gente ainda vence em 1 ou 2 turnos: os inimigos atuais são os do começo do jogo, e isso pede inimigos maiores. Fugir com tripulação grande de um inimigo lento é quase certo.
- **O capitão sozinho sofre mais** contra o Pirate Cutter e a Void Leech, e reagir não ajuda quem está só, porque ninguém atira enquanto ele conserta. Fugir ou conversar é o caminho. A simulação não usa Interagir.

## O que mudou nos inimigos

| Inimigo | Casco | Dano | Escudo | Distância | Outros |
|---|---|---|---|---|---|
| Thug | 4 → 5 | 1 | 0 | 1 | |
| Pirate Cutter | 6 → 9 | 2 | 0 | 3 | |
| Collector Frigate | 9 → 14 | 2 → 3 | 1 → 2 | 1 | |
| Void Leech | 5 → 7 | 1 → 2 | 0 | 1 | não se conserta mais |
