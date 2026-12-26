import {Chess} from '../../vendor/chess.js';
import {h, p, act, tool, wait, calm} from '../ui.js';
import {S, save} from '../state.js';
import {facts, warm} from '../engine.js';
import {uci, mv, line, nudge, motif, spoils} from '../tactics.js';
import {weak, dueNotes, reviewed, themeOf} from '../notes.js';
import {THEMES, COL, NAME, doing, themeName, practice, isTactic, lesson as about, josa} from '../words.js';
import {track, settle, choose as focus} from '../plan.js';
import {reward, upNext} from '../reward.js';
import BANK from '../puzzles.js';

const level = () => S.puzzleElo ?? S.me.elo ?? 700;
const any = L => L[Math.floor(Math.random() * L.length)];

/* 언제 있었던 일인지. 오늘, 어제, 지난 화요일, 3월 2일 */
function when(t) {
  const day = x => new Date(x).setHours(0, 0, 0, 0), ago = Math.round((day(Date.now()) - day(t)) / 864e5), d = new Date(t);
  return ago < 1 ? '오늘' : ago < 2 ? '어제' : ago < 8 ? `지난 ${d.toLocaleDateString('ko-KR', {weekday: 'long'})}` : `${d.getMonth() + 1}월 ${d.getDate()}일`;
}
function own(n) {
  const theme = themeOf(n) || 'plan', src = {퍼즐: '퍼즐에서', '오페라 게임': '오페라 게임에서'}[n.src] || '대국에서';
  // 가져온 대국은 언제 둔 판인지 모른다
  return {own: n, theme, fen: n.fen, why: `${n.src === '가져온 대국' ? '가져온 대국에서' : `${when(n.t)} ${src}`} ${n.kind === 'allowed' ? '상대에게 기회를 준 장면이에요. 그 기회를 주지 않는 수를 찾아보세요.' : '놓친 장면이에요. 이번에는 무엇이 보이나요?'}`};
}
/* 방금 이야기한 장면과 비슷한 자리. 같은 전술 가운데 되도록 같은 기물이 움직이고 난이도가 맞는 것 */
function alike(n) {
  const k = practice(themeOf(n)), best = new Chess(n.fen).get(n.best.slice(0, 2))?.type, seen = new Set(S.seen), first = z => { const c = new Chess(z[1]); c.move(mv(z[2].split(' ')[0])); return c.get(z[2].split(' ')[1].slice(0, 2))?.type; };
  const L = BANK[k].filter(z => !seen.has(z[0])).sort((a, b) => Math.abs(a[3] - level()) - Math.abs(b[3] - level())).slice(0, 12), z = (n.kind !== 'allowed' && L.find(z => first(z) === best)) || L[0] || any(BANK[k]);
  return {like: n, theme: k, fen: z[1], sol: z[2].split(' '), id: z[0], r: z[3], why: n.kind === 'allowed' ? '조금 전 장면과 같은 전술이에요. 이번에는 내가 쓰는 쪽이에요.' : '조금 전 장면과 같은 전술이에요. 자리만 달라요.'};
}
/* want: 유형, 'mine'(오늘 다시 볼 장면), 노트 하나, 또는 없음. 다시 볼 장면이 없으면 null */
function choose(want) {
  if (want?.like) return alike(want.like);
  if (want?.fen) return own(want);
  const mine = want && want !== 'mine' ? [] : dueNotes(5);
  if (want === 'mine') return mine[0] ? own(mine[0]) : null;
  if (mine.length && Math.random() < .35) return own(mine[0]);
  let k = BANK[want] ? want : null, why = '';
  if (!k) {
    const W = weak().filter(w => w.w > .3 && practice(w.k)).map(w => practice(w.k));
    if (W.length) { k = Math.random() < .6 ? W[0] : any(W.slice(0, 3)); why = '전에 놓친 적이 있는 전술이라 골랐어요.'; }
    else { k = any(focus().focus); why = '지금 Elo에서 먼저 익히면 좋은 전술로 골랐어요.'; }
  }
  const seen = new Set(S.seen); let L = BANK[k].filter(z => !seen.has(z[0]));
  if (!L.length) { const ids = new Set(BANK[k].map(z => z[0])); S.seen = S.seen.filter(x => !ids.has(x)); L = BANK[k]; }
  const z = any(L.slice().sort((a, b) => Math.abs(a[3] - level()) - Math.abs(b[3] - level())).slice(0, 3));
  return {theme: k, fen: z[1], sol: z[2].split(' '), id: z[0], r: z[3], why};
}

