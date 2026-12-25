// 학습 기록. 브라우저에 먼저 저장하고, 로그인하면 서버와 합친다.
const KEY = 'easymate';
const EMPTY = {v: 1, me: {elo: null, goal: null, minutes: 20, known: false, hist: []}, notes: [], stat: {}, puzzleElo: null, seen: [], chapter: 0, plan: null, planNo: 0, planned: 0, setup: {elo: 800, me: 'w', ask: 'key'}, game: null, games: [], sound: true, wiped: 0};
const fill = d => ({...structuredClone(EMPTY), ...d, me: {...EMPTY.me, ...d?.me}, setup: {...EMPTY.setup, ...d?.setup}});
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
export let S = fill(read());

let account = null, rev = 0, timer, busy = false, dirty = false;
const local = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
export function save() { S.notes.length = Math.min(S.notes.length, 200); S.games.length = Math.min(S.games.length, 60); S.seen = S.seen.slice(-600); S.me.hist = S.me.hist.slice(-120); local(); if (account) { dirty = true; clearTimeout(timer); timer = setTimeout(push, 1500); } }

const by = (a, b, key, max) => { const m = new Map(); for (const x of [...a, ...b]) { const k = key(x), o = m.get(k); m.set(k, o ? {...o, ...x, why: x.why || o.why, type: x.type || o.type, done: x.done || o.done} : x); } return [...m.values()].sort((x, y) => (y.t || 0) - (x.t || 0)).slice(0, max); };
// 두 기기의 기록을 잃는 것 없이 합친다. a가 이 기기, b가 서버
export function merge(a, b) {
  a = fill(a); b = fill(b); const wiped = Math.max(a.wiped, b.wiped), late = L => L.filter(x => (x.t || 0) > wiped), stat = {};
  const [sa, sb] = [a, b].map(x => x.wiped === wiped ? x.stat : {});
  for (const k of new Set([...Object.keys(sa), ...Object.keys(sb)])) stat[k] = {ok: Math.max(sa[k]?.ok || 0, sb[k]?.ok || 0), no: Math.max(sa[k]?.no || 0, sb[k]?.no || 0)};
  const lastA = a.me.hist.at(-1)?.t || 0, lastB = b.me.hist.at(-1)?.t || 0, newer = !b.me.known || (a.me.known && lastA >= lastB) ? a : b;
  const plan = [a.plan, b.plan].filter(Boolean).sort((x, y) => y.t - x.t || done(y) - done(x))[0] || null;
  return {...b, ...a, me: newer.me, puzzleElo: newer.puzzleElo ?? a.puzzleElo ?? b.puzzleElo, notes: by(late(b.notes), late(a.notes), n => n.fen + n.u, 200), games: by(late(b.games), late(a.games), g => g.id, 60), stat,
    seen: [...new Set([...b.seen, ...a.seen])], chapter: Math.max(a.chapter, b.chapter), plan, planNo: Math.max(a.planNo, b.planNo), game: a.game || b.game, wiped};
}
const done = p => p.days.flat().reduce((n, t) => n + t.did, 0);

const call = (method, body) => fetch('/api/progress', {method, headers: {'content-type': 'application/json'}, body: body && JSON.stringify(body)});
async function push() {
  if (busy || !account || !dirty) return; busy = true; dirty = false;
  try {
    let r = await call('PUT', {data: S, rev});
    if (r.status === 409) { const other = await r.json(); S = merge(S, other.data); rev = other.rev; local(); r = await call('PUT', {data: S, rev}); }
    if (r.ok) rev = (await r.json()).rev; else if (r.status !== 401) throw 0;
  } catch { dirty = true; clearTimeout(timer); timer = setTimeout(push, 20_000); } finally { busy = false; }
}
addEventListener('pagehide', () => { if (account && dirty) fetch('/api/progress', {method: 'PUT', keepalive: JSON.stringify(S).length < 60_000, headers: {'content-type': 'application/json'}, body: JSON.stringify({data: S, rev})}).catch(() => {}); });
export async function connect(user) { // 로그인한 직후 한 번
  account = user; const r = await call('GET'); if (!r.ok) return; const d = await r.json();
  // 다른 회원이 쓰던 브라우저라면 그 기록을 섞지 않는다
  const mine = !S.owner || S.owner === user.email; S = d.data ? (mine ? merge(S, d.data) : fill(d.data)) : mine ? S : fill();
  S.owner = user.email; rev = d.rev; if (!S.me.known && user.elo && user.elo !== 1000) S.me.elo ??= user.elo; dirty = true; local(); await push();
}
export async function disconnect() { clearTimeout(timer); await push(); account = null; rev = 0; S = fill(); local(); }
export function wipe() { const {me, setup, sound, chapter, owner} = S; S = {...fill(), me: {...me, hist: me.hist.slice(-1)}, setup, sound, chapter, owner, wiped: Date.now()}; save(); }
