import {Chess} from '/lib/chess.js';
const $=id=>document.getElementById(id),F='abcdefgh',G={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
let token=sessionStorage.t;if(!token){token=sessionStorage.t=[...crypto.getRandomValues(new Uint8Array(24))].map(x=>x.toString(16)).join('')}
const socket=io({auth:{token}});
let grades=[],names={},game=new Chess(),mode='idle',me='w',view=0,sel=null,clock=null,stamp=0,running=false,pieces=new Map(),job=0;
const board=$('board'),sqs={};
const xy=s=>{let x=F.indexOf(s[0]),y=8-s[1];if(me==='b'){x=7-x;y=7-y}return `translate(calc(var(--sq)*${x}),calc(var(--sq)*${y}))`};
for(const f of F)for(let r=1;r<9;r++){const b=document.createElement('button'),s=f+r;b.className='sq'+((F.indexOf(f)+r)%2?' d':'');b.dataset.s=s;b.setAttribute('aria-label',s);sqs[s]=b;board.append(b)}
const atView=()=>{const c=new Chess();game.history().slice(0,view).forEach(m=>c.move(m));return c};

function render(){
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
  board.querySelector('.badge.big')?.remove();
  const g=grades[view-1];
  if(g&&last){const e=badge(g);e.classList.add('big');e.style.transform=xy(last.to);board.append(e)}
  $('moves').replaceChildren(...game.history().map((m,i)=>{const li=document.createElement('li');li.textContent=(i%2?'':i/2+1+'. ')+m;if(grades[i])li.append(badge(grades[i]));li.className=i===view-1?'cur':'';li.onclick=()=>{view=i+1;sel=null;render()};return li}));
  if(grades.length&&evals[view]!==undefined)$('bar').firstChild.style.height=win(evals[view])+'%';
  window.aula?.({view,grades,bests,history:game.history({verbose:true}),go:v=>{view=v;sel=null;render()}});
}
const GRADES={brilliant:['Brilhante','!!','#1baca6'],great:['Ótimo lance','!','#5b8bb0'],best:['Melhor lance','★','#8fb548'],excellent:['Excelente','👍\uFE0E','#8fb548'],good:['Bom','✓','#93ad89'],book:['Teórico','📖\uFE0E','#a88865'],inaccuracy:['Imprecisão','?!','#e8b73f'],mistake:['Erro','?','#e58f2a'],miss:['Chance perdida','✕','#ee6b55'],blunder:['Capivarada','??','#ca3431']};
function badge(k){const [t,i,c]=GRADES[k],e=document.createElement('i');e.className='badge';e.textContent=i;e.style.background=c;e.title=t;return e}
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
function reset(m,color){grades=[];evals=[];job++;botW?.terminate();botW=null;mode=m;me=color;game=new Chess();view=0;sel=null;clock=null;running=false;
  $('report').textContent='';$('bar').hidden=true;$('analyze').hidden=true;$('actions').hidden=m==='idle';$('draw').hidden=m!=='online';
  $('nTop').textContent=m==='bot'?'Computador':'Adversário';render();tick()}
function finish(t){mode='over';running=false;status(t);$('actions').hidden=true;$('analyze').hidden=game.history().length<2}

$('times').onclick=e=>{const m=+e.target.closest('button')?.dataset.m;if(!m||mode==='online')return;const n=nick();if(!n)return;reset('idle','w');names={};$('nBot').textContent=n;socket.emit('seek',m,n)};
socket.on('waiting',()=>status('Procurando adversário… abra outra aba para testar'));
socket.on('start',d=>{reset('online',d.color);names=d.names;label();if(!d.again)versus()});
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

$('bot').onclick=()=>{if(mode==='online')return;const n=nick();if(!n)return;socket.emit('cancel');reset('bot','w');names={w:n,b:'Computador'};label();versus();botW=engine();status('Sua vez')};
$('resign').onclick=()=>{if(mode==='online')socket.emit('resign');else{job++;finish('Você desistiu')}};
$('draw').onclick=()=>socket.emit('draw');
$('load').onclick=()=>{if(mode==='online')return status('Termine a partida primeiro');const c=new Chess();
  try{c.loadPgn($('pgn').value);if(!c.history().length||c.header().FEN)throw 0}catch{return status('PGN inválido. Cole uma partida completa.')}
  socket.emit('cancel');reset('idle','w');names={w:(c.header().White||'Brancas').slice(0,16),b:(c.header().Black||'Pretas').slice(0,16)};label();game=c;view=c.history().length;render();finish('Partida carregada')};

let evals=[],bests=[];
const win=cp=>100/(1+Math.exp(-0.00368*cp));
const BOOK=['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7','e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3','e4 e5 Nf3 Nc6 Bc4 Nf6','e4 e5 Nf3 Nc6 d4 exd4 Nxd4','e4 e5 Nf3 Nf6 Nxe5 d6','e4 e5 Nf3 d6 d4','e4 e5 Nc3 Nf6','e4 e5 f4','e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6','e4 c5 Nf3 Nc6 d4 cxd4 Nxd4','e4 c5 Nf3 e6 d4','e4 c5 Nc3','e4 e6 d4 d5 Nc3','e4 e6 d4 d5 e5 c5','e4 c6 d4 d5 Nc3 dxe4','e4 c6 d4 d5 e5 Bf5','e4 d5 exd5 Qxd5 Nc3','e4 d6 d4 Nf6 Nc3 g6','d4 d5 c4 e6 Nc3 Nf6 Bg5','d4 d5 c4 c6 Nf3 Nf6','d4 d5 c4 dxc4','d4 d5 Bf4 Nf6 e3','d4 d5 Nf3 Nf6','d4 Nf6 c4 g6 Nc3 Bg7 e4 d6','d4 Nf6 c4 e6 Nc3 Bb4','d4 Nf6 c4 e6 Nf3 b6','c4 e5 Nc3 Nf6','c4 c5','Nf3 d5 g3','Nf3 Nf6 c4'].map(l=>l.split(' '));
const V={p:1,n:3,b:3,r:5,q:9,k:99};
function sacrifice(m){const c=new Chess(m.after),them=m.color==='w'?'b':'w';
  if('pk'.includes(m.piece))return false;
  const att=c.attackers(m.to,them);if(!att.length||V[m.captured||'k']===99&&false)return false;
  const got=m.captured?V[m.captured]:0,cheap=Math.min(...att.map(s=>V[c.get(s).type]));
  return got<V[m.piece]-1&&(!c.attackers(m.to,m.color).length||cheap<V[m.piece])&&c.moves({verbose:true}).some(x=>x.to===m.to)}
function lines(w,fen){return new Promise(res=>{const pv={};w.onmessage=e=>{const l=String(e.data),m=l.match(/multipv (\d) score (cp|mate) (-?\d+).* pv (\S+)/)||l.match(/score (cp|mate) (-?\d+).*multipv (\d).* pv (\S+)/);
  if(m){const std=/^\d$/.test(m[1]),n=std?m[1]:m[3],t=std?m[2]:m[1],v=+(std?m[3]:m[2]);pv[n]={score:t==='cp'?v:v>0?10000:-10000,move:m[4]}}
  if(l.startsWith('bestmove'))res({pv,best:l.split(' ')[1]})};
  w.postMessage('position fen '+fen);w.postMessage('go depth 12')})}
$('analyze').onclick=async()=>{
  const id=++job,w=engine(),moves=game.history({verbose:true}),san=game.history(),ev=[];$('analyze').hidden=true;$('bar').hidden=false;
  w.postMessage('setoption name MultiPV value 2');
  for(let i=0;i<=moves.length;i++){
    if(id!==job)return w.terminate();
    status(`Analisando ${i}/${moves.length}`);
    const fen=i<moves.length?moves[i].before:moves[i-1].after,c=new Chess(fen);
    let score,best,second;
    if(c.isCheckmate())score=-10000;else if(c.isDraw())score=0;else{const r=await lines(w,fen);score=r.pv[1].score;second=r.pv[2]?.score;best=r.best}
    const sg=c.turn()==='w'?1:-1;
    ev.push({white:sg*score,second:second===undefined?undefined:sg*second,best});
  }
  w.terminate();if(id!==job)return;
  const acc={w:[],b:[]},losses=[];
  const tags=moves.map((m,i)=>{const sg=m.color==='w'?1:-1,mine=x=>win(sg*x);
    const top=m.from+m.to+(m.promotion||'')===ev[i].best;
    const after=mine(ev[i+1].white),loss=top?0:Math.max(0,mine(ev[i].white)-after);losses.push(loss);
    const book=BOOK.some(l=>l.length>i&&san.slice(0,i+1).every((x,k)=>l[k]===x));
    acc[m.color].push(book?100:Math.max(0,Math.min(100,103.17*Math.exp(-0.04354*loss)-3.17)));
    if(book)return 'book';
    if(loss<2&&after>=45&&after<97&&sacrifice(m))return 'brilliant';
    const recap=i>0&&moves[i-1].captured&&moves[i-1].to===m.to;
    if(top&&!recap&&ev[i].second!==undefined&&mine(ev[i].white)-mine(ev[i].second)>=20)return 'great';
    if(top)return 'best';
    if(loss<2)return 'excellent';
    if(loss<5)return 'good';
    if(i>0&&losses[i-1]>=10&&loss>=10&&after>=40)return 'miss';
    return loss<10?'inaccuracy':loss<20?'mistake':'blunder'});
  grades=tags;evals=ev.map(e=>e.white);bests=ev.map(e=>e.best);
  const avg=a=>a.length?(a.reduce((x,y)=>x+y)/a.length).toFixed(1)+'%':'–',count=(c,k)=>tags.filter((t,i)=>t===k&&moves[i].color===c).length;
  const table=document.createElement('table');
  const row=(a,b,c,cls)=>{const tr=table.insertRow();if(cls)tr.className=cls;for(const v of [a,b,c])tr.insertCell().append(v)};
  row(names.w||'Brancas','',names.b||'Pretas','head');
  row(avg(acc.w),'Precisão',avg(acc.b),'head');
  for(const k in GRADES){const mid=document.createElement('span');mid.append(badge(k),' '+GRADES[k][0]);row(count('w',k),mid,count('b',k))}
  const note=document.createElement('p');note.textContent='Brancas à esquerda, pretas à direita. Clique num lance para rever.';
  $('report').replaceChildren(table,note);
  status('Análise pronta');render();
};
// nome, contadores e tela de versus
$('name').value=localStorage.nick||'';
$('name').oninput=()=>localStorage.nick=$('name').value;
function nick(){const v=$('name').value.trim();if(!v){status('Digite seu nome para jogar');$('name').focus()}return v}
socket.on('counts',c=>{for(const m in c)$('n'+m).textContent=c[m]});
let vsTimer;
function versus(){const you=me,them=me==='w'?'b':'w';
  for(const [id,c] of [['vsTop',them],['vsBot',you]]){const e=$(id);e.className=c;e.querySelector('b').textContent=names[c];e.querySelector('span').textContent=c==='w'?'Joga de brancas':'Joga de pretas'}
  $('vs').hidden=false;clearTimeout(vsTimer);vsTimer=setTimeout(()=>$('vs').hidden=true,3000)}
$('vs').onclick=()=>$('vs').hidden=true;
function label(){const them=me==='w'?'b':'w';$('nTop').textContent=names[them];$('nBot').textContent=names[me]}
render();
