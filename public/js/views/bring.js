// 다른 곳에서 둔 대국 가져오기. 하나를 고르면 바로 되짚기에서 이야기한다.
import {Chess} from '../../vendor/chess.js';
import {el, h, p, act, icon, choice} from '../ui.js';
import {S, save} from '../state.js';
import {note, setElo} from '../notes.js';
import {analyse, facts, warm} from '../engine.js';
import {uci} from '../tactics.js';
import {host} from '../voice.js';
import {PGN} from '../story.js';
import {want, idBox, siteBox} from '../grab.js';
import {askElo} from './home.js';
import {ko, cap, locale} from '../lang.js';

/* 가져온 대국 분석: 모든 국면을 가볍게 한 번 보고, 크게 흔들린 수만 깊게 본다 */
async function study(moves, me, alive, tell, gid) {
  const evals = []; for (let i = 0; i <= moves.length; i++) { const fen = i ? moves[i - 1].after : moves[0]?.before; if (!alive()) return 0; tell(i / moves.length * .7); const c = new Chess(fen); evals.push(c.isCheckmate() ? -10000 : c.isGameOver() ? 0 : (await analyse(fen, {depth: 9}))[0].cp); }
  const cap = x => Math.max(-1200, Math.min(1200, x)); let n = 0;
  const deep = moves.map((m, i) => i).filter(i => moves[i].color === me && cap(evals[i]) + cap(evals[i + 1]) >= 80);
  for (const [j, i] of deep.entries()) { tell(.7 + j / deep.length * .3, true); const f = await facts(moves[i].before, moves[i]); if (!alive()) return n; if (note(moves[i].before, moves[i], f, '가져온 대국', {gid, ply: i}) && f.d.theme) n++; }
  return n;
}

const head = (c, k) => (c.getHeaders?.() || c.header())[k];
/* 기보 하나를 되짚기에서 볼 수 있는 대국으로. 읽지 못하면 null */
function game({pgn, me, elo, foe, at, from}) {
  const c = new Chess(); try { c.loadPgn(pgn.trim()); } catch { return null; }
  const mv = c.history({verbose: true}).map(uci); if (!mv.length) return null;
  const end = head(c, 'Result'), other = me === 'w' ? 'BlackElo' : 'WhiteElo', mine = me === 'w' ? 'WhiteElo' : 'BlackElo', day = Date.parse((head(c, 'Date') || '').replaceAll('.', '-'));
  return {id: 'g' + mv.reduce((s, u) => (s * 31 + [...u].reduce((x, y) => x * 7 + y.charCodeAt(0), 0)) >>> 0, 7).toString(36), t: at || day || Date.now(), elo: foe || +head(c, other) || 0, my: elo || +head(c, mine) || 0, me, mv, from, score: end === '1/2-1/2' ? .5 : (end === '1-0') === (me === 'w') ? 1 : 0};
}

