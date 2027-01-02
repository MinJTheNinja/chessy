// "너라면 뭐 둘래?" 놓친 장면을 링크로 보내고, 받은 사람은 가입 없이 같은 자리에서 한 수를 둬 본다.
import {Chess} from '../../vendor/chess.js';
import {el, h, p} from '../ui.js';
import {facts, warm} from '../engine.js';
import {uci, mv} from '../tactics.js';
import {doing, josa} from '../words.js';
import {pack, unpack, tidy, WHY} from '../share.js';
import {host} from '../voice.js';
import {ko, en} from '../lang.js';
import {send as count} from '../analytics.js';

const SITE = 'https://easymate.online', RED = 'var(--bad)', GREEN = 'var(--good)';
const phone = matchMedia('(pointer:coarse)');
/* 휴대폰에서는 공유 창을 열고, 컴퓨터에서는 링크를 복사한다. 'shared', 'copied', 'closed', 'failed' */
async function hand(url, text) {
  if (phone.matches && navigator.share) try { await navigator.share({title: ko`너라면 뭐 둘래?`, text, url}); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'closed'; }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); return 'copied'; } catch { return 'failed'; }
}
const address = code => (host.hash ? SITE : location.origin) + '/m/' + code + (en() ? '' : '?lang=ko'); // 받는 사람도 보낸 사람과 같은 말로 연다
const SAID = {shared: ko`보냈어요.`, copied: ko`링크를 복사했어요. 카카오톡이나 문자에 붙여 넣으면 돼요.`};
const byHand = url => el('input', {className: 'field', readOnly: true, value: url, aria: {label: ko`보낼 링크`}, onfocus: e => e.target.select()});

/* 보내기 전에 무엇이 가는지 보여 주고, 이유를 고칠 수 있게 한다. back은 하던 화면으로 되돌린다 */
export function send(app, {fen, u, why}, back) {
  const {talk} = app, alive = app.alive(); talk.stop(); talk.ask('', false);
  talk.coach(ko`내가 둔 수는 숨기고, 이 자리와 이유만 보내요. 내 이름은 보이지 않아요.`, {speak: false});
  const box = el('textarea', {className: 'field', rows: 2, maxLength: WHY, value: tidy(why), placeholder: ko`그때 왜 그렇게 뒀는지 적어 보세요`, enterKeyHint: 'done', onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) e.preventDefault(); }});
  const form = el('form', {className: 'dare-send', onsubmit: async e => {
    e.preventDefault(); const code = pack({fen, u, why: box.value});
    if (host.hash) { location.hash = 'm/' + code; return; } // 미리보기에서는 친구가 받을 화면을 바로 연다
    const url = address(code), r = await hand(url, ko`이 자리에서 너라면 뭐 둘래?`); if (!alive() || r === 'closed') return;
    count('dare_sent', {how: r}); form.remove(); talk.coach(SAID[r] || ko`복사하지 못했어요. 아래 링크를 길게 눌러 복사해 주세요.`, {speak: false}); if (r === 'failed') talk.put(byHand(url)); back();
  }}, el('label', {}, el('span', {textContent: ko`친구에게 보일 내 이유`}), box));
  talk.put(form); talk.offer([host.hash ? ko`친구가 받는 화면 보기` : ko`친구에게 보내기`, () => form.requestSubmit(), 'send'], [ko`보내지 않을래요`, () => { form.remove(); back(); }, 'close', 'quiet']); talk.down(form);
}

