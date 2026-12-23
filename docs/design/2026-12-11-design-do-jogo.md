# Herdeiros das Estrelas — Documento de Design

> Nome provisório. Data: 2026-12-11.
> Status: **aprovado pelo autor em 2026-12-11.**
> Legenda: **[decidido]** = escolha do autor do jogo; **[proposta]** = escolha do Claude, aceita ou pendente de revisão.

## 1. Intenção

Um roguelike de navegador, em fantasia espacial, inspirado em Oregon Trail, FTL, RimWorld, Crusader Kings 3 e Balatro.

O jogador controla um aventureiro que viaja entre paradas (planetas, satélites, estações, outras naves) à procura de um **tesouro perdido** entre as estrelas. O objetivo do jogo é **gerar histórias orgânicas**: cada vida do piloto deve terminar com uma história que dê vontade de contar, seja trágica, engraçada, triste ou uma morte em glória.

Quando o piloto morre ou a partida termina, o jogador continua com um **herdeiro**, seja um filho do piloto com outro tripulante ou um membro da tripulação. O herdeiro recebe a nave, as pistas e parte dos recursos, **na mesma galáxia persistente**.

## 2. Objetivos, não objetivos e antiobjetivos

**Objetivos**
- Histórias que surgem do cruzamento entre sistemas (traços, relações, envelhecimento, memória do mundo) e de eventos escritos à mão.
- Uma dinastia que atravessa gerações, em que cada vida deixa marca no mundo e no herdeiro.
- Escolhas cujo resultado depende da combinação entre nave e tripulação, com o "efeito Balatro" visível ao jogador.
- O autor do jogo escreve eventos com facilidade e sem saber programar. **[decidido]**
- Roda no navegador e fica hospedado no GitHub, editável de qualquer computador. **[decidido]**

**Não objetivos (por enquanto)**
- Combate em tempo real ou tático complexo como o do FTL. **[decidido]**
- Animações, efeitos visuais e arte gerada. A arte é pixel art estática feita pelo autor. **[decidido]**
- Multijogador, contas e servidor.
- Versão para celular nativa (o site deve funcionar razoavelmente em telas pequenas, mas sem prioridade).

**Antiobjetivos (o que faria o jogo fracassar mesmo funcionando)**
- Eventos que parecem um roteiro fixo, em que todas as partidas contam a mesma história.
- Traços e peças que são só números escondidos, sem o jogador ver *por que* algo deu certo ou errado.
- Uma galáxia persistente que fica "já vi tudo" depois de duas gerações.
- Um formato de evento tão técnico que o autor desista de escrever.

## 3. Restrições

- O autor **não programa**. Todo conteúdo (eventos, traços, peças, lugares, textos) fica em arquivos de texto editáveis sem tocar no código. **[decidido]**
- Sem etapa de compilação: o repositório publicado é o próprio jogo. **[proposta]**
- Arte: PNGs estáticos e pequenos, em escala inteira (pixel art nítida). Música e efeitos: arquivos de áudio do autor. **[decidido]**
- **Morte definitiva** [decidido]: um único save por dinastia, gravado automaticamente; não há como voltar a um ponto anterior. Exportar/importar serve só para mudar de computador.
- **Tom** [decidido]: mistura de humor absurdo, aventura pulp e drama sério. O evento "Dívida Antiga" (seção 6.2) é a referência de tom.
- Idioma do jogo: português. O código fica preparado para tradução futura, mas sem implementá-la agora. **[proposta]**

## 4. Abordagens consideradas

**Plataforma** *(escolha do Claude, a quem o autor delegou o "como")*
1. **JavaScript puro + GitHub Pages, sem compilação** — escolhida. Nada para instalar; editar no github.com já atualiza o jogo online.
2. Motor de jogo (Godot, Phaser) — descartada: exige instalação e aprendizado, e não traz ganho para um jogo de texto com imagens estáticas.
3. Framework web com compilação (React/Vite) — descartada: exigiria Node e um passo de build, o que atrapalha a edição pelo navegador.

