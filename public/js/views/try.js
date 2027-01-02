// 1분 체험. 가입도 엔진도 없이 한 장면을 둬 보고, 왜 뒀는지 말하고, 내 생각 습관의 이름을 하나 얻는다.
// 국면은 첫 화면의 예시와 같다. 수의 평가와 수순은 Stockfish 19 Lite를 깊이 14까지 돌려 확인한 것이고, 한칸이의 말은 미리 적어 둔 것이다.
import {Chess} from '../../vendor/chess.js';
import {h, wait, calm} from '../ui.js';
import {S, save} from '../state.js';
import {uci} from '../tactics.js';
import {josa} from '../words.js';
import {ko} from '../lang.js';
import {send} from '../analytics.js';

export const TRAP = 'r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
// 가장 좋은 수와 0.7 안쪽으로 차이 나는 수
const FINE = ['e1g1', 'b1c3', 'd2d3', 'h2h3', 'c2c3'], BAD = 'var(--bad)', FREE = /공짜|그냥|지키|없|free|nothing|undefended|hanging|defend|protect/i;

export default app => {
  const {board, talk} = app, alive = app.alive(); let tries = 0; const from = Date.now();
  const count = (step, more) => send('try_' + step, {seconds: Math.round((Date.now() - from) / 1000), ...more}), say = (t, o) => talk.coach(t, {speak: false, ...o});
  talk.head.append(h(1, ko`이 폰, 공짜일까요?`)); board.me = 'w'; talk.ask('', false); count('open');
  say(ko`상대가 나이트를 d4로 보냈어요. 나는 흰 기물이에요. 마음 가는 대로 한 수 둬 보세요.`);
  const ready = () => { board.arrows = []; board.set(TRAP); board.onMove = moved; app.status(ko`흰 기물 차례예요. 한 수 둬 보세요.`); };
  ready();

  async function moved(m) {
    const u = uci(m); talk.stop(); board.onMove = null; board.play(TRAP, m); talk.offer(); count('move', {trap: u === 'f3e5', best: u === 'f3d4'}); app.status('');
    if (u === 'f3e5') return why();
    say(u === 'f3d4' ? ko`제일 좋은 수예요! d4의 나이트는 지키는 기물이 없었어요.` : FINE.includes(u) ? ko`둘 만한 수예요. 가장 좋은 수는 d4의 나이트를 잡는 것이었어요. 지키는 기물이 없었거든요.` : ko`그보다 좋은 수가 있었어요. d4의 나이트는 지키는 기물이 없어서 잡을 수 있었어요.`);
    say(ko`그런데 이 자리에는 함정이 있어요. e5 폰도 지키는 기물이 없거든요. 그 폰을 잡으면 어떻게 될까요?`);
    talk.offer([ko`e5 폰을 잡아 보기`, () => { talk.stop(); talk.offer(); const c = new Chess(TRAP), m = c.move('Nxe5'); board.play(TRAP, m); spring(); }, 'next'], ways.play);
  }
  function why() {
    say(ko`왜 그 폰을 잡았어요?`); const told = t => { if (!alive()) return; talk.guide = null; talk.ask('', false); talk.offer(); const free = FREE.test(t); count('why', {free}); say(free ? ko`지키는 기물이 없다는 건 정확히 봤어요. 그럼 이제 상대 차례예요.` : ko`그렇게 생각할 수 있어요. 그럼 이제 상대 차례예요.`); spring(); };
    const pick = t => [t, () => { talk.you(t); told(t); }, 'talk', 'quiet'];
    talk.guide = t => { talk.you(t); told(t); }; talk.ask(ko`떠오른 그대로 말해 주세요`); talk.offer(pick(ko`지키는 기물이 없어서 공짜 같았어요`), pick(ko`나이트를 가운데로 보내고 싶었어요`));
  }
  async function spring() {
    await wait(calm.matches ? 300 : 1300); if (!alive()) return; const fen = board.game.fen(), c = new Chess(fen), m = c.move('Qg5'); board.play(fen, m);
    say(ko`상대 퀸이 g5로 나왔어요. 지키는 기물이 없는 내 기물 둘을 한꺼번에 노려요. 하나는 e5의 나이트예요. 나머지 하나를 판에서 눌러 보세요.`); app.status(ko`퀸이 노리는 다른 하나를 눌러 보세요.`);
    board.onTap = tap; board.focus(); talk.offer([ko`모르겠어요, 알려 주세요`, () => found(false), 'next', 'quiet']);
  }
  function tap(q) {
    if (q === 'g2') return found(true); tries++;
    const p = board.game.get(q), hit = board.game.attackers(q, 'b').includes('g5');
    say(q === 'e5' ? ko`그 나이트가 첫 번째예요. 하나가 더 있어요.` : hit && p?.color === 'w' ? ko`퀸의 길에 있지만 거기는 지키는 기물이 있어요. 잡으면 퀸을 잃어요.` : p?.color === 'w' ? ko`${josa(q, '은', '는')} 퀸의 길에 없어요. 퀸은 가로, 세로, 대각선으로 움직여요.` : ko`내 기물 가운데에서 찾아보세요. g5의 퀸에서 곧게 뻗은 줄을 따라가면 보여요.`);
  }
  function found(ok) {
    talk.stop(); board.onTap = null; board.arrows = [['g5e5', BAD], ['g5g2', BAD]]; board.draw(); app.status(ko`한 번에 둘을 노리는 수예요.`); count('found', {ok, tries});
    say(ok ? ko`맞아요, g2예요! 하나를 지키면 다른 하나를 잃어요.` : ko`답은 g2의 폰이에요. 하나를 지키면 다른 하나를 잃어요.`);
    say(ko`폰은 잘 봤는데, 상대가 다음에 할 일은 지나쳤어요. 이 습관의 이름은 ‘상대의 다음 수’예요. 잡기 전에 한 번만 물어보세요. 이 수를 두면, 상대는 무엇을 하고 싶을까?`);
    say(ko`내가 둔 대국을 가져오면, 어떤 습관이 몇 판에서 되풀이됐는지 찾아 줄게요.`);
    talk.offer([ko`내 대국에서 습관 찾기`, () => { count('go', {to: 'bring'}); app.go('bring'); }, 'import'], ways.play, ways.trip);
  }
  const ways = {
    play: [ko`한 판 둬 보기`, () => { count('go', {to: 'play'}); if (!S.me.known && !S.games.length && !S.game) { S.setup = {...S.setup, elo: 600}; save(); app.go('play', 'now'); } else app.go('play'); }, 'play', 'quiet'],
    trip: [ko`규칙부터 배우기`, () => { count('go', {to: 'trip'}); app.go('trip'); }, 'learn', 'quiet'],
  };
  const skip = () => talk.offer(ways.trip); skip();
};
