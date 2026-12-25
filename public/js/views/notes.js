import {Chess} from '../../vendor/chess.js';
import {el, add, h, p, act, icon, choice} from '../ui.js';
import {S, wipe} from '../state.js';
import {mini} from '../board.js';
import {weak, mistakes, habit, record, note, phrase, setElo} from '../notes.js';
import {THEMES, themeName, say, josa} from '../words.js';
import {analyse, facts, warm} from '../engine.js';
import {uci, mv} from '../tactics.js';
import {caps, host} from '../voice.js';
import {PGN} from '../story.js';
import BANK from '../puzzles.js';

/* 가져온 대국 분석: 모든 국면을 가볍게 한 번 보고, 크게 흔들린 수만 깊게 본다 */
async function study(moves, me, alive, tell) {
  const evals = []; for (let i = 0; i <= moves.length; i++) { const fen = i ? moves[i - 1].after : moves[0]?.before; if (!alive()) return 0; tell(i / moves.length); const c = new Chess(fen); evals.push(c.isCheckmate() ? -10000 : c.isGameOver() ? 0 : (await analyse(fen, {depth: 9}))[0].cp); }
  const cap = x => Math.max(-1200, Math.min(1200, x)); let n = 0;
  for (let i = 0; i < moves.length; i++) if (moves[i].color === me && cap(evals[i]) + cap(evals[i + 1]) >= 80) { const f = await facts(moves[i].before, moves[i]); if (!alive()) return n; if (note(moves[i].before, moves[i], f, '가져온 대국') && f.d.theme) n++; }
  return n;
}
let site = 'chesscom', pasted = 'w';
function importer(app) {
  const alive = app.alive(), says = p('', 'small'); says.ariaLive = 'polite'; let running = false;
  const run = async games => { if (running) return; running = true; let n = 0; for (let g = 0; g < games.length; g++) { const c = new Chess(); try { c.loadPgn(games[g].pgn.trim()); } catch { if (games.length < 2) { says.textContent = '기보를 읽지 못했어요. PGN 전체를 붙여 넣었는지 확인해 주세요.'; running = false; return; } continue; }
      const M = c.history({verbose: true}).slice(0, 120); if (!M.length) continue; try { n += await study(M, games[g].me, alive, x => says.textContent = `${games.length}판 중 ${g + 1}번째 대국을 보고 있어요. ${Math.round(x * 100)}%`); } catch { if (alive()) says.textContent = '체스 엔진을 불러오지 못했어요. 새로고침해 주세요.'; running = false; return; } if (!alive()) return; }
    app.render(); app.flash(n ? `흔들린 장면 ${n}개를 코치 노트에 적었어요.` : '크게 흔들린 수를 찾지 못했어요.'); };
  const user = el('input', {id: 'chess-id', className: 'blank', placeholder: '아이디', autocomplete: 'off', spellcheck: false, maxLength: 30, aria: {label: '체스 사이트 아이디'}});
  const form = el('form', {className: 'sentence', onsubmit: async e => { e.preventDefault(); if (running) return; if (!user.value.trim()) return user.focus(); says.textContent = '최근 대국을 받아 오고 있어요.'; try { const r = await fetch(`/api/import?site=${site}&user=${encodeURIComponent(user.value.trim())}`), d = await r.json(); if (!alive()) return; if (!r.ok) { says.textContent = d.error; return; } if (d.elo && !S.me.known) setElo(d.elo); await run(d.games.slice(0, 5)); } catch { says.textContent = '지금은 기보를 받아 오지 못했어요. 잠시 뒤 다시 해 주세요.'; } }},
    choice('체스 사이트', [['chesscom', 'Chess.com'], ['lichess', 'Lichess']], site, v => site = v), ' 아이디 ', user, ' 의 최근 대국을 ', el('button', {className: 'act inline'}, icon('import'), '불러올게요'));
  const ta = el('textarea', {id: 'pgn', rows: 4, placeholder: '1. e4 e5 2. Nf3 ...', aria: {label: '기보 붙여 넣기'}});
  const paste = el('details', {}, el('summary', {textContent: '기보(PGN)를 직접 붙여 넣기'}), ta, el('p', {className: 'sentence'}, '나는 ', choice('내 기물', [['w', '흰 기물'], ['b', '검은 기물']], pasted, v => pasted = v), '이었어요. ', act('분석하기', () => ta.value.trim() ? run([{pgn: ta.value, me: pasted}]) : ta.focus(), 'next', 'inline')));
  return {node: el('section', {className: 'import'}, h(2, '다른 곳에서 둔 대국 가져오기'), p('공개된 기보만 읽어요. 비밀번호는 필요 없어요.', 'small'), form, says, paste), sample: () => run([{pgn: PGN.map((s, i) => i % 2 ? s : `${i / 2 + 1}. ${s}`).join(' '), me: 'b'}])};
}

