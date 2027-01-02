// 기초 마무리 연습. 시작 국면, 원리를 말하는 힌트, 비긴 까닭. 화면은 views/basics.js
import {Chess} from '../vendor/chess.js';
import {NAME, josa} from './words.js';
import {ko} from './lang.js';

const xy = s => [s.charCodeAt(0) - 97, +s[1] - 1];
const far = (a, b) => { const [x, y] = xy(a), [p, q] = xy(b); return Math.max(Math.abs(x - p), Math.abs(y - q)); };
const facing = (a, b) => { const [x, y] = xy(a), [p, q] = xy(b); return (x === p && Math.abs(y - q) === 2) || (y === q && Math.abs(x - p) === 2); };
const edge = s => 'ah'.includes(s[0]) || '18'.includes(s[1]);
// 킹이 선 줄 바로 옆줄을 막고 있는지
const wall = (g, k) => { const [x, y] = xy(g), [p, q] = xy(k); return Math.abs(x - p) === 1 || Math.abs(y - q) === 1; };
const on = c => { const L = c.board().flat().filter(Boolean), at = (color, type) => L.filter(p => p.color === color && p.type === type).map(p => p.square); return {K: at('w', 'k')[0], k: at('b', 'k')[0], R: at('w', 'r'), Q: at('w', 'q')[0], P: at('w', 'p')[0]}; };
const loose = (c, s) => c.attackers(s, 'b').length > 0 && !c.attackers(s, 'w').length;
const chased = (c, s) => ko`${s}의 ${NAME[c.get(s).type]}에 검은 킹이 바짝 붙었어요. 막고 있던 줄을 따라 반대쪽 끝으로 멀리 옮기면, 벽은 그대로 두고 피할 수 있어요.`;

const TIP = {
  rooks(c) {
    const {k, R} = on(c), bad = R.find(r => loose(c, r)); if (bad) return chased(c, bad);
    if (R.length < 2) return TIP.rook(c);
    if (R.some(r => wall(r, k))) return ko`룩 하나가 킹의 바로 옆줄을 막고 있어요. 이제 다른 룩으로 킹이 선 줄에서 체크하면 킹은 한 줄 물러나야 해요. 두 룩이 번갈아 한 줄씩 밀어내요.`;
    return ko`먼저 룩 하나로 킹의 바로 옆줄을 막아 벽을 세우세요. 체크는 벽이 생긴 다음이에요.`;
  },
  queen(c) {
    const {K, k, Q} = on(c); if (!Q) return ''; if (loose(c, Q)) return ko`퀸이 지키는 기물 없이 검은 킹 옆에 있어요. 잡히기 전에 옮기세요.`;
    if (far(K, k) <= 2 && edge(k)) return ko`두 킹이 가까워졌어요. 내 킹이 지켜 주는 칸에 퀸을 붙여 체크할 수 있는지 보세요. 체크가 아닌데 검은 킹이 갈 칸이 없으면 비겨 버려요.`;
    if (edge(k) && wall(Q, k)) return ko`검은 킹이 끝줄에 갇혔어요. 퀸은 벽으로 세워 두고 내 킹을 한 칸씩 데려오세요. 퀸 혼자서는 끝낼 수 없어요. 검은 킹이 움직일 칸은 하나 이상 남겨 두고요.`;
    return ko`퀸을 검은 킹에게서 나이트 한 걸음 떨어진 칸에 두어 보세요. 체크를 하지 않아도 갈 곳이 줄어들어요. 킹이 움직이면 같은 모양으로 따라가며 끝줄로 몰아요.`;
  },
  rook(c) {
    const {K, k, R: [r]} = on(c); if (!r) return ''; if (loose(c, r)) return chased(c, r);
    if (facing(K, k)) return ko`두 킹이 한 칸을 사이에 두고 마주 보고 있어요. 이때 룩으로 옆에서 체크하면, 검은 킹은 앞으로 올 수 없어 한 줄 물러나요.`;
    if (!wall(r, k)) return ko`룩으로 검은 킹의 바로 옆줄을 막으세요. 그 줄이 상자의 벽이에요. 체크보다 상자를 작게 만드는 것이 먼저예요.`;
    if (far(K, k) > 2) return ko`룩이 벽을 세웠어요. 이제 내 킹을 한 칸씩 데려오세요. 룩 혼자서는 킹을 밀어내지 못해요.`;
    return ko`두 킹이 거의 마주 섰어요. 룩을 막고 있는 줄 위에서 한 칸만 옮기며 한 수 기다려 보세요. 검은 킹이 내 킹과 마주 서는 순간 옆에서 체크해요.`;
  },
  pawn(c) {
    const {K, k, P} = on(c); if (!P) return ''; const [x, y] = xy(K), [p, q] = xy(P), last = P[0] + '8';
    if (q === 6 && far(K, last) === 1) return ko`마지막 한 칸이에요. 승진할 칸을 내 킹이 지키고 있으니 검은 킹이 잡을 수 없어요.`;
    if (far(k, last) > 7 - q && (x !== p || y < q)) return ko`검은 킹이 멀리 있어요. 지금부터는 폰을 곧장 밀어도 따라잡지 못해요. 남은 칸을 세어 보세요.`;
    if (y === 5 && Math.abs(x - p) <= 1 && x !== p) return ko`내 킹이 여섯 번째 줄에 먼저 올라 폰의 앞길을 지키고 있어요. 이제 폰을 밀어도 돼요.`;
    if (y <= q) return ko`폰보다 킹이 먼저예요. 폰을 밀기 전에 킹을 폰의 앞으로 보내세요.`;
    if (facing(K, k)) return ko`두 킹이 마주 섰고 내가 둘 차례예요. 곧장 나아갈 수 없으니 옆으로 비켜서, 폰이 갈 앞 칸을 지키세요.`;
    return ko`킹이 폰 앞에 서 있어요. 검은 킹과 한 칸을 사이에 두고 마주 서면 상대가 먼저 비켜야 해요.`;
  },
  hold(c) {
    const {K, k, P} = on(c); if (!P) return ''; const [x, y] = xy(k), [p, q] = xy(P);
    if (x === p && y === q + 1) return ko`검은 킹이 폰 바로 앞을 막고 있어요. 물러나야 하면 옆이 아니라 폰 앞으로 곧게 한 칸 물러나세요. 그래야 다시 마주 설 수 있어요.`;
    if (x !== p) return ko`폰이 지나갈 세로줄로 돌아가세요. 폰 앞을 막고 있어야 비길 수 있어요.`;
    return ko`흰 킹이 다가오면 한 칸을 사이에 두고 정면으로 마주 서세요. 마주 선 채로 상대가 둘 차례가 되면 흰 킹은 앞으로 나아가지 못해요.`;
  },
};

