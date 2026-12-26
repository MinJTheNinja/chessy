// 학습 기록. 브라우저에 먼저 저장하고, 로그인하면 서버와 합친다.
// 여러 탭이 같은 저장소를 쓰므로, 저장할 때마다 다른 탭이 바꾼 것을 먼저 읽어 합친다.
import {keepNotes, NOTES} from './keep.js';

const KEY = 'easymate';
const EMPTY = {
  v: 1, me: {elo: null, goal: null, minutes: 20, known: false, hist: []}, notes: [], stat: {}, drills: {}, puzzleElo: null, seen: [], chapter: 0,
  plan: null, planNo: 0, planned: 0, setup: {elo: 800, me: 'w', when: 'call'}, game: null, gameT: 0, games: [], sound: true, wiped: 0,
};
const fill = d => ({...structuredClone(EMPTY), ...d, me: {...structuredClone(EMPTY.me), ...d?.me}, setup: {...EMPTY.setup, ...d?.setup}});
const parse = text => { try { const d = JSON.parse(text); return d && typeof d === 'object' ? d : null; } catch { return null; } };
const peek = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

let raw = peek(), full = false;
export const S = fill(parse(raw));
let shown = JSON.stringify(S.game); // 진행 중인 대국이 바뀌었는지 알아보는 데 쓴다

/* 화면에 알릴 일. who: 로그인한 사람이 바뀜, all: 기록이 통째로 바뀜, game: 진행 중인 대국이 바뀜, full: 저장할 자리가 없음, unsaved: 서버 저장이 계속 실패 */
let tell = () => {};
export function watch(f) { tell = f; }
const say = e => queueMicrotask(() => tell(e));

/* ---------- 합치기 ---------- */
const noteKey = n => n.fen + n.u;
const clean = o => { for (const k in o) if (o[k] === undefined) delete o[k]; return o; };
// 같은 노트: 말한 이유는 있는 쪽을, 다시 풀기 일정은 나중에 다시 본 쪽을 쓴다
function oneNote(b, a) {
  // 같은 실수를 또 하면 t가 새로 적히고 일정은 처음으로 돌아간다. 그 뒤에 다시 본 것이 없으면 처음부터가 맞다
  const at = n => Math.max(n.seenT || 0, n.t || 0), late = at(b) > at(a) ? b : a, [old, now] = (b.t || 0) > (a.t || 0) ? [a, b] : [b, a];
  const done = at(a) === at(b) ? a.done || b.done : late.done;
  return clean({...old, ...now, why: a.why || b.why, type: a.type || b.type, done, due: late.due ?? a.due ?? b.due, step: late.step ?? a.step ?? b.step, seenT: late.seenT || undefined});
}
const oneGame = (b, a) => clean({...b, ...a, ev: a.ev?.length ? a.ev : b.ev, end: a.end || b.end, keys: a.keys || b.keys});
function join(b, a, key, both, max) {
  const m = new Map();
  for (const x of [...b, ...a]) { const k = key(x), o = m.get(k); m.set(k, o ? both(o, x) : x); }
  return [...m.values()].sort((x, y) => (y.t || 0) - (x.t || 0)).slice(0, max);
}
const count = p => p.days.flat().reduce((n, t) => n + t.did, 0);
function onePlan(a, b) {
  if (!a || !b || a.t !== b.t) return [a, b].filter(Boolean).sort((x, y) => y.t - x.t)[0] || null;
  const [p, q] = count(a) >= count(b) ? [a, b] : [b, a];
  return {...p, coach: p.coach || q.coach, days: p.days.map((d, i) => d.map((t, j) => ({...t, did: Math.max(t.did, q.days[i]?.[j]?.did || 0)})))};
}
// 옛 화면은 gameT를 고치지 않는다. 대국 id가 시작한 시각이라, 그보다 이르면 id를 믿는다
const gameTime = d => Math.max(d.gameT || 0, d.game ? parseInt(d.game.id, 36) || 1 : 0);
// 두 기록을 잃는 것 없이 합친다. 서로 다른 설정은 a를 따른다
export function merge(a, b) {
  a = fill(a); b = fill(b);
  const wiped = Math.max(a.wiped, b.wiped), fresh = L => L.filter(x => (x.t || 0) > wiped), out = x => x.wiped !== wiped;
  const [sa, sb] = [a, b].map(x => out(x) ? {} : x.stat), stat = {};
  for (const k of new Set([...Object.keys(sa), ...Object.keys(sb)])) stat[k] = {ok: Math.max(sa[k]?.ok || 0, sb[k]?.ok || 0), no: Math.max(sa[k]?.no || 0, sb[k]?.no || 0)};
  const [da, db] = [a, b].map(x => x.drills), drills = {};
  for (const k of new Set([...Object.keys(da), ...Object.keys(db)])) { const L = fresh([da[k], db[k]].filter(Boolean)); if (L.length) drills[k] = {ok: Math.max(...L.map(x => x.ok || 0)), t: Math.max(...L.map(x => x.t))}; }
  const last = x => x.me.hist.at(-1)?.t || 0, newer = !b.me.known || (a.me.known && last(a) >= last(b)) ? a : b;
  const [plan, other] = [a, b].map(x => x.plan && (x.plan.t || 0) > wiped ? x.plan : null);
  const [ga, gb] = [a, b].map(x => gameTime(x) > wiped ? gameTime(x) : 0), g = ga >= gb ? (ga ? a : null) : b;
  return clean({
    ...b, ...a, owner: a.owner || b.owner, me: newer.me, puzzleElo: newer.puzzleElo ?? a.puzzleElo ?? b.puzzleElo,
    notes: keepNotes(join(fresh(b.notes), fresh(a.notes), noteKey, oneNote)), games: join(fresh(b.games), fresh(a.games), x => x.id, oneGame, 60),
    stat, drills, seen: [...new Set([...out(b) ? [] : b.seen, ...out(a) ? [] : a.seen])],
    chapter: Math.max(a.chapter, b.chapter), plan: onePlan(plan, other), planNo: Math.max(a.planNo, b.planNo), game: g?.game || null, gameT: Math.max(ga, gb), wiped,
  });
}

