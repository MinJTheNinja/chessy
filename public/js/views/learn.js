import {Chess} from '../../vendor/chess.js';
import {el, h, p, act, img, icon, wait, calm} from '../ui.js';
import {S, save} from '../state.js';
import {mini} from '../board.js';
import {THEMES, say} from '../words.js';
import {weak} from '../notes.js';
import {track} from '../plan.js';
import {uci} from '../tactics.js';
import {TRIP, PGN, at, SC} from '../story.js';
import BANK from '../puzzles.js';
import {warm} from '../engine.js';

// 폰이 걸어가는 한 줄. 지금 있는 장에 한칸이가 서 있다
const lane = (n, go) => el('ol', {className: 'lane', aria: {label: '한칸이의 여정'}}, [...TRIP.map(c => c.h), '퀸이 되다'].map((t, i) => el('li', {className: i < n ? 'did' : i === n ? 'here' : ''}, el(i <= n && go ? 'button' : 'span', i <= n && go ? {type: 'button', onclick: () => go(i)} : {}, i === n ? img(i > 6 ? 'hanq' : 'han', '지금 여기') : i < n ? icon('check') : el('b', {textContent: i + 1})), el('small', {textContent: t}))));
let open = null;
export const learn = app => [el('div', {className: 'wide'}, h(1, '규칙은 한칸이와 걸으며 배워요'), p('한칸이는 폰이에요. 여덟 번째 줄까지 걸어가 퀸이 되는 동안 룩, 비숍, 나이트를 만나고 체크와 체크메이트까지 배워요.'), lane(S.chapter, i => { open = i; app.go('trip'); }), act(S.chapter > 6 ? '여정 다시 걷기' : S.chapter ? `${S.chapter + 1}장 이어서 걷기` : '첫걸음 떼기', () => { open = S.chapter > 6 ? 0 : S.chapter; app.go('trip'); }),
  h(2, '자주 쓰는 전술', 'gap'), p('나에게 필요한 것부터 보여 줘요. 판을 누르면 그 전술을 연습해요.'), el('div', {className: 'boards'}, weak().filter(w => BANK[w.k]).map(({k}) => el('button', {type: 'button', onclick: () => app.go('puzzle', k)}, mini(THEMES[k].ex, THEMES[k].show), el('b', {textContent: THEMES[k].name}), el('span', {textContent: THEMES[k].what})))),
  h(2, '명경기로 배우는 계획', 'gap'), el('div', {className: 'show-row'}, mini(at(30).fen, ['b3b8'], ['b3']), el('div', {}, h(3, '오페라 게임, 1858년 파리'), p('폴 모피가 극장 특별석에서 둔 열일곱 수예요. 중요한 순간마다 멈춰서 먼저 골라 보고, 모피의 생각과 견줘 봐요.'), act('특별석으로 들어가기', () => app.go('opera')))))];

