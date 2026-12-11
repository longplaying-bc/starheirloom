# Herdeiros das Estrelas — Primeira Versão Jogável: Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uma dinastia jogável de ponta a ponta no navegador (marco 1 do design, seção 8), com conteúdo em arquivos de texto que o autor escreve sem programar.

**Architecture:** Site estático em JavaScript puro (módulos ES), sem compilação. A lógica do jogo (`js/regras/`, `js/conteudo/`) é pura e testada com `node --test`. A interface (`js/ui/`) só lê o estado e chama as regras. O conteúdo vive em `conteudo/**/*.txt`. Um índice `conteudo/indice.json` é gerado por script, porque o navegador não consegue listar pastas no GitHub Pages. O GitHub Actions roda testes e verificador, gera o índice e publica no Pages.

**Tech Stack:** HTML/CSS/JS (ES2022, módulos nativos), Node 22 só para testes e ferramentas (`node:test`, `node:assert`, nenhuma dependência npm), Playwright pré-instalado só para o teste de fumaça local, GitHub Actions + GitHub Pages.

**Spec:** `docs/design/2026-12-11-design-do-jogo.md`

## Global Constraints

- Nenhuma dependência em tempo de execução; nenhum `npm install` necessário para jogar ou editar conteúdo.
- Todo texto visível ao jogador e toda mensagem do verificador em **português**.
- Todo conteúdo de jogo (eventos, traços, peças, lugares, inimigos, nomes) vem de `conteudo/`; o código não contém texto de evento.
- Morte definitiva: um único save por dinastia (`localStorage`, chave `herdeiros.save.v1`), gravado automaticamente após cada ação; sem carregar estado anterior. Exportar/importar arquivo `.json` existe só para trocar de computador.
- Toda aleatoriedade passa pelo RNG com semente guardado no estado (nunca `Math.random` na lógica).
- Identificadores de conteúdo (traços, peças, memórias, eventos) comparados por **chave normalizada**: minúsculas, sem acentos, espaços e hífens → `_` (`"Ex-Contrabandista"` → `ex-contrabandista`, `"Ressentido"` → `ressentido`).
- Escala de tempo: viagem = 1–3 meses; ação em lugar = 1 semana; idade inicial do piloto 20–25; adulto aos 16.
- Marco 1: 1 galáxia de ~15 paradas, 3 pistas, ~15 traços, ~12 peças, 3–4 inimigos, ~20 eventos.
- Herança: nave (se sobreviveu), todas as pistas, memórias e mapa explorado ficam; 25% dos créditos e 50% da carga passam; tripulante com lealdade < 3 ao herdeiro vai embora.
- Pixel art com `image-rendering: pixelated`; arquivo ausente → placeholder com o nome esperado.
- Tom de referência dos eventos de exemplo: "Dívida Antiga" (design, seção 6.2).

## Review Focus

1. **Autor escreve evento com erro** (traço inexistente, opção sem efeito, `→ combate:` para inimigo que não existe, indentação torta): o verificador aponta arquivo + linha em português com sugestão de nome parecido, e o jogo **pula** o evento quebrado em vez de travar. → testes na Task 4 e Task 7.
2. **Save antigo após mudar conteúdo** (traço/peça/evento renomeado ou apagado): o save ainda carrega; referências desconhecidas são descartadas com aviso no console. → teste na Task 2.
3. **Nenhum herdeiro elegível** (todos mortos, sem filhos): a dinastia termina com crônica final, sem tela vazia. → teste na Task 11.
4. **Sem combustível ou suprimentos e nenhum destino alcançável**: dispara evento de desespero (`lugar: desespero`) ou, sem nenhum, um resgate padrão com custo; nunca um beco sem saída. → teste na Task 9.
5. **Arte/áudio ausente ou autoplay bloqueado**: placeholder visível; música começa no primeiro clique. → teste de fumaça na Task 13.

---

## Estrutura de arquivos

```
index.html                      página única; carrega js/principal.js
estilo.css
js/principal.js                 inicialização, carrega conteúdo, liga UI
js/nucleo/aleatorio.js          RNG com semente
js/nucleo/chave.js              normalização de identificadores
js/nucleo/estado.js             forma do estado, novo estado, salvar/carregar/exportar
js/conteudo/linhas.js           utilitário: texto → linhas com número e indentação
js/conteudo/condicoes.js        frase de condição → objeto; avaliar(objeto, contexto)
js/conteudo/efeitos.js          frase de efeito → objeto
js/conteudo/analisador-evento.js
js/conteudo/analisador-ficha.js traços, peças, lugares, inimigos (formato "ficha")
js/conteudo/verificador.js
js/conteudo/carregador.js       lê indice.json e os .txt (navegador e Node)
js/regras/personagens.js        criar, envelhecer, morrer, filhos, herança de traços
js/regras/relacoes.js
js/regras/nave.js
js/regras/testes.js             teste de perícia + modificadores visíveis
js/regras/eventos.js            escolher evento, ligar {tripulante}, aplicar efeitos
js/regras/combate.js
js/regras/mundo.js              gerar galáxia, paradas, tesouro, pistas
js/regras/viagem.js             viajar, ações de lugar, tempo
js/regras/heranca.js            fim de vida, crônica, herdeiros
js/ui/*.js                      uma tela por arquivo (ver Task 12)
conteudo/{eventos,tracos,pecas,lugares,inimigos,nomes}/
conteudo/indice.json            GERADO — não editar
arte/, audio/
ferramentas/gerar-indice.js
ferramentas/verificar.js        CLI do verificador
ferramentas/servidor.js         servidor local estático (gera índice ao iniciar)
testes/*.test.js
testes/fumaca.mjs               teste de fumaça com Playwright (local)
.github/workflows/publicar.yml
.claude/skills/escrever-evento/SKILL.md
LEIA-ME.md                      guia do autor em português
```

