// 대국 되짚기. 형세 그림을 끌어 한 수씩 다시 보고, 중요한 순간 몇 개는 판에서 다시 둬 본다.
import {Chess} from '../../vendor/chess.js';
import {el, h, p, tool} from '../ui.js';
import {S, save} from '../state.js';
import {facts, analyse, warm} from '../engine.js';
import {uci, mv} from '../tactics.js';
import * as notes from '../notes.js';
import {caps, host} from '../voice.js';
import * as words from '../words.js';
import {makePlan} from '../plan.js';
import {slider} from '../ruler.js';
import {upNext} from '../reward.js';
import {send} from './dare.js';
import {ko, en, locale} from '../lang.js';

const {NAME, THEMES, say, josa} = words, RED = 'var(--bad)', GREEN = 'var(--good)';
export const winning = cp => 100 / (1 + Math.exp(-0.00368 * cp)); // 센티폰을 이길 가능성으로
const doing = m => words.doing?.(m) || ko`${say(m).split(',')[0]} 두는 수`, themeOf = n => notes.themeOf?.(n) ?? n.theme;

export const ending = c => c.isCheckmate() ? 'mate' : c.isStalemate() ? 'stalemate' : c.isInsufficientMaterial() ? 'material' : c.isThreefoldRepetition() ? 'repetition' : c.isDrawByFiftyMoves() ? 'fifty' : 'resign';
export function outcome(g, c) {
  const end = g.end || (g.score === .5 && ending(c) === 'resign' ? '' : ending(c)), foe = c.turn() !== g.me;
  return {
    mate: [ko`체크메이트, 이겼어요`, ''], resign: [ko`이번 판은 졌어요`, ko`기권으로 끝난 판이에요.`],
    stalemate: [ko`스테일메이트로 비겼어요`, ko`${en() ? foe ? "Your opponent's" : 'Your' : foe ? '상대' : '내'} 킹이 체크는 아닌데 둘 수 있는 수가 하나도 없었어요. 그러면 지는 게 아니라 비겨요.${foe ? ko` 많이 앞설 때는 상대 킹이 갈 칸을 하나 남겨 두세요.` : ''}`],
    repetition: [ko`같은 자리가 세 번 나와 비겼어요`, ko`똑같은 국면이 세 번 나오면 무승부예요. 앞서 있을 때는 같은 수를 되풀이하지 마세요.`],
    fifty: [ko`오십 수 규칙으로 비겼어요`, ko`서로 오십 수 동안 폰을 움직이지도, 기물을 잡지도 않으면 무승부예요.`],
    material: [ko`남은 기물이 적어 비겼어요`, ko`남은 기물로는 어느 쪽도 체크메이트할 수 없어서 무승부예요.`],
  }[end === 'mate' && g.score !== 1 ? '' : end] || (g.score ? [ko`비겼어요`, ''] : [ko`이번 판은 졌어요`, ko`체크메이트로 끝났어요. 진 판에 배울 장면이 더 많아요.`]);
}

/* 중요한 순간: 이길 가능성이 크게 떨어진 내 수. 가까이 붙은 장면은 하나만 남긴다 */
const FIRST = me => me === 'w' ? 0 : 1, noteAt = (fen, u) => S.notes.find(n => n.fen === fen && n.u === u);
export function pick(g, fens, most = 3) {
  const L = (g.lo || []).map((w, i) => ({ply: i * 2 + FIRST(g.me), w: w || 0})).filter(x => x.w >= 9 && fens[x.ply]).map(x => ({...x, score: x.w + (noteAt(fens[x.ply], g.mv[x.ply])?.why ? 6 : 0)})).sort((a, b) => b.score - a.score), out = [];
  for (const x of L) if (out.length < most && out.every(y => Math.abs(y.ply - x.ply) >= 6)) out.push(x);
  return out.map(x => x.ply).sort((a, b) => a - b);
}
export function replay(g) { const c = new Chess(), fens = [c.fen()], ms = []; for (const u of g.mv) { ms.push(c.move(mv(u))); fens.push(c.fen()); } return {c, fens, ms}; }

