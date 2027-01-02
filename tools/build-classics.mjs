// 명경기의 모든 수를 엔진으로 읽어 server/classics.json에 적는다. 명경기를 더하거나 고쳤을 때만 다시 돌린다: node tools/build-classics.mjs
// 넷으로 나눠 함께 돌린다. 모두가 같은 설명을 나눠 보므로, 화면이 보낸 엔진 결과는 믿지 않고 여기 적힌 것만 쓴다
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {GAMES, spot} from '../public/js/archive.js';
import {uci} from '../public/js/tactics.js';

const DEPTH = {depth: 14}, slim = l => [l.cp, l.mate, l.pv.slice(0, 6).join(' ')];
if (!isMainThread) {
  const {look} = await import('./engine.mjs');
  for (const [id, n] of workerData) {
    const g = GAMES.find(g => g.id === id), {fen} = spot(g, n), u = uci(spot(g, n + 1).last), top = await look(fen, {...DEPTH, multi: 2});
    parentPort.postMessage([id, n, {top: top.map(slim), mine: slim(top.find(l => l.pv[0] === u) || (await look(fen, {...DEPTH, multi: 1, only: u}))[0])}]);
  }
  process.exit(0);
}
const all = GAMES.flatMap(g => g.pgn.map((_, n) => [g.id, n])), out = Object.fromEntries(GAMES.map(g => [g.id, []])); let n = 0;
await Promise.all([0, 1, 2, 3].map(k => new Promise((ok, no) => {
  const w = new Worker(fileURLToPath(import.meta.url), {workerData: all.filter((_, i) => i % 4 === k)});
  w.on('message', ([id, i, v]) => { out[id][i] = v; if (!(++n % 100)) console.log(n, '/', all.length); }); w.on('error', no); w.on('exit', ok);
})));
if (n !== all.length) throw new Error(`${n} of ${all.length}`);
writeFileSync(new URL('../server/classics.json', import.meta.url), '{\n' + Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}: [\n${v.map(x => JSON.stringify(x)).join(',\n')}]`).join(',\n') + '\n}\n'); process.exit(0);