const READ = 10; // 습관은 열 판을 보고 말한다
let pasted = 'w', list = []; // 가져온 목록은 되짚고 돌아와도 그대로 있다
export default app => {
  warm(); const alive = app.alive(), says = p('', 'small'), shelf = el('div'); says.ariaLive = 'polite'; let busy = false;
  const keep = g => { let kept = S.games.find(x => x.id === g.id); if (!kept) { const {my, ...rest} = g; kept = rest; S.games.push(kept); S.games.sort((a, b) => b.t - a.t); if (!S.games.slice(0, 60).includes(kept)) S.games.splice(59, 0, S.games.splice(S.games.indexOf(kept), 1)[0]); save(); } return kept; };
  const talkAbout = g => {
    if (!S.me.known) setElo(g.my || 1000);
    app.go('review', keep(g));
  };
  const readAll = async () => {
    if (busy) return; busy = true; let n = 0; const L = list.slice(0, READ);
    try { for (const [i, g] of L.entries()) { const c = new Chess(); n += await study(g.mv.slice(0, 120).map(u => c.move({from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4]})), g.me, alive, x => { says.textContent = ko`${L.length}판 중 ${i + 1}번째 대국을 읽고 있어요. ${Math.round(x * 100)}%`; }, g.id); if (!alive()) return; keep(g).read = true; save(); } }
    catch { if (alive()) says.textContent = ko`체스 엔진을 불러오지 못했어요. 새로고침해 주세요.`; busy = false; return; }
    if (!S.me.known) setElo(L[0].my || 1000); app.go('home'); app.flash(n ? ko`놓친 장면 ${n}개를 기록에 적었어요.` : ko`크게 놓친 수를 찾지 못했어요.`);
  };
  const show = () => {
    if (!list.length) return shelf.replaceChildren(); const won = {1: ko`이김`, 0: ko`짐`};
    shelf.replaceChildren(list.length > 1 ? el('div', {className: 'read-all'}, h(2, ko`내 생각 습관부터 볼까요?`), p(ko`최근 ${Math.min(READ, list.length)}판을 읽고, 어떤 습관이 몇 판에서 나왔는지 세어 봐요. 1분에서 2분쯤 걸려요.`), el('button', {type: 'button', className: 'main', textContent: ko`습관 찾기`, onclick: readAll})) : '', h(2, ko`어느 판을 이야기할까요?`, 'gap'), el('ul', {className: 'games'}, list.map(g => el('li', {}, el('button', {type: 'button', onclick: () => talkAbout(g)}, el('b', {textContent: won[g.score] || ko`비김`}), el('span', {textContent: cap(ko`${g.elo ? `Elo ${g.elo} ` : ''}상대, ${g.mv.length + 1 >> 1}수`)}), el('time', {textContent: new Date(g.t).toLocaleDateString(locale(), {month: 'long', day: 'numeric'})}), icon('next'))))));
  };
  const user = idBox();
  const load = async e => {
    e?.preventDefault(); if (busy) return; if (!user.value.trim()) return user.focus(); busy = true; says.textContent = ko`최근 대국을 받아 오고 있어요.`;
    const site = want.site;
    try {
      const r = await fetch(`/api/import?site=${site}&user=${encodeURIComponent(user.value.trim())}`), d = await r.json(); if (!alive()) return;
      if (!r.ok) says.textContent = d.error; else { list = d.games.map(x => game({...x, from: site})).filter(Boolean); says.textContent = list.length ? '' : ko`읽을 수 있는 대국이 없었어요.`; show(); shelf.querySelector('button')?.focus({preventScroll: true}); }
    } catch { if (alive()) says.textContent = ko`지금은 대국을 받아 오지 못했어요. 잠시 뒤 다시 하거나 기보를 붙여 넣어 주세요.`; }
    busy = false;
  };
  const ta = el('textarea', {id: 'pgn', rows: 4, placeholder: '1. e4 e5 2. Nf3 ...', aria: {label: ko`기보 붙여 넣기`}});
  const read = () => { if (!ta.value.trim()) return ta.focus(); const g = game({pgn: ta.value, me: pasted, from: 'pgn'}); if (g) talkAbout(g); else says.textContent = ko`기보를 읽지 못했어요. PGN 전체를 붙여 넣었는지 확인해 주세요.`; };
  const sample = () => { const c = new Chess(); app.go('review', {id: 'sample', sample: true, t: Date.now(), elo: 0, me: 'b', score: 0, mv: PGN.map(s => uci(c.move(s)))}); };
  const far = Boolean(host.server); // 미리보기에는 서버가 없어서 아이디로 받아 올 수 없다
  const paste = el('details', {open: far}, el('summary', {textContent: ko`기보(PGN)를 직접 붙여 넣기`}), ta, el('p', {className: 'sentence'}, ko`나는 `, choice(ko`내 기물`, [['w', ko`흰 기물`], ['b', ko`검은 기물`]], pasted, v => pasted = v), ko`이었어요. `, act(ko`이야기하기`, read, 'next', 'inline')));
  show(); if (want.now) { want.now = false; if (!far) { list = []; shelf.replaceChildren(); queueMicrotask(load); } }
  return [el('div', {className: 'wide notes'}, h(1, ko`둔 대국을 가져와 이야기해요`), p(ko`엔진이 좋다는 수가 왜 좋은지 모르겠던 판이 있나요? 그 판을 열고, 궁금한 수만 골라 물어보세요.`),
    el('section', {className: 'import'}, far ? p(ko`미리보기에서는 아이디로 불러올 수 없어요. 기보를 붙여 넣거나 예시 대국으로 해 보세요.`, 'small') : el('form', {className: 'sentence', onsubmit: load}, siteBox(), ' ', user, ko`님의 최근 대국을 `, el('button', {className: 'act inline'}, icon('import'), ko`불러올게요`)), !far && p(ko`공개된 기보만 읽어요. 비밀번호는 필요 없어요.`, 'small'), says, shelf, paste),
    el('div', {className: 'rest'}, act(ko`예시 대국으로 해 보기`, sample, 'play', 'quiet'), !S.me.known && act(ko`대국 없이 Elo만 고르고 시작하기`, () => askElo(app), 'next', 'quiet')))];
};
