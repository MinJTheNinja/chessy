// 브라우저 기록 합치기, 여러 탭, 상대 세기 표의 규칙을 지킨다
import test from 'node:test';
import assert from 'node:assert/strict';

/* 가짜 브라우저. 탭은 state.js를 따로따로 불러온 것이고 localStorage와 쿠키(서버)를 함께 쓴다 */
let box = null, tabs = [], hooks = {}, room = Infinity;
globalThis.localStorage = {getItem: () => box, setItem(k, v) { if (v.length > room) throw new Error('quota'); box = v; const from = turn; queueMicrotask(() => { for (const t of tabs) if (t.id !== from && !t.asleep) as(t, () => t.on.storage?.({key: k, newValue: v})); }); }};
let turn = 0; const as = (t, f) => { const was = turn; turn = t.id; try { return f(); } finally { turn = was; } };
globalThis.addEventListener = (k, f) => { hooks[k] = f; };
async function tab() { hooks = {}; const id = tabs.length + 1, m = await import(`../public/js/state.js?tab=${id}-${Math.random()}`), t = {id, m, on: hooks, told: []}; m.watch(e => t.told.push(e)); tabs.push(t); return t; }
const reset = (b = null) => { box = b; tabs = []; room = Infinity; }, rest = (ms = 5) => new Promise(r => setTimeout(r, ms));
/* 서버: 쿠키의 회원(who)마다 한 줄 */
const db = {}; let who = null, online = true;
globalThis.fetch = async (url, {method, body} = {}) => {
  if (!online) throw new TypeError('offline'); const res = (s, d) => new Response(JSON.stringify(d), {status: s}); if (!who) return res(401, {});
  const row = db[who] ??= {data: null, rev: 0}; if (method === 'GET') return res(200, {...row, owner: who});
  const b = JSON.parse(body); if (b.owner !== who) return res(409, {owner: null}); if (b.rev !== row.rev) return res(409, {...row, owner: who}); row.data = b.data; row.rev++; return res(200, {rev: row.rev});
};

