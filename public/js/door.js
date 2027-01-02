// 평면 판과 3D 대국실을 오가는 문. 3D 코드와 그림은 처음 들어갈 때만 받는다
import {tool} from './ui.js';
import {send} from './analytics.js';
import {ko} from './lang.js';

const KEY = 'easymate-room', get = () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set = v => { try { localStorage.setItem(KEY, v); } catch {} };
const able = () => { try { const g = document.createElement('canvas').getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return Boolean(g); } catch { return false; } };
/* 상대의 세기에 맞는 기물이 앉는다 */
export const sitter = elo => elo < 700 ? 'p' : elo < 1100 ? 'b' : elo < 1500 ? 'r' : elo < 1900 ? 'q' : 'k';
let can = null, visit = 0;

export function closeRoom(app) { visit++; app.board.room?.close(); app.board.room = null; document.body.classList.remove('room3d', 'opening'); }

/* on: 아직 고른 적이 없을 때 3D로 시작할지. who: 맞은편에 앉는 기물. high: 직접 둘 때는 앞 기물이 뒤 칸을 가리지 않게 더 위에서 본다 */
export function door(app, {on = false, who = 'k', high = false} = {}) {
  can ??= able(); if (!can) return '';
  const inside = () => Boolean(app.board.room), b = tool('', () => { if (document.body.classList.contains('opening')) return; if (inside()) { set('flat'); closeRoom(app); label(); } else { set('room'); enter(true); } }, 'cube');
  const label = () => { const t = inside() ? ko`평면 판으로 보기` : ko`3D 대국실로 보기`; b.title = t; b.setAttribute('aria-label', t); b.firstChild.replaceWith(tool('', null, inside() ? 'flat' : 'cube').firstChild); };
  const rect = () => {
    const box = n => n.getBoundingClientRect(), under = box(app.node.querySelector('.under')), talk = box(app.talk.node), side = talk.left > under.left + 40, top = document.querySelector('#top').offsetHeight;
    document.body.style.setProperty('--talk', Math.round(talk.left) + 'px');
    return side ? {wide: true, w: innerWidth, h: innerHeight, rx: 16, ry: top, rw: talk.left - 40, rh: under.top - top + 4} : {w: innerWidth, h: under.top + 8, rx: 0, ry: 8, rw: innerWidth, rh: under.top - 8};
  };
  async function enter(asked) {
    const my = ++visit, {classList} = document.body; classList.add('opening');
    try {
      const {Room, ready} = await import('./room.js'), stuff = await ready(); if (my !== visit) return; classList.add('room3d');
      const room = new Room(stuff, app.board, {who, high, rect, onfail: () => { closeRoom(app); label(); }}); app.board.room = room; document.body.prepend(room.node); send('room_open', {view: app.view, asked: Boolean(asked)});
    } catch (e) { console.error(e); if (my !== visit) return; closeRoom(app); if (asked) app.flash(ko`이 기기에서는 3D 대국실을 열지 못했어요. 평면 판으로 계속할 수 있어요.`); }
    if (my === visit || !inside()) classList.remove('opening'); label();
  }
  label(); const want = get(); if (!inside() && !document.body.classList.contains('opening') && (want ? want === 'room' : on && !navigator.connection?.saveData)) queueMicrotask(() => b.isConnected && enter(false));
  return b;
}
