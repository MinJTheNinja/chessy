import {Chess} from '../../vendor/chess.js';
import {el, add, h, p, act, icon, choice} from '../ui.js';
import {S} from '../state.js';
import {mini} from '../board.js';
import * as N from '../notes.js';

import {analyse, facts, warm} from '../engine.js';
import {mv} from '../tactics.js';
import {caps, host} from '../voice.js';
import {PGN} from '../story.js';
import {again, instead} from './review.js';
import * as words from '../words.js';

const {weak, mistakes, habit, record, note, phrase, setElo} = N, {THEMES, themeName, josa} = words;
const themeOf = n => N.themeOf?.(n) ?? n.theme, doing = m => words.doing?.(m) || words.say(m);
const practice = k => words.practice ? words.practice(k) : k && k !== 'plan' ? k : null, due = () => N.dueNotes ? N.dueNotes() : mistakes();

/* 가져온 대국 분석: 모든 국면을 가볍게 한 번 보고, 크게 흔들린 수만 깊게 본다 */
async function study(moves, me, alive, tell) {
  // 판마다 다른 이름을 붙여야 판마다 고루 다시 풀 장면이 나온다. 같은 기보를 또 가져와도 같은 이름이다
  const gid = 'pgn' + moves.reduce((s, m) => (s * 31 + m.san.length * 7 + m.to.charCodeAt(0) * 9 + m.to.charCodeAt(1)) >>> 0, 7).toString(36);
  const evals = []; for (let i = 0; i <= moves.length; i++) { const fen = i ? moves[i - 1].after : moves[0]?.before; if (!alive()) return 0; tell(i / moves.length * .7); const c = new Chess(fen); evals.push(c.isCheckmate() ? -10000 : c.isGameOver() ? 0 : (await analyse(fen, {depth: 9}))[0].cp); }
  const cap = x => Math.max(-1200, Math.min(1200, x)); let n = 0;
  const deep = moves.map((m, i) => i).filter(i => moves[i].color === me && cap(evals[i]) + cap(evals[i + 1]) >= 80);
  for (const [j, i] of deep.entries()) { tell(.7 + j / deep.length * .3, true); const f = await facts(moves[i].before, moves[i]); if (!alive()) return n; if (note(moves[i].before, moves[i], f, '가져온 대국', {gid, ply: i}) && f.d.theme) n++; }
  return n;
}
let site = 'chesscom', pasted = 'w';
function importer(app) {
  const alive = app.alive(), says = p('', 'small'); says.ariaLive = 'polite'; let running = false;
  const run = async games => { if (running) return; running = true; let n = 0; for (let g = 0; g < games.length; g++) { const c = new Chess(); try { c.loadPgn(games[g].pgn.trim()); } catch { if (games.length < 2) { says.textContent = '기보를 읽지 못했어요. PGN 전체를 붙여 넣었는지 확인해 주세요.'; running = false; return; } continue; }
      const M = c.history({verbose: true}).slice(0, 120); if (!M.length) continue; try { n += await study(M, games[g].me, alive, (x, deep) => says.textContent = `${games.length > 1 ? `${games.length}판 중 ${g + 1}번째 대국: ` : ''}${deep ? '놓친 수를 자세히 보고 있어요.' : '한 수씩 읽고 있어요.'} ${Math.round(x * 100)}%`); } catch { if (alive()) says.textContent = '체스 엔진을 불러오지 못했어요. 새로고침해 주세요.'; running = false; return; } if (!alive()) return; }
    app.render(); app.flash(n ? `놓친 장면 ${n}개를 기록에 적었어요.` : '크게 놓친 수를 찾지 못했어요.'); };
  const user = el('input', {id: 'chess-id', className: 'blank', placeholder: '아이디', autocomplete: 'off', spellcheck: false, maxLength: 30, aria: {label: '체스 사이트 아이디'}});
  const form = el('form', {className: 'sentence', onsubmit: async e => { e.preventDefault(); if (running) return; if (!user.value.trim()) return user.focus(); says.textContent = '최근 대국을 받아 오고 있어요.'; try { const r = await fetch(`/api/import?site=${site}&user=${encodeURIComponent(user.value.trim())}`), d = await r.json(); if (!alive()) return; if (!r.ok) { says.textContent = d.error; return; } if (d.elo && !S.me.known) setElo(d.elo); await run(d.games.slice(0, 5)); } catch { says.textContent = '지금은 기보를 받아 오지 못했어요. 잠시 뒤 다시 해 주세요.'; } }},
    choice('체스 사이트', [['chesscom', 'Chess.com'], ['lichess', 'Lichess']], site, v => site = v), ' ', user, '님의 최근 대국을 ', el('button', {className: 'act inline'}, icon('import'), '불러올게요'));
  const ta = el('textarea', {id: 'pgn', rows: 4, placeholder: '1. e4 e5 2. Nf3 ...', aria: {label: '기보 붙여 넣기'}});
  const paste = el('details', {}, el('summary', {textContent: '기보(PGN)를 직접 붙여 넣기'}), ta, el('p', {className: 'sentence'}, '나는 ', choice('내 기물', [['w', '흰 기물'], ['b', '검은 기물']], pasted, v => pasted = v), '이었어요. ', act('분석하기', () => ta.value.trim() ? run([{pgn: ta.value, me: pasted}]) : ta.focus(), 'next', 'inline')));
  return {node: el('section', {className: 'import'}, h(2, '다른 곳에서 둔 대국 가져오기'), p('공개된 기보만 읽어요. 비밀번호는 필요 없어요.', 'small'), form, says, paste), sample: () => run([{pgn: PGN.map((s, i) => i % 2 ? s : `${i / 2 + 1}. ${s}`).join(' '), me: 'b'}])};
}

