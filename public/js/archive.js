// 명경기 자료실. 기보와 때, 곳은 공개된 자료와 맞춰 보았고, 설명에 나오는 수순은 test/chess.test.js가 규칙으로 확인한다.
// n은 그 장면까지 둔 반수(한 사람이 한 번 둔 것), win은 이긴 편, by는 문제를 내는 쪽 선수, q가 있으면 직접 골라 보는 장면이다
import {Chess} from '../vendor/chess.js';
import {PGN, SC} from './story.js';
import {ko, en, each, learn} from './lang.js';
import EN from './en-archive.js';
learn(EN);

export const GAMES = each(() => [
 {id: 'bourdonnais', name: ko`나란히 선 폰 셋`, w: ko`맥도넬`, b: ko`라부르도네`, y: 1834, place: ko`런던`, win: 'b', en: 'McDonnell La Bourdonnais', what: ko`폰 세 개가 승진 바로 앞 칸에 나란히 섰어요.`, by: ko`라부르도네`, tag: ko`폰 승진`,
  pgn: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 e5 Nxc6 bxc6 Bc4 Nf6 Bg5 Be7 Qe2 d5 Bxf6 Bxf6 Bb3 O-O O-O a5 exd5 cxd5 Rd1 d4 c4 Qb6 Bc2 Bb7 Nd2 Rae8 Ne4 Bd8 c5 Qc6 f3 Be7 Rac1 f5 Qc4+ Kh8 Ba4 Qh6 Bxe8 fxe4 c6 exf3 Rc2 Qe3+ Kh1 Bc8 Bd7 f2 Rf1 d3 Rc3 Bxd7 cxd7 e4 Qc8 Bd8 Qc4 Qe1 Rc1 d2 Qc5 Rg8 Rd1 e3 Qc3 Qxd1 Rxd1 e2'.split(' '), sc: [
   {n: 0, h: ko`여름 내내 이어진 대결`, t: [ko`1834년 여름 런던에서 맥도넬과 라부르도네가 여러 차례 겨뤘어요. 이 판은 그 가운데 네 번째 대결의 열여섯 번째 대국이에요. 라부르도네가 검은 기물이에요.`]},
   {n: 45, h: ko`룩을 내주고 얻은 것`, t: [ko`흰 비숍이 방금 e8의 룩을 잡았어요. 검은 편은 비숍을 바로 되잡지 않고 e4의 나이트를 잡아 가운데 폰들을 풀어놓아요. 폰이 어디까지 가는지 지켜보세요.`]},
   {n: 73, h: ko`한 칸 남은 폰들`, t: [ko`검은 폰 둘이 d2와 f2에 있고, 하나는 e3에 있어요. 방금 흰 룩이 d1에서 검은 퀸을 잡았어요.`], q: ko`검은 차례예요. 룩을 바로 되잡을까요?`, a: ko`폰을 한 칸 밀어 e2에 세웠어요. 이제 d2, e2, f2의 폰 셋이 모두 승진까지 한 칸이에요. 퀸이 없어도 룩과 퀸만으로는 셋을 다 막을 수 없어요.`},
   {n: 74, h: ko`퀸을 이긴 폰`, t: [ko`맥도넬은 여기서 졌다고 인정했어요. 폰은 가장 약한 기물이지만, 서로 붙어서 끝까지 가면 퀸보다 무서워요.`]}]},
 {id: 'immortal', name: ko`불멸의 게임`, w: ko`안데르센`, b: ko`키제리츠키`, y: 1851, place: ko`런던`, win: 'w', en: 'Anderssen Kieseritzky Immortal', what: ko`룩 둘과 퀸까지 내주고 작은 기물 셋으로 끝내요.`, by: ko`안데르센`, tag: ko`퀸 희생`,
  pgn: 'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#'.split(' '), sc: [
   {n: 0, h: ko`쉬는 시간의 한 판`, t: [ko`1851년 런던. 큰 대회가 열리는 동안 두 참가자가 대회와 상관없이 편하게 둔 판이에요. 안데르센이 흰 기물이에요.`]},
   {n: 37, h: ko`내줄 준비`, t: [ko`흰 비숍이 d6에 섰고, 검은 비숍은 g1의 룩을 잡았어요. 안데르센은 e5로 폰을 밀어 검은 퀸이 킹을 도우러 돌아오는 길을 막았어요.`]},
   {n: 40, h: ko`퀸은 멀리 있다`, t: [ko`검은 퀸이 a1에서 룩 하나를 더 잡았어요. 그런데 그 퀸도 g1의 비숍도 킹에게서 너무 멀어요.`], q: ko`흰 차례예요. 체크메이트까지 세 수가 남았어요. 첫 수를 찾아볼까요?`, a: ko`나이트가 g7의 폰을 잡으며 체크해요. 킹은 d8로 갈 수밖에 없어요. 그다음 흰 퀸이 f6에 뛰어들고, 나이트가 퀸을 잡으면 e7을 지키던 기물이 사라져요.`},
   {n: 45, h: ko`작은 기물 셋`, t: [ko`비숍이 e7에서 체크메이트예요. 흰 편에는 비숍 하나와 나이트 둘만 남아 있었어요. 마지막 몇 수는 실제로 두지 않고 키제리츠키가 그 전에 졌다고 인정했다는 기록도 있어요.`]}]},
 {id: 'evergreen', name: ko`상록의 게임`, w: ko`안데르센`, b: ko`뒤프렌`, y: 1852, place: ko`베를린`, win: 'w', en: 'Anderssen Dufresne Evergreen', what: ko`한 수만 늦어도 지는 자리에서 퀸을 던져요.`, by: ko`안데르센`, tag: ko`이중 체크`,
  pgn: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3 Rxe7+ Nxe7 Qxd7+ Kxd7 Bf5+ Ke8 Bd7+ Kf8 Bxe7#'.split(' '), sc: [
   {n: 0, h: ko`늘 푸른 한 판`, t: [ko`안데르센이 1852년에 둔 판이에요. 장소는 보통 베를린으로 알려져 있어요. 훗날 첫 세계 챔피언 슈타이니츠가 안데르센의 월계관에서 시들지 않는 잎이라고 부르면서 이 이름이 붙었어요.`]},
   {n: 37, h: ko`열린 줄`, t: [ko`흰 룩 둘이 d1과 e1에 나란히 섰어요. 검은 킹은 아직 e8에 있고, 검은 룩은 g8에서 흰 킹을 겨눠요. 서로 먼저 끝내려는 자리예요.`]},
   {n: 40, h: ko`한 수가 모자란 자리`, t: [ko`검은 편은 다음 수에 g2에서 끝낼 수 있어요. 막기만 해서는 늦어요.`], q: ko`흰 차례예요. 체크를 멈추지 않고 이길 길이 있을까요?`, a: ko`퀸이 d7의 폰을 잡으며 체크해요. 킹이 퀸을 잡으면 킹이 d줄로 끌려 나와요. 그러면 비숍이 f5로 가면서 룩과 비숍이 동시에 체크해요. 이런 체크는 하나를 막아도 다른 하나가 남아요.`},
   {n: 47, h: ko`비숍 둘로 끝`, t: [ko`비숍 둘이 d7과 e7에서 킹을 가뒀어요. 검은 퀸과 룩은 흰 킹 바로 앞까지 와 있었지만, 한 수가 모자랐어요.`]}]},
 {id: 'opera', name: ko`오페라 게임`, w: ko`모피`, b: ko`브라운슈바이크 공작과 이수아르 백작`, y: 1858, place: ko`파리`, win: 'w', en: 'Morphy Opera Duke Brunswick Isouard', what: ko`오페라 극장 특별석에서 열일곱 수 만에 끝난 판이에요.`, by: ko`모피`, tag: ko`기물 전개`,
  pgn: PGN, sc: SC},
 {id: 'steinitz', name: ko`헤이스팅스의 룩`, w: ko`슈타이니츠`, b: ko`폰 바르델레벤`, y: 1895, place: ko`헤이스팅스`, win: 'w', en: 'Steinitz von Bardeleben Hastings', what: ko`룩 하나가 킹 앞을 돌아다니는데 아무도 잡지 못해요.`, by: ko`슈타이니츠`, tag: ko`연속 체크`,
  pgn: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 d5 exd5 Nxd5 O-O Be6 Bg5 Be7 Bxd5 Bxd5 Nxd5 Qxd5 Bxe7 Nxe7 Re1 f6 Qe2 Qd7 Rac1 c6 d5 cxd5 Nd4 Kf7 Ne6 Rhc8 Qg4 g6 Ng5+ Ke8 Rxe7+ Kf8 Rf7+ Kg8 Rg7+ Kh8 Rxh7+'.split(' '), sc: [
   {n: 0, h: ko`바닷가 도시의 큰 대회`, t: [ko`1895년 영국 헤이스팅스에 당대의 강자들이 모였어요. 한 해 전 세계 챔피언 자리를 내준 슈타이니츠가 흰 기물이에요.`]},
   {n: 32, h: ko`나이트가 갈 자리`, t: [ko`검은 킹은 e8에 있고 아직 캐슬링하지 못했어요. 다음 수에 킹이 f7로 가면 룩들이 이어져요.`], q: ko`흰 차례예요. 나이트를 가장 좋은 자리로 보내려면 무엇부터 할까요?`, a: ko`폰을 d5로 밀어 내줬어요. 폰이 떠난 d4로 나이트가 들어오고, 거기서 e6으로 뛰어요. 폰 하나로 나이트의 길을 산 셈이에요.`},
   {n: 42, h: ko`잡을 수 없는 룩`, t: [ko`흰 퀸이 공격받고 있고, 검은 룩은 c1에서 끝내려고 기다려요. 흰 편은 체크를 멈추면 안 돼요.`], q: ko`흰 차례예요. 어떤 체크가 좋을까요?`, a: ko`룩이 e7의 나이트를 잡으며 체크해요. 퀸으로 잡으면 흰 룩이 c8의 룩을 체크하며 잡고, 킹으로 잡으면 e1에서 다시 체크가 와요. 그래서 킹은 옆으로 피하고, 룩은 f7, g7, h7로 계속 따라가요.`},
   {n: 49, h: ko`빈 의자`, t: [ko`룩은 끝까지 잡히지 않았어요. 폰 바르델레벤은 졌다는 말 없이 대회장을 나갔고, 시간이 다 되어 슈타이니츠가 이겼어요.`]}]},
 {id: 'rubinstein', name: ko`루빈스타인의 불멸의 게임`, w: ko`로틀레비`, b: ko`루빈스타인`, y: 1907, place: ko`우치`, win: 'b', en: 'Rotlewi Rubinstein Lodz', what: ko`퀸을 내주고 룩 둘과 비숍 둘로 킹을 에워싸요.`, by: ko`루빈스타인`, tag: ko`퀸 희생`,
  pgn: 'd4 d5 Nf3 e6 e3 c5 c4 Nc6 Nc3 Nf6 dxc5 Bxc5 a3 a6 b4 Bd6 Bb2 O-O Qd2 Qe7 Bd3 dxc4 Bxc4 b5 Bd3 Rd8 Qe2 Bb7 O-O Ne5 Nxe5 Bxe5 f4 Bc7 e4 Rac8 e5 Bb6+ Kh1 Ng4 Be4 Qh4 g3 Rxc3 gxh4 Rd2 Qxd2 Bxe4+ Qg2 Rh3'.split(' '), sc: [
   {n: 0, h: ko`12월 26일의 한 판`, t: [ko`1907년 12월 26일, 폴란드 우치에서 둔 판이에요. 루빈스타인이 검은 기물이에요. 두 편의 시작은 거의 똑같은 모양이에요.`]},
   {n: 43, h: ko`위협받는 퀸`, t: [ko`g3의 폰이 h4의 검은 퀸을 공격해요. 그런데 검은 룩과 비숍이 모두 흰 킹 쪽을 보고 있어요.`], q: ko`검은 차례예요. 퀸을 피할까요?`, a: ko`퀸을 그대로 두고 룩으로 c3의 나이트를 잡았어요. 그 나이트가 e4의 비숍을 지키고 있었거든요. 퀸을 잡히면 다른 룩이 d2로 들어가 흰 퀸을 흔들어요.`},
   {n: 49, h: ko`조용한 마지막 수`, t: [ko`흰 퀸이 g2에서 막고 있지만, e4의 비숍에 묶여 마음대로 움직이지 못해요.`], q: ko`검은 차례예요. 체크 대신 무엇을 노릴까요?`, a: ko`룩을 h3에 놓았어요. 다음 수에 h2에서 체크메이트예요. 퀸이 비숍을 잡아도 h2가 비어요.`},
   {n: 50, h: ko`여럿이 함께`, t: [ko`로틀레비는 여기서 졌다고 인정했어요. 검은 룩, 나이트, 비숍 둘이 모두 킹 하나를 보고 있어요. 공격은 가장 센 기물이 아니라 모인 기물의 수로 해요.`]}]},
 {id: 'marshall', name: ko`금화가 쏟아진 수`, w: ko`레비츠키`, b: ko`마셜`, y: 1912, place: ko`브레슬라우`, win: 'b', en: 'Levitsky Marshall gold coins', what: ko`퀸을 세 가지로 잡을 수 있는 칸에 놓아요.`, by: ko`마셜`, tag: ko`퀸 희생`,
  pgn: 'd4 e6 e4 d5 Nc3 c5 Nf3 Nc6 exd5 exd5 Be2 Nf6 O-O Be7 Bg5 O-O dxc5 Be6 Nd4 Bxc5 Nxe6 fxe6 Bg4 Qd6 Bh3 Rae8 Qd2 Bb4 Bxf6 Rxf6 Rad1 Qc5 Qe2 Bxc3 bxc3 Qxc3 Rxd5 Nd4 Qh5 Ref8 Re5 Rh6 Qg5 Rxh3 Rc5 Qg3'.split(' '), sc: [
   {n: 0, h: ko`전설이 된 한 수`, t: [ko`1912년 여름 브레슬라우, 지금의 브로츠와프예요. 미국의 마셜이 검은 기물이에요. 마지막 한 수 때문에 백 년 넘게 이야기되는 판이에요.`]},
   {n: 37, h: ko`가운데로 뛰는 나이트`, t: [ko`흰 룩이 d5의 폰을 잡았어요. e6의 폰이 룩을 되잡으면 e줄이 열려서 흰 퀸이 e8의 룩을 잡아요. 마셜은 나이트를 d4로 보내 흰 퀸을 공격해요.`]},
   {n: 45, h: ko`갈 곳이 많은 퀸`, t: [ko`검은 룩이 h3의 비숍을 잡았고, 흰 룩은 검은 퀸을 공격하고 있어요. 퀸은 여러 곳으로 피할 수 있어요.`], q: ko`검은 차례예요. 피하면서 이길 수 있는 칸이 있을까요?`, a: ko`퀸을 g3에 놓았어요. h폰이 잡으면 나이트가 e2에서 체크메이트예요. f폰이 잡으면 나이트가 체크하고 룩이 f1에서 끝내요. 퀸이 잡으면 나이트가 체크하며 퀸을 되찾아 기물이 앞서요.`},
   {n: 46, h: ko`금화 이야기`, t: [ko`레비츠키는 졌다고 인정했어요. 마셜은 구경하던 사람들이 판 위에 금화를 던졌다고 썼지만, 그의 아내는 동전 한 닢 없었다고 했대요.`]}]},
 {id: 'kinghunt', name: ko`적진 끝까지 끌려간 킹`, w: ko`에드워드 라스커`, b: ko`토머스`, y: 1912, place: ko`런던`, win: 'w', en: 'Edward Lasker Thomas king hunt', what: ko`퀸을 내주고 검은 킹을 흰 진영 맨 끝까지 끌어내요.`, by: ko`라스커`, tag: ko`킹 사냥`,
  pgn: 'd4 e6 Nf3 f5 Nc3 Nf6 Bg5 Be7 Bxf6 Bxf6 e4 fxe4 Nxe4 b6 Ne5 O-O Bd3 Bb7 Qh5 Qe7 Qxh7+ Kxh7 Nxf6+ Kh6 Neg4+ Kg5 h4+ Kf4 g3+ Kf3 Be2+ Kg2 Rh2+ Kg1 Kd2#'.split(' '), sc: [
   {n: 0, h: ko`클럽에서 둔 가벼운 판`, t: [ko`1912년 10월 29일, 런던의 체스 클럽에서 편하게 둔 판이에요. 세계 챔피언 엠마누엘 라스커가 아니라 에드워드 라스커가 흰 기물이에요.`]},
   {n: 20, h: ko`h7을 보는 눈`, t: [ko`흰 퀸과 비숍이 h7을 겨누고, e4의 나이트는 그 사이에 서 있어요. 검은 퀸은 e7에서 h7을 지키려고 해요.`], q: ko`흰 차례예요. 가장 과감한 수는 무엇일까요?`, a: ko`퀸으로 h7의 폰을 잡았어요. 킹이 잡으면 나이트가 f6으로 뛰면서 나이트와 비숍이 동시에 체크해요. h8로 돌아가면 나이트가 g6에서 끝내기 때문에 킹은 앞으로 나올 수밖에 없어요.`},
   {n: 34, h: ko`g1까지 온 검은 킹`, t: [ko`검은 킹이 h7에서 g1까지 끌려왔어요. 거의 모든 수가 체크였어요.`], q: ko`흰 차례예요. 한 수면 끝나요. 방법이 두 가지예요.`, a: ko`킹이 d2로 비켜서자 a1의 룩이 길을 열고 체크메이트예요. 퀸 쪽 캐슬링으로도 똑같이 끝나요.`},
   {n: 35, h: ko`열여덟 수`, t: [ko`킹이 앞으로 걸어 나오게 만들 수 있다면, 퀸 하나가 아깝지 않을 때도 있어요.`]}]},
 {id: 'capablanca', name: ko`처음 보는 공격을 막다`, w: ko`카파블랑카`, b: ko`마셜`, y: 1918, place: ko`뉴욕`, win: 'w', en: 'Capablanca Marshall Attack', what: ko`준비된 공격을 판 위에서 침착하게 막아 내요.`, by: ko`카파블랑카`, tag: ko`수비`,
  pgn: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5 exd5 Nxd5 Nxe5 Nxe5 Rxe5 Nf6 Re1 Bd6 h3 Ng4 Qf3 Qh4 d4 Nxf2 Re2 Bg4 hxg4 Bh2+ Kf1 Bg3 Rxf2 Qh1+ Ke2 Bxf2 Bd2 Bh4 Qh3 Rae8+ Kd3 Qf1+ Kc2 Bf2 Qf3 Qg1 Bd5 c5 dxc5 Bxc5 b4 Bd6 a4 a5 axb5 axb4 Ra6 bxc3 Nxc3 Bb4 b6 Bxc3 Bxc3 h6 b7 Re3 Bxf7+'.split(' '), sc: [
   {n: 0, h: ko`마셜이 준비한 것`, t: [ko`1918년 뉴욕. 마셜은 여덟 번째 수에 폰을 내주고 공격하는 방법을 꺼내요. 이 공격은 지금도 마셜 어택이라고 불러요. 카파블랑카가 흰 기물이에요.`]},
   {n: 28, h: ko`몰려오는 기물들`, t: [ko`검은 퀸, 나이트, 비숍이 흰 킹 앞에 모였어요. 카파블랑카는 물러서기만 하지 않고 d4로 폰을 밀어 가운데를 넓혀요.`]},
   {n: 48, h: ko`킹이 걸어 나간다`, t: [ko`흰 킹은 c2까지 걸어 나왔어요. 위험해 보여도 흰 기물이 킹 둘레에 모여 있어요. 검은 퀸과 비숍은 오히려 흰 진영 구석에 몰려 있어요.`]},
   {n: 70, h: ko`이제 돌려줄 차례`, t: [ko`흰 폰이 b7에 와 있고, a6의 룩과 d5의 비숍도 준비됐어요. e3의 검은 룩은 흰 퀸을 공격해요.`], q: ko`흰 차례예요. 퀸을 피하는 대신 무엇을 할까요?`, a: ko`비숍이 f7의 폰을 잡으며 체크해요. 룩이 잡으면 b8에서 폰이 퀸이 되면서 또 체크예요. 그다음 룩이 h6에서 킹 앞을 열어 체크메이트까지 이어져요.`},
   {n: 71, h: ko`침착함이 이긴 판`, t: [ko`공격을 받을 때는 겁내지 말고 하나씩 세어 보세요. 상대 기물이 다 쓰이고 나면 내 차례가 와요. 마셜이 이 공격을 몇 년 동안 숨겨 뒀다는 이야기는 확실하지 않아요.`]}]},
 {id: 'zugzwang', name: ko`움직일수록 나빠지는 판`, w: ko`제미슈`, b: ko`님조비치`, y: 1923, place: ko`코펜하겐`, win: 'b', en: 'Samisch Nimzowitsch Immortal Zugzwang', what: ko`기물이 가득한데 둘 만한 수가 하나도 없어요.`, by: ko`님조비치`, tag: ko`추크츠방`,
  pgn: 'd4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2 Be7 Nc3 O-O O-O d5 Ne5 c6 cxd5 cxd5 Bf4 a6 Rc1 b5 Qb3 Nc6 Nxc6 Bxc6 h3 Qd7 Kh2 Nh5 Bd2 f5 Qd1 b4 Nb1 Bb5 Rg1 Bd6 e4 fxe4 Qxh5 Rxf2 Qg5 Raf8 Kh1 R8f5 Qe3 Bd3 Rce1 h6'.split(' '), sc: [
   {n: 0, h: ko`조이는 체스`, t: [ko`1923년 코펜하겐. 님조비치가 검은 기물이에요. 이 판에는 화려한 체크메이트가 없어요. 대신 상대가 숨 쉴 자리가 조금씩 사라져요.`]},
   {n: 41, h: ko`나이트를 준 까닭`, t: [ko`흰 퀸이 h5의 나이트를 잡았어요. 검은 편은 나이트 하나를 내줬어요.`], q: ko`검은 차례예요. 그 대신 무엇을 얻을까요?`, a: ko`룩이 f2의 폰을 잡고 흰 진영 깊숙이 들어갔어요. 가운데 폰과 둘째 줄의 룩 때문에 흰 기물들은 서로 막혀 움직이지 못해요.`},
   {n: 49, h: ko`아무것도 하지 않는 수`, t: [ko`흰 퀸과 룩, 비숍이 모두 킹 둘레에 갇혀 있어요.`], q: ko`검은 차례예요. 급하게 잡을 것이 없다면 무엇을 둘까요?`, a: ko`폰을 h6으로 한 칸 밀었어요. 공격하지 않고 차례만 넘긴 수예요. 흰 편은 몇 번 남지 않은 폰 수를 다 쓰고 나면 무엇을 둬도 기물을 잃어요.`},
   {n: 50, h: ko`둘 수가 없다`, t: [ko`이렇게 움직여야 해서 나빠지는 자리를 추크츠방이라고 해요. 검은 편에 다른 위협도 있어서 진짜 추크츠방은 아니라고 보는 사람도 있어요. 그래도 상대를 꼼짝 못 하게 한 판으로 가장 유명해요.`]}]},
 {id: 'alekhine', name: ko`바덴바덴의 룩`, w: ko`레티`, b: ko`알레힌`, y: 1925, place: ko`바덴바덴`, win: 'b', en: 'Reti Alekhine Baden-Baden', what: ko`룩을 폰 앞에 놓았는데 잡으면 져요.`, by: ko`알레힌`, tag: ko`희생`,
  pgn: 'g3 e5 Nf3 e4 Nd4 d5 d3 exd3 Qxd3 Nf6 Bg2 Bb4+ Bd2 Bxd2+ Nxd2 O-O c4 Na6 cxd5 Nb4 Qc4 Nbxd5 N2b3 c6 O-O Re8 Rfd1 Bg4 Rd2 Qc8 Nc5 Bh3 Bf3 Bg4 Bg2 Bh3 Bf3 Bg4 Bh1 h5 b4 a6 Rc1 h4 a4 hxg3 hxg3 Qc7 b5 axb5 axb5 Re3 Nf3 cxb5 Qxb5 Nc3 Qxb7 Qxb7 Nxb7 Nxe2+ Kh2 Ne4 Rc4 Nxf2 Bg2 Be6 Rcc2 Ng4+ Kh3 Ne5+ Kh2 Rxf3 Rxe2 Ng4+ Kh3 Ne3+ Kh2 Nxc2 Bxf3 Nd4 Rf2 Nxf3+ Rxf3 Bd5'.split(' '), sc: [
   {n: 0, h: ko`새로운 생각과 만나다`, t: [ko`1925년 4월 독일 바덴바덴. 레티는 가운데를 폰으로 차지하지 않고 멀리서 노리는 새로운 방식을 즐겼어요. 알레힌이 검은 기물이에요.`]},
   {n: 51, h: ko`폰 앞의 빈칸`, t: [ko`흰 킹 앞은 단단해 보여요. g3의 폰은 f2의 폰이 지키고 있어요.`], q: ko`검은 차례예요. 그 폰을 흔들 방법이 있을까요?`, a: ko`룩을 e3에 놓았어요. f폰이 룩을 잡으면 g3을 지키던 폰이 사라져서, 퀸이 g3을 잡으며 체크해요. 지금의 엔진은 흰 편이 정확히 두면 버틸 수 있다고 봐요. 하지만 사람이 판 앞에서 그 길을 찾기는 아주 어려워요.`},
   {n: 61, h: ko`둘 다 걸린 자리`, t: [ko`e3의 룩은 아직도 f폰에게 잡힐 수 있어요. 흰 룩은 d2와 c1에 있어요.`], q: ko`검은 차례예요. 룩을 피하지 않고 더 세게 둘 수 있을까요?`, a: ko`나이트를 e4에 놓았어요. 폰이 룩을 잡으면 나이트가 d2의 룩을 잡아요. 나이트는 f2도 노려요.`},
   {n: 84, h: ko`열 수 뒤의 나이트`, t: [ko`나이트와 비숍이 쉬지 않고 흰 기물을 쫓았고, 마지막 비숍이 b7에 있는 나이트까지 노려요. 레티는 졌다고 인정했어요.`]}]},
 {id: 'century', name: ko`세기의 게임`, w: ko`도널드 번`, b: ko`피셔`, y: 1956, place: ko`뉴욕`, win: 'b', en: 'Donald Byrne Bobby Fischer Game of the Century', what: ko`열세 살 피셔가 퀸을 내주고 이겨요.`, by: ko`피셔`, tag: ko`퀸 희생`,
  pgn: 'Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5 Qb3 dxc4 Qxc4 c6 e4 Nbd7 Rd1 Nb6 Qc5 Bg4 Bg5 Na4 Qa3 Nxc3 bxc3 Nxe4 Bxe7 Qb6 Bc4 Nxc3 Bc5 Rfe8+ Kf1 Be6 Bxb6 Bxc4+ Kg1 Ne2+ Kf1 Nxd4+ Kg1 Ne2+ Kf1 Nc3+ Kg1 axb6 Qb4 Ra4 Qxb6 Nxd1 h3 Rxa2 Kh2 Nxf2 Re1 Rxe1 Qd8+ Bf8 Nxe1 Bd5 Nf3 Ne4 Qb8 b5 h4 h5 Ne5 Kg7 Kg1 Bc5+ Kf1 Ng3+ Ke1 Bb4+ Kd1 Bb3+ Kc1 Ne2+ Kb1 Nc3+ Kc1 Rc2#'.split(' '), sc: [
   {n: 0, h: ko`열세 살의 상대`, t: [ko`1956년 10월 17일 뉴욕의 마셜 체스 클럽. 열세 살 바비 피셔가 검은 기물로 미국의 강자 도널드 번과 만났어요.`]},
   {n: 21, h: ko`가장자리의 나이트`, t: [ko`흰 퀸이 c5에 나와 있고, 흰 킹은 아직 e1에 있어요. 흰 비숍은 g5에서 f6의 나이트를 누르고 있어요.`], q: ko`검은 차례예요. 퀸과 킹의 자리를 이용할 수 있을까요?`, a: ko`나이트를 a4에 놓아 퀸을 공격했어요. 흰 나이트가 잡으면 다른 검은 나이트가 e4의 폰을 잡으며 퀸과 비숍을 함께 노려요. e줄까지 열려 흰 킹이 위험해져요.`},
   {n: 33, h: ko`퀸을 두고 가다`, t: [ko`흰 비숍이 b6의 검은 퀸을 공격해요. 흰 비숍 하나는 c4에서 f7을 보고 있어요.`], q: ko`검은 차례예요. 퀸을 살릴까요?`, a: ko`비숍을 e6에 놓고 퀸을 내줬어요. 흰 비숍이 e6을 잡으면 검은 퀸이 b5에서 체크하고, 나이트와 퀸이 이어서 체크하다 나이트로 끝내요. 번은 퀸을 잡았지만, 피셔는 체크를 되풀이하며 룩 하나와 비숍 둘을 거둬들여요.`},
   {n: 82, h: ko`흩어진 퀸`, t: [ko`흰 퀸은 b8에서 아무 일도 하지 못했고, 검은 룩과 비숍 둘과 나이트가 킹을 구석까지 몰았어요. 체스 잡지에 실리면서 세기의 게임이라는 이름이 붙었어요.`]}]},
 {id: 'spassky', name: ko`영화에 나온 판`, w: ko`스파스키`, b: ko`브론스타인`, y: 1960, place: ko`레닌그라드`, win: 'w', en: 'Spassky Bronstein From Russia with Love', what: ko`룩이 잡힐 자리에서 나이트를 앞으로 보내요.`, by: ko`스파스키`, tag: ko`디스커버드`,
  pgn: 'e4 e5 f4 exf4 Nf3 d5 exd5 Bd6 Nc3 Ne7 d4 O-O Bd3 Nd7 O-O h6 Ne4 Nxd5 c4 Ne3 Bxe3 fxe3 c5 Be7 Bc2 Re8 Qd3 e2 Nd6 Nf8 Nxf7 exf1=Q+ Rxf1 Bf5 Qxf5 Qd7 Qf4 Bf6 N3e5 Qe7 Bb3 Bxe5 Nxe5+ Kh7 Qe4+'.split(' '), sc: [
   {n: 0, h: ko`킹스 갬빗`, t: [ko`1960년 2월 레닌그라드에서 열린 소련 선수권이에요. 스파스키는 두 번째 수부터 폰을 내주는 킹스 갬빗을 골랐어요. 영화 007 위기일발의 체스 장면이 이 판에서 나왔어요.`]},
   {n: 28, h: ko`잡힐 룩을 두고`, t: [ko`검은 폰이 e2까지 와서 f1의 룩을 공격해요. 스파스키는 룩을 피하지 않고 나이트를 d6으로 보내요. 지금의 엔진은 퀸으로 폰을 잡는 쪽이 더 낫다고 봐요. 그래도 검은 편은 정확한 답을 찾지 못했어요.`]},
   {n: 42, h: ko`열리는 길`, t: [ko`흰 나이트가 f7에 있고, 그 뒤에서 b3의 비숍이 g8의 킹을 보고 있어요. 검은 비숍은 e5에 있어요.`], q: ko`흰 차례예요. 두 가지 일을 한 번에 하는 수가 있어요.`, a: ko`나이트가 e5의 비숍을 잡았어요. 나이트가 비키는 순간 b3의 비숍이 킹에게 체크해요. 이런 체크를 디스커버드 체크라고 해요.`},
   {n: 45, h: ko`스물세 수`, t: [ko`퀸이 e4에서 다시 체크하자 브론스타인은 졌다고 인정했어요. 막으려고 g폰을 밀면 f8의 나이트가 잡혀요.`]}]},
 {id: 'tal', name: ko`탈의 나이트`, w: ko`탈`, b: ko`라르센`, y: 1965, place: ko`블레드`, win: 'w', en: 'Tal Larsen Bled Candidates', what: ko`정답이 아니어도 상대가 풀기 어려운 문제를 내요.`, by: ko`탈`, tag: ko`희생`,
  pgn: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 e6 Nc3 d6 Be3 Nf6 f4 Be7 Qf3 O-O O-O-O Qc7 Ndb5 Qb8 g4 a6 Nd4 Nxd4 Bxd4 b5 g5 Nd7 Bd3 b4 Nd5 exd5 exd5 f5 Rde1 Rf7 h4 Bb7 Bxf5 Rxf5 Rxe7 Ne5 Qe4 Qf8 fxe5 Rf4 Qe3 Rf3 Qe2 Qxe7 Qxf3 dxe5 Re1 Rd8 Rxe5 Qd6 Qf4 Rf8 Qe4 b3 axb3 Rf1+ Kd2 Qb4+ c3 Qd6 Bc5 Qxc5 Re8+ Rf8 Qe6+ Kh8 Qf7'.split(' '), sc: [
   {n: 0, h: ko`마지막 열 번째 판`, t: [ko`1965년 세계 챔피언에게 도전할 사람을 가리는 대결이에요. 아홉 판이 끝나고 점수가 같았어요. 탈이 흰 기물이에요.`]},
   {n: 30, h: ko`폰이 쫓아온다`, t: [ko`검은 폰이 b4로 와서 c3의 나이트를 쫓아요. 나이트는 a4나 e2로 피할 수 있어요.`], q: ko`탈이라면 어떻게 했을까요?`, a: ko`나이트를 d5에 던졌어요. 폰이 잡으면 e줄이 열리고 비숍 둘이 검은 킹을 봐요. 지금의 엔진은 검은 편이 막을 수 있다고 보고, 피하는 수를 더 좋게 쳐요. 하지만 시간에 쫓기며 막는 일은 달라요.`},
   {n: 70, h: ko`마지막 문제`, t: [ko`흰 룩이 e8에서 f8의 룩을 묶고 있어요. 검은 퀸은 c5에 있어요.`], q: ko`흰 차례예요. 체크부터 찾아보세요.`, a: ko`퀸이 e6에서 체크하고, 킹이 h8로 가면 퀸이 f7로 들어가요. f8의 룩은 묶여 있어서 퀸을 잡을 수 없어요.`},
   {n: 73, h: ko`풀지 못한 문제`, t: [ko`라르센은 졌다고 인정했고, 탈이 대결에서 이겼어요. 가장 정확한 수와 상대에게 가장 어려운 수가 다를 때도 있어요.`]}]},
 {id: 'reykjavik', name: ko`상대도 박수를 친 판`, w: ko`피셔`, b: ko`스파스키`, y: 1972, place: ko`레이캬비크`, win: 'w', en: 'Fischer Spassky Reykjavik World Championship', what: ko`조용히 조이다가 룩으로 킹 앞을 열어요.`, by: ko`피셔`, tag: ko`포지션`,
  pgn: 'c4 e6 Nf3 d5 d4 Nf6 Nc3 Be7 Bg5 O-O e3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7 Nxd5 exd5 Rc1 Be6 Qa4 c5 Qa3 Rc8 Bb5 a6 dxc5 bxc5 O-O Ra7 Be2 Nd7 Nd4 Qf8 Nxe6 fxe6 e4 d4 f4 Qe7 e5 Rb8 Bc4 Kh8 Qh3 Nf8 b3 a5 f5 exf5 Rxf5 Nh7 Rcf1 Qd8 Qg3 Re7 h4 Rbb7 e6 Rbc7 Qe5 Qe8 a4 Qd8 R1f2 Qe8 R2f3 Qd8 Bd3 Qe8 Qe4 Nf6 Rxf6 gxf6 Rxf6 Kg8 Bc4 Kh8 Qf4'.split(' '), sc: [
   {n: 0, h: ko`뜻밖의 첫 수`, t: [ko`1972년 7월 23일 아이슬란드, 세계 선수권 여섯 번째 판이에요. 늘 킹 앞의 폰으로 시작하던 피셔가 c4를 뒀어요.`]},
   {n: 38, h: ko`가운데를 흔들다`, t: [ko`흰 나이트가 e6의 비숍을 잡았고 검은 폰이 되잡았어요. 이제 e4로 폰이 나가요. 검은 폰들은 넓게 퍼져 있지만 서로 지켜 주기 어려워요.`]},
   {n: 61, h: ko`e6의 폰`, t: [ko`흰 폰이 e6까지 왔어요. 이 폰 하나가 검은 룩과 퀸을 모두 뒷줄에 묶어 둬요. 피셔는 서두르지 않고 룩 둘을 f줄에 겹쳐 뒀어요.`]},
   {n: 74, h: ko`하나 남은 수비`, t: [ko`검은 나이트가 f6에서 킹을 지켜요. 흰 룩 둘이 f줄에 있고 퀸은 e4에 있어요.`], q: ko`흰 차례예요. 준비가 끝났어요. 어떻게 열까요?`, a: ko`룩으로 f6의 나이트를 잡았어요. 폰이 되잡으면 다른 룩이 또 잡아 킹 앞이 텅 비어요. 룩과 나이트를 바꾼 셈이지만, 킹을 지킬 폰이 사라져요.`},
   {n: 81, h: ko`함께 친 박수`, t: [ko`스파스키는 졌다고 인정하고, 관객과 함께 박수를 쳤어요. 피셔는 이 판으로 대결에서 처음 앞섰어요.`]}]},
 {id: 'octopus', name: ko`문어 나이트`, w: ko`카르포프`, b: ko`카스파로프`, y: 1985, place: ko`모스크바`, win: 'b', en: 'Karpov Kasparov octopus', what: ko`나이트 하나가 d3에서 흰 진영을 얼려요.`, by: ko`카스파로프`, tag: ko`좋은 자리`,
  pgn: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nb5 d6 c4 Nf6 N1c3 a6 Na3 d5 cxd5 exd5 exd5 Nb4 Be2 Bc5 O-O O-O Bf3 Bf5 Bg5 Re8 Qd2 b5 Rad1 Nd3 Nab1 h6 Bh4 b4 Na4 Bd6 Bg3 Rc8 b3 g5 Bxd6 Qxd6 g3 Nd7 Bg2 Qf6 a3 a5 axb4 axb4 Qa2 Bg6 d6 g4 Qd2 Kg7 f3 Qxd6 fxg4 Qd4+ Kh1 Nf6 Rf4 Ne4 Qxd3 Nf2+ Rxf2 Bxd3 Rfd2 Qe3 Rxd3 Rc1 Nb2 Qf2 Nd2 Rxd1+ Nxd1 Re1+'.split(' '), sc: [
   {n: 0, h: ko`도전자의 검은 기물`, t: [ko`1985년 모스크바, 세계 선수권 열여섯 번째 판이에요. 스물두 살의 도전자 카스파로프가 검은 기물이에요.`]},
   {n: 31, h: ko`가장 좋은 자리`, t: [ko`검은 폰 하나가 모자라지만 기물들은 모두 활발해요. b4의 나이트가 더 깊이 들어갈 수 있어요.`], q: ko`검은 차례예요. 나이트에게 가장 좋은 칸은 어디일까요?`, a: ko`d3에 놓았어요. 여기서 b2, c1, e1, f2를 모두 눌러서 흰 룩들이 설 자리가 없어요. f5의 비숍이 뒤에서 지켜 줘요. 여덟 칸으로 다리를 뻗은 모습 때문에 문어라고 불러요.`},
   {n: 67, h: ko`드디어 비킨 길`, t: [ko`흰 퀸이 d3의 나이트를 잡았어요. 그런데 검은 비숍이 g6에 있고, e4의 나이트가 그 앞을 막고 있어요.`], q: ko`검은 차례예요. 나이트를 어떻게 비킬까요?`, a: ko`나이트가 f2에서 체크해요. 룩이 나이트를 잡으면 길이 열린 비숍이 d3의 퀸을 잡아요.`},
   {n: 80, h: ko`한 칸의 힘`, t: [ko`카르포프는 졌다고 인정했어요. 카스파로프는 이 대결에서 이겨 세계 챔피언이 됐어요. 좋은 자리에 앉은 나이트는 룩만큼 일해요.`]}]},
 {id: 'polgar', name: ko`폴가르의 시칠리안`, w: ko`시로프`, b: ko`유디트 폴가르`, y: 1994, place: ko`부에노스아이레스`, win: 'b', en: 'Shirov Judit Polgar Sicilian', what: ko`공격하러 온 폰을 먼저 두드려 스물아홉 수 만에 이겨요.`, by: ko`폴가르`, tag: ko`반격`,
  pgn: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 d6 g4 a6 Be3 Nge7 Nb3 b5 f4 Bb7 Qf3 g5 fxg5 Ne5 Qg2 b4 Ne2 h5 gxh5 Nf5 Bf2 Qxg5 Na5 Ne3 Qg3 Qxg3+ Nxg3 Nxc2+ Kd1 Nxa1 Nxb7 b3 axb3 Nxb3 Kc2 Nc5 Nxc5 dxc5 Be1 Nf3 Bc3 Nd4+ Kd3 Bd6 Bg2 Be5 Kc4 Ke7 Ra1 Nc6'.split(' '), sc: [
   {n: 0, h: ko`시칠리안 대회`, t: [ko`1994년 10월 부에노스아이레스에서 열린 대회의 판이에요. 헝가리의 유디트 폴가르가 검은 기물이에요. 상대 시로프는 공격으로 이름난 선수예요.`]},
   {n: 19, h: ko`밀려오는 폰들`, t: [ko`흰 폰이 e4, f4, g4에 나란히 서서 밀고 들어올 준비를 해요. 검은 나이트는 c6과 e7에 있어요.`], q: ko`검은 차례예요. 막고 기다릴까요, 먼저 두드릴까요?`, a: ko`폰을 g5로 밀었어요. f4의 폰이 g5를 잡으면 e5가 비고, 검은 나이트가 그 한가운데로 뛰어들어요.`},
   {n: 31, h: ko`서로 마주 본 퀸`, t: [ko`흰 나이트가 b7의 비숍을 공격하고, 두 퀸은 g줄에서 마주 봐요.`], q: ko`검은 차례예요. 비숍을 구하는 것보다 센 수가 있어요.`, a: ko`나이트를 e3에 놓았어요. g2의 퀸과 c2를 함께 노려요. 흰 퀸이 g5의 퀸을 잡으면 나이트가 f3에서 체크메이트예요. 흰 킹 둘레가 자기 기물로 꽉 차 있거든요.`},
   {n: 58, h: ko`남은 것 세어 보기`, t: [ko`흰 편은 비숍이 하나 더 있지만, 검은 편은 룩이 하나 더 있어요. 흰 킹은 c4까지 나와 있어요. 시로프는 여기서 졌다고 인정했어요. 공격하는 상대에게도 빈칸은 생겨요.`]}]},
 {id: 'deepblue', name: ko`기계가 이긴 날`, w: ko`딥 블루`, b: ko`카스파로프`, y: 1997, place: ko`뉴욕`, win: 'w', en: 'Deep Blue Kasparov IBM computer', what: ko`컴퓨터가 세계 챔피언을 열아홉 수 만에 이겨요.`, by: ko`딥 블루`, tag: ko`기물 희생`,
  pgn: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Ng5 Ngf6 Bd3 e6 N1f3 h6 Nxe6 Qe7 O-O fxe6 Bg6+ Kd8 Bf4 b5 a4 Bb7 Re1 Nd5 Bg3 Kc8 axb5 cxb5 Qd3 Bc6 Bf5 exf5 Rxe7 Bxe7 c4'.split(' '), sc: [
   {n: 0, h: ko`마지막 여섯 번째 판`, t: [ko`1997년 5월 11일 뉴욕. 다섯 판이 끝나고 점수가 같았어요. IBM의 컴퓨터 딥 블루가 흰 기물이고, 세계 챔피언 카스파로프가 검은 기물이에요.`]},
   {n: 14, h: ko`쫓긴 나이트`, t: [ko`검은 폰이 h6으로 와서 g5의 나이트를 쫓아요. 검은 킹은 아직 e8에 있어요.`], q: ko`흰 차례예요. 물러설까요?`, a: ko`나이트로 e6의 폰을 잡았어요. f폰이 나이트를 잡으면 비숍이 g6에서 체크하고, 킹은 캐슬링할 수 없게 돼요. 잘 알려진 수였는데, 카스파로프는 그 앞에서 순서를 잘못 골랐어요.`},
   {n: 34, h: ko`e줄이 열렸다`, t: [ko`검은 폰이 f5의 비숍을 잡으면서 e줄이 열렸어요. 흰 룩은 e1에 있어요.`], q: ko`흰 차례예요. 열린 줄을 어떻게 쓸까요?`, a: ko`룩으로 e7의 퀸을 잡았어요. 룩은 비숍에게 되잡히지만, 퀸을 얻었고 검은 킹은 가운데에 남았어요.`},
   {n: 37, h: ko`사람과 기계`, t: [ko`카스파로프는 졌다고 인정했고, 딥 블루가 대결에서 이겼어요. 세계 챔피언이 정식 대결에서 컴퓨터에게 진 첫 번째예요. 지금은 휴대폰의 엔진도 그때보다 강해요. 그래서 이제는 엔진의 수를 이해하는 일이 더 중요해졌어요.`]}]},
 {id: 'kasparov', name: ko`카스파로프의 불멸의 게임`, w: ko`카스파로프`, b: ko`토팔로프`, y: 1999, place: ko`베이크안제이`, win: 'w', en: 'Kasparov Topalov Wijk aan Zee Immortal', what: ko`킹이 판 끝에서 끝까지 쫓겨 와요.`, by: ko`카스파로프`, tag: ko`킹 사냥`,
  pgn: 'e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2 c6 f3 b5 Nge2 Nbd7 Bh6 Bxh6 Qxh6 Bb7 a3 e5 O-O-O Qe7 Kb1 a6 Nc1 O-O-O Nb3 exd4 Rxd4 c5 Rd1 Nb6 g3 Kb8 Na5 Ba8 Bh3 d5 Qf4+ Ka7 Rhe1 d4 Nd5 Nbxd5 exd5 Qd6 Rxd4 cxd4 Re7+ Kb6 Qxd4+ Kxa5 b4+ Ka4 Qc3 Qxd5 Ra7 Bb7 Rxb7 Qc4 Qxf6 Kxa3 Qxa6+ Kxb4 c3+ Kxc3 Qa1+ Kd2 Qb2+ Kd1 Bf1 Rd2 Rd7 Rxd7 Bxc4 bxc4 Qxh8 Rd3 Qa8 c3 Qa4+ Ke1 f4 f5 Kc1 Rd2 Qa7'.split(' '), sc: [
   {n: 0, h: ko`바닷가 마을의 대회`, t: [ko`1999년 네덜란드 베이크안제이. 카스파로프가 흰 기물이에요. 검은 킹이 a7에서 e1까지 걸어오는 판이에요.`]},
   {n: 46, h: ko`룩을 던지다`, t: [ko`카스파로프는 d4의 폰을 룩으로 잡아요. 킹이 b6으로 피했다면 버틸 수 있었다고 해요. 토팔로프는 룩을 잡았어요.`]},
   {n: 48, h: ko`두 번째 룩`, t: [ko`검은 폰이 d4에 와 있고, 흰 퀸은 f4에 있어요. 검은 퀸은 d6에서 버텨요.`], q: ko`흰 차례예요. 룩이 하나 남았어요. 어떻게 쓸까요?`, a: ko`남은 룩도 e7에 던지며 체크해요. 퀸이 룩을 잡으면 흰 퀸이 d4에서 체크하고, 이어서 b6과 c6에서 킹을 몰아가요. 그래서 킹은 b6으로 나와요.`},
   {n: 70, h: ko`흰 진영에 온 검은 킹`, t: [ko`검은 킹이 d1까지 왔어요. 검은 퀸은 c4에서 버티고 있어요.`], q: ko`흰 차례예요. 체크가 아닌 좋은 수가 있어요.`, a: ko`비숍을 f1에 놓아 퀸을 공격했어요. 퀸이 비숍을 잡으면 흰 퀸이 c2에서 체크하고, 룩이 e7에서 또 체크해 킹이 버티지 못해요.`},
   {n: 87, h: ko`먼 길`, t: [ko`카스파로프는 룩을 되찾고 이겼어요. 오래 두고 이야기되는 까닭은 희생이 커서가 아니라, 열 수가 넘는 앞까지 이어져 있어서예요.`]}]},
 {id: 'anand', name: ko`아난드의 불멸의 게임`, w: ko`아로니안`, b: ko`아난드`, y: 2013, place: ko`베이크안제이`, win: 'b', en: 'Aronian Anand Wijk Tata Steel', what: ko`백 년 전 명경기를 떠올리게 하는 공격이에요.`, by: ko`아난드`, tag: ko`킹 공격`,
  pgn: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5 Bd3 Bd6 O-O O-O Qc2 Bb7 a3 Rc8 Ng5 c5 Nxh7 Ng4 f4 cxd4 exd4 Bc5 Be2 Nde5 Bxg4 Bxd4+ Kh1 Nxg4 Nxf8 f5 Ng6 Qf6 h3 Qxg6 Qe2 Qh5 Qd3 Be3'.split(' '), sc: [
   {n: 0, h: ko`세계 챔피언의 검은 기물`, t: [ko`2013년 1월 베이크안제이. 그때 세계 챔피언이던 인도의 아난드가 검은 기물이에요.`]},
   {n: 31, h: ko`비숍 둘과 나이트`, t: [ko`흰 비숍이 g4의 나이트를 공격해요. b7과 c5의 비숍은 모두 흰 킹 쪽을 봐요.`], q: ko`검은 차례예요. 나이트를 물릴까요?`, a: ko`다른 나이트를 e5로 보내 하나를 더 걸었어요. 폰이 잡으면 퀸이 d4에서 체크하고, 퀸을 g1에 내준 다음 나이트가 f2에서 끝내요. 킹이 자기 기물에 둘러싸여 끝나는 이런 모양을 스머더드 메이트라고 해요.`},
   {n: 43, h: ko`퀸의 자리`, t: [ko`검은 퀸은 g6에 있고, 비숍 둘이 긴 대각선을 차지했어요. 흰 폰이 h3에서 g4의 나이트를 공격해요.`], q: ko`검은 차례예요. 나이트를 지키며 더 세게 둘 수 있을까요?`, a: ko`퀸을 h5로 옮겼어요. h3의 폰이 나이트를 잡으면 h줄이 열려 흰 킹이 위험해요.`},
   {n: 46, h: ko`길 막기`, t: [ko`비숍이 e3으로 가면서 흰 퀸이 h3을 지키는 길을 막았어요. 다음은 퀸이 h3을 잡으며 체크해요. 1907년 루빈스타인의 판과 닮아서 함께 이야기돼요. 자료실에서 이어서 보세요.`]}]},
 {id: 'carlsen', name: ko`생일의 마지막 수`, w: ko`칼센`, b: ko`카랴킨`, y: 2016, place: ko`뉴욕`, win: 'w', en: 'Carlsen Karjakin World Championship queen sacrifice', what: ko`세계 선수권의 마지막 수가 퀸 희생이었어요.`, by: ko`칼센`, tag: ko`퀸 희생`,
  pgn: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 f3 e5 Nb3 Be7 c4 a5 Be3 a4 Nc1 O-O Nc3 Qa5 Qd2 Na6 Be2 Nc5 O-O Bd7 Rb1 Rfc8 b4 axb3 axb3 Qd8 Nd3 Ne6 Nb4 Bc6 Rfd1 h5 Bf1 h4 Qf2 Nd7 g3 Ra3 Bh3 Rca8 Nc2 R3a6 Nb4 Ra5 Nc2 b6 Rd2 Qc7 Rbd1 Bf8 gxh4 Nf4 Bxf4 exf4 Bxd7 Qxd7 Nb4 Ra3 Nxc6 Qxc6 Nb5 Rxb3 Nd4 Qxc4 Nxb3 Qxb3 Qe2 Be7 Kg2 Qe6 h5 Ra3 Rd3 Ra2 R3d2 Ra3 Rd3 Ra7 Rd5 Rc7 Qd2 Qf6 Rf5 Qh4 Rc1 Ra7 Qxf4 Ra2+ Kh1 Qf2 Rc8+ Kh7 Qh6+'.split(' '), sc: [
   {n: 0, h: ko`빠른 대국 네 번째 판`, t: [ko`2016년 11월 30일 뉴욕, 칼센의 스물여섯 번째 생일이에요. 열두 판을 두고도 점수가 같아서 짧은 시간으로 승부를 가렸고, 이 판이 그 마지막이에요. 칼센이 흰 기물이에요.`]},
   {n: 76, h: ko`넓은 판`, t: [ko`흰 편은 룩이 둘이고, 검은 편은 룩과 비숍이 하나씩이에요. 칼센은 서두르지 않고 룩을 열린 줄로 옮길 준비를 해요.`]},
   {n: 98, h: ko`한 수만 틀려도`, t: [ko`검은 퀸과 룩이 흰 킹을 바로 앞에서 노려요. 흰 편이 이번에 끝내지 못하면 져요.`], q: ko`흰 차례예요. 두 수면 끝나요. 가장 놀라운 체크를 찾아보세요.`, a: ko`퀸을 h6에 던졌어요. 킹이 잡으면 c8의 룩이 h8로 가서 체크메이트예요. 폰이 잡으면 f5의 룩이 f7에서 체크메이트예요.`},
   {n: 99, h: ko`마침표`, t: [ko`카랴킨은 졌다고 인정했고, 칼센이 세계 챔피언 자리를 지켰어요. 이기고 있어도 지고 있어도 마지막에는 체크부터 모두 살펴보세요.`]}]},
]);

const seen = new Map();
/* n번째 반수까지 둔 국면. 한 판을 한 번만 둬 보고 기억한다 */
export function spot(g, n) {
  if (!seen.has(g.id)) { const c = new Chess(), L = [{fen: c.fen(), last: null}]; for (const s of g.pgn) { const last = c.move(s); L.push({fen: c.fen(), last}); } seen.set(g.id, L); }
  return seen.get(g.id)[n];
}
/* 목록에 보일 장면: 마지막으로 묻는 자리 */
export const face = g => spot(g, g.sc.findLast(s => s.q).n);
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/\s+/g, '');
/* 이름, 선수, 연도, 곳, 주제로 찾는다. 1900처럼 넉 자리 뒤에 '년대'가 오면 그 십 년을 찾는다 */
export function find(text) {
  const words = text.trim().split(/\s+/).filter(Boolean); if (!words.length) return GAMES;
  return GAMES.filter(g => { const all = plain([g.name, g.w, g.b, en() ? g.y : g.y + ko`년`, g.place, g.tag, g.what, g.en].join(' ')); return words.every(w => { const d = w.match(/^(\d{3})0(?:년대|s)$/i); return d ? String(g.y).startsWith(d[1]) : all.includes(plain(w)); }); });
}
