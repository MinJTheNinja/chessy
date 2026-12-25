import {Chess} from '../../vendor/chess.js';
import {el, h, p, act, tool, choice, wait, calm} from '../ui.js';
import {S, save} from '../state.js';
import {ruler} from '../ruler.js';
import {facts, reply, analyse, warm} from '../engine.js';
import {uci, mv, motif} from '../tactics.js';
import {note, rate, setElo, phrase} from '../notes.js';
import {say, NAME, themeName, josa} from '../words.js';
import {track, opponent} from '../plan.js';
import {MIN, MAX} from '../strength.js';

export default (app, arg) => { warm(); if (S.game && arg !== 'new') return game(app); if (arg === 'now') { begin(); return game(app); } setup(app); };
function begin() { const s = S.setup; S.game = {id: Date.now().toString(36), mv: [], ev: [], elo: s.elo, me: s.me === 'r' ? (Math.random() < .5 ? 'w' : 'b') : s.me, ask: s.ask, helped: false}; save(); }

function setup(app) {
  const {board, talk} = app; app.node.classList.add('setting'); board.set(new Chess().fen()); app.status(''); app.tools(); if (!S.game && S.me.known && !S.games.length && S.setup.elo === 800) S.setup.elo = opponent(S.me.elo);
  talk.put(h(1, '어떤 상대와 둘까요?'), p('자를 끌어서 상대의 Elo를 정해 주세요.', 'small'), ruler({min: MIN, max: MAX, value: S.setup.elo, label: '상대 Elo', onchange: v => { S.setup.elo = v; save(); }}),
    el('p', {className: 'sentence'}, choice('내 기물', [['w', '흰 기물'], ['b', '검은 기물'], ['r', '아무 기물']], S.setup.me, v => { S.setup.me = v; save(); }), '로 두고, 코치는 ', choice('코치가 이유를 묻는 때', [['key', '중요한 순간에만'], ['all', '모든 수마다'], ['no', '묻지 말고 끝난 뒤에']], S.setup.ask, v => { S.setup.ask = v; save(); }), ' 이유를 이야기해요.'),
    el('button', {type: 'button', className: 'main', textContent: '대국 시작', onclick: () => { begin(); app.render(); }}),
    p('상대의 Elo는 체스 엔진끼리 둔 대국으로 맞춘 추정값이에요. Chess.com이나 Lichess 점수와는 다를 수 있어요.', 'small tail'));
}