export function notes(app) {
  warm(); const W = weak(), top = W[0], any = S.notes.length || Object.keys(S.stat).length, imp = importer(app), page = el('div', {className: 'wide notes'});
  if (!any) { add(page, h(1, '아직 비어 있는 코치 노트'), p('대국이나 퍼즐에서 흔들린 순간과 그때 말한 이유가 여기에 쌓여요. 이미 다른 곳에서 체스를 뒀다면 그 대국부터 읽어 볼게요.'), imp.node, act('예시 대국으로 미리 보기', imp.sample, 'play', 'quiet')); return [page]; }
  const has = top.w > .3, H = habit(), few = S.notes.filter(n => n.theme).length < 5;
  add(page, h(1, has ? `먼저 채울 곳은 ${themeName(top.k)}` : '지금은 눈에 띄는 약점이 없어요'), p(has ? `${THEMES[top.k].what} ${top.missed ? `실전에서 ${top.missed}번 놓쳤${top.allowed ? '고, ' : '어요.'}` : '실전에서 '}${top.allowed ? `${top.allowed}번 허용했어요.` : ''}` : '새로운 상대와 몇 판 더 두면 더 정확해져요.'),
    H && p(`이유를 들어 보면 ‘${H.k}’에서 ${H.n}번 갈라졌어요.`), few && p('아직 기록이 적어서 몇 판 더 두면 정확해져요.', 'small'),
    el('div', {className: 'line'}, has && (BANK[top.k] ? act(`${themeName(top.k)} 퍼즐 풀기`, () => app.go('puzzle', top.k), 'puzzle') : act('명경기로 계획 연습하기', () => app.go('opera'), 'notes')), mistakes().length > 0 && act(`내 실수 ${mistakes().length}개 다시 풀기`, () => app.go('puzzle', 'mine'), 'redo'), act('이 기록으로 학습 플랜 보기', () => app.go('plan'), 'plan')));
  if (caps.coach || host.ask) { const spot = el('div'), b = act('코치에게 종합 진단 듣기', async () => { b.remove(); const line = p('기록을 읽고 있어요.', 'coach-said'); spot.append(el('div', {}, line)); const r = await app.talk.stream(line, {kind: 'diagnose', ...record()}); if (!r.ok && line.isConnected) line.textContent = r.why || '지금은 답을 받지 못했어요. 잠시 뒤 다시 해 주세요.'; }, 'talk'); add(page, spot, b); }
  const shown = W.filter(w => w.n || w.ok || w.no);
  add(page, h(2, '전술마다 흔들린 순간', 'gap'), p('점 하나가 한 번이에요. 채운 점은 놓친 것, 빈 점은 상대에게 허용한 것이에요.', 'small'), el('dl', {className: 'dots'}, shown.flatMap(w => [el('dt', {textContent: themeName(w.k)}), el('dd', {}, el('span', {className: 'pips', aria: {role: 'img', label: `놓침 ${w.missed}번, 허용 ${w.allowed}번`}}, Array.from({length: Math.min(30, w.n)}, (_, i) => el('i', {className: i < w.missed ? '' : 'o'}))), el('span', {textContent: [w.n && `${w.n}번`, w.ok + w.no ? `퍼즐 ${w.ok + w.no}개 중 ${w.ok}개 정답` : ''].filter(Boolean).join(', ')}))])));
  if (S.notes.length) add(page, h(2, '최근 장면', 'gap'), el('div', {className: 'reel', tabIndex: 0, aria: {role: 'group', label: '최근 장면'}}, S.notes.slice(0, 12).map(n => el('button', {type: 'button', onclick: () => app.go('moment', n)}, mini(n.fen, [n.u]), el('b', {textContent: n.move}), el('span', {textContent: phrase(n) + '.'}), n.why && el('q', {textContent: n.why})))));
  if (S.games.length) add(page, h(2, '내가 둔 대국', 'gap'), el('ul', {className: 'games'}, S.games.slice(0, 10).map(g => el('li', {}, el('b', {textContent: g.score === 1 ? '이김' : g.score ? '비김' : '짐'}), ` Elo ${g.elo} 상대, ${g.me === 'w' ? '흰' : '검은'} 기물, ${g.mv.length + 1 >> 1}수. `, el('time', {textContent: new Date(g.t).toLocaleDateString('ko-KR', {month: 'long', day: 'numeric'})})))));
  let sure = false; const del = act('기록 모두 지우기', () => { if (sure) { wipe(); app.render(); } else { sure = true; del.lastChild.textContent = '한 번 더 누르면 지워지고 되돌릴 수 없어요'; } }, 'trash', 'quiet'); add(page, imp.node, del); return [page];
}

export function moment(app, n) {
  if (!n) return app.go('notes'); warm(); const {board, talk} = app, m = new Chess(n.fen).move(mv(n.u)), b = new Chess(n.fen).move(mv(n.best)); board.flip = m.color === 'b'; board.arrows = [[n.u, '#59625e'], [n.best, '#1c7a4a']]; board.set(n.fen); app.status('회색은 내가 고른 수, 초록은 추천 수예요.'); app.tools();
  talk.head.append(h(1, n.theme ? `${themeName(n.theme)} 장면` : '다시 보기'), p(`${n.src}. 내 수는 ${say(m)}, 추천 수는 ${josa(say(b), '이에요', '예요')}.`)); if (n.why) talk.you(n.why); talk.coach(n.why ? '그때는 이렇게 생각했네요. 지금 다시 보면 어때요?' : '이때 어떤 생각이었는지 기억나요?', {face: 'coach1', speak: false});
  const o = () => talk.offer(BANK[n.theme] && [`${themeName(n.theme)} 퍼즐 풀기`, () => app.go('puzzle', n.theme), 'puzzle'], ['코치 노트로', () => app.go('notes'), 'notes', 'quiet']); talk.about({fen: n.fen, m, scene: 'review', src: n.src, after: o}); talk.ask('기억나는 대로 말해 보세요'); o();
}