/* 내 Elo와 걸어온 길 */
function level(app) {
  const H = S.me.hist.slice(-40).map(x => x.e), d = el('button', {type: 'button', className: 'level', onclick: () => app.go('plan'), aria: {label: `내 Elo ${S.me.elo}. 목표 바꾸기`}}, el('span', {}, el('small', {textContent: '내 Elo'}), el('b', {textContent: S.me.elo})));
  if (H.length > 2) { const lo = Math.min(...H) - 20, hi = Math.max(...H) + 20, s = el('span', {className: 'level-line'}); s.innerHTML = `<svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><path d="M${H.map((e, i) => `${(i / (H.length - 1) * 300).toFixed(1)} ${(56 - (e - lo) / (hi - lo) * 52).toFixed(1)}`).join('L')}"/></svg>`; d.append(s); }
  else d.append(el('span', {className: 'level-goal', textContent: `목표 ${S.me.goal || S.me.elo + 200}`}));
  return d;
}
const fold = (name, ...inside) => el('details', {className: 'fold'}, el('summary', {textContent: name}), ...inside);

export function notes(app) {
  warm(); const W = weak(), top = W[0], any = S.notes.length || S.games.length || Object.keys(S.stat).length, imp = importer(app), page = el('div', {className: 'wide notes'});
  if (!any) { add(page, h(1, '아직 비어 있는 기록'), p('대국을 두면 결과와 놓친 장면이 여기에 쌓여요. 다른 곳에서 둔 대국이 있다면 먼저 읽어 볼게요.'), imp.node, act('예시 대국으로 미리 보기', imp.sample, 'play', 'quiet')); return [page]; }
  const seen = S.notes.filter(n => n.theme).length, has = seen > 0 && top.w > .3, H = habit(), few = seen < 5, drill = has && practice(top.k), again = due().length > 0;
  // 기록이 적을 때는 약점이 있다고도 없다고도 하지 않는다
  const name = themeName(top.k), title = has ? few ? `지금까지는 ${josa(name, '이', '가')} 눈에 띄어요` : `먼저 채울 곳은 ${name}` : few ? '몇 판 더 두면 약점이 보여요' : '한쪽으로 몰린 약점은 없어요';
  const count = top.missed && top.allowed ? `${top.missed}번 놓쳤고, 상대에게 ${top.allowed}번 내줬어요.` : top.missed ? `지금까지 ${top.missed}번 놓쳤어요.` : `상대에게 ${top.allowed}번 내줬어요.`;
  const text = has ? count + (few ? ' 아직 장면이 적어서 달라질 수 있어요.' : '') : few ? '' : '조금 더 센 상대와 두면 다음에 채울 곳이 보여요.';
  const main = again ? act('놓친 장면 다시 풀기', () => app.go('puzzle', 'mine'), 'redo') : drill ? act(`${themeName(drill)} 퍼즐 풀기`, () => app.go('puzzle', drill), 'puzzle') : has && top.k === 'plan' ? act('명경기로 계획 연습하기', () => app.go('opera'), 'notes') : act(S.game ? '두던 판 이어서 두기' : '한 판 두기', () => app.go('play'), 'play');
  add(page, S.me.elo && level(app), h(1, title), text && p(text), H && p(N.habitText ? N.habitText(H) : `이유를 들어 보면 ‘${H.k}’에서 ${H.n}번 갈라졌어요.`), main);
  if ((caps.coach || host.ask) && !few) { const spot = el('div'), b = act('코치에게 종합 진단 듣기', async () => { b.remove(); const line = p('기록을 읽고 있어요.', 'coach-said'); spot.append(el('div', {}, line)); const r = await app.talk.stream(line, {kind: 'diagnose', ...record()}); if (!r.ok && line.isConnected) line.textContent = r.why || '지금은 답을 받지 못했어요. 잠시 뒤 다시 해 주세요.'; }, 'talk', 'quiet'); add(page, spot, b); }
  const won = {1: '이김', 0: '짐'};
  if (S.games.length) add(page, h(2, '둔 대국', 'gap'), el('ul', {className: 'games'}, S.games.slice(0, 10).map(g => el('li', {}, el('button', {type: 'button', onclick: () => app.go('review', g)}, el('b', {textContent: won[g.score] || '비김'}), el('span', {textContent: `Elo ${g.elo} 상대, ${g.mv.length + 1 >> 1}수`}), el('time', {textContent: new Date(g.t).toLocaleDateString('ko-KR', {month: 'long', day: 'numeric'})}), icon('next'))))));
  if (S.notes.length) add(page, h(2, '놓친 장면', 'gap'), el('div', {className: 'reel', tabIndex: 0, aria: {role: 'group', label: '놓친 장면'}}, S.notes.slice(0, 12).map(n => el('button', {type: 'button', onclick: () => app.go('moment', n)}, mini(n.fen, [n.u]), el('b', {textContent: n.move}), n.why ? el('q', {textContent: n.why}) : el('span', {textContent: phrase(n).replace(/\.?$/, '.')})))));
  const shown = W.filter(w => w.n || w.ok || w.no);
  add(page, el('div', {className: 'folds'},
    shown.length && fold('유형별로 보기', p('채운 점은 내가 놓친 것, 빈 점은 상대에게 내준 것이에요.', 'small'), el('dl', {className: 'dots'}, shown.flatMap(w => [el('dt', {textContent: themeName(w.k)}), el('dd', {}, el('span', {className: 'pips', aria: {role: 'img', label: `놓친 것 ${w.missed}번, 내준 것 ${w.allowed}번`}}, Array.from({length: Math.min(30, w.n)}, (_, i) => el('i', {className: i < w.missed ? '' : 'o'}))), el('span', {textContent: w.ok + w.no ? `퍼즐 ${w.ok + w.no}개 중 ${w.ok}개 정답` : ''}))]))),
    fold('다른 곳에서 둔 대국 가져오기', imp.node)));
  return [page];
}

