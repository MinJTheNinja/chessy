import {el, h, p, act, icon, img} from '../ui.js';
import {S, save} from '../state.js';
import {mini} from '../board.js';
import {ruler} from '../ruler.js';
import {setElo, dueNotes} from '../notes.js';
import {today, taskText, taskLeft, doneDay, makePlan, nextTask} from '../plan.js';
import {THEMES} from '../words.js';
import {at} from '../story.js';
import {TRIP, LAST} from '../course.js';
import {face} from '../talk.js';
import {drill} from '../endings.js';
import {start} from './plan.js';

const NTH = ['첫', '두', '세', '네', '다섯', '여섯', '일곱'];
const SHOW = 'r3kbnr/ppp2ppp/2n5/1N1q4/3P4/5N2/PPP2PPP/R1BQK2R w KQkq - 0 1'; // 나이트가 c7로 뛰면 킹과 룩을 함께 노린다
const main = (t, f) => el('button', {type: 'button', className: 'main', textContent: t, onclick: f});

/* 아직 아무것도 하지 않은 사람. 이때는 질문 하나만 보여 준다 */
export const fresh = () => !S.me.known && !S.plan && !S.games.length && !S.game && !S.chapter;

let asking = false; // Elo를 고르는 두 번째 물음
export const askElo = app => { asking = true; app.go('home'); };
function welcome(app) {
  const box = el('div', {className: 'hero-in'}), hero = el('section', {className: 'hero welcome'}, box);
  const begin = elo => { setElo(elo); makePlan(); };
  if (asking) {
    let v = 1000; asking = false;
    box.append(h(1, '지금 Elo를 알려 주세요'), p('Chess.com이나 Lichess 점수를 그대로 골라도 돼요. 두면서 조금씩 맞춰져요.'), ruler({min: 400, max: 2400, value: v, label: '지금 내 Elo', onchange: x => v = x}),
      main('시작하기', () => { begin(v); app.go('home'); }), act('둔 대국 가져오기', () => app.go('bring'), 'import', 'quiet'), act('다시 고를게요', () => app.render(), 'prev', 'quiet'));
    return [hero];
  }
  const way = (t, more, f) => el('li', {}, el('button', {type: 'button', onclick: f}, el('b', {textContent: t}), el('span', {textContent: more}), icon('next')));
  box.append(h(1, '두는 이유까지 배우는 체스'), p('엔진의 답이 이해되지 않을 때, 내 생각을 말하면 AI\u00a0코치가 어디서 갈라졌는지 같이 찾아 줘요.'), h(2, '체스를 얼마나 둬 봤어요?'),
    el('ul', {className: 'rows ways-in'},
      way('처음이에요', '한칸이와 이야기하며 기물부터 배워요', () => { begin(450); app.go('trip'); }),
      way('규칙은 알아요', '한 판 두면서 실력을 맞춰요', () => { S.setup = {...S.setup, elo: 600}; save(); app.go('play', 'now'); }),
      way('자주 둬요', '내가 둔 대국을 가져와 이해 안 되는 수를 물어봐요', () => app.go('bring'))));
  return [hero, el('section', {className: 'wide show'}, el('div', {className: 'show-row'}, mini(SHOW, ['b5c7'], ['b5']),
    el('div', {}, h(2, '이렇게 배워요'), p('예시 대화예요.', 'small'),
      el('div', {className: 'sample'}, el('div', {className: 'u-line'}, p('킹을 안전하게 하려고 캐슬링했어요.')), el('div', {className: 'c-line'}, face('han'), p('킹을 먼저 챙긴 건 좋은 습관이에요. 그런데 나이트가 c7로 뛰면 체크예요. 그때 나이트가 또 무엇을 노리고 있나요?'))),
      p('이 장면은 며칠 뒤 내 퍼즐로 다시 나와요.'))))];
}

