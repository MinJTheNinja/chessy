import {Chess} from '../../vendor/chess.js';
import {el, h, p, tool, icon, choice, wait, calm} from '../ui.js';
import {S, save} from '../state.js';
import {ruler} from '../ruler.js';
import {facts, reply, analyse, look, ahead, warm, watchEngine} from '../engine.js';
import * as tactics from '../tactics.js';
import {note, rate, setElo} from '../notes.js';
import {say, doing, NAME, themeName, josa} from '../words.js';
import {track, opponent} from '../plan.js';
import {MIN, MAX} from '../strength.js';
import {spoken} from '../moves.js';
import review, {pick, winning, ending} from './review.js';
import {door, sitter} from '../door.js';
import {ko} from '../lang.js';

const {uci, mv, motif} = tactics, SRC = '컴퓨터 대국', MOST = 5; // 한 판에 코치가 멈추는 횟수의 한도
const sr = t => el('span', {className: 'sr', textContent: t}), shown = t => el('span', {textContent: t, aria: {hidden: 'true'}});

export default (app, arg) => {
  warm(); if (S.game && arg !== 'new') return game(app);
  if (arg === 'now') { begin(); game(app); return app.board.focus(); }
  setup(app);
};
function begin() { const s = S.setup; S.game = {id: Date.now().toString(36), t: Date.now(), mv: [], ev: [], lo: [], stops: 0, elo: s.elo, me: s.me === 'r' ? (Math.random() < .5 ? 'w' : 'b') : s.me, ask: s.when, flags: [], helped: false}; save(); }

function setup(app) {
  const {board, talk} = app; app.node.classList.add('setting'); board.set(new Chess().fen()); if (!S.game && S.me.known && !S.games.length && S.setup.elo === 800) S.setup.elo = opponent(S.me.elo);
  talk.put(h(1, ko`어떤 상대와 둘까요?`), ruler({min: MIN, max: MAX, value: S.setup.elo, label: ko`상대 Elo`, onchange: v => { S.setup.elo = v; save(); }}),
    el('p', {className: 'sentence'}, choice(ko`내 기물`, [['w', ko`흰 기물`], ['b', ko`검은 기물`], ['r', ko`아무 기물`]], S.setup.me, v => { S.setup.me = v; save(); }), ko`로 두고, 코치는 `, choice(ko`코치가 말하는 때`, [['call', ko`내가 부를 때만`], ['key', ko`중요한 순간에 먼저`], ['all', ko`모든 수마다 먼저`]], S.setup.when, v => { S.setup.when = v; save(); }), ko` 이야기해요.`),
    el('button', {type: 'button', className: 'main', textContent: ko`대국 시작`, onclick: () => { begin(); app.render(); board.focus(); }}),
    p(ko`상대의 Elo는 추정값이라 Chess.com이나 Lichess 점수와 다를 수 있어요.`, 'small tail'));
}

/* 코치의 한마디. 엔진 없이 지금 판만 보고 할 일을 하나 짚는다. 수를 알려 주지는 않는다 */
function guide(c, me, ask) {
  if (ask !== 'key' && ask !== 'all') return ko`저는 조용히 있을게요. 궁금하거나 생각을 나누고 싶을 때 불러 주세요.`;
  const n = c.history().length, all = c.board().flat().filter(Boolean), big = all.filter(p => !'pk'.includes(p.type));
  if (n < 2) return ko`${me === 'w' ? ko`첫 수예요. 가운데를 차지하는 수부터 생각해 보세요. ` : ''}궁금한 게 생기면 언제든 말을 걸어 주세요.`;
  if (c.isCheck()) return ko`체크예요. 피하기, 막기, 잡기 가운데 무엇이 되는지 하나씩 세어 보세요.`;
  if (c.moves().some(m => m.startsWith('O-O'))) return ko`지금 캐슬링할 수 있어요. 킹을 먼저 챙길지 생각해 보세요.`;
  const home = {w: ['b1', 'c1', 'f1', 'g1'], b: ['b8', 'c8', 'f8', 'g8']}[me].filter(q => { const p = c.get(q); return p?.color === me && p.type === ('bg'.includes(q[0]) ? 'n' : 'b'); }).length;
  if (n < 24 && home > 1) return ko`나이트와 비숍 ${home}개가 아직 처음 자리에 있어요. 하나씩 꺼내 보세요.`;
  if (big.length <= 5 && !big.some(p => p.type === 'q')) return ko`기물이 많이 줄었어요. 이제 킹도 앞으로 나와 폰을 도울 때예요.`;
  return ko`상대가 방금 둔 수로 무엇을 노리는지부터 살펴보세요.`;
}

