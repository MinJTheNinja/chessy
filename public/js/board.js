// 체스판. 눌러서 고르기, 끌어서 놓기, 방향키를 모두 받는다.
import {Chess} from '../vendor/chess.js';
import {uci} from './tactics.js';
import {el, img, calm} from './ui.js';
import {NAME, COL} from './words.js';
import {clack} from './voice.js';

const FILES = [...'abcdefgh'];
export function arrow(u, color = '#c3301a', flip) {
  const f = s => { const x = s.charCodeAt(0) - 96.5, y = 8.5 - s[1]; return flip ? [8 - x, 8 - y] : [x, y]; }, [a, b] = f(u.slice(0, 2)), [x, y] = f(u.slice(2, 4)), d = Math.hypot(x - a, y - b), ux = (x - a) / d, uy = (y - b) / d, ex = x - ux * .42, ey = y - uy * .42;
  return `<g fill="${color}" stroke="${color}" opacity=".88"><path d="M${a} ${b}L${ex} ${ey}" stroke-width=".13" stroke-linecap="round"/><path stroke="none" d="M${x - ux * .1} ${y - uy * .1}L${ex - uy * .2} ${ey + ux * .2}L${ex + uy * .2} ${ey - ux * .2}z"/></g>`;
}
export function mini(fen, arrows = [], hot = []) {
  const d = el('div', {className: 'mini'}), pos = s => [(s.charCodeAt(0) - 97) * 12.5, (8 - s[1]) * 12.5];
  for (const q of hot) { const [x, y] = pos(q); d.append(el('i', {style: `left:${x}%;top:${y}%`})); }
  for (const p of new Chess(fen).board().flat()) if (p) { const [x, y] = pos(p.square), i = img(p.color + p.type); i.loading = 'lazy'; i.style.cssText = `left:${x + 1.25}%;top:${y - 2.2}%`; d.append(i); }
  d.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 8 8" aria-hidden="true">${arrows.map(u => arrow(u)).join('')}</svg>`); return d;
}

export class Board {
  constructor() {
    this.squares = el('div', {className: 'squares'}); this.over = el('div', {className: 'over'});
    this.node = el('div', {className: 'board', aria: {role: 'group', label: '체스판'}}, this.squares, this.over);
    this.reset(); this.squares.addEventListener('pointerdown', e => this.grab(e));
  }
  reset() { Object.assign(this, {game: new Chess(), sel: null, last: null, goal: null, hero: null, crown: false, flip: false, arrows: [], onMove: null, slide: null}); }
  set(fen, last = null, animate = false) { this.game = new Chess(fen); this.last = last; this.sel = null; if (animate && last) { this.slide = last; clack(last.captured); } this.draw(); }
  play(fen, m) { const c = new Chess(fen), r = c.move(uci(m)); this.set(c.fen(), r, true); return c; }
  draw() {
    const g = this.game, order = [...'87654321'].flatMap(r => FILES.map(f => f + r)); if (this.flip) order.reverse();
    const moves = this.sel ? g.moves({square: this.sel, verbose: true}) : [], check = g.isCheck() && !this.goal ? g.board().flat().find(p => p?.type === 'k' && p.color === g.turn())?.square : null;
    const focus = this.squares.contains(document.activeElement) ? document.activeElement.dataset.q : null, tab = focus || this.sel || (this.flip ? 'h8' : 'a1');
    this.squares.replaceChildren(...order.map((q, i) => {
      const p = g.get(q), t = moves.find(m => m.to === q), b = el('button', {type: 'button', className: 's', tabIndex: q === tab ? 0 : -1, data: {q}});
      if (p) { const im = img(this.hero === q ? (this.crown ? 'hanq' : 'han') : p.color + p.type, '', 'p');
        if (this.slide?.to === q && !calm.matches) { const a = order.indexOf(this.slide.from); im.animate([{translate: `${((a % 8) - (i % 8)) * 126.6}% ${((a >> 3) - (i >> 3)) * 84.4}%`}, {translate: '0 0'}], {duration: 200, easing: 'ease-out'}); b.style.zIndex = 5; } b.append(im); }
      if (i > 55) b.append(el('span', {className: 'c f', textContent: q[0]})); if (i % 8 === 0) b.append(el('span', {className: 'c r', textContent: q[1]}));
      for (const [k, v] of Object.entries({l: this.last && (this.last.from === q || this.last.to === q), sel: this.sel === q, goal: this.goal === q, chk: check === q, to: t, cap: t?.captured})) if (v) b.classList.add(k);
      b.ariaLabel = q + (p ? `, ${this.hero === q ? '한칸이, ' : ''}${COL[p.color]} ${NAME[p.type]}` : ', 빈칸') + (t ? ', 갈 수 있음' : '');
      b.onkeydown = e => { const d = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8}[e.key]; if (d && this.squares.children[i + d]) { e.preventDefault(); this.squares.children[i + d].focus(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.tap(q); } };
      b.onclick = e => { if (e.detail === 0) this.tap(q); }; return b; }));
    if (focus) this.squares.querySelector(`[data-q=${focus}]`)?.focus({preventScroll: true}); this.slide = null;
    this.over.innerHTML = `<svg viewBox="0 0 8 8" aria-hidden="true">${this.arrows.map(([u, c]) => arrow(u, c, this.flip)).join('')}</svg>`;
  }
  tap(q) {
    if (!this.onMove) return; const g = this.game, p = g.get(q);
    if (this.sel && this.sel !== q) { const ms = g.moves({square: this.sel, verbose: true}).filter(m => m.to === q); if (ms.length) return ms[0].promotion && !this.goal ? this.promote(ms) : this.done(ms.find(m => !m.promotion || m.promotion === 'q')); }
    this.sel = p && p.color === g.turn() && this.sel !== q ? q : null; this.draw();
  }
  done(m) { this.sel = null; this.onMove(m); }
  promote(ms) { // 승진할 기물은 판 위에서 고른다
    const color = ms[0].color, box = el('div', {className: 'promote', aria: {role: 'dialog', label: '승진할 기물'}}, ['q', 'r', 'b', 'n'].map(t => el('button', {type: 'button', aria: {label: NAME[t]}, onclick: () => { box.remove(); this.done(ms.find(m => m.promotion === t)); }}, img(color + t))));
    this.over.append(box); box.firstChild.focus(); box.onkeydown = e => { if (e.key === 'Escape') this.draw(); };
  }
  grab(e) {
    const q = e.target.closest('.s')?.dataset.q; if (!q || !this.onMove || e.button) return; e.preventDefault(); const was = this.sel, p = this.game.get(q); this.tap(q);
    if (!this.onMove || was || this.sel !== q || p?.color !== this.game.turn()) return;
    const im = this.squares.querySelector(`[data-q=${q}] .p`), x = e.clientX, y = e.clientY, host = this.squares; let far = false; host.setPointerCapture(e.pointerId);
    const move = e => { const dx = e.clientX - x, dy = e.clientY - y; if (!far && Math.hypot(dx, dy) > 6) { far = true; im.classList.add('drag'); } if (far) { im.style.translate = `${dx}px ${dy}px`; im.parentNode.style.zIndex = 9; } };
    const up = e => { for (const k of ['pointermove', 'pointerup', 'pointercancel']) host.removeEventListener(k, k === 'pointermove' ? move : up); if (!far) return; im.style.visibility = 'hidden';
      const t = e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.s')?.dataset.q; if (t && t !== q && this.sel === q && this.game.moves({square: q, verbose: true}).some(m => m.to === t)) this.tap(t); else this.draw(); };
    host.addEventListener('pointermove', move); host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  }
}
