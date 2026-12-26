// 기존 PostHog 프로젝트로 화면 이동만 보낸다. 이름, 이메일, 대화 내용, 친구에게 보낸 장면은 보내지 않는다.
let target = null, id;
export function begin(cfg) { if (!cfg || navigator.doNotTrack === '1') return; target = cfg; try { id = localStorage.getItem('em-visitor') || crypto.randomUUID(); localStorage.setItem('em-visitor', id); } catch { id = 'anonymous'; } view(); }
export function send(event, properties = {}) { if (!target) return; fetch(target.host + '/i/v0/e/', {method: 'POST', keepalive: true, headers: {'content-type': 'application/json'}, body: JSON.stringify({api_key: target.key, event, distinct_id: id, timestamp: new Date().toISOString(), properties: {$current_url: location.origin + location.pathname.replace(/^\/m\/.*/, '/m'), $process_person_profile: false, ...properties}})}).catch(() => {}); }
export const view = () => send('$pageview');