export function trip(app) {
  const {board, talk} = app, alive = app.alive(), ch = open ?? S.chapter; open = ch; talk.ask('', false); app.tools(); talk.head.append(lane(ch, null));
  if (ch > 6) { board.set('3Q2k1/5ppp/8/8/8/8/5PPK/8 b - - 0 1'); board.hero = 'd8'; board.crown = true; board.draw(); app.status('검은 킹은 갈 곳이 없어요. 체크메이트!'); talk.put(h(1, '한칸이, 퀸이 되다')); talk.coach('내가 퀸이 됐어! 킹이 공격받는데 피할 칸도, 막을 기물도, 나를 잡을 기물도 없지? 그게 체크메이트야. 이제 내가 네 코치가 되어 줄게.', {face: 'coach1'});
    const hit = track('trip', () => true, 7); talk.offer(['첫 대국 두기', () => { S.setup.elo = 450; app.go('play', 'new'); }, 'play'], hit || S.plan ? ['학습 플랜으로', () => app.go('plan'), 'plan'] : ['내 학습 플랜 만들기', () => app.go('plan'), 'plan'], ['여정 다시 걷기', () => { open = 0; app.render(); }, 'redo']); return; }
  const c = TRIP[ch]; let st = 0; board.hero = c.at; board.set(c.f + ' w - - 0 1'); app.status('움직일 기물을 누르고, 노란 테두리 칸을 누르세요. 끌어서 놓아도 돼요.'); talk.put(h(1, `${ch + 1}장. ${c.h}`));
  const show = () => { const [g, t] = c.m[st]; board.goal = g; talk.coach(t, {face: st ? null : 'coach0'}); board.draw(); };
  board.onMove = async m => {
    if (m.to !== c.m[st][0] || (c.m[st][2] && m.from !== board.hero)) { talk.coach(m.to === c.m[st][0] ? '이번에는 한칸이가 갈 차례예요. 한칸이를 눌러 보세요.' : '거기도 갈 수 있는 칸이에요. 이번에는 노란 테두리 칸으로 가 볼까요?', {speak: false}); board.draw(); return; }
    const n = new Chess(board.game.fen()), r = n.move(uci(m)); if (m.from === board.hero) board.hero = m.to; board.goal = null; if (m.promotion) board.crown = true;
    if (++st < c.m.length) { board.set(n.fen().replace(/ b (\S+) \S+/, ' w $1 -'), r, true); show(); return; }
    board.set(n.fen(), r, true); board.onMove = null; await wait(800); if (!alive()) return; open = ch + 1; if (open > S.chapter) { S.chapter = open; save(); track('trip', t => t.n >= open, open); } app.render();
  }; show();
}
export const leaveTrip = () => { open = null; };

let scene = 0;
export function opera(app) {
  warm(); const {board, talk} = app, alive = app.alive(), s = SC[scene], q = at(s.n); board.set(q.fen, q.last); app.status('오페라 게임, 1858년 파리. 모피는 흰 기물이에요.'); app.tools(); talk.ask('', false); talk.head.append(h(1, s.h)); s.t.forEach((t, i) => talk.coach(t, {more: i > 0}));
  const go = async () => { talk.stop(); talk.offer(); for (let i = s.n + 1; i <= SC[scene + 1].n; i++) { const x = at(i); board.set(x.fen, x.last, true); await wait(calm.matches ? 0 : 560); if (!alive()) return; } scene++; app.render(); }, prev = scene > 0 && ['이전 장면', () => { scene--; app.render(); }, 'prev', 'quiet'];
  if (!s.q) { if (scene < SC.length - 1) talk.offer([scene ? '이어서 보기' : '대국 시작', go], prev); else { track('opera'); talk.offer(['컴퓨터와 한 판 두기', () => app.go('play'), 'play'], S.plan && ['학습 플랜으로', () => app.go('plan'), 'plan'], ['처음부터 다시', () => { scene = 0; app.render(); }, 'redo']); } return; }
  const reveal = () => { talk.stop(); const r = at(s.n + 1); board.onMove = null; board.set(r.fen, r.last, true); talk.ask('', false); talk.coach(`모피의 수는 ${say(r.last)}. ${s.a}`); s.n + 1 <= SC[scene + 1].n && talk.offer(['이어서 보기', async () => { await go(); }]); };
  const pick = () => { talk.stop(); board.set(q.fen, q.last); talk.about({fen: q.fen, scene: 'opera'}); talk.ask('판에서 수를 고르거나 생각을 말해 보세요'); talk.offer(['모피의 수 보기', reveal, 'next', 'quiet'], prev);
    board.onMove = m => { board.onMove = null; talk.stop(); board.play(q.fen, m); const same = m.san === PGN[s.n], o = () => talk.offer(['모피의 수 보기', reveal], ['다른 수 고르기', pick, 'undo']); talk.coach(same ? '모피도 이 수를 뒀어요! 왜 이 수였을지 말해 볼까요?' : '왜 이 수를 골랐어요?'); talk.about({fen: q.fen, m, scene: 'opera', src: '오페라 게임', after: o}); talk.ask('떠오른 그대로 말해 주세요'); o(); }; };
  talk.coach(s.q, {more: true}); pick();
}