const {merge} = await import('../public/js/state.js'), {strength, MIN, MAX} = await import('../public/js/strength.js'), {default: CURVE} = await import('../public/js/curve.js');
const note = (fen, t, x = {}) => ({fen, u: 'e2e4', t, ...x}), A = {email: 'a@x.co'}, B = {email: 'b@x.co'};
test('두 기기의 기록을 잃지 않고 합친다', () => {
  const m = merge({notes: [note('a', 2, {why: '이유'})], seen: ['1'], chapter: 2, stat: {pin: {ok: 3, no: 1}}}, {notes: [note('a', 2), note('b', 5)], seen: ['2'], chapter: 5, stat: {pin: {ok: 1, no: 2}}, me: {elo: 900, known: true}});
  assert.deepEqual(m.notes.map(n => n.fen), ['b', 'a']); assert.equal(m.notes[1].why, '이유'); assert.deepEqual(m.seen.sort(), ['1', '2']); assert.equal(m.chapter, 5); assert.deepEqual(m.stat.pin, {ok: 3, no: 2}); assert.equal(m.me.elo, 900);
});
test('한 기기에서 지운 기록은 다른 기기에서 되살아나지 않는다', () => {
  const m = merge({wiped: 10}, {notes: [note('a', 5), note('b', 12)], plan: {t: 9, days: []}, game: {id: '1', mv: []}, gameT: 8, seen: ['1'], drills: {q: {ok: 1, t: 5}}, stat: {pin: {ok: 1, no: 0}}});
  assert.deepEqual(m.notes.map(n => n.fen), ['b']); assert.equal(m.plan, null); assert.equal(m.game, null); assert.deepEqual([m.seen, m.drills, m.stat], [[], {}, {}]);
});
test('다시 풀기 일정은 나중에 다시 본 기기를 따른다', () => {
  const old = note('a', 1, {due: 100, step: 1, seenT: 50, done: true}), late = note('a', 1, {due: 90, step: 0, seenT: 60, done: false, why: '이유'});
  for (const [x, y] of [[old, late], [late, old]]) { const n = merge({notes: [x]}, {notes: [y]}).notes[0]; assert.deepEqual([n.due, n.step, n.seenT, n.done, n.why], [90, 0, 60, false, '이유']); }
  assert.equal(merge({notes: [note('a', 1)]}, {notes: [note('a', 1, {done: true})]}).notes[0].done, true); assert.equal('due' in merge({notes: [note('a', 1)]}, {}).notes[0], false);
});
test('같은 실수를 또 해서 처음으로 돌린 일정은 다른 기기의 옛 일정에 지지 않는다', () => {
  const again = note('a', 200, {step: 0, due: 200, seenT: 0, done: false}), before = note('a', 1, {step: 4, due: 900, seenT: 50, done: true});
  for (const [x, y] of [[again, before], [before, again]]) { const n = merge({notes: [x]}, {notes: [y]}).notes[0]; assert.deepEqual([n.t, n.step, n.due, n.done, 'seenT' in n], [200, 0, 200, false, false]); }
  const n = merge({notes: [again]}, {notes: [{...before, step: 1, due: 400, seenT: 300, done: false}]}).notes[0]; assert.deepEqual([n.t, n.step, n.due, n.seenT], [200, 1, 400, 300]);
});
test('옛 화면이 gameT를 고치지 않고 시작한 대국도 가장 새 대국으로 본다', () => {
  const now = Date.now(), id = now.toString(36); assert.equal(merge({game: {id, mv: ['e2e4']}, gameT: 5}, {game: null, gameT: now - 1000}).game.id, id);
});
test('노트가 200개를 넘으면 이유를 적은 장면부터 남긴다', () => {
  const m = merge({notes: Array.from({length: 200}, (_, i) => note('n' + i, 1000 + i))}, {notes: [note('old', 1, {why: '이유'})]}); assert.equal(m.notes.length, 200); assert.ok(m.notes.some(n => n.fen === 'old'));
});
test('owner를 모르는 옛 서버로 되돌아가도 저장이 이어지고, 다시 묻기를 되풀이하지 않는다', async () => {
  reset(); for (const k in db) delete db[k]; who = A.email; const real = globalThis.fetch, calls = []; globalThis.fetch = async (...a) => { calls.push(a[0]); const r = await real(...a), {owner, ...d} = await r.json(); return new Response(JSON.stringify(d), {status: r.status}); };
  try {
    const t = await tab(); assert.equal(await t.m.connect(A), true); db[A.email] = {data: {chapter: 4, owner: A.email}, rev: 9}; t.m.S.notes.unshift(note('x', 1)); t.m.save(); assert.equal(await t.m.flush(), true); await rest();
    assert.equal(db[A.email].data.chapter, 4); assert.equal(db[A.email].data.notes.length, 1); assert.ok(calls.length < 6); assert.ok(!t.told.some(e => e.who)); t.m.forget();
  } finally { globalThis.fetch = real; }
});
test('기초 연습, 대국 분석, 플랜 진도를 합친다', () => {
  const day = did => ({t: 5, days: [[{k: 'game', n: 1, did}, {k: 'mine', n: 3, did: 1 - did}]]});
  const m = merge({drills: {q: {ok: 2, t: 5}}, games: [{id: 'g', t: 1, mv: ['e2e4']}], plan: day(0)}, {drills: {q: {ok: 1, t: 9}, r: {ok: 1, t: 3}}, games: [{id: 'g', t: 1, mv: ['e2e4'], ev: [20], end: 'mate'}], plan: day(1)});
  assert.deepEqual(m.drills, {q: {ok: 2, t: 9}, r: {ok: 1, t: 3}}); assert.deepEqual(m.games, [{id: 'g', t: 1, mv: ['e2e4'], ev: [20], end: 'mate'}]); assert.deepEqual(m.plan.days[0].map(t => t.did), [1, 1]);
});
test('비운 대국은 되살아나지 않고, 나중에 둔 대국이 남는다', () => {
  assert.equal(merge({game: null, gameT: 9}, {game: {id: '1', mv: []}, gameT: 5}).game, null); assert.equal(merge({game: {id: '1'}, gameT: 3}, {game: {id: '2'}, gameT: 5}).game.id, '2'); assert.ok(merge({}, {game: {id: 'lz0', mv: []}}).game);
});
test('늦게 고친 탭이 다른 탭의 대국과 노트를 지우지 않는다', async () => {
  reset(); const a = await tab(), b = await tab(); b.asleep = true; // 알림을 받지 못한 탭
  as(a, () => { a.m.S.game = {id: 'g', mv: ['e2e4', 'g8f6']}; a.m.S.notes.unshift(note('x', 1)); a.m.save(); }); await rest();
  as(b, () => { b.m.S.sound = false; b.m.save(); }); await rest();
  const s = JSON.parse(box); assert.deepEqual(s.game.mv, ['e2e4', 'g8f6']); assert.equal(s.notes.length, 1); assert.equal(s.sound, false); assert.equal(a.m.S.sound, false); assert.ok(b.told.some(e => e.game)); assert.ok(!a.told.some(e => e.game));
});
test('합쳐도 화면이 들고 있던 노트와 대국 객체는 그대로다', async () => {
  reset(); const a = await tab(), b = await tab(); as(a, () => { a.m.S.notes.unshift(note('x', 1)); a.m.S.game = {id: 'g', mv: []}; a.m.save(); }); await rest(); const n = a.m.S.notes[0], g = a.m.S.game;
  as(b, () => { b.m.S.notes[0].why = '이유'; b.m.S.notes.unshift(note('y', 2)); b.m.save(); }); await rest(); assert.equal(n.why, '이유'); assert.equal(a.m.S.game, g);
  as(a, () => { n.done = true; g.mv.push('e2e4'); a.m.save(); }); await rest(); assert.equal(b.m.S.notes.find(x => x.fen === 'x').done, true); assert.deepEqual(b.m.S.game.mv, ['e2e4']);
});
test('다른 탭에서 회원이 바뀌면 앞 회원의 기록이 새 회원에게 섞이지 않는다', async () => {
  for (const asleep of [false, true]) {
    reset(); for (const k in db) delete db[k]; online = true; who = A.email; const one = await tab(); as(one, () => { one.m.S.notes.unshift(note('x', 1, {why: 'A의 비밀'})); }); await as(one, () => one.m.connect(A)); assert.equal(db[A.email].data.notes.length, 1);
    const two = await tab(); one.asleep = asleep; await as(two, () => two.m.connect(A)); assert.equal(await as(two, () => two.m.flush()), true); who = null; as(two, () => two.m.forget()); await rest(); who = B.email; await as(two, () => two.m.connect(B)); await rest();
    as(one, () => { one.m.S.sound = false; one.m.save(); }); await rest(); await as(one, () => one.m.flush()); await rest();
    assert.doesNotMatch(JSON.stringify(db[B.email]), /비밀/); assert.doesNotMatch(box, /비밀/); assert.equal(one.m.S.notes.length, 0); assert.ok(one.told.some(e => e.who)); assert.equal(db[A.email].data.notes.length, 1);
  }
});
test('서버가 회원이 다르다고 하면 저장을 멈추고 누구인지 다시 확인한다', async () => {
  reset(); for (const k in db) delete db[k]; who = A.email; const t = await tab(); await t.m.connect(A); who = B.email; t.m.S.notes.unshift(note('x', 1)); t.m.save(); assert.equal(await t.m.flush(), false); await rest(); assert.equal(db[B.email]?.data ?? null, null); assert.ok(t.told.some(e => e.who));
});
test('오프라인이면 다 보내지 못했다고 알려서 로그아웃이 기록을 지우지 않는다', async () => {
  reset(); for (const k in db) delete db[k]; online = true; who = A.email; const t = await tab(); await t.m.connect(A); online = false; t.m.S.notes.unshift(note('x', 1)); t.m.save();
  assert.equal(await t.m.flush(), false); assert.equal(t.m.S.notes.length, 1); online = true; assert.equal(await t.m.flush(), true); assert.equal(db[A.email].data.notes.length, 1); t.m.forget(); assert.equal(JSON.parse(box).notes.length, 0); assert.equal(JSON.parse(box).owner, undefined);
});
test('기록을 불러오지 못한 채로는 서버에 덮어쓰지 않는다', async () => {
  reset(); db[A.email] = {data: {chapter: 6}, rev: 4}; who = A.email; online = false; const t = await tab(); assert.equal(await t.m.connect(A), false); t.m.save(); online = true; assert.equal(await t.m.flush(), true); assert.equal(db[A.email].data.chapter, 6); t.m.forget();
});
test('모두 지우기는 다른 탭과 서버에서도 지워진다', async () => {
  reset(); for (const k in db) delete db[k]; who = A.email; const a = await tab(), b = await tab(); as(a, () => { a.m.S.notes.unshift(note('x', 1)); a.m.S.plan = {t: 1, days: []}; a.m.S.game = {id: 'g', mv: []}; }); await as(a, () => a.m.connect(A)); await rest();
  as(a, () => a.m.wipe()); await as(a, () => a.m.flush()); await rest(); assert.equal(b.m.S.notes.length, 0); as(b, () => b.m.save()); await rest(); const s = JSON.parse(box); assert.deepEqual([s.notes, s.plan, s.game], [[], null, null]); assert.deepEqual(db[A.email].data.notes, []); a.m.forget();
});
test('저장할 자리가 없으면 한 번 알린다', async () => { reset(); const t = await tab(); room = 10; t.m.save(); t.m.save(); await rest(); assert.equal(t.told.filter(e => e.full).length, 1); });
test('Elo가 높을수록 상대가 강해진다', () => {
  for (let i = 1; i < CURVE.length; i++) assert.ok(CURVE[i].elo > CURVE[i - 1].elo);
  let last = null; for (let e = MIN; e <= MAX; e += 50) { const s = strength(e), k = s.uciElo ? 10000 + s.uciElo : -s.slip - s.wild; if (last !== null) assert.ok(k >= last, String(e)); last = k; }
});
