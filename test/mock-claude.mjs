// Claude API를 흉내 내는 서버. 요청 모양을 검사하고 정해 둔 답을 흘려보낸다
import http from 'node:http';
export const seen = [];
export const mock = http.createServer(async (req, res) => {
  let b = ''; for await (const c of req) b += c; const body = JSON.parse(b); seen.push({url: req.url, beta: req.headers['anthropic-beta'], body});
  if (body.messages.at(-1).content.includes('거절시험')) return stream(res, [], 'refusal');
  const all = JSON.stringify(body.messages);
  if (all.includes('딴말시험')) return stream(res, ['OF', 'F'], 'end_turn');
  if (all.includes('이야기할 수: 21수째')) return stream(res, ['나이트가 g7의 폰을 잡으며 체크해요. ', '킹을 구석으로 모는 수로 보여요.'], 'end_turn');
  if (all.includes('이야기할 수: 22수째')) return stream(res, ['킹을 구석으로 모는 수로 보여요. '], 'max_tokens');
  if (all.includes('전부거짓시험')) return stream(res, ['e5의 룩이 위험해요. '], 'end_turn');
  if (all.includes('고집시험')) return stream(res, ['킹을 챙긴 건 좋아요. ', 'e5의 룩이 위험해요. '], 'end_turn');
  if (all.includes('거짓시험')) return stream(res, all.includes('확인 결과') ? ['상대는 이제 e5로 나올 거예요. ', '어떻게 답할까요?\n유형: 상대 응수'] : ['가운데를 잡은 건 ', '좋아요. d4의 나이트가 ', '위험해요. 그래서 물러나야 해요.\n유형: 계산'], 'end_turn');
  stream(res, ['킹을 먼저 챙긴 건 좋은 ', '습관이에요. 그런데 상대가 ', '다음에 무엇을 노리나요?\n유형: 상대 응수'], 'end_turn');
});
async function stream(res, parts, stop) {
  res.writeHead(200, {'content-type': 'text/event-stream'}); const ev = (type, d) => res.write(`event: ${type}\ndata: ${JSON.stringify({type, ...d})}\n\n`);
  ev('message_start', {message: {id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, stop_sequence: null, usage: {input_tokens: 10, output_tokens: 1}}});
  ev('content_block_start', {index: 0, content_block: {type: 'text', text: ''}});
  for (const text of parts) { ev('content_block_delta', {index: 0, delta: {type: 'text_delta', text}}); await new Promise(r => setTimeout(r, 30)); }
  ev('content_block_stop', {index: 0}); ev('message_delta', {delta: {stop_reason: stop, stop_sequence: null}, usage: {output_tokens: 20}}); ev('message_stop', {}); res.end();
}
if (process.argv[1].endsWith('mock-claude.mjs')) mock.listen(8199);