/* 준비한 답과 다르지만 똑같이 좋은 수인지. 메이트 문제에서는 메이트만, 내 장면은 조금 더 너그럽게 받는다 */
function equal({top: [best], mine, d}, own) {
  if (best.mate > 0) return mine.mate > 0 && mine.mate <= best.mate + (own ? 2 : 0);
  return d.loss < 40 && (own || best.cp - mine.cp < 60);
}

/* 오늘 다시 볼 장면을 다 봤을 때 */
function rest(app) {
  const {board, talk} = app, n = S.notes.find(n => n.theme && n.u !== n.best), left = S.notes.some(n => n.theme && !n.done);
  if (n) { board.flip = n.fen.split(' ')[1] === 'b'; board.set(n.fen); }
  talk.head.append(h(1, left ? '오늘은 여기까지 봐도 돼요' : '다시 볼 장면이 없어요'));
  talk.coach(left ? '다시 볼 장면은 며칠 쉬었다가 만나야 오래 남아요. 때가 되면 내가 꺼내 올게요.' : '대국에서 놓친 장면이 생기면 며칠 간격으로 여기서 다시 만나요.', {speak: false});
  if (!reward(app, settle('mine'), ['다른 퍼즐 풀기', () => app.go('puzzle'), 'puzzle', 'quiet'])) { const next = upNext(app); talk.offer(next || ['한 판 두기', () => app.go('play'), 'play'], ['다른 퍼즐 풀기', () => app.go('puzzle'), 'puzzle', 'quiet']); }
}

// 상대에게 허용했던 장면의 힌트
const CAUGHT = ' 그냥 잡히거나 더 값싼 기물에 잡힐 내 기물이 생기지 않는지도요.', CLOSED = ' 내 킹이 체크메이트를 당할 길이 열리지 않는지도요.';
const GUARD = {hanging: CAUGHT, trade: CAUGHT, mate: CLOSED, backRank: CLOSED};

