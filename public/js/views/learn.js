import {Chess} from '../../vendor/chess.js';
import {el, h, p, act, img, icon, wait, calm} from '../ui.js';
import {S, save} from '../state.js';
import {mini} from '../board.js';
import {THEMES, doing, practice, josa} from '../words.js';
import {weak} from '../notes.js';
import {track, skipRules, newcomer} from '../plan.js';
import {reward, upNext} from '../reward.js';
import {uci} from '../tactics.js';
import {TRIP, EXTRA, PGN, at, SC} from '../story.js';
import {DRILLS} from '../endings.js';
import {warm} from '../engine.js';

const LAST = TRIP.length, did = id => S.drills?.[id]?.ok > 0;
const mark = id => { S.drills ??= {}; S.drills[id] = {ok: (S.drills[id]?.ok || 0) + 1, t: Date.now()}; save(); };

// 폰이 걸어가는 한 줄. 지금 있는 장에 한칸이가 서 있다
function lane(n, go) {
  const step = (t, i) => {
    const open = go && (i <= n || !newcomer()), face = i === n ? img(i >= LAST ? 'hanq' : 'han', '지금 여기') : i < n ? icon('check') : el('b', {textContent: i + 1});
    return el('li', {className: i < n ? 'did' : i === n ? 'here' : ''}, el(open ? 'button' : 'span', open ? {type: 'button', aria: {label: `${i + 1}장. ${t}`}, onclick: () => go(i)} : {}, face), el('small', {textContent: t}));
  };
  return el('ol', {className: 'lane', aria: {label: '한칸이의 여정'}}, [...TRIP.map(c => c.h), '퀸이 되다'].map(step));
}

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

let open = null; // 열려 있는 장. 7은 마지막 장면, 그 뒤는 EXTRA
export function learn(app) {
  const walk = i => { open = i; app.go('trip'); }, over = S.chapter >= LAST, first = newcomer(), picked = weak().some(w => w.w > .3 && practice(w.k) === w.k);
  const extra = i => el('button', {type: 'button', className: 'say-link', textContent: EXTRA[i].h, onclick: () => walk(LAST + 1 + i)});
  const road = [lane(S.chapter, walk),
    el('div', {className: 'line'}, act(over ? '여정 다시 걷기' : S.chapter ? `${S.chapter + 1}장 이어서 걷기` : '첫걸음 떼기', () => walk(over ? 0 : S.chapter), 'next', first ? '' : 'quiet'), first && act('규칙은 이미 알아요', () => { skipRules(); app.render(); app.flash('여정은 맨 아래로 옮겼어요. 궁금한 장만 골라 봐도 돼요.'); }, 'check', 'quiet')),
    el('p', {className: 'sentence'}, '대국에서 처음 보면 놀라는 규칙도 있어요. ', extra(0), ', ', extra(1), ', ', extra(2), '도 짧게 해 볼 수 있어요.')];
  const tactic = [p(picked ? '내가 자주 놓친 것부터 적었어요. 이름을 누르면 판에서 바로 보여 줘요.' : '이름을 누르면 판에서 바로 보여 줘요.'), tactics(app)];
  const more = [h(2, '앞선 판을 끝까지 이기기', 'gap'), p('기물이 앞서도 끝내지 못하면 비겨요. 컴퓨터가 끝까지 버티는 다섯 국면이에요.'),
    el('ul', {className: 'rows'}, DRILLS.map(d => row(d.name, d.what, did(d.id), () => app.go('basics', d.id)))),
    h(2, '명경기로 배우는 계획', 'gap'),
    el('div', {className: 'show-row'}, mini(at(30).fen, ['b3b8'], ['b3']), el('div', {}, h(3, '오페라 게임, 1858년 파리'), p('폴 모피가 극장 특별석에서 둔 열일곱 수예요. 중요한 순간마다 멈춰서 먼저 골라 보고, 모피의 생각과 견줘 봐요.'), act('특별석으로 들어가기', () => app.go('opera'))))];
  // 규칙을 배우는 사람에게는 여정이 먼저, 이미 아는 사람에게는 전술이 먼저다
  return [el('div', {className: 'wide'}, first
    ? [h(1, '규칙은 한칸이와 걸으며 배워요'), p('한칸이는 폰이에요. 여덟 번째 줄까지 걸어가 퀸이 되는 동안 룩, 비숍, 나이트를 만나고 체크와 체크메이트까지 배워요.'), ...road, h(2, '자주 쓰는 전술', 'gap'), ...tactic, ...more]
    : [h(1, '자주 쓰는 전술부터 익혀요'), ...tactic, ...more, h(2, '규칙이 헷갈릴 때', 'gap'), p('폰 한칸이가 퀸이 될 때까지 함께 걷는 일곱 장이에요. 필요한 장만 골라 봐도 돼요.'), ...road])];
}

