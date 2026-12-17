import { callName } from '../rules/naming.js';
// Tiny helpers to build the page without any framework.
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

// Pixel art image; if the file doesn't exist yet, a placeholder box shows the expected path.
export function art(path, label = '', size = 128) {
  const box = el('div', { class: 'art', style: `width:${size}px;height:${size}px` });
  const img = el('img', { src: path, alt: label, width: size, height: size });
  img.addEventListener('error', () => {
    box.replaceChildren(el('div', { class: 'placeholder' }, el('span', {}, label), el('small', {}, path)));
  });
  box.append(img);
  return box;
}

export const button = (label, onclick, attrs = {}) => el('button', { onclick, ...attrs }, label);
export const percent = (p) => `${Math.round(p * 100)}%`;
export const firstName = (c) => callName(c);
// A person's full name for headings: with a nickname, the real name is dimmed around it
// (Kara "Sparks" Okafor, with Sparks standing out).
export function nameEl(c) {
  if (!c.nickname) return c.name;
  const [first, ...rest] = c.name.split(' ');
  return el('span', { class: 'full-name' },
    el('span', { class: 'real-name' }, first), ' ', el('span', { class: 'nickname' }, `"${c.nickname}"`),
    rest.length ? [' ', el('span', { class: 'real-name' }, rest.join(' '))] : []);
}

// Same as el(), for SVG drawings.
export function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}
