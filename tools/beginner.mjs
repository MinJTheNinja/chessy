// 입문 문제 만들기: 약한 상대끼리 둔 판에서 한 수로 끝나는 장면을 찾고 Stockfish로 검산한다. node tools/beginner.mjs <초> <씨앗> > out.json
import {createRequire} from 'node:module';
import {Chess} from 'chess.js';
import {sampleMove} from '../public/js/strength.js';
import {motif, V} from '../public/js/tactics.js';
const [secs, seed] = process.argv.slice(2); let on = () => {}, out = [], n = 0;
const sf = createRequire(import.meta.url)('stockfish')('lite-single', l => on(l)), send = c => sf.processCommand(c);
const go = (fen, d, multi) => new Promise(ok => { const L = []; on = l => { const m = l.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/); if (m && !/bound/.test(l)) L[m[1] - 1] = {cp: m[2] == 'cp' ? +m[3] : (+m[3] > 0 ? 10000 - m[3] : -10000 - m[3]), mate: m[2] == 'mate' ? +m[3] : null, pv: m[4].trim().split(' ')}; if (l.startsWith('bestmove')) ok(L.filter(Boolean)); }; [`setoption name MultiPV value ${multi}`, 'position fen ' + fen, 'go depth ' + d].forEach(send); });
await new Promise(ok => { on = l => l.startsWith('uciok') && ok(); send('uci'); });
const end = Date.now() + secs * 1000;
while (Date.now() < end) {
  const c = new Chess(); let prev = null;
  while (!c.isGameOver() && c.history().length < 90 && Date.now() < end) {
    const fen = c.fen(), L = await go(fen, 5, 256), ply = c.history().length;
    if (prev && ply > 9 && L.length > 5) {
      const gap = L[0].cp - L[1].cp, k = L[0].mate === 1 ? 'mate' : motif(fen, L[0].pv);
      if ((L[0].mate === 1 && L[1].mate !== 1) || (['hanging', 'fork'].includes(k) && gap > 220 && Math.abs(L[1].cp) < 700 && L[0].cp > 150)) {
        const D = await go(fen, 13, 3), kk = D[0].mate === 1 ? 'mate' : motif(fen, D[0].pv), m = new Chess(fen).move(D[0].pv[0]);
        if (D[0].pv[0] === L[0].pv[0] && kk === k && (k === 'mate' ? D[1].mate !== 1 : D[0].cp - D[1].cp > 200 && D[0].cp < 9000)) {
          const quiet = new Chess(fen).board().flat().filter(Boolean).length, kd = k === 'mate' && new Chess(fen).board().flat().find(p => p?.type === 'k' && p.color !== m.color).square[1] === (m.color === 'w' ? '8' : '1') && 'rq'.includes(m.piece) && m.to[1] === (m.color === 'w' ? '8' : '1') ? 'backRank' : k;
          const r = k === 'fork' ? 700 + quiet * 8 : k === 'mate' ? 450 + quiet * 10 : 400 + quiet * 6 + (V[m.captured] < 5 ? 60 : 0);
          out.push({k: kd, id: `em${seed}${(n++).toString(36)}`, fen: prev.fen, moves: `${prev.u} ${D[0].pv[0]}`, r}); break; } } }
    const u = sampleMove(L, .35); prev = {fen, u}; c.move({from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4]}); } }
console.log(JSON.stringify(out)); process.exit(0);
