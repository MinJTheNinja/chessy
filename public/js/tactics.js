// 엔진이 찾은 수순이 어떤 전술인지 규칙으로 판별한다. 이름이 확실하지 않으면 넓은 분류('calc', 'plan')로 둔다.
import {Chess} from '../vendor/chess.js';
import {NAME, THEMES, josa, doing, isTactic} from './words.js';
import {ko, en} from './lang.js';

export const V = {p: 1, n: 3, b: 3, r: 5, q: 9, k: 99};
export const mv = u => ({from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4]});
export const uci = m => m.from + m.to + (m.promotion || '');

const DIR = {b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]]};
DIR.q = [...DIR.b, ...DIR.r];
const xy = s => [s.charCodeAt(0) - 97, +s[1] - 1];
const sq = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8 ? String.fromCharCode(97 + x) + (y + 1) : null;
const all = (c, color) => c.board().flat().filter(p => p && p.color === color);
const other = color => color === 'w' ? 'b' : 'w';
const worth = m => (m.captured ? V[m.captured] : 0) + (m.promotion ? V[m.promotion] - 1 : 0);

function ray(c, s, [dx, dy]) {
  const o = []; let [x, y] = xy(s);
  for (;;) { x += dx; y += dy; const q = sq(x, y); if (!q) return o; const p = c.get(q); if (p) o.push({...p, square: q}); }
}
export function line(fen, pv, n = 99) {
  const c = new Chess(fen), o = [];
  for (const u of (pv || []).slice(0, n)) { try { o.push(c.move(mv(u))); } catch { break; } }
  return o;
}

/* 지금 둘 차례인 쪽이 이 칸에서 잡고 되잡으며 얻는 값. 손해면 잡지 않으므로 0 */
export function swap(c, q) {
  if (!c.attackers(q, c.turn()).length) return 0;
  const m = c.moves({verbose: true}).filter(m => m.to === q && m.captured && (!m.promotion || m.promotion === 'q')).sort((a, b) => V[a.piece] - V[b.piece])[0];
  if (!m) return 0;
  c.move(m.san); const v = worth(m) - swap(c, q); c.undo();
  return Math.max(0, v);
}
/* 수순에서 먼저 두는 쪽이 얻는 기물 값. 잡는 도중에 끊기면 되잡는 것까지 셈한다 */
export function gain(fen, pv, n = 5) {
  const L = line(fen, pv, n), last = L.at(-1), s = L.reduce((s, m, i) => s + (i % 2 ? -1 : 1) * worth(m), 0);
  return last && worth(last) ? s - (L.length % 2 ? 1 : -1) * swap(new Chess(last.after), last.to) : s;
}
// from에서 to 사이를 지나 s에 있는 기물의 길이 via를 비우면서 열렸는지
function opened(c, s, via, to) {
  const g = c.get(s); if (!g || !DIR[g.type] || s === via) return false;
  const [a, b] = xy(s), [x, y] = xy(via), [p, q] = xy(to), dx = Math.sign(x - a), dy = Math.sign(y - b);
  if (!DIR[g.type].some(d => d[0] === dx && d[1] === dy)) return false;
  const on = (u, v) => (dx === 0 ? u === a : dy === 0 ? v === b : Math.abs(u - a) === Math.abs(v - b)) && Math.sign(u - a) === dx && Math.sign(v - b) === dy;
  return on(x, y) && on(p, q) && Math.max(Math.abs(p - a), Math.abs(q - b)) > Math.max(Math.abs(x - a), Math.abs(y - b));
}
// s의 기물이 자기 킹 앞에 묶여 있는지
function pinned(c, s) {
  const p = c.get(s), foe = other(p.color);
  return all(c, foe).some(g => DIR[g.type]?.some(d => { const [a, b] = ray(c, g.square, d); return a?.square === s && b?.type === 'k' && b.color === p.color; }));
}
function mateKind(end, last) {
  const foe = end.turn(), k = all(end, foe).find(p => p.type === 'k').square, home = foe === 'w' ? '1' : '8', up = foe === 'w' ? 1 : -1, [x, y] = xy(k);
  const shut = [-1, 0, 1].map(d => sq(x + d, y + up)).filter(q => q && end.get(q)?.color === foe).length;
  return k[1] === home && 'rq'.includes(last.promotion || last.piece) && last.to[1] === home && shut >= 2 ? 'backRank' : 'mate';
}
// 첫 수로 잡은 기물이 그대로 남는 이득인지
function capture(c, m, foe) {
  if (c.isCheck()) { const k = all(c, foe).find(p => p.type === 'k').square; if (!c.attackers(k, m.color).includes(m.to)) return null; }
  if (c.moves({verbose: true}).some(r => r.to === m.to && r.captured)) return V[m.captured] > V[m.piece] ? 'trade' : 'calc'; // 지키는 수가 모자란 칸을 잡는 것은 세어 봐야 안다
  // 지키는 것처럼 보이던 기물이 킹 앞에 묶여 되잡지 못한다
  return c.attackers(m.to, foe).some(s => c.get(s).type !== 'k' && pinned(c, s)) ? 'pin' : 'hanging';
}