// 합친 결과를 S에 넣는다. 화면이 들고 있는 노트와 대국은 같은 객체로 남겨서, 그 화면이 고친 것이 사라지지 않게 한다
function adopt(n, keep = true) {
  const same = (o, x) => { if (!o || !keep) return x; for (const k of Object.keys(o)) if (!(k in x)) delete o[k]; return Object.assign(o, x); };
  const notes = new Map(S.notes.map(x => [noteKey(x), x])), games = new Map(S.games.map(x => [x.id, x]));
  n.notes = n.notes.map(x => same(notes.get(noteKey(x)), x)); n.games = n.games.map(x => same(games.get(x.id), x));
  const now = JSON.stringify(n.game), moved = now !== shown;
  if (keep && !moved) n.game = S.game;
  if (keep && JSON.stringify(n.plan) === JSON.stringify(S.plan)) n.plan = S.plan;
  for (const k of Object.keys(S)) if (!(k in n)) delete S[k];
  Object.assign(S, n); shown = now;
  if (moved) say({game: true});
}

/* ---------- 브라우저 저장 ---------- */
function write() {
  const text = JSON.stringify(S);
  try { localStorage.setItem(KEY, text); raw = text; full = false; } catch { if (!full) { full = true; say({full: true}); } }
}
// 다른 탭이 남긴 기록을 받아들인다. mine이면 방금 이 탭에서 고친 설정이 이긴다. 다른 회원의 기록이면 섞지 않고 통째로 바꾼다
function take(text, mine) {
  const d = parse(text); raw = text; if (!d) return true;
  if (S.owner && d.owner !== S.owner) { adopt(fill(d), false); drop(); say({who: true, all: true}); return false; }
  const was = S.owner; adopt(mine ? merge(S, d) : merge(d, S));
  if (S.owner !== was) say({who: true});
  return true;
}
function commit() {
  if (JSON.stringify(S.game) !== shown) { S.gameT = Math.max(Date.now(), (S.gameT || 0) + 1); shown = JSON.stringify(S.game); }
  const now = peek(); if (now !== null && now !== raw && !take(now, true)) return false;
  if (S.notes.length > NOTES) S.notes = keepNotes(S.notes);
  S.games.length = Math.min(S.games.length, 60); S.seen = S.seen.slice(-600); S.me.hist = S.me.hist.slice(-120);
  write(); return true;
}
export function save() { if (commit() && account) { dirty = true; later(push, 1500); } }
addEventListener('storage', e => { if (e.key === KEY && e.newValue !== null && e.newValue !== raw) take(e.newValue, false); });
export function wipe() {
  const {me, setup, sound, chapter, owner, rules} = S, now = Date.now();
  adopt(clean({...fill(), me: {...me, hist: me.hist.slice(-1)}, setup, sound, chapter, owner, rules, gameT: now, wiped: now}), false); save();
}

