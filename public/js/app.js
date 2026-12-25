import {el, icon, act, p} from './ui.js';
import {S, connect} from './state.js';
import {Board} from './board.js';
import {Talk} from './talk.js';
import {caps, host, toggleSound} from './voice.js';
import * as stats from './analytics.js';
import home from './views/home.js';
import plan from './views/plan.js';
import play from './views/play.js';
import puzzle from './views/puzzle.js';
import {learn, trip, leaveTrip, opera} from './views/learn.js';
import {notes, moment} from './views/notes.js';
import about from './views/about.js';
import account from './views/account.js';

const PAGES = {home, plan, learn, notes, about, account}, STAGES = {play, puzzle, trip, opera, moment};
const MENU = [['play', '대국'], ['puzzle', '퍼즐'], ['learn', '배우기'], ['plan', '학습 플랜'], ['notes', '코치 노트']], PARENT = {trip: 'learn', opera: 'learn', moment: 'notes'};
const TITLE = {home: 'EasyMate | 두는 이유까지 배우는 AI 체스 코치', play: '대국', puzzle: '퍼즐', learn: '배우기', trip: '한칸이의 여정', opera: '오페라 게임', plan: '학습 플랜', notes: '코치 노트', moment: '다시 보기', about: '팀과 활동', account: '내 계정'};
const main = document.querySelector('#main'), top = document.querySelector('#top'), foot = document.querySelector('#foot');
const MARK = '<svg viewBox="0 0 40 44" aria-hidden="true"><circle cx="20" cy="11" r="9.5" fill="currentColor"/><path d="M12 25h16q1 9 8 13v5H4v-5q7-4 8-13z" fill="currentColor"/><path d="M9 20.5h22v6H9zM23 25h7v11h-7z" fill="#d23a22"/></svg>';

let visit = 0, leaving = null;
const app = {
  board: new Board(), talk: new Talk(), view: 'home', arg: null, user: null, server: {}, hashOnly: Boolean(host.hash),
  path: v => app.hashOnly ? '#' + v : v === 'home' ? '/' : '/' + v,
  read() { const v = app.hashOnly ? location.hash.slice(1) : location.pathname.slice(1).replace(/\/$/, ''); return PAGES[v] || STAGES[v] ? v : 'home'; },
  go(v, arg = null) { app.view = v; app.arg = arg; const to = app.path(v); if (v !== app.read()) { history.pushState(null, '', to); stats.view(); } app.render(); scrollTo(0, 0); },
  alive() { const v = visit; return () => v === visit; },
  leave(f) { leaving = f; },
  status(t) { app.says.textContent = t; }, tools(...t) { app.bar.replaceChildren(...t); },
  flash(t) { const n = el('p', {className: 'flash', textContent: t, aria: {role: 'status'}}); document.body.append(n); setTimeout(() => n.remove(), 4000); },
  render() {
    visit++; leaving?.(); leaving = null; const v = app.view, staged = Boolean(STAGES[v]); if (v !== 'trip') leaveTrip(); app.board.reset(); app.talk.clear(); app.node.classList.remove('setting'); app.status(''); app.tools(); document.body.dataset.view = v;
    if (staged) { if (app.node.parentNode !== main) main.replaceChildren(app.node); STAGES[v](app, app.arg); app.arg = v === 'moment' ? app.arg : v === 'puzzle' ? app.arg : null; } else main.replaceChildren(...PAGES[v](app));
    document.title = v === 'home' ? TITLE.home : `${TITLE[v]} | EasyMate`; app.header(); foot.hidden = staged;
  },
  header() {
    const at = PARENT[app.view] || app.view, nav = (v, t) => { const a = el('a', {href: app.path(v), textContent: t, onclick: e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); app.go(v); }}); if (at === v) a.setAttribute('aria-current', 'page'); return a; };
    const brand = nav('home', ''); brand.className = 'brand'; brand.innerHTML = MARK + '<span>easymate</span>'; brand.setAttribute('aria-label', 'EasyMate 홈');
    const snd = el('button', {type: 'button', className: 'tool', title: S.sound ? '소리 끄기' : '소리 켜기', aria: {label: S.sound ? '소리 끄기' : '소리 켜기'}, onclick: () => { toggleSound(); app.header(); }}, icon(S.sound ? 'sound' : 'mute'));
    const me = nav('account', ''); me.className = 'tool'; me.title = app.user ? app.user.name : '로그인'; me.setAttribute('aria-label', app.user ? `내 계정, ${app.user.name}` : '로그인'); me.append(icon('user'), app.user ? '' : el('span', {textContent: '로그인'}));
    top.replaceChildren(brand, el('nav', {aria: {label: '주 메뉴'}}, MENU.map(([v, t]) => nav(v, t))), el('div', {className: 'side'}, snd, me));
    const mail = el('a', {href: 'mailto:easymate.team@gmail.com', textContent: 'easymate.team@gmail.com'}), src = el('a', {href: '/vendor/README.txt', textContent: '오픈 소스 라이선스'});
    foot.replaceChildren(el('div', {}, nav('about', '팀과 활동'), mail, el('a', {href: 'https://www.instagram.com/easymate.official', target: '_blank', rel: 'noopener', textContent: '인스타그램'}), src), p('체스 엔진 Stockfish(GPLv3), 퍼즐 Lichess 공개 데이터베이스(CC0).'));
  },
};
app.says = p('', 'status'); app.says.ariaLive = 'polite'; app.bar = el('div', {className: 'toolbar'});
app.node = el('div', {className: 'stage'}, el('section', {className: 'left'}, app.board.node, el('div', {className: 'under'}, app.says, app.bar)), app.talk.node);
addEventListener('popstate', () => { app.view = app.read(); app.arg = null; app.render(); stats.view(); });
app.view = app.read(); if (host.server) Object.assign(app.server, host.server); app.render();

// 서버 상태와 로그인은 화면을 먼저 보여 준 뒤에 확인한다
if (!host.server) fetch('/api/session').then(r => r.json()).then(async s => {
  app.server = s; caps.coach = s.coach; caps.voice = s.voice; app.user = s.user; stats.begin(s.analytics);
  if (s.user) { const before = JSON.stringify(S.plan) + S.notes.length + S.me.elo; await connect(s.user).catch(() => {}); if (PAGES[app.view] && before !== JSON.stringify(S.plan) + S.notes.length + S.me.elo) app.render(); }
  if (app.view === 'account') app.render(); else app.header();
}).catch(() => {});