/* 노트 한 장면. 대국 되짚기와 같은 방식으로, 답을 보기 전에 먼저 둬 본다 */
export function moment(app, n) {
  if (!n) return instead(app, 'notes');
  warm(); const {talk} = app, m = new Chess(n.fen).move(mv(n.u)), k = practice(themeOf(n)), g = n.gid && S.games.find(g => g.id === n.gid);
  if (n.u === n.best) { app.board.flip = m.color === 'b'; app.board.play(n.fen, m); talk.head.append(h(1, '잘 둔 장면')); talk.coach(`${josa(doing(m), '이', '가')} 가장 좋은 수였어요.`, {face: 'coach1', speak: false}); if (n.why) talk.put(el('div', {className: 'then'}, el('span', {textContent: '그때 이렇게 말했어요'}), el('q', {textContent: n.why}))); talk.about({fen: n.fen, m, scene: 'review', src: n.src, ask: 'question'}); talk.ask('궁금한 점을 물어보세요'); return; }
  talk.head.append(h(1, '그때 그 장면'), p([n.src, n.t && n.src !== '가져온 대국' && new Date(n.t).toLocaleDateString('ko-KR', {month: 'long', day: 'numeric'})].filter(Boolean).join(', '), 'small'));
  again(app, {fen: n.fen, m, note: n, src: n.src, gid: n.gid, ply: n.ply, lead: `그때는 ${josa(doing(m), '을', '를')} 골랐어요.`, next: g ? ['이 대국 되짚기', () => app.go('review', g), 'next'] : k ? [`${themeName(k)} 퍼즐 풀기`, () => app.go('puzzle', k), 'puzzle'] : ['기록으로', () => app.go('notes'), 'notes', 'quiet']});
}