/* 한 장을 걷는다. 노란 칸에 닿을 때마다 다음 대사로 넘어가고, 다 걸으면 finish */
function steps(app, c, finish) {
  const {board, talk} = app, alive = app.alive(); let st = 0;
  const place = (f, last = null, move = false) => { board.set(f.includes(' ') ? f : f + ' w - - 0 1', last, move); };
  const show = () => {
    const [g, t, , f] = c.m[st]; if (f) place(f); board.goal = g; board.arrows = (st ? [] : c.hot || []).map(u => [u, '#c3301a']);
    talk.coach(t, {face: st ? null : c.id ? 'coach1' : 'coach0'}); board.draw();
  };
  board.hero = c.at || null; place(c.f, c.last || null, Boolean(c.last)); app.status('움직일 기물을 누르고, 노란 테두리 칸을 누르세요. 끌어서 놓아도 돼요.');
  board.onMove = async m => {
    const [goal, , only] = c.m[st];
    if (m.to !== goal || (only && m.from !== board.hero)) {
      talk.coach(m.to === goal ? '이번에는 한칸이가 갈 차례예요. 한칸이를 눌러 보세요.' : '거기도 갈 수 있는 칸이에요. 이번에는 노란 테두리 칸으로 가 볼까요?', {speak: false}); board.draw(); return;
    }
    const n = new Chess(board.game.fen()), r = n.move(uci(m)); board.goal = null; board.arrows = [];
    if (m.from === board.hero) board.hero = m.to; if (m.promotion) board.crown = true;
    if (++st < c.m.length) { board.set(c.m[st][3] ? n.fen() : n.fen().replace(/ b (\S+) \S+/, ' w $1 -'), r, true); if (c.m[st][3]) { const keep = board.onMove; board.onMove = null; await wait(calm.matches ? 200 : 1100); if (!alive()) return; board.onMove = keep; } show(); return; }
    board.set(n.fen(), r, true); board.onMove = null; await wait(800); if (alive()) finish();
  };
  show();
}

export function trip(app) {
  const {board, talk} = app, ch = open ?? S.chapter; open = ch; talk.ask('', false); app.tools();
  if (ch > LAST) return extra(app, ch - LAST - 1);
  talk.head.append(lane(ch, null));
  if (ch === LAST) {
    board.set('3Q2k1/5ppp/8/8/8/8/5PPK/r7 b - - 0 1'); board.hero = 'd8'; board.crown = true; board.draw(); app.status('검은 킹은 갈 곳이 없어요. 체크메이트!'); talk.put(h(1, '한칸이, 퀸이 되다'));
    talk.coach('제가 퀸이 됐어요! 킹이 공격받는데 피할 칸도, 막을 기물도, 저를 잡을 기물도 없죠? 그게 체크메이트예요. 이제부터는 제가 코치로 함께할게요.', {face: 'coach1'});
    track('trip', () => true, LAST); const game = [S.games.length ? '한 판 두기' : '첫 대국 두기', () => { if (!S.games.length) S.setup.elo = 450; app.go('play', S.game ? null : 'new'); }, 'play'];
    // 플랜이 있으면 다음 과제가 다음 할 일이다
    talk.offer(upNext(app) || game, [`${josa(EXTRA[0].h, '과', '와')} 비기는 규칙도 볼래요`, () => { open = LAST + 1; app.render(); }, 'learn', 'quiet'], !S.plan && ['내 학습 플랜 만들기', () => app.go('plan'), 'plan', 'quiet'], ['여정 다시 걷기', () => { open = 0; app.render(); }, 'redo', 'quiet']); return;
  }
  const c = TRIP[ch]; talk.put(h(1, `${ch + 1}장. ${c.h}`));
  if (!ch && !S.chapter && !S.rules) talk.offer(['규칙은 이미 알아요. 건너뛸게요', () => { skipRules(); app.go(S.plan ? 'plan' : 'play'); }, 'next', 'quiet']);
  steps(app, c, () => { open = ch + 1; if (open > S.chapter) { S.chapter = open; save(); track('trip', () => true, open); } app.render(); });
}
function extra(app, i) {
  const {talk} = app, c = EXTRA[i], next = EXTRA[i + 1]; talk.head.append(h(1, c.h));
  steps(app, c, () => {
    mark(c.id); app.status(''); talk.coach(c.end, {face: 'coach1'});
    talk.offer(next && [next.h, () => { open++; app.render(); }, 'next'], ['배우기로', () => app.go('learn'), 'learn', next ? 'quiet' : ''], !next && ['한 판 두기', () => app.go('play'), 'play']);
  });
}
export const leaveTrip = () => { open = null; };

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
