// 체스 용어와 말투. 화면, 코치, 서버가 함께 쓴다.
import {ko, en, each} from './lang.js';
export const NAME = each(() => ({p: ko`폰`, n: ko`나이트`, b: ko`비숍`, r: ko`룩`, q: ko`퀸`, k: ko`킹`}));
export const COL = each(() => ({w: ko`흰`, b: ko`검은`}));
const side = m => m.san.startsWith('O-O-O') ? 'queenside' : 'kingside', tail = m => `${m.promotion ? `, promoting to a ${NAME[m.promotion]}` : ''}${m.san.endsWith('#') ? ', checkmate' : m.san.endsWith('+') ? ', check' : ''}`;
const toward = sq => sq + (/[36]$/.test(sq) ? '으로' : '로');
export const say = m => en() ? (m.san.startsWith('O-O') ? `castle ${side(m)}` : `${NAME[m.piece]} ${m.captured ? `takes ${NAME[m.captured]} on` : 'to'} ${m.to}`) + tail(m) : m.san.startsWith('O-O') ? (m.san.startsWith('O-O-O') ? ko`퀸 쪽 캐슬링` : ko`킹 쪽 캐슬링`)
  : `${NAME[m.piece]} ${toward(m.to)}${m.captured ? ko`, ${NAME[m.captured]} 잡기` : ''}${m.promotion ? ko`, ${NAME[m.promotion]}으로 승진`.replace('나이트으로', '나이트로') : ''}${m.san.endsWith('#') ? ko`, 체크메이트` : m.san.endsWith('+') ? ko`, 체크` : ''}`;
export const scoreText = l => l.mate != null ? (l.mate > 0 ? ko`${l.mate}수 안에 이김` : ko`${-l.mate}수 안에 짐`) : `${l.cp >= 0 ? '+' : ''}${(l.cp / 100).toFixed(1)}`;
// 받침에 맞는 조사. d6처럼 숫자로 끝나면 숫자를 읽은 소리로 고른다
const ENDS = '013678';
export function josa(w, a, b) {
  if (en()) return w;
  const last = w.at(-1) || '', c = last.charCodeAt(0) - 0xac00;
  return w + ((c >= 0 && c < 11172 ? c % 28 : last && ENDS.includes(last)) ? a : b);
}
// 문장 속에 넣는 수: "나이트를 f3으로 두는 수", "폰으로 c6의 나이트를 잡는 수"
export function doing(m) {
  if (en()) return m.san.startsWith('O-O') ? `castling ${side(m)}` : `${NAME[m.piece]} ${m.captured ? `takes the ${NAME[m.captured]} on` : 'to'} ${m.to}${m.promotion ? `, promoting to a ${NAME[m.promotion]}` : ''}`;
  if (m.san.startsWith('O-O')) return say(m).split(',')[0];
  const by = {p: ko`폰으로`, n: ko`나이트로`, b: ko`비숍으로`, r: ko`룩으로`, q: ko`퀸으로`, k: ko`킹으로`}, up = m.promotion ? ko`${by[m.promotion]} 승진하는` : '';
  if (m.captured) return ko`${by[m.piece]} ${m.to}의 ${josa(NAME[m.captured], '을', '를')} 잡${up ? ko`고 ${up}` : ko`는`} 수`;
  return ko`${josa(NAME[m.piece], '을', '를')} ${toward(m.to)} ${up ? ko`보내 ${up}` : ko`두는`} 수`;
}

