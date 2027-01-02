// 전술 분류, 힌트, 간격 복습, 플랜, 기초 마무리. 국면은 사람이 손으로 확인했고 수순은 Stockfish와 맞춰 봤다
import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
globalThis.localStorage = {getItem: () => null, setItem() {}}; globalThis.addEventListener ??= () => {}; globalThis.document ??= {addEventListener() {}};
// 여기서는 한국어 문장을 확인한다. 영어는 test/en.test.js
const {use} = await import('../public/js/lang.js'); use('ko');
const {motif, diagnose, gain, swap, hintFor, hint, spoils, uci} = await import('../public/js/tactics.js');
const state = await import('../public/js/state.js'), N = await import('../public/js/notes.js'), P = await import('../public/js/plan.js');
const {say, doing, josa, THEMES} = await import('../public/js/words.js'), {DRILLS, tip, stalemate, drawn} = await import('../public/js/endings.js');
const {keepNotes} = await import('../public/js/keep.js'), {default: BANK} = await import('../public/js/puzzles.js');
const {buildCoach} = await import('../public/js/prompt.js');
const {EXTRA, SC, PGN, at} = await import('../public/js/story.js'), {TRIP, FAQ, DUNNO, RULE, whole, answer} = await import('../public/js/course.js');

const pv = (fen, sans) => { const c = new Chess(fen); return sans.split(' ').map(s => uci(c.move(s))); };
const L = (fen, sans, cp, mate = null) => ({pv: pv(fen, sans), cp: mate ? (mate > 0 ? 10000 - mate : -10000 - mate) : cp, mate});

