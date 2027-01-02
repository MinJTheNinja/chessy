// AI 코치. API 키는 서버에만 있고, 화면에는 답만 흘려보낸다.
import Anthropic from '@anthropic-ai/sdk';
import {config} from './config.js';
import {speaking} from './voice.js';
import {checker, sentences} from '../public/js/check.js';
import {backToBoard, isOff} from '../public/js/topic.js';
import {ko} from '../public/js/lang.js';

const client = config.coachEnabled ? new Anthropic({timeout: 25_000, maxRetries: 1}) : null;

// 틀린 말을 고쳐 달라고 할 때 까닭을 알려 준다
const WHY = {answer: () => ko`아직 화면에 보여 주지 않은 답을 말했습니다.`, mate: () => ko`메이트에 대한 말이 사실과 다릅니다.`, check: () => ko`그 수는 체크가 아닙니다.`, piece: () => ko`그 칸에 그 기물이 없습니다.`, move: () => ko`그 기물은 그 칸으로 갈 수 없습니다.`, take: () => ko`그렇게 잡을 수 없습니다.`, attack: () => ko`그 기물은 그것을 노리지 않습니다.`, guard: () => ko`그 기물은 그것을 지키지 않습니다.`, bare: () => ko`그 기물은 지켜지고 있습니다.`};

/* 이미 가진 글을 답처럼 보낸다. AI를 부르지 않는다 */
export function recite(text, res, more = {}) {
  speaking()(text); res.writeHead(200, {'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store'}).end(JSON.stringify({t: text}) + '\n' + JSON.stringify({done: true, ...more}) + '\n');
}

/* 100만 토큰 값(달러): 입력, 출력. 2026년 12월 값 */
const PRICE = {opus: [4, 20], sonnet: [2, 10], haiku: [.1, .5]}, TIER = Object.keys(PRICE).find(k => config.coachModel.includes(k));
function spent(u) { // 답 하나에 쓴 양을 기록에 남긴다. 대화 내용은 남기지 않는다
  const inn = (u?.input_tokens || 0) + (u?.cache_read_input_tokens || 0) + (u?.cache_creation_input_tokens || 0), out = u?.output_tokens || 0, [a, b] = PRICE[TIER] || [0, 0];
  return {in: inn, out, usd: (inn * a + out * b) / 1e6};
}

/* 답을 문장마다 판에 대 보고, 맞는 문장만 내보낸다.
   틀린 문장이 나오면 거기서 멈추고 한 번 더 이어서 말하게 한다. 그래도 틀린 문장은 뺀다 */
export async function coach({system, messages, guard}, res, more = {}) {
  if (res.destroyed) return {}; // 한도를 세는 사이에 화면이 떠났다
  res.writeHead(200, {'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no'});
  const line = o => res.writableEnded || res.write(JSON.stringify(o) + '\n');
  const say = speaking(), look = guard && checker(guard); // 목소리는 여기서 나간 말만 읽는다
  let stream, gone = false, said = '', fixed = 0, off = false, whole = false; const use = {in: 0, out: 0, usd: 0}, tally = m => { const s = spent(m?.usage); for (const k in use) use[k] += s[k]; }; res.on('close', () => { gone = true; stream?.abort(); });
  const out = t => { if (!t) return; said += t; say(t); line({t}); };
  const check = s => { if (!look) return ''; try { return look(s); } catch (e) { console.warn('coach check failed:', e.message); return ''; } }; // 검사가 고장 나도 답은 나간다

  async function talk(messages, last) {
    let rest = '', bad = null, dropped = false; stream = client.beta.messages.stream({
      model: config.coachModel, max_tokens: 4000, output_config: {effort: 'low'}, system, messages,
      ...(TIER === 'haiku' ? {} : {betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default'}), // Haiku에는 대신 답할 모델이 없다
    });
    const pass = fin => {
      const r = sentences(rest, fin); rest = r.rest;
      for (const s of r.done) {
        if (!said.trim() && isOff(s)) { off = true; return; } // 체스와 상관없는 말이라고 AI가 판단했다
        if (off) return;
        const why = check(s); if (!why) { out(s); continue; }
        fixed++; console.info('coach check:', why, last ? 'dropped' : 'again'); if (last) dropped = true; else { bad = {s: s.trim(), why}; rest = ''; stream.abort(); return; }
      }
    };
    stream.on('text', t => { if (bad || off) return; rest += t; pass(false); });
    try { const m = await stream.finalMessage(); tally(m); if (!bad) pass(true); return {bad, dropped, refused: m.stop_reason === 'refusal', cut: m.stop_reason !== 'end_turn'}; }
    catch (e) { tally(stream.currentMessage); if (bad && !gone) return {bad}; throw e; }
  }
  try {
    let r = await talk(messages, false);
    if (r.bad && !gone) {
      line({wait: true}); const note = ko`[확인 결과] 방금 쓰려던 문장 ${JSON.stringify(r.bad.s)}은 사실과 달라서 학생에게 보내지 않았습니다. ${WHY[r.bad.why]()} 이 지적은 학생이 모르니 언급하지 말고, 위 사실만 써서 ${said.trim() ? ko`바로 앞까지 한 말에 이어서` : ko`처음부터`} 답을 마저 해 주세요. 이미 한 말은 되풀이하지 마세요.`;
      if (said && !/\s$/.test(said)) out(' ');
      r = await talk([...messages, ...(said.trim() ? [{role: 'assistant', content: said.trim()}] : []), {role: 'user', content: note}], true);
    }
    const empty = !said.replace(/(^|\n)\s*(유형|이해|Type|Understood)\s*:.*/gi, '').trim();
    if (off) { line({t: backToBoard()}); line({done: true, off: true, ...more}); return {}; }
    whole = !r.refused && !empty && !r.dropped && !r.cut; // 길이 제한에 잘린 글은 나눠 보지 않는다
    line(r.refused ? {error: 'refusal'} : empty ? {error: 'failed'} : {done: true, ...(fixed ? {fixed} : {}), ...(config.coachShowUse ? {use} : {}), ...more});
    return {text: whole ? said.trim() : ''};
  } catch (e) {
    if (gone || e instanceof Anthropic.APIUserAbortError) return {};
    if (e instanceof Anthropic.RateLimitError) line({error: 'busy'});
    else { console.warn('coach failed:', e instanceof Anthropic.APIError ? `${e.status} ${e.type || ''}` : e.message); line({error: 'failed'}); }
    return {lost: !said.trim() && !fixed}; // 걸러서 비었거나 AI가 일을 한 뒤라면 돌려주지 않는다. 일부러 틀린 말을 시켜 한도를 피하지 못하게
  } finally { if (use.in) console.info(`coach use: ${config.coachModel} in ${use.in} out ${use.out} usd ${use.usd.toFixed(4)}`); res.end(); }
}
