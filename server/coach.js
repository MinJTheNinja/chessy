// AI 코치와 목소리. API 키는 서버에만 있고, 화면에는 답만 흘려보낸다.
import Anthropic from '@anthropic-ai/sdk';
import {config} from './config.js';


const client = config.coachEnabled ? new Anthropic({timeout: 45_000, maxRetries: 1}) : null;

export async function coach({system, messages}, res) {
  res.writeHead(200, {'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no'});
  const line = o => res.writableEnded || res.write(JSON.stringify(o) + '\n');
  const stream = client.beta.messages.stream({
    model: config.coachModel, max_tokens: 4000, output_config: {effort: 'low'}, system, messages,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
  });
  res.on('close', () => stream.abort());
  stream.on('text', t => line({t}));
  try {
    const m = await stream.finalMessage();
    line(m.stop_reason === 'refusal' ? {error: 'refusal'} : {done: true});
  } catch (e) {
    if (e instanceof Anthropic.APIUserAbortError) return;
    if (e instanceof Anthropic.RateLimitError) line({error: 'busy'});
    else { console.warn('coach failed:', e instanceof Anthropic.APIError ? `${e.status} ${e.type || ''}` : e.message); line({error: 'failed'}); }
  } finally { res.end(); }
}

export const voiceReady = () => Boolean(config.elevenKey && config.elevenVoice);
export async function speak(text, res) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(config.elevenVoice)}?output_format=mp3_44100_64`, {
    method: 'POST', signal: AbortSignal.timeout(20_000), headers: {'xi-api-key': config.elevenKey, 'content-type': 'application/json'},
    body: JSON.stringify({text, model_id: config.elevenModel}),
  });
  if (!r.ok) { console.warn('voice failed:', r.status); res.writeHead(502).end(); return; }
  res.writeHead(200, {'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=86400'}).end(Buffer.from(await r.arrayBuffer()));
}
