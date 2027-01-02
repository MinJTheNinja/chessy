import {el, h, p, icon, act} from './ui.js';
import {S, connect, watch} from './state.js';
import {Board} from './board.js';
import {Talk} from './talk.js';
import {drop} from './engine.js';
import {caps, host, toggleSound} from './voice.js';
import * as stats from './analytics.js';
import {ko, en, change} from './lang.js';
import {closeRoom} from './door.js';

/* 화면 코드는 처음 열 때 받는다. server/index.js도 이 표와 같은 이름으로 미리 받을 파일을 고른다 */
const FILES = {
  home: () => import('./views/home.js'), plan: () => import('./views/plan.js'), learn: () => import('./views/learn.js'), notes: () => import('./views/notes.js'),
  about: () => import('./views/about.js'), account: () => import('./views/account.js'), play: () => import('./views/play.js'), puzzle: () => import('./views/puzzle.js'),
  review: () => import('./views/review.js'), basics: () => import('./views/basics.js'), bring: () => import('./views/bring.js'), trip: () => import('./views/trip.js'), archive: () => import('./views/archive.js'), dare: () => import('./views/dare.js'), try: () => import('./views/try.js'), walk: () => import('./views/walk.js'), privacy: () => import('./views/privacy.js'),
};
// 화면 이름: [파일, 내보낸 이름]. PAGES는 글로 된 화면, STAGES는 판이 있는 화면
const PAGES = {home: ['home'], plan: ['plan'], learn: ['learn', 'learn'], notes: ['notes', 'notes'], about: ['about'], privacy: ['privacy'], account: ['account'], bring: ['bring'], archive: ['archive', 'archive']};
const STAGES = {play: ['play'], puzzle: ['puzzle'], trip: ['trip', 'trip'], opera: ['archive', 'opera'], replay: ['archive', 'replay'], moment: ['notes', 'moment'], review: ['review'], basics: ['basics'], dare: ['dare'], try: ['try'], walk: ['walk']};
const VIEWS = {...PAGES, ...STAGES}, code = {}, coming = {};
const pull = file => coming[file] ??= FILES[file]().then(m => { code[file] = m; }).catch(e => { delete coming[file]; throw e; });

// 자리는 넷. 첫 자리가 내 기록이고, 나머지 화면은 모두 이 넷 가운데 하나에 딸려 있다
const MENU = [['home', ko`내 체스`, 'notes'], ['play', ko`대국`, 'play'], ['learn', ko`연습`, 'puzzle'], ['archive', ko`명경기`, 'book']], PARENT = {plan: 'home', puzzle: 'learn', trip: 'learn', opera: 'archive', replay: 'archive', walk: 'learn', basics: 'learn', notes: 'home', moment: 'home', review: 'home', bring: 'home'};
const BACK = {...PARENT, play: 'home', account: 'home', about: 'account', privacy: 'home', try: 'home'}; // 왼쪽 위 화살표가 가는 곳
const TITLE = {home: ko`EasyMate(이지메이트) | 두는 이유까지 배우는 체스`, play: ko`대국`, puzzle: ko`퍼즐`, learn: ko`연습`, trip: ko`한칸이와 규칙 배우기`, opera: ko`오페라 게임`, archive: ko`명경기 자료실`, replay: ko`명경기 따라 두기`, walk: ko`명경기 해설`, plan: ko`일곱 번의 연습`, notes: ko`모든 기록`, moment: ko`다시 보기`, dare: ko`너라면 뭐 둘래?`, try: ko`1분 체험`, review: ko`대국 되짚기`, basics: ko`기초 마무리`, bring: ko`내 대국 가져오기`, about: ko`팀과 활동`, privacy: ko`개인정보처리방침`, account: ko`내 계정`};
const main = document.querySelector('#main'), top = document.querySelector('#top'), foot = document.querySelector('#foot');
const MARK = '<svg viewBox="6 1 36 44" aria-hidden="true"><path d="M19 25h10q1 9 9 13.5V44H10v-5.5Q18 34 19 25z" fill="currentColor"/><rect x="14" y="26.8" width="20" height="3.8" rx="1.9" fill="currentColor"/><circle cx="24" cy="16.5" r="10" fill="currentColor"/><path d="M11.2 16.5a12.8 12.8 0 0 1 25.6 0" fill="none" stroke="currentColor" stroke-width="2.5"/><rect x="8.3" y="12.3" width="5.6" height="9.8" rx="2.6" fill="var(--mark)"/><rect x="34.1" y="12.3" width="5.6" height="9.8" rx="2.6" fill="var(--mark)"/></svg>';