---

### Task 1: Esqueleto, RNG e chave

**Files:**
- Create: `index.html`, `estilo.css`, `js/principal.js`, `js/nucleo/aleatorio.js`, `js/nucleo/chave.js`, `ferramentas/servidor.js`, `package.json` (só `"type": "module"` e script `"test": "node --test testes/"`), `.gitignore`
- Test: `testes/nucleo.test.js`

**Interfaces:**
- Produces:
  - `criarAleatorio(semente: number) -> { proximo(): number /*[0,1)*/, inteiro(min, max): number /*inclusivo*/, escolher(lista), embaralhar(lista) -> nova lista, chance(p): boolean, estado(): number }` e `restaurarAleatorio(estado: number)` — algoritmo mulberry32; o estado interno é um único inteiro serializável.
  - `chave(texto: string) -> string` conforme Global Constraints.

- [ ] **Step 1: Testes que falham**

```js
test('mesma semente, mesma sequência', () => {
  const a = criarAleatorio(42), b = criarAleatorio(42);
  assert.deepEqual([a.proximo(), a.proximo()], [b.proximo(), b.proximo()]);
});
test('restaurar continua de onde parou', () => {
  const a = criarAleatorio(7); a.proximo();
  const b = restaurarAleatorio(a.estado());
  assert.equal(a.proximo(), b.proximo());
});
test('inteiro é inclusivo e dentro do intervalo', () => {
  const a = criarAleatorio(1);
  for (let i = 0; i < 500; i++) { const n = a.inteiro(1, 3); assert.ok(n >= 1 && n <= 3); }
});
test('chave normaliza', () => {
  assert.equal(chave('Ex-Contrabandista'), 'ex-contrabandista');
  assert.equal(chave('  Cicatriz de Batalha '), 'cicatriz_de_batalha');
  assert.equal(chave('Lábia'), 'labia');
});
```

- [ ] **Step 2:** `npm test` → FAIL (módulos não existem).
- [ ] **Step 3:** Implementar os dois módulos. `index.html` com `<main id="tela">` e `<script type="module" src="js/principal.js">`; `principal.js` escreve "Herdeiros das Estrelas — carregando…". `ferramentas/servidor.js`: `node:http` servindo a pasta raiz na porta 8080 com MIME de `.html .js .css .json .txt .png .mp3 .ogg`.
- [ ] **Step 4:** `npm test` → PASS; `node ferramentas/servidor.js` e abrir `http://localhost:8080` mostra o texto.
- [ ] **Step 5:** Commit `feat: esqueleto do projeto, RNG com semente e chave`.

---

### Task 2: Estado do jogo e salvamento

**Files:**
- Create: `js/nucleo/estado.js`
- Test: `testes/estado.test.js`

**Interfaces:**
- Consumes: `criarAleatorio`, `restaurarAleatorio`.
- Produces — forma do estado (todas as tasks usam estes nomes):

```js
{
  versao: 1,
  rng: number,                       // estado do RNG
  data: { ano: number, mes: number },// mês 1–12
  dinastia: { nome, geracao: number, cronicas: [ {personagemId, texto, nascimento, morte} ], terminada: false, tesouroEncontrado: false },
  pilotoId: string,
  personagens: { [id]: Personagem }, // todos, vivos e mortos, incluindo NPCs
  tripulacao: [id],                  // a bordo, exceto o piloto
  nave: { nome, casco, cascoMax, escudo, motor, combustivelMax, cargaMax, vagas, encaixes: { arma1, arma2, motor, escudo, util1, util2 } /* {peca, quebrada} | null */, porao: [pecaId], historico: [string] } | null,
  recursos: { creditos, combustivel, suprimentos, reposicao, carga },
  mundo: { semente, galaxias: [...], paradas: { [id]: Parada }, tesouro: { paradaId }, pistas: [Pista] },
  posicao: paradaId,
  memorias: { [chave]: { desde: {ano,mes}, sobre?: personagemId } },
  eventosVistos: { [eventoId]: number },
  registroVida: [ {data, texto} ],    // marcos para a crônica da vida atual
  telaAtual: { tipo, dados }          // para retomar após recarregar
}
// Personagem: { id, nome, nascimento:{ano,mes}, morte:null|{ano,mes,causa}, atributos:{pilotagem,combate,tecnica,labia,ciencia,vigor}, tracos:[chave], humor:number, lealdade:number, ferido:boolean, relacoes:{[id]:number}, estados:{[id]:'romance'|'casados'|'inimigos'|'mentor'}, pais:[id,id]|[], filhos:[id], local: 'nave'|paradaId }
```

  - `novoEstado(semente: number) -> Estado` (mundo e personagens vazios; preenchidos pela Task 8).
  - `salvar(estado, armazenamento = localStorage)`, `carregar(armazenamento = localStorage) -> Estado|null`, `exportar(estado) -> string`, `importar(texto, conteudo) -> Estado` (lança `Error` em português se inválido).
  - `limparReferencias(estado, conteudo) -> string[]` — remove traços, peças e memórias de eventos que não existem mais no conteúdo carregado; retorna avisos.

- [ ] **Step 1: Testes que falham**

