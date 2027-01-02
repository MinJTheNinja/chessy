import {Chess} from '../../vendor/chess.js';
import {el, h, p, act, img, icon, calm} from '../ui.js';
import {S} from '../state.js';
import {mini} from '../board.js';
import {THEMES, doing, practice} from '../words.js';
import {weak, dueNotes} from '../notes.js';
import {skipRules, newcomer} from '../plan.js';
import {uci} from '../tactics.js';
import {EXTRA} from '../story.js';
import {TRIP, LAST} from '../course.js';
import {face} from '../talk.js';
import {DRILLS} from '../endings.js';
import {nextWalk} from './walk.js';
import {ko} from '../lang.js';

const did = id => S.drills?.[id]?.ok > 0;

/* 큰 판 하나와 이름 목록. 이름에 닿으면 판과 설명이 바뀐다 */
function tactics(app) {
  const L = weak().map(w => w.k).filter(k => practice(k) === k && THEMES[k].ex);
  const board = el('div', {className: 'pick-board'}), what = p(''), go = act('', () => app.go('puzzle', now), 'puzzle'); let now = '';
  const show = k => {
    if (k === now) return; now = k; const t = THEMES[k], m = mini(t.ex, t.show);
    if (!calm.matches && board.firstChild) m.animate([{opacity: 0}, {opacity: 1}], {duration: 200});
    board.replaceChildren(m); what.textContent = t.what; go.lastChild.textContent = ko`${t.name} 연습하기`;
    for (const b of names.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.k === k);
  };
  const names = el('ul', {className: 'names', aria: {label: ko`전술 이름`}}, L.map(k => el('li', {}, el('button', {type: 'button', data: {k}, textContent: THEMES[k].name, onclick: () => show(k), onfocus: () => show(k), onpointerenter: e => { if (e.pointerType === 'mouse') show(k); }}))));
  show(L[0]); return el('div', {className: 'pick'}, board, el('div', {}, names, el('div', {className: 'pick-says', aria: {live: 'polite'}}, what), go));
}
const row = (name, what, done, go) => el('li', {}, el('button', {type: 'button', onclick: go}, el('b', {textContent: name}), done && icon('check'), done && el('span', {className: 'sr', textContent: ko`해 봤어요`}), what && el('span', {textContent: what})));

