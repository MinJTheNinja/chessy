// 명경기 해설과 체스 밖 질문: 서버에 있는 사실만 쓰는지, 수를 둔 이유를 막지 않는지
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildClassic} from '../server/classic.js';
import {speakIn} from '../server/lang.js';
import {GAMES, spot} from '../public/js/archive.js';
import {checker, sentences} from '../public/js/check.js';
import {line, uci} from '../public/js/tactics.js';
import {offTopic, isOff} from '../public/js/topic.js';

const READ = JSON.parse(fs.readFileSync(new URL('../server/classics.json', import.meta.url), 'utf8')), build = (b, l = 'ko') => speakIn(l, () => buildClassic({kind: 'classic', ...b}));

test('명경기의 모든 수에 엔진 결과가 있고, 그 국면에서 둘 수 있는 수다', () => {
  for (const g of GAMES) {
    assert.equal(READ[g.id]?.length, g.pgn.length, g.id);
    READ[g.id].forEach((x, n) => { const {fen} = spot(g, n); assert.equal(x.mine[2].split(' ')[0], uci(spot(g, n + 1).last), g.id + n); for (const [, , pv] of [...x.top, x.mine]) assert.equal(line(fen, pv.split(' ')).length, pv.split(' ').length, `${g.id} ${n}`); });
  }
});
test('명경기 설명: 어느 대국의 몇 번째 수인지만 받고, 첫 설명에만 나눠 보는 열쇠가 있다', () => {
  const a = build({game: 'immortal', ply: 40, fen: '엉뚱한 글', top: [{cp: 999}]}), t = a.messages[0].content;
  assert.match(t, /21수째, 안데르센의 Nxg7\+/); assert.match(t, /안데르센 승리/); assert.match(t, /나이트가 g7의 폰을 잡으며/); assert.doesNotMatch(t, /엉뚱한|999/); assert.ok(a.key);
  assert.equal(build({game: 'immortal', ply: 40}).key, a.key); assert.notEqual(build({game: 'immortal', ply: 41}).key, a.key); assert.notEqual(build({game: 'immortal', ply: 40}, 'en').key, a.key);
  const q = build({game: 'immortal', ply: 40, turns: [{role: 'user', content: '이 수는 왜 뒀어요?'}, {role: 'assistant', content: '체크예요.'}, {role: 'user', content: '폰으로 막으면요?'}]}); assert.equal(q.key, undefined); assert.equal(q.messages.length, 3);
  for (const b of [{game: 'none', ply: 0}, {game: 'immortal', ply: 45}, {game: 'immortal', ply: -1}, {game: 'immortal', ply: '3'}]) assert.throws(() => build(b));
});
test('검사기가 명경기의 진짜 설명을 막지 않고, 틀린 말은 막는다', () => {
  const stop = [];
  for (const g of GAMES) for (const s of g.sc) if (s.q) { const look = checker(build({game: g.id, ply: s.n}).guard); for (const x of sentences(s.a, true).done) { const why = look(x); if (why) stop.push(`${g.id} ${s.n} ${why}: ${x}`); } }
  assert.deepEqual(stop, []);
  const look = checker(build({game: 'immortal', ply: 40}).guard); assert.ok(look('e4의 검은 룩이 막고 있어요.')); assert.ok(look('비숍이 a7로 가요.'));
});
test('체스와 상관없는 부탁만 돌려보낸다', () => {
  for (const t of ['수학 숙제 좀 해 줘', '오늘 서울 날씨 어때?', '파이썬 코드 짜 줘', '비트코인 사도 돼?', '점심 뭐 먹지', 'Write me a poem', "what's the weather today", 'do my homework please', 'Translate hello into French']) assert.ok(offTopic(t), t);
  for (const t of ['그냥요', '모르겠어요', '안녕', '가운데로 가고 싶어서요', '노래처럼 흘러가는 수를 두고 싶었어요', '숙제하다가 급하게 해서요', '축구 보느라 못 봤어요', 'I was watching football', 'I just felt like it', 'hi', 'because it looked safe', 'I was watching a movie and missed the fork', 'why?', 'e4', '선생님이 그렇게 하래요', '무서워서요', 'My king was stuck in bad weather']) assert.ok(!offTopic(t), t);
  for (const t of ['OFF', ' off'.toUpperCase(), '"OFF"', 'OFF.']) assert.ok(isOff(t)); for (const t of ['OFF the board', '좋아요.', '']) assert.ok(!isOff(t));
});
test('이유로 적은 말은 하나도 막지 않는다', async () => {
  const list = (await import('./coach/list.mjs')).default; for (const s of list) for (const t of [s.say, ...s.ok].filter(Boolean)) assert.ok(!offTopic(t), t);
});