function game(app) {
  const {board, talk} = app, G = S.game, c = new Chess(); let last = null, before = null, stops = -9; const fens = [];
  for (const u of G.mv) { fens.push(c.fen()); last = c.move(mv(u)); } board.flip = G.me === 'b'; board.set(c.fen(), last);
  const alive = app.alive(), moves = el('p', {className: 'moves'}), mine = () => c.turn() === G.me, lastMine = () => fens.length - (mine() ? 2 : 1);
  const list = () => { moves.textContent = c.history().map((s, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + s).join(' '); moves.scrollTop = 1e4; };
  const over = () => c.isGameOver() || G.quit; if (over()) return finish(app, G, c, fens);
  talk.head.append(h(1, `Elo ${G.elo} 상대와 한 판`), moves);
  const undo = tool('한 수 무르기', () => { const n = mine() ? 2 : 1; if (G.mv.length < n) return; if (busy) return; talk.stop(); for (let i = 0; i < n; i++) { G.mv.pop(); fens.pop(); c.undo(); } G.ev.length = Math.min(G.ev.length, G.mv.length + 1 >> 1); G.helped = true; save(); last = c.history({verbose: true}).at(-1) || null; board.set(c.fen(), last); next(); }, 'undo');
  const hint = tool('힌트', async () => { if (!mine() || busy) return; const fen = c.fen(); G.helped = true; save(); let L; try { L = await analyse(fen); } catch { return; } if (!alive() || c.fen() !== fen) return; const k = motif(fen, L[0].pv), piece = c.get(L[0].pv[0].slice(0, 2)).type;
    talk.coach(k ? `이 자리에는 ${josa(themeName(k), '이', '가')} 숨어 있어요. ${josa(NAME[piece], '을', '를')} 눈여겨보세요.` : `당장 잡을 것보다 자리를 볼 때예요. ${josa(NAME[piece], '을', '를')} 더 좋은 칸으로 옮길 수 있을까요?`); }, 'hint');
  const quit = tool('기권', () => { if (quit.dataset.sure) { G.quit = true; save(); app.render(); } else { quit.dataset.sure = 1; talk.coach('한 번 더 누르면 기권해요.', {speak: false}); setTimeout(() => delete quit.dataset.sure, 4000); } }, 'resign');
  app.tools(undo, hint, tool('판 돌리기', () => { board.flip = !board.flip; board.draw(); }, 'flip'), quit);
  let busy = false;
  const past = () => { const i = lastMine(); return i >= 0 ? {fen: fens[i], m: new Chess(fens[i]).move(mv(G.mv[i]))} : null; };
  const settle = () => { const o = past(); talk.offer(); talk.about(o ? {...o, scene: 'game', src: '컴퓨터 대국'} : {fen: c.fen(), scene: 'game'}); talk.ask(o ? '방금 둔 수의 이유나 궁금한 점을 말해 보세요' : '궁금한 점을 말해 보세요'); };
  const commit = m => { busy = false; talk.stop(); fens.push(c.fen()); last = c.move(uci(m)); G.mv.push(uci(m)); save(); next(); };
  const back = () => { busy = false; G.helped = true; save(); talk.stop(); board.set(c.fen(), last); next(); };
  const chosen = async m => {
    board.onMove = null; busy = true; const fen = c.fen(); board.play(fen, m); talk.stop();
    const stop = text => { talk.coach(text, {face: 'coach1'}); const o = () => talk.offer(['이대로 둘게요', () => commit(m), 'check'], ['다른 수를 찾아볼게요', back, 'undo']); talk.about({fen, m, scene: 'game', src: '컴퓨터 대국', after: o}); talk.ask('떠오른 그대로 말해 주세요'); o(); };
    const ev = f => { G.ev[G.mv.length >> 1] = (G.me === 'w' ? 1 : -1) * Math.max(-1000, Math.min(1000, f.mine.cp)); note(fen, m, f, '컴퓨터 대국'); };
    if (G.ask === 'all') { stop(`${say(m)}. 어떤 생각으로 골랐어요?`); facts(fen, m).then(f => { if (alive()) ev(f); }).catch(() => {}); return; }
    let f; try { f = await facts(fen, m); } catch { if (alive()) commit(m); return; } if (!alive()) return; ev(f);
    // 실력이 낮을수록 더 큰 실수에서만 멈추고, 연달아 멈추지 않는다
    const e = S.me.elo || G.elo, limit = e < 800 ? 260 : e < 1200 ? 190 : 130, ply = G.mv.length;
    if (G.ask === 'key' && f.d.loss >= limit && (ply - stops > 5 || f.d.loss > limit * 2.5) && !new Chess(board.game.fen()).isGameOver()) { stops = ply; stop(ply % 4 ? '잠깐, 여기는 중요한 순간이에요. 왜 이 수를 골랐어요?' : '한 번만 멈춰 볼게요. 이 수를 두면 상대는 어떻게 나올까요?'); } else commit(m);
  };
  const next = async () => {
    list(); if (over()) { save(); await wait(calm.matches ? 0 : 500); if (alive()) app.render(); return; }
    settle(); if (mine()) { app.status(last ? `상대: ${say(last)}. 내 차례예요.` : '첫 수를 둘 차례예요. 가운데를 차지하는 수부터 생각해 보세요.'); board.onMove = chosen; return; }
    app.status(`Elo ${G.elo} 상대가 생각하고 있어요.`); board.onMove = null; const fen = c.fen(), len = G.mv.length;
    try { const [u] = await Promise.all([reply(fen, G.elo), wait(450 + Math.random() * 700)]); if (!alive() || G.mv.length !== len || c.fen() !== fen) return; fens.push(fen); last = c.move(mv(u)); G.mv.push(u); save(); board.set(c.fen(), last, true); next(); }
    catch { if (alive()) app.status('체스 엔진을 불러오지 못했어요. 새로고침해 주세요.'); }
  };
  if (!G.mv.length) talk.coach(G.ask === 'no' ? '편하게 두세요. 끝난 뒤에 같이 돌아볼게요.' : '두면서 궁금한 게 생기면 언제든 말을 걸어 주세요.', {face: 'coach1', speak: false}); next();
}

function finish(app, G, c, fens) {
  const {board, talk} = app, win = c.isCheckmate() && c.turn() !== G.me, lose = G.quit || (c.isCheckmate() && !win), score = win ? 1 : lose ? 0 : .5, long = G.mv.length >= 16, F = new Set(fens), wrong = S.notes.filter(n => F.has(n.fen) && n.theme).reverse();
  board.arrows = []; board.set(c.fen(), c.history({verbose: true}).at(-1)); app.status(''); app.tools(tool('판 돌리기', () => { board.flip = !board.flip; board.draw(); }, 'flip')); talk.ask('', false);
  if (!G.closed) { G.closed = true; if (long || c.isCheckmate()) { S.games.unshift({id: G.id, t: Date.now(), elo: G.elo, me: G.me, score, mv: G.mv}); if (!S.me.known) { G.first = Math.max(400, Math.round((G.elo + (win ? 100 : lose ? -150 : 0) - (G.helped ? 100 : 0)) / 50) * 50); setElo(G.first); } else if (!G.helped) G.delta = rate(G.elo, score); G.tracked = track('game'); } save(); }
  talk.put(h(1, win ? '체크메이트, 이겼어요' : lose ? '이번 판은 졌어요' : '비겼어요'));
  if (G.first) talk.put(p(`이 한 판으로 보면 지금 Elo는 ${G.first}쯤이에요. 학습 플랜에서 언제든 고칠 수 있어요.`)); else if (G.delta) talk.put(p(`내 Elo는 ${S.me.elo}이에요. 이번 판으로 ${G.delta > 0 ? '+' : ''}${G.delta} 바뀌었어요.`)); else if (G.helped && long) talk.put(p('무르기나 힌트를 쓴 판이라 Elo는 그대로 뒀어요.', 'small'));
  const ev = Array.from(G.ev, (v, i) => [i, v ?? 0]);
  if (ev.length > 2) { const x = i => i / (ev.length - 1) * 400, y = v => 50 - v / 1000 * 46, d = el('figure', {className: 'flow'}); d.innerHTML = `<svg viewBox="0 0 400 100" preserveAspectRatio="none" role="img" aria-label="수마다의 형세. 위쪽이 흰 기물에게 유리"><path class="area" d="M0 50L${ev.map(([i, v]) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}L400 50Z"/><line x1="0" x2="400" y1="50" y2="50"/></svg>`; d.append(el('figcaption', {textContent: '형세 흐름. 위쪽은 흰 기물, 아래쪽은 검은 기물이 좋을 때예요.'})); talk.put(d); }
  if (wrong.length) talk.put(h(2, `다시 볼 장면 ${wrong.length}개`), scenes(app, wrong)); else talk.put(p(long ? '크게 흔들린 수가 없었어요. 다음에는 Elo를 50쯤 올려 보세요.' : '짧은 판이라 분석할 장면이 없어요.'));
  talk.offer(wrong.length && ['이 실수로 퍼즐 풀기', () => app.go('puzzle', 'mine'), 'puzzle'], G.tracked || S.plan ? ['학습 플랜으로', () => app.go('plan'), 'plan'] : ['내 학습 플랜 만들기', () => app.go('plan'), 'plan'], ['새로 한 판', () => { S.game = null; save(); app.go('play', 'new'); }, 'play']);
}
export const scenes = (app, L) => el('ul', {className: 'scenes'}, L.map(n => el('li', {}, el('button', {type: 'button', onclick: () => app.go('moment', n)}, el('b', {textContent: n.move}), el('span', {textContent: phrase(n) + '.' + (n.why ? ` “${n.why}”` : '')})))));
