// 노트가 많아졌을 때 무엇을 남길지 정한다. 저장(state.js)과 노트(notes.js)가 같은 규칙을 쓴다
export const NOTES = 200, NEW = 40;

/* 최근 장면 40개는 그대로 둔다. 나머지는 이유를 적은 장면을 먼저 남기고,
   이유가 없는 것 중에서 다 익힌 장면, 가볍게 놓친 장면, 오래된 장면부터 치운다 */
export function keepNotes(notes, max = NOTES) {
  const L = [...notes].sort((a, b) => (b.t || 0) - (a.t || 0)); if (L.length <= max) return L;
  const month = n => Math.floor((n.t || 0) / 2592e6), big = n => (n.loss || 0) >= 200;
  const worth = (a, b) => Boolean(b.why) - Boolean(a.why) || Boolean(a.done) - Boolean(b.done) || big(b) - big(a) || month(b) - month(a) || (b.loss || 0) - (a.loss || 0) || (b.t || 0) - (a.t || 0);
  const fresh = L.slice(0, Math.min(NEW, max)), stay = new Set([...fresh, ...L.slice(fresh.length).sort(worth).slice(0, max - fresh.length)]);
  return L.filter(n => stay.has(n));
}
