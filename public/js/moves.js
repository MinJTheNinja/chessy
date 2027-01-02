// 글과 말로 수 두기. "나이트 f3", "e4", "Nf3", "퀸으로 비숍 잡아", "킹 쪽 캐슬링"을 알아듣는다.
// 문장 전체가 수일 때만 수로 본다. 그래야 코치에게 하는 말과 섞이지 않는다.
import {NAME, COL, josa} from './words.js';
import {en, ko} from './lang.js';
import {readEn, narrowEn, readAskEn, readSquareEn, readPieceEn} from './moves-en.js';

const PIECE = {폰: 'p', 졸: 'p', 나이트: 'n', 기사: 'n', 비숍: 'b', 비쇼프: 'b', 룩: 'r', 루크: 'r', 퀸: 'q', 여왕: 'q', 킹: 'k', 왕: 'k'};
const FILE = {에이치: 'h', 에이취: 'h', 에이: 'a', 비: 'b', 씨: 'c', 시: 'c', 디: 'd', 이: 'e', 에프: 'f', 지: 'g', 쥐: 'g'};
const RANK = {일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 원: 1, 투: 2, 쓰리: 3, 포: 4, 파이브: 5, 식스: 6, 세븐: 7, 에잇: 8, 에이트: 8};
const any = o => Object.keys(o).sort((a, b) => b.length - a.length).join('|');
const P = `(?:${any(PIECE)})`, SQ = `(?:[a-h]|${any(FILE)})(?:[1-8]|${any(RANK)})`;
const DO = '(?:(?:잡(?:기|아|을게|을래|는다|자)?|가(?:기|자)?|갈게|갈래|간다|두(?:기|자)?|둬|둘게|둘래|둔다|놓(?:기|아|을게|을래)|옮(?:기기|겨|길게|길래)|이동(?:해|할게|할래)?|보내|보낼게|보낼래)(?:줘|주세요|줄래)?요?|이?요)?';
const FULL = new RegExp(`^(?:(${P})(?:은|는|이|가|을|를)?)?(?:(${SQ})(?:에있는|에서|의|-)?(${P})?(?:은|는|이|가|을|를)?)??(?:으로|로)?(?:(${SQ})(?:으로|로|에|을|를|에있는)?)?(${P})?(?:을|를)?${DO}(?:(${P})(?:으로|로)?(?:승진|프로모션)${DO})?$`);
const CASTLE = /^(?:(킹|퀸|짧은|긴|왕|여왕)(?:쪽|쪽으로|사이드)?)?(?:으로)?캐슬링(?:할게|할래|하기|해|해줘|해주세요)?요?$/;

