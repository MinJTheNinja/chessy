import {Chess} from '../../vendor/chess.js';
import {el, add, h, p, act, icon, img} from '../ui.js';
import {S, save} from '../state.js';
import {mini} from '../board.js';
import {ruler} from '../ruler.js';
import {setElo, dueNotes, phrase} from '../notes.js';
import {mv} from '../tactics.js';
import {insight, scenes, when} from '../insight.js';
import {today, taskText, doneDay, makePlan, nextTask} from '../plan.js';
import {THEMES, doing, josa, practice, themeName} from '../words.js';
import {at} from '../story.js';
import {TRIP, LAST} from '../course.js';
import {face} from '../talk.js';
import {drill} from '../endings.js';
import {start} from './plan.js';
import {gameList} from './notes.js';

const NTH = ['첫', '두', '세', '네', '다섯', '여섯', '일곱'];
const SHOW = 'r3kbnr/ppp2ppp/2n5/1N1q4/3P4/5N2/PPP2PPP/R1BQK2R w KQkq - 0 1'; // 나이트가 c7로 뛰면 킹과 룩을 함께 노린다
const says = t => el('span', {className: 'name', textContent: t}), bubble = (name, text, by) => el('div', {className: 'bub ' + by}, says(name), p(text));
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
  // 첫 그림: 엔진이 고른 수(d8 룩, 체크메이트)를 사람이 묻고 한칸이가 풀어 준다. 그림 속 국면은 6k1/pb3ppp/8/r7/8/8/PP3PPP/3R2K1
  hero.append(el('div', {className: 'hero-pic', aria: {role: 'group', label: '예시. 엔진이 고른 수를 한칸이에게 물어보는 모습'}}, bubble('나', '엔진은 왜 룩을 끝까지 보내래요?', 'by-me'), bubble('한칸이', '킹 앞을 자기 폰들이 막고 있죠? 끝줄에서 체크하면 킹이 나갈 칸이 없어요.', 'by-han')));
  box.append(h(1, '두는 이유까지 배우는 체스'), p('AI\u00a0엔진이 고른 수가 왜 좋은지, 내가 둔 이유를 듣고 내 눈높이에 맞춰 설명해 줘요.'), h(2, '체스를 얼마나 둬 봤어요?'),
    el('ul', {className: 'rows ways-in'},
      way('처음이에요', '한칸이와 이야기하며 기물부터 배워요', () => { begin(450); app.go('trip'); }),
      way('규칙은 알아요', '한 판 두면서 실력을 맞춰요', () => { S.setup = {...S.setup, elo: 600}; save(); app.go('play', 'now'); }),
      way('자주 둬요', '내가 둔 대국을 가져와 이해 안 되는 수를 물어봐요', () => app.go('bring'))));
  return [hero, el('section', {className: 'wide show'}, el('div', {className: 'show-row'}, mini(SHOW, ['b5c7'], ['b5']),
    el('div', {}, h(2, '이렇게 배워요'),
      el('div', {className: 'sample'}, el('div', {className: 'c-line'}, face('han'), says('한칸이'), p('이 자리에서 캐슬링한 이유는 무엇인가요?')), el('div', {className: 'u-line'}, says('나'), p('킹을 안전하게 하려고 캐슬링했어요.')), el('div', {className: 'c-line'}, face('han'), says('한칸이'), p('킹을 먼저 챙긴 건 좋은 습관이에요. 그런데 나이트가 c7로 뛰면 체크예요. 그때 나이트가 또 무엇을 노리고 있나요?'))))))];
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

