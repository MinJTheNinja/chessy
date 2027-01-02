import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import list from './coach/list.mjs';
import more from './coach/more.mjs';
import {buildCoach} from '../public/js/prompt.js';
import {checker, sentences} from '../public/js/check.js';
import {speakIn} from '../server/lang.js';

const facts = JSON.parse(readFileSync(new URL('./coach/scenes.json', import.meta.url)));
const body = (s, i) => ({kind: 'talk', lang: ['ko', 'en'][i], fen: s.fen, scene: s.scene || 'game', elo: 900, grade: '아쉬운 수', ...facts[s.id], ...(s.u ? {u: s.u} : {}), ...(s.foe ? {foe: true} : {}), ...(s.shown === false ? {shown: false} : {}), turns: [{role: 'user', content: s.why[i]}]});
const judge = (s, i, text) => { const look = checker(speakIn(['ko', 'en'][i], () => buildCoach(body(s, i))).guard); return sentences(text, true).done.map(look).filter(Boolean); };

const scene = id => list.find(s => s.id === id), ko = t => /[가-힣]/.test(t) ? 0 : 1;

test('대표 장면 30개: 맞는 말은 하나도 막지 않는다', () => {
  assert.equal(list.length, 30);
  const L = [...list.flatMap(s => s.ok.map((t, i) => [s, i, t])), ...more.ok.map(([id, t]) => [scene(id), ko(t), t])];
  assert.deepEqual(L.map(([s, i, t]) => [judge(s, i, t), s.id, t]).filter(x => x[0].length), []);
});
test('대표 장면 30개: 틀린 말을 열에 아홉 넘게 거른다', () => {
  // 남는 것은 몇 수 뒤에는 맞을 수도 있어서 일부러 지나가게 둔 말이다
  const L = [...list.flatMap(s => s.bad.map((t, i) => [s, i, t])), ...more.bad.map(([id, t]) => [scene(id), ko(t), t])], miss = L.filter(([s, i, t]) => !judge(s, i, t).length);
  assert.ok(miss.length <= L.length * .1, `${miss.length}/${L.length}\n${miss.map(x => x[2]).join('\n')}`);
});
test('숨긴 답은 말하지 못하게 한다', () => {
  for (const [id, t] of [['opera-end', '룩을 d8로 보내면 돼요.'], ['knight-fork', 'Take the rook on e2 with your rook.'], ['pinned-knight', 'Try rook to g1.']]) assert.deepEqual(judge(scene(id), ko(t), t), ['answer'], t);
  assert.deepEqual(judge(scene('back-rank'), 0, '룩을 d8로 보낸 건 아주 좋았어요.'), []);
});
test('답을 문장으로 나눈다', () => {
  assert.deepEqual(sentences('좋아요. 그런데 e4는 ', false), {done: ['좋아요.'], rest: ' 그런데 e4는 '});
  assert.deepEqual(sentences('네!\n유형: 계산', true).done.map(x => x.trim()).filter(Boolean), ['네!', '유형: 계산']);
});