/* 형세가 저장되지 않은 옛 대국은 가볍게 다시 읽는다 */
async function scan(g, R, alive, seen) {
  const cp = [], cap = x => Math.max(-1000, Math.min(1000, x));
  for (const fen of R.fens) { const c = new Chess(fen); cp.push(c.isCheckmate() ? -10000 : c.isGameOver() ? 0 : (await analyse(fen, {depth: 9}))[0].cp); if (!alive()) return; seen(cp.length / R.fens.length); }
  const ev = [], lo = []; for (let i = FIRST(g.me); i < R.ms.length; i += 2) { ev.push((g.me === 'w' ? 1 : -1) * cap(-cp[i + 1])); lo.push(Math.max(0, Math.round(winning(cp[i]) - winning(-cp[i + 1])))); }
  g.ev = ev; g.keys = g.sample ? [] : pick({...g, lo}, R.fens); if (S.games.includes(g)) save();
}

/* 형세 그림. 그대로 손잡이가 된다: 끌거나 방향키로 한 수씩 */
function flow(g, R, seek) {
  const N = R.ms.length, line = el('div', {className: 'flow-line'}), needle = el('i', {className: 'needle'}), dots = el('div'), side = t => el('small', {textContent: t, aria: {hidden: 'true'}}), node = el('div', {className: 'flow'}, line, side(ko`내가 유리`), side(ko`상대가 유리`), dots, needle); let at = N;
  const words = k => k ? ko`${k + 1 >> 1}수째, ${R.ms[k - 1].color === g.me ? ko`내` : ko`상대`} ${say(R.ms[k - 1])}${g.keys?.includes(k) ? ko`. 다음이 중요한 순간` : ''}` : ko`첫 자리`;
  const show = k => { at = k; needle.style.left = k / N * 100 + '%'; node.setAttribute('aria-valuenow', k); node.setAttribute('aria-valuetext', words(k)); for (const d of dots.children) d.className = +d.dataset.k === k ? 'on' : ''; };
  const go = k => { k = Math.max(0, Math.min(N, Math.round(k))); if (k !== at) { show(k); seek(k); } };
  const jump = d => { const L = [0, ...(g.keys || []), N]; go(d > 0 ? L.find(k => k > at) ?? N : L.findLast(k => k < at) ?? 0); };
  slider(node, {get: () => at, set: go, step: 1}); for (const [k, v] of [['label', ko`한 수씩 다시 보기`], ['valuemin', 0], ['valuemax', N]]) node.setAttribute('aria-' + k, v);
  node.addEventListener('keydown', e => { const f = {Home: () => go(0), End: () => go(N)}[e.key]; if (f) { e.preventDefault(); f(); } });
  node.addEventListener('pointerdown', e => {
    if (e.button) return; e.preventDefault(); node.focus({preventScroll: true}); node.setPointerCapture(e.pointerId); node.classList.add('held');
    const to = e => { const r = node.getBoundingClientRect(), k = (e.clientX - r.left) / r.width * N, near = g.keys?.find(x => Math.abs(x - k) / N * r.width < 9); go(near ?? k); };
    const up = () => { node.classList.remove('held'); node.removeEventListener('pointermove', to); for (const x of ['pointerup', 'pointercancel']) node.removeEventListener(x, up); };
    node.addEventListener('pointermove', to); for (const x of ['pointerup', 'pointercancel']) node.addEventListener(x, up); to(e);
  });
  const draw = () => {
    const pts = [[0, 50], ...(g.ev || []).map((v, i) => [Math.min(N, i * 2 + FIRST(g.me) + 1), 100 - winning((g.me === 'w' ? 1 : -1) * (v ?? 0))])]; pts.push([N, R.c.isCheckmate() ? (R.c.turn() === g.me ? 100 : 0) : pts.at(-1)[1]]);
    // 점수 차가 작은 판도 오르내림이 보이게, 가장 크게 벌어진 때에 맞춰 세로를 늘인다. 아주 고른 판은 납작하게 둔다
    const far = Math.max(12, ...pts.slice(0, -1).map(q => Math.abs(q[1] - 50))), high = v => 50 + Math.max(-46, Math.min(46, (v - 50) * 42 / far));
    const d = pts.map(([x, y]) => `${x} ${high(y).toFixed(1)}`).join('L');
    const y = k => { const i = pts.findIndex(q => q[0] >= k), [a, b] = [pts[Math.max(0, i - 1)], pts[Math.max(0, i)]], t = b[0] > a[0] ? (k - a[0]) / (b[0] - a[0]) : 0; return high(a[1]) + (high(b[1]) - high(a[1])) * t; };
    line.innerHTML = `<svg viewBox="0 0 ${N} 100" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="M0 50L${d}L${N} 50Z"/><path class="edge" d="M${d}"/><line x1="0" x2="${N}" y1="50" y2="50"/></svg>`;
    dots.replaceChildren(...(g.keys || []).map(k => el('b', {data: {k}, style: `left:${k / N * 100}%;top:${y(k)}%`}))); show(at);
  };
  draw(); return {node, show, draw, go, jump};
}

