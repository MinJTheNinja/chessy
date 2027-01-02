// 학습 플랜: 지금 Elo, 목표, 코치 노트를 합쳐 일곱 번의 연습을 짠다. 날짜가 아니라 순서라서 쉬어도 밀리지 않는다.
import {MIN, MAX} from './strength.js';
import {S, save} from './state.js';
import {ko, en, lang} from './lang.js';
import {themeName, practice, josa} from './words.js';
import {weak, dueNotes} from './notes.js';
import {habit, headline, HABIT} from './habits.js';
import {drillName} from './endings.js';

// 이 Elo 구간에서 먼저 익히면 좋은 전술. 코치의 판단으로 정한 순서다
const STAGE = [[700, ['hanging', 'mate', 'fork']], [1000, ['hanging', 'fork', 'mate']], [1300, ['fork', 'pin', 'backRank']], [1600, ['pin', 'skewer', 'discovered']], [9999, ['deflection', 'discovered', 'skewer']]];
const stage = elo => STAGE.find(([e]) => elo < e)[1];
// 그 유형의 가장 쉬운 퍼즐이 이쯤이라, 이보다 낮은 Elo에는 맞는 문제가 거의 없다
const FROM = {hanging: 0, mate: 0, backRank: 0, fork: 500, pin: 950, skewer: 950, discovered: 1000, deflection: 1000};
// 기초 마무리 연습을 권하는 순서
const DRILL_ORDER = elo => elo < 1000 ? ['rooks', 'queen', 'pawn', 'rook', 'hold'] : elo < 1400 ? ['rook', 'pawn', 'hold', 'queen', 'rooks'] : ['hold', 'rook', 'pawn', 'queen', 'rooks'];

export const opponent = (elo, d = 0) => Math.max(MIN, Math.min(MAX, Math.round((elo + d) / 50) * 50));

/* 집중할 전술 셋. 약점은 많아야 둘까지만 앞에 세우고, 나머지는 그 Elo의 기본 전술로 채워 한쪽으로 쏠리지 않게 한다 */
export function choose() {
  const elo = S.me.elo || 800, fit = k => k && (FROM[k] ?? 0) <= Math.max(elo, S.puzzleElo || 0);
  const seen = [...new Set(weak().filter(w => w.n && w.w > .3).map(w => practice(w.k)).filter(fit))].slice(0, 2);
  const base = [...stage(elo), 'fork', 'mate', 'hanging'].filter(k => fit(k) && !seen.includes(k));
  return {focus: [...new Set([...seen, ...base])].slice(0, 3), seen};
}

// 규칙 여정은 처음 배우러 온 사람과 걷다 만 사람에게만 넣는다
export const newcomer = () => !S.rules && S.chapter < 7 && (S.chapter > 0 ? (S.me.elo || 0) < 700 : (S.me.elo || 0) < 500 && !S.games.length);

const basis = ({elo, goal, minutes}) => ko`지금 Elo ${elo}에서 목표 ${goal}까지, 하루 ${minutes}분으로 짰어요.`;
/* 적어 둔 까닭. 다른 말로 짠 플랜이면 첫 줄만 지금의 말로 보여 준다 */
const mine = P => (P.lang || 'ko') === lang();
export const planWhy = P => mine(P) ? P.why : [basis(P)];
export const planCoach = P => mine(P) ? P.coach : '';
export function makePlan() {
  const {elo, goal, minutes} = S.me, {focus: [a, b, c], seen} = choose(), n = {10: 4, 20: 7, 30: 10}[minutes] || 7, half = Math.max(3, Math.round(n / 2)), few = S.notes.filter(x => x.theme).length < 5, two = minutes >= 20, long = minutes >= 30;
  const h = habit(), due = dueNotes(5).length, W = weak(), strategic = W.find(w => w.k === 'plan').w > 1, vague = strategic && W[0].k === 'plan';
  const P = (theme, k = n) => ({k: 'puzzle', theme, n: k, did: 0}), G = d => ({k: 'game', elo: opponent(elo, d), n: 1, did: 0}), M = k => ({k: 'mine', n: k, did: 0}), D = id => ({k: 'drill', id, n: 1, did: 0}), O = {k: 'opera', n: 1, did: 0};
  const T = k => ({k: 'trip', n: k, did: S.chapter}), left = newcomer() ? 7 - S.chapter : 0;
  const drills = DRILL_ORDER(elo).sort((x, y) => (S.drills?.[x]?.ok || 0) - (S.drills?.[y]?.ok || 0)), watched = S.drills?.opera?.ok > 0;
  const calm = (strategic || elo >= 1000) && !watched ? O : P(c);
  // 같은 전술은 한 주기에 세 번까지만 나온다
  const days = left ? [
    [T(S.chapter + Math.min(4, left))],
    [left > 4 ? T(7) : D(drills[0]), left <= 4 && two && P(a, half)],
    [G(-50), two && P(a, half)],
    [left > 4 ? D(drills[0]) : D(drills[1]), P(b, half)],
    [P(a), two && G(0)],
    [left > 4 ? D(drills[1]) : P(c), two && P(c, half)],
    [G(50), long && P(b, half)],
  ] : [
    [due ? M(due) : P(a), due ? P(a, half) : two && P(b, half)],
    [G(-50), long && P(c, half)],
    [P(b), two && D(drills[0])],
    [M(3), two && P(c, half)], // 두 번째 연습의 대국에서 놓친 장면
    [calm, two && G(0)],
    [D(drills[1]), two && P(b, half)],
    [G(50), P(a, half)],
  ];
  if (vague && !left && calm === O) [days[2][0], days[4][0]] = [days[4][0], days[2][0]]; // 가장 큰 약점이면 앞으로 당긴다
  const often = k => W.filter(w => practice(w.k) === k).reduce((s, w) => s + w.n, 0) >= 3;
  const why = [basis({elo, goal, minutes})];
  if (left) why.push(ko`먼저 한칸이와 걸으며 규칙을 익히고, 바로 이어서 한 판을 둬요.`);
  if (strategic && !watched) why.push(ko`당장 잡을 것이 없는 장면에서 더 좋은 자리를 ${vague ? ko`가장 많이` : ko`자주`} 놓쳤어요. 그래서 명경기에서 계획을 읽는 연습을 ${vague && !left ? ko`앞쪽에 ` : ''}넣었어요.`);
  if (seen.length) why.push(ko`지난 기록에 ${josa(seen.map((k, i) => i < seen.length - 1 ? josa(themeName(k), '과', '와') : themeName(k)).join(en() ? ' and ' : ' '), '이', '가')} ${seen.every(often) ? ko`자주 나와서` : ko`적혀 있어서`} ${vague ? ko`퍼즐은 그것부터` : ko`먼저`} 넣었어요.${few ? ko` 아직 기록이 적으니 몇 판 더 두고 다시 짜면 나에게 더 맞아요.` : ''}`);
  else why.push(ko`${few ? ko`아직 기록이 적어서` : ko`기록에 눈에 띄게 되풀이된 전술이 없어서`} ${left ? ko`전술은 ` : ''}이 Elo에서 먼저 익히면 좋은 ${josa(themeName(a), '과', '와')} ${themeName(b)}부터 시작해요.`);
  why.push(ko`앞선 판을 끝까지 이기도록 기초 마무리도 사이에 넣었어요.`);
  if (h) why.push(ko`${headline(h)}. 둘 때마다 이렇게 한 번 물어보세요. ${HABIT[h.k].ask}`);
  S.plan = {t: Date.now(), lang: lang(), elo, goal, minutes, focus: [a, b, c], why, days: days.map(d => d.filter(Boolean)), coach: ''}; S.planNo++; save(); return S.plan;
}