export function motif(fen, pv) {
  const L = line(fen, pv, 7); if (!L.length) return null;
  const was = new Chess(fen), c = new Chess(L[0].after), me = was.turn(), foe = other(me), [m, r, n, , n2] = L, end = new Chess(L.at(-1).after);
  if (end.isCheckmate() && L.length % 2) return mateKind(end, L.at(-1));
  if (m.san.startsWith('O-O')) return null;
  const won = gain(fen, pv), take = m.captured ? worth(m) - swap(new Chess(m.after), m.to) : 0, king = all(c, foe).find(p => p.type === 'k').square;
  const simple = take > 0 ? capture(c, m, foe) : null;
  if (simple && won <= take) return simple;
  if (n && won > 0) {
    // 디스커버드: 비켜난 줄 뒤의 기물이 체크하거나 다음 수에 잡는다
    if (c.isCheck() && c.attackers(king, me).some(s => s !== m.to && opened(c, s, m.from, king))) return 'discovered';
    const t = m.promotion || m.piece, hits = all(c, foe).filter(q => q.type !== 'p' && c.attackers(q.square, me).includes(m.to) && (q.type === 'k' || V[q.type] > V[t] || !c.attackers(q.square, foe).length)).map(q => q.square);
    // 포크: 움직인 기물이 둘 이상을 새로 노리고, 그 기물이 실제로 잡는다
    const fresh = hits.some(q => !was.attackers(q, me).includes(m.from)), eats = x => x?.captured && x.from === m.to;
    if (hits.length > 1 && fresh && (eats(n) || (eats(n2) && hits.includes(n2.to)))) return 'fork';
    for (const d of DIR[t] || []) {
      const [a, b] = ray(c, m.to, d); if (a?.color !== foe || b?.color !== foe) continue;
      if (V[a.type] >= V[b.type] && V[a.type] >= 5 && r.from === a.square && n.from === m.to && n.to === b.square) return 'skewer';
      if (V[a.type] < 3 || V[b.type] <= V[a.type] || (V[b.type] <= V[t] && c.attackers(b.square, foe).length)) continue;
      // 앞의 기물이 잡히거나, 앞의 기물이 비켜 뒤가 잡히거나, 묶인 채로 나를 잡고 되잡힌다
      if (!n.captured) continue;
      if ((n.to === a.square && r.to !== a.square) || (r.from === a.square && (n.to === b.square || (n.to === m.to && r.to === m.to && V[a.type] > V[t])))) return 'pin';
    }
    // 이미 묶인 기물을 한 번 더 공격해 잡는다
    if (n.captured && r.from !== n.to && r.to !== n.to && c.attackers(n.to, me).includes(m.to) && !was.attackers(n.to, me).includes(m.from) && V[n.captured] >= 3 && pinned(c, n.to)) return 'pin';
    if (n.captured && n.from !== m.to && r.to !== n.to && opened(c, n.from, m.from, n.to) && worth(n) > swap(new Chess(n.after), n.to)) return 'discovered';
    if (lured(was, c, m, r, n, n2)) return 'deflection';
  }
  return simple && (take >= 2 || take >= won - 1) ? simple : null;
}
/* 유인: 내준 기물이나 공격에 상대 기물이 끌려 나와, 지키던 칸이 비거나 잡히는 칸에 선다 */
function lured(was, c, m, r, n, n2) {
  const foe = r.color, bait = !m.promotion && r.to === m.to && r.captured && V[m.piece] > (m.captured ? V[m.captured] : 0), chased = c.attackers(r.from, m.color).includes(m.to);
  if (!bait && !chased) return false;
  // 지키던 칸을 비운다. 잡으러 갈 기물 뒤에 숨어 지키는 것도 세려고 그 기물을 치우고 본다
  const guards = (fen, s) => { const g = new Chess(fen); g.remove(n.from); return g.attackers(n.to, foe).includes(s); };
  if ((n.captured || n.promotion) && n.to !== r.to && guards(m.after, r.from) && !guards(r.after, r.to)) {
    // 그 전에도 잡을 수 있던 것이면 유인 덕분이 아니다
    const early = was.moves({verbose: true}).find(x => x.from === n.from && x.to === n.to && x.promotion === n.promotion);
    const now = worth(n) - swap(new Chess(n.after), n.to), then = early ? worth(early) - swap(new Chess(early.after), early.to) : 0;
    return now > then;
  }
  // 끌려 나온 기물과 다른 기물을 한꺼번에 노린다
  if (bait && n2?.captured && n2.from === n.to && n2.to !== r.to && new Chess(n.after).attackers(r.to, m.color).includes(n.to)) return true;
  // 더 비싼 기물을 잡히는 칸으로 끌어들인다
  return bait && n.to === m.to && Boolean(n.captured) && V[n.captured] > V[m.piece];
}