/* 뒤로 가기나 새로고침 뒤에도 같은 노트, 같은 대국을 열 수 있게 주소 기록에 열쇠만 남긴다 */
const KEPT = ['moment', 'review', 'basics', 'puzzle', 'learn', 'replay', 'walk'];
function pack(v, arg) {
  if (!arg || !KEPT.includes(v)) return null;
  return typeof arg === 'string' ? {text: arg} : arg.like ? null : arg.fen ? {note: arg.fen + arg.u} : arg.id ? {game: arg.id} : null;
}
function unpack(s) {
  if (!s || !KEPT.includes(app.view)) return null;
  return s.note ? S.notes.find(n => n.fen + n.u === s.note) || null : s.game ? S.games.find(g => g.id === s.game) || null : s.text || null;
}

let visit = 0, leaving = null, landing = false, stale = false, drawing = false;
const app = {
  board: new Board(), talk: new Talk(), view: 'home', arg: null, user: null, server: {}, hashOnly: Boolean(host.hash),
  known: host.server ? 'ok' : 'wait', // 로그인 확인: wait 확인 중, ok, fail 확인하지 못함
  // 친구가 보낸 장면은 주소(/m/...)에 통째로 들어 있다
  where: () => app.hashOnly ? location.hash.slice(1) : location.pathname.slice(1).replace(/\/$/, ''), code: () => app.where().replace(/^m\//, ''),
  path: v => v === 'dare' ? (app.hashOnly ? '#' : '/') + app.where() : app.hashOnly ? '#' + v : v === 'home' ? '/' : '/' + v,
  read() { const v = app.where(); return v.startsWith('m/') ? 'dare' : VIEWS[v] && v !== 'dare' ? v : 'home'; },
  go(v, arg = null) {
    const inside = v === 'learn' && app.view === 'learn' && arg !== app.arg; // 연습 안에서 옮겨 다닐 때도 뒤로 가기가 되게
    app.view = v; app.arg = arg; const to = app.path(v);
    // 그리다가 다른 화면으로 넘기는 것이면, 뒤로 가기로 다시 걸리지 않게 주소만 바꾼다
    if ((v !== app.read() || inside) && !drawing) { history.pushState(pack(v, arg), '', to); stats.view(); } else history.replaceState(pack(v, arg), '', to);
    landing = true; app.render(); scrollTo(0, 0);
  },
  alive() { const v = visit; return () => v === visit; },
  leave(f) { leaving = f; },
  status(t) { app.says.textContent = t; }, tools(...t) { app.bar.replaceChildren(...t); },
  flash(t) { const n = el('p', {className: 'flash', textContent: t, aria: {role: 'status'}}); document.body.append(n); setTimeout(() => n.remove(), 4000 + t.length * 60); },
  render() {
    if (app.view === 'moment' && !app.arg) { app.view = 'notes'; history.replaceState(null, '', app.path('notes')); } // 볼 장면이 없으면 노트로
    if (app.view === 'replay' && !app.arg) { app.view = 'archive'; history.replaceState(null, '', app.path('archive')); }
    const v = app.view, [file, name = 'default'] = VIEWS[v], staged = Boolean(STAGES[v]);
    if (!code[file]) { pull(file).then(() => { if (app.view === v) { app.render(); if (landing) scrollTo(0, 0); } }, () => { if (app.view === v) app.broken(); }); return; }
    const had = main.contains(document.activeElement), first = !visit++;
    leaving?.(); leaving = null; closeRoom(app); drop(); if (v !== 'trip') code.trip?.leaveTrip(); app.board.reset(); app.talk.clear(); app.node.classList.remove('setting'); app.status(''); app.tools(); document.body.dataset.view = v;
    drawing = true;
    try {
      if (staged) { if (app.node.parentNode !== main) main.replaceChildren(app.node); code[file][name](app, app.arg); if (!KEPT.includes(v)) app.arg = null; }
      else { const nodes = code[file][name](app); if (app.view === v) main.replaceChildren(...nodes); }
    } catch (e) { // 화면 하나가 잘못돼도 빈 화면으로 두지 않는다
      console.error(e); if (app.view === v) { document.title = TITLE[v]; app.broken(true); } return;
    } finally { drawing = false; }
    if (app.view !== v) return; // 그리는 동안 다른 화면으로 넘어갔다
    document.title = v === 'home' ? TITLE.home : `${TITLE[v]} | EasyMate`; app.header(); foot.hidden = !['about', 'account', 'home', 'privacy'].includes(v); toBoard.hidden = !staged;
    if (!first && (landing || (had && !main.contains(document.activeElement)))) app.land(); landing = false;
  },
  /* 화면이 바뀌면 초점을 새 화면의 제목에 둔다. 스크린 리더가 제목을 읽고, 다음 Tab이 그 화면에서 이어진다 */
  land() {
    if (app.node.isConnected && app.node.contains(document.activeElement)) return;
    const to = main.querySelector('h1') || main; if (to !== main) { to.tabIndex = -1; to.style.outline = 'none'; }
    to.focus({preventScroll: true});
  },
  broken(ours) { landing = false; main.replaceChildren(el('div', {className: 'narrow'}, h(1, ko`화면을 불러오지 못했어요`), p(ours ? ko`저희 쪽 문제예요. 다시 불러와도 그대로면 위의 메뉴에서 다른 화면을 열어 주세요. 지금까지의 기록은 그대로 있어요.` : ko`인터넷 연결을 확인하고 다시 불러와 주세요. 지금까지의 기록은 그대로 있어요.`), act(ko`다시 불러오기`, () => location.reload(), 'redo'))); app.header(); },
  header() {
    const v = app.view, at = PARENT[v] || v, staged = Boolean(STAGES[v]), sub = v === 'learn' && app.arg, sound = S.sound ? ko`소리 끄기` : ko`소리 켜기`, who = app.user ? ko`내 계정, ${app.user.name}` : ko`로그인`;
    document.body.classList.toggle('focus', staged && !app.node.classList.contains('setting')); document.body.classList.toggle('fresh', v === 'home' && Boolean(code.home?.fresh()));
    const up = sub ? 'learn' : BACK[v]; back.hidden = !up || app.node.classList.contains('setting'); if (up) { back.href = app.path(up); back.setAttribute('aria-label', ko`${TITLE[up] && up !== 'home' ? TITLE[up] : ko`내 체스`}로 돌아가기`); back.onclick = e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); app.go(up); }; }
    snd.hidden = !document.body.classList.contains('focus'); name();
    for (const [v, a] of links) if (v === at) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    if (snd.title !== sound) { snd.title = sound; snd.setAttribute('aria-label', sound); snd.replaceChildren(icon(S.sound ? 'sound' : 'mute')); }
    if (me.dataset.who !== who) { me.dataset.who = who; me.title = app.user ? app.user.name : ko`로그인`; me.setAttribute('aria-label', who); me.replaceChildren(icon('user'), app.user ? '' : el('span', {textContent: ko`로그인`})); }
  },
  /* 누구로 로그인했는지 확인한다. 실패하면 조금 뒤에 다시 한다 */
  async hello(again = 0) {
    if (host.server) return; const my = ++asked; clearTimeout(retry);
    const was = app.user?.email, knew = app.known, notes = () => JSON.stringify(S.plan) + S.notes.length + S.me.elo + S.games.length, before = notes();
    try {
      const r = await fetch('/api/session', {signal: AbortSignal.timeout?.(15_000)}); if (!r.ok) throw new Error('session');
      const s = await r.json(); if (my !== asked) return;
      app.server = s; caps.coach = s.coach; caps.free = s.plus ? 0 : s.free; caps.voice = s.voice; app.talk.notice(); if (!counted) { counted = true; stats.begin(s.analytics); }
      if (s.degraded) throw new Error('database');
      app.known = 'ok'; app.user = s.user; app.header();
      if (s.user) await connect(s.user); if (my !== asked) return;
    } catch {
      if (my !== asked) return; app.known = 'fail'; if (again < 4) retry = setTimeout(() => app.hello(again + 1), [4, 10, 30, 60][again] * 1000);
    }
    const changed = before !== notes();
    if (app.view === 'account' ? was !== app.user?.email || knew !== app.known  : (app.view === 'home' && !S.plan && !code.home?.fresh()) || changed && ((app.view === 'home' && !S.plan) || PAGES[app.view] || (app.view === 'review' && !app.arg))) app.render();
  },
};
let asked = 0, retry, counted = false;

