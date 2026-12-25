// 엔진이 찾은 수순이 어떤 전술인지 규칙으로 판별한다. 판별이 안 되면 null.
import {Chess} from '../vendor/chess.js';
export const V={p:1,n:3,b:3,r:5,q:9,k:99};
export const mv=u=>({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
export const uci=m=>m.from+m.to+(m.promotion||'');
const DIR={b:[[1,1],[1,-1],[-1,1],[-1,-1]],r:[[1,0],[-1,0],[0,1],[0,-1]]};DIR.q=[...DIR.b,...DIR.r];
const xy=s=>[s.charCodeAt(0)-97,+s[1]-1],sq=(x,y)=>x>=0&&x<8&&y>=0&&y<8?String.fromCharCode(97+x)+(y+1):null;
function ray(c,s,[dx,dy]){const o=[];let[x,y]=xy(s);for(;;){x+=dx;y+=dy;const q=sq(x,y);if(!q)return o;const p=c.get(q);if(p)o.push({...p,square:q})}}
export function line(fen,pv,n=99){const c=new Chess(fen),o=[];for(const u of(pv||[]).slice(0,n)){try{o.push(c.move(mv(u)))}catch{break}}return o}
// 수순에서 먼저 두는 쪽이 얻는 기물 값
export function gain(fen,pv,n=5){return line(fen,pv,n).reduce((s,m,i)=>s+(i%2?-1:1)*((m.captured?V[m.captured]:0)+(m.promotion?V[m.promotion]-1:0)),0)}
export function motif(fen,pv){
  const L=line(fen,pv,7);if(!L.length)return null;const c=new Chess(fen),me=c.turn(),foe=me=='w'?'b':'w',m=L[0];c.move(uci(m));
  const end=new Chess(L.at(-1).after);
  if(end.isCheckmate()&&L.length%2){const last=L.at(-1),k=end.board().flat().find(p=>p?.type=='k'&&p.color==foe).square,home=foe=='w'?'1':'8',up=foe=='w'?1:-1,[x,y]=xy(k);
    const shut=[-1,0,1].map(d=>sq(x+d,y+up)).filter(Boolean).filter(q=>end.get(q)?.color==foe).length;
    return k[1]==home&&'rq'.includes(last.piece)&&last.to[1]==home&&shut>=2?'backRank':'mate'}
  const n=L[2],p={type:m.promotion||m.piece,color:me};
  if(n&&!m.san.startsWith('O-O')){
    const hits=[];for(const q of c.board().flat())if(q?.color==foe&&q.type!='p'&&c.attackers(q.square,me).includes(m.to)&&(q.type=='k'||V[q.type]>V[p.type]||!c.attackers(q.square,foe).length))hits.push(q.square);
    // 포크: 움직인 기물이 둘 이상을 노리고, 다음 수에 그 기물이 실제로 잡는다
    const n2=L[4];if(hits.length>1&&((n.from==m.to&&n.captured)||(n2?.captured&&n2.from==m.to&&n.from!=m.to&&hits.includes(n2.to))))return 'fork';
    for(const d of DIR[p.type]||[]){const[a,b]=ray(c,m.to,d);if(a?.color!=foe||b?.color!=foe)continue;
      if((a.type=='k'||V[a.type]>V[b.type])&&V[a.type]>=5&&n.from==m.to&&n.to==b.square)return 'skewer';
      if(V[a.type]>=3&&V[b.type]>V[a.type]&&n.captured&&(n.to==a.square||n.to==b.square))return 'pin'}
    // 이미 묶인 기물을 공격해 잡거나, 묶인 기물이 지키는 척하는 칸을 잡는다
    for(const g of c.board().flat())if(g?.color==me&&DIR[g.type])for(const d of DIR[g.type]){const[a,b]=ray(c,g.square,d);
      if(a?.color!=foe||b?.color!=foe||V[a.type]<3||V[b.type]<=V[a.type])continue;
      if((n.to==a.square&&c.attackers(a.square,me).includes(m.to)&&n.captured)||(m.captured&&b.type=='k'&&c.attackers(m.to,foe).join()==a.square))return 'pin'}
    // 디스커버드: 비켜난 줄 뒤의 기물이 체크하거나 다음 수에 잡는다
    const from=xy(m.from);const opened=s=>{const g=c.get(s);if(!g||g.color!=me||!DIR[g.type])return false;const[x,y]=xy(s),dx=Math.sign(from[0]-x),dy=Math.sign(from[1]-y);return DIR[g.type].some(d=>d[0]==dx&&d[1]==dy)&&(dx==0||dy==0||Math.abs(from[0]-x)==Math.abs(from[1]-y))};
    if(c.isCheck()){const k=c.board().flat().find(q=>q?.type=='k'&&q.color==foe).square;if(c.attackers(k,me).some(s=>s!=m.to&&opened(s)))return 'discovered'}
    if(n.captured&&n.from!=m.to&&opened(n.from)&&new Chess(fen).attackers(n.to,me).includes(n.from)==false)return 'discovered';
  }
  if(m.captured&&V[m.captured]>=1&&!c.attackers(m.to,foe).length&&gain(fen,pv)>=V[m.captured])return 'hanging';
  return null}
/* 한 수를 평가해 약점 기록으로 바꾼다. best, mine은 엔진 결과(두는 쪽 기준) */
export function diagnose(fen,u,best,mine){
  const cap=x=>Math.max(-1200,Math.min(1200,x)),loss=Math.max(0,cap(best.cp)-cap(mine.cp));if(loss<90||best.pv[0]==u)return{loss};
  const miss=gain(fen,best.pv)>=2||best.mate>0?motif(fen,best.pv):null;const win=gain(fen,best.pv)>=2||best.mate>0;if(miss)return{loss,theme:miss,kind:'missed',best:best.pv[0]};
  const c=new Chess(fen);c.move(mv(u));const r=mine.pv.slice(1),hit=r.length&&(gain(c.fen(),r)>=1||mine.mate<0)?motif(c.fen(),r):null;
  return hit?{loss,theme:hit,kind:'allowed',best:best.pv[0]}:{loss,theme:win?'deflection':'plan',kind:'missed',best:best.pv[0]}}