```js
test('salvar e carregar devolvem o mesmo estado', () => {
  const mem = mapaFalso(); const e = novoEstado(5);
  salvar(e, mem); assert.deepEqual(carregar(mem), e);
});
test('sem save, carregar devolve null', () => assert.equal(carregar(mapaFalso()), null));
test('importar texto inválido lança erro em português', () =>
  assert.throws(() => importar('lixo', conteudoVazio), /save inválido/i));
test('traço removido do conteúdo é descartado com aviso', () => {
  const e = novoEstado(1);
  e.personagens.p1 = personagemTeste({ tracos: ['artilheira', 'traco_apagado'] });
  const avisos = limparReferencias(e, { tracos: { artilheira: {} }, pecas: {}, eventos: {} });
  assert.deepEqual(e.personagens.p1.tracos, ['artilheira']);
  assert.match(avisos[0], /traco_apagado/);
});
```
(`mapaFalso()` = objeto com `getItem/setItem` sobre um `Map`; `personagemTeste(over)` em `testes/ajuda.js`, também criado aqui.)

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: estado do jogo e salvamento`.

---

### Task 3: Condições e efeitos (a linguagem dos eventos)

**Files:**
- Create: `js/conteudo/condicoes.js`, `js/conteudo/efeitos.js`
- Test: `testes/condicoes.test.js`, `testes/efeitos.test.js`

**Interfaces:**
- Produces:
  - `lerCondicao(frase: string) -> Condicao | { erro: string }`
  - `avaliar(cond: Condicao, ctx: { estado, ligacoes: {tripulante?: id, alvo?: id} }) -> { ok: boolean, ligacoes }` — para condições "tripulante com…", devolve a ligação escolhida (primeiro candidato em ordem do RNG).
  - `lerEfeito(frase: string) -> Efeito | { erro: string }`

Frases de condição aceitas (caixa e acentos ignorados; `ou` separa alternativas):

| Frase | Objeto |
|---|---|
| `tripulante com traço X ou Y` | `{tipo:'tripulanteTraco', tracos:['x','y']}` |
| `piloto com traço X` | `{tipo:'pilotoTraco', tracos:['x']}` |
| `piloto idade > 50` (`> < >= <= =`) | `{tipo:'idade', quem:'piloto', op:'>', valor:50}` |
| `créditos >= 100` (também combustível, suprimentos, reposição, carga, casco) | `{tipo:'recurso', recurso:'creditos', op, valor}` |
| `tripulação >= 3` | `{tipo:'tamanhoTripulacao', op, valor}` |
| `lembra X` / `não lembra X` | `{tipo:'memoria', chave:'x', negar:false/true}` |
| `pistas >= 2` | `{tipo:'pistas', op, valor}` |
| `tem peça X` | `{tipo:'peca', peca:'x'}` |
| `piloto em romance` | `{tipo:'romance'}` |

Frases de efeito aceitas (`{tripulante}`, `{piloto}`, `{alvo}` são referências):

| Frase | Objeto |
|---|---|
| `créditos -300` (recursos e `casco`) | `{tipo:'recurso', recurso, delta:-300}` |
| `{tripulante} lealdade +2` / `humor` / atributo (`Lábia +1`) | `{tipo:'atributo', quem:'tripulante', campo:'lealdade', delta:2}` |
| `{tripulante} ganha traço "X"` / `perde traço "X"` | `{tipo:'traco', quem, traco:'x', ganhar:true}` |
| `{tripulante} ferido` / `{tripulante} morre` | `{tipo:'ferir'|'morrer', quem}` |
| `relação {piloto} {tripulante} +2` | `{tipo:'relacao', a, b, delta}` |
| `romance {piloto} {tripulante}` / `casamento {piloto} {tripulante}` | `{tipo:'romance'|'casamento', a, b}` |
| `lembrar: x` / `esquecer: x` | `{tipo:'memoria', chave, lembrar:true/false}` |
| `pista` | `{tipo:'pista'}` |
| `crônica: texto` | `{tipo:'cronica', texto}` |
| `recrutar` / `recrutar com traço X` | `{tipo:'recrutar', traco?:'x'}` |
| `ganhar peça X` / `quebrar peça aleatória` | `{tipo:'ganharPeca', peca}` / `{tipo:'quebrarPeca'}` |
| `tempo +2 meses` / `semanas` | `{tipo:'tempo', semanas: 8}` (1 mês = 4 semanas) |
| `→ combate: x` / `→ evento: x` | `{tipo:'irCombate'|'irEvento', id:'x'}` |

- [ ] **Step 1: Testes que falham** — um teste por linha de cada tabela verificando o objeto exato, mais:

```js
test('frase desconhecida devolve erro em português', () =>
  assert.match(lerEfeito('dançar muito').erro, /não entendi/i));
test('tripulante com traço liga quem tem o traço', () => {
  const estado = estadoCom({ tripulacao: [personagemTeste({ id: 'k', tracos: ['apostador'] })] });
  const r = avaliar(lerCondicao('tripulante com traço Ex-Contrabandista ou Apostador'), { estado, ligacoes: {} });
  assert.deepEqual(r, { ok: true, ligacoes: { tripulante: 'k' } });
});
test('não lembra X é verdadeiro sem a memória', () =>
  assert.equal(avaliar(lerCondicao('não lembra divida_paga'), { estado: novoEstado(1), ligacoes: {} }).ok, true));
```
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar com expressões regulares por linha da tabela, aplicadas sobre o texto normalizado para comparação (mantendo o texto original para nomes e crônica).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: linguagem de condições e efeitos`.

---

### Task 4: Analisador de eventos

**Files:**
- Create: `js/conteudo/linhas.js`, `js/conteudo/analisador-evento.js`
- Test: `testes/analisador-evento.test.js`, `testes/exemplos/divida-antiga.txt` (cópia literal do exemplo do design, seção 6.2)

**Interfaces:**
- Consumes: `lerCondicao`, `lerEfeito`, `chave`.
- Produces: `analisarEvento(texto: string, arquivo: string) -> { evento: Evento|null, erros: [{arquivo, linha, mensagem}] }`