// [설명, 국면, 최선의 수순, 유형]
const MOTIFS = [
  ['지키지 않는 나이트를 룩이 잡는다', '4k3/pp3ppp/8/3n4/8/8/PP3PPP/3R2K1 w - - 0 1', 'Rxd5 a6 Rd1', 'hanging'],
  ['지키지 않는 폰도 그냥 잡을 수 있다', '4k3/5ppp/8/3p4/8/8/5PPP/3R2K1 w - - 0 1', 'Rxd5', 'hanging'],
  ['폰이 지켜진 나이트를 잡고 되잡힌다', 'r1bqkb1r/ppp2ppp/2n1pn2/3P4/8/5N2/PPP1PPPP/RNBQKB1R w KQkq - 0 1', 'dxc6 Qxd1+ Kxd1 bxc6', 'trade'],
  ['비숍으로 지켜진 룩을 잡는다', '4k3/5ppp/3p4/4r3/8/6B1/5PPP/6K1 w - - 0 1', 'Bxe5 dxe5', 'trade'],
  ['같은 값의 교환은 전술이 아니다', '4k3/3p1ppp/2n5/8/8/5B2/5PPP/6K1 w - - 0 1', 'Bxc6 dxc6', null],
  ['나이트가 킹과 룩을 노린다', 'r3k3/1p3ppp/8/p2N4/1P6/P7/5PPP/6K1 w - - 0 1', 'Nc7+ Kd7 Nxa8', 'fork'],
  ['퀸이 킹과 지키지 않는 룩을 노린다', 'r5k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1', 'Qd5 Rf8 Qd1', null],
  ['비숍이 킹 앞의 룩을 묶고 잡는다', '4k3/3r1ppp/8/8/8/8/4BPPP/6K1 w - - 0 1', 'Bb5 Ke7 Bxd7', 'pin'],
  ['묶인 나이트를 폰으로 한 번 더 공격한다', '4k3/1pp2ppp/2n5/1B6/3P4/8/5PPP/6K1 w - - 0 1', 'd5 f6 dxc6', 'pin'],
  ['지키는 나이트가 킹 앞에 묶여 되잡지 못한다', '4k3/4nppp/8/3p4/8/5B2/5PPP/4R1K1 w - - 0 1', 'Bxd5', 'pin'],
  ['킹을 비키게 하고 뒤의 퀸을 잡는다', 'q7/8/2k5/8/8/8/4BPPP/6K1 w - - 0 1', 'Bf3+ Kd6 Bxa8', 'skewer'],
  ['퀸을 비키게 하고 뒤의 룩을 잡는다', 'k2r4/pp6/8/6q1/8/8/5PPP/2B3K1 w - - 0 1', 'Bxg5 b6 Bxd8', 'hanging'],
  ['나이트가 비키며 룩이 체크하고 퀸을 잡는다', '4k3/ppq2ppp/8/8/4N3/6P1/PP2RP1P/6K1 w - - 0 1', 'Nd6+ Kd7 Nf5', null],
  ['비숍이 체크하며 비키고 뒤의 룩이 퀸을 잡는다', '3q2k1/5ppp/8/8/8/3B4/5PPP/3R2K1 w - - 0 1', 'Bxh7+ Kxh7 Rxd8', 'discovered'],
  ['끝줄에 룩이 들어가 끝난다', '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'Rd8#', 'backRank'],
  ['막으러 온 룩까지 잡고 끝난다', 'r5k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1', 'Re8+ Rxe8 Rxe8#', 'backRank'],
  ['퀸과 비숍이 함께 끝낸다', '6k1/5p1p/5BpQ/8/8/8/5PPP/6K1 w - - 0 1', 'Qg7#', 'mate'],
  ['학자의 메이트', 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 3 3', 'Qxf7#', 'mate'],
  ['룩을 내주고 킹을 끌어내 퀸을 잡는다', '4kr2/pp1q3p/8/8/8/7Q/PPP3PP/5RK1 w - - 0 1', 'Rxf8+ Kxf8 Qxd7', 'deflection'],
  ['비숍을 내주고 킹을 끌어내 퀸을 잡는다', 'rnbqkb1r/ppp2ppp/5n2/4p3/2B5/2N5/PPP2PPP/R1BQK1NR w KQkq - 0 1', 'Bxf7+ Kxf7 Qxd8', 'deflection'],
  ['승진할 칸을 지키던 룩을 끌어낸다', '4B3/6k1/8/3p4/6p1/3R2K1/P2pr2P/8 b - - 3 42', 'Re3+ Rxe3 d1=Q', 'deflection'],
  ['승진은 이득이지만 유인이라 부르지 않는다', '2r3k1/1P3ppp/8/8/8/8/5PPP/6K1 w - - 0 1', 'bxc8=Q#', 'backRank'],
  ['기물을 꺼내는 수에는 이름을 붙이지 않는다', new Chess().fen(), 'Nf3 d5 d4', null],
];

test('수순에서 전술의 이름을 바르게 고른다', () => { for (const [why, fen, sans, want] of MOTIFS) assert.equal(motif(fen, pv(fen, sans)), want, why); });

test('기물 교환의 이득을 되잡는 것까지 센다', () => {
  const c = new Chess('4k3/5ppp/3p4/4r3/8/6B1/5PPP/6K1 w - - 0 1'); assert.equal(swap(c, 'e5'), 2); assert.equal(c.fen(), '4k3/5ppp/3p4/4r3/8/6B1/5PPP/6K1 w - - 0 1');
  const f = '4k3/3p1ppp/2n5/8/8/5B2/5PPP/6K1 w - - 0 1'; assert.equal(gain(f, pv(f, 'Bxc6')), 0); // 여기서 끊겨도 되잡힌다
});

test('내 수를 놓친 것, 허용한 것, 자리의 문제로 나눈다', () => {
  const D = (fen, mine, best, cp, reply, mcp, bm, mm) => { const {theme, kind} = diagnose(fen, pv(fen, mine)[0], L(fen, best, cp, bm), L(fen, `${mine} ${reply}`.trim(), mcp, mm)); return `${theme} ${kind}`; };
  // 조사에서 나온 사례: 폰으로 나이트를 잡는 수를 놓친 것이 '유인과 계산'으로 적혔다
  assert.equal(D('r1bqkb1r/ppp2ppp/2n1pn2/3P4/8/5N2/PPP1PPPP/RNBQKB1R w KQkq - 0 1', 'a3', 'dxc6 Qxd1+ Kxd1 bxc6', 330, 'exd5 Nc3 Be6 e3', -42), 'trade missed');
  assert.equal(D('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Qg4', 'exd5 Qxd5 Nc3', 58, 'Bxg4 exd5 Nf6', -901), 'hanging allowed');
  assert.equal(D('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', 'Nf6', 'g6 Qf3 Nf6', 25, 'Qxf7#', 0, null, -1), 'mate allowed');
  assert.equal(D('r5k1/5ppp/8/8/8/8/3R1PPP/6K1 w - - 0 1', 'Rd7', 'h3 Rc8', 27, 'Ra1+ Rd1 Rxd1#', 0, null, -2), 'backRank allowed');
  assert.equal(D('r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4', 'a6', 'd5 exd5 Na5', 4, 'Nxf7 Qe7 Nxh8', -522), 'fork allowed');
  assert.equal(D(new Chess().fen(), 'f3', 'e4 e5 Nf3', 40, 'e5 e4 Nf6', -80), 'plan missed');
  assert.deepEqual(diagnose(new Chess().fen(), 'd2d4', L(new Chess().fen(), 'e4', 40), L(new Chess().fen(), 'd4', 35)), {loss: 5});
  // 가장 좋은 수를 둬도 똑같이 잃을 기물이면 이 수의 탓으로 돌리지 않는다
  assert.equal(D('4k3/5ppp/8/3r4/8/8/B4PPP/6K1 b - - 0 1', 'h6', 'g6 Bxd5', -300, 'Bxd5', -420), 'plan missed');
});

test('위험할 때의 힌트는 위험부터 말한다', () => {
  const k = (fen, lines = [], t) => hintFor(fen, lines, t).kind;
  assert.equal(k('4k3/8/8/8/8/8/5PP1/r5K1 w - - 0 1'), 'check');
  assert.match(hintFor('4k3/8/8/8/8/8/5PP1/r5K1 w - - 0 1').text, /a1의 룩 때문에 체크/);
  const scholar = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3'; assert.equal(k(scholar), 'threat'); assert.match(hintFor(scholar).text, /f7/);
  const queen = 'rnb1kbnr/ppp1pppp/8/3q4/8/2N5/PPPP1PPP/R1BQKBNR b KQkq - 1 3'; assert.equal(k(queen, [L(queen, 'Qa5 d4', -40)]), 'danger'); assert.match(hintFor(queen).text, /d5의 내 퀸/);
  const free = '4k3/pp3ppp/8/3n4/8/8/PP3PPP/3R2K1 w - - 0 1', top = [L(free, 'Rxd5 a6', 500)]; assert.equal(hintFor(free, top).theme, 'hanging');
  assert.ok(!hint(free, top, null, 0).includes('d5')); assert.match(hint(free, top, null, 1), /d1에 있는 룩을/); assert.match(hint(free, top, null, 2), /d5의 나이트를 잡는 수/);
  const start = new Chess().fen(); assert.equal(k(start, [L(start, 'e4 e5', 40)]), 'plan'); assert.equal(typeof hint(start, [L(start, 'Nf3', 30)]), 'string');
});

const put = (o = {}) => { for (const k of Object.keys(state.S)) if (!(k in o)) o[k] = structuredClone(FRESH[k]); Object.assign(state.S, o); }, FRESH = structuredClone(state.S), DAY = 864e5;
const mistake = (i, x = {}) => ({fen: `fen${i}`, u: 'a2a3', best: 'e2e4', theme: 'fork', kind: 'missed', src: '컴퓨터 대국', loss: 100 + i, t: Date.now(), gid: 'g' + (i % 3), ...x});
test('놓친 장면은 판마다 셋, 한 번에 다섯까지만 나온다', () => {
  put({notes: Array.from({length: 30}, (_, i) => mistake(i))}); const L = N.dueNotes();
  assert.equal(L.length, 5); assert.ok(L.every(n => n.loss >= 121)); assert.equal(new Set(L.map(n => n.fen)).size, 5);
  for (const n of L) N.reviewed(n, true); assert.equal(N.dueNotes().length, 0, '하루 몫이 끝나면 더 나오지 않는다');
});
test('맞히면 1, 3, 7, 21일 뒤에, 틀리면 다음 날 다시 나온다', t => {
  t.mock.timers.enable({apis: ['Date'], now: new Date('2026-03-02T20:00:00').getTime()});
  put({notes: [mistake(1, {t: Date.now()})]}); const n = state.S.notes[0], days = () => Math.round((n.due - new Date().setHours(0, 0, 0, 0)) / DAY);
  for (const gap of [1, 3, 7, 21]) { assert.equal(N.dueNotes()[0], n); N.reviewed(n, true); assert.equal(days(), gap); N.reviewed(n, true); assert.equal(days(), gap, '같은 날 또 맞혀도 간격은 그대로'); t.mock.timers.tick((gap - 1) * DAY); assert.equal(N.dueNotes().length, 0, '아직 이르다'); t.mock.timers.tick(DAY); }
  N.reviewed(n, false); assert.equal(days(), 1); assert.equal(n.step, 0); assert.equal(N.dueNotes().length, 0, '틀린 장면을 바로 되풀이하지 않는다');
  for (const gap of [1, 1, 3, 7, 21]) t.mock.timers.tick(gap * DAY), N.reviewed(n, true); assert.equal(n.done, true); assert.equal(N.dueNotes().length, 0);
});
test('옛 노트도 읽고, 잘못 붙은 유인은 계산으로 본다', () => {
  const old = {fen: 'x', u: 'a2a3', best: 'e2e4', theme: 'deflection', kind: 'missed', src: '컴퓨터 대국', loss: 300, t: Date.now() - DAY};
  put({notes: [old, {...old, fen: 'y', done: true}]}); assert.deepEqual(N.dueNotes().map(n => n.fen), ['x']); assert.equal(N.themeOf(old), 'calc'); assert.ok(!P.choose().focus.includes('deflection'));
  for (const theme of Object.keys(THEMES)) for (const kind of ['missed', 'allowed']) assert.ok(!/undefined/.test(N.phrase({theme, kind, ans: []})));
});
test('다른 판에서 같은 실수를 하면 처음부터 다시 연습한다', () => {
  const c = new Chess(), m = c.move('a3'), f = {d: {theme: 'fork', kind: 'missed', loss: 200}, top: [{pv: ['e2e4']}], mine: {pv: ['a2a3', 'e7e5']}, grade: '실수'}; put();
  const n = N.note(FEN0, m, f, '컴퓨터 대국', {gid: 'a', ply: 0}); assert.deepEqual([n.ans, n.foe, n.step], [['e2e4'], 'e7e5', 0]); N.reviewed(n, true);
  N.note(FEN0, m, f, '컴퓨터 대국', {gid: 'a', why: '그냥'}); assert.equal(n.step, 1); N.note(FEN0, m, f, '컴퓨터 대국', {gid: 'b'}); assert.deepEqual([n.step, n.why, N.dueNotes().length], [0, '그냥', 1]);
});
const FEN0 = new Chess().fen();

test('플랜은 한 전술로 쏠리지 않고, 규칙을 아는 사람에게 여정을 넣지 않는다', () => {
  for (const elo of [450, 600, 800, 1100, 1400, 1700, 2100]) for (const minutes of [10, 20, 30]) for (const heavy of [0, 40]) {
    put({me: {elo, goal: elo + 200, minutes, known: true, hist: []}, chapter: elo < 500 ? 0 : 7, notes: Array.from({length: heavy}, (_, i) => mistake(i, {theme: 'calc'})).concat(Array.from({length: heavy}, (_, i) => mistake(100 + i, {theme: 'trade'})))});
    const days = P.makePlan().days, n = {}; for (const t of days.flat()) if (t.k === 'puzzle') n[t.theme] = (n[t.theme] || 0) + 1;
    assert.equal(days.length, 7); assert.ok(Object.values(n).every(x => x <= 3), JSON.stringify([elo, n])); assert.ok(Object.keys(n).length >= 2); assert.ok(days.flat().every(t => P.taskText(t) && !/undefined/.test(P.taskText(t)))); assert.ok(days.every(d => d.length));
    assert.equal(days.flat().some(t => t.k === 'trip'), elo < 500); assert.ok(days.flat().some(t => t.k === 'drill'));
  }
  put({me: {elo: 600, goal: 800, minutes: 20, known: true, hist: []}}); assert.ok(!P.makePlan().days.flat().some(t => t.k === 'trip'), '600은 여정을 강제하지 않는다');
  put({me: {elo: 450, goal: 700, minutes: 20, known: true, hist: []}, chapter: 2}); P.makePlan(); P.skipRules(); assert.ok(!state.S.plan.days.flat().some(t => t.k === 'trip')); assert.ok(!P.makePlan().days.flat().some(t => t.k === 'trip'));
});
test('볼 장면이 모자라면 있는 만큼만 하고 과제를 마친다', () => {
  put({notes: [mistake(1)], plan: {t: 1, days: [[{k: 'mine', n: 3, did: 0}]]}}); N.reviewed(state.S.notes[0], true); assert.equal(P.track('mine').day, true);
  put({plan: {t: 1, days: [[{k: 'mine', n: 3, did: 0}, {k: 'drill', id: 'rook', n: 1, did: 0}]]}}); assert.ok(P.settle('mine')); assert.equal(P.track('drill', t => t.id === 'queen'), null); assert.equal(P.track('drill', t => t.id === 'rook').day, true);
});

test('기초 마무리의 국면은 둘 수 있고 힌트가 있다', () => {
  for (const d of DRILLS) for (const f of d.fens) { const c = new Chess(f); assert.ok(!c.isGameOver() && !c.isCheck()); assert.ok(tip(d.id, c)); assert.ok(!/undefined/.test(tip(d.id, c))); }
  const s = new Chess('7k/8/5KQ1/8/8/8/8/8 b - - 0 1'); assert.ok(s.isStalemate()); assert.match(stalemate(s), /g7, g8, h7이 모두 공격받고/); assert.equal(drawn(s), stalemate(s));
  assert.match(drawn(new Chess('8/8/8/3k4/8/8/8/4K3 w - - 0 1'), 'q'), /퀸을 검은 킹이 잡았어요/);
});
const next = c => new Chess(c.fen().replace(/ b (\S+) \S+/, ' w $1 -')), move = (c, from, to) => c.moves({verbose: true}).find(m => m.to === to && (!from || m.from === from) && (!m.promotion || m.promotion === 'q'));
test('덧붙인 규칙은 실제로 둘 수 있는 수다', () => {
  for (const s of EXTRA) {
    let c = new Chess(whole(s.f)); for (const [i, [goal, , only, fen]] of s.m.entries()) { if (fen) c = new Chess(fen); const m = move(c, only ? s.at : null, goal); assert.ok(m, s.h + goal); c.move(m.san); if (i < s.m.length - 1) c = next(c); }
    if (s.id === 'stalemate') assert.ok(c.isCheckmate());
  }
  assert.equal(PGN.length, 33); assert.ok(new Chess(at(33).fen).isCheckmate()); assert.ok(SC.every(s => ![...s.t, s.a || '', s.q || ''].some(t => /니다|습니까/.test(t))));
});
test('일곱 장의 장면은 모두 할 수 있고, 확인 문제의 답이 체스 규칙과 맞다', () => {
  assert.equal(TRIP.length, 7); const says = [];
  for (const c of TRIP) { let g, n; for (const [i, b] of c.b.entries()) {
    const id = `${c.h} ${i}`; if (b.f) { g = new Chess(whole(b.f)); n = b.n; } assert.ok(g, id); assert.ok(b.s.length && [b.me, b.roam, b.go, b.tap, b.pick].filter(Boolean).length === 1, id); assert.ok(b.me || b.do, id);
    const inside = q => q.charCodeAt(0) - 97 < n && q[1] <= n; if (b.at && b.f) assert.equal(g.get(b.at)?.type, 'p', id);
    if (g.turn() === 'w' && g.isCheck()) assert.ok(b.hot || b.pick, id + ' 뜻밖의 체크');
    if (b.go) { let x = g; for (const [j, [f, t]] of b.go.entries()) { const m = move(x, f, t); assert.ok(m && inside(t), `${id} ${f}${t}`); x = new Chess(x.fen()); x.move(m.san); if (j < b.go.length - 1) x = next(x); } if (c.h === '체크메이트') assert.ok(x.isCheckmate(), id); if (b.hot) assert.ok(!next(x).isCheck(), id); g = x; }
    if (b.roam) { let x = g, at = b.roam[0]; for (let k = 0; k < b.roam[1]; k++) { const L = x.moves({square: at, verbose: true}).filter(m => inside(m.to)); assert.ok(L.length, id); x = new Chess(x.fen()); x.move(L[0].san); at = L[0].to; x = next(x); } }
    if (b.tap) { const who = {'폰과 첫걸음': 'c3', '곧게 가는 룩': 'b2', '비스듬히 가는 비숍': 'b2', '뛰어넘는 나이트': 'c2', '가장 힘센 퀸': 'c3'}[c.h], foes = g.board().flat().filter(p => p?.color === 'b' && inside(p.square)).map(p => p.square);
      if (n === 5 && who) { const hit = g.moves({square: who, verbose: true}).filter(m => m.captured).map(m => m.to).sort(), want = c.h === '가장 힘센 퀸' ? foes.filter(q => !hit.includes(q)) : hit; assert.deepEqual(want, b.tap, id); for (const q of foes) assert.ok(b.tap.includes(q) || b.no[q], id + q); }
      if (c.h === '킹과 체크') assert.deepEqual(['b1', 'b2', 'b3', 'c1', 'c3', 'd1', 'd2', 'd3'].filter(q => g.attackers(q, 'b').length), b.tap); }
    if (b.pick) assert.equal(b.pick.filter(p => p[1]).length, 1, id);
    says.push(...b.s.map(x => x[1]), ...(b.ok || []).map(x => x[1]), ...Object.values(b.no || {}), b.miss || '', ...(b.me || []).map(x => x[1]), ...(b.pick || []).map(x => x[2]), ...(b.go || []).map(x => x[2] || ''));
  } }
  for (const t of [...says, ...FAQ.map(f => f[1]), DUNNO, ...Object.values(RULE), ...EXTRA.flatMap(s => [...s.m.map(m => m[1]), s.end])]) for (const x of t.split(/(?<=[.?!])\s/).filter(Boolean)) if (!['체크!', '제 꿈은', '피하기, 막기, 잡기.', '위로 둘, 옆으로 하나!', '걸을 때는 앞으로, 잡을 때는 비스듬히.', '몇 칸이든요.'].includes(x)) assert.match(x, /[요죠][.?!]$/, x);
});
test('배우는 중에 자주 묻는 질문에 맞는 답을 한다', () => {
  for (const [q, a] of [['폰은 뒤로 못 가?', /뒤로 못/], ['체크메이트가 뭐예요', /대국이 끝나/], ['나이트는 어떻게 움직여', /두 칸/], ['폰은 몇 개예요?', /여덟/], ['누가 먼저 둬요?', /흰 편/], ['퀸은 몇 점이야', /9점/], ['잡으면 어디로 가요?', /돌아오지/], ['꼭 잡아야 돼?', /꼭 잡을 필요/], ['오늘 날씨 어때', /바로 답하기 어려/]]) assert.match(answer(q), a, q);
});
test('규칙을 배우며 하는 질문은 지금 장면을 담아 코치에게 간다', () => {
  const r = buildCoach({kind: 'lesson', ch: 1, b: 2, fen: whole(TRIP[1].b[2].f), turns: [{role: 'user', content: '룩은 뒤로도 가?'}]}), t = r.messages[0].content; assert.match(t, /2장, 곧게 가는 룩/); assert.match(t, /d3의 폰/); assert.match(t, /흰 룩 a3/); assert.ok(!/ h8/.test(t), '보이지 않는 킹은 말하지 않는다'); assert.match(t, /룩은 뒤로도 가/);
  assert.throws(() => buildCoach({kind: 'lesson', ch: 0, b: 0, fen: 'x', turns: [{role: 'user', content: 'a'}]})); assert.throws(() => buildCoach({kind: 'lesson', ch: 0, b: 0, turns: []})); assert.ok(buildCoach({kind: 'lesson', ch: 99, b: -4, turns: [{role: 'user', content: '안녕'}]}));
});
test('백랭크 문제의 킹은 정말 갇혀 있고, 무방비 문제의 기물은 정말 지켜지지 않는다', () => {
  const at = z => { const c = new Chess(z[1]), [u, ...sol] = z[2].split(' '); c.move({from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4]}); return {c, sol}; };
  for (const z of BANK.backRank) { const {c, sol} = at(z); if (sol.length <= 7) assert.equal(motif(c.fen(), sol), 'backRank', z[0]); }
  for (const z of BANK.hanging) { const {c, sol} = at(z), to = sol[0].slice(2, 4); assert.ok(c.get(to), z[0]); assert.equal(c.attackers(to, c.turn() === 'w' ? 'b' : 'w').length, 0, z[0]); }
  for (const k of ['mate', 'backRank']) for (const z of BANK[k]) { const {c, sol} = at(z); for (const u of sol) c.move({from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4]}); assert.ok(c.isCheckmate(), z[0]); }
});
test('풀고 난 뒤 무엇을 얻었는지 사실대로 말한다', () => {
  const f = 'r3k3/1p3ppp/8/p2N4/1P6/P7/5PPP/6K1 w - - 0 1'; assert.equal(spoils(f, pv(f, 'Nc7+ Kd7 Nxa8')), '룩을 얻었어요.'); assert.equal(spoils(f, pv(f, 'Nc7+ Kd7')), '');
  const g = '4kr2/pp1q3p/8/8/8/7Q/PPP3PP/5RK1 w - - 0 1'; assert.equal(spoils(g, pv(g, 'Rxf8+ Kxf8 Qxd7'), false), '퀸을 얻어요.');
  const r = '4k3/5ppp/3p4/4r3/8/6B1/5PPP/6K1 w - - 0 1'; assert.equal(spoils(r, pv(r, 'Bxe5')), '', '되잡히면 말하지 않는다');
});
test('이미 크게 기운 판의 작은 차이와, 얻는 것 없이 길만 열린 수는 약점으로 적지 않는다', () => {
  const f = '4k3/pp3ppp/8/3n4/8/8/PP3PPP/3R2K1 w - - 0 1', d = (cp, mcp, m) => diagnose(f, 'g2g3', L(f, 'Rxd5 a6 Rd1', cp, m), L(f, 'g3 a6', mcp));
  assert.equal(d(1500, 1100).theme, undefined); assert.equal(d(500, 200).theme, 'hanging'); assert.equal(d(0, 1100, 5).theme, undefined); assert.equal(d(0, 1100, 2).theme, 'mate');
  const g = '2r1k1nr/pbqpp2p/2n2p1b/4P1pP/3P4/5N2/PPPBBPP1/R2QK2R b KQk - 0 13'; assert.notEqual(motif(g, pv(g, 'g4 Nh2 Bxd2+ Qxd2 fxe5')), 'discovered');
});
test('노트가 넘치면 이유를 적은 옛 장면은 남기고, 최근 40개는 지우지 않는다', () => {
  const day = i => Date.now() - i * DAY, all = Array.from({length: 260}, (_, i) => mistake(i, {t: day(i), loss: 100, ...(i >= 240 ? {why: '생각'} : {}), ...(i > 40 && i < 60 ? {done: true} : {})})), K = keepNotes(all);
  assert.equal(K.length, 200); assert.equal(K.filter(n => n.why).length, 20); assert.ok(all.slice(0, 40).every(n => K.includes(n))); assert.ok(!K.some(n => n.done)); assert.ok(K.every((n, i) => !i || K[i - 1].t >= n.t));
  put({notes: all.slice(60)}); const c = new Chess(), m = c.move('a3'), n = N.note(FEN0, m, {d: {theme: 'fork', kind: 'missed', loss: 200}, top: [{pv: ['e2e4']}], mine: {pv: []}, grade: '실수'}, '컴퓨터 대국', {gid: 'z'});
  assert.equal(state.S.notes.length, 200); assert.ok(state.S.notes.includes(n)); assert.equal(state.S.notes.filter(n => n.why).length, 20);
});
test('자정이 지나면 다시 볼 장면이 돌아온다', t => {
  t.mock.timers.enable({apis: ['Date'], now: new Date('2026-03-07T23:58:00').getTime()});
  put({notes: [mistake(1, {t: Date.now(), gid: 'a'}), mistake(2, {t: Date.now(), gid: 'b'})]}); const [a, b] = state.S.notes; N.reviewed(a, false); N.reviewed(b, true); assert.equal(N.dueNotes().length, 0);
  t.mock.timers.tick(3 * 6e4); assert.equal(N.dueNotes().length, 2); N.reviewed(a, true); assert.equal(new Date(a.due).getHours(), 0); assert.equal(new Date(a.due).getDate(), 9);
});
test('기록을 지우면 노트와 플랜이 비고, 규칙을 아는지와 Elo는 남는다', () => {
  put({me: {elo: 900, goal: 1100, minutes: 20, known: true, hist: []}, rules: true, notes: [mistake(1)], stat: {fork: {ok: 1, no: 1}}, drills: {rook: {ok: 1, t: 1}}}); P.makePlan(); state.wipe(); const {S} = state;
  assert.deepEqual([S.notes.length, S.plan, S.me.elo, S.rules, Object.keys(S.drills).length], [0, null, 900, true, 0]); assert.equal(P.today(), -1); assert.equal(P.track('game'), null); assert.equal(P.nextTask(), null); assert.equal(N.dueNotes().length, 0); assert.ok(P.makePlan().days.length === 7);
});
test('뒤에 있는 대국을 먼저 둬도 플랜에 표시하고, 세기가 많이 다르면 세지 않는다', () => {
  const plan = () => ({t: 1, days: [[{k: 'puzzle', theme: 'fork', n: 2, did: 0}], [{k: 'game', elo: 800, ask: 'key', n: 1, did: 0}]]});
  put({plan: plan(), game: {elo: 1400}}); assert.equal(P.track('game'), null); put({plan: plan(), game: {elo: 850}}); assert.equal(P.track('game').day, false); assert.equal(P.today(), 0); assert.equal(P.nextTask().k, 'puzzle');
});
test('조사와 말투', () => {
  assert.equal(josa('d6', '을', '를'), 'd6을'); assert.equal(josa('d5', '을', '를'), 'd5를'); assert.equal(josa('폰', '은', '는'), '폰은'); assert.equal(josa('', '이', '가'), '가');
  const c = new Chess('4k3/3P4/2n5/1P6/8/5N2/8/4K2R w K - 0 1'), m = s => new Chess(c.fen()).move(s);
  assert.equal(doing(m('Ng5')), '나이트를 g5로 두는 수'); assert.equal(doing(m('bxc6')), '폰으로 c6의 나이트를 잡는 수'); assert.equal(doing(m('O-O')), '킹 쪽 캐슬링'); assert.match(say(m('bxc6')), /나이트 잡기/);
});

