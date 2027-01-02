// Elo를 끌어서 정하는 자. 방향키로도 움직인다.
import {el} from './ui.js';
import {eloWords} from './words.js';
import {ko} from './lang.js';
const NS = 'http://www.w3.org/2000/svg';
const snap = (v, step) => Math.round(v / step) * step, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function slider(node, {get, set, step}) {
  node.tabIndex = 0; node.setAttribute('role', 'slider');
  node.addEventListener('keydown', e => {
    const d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 4, PageDown: -4}[e.key];
    if (d) { e.preventDefault(); set(get() + d * step); }
  });
}
const describe = (node, v, min, max, label) => { for (const [k, x] of Object.entries({label, valuemin: min, valuemax: max, valuenow: v, valuetext: `${v}, ${eloWords(v)}`})) node.setAttribute('aria-' + k, x); };

/* 눈금이 바늘 밑으로 지나가는 자: 상대 Elo */
export function ruler({min, max, value, label, onchange, step = 50}) {
  const PX = 0.42, num = el('output', {className: 'elo-num'}), words = el('span', {className: 'elo-words'}), svg = document.createElementNS(NS, 'svg'), tape = el('div', {className: 'tape'}), dial = el('div', {className: 'dial'}, tape);
  const w = (max - min) * PX; svg.setAttribute('viewBox', `0 0 ${w} 64`); svg.style.width = w + 'px';
  for (let v = min; v <= max; v += step) { const x = (v - min) * PX, big = v % 200 === 0;
    svg.innerHTML += `<line x1="${x}" x2="${x}" y1="0" y2="${big ? 26 : v % 100 ? 9 : 16}"/>${big ? `<text x="${x}" y="50" text-anchor="middle">${v}</text>` : ''}`; }
  tape.append(svg);
  let v = clamp(snap(value, step), min, max), raw = v;
  const show = () => { tape.style.translate = `${-(raw - min) * PX}px 0`; num.textContent = v; words.textContent = eloWords(v); describe(dial, v, min, max, label); };
  const set = (n, free) => { raw = clamp(n, min, max); const s = clamp(snap(raw, step), min, max); if (!free) raw = s; if (s !== v) { v = s; onchange(v); } show(); };
  slider(dial, {get: () => v, set, step});
  dial.addEventListener('pointerdown', e => { if (e.button) return; const x0 = e.clientX, r0 = raw; let moved = false; dial.setPointerCapture(e.pointerId); dial.classList.add('held');
    const mv = e => { if (Math.abs(e.clientX - x0) > 4) moved = true; if (moved) set(r0 - (e.clientX - x0) / PX, true); };
    const up = e => { dial.removeEventListener('pointermove', mv); dial.removeEventListener('pointerup', up); dial.removeEventListener('pointercancel', up); dial.classList.remove('held');
      if (!moved && e.type === 'pointerup') { const b = dial.getBoundingClientRect(); set(raw + (e.clientX - b.left - b.width / 2) / PX); } else set(raw); };
    dial.addEventListener('pointermove', mv); dial.addEventListener('pointerup', up); dial.addEventListener('pointercancel', up); });
  show(); return el('div', {className: 'ruler'}, el('div', {className: 'elo-line'}, num, words), dial);
}

/* 폰은 지금의 나, 퀸은 목표. 한 줄 위에서 둘을 끈다 */
export function journey({min = 400, max = 2400, elo, goal, onchange, step = 50}) {
  let at = {elo, goal}, lo = min, hi = max; const line = el('div', {className: 'journey'}), fill = el('i'), ticks = el('div', {className: 'ticks'}), out = el('p', {className: 'journey-says', aria: {live: 'polite'}});
  const pct = v => (v - lo) / (hi - lo) * 100;
  // 두 말 둘레만 크게 보여 준다. 끄는 동안에는 그대로 두고 손을 떼면 다시 맞춘다
  const zoom = () => { lo = Math.max(min, Math.floor((at.elo - 200) / 200) * 200); hi = clamp(Math.max(Math.ceil((at.goal + 300) / 200) * 200, lo + 800), 0, max); lo = Math.max(min, Math.min(lo, hi - 800));
    const T = []; for (let v = lo; v <= hi; v += 200) T.push(el('i', {style: `left:${pct(v)}%`}, v === lo || v === hi ? el('small', {textContent: v}) : '')); ticks.replaceChildren(...T); };
  const make = (key, src, label) => { const b = el('div', {className: 'walker ' + key}, el('img', {src: `/img/${src}.webp`, alt: '', draggable: false}), el('b'));
    slider(b, {get: () => at[key], set: v => set(key, v), step});
    b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); b.focus({preventScroll: true}); b.setPointerCapture(e.pointerId);
      const mv = e => { const r = line.getBoundingClientRect(); set(key, lo + clamp((e.clientX - r.left) / r.width, 0, 1) * (hi - lo), true); };
      const up = () => { b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); zoom(); show(); };
      b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); });
    b.label = label; return b; };
  const a = make('elo', 'han', ko`지금 내 Elo`), z = make('goal', 'hanq', ko`목표 Elo`);
  const show = () => { for (const [b, k] of [[a, 'elo'], [z, 'goal']]) { b.style.left = pct(at[k]) + '%'; b.querySelector('b').textContent = at[k]; describe(b, at[k], min, max, b.label); }
    line.classList.toggle('near', at.goal - at.elo < 200); fill.style.cssText = `left:${pct(at.elo)}%;width:${pct(at.goal) - pct(at.elo)}%`; const [x, y] = [at.elo, at.goal].map(eloWords); out.textContent = (x === y ? ko`지금은 ${x}예요. 같은 단계 안에서 ${at.goal - at.elo}만큼 올라가요.` : ko`지금은 ${x}, 목표는 ${y}예요.`).replace('급예요', '급이에요'); };
  const set = (k, v, held) => { v = snap(v, step); if (k === 'elo') { at.elo = clamp(v, min, max - 100); at.goal = Math.max(at.goal, at.elo + 100); } else { at.goal = clamp(v, min + 100, max); at.elo = Math.min(at.elo, at.goal - 100); } onchange({...at}); if (!held) zoom(); show(); };
  line.append(ticks, fill, a, z); zoom(); show(); return el('div', {}, line, out);
}
