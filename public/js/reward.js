// 연습을 마쳤을 때의 말과 다음 할 일. 퍼즐, 기초 마무리, 명경기 화면이 함께 쓴다
import {taskText, nextTask} from './plan.js';
import {start} from './views/plan.js';

/* 플랜에서 이어서 할 과제 하나. 없으면 null */
export const upNext = app => { const t = nextTask(); return t ? [taskText(t), () => start(app, t), 'next'] : null; };
/* hit은 track()의 결과. 마친 과제가 있으면 안내하고 true */
export function reward(app, hit, ...more) {
  if (!hit) return false;
  const {talk} = app, next = !hit.day && upNext(app);
  talk.coach(hit.all ? '학습 플랜을 끝까지 마쳤어요!' : hit.day ? '이번 연습을 모두 마쳤어요. 플랜에 표시해 뒀어요.' : `플랜의 ‘${taskText(hit.task)}’도 마쳤어요.`, {speak: false});
  talk.offer(next || ['학습 플랜 보기', () => app.go('plan'), 'plan'], ...more);
  return true;
}