// 약점 분석, 퍼즐, 배우기, 학습 플랜이 모두 이 목록을 쓴다. ex는 예시 국면, show는 화살표
export const THEMES = each(() => ({
  hanging: {name: ko`무방비 기물`, what: ko`지키는 기물이 없으면 그냥 잡을 수 있어요. 상대가 둘 때마다 혼자 남은 기물이 있는지 살펴요.`, ex: '4k3/pp3ppp/8/3n4/8/8/PP3PPP/3R2K1 w - - 0 1', show: ['d1d5']},
  mate: {name: ko`메이트 찾기`, what: ko`체크하면서 킹이 달아날 칸을 모두 막아 끝내는 수예요.`, ex: '6k1/5pQp/5B2/8/8/8/5PPP/6K1 b - - 0 1', show: ['g7g8']},
  trade: {name: ko`이득 보는 교환`, what: ko`지키는 기물이 있어도 더 값싼 기물로 비싼 기물을 잡으면 이득이에요. 폰은 1, 나이트와 비숍은 3, 룩은 5, 퀸은 9쯤으로 세요.`},
  fork: {name: ko`포크`, what: ko`한 기물이 둘 이상을 한꺼번에 노리는 수예요. 상대는 하나만 살릴 수 있어요.`, ex: 'r3k3/ppN2ppp/8/8/8/8/5PPP/6K1 b - - 0 1', show: ['c7a8', 'c7e8']},
  pin: {name: ko`핀`, what: ko`뒤에 더 귀한 기물이 있어서 앞의 기물이 움직이지 못하게 묶는 수예요.`, ex: '4k3/ppp2ppp/2n5/1B6/8/8/PPP2PPP/4K3 b - - 0 1', show: ['b5e8']},
  backRank: {name: ko`백랭크 메이트`, what: ko`앞이 자기 폰에 막힌 킹을 맨 끝줄에서 룩이나 퀸으로 끝내는 수예요.`, ex: '3R2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', show: ['d8g8']},
  skewer: {name: ko`스큐어`, what: ko`핀의 반대예요. 귀한 기물을 먼저 공격해 비키게 하고 그 뒤의 기물을 잡는 수예요.`, ex: 'q7/8/2k5/8/8/5B2/5PPP/6K1 b - - 0 1', show: ['f3a8']},
  discovered: {name: ko`디스커버드 어택`, what: ko`앞의 기물이 비키면서 뒤에 있던 기물의 길을 열어 공격하는 수예요.`, ex: '4k3/pp3ppp/8/8/4N3/8/PP2RPPP/6K1 w - - 0 1', show: ['e4d6', 'e2e8']},
  deflection: {name: ko`유인`, what: ko`상대 기물을 원하는 칸으로 끌어내고, 그 기물이 비운 곳이나 끌려 나온 기물을 노리는 수예요.`, ex: '4kr2/pp1q3p/8/8/8/7Q/PPP3PP/5RK1 w - - 0 1', show: ['f1f8', 'h3d7']},
  calc: {name: ko`몇 수 앞 계산`, what: ko`체크와 잡기부터 차례로 따져서 두세 수 뒤에 무엇이 남는지 읽어요.`},
  plan: {name: ko`포지션과 계획`, what: ko`당장 잡을 것이 없을 때는 기물 꺼내기, 가운데 차지하기, 킹 지키기를 먼저 챙겨요.`},
}));
export const themeName = k => THEMES[k]?.name || '';
// 문제를 푼 뒤에 붙이는 설명. 이름 뒤에 바로 이어 읽어도 말이 되는 것에는 이름을 앞에 둔다
export const lesson = k => en() ? THEMES[k] ? `${THEMES[k].name}: ${THEMES[k].what}` : '' : k === 'mate' ? ko`체크메이트는 ${THEMES.mate.what}` : isTactic(k) || k === 'backRank' ? `${josa(THEMES[k].name, '은', '는')} ${THEMES[k].what}` : THEMES[k]?.what || '';
// 이름을 그대로 불러도 말이 되는 전술 (무방비 기물, 메이트 찾기 같은 이름은 '조심해요'와 어울리지 않는다)
export const isTactic = k => ['fork', 'pin', 'skewer', 'discovered', 'deflection'].includes(k);
// 그 유형을 연습할 퍼즐. 이득 보는 교환은 무방비 기물 퍼즐로, 계산과 계획은 퍼즐 유형이 따로 없다
export const practice = k => k === 'trade' ? 'hanging' : !THEMES[k] || k === 'calc' || k === 'plan' ? null : k;

// 기록에는 아래의 한국어 이름을 그대로 적어 두고, 보여 줄 때 지금의 말로 바꾼다. 말을 바꿔도 옛 기록이 읽힌다
const GRADES = each(() => ({'가장 좋은 수': ko`가장 좋은 수`, '좋은 수': ko`좋은 수`, '괜찮은 수': ko`괜찮은 수`, '아쉬운 수': ko`아쉬운 수`, 실수: ko`실수`}));
const SOURCES = each(() => ({'가져온 대국': ko`가져온 대국`, '컴퓨터 대국': ko`컴퓨터 대국`, 퍼즐: ko`퍼즐`, '오페라 게임': ko`오페라 게임`}));
export const gradeName = g => GRADES[g] || g;
export const srcName = s => SOURCES[s] || (en() && /[가-힣]/.test(s) ? ko`명경기` : s);

// Elo가 어느 정도인지 풀어 쓴 말
export const eloWords = e => e < 600 ? ko`기물이 어떻게 움직이는지 막 익힌 정도` : e < 900 ? ko`한 판을 끝까지 둘 수 있지만 기물을 자주 흘리는 정도` : e < 1200 ? ko`기본 전술을 알아보기 시작하는 정도` : e < 1500 ? ko`한두 수 앞의 전술을 읽는 정도` : e < 1800 ? ko`계획을 세우고 실수가 줄어든 정도` : e < 2100 ? ko`대회에 나가는 동호인 정도` : e < 2400 ? ko`아주 강한 대회 선수 정도` : ko`마스터급`;