**Formato dos eventos** *(escolha do autor)*
1. **Arquivos de texto num formato próprio, legível, com verificador em português e tela de teste no jogo** — escolhida.
2. Twine ou Ink — descartadas: são feitas para histórias ramificadas lineares e lidam mal com condições sistêmicas (traços, idade, memórias do mundo).
3. Editor de formulários no jogo — adiada: é um segundo programa inteiro para manter. Pode vir depois.

**Núcleo de jogabilidade** *(escolha do autor)*: eventos com escolhas e gestão de recursos (estilo Oregon Trail) + combate por turnos simples. Nos dois casos, peças da nave e traços dos tripulantes modificam os resultados, como os curingas do Balatro.

## 5. O jogo

### 5.1 Ciclo principal
1. Na nave, o jogador vê o mapa da galáxia atual, os recursos, a tripulação e as pistas.
2. Escolhe um destino. A viagem consome **combustível, suprimentos e tempo**, e pode disparar eventos de viagem.
3. Ao chegar, acontece um **evento do lugar** e depois ficam disponíveis as **ações do lugar**: comerciar, reparar ou trocar peças, recrutar, descansar, explorar (que gera mais eventos), investigar pistas.
4. Os eventos podem levar a **combate**, mudar relações, criar **memórias do mundo**, dar pistas ou missões.
5. O tempo passa a cada ação. Os personagens envelhecem, as relações evoluem e acontecem nascimentos e mortes.
6. Quando o piloto morre, a partida termina: aparece a **crônica da vida** e o jogador escolhe o herdeiro.

### 5.2 Tempo e envelhecimento **[decidido: o tempo passa a cada ação; proposta: escala]**
- Viagens custam **meses**; ações em um lugar custam semanas ou dias. **[proposta]**
- Uma vida típica rende **20 a 40 anos jogáveis**. O piloto começa adulto jovem. **[proposta]**
- A idade muda atributos (juventude: imprudência e vigor; velhice: sabedoria e fragilidade) e aumenta o risco de morte natural.
- Tripulantes também envelhecem, se aposentam ou morrem. Crianças nascidas a bordo crescem e podem virar tripulantes.

### 5.3 Mapa **[decidido: várias galáxias com pontos de parada; persistente]**
- O universo tem **várias galáxias** (proposta: 4 a 6). Cada uma tem de 15 a 30 **pontos de parada** ligados em rede, e uma viagem entre galáxias é cara e rara. **[proposta]**
- Tipos de parada: planeta, lua ou satélite, estação espacial, nave à deriva, nave mercante, ruína, campo de asteroides etc. Cada tipo tem eventos e ações próprios.
- Gerado proceduralmente a partir de uma **semente** quando a dinastia começa e **persistente** entre gerações.
- Para evitar o "já vi tudo": os lugares **mudam com o tempo**. Estações podem ser abandonadas, facções crescem e caem, surgem paradas novas e personagens morrem e são substituídos. **[proposta]**

### 5.4 O tesouro e as pistas **[decidido: pistas estreitam a região; proposta: estrutura]**
- O tesouro fica num ponto fixo, sorteado na criação do mundo.
- Existem de 5 a 7 **pistas** que estreitam a busca em camadas: **galáxia → região → lugar exato**.
- Cada pista está "presa" a uma situação: um mapa rasgado numa ruína, um ancião que só fala em troca de um favor, um rival que tem uma peça. **A caça ao tesouro gera missões orgânicas.**
- As pistas são **herdadas** integralmente. O mapa marca as regiões já descartadas.
- Pode haver **rivais** (outras dinastias ou NPCs) também atrás do tesouro, que avançam com o tempo. **[proposta, opcional para a primeira versão]**

