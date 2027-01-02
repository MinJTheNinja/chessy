import {Chess} from '../../vendor/chess.js';
import {el, add, h, p, act, icon, img} from '../ui.js';
import {S, save} from '../state.js';
import {mini} from '../board.js';
import {ruler} from '../ruler.js';
import {setElo, dueNotes, phrase, moveName} from '../notes.js';
import {ko, en} from '../lang.js';
import {mv} from '../tactics.js';
import {insight, scenes, when} from '../insight.js';
import {habit, headline, trend, HABIT} from '../habits.js';
import {send} from '../analytics.js';
import {today, taskText, doneDay, makePlan, nextTask} from '../plan.js';
import {THEMES, srcName, doing, josa, practice, themeName} from '../words.js';
import {at} from '../story.js';
import {TRIP, LAST} from '../course.js';
import {face} from '../talk.js';
import {drill} from '../endings.js';
import {host} from '../voice.js';
import {grab} from '../grab.js';
import {start} from './plan.js';
import {gameList} from './notes.js';

const NTH = [ko`첫`, ko`두`, ko`세`, ko`네`, ko`다섯`, ko`여섯`, ko`일곱`];
// 첫 화면의 예시. 1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 다음 자리다. 숫자와 수순은 Stockfish 19 Lite를 깊이 22(나이트로 폰을 잡는 수는 20)까지 돌려 나온 값 그대로다
const TRAP = 'r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', SPRUNG = 'r1b1kbnr/pppp1ppp/8/4N1q1/2BnP3/8/PPPP1PPP/RNBQK2R w KQkq - 1 5';
const LINES = [['+1.13', '4. Nxd4 exd4 5. O-O Nf6 6. Re1 d6 7. c3 Be7 8. cxd4 d5 9. exd5 Nxd5 10. Qh5 c6 11. Nc3 O-O 12. Nxd5 cxd5 13. Bxd5 Bf6'], ['+1.10', '4. O-O Nxf3+ 5. Qxf3 Qf6 6. Qg3 d6 7. Nc3 c6 8. d4 exd4 9. Ne2 Be7 10. Rd1 Nh6 11. Nxd4 Qg6 12. f3 Qxg3 13. hxg3 O-O'], ['+0.75', '4. Nc3 c6 5. O-O Nxf3+ 6. Qxf3 Nf6 7. d4 d6 8. dxe5 dxe5 9. Qg3 Qc7 10. a4 Nh5 11. Qg5 Nf6 12. Be2 h6 13. Qg3 g5'], ['-0.83', '4. Nxe5 Qg5 5. Bxf7+ Kd8 6. O-O Qxe5 7. d3 Nh6 8. Bd5 c6 9. c3 Nf3+ 10. Qxf3 Bd6 11. Qg3 Qxg3 12. fxg3 cxd5 13. exd5 Ng4']];
const says = t => el('span', {className: 'name', textContent: t}), bubble = (name, text, by) => el('div', {className: 'bub ' + by}, says(name), p(text));
const main = (t, f) => el('button', {type: 'button', className: 'main', textContent: t, onclick: f});

/* 아직 아무것도 하지 않은 사람. 이때는 질문 하나만 보여 준다 */
export const fresh = () => !S.me.known && !S.plan && !S.games.length && !S.game && !S.chapter;

/* 이미 쓰던 사람도 로고를 누르면 소개를 다시 볼 수 있다(/hello). 여기서 시작을 눌러도 Elo와 플랜은 그대로 둔다 */
export const hello = app => welcome(app);