export const doneTask = t => t.did >= t.n, doneDay = d => d.every(doneTask);
export const today = () => S.plan ? S.plan.days.findIndex(d => !doneDay(d)) : -1;
const TEXT = {
  puzzle: t => ko`${themeName(t.theme)} 퍼즐 ${t.n}개`,
  mine: () => ko`내가 놓친 장면 다시 풀기`,
  opera: () => ko`오페라 게임에서 계획 읽기`,
  trip: t => t.n >= 7 ? ko`규칙 배우기, 마지막 장까지` : ko`규칙 배우기, ${t.n}장까지`,
  game: t => ko`Elo ${t.elo} 상대와 한 판`,
  drill: t => ko`기초 마무리: ${drillName(t.id)}`,
};
export const taskText = t => TEXT[t.k]?.(t) || ko`연습`;
export const taskLeft = t => t.n > 1 && t.did && !doneTask(t) && !['trip', 'mine'].includes(t.k) ? ko`${t.did}개 했어요` : '';
export const planLines = () => S.plan.days.map(d => d.map(taskText).join(', '));

/* 연습할 때마다 불러서 플랜에 표시한다. 끝난 과제를 돌려준다.
   대국, 기초 마무리, 명경기는 뒤에 있는 것을 먼저 했어도 한 것으로 친다 */
const near = t => t.k !== 'game' || Math.abs(t.elo - (S.game?.elo ?? t.elo)) <= 100;
export function track(k, test = () => true, upTo) {
  const now = today(); if (now < 0) return null;
  const fits = t => t.k === k && !doneTask(t) && test(t), early = ['game', 'drill', 'opera'].includes(k);
  const i = S.plan.days.findIndex((d, i) => i === now ? d.some(fits) : early && i > now && d.some(t => fits(t) && near(t))); if (i < 0) return null;
  const t = S.plan.days[i].find(t => fits(t) && (i === now || near(t)));
  t.did = Math.min(t.n, upTo ?? t.did + 1);
  // 오늘 볼 장면이 더 없으면 그만큼만 하고 마친다
  if (k === 'mine' && !dueNotes(5).length) t.did = t.n;
  save(); return doneTask(t) ? {task: t, day: i === now && doneDay(S.plan.days[i]), all: today() < 0} : null;
}
/* 지금 할 차례인 과제 */
export const nextTask = () => { const i = today(); return i < 0 ? null : S.plan.days[i].find(t => !doneTask(t)); };
/* 할 것이 없는 과제를 마친 것으로 둔다 */
export const settle = k => track(k, () => true, 1e3);
/* 규칙을 이미 아는 사람. 남은 여정 과제를 치운다 */
export function skipRules() {
  S.rules = true;
  // 아직 아무것도 하지 않은 플랜이면 여정이 빠진 자리를 채워 새로 짠다
  if (S.plan && S.plan.days.flat().every(t => t.k === 'trip' || !t.did)) makePlan();
  else if (S.plan) S.plan.days = S.plan.days.map(d => d.filter(t => t.k !== 'trip' || doneTask(t))).filter(d => d.length);
  save();
}