// fens의 첫 국면은 처음 하는 사람, 둘째는 다시 하는 사람에게 준다. 이기거나 비기는지는 엔진과 킹폰 완전 표로 확인했다
export const DRILLS = [
  {id: 'rooks', name: ko`룩 둘로 끝내기`, what: ko`두 룩이 번갈아 줄을 막으며 킹을 끝줄로 밀어요.`, me: 'w', goal: 'win',
    fens: ['8/8/3k4/8/8/8/8/R3K2R w - - 0 1', '8/8/8/4k3/8/8/1R6/R5K1 w - - 0 1'],
    ask: ko`검은 킹을 판의 끝줄로 밀어 끝내 보세요. 어느 줄부터 막아야 킹이 내려오지 못할까요?`, done: ko`한 룩은 벽을 세우고 다른 룩은 체크하기. 킹이 다가오면 벽을 따라 멀리 비키는 것까지 해냈어요.`},
  {id: 'queen', name: ko`퀸으로 끝내기`, what: ko`퀸으로 가두고 킹을 데려와 끝내요. 비기는 함정도 만나요.`, me: 'w', goal: 'win',
    fens: ['8/8/8/4k3/8/8/8/3QK3 w - - 0 1', '8/8/3k4/8/8/8/8/Q5K1 w - - 0 1'],
    ask: ko`퀸은 강하지만 혼자서는 끝낼 수 없어요. 검은 킹이 갈 수 있는 칸을 조금씩 줄여 볼까요?`, done: ko`퀸으로 가두고, 킹을 데려오고, 킹이 지켜 주는 칸에서 끝냈어요. 검은 킹에게 갈 칸을 남겨 두는 것도 잊지 않았고요.`},
  {id: 'rook', name: ko`룩 하나로 끝내기`, what: ko`룩으로 상자를 만들고, 두 킹이 마주 설 때 체크해요.`, me: 'w', goal: 'win',
    fens: ['8/8/8/4k3/8/8/8/R3K3 w - - 0 1', '8/8/4k3/8/8/3K4/8/7R w - - 0 1'],
    ask: ko`이번에는 룩 하나예요. 룩으로 검은 킹이 넘지 못할 벽을 세우고 킹과 함께 상자를 줄여 보세요.`, done: ko`벽을 세우고, 킹이 다가가고, 마주 설 때 체크했어요. 룩 하나가 남은 대국은 이제 이길 수 있어요.`},
  {id: 'pawn', name: ko`폰을 퀸으로 만들기`, what: ko`폰보다 킹이 먼저 나아가 길을 열어요.`, me: 'w', goal: 'promote',
    fens: ['4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', '8/4k3/8/8/4K3/8/4P3/8 w - - 0 1'],
    ask: ko`폰 하나를 끝까지 보내 보세요. 폰을 먼저 밀까요, 킹을 먼저 움직일까요?`, done: ko`킹이 앞길을 지켜 줘서 폰이 퀸이 됐어요. 폰보다 킹이 먼저라는 것만 기억하세요.`},
  {id: 'hold', name: ko`폰 하나를 막아 비기기`, what: ko`지고 있어도 킹이 폰 앞에 마주 서면 비겨요.`, me: 'b', goal: 'draw',
    fens: ['4k3/8/8/4K3/4P3/8/8/8 b - - 0 1', '8/8/4k3/8/4K3/4P3/8/8 w - - 0 1'],
    ask: ko`이번에는 검은 기물이에요. 폰 하나가 모자라지만 승진만 막으면 비길 수 있어요. 검은 킹은 어디에 서야 할까요?`, done: ko`폰 앞을 지키고, 흰 킹이 오면 마주 섰어요. 지고 있던 대국을 비긴 거예요.`},
];
export const drill = id => DRILLS.find(d => d.id === id);
export const drillName = id => drill(id)?.name || ko`기초 마무리`;
export const tip = (id, c) => TIP[id]?.(c) || '';

