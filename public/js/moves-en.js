// 영어로 말하거나 쓴 수를 알아듣는다. "knight to f3", "bishop takes e5", "castle kingside", "e2 to e4"
// 받아쓰기는 knight를 night로, e4를 "e four"로 적기도 해서 그것부터 바로잡는다
const PIECE = {pawn: 'p', knight: 'n', horse: 'n', bishop: 'b', rook: 'r', castle: 'r', queen: 'q', king: 'k'};
const SOUND = {night: 'knight', nite: 'knight', knights: 'knight', bishops: 'bishop', rock: 'rook', brook: 'rook', rooks: 'rook', ruck: 'rook', pond: 'pawn', pon: 'pawn', pawns: 'pawn', paun: 'pawn'};
const FILE = {ay: 'a', be: 'b', bee: 'b', see: 'c', sea: 'c', dee: 'd', eff: 'f', gee: 'g', age: 'h', aitch: 'h'};
const RANK = {one: 1, won: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, ate: 8};
const any = o => Object.keys(o).join('|');
const tidy = text => text.toLowerCase().replace(/[.,!~“”"?]/g, ' ').replace(/\b([a-h])-(?=[a-h][1-8]\b)/g, '$1 ').replace(/([a-h][1-8])-([a-h][1-8])/g, '$1 $2')
  .replace(new RegExp(`\\b([a-h]|${any(FILE)})[\\s-]+([1-8]|one|won|two|three|four|for|five|six|seven|eight|ate)\\b`, 'g'), (_, f, r) => (FILE[f] || f) + (RANK[r] || r))
  .replace(new RegExp(`\\b([a-h])\\s+(?:to|too)\\s*$`), '$12').replace(/[a-z]+/g, w => SOUND[w] || w).replace(/\s+/g, ' ').trim();
const SPARE = /^(i|i'll|ill|i'd|like|will|want|let's|lets|let|me|us|to|the|a|an|my|your|their|his|black|white|black's|white's|move|moves|play|plays|put|bring|push|go|goes|going|on|onto|from|at|please|now|and|it|piece|square|opponent's|enemy|then|is|it's|its|that|one|there|here)$/;
const TAKE = /^(take|takes|taking|capture|captures|capturing|x|grab|grabs|eat|eats)$/, UP = /^(promote|promotes|promoting|promotion|becomes|become|into|equals)$/;

export const readSquareEn = text => { const w = tidy(text).split(' '), q = w.filter(x => /^[a-h][1-8]$/.test(x)); return q.length === 1 && w.every(x => x === q[0] || SPARE.test(x) || PIECE[x]) ? q[0] : null; };
export const readPieceEn = text => PIECE[tidy(text).split(' ').find(w => PIECE[w])] || null;
/* {side} 캐슬링, {piece, from, to, took, up} 수, 수가 아니면 null */
export function readEn(text) {
  const s = tidy(text), c = s.match(/^(?:(?:i|i'll|ill|i|let's|want|will|to|please|now)\s)*(?:castle|castling|castles)(?:\s(?:to|on|the))*(?:\s?(king|queen|short|long)(?:'?s)?(?:\s?side)?)?$/) || s.match(/^(king|queen)(?:'?s)?\s?side castl(?:e|es|ing)$/);
  if (c) return {castle: true, side: c[1] && (/queen|long/.test(c[1]) ? 'q' : 'k')};
  const W = s.split(' '), men = [], squares = []; let take = -1, up = -1, by = -1;
  for (const [i, w] of W.entries()) {
    if (PIECE[w]) men.push([i, PIECE[w]]); else if (/^[a-h][1-8]$/.test(w)) squares.push([i, w]); else if (TAKE.test(w)) take = i; else if (UP.test(w)) up = i; else if (w === 'with') by = i; else if (!SPARE.test(w)) return null;
  }
  if (squares.length > 2 || men.length > 3) return null;
  let piece, took, rise; const end = squares.at(-1)?.[0] ?? -1;
  for (const [i, p] of men) {
    if (up >= 0 && i > up) rise = p; else if (by >= 0 && i > by) piece = p; else if (take >= 0 && i > take) took = p;
    else if (piece && take < 0 && end >= 0 && i > end) rise = p; else if (!piece && take < 0 && end >= 0 && i > end && squares.length === 1 && /[18]/.test(squares[0][1][1]) && p !== 'p' && p !== 'k') rise = p; else if (!piece) piece = p; else return null;
  }
  // "knight on e5 takes f7"처럼 두 칸이면 앞이 떠나는 칸, "take the pawn with the e5 knight"는 with 뒤가 떠나는 칸
  const from = squares.find(([i]) => by >= 0 && i > by)?.[1] || (squares.length > 1 ? squares[0][1] : take >= 0 && squares.length && squares[0][0] < take ? squares[0][1] : undefined), to = squares.findLast(([, q]) => q !== from)?.[1];
  return to || took ? {piece, from, to, took, up: rise} : null;
}
export function narrowEn(text, L) {
  const s = tidy(text); if (L.length === 1 && /^(yes|yeah|yep|yup|sure|ok|okay|right|correct|do it|please)\b/.test(s)) return L[0];
  if (L.some(m => m.san.startsWith('O'))) { if (!/king|queen|short|long/.test(s)) return null; return L.find(m => m.san.startsWith('O-O-O') === /queen|long/.test(s)) || null; }
  const p = readPieceEn(s), q = s.match(/\b[a-h][1-8]\b/)?.[0]; if (!p && !q) return null;
  const M = L.filter(m => (!p || m.piece === p) && (!q || m.from === q || m.to === q)); return M.length === 1 ? M[0] : null;
}
/* 판을 읽어 달라는 말인지: 'board' | 'mine' | 'theirs' | 'last' */
export function readAskEn(text) {
  const s = tidy(text).replace(/^(can|could|would) you |^please /, '').replace(/ please$/, '');
  if (/^(read|describe|tell me|say)( me| out)?( the| my)?( whole)? (board|position)$/.test(s)) return 'board';
  if (/^((where are|read|list|tell me)( me)? )?my pieces$/.test(s)) return 'mine';
  if (/^((where are|read|list|tell me)( me)? )?((my|the) )?(opponent's|opponent|enemy|their|other)( pieces| side's pieces)$/.test(s)) return 'theirs';
  return /^(what was |what's |what is |read |tell me )?(the |my opponent's |their )?(last|previous) move$/.test(s) ? 'last' : null;
}