### 5.5 Tripulação e personagens
- Todo personagem (piloto, tripulantes, NPCs relevantes) tem nome, idade, **atributos** (proposta: Pilotagem, Combate, Técnica, Lábia, Ciência, Vigor), **traços** (2 a 4), **humor** e **relações** com os outros.
- **Traços** são o coração do jogo. Cada traço pode:
  - modificar testes e ações (efeito Balatro, sempre exibido: "+2 por Kara, Artilheira");
  - liberar opções em eventos;
  - servir de **condição de eventos** (ex.: "Ex-Contrabandista" faz aparecer o evento "Dívida Antiga");
  - afetar relações (o "Imprudente" irrita o "Covarde").
- **Relações**: um número de afinidade entre cada par (rivalidade ↔ amizade) e estados especiais (romance, casamento, inimizade, mentor). Mudam com eventos, convivência e traços compatíveis ou conflitantes.
- **Recrutamento**: em lugares e eventos. A tripulação tem limite de vagas, definido pela nave.
- **Filhos**: um casal com romance pode ter filhos. A criança herda **uma mistura dos traços e atributos dos pais**, com chance de traço novo. Criança não é tripulante ativo até a idade adulta (proposta: 16 anos), mas pode ser escolhida como herdeira (com regência ou desvantagens, se for muito jovem). **[proposta]**

### 5.6 A nave
- A nave tem **atributos** (Casco, Escudo, Motor, Combustível máximo, Carga, Vagas de tripulação) e **encaixes de peças** (proposta: Arma ×2, Motor, Escudo, Utilitário ×2, Cabines).
- **Peças** têm efeitos ao estilo curinga (ex.: "Reator Instável: reparos rendem o dobro, 15% de chance de dano interno"). Podem ser compradas, encontradas, trocadas e **quebrar**.
- **Reparos** custam peças de reposição ou créditos, e o tempo e a qualidade dependem de quem repara.
- A nave é **herdada inteira**, com histórico ("Casco remendado por três gerações").

### 5.7 Testes e o efeito Balatro **[decidido: nave + tripulação influenciam; proposta: regra]**
- Toda escolha arriscada é um **teste**: atributo do tripulante escolhido + modificadores de traços + peças + situação, contra uma dificuldade, com um dado pequeno de sorte.
- Antes de confirmar, o jogo mostra a **chance estimada** e a lista de modificadores. Depois, mostra **quais cartas entraram em ação**.
- O jogador escolhe **quem** da tripulação faz a ação. Essa é a principal decisão tática.

### 5.8 Combate por turnos **[decidido]**
- Confronto entre a sua nave e um inimigo (nave, monstro, abordagem).
- A cada turno, você escolhe uma ação e quem a executa: **Atirar, Reparar, Fugir, Negociar**, mais ações liberadas por peças ou traços (Abordar, Hackear, Blefar…).
- O inimigo tem intenções visíveis (ex.: "vai atirar 3"), para haver decisão real. **[proposta]**
- Consequências duram: casco danificado, peças quebradas, tripulantes **feridos ou mortos**, traços ganhos ("Cicatriz de Batalha").
- O combate é curto: 3 a 8 turnos.

### 5.9 Recursos
Créditos, combustível, suprimentos (comida e vida a bordo), peças de reposição, carga comercial. Ficar sem combustível ou suprimentos gera eventos desesperados, como no Oregon Trail.

### 5.10 Memória do mundo **[proposta]**
- Eventos podem gravar **memórias** (`lembrar: dívida_paga_ao_homem_do_olho`), ligadas ao mundo, a um personagem ou à família.
- Outros eventos podem exigir ou evitar memórias, o que permite consequências décadas depois e com outras gerações ("Seu pai me pagou o que devia. Posso confiar em você.").
- NPCs relevantes são personagens persistentes, com nome, idade e opinião sobre a família.

