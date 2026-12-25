import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {config} from './config.js';
import {healthy, prepare} from './db.js';
import * as auth from './auth.js';
import {coach, speak, voiceReady} from './coach.js';
import {buildCoach} from '../public/js/prompt.js';
import {importGames} from './imports.js';
import {actor, address, burst, spend, sweep} from './limits.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public');
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.LICENSE': 'text/plain; charset=utf-8'};

/* 화면 주소와 검색 결과에 보일 글 */
const PAGES = {
  '/': ['EasyMate | 두는 이유까지 배우는 AI 체스 코치', '체스를 처음 배우는 사람부터 다음 수가 막막한 사람까지. 내 Elo에 맞는 상대와 두고, 수를 둔 이유를 말하면 AI 코치가 부족한 곳을 찾아 학습 플랜을 만들어 줘요. 이지메이트.'],
  '/play': ['Elo를 정해 컴퓨터와 체스 두기 | EasyMate', '상대의 Elo를 직접 정하고, 두는 이유를 말하면서 배우는 체스 대국.'],
  '/puzzle': ['내 약점에 맞춘 체스 퍼즐 | EasyMate', '포크, 핀, 스큐어, 메이트. 내 대국에서 자주 놓친 전술부터 풀어요.'],
  '/learn': ['체스 규칙과 전술 배우기 | EasyMate', '한칸이와 함께 폰이 퀸이 될 때까지 일곱 장으로 배우는 체스 규칙.'],
  '/trip': ['한칸이와 배우는 체스 규칙 | EasyMate', '기물의 움직임부터 체크메이트까지 이야기로 배워요.'],
  '/opera': ['오페라 게임, 1858년 파리 | EasyMate', '폴 모피의 명경기를 직접 두어 보며 배워요.'],
  '/plan': ['내 Elo로 만드는 체스 학습 플랜 | EasyMate', '지금 Elo와 목표, 코치 노트를 합쳐 일곱 번의 연습을 짜 줘요.'],
  '/notes': ['코치 노트 | EasyMate', 'Chess.com과 Lichess 대국을 아이디로 불러와 약점을 찾아요.'],
  '/moment': ['다시 보기 | EasyMate', '아쉬웠던 한 수를 코치와 다시 이야기해요.'],
  '/about': ['팀과 활동 소개 | EasyMate', 'EasyMate를 만드는 고등학생 팀과 처인성문화제, 포은문화제 활동.'],
  '/account': ['내 계정 | EasyMate', '로그인하면 코치 노트와 학습 플랜을 다른 기기에서도 이어 할 수 있어요.'],
};
const esc = s => s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const CSP = ["default-src 'self'", "script-src 'self' 'wasm-unsafe-eval' https://accounts.google.com/gsi/client", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style", "font-src https://fonts.gstatic.com", "img-src 'self' data: https://*.googleusercontent.com", `connect-src 'self' https://accounts.google.com/gsi/ ${config.posthogHost}`, "frame-src https://accounts.google.com/gsi/", "media-src 'self' blob:", "worker-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');
const SECURITY = {'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'content-security-policy': CSP, 'cross-origin-opener-policy': 'same-origin-allow-popups', 'permissions-policy': 'microphone=(self), camera=(), geolocation=()', ...(config.production ? {'strict-transport-security': 'max-age=31536000'} : {})};

/* 정적 파일: 처음 요청 때 압축해 두고 다시 쓴다 */
const cache = new Map();
function file(rel) {
  if (config.production && cache.has(rel)) return cache.get(rel);
  const full = path.join(ROOT, rel), type = TYPES[path.extname(rel)];
  if (!full.startsWith(ROOT + path.sep) || !type || !fs.existsSync(full) || !fs.statSync(full).isFile()) return null;
  const body = fs.readFileSync(full), f = {body, type, tag: `"${crypto.createHash('sha1').update(body).digest('base64url').slice(0, 16)}"`};
  if (/text|json|xml|wasm|svg/.test(type)) f.gzip = zlib.gzipSync(body, {level: 6});
  cache.set(rel, f); return f;
}
function sendFile(req, res, f, headers = {}) {
  const h = {'content-type': f.type, etag: f.tag, 'cache-control': 'no-cache', vary: 'accept-encoding', ...headers};
  if (req.headers['if-none-match'] === f.tag) return res.writeHead(304, h).end();
  const zip = f.gzip && /\bgzip\b/.test(req.headers['accept-encoding'] || ''), body = zip ? f.gzip : f.body;
  res.writeHead(200, {...h, ...(zip ? {'content-encoding': 'gzip'} : {}), 'content-length': body.length});
  res.end(req.method === 'HEAD' ? undefined : body);
}
function sendPage(req, res, route) {
  const [title, desc] = PAGES[route], url = config.siteUrl + (route === '/' ? '/' : route), key = 'page:' + route;
  let f = config.production && cache.get(key);
  if (!f) {
    const body = Buffer.from(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replaceAll('{{title}}', esc(title)).replaceAll('{{description}}', esc(desc)).replaceAll('{{url}}', esc(url)).replaceAll('{{site}}', esc(config.siteUrl)));
    f = {body, type: TYPES['.html'], gzip: zlib.gzipSync(body), tag: `"${crypto.createHash('sha1').update(body).digest('base64url').slice(0, 16)}"`};
    cache.set(key, f);
  }
  sendFile(req, res, f);
}

const json = (res, status, data, headers = {}) => res.writeHead(status, {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers}).end(JSON.stringify(data));
async function readBody(req, limit) {
  let size = 0; const parts = [];
  for await (const c of req) { if ((size += c.length) > 8e6) break; if (size <= limit) parts.push(c); }
  if (size > limit) throw Object.assign(new Error('보내는 내용이 너무 커요.'), {status: 413});
  try { const b = JSON.parse(Buffer.concat(parts).toString() || '{}'); if (b && typeof b === 'object' && !Array.isArray(b)) return b; } catch {}
  throw Object.assign(new Error('요청을 읽지 못했어요.'), {status: 400});
}
// 다른 사이트가 회원의 쿠키로 요청을 보내지 못하게 한다
function sameOrigin(req) { const o = req.headers.origin; try { return !o || new URL(o).host === req.headers.host; } catch { return false; } }
const LIMIT = {actor: '오늘 쓸 수 있는 코치 대화를 모두 썼어요. 내일 다시 만나요.', total: '오늘은 코치에게 온 질문이 많아서 여기까지예요. 내일 다시 만나요.'};
const slow = res => json(res, 429, {error: '잠깐만 쉬었다가 다시 해 주세요.'});

const api = {
  'GET /api/health': async (req, res) => { await healthy(); json(res, 200, {ok: true}); },
  'GET /api/session': async (req, res, user) => json(res, 200, {
    user: auth.publicUser(user), accounts: Boolean(config.databaseUrl), googleClientId: config.databaseUrl ? config.googleClientId : '', coach: config.coachEnabled, voice: voiceReady(),
    analytics: config.posthogKey ? {key: config.posthogKey, host: config.posthogHost} : null,
  }),
  'POST /api/auth/signup': (req, res) => enter(req, res, auth.signup),
  'POST /api/auth/login': (req, res) => enter(req, res, auth.login),
  'POST /api/auth/google': (req, res) => enter(req, res, auth.google),
  'POST /api/auth/logout': async (req, res) => { if (config.databaseUrl) await auth.closeSession(req); json(res, 200, {ok: true}, {'set-cookie': auth.cookie('', req, true)}); },
  'POST /api/auth/delete': member(async (req, res, user) => {
    const {confirm} = await readBody(req, 2000);
    if (confirm !== user.email) return json(res, 400, {error: '이메일이 맞지 않아요.'});
    await auth.remove(user.id); json(res, 200, {ok: true}, {'set-cookie': auth.cookie('', req, true)});
  }),
  'GET /api/progress': member(async (req, res, user) => json(res, 200, await auth.loadProgress(user.id))),
  'PUT /api/progress': member(async (req, res, user) => {
    const {data, rev} = await readBody(req, 600_000);
    if (!data || typeof data !== 'object' || !Number.isInteger(rev)) return json(res, 400, {error: '기록 형식이 맞지 않아요.'});
    const next = await auth.saveProgress(user.id, data, rev);
    if (next) json(res, 200, {rev: next}); else json(res, 409, await auth.loadProgress(user.id));
  }),
  'POST /api/coach': async (req, res, user) => {
    if (!config.coachEnabled) return json(res, 503, {error: 'AI 코치가 아직 연결되지 않았어요.'});
    const who = actor(req, user); if (!burst('coach' + who, 12)) return slow(res);
    const body = await readBody(req, 40_000); let prompt;
    try { prompt = buildCoach(body); } catch { return json(res, 400, {error: '국면을 읽지 못했어요.'}); } // 국면과 수를 서버가 다시 검사한다
    const over = await spend('coach', who, user ? config.coachPerUser : config.coachPerGuest, config.coachTotal);
    if (over) return json(res, 429, {error: over === 'actor' && !user && config.databaseUrl ? '오늘 체험할 수 있는 코치 대화를 모두 썼어요. 로그인하면 더 이야기할 수 있어요.' : LIMIT[over]});
    await coach(prompt, res);
  },
  'POST /api/voice': async (req, res, user) => {
    const {text} = await readBody(req, 4000), who = actor(req, user);
    if (!voiceReady() || typeof text !== 'string' || !text.trim() || text.length > 400) return res.writeHead(404).end();
    if (!burst('voice' + who, 40) || await spend('voice', who, 200, config.voiceTotal)) return res.writeHead(429).end();
    await speak(text.trim(), res);
  },
  'GET /api/import': async (req, res, user, q) => {
    if (!burst('import' + actor(req, user), 6)) return slow(res);
    json(res, 200, await importGames(q.get('site'), q.get('user')));
  },
};
function member(f) { return (req, res, user) => user ? f(req, res, user) : json(res, 401, {error: '로그인이 필요해요.'}); }
async function enter(req, res, how) {
  if (!config.databaseUrl) return json(res, 503, {error: '회원 기능이 아직 연결되지 않았어요.'});
  if (!burst('auth' + address(req), 10)) return slow(res);
  const user = await how(await readBody(req, 8000));
  json(res, 200, {user: auth.publicUser(user)}, {'set-cookie': auth.cookie(await auth.openSession(user.id), req)});
}

export const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY)) res.setHeader(k, v);
  try {
    const url = new URL(req.url, 'http://x'), p = decodeURIComponent(url.pathname);
    if (p.startsWith('/api/')) {
      const f = api[`${req.method} ${p}`];
      if (!f) return json(res, 404, {error: '없는 주소예요.'});
      if (req.method !== 'GET' && !sameOrigin(req)) return json(res, 403, {error: '허용되지 않은 요청이에요.'});
      return await f(req, res, p === '/api/health' ? null : await auth.currentUser(req), url.searchParams);
    }
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
    const route = p.length > 1 ? p.replace(/\/$/, '') : p;
    if (PAGES[route]) return sendPage(req, res, route);
    if (p === '/robots.txt') return sendFile(req, res, text(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${config.siteUrl}/sitemap.xml\n`, '.txt'));
    if (p === '/sitemap.xml') return sendFile(req, res, text(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(PAGES).filter(x => !['/moment', '/account'].includes(x)).map(x => `<url><loc>${esc(config.siteUrl + x)}</loc></url>`).join('')}</urlset>\n`, '.xml'));
    const f = p !== '/index.html' && file(p.slice(1));
    if (f) return sendFile(req, res, f, /^\/(img|vendor)\//.test(p) ? {'cache-control': 'public, max-age=604800'} : {});
    // 옛 사이트에서 저장해 둔 주소는 가장 가까운 새 화면으로 보낸다
    if (/how-to-play|advanced-tactics|tutorial/.test(p)) return res.writeHead(302, {location: '/learn'}).end();
    if (/\.\w+$/.test(p) && !p.endsWith('.html')) return res.writeHead(404).end();
    res.writeHead(302, {location: '/'}).end();
  } catch (e) {
    const status = e.status || (e instanceof URIError ? 400 : 500);
    if (status >= 500 && !e.status) console.error('request failed:', req.method, req.url.split('?')[0], e.message);
    if (res.headersSent) res.destroy(); else json(res, status, {error: e.status ? e.message : '잠시 문제가 생겼어요. 다시 해 주세요.'});
  }
});
function text(s, ext) { const body = Buffer.from(s); return {body, type: TYPES[ext], tag: `"${crypto.createHash('sha1').update(body).digest('base64url').slice(0, 16)}"`}; }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  prepare().catch(e => console.error('database not ready:', e.message));
  setInterval(() => sweep().catch(e => console.warn('sweep failed:', e.message)), 6 * 3600_000).unref();
  server.listen(config.port, '0.0.0.0', () => console.log(`EasyMate http://localhost:${config.port}`));
  process.on('SIGTERM', () => { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 8000).unref(); });
}
