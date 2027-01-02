import {el, h, p, act, img} from '../ui.js';
import {ko} from '../lang.js';
const link = (href, text) => el('a', {href, target: '_blank', rel: 'noopener', textContent: text});
const person = (src, name, role) => el('figure', {}, img(src, name), el('figcaption', {}, el('b', {textContent: name}), role));
const did = (when, title, text, ...more) => el('li', {}, el('time', {textContent: when}), el('div', {}, h(3, title), text && p(text), ...more));
export default app => [el('div', {className: 'wide about'}, h(1, ko`규칙은 아는데, 다음 수를 모르겠어서`),
  p(ko`EasyMate는 체스를 좋아하지만 어느 순간 실력이 멈춘 고등학생이 만들기 시작했어요. 정답을 알려 주는 엔진은 많은데, 내 생각이 왜 틀렸는지 들어 주는 곳은 찾기 어려웠어요. 그래서 처음 배우는 사람도, 배우는 중인 사람도 자기 생각을 말하며 늘 수 있는 코치를 만들고 있어요.`, 'lead'),
  h(2, ko`팀`, 'gap'), el('div', {className: 'team'}, person('team1', ko`성민종`, 'Founder'), person('team2', ko`김예원`, 'Co-founder, CMO'), person('team3', ko`이재현`, 'CTO')),
  h(2, ko`지금까지 한 일`, 'gap'), el('ol', {className: 'did-list'},
    did('2026. 9. 12~13', ko`처인성문화제 체스 체험부스`, ko`용인 처인성 전투를 체스 기물과 퍼즐로 옮겨 이틀 동안 시민과 함께 뒀어요. 용인학연구소가 역사 자문을 맡았고, 현장에서 181명이 새로 가입했어요.`, img('booth', ko`처인성문화제 부스에서 3D 프린트 기물로 체스를 두는 손`)),
    did('2026. 10. 11', ko`포은문화제 체스 체험`, ko`포은 정몽주의 이야기를 따라 기물의 움직임을 배우는 체험과 체스 멘토링을 진행했어요.`),
    did(ko`언론`, ko`기사로 소개된 활동`, '', link('https://www.gnjn.co.kr/news/articleView.html?idxno=124039', ko`경기남부저널, 청소년이 새롭게 풀어낸 처인성`), link('https://www.gdodam.co.kr/S2N4/20028', ko`경기도담, 역사문화 논문공모와 청소년 참여`), link('http://www.nggnews.co.kr/news/articleView.html?idxno=37025', ko`뉴스경기, 제35회 처인성문화제의 참여형 콘텐츠`)),
    did(ko`함께하기`, ko`수업과 행사 협력`, ko`학교, 도서관, 문화 기관과 체스 수업이나 체험을 함께 만들어요.`, el('a', {href: 'mailto:easymate.team@gmail.com', textContent: 'easymate.team@gmail.com'}))))];