// 수순 끝에서 얻은 기물이 엔진 점수로도 뒷받침되는지. 멀리 있는 우연한 이득을 걸러 낸다
const material = c => all(c, c.turn()).reduce((s, p) => s + V[p.type], 0) - all(c, other(c.turn())).reduce((s, p) => s + V[p.type], 0);
const real = (fen, l, v) => l.cp >= (material(new Chess(fen)) + v * .7) * 100 - 150;

/* 수순이 끝났을 때 무엇이 남았는지. 마지막 기물이 되잡히면 말하지 않는다. seen이 false면 아직 두지 않은 수순이다 */
export function spoils(fen, pv, seen = true) {
  const L = line(fen, pv), last = L.at(-1); if (!last || !(L.length % 2)) return '';
  const end = new Chess(last.after); if (end.isCheckmate()) return seen ? ko`체크메이트로 끝났어요.` : ko`체크메이트로 이어져요.`;
  if (swap(end, last.to) > 0) return '';
  const got = [], lost = []; for (const [i, m] of L.entries()) if (m.captured) (i % 2 ? lost : got).push(m.captured);
  for (const t of [...lost]) { const i = got.indexOf(t); if (i >= 0) { got.splice(i, 1); lost.splice(lost.indexOf(t), 1); } }
  const list = P => ['q', 'r', 'b', 'n', 'p'].filter(t => P.includes(t)).map(t => { const n = P.filter(x => x === t).length; return n > 1 ? en() ? `${['', '', 'two', 'three', 'four'][n] || n} ${NAME[t]}s` : `${NAME[t]} ${['', '', ko`둘`, ko`셋`, ko`넷`][n] || n + ko`개`}` : en() ? `a ${NAME[t]}` : NAME[t]; }).join(', ');
  const up = L.some((m, i) => m.promotion && i % 2 === 0) ? (seen ? ko`승진까지 했어요.` : ko`승진까지 해요.`) : '', sum = P => P.reduce((s, t) => s + V[t], 0);
  if (!got.length || (!up && sum(got) <= sum(lost))) return up;
  if (en()) return `${seen ? 'You won' : 'It wins'} ${list(got)}${lost.length ? ` for ${list(lost)}` : ''}.${up ? ' ' + up : ''}`;
  return `${lost.length ? ko`${josa(list(lost), '을', '를')} 내주고 ` : ''}${josa(list(got), '을', '를')} ${seen ? ko`얻었어요` : ko`얻어요`}.${up ? ' ' + up : ''}`;
}

