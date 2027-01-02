// 듣기, 말하기, 소리. host는 시안 화면처럼 마이크를 다른 방식으로 쓰는 곳에서 바꿔 끼운다.
import {S, save} from './state.js';
import {ko, lang, locale} from './lang.js';
import {send} from './analytics.js';
export const host = {ear: null, speak: null, hush: null, ask: null};
export const caps = {voice: false, coach: false};

/* 말하기: 서버 목소리(ElevenLabs)가 있으면 그것을, 없으면 브라우저 목소리를 쓴다 */
let queue = Promise.resolve(), ticket = 0, playing = null, loading = new AbortController();
export function hush() { ticket++; loading.abort(); loading = new AbortController(); host.hush?.(); playing?.pause(); playing = null; queue = Promise.resolve(); window.speechSynthesis?.cancel(); }
/* 다 읽으면 끝나는 약속을 돌려준다. 소리가 나지 않거나 끝을 알 수 없으면 null. who는 말하는 기물이다 */
export function voice(text, more, who) {
  if (!S.sound || !text) return null; if (!more) hush(); if (host.speak) { host.speak(text, more); return null; }
  const id = ticket; if (!caps.voice) return browserVoice(text, who);
  const load = fetch('/api/voice', {method: 'POST', signal: loading.signal, headers: {'content-type': 'application/json'}, body: JSON.stringify({text: text.slice(0, 400).toWellFormed?.() ?? text.slice(0, 400)})}).then(r => r.ok ? r.blob() : null).catch(() => null);
  queue = queue.then(async () => { const b = await load; if (id !== ticket) return; if (!b) return browserVoice(text, who);
    const url = URL.createObjectURL(b), a = playing = new Audio(url); await new Promise(ok => { a.onended = a.onpause = a.onerror = ok; a.play().catch(ok); }); URL.revokeObjectURL(url); });
  return queue;
}
// 브라우저 목소리는 하나뿐이라 높낮이로 기물을 구별한다
const PITCH = {han: 1.15, wr: .8, wb: 1, wn: 1.3, wq: 1.05, wk: .72, bp: .85, br: .6, bb: .7, bk: .5};
function browserVoice(text, who) {
  if (!window.speechSynthesis) return null; const v = speechSynthesis.getVoices().filter(v => v.lang.startsWith(lang())), u = new SpeechSynthesisUtterance(text);
  u.lang = locale(); u.voice = v.find(v => /natural|online|google|premium|enhanced/i.test(v.name)) || v[0] || null; if (PITCH[who]) u.pitch = PITCH[who];
  return new Promise(ok => { u.onend = u.onerror = ok; speechSynthesis.speak(u); });
}
/* 지금 화면에서 소리가 실제로 날 수 있는지. 말풍선을 말하는 속도에 맞출지 읽는 속도에 맞출지 정한다 */
export const speaks = () => Boolean(S.sound && (host.speak || caps.voice || (navigator.userActivation?.hasBeenActive !== false && window.speechSynthesis?.getVoices().some(v => v.lang.startsWith(lang())))));
export function toggleSound() { S.sound = !S.sound; save(); if (!S.sound) hush(); return S.sound; }

/* 나무 기물이 판에 닿는 소리 */
let ac;
export function clack(hard) { if (!S.sound || navigator.userActivation?.hasBeenActive === false) return; try { ac ??= new AudioContext(); const n = ac.sampleRate * .07, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * .11));
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = hard ? 1500 : 950; f.Q.value = 1.4; g.gain.value = .5; s.connect(f).connect(g).connect(ac.destination); s.start(); } catch {} }

