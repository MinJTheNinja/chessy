// 아이디로 대국을 불러오는 칸. 내 체스와 가져오기 화면이 같이 쓴다. 엔진을 받지 않게 따로 둔다
import {el, choice} from './ui.js';
import {ko} from './lang.js';

// now: 내 체스에서 아이디를 넣고 넘어왔다. 가져오기 화면이 열리자마자 불러온다
export const want = {site: 'chesscom', user: '', now: false};
export const idBox = () => el('input', {className: 'blank', value: want.user, placeholder: ko`아이디`, autocomplete: 'off', autocapitalize: 'none', spellcheck: false, maxLength: 30, aria: {label: ko`체스 사이트 아이디`}, oninput: e => want.user = e.target.value});
export const siteBox = () => choice(ko`체스 사이트`, [['chesscom', 'Chess.com'], ['lichess', 'Lichess']], want.site, v => want.site = v);
export function grab(app) {
  const user = idBox();
  return el('form', {className: 'grab', onsubmit: e => { e.preventDefault(); if (!user.value.trim()) return user.focus(); want.now = true; app.go('bring'); }},
    el('p', {className: 'sentence'}, siteBox(), ' ', user), el('button', {className: 'main', textContent: ko`내 대국 불러오기`}));
}
