import {el, h, p, act, icon, choice} from '../ui.js';
import {S, save} from '../state.js';
import {journey} from '../ruler.js';
import {setElo, record} from '../notes.js';
import {makePlan, today, taskText, taskLeft, doneTask, doneDay, planLines, planWhy, planCoach} from '../plan.js';
import {josa} from '../words.js';
import {caps, host} from '../voice.js';
import {ko, lang} from '../lang.js';

export function start(app, t) {
  if (t.k === 'game') { S.setup = {...S.setup, elo: t.elo}; save(); app.go('play', S.game ? null : 'now'); }
  else if (t.k === 'puzzle') app.go('puzzle', t.theme); else if (t.k === 'mine') app.go('puzzle', 'mine'); else if (t.k === 'drill') app.go('basics', t.id); else app.go(t.k);
}
const NTH = [ko`첫`, ko`두`, ko`세`, ko`네`, ko`다섯`, ko`여섯`, ko`일곱`];
const ICON = {puzzle: 'puzzle', game: 'play', mine: 'redo', trip: 'learn', opera: 'notes', drill: 'learn'};

function trend() { // 내 Elo가 걸어온 길
  const H = S.me.hist.slice(-40); if (H.length < 3) return null; const v = H.map(x => Math.round(+x.e) || 0), lo = Math.min(...v) - 20, hi = Math.max(...v) + 20, pt = v.map((e, i) => `${(i / (v.length - 1) * 300).toFixed(1)} ${(56 - (e - lo) / (hi - lo) * 52).toFixed(1)}`);
  const d = el('figure', {className: 'trend'}); d.innerHTML = ko`<svg viewBox="0 0 300 60" preserveAspectRatio="none" role="img" aria-label="내 Elo 변화. 처음 ${v[0]}, 지금 ${v.at(-1)}"><path d="M${pt.join('L')}"/></svg>`; d.append(el('figcaption', {textContent: ko`처음 ${v[0]}에서 시작해 지금은 ${josa(String(v.at(-1)), '이에요', '예요')}. 도움 없이 끝낸 대국마다 조금씩 바뀌어요.`})); return d;
}
export default app => {
  if (!S.me.elo) { S.me.elo = 800; S.me.goal = 1000; }
  S.me.goal ||= S.me.elo + 200; let edited = false; const page = el('div', {className: 'wide plan'}), redo = el('div', {className: 'line'});
  const remake = () => { if (!S.me.known || edited) setElo(S.me.elo, true); makePlan(); app.go('home'); };
  const touch = () => { edited = true; save(); redo.replaceChildren(el('button', {type: 'button', className: 'main', textContent: S.plan ? ko`바뀐 내용으로 다시 짜기` : ko`연습 만들기`, onclick: remake})); };
  const goal = [journey({elo: Math.min(S.me.elo, 2300), goal: Math.min(S.me.goal, 2400), onchange: v => { S.me.elo = v.elo; S.me.goal = v.goal; touch(); }}),
    el('p', {className: 'sentence'}, ko`하루에 `, choice(ko`하루 연습 시간`, [[10, ko`10분`], [20, ko`20분`], [30, ko`30분`]], S.me.minutes, v => { S.me.minutes = +v; touch(); }), ko` 정도 연습할게요.`), redo];
  const hint = p(ko`폰은 지금의 나, 퀸은 목표예요. 끌어서 옮겨 보세요.`, 'small');
  if (!S.plan) { page.append(h(1, ko`어디에서 어디까지 갈까요?`), hint, ...goal); touch(); edited = false; return [page]; }

  // 플랜이 있으면 오늘 할 연습이 맨 위, 목표를 바꾸는 자는 맨 아래
  const P = S.plan, now = today(), why = el('div', {className: 'why'}, ...planWhy(P).map(x => p(x)));
  if (planCoach(P)) why.append(p(P.coach, 'coach-said'));
  else if (caps.coach || host.ask) { const b = act(ko`왜 이 순서인지 코치에게 듣기`, async () => { b.remove(); const T = app.talk, line = el('p', {className: 'coach-said', textContent: ko`플랜과 노트를 읽고 있어요.`}), w = el('div', {}, line); why.append(w); const r = await T.stream(line, {kind: 'plan', plan: planLines(), ...record()}); if (r.ok) { if (P.lang !== lang()) Object.assign(P, {lang: lang(), why: planWhy(P)}); P.coach = r.text; save(); } else if (line.isConnected) line.textContent = r.why || ko`지금은 답을 받지 못했어요. 잠시 뒤 다시 해 주세요.`; }, 'talk', 'quiet'); why.append(b); }
  const item = t => doneTask(t) ? el('p', {className: 'task did'}, icon('check'), taskText(t)) : act(taskText(t) + (taskLeft(t) ? ko`, 지금까지 ${taskLeft(t)}` : ''), () => start(app, t), ICON[t.k]);
  const day = (d, i) => {
    if (i === now) return el('div', {}, d.map(item));
    return el('p', {className: 'later'}, el('span', {className: 'sr', textContent: ko`${NTH[i]} 번째 연습. `}), doneDay(d) ? ko`${d.map(taskText).join(', ')}. 마쳤어요.` : d.map(taskText).join(', '));
  };
  page.append(h(1, now < 0 ? ko`일곱 번의 연습을 모두 마쳤어요` : ko`일곱 번의 연습`));
  if (now < 0) page.append(p(ko`그동안 쌓인 기록을 다시 읽고 다음 연습을 짜 줄게요.`), el('button', {type: 'button', className: 'main', textContent: ko`다음 플랜 만들기`, onclick: remake}));
  page.append(el('ol', {className: 'path'}, P.days.map((d, i) => el('li', {className: doneDay(d) ? 'did' : i === now ? 'now' : ''}, el('span', {className: 'dot', aria: {hidden: 'true'}}, doneDay(d) ? icon('check') : el('b', {textContent: i + 1})), day(d, i)))), why);
  const t = trend(); if (t) page.append(h(2, ko`내 Elo가 걸어온 길`, 'gap'), t);
  page.append(h(2, ko`목표나 시간을 바꾸고 싶다면`, 'gap'), hint, ...goal);
  return [page];
};