function game(app) {
  const {board, talk} = app, G = S.game, c = new Chess(), fens = [], alive = app.alive(); let last = null, busy = false, marks = new Set(), word = null, hints = {fen: '', n: 0}, chat = null, heard = -1; // chat: 지금 이야기하고 있는 내 수, heard: 이미 이야기한 수
  for (const u of G.mv) { fens.push(c.fen()); last = c.move(mv(u)); }
  board.flip = G.me === 'b'; board.me = G.me; board.set(c.fen(), last); G.ev ||= []; G.lo ||= []; G.stops ??= 0; G.flags ||= [];
  const mine = () => c.turn() === G.me, over = () => c.isGameOver() || G.quit;
  if (over()) return finish(app, G, c, fens);
  const moves = el('p', {className: 'moves'}), list = () => { moves.replaceChildren(...c.history().flatMap((s, i) => [i % 2 ? '' : `${i / 2 + 1}. `, G.flags.includes(i) ? el('b', {className: 'flagged', textContent: s}) : s, ' '])); moves.scrollTop = 1e4; };
  talk.head.append(h(1, ko`Elo ${G.elo} 상대와 한 판`), moves);

  const undo = tool(ko`한 수 무르기`, () => {
    const n = mine() ? 2 : 1; if (busy || G.mv.length < n) return; talk.stop(); chat = null; for (let i = 0; i < n; i++) { G.mv.pop(); fens.pop(); c.undo(); }
    G.ev.length = Math.min(G.ev.length, count()); G.lo.length = Math.min(G.lo.length, count()); G.flags = G.flags.filter(x => x < G.mv.length); G.helped = true; save(); last = c.history({verbose: true}).at(-1) || null; board.set(c.fen(), last); next();
  }, 'undo');
  const hint = tool(ko`힌트`, async () => {
    if (!mine() || busy) return; const fen = c.fen(); G.helped = true; save(); hints = hints.fen === fen ? {fen, n: hints.n + 1} : {fen, n: 0}; const {n} = hints;
    const rest = fen.split(' '); rest[1] = rest[1] === 'w' ? 'b' : 'w'; rest[3] = '-';
    // 내가 한 수 쉬었을 때 상대가 둘 최선의 수. 지금 어떤 위협이 있는지 본다
    let top, threat = null; try { top = await look(fen); if (!c.isCheck()) threat = (await analyse(rest.join(' '), {depth: 10}))[0] || null; } catch { return talk.coach(ko`체스 엔진을 불러오지 못해서 지금은 힌트를 줄 수 없어요.`, {speak: false}); }
    if (!alive() || c.fen() !== fen) return; const k = motif(fen, top[0].pv), who = NAME[c.get(top[0].pv[0].slice(0, 2)).type];
    talk.coach(tactics.hint?.(fen, top, threat, n) || (c.isCheck() ? ko`지금은 체크예요. 킹이 피하거나, 막거나, 공격한 기물을 잡아야 해요.` : k ? ko`이 자리에는 ${josa(themeName(k), '이', '가')} 숨어 있어요. ${josa(who, '을', '를')} 눈여겨보세요.` : ko`${josa(who, '을', '를')} 더 좋은 칸으로 옮길 수 있을까요?`));
  }, 'hint');
  const flip = tool(ko`판 돌리기`, () => { board.flip = !board.flip; board.draw(); }, 'flip');
  const seat = door(app, {who: sitter(G.elo), high: true}), quit = tool(ko`기권`, () => { if (quit.dataset.sure) { G.quit = true; delete G.pending; save(); app.render(); } else { quit.dataset.sure = 1; talk.coach(ko`한 번 더 누르면 기권해요.`, {speak: false}); setTimeout(() => delete quit.dataset.sure, 4000); } }, 'resign');

  // 자주 쓰는 둘만 꺼내 두고 나머지는 접어 둔다. 접힌 것도 말로는 부를 수 있다
  flip.append(el('span', {textContent: ko`판 돌리기`})); quit.append(el('span', {textContent: ko`기권`})); let opened = false;
  const more = tool(ko`더 보기`, () => { opened = !opened; kit(); }, 'more');
  const kit = () => { undo.hidden = hint.hidden = opened; flip.hidden = quit.hidden = !opened; more.replaceChildren(icon(opened ? 'close' : 'more')); more.setAttribute('aria-label', opened ? ko`접기` : ko`더 보기`); more.title = opened ? ko`접기` : ko`더 보기`; more.setAttribute('aria-expanded', opened); return [undo, hint, seat, flip, quit, more]; };

  const count = () => (G.me === 'w' ? G.mv.length + 1 : G.mv.length) >> 1; // 지금까지 내가 둔 수
  const topic = (i, m, ask) => ({fen: fens[i] ?? c.fen(), m, ply: i, gid: G.id, scene: 'game', src: SRC, ask});
  // 방금 둔 내 수에서 형세가 크게 갈렸으면 작은 표시만 남긴다. 누르기 전에는 아무 말도 하지 않는다
  const flag = () => { const ply = G.mv.length - (mine() ? 2 : 1); talk.offer(G.flags.includes(ply) && ply !== heard && [ko`방금 수 이야기하기`, () => discuss(ply), 'dot', 'mark']); };
  const discuss = ply => {
    const m = new Chess(fens[ply]).move(mv(G.mv[ply])); chat = heard = ply; talk.stop(); talk.offer(); talk.coach(ko`${josa(doing(m), '은', '는')} 어떤 생각이었어요?`);
    talk.about({...topic(ply, m, 'why'), after: () => talk.offer([ko`무르고 다시 둘게요`, () => { chat = null; if (!mine()) return settle(); undo.click(); }, 'undo'], [ko`이어서 둘게요`, () => { chat = null; settle(); }, 'next', 'quiet'])}); talk.ask(ko`떠오른 그대로 말해 주세요`);
  };
  const settle = () => {
    if (chat !== null) return; flag(); const i = G.mv.length - (mine() ? 2 : 1), m = i >= 0 ? new Chess(fens[i]).move(mv(G.mv[i])) : null;
    // 내 차례의 질문은 지금 판을 보고 답한다. 방금 둔 수는 이유를 말할 때만 쓴다
    talk.about(!m ? {fen: c.fen(), scene: 'game'} : mine() ? {fen: c.fen(), scene: 'game', src: SRC, gid: G.id, last: {fen: fens[i], m, ply: i}} : topic(i, m, 'why'));
    talk.ask(m ? ko`이유나 궁금한 점을 말해 보세요` : ko`궁금한 점을 말해 보세요`);
  };
  // 엔진을 처음 받을 때는 오래 걸릴 수 있어서, 멈춘 게 아니라고 알려 준다
  const waiting = () => {
    let off; const was = app.says.textContent, bar = shown(''), once = sr(ko`체스 엔진을 준비하고 있어요. 처음에는 조금 걸려요.`);
    const show = ({state, part}) => {
      if (!alive()) return; if (state !== 'loading') { if (bar.isConnected) app.status(was); return; }
      bar.textContent = ko`체스 엔진을 준비하고 있어요. ${Math.round(part * 100)}%`; if (!bar.isConnected) app.says.replaceChildren(bar, once);
    };
    const t = setTimeout(() => { off = watchEngine(show); }, 600); return () => { clearTimeout(t); off?.(); };
  };
  const commit = m => { busy = false; chat = null; talk.deafen(); delete G.pending; board.trying = false; board.draw(); fens.push(c.fen()); last = c.move(uci(m)); G.mv.push(uci(m)); save(); next(); };
  const back = () => { busy = false; delete G.pending; G.helped = true; save(); talk.stop(); board.set(c.fen(), last); next(); };
  const chosen = async m => {
    const fen = c.fen(), ply = G.mv.length, at = count(), who = S.me.elo || G.elo; board.onMove = null; busy = true; G.pending = uci(m); save(); board.play(fen, m); board.tell(ko`내 ${spoken(m)}`); talk.deafen();
    const stop = text => {
      talk.stop(); board.trying = true; board.draw(); app.status(ko`아직 두기 전이에요. 이대로 둘까요?`); app.tools(flip); if (word?.parentNode === talk.log.lastChild) word.parentNode.remove(); const line = talk.coach(text).parentNode, tidy = () => { if (!line.nextSibling) line.remove(); }; // 답하지 않은 물음은 쌓아 두지 않는다
      const o = () => talk.offer([ko`이대로 둘게요`, () => { tidy(); commit(m); }, 'check'], [ko`다른 수를 찾아볼게요`, () => { tidy(); back(); }, 'undo']); talk.about({...topic(ply, m, 'why'), fen, after: o}); talk.ask(ko`떠오른 그대로 말해 주세요`); o();
    };
    const quiet = G.ask !== 'key' && G.ask !== 'all', limit = () => (who < 800 ? 24 : who < 1200 ? 18 : 13) + (quiet ? 0 : G.stops * 3);
    const mark = f => { const w = winning(f.top[0].cp) - winning(f.mine.cp); G.ev[at] = (G.me === 'w' ? 1 : -1) * Math.max(-1000, Math.min(1000, f.mine.cp)); G.lo[at] = Math.max(0, Math.round(w)); note(fen, m, f, SRC, {gid: G.id, ply}); return w; };
    const job = facts(fen, m); job.catch(() => {});
    // 판정을 기다리지 않고 둔 수도 나중에 적어 둔다. 그새 물렀으면 버린다
    const later = () => { const t = job.then(f => { if (S.game === G && (G.mv[ply] ? G.mv[ply] === uci(m) && fens[ply] === fen : G.pending === uci(m))) { const w = mark(f); if (quiet && w >= limit() && !G.flags.includes(ply)) { G.flags.push(ply); if (alive() && G.mv[ply] && !over()) { list(); if (chat === null) flag(); } } save(); } }).catch(() => {}).then(() => marks.delete(t)); marks.add(t); };
    const asked = G.stopped === ply, gap = ply - (G.stopped ?? -9), may = G.ask === 'key' && !board.game.isGameOver() && (asked || (gap >= 8 && G.stops < MOST));
    if (quiet) { later(); commit(m); return; }
    if (G.ask === 'all') { stop(ko`${say(m)}. 어떤 생각으로 골랐어요?`); later(); return; }
    app.status(ko`수를 살펴보고 있어요.`); const slow = waiting(); let f; try { f = may ? await Promise.race([job, wait(asked ? 6000 : 1500)]) : null; } catch { if (alive()) commit(m); return; } finally { slow(); } if (!alive()) return; if (!f) { later(); return commit(m); }
    // 이길 가능성이 크게 바뀐 수에서만 멈춘다. 실력이 낮을수록, 이미 여러 번 멈췄을수록 더 큰 순간만 고른다
    const w = mark(f);
    // 코치가 물어보던 중에 새로고침했다면 멋대로 두지 않고 다시 묻는다
    if (asked || w >= limit()) {
      const Q = f.d.kind === 'allowed' ? [ko`잠깐만요. 이 수를 두면 상대는 어떻게 나올까요?`, ko`여기서 한 번만 멈춰 볼게요. 상대의 다음 수까지 봤나요?`] : [ko`잠깐, 여기는 중요한 순간이에요. 왜 이 수를 골랐어요?`, ko`두기 전에 하나만 물어볼게요. 이 수로 무엇을 하고 싶었어요?`, ko`이번 수는 천천히 봐요. 어떤 생각으로 골랐어요?`];
      const text = Q[(asked ? G.stops - 1 : G.stops) % Q.length]; if (!asked) G.stops++; G.stopped = ply; save(); stop(text);
    } else commit(m);
  };
  // 다른 말이 오가기 전까지는 같은 줄의 글만 바꾼다
  const lead = () => {
    for (const l of talk.log.querySelectorAll('.hand')) l.remove(); // 말로 둔 수는 상대가 둘 때까지만 보여 준다
    const t = guide(c, G.me, G.ask); if (word && !word.isConnected) word = null;
    if (word ? word.parentNode === talk.log.lastChild : !talk.log.children.length) { if (word) word.textContent = t; else word = talk.coach(t, {speak: false, quiet: G.mv.length > 1}); }
  };
  const next = async () => {
    list(); if (over()) { save(); await Promise.all([wait(calm.matches ? 0 : 700), Promise.race([Promise.all(marks), wait(3000)])]); if (alive()) app.render(); return; }
    app.tools(...kit()); settle();
    if (mine()) {
      if (last) app.says.replaceChildren(shown(ko`상대 ${say(last)}, 내 차례`.replace(/(으로|로)(?=,)/, '')), sr(ko`상대 ${spoken(last)} 내 차례예요.`)); else app.status(ko`내 차례예요.`);
      lead(); board.onMove = chosen; ahead(c.fen()); return; // 둘 때 기다리지 않게 미리 읽어 둔다
    }
    app.status(ko`상대가 생각하고 있어요.`); board.onMove = null; const fen = c.fen(), len = G.mv.length, slow = waiting();
    try { const [u] = await Promise.all([reply(fen, G.elo), wait(450 + Math.random() * 700)]); slow(); if (!alive() || G.mv.length !== len || c.fen() !== fen) return; fens.push(fen); last = c.move(mv(u)); G.mv.push(u); save(); board.set(c.fen(), last, true); next(); }
    catch { slow(); if (!alive()) return; app.status(ko`체스 엔진을 불러오지 못했어요.`); talk.offer([ko`다시 불러오기`, () => next(), 'redo']); }
  };
  if (!mine() && !G.mv.length) lead();
  // 두다가 새로고침했다면 그 수부터 이어 간다
  const held = mine() && G.pending && c.moves({verbose: true}).find(m => uci(m) === G.pending); if (!held) return next();
  list(); settle(); app.tools(...kit()); chosen(held);
}

