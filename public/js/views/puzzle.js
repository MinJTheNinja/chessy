import {Chess} from '../../vendor/chess.js';
import {h, p, tool, wait, calm} from '../ui.js';
import {S, save} from '../state.js';
import {facts, warm} from '../engine.js';
import {uci, mv} from '../tactics.js';
import {weak, mistakes} from '../notes.js';
import {THEMES, COL, NAME, say, themeName, josa} from '../words.js';
import {track, today, taskText, doneTask} from '../plan.js';
import {start} from './plan.js';
import {choose as focus} from '../plan.js';
import BANK from '../puzzles.js';

const level = () => S.puzzleElo ?? S.me.elo ?? 700;
function choose(want) {
  const mine = mistakes(); if (want === 'mine' || (!want && mine.length && Math.random() < .35)) { const n = mine[0]; if (n) return {own: n, theme: n.theme, fen: n.fen, why: `${n.src}에서 내가 놓친 장면이에요.`}; if (want === 'mine') want = null; }
  let k = BANK[want] ? want : null, why = '';
  if (!k) { const W = weak().filter(w => BANK[w.k] && w.w > .3); if (W.length) { k = W[Math.random() < .7 ? 0 : Math.floor(Math.random() * Math.min(3, W.length))].k; why = '코치 노트에서 자주 흔들린 전술이라 골랐어요.'; } else { const F = focus().focus; k = F[Math.floor(Math.random() * F.length)]; why = '지금 Elo에서 많이 쓰는 전술부터 골랐어요.'; } }
  const seen = new Set(S.seen); let L = BANK[k].filter(z => !seen.has(z[0])); if (!L.length) { const ids = new Set(BANK[k].map(z => z[0])); S.seen = S.seen.filter(x => !ids.has(x)); L = BANK[k]; }
  const near = L.slice().sort((a, b) => Math.abs(a[3] - level()) - Math.abs(b[3] - level())), z = near[Math.floor(Math.random() * Math.min(3, near.length))];
  return {theme: k, fen: z[1], sol: z[2].split(' '), id: z[0], r: z[3], why};
}
let streak = 0;
export default (app, want) => {
  warm(); const {board, talk} = app, z = choose(want), alive = app.alive(), first = new Chess(z.fen).turn(), me = z.own ? first : first === 'w' ? 'b' : 'w'; let fen = z.fen, step = 0, tries = 0, done = false, auto = null;
  const answer = () => z.own ? z.own.best : z.sol[step], hold = () => { clearTimeout(auto); auto = null; };
  board.flip = me === 'b'; board.set(fen); app.status(`${COL[me]} 기물 차례예요.`);
  talk.head.append(h(1, z.own ? '그때 그 장면, 다시 한번' : `${themeName(z.theme)} 연습`), p([z.why, z.r && `난이도 ${z.r}`].filter(Boolean).join(' ') || THEMES[z.theme].what, 'small'));
  const count = ok => { if (done) return; done = true; const s = S.stat[z.theme] ??= {ok: 0, no: 0}; s[ok ? 'ok' : 'no']++; streak = ok ? streak + 1 : 0;
    if (z.r) { S.puzzleElo = Math.round(Math.max(300, level() + 40 * ((ok ? 1 : 0) - 1 / (1 + 10 ** ((z.r - level()) / 400))))); S.seen.push(z.id); } if (z.own && ok) z.own.done = true; save(); };
  const next = () => { hold(); app.go('puzzle', want); };
  const reward = () => { const hit = track(z.own ? 'mine' : 'puzzle', t => z.own || t.theme === z.theme) || null; if (!hit) return talk.offer(['다음 퍼즐', next, 'next']);
    const i = today(), t = i >= 0 && S.plan.days[i].find(t => !doneTask(t)); talk.coach(hit.all ? '학습 플랜을 끝까지 마쳤어요!' : hit.day ? '오늘 연습을 모두 마쳤어요. 플랜에 표시해 뒀어요.' : `플랜의 ‘${taskText(hit.task)}’를 마쳤어요.`, {speak: false}); talk.offer(!hit.day && t ? [taskText(t), () => start(app, t), 'next'] : ['학습 플랜 보기', () => app.go('plan'), 'plan'], ['퍼즐 더 풀기', next, 'puzzle']); return true; };
  const solved = () => { board.onMove = null; app.tools(); count(!tries); app.status('풀었어요.'); talk.coach(`${tries ? '이제 찾았어요.' : streak > 2 ? `정확해요. ${streak}개를 이어서 맞혔어요.` : '정확해요.'} ${THEMES[z.theme].what}`, {speak: false});
    if (!reward() && !tries) { // 한 번에 맞히면 잠시 뒤 저절로 다음 문제로 넘어간다. 말을 걸거나 화면을 누르면 멈춘다
      app.status('풀었어요. 곧 다음 문제로 넘어가요.'); auto = setTimeout(() => { if (alive()) next(); }, 3200); const stay = () => { if (auto) { hold(); app.status('풀었어요.'); } }; app.node.addEventListener('pointerdown', stay, {once: true}); talk.input.addEventListener('focus', stay, {once: true}); } };
  const reveal = async () => { hold(); tries++; count(false); board.onMove = null; app.tools(); const m = new Chess(fen).move(mv(answer())); board.play(fen, m); board.arrows = [[uci(m), '#1c7a4a']]; board.draw(); talk.coach(`정답은 ${josa(say(m), '이에요', '예요')}. ${THEMES[z.theme].what}`, {speak: false}); talk.offer(['다음 퍼즐', next, 'next']); };
  const hint = () => { tries++; const q = answer().slice(0, 2), g = new Chess(fen).get(q); talk.coach(tries > 1 ? `${q}에 있는 ${josa(NAME[g.type], '을', '를')} 움직여요.` : `${themeName(z.theme)} 문제예요. ${josa(NAME[g.type], '이', '가')} 할 수 있는 일을 살펴보세요.`, {speak: false}); };
  const ready = () => { board.onMove = attempt; app.tools(tool('힌트', hint, 'hint'), tool('정답 보기', reveal, 'check')); talk.offer(); talk.about({fen, scene: 'puzzle'}); talk.ask('막히면 코치에게 물어보세요'); };
  const attempt = async m => {
    talk.stop(); const before = fen, c = board.play(fen, m); let ok = uci(m) === answer() || c.isCheckmate(); board.onMove = null;
    if (!ok && z.own) { try { ok = (await facts(before, m)).d.loss < 40; } catch {} if (!alive()) return; }
    if (!ok) { tries++; count(false); app.status('다른 수가 더 좋아요.'); const again = () => { talk.stop(); board.set(before); app.status(`${COL[me]} 기물 차례예요.`); ready(); }; const o = () => talk.offer(['다시 해 볼게요', again, 'redo'], ['정답을 볼래요', () => { board.set(before); reveal(); }, 'check']);
      talk.coach('아쉬워요. 이 수를 고른 이유를 말해 주면 어디서 갈라졌는지 같이 볼게요.', {speak: false}); talk.about({fen: before, m, scene: 'puzzle', src: '퍼즐', after: o}); talk.ask('왜 이 수를 골랐는지 말해 보세요'); o(); return; }
    fen = c.fen(); if (z.own || c.isGameOver() || step + 1 >= z.sol.length) return solved();
    await wait(calm.matches ? 0 : 420); if (!alive()) return; const r = c.move(mv(z.sol[step + 1])); fen = c.fen(); step += 2; board.set(fen, r, true); app.status('맞았어요. 이어서 다음 수를 찾아보세요.'); ready();
  };
  app.leave(hold); if (z.own) return ready();
  wait(calm.matches ? 0 : 650).then(() => { if (!alive()) return; const c = new Chess(fen), r = c.move(mv(z.sol[0])); fen = c.fen(); step = 1; board.set(fen, r, true); ready(); });
};