```js
// Evento
{ id /* chave do nome do arquivo */, titulo, lugar: ['estacao'] /* tipos de parada, 'viagem', 'desespero' ou 'qualquer' */,
  condicoes: [Condicao], peso: 10, unico: false, texto: string,
  opcoes: [ { texto, linha, mostrarSe: [Condicao], teste: null | { atributo, dificuldade },
              efeitos: [Efeito], sucesso: { texto, efeitos } | null, falha: { texto, efeitos } | null } ] }
```

Gramática:
- `# Título` na primeira linha não vazia.
- Cabeçalho `chave: valor` até a primeira linha em branco: `lugar` (vírgulas para vários), `condição` (repetível), `peso`, `único: sim`.
- Corpo: texto livre até a primeira linha que começa com `*`.
- Opção: `* Texto  [teste: Atributo N]` (colchetes opcionais). Linhas indentadas abaixo: `se: condição`, `- efeito`, `sucesso: texto [→ ...]`, `falha: texto [→ ...]`; efeitos com indentação maior abaixo de `sucesso:`/`falha:` pertencem a eles. Um `→ x: y` no fim de uma linha de texto vira efeito.
- Erros (mensagens exatas testadas): `"falta o título (linha começando com #)"`, `"a opção \"X\" não diz o que acontece"` (sem efeitos, sem teste, sem texto de resultado), `"opção com teste precisa de 'sucesso:' e 'falha:'"`, `"cabeçalho desconhecido: X"`, mais os erros de `lerCondicao`/`lerEfeito` com a linha.

- [ ] **Step 1: Testes que falham**

```js
test('analisa Dívida Antiga', () => {
  const { evento, erros } = analisarEvento(lerExemplo('divida-antiga.txt'), 'divida-antiga.txt');
  assert.deepEqual(erros, []);
  assert.equal(evento.titulo, 'Dívida Antiga');
  assert.deepEqual(evento.lugar, ['estacao']);
  assert.equal(evento.opcoes.length, 3);
  assert.deepEqual(evento.opcoes[1].teste, { atributo: 'labia', dificuldade: 4 });
  assert.deepEqual(evento.opcoes[1].falha.efeitos, [{ tipo: 'irCombate', id: 'capanga' }]);
});
test('opção vazia gera erro com linha', () => {
  const { erros } = analisarEvento('# X\nlugar: estação\n\nTexto.\n\n* Fugir\n', 'x.txt');
  assert.deepEqual(erros[0], { arquivo: 'x.txt', linha: 6, mensagem: 'a opção "Fugir" não diz o que acontece' });
});
test('aceita tabs e espaços misturados na indentação', /* mesmo exemplo com \t */);
test('efeito ilegível vira erro mas o resto é analisado', /* evento != null, erros.length === 1 */);
```
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar (`linhas.js`: `paraLinhas(texto) -> [{numero, indent, conteudo}]`, tab = 2 espaços, ignora linhas que começam com `//`).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: analisador de eventos`.

---

### Task 5: Fichas (traços, peças, lugares, inimigos, nomes)

**Files:**
- Create: `js/conteudo/analisador-ficha.js`
- Test: `testes/analisador-ficha.test.js`

**Interfaces:**
- Consumes: `lerCondicao`, `chave`.
- Produces: `analisarFicha(texto, arquivo, tipo: 'traco'|'peca'|'lugar'|'inimigo') -> { ficha, erros }` e `analisarNomes(texto) -> string[]` (um nome por linha).

Formato comum: `# Nome`, depois `chave: valor`, depois descrição livre.
- **traço:** `bônus: Combate +1 em atirar` (repetível; formato `Atributo ±N [em ação]`, ações: `atirar, reparar, fugir, negociar, qualquer teste`), `opõe: Covarde` (relação −1/mês quando juntos), `combina: X` (+1/mês), `herdável: sim|não` (padrão sim), `chance de nascer: 10` (%).
  → `{ id, nome, descricao, bonus:[{atributo, valor, acao}], opoe:[], combina:[], herdavel, chanceNascer }`
- **peça:** `encaixe: arma|motor|escudo|util`, `efeito: dano 3` / `escudo +1` / `motor +1` / `vagas +1` / `carga +10`, `bônus: Técnica +2 em reparar`, `risco: 15% dano interno ao reparar`, `preço: 200`.
  → `{ id, nome, descricao, encaixe, efeitos:[{campo, valor}], bonus:[...], risco:{chance, quando, resultado}|null, preco }`
- **lugar:** `tipo: estacao`, `ações: comerciar, reparar, recrutar, descansar, explorar`, `nomes: Porto Kessa, Anel de Vidro, …`.
- **inimigo:** `casco: 6`, `dano: 2`, `escudo: 0`, `intenções: atirar, atirar, carregar`, `recompensa: créditos +150`, `negociável: sim`.

