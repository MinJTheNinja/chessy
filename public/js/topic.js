// 체스와 상관없는 말 거르기. 분명한 것만 여기서 돌려보내고(AI를 부르지 않는다), 애매한 말은 AI가 판단해 OFF로 답한다.
// 수를 둔 이유를 막으면 안 되므로, 체스 낱말이나 칸 이름이 하나라도 있으면 통과시킨다
import {ko} from './lang.js';

const CHESS = /[a-h][1-8]|체스|수를|이 수|한 수|두는|둬|뒀|두면|둘까|둘게|기물|폰|나이트|비숍|룩|퀸|킹|체크|메이트|캐슬|앙파상|승진|포크|스큐어|전술|전략|오프닝|엔드게임|중앙|공격|방어|수비|지키|지켜|노리|노렸|잡|희생|전개|대각선|대국|이기|이겼|졌|무승부|상대|퍼즐|기보|엘로|레이팅|선수|챔피언|엔진|chess|move|pawn|knight|bishop|rook|queen|king|check|mate|castl|passant|promot|fork|\bpin|skewer|tactic|strateg|opening|endgame|cent(?:er|re)|attack|defen[cds]|protect|threat|captur|\btak(?:e|ing)|\btook|trade|sacrific|develop|diagonal|\bfile\b|\brank\b|board|piece|square|\bgame|\bwin|\blos[et]|draw|opponent|puzzle|\belo\b|rating|player|champion|engine/i;
const ASKS = /[?？]|알려|추천|도와|가르쳐|해 ?(?:줘|주|봐)|써 ?(?:줘|주)|짜 ?(?:줘|주)|불러 ?줘|풀어|뭐|어때|어떻게|얼마|언제|누구|\b(?:write|draft|tell|what|how|who|where|when|give|do|help|solve|can|could|should|please|translate|recommend)\b/i; // 부탁이나 질문일 때만 거른다
const AWAY = /숙제|레포트|독후감|자기소개서|자소서|수학 ?문제|영어 ?(?:번역|문장|작문)|번역해|코드 ?(?:짜|작성|좀)|코딩|파이썬|자바스크립트|날씨|미세먼지|주식|비트코인|코인 ?(?:시세|가격)|환율|로또|맛집|레시피|점심 ?(?:뭐|메뉴)|저녁 ?(?:뭐|메뉴)|요리 ?(?:법|해)|노래 ?(?:가사|추천|불러)|영화 ?추천|드라마 ?추천|연예인|아이돌|대통령|선거|뉴스 ?(?:알려|요약)|축구|야구|농구|여행지|비행기 ?표|연애 ?상담|(?:시|소설|편지|이메일|메일)(?:를|을)? ?(?:써|작성)|\b(?:homework|essay|cover letter|resume|python|javascript|java|html|source code|weather|forecast|stocks?|bitcoin|crypto|lottery|recipe|restaurants?|lyrics|movies?|netflix|president|election|football|soccer|baseball|basketball|flights?|hotels?|girlfriend|boyfriend)\b|\b(?:write|draft) (?:me )?(?:a|an|my) (?:poem|story|song|email|letter|essay|report|script|code)|\btranslate\b|\b(?:solve|do) (?:this|my) (?:math|equation)|\bcapital of\b/i;
export const offTopic = t => AWAY.test(t) && ASKS.test(t) && !CHESS.test(t);

export const isOff = t => /^[\s"'*[(]*OFF[\s"'*\]).]*$/.test(t);
export const backToBoard = () => ko`그건 제가 도와드릴 수 없어요. 저는 체스 이야기만 해요. 지금 판에서 궁금한 걸 물어봐 주세요.`;

/* 자신을 해치고 싶다는 말. 체스 밖의 말이라고 돌려보내지 않고, AI에게도 맡기지 않고, 정해 둔 말로 답한다 */
const HURT = /죽고 ?싶|죽어 ?버리고 ?싶|살기 ?싫|자살(?! ?수)|자해|나를 ?해치|\b(?:kill(?:ing)? myself|end my life|want(?:ed)? to die|wanna die|hurt(?:ing)? myself|self[- ]?harm|suicid(?:e|al)(?! (?:move|chess|square)))\b/i;
export const inNeed = t => HURT.test(t);
export const care = () => ko`말해 줘서 고마워요. 체스보다 지금 마음이 훨씬 중요해요. 저는 AI라서 충분히 도울 수 없으니, 믿을 수 있는 어른이나 친구에게 꼭 말해 주세요. 한국에서는 자살예방 상담전화 109나 청소년상담전화 1388에 언제든 전화할 수 있어요. 지금 위험하다면 119에 전화해 주세요.`;
