// 목소리(ElevenLabs). 요금이 글자 수대로 나가므로, 이 사이트가 실제로 하는 말만 읽는다.
// 읽어 주는 글: (1) 코치가 방금 한 답의 일부, (2) 화면 코드에 있는 낱말로만 이루어진 고정 대사
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {config} from './config.js';

export const voiceReady = () => Boolean(config.elevenKey && config.elevenVoice);

const flat = t => String(t).replace(/[\s*#]+/g, '');
const said = []; // 최근 코치 답. 받는 중인 답도 바로 읽을 수 있게 {text}를 계속 늘린다
export function speaking() { const s = {text: ''}; said.push(s); if (said.length > 400) said.shift(); return t => { s.text += flat(t); }; }

/* 화면 코드의 따옴표 안에 있는 한국어 낱말과, 영어 문장 파일에 있는 영어 낱말 모음 */
const JS = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/js');
const ENDINGS = ['을', '를', '이', '가', '은', '는', '과', '와', '으로', '로', '이에요', '예요', '이', '도', '만', '에', '의', '에서', '까지', '부터', '이라', '라', '이고', '고'];
const split = t => String(t).match(/[가-힣]+|[A-Za-zÀ-ÿ]+[1-8]?|\d+/g) || [];
const ENGLISH = /^(en|en-archive|en-faq|moves-en|words|moves|tactics|course)\.js$/; let words;
function known(word) {
  if (!words) {
    words = new Set(); const read = d => { for (const e of fs.readdirSync(d, {withFileTypes: true})) { const f = path.join(d, e.name); if (e.isDirectory()) read(f); else if (e.name.endsWith('.js') && e.name !== 'puzzles.js') for (const w of split(fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, ' '))) if (/[가-힣]/.test(w) || ENGLISH.test(e.name)) words.add(w.toLowerCase()); } };
    read(JS);
  }
  if (/^\d{1,4}$/.test(word) || /^[a-h][1-8]$/.test(word) || /^(Elo|AI|EasyMate|Chess|com|Lichess|PGN)$/.test(word) || words.has(word.toLowerCase())) return true;
  return ENDINGS.some(e => word.length > e.length && word.endsWith(e) && words.has(word.slice(0, -e.length)));
}
export function allowed(text) {
  const t = flat(text); if (!t) return false;
  if (said.some(s => s.text.includes(t))) return true;
  const w = split(text); return w.length > 0 && w.every(known) && !/[^\s가-힣A-Za-zÀ-ÿ0-9.,?!'"‘’“”:;()+\-–~…%·/]/.test(text);
}

/* 고정 대사는 자주 되풀이되므로 만든 소리를 잠시 두고 다시 쓴다 */
const kept = new Map(), ROOM = 12e6; let size = 0;
export const heard = text => { const b = kept.get(text); if (b) { kept.delete(text); kept.set(text, b); } return b; };
function keep(text, b) { if (kept.has(text)) return; kept.set(text, b); size += b.length; for (const [k, v] of kept) { if (size <= ROOM) break; kept.delete(k); size -= v.length; } }
const send = (res, b) => res.writeHead(200, {'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=86400'}).end(b);

export async function speak(text, res) {
  const old = heard(text); if (old) return send(res, old);
  const stop = new AbortController(); res.on('close', () => { if (!res.writableEnded) stop.abort(); }); // 화면이 읽기를 멈추면 만들기도 멈춘다
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(/[가-힣]/.test(text) ? config.elevenVoice : config.elevenVoiceEn)}?output_format=mp3_44100_64`, {
      method: 'POST', signal: AbortSignal.any([stop.signal, AbortSignal.timeout(20_000)]), headers: {'xi-api-key': config.elevenKey, 'content-type': 'application/json'},
      body: JSON.stringify({text, model_id: config.elevenModel}),
    });
    if (!r.ok) { console.warn('voice failed:', r.status); res.writeHead(502).end(); return; }
    const b = Buffer.from(await r.arrayBuffer()); keep(text, b); send(res, b);
  } catch (e) { if (stop.signal.aborted) return; console.warn('voice failed:', e.name); res.writeHead(502).end(); }
}
