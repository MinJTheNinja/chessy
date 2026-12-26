// 한 장면을 링크 하나에 담는다. 서버에 저장하지 않으므로 링크를 가진 사람만 그 장면과 이유를 본다.
//   1바이트 판 번호, 차례와 캐슬링, 앙파상, 둔 수 2바이트, 기물이 있는 칸 8바이트, 기물마다 4비트, 나머지는 이유(UTF-16)
import {Chess} from '../vendor/chess.js';

export const WHY = 60; // 이유는 예순 글자까지
const PIECE = 'PNBRQKpnbrqk', UP = ['', 'q', 'r', 'b', 'n'], SQ = 'abcdefgh', CASTLE = 'KQkq';
const sq = s => SQ.indexOf(s[0]) + (s[1] - 1) * 8, name = i => SQ[i % 8] + ((i >> 3) + 1);
// 주소나 보이지 않는 글자는 뺀다. 링크 카드에 그대로 나오는 글이라서
export const tidy = t => [...String(t || '').toWellFormed().replace(/\p{C}/gu, ' ').replace(/(https?:\/\/|www\.)\S*/gi, '').replace(/\s+/g, ' ').trim()].slice(0, WHY).join('');

export function pack({fen, u, why}) {
  const [rows, side, castle, ep] = fen.split(' '), on = new Uint8Array(8), men = [];
  rows.split('/').reverse().forEach((row, y) => { let x = 0; for (const c of row) if (c > '0' && c < '9') x += +c; else { const i = y * 8 + x++; on[i >> 3] |= 1 << (i & 7); men.push(PIECE.indexOf(c)); } });
  const flags = (side === 'b' ? 1 : 0) | [...CASTLE].reduce((n, c, i) => n | (castle.includes(c) ? 2 << i : 0), 0), m = sq(u.slice(0, 2)) | sq(u.slice(2, 4)) << 6 | UP.indexOf(u[4] || '') << 12;
  const out = [1, flags, ep === '-' ? 255 : sq(ep), m & 255, m >> 8, ...on]; for (let i = 0; i < men.length; i += 2) out.push(men[i] | (men[i + 1] ?? 15) << 4);
  for (const c of tidy(why).split('')) out.push(c.charCodeAt(0) >> 8, c.charCodeAt(0) & 255);
  return btoa(String.fromCharCode(...out)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/* 잘리거나 고쳐진 링크면 null */
export function unpack(code) {
  try {
    if (!/^[\w-]{20,240}$/.test(code)) return null;
    const b = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); if (b[0] !== 1) return null;
    const m = b[3] | b[4] << 8, u = name(m & 63) + name(m >> 6 & 63) + UP[m >> 12]; let n = 0; const at = i => b[13 + (i >> 1)] >> (i & 1) * 4 & 15, board = Array(64).fill('');
    for (let i = 0; i < 64; i++) if (b[5 + (i >> 3)] >> (i & 7) & 1) board[i] = PIECE[at(n++)];
    const rows = [7, 6, 5, 4, 3, 2, 1, 0].map(y => board.slice(y * 8, y * 8 + 8).map(c => c || '1').join('').replace(/1+/g, s => s.length)).join('/');
    const fen = `${rows} ${b[1] & 1 ? 'b' : 'w'} ${[...CASTLE].filter((c, i) => b[1] & 2 << i).join('') || '-'} ${b[2] === 255 ? '-' : name(b[2])} 0 1`;
    new Chess(fen).move({from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4]}); // 둘 수 없는 수면 여기서 멈춘다
    const w = b.slice(13 + (n + 1 >> 1)); let why = ''; for (let i = 0; i + 1 < w.length; i += 2) why += String.fromCharCode(w[i] << 8 | w[i + 1]);
    return {fen, u, why: tidy(why)};
  } catch { return null; }
}
