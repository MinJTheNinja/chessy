// 내 생각 습관: 최근 열 판에서 같은 까닭으로 놓친 판이 몇 판인지, 늘었는지 줄었는지 센다.
// 코치와 이야기한 장면은 그때 정한 유형을 쓰고, 이야기하지 않은 장면은 놓친 전술로 짐작한다.
import {ko, each} from './lang.js';
import {S} from './state.js';
import {themeOf} from './notes.js';
import {Chess} from '../vendor/chess.js';
import {mv, V} from './tactics.js';

export const GAMES = 10; const FEW = 3;
export const HABIT = each(() => ({
  '상대 응수': {name: ko`상대의 다음 수`, did: ko`상대의 다음 수를 놓쳤어요`, ask: ko`이 수를 두면, 상대는 무엇을 하고 싶을까?`},
  '잡을 기물': {name: ko`눈앞의 기회`, did: ko`눈앞의 기회를 지나쳤어요`, ask: ko`지금 체크하거나 잡을 수 있는 것이 있나?`},
  '킹 안전': {name: ko`킹의 안전`, did: ko`킹의 안전을 놓쳤어요`, ask: ko`내 킹에게 들어오는 길이 열려 있나?`},
  계산: {name: ko`두세 수 뒤`, did: ko`두세 수 뒤를 놓쳤어요`, ask: ko`그다음에는? 그리고 또 그다음에는?`},
  전개: {name: ko`더 좋은 자리`, did: ko`더 좋은 자리를 놓쳤어요`, ask: ko`아직 일하지 않는 내 기물은 어느 것일까?`},
}));
const KEYS = ['상대 응수', '잡을 기물', '킹 안전', '계산', '전개'];

/* 내 수 바로 뒤에 상대가 체크하거나, 다른 것을 잡거나, 둘을 한꺼번에 노렸는지. 전술 이름이 붙지 않은 장면에서만 본다 */
const seen = new Map();
function struck(n) {
  const key = n.fen + n.u + n.foe; if (seen.has(key)) return seen.get(key); let yes = false;
  try {
    const c = new Chess(n.fen), m = c.move(mv(n.u)), r = c.move(mv(n.foe));
    const hit = c.board().flat().filter(p => p && p.color === m.color && p.type !== 'k' && c.attackers(p.square, r.color).includes(r.to) && (!c.attackers(p.square, m.color).length || V[p.type] > V[r.piece]));
    yes = c.isCheck() || Boolean(r.captured && r.to !== m.to) || hit.length > 1;
  } catch {}
  seen.set(key, yes); return yes;
}
export function habitOf(n) {
  if (n.type && n.type !== '좋은 생각') return n.type;
  const k = themeOf(n); if (!k || n.u === n.best) return '';
  if (k === 'plan' || (k === 'calc' && n.kind !== 'allowed')) { if (n.foe && struck(n)) return '상대 응수'; if (k === 'plan') return '전개'; } if (n.kind === 'allowed') return ['mate', 'backRank'].includes(k) ? '킹 안전' : '상대 응수';
  return k === 'calc' ? '계산' : '잡을 기물';
}
/* 읽은 판만 최근 것부터. 아직 엔진이 보지 않은 판을 '잘 둔 판'으로 세지 않는다 */
function recent() {
  const by = new Map(); for (const n of S.notes) for (const g of [n.gid, ...(n.also || [])]) if (g) { if (!by.has(g)) by.set(g, []); by.get(g).push(n); }
  const games = S.games.filter(g => g.ev?.length || g.read || by.has(g.id)).map(g => ({id: g.id, t: g.t, L: by.get(g.id) || []})), known = new Set(games.map(g => g.id));
  for (const [id, L] of by) if (!known.has(id)) games.push({id, t: Math.max(...L.map(n => n.t || 0)), L});
  return games.sort((a, b) => b.t - a.t).slice(0, GAMES);
}
/* [{k, n: 그런 판, of: 읽은 판, dots: 오래된 판부터 true/false, scenes, was, now, trend}] 많은 것부터 */
export function habits() {
  const G = recent(); if (G.length < FEW) return [];
  const half = Math.floor(G.length / 2), vague = {전개: .6, 계산: .8}; // 뜻이 넓은 것은 뚜렷하게 많을 때만 앞에 세운다
  return KEYS.map(k => {
    const on = G.map(g => g.L.some(n => habitOf(n) === k)), n = on.filter(Boolean).length, now = on.slice(0, half).filter(Boolean).length, was = on.slice(-half).filter(Boolean).length;
    // 여덟 판은 되어야 앞뒤를 견준다
    return {k, n, of: G.length, dots: [...on].reverse(), scenes: [...new Set(G.flatMap(g => g.L.filter(x => habitOf(x) === k)))], half, now, was, trend: G.length < 8 || now === was ? '' : now < was ? 'less' : 'more'};
  }).filter(h => h.n).sort((a, b) => b.n * (vague[b.k] || 1) - a.n * (vague[a.k] || 1));
}
/* 첫 화면에 세울 습관 하나. 두 판에서 되풀이됐을 때만 습관이라고 부른다 */
export const habit = () => habits().find(h => h.n >= 2) || null;
export const headline = h => ko`최근 ${h.of}판 중 ${h.n}판에서 ${HABIT[h.k].did}`;
export const trend = h => h.trend === 'less' ? ko`줄고 있어요. 앞선 ${h.half}판에서는 ${h.was}판, 최근 ${h.half}판에서는 ${h.now}판이에요.` : h.trend === 'more' ? ko`조금 늘었어요. 앞선 ${h.half}판에서는 ${h.was}판, 최근 ${h.half}판에서는 ${h.now}판이에요.` : '';
