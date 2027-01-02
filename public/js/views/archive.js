import {el, h, p, icon, wait, calm} from '../ui.js';
import {S, save} from '../state.js';
import {mini} from '../board.js';
import {doing, josa} from '../words.js';
import {track} from '../plan.js';
import {reward, upNext} from '../reward.js';
import {GAMES, spot, face, find} from '../archive.js';
import {warm} from '../engine.js';
import {ko} from '../lang.js';

const seen = id => S.drills?.[id === 'opera' ? id : 'game-' + id]?.ok > 0;
const mark = id => { const k = id === 'opera' ? id : 'game-' + id; S.drills ??= {}; S.drills[k] = {ok: (S.drills[k]?.ok || 0) + 1, t: Date.now()}; save(); };
const black = g => g.b.includes(g.by); // 문제를 내는 쪽이 검은 편이면 판을 돌려 그 자리에서 본다
const ERAS = [[ko`1800년대`, 1800], [ko`1900년부터 1949년`, 1900], [ko`1950년부터 1999년`, 1950], [ko`2000년 이후`, 2000]];

/* 자료실: 때 순서로 늘어놓고, 선수나 연도로 찾는다 */
let asked = '';
export function archive(app) {
  const out = el('div', {className: 'shelf'}), count = el('p', {className: 'sr', aria: {live: 'polite'}});
  const card = g => { const x = face(g); return el('li', {}, el('button', {type: 'button', onclick: () => app.go('replay', g.id)}, mini(x.fen, [], x.last ? [x.last.from, x.last.to] : [], black(g)),
    el('span', {className: 'when'}, ko`${g.y}년 ${g.place}`, seen(g.id) && icon('check'), seen(g.id) && el('span', {className: 'sr', textContent: ko`따라 둬 봤어요`})), el('b', {textContent: g.name}), el('span', {className: 'vs', textContent: ko`${g.w} 대 ${g.b}`}), el('span', {className: 'what', textContent: g.what}))); };
  const draw = () => {
    const L = find(asked), groups = ERAS.map(([name, from], i) => [name, L.filter(g => g.y >= from && g.y < (ERAS[i + 1]?.[1] ?? 9999))]).filter(([, l]) => l.length);
    out.replaceChildren(...groups.flatMap(([name, l]) => [h(2, name), el('ul', {className: 'boards'}, l.map(card))]), ...(L.length ? [] : [p(ko`아직 그 대국은 없어요. 선수 이름이나 1972 같은 연도로 찾아보세요.`, 'soft')]));
    count.textContent = asked ? ko`${L.length}판을 찾았어요.` : '';
  };
  const box = el('input', {type: 'search', id: 'find-game', value: asked, placeholder: ko`피셔, 1972, 퀸 희생`, autocomplete: 'off', enterKeyHint: 'search', oninput: () => { asked = box.value; draw(); }}); draw();
  return [el('div', {className: 'wide library'}, h(1, ko`명경기 자료실`), p(ko`1834년부터 2016년까지 ${GAMES.length}판이에요. 결정적인 순간마다 멈추니, 그 자리에 앉아 직접 골라 보세요.`), el('label', {className: 'find', htmlFor: 'find-game'}, icon('search'), el('span', {className: 'sr', textContent: ko`선수나 연도로 찾기`}), box), count, out)];
}

/* 한 판 따라 두기 */
let scene = 0, now = '';
export const opera = app => replay(app, 'opera');
export function replay(app, id) {
  const g = GAMES.find(g => g.id === id) || GAMES.find(g => g.id === 'opera'), SC = g.sc; if (now !== g.id) { now = g.id; scene = 0; }
  warm(); const {board, talk} = app, alive = app.alive(), s = SC[scene], q = spot(g, s.n), prev = scene > 0 && [ko`이전 장면`, () => { scene--; again(); }, 'prev', 'quiet'];
  const again = () => { app.arg = g.id; app.render(); }, about = {scene: 'opera', src: ko`${g.y}년 ${g.place}, ${g.w} 대 ${g.b}`};
  board.flip = black(g); board.set(q.fen, q.last); app.status(ko`${g.name}. ${g.y}년 ${g.place}. ${josa(g.w, '이', '가')} 흰 기물, ${josa(g.b, '이', '가')} 검은 기물이에요.`); app.tools(); talk.ask('', false); talk.head.append(h(1, s.h)); s.t.forEach((t, i) => talk.coach(t, {more: i > 0}));
  const go = async () => {
    talk.stop(); talk.offer(); const from = board.game.fen() === q.fen ? s.n + 1 : s.n + 2, to = SC[scene + 1].n, pace = Math.max(260, Math.min(560, 9000 / (to - from + 1))); // 긴 구간은 조금 빠르게
    for (let i = from; i <= to; i++) { const x = spot(g, i); board.set(x.fen, x.last, true); await wait(calm.matches ? 0 : pace); if (!alive()) return; }
    scene++; again();
  };
  if (!s.q) {
    if (scene < SC.length - 1) return talk.offer([scene ? ko`이어서 보기` : ko`대국 시작`, go], prev || [ko`코치와 한 수씩 보기`, () => app.go('walk', g.id), 'talk']);
    mark(g.id); const redo = [ko`처음부터 다시`, () => { scene = 0; again(); }, 'redo', 'quiet'], back = [ko`다른 명경기 보기`, () => app.go('archive'), 'book'];
    if (g.id !== 'opera' || !reward(app, track('opera'), redo)) talk.offer(back, (g.id === 'opera' && upNext(app)) || redo); return;
  }
  const reveal = () => {
    talk.stop(); const r = spot(g, s.n + 1); board.onMove = null; board.set(r.fen, r.last, true); talk.ask('', false);
    talk.coach(ko`${g.by}의 선택은 ${josa(doing(r.last), '이에요', '예요')}. ${s.a}`); talk.offer([ko`이어서 보기`, go]);
  };
  const pick = () => {
    talk.stop(); board.set(q.fen, q.last); talk.about({...about, fen: q.fen, ask: 'question'}); talk.ask(ko`판에서 수를 고르거나 생각을 말해 보세요`); talk.offer([ko`${g.by}의 수 보기`, reveal, 'next', 'quiet'], prev);
    board.onMove = m => {
      board.onMove = null; talk.stop(); board.play(q.fen, m); const same = m.san === g.pgn[s.n], mate = !same && m.san.endsWith('#'), o = () => talk.offer([ko`${g.by}의 수 보기`, reveal], [ko`다른 수 고르기`, pick, 'undo', 'quiet']);
      talk.coach(same ? ko`${g.by}도 이 수를 뒀어요! 왜 이 수였을지 말해 볼까요?` : mate ? ko`이 수로도 체크메이트예요! ${josa(g.by, '은', '는')} 다른 수를 골랐어요.` : ko`왜 이 수를 골랐어요?`); talk.about({...about, fen: q.fen, m, ask: 'why', after: o}); talk.ask(ko`떠오른 그대로 말해 주세요`); o();
    };
  };
  talk.coach(s.q, {more: true}); pick();
}