/* ---------- 서버 저장 ---------- */
let account = null, waiting = null, rev = 0, turn = 0, timer, busy = null, dirty = false, fails = 0;
const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(f, ms); };
const body = () => JSON.stringify({data: S, rev, owner: account.email});
const call = (method, body) => fetch('/api/progress', {method, headers: {'content-type': 'application/json'}, body, signal: AbortSignal.timeout?.(20_000)});
function drop() { turn++; account = waiting = null; rev = 0; dirty = false; fails = 0; clearTimeout(timer); }
// 로그인이 풀렸거나 다른 탭에서 다른 회원으로 바뀌었다. 저장을 멈추고 누구인지 다시 확인한다
const lost = () => { drop(); say({who: true}); };

// 답에 적힌 주인. 새 버전 전의 서버는 owner를 주지 않으므로, 그때는 기록 안의 주인을 본다. 둘 다 없으면 다르다고 할 근거가 없다
const foreign = (d, email) => (d.owner !== undefined ? d.owner : d.data?.owner ?? email) !== email;

const push = () => busy ??= send().finally(() => { busy = null; });
async function send() {
  if (!account || !dirty) return;
  const my = turn, owner = account.email; dirty = false;
  try {
    for (let i = 0; i < 4; i++) {
      const r = await call('PUT', body()), d = await r.json().catch(() => ({})); if (my !== turn) return;
      if (r.ok) { rev = d.rev; fails = 0; if (dirty) later(push, 1500); return; }
      if (r.status === 401 || (r.status === 409 && foreign(d, owner))) return lost();
      if (r.status !== 409) break;
      adopt(merge(S, d.data)); rev = d.rev; if (!commit()) return;
    }
    throw new Error('not saved');
  } catch { if (my !== turn) return; dirty = true; later(push, 20_000); if (++fails === 3) say({unsaved: true}); }
}
// 화면을 닫거나 다른 앱으로 넘어갈 때 남은 것을 보낸다
addEventListener('pagehide', () => {
  if (!account || !dirty) return; const b = body();
  fetch('/api/progress', {method: 'PUT', keepalive: new Blob([b]).size < 60_000, headers: {'content-type': 'application/json'}, body: b}).catch(() => {});
});
globalThis.document?.addEventListener('visibilitychange', () => { if (document.hidden && dirty) push(); });
addEventListener('online', () => { if (waiting) connect(waiting); else if (dirty) push(); });

// 로그인한 회원의 기록을 불러와 합친다. 인터넷이 끊기면 나중에 다시 한다
export async function connect(user) {
  if (account?.email === user.email) return true;
  const now = peek(); if (now !== null && now !== raw) take(now, true);
  drop(); const my = turn; waiting = user;
  if (S.owner && S.owner !== user.email) adopt(fill(), false); // 다른 회원이 쓰던 브라우저라면 그 기록을 섞지 않는다
  S.owner = user.email; write();
  try {
    const r = await call('GET'), d = await r.json(); if (my !== turn) return false;
    if (r.status === 401 || (r.ok && foreign(d, user.email))) { lost(); return false; }
    if (!r.ok) throw new Error('not loaded');
    if (d.data) adopt(merge(S, {...d.data, owner: user.email}));
    if (!S.me.known && user.elo && user.elo !== 1000) S.me.elo ??= user.elo;
    waiting = null; account = user; rev = d.rev; dirty = true; if (commit()) await push(); return Boolean(account);
  } catch { if (my === turn) later(() => connect(user), 20_000); return false; }
}
// 남은 기록을 모두 보냈는지 알려 준다
export async function flush() {
  if (waiting && !await connect(waiting)) return false;
  const my = turn; clearTimeout(timer); await busy; if (dirty) await push(); return !dirty && my === turn;
}
export function forget() { drop(); adopt(fill(), false); write(); }
