// 코치 노트: 흔들린 순간을 모으고 약점 순위를 낸다
import {S, save} from './state.js';
import {THEMES, say} from './words.js';
import {uci} from './tactics.js';

export function note(fen, m, f, src, extra = {}) {
  const u = uci(m), old = S.notes.find(n => n.fen === fen && n.u === u);
  if (old) { Object.assign(old, extra); save(); return old; }
  if (!f.d.theme && !extra.why) return null;
  const n = {fen, u, move: say(m), src, grade: f.grade, loss: Math.round(f.d.loss), theme: f.d.theme || '', kind: f.d.kind || '', best: f.top[0].pv[0], t: Date.now(), ...extra};
  S.notes.unshift(n); save(); return n;
}
// 최근 기록일수록, 실전에서 놓칠수록 크게 본다. 퍼즐을 맞히면 내려간다
export function weak() {
  const now = Date.now();
  return Object.keys(THEMES).map(k => { const L = S.notes.filter(n => n.theme === k), s = S.stat[k] || {ok: 0, no: 0};
    const heat = L.reduce((x, n) => x + Math.pow(.5, (now - n.t) / (21 * 864e5)), 0);
    return {k, n: L.length, missed: L.filter(n => n.kind === 'missed').length, allowed: L.filter(n => n.kind === 'allowed').length, ...s, w: heat + s.no * .5 - s.ok * .3}; }).sort((a, b) => b.w - a.w);
}
export const mistakes = () => S.notes.filter(n => n.theme && !n.done && n.u !== n.best);
export function habit() { const c = {}; for (const n of S.notes) if (n.type && n.type !== '좋은 생각') c[n.type] = (c[n.type] || 0) + 1; const [k, n] = Object.entries(c).sort((a, b) => b[1] - a[1])[0] || []; return n >= 2 ? {k, n} : null; }
export const record = () => ({elo: S.me.elo, goal: S.me.goal, stats: weak().filter(w => w.n || w.ok || w.no), notes: S.notes.slice(0, 25).map(({move, grade, theme, why}) => ({move, grade, theme, why}))});
export const phrase = n => n.kind === 'allowed' ? `상대에게 ${THEMES[n.theme].name} 기회를 줬어요` : n.theme === 'plan' ? '더 좋은 자리가 있었어요' : n.theme ? `${THEMES[n.theme].name} 기회를 놓쳤어요` : n.grade;
/* 대국 결과로 내 Elo를 조금씩 고친다 */
export function rate(foe, result) { const e = S.me.elo; if (!e) return null; const want = 1 / (1 + 10 ** ((foe - e) / 400)), next = Math.max(100, Math.round(e + 32 * (result - want))); setElo(next, true); return next - e; }
export function setElo(e, keep) { S.me.elo = e; S.me.known = true; S.me.hist.push({t: Date.now(), e}); if (!S.me.goal || S.me.goal <= e) S.me.goal = Math.ceil((e + 200) / 50) * 50; if (!keep) S.puzzleElo = null; save(); }