const square = s => { const f = Object.keys(FILE).filter(k => s.startsWith(k)).sort((a, b) => b.length - a.length)[0], rest = f ? s.slice(f.length) : s.slice(1); return (f ? FILE[f] : s[0]) + (RANK[rest] || rest); };
/* 글에서 칸 이름 하나를 찾는다. "씨 포요"도 c4다 */
export const readSquare = t => { const e = readSquareEn(t); if (e) return e; const m = t.toLowerCase().replace(/[\s.,!~“”"']/g, '').match(new RegExp(`^(?:${P}(?:은|는|이|가|을|를)?)?(${SQ})(?:칸)?(?:에있는${P})?(?:은|는|이|가|을|를|으로|로|에|이요|요|예요|이에요)*${DO}$`)); return m && square(m[1]); };
export const readPiece = t => readPieceEn(t) || PIECE[Object.keys(PIECE).sort((a, b) => b.length - a.length).find(k => t.replace(/\s/g, '').replace(/^(검은|까만|상대)/, '').startsWith(k))] || null;
const kinds = L => new Set(L.map(m => m.from)).size;
const pick = L => L.find(m => !m.promotion || m.promotion === 'q') || L[0]; // 승진할 기물을 말하지 않으면 퀸

/* 돌려주는 값: null(수가 아님) | {move} | {many, ask}(어느 기물인지 물어야 함) | {no}(둘 수 없는 까닭) */
export function readMove(text, c) {
  const raw = text.trim().replace(/[.!~]+$/, ''); if (!raw || /[?？]/.test(raw)) return null;
  const all = c.moves({verbose: true}), bare = s => s.replace(/[+#=x\s-]/g, '');
  // 영어 기보 그대로
  if (/^[NBRQKO]|x/.test(raw)) { const L = all.filter(m => bare(m.san) === bare(raw.replace(/0/g, 'O')) || (m.promotion === 'q' && bare(m.san) === bare(raw) + 'Q')); if (L.length === 1) return {move: L[0]}; }
  const s = raw.toLowerCase().replace(/[\s,+#]/g, ''), E = /[가-힣]/.test(raw) ? null : readEn(raw), castle = (E?.castle && [s, E.side === 'q' ? '긴' : E.side && '킹']) || s.match(CASTLE) || (/^[o0]-?[o0](-?[o0])?$/.test(s) ? [s, s.replace(/-/g, '').length > 2 ? '긴' : '킹'] : null);
  if (castle) {
    const side = castle[1] && (/퀸|긴|여왕/.test(castle[1]) ? 'q' : 'k'), L = all.filter(m => /[kq]/.test(m.flags) && m.san.startsWith('O') && (!side || m.san.startsWith('O-O-O') === (side === 'q')));
    return L.length === 1 ? {move: L[0]} : L.length ? {many: L, ask: ko`킹 쪽과 퀸 쪽 가운데 어디로 캐슬링할까요?`} : {no: ko`지금은 캐슬링할 수 없어요. 킹과 룩이 움직인 적이 없고, 사이가 비어 있고, 킹이 지나는 칸이 공격받지 않아야 해요.`};
  }
  const latin = s.match(/^([nbrqkp])?([a-h][1-8])?-?x?([a-h][1-8])=?([nbrq])?$/); let piece, from, to, took, up;
  if (latin && !(latin[1] === 'b' && latin[2])) { [, piece, from, to, up] = latin; if (!piece && !from && raw === s && all.some(m => m.to === to) === false && !/^[a-h][1-8]$/.test(s)) return null; }
  else if (E && !E.castle) ({piece, from, to, took, up} = E);
  else {
    const m = s.match(FULL); if (!m) return null;
    let [, a, b, a2, d, t, u] = m; if (!d && b) [b, d] = [null, b]; if (!d && !t) return null; if (!a && !a2 && !d) return null;
    piece = PIECE[a || a2]; from = b && square(b); to = d && square(d); took = PIECE[t]; up = PIECE[u];
    if (!piece && took && to && !/잡/.test(s)) { piece = took; took = null; } // "f3으로 나이트"
  }
  let L = all.filter(m => (!piece || m.piece === piece) && (!from || m.from === from) && (!to || m.to === to) && (!took || m.captured === took) && (!up || !m.promotion || m.promotion === up));
  if (!L.length) return {no: why(c, piece, from, to)};
  if (!piece && !from && !took && /^[a-h][1-8]$/.test(to) && L.some(m => m.piece === 'p')) L = L.filter(m => m.piece === 'p');
  if (en() && !piece && !from && !took && kinds(L) === 1 && L[0].piece !== 'p') return {many: L, ask: `Your ${NAME[L[0].piece]} to ${to}?`};
  // 칸만 말했는데 폰이 아니라면 한 번 확인한다. 기보에서 칸 이름만 쓰는 것은 폰의 수다
  if (!piece && !from && !took && kinds(L) === 1 && L[0].piece !== 'p') return {many: L, ask: ko`${josa(NAME[L[0].piece], '을', '를')} ${to}${/[36]$/.test(to) ? '으로' : '로'} 둘까요?`};
  if (kinds(L) === 1 && new Set(L.map(m => m.to)).size === 1) return {move: up ? L[0] : pick(L)};
  L = L.filter(m => !m.promotion || m.promotion === (up || 'q')); const types = new Set(L.map(m => m.piece));
  const ask = en() ? (types.size > 1 ? `Your ${[...types].map(x => NAME[x]).join(' and ')} can both ${took && !to ? 'do that' : `go to ${to || 'that square'}`}. Which piece?` : kinds(L) > 1 ? `You have ${kinds(L)} ${NAME[L[0].piece]}s that can do that. The one on ${[...new Set(L.map(m => m.from))].join(' or ')}?` : `Where to: ${L.map(m => m.to).join(' or ')}?`) : types.size > 1 ? ko`${to ? ko`${to}에는 ` : ''}${[...types].map(t => NAME[t]).join(', ')} 모두 갈 수 있어요. 어느 기물을 둘까요?` : kinds(L) > 1 ? ko`${josa(NAME[L[0].piece], '이', '가')} ${kinds(L)}개 갈 수 있어요. ${[...new Set(L.map(m => m.from))].join('와 ')} 가운데 어느 쪽인가요?` : ko`${L.map(m => m.to).join(', ')} 가운데 어디로 갈까요?`;
  return {many: L, ask};
}
/* "어느 쪽이요?"에 대한 대답으로 좁힌다 */
export function narrow(text, L) {
  if (!/[가-힣]/.test(text)) return narrowEn(text, L);
  const s = text.toLowerCase().replace(/[\s.,!]/g, ''), p = Object.keys(PIECE).find(k => s.startsWith(k)), q = s.match(new RegExp(SQ)); let M = L;
  if (L.length === 1 && /^(네|넵|예|응|그래|맞아|좋아|둬)/.test(s)) return L[0];
  if (/캐슬|쪽/.test(s) && L.some(m => m.san.startsWith('O'))) M = L.filter(m => m.san.startsWith('O-O-O') === /퀸|긴/.test(s));
  else { if (p) M = M.filter(m => m.piece === PIECE[p]); if (q) { const z = square(q[0]); M = M.filter(m => m.from === z || m.to === z); } if (!p && !q) return null; }
  return M.length === 1 ? M[0] : null;
}

/* 왜 거기로 못 가는지 */
export function why(c, piece, from, to) {
  const me = c.turn(), mine = c.board().flat().filter(p => p?.color === me), at = to && c.get(to), who = piece || (from && c.get(from)?.type), name = who ? NAME[who] : '';
  if (from && c.get(from)?.color !== me) return ko`${from}에는 움직일 수 있는 내 기물이 없어요.`;
  if (piece && !mine.some(p => p.type === piece)) return ko`판에 내 ${josa(name, '이', '가')} 없어요.`;
  if (at?.color === me) return ko`${to}에는 내 ${josa(NAME[at.type], '이', '가')} 있어요.`;
  // 닿기는 하지만 킹 때문에 못 두는 수
  const reach = to && mine.some(p => (!who || p.type === who) && (!from || p.square === from) && (p.type === 'p' && !at ? p.square[0] === to[0] && to[1] - p.square[1] === (me === 'w' ? 1 : -1) : c.attackers(to, me).includes(p.square)));
  if (c.isCheck()) return ko`지금은 체크예요. 킹이 피하거나, 막거나, 공격한 기물을 잡아야 해요.`;
  if (reach && who === 'k') return en() ? `Your opponent is watching ${to}, so the king can't go there.` : ko`${to}은 상대가 노리고 있어서 킹이 갈 수 없어요.`.replace(/([2459])은/, '$1는');
  if (reach) return ko`그 기물이 비키면 내 킹이 공격받아서 둘 수 없어요.`;
  return to ? ko`${name ? josa(name, '은', '는') + ' ' : ''}지금 ${to}에 갈 수 없어요.` : ko`지금 ${josa(name || ko`그 기물`, '은', '는')} 그렇게 둘 수 없어요.`;
}

/* 판을 글로 읽어 준다. 엔진도 코치도 쓰지 않는다 */
export function readBoard(text, c, last, me) {
  const ask = /[가-힣]/.test(text) ? '' : readAskEn(text); if (ask) text = {board: '판 읽어줘', mine: '내 기물', theirs: '상대 기물', last: '마지막 수'}[ask];
  const s = text.replace(/[\s.!?]/g, ''), list = col => ['k', 'q', 'r', 'b', 'n', 'p'].map(t => { const L = c.board().flat().filter(p => p?.type === t && p.color === col).map(p => p.square); return L.length ? `${NAME[t]}${en() && L.length > 1 ? 's' : ''} ${L.join(', ')}` : ''; }).filter(Boolean).join(en() ? '; ' : '. ');
  if (/^(판|체스판)(을)?(전체)?(읽어|말해|알려)(줘|주세요)?요?$/.test(s)) return ko`흰 기물은 ${list('w')}. 검은 기물은 ${list('b')}. ${COL[c.turn()]} 기물 차례예요.`;
  if (/^(내|나의|상대|상대의)기물(은|을|이|만)?(어디|어디에있어|어디있어|읽어줘|알려줘|읽어주세요|알려주세요)?요?$/.test(s)) { const mine = !s.startsWith('상대'), k = mine === (me === 'w') ? 'w' : 'b'; return en() ? `${mine ? 'You have' : 'Your opponent has'} ${list(k)}.` : ko`${mine ? '내' : '상대'} 기물은 ${list(k)}.`; }
  if (/^(마지막|방금|상대)수(가|는)?(뭐야|뭐였어|뭐예요|읽어줘|알려줘)?요?$/.test(s)) return last ? en() ? `The last move was the ${COL[last.color]} ${NAME[last.piece]} from ${last.from} to ${last.to}.` : ko`마지막 수는 ${last.from}에서 ${last.to}로 간 ${COL[last.color]} ${josa(NAME[last.piece], '이에요', '예요')}.`.replace(/([36])로/, '$1으로') : ko`아직 둔 수가 없어요.`;
  return null;
}
/* 귀로만 듣는 사람도 판을 그릴 수 있게, 떠난 칸까지 말한다 */
export function spoken(m) {
  if (en()) return m.san.startsWith('O') ? `king castled ${m.san.startsWith('O-O-O') ? 'queenside' : 'kingside'}.` : `${NAME[m.piece]} went from ${m.from} to ${m.to}.${m.captured ? ` It took a ${NAME[m.captured]}.` : ''}${m.promotion ? ` It became a ${NAME[m.promotion]}.` : ''}${m.san.endsWith('#') ? ' Checkmate.' : m.san.endsWith('+') ? ' Check.' : ''}`;
  if (m.san.startsWith('O')) return ko`${m.san.startsWith('O-O-O') ? '퀸' : '킹'} 쪽으로 캐슬링했어요.`;
  const to = m.to + (/[36]$/.test(m.to) ? '으로' : '로'), up = m.promotion ? ko` ${josa(NAME[m.promotion], '이', '가')} 됐어요.` : '';
  return ko`${josa(NAME[m.piece], '이', '가')} ${m.from}에서 ${to} 갔어요.${m.captured ? ko` ${josa(NAME[m.captured], '을', '를')} 잡았어요.` : ''}${up}${m.san.endsWith('#') ? ko` 체크메이트예요.` : m.san.endsWith('+') ? ko` 체크예요.` : ''}`;
}
