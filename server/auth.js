// 기존 사이트의 회원, 비밀번호 형식(pbkdf2), 세션 쿠키를 그대로 쓴다. 로그인해 둔 회원은 로그인이 유지된다.
import crypto from 'node:crypto';
import {promisify} from 'node:util';
import {config} from './config.js';
import {query} from './db.js';
import {mailReady, sendCode} from './mail.js';
import {ko} from '../public/js/lang.js';

const pbkdf2 = promisify(crypto.pbkdf2);
const TTL = 30 * 24 * 3600 * 1000, COOKIE = 'lc_session', DEVICES = 8;
const sha = v => crypto.createHash('sha256').update(String(v)).digest('hex');

export async function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return `${salt}:${(await pbkdf2(password, salt, 120000, 32, 'sha256')).toString('hex')}`;
}
export async function verifyPassword(password, stored) {
  const [salt, hex] = String(stored || '').split(':');
  const known = Boolean(salt) && /^[a-f0-9]{64}$/i.test(hex || '');
  const actual = await pbkdf2(password, known ? salt : 'none', 120000, 32, 'sha256'); // 없는 계정도 같은 시간이 걸리게 한다
  return known && crypto.timingSafeEqual(Buffer.from(hex, 'hex'), actual);
}

const readCookie = req => (req.headers.cookie || '').split(';').map(s => s.trim().split('=')).find(([k]) => k === COOKIE)?.[1] || '';
export function cookie(token, req, clear) {
  const secure = config.production || req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `${COOKIE}=${token}; Path=/; Max-Age=${clear ? 0 : TTL / 1000}; HttpOnly; SameSite=Lax${secure}`;
}
export async function currentUser(req) {
  const token = readCookie(req);
  if (!token || !config.databaseUrl) return null;
  const r = await query('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > NOW()', [sha(token)]);
  return r.rows[0] || null;
}
// 비밀번호를 확인하는 사이에 그 비밀번호가 무효가 됐으면 세션을 열지 않는다
export async function openSession(user) {
  const token = crypto.randomBytes(24).toString('hex');
  const r = await query('INSERT INTO sessions (token_hash, user_id, expires_at) SELECT $1, id, $3 FROM users WHERE id = $2 AND password_hash IS NOT DISTINCT FROM $4', [sha(token), user.id, new Date(Date.now() + TTL), user.password_hash]);
  if (!r.rowCount) throw new AuthError(401, ko`로그인하지 못했어요. 다시 시도해 주세요.`);
  await query('DELETE FROM sessions WHERE user_id = $1 AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2)', [user.id, DEVICES]); // 오래된 로그인부터 닫는다. 계정 하나를 여럿이 나눠 쓰는 것도 막는다
  return token;
}
export const closeSession = req => query('DELETE FROM sessions WHERE token_hash = $1', [sha(readCookie(req))]);
export const closeAll = id => query('DELETE FROM sessions WHERE user_id = $1', [id]);
export const publicUser = u => u && {name: u.display_name, email: u.email, google: u.auth_provider === 'google', elo: Number(u.profile?.easyElo) || null};

const byEmail = async email => (await query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email])).rows[0];
async function insert({email, name, hash = '', provider = 'password', sub = null, picture = ''}) {
  // profile은 기존 사이트가 기대하는 기본값을 채워, 옛 버전으로 되돌려도 계정이 열리게 한다
  const profile = {displayNameSource: provider === 'google' ? 'google' : 'user', languagePair: 'English to Korean', mannerTemperature: 42.8, streak: 0, lastStreakAt: '', easyElo: 1000, weeklyEasyElo: 1000, leagueBadges: [], avatarUrl: picture, age14: new Date().toISOString().slice(0, 10), role: config.staffEmails.includes(email) ? 'staff' : 'player'};
  const r = await query(`INSERT INTO users (id, email, password_hash, display_name, auth_provider, google_sub, profile)
    VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING RETURNING *`, ['user_' + crypto.randomBytes(8).toString('hex'), email, hash, name, provider, sub, profile]);
  return r.rows[0];
}

