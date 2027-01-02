// 기초 마무리 연습. 이기거나 비기는 국면을 엔진과 끝까지 둔다
import {Chess} from '../../vendor/chess.js';
import {h, p, tool, wait, calm} from '../ui.js';
import {S, save} from '../state.js';
import {analyse, warm} from '../engine.js';
import {uci, mv, line} from '../tactics.js';
import {NAME, say, doing, josa} from '../words.js';
import {track} from '../plan.js';
import {reward, upNext} from '../reward.js';
import {DRILLS, drill, tip, drawn, press} from '../endings.js';
import {ko} from '../lang.js';

const LOST = 250; // 이만큼 기울면 이기던(비기던) 국면이 바뀐 것. 킹폰 완전 표와 200개 국면에서 모두 맞았다
const did = id => S.drills?.[id]?.ok || 0;

/* 방금 말한 원리와 같은 방향의 수를 고른다. 이기는 수 가운데 원리를 이루는 수, 없으면 엔진의 첫 수 */
function advice(id, c, lines) {
  const said = tip(id, c), piece = /내 킹을/.test(said) && /데려오/.test(said) || /bring your king over/.test(said) ? 'k' : {rooks: 'r', queen: 'q', rook: 'r'}[id], all = lines.map(l => ({l, m: line(c.fen(), l.pv, 1)[0]}));
  const fit = piece ? all.filter(({l, m}) => l.cp > LOST && m.piece === piece) : [];
  return (fit.find(({m}) => tip(id, new Chess(m.after)) !== said) || fit[0] || all[0]).m;
}

