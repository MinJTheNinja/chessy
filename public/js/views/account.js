import {el, h, p, act} from '../ui.js';
import {S, connect, disconnect} from '../state.js';

const post = async (path, body = {}) => { const r = await fetch(path, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)}), d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || '잠시 문제가 생겼어요. 다시 해 주세요.'); return d; };
let joining = false;
export default app => {
  const page = el('div', {className: 'narrow'}), says = p('', 'small error'); says.setAttribute('role', 'alert');
  const enter = async (path, body) => { says.textContent = ''; try { const {user} = await post(path, body); app.user = user; await connect(user).catch(() => {}); app.header(); app.go(S.plan || S.notes.length ? 'home' : 'plan'); } catch (e) { says.textContent = e.message; } };
  if (app.user) { let sure = false; const mail = el('input', {id: 'confirm-mail', type: 'email', className: 'field', autocomplete: 'off', aria: {label: '확인을 위해 이메일 쓰기'}, placeholder: app.user.email}), gone = el('div', {hidden: true}, p('계정과 모든 학습 기록이 지워지고 되돌릴 수 없어요. 계속하려면 가입한 이메일을 써 주세요.'), mail, act('계정 지우기', async () => { try { await post('/api/auth/delete', {confirm: mail.value.trim()}); app.user = null; await disconnect(); app.header(); app.go('home'); } catch (e) { says.textContent = e.message; } }, 'trash'));
    page.append(h(1, `${app.user.name} 님`), p(`${app.user.email}로 로그인했어요. 코치 노트와 학습 플랜이 이 계정에 저장돼서 다른 기기에서도 이어 할 수 있어요.`), act('로그아웃', async () => { await disconnect(); await post('/api/auth/logout').catch(() => {}); app.user = null; app.header(); app.go('home'); }, 'next'), act('계정을 지우고 싶어요', () => { gone.hidden = !gone.hidden; }, 'trash', 'quiet'), gone, says); return [page]; }
  if (!app.server.accounts) { page.append(h(1, '로그인'), p('이 화면에서는 로그인을 쓸 수 없어요. 기록은 이 브라우저에 저장돼요.')); return [page]; }
  const field = (id, label, type, auto, extra = {}) => el('label', {htmlFor: id}, el('span', {textContent: label}), el('input', {id, name: id, type, autocomplete: auto, required: true, className: 'field', ...extra}));
  const form = el('form', {onsubmit: e => { e.preventDefault(); const d = Object.fromEntries(new FormData(form)); enter(joining ? '/api/auth/signup' : '/api/auth/login', d); }}, joining && field('name', '이름', 'text', 'nickname', {maxLength: 40}), field('email', '이메일', 'email', 'email'), field('password', '비밀번호', 'password', joining ? 'new-password' : 'current-password', joining ? {minLength: 8} : {}), says, el('button', {className: 'main', textContent: joining ? '가입하기' : '로그인'}));
  const g = el('div', {className: 'google'}); page.append(h(1, joining ? '가입하기' : '로그인'), p('기존 EasyMate 회원은 쓰던 계정 그대로 로그인하면 돼요.'), g, form, act(joining ? '이미 계정이 있어요' : '처음이에요. 가입할게요', () => { joining = !joining; app.render(); }, 'user', 'quiet'));
  if (app.server.googleClientId) googleButton(g, app.server.googleClientId, credential => enter('/api/auth/google', {credential})); return [page];
};
let script;
function googleButton(node, client_id, done) {
  script ??= new Promise((ok, no) => { const s = el('script', {src: 'https://accounts.google.com/gsi/client', async: true, onload: ok, onerror: no}); document.head.append(s); });
  script.then(() => { if (!node.isConnected) return; google.accounts.id.initialize({client_id, callback: r => done(r.credential)}); google.accounts.id.renderButton(node, {theme: 'outline', size: 'large', shape: 'rectangular', text: 'continue_with', locale: 'ko', width: Math.min(340, node.clientWidth)}); }).catch(() => { script = null; node.replaceChildren(p('Google 로그인을 불러오지 못했어요. 이메일로 로그인해 주세요.', 'small')); });
}