### 5.11 Fim de vida, crônica e herança
- A vida termina com a **morte do piloto** (combate, evento, velhice, doença) ou com a **destruição da nave** (que mata todos a bordo, exceto quem estava em terra ou numa estação).
- **Crônica da vida** **[proposta aceita]**: um resumo gerado dos marcos, como "Lia Vorn, 58 anos. Pagou a dívida de um contrabandista, perdeu o braço contra piratas de Kessa, casou-se com o mecânico Bo. Morreu fugindo de uma tempestade iônica, a duas pistas do tesouro." Os eventos marcam momentos com `crônica: …`.
- A **árvore da dinastia** guarda todas as crônicas.
- **Herdeiros possíveis**: filhos (de qualquer idade, com regras para menores) ou tripulantes sobreviventes com lealdade alta. **[decidido: filhos ou tripulantes]**
- **O que passa adiante** **[decidido: nave e pistas; proposta: o resto]**:
  - fica: nave (no estado em que estiver, se sobreviveu), todas as pistas, memórias do mundo, mapa explorado;
  - parcial: proposta de 25% dos créditos, metade da carga;
  - se perde: a maior parte dos recursos e tripulantes que não têm lealdade ao herdeiro (podem ir embora).
- Se a nave foi destruída, o herdeiro começa com uma nave velha, mas mantém pistas e memórias.
- **Fim de jogo**: encontrar o tesouro encerra a dinastia com uma crônica final. A dinastia também termina se não houver herdeiro elegível.

## 6. Autoria de conteúdo

### 6.1 Arquivos de conteúdo
Todo conteúdo fica em `conteudo/`, em arquivos de texto, um por item:
```
conteudo/
  eventos/        (um arquivo .txt por evento, em subpastas por tema)
  tracos/         (traços de personagem)
  pecas/          (peças da nave)
  lugares/        (tipos de parada e seus nomes/descrições)
  inimigos/       (adversários de combate)
  nomes/          (listas para geração de nomes)
arte/             (PNGs)
audio/            (músicas e efeitos)
```

### 6.2 Formato de evento **[decidido]**
Formato próprio, parecido com um roteiro, em português. Exemplo de referência:
```
# Dívida Antiga
lugar: estação
condição: tripulante com traço Ex-Contrabandista ou Apostador

Um homem de olho biônico bloqueia a rampa.
"{tripulante}, quanto tempo. Você ainda me deve 300 créditos."

* Pagar a dívida
  - créditos -300
  - {tripulante} lealdade +2
  - lembrar: divida_paga

* Negar conhecê-lo  [teste: Lábia 4]
  sucesso: Ele hesita e vai embora resmungando.
  falha: Ele saca uma arma. → combate: capanga

* Deixar {tripulante} resolver sozinho
  - {tripulante} ganha traço "Ressentido"
  - lembrar: divida_ativa
```
Elementos a cobrir (detalhamento no plano): título; onde ocorre; condições (traços, atributos, idade, recursos, memórias, pistas, relações); peso/raridade; texto com variáveis (`{tripulante}`, `{piloto}`, `{lugar}`); opções com condições de exibição; testes com sucesso/falha; efeitos (recursos, atributos, traços, relações, memórias, pistas, crônica, combate, seguir para outro evento, morte, nascimento, recrutamento); encadeamento entre eventos.

Os outros tipos (traços, peças, inimigos) usam um formato do mesmo estilo, mais simples.

### 6.3 Verificador
Um verificador lê todos os arquivos de conteúdo e lista problemas **em português, com arquivo e linha** ("dividas.txt, linha 12: a opção 'Fugir' não diz o que acontece"; "traço 'Apostadr' não existe — você quis dizer 'Apostador'?"). Ele roda de dois jeitos:
- dentro do jogo, numa tela de autor;
- automaticamente no GitHub a cada alteração, avisando se algo quebrou. **[proposta]**

### 6.4 Tela do autor
Uma área escondida no jogo (ex.: `?autor` no endereço) para:
- ver a lista de eventos e os erros do verificador;
- **disparar qualquer evento** com uma tripulação escolhida ou gerada;
- ajustar recursos, idade, traços e memórias para testar condições.

