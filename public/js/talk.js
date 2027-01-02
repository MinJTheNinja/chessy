// 코치와의 대화. 화면 오른쪽에 늘 있고, 언제든 말하거나 쓸 수 있다.
import {Chess} from '../vendor/chess.js';
import {el, icon, act, img, p as para} from './ui.js';
import {S} from './state.js';
import {facts, look} from './engine.js';
import {note, phrase} from './notes.js';
import {uci, mv} from './tactics.js';
import {doing, josa, gradeName} from './words.js';
import {stripHabit, readHabit, readGot} from './prompt.js';
import {voice, hush, listen, canListen, askCoach, caps, host} from './voice.js';
import {board} from './board.js';
import {readMove, narrow, readBoard} from './moves.js';
import {offTopic, backToBoard, care, inNeed} from './topic.js';
import {ko, cap} from './lang.js';

const QUIET = 14_000; // 이만큼 새 글자가 없으면 기다리지 않고 엔진 설명으로 넘어간다
// 묻는 말인지, 방금 둔 수의 이유인지. 헷갈리면 질문으로 보고 노트에 남기지 않는다
const ASKS = /[?？]|(왜|뭐|무엇|무슨|어디|어떻게|어떤|어느|언제|누가|얼마|알려|가르쳐|설명해|추천|힌트|도와|모르겠|할까|될까|인가|건가|나요|까요|가요$|해야|하죠)/;
const REASON = /(서요?|려고(요|했어요|둔.*)?|니까요?|때문(에|이에요|이야)?(요)?|싶었?(어요?|거든요?|음)?|거든요?|노렸(어요?)?|노리려고요?|위해서?(요)?|하려(고|던).*|라서요?|봤어요|같아서요?|좋아 보여서요?)[.!~ ]*$/;
const ASKS_EN = /\?|^\s*(so |but |and |ok |okay |hmm )?(why|what|which|how|where|when|who|should|can|could|is|are|do|does|did|would|will|explain|tell me|show me|give me|help|hint|recommend)\b|\b(don['’]?t (know|get|understand)|not sure|no idea|confused)\b/i;
const REASON_EN = /\b(because|cause|so that|since|i (just )?(wanted|thought|was|saw|liked|tried|hoped|planned|felt|figured|needed|wasn['’]?t)|(in order )?to (attack|defend|protect|control|take|win|trade|develop|threaten|get|save|open|stop|block|pin|fork|castle|check|free|push|chase|prepare|avoid|escape|capture|make))\b/i, hangul = t => /[가-힣]/.test(t);
export const isReason = t => (hangul(t) ? REASON.test(t.trim()) : REASON_EN.test(t)) && !/[?？]/.test(t);
export const isQuestion = t => hangul(t) ? ASKS.test(t) && !REASON.test(t.trim()) : ASKS_EN.test(t) && !isReason(t);
const cut = (t, n) => [...t].slice(0, n).join(''); // 이모지를 반으로 자르지 않는다

// 말하는 이의 이름과 사진. 한칸이는 여정을 마치면 왕관을 쓴다
const WHO = {han: ko`한칸이`, wr: ko`룩`, wb: ko`비숍`, wn: ko`나이트`, wq: ko`퀸`, wk: ko`킹`, bp: ko`검은 폰`, br: ko`검은 룩`, bb: ko`검은 비숍`, bn: ko`검은 나이트`, bq: ko`검은 퀸`, bk: ko`검은 킹`};
export const face = by => el('span', {className: 'who' + (by[0] === 'b' ? ' foe' : ''), data: {by}}, img(by === 'han' && S.chapter >= 7 ? 'hanq' : by));

export class Talk {
  constructor() {
    this.head = el('div', {className: 'talk-head'}); this.log = el('div', {className: 'log', tabIndex: 0, aria: {role: 'group', label: ko`나눈 말`}}); this.ways = el('div', {className: 'ways'}); this.live = el('div', {className: 'sr', aria: {live: 'polite'}});
    this.input = el('textarea', {rows: 1, id: 'say', autocomplete: 'off', enterKeyHint: 'send', aria: {label: ko`코치에게 말하기. 나이트 f3처럼 수를 말해도 돼요`}, oninput: () => this.fit(), onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.submit(); } }});
    this.mic = el('button', {type: 'button', className: 'mic', onclick: () => this.listen(), aria: {label: ko`말하기`}}, icon('mic')); this.go = el('button', {type: 'submit', className: 'mic send', hidden: true, aria: {label: ko`보내기`}}, icon('send'));
    this.bar = el('form', {className: 'bar', onsubmit: e => { e.preventDefault(); this.submit(); }}, this.input, this.mic, this.go);
    this.node = el('section', {className: 'talk', aria: {label: ko`코치와 대화`}}, this.head, this.log, this.ways, this.bar, this.live); this.id = 0; this.clear(); this.watch();
  }
  /* 휴대폰 자판이 열리면 보이는 높이에 맞춰 화면을 줄인다 */
  watch() {
    const v = window.visualViewport, root = document.documentElement; if (!v) return;
    const fit = () => {
      const typing = document.activeElement === this.input && v.scale < 1.05 && innerWidth <= 900 && v.height < screen.height * .72 && v.height < 620;
      root.classList.toggle('typing', typing && innerWidth < innerHeight * 1.6);
      if (v.scale < 1.05 && Math.abs(innerHeight - v.height) > 40) { root.style.setProperty('--vh', v.height + 'px'); if (this.node.isConnected) scrollTo(0, 0); } else root.style.removeProperty('--vh');
      if (typing) this.down();
    };
    for (const e of ['resize', 'scroll']) v.addEventListener(e, fit); this.input.addEventListener('focus', () => setTimeout(fit, 250)); this.input.addEventListener('blur', () => setTimeout(fit, 80));
  }
  clear() { this.stop(); this.turns = []; this.topic = this.many = this.guide = null; this.log.classList.remove('room'); this.log.replaceChildren(); this.ways.replaceChildren(); this.head.replaceChildren(); this.live.replaceChildren(); this.input.value = ''; this.ask('', false); this.fit(); }
  deafen() { const s = this.stopEar; this.stopEar = null; if (s) { this.deaf = true; s(); this.deaf = false; } this.mic.classList.remove('on'); }
  stop() {
    this.id++; this.abort?.abort(); this.abort = null; this.deafen(); hush();
    for (const l of this.log.querySelectorAll('.thinking')) l.remove(); // 끊긴 '생각 중' 줄을 남기지 않는다
  }
  ask(hint, on = true) { this.hint = this.input.placeholder = hint; this.bar.hidden = !on; if (on) { this.fit(); this.notice(); } }
  /* 말하기 전에 AI라는 것을 알린다(인공지능기본법). 서버에 AI가 켜져 있을 때만 */
  notice() { if (caps.coach && !this.bar.hidden && !this.log.querySelector('.ai-note')) this.log.prepend(para(ko`코치의 대화는 AI가 만들어요. 틀릴 수 있으니 판에서 확인해 보고, 이름이나 연락처는 적지 마세요.`, 'small ai-note')); }
  fit() { const t = this.input; t.style.height = 'auto'; if (t.scrollHeight) t.style.height = Math.min(t.scrollHeight, 140) + 'px'; const has = Boolean(t.value.trim()); this.go.hidden = !has; this.mic.hidden = has || !canListen(); if (!has && !canListen()) this.go.hidden = false; }
  /* 맨 아래로. 새 말이 길면 그 첫 줄이 보이는 데서 멈춘다 */
  down(line) { requestAnimationFrame(() => { const L = this.log, end = L.scrollHeight - L.clientHeight; L.scrollTop = line?.isConnected ? Math.min(end, line.offsetTop - 6) : end; }); }
  tell(text) { this.live.append(para(text)); while (this.live.children.length > 3) this.live.firstChild.remove(); }
  /* 왼쪽 말풍선 하나. 같은 이가 이어서 말하면 사진과 이름을 되풀이하지 않는다 */
  line(by, p) {
    const last = this.log.lastElementChild, on = last?.classList.contains('c-line') && last.dataset.by === by;
    const l = el('div', {className: 'c-line' + (on ? ' on' : ''), data: {by}}, !on && face(by), !on && el('b', {className: 'name', textContent: cap(WHO[by])}), p); this.log.append(l); return l;
  }
  /* 말하기 직전의 점 셋 */
  typing(by = 'han') { const l = this.line(by, el('p', {className: 'dots3', aria: {hidden: 'true'}}, el('i'), el('i'), el('i'))); this.down(l); return l; }
  /* 코치나 기물의 말. 돌려주는 글 상자의 said는 소리가 끝나는 때다 */
  coach(text, {speak = true, more, quiet, by = 'han'} = {}) {
    const s = el('p', {textContent: text}), l = this.line(by, s); this.log.querySelector('.again')?.remove();
    l.append(el('button', {type: 'button', className: 'again', title: ko`다시 듣기`, aria: {label: ko`다시 듣기`}, onclick: () => voice(s.textContent, false, by)}, icon('sound')));
    if (speak) s.said = voice(text, more, by); if (!quiet) this.tell(by === 'han' ? text : `${cap(WHO[by])}. ${text}`); this.down(l); return s;
  }
  you(text, hand) { if (hand) for (const x of this.log.querySelectorAll('.hand')) x.remove(); const l = el('div', {className: 'u-line' + (hand ? ' hand' : '')}, el('p', {}, el('span', {className: 'sr', textContent: ko`나: `}), text)); this.log.append(l); this.down(l); }
  put(...nodes) { this.log.append(...nodes.filter(Boolean)); }
  offer(...ways) {
    const held = this.ways.contains(document.activeElement); this.ways.replaceChildren(...ways.filter(Boolean).map(([t, f, i, c]) => act(t, f, i, c)));
    if (held) (this.ways.querySelector('button') || (this.bar.hidden ? this.log : this.input)).focus({preventScroll: true}); // 누른 선택이 사라져도 키보드 자리를 잃지 않게
    if (ways.length) this.down(this.log.lastElementChild);
  }
  submit() { const t = this.input.value.trim(); if (!t) return this.input.focus(); this.input.value = ''; this.fit(); this.heard(t); }
  listen() {
    if (this.stopEar) return this.stopEar(); this.mic.classList.add('on'); this.mic.setAttribute('aria-label', ko`듣기 끝내기`); this.input.placeholder = ko`듣고 있어요. 떠오른 그대로 말해 주세요.`;
    const off = () => { this.stopEar = null; this.mic.classList.remove('on'); this.mic.setAttribute('aria-label', ko`말하기`); this.input.placeholder = this.hint; this.input.value = ''; this.fit(); };
    this.stopEar = listen({part: t => { this.input.value = t; this.input.style.height = 'auto'; this.input.style.height = Math.min(this.input.scrollHeight, 140) + 'px'; }, end: t => { off(); if (this.deaf) return; if (t) this.heard(t); else this.input.placeholder = ko`잘 안 들렸어요. 다시 말하거나 글로 써 주세요.`; }, fail: m => { off(); this.coach(m, {speak: false}); this.input.focus(); }});
  }
  /* 말로 수를 두거나, 판을 읽거나, 떠 있는 선택을 고른다. 처리했으면 true */
  hands(text) {
    const bare = t => t.toLowerCase().replace(/[\s.,!?'‘’]/g, ''), said = bare(text), way = said.length > 1 && [...this.ways.children].find(b => bare(b.textContent) === said || (said.length > 3 && bare(b.textContent).startsWith(said)));
    if (way) { this.you(text); way.click(); return true; }
    if (!board?.node.isConnected) return false;
    const want = said.replace(/^(please|canihave|giveme|showme|ineed)?(a|an|the)?(?=[a-z]{3})/, '').replace(/please$/, '').replace(/(좀)?(보여줘|줘|주세요|할래요?|할게요?|요)$/, ''), tool = want.length > 1 && [...board.node.parentNode.querySelectorAll('.toolbar button')].find(b => bare(b.getAttribute('aria-label') || b.textContent).endsWith(want));
    if (tool) { this.you(text); tool.click(); return true; }
    const read = readBoard(text, board.game, board.last, board.me || (board.flip ? 'b' : 'w')); if (read) { this.you(text); this.coach(read); return true; }
    // 아직 둘 수 없을 때 말한 수는 '이유'로 저장하지 않는다
    if (!board.onMove) { if (!board.trying || !readMove(text, new Chess(this.topic?.fen))) return false; this.you(text); this.coach(ko`지금 고른 수를 둘지 먼저 정해 주세요. 다른 수를 찾아보겠다고 하면 다시 고를 수 있어요.`); return true; }
    const one = this.many && narrow(text, this.many); this.many = null; const r = one ? {move: one} : readMove(text, board.game); if (!r) return false;
    this.you(text, Boolean(r.move)); if (r.move) { board.done(r.move); return true; }
    if (r.many) this.many = r.many; this.coach(r.ask || r.no); return true;
  }
  /* topic: {fen, m(없으면 아직 고르기 전), ask: 'why'|'question', last: {fen, m}(방금 둔 수), scene, src, gid, ply, foe(상대의 수), check(자기 말로 정리하는 중), ready(f)(답하기 직전), got(맞게 정리했는지), game: {id, ply}(명경기의 수), after()} */
  about(topic) { this.topic = topic; this.turns = []; }
  /* 명경기의 수를 처음 설명해 달라고 한다. 누구에게나 같은 답이라 서버가 만들어 둔 것을 준다 */
  async explain(text) { this.you(text); this.turns = []; this.topic.first = true; await this.answer(text, this.topic, false); }
  async heard(text) {
    if (inNeed(text)) { this.you(text); this.coach(care(), {speak: false}); return; } // 어느 화면에서든 먼저 살핀다
    if (this.guide) return this.guide(text); // 규칙을 배우는 동안에는 그 화면이 직접 알아듣는다
    if (this.hands(text)) return;
    let T = this.topic; this.you(text); if (!T) return;
    if (offTopic(text)) { this.coach(backToBoard()); return; } // 체스와 상관없는 말에는 AI를 부르지 않는다
    // 코치가 이유를 물었거나, 내 차례에 방금 둔 수의 이유를 말했을 때만 '이유'로 본다
    const back = !T.m && T.last && isReason(text); if (back) T = {...T, ...T.last, last: null, ask: 'why'};
    const why = Boolean(T.m && T.src && T.ask === 'why' && !this.topic.told && !isQuestion(text)); if (why) this.topic.told = true;
    await this.answer(text, T, why);
  }
  async answer(text, T, why) {
    this.abort?.abort(); for (const l of this.log.querySelectorAll('.thinking')) l.remove(); this.abort = new AbortController(); hush();
    const id = ++this.id, turns = this.turns, s = this.coach(ko`판을 다시 보고 있어요.`, {speak: false, quiet: true}), line = s.parentNode; line.classList.add('thinking'); let f, top;
    const keep = more => f && note(T.fen, T.m, f, T.src, {why: cut(text, 300), ...(T.gid ? {gid: T.gid, ply: T.ply} : {}), ...more});
    const first = T.first; T.first = false;
    if (!T.game) try { if (T.m) { f = await facts(T.fen, T.m); top = f.top; if (why) keep(); } else top = await look(T.fen); }
    catch { line.classList.remove('thinking'); s.textContent = ko`체스 엔진을 불러오지 못해서 지금은 판을 볼 수 없어요. 잠시 뒤 다시 말해 주세요.`; this.tell(s.textContent); return; }
    if (id !== this.id) return; if (f) T.ready?.(f); turns.push({role: 'user', content: cut(text, 700)});
    const body = T.game ? {kind: 'classic', game: T.game.id, ply: T.game.ply, scene: 'classic', turns: first ? [] : turns} : {kind: 'talk', fen: T.fen, scene: T.scene, elo: S.me.elo, top, turns, ...(T.shown === false ? {shown: false} : {}), ...(T.foe ? {foe: true} : {}), ...(T.check ? {check: true} : {}), ...(T.last && !T.m ? {last: {fen: T.last.fen, u: uci(T.last.m)}} : {}), ...(f ? {u: uci(T.m), mine: f.mine, grade: f.grade, theme: f.d.theme, theme_kind: f.d.kind} : {})};
    const said = await this.stream(s, body, id); if (id !== this.id) return;
    if (said.off) { turns.pop(); this.tell(said.text); if (why) { this.topic.told = false; keep({why: ''}); } }
    else if (said.ok) { if (why) keep({type: readHabit(said.raw)}); turns.push({role: 'assistant', content: said.text}); this.tell(said.text); if (T.check) T.got?.(readGot(said.raw)); this.count(said.left); }
    else {
      turns.pop(); if (T.game) { f = await facts(T.fen, T.m).catch(() => null); if (id !== this.id) return; } const own = this.plain(T, f);
      if (said.part) s.textContent = ko`${said.part}\n여기서 연결이 끊겼어요. 다시 물어봐 주세요.`; else { s.textContent = [said.why || ko`지금은 코치와 이야기할 수 없어요.`, own].filter(Boolean).join(' '); if (own) voice(own); }
      this.tell(s.textContent);
    }
    if (this.topic === T && !this.ways.children.length) T.after?.(); this.down(line);
  }
  /* 무료 대화가 얼마 남지 않았을 때만 알린다 */
  count(left) { this.log.querySelector('.left-note')?.remove(); if (left >= 0 && left <= 3) this.log.append(para(left ? ko`오늘 무료 대화가 ${left}번 남았어요.` : ko`오늘의 무료 대화를 모두 썼어요. 내일 다시 이야기할 수 있어요.`, 'small left-note')); }
  /* AI 없이 엔진 결과만으로 하는 말 */
  plain(T, f) {
    if (!f || T.shown === false) return ''; const best = doing(f.best), same = uci(f.best) === uci(T.m), theme = f.d.theme && f.d.theme !== 'plan';
    const mine = !T.foe && !T.game && theme && !same; let next = '';
    if (!same && f.mine.pv[1]) { const c = new Chess(T.fen); c.move(uci(T.m)); const r = c.move(mv(f.mine.pv[1])); if (r.captured || /[+#]/.test(r.san)) next = ko` 이 수 뒤에는 ${T.foe ? ko`나에게` : ko`상대에게`} ${josa(doing(r), '이', '가')} 있어요.`; }
    return ko`이 수는 ${gradeName(f.grade)}예요.${same ? ko` 엔진이 추천하는 수와 같아요.` : ko` 엔진은 ${josa(best, '을', '를')} 더 좋게 봐요.`}${mine ? ` ${phrase({theme: f.d.theme, kind: f.d.kind, ans: []})}.` : ''}${next}`;
  }
  /* 답을 받는 대로 보여 주고 문장마다 소리 내어 읽는다 */
  async stream(p, body, id = ++this.id) {
    const line = p.parentNode;
    if (!caps.coach && !host.ask) { line.classList.remove('thinking'); return {ok: false, why: ko`AI 코치가 아직 연결되지 않아서 엔진 결과만 알려 드려요.`}; }
    let spoken = 0, begun = false, shown = '', timer, stuck; const ctl = this.abort ||= new AbortController();
    const quiet = new Promise((_, no) => { stuck = () => { clearTimeout(timer); timer = setTimeout(() => { no(Object.assign(new Error('quiet'), {say: ko`코치의 답이 늦어지고 있어요.`})); ctl.abort(); }, QUIET); }; stuck(); });
    const flow = (raw, fin) => { const s = stripHabit(raw); if (!s) return; line.classList.remove('thinking'); p.textContent = shown = s; const r = s.slice(spoken), e = fin ? r.length : Math.max(...['. ', '? ', '! '].map(x => r.lastIndexOf(x))) + 1, part = r.slice(0, e).trim(); if (e > 0 && part) { spoken += e; voice(part, begun); begun = true; } if (this.log.contains(line)) this.down(line); };
    let live = true, end = {};
    try { const raw = await Promise.race([askCoach(body, t => { stuck(); if (live && id === this.id) flow(t); }, ctl.signal, o => { end = o; }), quiet]); if (id === this.id) flow(raw, true); return {ok: true, raw, text: stripHabit(raw) || ko`네.`, off: end.off, left: end.left}; }
    catch (e) { line.classList.remove('thinking'); return {ok: false, why: e.say, part: shown}; }
    finally { live = false; clearTimeout(timer); if (this.abort === ctl) this.abort = null; }
  }
}
