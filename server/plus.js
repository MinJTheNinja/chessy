// 유료 회원(이용권). 결제가 붙으면, 결제 회사에 서버가 직접 확인한 주문만 grant로 넘긴다. 화면이 보낸 "결제했어요"는 믿지 않는다
import {config} from './config.js';
import {pool, query} from './db.js';

/* 지금 유료인지. 저장소에 잠깐 연결되지 않으면 무료로 본다 */
export async function isPlus(user) {
  if (!user) return false;
  if (user.google_sub && config.staffEmails.includes(String(user.email).toLowerCase())) return true; // Google이 주인을 확인해 준 팀 계정만
  if (!pool) return false;
  try { return (await query('SELECT 1 FROM easymate_orders WHERE user_id = $1 AND refunded_at IS NULL AND starts_at <= NOW() AND ends_at > NOW() LIMIT 1', [user.id])).rowCount > 0; } catch { return false; }
}
/* 주문 하나로 이용권을 한 번만 준다. 같은 결제 알림이 여러 번 와도 늘어나지 않고, 남은 기간이 있으면 그 뒤에 잇는다. 새로 줬으면 true */
export async function grant({order, user, days, source = 'manual'}) {
  if (!order || !user || !Number.isInteger(days) || days < 1 || days > 400) throw new Error('order');
  const c = await pool.connect();
  try {
    await c.query('BEGIN'); await c.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [user]); // 한 사람의 주문은 차례로 처리한다
    const r = await c.query(`INSERT INTO easymate_orders (id, user_id, source, starts_at, ends_at)
      SELECT $1, $2, $3, s, s + $4 * INTERVAL '1 day' FROM (SELECT GREATEST(NOW(), (SELECT MAX(ends_at) FROM easymate_orders WHERE user_id = $2 AND refunded_at IS NULL)) AS s) t
      ON CONFLICT (id) DO NOTHING`, [String(order), user, source, days]);
    await c.query('COMMIT'); return r.rowCount > 0;
  } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
}
/* 환불한 주문의 기간은 바로 끝난다 */
export const refund = async order => (await query('UPDATE easymate_orders SET refunded_at = NOW() WHERE id = $1 AND refunded_at IS NULL', [String(order)])).rowCount > 0;
