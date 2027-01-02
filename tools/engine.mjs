// 시험과 도구에서 쓰는 Stockfish. 사이트와 같은 판(19 Lite)이고, 결과 모양도 public/js/engine.js와 같다
import {createRequire} from 'node:module';
let on = () => {}, sf;
export async function look(fen, {depth = 14, multi = 3, only} = {}) {
  sf ??= createRequire(import.meta.url)('stockfish')('lite-single', l => on(l)); const e = await sf;
  return new Promise(ok => {
    const L = []; on = l => {
      const m = l.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/);
      if (m && !/bound/.test(l)) L[m[1] - 1] = {cp: m[2] === 'cp' ? +m[3] : (+m[3] > 0 ? 10000 - m[3] : -10000 - m[3]), mate: m[2] === 'mate' ? +m[3] : null, pv: m[4].trim().split(' ').slice(0, 8)};
      if (l.startsWith('bestmove')) ok(L.filter(Boolean));
    };
    for (const c of [`setoption name MultiPV value ${multi}`, 'position fen ' + fen, `go depth ${depth}` + (only ? ' searchmoves ' + only : '')]) (e.processCommand || sf.processCommand).call(e, c);
  });
}
