// Stockfish 19. 한 번에 한 요청씩 처리한다. WebAssembly를 쓸 수 없는 브라우저에서는 느린 JS판으로 바꾼다.
import {diagnose, line, uci} from './tactics.js';
import {pickMove, strength, uciDepth, DEPTH} from './strength.js';

const DIR = '/vendor/stockfish/', FAST = 'stockfish-19-lite-single', SLOW = 'stockfish-19-asm.js';
const STALL = 20_000, START = 15_000;
let worker, chain = Promise.resolve(), booted;

/* ---------- 받기 ---------- */
// 켜지는 정도를 화면에 알린다. {state: 'idle'|'loading'|'ready'|'failed', part: 0~1}
const status = {state: 'idle', part: 0}, ears = new Set();
const tell = (state, part = status.part) => { Object.assign(status, {state, part}); for (const f of ears) f({...status}); };
export function watchEngine(f) { ears.add(f); f({...status}); return () => ears.delete(f); }

// 파일을 끝까지 받아 브라우저 캐시에 넣어 둔다. 느려도 기다리고, 20초 동안 아무것도 오지 않을 때만 그만둔다
async function fetchAll(file, size, seen) {
  const stop = new AbortController(); let got = 0, stalled = false, timer; const wait = () => { clearTimeout(timer); timer = setTimeout(() => { stalled = true; stop.abort(); }, STALL); };
  try {
    wait(); const r = await fetch(DIR + file, {signal: stop.signal}); if (!r.ok) throw Object.assign(new Error('engine file'), {status: r.status});
    if (!r.body) { await r.arrayBuffer(); return; }
    for (const rd = r.body.getReader(); ;) { const {value, done} = await rd.read(); if (done) return; wait(); got += value.length; if (seen) seen(Math.min(.99, got / size)); }
  } catch (e) { throw Object.assign(e, {network: got > 0 || stalled || navigator.onLine === false}); } finally { clearTimeout(timer); }
}
const load = async (js, size, wasm) => {
  const seen = part => tell('loading', part), main = wasm || js;
  const once = () => Promise.all([fetchAll(main, size, seen), wasm && fetchAll(js)]);
  await once().catch(async () => { await new Promise(r => setTimeout(r, 800)); return once(); })
    .catch(e => { if (e.network || e.status) throw e; }); // 미리 받기를 막아 둔 곳(미리보기)이면 Worker가 직접 받게 한다
  return start(js);
};
/* ---------- 켜기 ---------- */
const start = file => new Promise((ok, no) => {
  const w = new Worker(DIR + file), t = setTimeout(() => fail(), START), fail = () => { clearTimeout(t); w.terminate(); no(new Error('engine')); };
  w.onerror = fail; w.onmessage = e => { if (String(e.data).startsWith('uciok')) { clearTimeout(t); w.onerror = w.onmessage = null; ok(w); } }; w.postMessage('uci');
});
// 보안 설정이 WebAssembly를 막은 곳에서는 기다리지 않고 바로 JS판을 쓴다
const wasm = () => { try { return Boolean(new WebAssembly.Module(Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0))); } catch { return false; } };
const slow = () => load(SLOW, 3_155_722);
// 인터넷이 끊기거나 느려서 못 받은 것이면 더 큰 JS판도 못 받으므로 바꾸지 않는다
const fast = () => load(FAST + '.js', 1_845_971, FAST + '.wasm').catch(e => { if (e.network) throw e; return slow(); });
const boot = () => booted ??= (tell('loading', 0), wasm() ? fast() : slow())
  .then(w => { worker = w; tell('ready', 1); return w; }).catch(e => { booted = null; tell('failed', 0); throw e; });
export const warm = () => boot().catch(() => {});

/* ---------- 계산 ---------- */
// 화면을 떠나면 round가 올라간다. 떠난 화면이 줄 세워 둔 계산은 하지 않고, 그 결과를 기다리던 쪽에도 답하지 않는다
let round = 0; const GONE = Symbol('gone'), pending = new Set();
export function drop() { round++; for (const k of pending) memo.delete(k); pending.clear(); }
function run(commands, limit) {
  const my = round;
  const mine = chain.then(async () => {
    if (my !== round) throw GONE; await boot(); if (my !== round) throw GONE;
    return new Promise((ok, no) => {
      const w = worker, L = [], soft = setTimeout(() => w.postMessage('stop'), limit), hard = setTimeout(() => { end(); w.terminate(); booted = null; tell('idle', 0); no(new Error('engine')); }, limit + 6000);
      const end = () => { clearTimeout(soft); clearTimeout(hard); w.onmessage = null; };
      w.onmessage = e => { const s = String(e.data), m = s.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/);
        if (m && !/bound/.test(s)) L[m[1] - 1] = {cp: m[2] === 'cp' ? +m[3] : (+m[3] > 0 ? 10000 - m[3] : -10000 - m[3]), mate: m[2] === 'mate' ? +m[3] : null, pv: m[4].trim().split(' ')};
        if (s.startsWith('bestmove')) { end(); ok({lines: L.filter(Boolean), move: s.split(' ')[1]}); } };
      for (const c of commands) w.postMessage(c);
    });
  });
  chain = mine.catch(() => {});
  return mine.catch(e => e === GONE ? new Promise(() => {}) : Promise.reject(e));
}
const opt = (elo, multi) => [`setoption name UCI_LimitStrength value ${Boolean(elo)}`, ...(elo ? [`setoption name UCI_Elo value ${elo}`] : []), `setoption name MultiPV value ${multi}`];
export const analyse = async (fen, {depth = 12, multi = 1, only} = {}) => (await run([...opt(0, multi), 'position fen ' + fen, `go depth ${depth}` + (only ? ' searchmoves ' + only : '')], 5000)).lines;

/* 정한 Elo로 한 수 */
export async function reply(fen, elo) {
  const s = strength(elo);
  if (s.uciElo) return (await run([...opt(s.uciElo, 1), 'position fen ' + fen, 'go depth ' + uciDepth(s.uciElo)], 4000)).move;
  return pickMove((await run([...opt(0, 256), 'position fen ' + fen, 'go depth ' + DEPTH], 3000)).lines, s);
}

/* 같은 국면은 다시 계산하지 않는다 */
const memo = new Map();
function once(key, f) {
  if (!memo.has(key)) {
    if (memo.size > 300) for (const k of memo.keys()) if (!pending.has(k)) memo.delete(k);
    const job = f(), over = () => { if (memo.get(key) === job) pending.delete(key); };
    memo.set(key, job); pending.add(key); job.then(over, () => { over(); if (memo.get(key) === job) memo.delete(key); });
  }
  return memo.get(key);
}
// 추천 수 셋. 내 차례가 되자마자 불러 두면, 수를 둔 뒤의 판정과 힌트와 코치 질문이 이 결과를 그대로 쓴다
export const look = fen => once(fen, () => analyse(fen, {multi: 3}));
export const ahead = fen => { look(fen).catch(() => {}); };
export const isMate = l => l.mate != null && l.mate > 0;
/* 한 수에 대한 판정 */
export const facts = (fen, m) => once(fen + uci(m), async () => {
  const top = await look(fen), mine = top.find(l => l.pv[0] === uci(m)) || (await analyse(fen, {only: uci(m)}))[0], d = diagnose(fen, uci(m), top[0], mine);
  return {top, mine, d, best: line(fen, top[0].pv)[0], grade: top[0].pv[0] === uci(m) ? '가장 좋은 수' : d.loss < 35 ? '좋은 수' : d.loss < 90 ? '괜찮은 수' : d.loss < 200 ? '아쉬운 수' : '실수'};
});
