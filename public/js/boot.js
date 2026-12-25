// 화면 코드(app.js)를 받지 못하면 빈 화면 대신 다시 불러오는 길을 보여 준다. app.js가 시작되면 아무 일도 하지 않는다
(() => {
  const shown = () => document.querySelector('#top').firstChild;
  const help = () => {
    if (shown() || document.querySelector('#again')) return;
    const box = document.createElement('div'), h = document.createElement('h1'), p = document.createElement('p'), b = document.createElement('button');
    box.className = 'narrow'; h.textContent = '화면을 불러오지 못했어요'; p.textContent = '인터넷 연결을 확인하고 다시 불러와 주세요. 지금까지의 기록은 그대로 있어요.';
    b.id = 'again'; b.type = 'button'; b.className = 'main'; b.textContent = '다시 불러오기'; b.onclick = () => location.reload();
    box.append(h, p, b); document.querySelector('#main').replaceChildren(box);
  };
  addEventListener('load', () => setTimeout(help, 500));
  document.querySelector('script[type=module]')?.addEventListener('error', help);
})();
