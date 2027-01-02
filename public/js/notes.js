// 코치 노트: 놓친 순간을 모으고, 약점 순위를 내고, 간격을 두고 다시 보여 준다
import {S, save} from './state.js';
import {Chess} from '../vendor/chess.js';
import {ko, en} from './lang.js';
import {THEMES, say, josa, gradeName} from './words.js';
import {uci, mv} from './tactics.js';
import {NOTES, keepNotes} from './keep.js';

const DAY = 864e5, GAPS = [1, 3, 7, 21];
export const moveName = n => { try { return say(new Chess(n.fen).move(mv(n.u))); } catch { return n.move; } }; // 적어 둔 글 대신 지금의 말로
const PER_GAME = 3; // 한 판에서 다시 볼 장면은 가장 컸던 셋까지만
const dawn = (t, days = 0) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d.getTime(); };

export function note(fen, m, f, src, extra = {}) {
  const u = uci(m), more = Object.fromEntries(Object.entries(extra).filter(([, v]) => v !== undefined));
  const old = S.notes.find(n => n.fen === fen && n.u === u);
  if (old) {
    // 다른 판에서 같은 실수를 또 했다면 처음부터 다시 연습한다
    if (more.gid && more.gid !== old.gid) Object.assign(old, {t: Date.now(), step: 0, due: Date.now(), seenT: 0, done: false, got: 0});
    Object.assign(old, more); S.notes.sort((a, b) => (b.t || 0) - (a.t || 0)); save(); return old;
  }
  if (!f.d.theme && !more.why) return null;
  const now = Date.now();
  const n = {fen, u, move: say(m), src, grade: f.grade, loss: Math.round(f.d.loss), theme: f.d.theme || '', kind: f.d.kind || '', best: f.top[0].pv[0], ans: f.top[0].pv.slice(0, 5), foe: f.mine?.pv?.[1], t: now, step: 0, due: now, ...more};
  S.notes.unshift(n); if (S.notes.length > NOTES) S.notes = keepNotes(S.notes); save(); return n;
}

// 정답 수순(ans)을 저장하기 전의 노트는 분류하지 못한 것까지 '유인'으로 적혀 있었다
export const themeOf = n => n.theme === 'deflection' && !n.ans ? 'calc' : n.theme || '';

// 최근 기록일수록, 실전에서 놓칠수록 크게 본다. 퍼즐을 맞히면 내려간다
export function weak() {
  const now = Date.now();
  return Object.keys(THEMES).map(k => {
    const L = S.notes.filter(n => themeOf(n) === k), s = S.stat[k] || {ok: 0, no: 0};
    const heat = L.reduce((x, n) => x + Math.pow(.5, (now - n.t) / (21 * DAY)), 0);
    // '몇 수 앞 계산'과 '포지션과 계획'은 전술로 이름 붙이지 못한 나머지라, 뚜렷하게 많을 때만 앞자리에 세운다
    const w = (heat + s.no * .5 - s.ok * .3) * ({calc: .3, plan: .6}[k] || 1);
    return {k, n: L.length, missed: L.filter(n => n.kind === 'missed').length, allowed: L.filter(n => n.kind === 'allowed').length, ...s, w};
  }).sort((a, b) => b.w - a.w);
}

