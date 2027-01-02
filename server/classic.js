// 명경기 한 수의 설명. 첫 설명은 누구에게나 같으므로 한 번만 만들고 저장해 나눠 본다
import crypto from 'node:crypto';
import fs from 'node:fs';
import {GAMES, spot} from '../public/js/archive.js';
import {Chess} from 'chess.js';
import {line, uci} from '../public/js/tactics.js';
import {NAME, COL, say, scoreText} from '../public/js/words.js';
import {VOICE, turnsOf} from '../public/js/prompt.js';
import {ko} from '../public/js/lang.js';
import {config} from './config.js';
import {pool, query} from './db.js';

const READ = JSON.parse(fs.readFileSync(new URL('./classics.json', import.meta.url), 'utf8'));
const winning = cp => 100 / (1 + Math.exp(-0.00368 * cp));
const SYSTEM = () => ko`${VOICE()}
- 지금은 실제로 있었던 명경기를 한 수씩 함께 보고 있습니다. 묻는 사람은 이 대국을 처음 봅니다.
- 이 수가 판에서 무엇을 바꿨는지부터 말하고, 그 수가 없었다면 무엇이 달랐을지 하나만 덧붙이세요. 되묻지 말고 끝내세요.
- 선수의 속마음은 기록에 없습니다. 생각을 단정하지 말고 "노린 것으로 보여요"처럼 말하세요.
- 엔진이 다른 수를 더 좋게 보면 숨기지 말고 짧게 알려 주세요. 평범한 수를 대단한 수처럼 꾸미지 마세요.
- 대국과 선수에 대해서는 아래에 적힌 것만 말하세요.`;

/* 화면은 어느 대국의 몇 번째 수인지만 보낸다. 국면과 엔진 결과는 서버에 있는 것만 쓴다 */
export function buildClassic(b) {
  const g = GAMES.find(g => g.id === b.game), n = b.ply; if (!g || !Number.isInteger(n) || n < 0 || n >= g.pgn.length) throw new Error('game');
  const {fen, last} = spot(g, n), m = spot(g, n + 1).last, u = uci(m), slim = ([cp, mate, pv]) => ({cp, mate, u: pv.split(' ')}), {top: T, mine: M} = READ[g.id][n], top = T.map(slim), mine = slim(M);
  const san = l => line(fen, l.u).map(x => x.san).join(' '), next = g.pgn.slice(n, n + 6), who = m.color === 'w' ? g.w : g.b, loss = Math.round(winning(top[0].cp) - winning(mine.cp)), s = g.sc.findLast(s => s.n <= n + 1);
  const facts = [ko`대국: ${g.name}, ${g.y}년 ${g.place}. 흰 기물 ${g.w}, 검은 기물 ${g.b}. ${g.win === 'w' ? g.w : g.b} 승리.`, ko`국면(FEN): ${fen}`,
    ko`기물 배치: ${new Chess(fen).board().flat().filter(Boolean).map(p => `${COL[p.color]} ${NAME[p.type]} ${p.square}`).join(', ')}`, last && ko`바로 앞 수: ${last.san} (${say(last)})`,
    ko`이야기할 수: ${(n >> 1) + 1}수째, ${who}의 ${m.san} (${say(m)}), 평가 ${scoreText(mine)}`, ko`실제로 이어진 진행: ${next.join(' ')}`,
    ko`엔진 추천:`, ...top.map((l, i) => `${i + 1}. ${san(l)} (${scoreText(l)})`),
    u === top[0].u[0] ? ko`엔진의 첫 번째 추천과 같은 수입니다.` : loss < 4 ? ko`엔진의 추천과 거의 같은 값의 수입니다.` : ko`엔진은 첫 번째 추천을 이 수보다 좋게 봅니다.`,
    s && ko`이 무렵에 대해 확인된 이야기: ${[...s.t, s.n === n ? s.a : ''].filter(Boolean).join(' ')}`];
  const turns = turnsOf(b.turns, 9), first = turns.length === 0; if (first) turns.push({role: 'user', content: ko`이 수는 왜 뒀어요?`}); if (turns.at(-1).role !== 'user') throw new Error('no question');
  const near = turns.flatMap(x => x.content.match(/[a-h][1-8]/g) || []), played = spotLine(g, n);
  const out = {guard: {fen, u, near, lines: [...top, {...mine, mine: true}, {u: played, mate: null, mine: true}]}, system: SYSTEM(), messages: [{role: 'user', content: ko`[검증된 사실: 기보와 Stockfish 결과. 점수는 두는 쪽 기준]\n${facts.filter(Boolean).join('\n')}\n\n[학생의 말]\n${turns[0].content}`}, ...turns.slice(1)]};
  return first ? {...out, key: crypto.createHash('sha256').update(config.coachModel + out.system + out.messages[0].content).digest('hex').slice(0, 32)} : out; // 규칙이나 사실을 고치면 열쇠도 바뀐다
}
const spotLine = (g, n) => g.pgn.slice(n, n + 6).map((_, i) => uci(spot(g, n + i + 1).last));

/* 나눠 보는 설명 */
const memory = new Map();
export async function kept(key) {
  if (memory.has(key)) return memory.get(key); if (!pool) return '';
  try { const t = (await query('SELECT text FROM easymate_classics WHERE key = $1', [key])).rows[0]?.text || ''; if (t) memory.set(key, t); return t; } catch { return ''; }
}
export async function keep(key, text) {
  memory.set(key, text); if (pool) await query('INSERT INTO easymate_classics (key, text) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING', [key, text]).catch(e => console.warn('classic not kept:', e.message));
}