- [ ] **Step 1: Testes que falham** — uma ficha de exemplo por tipo, com o objeto esperado completo; erro `"encaixe desconhecido: X (use arma, motor, escudo ou util)"`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: analisador de fichas`.

---

### Task 6: Carregador, índice e verificador

**Files:**
- Create: `js/conteudo/carregador.js`, `js/conteudo/verificador.js`, `ferramentas/gerar-indice.js`, `ferramentas/verificar.js`
- Modify: `ferramentas/servidor.js` (gera o índice ao iniciar)
- Test: `testes/verificador.test.js`

**Interfaces:**
- Produces:
  - `gerarIndice(raiz) -> { eventos:[caminho], tracos:[…], pecas:[…], lugares:[…], inimigos:[…], nomes:[…] }`, escrito em `conteudo/indice.json`.
  - `carregarConteudo(lerArquivo: (caminho) => Promise<string>) -> Promise<Conteudo>`
    `Conteudo = { eventos:{[id]:Evento}, tracos:{}, pecas:{}, lugares:{}, inimigos:{}, nomes:{pessoas:[], naves:[]}, erros:[{arquivo,linha,mensagem}] }` — eventos com erro **não** entram em `eventos`.
  - `verificarReferencias(conteudo) -> erros[]` — traço, peça, inimigo, `→ evento:` inexistentes, com `"você quis dizer 'X'?"` quando a distância de Levenshtein para um nome existente for ≤ 2; avisa (não erro) memória lembrada mas nunca consultada e vice-versa.
  - CLI: `node ferramentas/verificar.js` imprime `arquivo:linha — mensagem` por erro, termina com `"Tudo certo! N eventos, N traços…"` e código 0, ou `"N problema(s) encontrado(s)"` e código 1.

- [ ] **Step 1: Testes que falham**

```js
test('traço com erro de digitação sugere o nome certo', async () => {
  const c = await carregarConteudo(arquivosFalsos({
    'tracos/apostador.txt': '# Apostador\n',
    'eventos/x.txt': '# X\nlugar: estação\ncondição: tripulante com traço Apostadr\n\nT.\n\n* Ok\n  - créditos +1\n' }));
  assert.match(c.erros[0].mensagem, /traço "Apostadr" não existe — você quis dizer "Apostador"\?/);
});
test('evento com erro fica de fora do jogo', /* c.eventos.x === undefined */);
test('combate para inimigo inexistente é erro', /* … */);
```
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS; `node ferramentas/verificar.js` numa pasta `conteudo/` vazia imprime "Tudo certo! 0 eventos…".
- [ ] **Step 5:** Commit `feat: carregador de conteúdo e verificador`.

---

### Task 7: Personagens, relações, nave e testes de perícia

**Files:**
- Create: `js/regras/personagens.js`, `js/regras/relacoes.js`, `js/regras/nave.js`, `js/regras/testes.js`
- Test: `testes/personagens.test.js`, `testes/nave.test.js`, `testes/testes-pericia.test.js`

**Interfaces:**
- Produces:
  - `criarPersonagem(rng, conteudo, { idade, tracos?, pais? }, data) -> Personagem` — atributos 1–5; 2–3 traços sorteados se não informados.
  - `idade(personagem, data) -> number`
  - `envelhecer(estado, conteudo, semanas) -> [evento textual]` — a cada mês: relações via `opoe`/`combina` entre quem está a bordo; risco de morte natural por mês = `0` até 50 anos, depois `(idade-50) * 0.0015`; vigor −1 a cada 10 anos após os 50; casal `casados`, ambos a bordo e com 16–45 anos: 1,5%/mês de nascer um filho (`gerarFilho`, `local: 'nave'`, entra em `registroVida`).
  - `gerarFilho(rng, conteudo, mae, pai, data) -> Personagem` — cada traço herdável de cada pai passa com 50%; mais um traço novo com `chanceNascer`; atributos = média dos pais ±1.
  - `ajustarRelacao(estado, a, b, delta)` (simétrica, limitada a −10..10); `relacao(estado, a, b) -> number`.
  - `valorNave(nave, conteudo) -> { dano, escudo, motor, vagas, carga }` somando peças em encaixes não quebrados; `quebrarPeca(rng, nave) -> nome|null`; `reparar(nave, quantidade)`; `instalarPeca(nave, conteudo, pecaId, encaixe)` (a peça antiga vai para `porao`; erro se o encaixe não aceita o tipo).
  - `fazerTeste(rng, estado, conteudo, { quemId, atributo, dificuldade, acao }) -> { sucesso, total, rolagem, chance, modificadores: [{ fonte: 'Kara (Artilheira)', valor: +1 }] }` — total = atributo + soma dos bônus de traços e peças aplicáveis + rolagem `inteiro(-2, 2)`; ferido −2; sucesso se total ≥ dificuldade. `preverChance(...)` devolve a mesma `chance` sem rolar (5 resultados igualmente prováveis).

- [ ] **Step 1: Testes que falham**

```js
test('modificadores aparecem nomeados', () => {
  const r = fazerTeste(rngFixo(0), estadoComKaraArtilheira(), conteudoTeste(), { quemId: 'kara', atributo: 'combate', dificuldade: 4, acao: 'atirar' });
  assert.deepEqual(r.modificadores, [{ fonte: 'Kara (Artilheira)', valor: 1 }]);
});
test('chance prevista de 3 contra 4 é 40%', /* atributo 3, sem bônus → rolagem ≥ +1 → 2/5 */);
test('filho só herda traços herdáveis', /* traço com herdavel:false nunca aparece em 200 filhos */);
test('ninguém morre de velhice antes dos 50', /* 1000 meses com idade 30 → vivo */);
test('relações opostas pioram com o tempo', /* Imprudente + Covarde a bordo, 3 meses → relação -3 */);
test('peça quebrada não conta em valorNave', /* … */);
```
(`rngFixo(n)` em `testes/ajuda.js`: RNG falso que sempre devolve a rolagem `n`.)
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: personagens, relações, nave e testes de perícia`.

---

### Task 8: Geração do mundo e início da dinastia

**Files:**
- Create: `js/regras/mundo.js`
- Test: `testes/mundo.test.js`

**Interfaces:**
- Produces:
  - `gerarMundo(rng, conteudo, { paradas: 15, pistas: 3 }) -> Mundo` com `Parada = { id, nome, tipo, x, y /* 0–100 */, ligacoes:[id], visitada:false, descartada:false, pistaIndice: null|number }`; `Pista = { indice, paradaId, encontrada:false, texto }`. Rede conexa (árvore mínima por distância + 1–2 ligações extras por parada); tesouro na parada mais distante do início dentre 3 sorteadas; cada pista `i` está numa parada diferente. Ao encontrar a pista `i`, marca `descartada` em toda parada fora da região cada vez menor ao redor do tesouro (raio 60 → 35 → 15).
  - `iniciarDinastia(semente, conteudo) -> Estado` — mundo, piloto 20–25 anos, 1 tripulante, nave inicial com 2 peças comuns, recursos `{ creditos: 300, combustivel: 6, suprimentos: 10, reposicao: 3, carga: 0 }`, data ano 3100 mês 1.