// 센티폰을 이길 가능성(0~100)으로
const chance = cp => 100 / (1 + Math.exp(-0.00368 * cp));
/* 한 수를 평가해 약점 기록으로 바꾼다. best, mine은 엔진 결과(두는 쪽 기준) */
export function diagnose(fen, u, best, mine) {
  const cap = x => Math.max(-1200, Math.min(1200, x)), loss = Math.max(0, cap(best.cp) - cap(mine.cp));
  if (loss < 90 || best.pv[0] === u) return {loss};
  // 이미 크게 기운 판에서 이길 가능성이 거의 그대로면 약점으로 적지 않는다. 세 수 안의 메이트만 예외다
  const small = chance(best.cp) - chance(mine.cp) < 4, short = x => x.mate != null && Math.abs(x.mate) <= 3;
  if (small && !(best.mate > 0 && short(best) && !(mine.mate > 0)) && !(mine.mate < 0 && short(mine) && !(best.mate < 0))) return {loss};
  const as = (theme, kind) => ({loss, theme, kind, best: best.pv[0]});
  const c = new Chess(fen); c.move(mv(u));
  const after = c.fen(), reply = mine.pv.slice(1), near = x => x.mate != null && Math.abs(x.mate) <= 5;
  // 둘 수 있던 메이트, 당할 메이트를 기물보다 먼저 본다
  if (best.mate > 0 && near(best) && !(mine.mate > 0)) { const k = motif(fen, best.pv); return as(k === 'backRank' ? k : 'mate', 'missed'); }
  if (mine.mate < 0 && near(mine) && !(best.mate < 0)) { const k = motif(after, reply); return as(k === 'backRank' ? k : 'mate', 'allowed'); }
  // 두 수순의 기물 차이가 없으면 전술이 아니라 자리의 문제다
  const good = gain(fen, best.pv), bad = gain(fen, mine.pv), lost = reply.length ? gain(after, reply) : 0;
  const won = good >= 1 && good - bad >= 1 && real(fen, best, good), gave = lost >= 1 && good - bad >= 1 && real(after, {cp: -mine.cp}, lost);
  if (won && (good >= lost || !gave)) return as(motif(fen, best.pv) || 'calc', 'missed');
  // 가장 좋은 수를 둬도 상대가 똑같이 할 수 있던 일이면 이 수 때문이 아니다
  if (gave && best.pv[1] !== reply[0]) return as(motif(after, reply) || 'calc', 'allowed');
  return as('plan', 'missed');
}

/* 상대가 지금 둔다면 할 수 있는 일. 다음 한 수 메이트와, 잡아서 이득인 내 기물 */
export function threats(fen) {
  const f = fen.split(' '), me = f[1]; f[1] = other(me); f[3] = '-';
  const c = new Chess(f.join(' ')), mate = c.moves({verbose: true}).find(m => m.san.endsWith('#')) || null;
  const lost = all(c, me).filter(p => p.type !== 'k').map(p => ({...p, v: swap(c, p.square)})).filter(p => p.v > 0).sort((a, b) => b.v - a.v);
  return {mate, lost};
}