const nav = (v, t, extra = {}) => el('a', {href: app.path(v), textContent: t, ...extra, onclick: e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); app.go(v); }});
// 로고와 '내 체스'는 같은 첫 화면으로 간다
const brand = nav('home', '', {className: 'brand', aria: {label: ko`EasyMate 첫 화면`}}); brand.innerHTML = MARK + '<span>easymate</span>';
const snd = el('button', {type: 'button', className: 'tool', onclick: () => { toggleSound(); app.header(); }}), me = nav('account', '', {className: 'tool'});
// 다른 말로 바꾸는 단추. 그 말로 적어 둔다
const tongue = el('button', {type: 'button', className: 'tool tongue', lang: en() ? 'ko' : 'en', textContent: en() ? ko`한국어` : 'English', hidden: Boolean(host.server), onclick: () => change(en() ? 'ko' : 'en')});
const links = [...MENU.map(([v, t, i]) => { const a = nav(v, ''); a.append(icon(i), el('span', {textContent: t})); return [v, a]; }), ['account', me]];
const back = el('a', {className: 'tool back', hidden: true}, icon('prev')), called = el('b', {className: 'called', aria: {hidden: 'true'}});
// 휴대폰에서는 판 화면의 제목을 맨 윗줄에 보여 준다
const name = () => { called.textContent = document.body.classList.contains('focus') ? app.talk.head.querySelector('h1')?.textContent || TITLE[app.view] : ''; };
new MutationObserver(name).observe(app.talk.head, {childList: true, subtree: true, characterData: true});
top.append(back, called, brand, el('nav', {aria: {label: ko`주 메뉴`}}, links.slice(0, -1).map(([, a]) => a)), el('div', {className: 'side'}, snd, tongue, me));
foot.append(el('div', {}, nav('about', ko`팀과 활동`), nav('privacy', ko`개인정보처리방침`), el('a', {href: 'mailto:easymate.team@gmail.com', textContent: 'easymate.team@gmail.com'}), el('a', {href: 'https://www.instagram.com/easymate.official', target: '_blank', rel: 'noopener', textContent: ko`인스타그램`}), el('a', {href: '/vendor/README.txt', textContent: ko`오픈 소스 라이선스`})), p(ko`체스 엔진 Stockfish(GPLv3), 퍼즐 Lichess 공개 데이터베이스(CC0).`));
foot.hidden = true;

