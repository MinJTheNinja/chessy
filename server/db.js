import fs from 'node:fs';
import pg from 'pg';
import {config} from './config.js';
import {ko} from '../public/js/lang.js';

function ssl(url) {
  const mode = new URL(url).searchParams.get('sslmode') || config.pgSslMode;
  if (mode === 'disable') return false;
  if (config.pgSslRootCert) return {ca: fs.readFileSync(config.pgSslRootCert, 'utf8'), rejectUnauthorized: true};
  return mode || /(^|\.)supabase\.(com|co)$/i.test(new URL(url).hostname) ? {rejectUnauthorized: false} : false; // 기존 사이트와 같은 규칙
}
// pg는 URL의 sslmode를 ssl 옵션보다 먼저 따르므로 떼어 낸다
function withoutSslMode(url) { const u = new URL(url); u.searchParams.delete('sslmode'); return u.toString(); }

export const pool = config.databaseUrl ? new pg.Pool({
  connectionString: withoutSslMode(config.databaseUrl), ssl: ssl(config.databaseUrl), max: config.pgPoolMax,
  connectionTimeoutMillis: 10000, statement_timeout: 8000, idle_in_transaction_session_timeout: 10000,
}) : null;
pool?.on('error', e => console.warn('PostgreSQL idle connection failed:', e.message));

// users, sessions는 기존 사이트의 표와 같다. 이미 있으면 건드리지 않는다.
// easymate_* 표만 새로 생긴다. 기존 표와 자료를 고치거나 지우는 문장은 없다.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL, password_hash TEXT NOT NULL DEFAULT '', display_name TEXT NOT NULL,
  auth_provider TEXT NOT NULL DEFAULT 'password', google_sub TEXT, profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users ((LOWER(email)));
CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_unique ON users (google_sub) WHERE google_sub IS NOT NULL AND google_sub <> '';
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), expires_at TIMESTAMPTZ NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions (expires_at);
CREATE TABLE IF NOT EXISTS easymate_progress (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data JSONB NOT NULL, rev INTEGER NOT NULL DEFAULT 1, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE IF NOT EXISTS easymate_usage (
  day DATE NOT NULL, bucket TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, bucket));
CREATE TABLE IF NOT EXISTS easymate_codes (
  email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), expires_at TIMESTAMPTZ NOT NULL);
CREATE TABLE IF NOT EXISTS easymate_orders (
  id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE SET NULL, source TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL, ends_at TIMESTAMPTZ NOT NULL, refunded_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE INDEX IF NOT EXISTS easymate_orders_user ON easymate_orders (user_id);
CREATE TABLE IF NOT EXISTS easymate_classics (
  key TEXT PRIMARY KEY, text TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());`;

let ready;
export function prepare() {
  if (!pool) return Promise.resolve();
  return ready ??= pool.query(SCHEMA).catch(e => { ready = null; throw e; });
}
/* DB가 끊기면 몇 초 동안은 기다리지 않고 바로 실패로 답한다. 그동안에도 대국, 퍼즐, 코치는 돌아간다 */
export class DbDown extends Error { constructor(cause) { super('database unavailable: ' + (cause?.message || 'waiting')); this.status = 503; this.say = ko`기록 저장소에 잠깐 연결되지 않아요. 잠시 뒤 다시 해 주세요.`; } }
const lost = e => !e.code || !/^[0-9A-Z]{5}$/.test(e.code) || /^(08|57P|53300)/.test(e.code) || e.code === 'EPIPE';
let downUntil = 0;
export async function query(text, values) {
  if (Date.now() < downUntil) throw new DbDown();
  try { await prepare(); return await pool.query(text, values); }
  catch (e) { if (!lost(e)) throw e; downUntil = Date.now() + 3000; throw new DbDown(e); }
}
// 'none' DB 없이 돌리는 중, 'ok', 'down'
export async function status() {
  if (!pool) return 'none'; let t;
  try { await Promise.race([query('SELECT 1'), new Promise((_, no) => { t = setTimeout(() => no(new Error('slow')), 2000); })]); return 'ok'; } catch { return 'down'; } finally { clearTimeout(t); }
}
