// 브라우저 기록 합치기와 상대 세기 표의 규칙을 지킨다
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = {getItem: () => null, setItem() {}}; globalThis.addEventListener = () => {};
const {merge} = await import('../public/js/state.js'), {strength, MIN, MAX} = await import('../public/js/strength.js'), {default: CURVE} = await import('../public/js/curve.js');
const note = (fen, t, x = {}) => ({fen, u: 'e2e4', t, ...x});
test('두 기기의 기록을 잃지 않고 합친다', () => {
  const m = merge({notes: [note('a', 2, {why: '이유'})], seen: ['1'], chapter: 2, stat: {pin: {ok: 3, no: 1}}}, {notes: [note('a', 2), note('b', 5)], seen: ['2'], chapter: 5, stat: {pin: {ok: 1, no: 2}}, me: {elo: 900, known: true}});
  assert.deepEqual(m.notes.map(n => n.fen), ['b', 'a']); assert.equal(m.notes[1].why, '이유'); assert.deepEqual(m.seen.sort(), ['1', '2']); assert.equal(m.chapter, 5); assert.deepEqual(m.stat.pin, {ok: 3, no: 2}); assert.equal(m.me.elo, 900);
});
test('한 기기에서 지운 기록은 다른 기기에서 되살아나지 않는다', () => assert.deepEqual(merge({wiped: 10}, {notes: [note('a', 5), note('b', 12)]}).notes.map(n => n.fen), ['b']));
test('Elo가 높을수록 상대가 강해진다', () => {
  for (let i = 1; i < CURVE.length; i++) assert.ok(CURVE[i].elo > CURVE[i - 1].elo);
  let last = null; for (let e = MIN; e <= MAX; e += 50) { const s = strength(e), k = s.uciElo ? 10000 + s.uciElo : -s.slip - s.wild; if (last !== null) assert.ok(k >= last, String(e)); last = k; }
});