### 6.5 Skill "escrever evento" **[decidido]**
Uma skill do Claude, guardada no repositório (`.claude/skills/`), que:
1. recebe a descrição do autor em linguagem natural, no estilo do exemplo dele ("Nome do evento - Dívida antiga / estação espacial / ativa quando…");
2. converte para o formato do jogo, usando os traços, peças e lugares que já existem;
3. **pergunta** o que estiver ambíguo ou faltando (valores como "X", dificuldade de testes, traço inexistente: criar novo ou usar parecido?), sem inventar números importantes em silêncio;
4. salva o arquivo no lugar certo, roda o verificador e mostra o resultado;
5. se aparecer um traço, peça ou memória nova, oferece criar o arquivo correspondente.

Variações úteis da mesma skill: criar traço, criar peça, revisar um evento existente.

### 6.6 Arte e áudio
- Cada elemento visual tem um **nome de arquivo previsível** (`arte/lugares/estacao.png`, `arte/retratos/…`). Se o arquivo não existir, o jogo mostra um quadrado provisório com o nome, então dá para jogar antes da arte ficar pronta.
- Lista de arte e áudio necessários gerada automaticamente (o que falta e em que tamanho). **[proposta]**
- Música por contexto (mapa, estação, combate, morte), em loop, com transição simples.

## 7. Tecnologia **[proposta — o "como" foi delegado ao Claude]**
- HTML + CSS + JavaScript moderno (módulos ES), **sem compilação e sem dependências externas** em tempo de execução.
- Renderização em HTML/CSS (texto, botões, painéis) com imagens pixel art em `image-rendering: pixelated`. Sem canvas, a não ser no mapa, se fizer falta.
- Gerador de números aleatórios com semente (mundo reproduzível; útil para depurar).
- **Salvamento** automático no navegador (localStorage), com **exportar/importar** um arquivo de save, para levar a partida a outro computador.
- Testes automatizados da lógica (regras, verificador, geração) rodando no GitHub Actions.
- Hospedagem no **GitHub Pages**; o repositório fica na conta do autor.

## 8. Primeira versão jogável (escopo do marco 1) **[proposta]**
Objetivo: uma dinastia jogável de ponta a ponta, ainda pequena.
- 1 galáxia pequena (~15 paradas), 3 pistas, tesouro encontrável.
- Tripulação com 6 atributos, ~15 traços, relações, romance e filhos.
- Nave com ~12 peças, reparos e quebra.
- Combate por turnos com 3 a 4 inimigos.
- ~20 eventos de exemplo (escritos pelo Claude como modelo, para o autor editar ou substituir).
- Tempo, envelhecimento, morte, crônica e herança.
- Verificador, tela do autor e skill "escrever evento".
- Arte e áudio provisórios (placeholders).
- Publicação no GitHub Pages.

Depois: mais galáxias, rivais, facções, mundo que muda com o tempo, mais conteúdo e equilíbrio.

## 9. Fica a cargo de quem constrói
- Números de balanceamento (custos, dificuldades, chances de nascimento e morte).
- Sintaxe exata do formato de eventos além do exemplo, desde que continue legível para quem não programa e que a skill a domine.
- Algoritmo de geração do mapa e estrutura interna do código.
- Layout das telas, contanto que seja simples, legível e use a arte estática.

## 10. Amendment (2026-12-11) — language and simplicity [decided]

- **Everything in English**: game text, content files, event format keywords, code, verifier messages and the author guide. Working title: **Heirs of the Stars**. The author may keep describing events in Portuguese; the "write event" skill converts and translates them into the English format.
- **Keep it simple and mostly text-based**: screens are text, buttons and static art. The galaxy map is a list of destinations (no drawn map in the first version).
- The implementation plan (`docs/superpowers/plans/2026-12-11-first-playable-version.md`) supersedes sections 6.2 (format keywords now in English) and 3 (language).

## 11. Amendment (2026-12-23) — the universe

The lore and its design rules live in `docs/universo.md`. The player's family is an accident the
Loom (the secret order) did not foresee **[decided]**.
