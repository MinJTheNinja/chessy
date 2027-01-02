// 친구에게 보낸 장면의 링크 카드 그림. 그림 도구 없이 미리 만들어 둔 바탕(card/art.gz와 영어 art-en.gz, tools/build-card.mjs) 위에 기물을 얹어 PNG로 만든다.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {promisify} from 'node:util';
import {Chess} from '../public/vendor/chess.js';

const deflate = promisify(zlib.deflate), W = 800, H = 420, S = 49, X = 398, Y = 20, PW = 40, PH = 60, TAG = {x: 38, y: 340, w: 320, h: 44}, ART = {ko: 'art', en: 'art-en'};
const BASE = W * H * 3, LABEL = TAG.w * TAG.h * 3, MAN = PW * PH * 4, arts = {};
export const SIZE = [W, H];

function paint(fen, lang) {
  const art = arts[lang] ??= zlib.gunzipSync(fs.readFileSync(new URL(`./card/${ART[lang]}.gz`, import.meta.url)));
  const px = Buffer.from(art.subarray(0, BASE)), c = new Chess(fen), black = c.turn() === 'b', from = BASE + (black ? LABEL : 0);
  for (let y = 0; y < TAG.h; y++) art.copy(px, ((TAG.y + y) * W + TAG.x) * 3, from + y * TAG.w * 3, from + (y + 1) * TAG.w * 3);
  const rows = c.board(); if (black) rows.reverse().forEach(r => r.reverse());
  rows.forEach((row, r) => row.forEach((p, f) => { // 위쪽 줄부터 그려야 앞의 기물이 뒤를 가린다
    if (!p) return; const at = BASE + LABEL * 2 + MAN * ((p.color === 'b' ? 6 : 0) + 'pnbrqk'.indexOf(p.type)), left = X + f * S + 5, top = Y + r * S - 13;
    for (let y = Math.max(0, -top); y < PH && top + y < H; y++) for (let x = 0; x < PW; x++) {
      const s = at + (y * PW + x) * 4, a = art[s + 3]; if (!a) continue; const d = ((top + y) * W + left + x) * 3;
      for (let k = 0; k < 3; k++) px[d + k] += Math.round((art[s + k] - px[d + k]) * a / 255);
    }
  }));
  return px;
}
function chunk(type, body) {
  const b = Buffer.alloc(body.length + 12); b.writeUInt32BE(body.length); b.write(type, 4, 'latin1'); body.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, body.length + 8)), body.length + 8); return b;
}
export async function card(fen, lang = 'en') {
  const px = paint(fen, lang), step = W * 3, raw = Buffer.alloc((step + 1) * H);
  for (let y = 0; y < H; y++) { // 바로 윗줄과의 차이로 적으면 더 작아진다
    const o = y * (step + 1), i = y * step; raw[o] = 2; for (let x = 0; x < step; x++) raw[o + 1 + x] = px[i + x] - (y ? px[i + x - step] : 0);
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(W); head.writeUInt32BE(H, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', await deflate(raw, {level: 6})), chunk('IEND', Buffer.alloc(0))]);
}