/* 듣기. on은 {part, final, end, fail}. 멈추는 함수를 돌려준다 */
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = () => Boolean(host.ear || Recognition);
export function listen(on) {
  hush(); if (host.ear) return host.ear(on);
  const r = new Recognition(); let words = '', timer, over = false; r.lang = locale(); r.interimResults = true; r.continuous = true;
  const end = () => { if (over) return; over = true; clearTimeout(timer); try { r.stop(); } catch {} on.end(words.trim()); };
  r.onresult = e => { let part = ''; words = ''; for (const x of e.results) x.isFinal ? words += x[0].transcript + ' ' : part += x[0].transcript; on.part((words + part).trim()); clearTimeout(timer); timer = setTimeout(end, part ? 3000 : 1700); };
  r.onerror = e => { if (over) return; if (e.error === 'no-speech' || e.error === 'aborted') return end(); over = true; clearTimeout(timer); on.fail(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? ko`마이크가 막혀 있어요. 주소창 옆에서 마이크를 허용하거나 글로 써 주세요.` : ko`마이크를 켜지 못했어요. 글로 써 주세요.`); };
  r.onend = end; try { r.start(); } catch { over = true; on.fail(ko`마이크를 켜지 못했어요. 글로 써 주세요.`); } return end;
}

/* 코치에게 묻기. 답이 오는 대로 onText에 전체 글을 넘긴다.
   첫 글자나 다음 글자가 오래 오지 않거나 연결이 끊기면 그만두고, 그때까지 받은 글을 오류의 part에 담는다 */
const FIRST = {talk: 15_000}, SLOW_FIRST = 30_000, GAP = 12_000;
export async function askCoach(body, onText, signal, onEnd) {
  if (host.ask) return host.ask(body, onText);
  const from = Date.now(), tell = more => send('coach_reply', {kind: body.kind, scene: body.scene, seconds: Math.round((Date.now() - from) / 1000), ...more});
  const stop = new AbortController(), quit = () => stop.abort(); let all = '', timer, late = false;
  const wait = ms => { clearTimeout(timer); timer = setTimeout(() => { late = true; stop.abort(); }, ms); };
  const fail = (why, say) => Object.assign(new Error(why), {say, part: all, cut: Boolean(all)});
  if (signal?.aborted) quit(); signal?.addEventListener('abort', quit, {once: true});
  try {
    wait(FIRST[body.kind] || SLOW_FIRST);
    const r = await fetch('/api/coach', {method: 'POST', signal: stop.signal, headers: {'content-type': 'application/json'}, body: JSON.stringify({...body, lang: lang()})});
    if (!r.ok) throw fail('coach', (await r.json().catch(() => ({}))).error);
    const dec = new TextDecoder(), rd = r.body.getReader(); let buf = '';
    for (;;) {
      const {value, done} = await rd.read(); buf += dec.decode(value, {stream: !done}); const L = buf.split('\n'); buf = L.pop();
      for (const l of L) {
        if (!l) continue; const o = JSON.parse(l);
        if (o.t) { wait(GAP); onText(all += o.t); }
        if (o.wait) { wait(FIRST.talk); onText(all); } // 서버가 틀린 문장을 빼고 이어서 묻는 중
        if (o.done) { tell({ok: true, fixed: o.fixed || 0, ...(o.off ? {off: true} : {})}); onEnd?.(o); return all; }
        if (o.error) throw fail(o.error, o.error === 'busy' ? ko`코치에게 질문이 몰리고 있어요. 조금 뒤에 다시 물어봐 주세요.` : '');
      }
      if (done) throw fail('cut', all ? ko`여기서 연결이 끊겼어요.` : '');
    }
  } catch (e) {
    if (!signal?.aborted || late) tell({ok: false, why: late ? 'late' : e.part !== undefined ? e.message : 'cut'});
    if (late) throw fail('late', all ? ko`여기서 연결이 끊겼어요.` : ko`코치의 답이 늦어지고 있어요.`);
    if (e.part !== undefined || signal?.aborted) throw e; // 이미 정리한 오류이거나 화면이 그만둔 것
    throw fail('cut', all ? ko`여기서 연결이 끊겼어요.` : navigator.onLine === false ? ko`인터넷에 연결되지 않았어요.` : '');
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', quit); }
}
