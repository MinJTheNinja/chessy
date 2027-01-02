// 코치의 말이 판과 맞는지 살핀다. 기물의 자리, 둘 수 있는 수, 공격과 수비, 메이트처럼 판에서 확인할 수 있는 말만 본다.
// 지금 국면과 엔진 수순, 거기서 한 수 더 둔 자리까지 통틀어 한 번도 맞지 않는 말만 틀렸다고 한다. 확인할 수 없는 말은 그대로 둔다.
import {Chess} from '../vendor/chess.js';
import {line} from './tactics.js';

const KO = {폰: 'p', 나이트: 'n', 비숍: 'b', 룩: 'r', 퀸: 'q', 킹: 'k'}, EN = {pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k'};
const other = c => c === 'w' ? 'b' : 'w', xy = s => [s.charCodeAt(0) - 97, s.charCodeAt(1) - 49], sq = (x, y) => String.fromCharCode(97 + x) + (y + 1);

/* ---------- 판 ---------- */
const board = c => Object.fromEntries(c.board().flat().filter(Boolean).map(p => [p.square, p.color + p.type]));
function hits(b, from, to) { // from의 기물이 to를 노리거나 지키는지
  const p = b[from]; if (!p || from === to) return false;
  const [x, y] = xy(from), [u, v] = xy(to), dx = u - x, dy = v - y, a = Math.abs(dx), d = Math.abs(dy), t = p[1];
  if (t === 'p') return a === 1 && dy === (p[0] === 'w' ? 1 : -1);
  if (t === 'n') return a * d === 2;
  if (t === 'k') return Math.max(a, d) === 1;
  if (!((t !== 'b' && (!a || !d)) || (t !== 'r' && a === d))) return false;
  for (let i = 1; i < Math.max(a, d); i++) if (b[sq(x + Math.sign(dx) * i, y + Math.sign(dy) * i)]) return false;
  return true;
}
/* 이야기할 수 있는 자리들. lines는 {u: [수], mate}, hide는 아직 말하면 안 되는 추천 수 */
function world({fen, u, lines, foe}) {
  const seen = new Map(), put = f => seen.has(f) || seen.set(f, new Chess(f)); put(fen);
  // 첫 추천 수순과 학생의 수순은 끝까지, 나머지 추천은 첫 응수까지만 본다
  const key = l => l === lines[0] || l.mine; for (const l of lines.filter(key)) for (const m of line(fen, l.u)) put(m.after);
  const main = [...seen.values()].map(board); for (const l of lines) if (!key(l)) for (const m of line(fen, l.u, 2)) put(m.after);
  const moves = [], all = [...seen.values()].map(board);
  for (const c of seen.values()) if (!c.isGameOver()) for (const side of [c.turn(), other(c.turn())]) {
    let g = c; if (side !== c.turn()) { const f = c.fen().split(' '); f[1] = side; f[3] = '-'; try { g = new Chess(f.join(' ')); } catch { continue; } }
    const b = board(c);
    for (const m of g.moves({verbose: true})) {
      if (m.captured === 'k') continue;
      const after = {...b, [m.to]: side + (m.promotion || m.piece)}; delete after[m.from]; if (m.isEnPassant()) delete after[m.to[0] + m.from[1]];
      if (m.san.startsWith('O-O')) { const r = m.to[1], far = m.to[0] === 'c'; delete after[(far ? 'a' : 'h') + r]; after[(far ? 'd' : 'f') + r] = side + 'r'; }
      moves.push({t: m.piece, c: side, from: m.from, to: m.to, take: m.captured, san: m.san, after}); all.push(after);
    }
  }
  const turn = fen.split(' ')[1];
  return {main, all, moves, now: [main[0], ...(u ? [board(new Chess(line(fen, [u])[0].after))] : [])], me: foe ? other(turn) : turn, mates: new Set(lines.filter(l => l.mate != null).map(l => Math.abs(l.mate))), ends: moves.some(m => m.san.endsWith('#'))};
}

/* ---------- 말 ---------- */
// 문장에서 '누가(어느 칸의 어느 기물)'와 '무엇을'을 찾아 {is, who, at, to, what} 꼴로 바꾼다
const Q = '[a-h][1-8]', N = {한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6};
const PK = '폰|나이트|비숍|룩|퀸|킹', WHERE = '(?:의|에 있는|에 있던|에 나온|에 선|로 간|으로 간|로 온|으로 온)?';
const SIDE_K = {검은: 'b', 흰: 'w', 상대: 'foe', 내: 'me'}, SIDE_E = {black: 'b', white: 'w', your: 'me', my: 'me', their: 'foe', "opponent's": 'foe', "black's": 'b', "white's": 'w'};
const nounK = k => `(?:(?<${k}q>${Q})${WHERE} ?)?(?:(?<${k}s>검은|흰|상대|내) )?(?<${k}p>${PK})`;
const FILL = `(?:[^.,?!]{0,24}?(?:와|과|랑) )?(?:(?:(?!${Q}|검은|흰|상대|내 )[^.,?!]){0,16}? )?`; // 누가와 무엇을 사이의 말. 칸 이름을 삼키지 않는다
const GO = '(?:가|간|갈|보내|보낼|두|둘|옮|뛰|나오|나온|나올|나가|비키|비킬|내려|올라|들어|꺼내|꺼낼|놓|피하|피할)';
const K = {
  on: new RegExp(nounK('a'), 'g'),
  go: new RegExp(`${nounK('a')}(?:이|가|을|를|은|는|도)? (?:다시 |바로 |먼저 |한 번 )?(?<to>${Q})(?:으로|로) (?:다시 |바로 |먼저 )?${GO}`, 'g'),
  take: new RegExp(`(?:${nounK('a')}(?:이|가|은|는|으로|로|도) ${FILL})?(?:${nounK('b')}|(?<to>${Q}))(?:을|를) (?:그냥 |먼저 |바로 |공짜로 |다시 )*(?:되)?잡`, 'g'),
  hit: new RegExp(`${nounK('a')}(?:이|가|은|는|도) (?:(?<from>${Q})에서 )?${FILL}(?:${nounK('b')}|(?<to>${Q}))(?:을|를) (?:그대로 |함께 |한꺼번에 |동시에 |직접 )*(?<v>노리|노려|노린|노릴|공격|위협|겨누|지키|지켜|지킨|지킬|보호|받치|받쳐)`, 'g'),
  bare: new RegExp(`(?<at>${Q})[^.?!]{0,20}?(?:지키는 기물이 (?:하나도 )?없|지키는 게 없|지켜 주는 기물이 없|무방비|공짜(?:였|예요|이에요|입니다))`, 'g'),
  mateIn: /(?:(?<n>\d+|한|두|세|네|다섯|여섯) ?수 ?(?:안에|만에|뒤에?|로|면)[^.?!]{0,8}메이트)/g,
};
const nounE = k => `(?:(?<${k}s>black's|white's|opponent's|black|white|your|my|their|the|a|an|his|her|its|one of your) )?(?:(?<${k}c>black|white|own|other|free) )?(?:(?<${k}q0>${Q}) )?(?<${k}p>pawn|knight|bishop|rook|queen|king)(?! side)(?: (?:on|at|from) (?<${k}q>${Q}))?`;
const MID = `(?: (?!and\\b|but\\b|or\\b|while\\b|when\\b|because\\b|so\\b|which\\b|to\\b|attacks?\\b|protects?\\b|defends?\\b|takes?\\b|pawn|knight|bishop|rook|queen|king)[a-z']+){0,5}?`;
const E = {
  on: new RegExp(nounE('a'), 'g'),
  go: new RegExp(`${nounE('a')}${MID}(?<! next| close| due| thanks| tied| down| belongs) (?:in)?to (?<to>${Q})`, 'g'),
  take: new RegExp(`(?:${nounE('a')}${MID} )?(?<!(?:gets?|is|was|be|been|being|are|were) )(?:takes?|took|taken|taking|captures?|captured|capturing|grabs?|wins?) (?:back )?(?:on (?<to>${Q})|${nounE('b')}|(?<t2>${Q}))(?: with (?:(?<ws>your|my|their|the|a|black's|white's) )?(?<wp>pawn|knight|bishop|rook|queen|king)(?: (?:on|from) (?<wq>${Q}))?)?`, 'g'),
  hit: new RegExp(`(?:from (?<from>${Q}),? )?${nounE('a')}(?:,? from (?<f2>${Q}),?)?${MID} (?<v>attack|hit|eye|threaten|target|protect|defend|guard|support|cover|pin)(?:s|es|ed|ing)? (?:both )?(?:${nounE('b')}|(?<to>${Q}))`, 'g'),
  by: new RegExp(`${nounE('b')}${MID} (?<v>attack|hit|threaten|protect|defend|guard|support|cover)(?:ed)? by ${nounE('a')}`, 'g'),
  bare: new RegExp(`(?:(?<at>${Q})[^.?!]{0,24}?(?:undefended|unprotected|unguarded|(?:is|was) (?:really |actually )?(?:free|hanging)\\b|(?:has|had) no defender))|(?:(?:nothing|no one|no piece) (?:defends|protects|guards|is defending|is protecting) (?:the |your |their )?(?:pawn|knight|bishop|rook|queen)?(?: on )?(?<at2>${Q}))|(?:(?:undefended|unprotected) (?:pawn|knight|bishop|rook|queen) on (?<at3>${Q}))`, 'g'),
  mateIn: /(?:mate|checkmate) in (?<n>\d+|one|two|three|four|five|six)\b/g,
};
const SAN = /\b([KQRBN])(?:[a-h]?[1-8]?)x?([a-h][1-8])\b/g;
const ABOUT = /생각했|생각하|말했|말한|줄 알|고 싶|려고 했|려던|보였|(?:you|they) (?:thought|said|wanted|hoped|felt)|your idea|looked|seemed|wanted to/; // 학생의 말을 옮기는 문장
const NOT_K = /^[^.,?!]{0,6}?(?:지 (?:못|않|마|는 않|는 못)|(?:을|를|ㄹ)? ?수(?:는|가|도)? 없|면 안)/, NOT_E = /\b(?:not|never|no longer|cannot|nothing|neither|without|unable)\b|n['’]t\b/;

const type = (g, k) => KO[g[k + 'p']] || EN[g[k + 'p']], at = (g, k) => g[k + 'q'] || g[k + 'q0'];
function side(g, k, w) { const s = SIDE_K[g[k + 's']] || SIDE_E[g[k + 's']] || SIDE_E[g[k + 'c']]; return s === 'me' ? w.me : s === 'foe' ? other(w.me) : s; }

/* 문장 하나. 틀린 곳의 이름을 돌려주고, 틀린 것을 찾지 못하면 빈 글 */
function wrong(s, w, hide, near) {
  const kor = /[가-힣]/.test(s), R = kor ? K : E, t = kor ? s : s.toLowerCase().replace(/’/g, "'"), each = (k, f) => { for (const m of t.matchAll(R[k])) { const bad = f(m.groups, m); if (bad) return bad; } return ''; };
  const not = m => kor ? NOT_K.test(t.slice(m.index + m[0].length - 1)) || NOT_K.test(t.slice(m.index + m[0].length)) : NOT_E.test(t.slice(Math.max(0, m.index - 24), m.index + m[0].length));
  const may = /수 있|면|could|can\b|if\b|would|once|after|when/.test(t), ask = /[?？]\s*$/.test(t) && /수 있|can\b|could|is there|있나|있을까/.test(t), told = ABOUT.test(t);
  const moves = []; // 이 문장이 말한 수
  const has = (b, q, p, c) => b[q]?.[1] === p && (!c || b[q][0] === c);

  const far = may || /[a-h][1-8](?:으로|로) |\bto [a-h][1-8]/.test(t), boards = far ? w.all : w.main; // 아직 두지 않은 수를 말하는 문장인지
  for (const m of t.matchAll(/([a-h][1-8])(?:으로|로)(?= )|(?<=\b(?:to|from) )([a-h][1-8])/g)) near.add(m[1] || m[2]); // 가는 칸으로 말한 적이 있으면 다음부터는 거기 있는 것으로 쳐 준다
  const on = each('on', g => { const q = at(g, 'a'), p = type(g, 'a'), c = side(g, 'a', w); return q && !(near.has(q) ? w.all : w.main).some(b => has(b, q, p, c)) && 'piece'; }); if (on) return on;
  if (!kor) for (const m of s.matchAll(SAN)) moves.push({p: m[1].toLowerCase(), to: m[2]});

  const go = each('go', (g, m) => {
    const p = type(g, 'a'), q = at(g, 'a'), c = side(g, 'a', w) || (kor && !/상대/.test(t) && /(?:을|를) .*(?:보내|보낼|두|둘|옮|꺼내|꺼낼)/.test(m[0]) ? w.me : undefined); moves.push({p, to: g.to});
    if (told || ask || not(m)) return '';
    return !w.moves.some(x => x.t === p && x.to === g.to && (!q || x.from === q || q === g.to) && (!c || x.c === c)) && !w.main.some(b => has(b, g.to, p, c)) && 'move';
  });
  const take = each('take', (g, m) => {
    if (g.wp) g = {...g, ap: g.wp, as: g.ws, aq: g.wq, aq0: undefined, ac: undefined}; // take ... with your rook
    const p = g.ap && type(g, 'a'), q = at(g, 'a'), to = g.to || g.t2 || at(g, 'b'), what = g.bp && type(g, 'b'), c = g.ap && side(g, 'a', w); if (p && to) moves.push({p, to});
    if (told || ask || not(m) || what === 'k') return '';
    return !w.moves.some(x => x.take && (!p || x.t === p) && (!to || x.to === to) && (!what || x.take === what) && (!q || x.from === q || q === to) && (!c || x.c === c)) && 'take';
  });
  // 숨겨야 하는 수를 말했는지는 다른 잘못보다 먼저 알린다
  if (hide && moves.some(x => x.p === hide.t && x.to === hide.to)) return 'answer';
  if (go || take) return go || take;

  const look = (g, m) => {
    if (told || ask || not(m)) return '';
    const p = type(g, 'a'), c = side(g, 'a', w), q = at(g, 'a'), from = g.from || g.f2, to = g.to || at(g, 'b'), what = g.bp && type(g, 'b'), keep = /지키|지켜|지킨|지킬|보호|받치|받쳐|protect|defend|guard|support|cover/.test(g.v); if (g.v === 'pin' || (what === 'k' && keep)) return '';
    const sees = (b, s, moved) => b[s]?.[1] === p && (!c || b[s][0] === c) && (!from || s === from) && (!q || s === q || moved === q) &&
      (to ? hits(b, s, to) && (!b[to] || !what || (b[to][1] === what && (b[to][0] === b[s][0]) === keep)) : Object.keys(b).some(x => b[x][1] === what && (b[x][0] === b[s][0]) === keep && hits(b, s, x)));
    const seen = b => Object.keys(b).some(s => sees(b, s));
    const now = /^고 있/.test(t.slice(m.index + m[0].length)) && !near.has(q);
    return !(now ? w.main : boards).some(seen) && !(far && !now && w.moves.some(x => sees(x.after, x.to, x.from))) && (keep ? 'guard' : 'attack');
  };
  const hit = each('hit', look) || (R.by && each('by', look)) || ''; if (hit) return hit;

  const bare = each('bare', g => {
    const q = g.at || g.at2 || g.at3; if (told || ask || !w.main.some(b => b[q])) return '';
    return !w.now.some(b => b[q] && (!w.now[0][q] || b[q] === w.now[0][q]) && !Object.keys(b).some(s => b[s][0] === b[q][0] && hits(b, s, q))) && 'bare';
  }); if (bare) return bare;

  const count = told ? '' : each('mateIn', (g, m) => !not(m) && !/막|피하|avoid|stop|prevent/.test(t) && !w.mates.has(N[g.n] || +g.n) && 'mate'); if (count) return count;
  if (told || /(?:않|아니|없|못)[^.]*$|\bnot\b|n't|막|피하|avoid|stop|prevent/.test(t)) return '';
  const ends = /체크메이트(?:예|이에|였|가 되|가 돼|입니다)|checkmate\b/.test(t) && !ask && !/수 ?(?:안에|만에)|(?:mate|checkmate) in|leads? to/.test(t) && !/[?？]/.test(t);
  if (ends && (!w.ends || (moves.length && !w.moves.some(x => x.san.endsWith('#') && moves.some(y => y.p === x.t && y.to === x.to))))) return 'mate';
  if (/체크(?:해|가 |할|하면|였|예)|(?:gives?|with|is) check\b/.test(t) && moves.length && !w.moves.some(x => /[+#]$/.test(x.san) && moves.some(y => y.p === x.t && y.to === x.to))) return 'check';
  return '';
}

/* 답을 문장으로 나눈다. 아직 끝나지 않은 마지막 문장은 rest로 남긴다 */
export function sentences(text, fin) {
  const out = []; let i = 0;
  for (const m of text.matchAll(/[.!?…]+["'”’)]*(?=\s)|\n+/g)) { const e = m.index + m[0].length; out.push(text.slice(i, e)); i = e; }
  if (fin && i < text.length) { out.push(text.slice(i)); i = text.length; }
  return {done: out, rest: text.slice(i)};
}
/* guard로 검사기를 만든다: 문장을 받아 틀린 곳의 이름이나 빈 글을 돌려주는 함수 */
export function checker(guard) {
  let w; const near = new Set(guard.near), best = guard.hide && line(guard.fen, guard.lines[0].u, 1)[0], hide = best && !(guard.u && guard.u.slice(0, 4) === best.from + best.to) ? {t: best.piece, to: best.to} : null;
  return s => { const t = s.replace(/[*_`]/g, '').trim(); return /^(유형|이해|Type|Understood)\s*:/i.test(t) || !/[a-h][1-8]|메이트|mate|폰|나이트|비숍|룩|퀸|킹|pawn|knight|bishop|rook|queen|king/i.test(t) ? '' : wrong(t, w ??= world(guard), hide, near); };
}