const list = L => L.length < 2 ? L[0] : L.join(', ');
/* 스테일메이트가 된 까닭. 킹이 갈 수 없는 칸을 짚어 준다 */
export function stalemate(c) {
  const side = c.turn(), foe = side === 'w' ? 'b' : 'w', L = c.board().flat().filter(Boolean), k = L.find(p => p.type === 'k' && p.color === side).square, [x, y] = xy(k), who = side === 'w' ? ko`흰` : ko`검은`, shut = [];
  for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
    const u = x + dx, v = y + dy; if ((!dx && !dy) || u < 0 || v < 0 || u > 7 || v > 7) continue;
    const q = String.fromCharCode(97 + u) + (v + 1); if (c.get(q)?.color !== side && c.attackers(q, foe).length) shut.push(q);
  }
  return ko`스테일메이트예요. ${who} 킹이 체크를 받지는 않았는데 ${shut.length ? ko`${josa(list(shut), '이', '가')} 모두 공격받고 있어서 ` : ''}둘 수 있는 수가 하나도 없어요. 이러면 기물이 아무리 많아도 비겨요.`;
}
/* 끝난 국면이 비긴 까닭 */
export function drawn(c, taken) {
  if (c.isStalemate()) return stalemate(c);
  if (c.isInsufficientMaterial()) return ko`${taken ? ko`지키는 기물이 없던 ${josa(NAME[taken], '을', '를')} 검은 킹이 잡았어요. ` : ''}남은 기물로는 누구도 체크메이트를 할 수 없어서 비겨요.`;
  if (c.isThreefoldRepetition()) return ko`같은 국면이 세 번 나와서 비겼어요. 벽을 세운 다음에는 조금씩 앞으로 나아가야 해요.`;
  return ko`쉰 수 동안 기물을 잡지도 폰을 움직이지도 않아서 비겼어요. 상자를 조금씩 줄이는 데 집중해 보세요.`;
}

/* 비기기 연습에서 흰 쪽이 둘 수. 비기는 국면이라도 제자리를 맴돌지 않고 끝까지 밀어붙인다
   lines: 흰 쪽 기준 엔진 결과 여러 줄, seen: 이미 나온 국면 */
export function press(fen, lines, seen) {
  const best = lines[0]; if (best.cp > 250) return best.pv[0];
  const c = new Chess(fen), {P} = on(c);
  const rank = l => {
    const m = c.move({from: l.pv[0].slice(0, 2), to: l.pv[0].slice(2, 4), promotion: l.pv[0][4]}), {K, k, P: p} = on(c), safe = p && !loose(c, p), old = seen.has(c.fen().split(' ').slice(0, 2).join(' ')); c.undo();
    return (safe ? 0 : -50) + (old ? -20 : 0) + (m.piece === 'p' ? 3 : 0) + (facing(K, k) ? 6 : 0) + (p && +K[1] > +p[1] ? 2 : 0) - far(K, p || K) * .5;
  };
  return P ? lines.map(l => [rank(l), l.pv[0]]).sort((a, b) => b[0] - a[0])[0][1] : best.pv[0];
}
