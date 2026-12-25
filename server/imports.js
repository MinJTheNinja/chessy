// Chess.com, Lichess의 공개 기보를 아이디로 가져온다. 로그인이나 비밀번호는 필요 없다.
const headers = {'user-agent': 'EasyMate/1.0 (+https://easymate.online)'};
const get = (url, accept) => fetch(url, {headers: accept ? {...headers, accept} : headers, signal: AbortSignal.timeout(12000)});
export class ImportError extends Error { constructor(status, message) { super(message); this.status = status; } }
const check = r => { if (r.status === 404) throw new ImportError(404, '그 아이디를 찾지 못했어요. 철자를 확인해 주세요.'); if (!r.ok) throw new ImportError(502, '지금은 기보를 받아 오지 못했어요. 잠시 뒤 다시 해 주세요.'); return r; };

async function chesscom(user, max) {
  const {archives = []} = await check(await get(`https://api.chess.com/pub/player/${user}/games/archives`)).json();
  const out = [];
  for (const url of archives.reverse().slice(0, 3)) {
    if (!/^https:\/\/api\.chess\.com\/pub\/player\//.test(url)) continue;
    const {games = []} = await check(await get(url)).json();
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
  const r = check(await get(`https://lichess.org/api/games/user/${user}?max=${max}&pgnInJson=true&perfType=bullet,blitz,rapid,classical`, 'application/x-ndjson'));
  return (await r.text()).split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(g => g.variant === 'standard' && g.pgn).map(g => {
    const me = g.players.white.user?.id === user ? 'w' : 'b', [mine, foe] = me === 'w' ? [g.players.white, g.players.black] : [g.players.black, g.players.white];
    return {pgn: g.pgn, me, elo: mine.rating, foe: foe.rating, speed: g.speed, at: g.createdAt};
  });
}
export async function importGames(site, name, max = 8) {
  const user = String(name || '').trim().toLowerCase();
  if (!/^[a-z0-9_-]{2,30}$/.test(user)) throw new ImportError(400, '아이디는 영문, 숫자, _, -로만 되어 있어요.');
  const games = await (site === 'lichess' ? lichess : chesscom)(user, max);
  if (!games.length) throw new ImportError(404, '최근에 둔 공개 대국이 없어요.');
  return {games, elo: games.find(g => g.elo)?.elo || null};
}
