import {el, add, h, p, act} from '../ui.js';
import {ko, lang} from '../lang.js';
import {caps} from '../voice.js';
import {S, connect, flush, forget, wipe} from '../state.js';

async function post(path, body = {}) {
  let r; try { r = await fetch(path, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)}); } catch { throw new Error(ko`인터넷에 연결되지 않았어요. 연결을 확인하고 다시 해 주세요.`); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || ko`잠시 문제가 생겼어요. 다시 해 주세요.`); return d;
}
/* 계정과 상관없이 이 화면에 두는 것 */
function rest(app) {
  let sure = false; const del = act(ko`학습 기록 모두 지우기`, () => { if (sure) { wipe(); app.flash(ko`기록을 모두 지웠어요.`); app.go('home'); } else { sure = true; del.lastChild.textContent = ko`한 번 더 누르면 지워지고 되돌릴 수 없어요`; } }, 'trash', 'quiet');
  return (S.notes.length > 0 || S.games.length > 0 || S.plan) && el('div', {className: 'rest'}, del);
}
const alertLine = () => p('', 'small error'), mailHint = ko`Google로 로그인한 적이 있는 계정은 위의 Google 버튼으로 들어와 주세요.`;

function mine(app, page, says) {
  let left = false; // 저장하지 못한 기록이 있다고 이미 알렸다
  const google = app.user.google;
  const leave = path => async () => {
    says.textContent = '';
    const kept = await flush(); if (!page.isConnected) return;
    if (!kept && !left) { left = true; says.textContent = ko`아직 계정에 저장하지 못한 기록이 있어요. 인터넷이 연결되면 다시 로그아웃해 주세요. 지금 로그아웃하면 그 기록은 이 브라우저에서 지워져요.`; out.lastChild.textContent = ko`저장하지 않고 로그아웃`; return; }
    try { await post(path); } catch (e) { says.textContent = e.message; return; } // 실제로 로그아웃된 뒤에만 이 브라우저의 기록을 비운다
    forget(); app.user = null; app.header(); app.go('home');
  }, out = act(ko`로그아웃`, leave('/api/auth/logout')), all = act(ko`모든 기기에서 로그아웃`, leave('/api/auth/logout-all'), 'undo', 'quiet');
  const mail = el('input', {id: 'confirm-mail', type: 'email', className: 'field', autocomplete: 'off', aria: {label: ko`확인을 위해 이메일 쓰기`}, placeholder: app.user.email});
  const gone = el('div', {hidden: true}, p(ko`계정과 모든 학습 기록이 지워지고 되돌릴 수 없어요. 계속하려면 가입한 이메일을 써 주세요.`), mail,
    act(ko`계정 지우기`, async () => { try { await post('/api/auth/delete', {confirm: mail.value.trim()}); forget(); app.user = null; app.header(); app.go('home'); } catch (e) { says.textContent = e.message; } }, 'trash'));
  add(page, h(1, ko`${app.user.name} 님`), p(ko`${app.user.email}${google ? ko` Google 계정으` : ko`으`}로 로그인했어요. 기록과 연습이 이 계정에 저장돼서 다른 기기에서도 이어 할 수 있어요.`),
    caps.coach && caps.free > 0 && p(ko`AI 코치와는 하루 ${caps.free}번까지 무료로 이야기할 수 있어요.`),
    out, all, act(ko`계정을 지우고 싶어요`, () => { gone.hidden = !gone.hidden; }, 'trash', 'quiet'), gone, says);
}

