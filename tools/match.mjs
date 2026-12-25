// 두 상대를 여러 판 붙여 결과를 낸다. node tools/match.mjs <A> <B> <판 수>   A,B: s.3 (slip 확률) | e1500 (UCI_Elo) | b800 (사이트의 Elo 800 상대) | rand
import {createRequire} from 'node:module';
import {Chess} from 'chess.js';
import {sampleMove, pickMove, strength, uciDepth, DEPTH} from '../public/js/strength.js';
const [a, b, n = '20'] = process.argv.slice(2);
let on = () => {};
const sf = createRequire(import.meta.url)('stockfish')('lite-single', l => on(l));
const send = c => sf.processCommand(c);
const go = (setup, cmd) => new Promise(ok => {
  const lines = [];
  on = l => {
    const m = l.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/);
    if (m && !/bound/.test(l)) lines[m[1] - 1] = {cp: m[2] == 'cp' ? +m[3] : (+m[3] > 0 ? 10000 - m[3] : -10000 - m[3]), pv: m[4].trim().split(' ')};
    if (l.startsWith('bestmove')) ok({lines: lines.filter(Boolean), move: l.split(' ')[1]});
  };
  setup.concat(cmd).forEach(send);
});
async function pick(p, fen, moves) {
  const site = p[0] == 'b' ? strength(+p.slice(1)) : null; if (site?.uciElo) p = 'e' + site.uciElo;
  if (p == 'rand') return moves[Math.floor(Math.random() * moves.length)];
  if (p[0] == 'e') return (await go(['setoption name MultiPV value 1', 'setoption name UCI_LimitStrength value true', 'setoption name UCI_Elo value ' + p.slice(1), 'position fen ' + fen], 'go depth ' + uciDepth(+p.slice(1)))).move;
  const r = await go(['setoption name UCI_LimitStrength value false', 'setoption name MultiPV value 256', 'position fen ' + fen], 'go depth ' + DEPTH);
  if (site) return pickMove(r.lines, site);
  return sampleMove(r.lines, +p.slice(1));
}
await new Promise(ok => { on = l => l.startsWith('uciok') && ok(); send('uci'); });
let score = 0, w = 0, d = 0;
for (let i = 0; i < +n; i++) {
  const c = new Chess(), white = i % 2 ? b : a, black = i % 2 ? a : b;
  send('ucinewgame');
  while (!c.isGameOver() && c.history().length < 240) {
    const u = await pick(c.turn() == 'w' ? white : black, c.fen(), c.moves({verbose: true}).map(m => m.from + m.to + (m.promotion || '')));
    c.move({from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4]});
  }
  const s = c.isCheckmate() ? ((c.turn() == 'w' ? black : white) == a ? 1 : 0) : .5;
  score += s; w += s == 1; d += s == .5;
}
console.log(JSON.stringify({a, b, n: +n, score, w, d}));
process.exit(0);