/* 건너뛰기 링크. 주소를 바꾸지 않고 초점만 옮긴다 */
const skip = document.querySelector('.skip'), toBoard = el('a', {className: 'skip', href: '#board', hidden: true, textContent: ko`판으로 바로 가기`, onclick: e => { e.preventDefault(); app.board.squares.querySelector('[tabindex="0"]')?.focus(); }});
skip?.addEventListener('click', e => { e.preventDefault(); main.focus(); }); skip?.after(toBoard);

app.says = p('', 'status'); app.says.ariaLive = 'polite'; app.bar = el('div', {className: 'toolbar'});
app.node = el('div', {className: 'stage'}, el('section', {className: 'left'}, app.board.node, el('div', {className: 'under'}, app.says, app.bar)), app.talk.node);
addEventListener('popstate', () => { app.view = app.read(); app.arg = unpack(history.state); landing = true; app.render(); stats.view(); });

/* 다른 탭이나 다른 기기에서 바뀐 것을 화면에 맞춘다. 보고 있지 않은 탭은 다시 볼 때 고친다 */
const refresh = () => { if (document.hidden) stale = true; else { stale = false; app.render(); } };
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (stale) refresh(); if (app.known === 'fail') app.hello(3); });
addEventListener('online', () => { if (app.known === 'fail') app.hello(); });
watch(e => {
  if (e.all) { app.user = null; app.arg = null; app.header(); }
  if (e.who) app.hello();
  if (e.all || (e.game && app.view === 'play')) refresh();
  if (e.full) app.flash(ko`이 브라우저에 기록을 저장하지 못했어요. 창을 닫으면 새 기록이 사라질 수 있으니 저장 공간이나 시크릿 모드 설정을 확인해 주세요.`);
  if (e.unsaved) app.flash(ko`기록을 계정에 저장하지 못하고 있어요. 이 브라우저에는 남아 있고, 연결되면 다시 저장해요.`);
});

app.view = app.read(); app.arg = unpack(history.state); if (host.server) Object.assign(app.server, host.server); app.header(); app.render();
// 서버 상태와 로그인은 화면을 먼저 보여 준 뒤에 확인한다
app.hello();
// 나머지 화면은 한가할 때 받아 두어서, 옮겨 갈 때 기다리지 않게 한다
const idle = window.requestIdleCallback || (f => setTimeout(f, 600));
const rest = async () => { for (const f of Object.keys(FILES)) { await new Promise(r => idle(r, {timeout: 3000})); await pull(f).catch(() => {}); } };
if (!navigator.connection?.saveData) { const go = () => setTimeout(rest, 1200); if (document.readyState === 'complete') go(); else addEventListener('load', go); }