let streak = 0, told = ''; // told: 방금 설명한 유형. 이어서 풀 때 같은 설명을 되풀이하지 않는다
export default (app, want) => {
  warm(); const z = choose(want); if (!z) return rest(app);
  const {board, talk} = app, alive = app.alive(), first = new Chess(z.fen).turn(), me = z.own ? first : first === 'w' ? 'b' : 'w', guard = z.own?.kind === 'allowed';
  let greeted = false, taught = false, fen = z.fen, step = 0, tries = 0, helped = 0, done = false, auto = null;
  const answer = () => z.own ? z.own.best : z.sol[step], hold = () => { clearTimeout(auto); auto = null; };
  const mine = () => app.status(`내 차례, ${COL[me]} 기물이에요.`);
  // 이 장면에서 배울 것. 허용한 장면은 정답이 그 전술이 아니라 막는 수다
  // how: 'done' 풀어낸 뒤, 'other' 다른 좋은 수로 풀었을 때, 'shown' 정답을 봤을 때
  const lesson = (how, clean) => {
    if (!guard) {
      const then = z.own?.ans?.length > 2 && isTactic(z.theme) ? line(z.own.fen, z.own.ans, 3)[2] : null;
      if (z.own) return `${then ? `상대가 받아도 다음에 ${josa(doing(then), '이', '가')} 있어요. ` : ''}${about(z.theme)}`;
      const say = !clean && !taught;
      const end = how === 'other' ? '' : spoils(line(z.fen, z.sol, 1)[0].after, z.sol.slice(1), how === 'done');
      const all = z.sol.length === 2 ? (z.theme === 'mate' || z.theme === 'backRank' ? '바로 체크메이트예요.' : '') : `이 수순을 끝까지 두면 ${end}`;
      return [end && how === 'shown' ? all : end, say && about(z.theme)].filter(Boolean).join(' ');
    }
    let foe = ''; try { const c = new Chess(z.own.fen); c.move(mv(z.own.u)); if (z.own.foe) foe = doing(c.move(mv(z.own.foe))); } catch {}
    return `그때 둔 수 뒤에는 상대에게 ${foe ? josa(foe, '이', '가') : '좋은 수가'} 있었어요.${isTactic(z.theme) ? ` ${josa(themeName(z.theme), '이에요', '예요')}.` : ''} 두기 전에 상대의 다음 수를 한 번 떠올려 보면 막을 수 있어요.`;
  };
  board.flip = me === 'b'; board.me = me; board.set(fen); app.status(z.own ? '' : `상대가 둔 다음에 ${COL[me]} 기물로 이어 두세요.`);
  talk.head.append(h(1, z.like ? '비슷한 자리에서 확인하기' : z.own ? '그때 그 장면, 다시 한번' : `${themeName(z.theme)} 연습`), p([z.why, z.r && `난이도 ${z.r}`].filter(Boolean).join(' '), 'small'));

  const count = ok => { // 처음 한 번만 센다. 힌트나 답을 본 것은 맞힌 것으로 치지 않는다
    if (done) return; done = true; const s = S.stat[z.theme] ??= {ok: 0, no: 0}; s[ok ? 'ok' : 'no']++; streak = ok ? streak + 1 : 0;
    if (z.r) { S.puzzleElo = Math.round(Math.max(300, level() + 40 * ((ok ? 1 : 0) - 1 / (1 + 10 ** ((z.r - level()) / 400))))); S.seen.push(z.id); }
    if (z.own) reviewed(z.own, ok); else save();
  };
  const next = () => { hold(); app.go('puzzle', want?.fen ? 'mine' : want); };
  const more = () => {
    // 다시 볼 장면은 답을 봤어도 오늘 몫은 끝난 것이다. 다음은 며칠 뒤
    const hit = z.own ? track('mine') : tries && !done ? null : track('puzzle', t => t.theme === z.theme);
    return reward(app, hit, ['퍼즐 더 풀기', () => { hold(); app.go('puzzle', z.own ? null : want); }, 'puzzle', 'quiet']) || (talk.offer([z.own ? '다음 장면' : '다음 퍼즐', next, 'next']), false);
  };
  const solved = (other = '') => {
    const clean = !tries && !helped; board.onMove = null; app.tools(); count(clean); app.status('풀었어요.');
    talk.coach([clean ? streak > 2 ? `정확해요. ${streak}개를 이어서 맞혔어요.` : '정확해요.' : '이제 찾았어요.', other, lesson(other ? 'other' : 'done', clean)].filter(Boolean).join(' '), {speak: false});
    if (z.own) { // 그때의 이유와 지금의 생각을 견줘 본다. 답하지 않아도 된다
      if (z.own.why) talk.coach(`그때는 ‘${z.own.why}’라고 했어요. 이번에는 무엇을 먼저 봤어요?`, {speak: false});
      talk.about({fen: z.own.fen, scene: 'review', ask: 'question'}); talk.ask('이번에 먼저 본 것은요?');
    }
    if (z.like) return checked(clean);
    if (more() || !clean || z.own) return;
    // 한 번에 맞히면 잠시 뒤 저절로 다음 문제로 넘어간다. 말을 걸거나 화면을 누르면 멈춘다
    app.status('풀었어요. 곧 다음 문제로 넘어가요.'); auto = setTimeout(() => { if (alive()) next(); }, 2200 + talk.log.lastElementChild.textContent.length * 40);
    const stay = () => { if (auto) { hold(); app.status('풀었어요.'); } };
    app.node.addEventListener('pointerdown', stay, {once: true}); app.node.addEventListener('keydown', stay, {once: true}); talk.input.addEventListener('focus', stay, {once: true});
  };
  // 이야기한 것을 정말 이해했는지. 도움 없이 풀었을 때만 이해한 장면으로 적는다
  const checked = ok => {
    track('puzzle', t => t.theme === z.theme); if (ok) { z.like.got = Date.now(); save(); talk.coach('도움 없이 찾았네요. 아까 그 장면은 이해한 것으로 적어 둘게요.', {speak: false}); }
    else talk.coach('아직 조금 헷갈리는 것 같아요. 비슷한 자리를 하나 더 볼까요?', {speak: false});
    const again = ['비슷한 자리 하나 더', () => app.go('puzzle', want), 'puzzle', ok ? 'quiet' : '']; talk.offer(...(ok ? [want.back, again] : [again, want.back && [...want.back.slice(0, 3), 'quiet']]));
  };
  const reveal = () => {
    hold(); talk.stop(); tries++; count(false); board.onMove = null; app.tools(); app.status('정답이에요.');
    const m = new Chess(fen).move(mv(answer())); board.play(fen, m); board.arrows = [[uci(m), '#1c7a4a']]; board.draw();
    talk.coach(`${josa(doing(m), '이에요', '예요')}. ${lesson('shown')}`, {speak: false});
    if (z.like) checked(false); else if (z.own) more(); else talk.offer(['다음 퍼즐', next, 'next']);
  };
  // 풀이의 첫 수가 아직 그 전술이 아니면, 눈앞에 없는 것을 있다고 하지 않는다
  const clue = () => {
    const pv = z.own ? z.own.ans || [answer()] : z.sol.slice(step), now = motif(fen, pv), end = z.theme === 'mate' || z.theme === 'backRank';
    if (z.own || end || now === z.theme || z.theme === 'hanging' || z.sol.length === 2) return nudge(z.theme, line(fen, pv, 1)[0]);
    return `이 문제의 열쇠는 ${josa(themeName(z.theme), '이에요', '예요')}. 바로 보이지 않으면 체크와 잡기부터 차례로 따져 보세요.`;
  };
  const hint = () => {
    helped++; const q = answer().slice(0, 2), piece = NAME[new Chess(fen).get(q).type];
    const way = guard ? `이 장면에서는 상대가 다음에 무엇을 할 수 있는지부터 보세요.${GUARD[z.theme] || (isTactic(z.theme) ? ` ${josa(themeName(z.theme), '을', '를')} 조심해야 해요.` : '')}` : clue() || '당장 잡을 것보다, 할 일이 적은 기물이 어디에 있으면 좋을지 살펴보세요.';
    talk.coach(helped > 1 ? `${q}에 있는 ${josa(piece, '을', '를')} 움직여요.` : way, {speak: false});
  };
  /* 처음 한 번, 답을 알려 주지 않는 말로 시작한다. 유형 설명은 그 유형을 이어서 풀 때 첫 문제에서만 한다 */
  const greet = () => {
    let t = guard ? '두고 싶은 수가 떠오르면, 상대가 바로 다음에 무엇을 할지 한 번 그려 보고 두세요.' : '그때와 다른 수를 찾는 문제예요. 체크와 잡기를 먼저 살펴보고, 없으면 할 일이 적은 기물을 보세요.';
    if (!z.own) { taught = told !== z.theme; told = z.theme; t = z.like ? '아까 이야기한 것을 떠올리면서, 먼저 어디를 볼지 정해 보세요.' : taught ? about(z.theme) : '상대가 방금 둔 수로 무엇이 달라졌는지부터 보세요.'; }
    talk.coach(t, {speak: false});
  };
  const ready = () => {
    if (!greeted) { greeted = true; greet(); }
    board.onMove = attempt; mine(); app.tools(tool('힌트', hint, 'hint'), act('정답 보기', reveal, 'next', 'quiet')); talk.offer();
    talk.about({fen, scene: 'puzzle', ask: 'question'}); talk.ask('막히면 코치에게 물어보세요');
  };
  const attempt = async m => {
    talk.stop(); const before = fen, best = answer(), c = board.play(fen, m); let ok = uci(m) === best || c.isCheckmate(), other = ''; board.onMove = null; app.tools();
    if (!ok) { // 준비한 답이 아니어도 엔진이 똑같이 좋다고 보면 받아 준다
      app.status('이 수도 되는지 보고 있어요.');
      try { ok = equal(await facts(before, m), Boolean(z.own)) && !(z.own && uci(m) === z.own.u); if (ok) other = `이 수도 좋아요. 준비한 답은 ${josa(doing(new Chess(before).move(mv(best))), '이었어요', '였어요')}.`; }
      catch { if (alive()) { board.set(before); ready(); app.status('체스 엔진을 불러오지 못해서 이 수를 확인하지 못했어요. 다시 둬 주세요.'); } return; }
      if (!alive()) return;
    }
    if (!ok) return missed(before, m);
    fen = c.fen(); if (other || z.own || c.isGameOver() || step + 1 >= z.sol.length) return solved(other);
    app.status('맞았어요.'); await wait(calm.matches ? 0 : 420); if (!alive()) return;
    const r = c.move(mv(z.sol[step + 1])); fen = c.fen(); step += 2; board.set(fen, r, true); ready(); app.status('맞았어요. 이어서 다음 수를 찾아보세요.');
  };
  const missed = (before, m) => {
    tries++; count(false); app.status('다른 수가 더 좋아요.');
    const o = () => talk.offer(['다시 해 볼게요', () => { talk.stop(); board.set(before); ready(); }, 'redo'], ['정답을 볼래요', () => { board.set(before); reveal(); }, 'next', 'quiet']);
    talk.coach('아쉬워요. 이 수를 고른 이유를 말해 주면 어디서 갈라졌는지 같이 볼게요.', {speak: false});
    talk.about({fen: before, m, scene: 'puzzle', src: '퍼즐', ask: 'why', after: o}); talk.ask('왜 이 수를 골랐는지 말해 보세요'); o();
  };
  app.leave(hold); if (z.own) return ready();
  wait(calm.matches ? 0 : 650).then(() => {
    if (!alive()) return; const c = new Chess(fen), r = c.move(mv(z.sol[0])); fen = c.fen(); step = 1; board.set(fen, r, true); ready();
  });
};