let joining = false, waiting = null; // waiting: 코드를 기다리는 가입 정보. 새로고침하면 사라진다
export default app => {
  const page = el('div', {className: 'narrow'}), says = alertLine(); says.setAttribute('role', 'alert');
  if (app.user) { mine(app, page, says); add(page, rest(app)); return [page]; }
  if (app.known === 'wait') { page.append(h(1, ko`로그인`), p(ko`로그인 상태를 확인하고 있어요.`)); return [page]; }
  if (app.known === 'fail') { page.append(h(1, ko`로그인`), p(ko`지금은 로그인을 확인하지 못했어요. 기록은 이 브라우저에 안전하게 남아 있어요.`), act(ko`다시 확인하기`, () => { app.known = 'wait'; app.render(); app.hello(); }, 'redo')); return [page]; }
  if (!app.server.accounts) { page.append(h(1, ko`로그인`), p(ko`이 화면에서는 로그인을 쓸 수 없어요. 기록은 이 브라우저에 저장돼요.`)); return [page]; }
  const canGoogle = Boolean(app.server.googleClientId), closed = joining && !app.server.mail;
  const enter = async (path, body) => {
    says.textContent = '';
    try {
      const {user, linked, sent} = await post(path, body); if (sent) { waiting = body; app.render(); return; }
      waiting = null; joining = false; app.user = user; await connect(user); app.header(); app.go('home');
      if (linked) app.flash(ko`이제 이 계정은 Google로 로그인해요. 예전 비밀번호는 더 쓰지 않아도 돼요.`);
    } catch (e) { says.textContent = e.message + (canGoogle && path.endsWith('/login') && /비밀번호가 맞지|password/.test(e.message) ? ' ' + mailHint : ''); }
  };
  const field = (id, label, type, auto, extra = {}) => el('label', {htmlFor: id}, el('span', {textContent: label}), el('input', {id, name: id, type, autocomplete: auto, required: true, className: 'field', ...extra}));
  if (waiting) return codePage(app, page, says, field, enter);
  const form = el('form', {onsubmit: e => { e.preventDefault(); const d = Object.fromEntries(new FormData(form)); enter(joining ? '/api/auth/signup' : '/api/auth/login', d); }},
    joining && field('name', ko`이름`, 'text', 'nickname', {maxLength: 40}), field('email', ko`이메일`, 'email', 'email'), field('password', ko`비밀번호`, 'password', joining ? 'new-password' : 'current-password', joining ? {minLength: 8} : {}),
    says, el('button', {className: 'main', textContent: joining ? ko`인증코드 받기` : ko`로그인`}));
  const g = el('div', {className: 'google'});
  page.append(h(1, joining ? ko`가입하기` : ko`로그인`), p(ko`기존 EasyMate 회원은 쓰던 계정 그대로 로그인하면 돼요.${canGoogle ? ko` Google로 한 번 들어온 계정은 다음부터도 Google로 로그인해요.` : ''}`), g, closed ? p(ko`지금은 Google로만 가입할 수 있어요.`) : form,
    act(joining ? ko`이미 계정이 있어요` : ko`처음이에요. 가입할게요`, () => { joining = !joining; app.render(); }, 'user', 'quiet'));
  add(page, rest(app)); if (canGoogle) googleButton(g, app.server.googleClientId, credential => enter('/api/auth/google', {credential})); return [page];
};
/* 메일로 보낸 여섯 자리를 넣는 화면 */
function codePage(app, page, says, field, enter) {
  const go = el('button', {className: 'main', textContent: ko`가입 마치기`}), box = field('code', ko`인증코드 여섯 자리`, 'text', 'one-time-code', {inputMode: 'numeric', maxLength: 7, pattern: '[0-9 ]{6,7}', title: ko`숫자 여섯 자리`});
  const form = el('form', {onsubmit: async e => { e.preventDefault(); if (go.disabled) return; go.disabled = true; await enter('/api/auth/signup', {...waiting, code: new FormData(form).get('code')}); go.disabled = false; }}, box, says, go);
  const again = act(ko`코드 다시 받기`, async () => { says.textContent = ''; try { await post('/api/auth/signup', waiting); says.textContent = ko`코드를 새로 보냈어요. 먼저 받은 코드는 쓸 수 없어요.`; } catch (e) { says.textContent = e.message; } }, 'redo', 'quiet');
  page.append(h(1, ko`메일을 확인해 주세요`), p(ko`${waiting.email}로 여섯 자리 숫자를 보냈어요. 10분 안에 넣어 주세요. 보이지 않으면 스팸함도 살펴봐 주세요.`), form, again, act(ko`이메일 고치기`, () => { waiting = null; app.render(); }, 'pencil', 'quiet'));
  queueMicrotask(() => box.querySelector('input').focus()); return [page];
}
let script;
function googleButton(node, client_id, done) {
  script ??= new Promise((ok, no) => { const s = el('script', {src: 'https://accounts.google.com/gsi/client', async: true, onload: ok, onerror: no}); document.head.append(s); });
  script.then(() => { if (!node.isConnected) return; google.accounts.id.initialize({client_id, callback: r => done(r.credential)}); google.accounts.id.renderButton(node, {theme: 'outline', size: 'large', shape: 'rectangular', text: 'continue_with', locale: lang(), width: Math.min(400, node.nextElementSibling.clientWidth)}); }).catch(() => { script = null; node.replaceChildren(p(ko`Google 로그인을 불러오지 못했어요. 이메일로 로그인해 주세요.`, 'small')); });
}
