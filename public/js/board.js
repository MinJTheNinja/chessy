// 체스판. 눌러서 고르기, 끌어서 놓기, 방향키를 모두 받는다. n이 5면 왼쪽 아래 다섯 칸씩만 보이는 연습 판이 된다.
import {Chess} from '../vendor/chess.js';
import {uci} from './tactics.js';
import {el, img, calm} from './ui.js';
import {NAME, COL, josa} from './words.js';
import {clack} from './voice.js';
import {why} from './moves.js';
import {ko} from './lang.js';

const FILES = [...'abcdefgh'], seen = (n, q) => q.charCodeAt(0) - 97 < n && q[1] <= n; // 보이는 칸인지
export function arrow(u, color = 'var(--bad)', flip) {
  const f = s => { const x = s.charCodeAt(0) - 96.5, y = 8.5 - s[1]; return flip ? [8 - x, 8 - y] : [x, y]; }, [a, b] = f(u.slice(0, 2)), [x, y] = f(u.slice(2, 4)), d = Math.hypot(x - a, y - b), ux = (x - a) / d, uy = (y - b) / d, ex = x - ux * .42, ey = y - uy * .42;
  return `<g fill="${color}" stroke="${color}" opacity=".88"><path d="M${a} ${b}L${ex} ${ey}" stroke-width=".13" stroke-linecap="round"/><path stroke="none" d="M${x - ux * .1} ${y - uy * .1}L${ex - uy * .2} ${ey + ux * .2}L${ex + uy * .2} ${ey - ux * .2}z"/></g>`;
}
export function mini(fen, arrows = [], hot = [], flip = false) {
  const d = el('div', {className: 'mini'}), pos = s => { const x = s.charCodeAt(0) - 97, y = 8 - s[1]; return (flip ? [7 - x, 7 - y] : [x, y]).map(v => v * 12.5); };
  for (const q of hot) { const [x, y] = pos(q); d.append(el('i', {style: `left:${x}%;top:${y}%`})); }
  for (const p of new Chess(fen).board().flat()) if (p) { const [x, y] = pos(p.square), i = img(p.color + p.type); i.loading = 'lazy'; i.style.cssText = `left:${x + 1.25}%;top:${y - 2.2}%`; d.append(i); }
  d.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 8 8" aria-hidden="true">${arrows.map(u => arrow(u, undefined, flip)).join('')}</svg>`); return d;
}