- [ ] **Step 1: Testes que falham** — mesma semente gera mundo idêntico; toda parada alcançável a partir do início; 3 pistas em paradas distintas, nenhuma no tesouro; encontrar as 3 pistas deixa o tesouro como a única parada da última região sem `descartada`, ou entre no máximo 3; `iniciarDinastia` produz estado que `salvar/carregar` preserva.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: geração do mundo e início da dinastia`.

---

### Task 9: Motor de eventos, viagem e ações de lugar

**Files:**
- Create: `js/regras/eventos.js`, `js/regras/viagem.js`
- Test: `testes/eventos.test.js`, `testes/viagem.test.js`

**Interfaces:**
- Consumes: Tasks 2–8.
- Produces:
  - `escolherEvento(rng, estado, conteudo, contexto: 'estacao'|…|'viagem'|'desespero') -> { evento, ligacoes } | null` — elegíveis = lugar compatível ou `qualquer`, todas as condições ok, `unico` não visto; sorteio ponderado por `peso`, com peso dividido por `(1 + vezes já visto)`.
  - `textoComNomes(texto, estado, ligacoes) -> string` — substitui `{piloto}`, `{tripulante}`, `{alvo}`, `{lugar}`.
  - `opcoesVisiveis(evento, estado, ligacoes) -> [indice]`
  - `escolherOpcao(rng, estado, conteudo, { evento, ligacoes }, indice) -> { texto, teste: ResultadoTeste|null, aplicados: [string /* frases legíveis: "−300 créditos", "Kara: lealdade +2" */], seguir: null | { tipo:'combate'|'evento', id } }` — aplica efeitos em `estado`; `crônica:` e mortes entram em `registroVida`.
  - `destinosPossiveis(estado, conteudo) -> [{ paradaId, combustivel, meses }]` — custo de combustível = 1 por 25 unidades de distância (mínimo 1); meses = custo.
  - `viajar(rng, estado, conteudo, paradaId) -> { eventoViagem: {evento,ligacoes}|null }` — consome combustível e `suprimentos = meses × (1 + tripulação)`, avança tempo via `envelhecer`, 35% de chance de evento de viagem.
  - `acoesDoLugar(estado, conteudo) -> [ 'comerciar'|'reparar'|'recrutar'|'descansar'|'explorar'|'investigar' ]` — `investigar` só se a parada tem pista não encontrada.
  - `fazerAcao(rng, estado, conteudo, acao, opcoes?) -> resultado` — cada ação custa 1 semana; `explorar` chama `escolherEvento` com o tipo do lugar; `comerciar` compra/vende peças (preço da ficha; venda a 50%) e carga; `reparar` gasta 1 reposição por +2 casco ou conserta uma peça quebrada; `recrutar` oferece 2 candidatos de `criarPersonagem` por 100 créditos cada, até o limite de vagas; `descansar` +1 humor e cura feridos com 50%; `investigar` dispara o evento de pista (evento com `lugar: pista`, ou um evento padrão gerado que entrega a pista).
  - `emApuros(estado, conteudo) -> boolean` — sem combustível para nenhum destino, ou suprimentos ≤ 0. Quando verdadeiro, a UI chama `escolherEvento(..., 'desespero')`; se `null`, aplica `resgateDePadrao(estado)`: +2 combustível, +3 suprimentos, −50% créditos, `crônica: "Foi rebocado por caridade."`.

- [ ] **Step 1: Testes que falham**

```js
test('Dívida Antiga só aparece com Ex-Contrabandista ou Apostador a bordo', /* … */);
test('{tripulante} vira o nome de quem satisfez a condição', /* … */);
test('pagar a dívida tira 300 créditos e grava a memória', /* aplicados contém "−300 créditos"; estado.memorias.divida_paga existe */);
test('falha no teste segue para o combate capanga', /* seguir = {tipo:'combate', id:'capanga'} */);
test('sem combustível e sem evento de desespero, o resgate padrão salva o jogador', () => {
  const e = estadoTeste({ recursos: { combustivel: 0, suprimentos: 0, creditos: 100 } });
  assert.equal(emApuros(e, conteudoSemDesespero), true);
  resgateDePadrao(e);
  assert.equal(emApuros(e, conteudoSemDesespero), false);
  assert.equal(e.recursos.creditos, 50);
});
test('viajar avança o tempo e consome suprimentos', /* … */);
```
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: motor de eventos, viagem e ações de lugar`.

---

### Task 10: Combate por turnos

**Files:**
- Create: `js/regras/combate.js`
- Test: `testes/combate.test.js`

**Interfaces:**
- Produces:
  - `iniciarCombate(inimigoId, conteudo) -> Combate = { inimigo, casco, escudo, turno: 0, intencao: { tipo, valor }, log: [] }`
  - `acoesDeCombate(estado, conteudo, combate) -> [{ id: 'atirar'|'reparar'|'fugir'|'negociar', atributo, dificuldade, disponivel, motivo? }]` — `negociar` só se o inimigo é `negociável` **ou** alguém tem traço com `bônus … em negociar`.
  - `turnoDeCombate(rng, estado, conteudo, combate, { acao, quemId }) -> { teste, textos:[string], fim: null|'vitoria'|'fuga'|'acordo'|'derrota' }` — jogador age (atirar: dano = `valorNave.dano` + 1 se crítico; reparar: +2 casco; fugir: teste de pilotagem contra 3 + turno ≥ 2 do inimigo; negociar: teste de lábia contra 5), depois o inimigo executa a `intencao` mostrada e sorteia a próxima da lista `intenções`. Dano à nave acima do escudo: 25% de chance de ferir um tripulante e 15% de quebrar uma peça. Casco da nave ≤ 0 → `derrota` (nave destruída: todos a bordo morrem). Vitória aplica `recompensa`.

