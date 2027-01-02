import crypto from 'node:crypto';
import net from 'node:net';
import {config} from './config.js';
import {pool, query} from './db.js';

// IPv6는 한 집이나 한 기기가 /64를 통째로 받으므로 앞 네 묶음까지만 본다. 뒤만 바꿔서 한도를 피하지 못한다
export function network(ip) {
  const v4 = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i); if (v4) return v4[1];
  if (!net.isIPv6(ip)) return ip;
  const [head, tail] = ip.split('%')[0].toLowerCase().split('::'), a = head ? head.split(':') : [], b = tail ? tail.split(':') : [];
  const full = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length - (/\./.test(tail) ? 1 : 0))).fill('0'), ...b];
  return full.slice(0, 4).map(x => parseInt(x, 16).toString(16)).join(':') + '::/64';
}
// Render는 Cloudflare 뒤에 있어서 cf-connecting-ip가 실제 접속 주소다
export const address = req => network(String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim());
const anon = ip => crypto.createHash('sha256').update('easymate' + ip).digest('hex').slice(0, 20);
export const place = req => anon(address(req)); // 주소는 그대로 저장하지 않는다
/* 회원의 몫은 계정 번호가 아니라 메일 주소로 센다. 탈퇴하고 다시 가입하거나 a+1@, a+2@로 여러 번 가입해도 하루 몫은 하나다 */
export function mailbox(email) {
  let [name, host = ''] = String(email || '').trim().toLowerCase().split('@'); name = name.split('+')[0]; if (host === 'googlemail.com') host = 'gmail.com'; if (host === 'gmail.com') name = name.replace(/\./g, '');
  return anon(name + '@' + host);
}
export const actor = (req, user) => user ? 'u:' + mailbox(user.email) : 'g:' + place(req);

const windows = new Map(); let swept = 0;
export function burst(key, limit, ms = 60_000) {
  const now = Date.now(), w = windows.get(key);
  if (windows.size > 20_000 && now - swept > 5000 && (swept = now)) for (const [k, v] of windows) if (v.until < now) windows.delete(k);
  if (!w || w.until < now) { windows.set(key, {n: 1, until: now + ms}); return true; }
  return ++w.n <= limit;
}

// 하루 한도. 서버가 다시 켜져도 이어지도록 DB에 센다. DB가 없거나 잠깐 끊기면 메모리에 센다.
const memory = new Map();
function remember(bucket) {
  const day = new Date().toISOString().slice(0, 10); if (memory.size > 20_000) for (const k of memory.keys()) if (!k.startsWith(day)) memory.delete(k);
  const k = day + bucket; memory.set(k, (memory.get(k) || 0) + 1); return memory.get(k);
}
async function add(bucket) {
  if (!pool) return remember(bucket);
  try {
    const r = await query(`INSERT INTO easymate_usage (day, bucket, n) VALUES (CURRENT_DATE, $1, 1)
      ON CONFLICT (day, bucket) DO UPDATE SET n = easymate_usage.n + 1 RETURNING n`, [bucket]);
    return r.rows[0].n;
  } catch (e) { console.warn('usage counted in memory:', e.message); return remember(bucket); }
}
/* 세지 않고 지금까지 센 수만 본다 */
async function used(bucket) {
  const m = memory.get(new Date().toISOString().slice(0, 10) + bucket) || 0; if (!pool) return m;
  try { return m + ((await query('SELECT n FROM easymate_usage WHERE day = CURRENT_DATE AND bucket = $1', [bucket])).rows[0]?.n || 0); } catch { return m; }
}
/* 틀린 로그인만 하루 단위로 센다. 서버를 다시 켜도 이어진다. 맞는 비밀번호는 세지 않는다 */
const wrong = (req, email) => [[`login:${mailbox(email)}:${place(req)}`, 20], ['login:at:' + place(req), 200], ['login:to:' + mailbox(email), 300]];
export async function loginOpen(req, email) { for (const [b, most] of wrong(req, email)) if (await used(b) >= most) return false; return true; }
export async function loginFailed(req, email) { for (const [b] of wrong(req, email)) await add(b); }
// caps: [[이름, 한도, 넘었을 때의 까닭], ...]. 앞에서 걸리면 뒤는 세지 않는다. left는 첫 한도가 몇 번 남았는지 받는다
export async function spend(kind, caps, left) {
  for (const [i, [bucket, limit, why]] of caps.entries()) { const n = await add(`${kind}:${bucket}`); if (n > limit) return why; if (!i) left?.(limit - n); }
  return null;
}
/* AI에 연결하지 못해 한 글자도 받지 못했으면 그 사람의 몫은 돌려준다 */
export async function giveBack(kind, bucket) {
  const b = `${kind}:${bucket}`, k = new Date().toISOString().slice(0, 10) + b; if (memory.get(k)) memory.set(k, memory.get(k) - 1);
  else if (pool) await query('UPDATE easymate_usage SET n = GREATEST(n - 1, 0) WHERE day = CURRENT_DATE AND bucket = $1', [b]).catch(() => {});
}
/* 코치 한 번의 몫. 가입에 이메일 확인이 없어서, 갓 만든 비밀번호 계정과 손님은
   한 사람, 한 주소, 전체의 일부로 나누어 막는다. 누가 계정을 많이 만들어도 기존 회원의 코치는 멈추지 않는다 */
const DAY = 864e5;
export const isNew = user => !user.google_sub && user.auth_provider !== 'google' && Date.now() - new Date(user.created_at) < DAY;
export function coachCaps(req, user, plus) {
  const who = actor(req, user), all = ['all', config.coachTotal, 'total'];
  if (plus) return [[who, config.coachPerPlus, 'plus'], ['plus', config.plusTotal, 'total']];
  if (user && !isNew(user)) return [[who, config.coachPerUser, 'actor'], all];
  return [[who, user ? config.coachPerUser : config.coachPerGuest, 'actor'], ['at:' + place(req), config.coachPerPlace, 'place'], ['new', Math.floor(config.coachTotal * .7), 'total'], all];
}
export async function sweep() { if (pool) { await query(`DELETE FROM easymate_usage WHERE day < CURRENT_DATE - 7`); await query('DELETE FROM easymate_codes WHERE expires_at < NOW()'); await query('DELETE FROM sessions WHERE expires_at <= NOW()'); } }
