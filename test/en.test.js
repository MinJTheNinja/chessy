// 영어 화면: 빠진 문장이 없는지, 문장이 자연스럽게 이어지는지, 영어로 말한 수와 질문을 알아듣는지
import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {allKeys} from './keys.mjs';
globalThis.localStorage = {getItem: () => null, setItem() {}}; globalThis.addEventListener ??= () => {}; globalThis.document ??= {addEventListener() {}};
const {use, ko, en, each} = await import('../public/js/lang.js'), {default: EN} = await import('../public/js/en.js'), {default: OLD} = await import('../public/js/en-archive.js');
const {say, doing, lesson, gradeName, srcName, THEMES} = await import('../public/js/words.js'), {readMove, narrow, readBoard, readSquare, readPiece, spoken, why} = await import('../public/js/moves.js');
const {spoils} = await import('../public/js/tactics.js'), {TRIP, answer, FAQ, RULE} = await import('../public/js/course.js'), {buildCoach, readHabit, stripHabit, readGot} = await import('../public/js/prompt.js'), {GAMES, find} = await import('../public/js/archive.js');
const START = new Chess().fen();

test('코드에 있는 모든 한국어 문장에 영어가 있고, 쓰지 않는 영어는 없다', () => {
  const all = {...EN, ...OLD}, used = new Set(allKeys().map(([, k]) => k)); assert.ok(used.size > 1500);
  assert.deepEqual([...used].filter(k => all[k] === undefined), []); assert.deepEqual(Object.keys(all).filter(k => !used.has(k)), []);
  const slots = s => new Set([...s.matchAll(/\{(\d)/g)].map(m => m[1]));
  for (const [k, v] of Object.entries(all)) { if (k !== '한국어') assert.doesNotMatch(v, /[가-힣]/, k); for (const i of slots(v)) assert.ok(slots(k).has(i), k); assert.doesNotMatch(v.replace(/\{\d([\^_]|\|[^|}]*\|[^}]*)?\}/g, ''), /[{}]/, k); }
});
test('영어가 기본이고, 한국어를 고르면 코드의 문장이 그대로 나온다', () => {
  assert.equal(en(), true); assert.equal(ko`룩`, 'rook'); assert.equal(THEMES.fork.name, 'Fork');
  const T = each(() => ({a: ko`룩`})); try { use('ko'); assert.equal(ko`룩`, '룩'); assert.equal(T.a, '룩'); assert.equal(THEMES.fork.name, '포크'); } finally { use('en'); } assert.equal(T.a, 'rook');
});
test('수를 영어로 읽는다', () => {
  const m = (fen, s) => new Chess(fen).move(s);
  assert.equal(say(m(START, 'Nf3')), 'knight to f3'); assert.equal(doing(m('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'exd5')), 'pawn takes the pawn on d5');
  assert.equal(say(m('4k2r/8/8/8/8/8/8/4K2R b Kk - 0 1', 'O-O')), 'castle kingside'); assert.match(say(m('7k/P7/8/8/8/8/8/K7 w - - 0 1', 'a8=Q+')), /^pawn to a8, promoting to a queen, check$/);
  assert.equal(spoken(m(START, 'e4')), 'pawn went from e2 to e4.'); assert.match(spoken(m('4k2r/8/8/8/8/8/8/4K2R w Kk - 0 1', 'O-O')), /^king castled kingside/);
  assert.equal(spoils('4k3/5ppp/3p4/4r3/8/6B1/5PPP/6K1 w - - 0 1', ['g3e5', 'd6e5', 'g1f1']), 'You won a rook for a bishop.'); assert.match(lesson('mate'), /^Checkmate: /);
  assert.equal(gradeName('실수'), 'a mistake'); assert.equal(srcName('오페라 게임'), 'The Opera Game');
});
test('영어로 말한 수를 알아듣는다', () => {
  const c = new Chess(), go = (t, d = c) => readMove(t, d)?.move?.san;
  for (const [t, san] of [['knight f3', 'Nf3'], ['Knight to f3.', 'Nf3'], ['e4', 'e4'], ['pawn to e4', 'e4'], ['Nf3', 'Nf3'], ['move my knight to c3', 'Nc3'], ['pawn e2 to e4', 'e4']]) assert.equal(go(t), san, t);
  const castle = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'); assert.equal(go('castle kingside', castle), 'O-O'); assert.equal(go('castle queenside', castle), 'O-O-O'); assert.match(readMove('castle', castle).ask, /kingside or queenside/);
  const two = new Chess('4k3/8/8/8/8/8/8/R4RK1 w - - 0 1'), q = readMove('rook to d1', two); assert.match(q.ask, /2 rooks/); assert.equal(narrow('the one on a1', q.many).from, 'a1');
  assert.equal(go('queen takes pawn', new Chess('4k3/8/8/3p4/8/8/8/3QK3 w - - 0 1')), 'Qxd5');
  for (const t of ['why is that bad?', 'I wanted to control the center', 'what should I do with my knight', 'is the king safe']) assert.equal(readMove(t, c), null, t);
  assert.match(readMove('rook to a5', c).no, /can't/); assert.match(why(new Chess('4k3/8/8/8/8/8/4r3/K7 w - - 0 1'), 'k', null, 'a2'), /watching a2/);
  assert.equal(readSquare('c4'), 'c4'); assert.equal(readPiece('the knight'), 'n');
});
test('판을 영어로 읽어 준다', () => {
  const c = new Chess(), m = c.move('e4'); assert.match(readBoard('read the board', c, m, 'w'), /^White has king e1.*Black to move\.$/s); assert.match(readBoard('my pieces', c, m, 'w'), /^You have king e1/); assert.equal(readBoard('last move', c, m, 'w'), 'The last move was the white pawn from e2 to e4.');
  assert.equal(readBoard('why did you play that', c, m, 'w'), null);
});
test('규칙 수업과 자료실이 영어로 나온다', () => {
  assert.equal(TRIP.length, 7); assert.doesNotMatch(JSON.stringify(TRIP), /[가-힣]/); assert.doesNotMatch(JSON.stringify([...GAMES]), /[가-힣]/);
  assert.equal(answer('can a pawn go backward?').includes('backward') || /can’t go back/.test(answer('can a pawn go backward?')), true); assert.ok(FAQ.length > 15); assert.match(RULE.n, /two squares/);
  for (const [w, id] of [['Fischer 1972', /Fischer/], ['opera', /Morphy/], ['1850s', /Anderssen/]]) assert.ok(find(w).some(g => id.test(g.w + g.b)), w);
});
test('코치에게 영어로 부탁하고, 영어 꼬리표를 읽는다', () => {
  const b = {kind: 'talk', fen: START, u: 'e2e4', grade: '좋은 수', theme: 'fork', theme_kind: 'missed', elo: 900, check: true, top: [{cp: 30, pv: ['e2e4']}], mine: {cp: 30, pv: ['e2e4']}, turns: [{role: 'user', content: 'I want the center'}]}, p = buildCoach(b), all = p.system + p.messages[0].content;
  assert.doesNotMatch(all, /[가-힣]/); assert.match(p.system, /in English/); assert.match(p.system, /"Type: "/); assert.match(all, /verdict: a good move/); assert.match(all, /Understood: yes/);
  for (const x of [{kind: 'plan', plan: ['a'], stats: [], notes: []}, {kind: 'diagnose'}, {kind: 'lesson', ch: 0, b: 1, turns: [{role: 'user', content: 'why?'}]}]) { const q = buildCoach(x); assert.doesNotMatch(q.system + q.messages[0].content, /[가-힣]/, x.kind); }
  const said = 'Nice. You guarded the knight.\nUnderstood: yes\nType: King safety'; assert.equal(stripHabit(said), 'Nice. You guarded the knight.'); assert.equal(readGot(said), true); assert.equal(readHabit(said), '킹 안전'); assert.equal(readGot('x\nUnderstood: not yet'), false);
});
