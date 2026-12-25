// AI 코치. API 키는 서버에만 있고, 화면에는 답만 흘려보낸다.
import Anthropic from '@anthropic-ai/sdk';
import {config} from './config.js';
import {speaking} from './voice.js';

const client = config.coachEnabled ? new Anthropic({timeout: 25_000, maxRetries: 1}) : null;

export async function coach({system, messages}, res) {
  if (res.destroyed) return; // 한도를 세는 사이에 화면이 떠났다
  res.writeHead(200, {'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no'});
  const line = o => res.writableEnded || res.write(JSON.stringify(o) + '\n');
  const stream = client.beta.messages.stream({
    model: config.coachModel, max_tokens: 4000, output_config: {effort: 'low'}, system, messages,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
  });
  const say = speaking(); // 목소리는 여기서 나간 말만 읽는다
  res.on('close', () => stream.abort());
  stream.on('text', t => { say(t); line({t}); });
  try {
    const m = await stream.finalMessage();
    line(m.stop_reason === 'refusal' ? {error: 'refusal'} : {done: true});
  } catch (e) {
    if (e instanceof Anthropic.APIUserAbortError) return;
    if (e instanceof Anthropic.RateLimitError) line({error: 'busy'});
    else { console.warn('coach failed:', e instanceof Anthropic.APIError ? `${e.status} ${e.type || ''}` : e.message); line({error: 'failed'}); }
  } finally { res.end(); }
}