/* 다시 풀 장면. 판마다 크게 놓친 장면 위주로, 같은 장면은 하루 한 번, 하루에 max개까지 */
export const mistakes = () => S.notes.filter(n => n.theme && !n.done && n.u !== n.best);
export function dueNotes(max = 5) {
  const now = Date.now(), today = dawn(now), games = new Map(), out = new Map();
  const seen = new Set(S.notes.filter(n => n.seenT >= today).map(n => n.fen));
  for (const n of S.notes) {
    if (!n.theme || n.u === n.best) continue;
    const k = n.gid || `${n.src} ${Math.floor((n.t || 0) / 72e5)}`; if (!games.has(k)) games.set(k, []); games.get(k).push(n);
  }
  const size = n => Math.min(n.loss || 0, 1200) + (n.why ? 100 : 0);
  for (const L of games.values()) {
    for (const n of L.sort((a, b) => size(b) - size(a)).slice(0, PER_GAME)) if (!n.done && (n.due || 0) <= now && !seen.has(n.fen) && !out.has(n.fen)) out.set(n.fen, n);
  }
  // 한 번 풀어 본 장면의 차례를 먼저 지키고, 그다음은 최근에 크게 놓친 것부터
  const order = (a, b) => Boolean(b.seenT) - Boolean(a.seenT) || dawn(b.t || 0) - dawn(a.t || 0) || size(b) - size(a);
  return [...out.values()].sort(order).slice(0, Math.max(0, max - seen.size));
}
/* 다시 푼 결과. 도움 없이 맞히면 1, 3, 7, 21일 뒤로 미루고, 틀리거나 답을 보면 다음 날 처음부터 */
export function reviewed(note, ok) {
  const now = Date.now(), live = S.notes.filter(n => n.fen === note.fen && n.theme);
  for (const n of new Set([note, ...live])) {
    const again = n.seenT >= dawn(now), early = (n.due || 0) > now;
    if (!ok) Object.assign(n, {step: 0, due: dawn(now, 1), done: false});
    else if (!again && !early) { // 같은 날 되풀이하거나 미리 푼 것은 간격을 늘리지 않는다
      const step = n.step || 0;
      Object.assign(n, step >= GAPS.length ? {done: true} : {step: step + 1, due: dawn(now, GAPS[step])});
    }
    n.seenT = now;
  }
  save();
}

export function habit() {
  const c = {}; for (const n of S.notes) if (n.type && n.type !== '좋은 생각') c[n.type] = (c[n.type] || 0) + 1;
  const [k, n] = Object.entries(c).sort((a, b) => b[1] - a[1])[0] || [];
  return n >= 2 ? {k, n} : null;
}
const HABIT = {'상대 응수': ko`상대의 다음 수`, '잡을 기물': ko`그냥 잡을 수 있는 기물`, '킹 안전': ko`킹의 안전`, 전개: ko`기물 꺼내기`, 계산: ko`몇 수 앞`};
export const habitText = h => en() ? ko`${HABIT[h.k] || h.k} 습관 ${h.n}` : ko`‘${HABIT[h.k] || h.k}’${josa(HABIT[h.k] || h.k, '을', '를').slice(-1)} 더 살펴보면 좋을 장면이 ${h.n}개 있었어요.`;

export const record = () => ({elo: S.me.elo, goal: S.me.goal, stats: weak().filter(w => w.n || w.ok || w.no), notes: S.notes.slice(0, 25).map(n => ({move: moveName(n), grade: n.grade, theme: themeOf(n), why: n.why}))});

const MISSED = {hanging: ko`그냥 잡을 수 있는 기물을 놓쳤어요`, trade: ko`값싼 기물로 비싼 기물을 잡을 기회를 놓쳤어요`, mate: ko`메이트를 놓쳤어요`, backRank: ko`맨 끝줄 메이트를 놓쳤어요`, deflection: ko`상대 기물을 끌어낼 기회를 놓쳤어요`, calc: ko`몇 수 앞에 있던 이득을 놓쳤어요`, plan: ko`더 좋은 자리가 있었어요`};
const ALLOWED = {hanging: ko`내 기물을 그냥 잡히게 뒀어요`, trade: ko`비싼 기물을 값싼 기물에 잡히게 뒀어요`, mate: ko`메이트를 당할 수 있는 수였어요`, backRank: ko`맨 끝줄에서 메이트를 당할 수 있는 수였어요`, deflection: ko`지키던 내 기물이 끌려 나갈 수 있는 수였어요`, calc: ko`몇 수 뒤에 기물을 잃는 수였어요`};
export function phrase(n) {
  const k = themeOf(n); if (!k) return gradeName(n.grade);
  return n.kind === 'allowed' ? ALLOWED[k] || ko`상대의 ${THEMES[k].name}에 걸리는 수였어요` : MISSED[k] || ko`${THEMES[k].name} 기회를 놓쳤어요`;
}

/* 대국 결과로 내 Elo를 조금씩 고친다 */
export function rate(foe, result) {
  const e = S.me.elo; if (!e) return null;
  const want = 1 / (1 + 10 ** ((foe - e) / 400)), next = Math.max(100, Math.round(e + 32 * (result - want)));
  setElo(next, true); return next - e;
}
export function setElo(e, keep) {
  S.me.elo = e; S.me.known = true; S.me.hist.push({t: Date.now(), e});
  if (!S.me.goal || S.me.goal <= e) S.me.goal = Math.ceil((e + 200) / 50) * 50;
  if (!keep) S.puzzleElo = null; save();
}
