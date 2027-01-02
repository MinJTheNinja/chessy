// 유료 회원. 결제가 붙으면 결제 알림이 grant를 부른다. 지금은 팀 계정만 유료처럼 쓸 수 있다
import {config} from './config.js';
import {pool, query} from './db.js';

/* 언제까지 유료인지. 저장소에 잠깐 연결되지 않으면 무료로 본다 */
export async function isPlus(user) {
  if (!user) return false;
  if (user.google_sub && config.staffEmails.includes(String(user.email).toLowerCase())) return true; // Google이 주인을 확인해 준 팀 계정만
  if (!pool) return false;
  try { return (await query('SELECT 1 FROM easymate_plus WHERE user_id = $1 AND until > NOW()', [user.id])).rowCount > 0; } catch { return false; }
}
export const grant = (id, until, source = 'manual') => query(`INSERT INTO easymate_plus (user_id, until, source) VALUES ($1, $2, $3)
  ON CONFLICT (user_id) DO UPDATE SET until = GREATEST(easymate_plus.until, EXCLUDED.until), source = EXCLUDED.source, updated_at = NOW()`, [id, until, source]);
