// 소스에서 ko`...` 문장을 모두 찾아 사전에서 찾는 꼴("{0}은")로 돌려준다
import fs from 'node:fs';
import {key} from '../public/js/lang.js';

export function keysOf(src) {
  const out = [];
  const tick = i => { const parts = ['']; for (;;) { const c = src[i]; if (c === undefined) throw new Error('unclosed'); if (c === '\\') { parts[parts.length - 1] += src.slice(i, i + 2); i += 2; } else if (c === '`') return [i + 1, parts]; else if (c === '$' && src[i + 1] === '{') { i = code(i + 2); parts.push(''); } else { parts[parts.length - 1] += c; i++; } } };
  const code = (i, top) => {
    let deep = 0, prev = '('; while (i < src.length) {
      const c = src[i];
      if (c === '/' && src[i + 1] === '/') { const n = src.indexOf('\n', i); if (n < 0) return src.length; i = n; continue; }
      if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 2; continue; }
      if (c === '/' && !/[\w)\]]/.test(prev)) { let k = i + 1, set = false; for (; src[k] !== '/' || set; k++) { if (src[k] === '\\') k++; else if (src[k] === '[') set = true; else if (src[k] === ']') set = false; } i = k + 1; prev = ')'; continue; }
      if (c === "'" || c === '"') { let k = i + 1; while (src[k] !== c) k += src[k] === '\\' ? 2 : 1; i = k + 1; prev = ')'; continue; }
      if (c === '`') { const ours = /(^|[^\w$.])ko$/.test(src.slice(Math.max(0, i - 3), i)), [e, p] = tick(i + 1); if (ours) out.push(key(p.map(x => x.replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1')))); i = e; prev = ')'; continue; }
      if (c === '{') deep++; else if (c === '}' && !deep-- && !top) return i + 1;
      if (/\S/.test(c)) prev = c; i++;
    }
    return i;
  };
  code(0, true); return out;
}
const at = d => new URL('../' + d + '/', import.meta.url), SKIP = /^(en|en-archive|en-faq|moves-en|puzzles|lang)\.js$/;
/* [파일, 문장] 목록 */
export const allKeys = () => ['public/js', 'public/js/views', 'server'].flatMap(d => fs.readdirSync(at(d)).filter(f => f.endsWith('.js') && !(d !== 'server' && SKIP.test(f))).flatMap(f => keysOf(fs.readFileSync(new URL(f, at(d)), 'utf8')).map(k => [`${d}/${f}`, k])));
