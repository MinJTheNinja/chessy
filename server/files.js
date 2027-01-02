// 화면 파일을 내준다. 빌드 단계는 없고, 운영에서는 서버가 켜질 때 내용으로 만든 버전을 주소에 붙인다.
//   /v/<코드 버전>/js/..., /v/<그림 버전>/img/...  내용이 바뀌면 주소도 바뀌므로 1년 동안 다시 묻지 않는다
//   버전 없는 옛 주소(/js/..., /img/...)도 그대로 열린다
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {config} from './config.js';
import {lang} from '../public/js/lang.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public');
export const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.LICENSE': 'text/plain; charset=utf-8'};
const hash = b => crypto.createHash('sha1').update(b).digest('base64url').slice(0, 16);
const FOREVER = {'cache-control': 'public, max-age=31536000, immutable'}, WEEK = {'cache-control': 'public, max-age=604800'};

function ready(body, type) { // 자주 쓰는 작은 글 파일은 더 잘 줄어드는 brotli로도 만들어 둔다
  const f = {body, type, tag: `"${hash(body)}"`};
  if (/text|json|xml|wasm|svg|javascript|octet/.test(type)) { f.gzip = zlib.gzipSync(body, {level: 6}); if (config.production && body.length < 4e5) f.br = zlib.brotliCompressSync(body); }
  return f;
}
export const text = (s, ext) => ready(Buffer.from(s), TYPES[ext]);

