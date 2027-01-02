// 켜져 있는 코치에게 대표 장면 30개를 물어보고, 답과 걸린 시간을 모아 글로 적는다. 질문마다 실제 요금이 나간다.
//   node tools/coach-eval.mjs --url http://localhost:3000 [--lang en|ko|both] [--only free-pawn,skewer] [--out report.md]
// 로컬 서버를 COACH_DAILY_GUEST=100 COACH_SHOW_USE=1로 켜고 거기에 묻는다. COACH_MODEL을 바꿔 켜면 모델끼리 답과 값을 견줄 수 있다.
import {readFileSync, writeFileSync} from 'node:fs';
import list from '../test/coach/list.mjs';
import {buildCoach, stripHabit} from '../public/js/prompt.js';
import {checker, sentences} from '../public/js/check.js';
import {speakIn} from '../server/lang.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const url = arg('url'), langs = {both: ['ko', 'en']}[arg('lang', 'en')] || [arg('lang', 'en')], only = arg('only')?.split(','), out = arg('out', 'coach-report.md');
if (!url) { console.error('--url이 필요해요.'); process.exit(1); }
const facts = JSON.parse(readFileSync(new URL('../test/coach/scenes.json', import.meta.url))), rows = [];
for (const s of list.filter(s => !only || only.includes(s.id))) for (const lang of langs) {
  const why = s.why[lang === 'ko' ? 0 : 1], body = {kind: 'talk', lang, fen: s.fen, scene: s.scene || 'game', elo: 900, grade: '아쉬운 수', ...facts[s.id], ...(s.u ? {u: s.u} : {}), ...(s.foe ? {foe: true} : {}), ...(s.shown === false ? {shown: false} : {}), turns: [{role: 'user', content: why}]};
  const from = Date.now(); let first = 0, text = '', end = {};
  const r = await fetch(url + '/api/coach', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)});
  if (!r.ok) { console.error(s.id, r.status, (await r.json().catch(() => ({}))).error); if (r.status === 429 || r.status === 503) break; continue; }
  let buf = ''; for await (const b of r.body.pipeThrough(new TextDecoderStream())) { buf += b; const L = buf.split('\n'); buf = L.pop(); for (const l of L.filter(Boolean)) { const o = JSON.parse(l); if (o.t) { first ||= Date.now() - from; text += o.t; } else end = {...end, ...o}; } }
  const look = checker(speakIn(lang, () => buildCoach(body)).guard), left = sentences(stripHabit(text), true).done.filter(look);
  rows.push({s, lang, why, text: stripHabit(text), first, all: Date.now() - from, end, left}); console.log(s.id, lang, end.error || 'ok', `${Date.now() - from}ms`, `fixed ${end.fixed || 0}`);
  await new Promise(ok => setTimeout(ok, 5200)); // 1분에 12번까지만 받는다
}
const ok = rows.filter(r => r.end.done), mid = L => [...L].sort((a, b) => a - b)[L.length >> 1] || 0;
writeFileSync(out, `# 코치 시험\n\n답 ${ok.length}/${rows.length}, 고쳐 말한 답 ${ok.filter(r => r.end.fixed).length}, 첫 글자까지 ${mid(ok.map(r => r.first))}ms, 끝까지 ${mid(ok.map(r => r.all))}ms (가운데 값), 값 모두 ${ok.reduce((n, r) => n + (r.end.use?.usd || 0), 0).toFixed(3)}달러\n\n검사기가 보지 못하는 잘못도 있으니 아래 답을 사람이 읽고 채점한다.\n\n` + rows.map(r => `## ${r.s.id} (${r.lang})\n\n${r.s.fen}${r.s.u ? `, ${r.s.u}` : ''}\n\n> ${r.why}\n\n${r.text || `(${r.end.error})`}\n${r.end.fixed ? `\n고쳐 말함: ${r.end.fixed}번\n` : ''}`).join('\n'));
console.log(out); process.exit(0);
