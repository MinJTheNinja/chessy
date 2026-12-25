import {el, h, p, act, icon, choice} from '../ui.js';
import {S, save} from '../state.js';
import {journey} from '../ruler.js';
import {setElo, record} from '../notes.js';
import {makePlan, today, taskText, taskLeft, doneTask, doneDay, planLines} from '../plan.js';
import {caps, host} from '../voice.js';

export function start(app, t) {
  if (t.k === 'game') { S.setup = {...S.setup, elo: t.elo, ask: t.ask}; save(); app.go('play', S.game ? null : 'now'); }
  else if (t.k === 'puzzle') app.go('puzzle', t.theme); else if (t.k === 'mine') app.go('puzzle', 'mine'); else app.go(t.k);
}
const ICON = {puzzle: 'puzzle', game: 'play', mine: 'redo', trip: 'learn', opera: 'notes'};

function trend() { // 내 Elo가 걸어온 길
  const H = S.me.hist.slice(-40); if (H.length < 3) return null; const v = H.map(x => x.e), lo = Math.min(...v) - 20, hi = Math.max(...v) + 20, pt = v.map((e, i) => `${(i / (v.length - 1) * 300).toFixed(1)} ${(56 - (e - lo) / (hi - lo) * 52).toFixed(1)}`);
  const d = el('figure', {className: 'trend'}); d.innerHTML = `<svg viewBox="0 0 300 60" preserveAspectRatio="none" role="img" aria-label="내 Elo 변화. 처음 ${v[0]}, 지금 ${v.at(-1)}"><path d="M${pt.join('L')}"/></svg>`; d.append(el('figcaption', {textContent: `처음 ${v[0]}에서 지금 ${v.at(-1)}이에요. 도움 없이 끝낸 대국마다 조금씩 바뀌어요.`})); return d;
}
export default app => {
  if (!S.me.elo) { S.me.elo = 800; S.me.goal = 1000; }
  S.me.goal ||= S.me.elo + 200; let edited = false; const page = el('div', {className: 'wide plan'}), redo = el('div', {className: 'line'});
  const remake = () => { if (!S.me.known || edited) setElo(S.me.elo, true); makePlan(); app.render(); scrollTo(0, 0); };
  const touch = () => { edited = true; save(); redo.replaceChildren(el('button', {type: 'button', className: 'main', textContent: S.plan ? '바뀐 내용으로 다시 짜기' : '학습 플랜 만들기', onclick: remake})); };
  page.append(h(1, S.plan ? '학습 플랜' : '어디에서 어디까지 갈까요?'), p('폰은 지금의 나, 퀸은 목표예요. 끌어서 옮겨 보세요.', 'small'),
    journey({elo: Math.min(S.me.elo, 2300), goal: Math.min(S.me.goal, 2400), onchange: v => { S.me.elo = v.elo; S.me.goal = v.goal; touch(); }}),
    el('p', {className: 'sentence'}, '하루에 ', choice('하루 연습 시간', [[10, '10분'], [20, '20분'], [30, '30분']], S.me.minutes, v => { S.me.minutes = +v; touch(); }), ' 정도 연습할게요.'), redo);
  if (!S.plan) { touch(); edited = false; return [page]; }
  const P = S.plan, now = today(), says = el('div', {className: 'why'}, ...P.why.map(t => p(t))); page.append(says);
  if (P.coach) says.append(p(P.coach, 'coach-said'));
  else if (caps.coach || host.ask) { const b = act('왜 이 순서인지 코치에게 듣기', async () => { b.remove(); const T = app.talk, line = el('p', {className: 'coach-said', textContent: '플랜과 노트를 읽고 있어요.'}), w = el('div', {}, line); says.append(w); const r = await T.stream(line, {kind: 'plan', plan: planLines(), ...record()}); if (r.ok) { P.coach = r.text; save(); } else if (line.isConnected) line.textContent = r.why || '지금은 답을 받지 못했어요. 잠시 뒤 다시 해 주세요.'; }, 'talk'); says.append(b); }
  page.append(el('ol', {className: 'path'}, P.days.map((d, i) => el('li', {className: doneDay(d) ? 'did' : i === now ? 'now' : ''}, el('span', {className: 'dot'}, doneDay(d) ? icon('check') : el('b', {textContent: i + 1})),
    el('div', {}, h(2, i === now ? `${i + 1}번째 연습, 지금 할 차례` : `${i + 1}번째 연습`), d.map(t => i === now && !doneTask(t) ? act(taskText(t), () => start(app, t), ICON[t.k]) : el('p', {className: 'task' + (doneTask(t) ? ' did' : '')}, icon(doneTask(t) ? 'check' : ICON[t.k]), taskText(t))), i === now && d.some(taskLeft) && p(d.filter(taskLeft).map(t => `${taskText(t)} 가운데 ${taskLeft(t)}`).join(', ') + '.', 'small'))))));
  if (now < 0) page.append(h(2, '일곱 번을 모두 마쳤어요'), p('그동안 쌓인 코치 노트로 다음 플랜을 짜면 더 정확해져요.'), el('button', {type: 'button', className: 'main', textContent: '다음 플랜 만들기', onclick: remake}));
  const t = trend(); if (t) page.append(h(2, '내 Elo가 걸어온 길'), t);
  return [page];
};
