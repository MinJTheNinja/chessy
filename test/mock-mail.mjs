// 시험용 메일 서버. 받은 메일을 inbox에 담는다
import net from 'node:net';
export const inbox = [];
export const mail = net.createServer(s => {
  let data = null, buf = ''; const say = t => s.write(t + '\r\n'); s.on('error', () => {}); say('220 mock');
  s.on('data', d => { buf += d; for (let i; (i = buf.indexOf('\r\n')) >= 0;) { const l = buf.slice(0, i); buf = buf.slice(i + 2);
    if (data) { if (l === '.') { inbox.push(data); data = null; say('250 ok'); } else data.text += l + '\n'; continue; }
    if (/^EHLO/i.test(l)) { say('250-mock'); say('250 AUTH PLAIN'); } else if (/^AUTH/i.test(l)) say('235 ok'); else if (/^RCPT TO:<(.*)>/i.test(l)) { s.to = l.match(/<(.*)>/)[1]; say(s.to.startsWith('refused') ? '550 no' : '250 ok'); }
    else if (/^DATA/i.test(l)) { data = {to: s.to, text: ''}; say('354 go'); } else if (/^QUIT/i.test(l)) { say('221 bye'); s.end(); } else say('250 ok'); } });
});
// 본문은 base64나 quoted-printable로 온다
const read = t => t.split(/\n\n/).map(b => /^[\w+/=\n]+$/.test(b.trim()) ? Buffer.from(b, 'base64').toString() : b).join('\n');
export const codeFor = to => read(inbox.findLast(m => m.to === to)?.text || '').match(/(?<![\w#=])\d{6}(?!\w)/)?.[0];
