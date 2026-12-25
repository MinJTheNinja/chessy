// Stockfish 19. 한 번에 한 요청씩 처리한다. WebAssembly를 쓸 수 없는 브라우저에서는 느린 JS판으로 바꾼다.
import {diagnose, line, uci} from './tactics.js';
import {pickMove, strength, uciDepth, DEPTH} from './strength.js';

const DIR = '/vendor/stockfish/';
let worker, chain = Promise.resolve(), booted;
const start = file => new Promise((ok, no) => {
  const w = new Worker(DIR + file), t = setTimeout(() => fail(), 15_000), fail = () => { clearTimeout(t); w.terminate(); no(new Error('engine')); };
  w.onerror = fail; w.onmessage = e => { if (String(e.data).startsWith('uciok')) { clearTimeout(t); w.onerror = w.onmessage = null; ok(w); } }; w.postMessage('uci');
});
// 보안 설정이 WebAssembly를 막은 곳에서는 기다리지 않고 바로 JS판을 쓴다
const wasm = () => { try { return Boolean(new WebAssembly.Module(Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0))); } catch { return false; } };
const SLOW = 'stockfish-19-asm.js';
const boot = () => booted ??= (wasm() ? start('stockfish-19-lite-single.js').catch(() => start(SLOW)) : start(SLOW)).then(w => worker = w).catch(e => { booted = null; throw e; });
export const warm = () => boot().catch(() => {});

function run(commands, limit) {
  const job = async () => { await boot(); return new Promise((ok, no) => {
    const w = worker, L = [], soft = setTimeout(() => w.postMessage('stop'), limit), hard = setTimeout(() => { end(); w.terminate(); booted = null; no(new Error('engine')); }, limit + 6000);
    const end = () => { clearTimeout(soft); clearTimeout(hard); w.onmessage = null; };
    w.onmessage = e => { const s = String(e.data), m = s.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/);
      if (m && !/bound/.test(s)) L[m[1] - 1] = {cp: m[2] === 'cp' ? +m[3] : (+m[3] > 0 ? 10000 - m[3] : -10000 - m[3]), mate: m[2] === 'mate' ? +m[3] : null, pv: m[4].trim().split(' ')};
      if (s.startsWith('bestmove')) { end(); ok({lines: L.filter(Boolean), move: s.split(' ')[1]}); } };
    for (const c of commands) w.postMessage(c); }); };
  return chain = chain.catch(() => {}).then(job);
}
const opt = (elo, multi) => [`setoption name UCI_LimitStrength value ${Boolean(elo)}`, ...(elo ? [`setoption name UCI_Elo value ${elo}`] : []), `setoption name MultiPV value ${multi}`];
export const analyse = async (fen, {depth = 12, multi = 1, only} = {}) => (await run([...opt(0, multi), 'position fen ' + fen, `go depth ${depth}` + (only ? ' searchmoves ' + only : '')], 5000)).lines;

/* 정한 Elo로 한 수 */
export async function reply(fen, elo) {
  const s = strength(elo);
  if (s.uciElo) return (await run([...opt(s.uciElo, 1), 'position fen ' + fen, 'go depth ' + uciDepth(s.uciElo)], 4000)).move;
  return pickMove((await run([...opt(0, 256), 'position fen ' + fen, 'go depth ' + DEPTH], 3000)).lines, s);
}

/* 한 수에 대한 판정. 같은 국면은 다시 계산하지 않는다 */
const memo = new Map();
export const isMate = l => l.mate != null && l.mate > 0;
export function facts(fen, m) {
  const key = fen + uci(m);
  if (!memo.has(key)) {
    if (memo.size > 300) memo.clear();
    const job = (async () => {
      const top = await analyse(fen, {multi: 3}), mine = top.find(l => l.pv[0] === uci(m)) || (await analyse(fen, {only: uci(m)}))[0], d = diagnose(fen, uci(m), top[0], mine);
      return {top, mine, d, best: line(fen, top[0].pv)[0], grade: top[0].pv[0] === uci(m) ? '가장 좋은 수' : d.loss < 35 ? '좋은 수' : d.loss < 90 ? '괜찮은 수' : d.loss < 200 ? '아쉬운 수' : '실수'};
    })();
    memo.set(key, job); job.catch(() => memo.delete(key));
  }
  return memo.get(key);
}
