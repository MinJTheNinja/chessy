// 기존 PostHog 프로젝트로 화면 이동과 단계만 보낸다. 이름, 이메일, 대화 내용, 친구에게 보낸 장면은 보내지 않는다.
//   visit: 하루 한 번, 처음 온 날부터 며칠째인지(다음 날 돌아오는 비율)  try_*: 1분 체험의 단계  habit_*: 습관을 보고 연습했는지
//   coach_reply: 코치 답이 나왔는지, 몇 초 걸렸는지, 틀린 문장을 몇 번 걸렀는지  dare_*: 친구에게 보낸 장면
let target = null, id, known = null;
/* 개인정보처리방침 화면에서 이 브라우저의 이용 기록을 끄고 켠다 */
export const quiet = () => { try { return localStorage.getItem('em-quiet') === '1'; } catch { return false; } };
export function hush(on) { try { if (on) { localStorage.setItem('em-quiet', '1'); localStorage.removeItem('em-visitor'); localStorage.removeItem('em-days'); } else localStorage.removeItem('em-quiet'); } catch {} if (on) target = null; else begin(known); }
export function begin(cfg) { known = cfg; if (!cfg || navigator.doNotTrack === '1' || quiet()) return; target = cfg; try { id = localStorage.getItem('em-visitor') || crypto.randomUUID(); localStorage.setItem('em-visitor', id); } catch { id = 'anonymous'; } view(); visit(); }
export function send(event, properties = {}) { if (!target) return; fetch(target.host + '/i/v0/e/', {method: 'POST', keepalive: true, headers: {'content-type': 'application/json'}, body: JSON.stringify({api_key: target.key, event, distinct_id: id, timestamp: new Date().toISOString(), properties: {$current_url: location.origin + location.pathname.replace(/^\/m\/.*/, '/m'), $process_person_profile: false, ...properties}})}).catch(() => {}); }
function visit() {
  try {
    const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), [first = day, last] = (localStorage.getItem('em-days') || '').split(',').filter(Boolean).map(Number);
    localStorage.setItem('em-days', `${first},${day}`); if (last !== day) send('visit', {day: day - first, away: last === undefined ? null : day - last});
  } catch {}
}
export const view = () => send('$pageview');
