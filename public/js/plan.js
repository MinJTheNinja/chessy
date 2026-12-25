// 학습 플랜: 지금 Elo, 목표, 코치 노트를 합쳐 일곱 번의 연습을 짠다. 날짜가 아니라 순서라서 쉬어도 밀리지 않는다.
import {MIN, MAX} from './strength.js';
import {S, save} from './state.js';
import {themeName, josa} from './words.js';
import {weak, mistakes, habit} from './notes.js';

// 이 Elo 구간에서 먼저 익히면 좋은 전술. 코치의 판단으로 정한 순서다
const STAGE = [[700, ['hanging', 'mate', 'fork']], [1000, ['hanging', 'fork', 'mate']], [1300, ['fork', 'pin', 'backRank']], [1600, ['pin', 'skewer', 'discovered']], [9999, ['deflection', 'discovered', 'skewer']]];
const stage = elo => STAGE.find(([e]) => elo < e)[1];
export const opponent = (elo, d = 0) => Math.max(MIN, Math.min(MAX, Math.round((elo + d) / 50) * 50));

export function choose() {
  const elo = S.me.elo || 800, seen = weak().filter(w => w.n && w.w > .3 && w.k !== 'plan').slice(0, 2).map(w => w.k), base = stage(elo).filter(k => !seen.includes(k));
  return {focus: [...seen, ...base].slice(0, 3), seen};
}
export function makePlan() {
  const {elo, goal, minutes} = S.me, {focus: [a, b, c], seen} = choose(), n = {10: 4, 20: 7, 30: 10}[minutes] || 7, h = habit(), miss = Math.min(5, mistakes().length), strategic = weak().find(w => w.k === 'plan').w > 1.5;
  const P = (theme, k = n) => ({k: 'puzzle', theme, n: k, did: 0}), G = (d, ask = 'key') => ({k: 'game', elo: opponent(elo, d), ask, n: 1, did: 0}), M = {k: 'mine', n: miss, did: 0}, O = {k: 'opera', n: 1, did: 0};
  const left = Math.max(0, 7 - S.chapter), T = left && elo < 800 ? {k: 'trip', n: S.chapter + Math.min(4, left), did: S.chapter} : null, T2 = T && left > 4 ? {k: 'trip', n: 7, did: S.chapter} : null, two = minutes >= 20;
  const ask = h ? 'all' : 'key', deep = strategic || elo >= 1000 ? O : P(c);
  const opening = T ? [[T], [T2 || G(-50), P(a, 4)], [G(-50, ask), two && P(a, 3)], [P(b, 4), miss > 1 && M]]
    : [[P(a), miss ? M : two && P(b, 3)], [G(-50, ask), two && P(a, 3)], [P(b), miss > 3 && P(a, 3)], [P(a, 4), two && P(c, 3)]];
  const days = [...opening, [deep, two && G(0, ask)], [P(c), minutes >= 30 && P(b, 4)], [G(50), P(a, 3)]].map(d => d.filter(Boolean));
  const why = [`지금 Elo ${elo}에서 목표 ${goal}까지, 하루 ${minutes}분으로 짰어요.`];
  why.push(seen.length ? `코치 노트에서 ${seen.map(themeName).join(', ')} 때문에 가장 자주 흔들려서 먼저 넣었어요.` : `아직 코치 노트에 기록이 적어서 이 Elo에서 많이 쓰는 ${josa(themeName(a), '과', '와')} ${themeName(b)}부터 시작해요.`);
  if (strategic) why.push('당장 잡을 것이 없을 때 자리를 고르는 힘도 자주 필요했어요. 그래서 명경기에서 계획을 읽는 연습을 넣었어요.');
  if (h) why.push(`이유를 들어 보면 '${h.k}'에서 ${h.n}번 갈라졌어요. 그래서 한 판은 모든 수마다 이유를 말해요.`);
  S.plan = {t: Date.now(), elo, goal, minutes, focus: [a, b, c], why, days, coach: ''}; S.planNo++; save(); return S.plan;
}
export const doneTask = t => t.did >= t.n, doneDay = d => d.every(doneTask);
export const today = () => S.plan ? S.plan.days.findIndex(d => !doneDay(d)) : -1;
export const taskText = t => ({
  puzzle: () => `${themeName(t.theme)} 퍼즐 ${t.n}개`, mine: () => `내가 놓친 장면 ${t.n}개 다시 풀기`, opera: () => '오페라 게임에서 계획 읽기',
  trip: () => t.n >= 7 ? '한칸이의 여정 끝까지 걷기' : `한칸이의 여정 ${t.n}장까지`, game: () => `Elo ${t.elo} 상대와 한 판${t.ask === 'all' ? ', 모든 수마다 이유 말하기' : ''}`,
})[t.k]();
export const taskLeft = t => t.n > 1 && t.did && !doneTask(t) && t.k !== 'trip' ? `${t.did}개 했어요` : '';
export const planLines = () => S.plan.days.map(d => d.map(taskText).join(', '));
/* 연습할 때마다 불러서 플랜에 표시한다. 끝난 과제를 돌려준다 */
export function track(k, test = () => true, upTo) {
  const i = today(); if (i < 0) return null; const t = S.plan.days[i].find(t => t.k === k && !doneTask(t) && test(t)); if (!t) return null;
  t.did = upTo ?? t.did + 1; save(); return doneTask(t) ? {task: t, day: doneDay(S.plan.days[i]), all: today() < 0} : null;
}