/* 할 일 하나를 판과 한 문장으로 보여 준다 */
const LOOK = {
  puzzle: t => [THEMES[t.theme].ex, THEMES[t.theme].what],
  mine: () => [dueNotes(5)[0]?.fen, '대국에서 놓친 장면이에요. 이번에는 더 좋은 수를 찾아봐요.'],
  drill: t => [drill(t.id)?.fens[0], drill(t.id)?.what],
  opera: () => [at(30).fen, '1858년 파리의 명경기를 따라 두며 계획을 읽어요.'],
  trip: () => [null, `${Math.min(S.chapter, LAST - 1) + 1}장. ${TRIP[Math.min(S.chapter, LAST - 1)].h}. 이야기를 듣고, 움직여 보고, 확인 문제를 풀어요.`],
  game: () => [null, '두면서 생각을 말해 보세요. 코치는 조용히 있다가, 부르면 답해요.'],
};
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const whole = f => !f ? START : f.includes(' ') ? f : f + ' w - - 0 1';

export default app => {
  if (fresh()) return welcome(app);
  const page = el('div', {className: 'wide today'}), text = el('div', {className: 'today-in'});
  const show = fen => page.append(el('div', {className: 'today-board'}, mini(whole(fen))), text);
  const playing = S.game && !S.game.closed && S.game.mv.length > 0, go = act('두던 판 이어서 두기', () => app.go('play'), 'play', 'quiet');
  if (!S.plan && !S.me.known && S.game) { // 첫 대국을 두다 만 사람
    show(null); text.append(h(1, '첫 대국을 두던 중이에요'), p('이 한 판이 끝나면 실력에 맞춰 연습을 짜 줄게요.'), main('이어서 두기', () => app.go('play'))); return [page];
  }
  if (!S.plan) {
    // 계정에 이미 있는 플랜을 덮지 않게, 로그인 확인이 끝난 뒤에 짠다
    if (app.known === 'wait') { page.append(text); text.append(h(1, '오늘의 연습'), p('기록을 확인하고 있어요.')); return [page]; }
    makePlan();
  }
  const i = today(), t = nextTask();
  if (!t) {
    show(null); text.append(h(1, '일곱 번의 연습을 모두 마쳤어요'), p('그동안 쌓인 기록을 다시 읽고 다음 연습을 짜 줄게요.'), main('다음 연습 짜기', () => { makePlan(); app.render(); scrollTo(0, 0); }), playing && go); return [page];
  }
  const D = S.plan.days, [fen, what] = LOOK[t.k](t), rest = D[i].filter(x => x !== t && x.did < x.n), left = taskLeft(t);
  // 규칙을 배우는 날에는 판 대신 한칸이가 기다린다
  if (t.k === 'trip') page.append(el('div', {className: 'today-board waits'}, el('p', {className: 'bubble', textContent: S.chapter ? '기다리고 있었어요! 이어서 걸어요.' : '안녕하세요! 저랑 이야기하면서 배워요.'}), img('coach0')), text); else show(fen);
  text.append(el('p', {className: 'step'}, el('span', {textContent: `${NTH[i]} 번째 연습`}), el('span', {className: 'steps', aria: {role: 'img', label: `일곱 번 중 ${i + 1}번째`}}, D.map((d, j) => el('i', {className: doneDay(d) ? 'did' : j === i ? 'now' : ''})))),
    h(1, taskText(t)), p(what), main(t.did ? '이어서 하기' : '시작하기', () => start(app, t)));
  const after = [left, rest.length && `이어서 ${rest.map(taskText).join(', ')}`].filter(Boolean).join('. '); if (after) text.append(p(after, 'small'));
  if (playing && t.k !== 'game') text.append(go);
  if (t.k !== 'trip') text.append(act('다른 곳에서 둔 대국 이야기하기', () => app.go('bring'), 'import', 'quiet'));
  text.append(act('일곱 번의 연습 모두 보기', () => app.go('plan'), 'plan', 'quiet'));
  return [page];
};
