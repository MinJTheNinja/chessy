// 체스 용어와 말투. 화면, 코치, 서버가 함께 쓴다.
export const NAME = {p: '폰', n: '나이트', b: '비숍', r: '룩', q: '퀸', k: '킹'};
export const COL = {w: '흰', b: '검은'};
const toward = sq => sq + (/[36]$/.test(sq) ? '으로' : '로');
export const say = m => m.san.startsWith('O-O') ? (m.san.startsWith('O-O-O') ? '퀸 쪽 캐슬링' : '킹 쪽 캐슬링')
  : `${NAME[m.piece]} ${toward(m.to)}${m.captured ? `, ${NAME[m.captured]} 잡기` : ''}${m.promotion ? `, ${NAME[m.promotion]}으로 승진`.replace('나이트으로', '나이트로') : ''}${m.san.endsWith('#') ? ', 체크메이트' : m.san.endsWith('+') ? ', 체크' : ''}`;
export const scoreText = l => l.mate != null ? (l.mate > 0 ? `${l.mate}수 안에 이김` : `${-l.mate}수 안에 짐`) : `${l.cp >= 0 ? '+' : ''}${(l.cp / 100).toFixed(1)}`;
// 받침에 맞는 조사
export const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c < 11172 && c % 28 ? a : b); };

// 약점 분석, 퍼즐, 배우기, 학습 플랜이 모두 이 목록을 쓴다. ex는 예시 국면, show는 화살표
export const THEMES = {
  hanging: {name: '무방비 기물', what: '지키는 기물이 없는 상대 기물을 알아보고 잡는 눈이에요.', ex: '4k3/pp3ppp/8/3n4/8/8/PP3PPP/3R2K1 w - - 0 1', show: ['d1d5']},
  mate: {name: '메이트 찾기', what: '킹이 달아날 칸을 모두 막고 끝내는 수를 찾아요.', ex: '6k1/5pQp/5B2/8/8/8/5PPP/6K1 b - - 0 1', show: ['g7g8']},
  fork: {name: '포크', what: '한 기물이 둘 이상을 한꺼번에 노리는 수예요. 상대는 하나만 살릴 수 있어요.', ex: 'r3k3/ppN2ppp/8/8/8/8/5PPP/6K1 b - - 0 1', show: ['c7a8', 'c7e8']},
  pin: {name: '핀', what: '뒤에 더 귀한 기물이 있어서 앞의 기물이 움직이지 못하게 묶는 수예요.', ex: '4k3/ppp2ppp/2n5/1B6/8/8/PPP2PPP/4K3 b - - 0 1', show: ['b5e8']},
  backRank: {name: '백랭크 메이트', what: '자기 폰에 갇힌 킹을 맨 끝줄에서 룩이나 퀸으로 잡아요.', ex: '3R2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', show: ['d8g8']},
  skewer: {name: '스큐어', what: '핀의 반대예요. 귀한 기물을 먼저 공격해 비키게 하고 뒤의 기물을 잡아요.', ex: 'q7/8/2k5/8/8/5B2/5PPP/6K1 b - - 0 1', show: ['f3a8']},
  discovered: {name: '디스커버드 어택', what: '앞의 기물이 비키면서 뒤에 있던 기물의 길을 열어 공격해요.', ex: '4k3/pp3ppp/8/8/4N3/8/PP2RPPP/6K1 w - - 0 1', show: ['e4d6', 'e2e8']},
  deflection: {name: '유인과 계산', what: '지키는 기물을 끌어내거나, 몇 수 앞까지 읽어서 이득을 얻어요.', ex: '3r2k1/5ppp/8/8/8/8/4QPPP/3R2K1 w - - 0 1', show: ['d1d8']},
  plan: {name: '포지션과 계획', what: '기물 전개, 중앙, 킹 안전처럼 당장 잡을 것이 없을 때 좋은 자리를 찾는 힘이에요.'},
};
export const themeName = k => THEMES[k]?.name || '';

// Elo가 어느 정도인지 풀어 쓴 말
export const eloWords = e => e < 600 ? '기물이 어떻게 움직이는지 막 익힌 정도' : e < 900 ? '한 판을 끝까지 둘 수 있지만 기물을 자주 흘리는 정도' : e < 1200 ? '기본 전술을 알아보기 시작하는 정도' : e < 1500 ? '한두 수 앞의 전술을 읽는 정도' : e < 1800 ? '계획을 세우고 실수가 줄어든 정도' : e < 2100 ? '대회에 나가는 동호인 정도' : e < 2400 ? '아주 강한 대회 선수 정도' : '마스터급';