export let board = null; // 화면에 하나뿐인 큰 판. 대화 입력이 글로 수를 둘 때 쓴다
export class Board {
  constructor() {
    board = this;
    this.squares = el('div', {className: 'squares', aria: {role: 'grid', label: ko`체스판`}}); this.live = el('p', {className: 'sr', aria: {live: 'polite'}}); this.over = el('div', {className: 'over'});
    this.node = el('div', {className: 'board'}, this.squares, this.over, this.live);
    this.reset(); this.squares.addEventListener('pointerdown', e => this.grab(e));
  }
  reset() { Object.assign(this, {game: new Chess(), sel: null, last: null, goal: null, hero: null, crown: false, flip: false, arrows: [], onMove: null, onTap: null, onMiss: null, n: 8, slide: null, trying: false, me: null}); this.live.textContent = ''; }
  /* 화면 읽기 프로그램에만 들리는 말 */
  tell(text) { this.live.textContent = ''; setTimeout(() => { this.live.textContent = text; }, 60); }
  focus() { this.squares.querySelector('[tabindex="0"]')?.focus({preventScroll: true}); }
  set(fen, last = null, animate = false) { this.trying = false; this.game = new Chess(fen); this.last = last; this.sel = null; if (animate && last) { this.slide = last; if (!this.room || last.color === this.room.near) clack(last.captured); } this.draw(); } // 3D에서는 상대 손이 놓을 때 소리가 난다
  play(fen, m) { const c = new Chess(fen), r = c.move(uci(m)); this.set(c.fen(), r, true); return c; }
  draw() {
    const g = this.game, n = this.n, order = [...'87654321'].slice(8 - n).flatMap(r => FILES.slice(0, n).map(f => f + r)); if (this.flip) order.reverse();
    this.node.classList.toggle('five', n === 5); const moves = this.sel ? g.moves({square: this.sel, verbose: true}) : [], check = g.isCheck() ? g.board().flat().find(p => p?.type === 'k' && p.color === g.turn())?.square : null;
    const focus = this.squares.contains(document.activeElement) ? document.activeElement.dataset.q : null, tab = focus || this.sel || (this.flip ? order[order.length - 1] : 'a1');
    const cells = order.map((q, i) => {
      const p = g.get(q), t = moves.find(m => m.to === q), b = el('button', {type: 'button', className: 's', tabIndex: q === tab ? 0 : -1, data: {q}, aria: {role: 'gridcell', selected: this.sel === q}});
      if (p) { const im = img(this.hero === q ? (this.crown ? 'hanq' : 'han') : p.color + p.type, '', 'p');
        if (this.slide?.to === q && !calm.matches) { const a = order.indexOf(this.slide.from); im.animate([{translate: `${((a % n) - (i % n)) * 126.6}% ${(Math.floor(a / n) - Math.floor(i / n)) * 84.4}%`}, {translate: '0 0'}], {duration: 200, easing: 'ease-out'}); b.style.zIndex = 5; } b.append(im); }
      if (i >= n * n - n) b.append(el('span', {className: 'c f', textContent: q[0]})); if (i % n === 0) b.append(el('span', {className: 'c r', textContent: q[1]}));
      for (const [k, v] of Object.entries({[this.trying ? 'try' : 'l']: this.last && (this.last.from === q || this.last.to === q), sel: this.sel === q, goal: this.goal === q, chk: check === q, to: t, cap: t?.captured})) if (v) b.classList.add(k);
      b.ariaLabel = q + (p ? `, ${this.hero === q ? ko`한칸이, ` : ''}${COL[p.color]} ${NAME[p.type]}` : ko`, 빈칸`) + (this.sel === q ? ko`, 골랐음` : '') + (check === q ? ko`, 체크` : '') + (t ? t.captured ? ko`, 잡을 수 있음` : ko`, 갈 수 있음` : '');
      b.onkeydown = e => {
        const go = {ArrowLeft: i % n > 0 && -1, ArrowRight: i % n < n - 1 && 1, ArrowUp: i >= n && -n, ArrowDown: i < n * n - n && n, Home: -(i % n), End: n - 1 - i % n}[e.key];
        if (go !== undefined) { e.preventDefault(); if (go) this.move(order[i + go]); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.tap(q); }
        else if (e.key === 'Escape' && this.sel) { this.sel = null; this.draw(); this.tell(ko`고르기를 취소했어요.`); }
      };
      // 화면 읽기 프로그램의 두 번 누르기는 포인터 없이 click만 온다
      b.onclick = () => { if (performance.now() - (this.touched || -9999) > 900) this.tap(q); }; return b; });
    this.squares.replaceChildren(...[...Array(n).keys()].map(r => el('div', {className: 'row', aria: {role: 'row'}}, cells.slice(r * n, r * n + n))));
    this.room?.sync(); if (focus) this.squares.querySelector(`[data-q=${focus}]`)?.focus({preventScroll: true}); this.slide = null;
    this.over.innerHTML = `<svg viewBox="0 ${8 - n} ${n} ${n}" aria-hidden="true">${this.arrows.map(([u, c]) => arrow(u, c, this.flip)).join('')}</svg>`;
  }
  move(q) { const from = this.squares.querySelector('[tabindex="0"]'), to = this.squares.querySelector(`[data-q=${q}]`); if (from) from.tabIndex = -1; to.tabIndex = 0; to.focus(); }
  tap(q) {
    if (this.onTap) return this.onTap(q); if (!this.onMove) return;
    const g = this.game, p = g.get(q), own = p?.color === g.turn();
    if (this.sel && this.sel !== q) {
      const ms = g.moves({square: this.sel, verbose: true}).filter(m => m.to === q);
      if (ms.length) return ms[0].promotion && !this.goal ? this.promote(ms) : this.done(ms.find(m => !m.promotion || m.promotion === 'q'));
      if (!own) { this.tell(why(g, g.get(this.sel).type, this.sel, q)); this.onMiss?.(g.get(this.sel).type, q); }
    } else if (!this.sel && !own) this.tell(p ? ko`상대 기물이에요.` : ko`빈칸이에요.`);
    this.sel = own && this.sel !== q ? q : null; this.draw(); if (!this.sel) return;
    const L = [...new Set(g.moves({square: q, verbose: true}).filter(m => seen(this.n, m.to)).map(m => m.to + (m.captured ? ko` ${NAME[m.captured]} 잡기` : '')))];
    this.tell(ko`${q} ${josa(NAME[p.type], '을', '를')} 골랐어요. ${L.length ? ko`갈 수 있는 칸 ${L.join(', ')}.` : ko`지금은 갈 수 있는 칸이 없어요.`}`);
  }
  done(m) { this.sel = null; this.onMove(m); }
  promote(ms) { // 승진할 기물은 판 위에서 고른다
    const color = ms[0].color, box = el('div', {className: 'promote', aria: {role: 'dialog', label: ko`승진할 기물`}}, ['q', 'r', 'b', 'n'].map(t => el('button', {type: 'button', aria: {label: NAME[t]}, onclick: () => { box.remove(); this.done(ms.find(m => m.promotion === t)); }}, img(color + t))));
    this.over.append(box); box.firstChild.focus(); box.onkeydown = e => { if (e.key === 'Escape') this.draw(); };
  }
  grab(e) {
    const q = e.target.closest('.s')?.dataset.q; if (!q || !(this.onMove || this.onTap) || e.button) return; e.preventDefault(); this.touched = performance.now(); const was = this.sel, p = this.game.get(q); this.tap(q);
    if (!this.onMove || was || this.sel !== q || p?.color !== this.game.turn()) return;
    const im = this.squares.querySelector(`[data-q=${q}] .p`), x = e.clientX, y = e.clientY, host = this.squares; let far = false; host.setPointerCapture(e.pointerId);
    const move = e => { const dx = e.clientX - x, dy = e.clientY - y; if (!far && Math.hypot(dx, dy) > 6) { far = true; im.classList.add('drag'); } if (far) { im.style.translate = `${dx}px ${dy}px`; im.parentNode.style.zIndex = 9; } };
    const up = e => { for (const k of ['pointermove', 'pointerup', 'pointercancel']) host.removeEventListener(k, k === 'pointermove' ? move : up); if (!far) return; im.style.visibility = 'hidden';
      const t = e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.s')?.dataset.q; if (t && t !== q && this.sel === q && this.game.moves({square: q, verbose: true}).some(m => m.to === t)) this.tap(t); else this.draw(); };
    host.addEventListener('pointermove', move); host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  }
}