export default (app, id) => {
  warm();
  const {board, talk} = app, alive = app.alive(), d = drill(id) || DRILLS.find(d => !did(d.id)) || DRILLS[0], black = d.me === 'b';
  const start = d.fens[did(d.id) % d.fens.length], c = new Chess(start), seen = new Set();
  let hints = 0, shown = null, mine = 0, taken = null, over = false;
  talk.head.append(h(1, d.name), p(d.goal === 'draw' ? ko`검은 기물로 비기면 성공이에요. 상대는 폰을 승진시키려고 해요.` : d.goal === 'promote' ? ko`폰이 잡히지 않고 승진하면 성공이에요. 상대는 끝까지 막아요.` : ko`체크메이트로 끝내면 성공이에요. 상대는 끝까지 버텨요.`, 'small'));
  board.flip = black; board.me = d.me;

  const again = () => app.go('basics', d.id), last = () => c.history({verbose: true}).at(-1) || null;
  const back = () => { // 내가 두기 전으로
    talk.stop(); over = false; taken = null; do c.undo(); while (c.history().length && c.turn() !== d.me);
    board.set(c.fen(), last()); turn();
  };
  const slip = text => { over = true; board.onMove = null; app.tools(); app.status(ko`한 수 앞에서 다시 해 볼 수 있어요.`); talk.coach(text); talk.offer([ko`한 수 앞에서 다시`, back, 'undo'], [ko`처음부터 다시`, again, 'redo', 'quiet']); };
  const hint = async () => {
    const fen = c.fen(); hints++;
    if (hints === 1) return talk.coach(tip(d.id, c));
    let L; try { L = shown?.fen === fen ? null : await analyse(fen, {depth: 12, multi: 12}); } catch { return talk.coach(ko`체스 엔진을 불러오지 못해서 지금은 힌트를 줄 수 없어요.`, {speak: false}); }
    if (!alive() || c.fen() !== fen || over) return; if (L) shown = {fen, m: advice(d.id, c, L)}; const {m} = shown;
    if (hints === 2) return talk.coach(ko`이번에는 ${josa(NAME[m.piece], '을', '를')} 움직여 보세요.`);
    const look = black ? ko`흰 킹의 앞길을 어떻게 막는지` : d.goal === 'promote' ? ko`폰의 길을 어떻게 여는지` : ko`검은 킹의 어느 칸을 막는지`;
    board.arrows = [[uci(m), 'var(--good)']]; board.draw(); talk.coach(ko`초록 화살표를 보세요. ${josa(doing(m), '이에요', '예요')}. 이 수가 ${look} 생각해 보고 두세요.`);
  };
  const turn = () => {
    hints = 0; board.arrows = []; board.draw(); app.status(ko`내 차례, ${black ? ko`검은` : ko`흰`} 기물이에요.`);
    app.tools(...(c.history({verbose: true}).some(m => m.color === d.me) ? [tool(ko`한 수 무르기`, back, 'undo')] : []), tool(ko`힌트`, hint, 'hint'), tool(ko`처음부터 다시`, again, 'redo'));
    talk.offer(); talk.about({fen: c.fen(), scene: 'basics', ask: 'question'}); talk.ask(ko`막히면 코치에게 물어보세요`); board.onMove = moved;
    if (mine && mine % 10 === 0) { mine++; talk.coach(tip(d.id, c), {speak: false}); }
  };
  const won = () => {
    over = true; board.onMove = null; board.arrows = []; board.draw(); app.tools(); talk.ask('', false);
    S.drills ??= {}; S.drills[d.id] = {ok: did(d.id) + 1, t: Date.now()}; save();
    app.status(d.goal === 'draw' ? ko`비겼어요. 성공이에요.` : d.goal === 'promote' ? ko`승진했어요. 성공이에요.` : ko`체크메이트! 성공이에요.`);
    if (d.goal === 'draw') talk.coach(drawn(c, taken), {speak: false}); talk.coach(d.done);
    const rest = DRILLS.find(x => !did(x.id)), next = upNext(app) || (rest && [rest.name, () => app.go('basics', rest.id), 'next']);
    if (!reward(app, track('drill', t => t.id === d.id))) talk.offer(next, [ko`한 번 더 해 보기`, again, 'redo', next ? 'quiet' : ''], [ko`연습으로`, () => app.go('learn'), 'puzzle', 'quiet']);
  };
  /* 끝났으면 결과를 말하고 true */
  const ended = () => {
    if (!c.isGameOver()) return false;
    if (c.isCheckmate()) { if (c.turn() !== d.me) won(); else slip(ko`체크메이트를 당했어요.`); return true; }
    if (d.goal === 'draw') won(); else slip(ko`${drawn(c, taken)} 이기던 판이었으니 한 수 앞에서 다시 해 봐요.`);
    return true;
  };
  const moved = async m => {
    board.onMove = null; talk.stop(); talk.offer(); mine++; board.arrows = []; const r = c.move(uci(m)); board.set(c.fen(), r, true); app.status(ko`상대가 생각하고 있어요.`);
    if (ended()) return;
    if (r.promotion && d.goal === 'promote' && 'qr'.includes(r.promotion) && !(c.attackers(r.to, 'b').length && !c.attackers(r.to, 'w').length)) return won();
    if (d.goal !== 'win') {
      let L; try { L = await analyse(c.fen(), {depth: 14}); } catch { return broken(); } if (!alive()) return;
      if (d.goal === 'promote' && -L[0].cp < LOST) return slip(ko`이 수를 두면 검은 킹이 막아서 비겨요. ${why()}`);
      if (d.goal === 'draw' && L[0].cp > LOST) return slip(ko`이 수를 두면 흰 킹이 앞자리를 차지해서 폰이 승진해요. ${why()}`);
    }
    foe();
  };
  // 잘못 둔 수를 무른 국면에서 원리를 고른다
  const why = () => { const m = c.undo(), t = tip(d.id, c); c.move(uci(m)); return t; };
  const broken = () => { app.status(ko`체스 엔진을 불러오지 못했어요.`); talk.offer([ko`다시 시도하기`, foe, 'redo']); };
  const foe = async () => {
    const fen = c.fen(); talk.offer(); let L;
    try { [L] = await Promise.all([analyse(fen, {depth: 12, multi: d.goal === 'draw' ? 10 : 1}), wait(calm.matches ? 0 : 450)]); } catch { if (alive()) broken(); return; }
    if (!alive() || c.fen() !== fen) return;
    const r = c.move(mv(d.goal === 'draw' ? press(fen, L, seen) : L[0].pv[0])); seen.add(c.fen().split(' ').slice(0, 2).join(' '));
    board.set(c.fen(), r, true); taken = r.captured || null; if (ended()) return;
    turn(); app.status(ko`상대는 ${say(r)}. 내 차례예요.`);
    if (r.captured === 'r' && d.id === 'rooks') { talk.coach(ko`룩 하나를 잃었어요. 그래도 남은 룩 하나와 킹으로 이길 수 있어요. 이어서 두거나 한 수 물러도 돼요.`); talk.offer([ko`한 수 앞에서 다시`, back, 'undo']); }
  };

  board.set(start); talk.coach(d.ask);
  if (c.turn() === d.me) turn(); else { app.status(ko`상대가 먼저 둬요.`); foe(); }
};
