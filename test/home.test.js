// 첫 화면은 어떤 기록으로 열어도 비지 않아야 한다. 브라우저 대신 아주 작은 가짜 화면에 그려 본다
import test from 'node:test';
import assert from 'node:assert/strict';

class Node_ {
  constructor(tag) { this.tag = tag; this.kids = []; this.style = {}; this.dataset = {}; this.attrs = {}; this.classList = {add() {}, remove() {}, toggle() {}, contains: () => false}; }
  get children() { return this.kids.filter(k => k instanceof Node_); }
  append(...L) { this.kids.push(...L); } prepend(...L) { this.kids.unshift(...L); } replaceChildren(...L) { this.kids = L; } after() {} before() {} remove() {}
  setAttribute(k, v) { this.attrs[k] = v; } getAttribute(k) { return this.attrs[k]; } removeAttribute() {} toggleAttribute() {} addEventListener() {} removeEventListener() {}
  querySelector() { return new Node_('x'); } querySelectorAll() { return []; } contains() { return false; } focus() {} insertAdjacentHTML() {} get options() { return this.children; } get selectedOptions() { return this.children.slice(0, 1); } cloneNode() { return this; }
  get words() { return [this.textContent, ...this.kids.map(k => k instanceof Node_ ? k.words : k)].filter(x => typeof x === 'string').join(' '); }
}
const box = new Map();
const put = (k, v) => Object.defineProperty(globalThis, k, {value: v, configurable: true, writable: true});
put('Node', Node_); put('document', Object.assign(new Node_('document'), {documentElement: Object.assign(new Node_('html'), {lang: 'ko'}), body: new Node_('body'), head: new Node_('head'), cookie: '', createElement: t => new Node_(t), createElementNS: (_, t) => new Node_(t), createTextNode: t => t}));
put('localStorage', {getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: k => box.delete(k)});
put('location', new URL('https://easymate.test/')); put('addEventListener', () => {}); put('scrollTo', () => {}); put('matchMedia', () => ({matches: false, addEventListener() {}})); put('window', globalThis);
const {S} = await import('../public/js/state.js'), {default: home} = await import('../public/js/views/home.js'), {makePlan} = await import('../public/js/plan.js');
const BLANK = structuredClone(S);
const note = (i, more) => ({fen: 'r1bqkb1r/ppp2ppp/2n2n2/3Pp1N1/2B5/8/PPPP1PPP/RNBQK2R b KQkq - 0 ' + (5 + i), u: 'f6d5', best: 'b7b5', src: '대국', theme: 'plan', kind: 'missed', foe: 'g5f7', loss: 113, t: Date.now() - i * 864e5, gid: 'g' + i, ...more});
const draw = (known, set) => {
  for (const k of Object.keys(S)) delete S[k]; Object.assign(S, structuredClone(BLANK)); set();
  const nodes = home({known, user: null, server: {}, go() {}, render() {}, view: 'home'});
  assert.ok(nodes.length && nodes.every(n => n instanceof Node_)); return nodes.map(n => n.words).join(' ');
};
const CASES = {
  '처음 온 사람': () => {},
  '규칙부터 시작한 사람': () => { Object.assign(S.me, {elo: 450, goal: 650, known: true}); makePlan(); assert.equal(S.plan.days[0][0].k, 'trip'); },
  '규칙을 배우다 만 사람': () => { Object.assign(S.me, {elo: 450, goal: 650, known: true}); S.chapter = 3; makePlan(); },
  '플랜 없이 규칙만 본 사람': () => { S.chapter = 2; },
  '규칙을 아는 사람': () => { Object.assign(S.me, {elo: 1000, goal: 1200, known: true}); makePlan(); },
  '규칙을 배우는 중에 놓친 장면이 있는 사람': () => { Object.assign(S.me, {elo: 450, goal: 650, known: true}); S.chapter = 1; makePlan(); S.notes = [0, 1, 2, 3].map(i => note(i)); },
  '습관이 보이는 사람': () => { Object.assign(S.me, {elo: 1000, goal: 1200, known: true}); S.notes = [0, 1, 2, 3].map(i => note(i)); makePlan(); },
  '유형을 모르는 옛 기록': () => { Object.assign(S.me, {elo: 1000, goal: 1200, known: true}); S.notes = [0, 1, 2, 3].map(i => note(i, {type: '옛 유형', gid: undefined, foe: undefined})); makePlan(); },
};
for (const [name, set] of Object.entries(CASES)) test(`첫 화면: ${name}`, () => { for (const known of ['wait', 'ok', 'fail']) { const w = draw(known, set); assert.ok(w.trim().length > 20); assert.equal(w.split('엔진은 답을 알려 줘요. 이유는 빼고요.').length, 2); } }); // 소개는 누구에게나 한 번