/* 끝난 판을 기록하고 되짚기로 넘긴다 */
function finish(app, G, c, fens) {
  const end = G.quit ? 'resign' : ending(c), win = end === 'mate' && c.turn() !== G.me, lose = end === 'resign' || (end === 'mate' && !win), score = win ? 1 : lose ? 0 : .5, long = G.mv.length >= 16;
  const whole = G.lo.length && G.lo.length >= fens.filter((_, i) => (i % 2 === 0) === (G.me === 'w')).length && !G.lo.includes(null) && !G.lo.includes(undefined);
  let g = S.games.find(x => x.id === G.id); const fresh = {id: G.id, t: Date.now(), elo: G.elo, me: G.me, score, mv: G.mv, end, ...(whole ? {ev: G.ev, keys: pick(G, fens)} : {})};
  if (!G.closed) {
    G.closed = true;
    if (long || end === 'mate') { S.games.unshift(g = fresh); if (!S.me.known) { G.first = Math.max(400, Math.round((G.elo + (win ? 100 : lose ? -150 : 0) - (G.helped ? 100 : 0)) / 50) * 50); setElo(G.first); } else if (!G.helped) G.delta = rate(G.elo, score); G.tracked = track('game'); }
    save();
  }
  const elo = G.first ? ko`이 한 판으로 보면 지금 Elo는 ${G.first}쯤이에요. 연습 목표 화면에서 언제든 고칠 수 있어요.` : G.delta ? ko`내 Elo는 ${josa(String(S.me.elo), '이에요', '예요')}. 이번 판으로 ${G.delta > 0 ? '+' : ''}${G.delta} 바뀌었어요.` : G.helped && long ? ko`무르기나 힌트를 쓴 판이라 Elo는 그대로 뒀어요.` : '';
  review(app, g || fresh, {ended: true, line: elo, short: !long && end !== 'mate'});
}
