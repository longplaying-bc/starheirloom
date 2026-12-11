// Joga 50 dinastias com escolhas aleatórias usando o conteúdo real, procurando travamentos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificar } from '../ferramentas/verificar.js';
import { criarAleatorio } from '../js/nucleo/aleatorio.js';
import { iniciarDinastia } from '../js/regras/mundo.js';
import { destinosPossiveis, viajar, acoesDoLugar, fazerAcao, emApuros, resgateDePadrao, comprar } from '../js/regras/viagem.js';
import { escolherEvento, opcoesVisiveis, escolherOpcao } from '../js/regras/eventos.js';
import { iniciarCombate, acoesDeCombate, turnoDeCombate } from '../js/regras/combate.js';
import { vidaTerminou, herdeirosPossiveis, passarHeranca, encerrarDinastia } from '../js/regras/heranca.js';

function jogarEvento(rng, e, c, sel, profundidade = 0) {
  if (!sel || profundidade > 5 || vidaTerminou(e)) return;
  const vis = opcoesVisiveis(sel.evento, e, sel.ligacoes);
  assert.ok(vis.length > 0, `evento sem opção visível: ${sel.evento.id}`);
  const r = escolherOpcao(rng, e, c, sel, rng.escolher(vis));
  if (r.seguir?.tipo === 'combate' && e.nave) lutar(rng, e, c, r.seguir.id);
  if (r.seguir?.tipo === 'evento') jogarEvento(rng, e, c, { evento: c.eventos[r.seguir.id], ligacoes: sel.ligacoes }, profundidade + 1);
}
function lutar(rng, e, c, id) {
  const comb = iniciarCombate(id, c);
  for (let t = 0; t < 40; t++) {
    const acoes = acoesDeCombate(e, c, comb).filter((a) => a.disponivel);
    const a = rng.escolher(acoes);
    const quem = rng.escolher([e.pilotoId, ...e.tripulacao].filter((x) => !e.personagens[x].morte && e.personagens[x].local === 'nave'));
    if (turnoDeCombate(rng, e, c, comb, { acao: a.id, quemId: quem }).fim) return;
  }
}

test('50 dinastias aleatórias jogam 200 ações sem travar', async () => {
  const c = await verificar();
  assert.deepEqual(c.erros, []);
  let comPista = 0;
  for (let s = 1; s <= 50; s++) {
    const rng = criarAleatorio(s * 7919);
    const e = iniciarDinastia(s, c, 'Teste');
    for (let passo = 0; passo < 200 && !e.dinastia.terminada; passo++) {
      if (vidaTerminou(e)) {
        const h = herdeirosPossiveis(e);
        if (h.length) passarHeranca(rng, e, c, rng.escolher(h).id); else encerrarDinastia(e, 'sem_herdeiro');
        continue;
      }
      if (emApuros(e, c)) {
        const ev = escolherEvento(rng, e, c, 'desespero');
        if (ev) jogarEvento(rng, e, c, ev); else resgateDePadrao(e);
        if (emApuros(e, c)) resgateDePadrao(e);
        continue;
      }
      if (e.recursos.combustivel < 3 && e.recursos.creditos >= 15) try { comprar(e, c, { recurso: 'combustivel', quantidade: 1 }); } catch {}
      const destinos = destinosPossiveis(e).filter((d) => d.alcancavel);
      if (rng.chance(0.4) && destinos.length) {
        const r = viajar(rng, e, c, rng.escolher(destinos).paradaId);
        jogarEvento(rng, e, c, r.eventoViagem);
      } else {
        const acoes = acoesDoLugar(e, c);
        const acao = acoes.includes('investigar') && rng.chance(0.7) ? 'investigar' : rng.escolher(acoes);
        const r = fazerAcao(rng, e, c, acao, acao === 'reparar' ? { tipo: 'casco' } : {});
        if (r.tesouro) { encerrarDinastia(e, 'tesouro'); continue; }
        jogarEvento(rng, e, c, r.evento);
      }
      assert.ok(e.recursos.creditos >= 0 && e.recursos.combustivel >= 0 && e.recursos.suprimentos >= 0, `recurso negativo na semente ${s}`);
    }
    if (e.mundo.pistas.some((p) => p.encontrada)) comPista++;
  }
  assert.ok(comPista >= 15, `só ${comPista}/50 dinastias acharam alguma pista`);
});
