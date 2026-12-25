import CURVE, {STRONG} from './curve.js';
// Elo를 받아 그 세기로 두게 하는 규칙. 브라우저와 tools/match.mjs가 같은 코드를 쓴다.
// 표(curve.js)보다 높은 Elo: Stockfish의 UCI_Elo를 잰 값(STRONG)에 맞춰 쓴다.
// 그 아래: 얕게 읽은 뒤 대부분은 괜찮은 수를 두고, slip의 확률로 판을 잘못 보고 둔다.
export const MIN = 450, MAX = 2300;
export const DEPTH = 5;

// 승률(0~100)로 바꿔 비교해야 이미 크게 이긴 판에서도 사람처럼 마무리한다
const winning = cp => 100 / (1 + Math.exp(-0.00368 * cp));
const value = cp => winning(cp) + Math.max(-1500, Math.min(1500, cp)) / 60 + (cp > 9000 ? 15 : 0);

export function sampleMove(lines, slip, random = Math.random) {
  const heat = random() < slip ? 28 : 2.5, top = Math.max(...lines.map(l => value(l.cp)));
  const weights = lines.map(l => Math.exp((value(l.cp) - top) / heat));
  let roll = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lines.length; i++) if ((roll -= weights[i]) <= 0) return lines[i].pv[0];
  return lines[0].pv[0];
}

// Stockfish가 UCI_Elo를 Skill Level로 바꾸는 식. 그 깊이에서 수를 고르므로 조금만 더 읽으면 충분하다
export function uciDepth(elo) {
  const e = (elo - 1320) / (3190 - 1320), level = Math.max(0, Math.min(19, ((37.2473 * e - 40.8525) * e + 22.2943) * e - 0.311438));
  return Math.ceil(level) + 3;
}

// 정한 Elo를 두는 방식으로 바꾼다. 표의 칸 사이는 곧게 잇는다
function between(table, elo) { let i = table.findIndex(c => c.elo >= elo); if (i < 1) i = i ? table.length - 1 : 1; const a = table[i - 1], b = table[i], t = (elo - a.elo) / (b.elo - a.elo); return k => a[k] + (b[k] - a[k]) * t; }
export function strength(elo) {
  if (elo > CURVE.at(-1).elo) return {uciElo: Math.min(3190, Math.round(between(STRONG, elo)('uci')))};
  if (elo <= CURVE[0].elo) return CURVE[0];
  const mix = between(CURVE, elo);
  return {wild: mix('wild'), slip: mix('slip')};
}
export const pickMove = (lines, {wild, slip}, random = Math.random) => random() < wild ? lines[Math.floor(random() * lines.length)].pv[0] : sampleMove(lines, slip, random);
