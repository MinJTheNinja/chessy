import {Chess} from '../../vendor/chess.js';
import {el, add, h, p, act, icon} from '../ui.js';
import {S} from '../state.js';
import {mini} from '../board.js';
import * as N from '../notes.js';
import {warm} from '../engine.js';
import {mv} from '../tactics.js';
import {caps, host} from '../voice.js';
import {insight, when, spark, won} from '../insight.js';
import {habits, HABIT} from '../habits.js';
import {dots} from './home.js';
import {again, instead} from './review.js';
import * as words from '../words.js';
import {ko, cap, locale} from '../lang.js';

const {weak, mistakes, record, phrase} = N, {THEMES, themeName, josa} = words;
const themeOf = n => N.themeOf?.(n) ?? n.theme, doing = m => words.doing?.(m) || words.say(m);
const {practice} = words;

export function notes(app) {
  warm(); const page = el('div', {className: 'wide notes'}), H = habits(), {title, text, few, shown} = insight();
  if (!S.notes.length && !S.games.length && !shown.length) { add(page, h(1, ko`아직 비어 있는 기록`), p(ko`대국을 두면 결과와 놓친 장면이 여기에 쌓여요. 다른 곳에서 둔 대국이 있다면 그 판부터 이야기해도 좋아요.`), el('button', {type: 'button', className: 'main', textContent: ko`둔 대국 가져오기`, onclick: () => app.go('bring')}), act(ko`한 판 두기`, () => app.go('play'), 'play', 'quiet')); return [page]; }
  add(page, h(1, title), text && p(text));
  if ((caps.coach || host.ask) && !few) { const spot = el('div'), b = act(ko`코치에게 종합 진단 듣기`, async () => { b.remove(); const line = p(ko`기록을 읽고 있어요.`, 'coach-said'); spot.append(el('div', {}, line)); const r = await app.talk.stream(line, {kind: 'diagnose', ...record()}); if (!r.ok && line.isConnected) line.textContent = r.why || ko`지금은 답을 받지 못했어요. 잠시 뒤 다시 해 주세요.`; }, 'talk'); add(page, spot, b); }
  if (H.length) add(page, h(2, ko`내 생각 습관`, 'gap'), p(ko`점 하나가 한 판이에요. 채운 점은 그 습관이 나온 판이고, 오른쪽이 최근이에요.`, 'small'), el('dl', {className: 'dots'}, H.flatMap(x => [el('dt', {textContent: cap(HABIT[x.k].name)}), el('dd', {}, dots(x), el('span', {textContent: ko`${x.of}판 중 ${x.n}판`}))])));
  if (shown.length) add(page, h(2, ko`유형별로 보기`, 'gap'), p(ko`채운 점은 내가 놓친 것, 빈 점은 상대에게 내준 것이에요.`, 'small'), el('dl', {className: 'dots'}, shown.flatMap(w => [el('dt', {textContent: themeName(w.k)}), el('dd', {}, el('span', {className: 'pips', aria: {role: 'img', label: ko`놓친 것 ${w.missed}번, 내준 것 ${w.allowed}번`}}, Array.from({length: Math.min(30, w.n)}, (_, i) => el('i', {className: i < w.missed ? '' : 'o'}))), el('span', {textContent: w.ok + w.no ? ko`퍼즐 ${w.ok + w.no}개 중 ${w.ok}개 정답` : ''}))])));
  let n = 12; const box = el('div', {className: 'boards'}), more = act(ko`더 보기`, () => { n += 24; fill(); }, 'more', 'quiet');
  const fill = () => { box.replaceChildren(...S.notes.slice(0, n).map(x => el('button', {type: 'button', onclick: () => app.go('moment', x)}, mini(x.fen, [x.u], [], x.fen.split(' ')[1] === 'b'), el('b', {textContent: cap(N.moveName(x))}), x.why ? el('q', {textContent: x.why}) : el('span', {textContent: phrase(x).replace(/\.?$/, '.')}), x.got && el('span', {className: 'got', textContent: ko`이해했어요`})))); more.hidden = n >= S.notes.length; };
  if (S.notes.length) { fill(); add(page, h(2, ko`놓친 장면`, 'gap'), box, more); }
  if (S.games.length) add(page, h(2, ko`둔 대국`, 'gap'), gameList(app, S.games));
  add(page, act(ko`다른 곳에서 둔 대국 가져오기`, () => app.go('bring'), 'import', 'quiet'));
  return [page];
}
/* 둔 대국 목록. 누르면 되짚기로 간다 */
export const gameList = (app, L) => el('ul', {className: 'games'}, L.map(g => el('li', {}, el('button', {type: 'button', onclick: () => app.go('review', g)}, el('b', {textContent: won(g)}), el('span', {className: 'foe', textContent: cap(ko`${g.elo ? `Elo ${g.elo} ` : ''}상대`)}), spark(g), el('time', {textContent: cap(when(g.t))}), icon('next')))));

/* 노트 한 장면. 대국 되짚기와 같은 방식으로, 답을 보기 전에 먼저 둬 본다 */
export function moment(app, n) {
  if (!n) return instead(app, 'notes');
  warm(); const {talk} = app, m = new Chess(n.fen).move(mv(n.u)), k = practice(themeOf(n)), g = n.gid && S.games.find(g => g.id === n.gid);
  if (n.u === n.best) { app.board.flip = m.color === 'b'; app.board.play(n.fen, m); talk.head.append(h(1, ko`잘 둔 장면`)); talk.coach(ko`${josa(doing(m), '이', '가')} 가장 좋은 수였어요.`, {speak: false}); if (n.why) talk.put(el('div', {className: 'then'}, el('span', {textContent: ko`그때 이렇게 말했어요`}), el('q', {textContent: n.why}))); talk.about({fen: n.fen, m, scene: 'review', src: n.src, ask: 'question'}); talk.ask(ko`궁금한 점을 물어보세요`); return; }
  talk.head.append(h(1, ko`그때 그 장면`), p([words.srcName(n.src), n.t && n.src !== '가져온 대국' && new Date(n.t).toLocaleDateString(locale(), {month: 'long', day: 'numeric'})].filter(Boolean).join(', '), 'small'));
  again(app, {fen: n.fen, m, note: n, src: n.src, gid: n.gid, ply: n.ply, lead: ko`그때는 ${josa(doing(m), '을', '를')} 골랐어요.`, next: g ? [ko`이 대국 되짚기`, () => app.go('review', g), 'next'] : k ? [ko`${themeName(k)} 퍼즐 풀기`, () => app.go('puzzle', k), 'puzzle'] : [ko`내 체스로`, () => app.go('home'), 'notes', 'quiet']});
}
