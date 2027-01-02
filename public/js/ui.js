// 작은 화면 도구와 아이콘
export const $ = s => document.querySelector(s);
export const el = (tag, props = {}, ...kids) => {
  const {style, data, aria, ...rest} = props, e = Object.assign(document.createElement(tag), rest);
  if (style) e.style.cssText = style;
  for (const [k, v] of Object.entries(data || {})) e.dataset[k] = v;
  for (const [k, v] of Object.entries(aria || {})) e.setAttribute(k === 'role' ? 'role' : 'aria-' + k, v);
  e.append(...kids.flat().filter(k => k != null && k !== false)); return e;
};
export const add = (node, ...kids) => { node.append(...kids.flat().filter(k => k != null && k !== false)); return node; };
export const p = (text, className = '') => el('p', {className, textContent: text});
export const h = (n, text, className = '') => el('h' + n, {className, textContent: text});
export const img = (name, alt = '', className = '') => el('img', {src: `/img/${name}.webp`, alt, className, draggable: false});
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const calm = matchMedia('(prefers-reduced-motion:reduce)');

/* EasyMate 아이콘. 24칸 격자에 같은 굵기의 선으로 그렸다 */
const I = {
  play: 'M12 3.2a3.1 3.1 0 0 1 1.9 5.6h1.6v2h-1.7c.2 3 1.2 4.7 3.2 6.2v3.8H7V17c2-1.5 3-3.2 3.2-6.2H8.5v-2h1.6A3.1 3.1 0 0 1 12 3.2Z',
  puzzle: 'M4 9h4.2c-1-3.7 4.7-3.7 3.6 0H16v4c3.9-1 3.9 4.8 0 3.8V20H4v-3.6c3.2.8 3.2-4 0-3.2Z',
  learn: 'M12 6.5C9.8 4.8 7 4.5 3.5 5v13.5c3.5-.5 6.3-.2 8.5 1.5 2.2-1.7 5-2 8.5-1.5V5C17 4.5 14.2 4.8 12 6.5Zm0 0V20',
  plan: 'M5 20.5V4m0 .8c4-2.6 6.5 2 13.5-.6v8.6c-7 2.6-9.5-2-13.5.6',
  notes: 'M6 3.5h12.5v17H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Zm2 0v17M11.5 8.5H15m-3.5 3.5H15',
  book: 'M4 4.5h4.5v15.5H4ZM8.5 7H13v13H8.5ZM14 7.2l3.6-1 3.4 12.8-3.6 1Z',
  search: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13ZM15.3 15.3 20.5 20.5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7.5 8.5c.8-4 3.6-6 7.5-6s6.7 2 7.5 6',
  mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
  send: 'M12 20V4.5M5.5 11 12 4.5 18.5 11',
  undo: 'M8.5 5 4 9.5 8.5 14M4 9.5h10a5.5 5.5 0 0 1 0 11H9',
  hint: 'M9.5 17.5h5M10.5 20.5h3M9.5 17.5c0-2.5-3.5-4-3.5-8a6 6 0 0 1 12 0c0 4-3.5 5.5-3.5 8',
  flip: 'M7.5 20V4.5M3.5 8.5l4-4 4 4M16.5 4v15.5M12.5 15.5l4 4 4-4',
  resign: 'M6 21V4h11.5l-3 4 3 4H6',
  sound: 'M4 9.5v5h3.5l5 4.5V5l-5 4.5ZM16 9a4.2 4.2 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',
  mute: 'M4 9.5v5h3.5l5 4.5V5l-5 4.5ZM16.5 9.5l5 5m0-5-5 5',
  next: 'M4.5 12h15M13 5.5l6.5 6.5-6.5 6.5', prev: 'M19.5 12h-15M11 5.5 4.5 12l6.5 6.5',
  dot: 'M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  check: 'M4.5 12.5 10 18 19.5 6.5', close: 'M6 6l12 12M18 6 6 18', redo: 'M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.5 3.5v4h-4',
  import: 'M12 3.5v11.5M6.5 10l5.5 5.5 5.5-5.5M4 20h16', pencil: 'M4.5 19.5 5.5 15 16.5 4l3.5 3.5L9 18.5ZM14 6.5l3.5 3.5',
  cube: 'M12 3.5 19.5 7.8v8.4L12 20.5 4.5 16.2V7.8ZM4.8 8 12 12.2 19.2 8M12 12.2v8', flat: 'M4.5 4.5h15v15h-15ZM12 4.5v15M4.5 12h15',
  talk: 'M4 5h16v11.5h-8.5L7 20.5v-4H4Z', trash: 'M4.5 6.5h15M9.5 6.5V4h5v2.5M6.5 6.5l1 14h9l1-14M10.5 10.5v6M13.5 10.5v6',
};
export const icon = name => { const s = el('span', {className: 'icon', aria: {hidden: 'true'}}); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${I[name]}"/></svg>`; return s; };

// 글자와 아이콘으로만 된 동작. 상자나 테두리를 두르지 않는다
export const act = (label, onclick, name = 'next', className = '') => el('button', {type: 'button', className: 'act ' + className, onclick}, icon(name), el('span', {textContent: label}));
export const tool = (label, onclick, name) => el('button', {type: 'button', className: 'tool', title: label, onclick, aria: {label}}, icon(name));
// 문장 속에서 바꿀 수 있는 말
export function choice(label, options, value, onchange) {
  const s = el('select', {className: 'word', aria: {label}, onchange: () => { fit(); onchange(s.value); }}, options.map(([v, t]) => el('option', {value: v, textContent: t, selected: String(v) === String(value)})));
  const fit = () => { s.style.width = `calc(${[...s.selectedOptions[0].textContent].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : c === ' ' ? .32 : .62), 0)}em + 1.05em)`; };
  fit(); return s;
}
