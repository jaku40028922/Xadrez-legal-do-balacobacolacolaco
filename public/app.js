import {Chess} from '/lib/chess.js';
const $=id=>document.getElementById(id),F='abcdefgh',G={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
let token=sessionStorage.t;if(!token){token=sessionStorage.t=[...crypto.getRandomValues(new Uint8Array(24))].map(x=>x.toString(16)).join('')}
const socket=io({auth:{token}});
let game=new Chess(),mode='idle',me='w',view=0,sel=null,clock=null,stamp=0,running=false,pieces=new Map(),job=0;
const board=$('board'),sqs={};
const xy=s=>{let x=F.indexOf(s[0]),y=8-s[1];if(me==='b'){x=7-x;y=7-y}return `translate(calc(var(--sq)*${x}),calc(var(--sq)*${y}))`};
for(const f of F)for(let r=1;r<9;r++){const b=document.createElement('button'),s=f+r;b.className='sq'+((F.indexOf(f)+r)%2?' d':'');b.dataset.s=s;b.setAttribute('aria-label',s);sqs[s]=b;board.append(b)}
const atView=()=>{const c=new Chess();game.history().slice(0,view).forEach(m=>c.move(m));return c};

var render=function(){
  const c=atView(),h=c.history({verbose:true}),last=h.at(-1);
  const want=c.board().flat().filter(Boolean),next=new Map(),free=new Map(pieces);
  // primeiro peças paradas, depois as que andaram (mesma cor e tipo)
  const rest=want.filter(p=>{const o=free.get(p.square);if(o&&o.k===p.color+p.type){next.set(p.square,o);free.delete(p.square);return false}return true});
  for(const p of rest){const k=p.color+p.type;
    let from=[...free].find(([s,o])=>o.k===k&&last&&s===last.from)||[...free].find(([,o])=>o.k===k);
    let o;if(from){o=from[1];free.delete(from[0])}else{const el=document.createElement('div');el.className='pc '+p.color;el.textContent=G[p.type]+'\uFE0E';el.style.transform=xy(p.square);board.append(el);o={el,k}}
    next.set(p.square,o)}
  free.forEach(o=>o.el.remove());pieces=next;
  next.forEach((o,s)=>o.el.style.transform=xy(s));
  const legal=sel?c.moves({square:sel,verbose:true}).map(m=>m.to):[];
  for(const s in sqs){const e=sqs[s],p=c.get(s);e.style.transform=xy(s);
    e.classList.toggle('last',!!last&&(last.from===s||last.to===s));e.classList.toggle('sel',sel===s);
    e.classList.toggle('can',legal.includes(s));e.classList.toggle('chk',c.inCheck()&&p?.type==='k'&&p.color===c.turn())}
  $('moves').replaceChildren(...game.history().map((m,i)=>{const li=document.createElement('li');li.textContent=(i%2?'':i/2+1+'. ')+m;li.className=i===view-1?'cur':'';li.onclick=()=>{view=i+1;sel=null;render()};return li}));
};
const draw0=render;
const status=t=>$('status').textContent=t;
const playable=()=>view===game.history().length&&!game.isGameOver()&&(mode==='online'||mode==='bot')&&game.turn()===me;

function promo(){return new Promise(res=>{const d=document.createElement('div');d.id='promo';for(const p of 'qrbn'){const b=document.createElement('button');b.textContent=G[p];b.onclick=()=>{d.remove();res(p)};d.append(b)}board.append(d)})}
async function tryMove(from,to){
  const m=game.moves({square:from,verbose:true}).find(x=>x.to===to);if(!m)return false;
  const promotion=m.promotion?await promo():undefined;
  if(!playable())return true;
  game.move({from,to,promotion});view++;sel=null;render();
  if(mode==='online')socket.emit('move',{from,to,promotion});else botTurn();
  return true;
}
let down=null;
board.addEventListener('pointerdown',async e=>{const s=e.target.dataset?.s;if(!s||!playable())return;
  if(sel&&await tryMove(sel,s))return;
  sel=game.get(s)?.color===me?s:null;down=sel;render();if(e.target.hasPointerCapture?.(e.pointerId))e.target.releasePointerCapture(e.pointerId)});
board.addEventListener('pointerup',e=>{const s=e.target.dataset?.s;if(down&&s&&s!==down)tryMove(down,s);down=null});
board.addEventListener('keydown',e=>{const s=e.target.dataset?.s;if(!s||!playable()||!['Enter',' '].includes(e.key))return;e.preventDefault();
  if(sel)tryMove(sel,s).then(ok=>{if(!ok){sel=game.get(s)?.color===me?s:null;render()}});else{sel=game.get(s)?.color===me?s:null;render()}});

// Stockfish no navegador
function engine(){const w=new Worker('/sf/stockfish-nnue-16-single.js');w.postMessage('uci');w.postMessage('setoption name Use NNUE value false');return w}
function search(w,fen,depth){return new Promise(res=>{let score=0;w.onmessage=e=>{const l=String(e.data),m=l.match(/score (cp|mate) (-?\d+)/);
  if(m)score=m[1]==='cp'?+m[2]:(+m[2]>0?10000:-10000);if(l.startsWith('bestmove'))res({score,best:l.split(' ')[1]})};
  w.postMessage('position fen '+fen);w.postMessage('go depth '+depth)})}
let botW;
async function botTurn(){
  if(game.isGameOver())return finish('Fim de jogo: '+(game.isCheckmate()?'xeque-mate':'empate'));
  if(game.turn()===me)return status('Sua vez');
  status('Computador pensando…');const id=job,lv=+$('level').value;
  botW.postMessage('setoption name Skill Level value '+lv);
  const {best}=await search(botW,game.fen(),lv===0?2:lv===6?7:14);
  if(id!==job)return;
  const follow=view===game.history().length;
  game.move({from:best.slice(0,2),to:best.slice(2,4),promotion:best[4]});if(follow)view++;render();botTurn();
}
function reset(m,color){render=draw0;job++;botW?.terminate();botW=null;mode=m;me=color;game=new Chess();view=0;sel=null;clock=null;running=false;
  $('report').textContent='';$('bar').hidden=true;$('analyze').hidden=true;$('actions').hidden=m==='idle';$('draw').hidden=m!=='online';
  $('nTop').textContent=m==='bot'?'Computador':'Adversário';render();tick()}
function finish(t){mode='over';running=false;status(t);$('actions').hidden=true;$('analyze').hidden=game.history().length<2}

$('times').onclick=e=>{const m=+e.target.dataset.m;if(!m||mode==='online')return;reset('idle','w');socket.emit('seek',m)};
socket.on('waiting',()=>status('Procurando adversário… abra outra aba para testar'));
socket.on('start',({color})=>reset('online',color));
socket.on('state',s=>{if(mode!=='online')return;const follow=view>=game.history().length;
  game=new Chess();if(s.pgn)game.loadPgn(s.pgn);if(follow)view=game.history().length;
  clock=s.clock;stamp=performance.now();running=s.running;sel=null;render();tick();
  if(s.over)finish(`${s.over.result==='*'?'Sem resultado':s.over.result}: ${s.over.reason}`);
  else status(s.offer&&s.offer!==me?'O adversário propôs empate':game.turn()===me?'Sua vez':'Vez do adversário')});
socket.on('disconnect',()=>status('Conexão perdida. Reconectando…'));
socket.on('connect',()=>{if(mode==='idle')status('Escolha o ritmo e jogue')});
function tick(){for(const [id,c] of [['cBot',me],['cTop',me==='w'?'b':'w']]){const el=$(id);if(!clock){el.textContent='–';el.className='';continue}
  const on=running&&game.turn()===c;let ms=Math.max(0,clock[c]-(on?performance.now()-stamp:0));const s=Math.floor(ms/1000);
  el.textContent=ms<10000?(ms/1000).toFixed(1):`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;el.className=ms<10000?'low':on?'on':''}}
setInterval(tick,100);

$('bot').onclick=()=>{if(mode==='online')return;socket.emit('cancel');reset('bot','w');botW=engine();status('Sua vez')};
$('resign').onclick=()=>{if(mode==='online')socket.emit('resign');else{job++;finish('Você desistiu')}};
$('draw').onclick=()=>socket.emit('draw');
$('load').onclick=()=>{if(mode==='online')return status('Termine a partida primeiro');const c=new Chess();
  try{c.loadPgn($('pgn').value);if(!c.history().length||c.header().FEN)throw 0}catch{return status('PGN inválido. Cole uma partida completa.')}
  socket.emit('cancel');reset('idle','w');game=c;view=c.history().length;render();finish('Partida carregada')};

const win=cp=>100/(1+Math.exp(-0.00368*cp));
$('analyze').onclick=async()=>{
  const id=++job,w=engine(),moves=game.history({verbose:true}),ev=[];$('analyze').hidden=true;$('bar').hidden=false;
  for(let i=0;i<=moves.length;i++){
    if(id!==job)return w.terminate();
    status(`Analisando ${i}/${moves.length}`);
    const fen=i<moves.length?moves[i].before:moves[i-1].after,c=new Chess(fen);
    let score,best;
    if(c.isCheckmate())score=-10000;else if(c.isDraw())score=0;else({score,best}=await search(w,fen,12));
    ev.push({white:c.turn()==='w'?score:-score,best});
  }
  w.terminate();if(id!==job)return;
  const tally={w:[],b:[]},tags=moves.map((m,i)=>{const sign=m.color==='w'?1:-1;
    const played=m.from+m.to+(m.promotion||''),loss=played===ev[i].best?0:Math.max(0,win(sign*ev[i].white)-win(sign*ev[i+1].white));
    tally[m.color].push(Math.max(0,Math.min(100,103.17*Math.exp(-0.04354*loss)-3.17)));
    return loss>=20?'??':loss>=10?'?':loss>=5?'?!':''});
  const show=()=>{const e=ev[view].white;$('bar').firstChild.style.height=win(e)+'%';[...$('moves').children].forEach((li,i)=>{if(tags[i])li.append(' '+tags[i])})};
  render=draw0;const base=render;render=()=>{base();if(id===job)show()};render();
  const avg=a=>a.length?(a.reduce((x,y)=>x+y)/a.length).toFixed(1):'–',n=t=>tags.filter(x=>x===t).length;
  $('report').innerHTML=`<p><b>Precisão</b> Brancas ${avg(tally.w)}% | Pretas ${avg(tally.b)}%</p><p>Erros graves (??): ${n('??')}. Erros (?): ${n('?')}. Imprecisões (?!): ${n('?!')}.</p><p>Clique num lance para rever.</p>`;
  status('Análise pronta');
};
render();
