import { el, botao } from './dom.js';
import { carregar, exportar, importar, apagarSave } from '../nucleo/estado.js';
import { iniciarDinastia } from '../regras/mundo.js';

export function desenhar(jogo, dados = {}) {
  const existente = jogo.estado || carregar(jogo.armazenamento);
  const nome = el('input', { type: 'text', placeholder: 'Sobrenome da família', maxlength: 24 });
  const aviso = el('p', { class: 'aviso' });
  const novo = () => {
    if (existente && !existente.dinastia.terminada && !confirm('Começar uma nova dinastia apaga a atual para sempre. Continuar?')) return;
    apagarSave(jogo.armazenamento);
    jogo.estado = iniciarDinastia(Math.floor(Math.random() * 2 ** 31), jogo.conteudo, nome.value.trim() || 'Sem Nome');
    jogo.mostrar('lugar');
  };
  const arquivo = el('input', { type: 'file', accept: '.json', style: 'display:none' });
  arquivo.addEventListener('change', async () => {
    try {
      jogo.estado = importar(await arquivo.files[0].text(), jogo.conteudo);
      jogo.mostrar(jogo.estado.telaAtual.tipo === 'inicio' ? 'lugar' : jogo.estado.telaAtual.tipo, jogo.estado.telaAtual.dados);
    } catch (e) { aviso.textContent = e.message; }
  });
  const baixar = () => {
    const a = el('a', { href: URL.createObjectURL(new Blob([exportar(existente)], { type: 'application/json' })), download: `herdeiros-${existente.dinastia.nome}.json` });
    a.click();
  };
  return el('section', { class: 'inicio' },
    el('h1', {}, 'Herdeiros das Estrelas'),
    el('p', {}, 'Um tesouro perdido entre as estrelas. Uma família que vai procurá-lo por gerações.'),
    existente && !existente.dinastia.terminada
      ? el('div', { class: 'bloco' }, el('p', {}, `Dinastia ${existente.dinastia.nome}, geração ${existente.dinastia.geracao}.`),
        botao('Continuar', () => {
          jogo.estado = existente;
          const v = dados.voltar && dados.voltar.tipo !== 'inicio' ? dados.voltar : { tipo: 'lugar', dados: null };
          jogo.mostrar(v.tipo, v.dados);
        }, { class: 'principal' }))
      : null,
    el('div', { class: 'bloco' }, el('h2', {}, 'Nova dinastia'), nome, botao('Começar', novo)),
    el('div', { class: 'bloco' }, el('h2', {}, 'Levar para outro computador'),
      existente ? botao('Exportar save', baixar) : null, botao('Importar save', () => arquivo.click()), arquivo, aviso),
    el('p', { class: 'nota' }, 'A morte é definitiva: o jogo salva sozinho e não há como voltar atrás.'));
}
