// 기존 사이트의 회원, 비밀번호 형식(pbkdf2), 세션 쿠키를 그대로 쓴다. 로그인해 둔 회원은 로그인이 유지된다.
import crypto from 'node:crypto';
import {promisify} from 'node:util';
import {config} from './config.js';
import {query} from './db.js';

const pbkdf2 = promisify(crypto.pbkdf2);
const TTL = 30 * 24 * 3600 * 1000, COOKIE = 'lc_session';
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
export async function openSession(userId) {
  const token = crypto.randomBytes(24).toString('hex');
  await query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [sha(token), userId, new Date(Date.now() + TTL)]);
  return token;
}
export const closeSession = req => query('DELETE FROM sessions WHERE token_hash = $1', [sha(readCookie(req))]);
export const publicUser = u => u && {name: u.display_name, email: u.email, google: u.auth_provider === 'google', elo: Number(u.profile?.easyElo) || null};

const byEmail = async email => (await query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email])).rows[0];
async function insert({email, name, hash = '', provider = 'password', sub = null, picture = ''}) {
  // profile은 기존 사이트가 기대하는 기본값을 채워, 옛 버전으로 되돌려도 계정이 열리게 한다
  const profile = {displayNameSource: provider === 'google' ? 'google' : 'user', languagePair: 'English to Korean', mannerTemperature: 42.8, streak: 0, lastStreakAt: '', easyElo: 1000, weeklyEasyElo: 1000, leagueBadges: [], avatarUrl: picture, role: config.staffEmails.includes(email) ? 'staff' : 'player'};
  const r = await query(`INSERT INTO users (id, email, password_hash, display_name, auth_provider, google_sub, profile)
    VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING RETURNING *`, ['user_' + crypto.randomBytes(8).toString('hex'), email, hash, name, provider, sub, profile]);
  return r.rows[0];
}

export class AuthError extends Error { constructor(status, message) { super(message); this.status = status; } }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export async function signup({email, password, name}) {
  email = String(email || '').trim().toLowerCase(); password = String(password || ''); name = String(name || '').trim().slice(0, 40);
  if (!EMAIL.test(email) || email.length > 200) throw new AuthError(400, '이메일 주소를 확인해 주세요.');
  if (password.length < 8 || password.length > 200) throw new AuthError(400, '비밀번호는 8자 이상으로 정해 주세요.');
  const user = await insert({email, name: name || email.split('@')[0].slice(0, 40), hash: await hashPassword(password)});
  if (!user) throw new AuthError(409, '이미 가입한 이메일이에요. 로그인해 주세요.');
  return user;
}
export async function login({email, password}) {
  const user = await byEmail(String(email || '').trim());
  if (!await verifyPassword(String(password || '').slice(0, 200), user?.password_hash) || !user) throw new AuthError(401, '이메일이나 비밀번호가 맞지 않아요.');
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
  const bad = () => new AuthError(401, 'Google 로그인을 확인하지 못했어요. 다시 시도해 주세요.');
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
export async function google({credential}) {
  const g = await verifyGoogle(credential);
  const user = await byEmail(g.email) || await insert({...g, provider: 'google'}) || await byEmail(g.email);
  if (!user.google_sub) await query('UPDATE users SET google_sub = $2, updated_at = NOW() WHERE id = $1', [user.id, g.sub]).catch(e => { if (e.code !== '23505') throw e; });
  return user;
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
