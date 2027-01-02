// 링크를 보냈을 때 뜨는 그림(server/card.js)의 바탕과 기물을 만든다. 글꼴이나 그림을 바꾸면 다시 돌린다.
//   사이트를 켜 두고: node tools/build-card.mjs http://localhost:8130
import fs from 'node:fs';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';

const {chromium} = createRequire(import.meta.url)('playwright'), site = process.argv[2] || 'http://localhost:3000';
const browser = await chromium.launch(), tab = await browser.newPage(); await tab.goto(site + '/about'); await tab.waitForTimeout(800);
const WORDS = {
  ko: {file: 'art', size: 68, title: ['너라면', '뭐 둘래?'], turn: ['흰 기물이 둘 차례예요', '검은 기물이 둘 차례예요']},
  en: {file: 'art-en', size: 51, title: ['What would', 'you play?'], turn: ['White to move', 'Black to move']},
};
for (const say of Object.values(WORDS)) {
const out = await tab.evaluate(async say => {
  const W = 800, H = 420, S = 49, X = 398, Y = 20; // 판의 한 칸과 왼쪽 위 자리. server/card.js와 같아야 한다
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently: true}); g.imageSmoothingQuality = 'high'; return g; };
  const b64 = async u8 => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(new Blob([u8])); });
  const head = '"Easymate Head"'; await Promise.all([document.fonts.load(`700 64px ${head}`, say.title.join('') + 'easymate'), document.fonts.load('26px "Easymate Text"', say.turn.join(''))]);
  const g = canvas(W, H), wood = await load('/img/board.webp'), logo = await load('/img/icon.svg');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const all = S * 8 * 1.1375, off = (all - S * 8) / 2; g.save(); g.beginPath(); g.rect(X - off, 0, W, H); g.clip(); g.fillStyle = '#4b3021'; g.fillRect(X - off, 0, W, H); g.drawImage(wood, X - off, Y - off, all, all); g.restore();
  g.drawImage(logo, 40, 40, 40, 40); g.fillStyle = '#141414'; g.font = `700 27px ${head}`; g.textBaseline = 'middle'; g.fillText('easymate', 90, 60);
  g.font = `700 ${say.size}px ${head}`; g.textBaseline = 'alphabetic'; say.title.forEach((t, i) => g.fillText(t, 38, 212 + i * 80));
  const rgb = d => { const a = d.data, o = new Uint8Array(a.length / 4 * 3); for (let i = 0, j = 0; i < a.length; i += 4) { o[j++] = a[i]; o[j++] = a[i + 1]; o[j++] = a[i + 2]; } return o; };
  const parts = [rgb(g.getImageData(0, 0, W, H))];
  for (const t of say.turn) { g.fillStyle = '#fff'; g.fillRect(38, 340, 320, 44); g.fillStyle = '#616161'; g.font = '400 25px "Easymate Text",Pretendard,sans-serif'; g.fillText(t, 40, 370); parts.push(rgb(g.getImageData(38, 340, 320, 44))); }
  for (const c of 'wb') for (const p of 'pnbrqk') { const i = await load(`/img/${c}${p}.webp`), q = canvas(40, 60); q.drawImage(i, 0, 0, 40, 60); parts.push(new Uint8Array(q.getImageData(0, 0, 40, 60).data)); }
  return b64(new Blob(parts));
}, say);
const raw = Buffer.from(out, 'base64'), gz = zlib.gzipSync(raw, {level: 9}); fs.writeFileSync(new URL(`../server/card/${say.file}.gz`, import.meta.url), gz); console.log(say.file, raw.length, gz.length);
}
await browser.close();