export class AuthError extends Error { constructor(status, message, ask) { super(message); this.status = status; this.ask = ask; } }
// 가장 먼저 넣어 보는 비밀번호들: 흔한 낱말에 숫자만 붙인 것, 한 글자 되풀이, 차례대로 이은 숫자와 자판, 내 이메일
const EASY = /^(?:password|passw0rd|qwerty(?:uiop)?|asdf(?:ghjkl)?|abcd?(?:efgh?)?|iloveyou|admin|welcome|letmein|chess|easymate|monkey|dragon|football|baseball)?[\d!@#.]{0,6}$|^(.)\1+$|^(?:0?123456789?0?|9?87654321?0?|1q2w3e4r(?:5t)?|qwer1234|asdf1234|1234qwer|q1w2e3r4|zxcvbnm\d{0,4}|sunshine|princess|computer|trustno1)$/i;
const weak = (p, email) => EASY.test(p) || [email, email.split('@')[0]].includes(p.toLowerCase());
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/* 만 14세부터 가입한다(개인정보 보호법 제22조의2). 태어난 해와 달은 여기서 확인만 하고 저장하지 않는다.
   날은 묻지 않으므로 생일이 있는 달이 지나야 된다. ask는 화면이 무엇을 보여 줄지 알려 준다 */
const AGE = 14;
export function oldEnough(birth, now = new Date()) {
  const [, y, m] = /^(\d{4})-(\d{2})$/.exec(String(birth ?? '')) || [], at = now.getUTCFullYear() * 12 + now.getUTCMonth(), born = y * 12 + (m - 1);
  if (!y || m < 1 || m > 12 || born > at || at - born > 120 * 12) throw new AuthError(400, ko`태어난 해와 달을 골라 주세요. 칸이 보이지 않으면 화면을 새로고침해 주세요.`, 'birth');
  if (at - born <= AGE * 12) throw new AuthError(403, ko`만 14세부터 가입할 수 있어요.`, 'young');
}
/* 이메일 가입은 두 번에 나눈다. code 없이 오면 여섯 자리를 메일로 보내고, 맞는 code와 함께 오면 계정을 만든다.
   may(email)은 하루에 보낼 수 있는 메일이 남았는지 확인하고, 남지 않았으면 까닭을 던진다 */
export async function signup({email, password, name, code, birth}, may) {
  if (!mailReady()) throw new AuthError(503, ko`지금은 이메일로 가입할 수 없어요. Google로 시작해 주세요.`);
  oldEnough(birth);
  email = String(email || '').trim().toLowerCase(); password = String(password || ''); name = String(name || '').trim().slice(0, 40);
  if (!EMAIL.test(email) || email.length > 200) throw new AuthError(400, ko`이메일 주소를 확인해 주세요.`);
  if (password.length < 8 || password.length > 200) throw new AuthError(400, ko`비밀번호는 8자 이상으로 정해 주세요.`);
  if (weak(password, email)) throw new AuthError(400, ko`너무 쉬운 비밀번호예요. 다른 비밀번호로 정해 주세요.`);
  if (code === undefined) {
    if (await byEmail(email)) throw new AuthError(409, ko`이미 가입한 이메일이에요. 로그인해 주세요.`);
    await mailCode(email, may); return null;
  }
  await checkCode(email, code);
  const user = await insert({email, name: name || email.split('@')[0].slice(0, 40), hash: await hashPassword(password)});
  if (!user) throw new AuthError(409, ko`이미 가입한 이메일이에요. 로그인해 주세요.`);
  return user;
}
const MINUTES = 10, TRIES = 5, codeHash = (email, code) => sha(`${email}:${code}`);
async function mailCode(email, may) {
  const wait = (await query(`SELECT CEIL(EXTRACT(EPOCH FROM sent_at + INTERVAL '1 minute' - NOW()))::int AS s FROM easymate_codes WHERE email = $1`, [email])).rows[0]?.s;
  if (wait > 0) throw new AuthError(429, ko`방금 코드를 보냈어요. ${wait}초 뒤에 다시 보낼 수 있어요.`);
  await may?.(email);
  const code = String(crypto.randomInt(1e6)).padStart(6, '0');
  // 같은 순간에 두 번 눌러도 한 통만 나간다
  const r = await query(`INSERT INTO easymate_codes (email, code_hash, expires_at) VALUES ($1, $2, NOW() + $3 * INTERVAL '1 minute')
    ON CONFLICT (email) DO UPDATE SET code_hash = $2, tries = 0, sent_at = NOW(), expires_at = EXCLUDED.expires_at WHERE easymate_codes.sent_at < NOW() - INTERVAL '1 minute' RETURNING email`, [email, codeHash(email, code), MINUTES]);
  if (!r.rowCount) return;
  try { await sendCode(email, code); } catch (e) {
    console.error('mail failed:', e.code || e.name, e.responseCode || ''); await query('DELETE FROM easymate_codes WHERE email = $1', [email]);
    throw new AuthError(502, ko`메일을 보내지 못했어요. 이메일 주소를 확인하고 잠시 뒤 다시 해 주세요.`);
  }
}
async function checkCode(email, code) {
  // 맞는지 보기 전에 시도한 수부터 센다. 한꺼번에 여러 번 보내도 다섯 번을 넘기지 못한다
  const row = (await query('UPDATE easymate_codes SET tries = tries + 1 WHERE email = $1 AND expires_at > NOW() AND tries < $2 RETURNING code_hash, tries', [email, TRIES])).rows[0];
  if (!row) throw new AuthError(400, ko`코드가 만료됐거나 여러 번 틀렸어요. 코드를 다시 받아 주세요.`);
  if (!crypto.timingSafeEqual(Buffer.from(row.code_hash), Buffer.from(codeHash(email, String(code).replace(/\D/g, ''))))) throw new AuthError(400, row.tries < TRIES ? ko`코드가 맞지 않아요. ${TRIES - row.tries}번 더 넣을 수 있어요.` : ko`코드가 맞지 않아요. 코드를 다시 받아 주세요.`);
  if (!(await query('DELETE FROM easymate_codes WHERE email = $1 AND code_hash = $2', [email, row.code_hash])).rowCount) throw new AuthError(400, ko`이미 쓴 코드예요. 코드를 다시 받아 주세요.`);
}
export async function login({email, password}) {
  const user = await byEmail(String(email || '').trim());
  if (!await verifyPassword(String(password || '').slice(0, 200), user?.password_hash) || !user) throw new AuthError(401, ko`이메일이나 비밀번호가 맞지 않아요.`);
  return user;
}

let keys, keysAt = 0;
async function googleKeys() {
  if (!keys || Date.now() - keysAt > 3600_000) {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/certs', {signal: AbortSignal.timeout(8000)});
    if (!r.ok) throw new Error('google certs ' + r.status);
    keys = (await r.json()).keys; keysAt = Date.now();
  }
  return keys;
}
export async function verifyGoogle(credential, keySet) {
  const bad = () => new AuthError(401, ko`Google 로그인을 확인하지 못했어요. 다시 시도해 주세요.`);
  const [h, p, s, extra] = String(credential || '').split('.');
  if (!h || !p || !s || extra !== undefined || !config.googleClientId) throw bad();
  let head, body;
  try { [head, body] = [h, p].map(x => JSON.parse(Buffer.from(x, 'base64url').toString())); } catch { throw bad(); }
  const key = (keySet || await googleKeys()).find(k => k.kid === head.kid);
  if (head.alg !== 'RS256' || !key) throw bad();
  if (!crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), crypto.createPublicKey({key, format: 'jwk'}), Buffer.from(s, 'base64url'))) throw bad();
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(body.iss) || body.aud !== config.googleClientId || !(body.exp * 1000 > Date.now()) || !body.email || body.email_verified !== true) throw bad();
  return {email: String(body.email).toLowerCase(), name: String(body.name || body.email.split('@')[0]).slice(0, 40), sub: String(body.sub), picture: String(body.picture || '')};
}
/* 인증코드가 생기기 전(2026년 12월)에 가입한 비밀번호 계정은 이메일 주인이 만든 것인지 알 수 없다.
   이메일 주인이 Google로 처음 들어오면 전에 정한 비밀번호와 열려 있던 로그인을 모두 무효로 한다.
   password_hash는 NOT NULL이라 옛 사이트의 Google 회원과 똑같이 빈 문자열로 둔다. 학습 기록은 그대로 남는다 */