let asking = false; // Elo를 고르는 두 번째 물음
export const askElo = app => { asking = true; app.go('home'); };
function welcome(app) {
  const box = el('div', {className: 'hero-in'}), hero = el('section', {className: 'hero welcome'}, box);
  const begin = elo => { setElo(elo); makePlan(); };
  if (asking) {
    let v = 1000; asking = false;
    box.append(h(1, ko`지금 Elo를 알려 주세요`), p(ko`Chess.com이나 Lichess 점수를 그대로 골라도 돼요. 두면서 조금씩 맞춰져요.`), ruler({min: 400, max: 2400, value: v, label: ko`지금 내 Elo`, onchange: x => v = x}),
      main(ko`시작하기`, () => { begin(v); app.go('home'); }), act(ko`둔 대국 가져오기`, () => app.go('bring'), 'import', 'quiet'), act(ko`다시 고를게요`, () => app.render(), 'prev', 'quiet'));
    return [hero];
  }
  // 첫 그림: 엔진이 고른 수(d8 룩, 체크메이트)를 사람이 묻고 한칸이가 풀어 준다. 그림 속 국면은 6k1/pb3ppp/8/r7/8/8/PP3PPP/3R2K1
  hero.append(el('div', {className: 'hero-pic', aria: {role: 'group', label: ko`예시. 엔진이 고른 수를 한칸이에게 물어보는 모습`}}, bubble(ko`나`, ko`엔진은 왜 룩을 끝까지 보내래요?`, 'by-me'), bubble(ko`한칸이`, ko`킹 앞을 자기 폰들이 막고 있죠? 끝줄에서 체크하면 킹이 나갈 칸이 없어요.`, 'by-han')));
  const isNew = fresh();
  const trip = () => { if (isNew) begin(450); app.go('trip'); }, now = () => { if (!isNew) return app.go('play'); S.setup = {...S.setup, elo: 600}; save(); app.go('play', 'now'); }, bring = () => app.go('bring');
  const way = (t, who, pic, f) => el('li', {}, el('button', {type: 'button', onclick: f}, el('span', {className: 'tile'}, img(pic)), el('span', {className: 'say'}, el('b', {textContent: t}), el('span', {textContent: who})), icon('next')));
  const good = (t, more) => el('li', {}, h(3, t), p(more));
  box.append(h(1, ko`두는 이유까지 배우는 체스`), p(ko`AI\u00a0엔진이 고른 수가 왜 좋은지, 내가 둔 이유를 듣고 내 눈높이에 맞춰 설명해 줘요.`), el('div', {className: 'first'}, main(ko`1분만 둬 보기`, () => app.go('try')), act(ko`바로 한 판 두기`, now, 'play', 'quiet'), act(ko`체스가 처음이에요`, trip, 'next', 'quiet')));
  return [hero,
    // 엔진만 볼 때: 답은 있는데 이유가 없다
    el('section', {className: 'wide alone'}, h(2, ko`엔진은 답을 알려 줘요. 이유는 빼고요.`),
      el('figure', {className: 'alone-fig', aria: {label: ko`예시. 체스 엔진 분석 화면을 보며 이해하지 못하는 모습`}},
        el('div', {className: 'eng'}, el('i', {className: 'eng-bar', aria: {hidden: true}}, el('u')), mini(TRAP, ['f3d4']),
          el('div', {className: 'eng-out', lang: 'en'}, el('p', {className: 'eng-top'}, el('b', {textContent: '+1.13'}), el('span', {textContent: 'Stockfish 19 Lite'}), el('span', {textContent: 'depth 22'})),
            el('ol', {}, LINES.map(([v, l]) => el('li', {}, el('b', {textContent: v}), el('span', {textContent: l})))))),
        bubble(ko`나`, ko`+1.13이면 얼마나 좋은 거예요?`, 'by-me ask-1'), bubble(ko`나`, ko`이 줄은 어떻게 읽어요?`, 'by-me ask-2'), bubble(ko`나`, ko`e5 폰이 공짜인데 왜 안 잡아요?`, 'by-me ask-3'))),
    // 같은 자리를 한칸이와 볼 때
    el('section', {className: 'wide show'}, el('div', {className: 'show-row'}, mini(SPRUNG, ['g5e5', 'g5g2'], ['e5', 'g2']),
      el('div', {}, h(2, ko`한칸이는 내 생각에서 시작해요`),
        el('div', {className: 'sample'}, el('div', {className: 'c-line'}, face('han'), says(ko`한칸이`), p(ko`나이트로 e5 폰을 잡고 싶었던 이유가 뭐예요?`)), el('div', {className: 'u-line'}, says(ko`나`), p(ko`지키는 기물이 없어서 공짜 같았어요.`)), el('div', {className: 'c-line'}, face('han'), says(ko`한칸이`), p(ko`지키는 기물이 없다는 건 잘 봤어요! 그런데 퀸이 g5로 나오면 두 곳을 한꺼번에 노려요. 내 나이트, 그리고 또 어디일까요?`))),
        act(ko`내가 둔 대국으로 물어보기`, bring, 'next')))),
    el('section', {className: 'wide merits'}, h(2, ko`답보다 생각이 남도록 만들었어요`),
      el('ul', {}, good(ko`먼저 물어봐요`, ko`왜 그렇게 뒀는지 듣고, 맞게 본 것부터 짚어 줘요.`), good(ko`부를 때만 말해요`, ko`두는 동안에는 조용히 있어요. 언제 끼어들지는 내가 정해요.`), good(ko`내 실수로 연습해요`, ko`놓친 장면을 모아 뒀다가, 잊을 때쯤 다시 둬 보게 해요.`))),
    el('section', {className: 'wide pick-start'}, h(2, ko`어디서부터 시작할까요?`),
      el('ul', {className: 'places'}, way(ko`기물 움직이는 법부터 배우기`, ko`체스가 처음이라면`, 'wp', trip), way(ko`한 판 두면서 실력 맞추기`, ko`규칙은 안다면`, 'wn', now), way(ko`내 대국 가져와서 물어보기`, ko`이미 자주 둔다면`, 'wq', bring)))];
}

