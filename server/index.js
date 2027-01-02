import http from 'node:http';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {config} from './config.js';
import {pool, prepare, status} from './db.js';
import * as auth from './auth.js';
import {coach, recite} from './coach.js';
import {buildClassic, keep, kept} from './classic.js';
import {isPlus} from './plus.js';
import {backToBoard, care, inNeed, offTopic} from '../public/js/topic.js';
import {allowed, speak, voiceReady} from './voice.js';
import {mailReady} from './mail.js';
import {buildCoach} from '../public/js/prompt.js';
import {unpack} from '../public/js/share.js';
import {card, SIZE} from './card.js';
import {importGames} from './imports.js';
import {esc, find, page, sendFile, text} from './files.js';
import {each, lang, ko} from '../public/js/lang.js';
import {speakIn, tongueOf} from './lang.js';
import {actor, address, burst, coachCaps, giveBack, loginFailed, loginOpen, place, spend, sweep} from './limits.js';

/* 화면 주소와 검색 결과에 보일 글 */
const PAGES = each(() => ({
  '/': [ko`EasyMate(이지메이트) | 두는 이유까지 배우는 체스`, ko`엔진은 답을 알려 주지만 이유는 빼놓아요. 이지메이트에서는 수를 둔 이유를 말하면 맞은 점과 놓친 점을 함께 짚어 줘요. 처음 배우는 규칙부터 내 Elo에 맞춘 대국과 퍼즐까지, 무료로 시작해요.`],
  '/play': [ko`Elo를 정해 컴퓨터와 체스 두기 | EasyMate`, ko`상대의 Elo를 직접 정하고, 두는 이유를 말하면서 배우는 체스 대국.`],
  '/puzzle': [ko`내 약점에 맞춘 체스 퍼즐 | EasyMate`, ko`포크, 핀, 스큐어, 메이트. 내 대국에서 자주 놓친 전술부터 풀어요.`],
  '/learn': [ko`체스 전술과 규칙 연습 | EasyMate`, ko`규칙, 전술, 마무리까지 지금 필요한 것부터 골라 연습해요.`],
  '/trip': [ko`한칸이와 배우는 체스 규칙 | EasyMate`, ko`기물의 움직임부터 체크메이트까지 이야기로 배워요.`],
  '/opera': [ko`오페라 게임, 1858년 파리 | EasyMate`, ko`폴 모피의 명경기를 직접 두어 보며 배워요.`],
  '/archive': [ko`체스 명경기 자료실 | EasyMate`, ko`1834년부터 2016년까지의 체스 명경기를 결정적인 순간마다 직접 두어 보며 배워요.`],
  '/replay': [ko`명경기 따라 두기 | EasyMate`, ko`명경기의 결정적인 순간에 앉아 직접 수를 골라 봐요.`],
  '/walk': [ko`코치와 한 수씩 보는 체스 명경기 | EasyMate`, ko`실제로 있었던 명경기를 한 수씩 넘기며, 궁금한 수에서 멈춰 왜 뒀는지 코치에게 물어봐요.`],
  '/plan': [ko`내 Elo로 만드는 체스 연습 | EasyMate`, ko`지금 Elo와 목표, 지난 기록을 합쳐 일곱 번의 연습을 짜 줘요.`],
  '/notes': [ko`모든 기록 | EasyMate`, ko`지금까지 둔 대국과 놓친 장면, 유형별 약점을 모두 봐요.`],
  '/moment': [ko`다시 보기 | EasyMate`, ko`아쉬웠던 한 수를 코치와 다시 이야기해요.`],
  '/review': [ko`대국 되짚기 | EasyMate`, ko`둔 대국을 한 수씩 다시 보며 중요한 순간을 다시 풀어요.`],
  '/basics': [ko`체스 기초 마무리 연습 | EasyMate`, ko`룩 둘, 퀸, 룩 하나, 폰으로 이기는 법을 컴퓨터와 끝까지 두며 익혀요.`],
  '/bring': [ko`내 대국 가져오기 | EasyMate`, ko`Chess.com이나 Lichess에서 둔 대국을 가져와, 이해되지 않는 수를 코치와 이야기해요.`],
  '/try': [ko`1분 체스 함정 체험 | EasyMate`, ko`이 폰, 공짜일까요? 가입 없이 한 장면을 둬 보고, 내 생각 습관의 이름을 알아봐요.`],
  '/about': [ko`팀과 활동 소개 | EasyMate`, ko`EasyMate를 만드는 고등학생 팀과 지금까지 해 온 활동을 소개해요.`],
  '/privacy': [ko`개인정보처리방침 | EasyMate`, ko`EasyMate가 어떤 정보를 왜 모으고, 언제 지우는지 적었어요.`],
  '/account': [ko`내 계정 | EasyMate`, ko`로그인하면 기록과 연습을 다른 기기에서도 이어 할 수 있어요.`],
}));
const CSP = ["default-src 'self'", "script-src 'self' 'wasm-unsafe-eval' https://accounts.google.com/gsi/client", "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style", "font-src 'self'", "img-src 'self' data: https://*.googleusercontent.com", `connect-src 'self' https://accounts.google.com/gsi/ ${config.posthogHost}`, "frame-src https://accounts.google.com/gsi/", "media-src 'self' blob:", "worker-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');
const SECURITY = {'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'content-security-policy': CSP, 'cross-origin-opener-policy': 'same-origin-allow-popups', 'permissions-policy': 'microphone=(self), camera=(), geolocation=()', ...(config.production ? {'strict-transport-security': 'max-age=31536000'} : {})};

const sendPage = (req, res, route) => sendFile(req, res, page(route, ...PAGES[route], config.siteUrl + route));

/* 친구에게 보낸 장면. /m/<장면>은 화면, /m/<장면>.png는 카카오톡 같은 곳에 뜨는 그림. 장면은 주소에 들어 있고 서버에는 남기지 않는다 */
async function sendScene(req, res, code, png) {
  const s = unpack(code), at = `${config.siteUrl}/m/${code}`;
  if (png) {
    if (!s) return res.writeHead(404).end(); if (!burst('card' + address(req), 60)) return res.writeHead(429).end();
    const body = await card(s.fen, lang()); return res.writeHead(200, {'content-type': 'image/png', 'content-length': body.length, 'cache-control': 'public, max-age=604800'}).end(req.method === 'HEAD' ? undefined : body);
  }
  const q = lang() === 'ko' ? '?lang=ko' : '';
  if (!s) return sendFile(req, res, page('/m', ko`너라면 뭐 둘래? | EasyMate`, ko`친구가 보낸 체스 장면이에요.`, at, {image: `${config.siteUrl}/img/${lang() === 'ko' ? 'share' : 'share-en'}.png`, size: [1200, 630]}));
  return sendFile(req, res, page('/m', ko`너라면 뭐 둘래?`, ko`친구가 이 자리에서 아쉬운 수를 뒀어요. ${s.why ? ko`그때 생각은 “${s.why}” ` : ''}가입 없이 바로 한 수 둬 보세요.`, at, {image: `${at}.png${q}`, size: SIZE}));
}

const json = (res, status, data, headers = {}) => res.writeHead(status, {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers}).end(JSON.stringify(data));
// 반으로 잘린 이모지나 NUL 글자가 있으면 Postgres가 기록 전체를 거절한다
const whole = (k, v) => typeof v === 'string' ? v.toWellFormed().replaceAll('\0', '') : v;
async function readBody(req, limit) {
  let size = 0; const parts = [];
  for await (const c of req) { if ((size += c.length) > 8e6) break; if (size <= limit) parts.push(c); }
  if (size > limit) throw Object.assign(new Error(ko`보내는 내용이 너무 커요.`), {status: 413});
  try { const b = JSON.parse(Buffer.concat(parts).toString() || '{}', whole); if (b && typeof b === 'object' && !Array.isArray(b)) return b; } catch {}
  throw Object.assign(new Error(ko`요청을 읽지 못했어요.`), {status: 400});
}
// 다른 사이트가 회원의 쿠키로 요청을 보내지 못하게 한다
function sameOrigin(req) { const o = req.headers.origin; try { return !o || new URL(o).host === req.headers.host; } catch { return false; } }
const LIMIT = each(() => ({place: ko`이 인터넷에서 오늘 쓸 수 있는 코치 대화를 모두 썼어요. 내일 다시 만나요.`, actor: ko`오늘의 무료 코치 대화 ${config.coachPerUser}번을 모두 썼어요. 내일 다시 이야기해요. 대국과 퍼즐, 엔진 설명은 계속 쓸 수 있어요.`, plus: ko`오늘 쓸 수 있는 코치 대화를 모두 썼어요. 내일 다시 만나요.`, total: ko`오늘은 코치에게 온 질문이 많아서 여기까지예요. 내일 다시 만나요.`}));
const slow = res => json(res, 429, {error: ko`잠깐만 쉬었다가 다시 해 주세요.`});

const api = {
  // Render가 보는 주소. DB가 잠깐 끊겨도 화면, 대국, 코치는 돌아가므로 서버를 내리지 않게 200으로 답하고 상태만 적는다
  'GET /api/health': async (req, res) => json(res, 200, {ok: true, db: await status()}),
  'GET /api/ready': async (req, res) => { const db = await status(); json(res, db === 'down' ? 503 : 200, {ok: db !== 'down', db}); },
  'GET /api/session': async (req, res, user, q, down) => json(res, 200, {
    ...(down ? {degraded: true} : {}), user: auth.publicUser(user), accounts: Boolean(config.databaseUrl), googleClientId: config.databaseUrl ? config.googleClientId : '', mail: mailReady(), coach: config.coachEnabled, plus: await isPlus(user), free: user ? config.coachPerUser : config.coachPerGuest, voice: voiceReady(),
    analytics: config.posthogKey ? {key: config.posthogKey, host: config.posthogHost} : null,
  }),
  'POST /api/auth/signup': async (req, res) => enter(req, res, b => auth.signup(b, mailLeft(req)), 'signup'),
  'POST /api/auth/login': (req, res) => enter(req, res, async b => {
    if (!await loginOpen(req, b.email)) throw new auth.AuthError(429, ko`비밀번호가 여러 번 틀려서 오늘은 잠갔어요. 내일 다시 하거나 Google로 로그인해 주세요.`);
    try { return await auth.login(b); } catch (e) { if (e.status === 401) await loginFailed(req, b.email); throw e; }
  }),
  'POST /api/auth/logout-all': member(async (req, res, user) => { await auth.closeAll(user.id); json(res, 200, {ok: true}, {'set-cookie': auth.cookie('', req, true)}); }),
  'POST /api/auth/google': (req, res) => enter(req, res, b => auth.google(b)),
  'POST /api/auth/logout': async (req, res) => { if (config.databaseUrl) await auth.closeSession(req); json(res, 200, {ok: true}, {'set-cookie': auth.cookie('', req, true)}); },
  'POST /api/auth/delete': member(async (req, res, user) => {
    const {confirm} = await readBody(req, 2000);
    if (confirm !== user.email) return json(res, 400, {error: ko`이메일이 맞지 않아요.`});
    await auth.remove(user.id); json(res, 200, {ok: true}, {'set-cookie': auth.cookie('', req, true)});
  }),
  'GET /api/progress': member(async (req, res, user) => json(res, 200, {...await auth.loadProgress(user.id), owner: user.email})),
  'PUT /api/progress': member(async (req, res, user) => {
    if (!burst('save' + user.id, 90)) return slow(res);
    const {data, rev, owner = data?.owner} = await readBody(req, 600_000); // 새 버전 전에 열어 둔 화면은 주인을 기록 안에만 적어 보낸다
    if (!data || typeof data !== 'object' || !Number.isInteger(rev)) return json(res, 400, {error: ko`기록 형식이 맞지 않아요.`});
    // 다른 탭에서 다른 회원으로 바뀌었으면 쿠키와 기록의 주인이 다르다. 저장하지 않고, 내용도 주지 않는다
    if (owner !== user.email) return json(res, 409, {error: ko`로그인한 회원이 바뀌었어요.`, owner: null});
    const next = await auth.saveProgress(user.id, data, rev);
    if (next) json(res, 200, {rev: next}); else json(res, 409, {...await auth.loadProgress(user.id), owner: user.email});
  }),
  'POST /api/coach': async (req, res, user) => {
    if (!config.coachEnabled) return json(res, 503, {error: ko`AI 코치가 아직 연결되지 않았어요.`});
    const who = actor(req, user); if (!burst('coach' + who, 12)) return slow(res);
    const body = await readBody(req, 40_000), tongue = body.lang === 'ko' ? 'ko' : body.lang === 'en' ? 'en' : lang(); let prompt;
    try { prompt = speakIn(tongue, () => (body.kind === 'classic' ? buildClassic : buildCoach)(body)); } catch { return json(res, 400, {error: ko`국면을 읽지 못했어요.`}); } // 국면과 수를 서버가 다시 검사한다
    if (prompt.key) { // 명경기의 첫 설명은 만들어 둔 것을 나눠 본다. 이 사람의 몫은 줄지 않는다
      const old = await kept(prompt.key); if (old) return recite(old, res);
      if (!await spend('classic', [['all', config.classicTotal, 'total']])) { const {text} = await speakIn(tongue, () => coach(prompt, res)); if (text) await keep(prompt.key, text); return; }
    }
    const last = prompt.messages.length > 1 ? prompt.messages.at(-1).content : String(body.turns?.at?.(-1)?.content || '');
    if (inNeed(last)) return recite(speakIn(tongue, care), res, {off: true});
    if (offTopic(last)) return recite(speakIn(tongue, backToBoard), res, {off: true});
    const plus = await isPlus(user), caps = coachCaps(req, user, plus); let left; const over = await spend('coach', caps, n => { left = n; });
    if (over) return json(res, 429, {error: over === 'actor' && !user && config.databaseUrl ? ko`오늘 체험할 수 있는 코치 대화를 모두 썼어요. 로그인하면 더 이야기할 수 있어요.` : LIMIT[over]});
    const {lost} = await speakIn(tongue, () => coach(prompt, res, plus ? {} : {left})); if (lost) await giveBack('coach', caps[0][0]);
  },
  'POST /api/voice': async (req, res, user) => {
    const {text} = await readBody(req, 4000), who = actor(req, user);
    if (!voiceReady() || typeof text !== 'string' || !text.trim() || text.length > 400 || !allowed(text)) return res.writeHead(404).end();
    if (!burst('voice' + who, 40) || await spend('voice', [[who, 200, 'actor'], ['all', config.voiceTotal, 'total']])) return res.writeHead(429).end();
    await speak(text.trim(), res);
  },
  'GET /api/import': async (req, res, user, q) => {
    if (!burst('import' + actor(req, user), 6)) return slow(res);
    json(res, 200, await importGames(q.get('site'), q.get('user')));
  },
};
function member(f) { return (req, res, user) => user ? f(req, res, user) : json(res, 401, {error: ko`로그인이 필요해요.`}); }
// 남의 메일함에 코드를 계속 보내거나, 하루에 보낼 수 있는 메일을 한 사람이 다 쓰지 못하게 한다
const mailLeft = req => async email => {
  const why = await spend('mail', [['to:' + crypto.createHash('sha256').update('easymate' + email).digest('hex').slice(0, 20), 6, 'to'], ['at:' + place(req), config.signupsPerPlace * 2, 'place'], ['all', config.mailTotal, 'total']]);
  if (why) throw new auth.AuthError(429, why === 'to' ? ko`이 이메일로는 오늘 코드를 더 보낼 수 없어요. 내일 다시 해 주세요.` : ko`오늘 보낼 수 있는 인증 메일을 모두 보냈어요. Google로 시작하거나 내일 다시 해 주세요.`);
};
async function enter(req, res, how, kind) {
  if (!config.databaseUrl) return json(res, 503, {error: ko`회원 기능이 아직 연결되지 않았어요.`});
  if (!burst('auth' + address(req), 30)) return slow(res); // 교실에서는 여럿이 한 주소로 함께 로그인한다
  const body = await readBody(req, 8000);
  if (body.email && !burst('mail' + String(body.email).trim().toLowerCase().slice(0, 200), 8)) return slow(res); // 한 계정의 비밀번호를 계속 넣어 보는 것을 막는다
  if (kind === 'signup' && body.code !== undefined && await spend('signup', [[place(req), config.signupsPerPlace, 'place']])) return json(res, 429, {error: ko`이 인터넷에서 오늘 만들 수 있는 계정을 모두 만들었어요. 내일 다시 하거나 Google로 로그인해 주세요.`});
  const user = await how(body); if (!user) return json(res, 200, {sent: true});
  json(res, 200, {user: auth.publicUser(user), ...(user.linked ? {linked: true} : {})}, {'set-cookie': auth.cookie(await auth.openSession(user), req)});
}

const OPEN = new Set(['/api/health', '/api/ready']), FREE = new Set(['/api/session', '/api/coach', '/api/voice', '/api/import']);
export const server = http.createServer((req, res) => speakIn(tongueOf(req, res), () => handle(req, res)));
server.requestTimeout = 30_000; server.headersTimeout = 15_000; // 일부러 천천히 보내며 자리를 붙잡는 연결을 끊는다
async function handle(req, res) {
  for (const [k, v] of Object.entries(SECURITY)) res.setHeader(k, v);
  try {
    if (!URL.canParse(req.url, 'http://x')) return json(res, 400, {error: ko`주소를 읽지 못했어요.`});
    const url = new URL(req.url, 'http://x'), p = decodeURIComponent(url.pathname);
    if (p.startsWith('/api/')) {
      const f = api[`${req.method} ${p}`];
      if (!f) return json(res, 404, {error: ko`없는 주소예요.`});
      if (req.method !== 'GET' && !sameOrigin(req)) return json(res, 403, {error: ko`허용되지 않은 요청이에요.`});
      if (!OPEN.has(p) && !burst('api' + address(req), 1500)) return slow(res); // 교실 하나가 함께 써도 넉넉하고, 쏟아지는 요청은 DB에 닿기 전에 막는다
      let user = null, down = false;
      if (!OPEN.has(p)) try { user = await auth.currentUser(req); } catch (e) { if (!FREE.has(p) || e.status !== 503) throw e; down = true; } // DB가 끊겨도 화면은 열리고, 코치는 손님으로 쓴다
      return await f(req, res, user, url.searchParams, down);
    }
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
    const route = p.length > 1 ? p.replace(/\/$/, '') : p;
    if (PAGES[route]) return sendPage(req, res, route);
    const scene = route.match(/^\/m\/([\w-]*)(\.png)?$/); if (scene) return await sendScene(req, res, scene[1], scene[2]);
    if (p === '/robots.txt') return sendFile(req, res, text(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${config.siteUrl}/sitemap.xml\n`, '.txt'));
    if (p === '/sitemap.xml') return sendFile(req, res, text(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(PAGES).filter(x => !['/moment', '/review', '/account'].includes(x)).flatMap(x => ['', '?lang=ko'].map(q => `<url><loc>${esc(config.siteUrl + x + q)}</loc></url>`)).join('')}</urlset>\n`, '.xml'));
    const f = find(p, url.searchParams); if (f) return sendFile(req, res, ...f);
    // 옛 사이트에서 저장해 둔 주소는 가장 가까운 새 화면으로 보낸다
    if (p === '/hello') return res.writeHead(301, {location: '/' + url.search}).end(); // 소개는 첫 화면과 하나로 합쳤다
    if (/how-to-play|advanced-tactics|tutorial/.test(p)) return res.writeHead(302, {location: '/learn'}).end();
    if (/\.\w+$/.test(p) && !p.endsWith('.html')) return res.writeHead(404).end();
    res.writeHead(302, {location: '/'}).end();
  } catch (e) {
    const status = e.status || (e instanceof URIError || /^22P0/.test(e.code) ? 400 : 500);
    if (status >= 500 && !(e.status && e.status !== 503)) console.error('request failed:', req.method, req.url.split('?')[0], e.message);
    if (res.headersSent) res.destroy(); else json(res, status, {error: e.say || (e.status ? e.message : ko`잠시 문제가 생겼어요. 다시 해 주세요.`), ...(e.ask ? {ask: e.ask} : {})});
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  prepare().catch(e => console.error('database not ready:', e.message));
  setInterval(() => sweep().catch(e => console.warn('sweep failed:', e.message)), 6 * 3600_000).unref();
  server.listen(config.port, '0.0.0.0', () => console.log(`EasyMate http://localhost:${config.port}`));
  // 새 버전으로 바뀔 때, 나가던 코치 답을 마저 보내고 끝낸다. Render는 30초까지 기다려 준다
  const stop = async () => { await pool?.end().catch(() => {}); process.exit(0); };
  process.on('SIGTERM', () => { server.close(stop); server.closeIdleConnections(); setTimeout(stop, 25_000).unref(); });
}
