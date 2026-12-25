import {Chess} from '../../vendor/chess.js';
import {el, h, p, act, img, icon, wait, calm} from '../ui.js';
import {S, save} from '../state.js';
import {mini} from '../board.js';
import {THEMES, doing, practice, josa} from '../words.js';
import {weak, dueNotes} from '../notes.js';
import {track, skipRules, newcomer} from '../plan.js';
import {reward, upNext} from '../reward.js';
import {uci} from '../tactics.js';
import {EXTRA, PGN, at, SC} from '../story.js';
import {TRIP, LAST} from '../course.js';
import {face} from '../talk.js';
import {DRILLS} from '../endings.js';
import {warm} from '../engine.js';

const did = id => S.drills?.[id]?.ok > 0;
const mark = id => { S.drills ??= {}; S.drills[id] = {ok: (S.drills[id]?.ok || 0) + 1, t: Date.now()}; save(); };

/* 큰 판 하나와 이름 목록. 이름에 닿으면 판과 설명이 바뀐다 */
function tactics(app) {
  const L = weak().map(w => w.k).filter(k => practice(k) === k && THEMES[k].ex);
  const board = el('div', {className: 'pick-board'}), what = p(''), go = act('', () => app.go('puzzle', now), 'puzzle'); let now = '';
  const show = k => {
    if (k === now) return; now = k; const t = THEMES[k], m = mini(t.ex, t.show);
    if (!calm.matches && board.firstChild) m.animate([{opacity: 0}, {opacity: 1}], {duration: 200});
    board.replaceChildren(m); what.textContent = t.what; go.lastChild.textContent = `${t.name} 연습하기`;
    for (const b of names.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.k === k);
  };
  const names = el('ul', {className: 'names', aria: {label: '전술 이름'}}, L.map(k => el('li', {}, el('button', {type: 'button', data: {k}, textContent: THEMES[k].name, onclick: () => show(k), onfocus: () => show(k), onpointerenter: e => { if (e.pointerType === 'mouse') show(k); }}))));
  show(L[0]); return el('div', {className: 'pick'}, board, el('div', {}, names, el('div', {className: 'pick-says', aria: {live: 'polite'}}, what), go));
}
const row = (name, what, done, go) => el('li', {}, el('button', {type: 'button', onclick: go}, el('b', {textContent: name}), done && icon('check'), done && el('span', {className: 'sr', textContent: '해 봤어요'}), what && el('span', {textContent: what})));

/* 연습 첫 화면은 갈 곳을 고르는 목록 하나다. 고르면 그 안에서만 이어진다 */
const place = (piece, name, what, go) => el('li', {}, el('button', {type: 'button', onclick: go}, el('span', {className: 'tile'}, img(piece)), el('span', {className: 'say'}, el('b', {textContent: name}), el('span', {textContent: what})), icon('next')));
export function learn(app) {
  const inside = {tactics: tacticPage, ends: endPage, rules: rulePage}[app.arg];
  if (inside) return [el('div', {className: 'wide'}, act('연습', () => app.go('learn'), 'prev', 'quiet crumb'), ...inside(app))];
  const due = dueNotes(5), first = newcomer(), to = k => () => app.go('learn', k);
  // 처음 배우는 사람에게는 이 자리가 가장 먼저, 가장 크게 보인다
  const rules = place('han', '처음부터 배우기', '한칸이와 이야기하며 기물의 움직임부터 체크메이트까지', to('rules')), hello = first && el('section', {className: 'hello'}, img('coach0'), el('div', {}, el('p', {className: 'bubble', textContent: S.chapter ? `기다리고 있었어요! 다음은 ${S.chapter + 1}장, ${TRIP[S.chapter].h}예요. 이어서 걸어요.`.replace(/([룩숍인])예요/, '$1이에요') : '체스가 처음이에요? 저랑 이야기하면서 하나씩 배워요. 기물은 직접 움직여 볼 거예요.'}), el('button', {type: 'button', className: 'main', textContent: S.chapter ? '이어서 하기' : '한칸이와 시작하기', onclick: () => app.go('trip')}), act('일곱 장 차례 보기', to('rules'), 'learn', 'quiet')));
  return [el('div', {className: 'wide hub'}, first && h(1, '연습', 'sr'), hello, h(first ? 2 : 1, first ? '다른 연습도 있어요' : '무엇을 연습할까요?'), el('ul', {className: 'places'}, ...[
    !first && rules,
    due.length && place('wk', '내가 놓친 장면', '때가 되어 다시 꺼내 온 장면이에요', () => app.go('puzzle', 'mine')),
    place('wn', '실력에 맞는 퍼즐', '지금 Elo에 맞는 문제를 하나씩 풀어요', () => app.go('puzzle')),
    place('bb', '전술 하나씩', '포크, 핀, 메이트를 골라서 익혀요', to('tactics')),
    place('wr', '이긴 판 끝내기', '앞선 판을 컴퓨터와 끝까지 둬요', to('ends')),
    place('bq', '명경기 따라 두기', '1858년 파리, 오페라 게임', () => app.go('opera'))].filter(Boolean)))];
}
function tacticPage(app) {
  const picked = weak().some(w => w.w > .3 && practice(w.k) === w.k);
  return [h(1, '전술 하나씩'), p(picked ? '내가 자주 놓친 것부터 적었어요. 이름을 누르면 판에서 보여 줘요.' : '이름을 누르면 판에서 보여 줘요.'), tactics(app)];
}
const endPage = app => [h(1, '이긴 판 끝내기'), p('기물이 앞서도 끝내지 못하면 비겨요. 컴퓨터가 끝까지 버티는 다섯 국면이에요.'), el('ul', {className: 'rows'}, DRILLS.map(d => row(d.name, d.what, did(d.id), () => app.go('basics', d.id))))];
/* 대화 목록처럼 생긴 차례. 한 줄이 한 장이고, 그 장에서 만날 기물이 앞에 선다 */
function rulePage(app) {
  const walk = i => app.go('trip', i), over = S.chapter >= LAST, first = newcomer(), room = (who, name, what, done, here, go) => el('li', {className: here ? 'here' : ''}, el('button', {type: 'button', onclick: go}, face(who), el('b', {textContent: name}), el('span', {className: 'what', textContent: what}), done ? icon('check') : here && el('em', {textContent: S.chapter ? '이어서' : '여기부터'}), done && el('span', {className: 'sr', textContent: '마쳤어요'})));
  return [h(1, '한칸이와 규칙 배우기'), p('이야기를 듣고, 기물을 직접 움직여 보고, 확인 문제를 풀어요. 궁금한 건 말로 물어봐도 돼요.'),
    el('button', {type: 'button', className: 'main', textContent: over ? '처음부터 다시 걷기' : S.chapter ? `${S.chapter + 1}장 이어서 하기` : '한칸이와 시작하기', onclick: () => walk(over ? 0 : S.chapter)}),
    el('ol', {className: 'rooms'}, TRIP.map((c, i) => room(c.who, `${i + 1}장. ${c.h}`, c.what, i < S.chapter, i === S.chapter, () => walk(i)))),
    h(2, '대국에서 처음 보면 놀라는 규칙', 'gap'), el('ul', {className: 'rooms'}, EXTRA.map((x, i) => room(['wk', 'han', 'bk'][i], x.h, x.what, did(x.id), false, () => walk(LAST + 1 + i)))),
    first && act('규칙은 이미 알아요', () => { skipRules(); app.go('learn'); }, 'check', 'quiet')].filter(Boolean);
}