/* 할 일 하나를 판과 한 문장으로 보여 준다 */
const LOOK = {
  puzzle: t => [THEMES[t.theme].ex, THEMES[t.theme].what],
  mine: () => [dueNotes(5)[0]?.fen, ko`대국에서 놓친 장면이에요. 이번에는 더 좋은 수를 찾아봐요.`],
  drill: t => [drill(t.id)?.fens[0], drill(t.id)?.what],
  opera: () => [at(30).fen, ko`1858년 파리의 명경기를 따라 두며 계획을 읽어요.`],
  trip: () => [null, ko`${Math.min(S.chapter, LAST - 1) + 1}장. ${TRIP[Math.min(S.chapter, LAST - 1)].h}. 이야기를 듣고, 움직여 보고, 확인 문제를 풀어요.`],
  game: () => [null, ko`두면서 생각을 말해 보세요. 코치는 조용히 있다가, 부르면 답해요.`],
};
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const whole = f => !f ? START : f.includes(' ') ? f : f + ' w - - 0 1';

/* 판마다 점 하나. 채운 점이 그 습관이 나온 판이고, 오른쪽이 최근이다 */
export const dots = H => el('span', {className: 'pips', aria: {role: 'img', label: ko`${H.of}판 중 ${H.n}판`}}, H.dots.map(x => el('i', {className: x ? '' : 'o'})));
let told = false; // 습관을 보여 준 것은 한 번만 센다

