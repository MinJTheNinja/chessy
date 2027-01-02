// 링크 미리보기 그림(share, share-en)과 앱 아이콘을 만든다. talk.webp나 icon.svg를 바꾸면 다시 돌린다.
//   사이트를 켜 두고: node tools/build-share.mjs http://localhost:8130
import fs from 'node:fs';
import {createRequire} from 'node:module';

const {chromium} = createRequire(import.meta.url)('playwright'), site = process.argv[2] || 'http://localhost:3000';
const img = name => new URL(`../public/img/${name}.png`, import.meta.url).pathname, browser = await chromium.launch(), tab = await browser.newPage();
const draw = async (name, w, h, css, body) => {
  await tab.setViewportSize({width: w, height: h}); await tab.goto(site + '/about');
  await tab.evaluate(([css, body]) => { document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`); document.body.innerHTML = body; }, [css, body]);
  await tab.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode())); }); await tab.waitForTimeout(500);
  await tab.screenshot({path: img(name)});
};
const CARD = `body{margin:0;background:#fff;color:#141414;font:400 23px/1.45 "Easymate Text"}.l,h1,b,p{position:absolute;margin:0}
  b,h1{font-family:"Easymate Head";font-weight:700;letter-spacing:0}b{left:58px;top:52px;font-size:46px;line-height:1.2}h1{left:58px;top:var(--t);font-size:var(--s);line-height:var(--h);white-space:pre}
  .l{left:540px;top:0;width:660px;height:630px;background:url(/img/talk.webp) 0 100%/660px 660px}p{padding:15px 22px;border-radius:22px;white-space:pre}
  .me{left:572px;top:34px;background:#ffd23a;border-bottom-left-radius:5px}.co{right:34px;top:108px;background:#fff;border-bottom-right-radius:5px}`;
const card = (b, me, co, t, s, h) => [CARD + `:root{color-scheme:light;--t:${t}px;--s:${s}px;--h:${h}px}`, `<div class="l"></div><b>easymate</b><h1>${b}</h1><p class="me">${me}</p><p class="co">${co}</p>`];
await draw('share-en', 1200, 630, ...card('Learn the why\nbehind every\nchess move', 'Why does the engine want my rook there?', 'The king is stuck behind its own\npawns. A back-rank check ends it.', 222, 62, 72));
await draw('share', 1200, 630, ...card('두는 이유까지\n배우는 체스', '엔진은 왜 룩을 끝까지 보내래요?', '킹 앞을 자기 폰들이 막고 있죠? 끝줄에서\n체크하면 킹이 나갈 칸이 없어요.', 212, 76, 94));
const icon = fs.readFileSync(new URL('../public/img/icon.svg', import.meta.url), 'utf8').replace(/ rx="10"/, '');
for (const [name, n, pad] of [['favicon-192', 192, 0], ['app-192', 192, .13], ['app-512', 512, .13]]) await draw(name, n, n, `body{margin:0;background:#ffd23a}svg{display:block;width:${n * (1 - 2 * pad)}px;margin:${n * pad}px}`, icon);
await browser.close();