let scene = 0;
export function opera(app) {
  warm(); const {board, talk} = app, alive = app.alive(), s = SC[scene], q = at(s.n), prev = scene > 0 && ['이전 장면', () => { scene--; app.render(); }, 'prev', 'quiet'];
  board.set(q.fen, q.last); app.status('오페라 게임, 1858년 파리. 모피는 흰 기물이에요.'); app.tools(); talk.ask('', false); talk.head.append(h(1, s.h)); s.t.forEach((t, i) => talk.coach(t, {more: i > 0}));
  const go = async () => {
    talk.stop(); talk.offer();
    for (let i = board.game.fen() === q.fen ? s.n + 1 : s.n + 2; i <= SC[scene + 1].n; i++) { const x = at(i); board.set(x.fen, x.last, true); await wait(calm.matches ? 0 : 560); if (!alive()) return; }
    scene++; app.render();
  };
  if (!s.q) {
    if (scene < SC.length - 1) return talk.offer([scene ? '이어서 보기' : '대국 시작', go], prev);
    mark('opera'); const redo = ['처음부터 다시', () => { scene = 0; app.render(); }, 'redo', 'quiet'];
    if (!reward(app, track('opera'), redo)) talk.offer(upNext(app) || ['컴퓨터와 한 판 두기', () => app.go('play'), 'play'], redo); return;
  }
  const reveal = () => {
    talk.stop(); const r = at(s.n + 1); board.onMove = null; board.set(r.fen, r.last, true); talk.ask('', false);
    talk.coach(`모피의 선택은 ${josa(doing(r.last), '이에요', '예요')}. ${s.a}`); talk.offer(['이어서 보기', go]);
  };
  const pick = () => {
    talk.stop(); board.set(q.fen, q.last); talk.about({fen: q.fen, scene: 'opera', ask: 'question'}); talk.ask('판에서 수를 고르거나 생각을 말해 보세요'); talk.offer(['모피의 수 보기', reveal, 'next', 'quiet'], prev);
    board.onMove = m => {
      board.onMove = null; talk.stop(); board.play(q.fen, m); const same = m.san === PGN[s.n], o = () => talk.offer(['모피의 수 보기', reveal], ['다른 수 고르기', pick, 'undo', 'quiet']);
      talk.coach(same ? '모피도 이 수를 뒀어요! 왜 이 수였을지 말해 볼까요?' : '왜 이 수를 골랐어요?'); talk.about({fen: q.fen, m, scene: 'opera', src: '오페라 게임', ask: 'why', after: o}); talk.ask('떠오른 그대로 말해 주세요'); o();
    };
  };
  talk.coach(s.q, {more: true}); pick();
}