/* 연습 첫 화면은 갈 곳을 고르는 목록 하나다. 고르면 그 안에서만 이어진다 */
const place = (piece, name, what, go) => el('li', {}, el('button', {type: 'button', onclick: go}, el('span', {className: 'tile'}, img(piece)), el('span', {className: 'say'}, el('b', {textContent: name}), el('span', {textContent: what})), icon('next')));
export function learn(app) {
  const inside = {tactics: tacticPage, ends: endPage, rules: rulePage}[app.arg];
  if (inside) return [el('div', {className: 'wide'}, act(ko`연습`, () => app.go('learn'), 'prev', 'quiet crumb'), ...inside(app))];
  const due = dueNotes(5), first = newcomer(), to = k => () => app.go('learn', k);
  // 처음 배우는 사람에게는 이 자리가 가장 먼저, 가장 크게 보인다
  const rules = place('han', ko`처음부터 배우기`, ko`한칸이와 이야기하며 기물의 움직임부터 체크메이트까지`, to('rules')), hello = first && el('section', {className: 'hello'}, img('coach0'), el('div', {}, el('p', {className: 'bubble', textContent: S.chapter ? ko`기다리고 있었어요! 다음은 ${S.chapter + 1}장, ${TRIP[S.chapter].h}예요. 이어서 걸어요.`.replace(/([룩숍인])예요/, '$1이에요') : ko`체스가 처음이에요? 저랑 이야기하면서 하나씩 배워요. 기물은 직접 움직여 볼 거예요.`}), el('button', {type: 'button', className: 'main', textContent: S.chapter ? ko`이어서 하기` : ko`한칸이와 시작하기`, onclick: () => app.go('trip')}), act(ko`일곱 장 차례 보기`, to('rules'), 'learn', 'quiet')));
  return [el('div', {className: 'wide hub'}, first && h(1, ko`연습`, 'sr'), hello, h(first ? 2 : 1, first ? ko`다른 연습도 있어요` : ko`무엇을 연습할까요?`), el('ul', {className: 'places'}, ...[
    !first && rules,
    due.length && place('wk', ko`내가 놓친 장면`, ko`때가 되어 다시 꺼내 온 장면이에요`, () => app.go('puzzle', 'mine')),
    place('wn', ko`실력에 맞는 퍼즐`, ko`지금 Elo에 맞는 문제를 하나씩 풀어요`, () => app.go('puzzle')),
    place('bb', ko`전술 하나씩`, ko`포크, 핀, 메이트를 골라서 익혀요`, to('tactics')),
    place('bq', ko`명경기 해설`, ko`${nextWalk().name}, ${nextWalk().y}년. 한 수씩 넘기며 왜 뒀는지 물어봐요`, () => app.go('walk')),
    place('wr', ko`이긴 판 끝내기`, ko`앞선 판을 컴퓨터와 끝까지 둬요`, to('ends'))].filter(Boolean)))];
}
function tacticPage(app) {
  const picked = weak().some(w => w.w > .3 && practice(w.k) === w.k);
  return [h(1, ko`전술 하나씩`), p(picked ? ko`내가 자주 놓친 것부터 적었어요. 이름을 누르면 판에서 보여 줘요.` : ko`이름을 누르면 판에서 보여 줘요.`), tactics(app)];
}
const endPage = app => [h(1, ko`이긴 판 끝내기`), p(ko`기물이 앞서도 끝내지 못하면 비겨요. 컴퓨터가 끝까지 버티는 다섯 국면이에요.`), el('ul', {className: 'rows'}, DRILLS.map(d => row(d.name, d.what, did(d.id), () => app.go('basics', d.id))))];
/* 대화 목록처럼 생긴 차례. 한 줄이 한 장이고, 그 장에서 만날 기물이 앞에 선다 */
function rulePage(app) {
  const walk = i => app.go('trip', i), over = S.chapter >= LAST, first = newcomer(), room = (who, name, what, done, here, go) => el('li', {className: here ? 'here' : ''}, el('button', {type: 'button', onclick: go}, face(who), el('b', {textContent: name}), el('span', {className: 'what', textContent: what}), done ? icon('check') : here && el('em', {textContent: S.chapter ? ko`이어서` : ko`여기부터`}), done && el('span', {className: 'sr', textContent: ko`마쳤어요`})));
  return [h(1, ko`한칸이와 규칙 배우기`), p(ko`이야기를 듣고, 기물을 직접 움직여 보고, 확인 문제를 풀어요. 궁금한 건 말로 물어봐도 돼요.`),
    el('button', {type: 'button', className: 'main', textContent: over ? ko`처음부터 다시 걷기` : S.chapter ? ko`${S.chapter + 1}장 이어서 하기` : ko`한칸이와 시작하기`, onclick: () => walk(over ? 0 : S.chapter)}),
    el('ol', {className: 'rooms'}, TRIP.map((c, i) => room(c.who, ko`${i + 1}장. ${c.h}`, c.what, i < S.chapter, i === S.chapter, () => walk(i)))),
    h(2, ko`대국에서 처음 보면 놀라는 규칙`, 'gap'), el('ul', {className: 'rooms'}, EXTRA.map((x, i) => room(['wk', 'han', 'bk'][i], x.h, x.what, did(x.id), false, () => walk(LAST + 1 + i)))),
    first && act(ko`규칙은 이미 알아요`, () => { skipRules(); app.go('learn'); }, 'check', 'quiet')].filter(Boolean);
}