/* 링크를 받은 사람이 보는 화면 */
export default function dare(app) {
  const {board, talk} = app, scene = unpack(app.code()), alive = app.alive();
  if (!scene) { board.set(new Chess().fen()); talk.head.append(h(1, ko`링크가 잘렸어요`)); talk.coach(ko`이 링크로는 장면을 열 수 없어요. 친구에게 링크를 다시 보내 달라고 해 주세요.`, {speak: false}); talk.offer([ko`그냥 한 판 두기`, () => app.go('play'), 'play']); return; }
  warm(); const {fen, why} = scene, m = new Chess(fen).move(mv(scene.u)), side = m.color === 'w' ? ko`흰` : ko`검은`; let tries = 0, base;
  const wait = facts(fen, m).then(f => { base = f; return f; }); wait.catch(() => {});
  board.flip = m.color === 'b'; board.me = m.color;
  // 이유는 대화가 밀려 올라가도 늘 보이게 제목 아래에 둔다
  talk.head.append(h(1, ko`너라면 뭐 둘래?`), why ? el('div', {className: 'dare-why'}, el('span', {textContent: ko`친구가 말한 이유`}), el('q', {textContent: why})) : '');
  talk.coach(ko`친구가 여기서 ${why ? ko`이렇게 생각하고 ` : ''}아쉬운 수를 뒀어요. 먼저 직접 둬 보면 친구의 수를 보여 드릴게요.`, {speak: false});
  const rules = [ko`기물이 어떻게 움직이는지 몰라요`, () => app.go('trip'), 'learn', 'quiet'], ready = () => { board.arrows = []; board.set(fen); board.onMove = attempt; app.status(ko`${side} 기물 차례예요. 한 수 둬 보세요.`); };
  ready(); talk.offer(rules);

  async function attempt(n) {
    talk.stop(); board.onMove = null; board.play(fen, n); talk.offer(); app.status(ko`살펴보고 있어요.`); let f;
    try { await wait; f = await facts(fen, n); } catch { if (!alive()) return; app.status(ko`체스 엔진을 불러오지 못했어요.`); talk.offer([ko`다시 해 보기`, () => app.render(), 'redo']); return; } if (!alive()) return;
    const good = f.d.loss < 40, same = uci(n) === uci(m); if (!tries++) count('dare_move', {good, same});
    if (good) return show(n, uci(f.best) === uci(n) ? ko`맞아요. 추천 수를 찾았어요.` : ko`좋아요. 추천 수와 거의 같은 수예요.`, true);
    app.status(ko`다른 수가 더 좋아요.`); const r = new Chess(board.game.fen()), foe = f.mine.pv[1] && r.move(mv(f.mine.pv[1])), sharp = foe && (foe.captured || /[+#]/.test(foe.san));
    talk.coach(`${same ? ko`친구와 똑같은 수를 골랐어요.` : f.d.loss < base.d.loss - 60 ? ko`친구보다는 나은 수예요. 그래도 더 좋은 수가 있어요.` : ko`이 수도 아쉬워요.`}${sharp ? ko` 상대에게 ${doing(foe)}가 남아요.`.replace('캐슬링가', '캐슬링이') : ''}`, {speak: false});
    talk.offer([ko`다시 둬 볼게요`, () => { ready(); talk.offer([ko`답 보기`, () => show(null, '', false), 'next', 'quiet']); board.focus(); }, 'redo'], [ko`답 보기`, () => show(null, '', false), 'next', 'quiet']);
  }
  function show(n, said, found) {
    talk.stop(); board.onMove = null; const best = base.best, fine = base.d.loss < 40, after = new Chess(fen); after.move(uci(m)); const foe = base.mine.pv[1] && after.move(mv(base.mine.pv[1]));
    board.trying = false; board.set(fen); board.arrows = uci(best) === uci(m) ? [[uci(m), GREEN]] : [[uci(m), RED], [uci(best), GREEN]]; board.draw(); app.status(uci(best) === uci(m) ? ko`초록 화살표가 추천 수예요.` : ko`빨간 화살표가 친구의 수, 초록 화살표가 추천 수예요.`);
    const L = [said, ko`친구는 ${josa(doing(m), '을', '를')} 골랐어요.`, uci(best) === uci(m) ? ko`그 수가 추천 수였어요.` : n && uci(n) === uci(best) ? '' : ko`추천 수는 ${josa(doing(best), '이에요', '예요')}.`];
    if (base.top[0].mate > 0) L.push(base.top[0].mate === 1 ? ko`한 수로 체크메이트예요.` : ko`${base.top[0].mate}수 안에 체크메이트로 이어져요.`);
    else if (!fine && foe && (foe.captured || /[+#]/.test(foe.san))) L.push(ko`친구의 수 뒤에는 상대에게 ${josa(doing(foe), '이', '가')} 있었어요.`);
    talk.coach(L.filter(Boolean).join(' '), {speak: false}); talk.about({fen, m, scene: 'review', ask: 'question'}); talk.ask(ko`궁금한 점을 물어보세요`);
    const line = found ? tries === 1 ? ko`한 번에 찾았어. 너라면 뭐 둘래?` : ko`${tries}번 만에 찾았어. 너라면 뭐 둘래?` : ko`나는 못 찾았어. 너라면 뭐 둘래?`;
    // 답은 적지 않고 결과만 보낸다. 받은 사람도 먼저 둬 볼 수 있게
    const pass = [ko`결과 보내기`, async () => { const url = address(app.code()), r = await hand(url, line); if (!alive() || r === 'closed') return; count('dare_passed', {how: r, found}); talk.coach(SAID[r] || ko`복사하지 못했어요. 아래 링크를 길게 눌러 복사해 주세요.`, {speak: false}); if (r === 'failed') talk.put(byHand(url)); }, 'send'];
    talk.offer([ko`나도 한 판 두고 내 장면 보내기`, () => app.go('play'), 'play'], pass);
  }
}
