// Pequenos ajudantes para montar a tela.
export function el(tag, attrs = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) e.append(f instanceof Node ? f : String(f));
  return e;
}

export const botao = (texto, aoClicar, attrs = {}) => el('button', { ...attrs, onclick: aoClicar }, texto);

// Imagem pixel art; se o arquivo não existir, mostra um quadro com o caminho esperado.
export function imagem(caminho, rotulo = '', tamanho = 128) {
  const caixa = el('div', { class: 'arte', style: `width:${tamanho}px;height:${tamanho}px` });
  const img = el('img', { src: caminho, alt: rotulo, width: tamanho, height: tamanho });
  img.addEventListener('error', () => caixa.replaceChildren(el('div', { class: 'placeholder', title: 'Arte ainda não feita' }, caminho)));
  caixa.append(img);
  return caixa;
}

export const paragrafos = (texto) => String(texto || '').split(/\n+/).filter(Boolean).map((l) => el('p', {}, l));
export const lista = (itens, classe = '') => (itens.length ? el('ul', { class: classe }, itens.map((i) => el('li', {}, i))) : null);
