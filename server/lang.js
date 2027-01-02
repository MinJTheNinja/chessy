// 요청마다 쓰는 말. 주소의 ?lang=, 전에 고른 말(lang 쿠키), 기본인 영어 순서로 정한다
import {AsyncLocalStorage} from 'node:async_hooks';
import {LANGS, use} from '../public/js/lang.js';

const room = new AsyncLocalStorage(); use(() => room.getStore() || 'en');
export const speakIn = (lang, f) => room.run(lang, f);
export function tongueOf(req, res) {
  const asked = new URLSearchParams(req.url.split('?')[1] || '').get('lang'), kept = req.headers.cookie?.match(/(?:^|;\s*)lang=(\w+)/)?.[1];
  if (!LANGS.includes(asked)) return LANGS.includes(kept) ? kept : 'en';
  // 링크로 처음 온 사람은 다음 화면에서도 그 말을 쓴다. 스스로 고른 말은 바꾸지 않는다
  if (!LANGS.includes(kept) && asked !== 'en' && !/\.\w+(\?|$)/.test(req.url)) res.setHeader('set-cookie', `lang=${asked}; Path=/; Max-Age=31536000; SameSite=Lax`);
  return asked;
}