/* 이야기의 중심: 지금 다시 볼 장면 하나. 아래 작은 판을 누르면 바꿔 볼 수 있다 */
function spotlight(app, {due, list}, task, H) {
  const board = el('div', {className: 'spot-board'}), says = el('div', {className: 'spot-in'}), row = el('div', {className: 'thumbs', aria: {role: 'group', label: ko`다른 장면 고르기`}});
  const black = n => n.fen.split(' ')[1] === 'b';
  // 되풀이된 습관이 있으면 그것이 제목이 되고, 그 습관이 나온 장면들이 아래에 온다
  if (H && !told) { told = true; send('habit_seen', {habit: H.k, games: H.of, times: H.n, trend: H.trend}); }
  const lesson = H && [el('p', {className: 'spot-top', textContent: ko`내 생각 습관`}), h(1, headline(H)), el('p', {className: 'habit-row'}, dots(H), trend(H) && el('span', {textContent: trend(H)})), el('p', {className: 'habit-ask'}, el('span', {textContent: ko`다음 판에서는 두기 전에`}), el('q', {textContent: HABIT[H.k].ask}))];
  const show = i => {
    const n = list[i], kind = ['퍼즐', '오페라 게임'].includes(n.src) ? srcName(n.src) : en() ? 'Game' : '대국', from = n.src === '가져온 대국' ? srcName(n.src) : en() ? `${kind}, ${when(n.t)}` : `${when(n.t)} ${kind}`;
    board.replaceChildren(mini(n.fen, [n.u], [], black(n)));
    const then = `${from}${en() ? ':' : ','} ${josa(doing(new Chess(n.fen).move(mv(n.u))), '이었어요', '였어요')}.${n.why ? ' ' + ko`그때 이유는 “${n.why}”` : ''}`;
    if (H) says.replaceChildren(...lesson, p(then, 'habit-scene'), main(ko`이 장면 다시 둬 보기`, () => { send('habit_drill', {habit: H.k}); app.go('puzzle', n); }), act(ko`코치와 이야기하기`, () => app.go('moment', n), 'talk', 'quiet'));
    else says.replaceChildren(el('p', {className: 'spot-top', textContent: i < due ? ko`다시 볼 때가 된 장면 ${due}개` : ko`내가 놓친 장면`}), h(1, n.why ? `“${n.why}”` : `${phrase(n).replace(/\.$/, '')}`),
      p(`${from}${en() ? ':' : ','} ${josa(doing(new Chess(n.fen).move(mv(n.u))), '이었어요', '였어요')}.${n.why ? ` ${phrase(n).replace(/\.$/, '')}.` : ''}`),
      main(ko`여기서 다시 둬 보기`, () => task && !i ? start(app, task) : app.go('puzzle', n)), act(ko`코치와 이야기하기`, () => app.go('moment', n), 'talk', 'quiet'));
    [...row.children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  };
  row.append(...list.map((n, i) => el('button', {type: 'button', aria: {label: `${moveName(n)}${n.why ? `, ${n.why}` : ''}`}, onclick: () => show(i)}, mini(n.fen, [n.u], [], black(n))))); row.hidden = list.length < 2; show(0);
  return el('section', {className: 'spot' + (H ? ' habit' : '')}, el('div', {className: 'spot-row'}, board, el('div', {className: 'spot-side'}, says, row)));
}

/* 놓친 장면이 없을 때는 다음 연습이 그 자리에 온다 */
function lead(app, t) {
  const [fen, what] = LOOK[t.k](t), trip = t.k === 'trip';
  const look = trip ? el('div', {className: 'spot-board waits'}, el('p', {className: 'bubble', textContent: S.chapter ? ko`기다리고 있었어요! 이어서 걸어요.` : ko`안녕하세요! 저랑 이야기하면서 배워요.`}), img('coach0')) : el('div', {className: 'spot-board'}, mini(whole(fen)));
  return el('section', {className: 'spot'}, el('div', {className: 'spot-row'}, look, el('div', {className: 'spot-side'}, el('div', {className: 'spot-in'}, el('p', {className: 'spot-top', textContent: ko`${NTH[today()]} 번째 연습`}), h(1, taskText(t)), p(what), main(t.did ? ko`이어서 하기` : ko`시작하기`, () => start(app, t))))));
}

/* 아직 둔 판이 없는 사람에게는 다른 곳에서 둔 대국을 불러오는 것이 첫 자리에 온다. 미리보기에는 서버가 없어서 단추만 둔다 */
const FREE = () => ko`공개된 기보만 읽어요. 비밀번호는 필요 없어요.`;
const fetcher = app => host.server ? main(ko`내 대국 가져오기`, () => app.go('bring')) : grab(app);
function ask(app) {
  return el('section', {className: 'spot asks'}, el('div', {className: 'spot-row'}, el('div', {className: 'spot-board'}, mini(TRAP, ['f3e5'], ['e5']), bubble(ko`나`, ko`e5 폰이 공짜인데 왜 안 잡아요?`, 'by-me')),
    el('div', {className: 'spot-side'}, el('div', {className: 'spot-in'}, h(1, ko`내가 둔 대국에서 이해\u00a0안\u00a0되는 수를 물어보세요`), p(ko`Chess.com이나 Lichess에서 둔 판을 불러와 한칸이와 이야기해요.`), fetcher(app), p(FREE(), 'free')))));
}
const strip = app => el('section', {className: 'bring-in'}, el('div', {}, h(2, ko`다른 곳에서 둔 대국도 물어보세요`), p(FREE(), 'soft')), fetcher(app));

/* 한눈에 보는 숫자 셋: 내 Elo, 자주 놓치는 것, 이해한 장면 */
function glance(app) {
  const H = S.me.hist.slice(-40).map(x => Math.round(+x.e) || 0), {shown} = insight(), top = shown.filter(w => w.n).sort((a, b) => b.n - a.n).slice(0, 3), most = Math.max(1, ...top.map(w => w.n)), L = S.notes.filter(n => n.theme && n.u !== n.best), got = L.filter(n => n.got || n.done).length;
  const elo = el('button', {type: 'button', className: 'g-elo', onclick: () => app.go('plan'), aria: {label: ko`내 Elo ${S.me.elo}, 목표 ${S.me.goal || S.me.elo + 200}. 목표 바꾸기`}}, el('small', {textContent: ko`내 Elo`}), el('b', {textContent: S.me.elo}), el('span', {textContent: ko`목표 ${S.me.goal || S.me.elo + 200}`}));
  if (H.length > 2) { const lo = Math.min(...H) - 20, hi = Math.max(...H) + 20, s = el('i', {className: 'level-line'}); s.innerHTML = `<svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><path d="M${H.map((e, i) => `${(i / (H.length - 1) * 300).toFixed(1)} ${(56 - (e - lo) / (hi - lo) * 52).toFixed(1)}`).join('L')}"/></svg>`; elo.append(s); }
  return el('section', {className: 'glance'}, S.me.elo && elo,
    !top.length && !L.length && el('p', {className: 'g-wait', textContent: ko`대국을 두면 자주 놓치는 것과 이해한 장면이 여기에 쌓여요.`}),
    top.length > 0 && el('div', {className: 'g-weak'}, el('small', {textContent: ko`자주 놓치는 것`}), el('ul', {}, top.map(w => { const k = practice(w.k); return el('li', {}, el('button', {type: 'button', disabled: !k, onclick: () => app.go('puzzle', k), aria: {label: ko`${themeName(w.k)} ${w.n}번${k ? ko`. 퍼즐 풀기` : ''}`}}, el('span', {textContent: themeName(w.k)}), el('i', {}, el('u', {style: `width:${w.n / most * 100}%`})), el('b', {textContent: ko`${w.n}번`}))); }))),
    L.length > 0 && el('button', {type: 'button', className: 'g-got', onclick: () => app.go('notes'), aria: {label: ko`놓친 장면 ${L.length}개 가운데 ${got}개를 이해했어요. 모든 기록 보기`}}, el('small', {textContent: ko`이해한 장면`}), el('b', {}, String(got), el('span', {textContent: ` / ${L.length}`})), el('i', {className: 'g-dots'}, L.slice(0, 40).sort((a, b) => Boolean(b.got || b.done) - Boolean(a.got || a.done)).map(n => el('u', {className: n.got || n.done ? 'on' : ''})))));
}

export default app => {
  if (fresh()) return welcome(app);
  const playing = S.game && !S.game.closed && S.game.mv.length > 0, page = el('div', {className: 'wide mine'});
  if (!S.plan && !S.me.known && S.game) { // 첫 대국을 두다 만 사람
    return [el('section', {className: 'spot'}, el('div', {className: 'spot-row'}, el('div', {className: 'spot-board'}, mini(START)), el('div', {className: 'spot-side'}, el('div', {className: 'spot-in'}, h(1, ko`첫 대국을 두던 중이에요`), p(ko`이 한 판이 끝나면 실력에 맞춰 연습을 짜 줄게요.`), main(ko`이어서 두기`, () => app.go('play'))))))];
  }
  // 계정에 이미 있는 플랜을 덮지 않게, 로그인 확인이 끝난 뒤에 짠다
  if (!S.plan && app.known !== 'wait') makePlan();
  const t = S.plan && nextTask(), V = scenes(), focus = t?.k !== 'trip' && V.list.length > 0, {title, text} = insight();
  const H = t?.k === 'trip' ? null : habit(), own = H && {due: 0, list: H.scenes.filter(n => n.u !== n.best).slice(0, 6)}, led = own?.list.length > 0;
  const mine = !led && focus && t?.k === 'mine' && V.due > 0; // 다음 연습이 바로 이 장면들이면 따로 한 번 더 적지 않는다
  const first = t && t.k !== 'trip' && !focus && !S.games.length && !today() && !t.did; // 규칙은 알지만 아직 아무 판도 없다
  const hero = first ? ask(app) : led ? spotlight(app, own, null, H) : focus ? spotlight(app, V, mine && t) : t ? lead(app, t) : null;
  if (playing) page.append(act(ko`두던 판 이어서 두기`, () => app.go('play'), 'play'));
  const asked = !first && t?.k !== 'trip' && !S.games.some(g => g.from); if (asked) page.append(strip(app));
  if (S.notes.length || S.games.length) add(page, h(2, title), text && p(text, 'soft'));
  page.append(glance(app));
  if (S.plan && (first || focus || !t) && !mine) { // 다음 연습 한 줄
    const D = S.plan.days, i = today();
    page.append(el('section', {className: 'after'}, el('div', {}, h(2, first ? ko`연습부터 해도 좋아요` : t ? ko`이어서 할 연습` : ko`일곱 번의 연습을 모두 마쳤어요`), t && p(taskText(t)), el('button', {type: 'button', className: 'steps', onclick: () => app.go('plan'), aria: {label: t ? ko`일곱 번 중 ${i + 1}번째. 모두 보기` : ko`연습 모두 보기`}}, D.map((d, j) => el('i', {className: doneDay(d) ? 'did' : j === i ? 'now' : ''})))),
      t ? main(t.did ? ko`이어서 하기` : ko`시작하기`, () => start(app, t)) : main(ko`다음 연습 짜기`, () => { makePlan(); app.render(); scrollTo(0, 0); })));
  }
  if (S.games.length || t?.k === 'trip') page.append(el('section', {className: 'recent'}, el('div', {className: 'head'}, h(2, S.games.length ? ko`최근에 둔 대국` : ko`대국을 가져오면 더 잘 보여요`), !asked && act(ko`대국 가져오기`, () => app.go('bring'), 'import', 'quiet')), S.games.length ? gameList(app, S.games.slice(0, 5)) : p(ko`Chess.com이나 Lichess에서 둔 대국을 가져와, 이해 안 되는 수를 물어볼 수 있어요.`, 'soft')));
  page.append(el('div', {className: 'line'}, (S.notes.length > 0 || S.games.length > 5) && act(ko`모든 기록 보기`, () => app.go('notes'), 'notes', 'quiet'), !first && (!focus || mine) && t && act(ko`일곱 번의 연습 모두 보기`, () => app.go('plan'), 'plan', 'quiet')));
  return [hero, page].filter(Boolean);
};
