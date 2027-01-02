// 기록을 한눈에 읽는 말과 그림. 첫 화면과 모든 기록 화면이 함께 쓴다.
import {ko, en, locale} from './lang.js';
import {S} from './state.js';
import {weak, dueNotes} from './notes.js';
import {themeName, practice, josa} from './words.js';
import {el} from './ui.js';

/* 언제 있었던 일인지. 오늘, 어제, 지난 화요일, 3월 2일 */
export function when(t) {
  const day = x => new Date(x).setHours(0, 0, 0, 0), ago = Math.round((day(Date.now()) - day(t)) / 864e5), d = new Date(t);
  if (en() && ago >= 8) return d.toLocaleDateString(locale(), {month: 'short', day: 'numeric'});
  return ago < 1 ? ko`오늘` : ago < 2 ? ko`어제` : ago < 8 ? ko`지난 ${d.toLocaleDateString(locale(), {weekday: 'long'})}` : ko`${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/* 가장 눈에 띄는 약점 한 문장. 기록이 적을 때는 약점이 있다고도 없다고도 하지 않는다 */
export function insight() {
  const W = weak(), top = W[0], seen = S.notes.filter(n => n.theme).length, has = seen > 0 && top.w > .3, few = seen < 5, name = themeName(top.k);
  const title = has ? few ? ko`지금까지는 ${josa(name, '이', '가')} 눈에 띄어요` : ko`먼저 채울 곳은 ${josa(name, '이에요', '예요')}` : few ? ko`몇 판 더 두면 약점이 보여요` : ko`한쪽으로 몰린 약점은 없어요`;
  const count = top.missed && top.allowed ? ko`${top.missed}번 놓쳤고, 상대에게 ${top.allowed}번 내줬어요.` : top.missed ? ko`지금까지 ${top.missed}번 놓쳤어요.` : ko`상대에게 ${top.allowed}번 내줬어요.`;
  const text = has ? count + (few ? ko` 아직 장면이 적어서 달라질 수 있어요.` : '') : few ? '' : ko`조금 더 센 상대와 두면 다음에 채울 곳이 보여요.`;
  return {title, text, few, W, drill: has ? practice(top.k) : null, shown: W.filter(w => w.n || w.ok || w.no)};
}

/* 다시 볼 장면. 오늘 차례인 것부터, 그다음은 최근 것 */
export function scenes(max = 6) {
  const due = dueNotes(5), more = S.notes.filter(n => n.theme && n.u !== n.best && !due.includes(n) && !n.done);
  return {due: due.length, list: [...due, ...more].slice(0, max)};
}

/* 한 판의 형세를 작은 그림으로. 가운데 선 위가 내가 유리한 쪽, 빨간 점은 크게 갈린 순간 */
export function spark(g) {
  if (!g.ev?.length) return el('span', {className: 'spark'});
  const n = g.mv.length, up = g.me === 'w' ? 1 : -1, y = v => 20 - Math.max(-17, Math.min(17, (100 / (1 + Math.exp(-.00368 * (v ?? 0) * up)) - 50) * .5)), x = i => Math.min(n, i * 2 + (up > 0 ? 1 : 2)) / n * 120;
  const at = g.ev.map((v, i) => [x(i), y(v)]), pts = [[0, 20], ...at], line = pts.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L');
  const s = el('span', {className: 'spark', aria: {hidden: 'true'}});
  s.innerHTML = `<svg viewBox="0 0 120 40" preserveAspectRatio="none"><path class="area" d="M${line}L${pts.at(-1)[0].toFixed(1)} 20L0 20Z"/><path class="edge" d="M${line}"/></svg>`;
  for (const k of g.keys || []) { const p = at[k >> 1]; if (p) s.append(el('i', {style: `left:${p[0] / 1.2}%;top:${p[1] * 2.5}%`})); }
  return s;
}
export const won = g => ({1: ko`이김`, 0: ko`짐`})[g.score] || ko`비김`;