/* 처음 요청 때 읽고 압축해 두고 다시 쓴다. 개발할 때는 매번 새로 읽는다 */
const cache = new Map();
export function file(rel) {
  const full = path.join(ROOT, rel), key = path.relative(ROOT, full), type = TYPES[path.extname(key)];
  if (config.production && cache.has(key)) return cache.get(key);
  if (!full.startsWith(ROOT + path.sep) || !type || !fs.existsSync(full) || !fs.statSync(full).isFile()) return null;
  const f = ready(versions && CODE.test(key) ? stamp(fs.readFileSync(full, 'utf8')) : fs.readFileSync(full), type);
  if (config.production) cache.set(key, f);
  return f;
}
export function sendFile(req, res, f, headers = {}) {
  const h = {'content-type': f.type, etag: f.tag, 'cache-control': 'no-cache', vary: f.type.startsWith('text/html') ? 'accept-encoding, cookie' : 'accept-encoding', ...headers};
  if (req.headers['if-none-match'] === f.tag) return res.writeHead(304, h).end();
  const can = req.headers['accept-encoding'] || '', how = f.br && /\bbr\b/.test(can) ? 'br' : f.gzip && /\bgzip\b/.test(can) ? 'gzip' : '', body = how ? f[how] : f.body;
  res.writeHead(200, {...h, ...(how ? {'content-encoding': how} : {}), 'content-length': body.length});
  res.end(req.method === 'HEAD' ? undefined : body);
}
// 주소에 맞는 파일과 캐시 기간. 없으면 null
export function find(p, query) {
  const m = p.match(/^\/v\/([\w-]+)\/(js\/.+|img\/.+|style\.css|vendor\/chess\.js)$/);
  if (m) { const f = file(m[2]); return f && [f, versions && m[1] === (m[2].startsWith('img/') ? versions.img : versions.code) ? FOREVER : {}]; } // 배포 중에 버전이 엇갈리면 오래 두지 않는다
  if (p === '/index.html') return null;
  const f = file(p.slice(1)); if (!f) return null;
  if (/^\/vendor\/(fonts\/.+\.woff2|three-\d+\.js)$/.test(p) || (versions && p === '/vendor/fonts/fonts.css' && query.get('v') === versions.fonts)) return [f, FOREVER];
  return [f, p === '/vendor/fonts/fonts.css' ? {} : /^\/(img|vendor)\//.test(p) ? WEEK : {}];
}

/* ---------- 버전 ---------- */
const CODE = /^(js\/.*\.js|style\.css)$/, IMG = /(['"`(])\/img\//g;
const list = dir => fs.readdirSync(path.join(ROOT, dir), {withFileTypes: true}).flatMap(e => e.isDirectory() ? list(`${dir}/${e.name}`) : `${dir}/${e.name}`).sort();
const read = rel => fs.readFileSync(path.join(ROOT, rel));
const stamp = s => Buffer.from(s.replace(IMG, `$1/v/${versions.img}/img/`));
let versions = null;
if (config.production) {
  versions = {img: hash(Buffer.concat(list('img').map(read)))};
  versions.code = hash(Buffer.concat([...list('js'), 'style.css'].map(f => stamp(read(f).toString())).concat(read('vendor/chess.js'))));
  versions.fonts = hash(read('vendor/fonts/fonts.css'));
}
const WORDS = {
  en: {locale: 'en_US', share: 'share-en', alt: 'Hank the wooden pawn explains why the rook goes to the back rank', skip: 'Skip to content', trip: 'Learn the rules of chess', play: 'Play the computer', puzzle: 'Chess puzzles', archive: 'Famous games', about: 'Team and activities', script: 'Please turn on JavaScript in your browser to use this site.'},
  ko: {locale: 'ko_KR', share: 'share', alt: '체스판 위에서 나무 폰 한칸이가 룩을 끝줄로 보내는 이유를 설명하는 장면', skip: '본문으로 가기', trip: '체스 규칙 배우기', play: '컴퓨터와 두기', puzzle: '체스 퍼즐', archive: '명경기', about: '팀과 활동', script: '이 사이트를 쓰려면 브라우저에서 자바스크립트를 켜 주세요.'},
};
const code = p => versions ? `/v/${versions.code}${p}` : p, image = p => versions ? `/v/${versions.img}${p}` : p;

/* ---------- 첫 화면 HTML ---------- */
// 그 화면에 필요한 모듈을 한 번에 받게 한다. import 문을 따라가며 찾으므로 목록을 손으로 고칠 일이 없다
const VIEW = {'/hello': 'home', '/': 'home', '/opera': 'archive', '/replay': 'archive', '/moment': 'notes', '/m': 'dare'};
function modules(route) {
  const seen = new Set(), walk = f => {
    if (seen.has(f)) return; const src = file(f)?.body.toString(); if (src === undefined) return; seen.add(f);
    for (const m of src.matchAll(/^import\s(?:[^'"]*\sfrom\s)?['"](\.[^'"]+)['"]/gm)) walk(path.posix.join(path.posix.dirname(f), m[1]));
  };
  walk('js/app.js'); walk(`js/views/${VIEW[route] || route.slice(1)}.js`); seen.delete('js/app.js'); return [...seen];
}
const esc = s => s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
// more: 친구가 보낸 장면처럼 주소마다 글과 그림이 다른 화면. 하나씩 만들고 담아 두지 않는다
export function page(route, title, desc, url, more) {
  const key = `page:${lang()}:${route}`, shelled = `shell:${lang()}:${route}`; if (config.production && !more && cache.has(key)) return cache.get(key);
  let html = config.production && cache.get(shelled); if (!html) { html = shell(route); if (config.production) cache.set(shelled, html); }
  if (more) html = html.replace(/<link rel="alternate" hreflang.*\n/g, '').replace(/<meta property="og:image.*\n/g, '').replace('<meta property="og:locale"', () => `<meta name="robots" content="noindex">\n<meta property="og:image" content="${esc(more.image)}">\n<meta property="og:image:width" content="${more.size[0]}">\n<meta property="og:image:height" content="${more.size[1]}">\n<meta property="og:locale"`);
  html = html.replace(/\{\{(title|description|url|plain|site)\}\}/g, (_, k) => esc({title, description: desc, url: lang() === 'ko' ? url + '?lang=ko' : url, plain: url, site: config.siteUrl}[k]));
  const f = text(html, '.html'); if (config.production && !more) cache.set(key, f); return f;
}
function shell(route) {
  const css = read('style.css').toString(), hero = route === '/' && css.match(/\.hero::after\{[^}]*url\((\/img\/[\w.-]+)\)/)?.[1];
  const fonts = [...read('vendor/fonts/fonts.css').toString().matchAll(/url\(((?:text|head)-site[\w.-]+)\)/g)].map(m => m[1]);
  const early = [
    hero && `<link rel="preload" as="image" href="${image(hero)}" fetchpriority="high">`,
    ...fonts.map(f => `<link rel="preload" as="font" type="font/woff2" href="/vendor/fonts/${f}" crossorigin>`),
    ...modules(route).map(f => `<link rel="modulepreload" href="${code('/' + f)}">`),
  ].filter(Boolean);
  // 구글 검색 결과에 주소 대신 이름이 나오게 한다. 첫 화면에만 넣는다
  if (route === '/') early.push(`<script type="application/ld+json">${JSON.stringify({'@context': 'https://schema.org', '@type': 'WebSite', name: 'EasyMate', alternateName: ['이지메이트', 'easymate.online'], url: config.siteUrl + '/', inLanguage: ['en', 'ko']}).replace(/</g, '\\u003c')}</script>`);
  return read('index.html').toString().replace(/\[\[(\w+)\]\]/g, (_, k) => k === 'lang' ? lang() : WORDS[lang()][k])
    .replace('href="/style.css"', `href="${code('/style.css')}"`).replace('src="/js/app.js"', `src="${code('/js/app.js')}"`).replace('src="/js/boot.js"', `src="${code('/js/boot.js')}"`)
    .replace('href="/vendor/fonts/fonts.css"', `href="/vendor/fonts/fonts.css${versions ? '?v=' + versions.fonts : ''}"`).replace('</head>', () => `${early.join('\n')}\n</head>`);
}
export {esc};
