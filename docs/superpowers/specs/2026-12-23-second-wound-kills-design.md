# Segundo ferimento mata

**Status:** aprovado em conversa em 23/12/2026.

**Intenção:** dar peso ao ferimento. Curar, descansar ou poupar alguém passa a ser uma decisão de verdade.

## Regra
- Quem já está ferido e é ferido de novo morre. Vale para todos, **inclusive o capitão**, em qualquer fonte: evento, tiro, abordagem, briga, fome.
- A causa vai para a crônica (`starved`, `was killed fighting a Thug`...). Se o capitão morre em combate, a luta termina ali.
- A prévia de uma opção que com certeza fere um ferido diz "Kara dies". Efeitos com porcentagem continuam em segredo.
- A tela da tripulação avisa "wounded: another wound kills".
- **Protective Parent:** filho ferido, humor −3 (como antes); filho morto pelo segundo ferimento, humor −5. Quando morre o último filho vivo, por qualquer causa, o pai ou a mãe perde o traço. Quem nunca teve filhos fica com ele.

## Exceções
- A cápsula de fuga salva o capitão mesmo ferido. O tiro que destrói a nave não sorteia ferido antes, para não matar o capitão no lugar da cápsula.
- Doença (Sickly) não atinge quem já está ferido, então não mata sozinha.

## Cura na prisão
Preso, o capitão não pode descansar. Ferido, tem 15% de chance por semana de melhorar (`PRISON.healChance`), antes do evento da semana.

## Não muda
As outras chances de ferir e de curar, e os eventos já escritos.

## Abordagens
1. **Uma única função de ferimento usada por todas as fontes (escolhida).** Hoje combate, fome e briga marcam o ferido por conta própria.
2. Checar em cada lugar: menos mudança, mas qualquer fonte nova esquece a regra.
3. Níveis de ferimento (leve, grave): mais nuance, mas não foi o que se pediu.

## Plano
1. `characters.js`: `wound(state, content, c, cause)` devolve `{ died, lines }`; `kill(state, id, cause, content)` tira o traço de pais sem filhos vivos e devolve linhas.
2. Usar `wound` em `events.js` (efeito e prévia), `combat.js`, `travel.js` (fome) e `happenings.js` (briga).
3. Telas, guia do autor e formato do write-event.
4. Testes em `tests/second-wound.test.js`.