test('명경기 자료실: 기보와 장면, 설명에 나오는 수순이 규칙에 맞는다', async () => {
  const {GAMES, spot, find} = await import('../public/js/archive.js');
  assert.equal(new Set(GAMES.map(g => g.id)).size, GAMES.length);
  for (const g of GAMES) {
    assert.ok(spot(g, g.pgn.length).fen, g.id); assert.equal(g.sc[0].n, 0); assert.equal(g.sc.at(-1).n, g.pgn.length, g.id);
    g.sc.forEach((s, i) => { assert.ok(!i || s.n > g.sc[i - 1].n, g.id + s.n); assert.ok(![...s.t, s.q || '', s.a || ''].some(t => /니다|습니까/.test(t)), g.id); if (s.q) assert.ok((spot(g, s.n).fen.split(' ')[1] === 'w' ? g.w : g.b).includes(g.by), g.id + s.n); });
  }
  const LINES = {immortal: ['40 Nxg7+ Kd8 Qf6+ Nxf6 Be7#'], evergreen: ['40 Qxd7+ Kxd7 Bf5+ Kc6 Bd7#'], steinitz: ['42 Rxe7+ Qxe7 Rxc8+', '42 Rxe7+ Kxe7 Re1+'], rubinstein: ['49 Rh3 Qxe4 Rxh2#'], marshall: ['37 Nd4', '36 Rxd5 exd5 Qxe8+', '45 Qg3 hxg3 Ne2#', '45 Qg3 fxg3 Ne2+ Kh1 Rxf1#', '45 Qg3 Qxg3 Ne2+ Kh1 Nxg3+'],
    kinghunt: ['20 Qxh7+ Kxh7 Nxf6+ Kh8 Ng6#', '34 O-O-O#', '34 Kd2#'], capablanca: ['70 Bxf7+ Rxf7 b8=Q+ Kh7 Rxh6+ Kxh6 Qh8+ Kg6 Qh5#'], alekhine: ['51 Re3 fxe3 Qxg3+', '61 Ne4 fxe3 Nxd2'], century: ['21 Na4 Nxa4 Nxe4', '33 Be6 Bxe6 Qb5+ Kg1 Ne2+ Kf1 Ng3+ Kg1 Qf1+ Rxf1 Ne2#'], spassky: ['42 Nxe5+ Kh7 Qe4+ g6 Rxf8'],
    octopus: ['67 Nf2+ Rxf2 Bxd3'], polgar: ['31 Ne3 Qxg5 Nf3#'], deepblue: ['14 Nxe6 fxe6 Bg6+'], kasparov: ['48 Re7+ Qxe7 Qxd4+ Kb8 Qb6+ Bb7 Nc6+', '70 Bf1 Qxf1 Qc2+ Ke1 Re7+'], anand: ['31 Nde5 fxe5 Qxd4+ Kh1 Qg1+ Rxg1 Nf2#'], carlsen: ['98 Qh6+ Kxh6 Rh8#', '98 Qh6+ gxh6 Rxf7#']};
  for (const [id, L] of Object.entries(LINES)) for (const line of L) { const [n, ...moves] = line.split(' '), c = new Chess(spot(GAMES.find(g => g.id === id), +n).fen); for (const m of moves) assert.equal(c.move(m).san, m, `${id} ${line}`); }
  assert.deepEqual(find('피셔').map(g => g.id), ['century', 'reykjavik']); assert.deepEqual(find('1972').map(g => g.id), ['reykjavik']); assert.ok(find('fischer').length === 2 && find('1910년대').length === 3 && find('퀸 희생').length > 3 && !find('없는사람').length);
});