- [ ] **Step 1: Testes que falham** — intenção do inimigo é visível antes da ação; vitória quando o casco do inimigo chega a 0 aplica recompensa; derrota destrói a nave (`estado.nave === null`) e mata todos com `local: 'nave'`, mas não quem está numa parada; ferido recebe `ferido: true`; negociar indisponível tem `motivo` legível.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: combate por turnos`.

---

### Task 11: Fim de vida, crônica e herança

**Files:**
- Create: `js/regras/heranca.js`
- Test: `testes/heranca.test.js`

**Interfaces:**
- Produces:
  - `vidaTerminou(estado) -> boolean` (piloto morto).
  - `escreverCronica(estado) -> string` — "Nome, N anos." + até 5 entradas de `registroVida` (priorizando crônicas e mortes) + causa da morte + "a N pista(s) do tesouro" ou "encontrou o tesouro".
  - `herdeirosPossiveis(estado) -> [{ id, tipo: 'filho'|'tripulante', menor: boolean }]` — filhos vivos de qualquer idade; tripulantes vivos com lealdade ≥ 5.
  - `passarHeranca(rng, estado, conteudo, herdeiroId)` — aplica a herança das Global Constraints; adiciona a crônica à dinastia; `geracao + 1`; `registroVida = []`; se `nave === null`, cria nave velha (casco 5/8, 1 peça); se herdeiro menor, tripulante mais leal vira "regente" (memória `regencia` até 16 anos) e herdeiro fica com −1 em todos os atributos até lá; tripulantes com relação < 3 com o herdeiro deixam a nave (`local` = parada atual).
  - `encerrarDinastia(estado, motivo: 'sem_herdeiro'|'tesouro')` — `dinastia.terminada = true` e crônica final.

- [ ] **Step 1: Testes que falham** — piloto sem filhos e tripulação morta → `herdeirosPossiveis` vazio e `encerrarDinastia(…, 'sem_herdeiro')` gera crônica final; herança mantém pistas e memórias e passa 25% dos créditos (arredondado para baixo); nave destruída → herdeiro recebe nave velha; filho de 8 anos é `menor: true`; crônica cita a causa da morte.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: fim de vida, crônica e herança`.

---

### Task 12: Interface do jogo

**Files:**
- Create: `js/ui/dom.js` (helpers `el(tag, attrs, ...filhos)`, `imagem(caminho, rotulo)` com placeholder), `js/ui/telas.js` (roteador: `mostrar(tipo, dados)` grava `estado.telaAtual`, salva e redesenha), `js/ui/tela-inicio.js`, `tela-mapa.js`, `tela-lugar.js`, `tela-evento.js`, `tela-combate.js`, `tela-tripulacao.js`, `tela-nave.js`, `tela-fim-de-vida.js`, `tela-dinastia.js`, `js/ui/audio.js`
- Modify: `js/principal.js`, `estilo.css`

**Interfaces:**
- Consumes: todas as funções das Tasks 2–11. A UI nunca altera o estado diretamente, só via funções de `js/regras/`.
- Produces: `iniciarJogo(conteudo, armazenamento)`.

Telas (texto + botões; arte em caixas de tamanho fixo):
```
┌ Ano 3104, mês 7 ─ Créditos 420 · Comb. 4/8 · Supr. 9 · Repos. 2 ┐
│ [arte do lugar 128×128]   ESTAÇÃO ANEL DE VIDRO                │
│                           Comerciar · Reparar · Recrutar ·     │
│                           Explorar · Investigar · Partir       │
├ Tripulação: Lia (piloto, 34) · Kara (41, ferida) · Bo (29) ────┤
│ Pistas: ●●○   [Nave] [Tripulação] [Dinastia]                   │
└────────────────────────────────────────────────────────────────┘
```
- **Evento:** arte, texto, opções; opções com teste mostram "Lábia 4 · chance 60%" e, ao passar o mouse, a lista de modificadores; o resultado mostra as "cartas que entraram em ação" e a lista `aplicados`.
- **Combate:** casco/escudo dos dois lados, intenção do inimigo, ações com quem executa (seletor) e chance.
- **Mapa:** paradas como pontos posicionados por `x,y`, ligações como linhas (SVG), descartadas esmaecidas, destinos com custo.
- **Fim de vida:** crônica e escolha de herdeiro (ou crônica final).
- **Dinastia:** árvore simples (lista indentada por geração) com as crônicas.
- **Início:** "Nova dinastia" (pede nome), "Continuar", "Importar save", "Exportar save".
- `audio.js`: `tocar(contexto: 'mapa'|'lugar'|'combate'|'morte')` procura `audio/<contexto>.mp3`; ignora se ausente; só começa após o primeiro clique.

- [ ] **Step 1:** Implementar as telas, uma por arquivo.
- [ ] **Step 2:** `node ferramentas/servidor.js` e jogar manualmente: nova dinastia → explorar → evento → viajar → combate → recarregar a página (retoma na mesma tela) → morrer (editar `vigor`/idade pelo console) → escolher herdeiro.
- [ ] **Step 3:** Commit `feat: interface do jogo`.

---

### Task 13: Tela do autor e teste de fumaça

**Files:**
- Create: `js/ui/tela-autor.js`, `testes/fumaca.mjs`
- Modify: `js/principal.js` (abre a tela do autor quando a URL tem `?autor`)

