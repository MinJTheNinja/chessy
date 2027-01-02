// 대표 장면마다 엔진 결과를 구해 test/coach/scenes.json에 적는다. 장면을 바꿨을 때만 다시 돌린다: node tools/coach-scenes.mjs
import {writeFileSync} from 'node:fs';
import {Chess} from 'chess.js';
import {look} from './engine.mjs';
import list from '../test/coach/list.mjs';

const out = {};
for (const s of list) {
  const c = new Chess(s.fen); if (s.u && !c.moves({verbose: true}).some(m => m.from + m.to === s.u)) throw new Error(`${s.id}: ${s.u}`);
  const top = await look(s.fen), mine = s.u ? top.find(l => l.pv[0] === s.u) || (await look(s.fen, {multi: 1, only: s.u}))[0] : undefined;
  out[s.id] = {top, mine};
}
writeFileSync(new URL('../test/coach/scenes.json', import.meta.url), '{\n' + Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
console.log(list.length, '장면'); process.exit(0);
