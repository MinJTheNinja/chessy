// 명경기 해설: 실제 대국을 한 수씩 넘기며, 궁금한 수에서 멈춰 코치에게 까닭을 듣는다
import {h, tool} from '../ui.js';
import {S, save} from '../state.js';
import {say, doing, josa} from '../words.js';
import {upNext} from '../reward.js';
import {GAMES, spot} from '../archive.js';
import {send} from '../analytics.js';
import {ko} from '../lang.js';
import {door} from '../door.js';

const key = g => 'walk-' + g.id, at = {}; // at: 보던 자리. 다른 화면에 다녀와도 이어진다
export const walked = g => S.drills?.[key(g)]?.ok > 0;
/* 오늘 볼 판: 아직 끝까지 보지 않은 것 가운데 첫 판. 처음에는 짧고 쉬운 오페라 게임부터 */
export const nextWalk = () => { const L = [...GAMES].sort((a, b) => (b.id === 'opera') - (a.id === 'opera') || a.pgn.length - b.pgn.length); return L.find(g => !walked(g)) || L[0]; };

export default function walk(app, id) {
  const g = GAMES.find(g => g.id === id) || nextWalk(), N = g.pgn.length, {board, talk} = app; app.arg = g.id;
  const stops = [...new Set(g.sc.flatMap(s => s.q ? [s.n, s.n + 1] : [s.n]))].filter(k => k > 0).sort((a, b) => a - b); // 이야기가 있는 자리
  const who = m => m.color === 'w' ? g.w : g.b; let k = Math.min(at[g.id] || 0, N), met = false;
  board.flip = g.win === 'b'; talk.head.append(h(1, g.name));
  const turn = d => { const to = Math.max(0, Math.min(N, k + d)); if (to !== k) show(to, d === 1); };
  app.tools(tool(ko`이전 수`, () => turn(-1), 'prev'), tool(ko`다음 수`, () => turn(1), 'next'), tool(ko`판 돌리기`, () => { board.flip = !board.flip; board.draw(); }, 'flip'), door(app, {on: true}));
  const keys = e => { if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || !['ArrowLeft', 'ArrowRight'].includes(e.key) || e.target.closest?.('textarea,input,select,.board')) return; e.preventDefault(); turn(e.key === 'ArrowRight' ? 1 : -1); };
  document.addEventListener('keydown', keys); app.leave(() => document.removeEventListener('keydown', keys));

  function show(to, slide) {
    k = at[g.id] = to; talk.stop(); talk.log.replaceChildren(); const x = spot(g, k), m = x.last, here = g.sc.find(s => s.n === k), told = g.sc.find(s => s.q && s.n === k - 1); board.set(x.fen, m, slide);
    app.status(m ? ko`${(k + 1) >> 1}수째, ${who(m)}: ${say(m)}` : ko`${g.y}년 ${g.place}. 흰 기물 ${g.w}, 검은 기물 ${g.b}`);
    const says = [...(told ? [told.a] : []), ...(here ? k ? here.t : here.t.slice(0, 1) : [])]; says.forEach((t, i) => talk.coach(t, {more: i > 0}));
    if (!m) { talk.coach(ko`한 수씩 넘기다가, 왜 뒀는지 궁금한 수에서 멈추고 물어보세요.`, {more: true}); talk.ask('', false); return talk.offer([ko`첫 수 보기`, () => turn(1)]); }
    const next = stops.find(s => s > k), ahead = k < N && [ko`다음 수`, () => turn(1)], why = [ko`이 수는 왜 뒀어요?`, ask, 'talk'];
    const ways = () => talk.offer(...(k < N ? [ahead, why, next > k + 1 && [ko`중요한 장면으로`, () => show(next), 'hint', 'quiet']] : [why, [ko`다른 명경기 보기`, () => app.go('archive'), 'book'], upNext(app) || [ko`결정적인 수 직접 골라 보기`, () => app.go('replay', g.id), 'puzzle', 'quiet']]));
    function ask() { met = true; talk.offer(ahead); talk.explain(ko`이 수는 왜 뒀어요?`).then(() => { if (at[g.id] === to && app.view === 'walk') talk.offer(ahead, next > k + 1 && [ko`중요한 장면으로`, () => show(next), 'hint', 'quiet']); if (k === N) ways(); }); send('walk_ask', {game: g.id, ply: to - 1}); }
    talk.about({game: {id: g.id, ply: k - 1}, fen: spot(g, k - 1).fen, m, scene: 'classic'}); talk.ask(ko`이 수에서 궁금한 점을 물어보세요`);
    if (!says.length && !met) talk.coach(ko`${josa(who(m), '이', '가')} ${josa(doing(m), '을', '를')} 골랐어요.`, {speak: false});
    if (k === N && !walked(g)) { S.drills ??= {}; S.drills[key(g)] = {ok: 1, t: Date.now()}; save(); send('walk_done', {game: g.id}); }
    ways();
  }
  show(k);
}
