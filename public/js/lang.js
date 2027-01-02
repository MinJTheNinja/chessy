// 화면과 서버가 쓰는 말. 기본은 영어이고 한국어를 고를 수 있다.
// 코드에는 한국어 문장을 ko`...`로 적고, 영어는 en.js(명경기는 en-archive.js)에서 같은 한국어 문장으로 찾는다.
//   en.js에서 {0}은 첫 번째로 끼워 넣는 값, {0^}는 첫 글자를 대문자로, {0_}는 소문자로, {0|game|games}는 수에 맞는 꼴
import EN from './en.js';

export const LANGS = ['en', 'ko'], page = typeof document !== 'undefined' && document.documentElement?.lang;
let now = () => LANGS.includes(page) ? page : 'en';
/* 서버는 요청마다, 시험은 통째로 말을 정한다 */
export function use(x) { now = typeof x === 'function' ? x : () => x; }
export const lang = () => now(), en = () => now() === 'en', locale = () => en() ? 'en-US' : 'ko-KR';
export const learn = more => Object.assign(EN, more);

const cap = s => String(s).replace(/[a-z]/i, c => c.toUpperCase()), low = s => String(s).replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase());
export const key = s => s.reduce((a, x, i) => a + `{${i - 1}}` + x);
export function ko(s, ...v) {
  const e = en() ? EN[key(s)] : undefined;
  if (e === undefined) return s.reduce((a, x, i) => a + v[i - 1] + x);
  return e.replace(/\{(\d)([\^_]?)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i, how, one, many) => one !== undefined ? (+v[i] === 1 ? one : many) : how === '^' ? cap(v[i]) : how === '_' ? low(v[i]) : v[i]);
}
export {cap};
/* 모듈이 켜질 때 한 번 만드는 표. 화면은 말이 하나라 바로 만들고, 서버는 읽을 때의 말로 된 표를 준다 */
export function each(make) {
  if (page) return make();
  const made = {}, get = l => { if (!made[l]) { const was = now; now = () => l; try { made[l] = make(); } finally { now = was; } } return made[l]; };
  return new Proxy(get('ko'), {get: (_, k) => get(lang())[k]});
}
/* 말을 바꾸고 같은 화면을 다시 연다 */
export function change(to) {
  document.cookie = `lang=${to}; Path=/; Max-Age=31536000; SameSite=Lax`;
  const u = new URL(location.href); u.searchParams.delete('lang'); if (u.href === location.href) location.reload(); else location.replace(u);
}