**Interfaces:**
- Consumes: `carregarConteudo`, `verificarReferencias`, `escolherOpcao`, `criarPersonagem`.
- Produces: tela com (1) lista de erros do verificador; (2) lista de eventos com botão "Testar"; (3) testar = cria estado de teste (ou usa o atual), permite marcar traços, idade, recursos e memórias, liga `{tripulante}` manualmente e abre a tela de evento normal; nada disso grava no save real (usa armazenamento em memória).

- [ ] **Step 1: Teste de fumaça** `testes/fumaca.mjs` (Playwright, servidor em porta aleatória): abre `/`, clica "Nova dinastia", confirma que aparece o nome de uma parada; abre `/?autor` e confirma que a lista de eventos tem ≥ 1 item; com `arte/` vazia, confirma que existe `.placeholder` com o texto do caminho esperado; nenhum erro no console.
- [ ] **Step 2:** `node testes/fumaca.mjs` → FAIL (tela do autor não existe).
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `node testes/fumaca.mjs` → PASS.
- [ ] **Step 5:** Commit `feat: tela do autor e teste de fumaça`.

---

### Task 14: Conteúdo inicial

**Files:**
- Create: `conteudo/tracos/*.txt` (15), `conteudo/pecas/*.txt` (12), `conteudo/lugares/*.txt` (6 tipos: planeta, lua, estacao, nave_mercante, ruina, asteroides), `conteudo/inimigos/*.txt` (4, incluindo `capanga`), `conteudo/nomes/pessoas.txt` (≥ 80), `conteudo/nomes/naves.txt` (≥ 30), `conteudo/eventos/**/*.txt` (20)

Distribuição dos 20 eventos: `divida-antiga.txt` (literal do design), 3 de viagem, 3 de desespero, 3 de pista (`lugar: pista`), 3 de relação (romance, briga, mentor), 1 de nascimento, 1 de recrutamento, 1 de doença/envelhecimento, 4 de lugares variados. Tom: mistura de humor absurdo, pulp e drama, no nível de "Dívida Antiga". Traços incluem Ex-Contrabandista, Apostador, Artilheira, Obsessivo, Imprudente, Covarde, Ressentido, Cicatriz de Batalha. Peças incluem Canhão Velho e Reator Instável.

- [ ] **Step 1:** Escrever o conteúdo.
- [ ] **Step 2:** `node ferramentas/verificar.js` → "Tudo certo!".
- [ ] **Step 3:** Teste de equilíbrio `testes/simulacao.test.js`: 50 dinastias com escolhas aleatórias por 200 ações cada; nenhuma exceção; toda vida termina em algum momento ou continua válida; ao menos uma pista encontrada em ≥ 30% delas. `npm test` → PASS.
- [ ] **Step 4:** Commit `feat: conteúdo inicial`.

---

### Task 15: Skill "escrever evento" e guia do autor

**Files:**
- Create: `.claude/skills/escrever-evento/SKILL.md`, `.claude/skills/escrever-evento/formato.md` (referência completa: cabeçalhos, tabelas de condições e efeitos da Task 3, formatos de ficha da Task 5, 3 exemplos), `LEIA-ME.md`

**SKILL.md** — `name: escrever-evento`; descrição dispara em "escreve/cria/transforma esse evento", "novo traço", "nova peça", "revisa o evento X". Passos:
1. Ler `formato.md` e listar os traços, peças, inimigos e memórias existentes (`conteudo/`).
2. Converter a descrição livre do autor (exemplo de entrada no estilo "Nome do evento - Divida antiga / estação espacial / ativa quando…") para o formato.
3. **Perguntar antes de inventar** valores em aberto ("X créditos"), dificuldade de testes, traço inexistente (criar novo ou usar parecido?) e quem é `{tripulante}`; propor um valor padrão em cada pergunta.
4. Salvar em `conteudo/eventos/<tema>/<id>.txt`, rodar `node ferramentas/verificar.js` e corrigir até "Tudo certo!".
5. Oferecer a criação de fichas novas (traço, peça, inimigo) que o evento citou.
6. Mostrar o arquivo final e sugerir testar em `?autor`.

**LEIA-ME.md** (português, para quem não programa): o que é o jogo; como jogar online; como editar um evento direto no github.com; como pedir ao Claude ("escreve esse evento: …"); onde ficam arte e música e os nomes de arquivo esperados; o que fazer quando o GitHub avisa que a verificação falhou.

- [ ] **Step 1:** Escrever os três arquivos.
- [ ] **Step 2:** Testar a skill: dar o texto livre do autor da conversa ("Nome do evento - Divida antiga / estação espacial / ativa quando um tripulante tem o traço Ex-contrabadista ou apostador / …") e confirmar que ela pergunta o valor de X, gera arquivo que passa no verificador e equivale ao exemplo do design.
- [ ] **Step 3:** Commit `feat: skill escrever-evento e guia do autor`.

---

### Task 16: Publicação no GitHub Pages

**Files:**
- Create: `.github/workflows/publicar.yml`

**Workflow:** em `push` para `main`: `actions/checkout`, `actions/setup-node` (22), `npm test`, `node ferramentas/verificar.js`, `node ferramentas/gerar-indice.js`, `actions/upload-pages-artifact` (raiz, sem `testes/`, `docs/`, `.claude/`), `actions/deploy-pages`. Falha do verificador interrompe a publicação e o erro aparece na aba Actions com as mensagens em português.

- [ ] **Step 1:** Escrever o workflow.
- [ ] **Step 2:** Com o autor: criar o repositório na conta dele, enviar (`git push -u origin main`), ativar Pages com origem "GitHub Actions".
- [ ] **Step 3:** Confirmar que a execução passou e que o endereço `https://<usuario>.github.io/<repo>/` abre o jogo.
- [ ] **Step 4:** Commit `ci: publicação no GitHub Pages`.
