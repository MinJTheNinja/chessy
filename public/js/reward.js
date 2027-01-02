// 연습을 마쳤을 때의 말과 다음 할 일. 퍼즐, 기초 마무리, 명경기 화면이 함께 쓴다
import {taskText, nextTask} from './plan.js';
import {start} from './views/plan.js';
import {ko} from './lang.js';

/* 플랜에서 이어서 할 과제 하나. 없으면 null */
export const upNext = app => { const t = nextTask(); return t ? [taskText(t), () => start(app, t), 'next'] : null; };
/* hit은 track()의 결과. 마친 과제가 있으면 안내하고 true */
export function reward(app, hit, ...more) {
  if (!hit) return false;
  const {talk} = app, next = !hit.day && upNext(app);
  talk.coach(hit.all ? ko`일곱 번의 연습을 끝까지 마쳤어요!` : hit.day ? ko`이번 연습을 모두 마쳤어요. 다음 연습은 언제 와도 기다리고 있어요.` : ko`오늘 연습의 ‘${taskText(hit.task)}’도 마쳤어요.`, {speak: false});
  talk.offer(next || [ko`내 체스로`, () => app.go('home'), 'plan'], ...more);
  return true;
}