let turn = 0; // 장면을 옮기면 앞 장면의 계산 결과는 버린다
/* 한 장면을 판에서 다시 둬 본다. 내 수만 먼저 보이고, 추천 수는 둬 본 뒤나 보여 달라고 할 때 나온다 */
export function again(app, {fen, m, note, lead, gid, ply, src, next, more = []}) {
  const {board, talk} = app, visit = app.alive(), me = ++turn, alive = () => visit() && me === turn; let base, tries = 0, open = false;
  const look = () => { board.arrows = [[uci(m), RED]]; board.set(fen); board.onMove = attempt; app.status(ko`빨간 화살표가 그때 둔 수예요.`); };
  const about = () => { talk.about({fen, m, scene: 'review', src, gid, ply, ask: 'question', shown: open}); talk.ask(ko`궁금한 점을 묻거나 수를 말해 보세요`); };
  const reveal = () => { talk.stop(); tries++; close([]); };
  const wait = facts(fen, m).then(f => { base = f; return f; });
  talk.stop(); board.flip = m.color === 'b'; board.me = m.color; look();
  const ask = ko`지금이라면 어디에 둘까요?`;
  if (note?.why) { talk.coach(lead); talk.put(el('div', {className: 'then'}, el('span', {textContent: ko`그때 이렇게 말했어요`}), el('q', {textContent: note.why}))); talk.coach(ask, {more: true}); }
  else talk.coach(`${lead} ${ask}`);
  about(); talk.offer([ko`추천 수 보기`, reveal, 'next', 'quiet']);

  async function attempt(n) {
    talk.stop(); board.onMove = null; if (uci(n) === uci(m)) { look(); talk.coach(ko`그때와 같은 수예요. 다른 수를 찾아봐요.`, {speak: false}); return; }
    board.arrows = []; board.play(fen, n); app.status(ko`살펴보고 있어요.`); let f; try { await wait; f = await facts(fen, n); } catch { if (alive()) failed(); return; } if (!alive()) return;
    if (f.d.loss < 40) { board.trying = false; return close([uci(f.best) === uci(n) ? ko`맞아요. 추천 수와 같은 수예요.` : ko`좋아요. 추천 수는 ${josa(doing(f.best), '이지만', '지만')}, 이 수도 거의 같아요.`], n); }
    tries++; const r = new Chess(board.game.fen()), foe = f.mine.pv[1] && r.move(mv(f.mine.pv[1])), sharp = foe && (foe.captured || /[+#]/.test(foe.san));
    app.status(ko`다른 수가 더 좋아요.`); talk.coach(`${f.d.loss < base.d.loss - 60 ? ko`그때보다는 나아요. 그래도` : ko`아쉬워요.`} ${sharp ? ko`상대에게 ${doing(foe)}가 남아요.` : ko`더 좋은 자리가 있어요.`}`, {speak: false});
    talk.offer([ko`다시 둬 볼게요`, () => { talk.stop(); look(); talk.offer([ko`추천 수 보기`, reveal, 'next', 'quiet']); board.focus(); }, 'redo'], [ko`추천 수 보기`, reveal, 'next', 'quiet']);
  }
  const failed = () => { app.status(ko`체스 엔진을 불러오지 못했어요.`); talk.offer([ko`다시 해 보기`, () => again(app, {fen, m, note, lead, gid, ply, src, next, more}), 'redo'], next); };
  async function close(said, n) {
    try { await wait; } catch { if (alive()) failed(); return; } if (!alive()) return;
    open = true; board.onMove = null; const best = base.best, reply = base.mine.pv[1], after = new Chess(fen); after.move(uci(m)); const foe = reply && after.move(mv(reply));
    board.arrows = n ? (uci(n) === uci(best) ? [] : [[uci(best), GREEN]]) : [[uci(m), RED], [uci(best), GREEN]]; if (n) board.draw(); else board.set(fen); app.status(n ? '' : ko`초록 화살표가 추천 수예요.`);
    const saved = note || notes.note(fen, m, base, src, gid ? {gid, ply} : {}), key = saved ? themeOf(saved) : '', kind = saved?.kind;
    if (!n) said.push(ko`추천 수는 ${josa(doing(best), '이에요', '예요')}.`);
    if (base.top[0].mate > 0) said.push(base.top[0].mate === 1 ? ko`한 수로 체크메이트였어요.` : ko`${base.top[0].mate}수 안에 체크메이트로 이어져요.`);
    else if (saved && key && key !== 'plan') said.push(`${notes.phrase(saved).replace(/\.$/, '')}.`);
    if (foe && (kind === 'allowed' || foe.captured || /[+#]/.test(foe.san))) said.push(ko`그때 둔 수 뒤에는 상대에게 ${josa(doing(foe), '이', '가')} 있었어요.`);
    if (saved && saved.u !== saved.best) { if (notes.reviewed) notes.reviewed(saved, tries === 0); else if (!tries) { saved.done = true; save(); } }
    const why = note?.why || saved?.why, on = () => { about(); talk.offer(next, uci(best) !== uci(m) && [ko`친구에게 물어보기`, () => send(app, {fen, u: uci(m), why}, on), 'send', 'quiet'], ...more); };
    talk.coach(said.join(' ')); on();
  }
  wait.catch(() => {});
}

// 마지막에 남기는 한마디. 다음 대국에서 바로 해 볼 수 있는 것만 적는다
const TIP = {hanging: ko`두기 전에 아무도 지키지 않는 기물이 있는지, 내 것과 상대 것을 한 번씩만 훑어보세요.`, trade: ko`잡고 잡히는 순서를 끝까지 세고, 마지막에 누가 더 남는지 보세요.`, mate: ko`체크할 수 있는 수가 보이면 킹이 달아날 칸부터 세어 보세요.`, fork: ko`한 번에 둘을 노릴 수 있는 칸이 있는지, 나이트부터 살펴보세요.`, pin: ko`같은 줄에 기물 둘이 겹쳐 있으면 멈춰서 한 번 더 보세요.`, skewer: ko`킹이나 퀸 뒤에 무엇이 서 있는지 살펴보세요.`, backRank: ko`킹이 폰에 갇혀 있으면 맨 끝줄부터 살펴보세요.`, discovered: ko`기물 하나가 비키면 어떤 길이 열리는지 떠올려 보세요.`, deflection: ko`무엇이 그 칸을 지키고 있는지, 그 기물을 끌어낼 수 있는지 보세요.`, calc: ko`체크와 잡기부터 차례로, 두 수만 더 따져 보세요.`, plan: ko`당장 잡을 것이 없으면 가장 안 움직인 기물부터 좋은 자리로 옮기세요.`};
function step(app) {
  return upNext(app) || (S.plan ? [ko`다음 연습 짜기`, () => { makePlan(); app.go('home'); }, 'plan'] : [ko`내 연습 보러 가기`, () => app.go('home'), 'plan']);
}
/* 볼 것이 없을 때 그 자리에서 다른 화면으로. render 안에서 바로 옮기면 제목이 어긋난다 */
export const instead = (app, v) => queueMicrotask(() => { history.replaceState(null, '', app.path(v)); app.view = v; app.arg = null; app.render(); });

export default function review(app, g, {ended, line, short} = {}) {
  g ||= S.games[0]; if (!g?.mv?.length) { if (ended) return blank(app, line); return instead(app, 'notes'); }
  warm(); const {board, talk} = app, R = replay(g), N = R.ms.length, alive = app.alive(), [title, because] = outcome(g, R.c), day = new Date(g.t).toLocaleDateString(locale(), {month: 'long', day: 'numeric'}); let cur = -1, main = [], told = null;
  const head = h(1, title); head.tabIndex = -1; const F = flow(g, R, browse), sub = line ? p(line, 'small') : p(g.sample ? ko`예시 대국이에요. 1858년 파리의 오페라 게임이에요.` : ko`${day}, ${g.elo ? `Elo ${g.elo} ` : ''}상대와 ${g.me === 'w' ? ko`흰` : ko`검은`} 기물로 둔 판이에요.`, 'small');
  talk.head.append(head, sub, F.node);
  if (ended && (document.activeElement === document.body || board.node.contains(document.activeElement))) head.focus({preventScroll: true});
  F.node.hidden = Boolean(short); board.flip = g.me === 'b'; board.me = g.me;
  app.tools(tool(ko`이전 수`, () => F.go(now - 1), 'prev'), tool(ko`다음 수`, () => F.go(now + 1), 'next'), tool(ko`판 돌리기`, () => { board.flip = !board.flip; board.draw(); }, 'flip'));
  const key = e => { if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || !['ArrowLeft', 'ArrowRight'].includes(e.key) || e.target.closest?.('textarea,input,select,.board,.flow')) return; e.preventDefault(); F.go(now + (e.key === 'ArrowRight' ? 1 : -1)); };
  document.addEventListener('keydown', key); app.leave(() => { turn++; document.removeEventListener('keydown', key); });

  let now = N, asking = false; // asking: 고른 수를 이야기하는 중
  const put = k => { now = k; F.show(k); };
  const where = k => k ? ko`${k + 1 >> 1}수째, ${R.ms[k - 1].color === g.me ? ko`내` : ko`상대`} ${say(R.ms[k - 1])}`.replace(/(으로|로)(?=,|$)/, '') : ko`첫 자리예요.`;
  // "12수째", "move 12"처럼 말하면 그때 내가 둔 수를 연다
  const count = t => {
    const k = t.match(/(\d{1,3})\s*(?:번째|수|턴|(?:st|nd|rd|th)?\s*move)/i) || t.match(/\bmove\s*(?:number\s*)?(\d{1,3})/i), i = k ? (k[1] - 1) * 2 + FIRST(g.me) : -1; talk.guide = null;
    if (R.ms[i]) { talk.you(t); ponder(i); } else { talk.heard(t); talk.guide = count; }
  };
  function browse(k) {
    talk.guide = cur < 0 ? count : null;
    if (cur < 0 && asking) { asking = false; talk.log.replaceChildren(); told = talk.coach('', {speak: false, quiet: true}); }
    turn++; now = k; board.onMove = null; board.arrows = []; board.set(R.fens[k], R.ms[k - 1] || null); app.status(where(k)); talk.stop();
    const j = (g.keys || []).indexOf(k); talk.offer(...(cur >= 0 ? [j >= 0 ? [ko`이 순간 다시 둬 보기`, () => scene(j)] : [ko`보던 장면으로`, () => scene(cur), 'undo']] : j >= 0 ? [[ko`여기서 내가 둔 수 이야기하기`, () => ponder(k), 'talk'], [ko`다시 둬 보기`, () => scene(j), 'redo', 'quiet']] : k ? [[ko`이 수 이야기하기`, () => ponder(k - 1), 'talk'], k === N && main[0]] : main));
    if (told && told.parentNode === talk.log.lastChild) told.textContent = j >= 0 ? ko`다음에 둔 내 수에서 형세가 크게 갈렸어요.` : ko`궁금한 수가 나오면 멈추고 말을 걸어 주세요.`;
    const i = Math.min(k, N) - 1, over = new Chess(R.fens[k]).isGameOver();
    talk.about(over ? {fen: R.fens[i], m: R.ms[i], scene: 'review', shown: false} : {fen: R.fens[k], scene: 'review', shown: false}); talk.ask(ko`이 자리에서 궁금한 점을 물어보세요`);
  }
  function scene(j) {
    cur = j; talk.guide = null; head.classList.add('past'); const i = g.keys[j], fen = R.fens[i], m = R.ms[i], last = j === g.keys.length - 1; put(i); talk.log.replaceChildren();
    again(app, {fen, m, gid: g.id, ply: i, src: g.from ? '가져온 대국' : '컴퓨터 대국', note: noteAt(fen, uci(m)), lead: ko`${(i >> 1) + 1}수째에는 ${josa(doing(m), '을', '를')} 골랐어요.`, next: last ? [ko`되짚기 마치기`, close, 'check'] : [ko`다음 순간 보기`, () => scene(j + 1), 'next']});
  }
  /* 내가 고른 수 하나를 이야기한다. 내 수면 그때의 생각부터 묻고, 답한 뒤에 추천 수를 보여 준다 */
  function ponder(i) {
    const me = ++turn, on = () => alive() && me === turn, fen = R.fens[i], m = R.ms[i], mine = m.color === g.me, src = g.sample ? '' : g.from ? '가져온 대국' : '컴퓨터 대국', old = mine && noteAt(fen, uci(m)), nth = ko`${(i >> 1) + 1}수째`; let f, sum = false;
    cur = -1; asking = true; head.classList.add('past'); if (ended && S.game?.closed) { S.game = null; save(); }
    now = i + 1; F.show(i + 1); talk.stop(); talk.guide = null; talk.log.replaceChildren(); board.onMove = null; board.arrows = [[uci(m), RED]]; board.set(fen); app.status(ko`빨간 화살표가 ${mine ? ko`내가` : ko`상대가`} 둔 수예요.`);
    const pickAgain = [ko`다른 수 고르기`, () => { browse(now); board.focus(); }, 'prev', 'quiet'];
    const show = r => { if (!on() || f) return; f = r; talk.offer(); const same = uci(f.best) === uci(m); board.arrows = same ? [[uci(m), GREEN]] : [[uci(m), RED], [uci(f.best), GREEN]]; board.draw(); app.status(same ? ko`추천 수와 같은 수예요.` : ko`빨간 화살표가 둔 수, 초록 화살표가 추천 수예요.`); };
    const saved = () => mine && src ? noteAt(fen, uci(m)) : null;
    // 이야기한 다음: 비슷한 자리가 있으면 직접 둬 보고, 없으면 자기 말로 정리해 본다
    const after = () => {
      if (!on()) return; const n = saved() || (mine && f?.d.theme && src && notes.note(fen, m, f, src, {gid: g.id, ply: i})), k = n && words.practice(themeOf(n)), same = f && uci(f.best) === uci(m);
      talk.offer(k ? [ko`비슷한 자리에서 확인하기`, () => app.go('puzzle', {like: n, back: [ko`이 대국으로 돌아가기`, () => app.go('review', g), 'undo']}), 'puzzle'] : !same && !sum && (caps.coach || host.ask) ? [ko`내 말로 정리해 보기`, recap, 'talk'] : null, mine && f && !same && f.d.loss >= 40 && [ko`친구에게 물어보기`, () => send(app, {fen, u: uci(m), why: n?.why}, () => { talk.ask(ko`궁금한 점을 말해 보세요`); after(); }), 'send', 'quiet'], pickAgain);
    };
    const about = ask => { T = {fen, m, scene: 'review', src, gid: g.id, ply: i, ask, foe: !mine, ready: show, after}; talk.about(T); }; let T;
    const recap = () => { sum = true; talk.stop(); talk.offer(); talk.coach(ko`추천 수가 왜 더 좋은지, 한 문장으로 말해 볼래요?`); T.check = true; T.ask = 'question'; T.got = ok => { T.check = false; const n = saved(); if (ok && n) { n.got = Date.now(); save(); } }; talk.ask(ko`내 말로 편하게 말해 보세요`); };
    const straight = async () => { talk.stop(); talk.offer(); let r; try { r = await facts(fen, m); } catch { if (on()) { app.status(ko`체스 엔진을 불러오지 못했어요.`); talk.offer(pickAgain); } return; } if (!on()) return; show(r); about('question'); talk.coach(`${talk.plain(T, r)} ${uci(r.best) === uci(m) ? ko`궁금한 점이 있으면 물어보세요.` : ko`어느 부분이 이해가 안 돼요?`}`); talk.ask(ko`궁금한 점을 말해 보세요`); after(); };
    if (old?.why) { talk.coach(`${nth}, ${josa(doing(m), '이에요', '예요')}.`); talk.put(el('div', {className: 'then'}, el('span', {textContent: ko`그때 이렇게 말했어요`}), el('q', {textContent: old.why}))); talk.coach(ko`지금 다시 보니 어때요?`, {more: true}); about('question'); }
    else if (mine) { talk.coach(ko`${nth}, ${josa(doing(m), '이에요', '예요')}. 그때 어떤 생각이었어요?`); about('why'); }
    else { talk.coach(ko`${nth}, 상대가 ${doing(m)}를 골랐어요. 무엇이 궁금해요?`.replace('캐슬링를', '캐슬링을')); about('question'); }
    talk.ask(mine && !old?.why ? ko`떠오른 그대로 말해 주세요` : ko`궁금한 점을 말해 보세요`); talk.offer([mine ? ko`기억이 안 나요. 추천 수부터 볼래요` : ko`추천 수와 견줘 보기`, straight, 'next'], pickAgain);
  }
  function close() {
    turn++; talk.stop(); cur = -1; talk.log.replaceChildren(); board.onMove = null; board.arrows = []; board.set(R.fens[N], R.ms[N - 1]); put(N); app.status('');
    // 가장 크게 갈린 장면 하나를 짚는다
    const L = g.keys.map(i => noteAt(R.fens[i], g.mv[i])).filter(n => n && themeOf(n)), n = L.slice().sort((a, b) => b.loss - a.loss)[0], k = n && themeOf(n), same = L.filter(x => themeOf(x) === k && x.kind === n.kind).length;
    talk.put(h(2, ko`다음 판에는 이것 하나만`)); talk.coach(`${same > 1 ? ko`이번 판에서 같은 일이 ${same === 2 ? ko`두` : ko`세`} 번 있었어요. ` : ''}${n?.kind === 'allowed' ? ko`두기 전에 상대라면 어디에 둘지 먼저 찾아보세요.` : TIP[k] || TIP.plan}`); talk.ask('', false);
    main = [step(app)]; talk.offer(...main); if (ended && S.game?.closed) { S.game = null; save(); }
  }
  function intro() {
    const n = g.keys?.length || 0, fresh = ended && [ko`새로 한 판`, () => { S.game = null; save(); app.go('play', 'new'); }, 'play', 'quiet'];
    if (short) { talk.coach(ko`짧은 판이라 되짚을 장면이 없어요. 다음 판은 조금 더 길게 둬 봐요.`, {speak: false}); main = [[ko`새로 한 판`, () => { S.game = null; save(); app.go('play', 'new'); }, 'play']]; }
    else {
      told = talk.coach(ko`${because ? because + ' ' : ''}이해가 안 되는 수가 있었어요? 위 그림을 끌어서 찾거나, 몇 번째 수인지 말해 주세요.`);
      main = [n ? [ko`코치가 고른 순간 보기`, () => scene(0), 'next', 'quiet'] : step(app), fresh];
      talk.guide = count;
      talk.about({fen: R.fens[N - 1], m: R.ms[N - 1], scene: 'review', shown: false, foe: R.ms[N - 1].color !== g.me}); talk.ask(ko`예: 12수째가 이해가 안 돼요`);
    }
    talk.offer(...main);
  }
  board.set(R.fens[N], R.ms[N - 1]); put(N);
  if (short || (g.ev && g.keys)) return intro();
  app.status(ko`형세를 다시 읽고 있어요.`); const part = el('span', {aria: {hidden: 'true'}}); app.says.append(part);
  scan(g, R, alive, x => { part.textContent = ` ${Math.round(x * 100)}%`; }).catch(() => {}).then(() => { if (!alive()) return; app.status(''); F.draw(); if (cur < 0 && now === N) intro(); else if (g.keys.length) main = [[ko`코치가 고른 순간 보기`, () => scene(0), 'next', 'quiet']]; });
}
/* 한 수도 두지 않고 끝낸 판 */
function blank(app) { app.board.set(new Chess().fen()); app.talk.head.append(h(1, ko`아직 둔 수가 없어요`)); app.talk.offer([ko`새로 한 판`, () => { S.game = null; save(); app.go('play', 'new'); }, 'play']); }