/* 이야기의 중심: 지금 다시 볼 장면 하나. 아래 작은 판을 누르면 바꿔 볼 수 있다 */
function spotlight(app, {due, list}, task) {
  const board = el('div', {className: 'spot-board'}), says = el('div', {className: 'spot-in'}), row = el('div', {className: 'thumbs', aria: {role: 'group', label: '다른 장면 고르기'}});
  const black = n => n.fen.split(' ')[1] === 'b';
  const show = i => {
    const n = list[i], from = n.src === '가져온 대국' ? '가져온 대국' : `${when(n.t)} ${({퍼즐: '퍼즐', '오페라 게임': '오페라 게임'})[n.src] || '대국'}`;
    board.replaceChildren(mini(n.fen, [n.u], [], black(n)));
    says.replaceChildren(el('p', {className: 'spot-top', textContent: i < due ? `다시 볼 때가 된 장면 ${due}개` : '내가 놓친 장면'}), h(1, n.why ? `“${n.why}”` : `${phrase(n).replace(/\.$/, '')}`),
      p(`${from}, ${josa(doing(new Chess(n.fen).move(mv(n.u))), '이었어요', '였어요')}.${n.why ? ` ${phrase(n).replace(/\.$/, '')}.` : ''}`),
      main('여기서 다시 둬 보기', () => task && !i ? start(app, task) : app.go('puzzle', n)), act('코치와 이야기하기', () => app.go('moment', n), 'talk', 'quiet'));
    [...row.children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  };
  row.append(...list.map((n, i) => el('button', {type: 'button', aria: {label: `${n.move}${n.why ? `, ${n.why}` : ''}`}, onclick: () => show(i)}, mini(n.fen, [n.u], [], black(n))))); row.hidden = list.length < 2; show(0);
  return el('section', {className: 'spot'}, el('div', {className: 'spot-row'}, board, el('div', {className: 'spot-side'}, says, row)));
}

/* 놓친 장면이 없을 때는 다음 연습이 그 자리에 온다 */
function lead(app, t) {
  const [fen, what] = LOOK[t.k](t), trip = t.k === 'trip';
  const look = trip ? el('div', {className: 'spot-board waits'}, el('p', {className: 'bubble', textContent: S.chapter ? '기다리고 있었어요! 이어서 걸어요.' : '안녕하세요! 저랑 이야기하면서 배워요.'}), img('coach0')) : el('div', {className: 'spot-board'}, mini(whole(fen)));
  return el('section', {className: 'spot'}, el('div', {className: 'spot-row'}, look, el('div', {className: 'spot-side'}, el('div', {className: 'spot-in'}, el('p', {className: 'spot-top', textContent: `${NTH[today()]} 번째 연습`}), h(1, taskText(t)), p(what), main(t.did ? '이어서 하기' : '시작하기', () => start(app, t)), !trip && act('둔 대국 가져와 이야기하기', () => app.go('bring'), 'import', 'quiet')))));
}

/* 한눈에 보는 숫자 셋: 내 Elo, 자주 놓치는 것, 이해한 장면 */
function glance(app) {
  const H = S.me.hist.slice(-40).map(x => x.e), {shown} = insight(), top = shown.filter(w => w.n).sort((a, b) => b.n - a.n).slice(0, 3), most = Math.max(1, ...top.map(w => w.n)), L = S.notes.filter(n => n.theme && n.u !== n.best), got = L.filter(n => n.got || n.done).length;
  const elo = el('button', {type: 'button', className: 'g-elo', onclick: () => app.go('plan'), aria: {label: `내 Elo ${S.me.elo}, 목표 ${S.me.goal || S.me.elo + 200}. 목표 바꾸기`}}, el('small', {textContent: '내 Elo'}), el('b', {textContent: S.me.elo}), el('span', {textContent: `목표 ${S.me.goal || S.me.elo + 200}`}));
  if (H.length > 2) { const lo = Math.min(...H) - 20, hi = Math.max(...H) + 20, s = el('i', {className: 'level-line'}); s.innerHTML = `<svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><path d="M${H.map((e, i) => `${(i / (H.length - 1) * 300).toFixed(1)} ${(56 - (e - lo) / (hi - lo) * 52).toFixed(1)}`).join('L')}"/></svg>`; elo.append(s); }
  return el('section', {className: 'glance'}, S.me.elo && elo,
    !top.length && !L.length && el('p', {className: 'g-wait', textContent: '대국을 두면 자주 놓치는 것과 이해한 장면이 여기에 쌓여요.'}),
    top.length > 0 && el('div', {className: 'g-weak'}, el('small', {textContent: '자주 놓치는 것'}), el('ul', {}, top.map(w => { const k = practice(w.k); return el('li', {}, el('button', {type: 'button', disabled: !k, onclick: () => app.go('puzzle', k), aria: {label: `${themeName(w.k)} ${w.n}번${k ? '. 퍼즐 풀기' : ''}`}}, el('span', {textContent: themeName(w.k)}), el('i', {}, el('u', {style: `width:${w.n / most * 100}%`})), el('b', {textContent: `${w.n}번`}))); }))),
    L.length > 0 && el('button', {type: 'button', className: 'g-got', onclick: () => app.go('notes'), aria: {label: `놓친 장면 ${L.length}개 가운데 ${got}개를 이해했어요. 모든 기록 보기`}}, el('small', {textContent: '이해한 장면'}), el('b', {}, String(got), el('span', {textContent: ` / ${L.length}`})), el('i', {className: 'g-dots'}, L.slice(0, 40).sort((a, b) => Boolean(b.got || b.done) - Boolean(a.got || a.done)).map(n => el('u', {className: n.got || n.done ? 'on' : ''})))));
}

export default app => {
  if (fresh()) return welcome(app);
  const playing = S.game && !S.game.closed && S.game.mv.length > 0, page = el('div', {className: 'wide mine'});
  if (!S.plan && !S.me.known && S.game) { // 첫 대국을 두다 만 사람
    return [el('section', {className: 'spot'}, el('div', {className: 'spot-row'}, el('div', {className: 'spot-board'}, mini(START)), el('div', {className: 'spot-side'}, el('div', {className: 'spot-in'}, h(1, '첫 대국을 두던 중이에요'), p('이 한 판이 끝나면 실력에 맞춰 연습을 짜 줄게요.'), main('이어서 두기', () => app.go('play'))))))];
  }
  // 계정에 이미 있는 플랜을 덮지 않게, 로그인 확인이 끝난 뒤에 짠다
  if (!S.plan && app.known !== 'wait') makePlan();
  const t = S.plan && nextTask(), V = scenes(), focus = t?.k !== 'trip' && V.list.length > 0, {title, text} = insight();
  const mine = focus && t?.k === 'mine' && V.due > 0; // 다음 연습이 바로 이 장면들이면 따로 한 번 더 적지 않는다
  const hero = focus ? spotlight(app, V, mine && t) : t ? lead(app, t) : null;
  if (playing) page.append(act('두던 판 이어서 두기', () => app.go('play'), 'play'));
  if (S.notes.length || S.games.length) add(page, h(2, title), text && p(text, 'soft'));
  page.append(glance(app));
  if (S.plan && (focus || !t) && !mine) { // 다음 연습 한 줄
    const D = S.plan.days, i = today();
    page.append(el('section', {className: 'after'}, el('div', {}, h(2, t ? '이어서 할 연습' : '일곱 번의 연습을 모두 마쳤어요'), t && p(taskText(t)), el('button', {type: 'button', className: 'steps', onclick: () => app.go('plan'), aria: {label: t ? `일곱 번 중 ${i + 1}번째. 모두 보기` : '연습 모두 보기'}}, D.map((d, j) => el('i', {className: doneDay(d) ? 'did' : j === i ? 'now' : ''})))),
      t ? main(t.did ? '이어서 하기' : '시작하기', () => start(app, t)) : main('다음 연습 짜기', () => { makePlan(); app.render(); scrollTo(0, 0); })));
  }
  page.append(el('section', {className: 'recent'}, el('div', {className: 'head'}, h(2, S.games.length ? '최근에 둔 대국' : '대국을 가져오면 더 잘 보여요'), act('가져오기', () => app.go('bring'), 'import', 'quiet')), S.games.length ? gameList(app, S.games.slice(0, 5)) : p('Chess.com이나 Lichess에서 둔 대국을 가져와, 이해 안 되는 수를 물어볼 수 있어요.', 'soft')));
  page.append(el('div', {className: 'line'}, (S.notes.length > 0 || S.games.length > 5) && act('모든 기록 보기', () => app.go('notes'), 'notes', 'quiet'), (!focus || mine) && t && act('일곱 번의 연습 모두 보기', () => app.go('plan'), 'plan', 'quiet')));
  return [hero, page].filter(Boolean);
};
