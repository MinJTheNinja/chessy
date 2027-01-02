// 최근 열 판에서 되풀이된 습관을 센다
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = {getItem: () => null, setItem() {}}; globalThis.addEventListener = () => {};
const {S} = await import('../public/js/state.js'), {habits, habit, habitOf, headline, trend} = await import('../public/js/habits.js'), {use} = await import('../public/js/lang.js'); use('ko');

const n = (gid, t, x = {}) => ({fen: `f${gid}${t}`, u: 'e2e4', best: 'd2d4', ans: ['d2d4'], gid: 'g' + gid, t, theme: 'fork', kind: 'allowed', ...x});
/* when[i]가 1이면 i번째 판(클수록 최근)에서 습관이 나왔다 */
function load(when, extra = {}) { S.games = when.map((_, i) => ({id: 'g' + i, t: i, ev: [0, 1]})).reverse(); S.notes = when.flatMap((on, i) => on ? [n(i, i, extra)] : []); }

test('열 판 가운데 몇 판인지 세고, 앞뒤 다섯 판을 견준다', () => {
  load([0, 1, 1, 1, 1, 1, 0, 0, 1, 0, 0, 1]); const H = habit(); // 열두 판 가운데 앞의 두 판은 세지 않는다
  assert.deepEqual([H.k, H.n, H.of, H.was, H.now, H.trend], ['상대 응수', 6, 10, 4, 2, 'less']); assert.equal(H.dots.length, 10); assert.equal(H.dots.at(-1), true); assert.equal(H.dots[5], false);
  assert.equal(headline(H), '최근 10판 중 6판에서 상대의 다음 수를 놓쳤어요'); assert.match(trend(H), /^줄고 있어요\. 앞선 5판에서는 4판, 최근 5판에서는 2판/);
  use('en'); assert.equal(headline(H), "In 6 of your last 10 games, you missed your opponent's next move"); use('ko');
});
test('기록이 적으면 습관이라고 하지 않는다', () => {
  load([1, 1]); assert.equal(habit(), null); load([0, 1, 0]); assert.equal(habit(), null); assert.equal(habits().length, 1); load([1, 1, 0]); assert.equal(habit().n, 2); assert.equal(trend(habit()), '');
});
test('엔진이 보지 않은 판은 세지 않는다', () => { load([1, 1, 0]); delete S.games[0].ev; assert.equal(habit(), null); });
test('한 판에서 여러 번 나와도 한 판이다', () => { load([1, 1, 0]); S.notes.push(n(1, 50), n(1, 51)); assert.equal(habit().n, 2); assert.equal(habit().scenes.length, 4); });
test('다른 판에서 똑같은 실수를 하면 두 판으로 센다', async () => {
  const {note} = await import('../public/js/notes.js'), fen = 'r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', f = {grade: '실수', d: {loss: 170, theme: 'plan', kind: 'missed'}, top: [{pv: ['f3d4']}], mine: {pv: ['f3e5', 'd8g5']}}, {Chess} = await import('../public/vendor/chess.js');
  load([0, 0, 0]); for (const gid of ['g0', 'g1', 'g1']) note(fen, new Chess(fen).move('Nxe5'), f, '컴퓨터 대국', {gid}); assert.equal(S.notes.length, 1); assert.deepEqual([habit().k, habit().n, habit().scenes.length], ['상대 응수', 2, 1]);
});
test('코치가 정한 유형이 먼저고, 없으면 놓친 전술로 짐작한다', () => {
  assert.equal(habitOf(n(1, 1, {type: '킹 안전'})), '킹 안전'); assert.equal(habitOf(n(1, 1, {type: '좋은 생각'})), '상대 응수');
  for (const [theme, kind, want] of [['hanging', 'missed', '잡을 기물'], ['hanging', 'allowed', '상대 응수'], ['mate', 'allowed', '킹 안전'], ['mate', 'missed', '잡을 기물'], ['plan', 'missed', '전개'], ['calc', 'missed', '계산'], ['', '', '']]) assert.equal(habitOf(n(1, 1, {theme, kind})), want, theme);
  assert.equal(habitOf(n(1, 1, {u: 'd2d4'})), '');
  // e5 폰을 잡은 뒤 퀸이 나이트와 g2를 함께 노리는 장면. 전술 이름은 없어도 상대의 다음 수를 놓친 것이다
  assert.equal(habitOf(n(1, 1, {theme: 'plan', kind: 'missed', fen: 'r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', u: 'f3e5', foe: 'd8g5'})), '상대 응수');
});
