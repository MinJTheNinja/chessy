import {el, h, p, act, icon, img} from '../ui.js';
import {S} from '../state.js';
import {mini} from '../board.js';
import {ruler} from '../ruler.js';
import {setElo} from '../notes.js';
import {THEMES} from '../words.js';
import {today, taskText, taskLeft, doneTask, makePlan} from '../plan.js';
import {start} from './plan.js';

export default app => {
  const hero = el('section', {className: 'hero'}), box = el('div', {className: 'hero-in'}); hero.append(box);
  const i = today();
  if (i >= 0) box.append(h(1, i ? '이어서 둬 볼까요?' : '첫 연습을 시작해요'), p(`학습 플랜 ${i + 1}번째 연습이에요.`), el('ul', {className: 'todo'}, S.plan.days[i].map(t => el('li', {className: doneTask(t) ? 'did' : ''}, act(taskText(t) + (taskLeft(t) ? ` (${taskLeft(t)})` : ''), () => start(app, t), doneTask(t) ? 'check' : 'next')))), act('다른 걸 하고 싶어요. 바로 한 판 둘게요', () => app.go('play'), 'play', 'quiet'));
  else if (S.me.known) box.append(h(1, S.plan ? '플랜을 모두 마쳤어요' : '이제 플랜을 짜 볼까요?'), p('지금 Elo와 코치 노트를 다시 읽고 다음 일곱 번의 연습을 짜 줄게요.'), el('button', {type: 'button', className: 'main', textContent: '새 학습 플랜 만들기', onclick: () => { makePlan(); app.go('plan'); }}), act('바로 한 판 둘게요', () => app.go('play'), 'play', 'quiet'));
  else {
    let v = 800; box.append(h(1, '두는 이유까지 배우는 체스'), p('지금 실력에 맞는 상대와 두면서 왜 그렇게 뒀는지 말해 보세요. AI 코치가 듣고 부족한 곳을 찾아 학습 플랜을 짜 줘요.'),
      el('div', {className: 'ask-elo'}, el('b', {textContent: '지금 내 Elo는'}), ruler({min: 400, max: 2400, value: v, label: '지금 내 Elo', onchange: x => v = x})),
      el('div', {className: 'line'}, el('button', {type: 'button', className: 'main', textContent: '내 학습 플랜 만들기', onclick: () => { setElo(v); makePlan(); app.go('plan'); }})),
      el('div', {className: 'line'}, act('Elo를 몰라요. 한 판 두고 정할게요', () => app.go('play'), 'play', 'quiet'), act('체스가 처음이에요', () => { setElo(450); app.go('trip'); }, 'learn', 'quiet')));
  }
  const fork = THEMES.fork;
  return [hero, el('section', {className: 'wide show'},
    el('div', {className: 'show-row'}, mini('r3kbnr/ppp2ppp/2n5/1N1q4/3P4/5N2/PPP2PPP/R1BQK2R w KQkq - 0 1', ['b5c7'], ['b5']),
      el('div', {}, h(2, '두면서 말하면, 코치가 생각을 짚어 줘요'), p('예시 대화예요.', 'small'), el('div', {className: 'sample'}, el('div', {className: 'u-line'}, p('킹을 안전하게 하려고 캐슬링했어요.')), el('div', {className: 'c-line'}, p('킹을 먼저 챙긴 건 좋은 습관이에요. 그런데 나이트가 c7로 뛰면 체크라서 상대는 킹부터 움직여야 해요. 그때 나이트가 또 무엇을 노리고 있나요?'))))),
    el('div', {className: 'show-row turn'}, mini(fork.ex, fork.show, ['c7']),
      el('div', {}, h(2, '놓친 수가 다음 연습이 돼요'), p('포크를 자주 놓치면 포크 퍼즐이 먼저 나오고, 내가 실수한 장면도 퍼즐로 다시 만나요. 이 기록과 지금 Elo를 합쳐 일곱 번의 연습을 짜요.'), act('Chess.com, Lichess 대국으로 바로 분석하기', () => app.go('notes'), 'import')))),
    el('section', {className: 'wide who-row'}, img('coach0', '빨간 목도리를 두른 나무 폰 한칸이'), el('div', {}, h(2, '코치 이름은 한칸이예요'), p('한 칸씩 걸어서 퀸이 된 폰이에요. 체스가 처음이라면 한칸이의 여정을 일곱 장으로 따라 걸으며 규칙을 배워요.'), act('한칸이와 걸어 보기', () => app.go('trip'), 'learn'), act('우리가 누구인지 보기', () => app.go('about'), 'user')))];
};
