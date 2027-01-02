// 한칸이와 대화하며 규칙 배우기. 이야기를 듣고, 직접 움직여 보고, 확인 문제를 푼다
import {Chess} from '../../vendor/chess.js';
import {el, h, wait, calm} from '../ui.js';
import {S, save} from '../state.js';
import {NAME, josa} from '../words.js';
import {track, skipRules} from '../plan.js';
import {upNext} from '../reward.js';
import {uci} from '../tactics.js';
import {readMove, readSquare, readPiece} from '../moves.js';
import {caps, host, hush, speaks} from '../voice.js';
import {EXTRA} from '../story.js';
import {TRIP, LAST, RULE, whole, answer} from '../course.js';
import {ko, en} from '../lang.js';

let spot = null; // 보던 곳 {ch, b}. ch가 LAST면 마지막 장면, 그 뒤는 EXTRA
export const leaveTrip = () => { spot = null; };
const mark = id => { S.drills ??= {}; S.drills[id] = {ok: (S.drills[id]?.ok || 0) + 1, t: Date.now()}; save(); };
// 덧붙인 규칙도 같은 모양의 장면으로 바꾼다
const more = x => ({h: x.h, who: 'han', b: x.m.map(([to, t, , f], i) => ({f: f || (i ? null : x.f), n: 8, at: i ? null : x.at, last: i ? null : x.last, s: [['han', t]], do: ko`${to}로 옮기기`.replace(/([36])로/, '$1으로'), go: [[null, to]], ok: i === x.m.length - 1 ? [['han', x.end]] : []}))});
const chapter = ch => ch < LAST ? TRIP[ch] : more(EXTRA[ch - LAST - 1]);
// 말로 하는 맞장구. plain()을 거친 글과 맞춰 본다
const NOD = /^((응|어|네|넵|예|그래|좋아|알겠어|오케이|와|우와|오|아하|그렇구나)+요?|(yes|yeah|yep|yup|ok|okay|sure|right|good|great|nice|cool|wow|oh|aha|isee|gotit|alright|ready|next|continue|go|goon|letsgo|thanks|thankyou)+)$/;
const plain = t => t.replace(/[\s.,!?~‘’“”'"]/g, '').toLowerCase();
const myTurn = f => f.replace(/ b (\S+) \S+/, ' w $1 -'); // 배우는 동안에는 우리만 움직인다

export function trip(app, arg) {
  const {board, talk} = app, alive = app.alive();
  if (Number.isInteger(arg)) spot = {ch: arg, b: 0}; spot ??= {ch: S.chapter, b: 0};
  let hurry = false, now = null, turns = [], asked = 0;
  app.tools(); talk.log.classList.add('room'); talk.ask(ko`말하거나 써도 돼요`);

  /* ---------- 말하기 ---------- */
  const pause = ms => new Promise(ok => { const end = Date.now() + ms, look = () => hurry || !alive() || Date.now() >= end ? ok() : setTimeout(look, 40); look(); });
  // 말풍선을 하나씩 띄운다. 소리가 나면 말이 끝날 때까지, 아니면 읽을 만큼 기다린다. 대화나 판을 누르면 남은 말이 한꺼번에 나온다
  const say = async (lines, first = true) => {
    for (const [i, [by, t]] of lines.entries()) {
      if (!alive()) return; const last = i === lines.length - 1;
      if (!hurry) { const d = talk.typing(by); await pause(calm.matches ? 150 : 420 + Math.min(500, t.length * 9)); d.remove(); if (!alive()) return; }
      const loud = speaks(), s = talk.coach(t, {by, more: !(first && !i) && !hurry, speak: !hurry || last}); if (last) break;
      const read = 500 + t.length * 45, end = loud ? t.length * 190 + 1200 : read; let over = false;
      if (loud && s.said) s.said.then(() => { over = true; }); const t0 = Date.now();
      while (alive() && !hurry && !over && Date.now() - t0 < (loud && !s.said ? t.length * 145 + 400 : end)) await wait(50);
      if (!hurry) await pause(180);
    }
    hurry = false;
  };
  let telling = false, gap = false; const tell = async (lines, first) => { telling = true; try { await say(lines, first); } finally { telling = false; hurry = false; } };
  const skip = e => { if ((telling || gap) && !e.target.closest('.bar,.again,.reply,.act')) hurry = true; };
  app.node.addEventListener('pointerdown', skip, true); app.leave(() => app.node.removeEventListener('pointerdown', skip, true));
  const replies = L => talk.offer(...L.map(([t, f]) => [t, f, 'next', 'reply']));

  /* ---------- 판 ---------- */
  const place = b => { if (!b.f) return; board.n = b.n || 8; board.hero = b.at || null; board.goal = null; board.arrows = (b.hot || []).map(u => [u, 'var(--key)']); board.set(whole(b.f), b.last || null, Boolean(b.last)); };
  const free = () => { board.onMove = board.onTap = board.onMiss = null; board.goal = null; talk.offer(); };
  const todo = (b, n) => app.status(b.do ? b.do + (n || '') : '');
  let slip = 0; const wrong = (t, by) => { slip++; talk.coach(t, {by}); };

  /* 할 일마다 약속 하나. 해내면 끝난다. now에는 말로 답할 때 쓸 함수를 둔다 */
  const task = b => new Promise(done => {
    slip = 0; const fin = () => { now = null; const keep = board.goal; free(); if (b.tap) { board.goal = keep; board.draw(); } done(); };
    if (b.me) {
      const pick = i => { app.tools(); const [t, back] = b.me[i]; now = null; free(); talk.you(t); done([[b.s.at(-1)[0], back]]); };
      now = {hear: t => { const i = b.me.findIndex(([m]) => plain(t).length > 1 && (plain(m).startsWith(plain(t)) || plain(t).includes(plain(m)))); if (i >= 0) { pick(i); return true; } if ((NOD.test(plain(t)) || /^(좋아요|다음|계속|가자|가요|네|그래|좋아)+요?$/.test(plain(t)))) { app.tools(); talk.you(t); now = null; free(); done([[b.s.at(-1)[0], b.me[0][1]]]); return true; } }, hint: b.s.at(-1)[1]};
      return replies(b.me.map(([t], i) => [t, () => pick(i)]));
    }
    if (b.pick) {
      const pick = i => { const [t, ok, back] = b.pick[i]; talk.you(t); hush(); if (ok) { free(); now = null; done([['han', back]]); } else wrong(back); };
      now = {hear: t => {
        const s = plain(t), no = /^(아니|안|아뇨|못|no|nope|not)/.test(s), yes = /^(네|응|예|맞|그래|어$|yes|yeah|yep|yup|sure)/.test(s), near = b.pick.findIndex(([m]) => s.length > 1 && plain(m).includes(s.replace(/(이에요|예요|이요|요)$/, '')));
        const i = near >= 0 ? near : no ? b.pick.findIndex(([m]) => /^(아니|안|No\b)/.test(m)) : yes ? b.pick.findIndex(([m]) => /^(네|Yes\b)/.test(m)) : b.f && /어두|어둡|까만|갈색|dark|brown/.test(s) ? -1 : /어두|어둡|갈색|dark|brown/.test(s) ? 0 : /밝|하얀|흰|light|white|bright/.test(s) ? 1 : -1;
        if (i < 0 || !b.pick[i]) return false; talk.you(t); hush(); const [, ok, back] = b.pick[i]; if (ok) { free(); now = null; done([['han', back]]); } else wrong(back); return true;
      }, hint: b.pick.find(p => !p[1])[2]};
      return replies(b.pick.map(([t], i) => [t, () => pick(i)]));
    }
    if (b.tap) {
      const hit = q => {
        if (b.tap.includes(q)) { board.goal = q; board.draw(); fin(); return; }
        const p = board.game.get(q), mine = p?.color === 'w' && !b.no[q]; hush(); wrong(b.no[q] || (mine ? ko`그건 우리 편이에요. ` : '') + b.miss);
        if (slip > 2) { board.goal = b.tap[0]; board.draw(); }
      };
      board.onTap = hit; board.draw();
      now = {hear: t => {
        let q = readSquare(t); const k = !q && readPiece(t); if (k) { const L = board.game.board().flat().filter(p => p?.type === k && (p.color === 'b' || !/검은|상대|black|opponent|enemy/i.test(t)) && p.square[1] <= board.n && p.square.charCodeAt(0) - 97 < board.n && (b.no[p.square] || b.tap.includes(p.square))); if (L.length === 1) q = L[0].square; }
        if (!q || plain(t).length > (/[가-힣]/.test(t) ? 12 : 24)) return false; talk.you(t); hit(q); return true;
      }, hint: b.miss, show: () => { board.goal = b.tap[0]; board.draw(); }}; return;
    }
    if (b.roam) {
      let [at, n] = b.roam, left = n; todo(b, n > 1 ? ` 0/${n}` : ''); const again = () => { board.sel = at; board.draw(); };
      board.onMove = m => {
        const c = new Chess(board.game.fen()), r = c.move(uci(m)); at = m.to; if (board.hero === m.from) board.hero = m.to; board.arrows = []; board.set(myTurn(c.fen()), r, true); left--; todo(b, n > 1 ? ` ${n - left}/${n}` : '');
        if (left) return again(); board.onMove = null; wait(calm.matches ? 100 : 450).then(() => alive() && fin());
      };
      board.onMiss = k => { hush(); wrong(RULE[k]); queueMicrotask(() => now && again()); }; again(); now = {move: () => at, hint: RULE[board.game.get(at).type]}; return;
    }
    if (b.go) {
      let i = 0; const aim = () => { board.goal = b.go[i][1]; board.draw(); }, from = () => b.go[i][0];
      board.onMove = m => {
        const [f, to, then] = b.go[i], c = new Chess(board.game.fen()), r = c.move(uci(m));
        if ((m.to !== to || (f && m.from !== f)) && !c.isCheckmate()) { const who = board.game.get(f)?.type; hush(); wrong(f && m.from !== f ? ko`이번에는 ${board.hero === f ? ko`한칸이가` : en() ? `the ${NAME[who]}` : josa(NAME[who], '이', '가')} 갈 차례예요. ${f}에 있어요.` : ko`거기도 갈 수 있는 칸이에요. 이번에는 노란 테두리 칸으로 가 볼까요?`); board.draw(); return; }
        if (m.from === board.hero) board.hero = m.to; if (m.promotion) board.crown = true; board.goal = null; board.arrows = []; i++;
        const on = i < b.go.length; board.set(on || b.f == null || !c.isCheckmate() ? myTurn(c.fen()) : c.fen(), r, true); if (!on) { board.set(c.fen(), r); board.onMove = null; wait(calm.matches ? 100 : 500).then(() => alive() && fin()); return; }
        if (then) talk.coach(then, {by: b.ok[0]?.[0]}); aim();
      };
      board.onMiss = k => { hush(); wrong(RULE[k]); }; aim(); now = {move: from, hint: ko`노란 테두리가 있는 ${b.go[0][1]} 칸이에요.`}; return;
    }
    done();
  });

  /* ---------- 듣기 ---------- */
  talk.guide = async text => {
    const s = plain(text), nod = NOD.test(s); if (!s) return;
    if (!now && !talk.ways.children.length) { // 아직 말하는 중이면 하던 말을 마저 하고 듣는다. 맞장구에는 대답하지 않는다
      if (nod) return talk.you(text);
      for (let i = 0; i < 200 && alive() && !now && !talk.ways.children.length; i++) { hurry = true; await wait(30); } hurry = false; if (!alive()) return;
    }
    if (now?.hear?.(text)) return;
    const way = [...talk.ways.children].find(b => s.length > 1 && plain(b.textContent).startsWith(s)); if (way) return way.click();
    if (now?.move) {
      const q = readSquare(text), f = now.move(), all = board.game.moves({verbose: true}), one = q && all.find(m => m.to === q && (!f || m.from === f) && (!m.promotion || m.promotion === 'q')), r = one ? {move: one} : readMove(text, board.game);
      if (r) { talk.you(text); hush(); if (r.move && r.move.to.charCodeAt(0) - 97 < board.n && r.move.to[1] <= board.n) board.done(r.move); else wrong(q && f ? ko`${josa(NAME[board.game.get(f).type], '은', '는')} 거기로 못 가요. ${RULE[board.game.get(f).type]}` : r.ask || r.no || ko`여기 보이는 칸 안에서 움직여 주세요.`); return; }
    }
    talk.you(text); hush();
    if (/^(다시|한번더|뭐라고|못들었|안들려)/.test(s) || /(다시말해|다시들려|다시읽)/.test(s) || /^(again|repeat(that)?|what|pardon|sorry|say(it|that)?again|onemoretime|ididnt(hear|catch)(you|that|it)?|icant(hear|hearyou))(please)?$/.test(s)) return void talk.coach(scene?.s?.at(-1)?.[1] || ko`여기까지 했어요.`, {by: scene?.s?.at(-1)?.[0]});
    if (/(힌트|모르겠|모르겟|도와|어떻게해|뭐해야|뭘해야|정답|hint|dontknow|notsure|helpme|^help|what(do|should)ido|imstuck|answer)/.test(s) && now?.hint) { talk.coach(now.hint); if (slip++ > 0) now.show?.(); return; }
    if (nod) return void talk.coach(ko`네, 천천히 해 보세요. 궁금하면 언제든 물어봐요.`);
    await reply(text);
  };
  /* 질문에 답한다. AI 코치가 없으면 준비한 답을 쓴다 */
  const reply = async text => {
    const no = ++asked; talk.abort?.abort(); talk.abort = null;
    if (!caps.coach && !host.ask) { const d = talk.typing(); await wait(calm.matches ? 100 : 600); if (!d.isConnected || !alive()) return; d.remove(); return void talk.coach(answer(text)); }
    const p = talk.coach(ko`생각하고 있어요.`, {speak: false, quiet: true}), line = p.parentNode; line.classList.add('thinking'); turns.push({role: 'user', content: [...text].slice(0, 300).join('')}); turns = turns.slice(-9);
    const said = await talk.stream(p, {kind: 'lesson', ch: spot.ch, b: spot.b, fen: board.game.fen(), turns}); if (no !== asked || !alive()) return;
    if (said.ok) { turns.push({role: 'assistant', content: said.text}); talk.tell(said.text); } else { turns.pop(); if (said.part) { talk.tell(p.textContent); return; } line.remove(); talk.coach(answer(text)); }
  };

  /* ---------- 한 장씩 걷기 ---------- */
  let scene = null; const march = el('div', {className: 'march', aria: {role: 'img'}}, TRIP.map(() => el('i', {}, el('b'))));
  const title = h(1, ''); talk.head.append(title, march);
  const head = (ch, part) => { const c = ch < LAST ? ko`${ch + 1}장. ${TRIP[ch].h}` : ch === LAST ? ko`한칸이, 퀸이 되다` : EXTRA[ch - LAST - 1].h; if (title.textContent !== c) title.textContent = c; march.setAttribute('aria-label', ko`일곱 장 가운데 ${Math.min(ch + 1, 7)}장`); [...march.children].forEach((x, i) => { x.firstChild.style.width = `${i < ch ? 100 : i === ch ? part * 100 : 0}%`; }); };
  const walk = async ch => {
    const c = chapter(ch), B = c.b; head(ch, spot.b / B.length); if (talk.log.children.length) talk.put(el('p', {className: 'day', textContent: title.textContent}));
    if (spot.b && !B[spot.b].f) place({...B.slice(0, spot.b).findLast(b => b.f)});
    for (; spot.b < B.length; spot.b++) {
      const b = scene = B[spot.b]; free(); place(b); todo(b, b.roam?.[1] > 1 ? ` 0/${b.roam[1]}` : ''); now = null; if (!b.f) board.draw();
      await tell(b.s); if (!alive()) return; const back = await task(b); if (!alive()) return;
      head(ch, (spot.b + 1) / B.length); const L = [...back || [], ...b.ok || []]; if (L.length) { await tell(L); if (!alive()) return; gap = true; await pause(speaks() ? L.at(-1)[1].length * 150 : 700 + L.at(-1)[1].length * 30); gap = hurry = false; }
      if (!alive()) return;
    }
    scene = {s: []}; app.status('');
    if (ch > LAST) return extraDone(ch);
    if (ch + 1 > S.chapter) { S.chapter = ch + 1; save(); track('trip', () => true, ch + 1); }
    if (ch + 1 === LAST) return end();
    const n = TRIP[ch + 1]; await tell([['han', ko`${ch + 1}장은 여기까지예요. 다음에는 ${n.h.includes(ko`킹`) ? ko`킹을 만나고 체크를` : n.h === ko`체크메이트` ? ko`드디어 체크메이트를` : ko`${n.h}을`} 배워요. 바로 갈까요?`]]); if (!alive()) return;
    choose([[ko`네, 바로 가요`, () => jump(ch + 1)], [ko`오늘은 여기까지 할래요`, () => app.go('home')]]);
  };
  // 내가 한 말로 남기고 나서 한다
  const choose = L => replies(L.map(([t, f]) => [t, () => { talk.you(t); talk.offer(); f(); }]));
  const jump = ch => { spot = {ch, b: 0}; if (ch === LAST) return end(); walk(ch); };
  const end = async () => {
    spot = {ch: LAST, b: 0}; scene = {s: []}; head(LAST, 1); board.n = 8; if (!board.crown) board.set('3Q2k1/5ppp/8/8/8/8/5PPK/r7 b - - 0 1'); board.hero = 'd8'; board.crown = true; board.draw(); app.status(ko`검은 킹은 갈 곳이 없어요. 체크메이트!`); track('trip', () => true, LAST);
    await tell([['bk', ko`졌어요. 좋은 대국이었어요.`], ['han', ko`제가 퀸이 됐어요! 여기까지 함께 걸어 줘서 고마워요.`], ['han', ko`이제 규칙은 다 알아요. 이제부터는 제가 코치로 옆에 있을게요.`], ['han', ko`첫 대국을 둬 볼까요? 저는 조용히 있을게요. 끝나면 궁금한 수를 하나만 골라서 물어봐 주세요.`]]); if (!alive()) return;
    const next = upNext(app), first = !S.games.length;
    choose([next && !first ? [next[0], next[1]] : [first ? ko`첫 대국을 둘래요` : ko`한 판 둘래요`, () => { if (first) S.setup = {...S.setup, elo: 450}; save(); app.go('play', S.game ? null : first ? 'now' : 'new'); }], [ko`${josa(EXTRA[0].h, '과', '와')} 비기는 규칙도 볼래요`, () => jump(LAST + 1)], [ko`처음부터 다시 걸을래요`, () => jump(0)]]);
  };
  const extraDone = ch => {
    const i = ch - LAST - 1, next = EXTRA[i + 1]; mark(EXTRA[i].id);
    choose([next && [ko`${next.h}도 볼래요`, () => jump(ch + 1)], [ko`한 판 둘래요`, () => app.go('play')], [ko`연습으로 돌아갈래요`, () => app.go('learn')]].filter(Boolean));
  };
  if (spot.ch === LAST) end(); else walk(spot.ch);
  if (!S.chapter && !S.rules && !spot.ch && !spot.b) app.tools(el('button', {type: 'button', className: 'act quiet', textContent: ko`규칙은 이미 알아요`, onclick: () => { skipRules(); app.go(S.plan ? 'home' : 'play'); }}));
}
