import crypto from 'node:crypto';
import {pool, query} from './db.js';

// Render는 Cloudflare 뒤에 있어서 cf-connecting-ip가 실제 접속 주소다
export const address = req => String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const anon = ip => crypto.createHash('sha256').update('easymate' + ip).digest('hex').slice(0, 20);
export const actor = (req, user) => user ? 'u:' + user.id : 'g:' + anon(address(req));

const windows = new Map();
export function burst(key, limit, ms = 60_000) {
  const now = Date.now(), w = windows.get(key);
  if (windows.size > 20_000) for (const [k, v] of windows) if (v.until < now) windows.delete(k);
  if (!w || w.until < now) { windows.set(key, {n: 1, until: now + ms}); return true; }
  return ++w.n <= limit;
}

// 하루 한도. 서버가 다시 켜져도 이어지도록 DB에 센다. DB가 없으면 메모리에 센다.
const memory = new Map();
async function add(bucket) {
  if (!pool) { const k = new Date().toISOString().slice(0, 10) + bucket; memory.set(k, (memory.get(k) || 0) + 1); return memory.get(k); }
  const r = await query(`INSERT INTO easymate_usage (day, bucket, n) VALUES (CURRENT_DATE, $1, 1)
    ON CONFLICT (day, bucket) DO UPDATE SET n = easymate_usage.n + 1 RETURNING n`, [bucket]);
  return r.rows[0].n;
}
export async function spend(kind, who, perActor, total) {
  if (await add(`${kind}:${who}`) > perActor) return 'actor';
  if (await add(`${kind}:all`) > total) return 'total';
  return null;
}
export async function sweep() { if (pool) { await query(`DELETE FROM easymate_usage WHERE day < CURRENT_DATE - 7`); await query('DELETE FROM sessions WHERE expires_at <= NOW()'); } }