export async function google({credential, birth}, keySet) {
  const g = await verifyGoogle(credential, keySet), known = (await query('SELECT * FROM users WHERE google_sub = $1', [g.sub])).rows[0] || await byEmail(g.email);
  if (!known) oldEnough(birth); // 처음 온 사람만 묻는다
  const user = known || await insert({...g, provider: 'google'}) || await byEmail(g.email);
  if (user.google_sub === g.sub) return user;
  if (user.google_sub) throw new AuthError(409, ko`이 이메일은 다른 Google 계정과 연결돼 있어요. 처음 연결한 Google 계정으로 로그인해 주세요.`);
  const r = await query(`WITH u AS (UPDATE users SET google_sub = $2, password_hash = '', auth_provider = 'google', updated_at = NOW()
      WHERE id = $1 AND COALESCE(google_sub, '') = '' RETURNING *), s AS (DELETE FROM sessions WHERE user_id IN (SELECT id FROM u))
    SELECT * FROM u`, [user.id, g.sub]);
  if (!r.rows[0]) return google({credential, birth}, keySet); // 같은 순간에 다른 창에서 먼저 연결했다
  return Object.assign(r.rows[0], {linked: Boolean(user.password_hash)});
}
export const remove = id => query('DELETE FROM users WHERE id = $1', [id]);

/* 학습 기록: 한 회원에 한 줄. rev가 맞을 때만 덮어써서 두 기기의 기록이 서로 지우지 않는다 */
export async function loadProgress(id) {
  const r = await query('SELECT data, rev FROM easymate_progress WHERE user_id = $1', [id]);
  return r.rows[0] || {data: null, rev: 0};
}
export async function saveProgress(id, data, rev) {
  const r = rev ? await query('UPDATE easymate_progress SET data = $2, rev = rev + 1, updated_at = NOW() WHERE user_id = $1 AND rev = $3 RETURNING rev', [id, data, rev])
    : await query('INSERT INTO easymate_progress (user_id, data) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING rev', [id, data]);
  return r.rows[0]?.rev || null;
}
