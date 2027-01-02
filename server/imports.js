// Chess.com, Lichess의 공개 기보를 아이디로 가져온다. 로그인이나 비밀번호는 필요 없다.
import {ko} from '../public/js/lang.js';
const headers = {'user-agent': 'EasyMate/1.0 (+https://easymate.online)'};
export class ImportError extends Error { constructor(status, message) { super(message); this.status = status; } }
const late = () => new ImportError(502, ko`지금은 기보를 받아 오지 못했어요. 잠시 뒤 다시 해 주세요.`);

// 많이 두는 사람의 한 달 기보는 수십 MB가 되기도 한다. 읽을 크기를 정해 두어 서버 메모리를 지킨다
const MOST = 15e6;
async function get(url, accept) {
  let r; try { r = await fetch(url, {headers: accept ? {...headers, accept} : headers, signal: AbortSignal.timeout(12_000)}); } catch { throw late(); }
  if (r.status === 404) throw new ImportError(404, ko`그 아이디를 찾지 못했어요. 철자를 확인해 주세요.`);
  if (!r.ok) throw late();
  const parts = []; let size = 0;
  try { for await (const c of r.body) { if ((size += c.length) > MOST) throw new ImportError(413, ko`한 달 동안 둔 대국이 너무 많아서 읽지 못했어요. 분석하고 싶은 기보(PGN)를 직접 붙여 넣어 주세요.`); parts.push(c); } }
  catch (e) { throw e instanceof ImportError ? e : late(); }
  return Buffer.concat(parts).toString();
}
const parse = s => { try { return JSON.parse(s); } catch { throw late(); } };

async function chesscom(user, max) {
  const {archives = []} = parse(await get(`https://api.chess.com/pub/player/${user}/games/archives`));
  const out = [];
  for (const url of archives.reverse().slice(0, 3)) {
    if (!/^https:\/\/api\.chess\.com\/pub\/player\//.test(url)) continue;
    const {games = []} = parse(await get(url));
    for (const g of games.reverse()) {
      if (g.rules !== 'chess' || !g.pgn || out.length >= max) continue;
      const me = g.white.username.toLowerCase() === user ? 'w' : 'b', [mine, foe] = me === 'w' ? [g.white, g.black] : [g.black, g.white];
      out.push({pgn: g.pgn, me, elo: mine.rating, foe: foe.rating, speed: g.time_class, at: g.end_time * 1000});
    }
    if (out.length >= max) break;
  }
  return out;
}
async function lichess(user, max) {
  const t = await get(`https://lichess.org/api/games/user/${user}?max=${max}&pgnInJson=true&perfType=bullet,blitz,rapid,classical`, 'application/x-ndjson');
  return t.split('\n').filter(Boolean).map(parse).filter(g => g.variant === 'standard' && g.pgn).map(g => {
    const me = g.players.white.user?.id === user ? 'w' : 'b', [mine, foe] = me === 'w' ? [g.players.white, g.players.black] : [g.players.black, g.players.white];
    return {pgn: g.pgn, me, elo: mine.rating, foe: foe.rating, speed: g.speed, at: g.createdAt};
  });
}

/* 한 번에 둘씩만 받고, 같은 아이디는 5분 동안 다시 받지 않는다 */
let busy = 0; const line = [], recent = new Map(), KEEP = 5 * 60_000;
async function inLine(f) {
  if (busy >= 2) { if (line.length >= 10) throw new ImportError(429, ko`기보를 가져오는 사람이 많아요. 잠시 뒤 다시 해 주세요.`); await new Promise(ok => line.push(ok)); } else busy++;
  try { return await f(); } finally { const next = line.shift(); if (next) next(); else busy--; }
}
export async function importGames(site, name, max = 8) {
  const user = String(name || '').trim().toLowerCase(), key = `${site === 'lichess' ? 'l' : 'c'}:${user}:${max}`;
  if (!/^[a-z0-9_-]{2,30}$/.test(user)) throw new ImportError(400, ko`아이디는 영문, 숫자, _, -로만 되어 있어요.`);
  for (const [k, v] of recent) if (v.until < Date.now() || recent.size > 200) recent.delete(k);
  let hit = recent.get(key);
  if (!hit) { const job = inLine(() => (site === 'lichess' ? lichess : chesscom)(user, max)); hit = {job, until: Date.now() + KEEP}; recent.set(key, hit); job.catch(() => { if (recent.get(key) === hit) recent.delete(key); }); }
  const games = await hit.job;
  if (!games.length) { recent.delete(key); throw new ImportError(404, ko`최근에 둔 공개 대국이 없어요.`); }
  return {games, elo: games.find(g => g.elo)?.elo || null};
}