const SAY = { // 정답을 말하지 않고 어디를 볼지만 알려 준다
  hanging: ko`지키는 기물이 없는 상대 기물이 있어요. 그냥 잡아도 되는지 살펴보세요.`,
  trade: ko`더 값싼 기물로 잡을 수 있는 상대 기물이 있어요. 잡고 되잡힌 뒤에 누가 남는지 세어 보세요.`,
  mate: ko`상대 킹을 끝낼 수 있어요. 달아날 칸이 몇 개인지 먼저 세어 보세요.`,
  backRank: ko`상대 킹 앞이 자기 기물로 막혀 있어요. 맨 끝줄로 들어갈 길이 있을까요?`,
  fork: ko`한 번에 둘을 노릴 수 있는 칸이 있어요. 기물마다 갈 수 있는 칸을 하나씩 짚어 보세요.`,
  pin: ko`상대 기물 하나가 뒤의 기물 때문에 움직이기 어려워요. 한 줄에 나란히 선 기물을 찾아보세요.`,
  skewer: ko`귀한 기물을 비키게 하면 그 뒤가 비어요. 한 줄에 나란히 선 기물을 찾아보세요.`,
  discovered: ko`한 기물이 비키면 뒤에 있던 기물의 길이 열려요. 누가 길을 막고 있나요?`,
  deflection: ko`중요한 칸을 혼자 지키는 상대 기물이 있어요. 그 기물을 다른 곳으로 끌어낼 수 있을까요?`,
  calc: ko`두세 수 앞까지 읽으면 이득을 볼 수 있어요. 체크와 잡기부터 차례로 따져 보세요.`,
};
// m은 추천 수. 체크하는 포크일 때만 체크부터 보라고 한다
export const nudge = (k, m) => k === 'fork' && m?.san.includes('+') ? ko`한 번에 둘을 노릴 수 있는 칸이 있어요. 체크가 되는 칸부터 찾아보세요.` : SAY[k] || '';
function quiet(c, m) { // 급한 일이 없을 때는 할 일의 종류를 말한다
  const home = m?.color === 'w' ? '1' : '8';
  if (!m) return ko`눈에 띄는 위협은 없어요. 아직 할 일이 없는 기물이 있는지 찾아보세요.`;
  if (m.san.startsWith('O-O')) return ko`눈에 띄는 위협은 없어요. 이럴 때 킹을 안전한 곳으로 옮겨 두면 좋아요.`;
  if ('nb'.includes(m.piece) && m.from[1] === home) return ko`아직 처음 자리에 있는 기물이 있어요. 가운데를 바라보는 칸으로 꺼내 보세요.`;
  if (m.piece === 'p' && 'de'.includes(m.to[0]) && '45'.includes(m.to[1])) return ko`가운데 네 칸을 차지하면 다른 기물이 나올 길도 열려요. 어느 폰이 갈 수 있을까요?`;
  if (m.piece === 'p') return ko`눈에 띄는 위협은 없어요. 폰 하나로 상대 기물이 올 칸을 막거나 내 기물의 길을 열어 보세요.`;
  if (m.piece === 'k') return ko`눈에 띄는 위협은 없어요. 킹이 지금 자리보다 더 도움이 될 칸이 있을까요?`;
  return ko`눈에 띄는 위협은 없어요. 가장 할 일이 적은 기물을 더 많은 칸이 보이는 자리로 옮겨 보세요.`;
}
/* 힌트. 체크, 끝낼 수, 상대의 메이트 위협, 공격받는 기물, 전술, 자리 순으로 본다.
   lines는 analyse(fen)의 결과, threat은 내가 한 수 쉬면 상대가 둘 최선의 수순(없어도 된다) */
