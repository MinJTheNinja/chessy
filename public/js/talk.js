// 코치와의 대화. 화면 오른쪽에 늘 있고, 언제든 말하거나 쓸 수 있다.
import {el, icon, act, img} from './ui.js';
import {S} from './state.js';
import {facts, analyse} from './engine.js';
import {note} from './notes.js';
import {uci} from './tactics.js';
import {say, themeName, josa} from './words.js';
import {stripHabit, readHabit} from './prompt.js';
import {voice, hush, listen, canListen, askCoach, caps, host} from './voice.js';

export class Talk {
  constructor() {
    this.head = el('div', {className: 'talk-head'}); this.log = el('div', {className: 'log', aria: {live: 'polite'}}); this.ways = el('div', {className: 'ways'});
    this.input = el('textarea', {rows: 1, id: 'say', aria: {label: '코치에게 말하기'}, oninput: () => this.fit(), onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.submit(); } }});
    this.mic = el('button', {type: 'button', className: 'mic', onclick: () => this.listen(), aria: {label: '말하기'}}, icon('mic')); this.go = el('button', {type: 'submit', className: 'mic send', hidden: true, aria: {label: '보내기'}}, icon('send'));
    this.bar = el('form', {className: 'bar', onsubmit: e => { e.preventDefault(); this.submit(); }}, this.input, this.mic, this.go);
    this.node = el('section', {className: 'talk', aria: {label: '코치와 대화'}}, this.head, this.log, this.ways, this.bar); this.id = 0; this.clear();
  }
  clear() { this.stop(); this.turns = []; this.topic = null; this.log.replaceChildren(); this.ways.replaceChildren(); this.head.replaceChildren(); this.input.value = ''; this.ask('', false); this.fit(); }
  stop() { this.id++; this.abort?.abort(); this.abort = null; const s = this.stopEar; this.stopEar = null; if (s) { this.deaf = true; s(); this.deaf = false; } this.mic.classList.remove('on'); hush(); }
  ask(hint, on = true) { this.hint = this.input.placeholder = hint; this.bar.hidden = !on; if (on) this.fit(); }
  fit() { const t = this.input; t.style.height = 'auto'; if (t.scrollHeight) t.style.height = Math.min(t.scrollHeight, 140) + 'px'; const has = Boolean(t.value.trim()); this.go.hidden = !has; this.mic.hidden = has || !canListen(); if (!has && !canListen()) this.go.hidden = false; }
  down() { requestAnimationFrame(() => { this.log.scrollTop = this.log.scrollHeight; }); }
  /* 코치의 말. face면 한칸이가 함께 나온다 */
  coach(text, {speak = true, face, more} = {}) { const s = el('p', {textContent: text}), l = el('div', {className: 'c-line' + (face ? ' face' : '')}, face && img(face, '', 'who'), s); this.log.append(l); if (speak) voice(text, more); this.down(); return s; }
  you(text) { this.log.append(el('div', {className: 'u-line'}, el('p', {textContent: text}))); this.down(); }
  put(...nodes) { this.log.append(...nodes.filter(Boolean)); this.down(); }
  offer(...ways) { this.ways.replaceChildren(...ways.filter(Boolean).map(([t, f, i, c]) => act(t, f, i, c))); }
  submit() { const t = this.input.value.trim(); if (!t) return this.input.focus(); this.input.value = ''; this.fit(); this.heard(t); }
  listen() {
    if (this.stopEar) return this.stopEar(); this.mic.classList.add('on'); this.mic.setAttribute('aria-label', '듣기 끝내기'); this.input.placeholder = '듣고 있어요. 떠오른 그대로 말해 주세요.';
    const off = () => { this.stopEar = null; this.mic.classList.remove('on'); this.mic.setAttribute('aria-label', '말하기'); this.input.placeholder = this.hint; this.input.value = ''; this.fit(); };
    this.stopEar = listen({part: t => { this.input.value = t; this.input.style.height = 'auto'; this.input.style.height = Math.min(this.input.scrollHeight, 140) + 'px'; }, end: t => { off(); if (this.deaf) return; if (t) this.heard(t); else this.input.placeholder = '잘 안 들렸어요. 다시 말하거나 글로 써 주세요.'; }, fail: m => { off(); this.input.placeholder = m; this.input.focus(); }});
  }
  /* topic: {fen, m(없으면 아직 고르기 전), scene, src, after()} */
  about(topic) { this.topic = topic; this.turns = []; }
  async heard(text) {
    this.you(text); const T = this.topic, id = ++this.id; if (!T) return; this.ways.replaceChildren(); this.abort?.abort(); this.abort = new AbortController(); hush();
    const p = this.coach('판을 다시 보고 있어요.', {speak: false}); p.parentNode.classList.add('thinking'); let f, top;
    try { if (T.m) { f = await facts(T.fen, T.m); top = f.top; } else top = await analyse(T.fen, {multi: 3}); } catch { p.textContent = '체스 엔진을 불러오지 못했어요. 새로고침한 뒤 다시 해 주세요.'; T.after?.(); return; }
    if (id !== this.id) return; this.turns.push({role: 'user', content: text.slice(0, 700)});
    const body = {kind: 'talk', fen: T.fen, scene: T.scene, elo: S.me.elo, top, turns: this.turns, ...(f ? {u: uci(T.m), mine: f.mine, grade: f.grade, theme: f.d.theme, theme_kind: f.d.kind} : {})};
    let type = ''; const first = this.turns.length === 1;
    const said = await this.stream(p, body, id); if (id !== this.id) return;
    if (said.ok) { type = readHabit(said.raw); this.turns.push({role: 'assistant', content: said.text}); }
    else { this.turns.pop(); const s = f ? `이 수는 ${f.grade}예요.${uci(f.best) === uci(T.m) ? '' : ` 엔진은 ${josa(say(f.best).split(',')[0], '을', '를')} 더 좋게 봐요.`}${f.d.theme && f.d.theme !== 'plan' ? ` ${f.d.kind === 'missed' ? '놓친' : '허용한'} 전술은 ${themeName(f.d.theme)}예요.` : ''}` : ''; p.textContent = [said.why || '지금은 코치와 이야기할 수 없어요.', s].filter(Boolean).join(' '); if (s) voice(s); }
    if (f && first && T.src) note(T.fen, T.m, f, T.src, {why: text.slice(0, 300), type}); T.after?.(); this.down();
  }
  /* 답을 받는 대로 보여 주고 문장마다 소리 내어 읽는다 */
  async stream(p, body, id = ++this.id) {
    if (!caps.coach && !host.ask) { p.parentNode.classList.remove('thinking'); return {ok: false, why: 'AI 코치가 아직 연결되지 않아서 엔진 결과만 알려 드려요.'}; }
    let spoken = 0, begun = false;
    const flow = (raw, fin) => { const s = stripHabit(raw); if (!s) return; p.parentNode.classList.remove('thinking'); p.textContent = s; const r = s.slice(spoken), e = fin ? r.length : Math.max(...['. ', '? ', '! '].map(x => r.lastIndexOf(x))) + 1, part = r.slice(0, e).trim(); if (e > 0 && part) { spoken += e; voice(part, begun); begun = true; } this.down(); };
    try { const raw = await askCoach(body, t => { if (id === this.id) flow(t); }, this.abort?.signal); if (id === this.id) flow(raw, true); return {ok: true, raw, text: stripHabit(raw) || '네.'}; }
    catch (e) { p.parentNode.classList.remove('thinking'); return {ok: false, why: e.say}; }
  }
}