export function hintFor(fen, lines = [], threat = null) {
  const c = new Chess(fen), top = lines[0], first = line(fen, top?.pv, 1)[0], me = c.turn();
  const more = first ? (first.san.startsWith('O-O') ? ko`캐슬링을 할 수 있어요.` : ko`${first.from}에 있는 ${josa(NAME[first.piece], '을', '를')} 눈여겨보세요.`) : '';
  const out = (kind, text, theme = '') => ({kind, theme, text, more});
  if (c.isCheck()) {
    const k = all(c, me).find(p => p.type === 'k').square, by = c.attackers(k, other(me)), M = c.moves({verbose: true}), ways = [];
    if (M.some(m => by.includes(m.to) && m.captured)) ways.push([ko`체크한 기물을 잡거나`, ko`체크한 기물을 잡을 수 있어요`]);
    if (M.some(m => m.piece === 'k' && !by.includes(m.to))) ways.push([ko`킹이 피하거나`, ko`킹이 피할 수 있어요`]);
    if (M.some(m => m.piece !== 'k' && !by.includes(m.to))) ways.push([ko`사이를 막거나`, ko`사이를 막을 수 있어요`]);
    return out('check', ko`${by[0]}의 ${NAME[c.get(by[0]).type]} 때문에 체크예요. 지금은 ${ways.map((w, i) => w[+(i === ways.length - 1)]).join(' ')}.`);
  }
  if (top?.mate > 0 && top.mate <= 4) { const k = motif(fen, top.pv) === 'backRank' ? 'backRank' : 'mate'; return out('mate', SAY[k], k); }
  const T = threats(fen);
  if (T.mate) return out('threat', ko`상대가 다음 수에 ${T.mate.to}에서 체크메이트를 노리고 있어요. 그 칸부터 막아야 해요.`, 'mate');
  const good = top ? gain(fen, top.pv) : 0, worst = T.lost[0], theme = good >= 1 && real(fen, top, good) ? motif(fen, top.pv) || (good >= 2 ? 'calc' : null) : null;
  // 폰 하나쯤은 엔진도 내버려 두는 수가 있다. 그럴 때는 급한 일로 말하지 않는다
  const left = worst?.v === 1 && first ? new Chess(first.after) : null, minor = left?.get(worst.square) && swap(left, worst.square) > 0;
  if (worst && !minor && worst.v >= good) return out('danger', ko`${worst.square}의 내 ${josa(NAME[worst.type], '이', '가')} 공격받고 있어요. 지키거나 옮기거나, 그보다 더 큰 것을 노릴 수 있는지 보세요.`);
  // 당장 잡히는 것은 없어도 상대가 한 수로 만들 수 있는 전술
  const f = fen.split(' '); f[1] = other(me); f[3] = '-'; const foe = f.join(' ');
  const cost = threat ? gain(foe, threat.pv) : 0, trap = threat?.mate > 0 && threat.mate <= 3 ? 'mate' : cost >= 2 && real(foe, threat, cost) ? motif(foe, threat.pv) : null;
  if (trap === 'mate') return out('threat', ko`상대가 ${threat.mate}수 안에 끝낼 길을 보고 있어요. 내 킹 둘레의 빈 칸부터 살펴보세요.`, trap);
  if (trap && cost > good) return out('threat', ko`상대가 다음에 ${isTactic(trap) ? en() ? ` with a ${THEMES[trap].name.toLowerCase()}` : `${josa(THEMES[trap].name, '으로', '로')} ` : ''}기물을 얻으려고 해요. 상대가 지금 둔다면 어디에 둘까요?`, trap);
  if (theme) return out('tactic', nudge(theme, first), theme);
  return out('plan', quiet(c, first), 'plan');
}
// 대국 화면의 힌트 문장. step은 같은 국면에서 누른 횟수: 0 방향, 1 기물, 2 칸까지
export function hint(fen, lines, threat = null, step = 0) {
  const H = hintFor(fen, lines, threat); if (!step || !H.more) return H.text;
  if (step < 2) return H.more;
  const m = line(fen, lines[0].pv, 1)[0]; return ko`추천 수는 ${josa(doing(m), '이에요', '예요')}. 이 수로 무엇이 달라지는지 생각해 보고 두세요.`;
}
